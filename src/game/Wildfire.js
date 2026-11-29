// ------------------------------------------------------------
// POŻAR (1.43.0, część E projektu drewna - docs/pozar.md)
//
// Zasady i liczby: blocks/fireTraits.js. Obraz: rendering/WildfireRenderer.js.
//
// Ogień chodzi po DRZEWACH, nie po blokach. Każde płonące drzewo to
// jeden wpis:
//   { key, x, y, z, species, fate, width, logs, leaves, time, duration,
//     removed, neighbours, cx, cz, radius, low, high }
// Co krok (4 razy na sekundę):
//   - korona płonie: liście znikają od dołu do góry (kilkadziesiąt bloków
//     na krok - bez zacięć),
//   - ogień próbuje przeskoczyć na sąsiednie drzewa (wiatr, pora roku,
//     deszcz, gatunek - fireTraits.spreadChance),
//   - deszcz gasi: drzewo zostaje, jakie było w tej chwili,
//   - na końcu wynik: popiół, zwęglony kikut albo nic (przeżywa).
//
// Skąd ogień: gracz starterem ognia (5 sekund PPM na pniu albo liściach)
// i komenda /pozar. Piorun, iskry z ogniska i sucha trawa - w następnej
// wersji; od tego jest ustawienie świata (mode): 'off' - nic nie płonie,
// 'player' - tylko to, co podpali gracz (i co się od tego zajmie),
// 'full' - także pożary z natury.
//
// Budowle gracza nie płoną: ogień bierze tylko żywe drzewa (to samo
// rozpoznanie, co przy ścinaniu - game/TreeScan.js).
// Zwierzętom nic się nie dzieje. Płonące drzewa nie są w zapisie: po
// wczytaniu świata ogień jest zgaszony (zostaje tylko ustawienie).
//
// 1.43.1: deszcz, mokra ziemia i postęp liczą się przy każdym drzewie
// osobno. Drzewo, którego teren nie jest wczytany (gracz odszedł daleko),
// czeka - nie płonie dalej, nie przeskakuje i nie gaśnie, aż gracz
// wróci. Do 1.43.0 ogień płonął dalej "na niby": bloki poza pamięcią się
// nie zmieniały, a drzewo i tak trafiało na listę spalonych - po powrocie
// stało nietknięte (albo z wiszącymi liśćmi). A deszcz tam, gdzie stał
// gracz, gasił naraz wszystkie pożary w świecie.
//
// 1.48.0 - SUCHA TRAWA I ODRASTANIE:
//   - ogień chodzi też po PŁATACH TRAWY (kwadraty 4 × 4 bloki): płat
//     płonie kilka-kilkanaście sekund, rośliny znikają, trawa zamienia się
//     w spaloną ziemię; płat zapala sąsiednie płaty i drzewa, które w nim
//     stoją, a płonące drzewo - trawę pod sobą. Wpis płatu:
//       { key, px, pz, x, y, z, cells, fuel, time, duration, done, reach }
//     reach - ile jeszcze płatów ogień może przejść od miejsca zapłonu,
//   - drzewo, które przeżyło (albo które ugasił deszcz), pamięta spalone
//     liście (scars) i odzyskuje je wiosną,
//   - po sośnie, sekwoi i eukaliptusie wschodzą sadzonki (seedlings).
//   Scars i seedlings są w zapisie świata.
//
// 1.49.0 - OGIEŃ BEZ GRACZA (uproszczony) i wszystkie rośliny:
//   - z trawą płonie każda roślina, która na niej stoi (także zioła,
//     sadzonki i krzaki z owocami),
//   - ogień, który wyszedł poza wczytany teren (albo którego gracz
//     zostawił, odchodząc), nie czeka w miejscu: trafia na listę `away`.
//     Gdy ten teren znów się wczyta, ogień dopala się tam SZYBKO (drzewo
//     w 3 sekundy, płat trawy w 2) i od razu rozstrzyga, dokąd poszedł
//     dalej - z szansą taką, jakby płonął cały swój czas. Gracz, który
//     wraca, zastaje pogorzelisko albo końcówkę pożaru. Blisko gracza
//     (LIVE_RANGE) ogień z listy płonie zwyczajnie.
//     Wpisy: { t: 'tree' | 'grass' | 'front', x, y, z, reach, ... };
//     'front' - spalone drzewo, którego sąsiedzi nie byli wczytani.
//   - lista `away` jest w zapisie razem z tym, co płonie w chwili zapisu:
//     po wczytaniu świata pożar trwa dalej.
// ------------------------------------------------------------

import { CHUNK_HEIGHT, CHUNK_SIZE } from '../config.js';
import { getBlockId, getBlockTypeById, getBlockDefinition, blockExists, isSoilId, isSolidId, isLeavesId, isLiquidId, isPlantId } from '../blocks/BlockRegistry.js';
import {
    fireTraits, fateOf, burnSeconds, spreadChance, ignitionProblem, SURVIVOR_LOSS, SPREAD_RADIUS, WIND_REACH,
    RAIN_STOPS, FIRE_MODES, DEFAULT_FIRE_MODE, MAX_BURNING, REBURN_DAYS, CROWN_REACH, seasonFire, dampness,
    GRASS_PATCH, MAX_GRASS, GRASS_REACH, TREE_FROM_GRASS, GRASS_FROM_TREE, grassFuel, grassDryness, grassBurnSeconds,
    grassSpreadChance, grassProblem, seedlingsOf, canRegrow, SEEDLING_DAYS, SEEDLING_RADIUS, REGROW_PER_STEP, MAX_SCARS, MAX_SEEDLINGS,
    REGROWTH_SPROUT, REGROWTH_PLANTS, LIGHTNING_IGNITES, LIGHTNING_RADIUS, LIGHTNING_GRACE, sparkChance, SPARK_REACH, STONE_RING,
    METEOR_FIRE_RADIUS, METEOR_TREE, METEOR_GRASS_TRIES
} from '../blocks/fireTraits.js';
import { woodTraits } from '../blocks/woodTraits.js';
import { treeParts } from '../blocks/trees.js';
import { seasonAt } from '../sky/Seasons.js';
import { scanTree, fallingLeaves, treeKind } from './TreeScan.js';
import { treeOf } from './TreeTaps.js';
import { rainAt } from '../world/rain.js';

export const FIRE_STEP_SECONDS = 0.25;
// Ile bloków najwyżej zmienia się w jednym kroku (wszystkie drzewa razem).
export const BLOCKS_PER_STEP = 90;
// Starter ognia: tyle sekund trzeba trzymać PPM.
export const LIGHT_SECONDS = 5;
// Krzew (kosodrzewina): tyle bloków najwyżej zbiera własne przeszukanie.
const SHRUB_LIMIT = 260;
// Tylu sąsiadów pamięta płonące drzewo.
const NEIGHBOUR_LIMIT = 16;
// Sąsiad zajmuje się dopiero, gdy teren tyle bloków wokół niego jest
// wczytany (całe drzewo - inaczej spłonęłaby tylko jego część).
const SPREAD_AREA = 12;
// Kępa liści bez drzewa większa niż tyle bloków zostaje (to czyjaś korona).
const ORPHAN_LIMIT = 300;
const CHARRED = 'charred_log', ASH = 'ash_layer', GRASS = 'grass', BURNT_GROUND = 'burnt_ground', BURNT_GROUND_GREEN = 'burnt_ground_green';
// Trawa: tyle bloków najwyżej zmienia się w jednym kroku (wszystkie płaty razem).
export const GRASS_BLOCKS_PER_STEP = 60;
// Płat trawy szuka darni tyle bloków w górę i w dół od wysokości sąsiada.
const GRASS_STEP = 3;
// Odrastanie i sadzonki: co tyle sekund gry.
const HEAL_SECONDS = 2;
// Ogień z listy `away` bliżej gracza niż tyle bloków płonie zwyczajnie,
// dalej - szybko (gracz i tak go nie ogląda z bliska).
export const LIVE_RANGE = 48;
// Szybkie dopalanie: tyle sekund trwa drzewo i płat trawy.
export const FAST_TREE_SECONDS = 3, FAST_GRASS_SECONDS = 2;
// Najwyżej tyle wpisów czeka na liście i tyle wraca w jednym kroku.
export const MAX_AWAY = 400;
const AWAY_PER_STEP = 6;
// Szansa przez cały czas palenia z szansy na sekundę (boost - ile razy
// krócej trwa szybki ogień).
const boosted = (chance, boost) => boost > 1 ? 1 - (1 - Math.min(1, Math.max(0, chance))) ** boost : chance;
const WINTER = 3;

const keyOf = (x, y, z) => `${x},${y},${z}`;
const patchKey = (px, pz) => `g:${px},${pz}`;
const NEAR = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

// Czy roślina spłonie razem z trawą: od 1.49.0 każda, która stoi na
// trawie - trawy, kwiaty, zioła z paczek roślin, sadzonki, krzaki
// z owocami (decyzja Kamila). Do 1.48.0 zostawało to, co daje plon albo
// rośnie dalej. Pole (rozgrzebana ziemia) dalej się nie pali, więc
// uprawy na polu są bezpieczne.
export function burnsWithGrass(id) {
    return id > 0 && isPlantId(id);
}

// Wierzch trawy w kolumnie (x, z) blisko wysokości yRef: y bloku trawy,
// nad którym nie ma nic pełnego ani wody - albo null.
export function grassTop(world, x, z, yRef, reach = GRASS_STEP) {
    const grass = getBlockId(GRASS);
    for (let y = Math.min(CHUNK_HEIGHT - 2, yRef + reach); y >= Math.max(1, yRef - reach); y--) {
        if (world.getBlockId(x, y, z) !== grass) continue;
        const above = world.getBlockId(x, y + 1, z);
        if (above === 0 || (!isSolidId(above) && !isLiquidId(above))) return y;
    }
    return null;
}

// Płat trawy (px, pz): pola z trawą, liczba roślin, paliwo 0-1, średnia wysokość.
export function scanGrass(world, px, pz, yRef) {
    const cells = [];
    let plants = 0, sum = 0;
    for (let dx = 0; dx < GRASS_PATCH; dx++) for (let dz = 0; dz < GRASS_PATCH; dz++) {
        const x = px * GRASS_PATCH + dx, z = pz * GRASS_PATCH + dz, y = grassTop(world, x, z, yRef);
        if (y === null) continue;
        cells.push({ x, y, z });
        sum += y;
        if (burnsWithGrass(world.getBlockId(x, y + 1, z))) plants++;
    }
    return { cells, plants, fuel: grassFuel(cells.length, plants), y: cells.length ? Math.round(sum / cells.length) : yRef };
}

// Spalone liście jednego drzewa w zapisie: liczba na liść (położenie
// względem podstawy pnia), osobno dla każdego rodzaju liści.
const packLeaf = (dx, dy, dz) => (dx + 64) | ((dz + 64) << 7) | (dy << 14);
const unpackLeaf = (value) => ({ dx: (value & 127) - 64, dz: ((value >> 7) & 127) - 64, dy: value >> 14 });

// Kłoda gatunku `species` najbliżej (x, y, z) - gdy gracz celuje w liście.
export function nearestLog(world, x, y, z, species, reach = 5) {
    let best = null, bestDistance = Infinity;
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) for (let dz = -reach; dz <= reach; dz++) {
        const distance = dx * dx + dy * dy + dz * dz;
        if (distance >= bestDistance) continue;
        const kind = treeKind(world.getBlockId(x + dx, y + dy, z + dz));
        if (kind?.log && kind.tree === species) { best = { x: x + dx, y: y + dy, z: z + dz }; bestDistance = distance; }
    }
    return best;
}

// Najniższa kłoda drzewa, do którego należy kłoda (x, y, z) - po kłodach
// tego samego gatunku stykających się bokiem, rogiem albo krawędzią.
const FOOT_LIMIT = 1500;
export function trunkFeet(world, x, y, z, species, limit = 16) {
    const seen = new Set([keyOf(x, y, z)]), queue = [{ x, y, z }];
    for (let head = 0; head < queue.length && seen.size < FOOT_LIMIT; head++) {
        const cell = queue[head];
        // (Także w górę: zwisający konar łączy się z pniem wyżej niż jego koniec.)
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
            if (!dx && !dy && !dz) continue;
            const nx = cell.x + dx, ny = cell.y + dy, nz = cell.z + dz, key = keyOf(nx, ny, nz);
            if (seen.has(key)) continue;
            const kind = treeKind(world.getBlockId(nx, ny, nz));
            if (!kind?.log || kind.tree !== species) continue;
            seen.add(key); queue.push({ x: nx, y: ny, z: nz });
        }
    }
    // Najniższe kłody (dwie warstwy), od najniższej.
    const low = queue.reduce((min, cell) => Math.min(min, cell.y), Infinity);
    return queue.filter((cell) => cell.y <= low + 1 && (cell.x !== x || cell.y !== y || cell.z !== z)).sort((a, b) => a.y - b.y).slice(0, limit);
}
export function trunkFoot(world, x, y, z, species) {
    return trunkFeet(world, x, y, z, species)[0] ?? null;
}

// Całe drzewo, do którego należy kłoda (x, y, z): { species, logs,
// leaves, width, base } albo null (to nie żywe drzewo).
// seek - od kłody konaru dojść do pnia (zapłon od gracza, pioruna, iskry,
// meteorytu; ogień, który sam się szerzy, bierze tylko pnie - jak dotąd).
export function wholeTree(world, x, y, z, seek = true) {
    const species = treeKind(world.getBlockId(x, y, z))?.log ? treeKind(world.getBlockId(x, y, z)).tree : null;
    if (!species) return null;
    // Do najniższej kłody tego pnia.
    let by = y;
    while (by > 1 && treeKind(world.getBlockId(x, by - 1, z))?.log && treeKind(world.getBlockId(x, by - 1, z)).tree === species) by--;
    let scan = scanTree(world, x, by, z);
    // Kłoda konaru (piorun albo starter trafił w koronę): szukamy pnia, do
    // którego konar należy (1.51.2 - dąb, buk i klon odrzucały taki zapłon).
    if (seek && scan?.living && !scan.prop && !scan.blocked && !scan.trunk) {
        // (Przy samej ziemi leżą też korzenie i przypory - bierzemy tę
        // z najniższych kłód, która jest pniem.)
        for (const foot of trunkFeet(world, x, by, z, species)) {
            const found = scanTree(world, foot.x, foot.y, foot.z);
            if (found?.living && found.trunk && !found.prop) { x = foot.x; by = foot.y; z = foot.z; scan = found; break; }
        }
    }
    if (!scan?.living || scan.prop) return null;
    if (scan.blocked) {
        // Krzew, którego się nie ścina: własne, małe przeszukanie.
        const logs = [], leaves = [], seen = new Set([keyOf(x, by, z)]), queue = [{ x, y: by, z }];
        while (queue.length > 0 && seen.size < SHRUB_LIMIT) {
            const cell = queue.pop();
            const id = world.getBlockId(cell.x, cell.y, cell.z), kind = treeKind(id);
            if (kind?.tree !== species) continue;
            (kind.log ? logs : leaves).push({ ...cell, id });
            for (const [dx, dy, dz] of NEAR) {
                const key = keyOf(cell.x + dx, cell.y + dy, cell.z + dz);
                if (!seen.has(key)) { seen.add(key); queue.push({ x: cell.x + dx, y: cell.y + dy, z: cell.z + dz }); }
            }
        }
        return { species, logs, leaves, width: 1, base: { x, y: by, z } };
    }
    if (!scan.trunk) return null;
    // (Te same kłody bywają w kilku częściach przeszukania - bez powtórek.)
    const unique = new Map();
    for (const cell of [...scan.stump, ...scan.cut, ...scan.falling]) unique.set(keyOf(cell.x, cell.y, cell.z), cell);
    const logs = [...unique.values()];
    // Liście w równej odległości od sąsiada płoną z tym drzewem (inaczej
    // po pożarze obu wisiałyby w powietrzu).
    const leaves = fallingLeaves(world, species, logs, [], true);
    const base = scan.cut.reduce((best, cell) => (cell.x < best.x || (cell.x === best.x && cell.z < best.z) ? cell : best), scan.cut[0] ?? { x, y: by, z });
    return { species, logs, leaves, width: scan.width, base: { x: base.x, y: by, z: base.z } };
}

// Jak daleko od trafionego liścia piorun szuka kłody tego drzewa.
const LIGHTNING_LOG_REACH = 12;

export class Wildfire {

    constructor(game, saved = null) {
        this.game = game;
        this.mode = Object.hasOwn(FIRE_MODES, saved?.mode ?? '') ? saved.mode : DEFAULT_FIRE_MODE;
        // Płonące drzewa: klucz -> wpis.
        this.trees = new Map();
        // To, co widać (także u gości w grze ze znajomymi): klucz -> { x, y, z, radius, height, left }.
        this.flames = new Map();
        // Spalone niedawno: klucz -> doba, od której mogą płonąć znowu.
        this.burnt = new Map();
        // Płonące płaty trawy: klucz -> wpis.
        this.grass = new Map();
        // Drzewa czekające na liście i miejsca, gdzie wzejdą sadzonki (w zapisie).
        this.scars = restoreScars(saved?.scars);
        this.seedlings = restoreSeedlings(saved?.seedlings);
        // Ogień poza wczytanym terenem (w zapisie; po wczytaniu świata także
        // to, co płonęło w chwili zapisu).
        this.away = restoreAway(saved?.away);
        this.version = 0;
        // Wersja tego, co trafia do zapisu (ustawienie, scars, seedlings).
        this.settingsVersion = 0;
        this.pending = 0;
        this.second = 0;
        this.heal = 0;
        this.hold = { key: null, time: 0, noticeAt: 0 };
        // Ogniska, przy których gracz dostał już ostrzeżenie o iskrach.
        this.warned = new WeakSet();
        this.random = Math.random;
    }

    getState() {
        return {
            mode: this.mode,
            scars: this.scars.map((scar) => ({ x: scar.x, y: scar.y, z: scar.z, species: scar.species, day: scar.day, leaves: scar.leaves.map(([id, cells]) => [id, [...cells]]) })),
            seedlings: this.seedlings.map((seed) => ({ ...seed })),
            // To, co płonie teraz, po wczytaniu świata płonie dalej.
            away: [
                ...this.away.map((entry) => ({ ...entry })),
                ...[...this.trees.values()].filter((burn) => !burn.ending).map((burn) => ({ t: 'tree', x: burn.x, y: burn.y, z: burn.z, reach: burn.reach, ...(burn.grace > 0 ? { grace: Math.ceil(burn.grace) } : {}) })),
                ...[...this.grass.values()].map((burn) => ({ t: 'grass', x: burn.px * GRASS_PATCH, y: burn.y - 1, z: burn.pz * GRASS_PATCH, reach: burn.reach }))
            ].slice(-MAX_AWAY)
        };
    }

    // Czy (x, z) jest blisko gracza - tam ogień płonie zwyczajnie.
    nearPlayer(x, z) {
        const pos = this.game.player?.pos;
        return !pos || Math.hypot(pos.x - x, pos.z - z) <= LIVE_RANGE;
    }

    // Ogień idzie tam, gdzie teren nie jest wczytany: wpis na później.
    sendAway(entry) {
        this.away.push(entry);
        if (this.away.length > MAX_AWAY) this.away.splice(0, this.away.length - MAX_AWAY);
        this.settingsVersion++;
    }
    changed() { this.version++; }
    // Ile wszystkiego płonie (drzewa i płaty trawy).
    get burning() { return this.trees.size + this.grass.size; }

    setMode(mode) {
        if (!Object.hasOwn(FIRE_MODES, mode) || mode === this.mode) return false;
        this.mode = mode;
        this.settingsVersion++;
        if (mode === 'off') this.putOutAll();
        return true;
    }

    // Pogoda przy drzewie w (x, z): deszcz i mokra ziemia tam, nie przy graczu.
    weather(x, z) {
        const game = this.game;
        const wetness = typeof game.wetnessAt === 'function' ? game.wetnessAt(x, z) : game.weather?.wetness;
        return {
            days: game.time?.days ?? 0,
            rain: rainAt(game, x, z),
            wetness: Number.isFinite(wetness) ? wetness : 0,
            wind: game.weather?.wind ?? null
        };
    }

    // Suchość trawy w (x, z): pora roku, deszcz, mokra ziemia, klimat
    // miejsca i śnieg (śnieg - tam, gdzie stoi gracz).
    dryness(x, z, weather = this.weather(x, z)) {
        const game = this.game, generator = game.world?.generator;
        const humidity = generator?.humidityAt?.(x, z), warmth = generator?.temperatureAt?.(x, z);
        return grassDryness({
            days: weather.days, rain: weather.rain, wetness: weather.wetness,
            humidity: Number.isFinite(humidity) ? humidity : 0, warmth: Number.isFinite(warmth) ? warmth : 0,
            snow: game.weather?.snowCover ?? 0
        });
    }

    // Czy teren w prostokącie [x0, x1] x [z0, z1] jest wczytany.
    loaded(x0, z0, x1, z1) {
        const world = this.game.world;
        if (typeof world.getChunk !== 'function') return true;
        for (let cx = Math.floor(x0 / CHUNK_SIZE); cx <= Math.floor(x1 / CHUNK_SIZE); cx++) {
            for (let cz = Math.floor(z0 / CHUNK_SIZE); cz <= Math.floor(z1 / CHUNK_SIZE); cz++) if (!world.getChunk(cx, cz)) return false;
        }
        return true;
    }

    // Czy całe płonące drzewo (pień i korona) jest w wczytanym terenie.
    treeLoaded(burn) {
        if (!burn.area) {
            let x0 = burn.x, x1 = burn.x, z0 = burn.z, z1 = burn.z;
            for (const cell of burn.logs) { x0 = Math.min(x0, cell.x); x1 = Math.max(x1, cell.x); z0 = Math.min(z0, cell.z); z1 = Math.max(z1, cell.z); }
            for (const cell of burn.leaves) { x0 = Math.min(x0, cell.x); x1 = Math.max(x1, cell.x); z0 = Math.min(z0, cell.z); z1 = Math.max(z1, cell.z); }
            burn.area = { x0, z0, x1, z1 };
        }
        return this.loaded(burn.area.x0, burn.area.z0, burn.area.x1, burn.area.z1);
    }

    // Podpala drzewo z kłodą albo liściem w (x, y, z).
    //   source - 'player', 'spread', 'command', później 'lightning'...
    //   reach  - ile płatów trawy ogień może jeszcze przejść od tego drzewa.
    // Zwraca { ok: true, tree } albo { ok: false, reason }.
    //   fast   - szybkie dopalanie ognia, który płonął bez gracza.
    ignite(x, y, z, source = 'player', force = false, reach = GRASS_REACH, fast = false) {
        const game = this.game, world = game.world;
        if (game.net?.isClient) return { ok: false, reason: 'Pożarem rządzi gospodarz gry' };
        if (this.mode === 'off' && !force) return { ok: false, reason: 'Pożary są w tym świecie wyłączone' };
        const kind = treeKind(world.getBlockId(x, y, z));
        if (!kind) return { ok: false, reason: null };
        const log = kind.log ? { x, y, z } : nearestLog(world, x, y, z, kind.tree);
        if (!log) return { ok: false, reason: 'Te liście nie należą do żadnego drzewa' };
        const traits = fireTraits(kind.tree), weather = this.weather(x + 0.5, z + 0.5);
        if (!force) {
            const problem = source === 'spread' ? (traits.ease <= 0 ? 'mokre' : null) : ignitionProblem(kind.tree, weather.days, weather.rain, weather.wetness);
            if (problem) return { ok: false, reason: problem };
        }
        else if (traits.ease <= 0) return { ok: false, reason: 'To drzewo jest nasiąknięte wodą - nie zapali się' };
        if (this.trees.size >= MAX_BURNING) return { ok: false, reason: 'Płonie już tyle drzew, ile ogień udźwignie' };
        const tree = wholeTree(world, log.x, log.y, log.z, source !== 'spread');
        if (!tree) return { ok: false, reason: 'To nie żywe drzewo - nie zajmie się' };
        const key = keyOf(tree.base.x, tree.base.y, tree.base.z);
        if (this.trees.has(key)) return { ok: false, reason: 'To drzewo już płonie' };
        if ((this.burnt.get(key) ?? -Infinity) > weather.days) return { ok: false, reason: 'To drzewo dopiero co się paliło' };

        // Liście płoną od dołu do góry (z odrobiną bałaganu).
        const leaves = tree.leaves.map((leaf) => ({ x: leaf.x, y: leaf.y, z: leaf.z, order: leaf.y + this.random() * 2.5 })).sort((a, b) => a.order - b.order);
        let low = tree.base.y, high = tree.base.y, radius = 1;
        for (const cell of [...tree.logs, ...leaves]) {
            if (cell.y > high) high = cell.y;
            radius = Math.max(radius, Math.abs(cell.x - tree.base.x), Math.abs(cell.z - tree.base.z));
        }
        const fate = fateOf(tree.species, tree.width, tree.logs.length);
        const burn = {
            key, x: tree.base.x, y: tree.base.y, z: tree.base.z, species: tree.species, fate, width: tree.width,
            logs: tree.logs.map((cell) => ({ x: cell.x, y: cell.y, z: cell.z })), leaves,
            time: 0, duration: fast ? FAST_TREE_SECONDS : burnSeconds(leaves.length), removed: 0, source,
            boost: fast ? burnSeconds(leaves.length) / FAST_TREE_SECONDS : 1,
            target: Math.round(leaves.length * (fate === 'survive' ? SURVIVOR_LOSS : 1)),
            radius: Math.min(12, radius + 0.5), low, high, neighbours: null, ending: null,
            // Spalone liście (x, y, z, numer bloku - po kolei) i zasięg ognia w trawie.
            lost: [], reach: Math.max(0, reach)
        };
        this.trees.set(key, burn);
        this.showFlames(burn);
        this.version++;
        this.settingsVersion++;
        game.achieve?.('treeIgnited', { species: tree.species, fate, source, burning: this.trees.size });
        return { ok: true, tree: burn };
    }

    showFlames(burn) {
        this.flames.set(burn.key, { key: burn.key, x: burn.x, y: burn.y, z: burn.z, radius: burn.radius, height: Math.max(2, burn.high - burn.y + 1),
            left: Math.max(0, Math.round(burn.duration - burn.time)) });
    }

    // Sąsiednie drzewa: najniższe kłody w kolumnach wokół (raz, przy pierwszej próbie).
    findNeighbours(burn) {
        const world = this.game.world, reach = Math.ceil(SPREAD_RADIUS + Math.min(CROWN_REACH, burn.radius) + WIND_REACH);
        const own = new Set(burn.logs.map((cell) => keyOf(cell.x, cell.y, cell.z)));
        const found = new Map();
        const top = Math.min(CHUNK_HEIGHT - 1, burn.high + 4), bottom = Math.max(1, burn.low - 6);
        for (let dx = -reach; dx <= reach; dx++) for (let dz = -reach; dz <= reach; dz++) {
            const distance = Math.hypot(dx, dz);
            if (distance > reach || distance < 1) continue;
            const x = burn.x + dx, z = burn.z + dz;
            for (let y = bottom; y <= top; y++) {
                const kind = treeKind(world.getBlockId(x, y, z));
                if (!kind?.log || own.has(keyOf(x, y, z))) continue;
                // Jedno drzewo - jeden wpis (kłody tego samego gatunku obok siebie).
                const cell = `${kind.tree}:${Math.round(x / 3)}:${Math.round(z / 3)}`;
                const old = found.get(cell);
                if (!old || distance < old.distance) found.set(cell, { x, y, z, species: kind.tree, dx, dz, distance });
                break;
            }
        }
        burn.neighbours = [...found.values()].sort((a, b) => a.distance - b.distance).slice(0, NEIGHBOUR_LIMIT);
        // Część okolicy nie była wczytana - tam drzew nie widać.
        burn.partial = !this.loaded(burn.x - reach, burn.z - reach, burn.x + reach, burn.z + reach);
    }

    // Ogień z listy `away` wraca tam, gdzie teren znów jest wczytany:
    // blisko gracza płonie zwyczajnie, dalej dopala się szybko.
    resumeAway() {
        const game = this.game;
        if (game.net?.isClient || this.away.length === 0) return 0;
        let done = 0;
        for (const entry of [...this.away]) {
            if (done >= AWAY_PER_STEP) break;
            const R = entry.t === 'grass' ? GRASS_PATCH + 1 : 13 + SPREAD_RADIUS;
            if (!this.loaded(entry.x - R, entry.z - R, entry.x + R, entry.z + R)) continue;
            const drop = () => { const index = this.away.indexOf(entry); if (index >= 0) this.away.splice(index, 1); this.settingsVersion++; };
            const weather = this.weather(entry.x + 0.5, entry.z + 0.5);
            // W deszczu ogień zgasł, zanim ktokolwiek wrócił.
            // (Drzewo trafione piorunem płonie w deszczu jeszcze chwilę - grace.)
            if ((weather.rain >= RAIN_STOPS && !(entry.grace > 0)) || this.mode === 'off') { drop(); continue; }
            const fast = !this.nearPlayer(entry.x, entry.z);
            if (entry.t === 'front') {
                drop(); done++;
                const burn = { x: entry.x, y: entry.y, z: entry.z, logs: [], radius: entry.radius ?? 3, low: entry.y, high: entry.high ?? entry.y + 12, neighbours: null };
                this.findNeighbours(burn);
                for (const near of burn.neighbours) {
                    if (this.trees.size >= MAX_BURNING) break;
                    const chance = boosted(spreadChance({ species: near.species, dx: near.dx, dz: near.dz, distance: near.distance, crown: burn.radius, ...weather }), entry.seconds ?? 30);
                    if (chance > 0 && this.random() < chance) this.ignite(near.x, near.y, near.z, 'spread', false, entry.reach, fast);
                }
                continue;
            }
            const result = entry.t === 'tree'
                ? this.ignite(entry.x, entry.y, entry.z, 'spread', true, entry.reach, fast)
                : this.igniteGrass(entry.x, entry.y, entry.z, 'spread', false, entry.reach, null, fast);
            // Limit płonących naraz: wpis czeka na swoją kolej.
            if (!result.ok && /udźwignie/.test(result.reason ?? '')) continue;
            drop();
            if (result.ok && entry.grace > 0 && result.tree) result.tree.grace = entry.grace;
            if (result.ok) done++;
        }
        return done;
    }

    // Gasi drzewo: zostaje, jakie jest. Żyje dalej, więc spalone liście
    // odrosną mu wiosną.
    putOut(burn, notice = false) {
        if (!this.trees.delete(burn.key)) return;
        this.flames.delete(burn.key);
        this.burnt.set(burn.key, (this.game.time?.days ?? 0) + REBURN_DAYS);
        if (!burn.ending) this.scar(burn);
        this.version++;
        if (notice) this.game.sounds?.play('sizzle', { position: { x: burn.x + 0.5, y: burn.y + 2, z: burn.z + 0.5 } });
    }
    // Gasi płat trawy: zostaje wypalony tyle, ile zdążył.
    putOutGrass(burn, notice = false) {
        if (!this.grass.delete(burn.key)) return;
        this.flames.delete(burn.key);
        this.burnt.set(burn.key, (this.game.time?.days ?? 0) + REBURN_DAYS);
        this.version++;
        if (notice) this.game.sounds?.play('sizzle', { position: { x: burn.x + 0.5, y: burn.y + 0.5, z: burn.z + 0.5 }, volume: 0.6 });
    }
    putOutAll() {
        for (const burn of [...this.trees.values()]) this.putOut(burn);
        for (const burn of [...this.grass.values()]) this.putOutGrass(burn);
        if (this.away.length > 0) { this.away.length = 0; this.settingsVersion++; }
    }

    // ---------------- Sucha trawa ----------------

    // Podpala płat trawy, w którym leży (x, z); y - wysokość trawy w tym
    // miejscu (blok trawy albo roślina na nim).
    //   reach - ile płatów ogień może jeszcze przejść,
    //   roll  - gdy podane: ogień zajmuje płat tylko z szansą
    //           roll × paliwo × suchość (przeskok z sąsiada albo z drzewa).
    // Zwraca { ok: true, grass } albo { ok: false, reason }.
    igniteGrass(x, y, z, source = 'player', force = false, reach = GRASS_REACH, roll = null, fast = false) {
        const game = this.game, world = game.world;
        if (game.net?.isClient) return { ok: false, reason: 'Pożarem rządzi gospodarz gry' };
        if (this.mode === 'off' && !force) return { ok: false, reason: 'Pożary są w tym świecie wyłączone' };
        const px = Math.floor(x / GRASS_PATCH), pz = Math.floor(z / GRASS_PATCH), key = patchKey(px, pz);
        if (this.grass.has(key)) return { ok: false, reason: 'Ta trawa już płonie' };
        if (this.grass.size >= MAX_GRASS) return { ok: false, reason: 'Płonie już tyle trawy, ile ogień udźwignie' };
        const x0 = px * GRASS_PATCH, z0 = pz * GRASS_PATCH;
        if (!this.loaded(x0 - 1, z0 - 1, x0 + GRASS_PATCH, z0 + GRASS_PATCH)) return { ok: false, reason: null };
        const scan = scanGrass(world, px, pz, y);
        if (scan.cells.length === 0) return { ok: false, reason: source === 'spread' ? null : 'Tu nie ma trawy, która mogłaby płonąć' };
        const weather = this.weather(x0 + 2, z0 + 2), dryness = this.dryness(x0 + 2, z0 + 2, weather);
        if (!force) {
            const problem = grassProblem(scan.fuel, dryness, weather.rain);
            if (problem) return { ok: false, reason: problem };
        }
        if (roll !== null && !(this.random() < roll * scan.fuel * dryness)) return { ok: false, reason: null };
        // Pola wypalają się w przypadkowej kolejności.
        const cells = scan.cells.map((cell) => ({ ...cell, order: this.random() })).sort((a, b) => a.order - b.order);
        const burn = {
            key, px, pz, x: x0 + 1, y: scan.y + 1, z: z0 + 1, cells, plants: scan.plants, fuel: scan.fuel,
            time: 0, duration: fast ? FAST_GRASS_SECONDS : grassBurnSeconds(scan.fuel), done: 0, reach: Math.max(0, reach), source, near: null, trunks: null,
            boost: fast ? grassBurnSeconds(scan.fuel) / FAST_GRASS_SECONDS : 1
        };
        this.grass.set(key, burn);
        this.showGrassFlames(burn);
        this.version++;
        this.settingsVersion++;
        game.achieve?.('grassIgnited', { source, burning: this.grass.size, fuel: scan.fuel });
        return { ok: true, grass: burn };
    }

    showGrassFlames(burn) {
        this.flames.set(burn.key, { key: burn.key, x: burn.x, y: burn.y, z: burn.z, radius: 2.4, height: 1.6, left: Math.max(0, Math.round(burn.duration - burn.time)) });
    }

    // Co wokół płonącego płatu może się zająć (raz): sąsiednie płaty
    // z paliwem i pnie drzew stojących w płacie albo tuż przy nim.
    findAround(burn) {
        const world = this.game.world;
        burn.near = [];
        for (const [dx, dz] of AROUND) {
            const nx = (burn.px + dx) * GRASS_PATCH, nz = (burn.pz + dz) * GRASS_PATCH;
            // Sąsiad poza wczytanym terenem: nie wiadomo, co tam rośnie -
            // liczymy jak zwykłą łąkę, a prawdę sprawdzi się po wczytaniu.
            if (!this.loaded(nx - 1, nz - 1, nx + GRASS_PATCH, nz + GRASS_PATCH)) { burn.near.push({ dx, dz, fuel: 0.7, y: burn.y - 1, away: true }); continue; }
            const scan = scanGrass(world, burn.px + dx, burn.pz + dz, burn.y - 1);
            if (scan.fuel > 0) burn.near.push({ dx, dz, fuel: scan.fuel, y: scan.y });
        }
        burn.trunks = [];
        const x0 = burn.px * GRASS_PATCH, z0 = burn.pz * GRASS_PATCH, seen = new Set();
        for (let x = x0 - 1; x <= x0 + GRASS_PATCH; x++) for (let z = z0 - 1; z <= z0 + GRASS_PATCH; z++) {
            for (let y = burn.y - GRASS_STEP; y <= burn.y + GRASS_STEP; y++) {
                const kind = treeKind(world.getBlockId(x, y, z));
                if (!kind?.log) continue;
                // Jedno drzewo - jeden wpis (gruby pień to kilka kolumn).
                const cell = `${kind.tree}:${Math.round(x / 3)}:${Math.round(z / 3)}`;
                if (!seen.has(cell)) { seen.add(cell); burn.trunks.push({ x, y, z, species: kind.tree }); }
                break;
            }
        }
    }

    // Krok płonącej trawy. budget - ile bloków wolno jeszcze zmienić.
    stepGrass(seconds, spreadNow, days) {
        const game = this.game, world = game.world;
        const grass = getBlockId(GRASS);
        let budget = GRASS_BLOCKS_PER_STEP;
        for (const burn of [...this.grass.values()]) {
            const x0 = burn.px * GRASS_PATCH, z0 = burn.pz * GRASS_PATCH;
            // Teren zniknął z pamięci (gracz odszedł): ogień dopali się,
            // gdy teren wróci.
            if (!this.loaded(x0 - 1, z0 - 1, x0 + GRASS_PATCH, z0 + GRASS_PATCH)) {
                this.grass.delete(burn.key); this.flames.delete(burn.key); this.version++;
                this.sendAway({ t: 'grass', x: x0, y: burn.y - 1, z: z0, reach: burn.reach });
                continue;
            }
            const weather = this.weather(x0 + 2, z0 + 2);
            if (weather.rain >= RAIN_STOPS) { this.putOutGrass(burn, true); game.achieve?.('fireRainedOut', { species: null, grass: true }); continue; }
            burn.time += seconds;
            // Pola: tyle powinno już być wypalone.
            const due = Math.min(burn.cells.length, Math.ceil(burn.cells.length * Math.min(1, burn.time / burn.duration)));
            while (burn.done < due && budget > 0) {
                const cell = burn.cells[burn.done++];
                if (world.getBlockId(cell.x, cell.y, cell.z) !== grass) continue;
                if (burnsWithGrass(world.getBlockId(cell.x, cell.y + 1, cell.z))) { world.setBlock(cell.x, cell.y + 1, cell.z, null); budget--; }
                world.setBlock(cell.x, cell.y, cell.z, BURNT_GROUND);
                budget--;
            }
            if (spreadNow) {
                if (!burn.near) this.findAround(burn);
                const dryness = this.dryness(x0 + 2, z0 + 2, weather);
                // Sąsiednie płaty.
                if (burn.reach > 0) for (const near of burn.near) {
                    if (near.done || this.grass.size >= MAX_GRASS) continue;
                    const chance = boosted(grassSpreadChance({ fuel: near.fuel, dryness, dx: near.dx, dz: near.dz, wind: weather.wind }), burn.boost);
                    if (!(chance > 0) || !(this.random() < chance)) continue;
                    near.done = true;
                    const nx = (burn.px + near.dx) * GRASS_PATCH, nz = (burn.pz + near.dz) * GRASS_PATCH;
                    if (near.away) { this.sendAway({ t: 'grass', x: nx, y: near.y, z: nz, reach: burn.reach - 1 }); continue; }
                    const result = this.igniteGrass(nx, near.y, nz, 'spread', false, burn.reach - 1, null, burn.boost > 1 && !this.nearPlayer(nx, nz));
                    if (result.ok) game.achieve?.('grassSpread', { burning: this.grass.size });
                }
                // Drzewa w płacie: zajmują się od trawy pod sobą.
                const wet = seasonFire(days) * dampness(weather.rain, weather.wetness);
                for (const trunk of burn.trunks) {
                    if (trunk.done || this.trees.size >= MAX_BURNING) continue;
                    if (!(this.random() < boosted(TREE_FROM_GRASS * fireTraits(trunk.species).ease * wet, burn.boost))) continue;
                    trunk.done = true;
                    if (!this.loaded(trunk.x - SPREAD_AREA, trunk.z - SPREAD_AREA, trunk.x + SPREAD_AREA, trunk.z + SPREAD_AREA)) { this.sendAway({ t: 'tree', x: trunk.x, y: trunk.y, z: trunk.z, reach: burn.reach - 1 }); continue; }
                    const result = this.ignite(trunk.x, trunk.y, trunk.z, 'spread', false, burn.reach - 1, burn.boost > 1 && !this.nearPlayer(trunk.x, trunk.z));
                    if (result.ok) game.achieve?.('treeFromGrass', { species: trunk.species });
                }
            }
            if (burn.time >= burn.duration && burn.done >= burn.cells.length) {
                this.grass.delete(burn.key);
                this.flames.delete(burn.key);
                this.burnt.set(burn.key, days + REBURN_DAYS);
                this.version++;
                this.settingsVersion++;
                game.achieve?.('grassBurnt', { source: burn.source, cells: burn.cells.length });
            }
            else if (spreadNow) { this.showGrassFlames(burn); this.version++; }
        }
    }

    // ---------------- Ogień z natury (1.50.0) ----------------

    // Czy w tym świecie ogień bierze się też z natury.
    get natural() { return this.mode === 'full' && !this.game.net?.isClient; }

    // Najwyższe drzewo w promieniu `radius` od (x, z): { x, y, z } jego
    // najwyższego bloku albo null. ground - wysokość ziemi w tym miejscu.
    tallestTree(x, z, ground, radius = LIGHTNING_RADIUS) {
        const world = this.game.world;
        let best = null;
        for (let dx = -radius; dx <= radius; dx++) for (let dz = -radius; dz <= radius; dz++) {
            if (dx * dx + dz * dz > radius * radius) continue;
            for (let y = Math.min(CHUNK_HEIGHT - 1, ground + 70); y >= Math.max(1, ground - 6); y--) {
                const id = world.getBlockId(x + dx, y, z + dz);
                if (id === 0) continue;
                if (treeKind(id) && (!best || y > best.y)) best = { x: x + dx, y, z: z + dz };
                break;
            }
        }
        return best;
    }

    // Piorun uderzył w ziemię w (x, z). force - bez losu i bez względu na
    // pogodę i ustawienie (/pozar piorun). Zwraca wynik zapłonu albo null.
    lightning(x, z, force = false) {
        const game = this.game, world = game.world;
        if (!force && !this.natural) return null;
        x = Math.floor(x); z = Math.floor(z);
        const R = LIGHTNING_RADIUS + SPREAD_AREA;
        if (!this.loaded(x - R, z - R, x + R, z + R)) return null;
        if (!force && !(this.random() < LIGHTNING_IGNITES)) return null;
        const ground = world.getGroundY(x, z);
        let tree = this.tallestTree(x, z, ground);
        // Czubek korony bywa daleko od najbliższej kłody (klon, oliwka):
        // szukamy kłody tego drzewa szerzej niż przy celowaniu starterem.
        if (tree) {
            const kind = treeKind(world.getBlockId(tree.x, tree.y, tree.z));
            if (kind && !kind.log) tree = nearestLog(world, tree.x, tree.y, tree.z, kind.tree, LIGHTNING_LOG_REACH) ?? tree;
        }
        // Piorun zapala drzewo bez względu na deszcz i wilgoć (baobabu nie).
        let result = tree ? this.ignite(tree.x, tree.y, tree.z, 'lightning', true) : null, target = 'tree';
        if (result?.ok && this.weather(x + 0.5, z + 0.5).rain >= RAIN_STOPS) result.tree.grace = LIGHTNING_GRACE;
        // Drzewo się nie zajęło (krzak, baobab, mokre) - zostaje trawa.
        if (!result?.ok) {
            const grass = this.igniteGrass(x, ground - 1, z, 'lightning', force);
            if (grass.ok || !result) { result = grass; target = 'grass'; }
        }
        if (result.ok) game.achieve?.('lightningFire', { tree: target === 'tree', species: result.tree?.species ?? null, distance: this.playerDistance(x, z) });
        return { ...result, target };
    }

    playerDistance(x, z) {
        const pos = this.game.player?.pos;
        return pos ? Math.hypot(pos.x - x, pos.z - z) : Infinity;
    }

    // Czy ognisko stoi bezpiecznie: nie na ziemi (kamień, piasek, żwir...)
    // albo w kręgu z kamieni. Zwraca powód słowami albo null (iskry groźne).
    campfireSafe(fire) {
        const world = this.game.world;
        if (!isSoilId(world.getBlockId(fire.x, fire.y - 1, fire.z))) return 'stoi nie na ziemi';
        let stones = 0;
        for (const [dx, dz] of AROUND) {
            const id = world.getBlockId(fire.x + dx, fire.y, fire.z + dz);
            if (id !== 0 && isSolidId(id) && getBlockDefinition(getBlockTypeById(id))?.sound === 'stone') stones++;
        }
        return stones >= STONE_RING ? 'stoi w kręgu z kamieni' : null;
    }

    // Szansa na sekundę, że z ogniska poleci iskra (0 - bezpieczne).
    sparkRisk(fire) {
        if (fire.phase !== 'burning' || !fire.logs?.length) return 0;
        const weather = this.weather(fire.x + 0.5, fire.z + 0.5);
        const sparks = woodTraits(fire.logs[fire.logs.length - 1].wood).sparks ?? 0;
        const chance = sparkChance({ sparks, wind: weather.wind?.speed ?? 0, dryness: this.dryness(fire.x + 0.5, fire.z + 0.5, weather), rain: fire.rain ?? weather.rain });
        return chance > 0 && !this.campfireSafe(fire) ? chance : 0;
    }

    // Płonące ognisko (game/Campfires.js woła co klatkę): iskra z wiatrem.
    // force - iskra leci teraz (/pozar iskra). Zwraca wynik zapłonu albo null.
    campfireSparks(fire, dt, force = false) {
        const game = this.game, world = game.world;
        if (!force && !this.natural) return null;
        const risk = force ? 1 : this.sparkRisk(fire);
        if (!(risk > 0)) return null;
        // Ostrzeżenie raz na ognisko, gdy gracz stoi obok.
        if (!force && !this.warned.has(fire) && this.playerDistance(fire.x, fire.z) < 8) {
            this.warned.add(fire);
            game.onNotice?.('Sucho i wieje - iskry z tego ogniska mogą zapalić okolicę. Bezpieczne jest ognisko na kamieniu, piasku albo w kręgu z kamieni.');
        }
        if (!force && !(this.random() < risk * Math.max(0, dt))) return null;
        const wind = game.weather?.wind, speed = wind?.speed > 0.2 ? wind.speed : 0;
        const angle = (speed ? Math.atan2(wind.z, wind.x) : this.random() * Math.PI * 2) + (this.random() - 0.5) * 0.7;
        const distance = SPARK_REACH[0] + this.random() * (SPARK_REACH[1] - SPARK_REACH[0]);
        const x = fire.x + Math.round(Math.cos(angle) * distance), z = fire.z + Math.round(Math.sin(angle) * distance);
        if (!this.loaded(x - SPREAD_AREA, z - SPREAD_AREA, x + SPREAD_AREA, z + SPREAD_AREA)) return null;
        // Iskra spada na drzewo (liście albo pień w tej kolumnie) albo w trawę.
        let result = null;
        for (let y = fire.y + 8; y >= fire.y - 2 && !result; y--) if (treeKind(world.getBlockId(x, y, z))) result = { ...this.ignite(x, y, z, 'campfire'), target: 'tree' };
        result ??= { ...this.igniteGrass(x, fire.y - 1, z, 'campfire'), target: 'grass' };
        if (result.ok) {
            game.achieve?.('sparkFire', { target: result.target, wood: fire.logs[fire.logs.length - 1]?.wood ?? null });
            if (this.playerDistance(fire.x, fire.z) < 24) game.onNotice?.(result.target === 'tree' ? 'Iskra z ogniska zapaliła drzewo!' : 'Iskra z ogniska zapaliła trawę!');
        }
        return result;
    }

    // Meteoryt uderzył w (x, y, z): zapala drzewa i trawę wokół krateru.
    // Zwraca { trees, grass } - ile się zajęło.
    meteor(x, y, z, force = false) {
        if (!force && !this.natural) return { trees: 0, grass: 0 };
        const R = METEOR_FIRE_RADIUS + SPREAD_AREA;
        if (!this.loaded(x - R, z - R, x + R, z + R)) return { trees: 0, grass: 0 };
        let trees = 0, grass = 0;
        const burn = { x, y, z, logs: [], radius: CROWN_REACH, low: y, high: y + 30, neighbours: null };
        this.findNeighbours(burn);
        for (const near of burn.neighbours) {
            if (near.distance > METEOR_FIRE_RADIUS || !(this.random() < METEOR_TREE)) continue;
            if (this.ignite(near.x, near.y, near.z, 'meteor').ok) trees++;
        }
        for (let k = 0; k < METEOR_GRASS_TRIES; k++) {
            const angle = this.random() * Math.PI * 2, distance = 6 + this.random() * (METEOR_FIRE_RADIUS - 6);
            const gx = x + Math.round(Math.cos(angle) * distance), gz = z + Math.round(Math.sin(angle) * distance);
            if (this.igniteGrass(gx, this.game.world.getGroundY(gx, gz) - 1, gz, 'meteor').ok) grass++;
        }
        if (trees + grass > 0) this.game.achieve?.('meteorFire', { trees, grass });
        return { trees, grass };
    }

    // ---------------- Po pożarze ----------------

    // Drzewo żyje dalej: zapamiętuje spalone liście - odrosną wiosną.
    scar(burn) {
        if (!burn.lost?.length) return;
        const groups = new Map();
        for (let i = 0; i < burn.lost.length; i += 4) {
            const dx = burn.lost[i] - burn.x, dy = burn.lost[i + 1] - burn.y, dz = burn.lost[i + 2] - burn.z;
            if (dx < -64 || dx > 63 || dz < -64 || dz > 63 || dy < 0 || dy >= CHUNK_HEIGHT) continue;
            const id = burn.lost[i + 3];
            if (!groups.has(id)) groups.set(id, []);
            groups.get(id).push(packLeaf(dx, dy, dz));
        }
        if (groups.size === 0) return;
        // Drugi pożar przed wiosną: liście z pierwszego dalej czekają (do
        // 1.51.1 nowy wpis kasował stary).
        for (const old of this.scars) {
            if (old.x !== burn.x || old.y !== burn.y || old.z !== burn.z) continue;
            for (const [id, cells] of old.leaves) {
                const merged = groups.get(id) ?? [];
                const have = new Set(merged);
                for (const cell of cells) if (!have.has(cell)) { have.add(cell); merged.push(cell); }
                groups.set(id, merged);
            }
        }
        this.scars = this.scars.filter((scar) => !(scar.x === burn.x && scar.y === burn.y && scar.z === burn.z));
        this.scars.push({ x: burn.x, y: burn.y, z: burn.z, species: burn.species, day: this.game.time?.days ?? 0, leaves: [...groups.entries()] });
        if (this.scars.length > MAX_SCARS) this.scars.splice(0, this.scars.length - MAX_SCARS);
        this.settingsVersion++;
    }

    // Drzewo ścięto (Felling.js): cells - przekrój i pniak. Liście, które
    // miały mu odrosnąć po pożarze, już nie wrócą (do 1.51.1 wiosną
    // wyrastała korona w powietrzu nad pniakiem).
    treeFelled(cells) {
        if (this.scars.length === 0 || !cells?.length) return 0;
        const columns = new Set(cells.map((cell) => `${cell.x},${cell.z}`));
        const before = this.scars.length;
        this.scars = this.scars.filter((scar) => !columns.has(`${scar.x},${scar.z}`));
        if (this.scars.length !== before) this.settingsVersion++;
        return before - this.scars.length;
    }

    // Po sośnie, sekwoi i eukaliptusie wzejdą sadzonki.
    sow(burn) {
        const count = seedlingsOf(burn.species, this.random);
        if (count <= 0 || !blockExists(treeParts(burn.species).sapling)) return;
        const days = this.game.time?.days ?? 0;
        for (let i = 0; i < count; i++) {
            this.seedlings.push({ x: burn.x, y: burn.y, z: burn.z, species: burn.species, day: days + SEEDLING_DAYS[0] + this.random() * (SEEDLING_DAYS[1] - SEEDLING_DAYS[0]) });
        }
        if (this.seedlings.length > MAX_SEEDLINGS) this.seedlings.splice(0, this.seedlings.length - MAX_SEEDLINGS);
        this.settingsVersion++;
    }

    // Liście wracają wiosną, sadzonki wschodzą po kilku dniach (nie zimą).
    // force - od razu, bez względu na porę roku i czas (/pozar odrosnij).
    // Zwraca, ile bloków się zmieniło.
    healStep(days = this.game.time?.days ?? 0, force = false, budget = REGROW_PER_STEP) {
        const game = this.game, world = game.world;
        if (game.net?.isClient || (this.scars.length === 0 && this.seedlings.length === 0)) return 0;
        const season = seasonAt(days).index;
        let changed = 0;
        if (season === 0 || force) for (const scar of [...this.scars]) {
            if (budget <= 0) break;
            if ((!force && !canRegrow(days, scar.day)) || !this.loaded(scar.x - 13, scar.z - 13, scar.x + 13, scar.z + 13)) continue;
            // Ścięte albo spalone do końca - nie ma czego zielenić.
            const base = treeKind(world.getBlockId(scar.x, scar.y, scar.z));
            let alive = base?.log && base.tree === scar.species;
            while (alive && budget > 0 && scar.leaves.length > 0) {
                const [id, cells] = scar.leaves[scar.leaves.length - 1];
                if (cells.length === 0) { scar.leaves.pop(); continue; }
                const { dx, dy, dz } = unpackLeaf(cells.pop());
                const x = scar.x + dx, y = scar.y + dy, z = scar.z + dz;
                if (y >= CHUNK_HEIGHT || world.getBlockId(x, y, z) !== 0) continue;
                const kind = treeKind(id);
                const type = kind && !kind.log && kind.tree === scar.species ? getBlockTypeById(id) : treeParts(scar.species).leaves;
                if (blockExists(type) && world.setBlock(x, y, z, type)) { budget--; changed++; }
            }
            if (!alive || scar.leaves.length === 0 || (scar.leaves.length === 1 && scar.leaves[0][1].length === 0)) {
                this.scars.splice(this.scars.indexOf(scar), 1);
                if (alive) game.achieve?.('treeRegrown', { species: scar.species });
            }
            this.settingsVersion++;
        }
        if (season !== WINTER || force) for (const seed of [...this.seedlings]) {
            if (seed.day > days && !force) continue;
            const R = SEEDLING_RADIUS;
            if (!this.loaded(seed.x - R, seed.z - R, seed.x + R, seed.z + R)) continue;
            const spot = this.seedSpot(seed);
            // Bez miejsca próbuje jeszcze przez 10 dób, potem przepada.
            if (!spot && (force || days - seed.day < 10)) continue;
            this.seedlings.splice(this.seedlings.indexOf(seed), 1);
            this.settingsVersion++;
            if (!spot) continue;
            const type = treeParts(seed.species).sapling;
            if (world.setBlock(spot.x, spot.y, spot.z, type) && world.getBlockId(spot.x, spot.y, spot.z) === getBlockId(type)) {
                changed++;
                game.achieve?.('fireSeedling', { species: seed.species });
            }
        }
        return changed;
    }

    // Wszystko odrasta od razu (/pozar odrosnij): liście, sadzonki
    // i spalona ziemia do `radius` bloków od (x, y, z). Zwraca liczby.
    regrowNow(x, y, z, radius = 48) {
        const world = this.game.world, days = this.game.time?.days ?? 0;
        const scars = this.scars.length, seedlings = this.seedlings.length;
        const blocks = this.healStep(days, true, 20000);
        const burnt = getBlockId(BURNT_GROUND), green = getBlockId(BURNT_GROUND_GREEN);
        let ground = 0;
        x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
        for (let bx = x - radius; bx <= x + radius; bx++) for (let bz = z - radius; bz <= z + radius; bz++) {
            if (!this.loaded(bx, bz, bx, bz)) continue;
            for (let by = Math.max(1, y - 24); by <= Math.min(CHUNK_HEIGHT - 2, y + 24); by++) {
                const id = world.getBlockId(bx, by, bz);
                if ((id !== burnt && id !== green) || !world.setBlock(bx, by, bz, GRASS)) continue;
                ground++;
                // Jak przy zwykłym zarastaniu: na części świeżej trawy wschodzi kępa.
                if (this.random() < REGROWTH_SPROUT && world.getBlockId(bx, by + 1, bz) === 0) world.setBlock(bx, by + 1, bz, REGROWTH_PLANTS[Math.floor(this.random() * REGROWTH_PLANTS.length)]);
            }
        }
        return { scars: scars - this.scars.length, seedlings: seedlings - this.seedlings.length, blocks, ground };
    }

    // Miejsce na sadzonkę przy spalonym drzewie: ziemia, nad nią pusto
    // (albo popiół czy trawa), 2-5 bloków od pnia. Kilka prób - albo null.
    seedSpot(seed) {
        const world = this.game.world;
        for (let attempt = 0; attempt < 6; attempt++) {
            const angle = this.random() * Math.PI * 2, distance = 2 + this.random() * (SEEDLING_RADIUS - 2);
            const x = seed.x + Math.round(Math.cos(angle) * distance), z = seed.z + Math.round(Math.sin(angle) * distance);
            for (let y = Math.min(CHUNK_HEIGHT - 2, seed.y + 3); y >= Math.max(1, seed.y - 4); y--) {
                const ground = world.getBlockId(x, y, z);
                if (ground === 0 || (!isSolidId(ground) && !isLiquidId(ground))) continue;
                const above = world.getBlockId(x, y + 1, z);
                const free = above === 0 || above === getBlockId(ASH) || burnsWithGrass(above);
                if (isSoilId(ground) && free && world.getBlockId(x, y + 2, z) === 0) return { x, y: y + 1, z };
                break;
            }
        }
        return null;
    }

    update(dt, holding = false) {
        this.updateHold(dt, holding);
        const passed = Math.max(0, Number.isFinite(dt) ? dt : 0);
        // Odrastanie: rzadko, i tylko gdy jest co odrastać.
        if (this.scars.length > 0 || this.seedlings.length > 0 || this.away.length > 0) {
            this.heal += passed;
            if (this.heal >= HEAL_SECONDS) { this.heal = 0; this.healStep(); this.resumeAway(); }
        }
        if (this.burning === 0) { this.pending = 0; return; }
        this.pending += passed;
        // Najwyżej dwa kroki na klatkę (po zacięciu ogień nie nadrabia hurtem).
        for (let i = 0; i < 2 && this.pending >= FIRE_STEP_SECONDS; i++) {
            this.pending -= FIRE_STEP_SECONDS;
            this.step(FIRE_STEP_SECONDS);
        }
        if (this.pending > FIRE_STEP_SECONDS * 4) this.pending = 0;
    }

    step(seconds) {
        const game = this.game, world = game.world;
        if (game.net?.isClient || this.burning === 0) return;
        const days = game.time?.days ?? 0;
        let budget = BLOCKS_PER_STEP;
        this.second += seconds;
        const spreadNow = this.second >= 1;
        if (spreadNow) this.second -= 1;
        const ash = getBlockId(ASH), charred = getBlockId(CHARRED);

        for (const burn of [...this.trees.values()]) {
            // Teren zniknął z pamięci (gracz odszedł): drzewo dopali się,
            // gdy teren wróci (do 1.48.0 czekało w miejscu).
            if (!this.treeLoaded(burn)) {
                this.trees.delete(burn.key); this.flames.delete(burn.key); this.version++;
                if (!burn.ending) this.sendAway({ t: 'tree', x: burn.x, y: burn.y, z: burn.z, reach: burn.reach, ...(burn.grace > 0 ? { grace: Math.ceil(burn.grace) } : {}) });
                continue;
            }
            const weather = this.weather(burn.x + 0.5, burn.z + 0.5);
            // Deszcz gasi płonące drzewa.
            // (Drzewo trafione piorunem płonie w deszczu jeszcze chwilę - grace.)
            if (burn.grace > 0) burn.grace -= seconds;
            if (weather.rain >= RAIN_STOPS && !burn.ending && !(burn.grace > 0)) { this.putOut(burn, true); game.achieve?.('fireRainedOut', { species: burn.species }); continue; }

            if (!burn.ending) {
                burn.time += seconds;
                // Liście: tyle powinno już zniknąć.
                const due = Math.min(burn.target, Math.ceil(burn.target * Math.min(1, burn.time / burn.duration)));
                while (burn.removed < due && budget > 0) {
                    const leaf = burn.leaves[burn.removed++];
                    const id = world.getBlockId(leaf.x, leaf.y, leaf.z), kind = treeKind(id);
                    if (kind && !kind.log && kind.tree === burn.species) { world.clearBlock(leaf.x, leaf.y, leaf.z); budget--; burn.lost.push(leaf.x, leaf.y, leaf.z, id); }
                }
                // Ogień schodzi na trawę pod drzewem (1.48.0): raz na kilka
                // sekund próbuje płatu gdzieś pod koroną.
                if (spreadNow && burn.reach > 0 && this.grass.size < MAX_GRASS && this.random() < boosted(0.25, burn.boost)) {
                    const reach = Math.min(4, burn.radius), angle = this.random() * Math.PI * 2, distance = this.random() * reach;
                    const gx = burn.x + Math.round(Math.cos(angle) * distance), gz = burn.z + Math.round(Math.sin(angle) * distance);
                    this.igniteGrass(gx, burn.y - 1, gz, 'spread', false, burn.reach - 1, GRASS_FROM_TREE / 0.25, burn.boost > 1 && !this.nearPlayer(gx, gz));
                }
                // Ogień przeskakuje na sąsiadów.
                if (spreadNow && this.trees.size < MAX_BURNING) {
                    if (!burn.neighbours) this.findNeighbours(burn);
                    for (const near of burn.neighbours) {
                        if (near.done) continue;
                        const chance = boosted(spreadChance({ species: near.species, dx: near.dx, dz: near.dz, distance: near.distance, crown: burn.radius, ...weather }), burn.boost);
                        if (chance > 0 && this.random() < chance) {
                            near.done = true;
                            // Sąsiad przy granicy wczytanego terenu zajmie się, gdy
                            // teren wokół niego się wczyta (całe drzewo naraz).
                            if (!this.loaded(near.x - SPREAD_AREA, near.z - SPREAD_AREA, near.x + SPREAD_AREA, near.z + SPREAD_AREA)) { this.sendAway({ t: 'tree', x: near.x, y: near.y, z: near.z, reach: burn.reach }); break; }
                            const result = this.ignite(near.x, near.y, near.z, 'spread', false, burn.reach, burn.boost > 1 && !this.nearPlayer(near.x, near.z));
                            if (result.ok) game.achieve?.('fireSpread', { from: burn.species, to: near.species, burning: this.trees.size });
                            break;
                        }
                    }
                }
                if (burn.time >= burn.duration && burn.removed >= burn.target) {
                    // Kępy liści, które zostałyby w powietrzu (łączyły się z koroną
                    // tylko na ukos), płoną na koniec razem z drzewem.
                    burn.ending = { index: 0, leaf: 0, leaves: burn.fate === 'survive' ? [] : this.orphans(burn) };
                    this.flames.delete(burn.key);
                    this.version++;
                }
                else if (spreadNow) { this.showFlames(burn); this.version++; }
            }

            // Wynik - po kawałku.
            if (burn.ending) {
                if (burn.fate !== 'survive') {
                    while (burn.ending.leaf < burn.ending.leaves.length && budget > 0) {
                        const leaf = burn.ending.leaves[burn.ending.leaf++];
                        const kind = treeKind(world.getBlockId(leaf.x, leaf.y, leaf.z));
                        if (kind && !kind.log && kind.tree === burn.species) { world.clearBlock(leaf.x, leaf.y, leaf.z); budget--; }
                    }
                    if (burn.ending.leaf < burn.ending.leaves.length) continue;
                    while (burn.ending.index < burn.logs.length && budget > 0) {
                        const cell = burn.logs[burn.ending.index++];
                        const kind = treeKind(world.getBlockId(cell.x, cell.y, cell.z));
                        if (!kind?.log || kind.tree !== burn.species) continue;
                        if (burn.fate === 'ash') world.clearBlock(cell.x, cell.y, cell.z);
                        else world.setBlock(cell.x, cell.y, cell.z, CHARRED);
                        budget--;
                    }
                    if (burn.ending.index < burn.logs.length) continue;
                    if (burn.fate === 'ash') this.dropAsh(burn, ash, charred);
                }
                this.trees.delete(burn.key);
                this.burnt.set(burn.key, days + REBURN_DAYS);
                this.version++;
                this.settingsVersion++;
                // Sąsiedzi za granicą wczytanego terenu: sprawdzi się ich później.
                if (burn.partial) this.sendAway({ t: 'front', x: burn.x, y: burn.y, z: burn.z, reach: burn.reach, radius: burn.radius, high: burn.high, seconds: Math.round(burn.duration * burn.boost) });
                // Przeżyło - liście odrosną wiosną; sosna, sekwoja i eukaliptus
                // zostawiają po sobie siew.
                if (burn.fate === 'survive') this.scar(burn);
                this.sow(burn);
                game.achieve?.('treeBurnt', { species: burn.species, fate: burn.fate, source: burn.source });
            }
        }
        this.stepGrass(seconds, spreadNow, days);
        // Stare wpisy spalonych.
        if (spreadNow && this.burnt.size > 400) for (const [key, until] of this.burnt) if (until <= days) this.burnt.delete(key);
    }

    // Liście gatunku tuż przy spalonej koronie, które nie trzymają się
    // (nawet na ukos) żadnej innej kłody tego gatunku. Kępa, która dotyka
    // sąsiedniego drzewa, zostaje przy nim.
    orphans(burn) {
        const world = this.game.world, species = burn.species;
        const own = new Set(burn.logs.map((cell) => keyOf(cell.x, cell.y, cell.z)));
        const seen = new Set(), result = [];
        for (const start of burn.leaves) {
            for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
                const sx = start.x + dx, sy = start.y + dy, sz = start.z + dz, startKey = keyOf(sx, sy, sz);
                if (seen.has(startKey)) continue;
                const first = treeKind(world.getBlockId(sx, sy, sz));
                if (!first || first.log || first.tree !== species) continue;
                // Kępa: liście połączone bokiem, krawędzią albo rogiem.
                const clump = [], queue = [{ x: sx, y: sy, z: sz }];
                let held = false;
                seen.add(startKey);
                while (queue.length > 0 && clump.length <= ORPHAN_LIMIT) {
                    const cell = queue.pop();
                    clump.push(cell);
                    for (let ax = -1; ax <= 1; ax++) for (let ay = -1; ay <= 1; ay++) for (let az = -1; az <= 1; az++) {
                        const x = cell.x + ax, y = cell.y + ay, z = cell.z + az, key = keyOf(x, y, z);
                        if (seen.has(key)) continue;
                        const kind = treeKind(world.getBlockId(x, y, z));
                        if (kind?.tree !== species) continue;
                        if (kind.log) { if (!own.has(key)) held = true; continue; }
                        seen.add(key);
                        queue.push({ x, y, z });
                    }
                }
                // Za duża kępa to czyjaś korona - zostaje.
                if (!held && clump.length <= ORPHAN_LIMIT) result.push(...clump);
            }
        }
        return result;
    }

    // Popiół na ziemi tam, gdzie stało drzewo (i tuż obok).
    dropAsh(burn, ash) {
        const world = this.game.world;
        const spots = new Map();
        for (const cell of burn.logs) if (cell.y <= burn.y + 1) spots.set(`${cell.x},${cell.z}`, { x: cell.x, z: cell.z });
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.random() < 0.6) spots.set(`${burn.x + dx},${burn.z + dz}`, { x: burn.x + dx, z: burn.z + dz });
        for (const { x, z } of spots.values()) {
            for (let y = burn.y + 1; y >= burn.y - 2; y--) {
                const here = world.getBlockId(x, y, z), below = world.getBlockId(x, y - 1, z);
                if (here !== 0 || isLiquidId(below)) continue;
                if ((isSoilId(below) || isSolidId(below)) && !isLeavesId(below) && below !== ash) { world.setBlock(x, y, z, ASH); break; }
            }
        }
    }

    // Trawa pod celownikiem: blok trawy albo roślina, która na nim stoi.
    // Zwraca { x, y, z } bloku trawy albo null.
    grassAt(block) {
        const world = this.game.world, grass = getBlockId(GRASS);
        const id = world.getBlockId(block.x, block.y, block.z);
        if (id === grass) return grassTop(world, block.x, block.z, block.y, 0) === null ? null : { x: block.x, y: block.y, z: block.z };
        return burnsWithGrass(id) && world.getBlockId(block.x, block.y - 1, block.z) === grass ? { x: block.x, y: block.y - 1, z: block.z } : null;
    }

    // Starter ognia trzymany na drzewie albo na trawie.
    updateHold(dt, holding) {
        const game = this.game, hit = game.currentHit, hold = this.hold;
        const aimed = holding && hit?.hit && game.selectedBlock === 'fire_starter';
        const kind = aimed ? treeKind(game.world.getBlockId(hit.block.x, hit.block.y, hit.block.z)) : null;
        const turf = aimed && !kind ? this.grassAt(hit.block) : null;
        if (!kind && !turf) { hold.key = null; hold.time = 0; return; }
        const key = keyOf(hit.block.x, hit.block.y, hit.block.z);
        if (hold.key !== key) { hold.key = key; hold.time = 0; hold.noticeAt = 0; hold.failed = false; }
        if (hold.failed) return;
        // Od razu wiadomo, że się nie da (deszcz, mokro, wyłączone).
        if (hold.time === 0) {
            const weather = this.weather(hit.block.x + 0.5, hit.block.z + 0.5);
            let problem = this.mode === 'off' ? 'Pożary są w tym świecie wyłączone' : game.net?.isClient ? 'Ogień może podłożyć tylko gospodarz gry' : null;
            if (!problem && kind) problem = ignitionProblem(kind.tree, weather.days, weather.rain, weather.wetness);
            if (!problem && turf) {
                const scan = scanGrass(game.world, Math.floor(turf.x / GRASS_PATCH), Math.floor(turf.z / GRASS_PATCH), turf.y);
                problem = grassProblem(scan.fuel, this.dryness(turf.x + 0.5, turf.z + 0.5, weather), weather.rain);
            }
            if (problem) { hold.failed = true; game.onNotice?.(problem); return; }
        }
        hold.time += dt;
        if (hold.time < LIGHT_SECONDS) {
            if (hold.time >= hold.noticeAt) {
                hold.noticeAt = hold.time + 0.5;
                game.onNotice?.(`${kind ? `Podpalanie pnia ${treeOf(kind.tree)}` : 'Podpalanie trawy'}: ${Math.round(hold.time / LIGHT_SECONDS * 100)}% — trzymaj PPM`);
            }
            return;
        }
        hold.failed = true;
        const result = kind ? this.ignite(hit.block.x, hit.block.y, hit.block.z, 'player') : this.igniteGrass(turf.x, turf.y, turf.z, 'player');
        if (!result.ok) { if (result.reason) game.onNotice?.(result.reason); return; }
        game.onNotice?.(!kind ? 'Trawa się zajęła!' : result.tree.fate === 'survive' ? 'Drzewo się zajęło - ogień idzie dołem' : 'Drzewo się zajęło!');
        game.sounds?.play('sizzle', { position: { x: hit.block.x + 0.5, y: hit.block.y + 0.5, z: hit.block.z + 0.5 }, pitch: 0.7 });
    }

    // Ciepło od płonących drzew przy graczu (°C, game/Warmth.js).
    heatAt(x, y, z) {
        let heat = 0;
        for (const flame of this.flames.values()) {
            const distance = Math.hypot(flame.x + 0.5 - x, Math.max(0, y - (flame.y + flame.height), flame.y - y), flame.z + 0.5 - z) - flame.radius;
            if (distance < 10) heat += 14 * (1 - Math.max(0, distance) / 10);
        }
        return Math.min(25, heat);
    }

    dispose() { this.trees.clear(); this.grass.clear(); this.flames.clear(); }
    // Ile ognia czeka poza wczytanym terenem.
    get waiting() { return this.away.length; }

}

// Wpis płomieni od innego gracza: tylko poprawne wartości.
export function restoreFlames(value) {
    if (!value || ![value.x, value.y, value.z].every(Number.isSafeInteger) || value.y < 0 || value.y >= CHUNK_HEIGHT) return null;
    const number = (v, min, max) => Math.max(min, Math.min(max, Number.isFinite(v) ? v : min));
    // Klucz wpisu (1.51.2): drzewo - podstawa pnia, trawa - "g:płat". Do
    // 1.51.1 płomień trawy szedł do gości pod innym kluczem niż u gospodarza
    // - gość go nie widział albo nie mógł się go pozbyć.
    const key = typeof value.key === 'string' && /^(g:)?-?\d+,-?\d+(,-?\d+)?$/.test(value.key) ? value.key : `${value.x},${value.y},${value.z}`;
    return { key, x: value.x, y: value.y, z: value.z, radius: number(value.radius, 1, 12), height: number(value.height, 1, 64), left: number(value.left, 0, 120) };
}

// Zapis: drzewa czekające na liście - tylko poprawne wpisy.
export function restoreScars(saved) {
    const result = [];
    for (const scar of Array.isArray(saved) ? saved.slice(-MAX_SCARS) : []) {
        if (!scar || ![scar.x, scar.y, scar.z].every(Number.isSafeInteger) || scar.y < 0 || scar.y >= CHUNK_HEIGHT) continue;
        if (typeof scar.species !== 'string' || !Number.isFinite(scar.day) || !Array.isArray(scar.leaves)) continue;
        const leaves = [];
        for (const group of scar.leaves) {
            if (!Array.isArray(group) || !Number.isSafeInteger(group[0]) || group[0] <= 0 || !Array.isArray(group[1])) continue;
            const cells = group[1].filter((value) => Number.isSafeInteger(value) && value >= 0 && value < (CHUNK_HEIGHT << 14));
            if (cells.length > 0) leaves.push([group[0], cells]);
        }
        if (leaves.length > 0) result.push({ x: scar.x, y: scar.y, z: scar.z, species: scar.species, day: scar.day, leaves });
    }
    return result;
}

// Zapis: ogień poza wczytanym terenem.
export function restoreAway(saved) {
    const result = [];
    for (const entry of Array.isArray(saved) ? saved.slice(-MAX_AWAY) : []) {
        if (!entry || !['tree', 'grass', 'front'].includes(entry.t)) continue;
        if (![entry.x, entry.y, entry.z].every(Number.isSafeInteger) || entry.y < 0 || entry.y >= CHUNK_HEIGHT) continue;
        const number = (value, min, max, fallback) => Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
        const clean = { t: entry.t, x: entry.x, y: entry.y, z: entry.z, reach: Math.round(number(entry.reach, 0, GRASS_REACH, 0)) };
        if (entry.t === 'tree' && entry.grace > 0) clean.grace = Math.round(number(entry.grace, 1, LIGHTNING_GRACE, 1));
        if (entry.t === 'front') Object.assign(clean, { radius: number(entry.radius, 1, 12, 3), high: Math.round(number(entry.high, entry.y, CHUNK_HEIGHT - 1, entry.y + 12)), seconds: Math.round(number(entry.seconds, 1, 60, 30)) });
        result.push(clean);
    }
    return result;
}

// Zapis: miejsca, gdzie wzejdą sadzonki.
export function restoreSeedlings(saved) {
    const result = [];
    for (const seed of Array.isArray(saved) ? saved.slice(-MAX_SEEDLINGS) : []) {
        if (!seed || ![seed.x, seed.y, seed.z].every(Number.isSafeInteger) || seed.y < 0 || seed.y >= CHUNK_HEIGHT) continue;
        if (typeof seed.species !== 'string' || !Number.isFinite(seed.day)) continue;
        result.push({ x: seed.x, y: seed.y, z: seed.z, species: seed.species, day: seed.day });
    }
    return result;
}
export const flameKey = (flame) => flame.key ?? `${flame.x},${flame.y},${flame.z}`;
export const flamesSign = (flame) => `${flame.radius}:${flame.height}:${Math.ceil(flame.left / 10)}`;
