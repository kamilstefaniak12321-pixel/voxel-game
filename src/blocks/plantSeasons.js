import { PLANT_PACKS } from './plantPacks.js';
import { SEASON_DAYS, YEAR_DAYS, yearPosition, seasonBlend } from '../sky/Seasons.js';
import { fruitSeasonEntries } from './fruitSeasons.js';

// ------------------------------------------------------------
// KWIATY I PORY ROKU (1.4.0) - pomysł Kamila. Opis: docs/pory-roku.md.
//
// Roślina z paczki z polem "pory" (assets/rosliny/<roślina>/roslina.json)
// rośnie w świecie cały rok, ale pąki i kwiaty pokazuje tylko w swoich
// porach. Poza nimi widać ją jako pierwszy etap - same liście.
//
// Blok się NIE zmienia (w zapisie i w świecie dalej jest np. "zawilec
// kwitnie") - zmienia się to, co gra pokazuje i na co pozwala:
//   shownPlantId   - jaki etap widać teraz w danym miejscu (rysowanie,
//                    celownik, nazwa, zbiór),
//   plantGrowthFactor - tempo wzrostu: w porze szybciej (wzrostWPorze),
//                    poza porą roślina odpoczywa (nie rośnie),
//   nextPlantChange - kiedy wygląd zmieni się następnym razem (żeby
//                    przebudować chunk dokładnie wtedy, a nie co chwilę).
//
// Żeby łąka nie zmieniała się cała w jednej chwili, każda roślina ma
// własny termin (z jej miejsca w świecie): budzi się w ciągu pierwszych
// WAKE_DAYS pory, przez BUD_DAYS pokazuje pąki, potem kwitnie; zasypia
// w ciągu ostatnich SLEEP_DAYS swojej ostatniej pory.
// ------------------------------------------------------------

export const WAKE_DAYS = Math.min(1.9, SEASON_DAYS / 4);
export const BUD_DAYS = 0.42;
export const SLEEP_DAYS = Math.min(2, SEASON_DAYS / 4);

const mod = (value, size) => ((value % size) + size) % size;

// Ciągłe okresy z listy pór (np. [1, 2] - jeden okres lato-jesień;
// [0, 3] - jeden okres zima-wiosna przez koniec roku).
function runsOf(seasons) {

    const has = (index) => seasons.includes(mod(index, 4));
    const runs = [];

    for (const season of seasons) {

        if (has(season - 1)) continue;

        let length = 1;

        while (length < 4 && has(season + length)) length++;

        runs.push({ start: season * SEASON_DAYS, length: length * SEASON_DAYS });

    }

    return runs;

}

// id bloku -> { firstId, stage, last, runs, boost, seasons } (tylko
// rośliny z porami); SEASONAL[id] = 1 dla szybkiego sprawdzenia.
const INFO = new Map();

let maxId = 0;

// Rośliny, które kłują (pole "kluje"): id bloku -> etap.
const PRICKLY = new Map();

for (const pack of PLANT_PACKS) {

    if (pack.pricks) pack.stages.forEach((_, stage) => PRICKLY.set(pack.firstId + stage, stage));

    if (!pack.seasons && !pack.closesAtNight) continue;

    // runs: null - bez pór roku (kwitnie cały rok, tylko zamyka się na noc).
    const runs = pack.seasons ? runsOf(pack.seasons) : null;

    pack.stages.forEach((_, stage) => {
        INFO.set(pack.firstId + stage, { pack: pack.id, firstId: pack.firstId, stage, last: pack.stages.length - 1, runs,
            boost: pack.seasonBoost, seasons: pack.seasons, nightly: pack.closesAtNight });
        maxId = Math.max(maxId, pack.firstId + stage);
    });

}

// Etap kłującej rośliny (0, 1, 2...) albo -1, gdy blok nie kłuje.
// Owocowanie w porach roku (1.21.0, blocks/fruitSeasons.js): krzaki,
// krzewy, rośliny niskie i drzewa owocowe. Etapy nie mają numerów po
// kolei, więc wpis niesie `shown` - co widać na niższym poziomie.
for (const entry of fruitSeasonEntries()) {
    INFO.set(entry.id, { pack: null, firstId: entry.shown[0], stage: entry.stage, last: entry.last, runs: runsOf(entry.seasons),
        boost: 1, seasons: entry.seasons, growth: entry.growth, nightly: false, shown: entry.shown, fruit: true });
    maxId = Math.max(maxId, entry.id);
}

export const pricklyStage = (id) => PRICKLY.get(id) ?? -1;

export const SEASONAL = new Uint8Array(maxId + 1);

for (const id of INFO.keys()) SEASONAL[id] = 1;

// Owocujące bloki z kalendarza (fruitSeasons.js): nie wszystkie są
// "roślinami" w geometrii (liście krzewów i drzew, płyty), więc zmiana
// ich wyglądu przebudowuje cały chunk, nie same rośliny (World.updateSeasons).
export const FRUIT_SEASONAL = new Uint8Array(maxId + 1);

for (const [id, info] of INFO) if (info.fruit) FRUIT_SEASONAL[id] = 1;

export const isSeasonalPlant = (id) => id <= maxId && SEASONAL[id] === 1;

export const plantSeasonInfo = (id) => INFO.get(id) ?? null;


// Dwa losy rośliny z jej miejsca (0..1): kiedy się budzi i kiedy zasypia.

function place(x, y, z, salt) {
    let h = Math.imul(x, 1274126177) ^ Math.imul(y, 362437) ^ Math.imul(z, 2654435761) ^ Math.imul(salt, 974711);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    h = Math.imul(h ^ (h >>> 13), 3266489917);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Terminy rośliny w okresie (doby od początku okresu): pobudka, koniec
// pąków, zaśnięcie.
function terms(run, x, y, z, out) {
    // Płat łąki ma własny mikroklimat. Wysoko w górach pąki pojawiają
    // się później i wcześniej kończy się kwitnienie. Przesunięcie zanika
    // na końcach przedziału, więc nie powstaje jeden wspólny termin.
    const height = Math.min(1, Math.max(0, (y - 80) / 110));
    const patch = place(x >> 3, 0, z >> 3, 7) - 0.5;
    const chill = 0.75 * height + 0.42 * patch;
    const wake = place(x, y, z, 1);
    const sleep = place(x, y, z, 2);
    out[0] = (wake + chill * wake * (1 - wake)) * WAKE_DAYS;
    out[1] = out[0] + BUD_DAYS;
    out[2] = run.length - (sleep + chill * sleep * (1 - sleep)) * SLEEP_DAYS;
    return out;
}

const scratch = [0, 0, 0];


// KWIATY ZAMYKANE NA NOC (1.5.0, pole "zamykaNaNoc" - nagietek): o zmierzchu
// kwitnąca roślina wraca do etapu z pąkami, rano znów się otwiera. Każda
// we własnej chwili: zamyka się między CLOSE_HOUR a CLOSE_HOUR + SPREAD,
// otwiera między OPEN_HOUR a OPEN_HOUR + SPREAD (godziny gry).

export const CLOSE_HOUR = 18;
export const OPEN_HOUR = 5.5;
export const NIGHT_SPREAD_HOURS = 1;

const openAt = (x, y, z) => (OPEN_HOUR + place(x, y, z, 3) * NIGHT_SPREAD_HOURS) / 24;
const closeAt = (x, y, z) => (CLOSE_HOUR + place(x, y, z, 4) * NIGHT_SPREAD_HOURS) / 24;

function closedForNight(x, y, z, days) {
    const clock = days - Math.floor(days);
    return clock < openAt(x, y, z) || clock >= closeAt(x, y, z);
}


// Najwyższy etap, jaki roślina teraz pokazuje: 0 - same liście,
// 1 - pąki (tuż po pobudce), info.last - wszystko.

export function plantSeasonLevel(info, x, y, z, days) {

    const level = info.runs ? yearLevel(info, x, y, z, days) : info.last;

    return info.nightly && level > 1 && closedForNight(x, y, z, days) ? 1 : level;

}

function yearLevel(info, x, y, z, days) {

    const position = yearPosition(days);

    for (const run of info.runs) {

        const inside = mod(position - run.start, YEAR_DAYS);

        if (inside >= run.length) continue;

        const [wake, buds, sleep] = terms(run, x, y, z, scratch);

        if (inside < wake || inside >= sleep) return 0;

        return inside < buds ? 1 : info.last;

    }

    return 0;

}


// Numer bloku, który widać w miejscu (x, y, z) w chwili `days` -
// ten sam albo niższy etap tej samej rośliny.

export function shownPlantId(id, x, y, z, days) {

    const info = INFO.get(id);

    if (!info || info.stage === 0) return id;

    const level = plantSeasonLevel(info, x, y, z, days);

    return level >= info.stage ? id : info.shown ? info.shown[level] : info.firstId + level;

}


// Czas gry (doby) najbliższej zmiany wyglądu tej rośliny po `days`
// (Infinity - nigdy: pierwszy etap wygląda zawsze tak samo).

export function nextPlantChange(id, x, y, z, days) {

    const info = INFO.get(id);

    if (!info || info.stage === 0) return Infinity;

    const position = yearPosition(days);

    let next = Infinity;

    if (info.nightly) {
        const day = Math.floor(days);
        for (const time of [day + openAt(x, y, z), day + closeAt(x, y, z), day + 1 + openAt(x, y, z)]) {
            // (Poza porą roku kwiatów nie widać - nie ma czego zamykać.)
            if (time > days + 1e-9 && time < next && (!info.runs || yearLevel(info, x, y, z, time) > 1)) next = time;
        }
    }

    for (const run of info.runs ?? []) {

        const begin = days - mod(position - run.start, YEAR_DAYS);
        const [wake, buds, sleep] = terms(run, x, y, z, scratch);

        for (const year of [0, YEAR_DAYS]) {
            for (const term of [wake, buds, sleep]) {
                const time = begin + year + term;
                if (time > days + 1e-9 && time < next) next = time;
            }
        }

    }

    return next;

}


// Poza okresem wzrostu roślina odpoczywa. W jego obrębie tempo
// narasta od zera, a na styku sąsiednich dozwolonych pór nie spada.
// Zimujące owoce pozostają na gałęziach bez zawiązywania nowych.
const GROWING = [0, 1, 2];

export function plantGrowthFactor(id, days, weights = seasonBlend(days)) {

    const info = INFO.get(id);
    const allowed = info?.growth ?? info?.seasons ?? GROWING;
    let active = 0;
    for (const i of allowed) active += weights[i];
    const t = Math.max(0, 2 * active - 1);
    return (info?.seasons ? info.boost : 1) * t * t * (3 - 2 * t);

}
