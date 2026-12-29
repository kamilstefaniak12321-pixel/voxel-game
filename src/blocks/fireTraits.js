// ------------------------------------------------------------
// POŻAR: KTÓRE DRZEWO JAK PŁONIE (1.43.0, część E projektu drewna -
// docs/pozar.md, plan: docs/drewno.md rozdział 7)
//
// Ogień nie chodzi po pojedynczych blokach, tylko po DRZEWACH: drzewo
// się zajmuje, przez 20-60 sekund płonie mu korona, potem zostaje po nim
// jedno z trzech:
//
//   'ash'     - popiół: drzewo znika (cienki pień, żywica, młode drzewka),
//   'char'    - zwęglony kikut: liście spalone, stoi czarny pień,
//   'survive' - przeżywa: ogień przeszedł dołem, drzewo traci dolne
//               liście (gruba kora, pień 2 × 2 i grubszy).
//
// Tu są same zasady i liczby; stan pożaru trzyma game/Wildfire.js,
// obraz - rendering/WildfireRenderer.js.
// ------------------------------------------------------------

import { seasonAt, seasonValue } from '../sky/Seasons.js';

// ease - jak łatwo drzewo się zajmuje (1 - zwykłe; iglaste i eukaliptus
// łatwo, drzewa mokradeł i lasu deszczowego trudno; 0 - wcale),
// fate - co po nim zostaje, gdy pień jest cienki (1 × 1).
export const FIRE_TRAITS = {
    // Popiół: cienkie, żywiczne.
    mugo: { ease: 1.6, fate: 'ash' },
    joshua_tree: { ease: 1.1, fate: 'ash' },
    birch: { ease: 1, fate: 'ash' },
    aspen: { ease: 1, fate: 'ash' },
    wierzba: { ease: 0.5, fate: 'ash' },
    // Zwęglony kikut: średnie drzewa.
    spruce: { ease: 1.5, fate: 'char' },
    fir: { ease: 1.4, fate: 'char' },
    bristlecone: { ease: 1.3, fate: 'char' },
    beech: { ease: 0.8, fate: 'char' },
    linden: { ease: 0.9, fate: 'char' },
    maple: { ease: 0.8, fate: 'char' },
    jablon: { ease: 0.8, fate: 'char' },
    cherry: { ease: 0.8, fate: 'char' },
    olcha: { ease: 0.5, fate: 'char' },
    jacaranda: { ease: 0.9, fate: 'char' },
    // Przeżywają: gruba kora.
    pine: { ease: 1.5, fate: 'survive' },
    larch: { ease: 1.3, fate: 'survive' },
    cedar: { ease: 1.3, fate: 'survive' },
    araucaria: { ease: 1.2, fate: 'survive' },
    rainbow_eucalyptus: { ease: 1.8, fate: 'survive' },
    oak: { ease: 0.7, fate: 'survive' },
    acacia: { ease: 1, fate: 'survive' },
    olive: { ease: 0.9, fate: 'survive' },
    coconut_palm: { ease: 0.9, fate: 'survive' },
    ginkgo: { ease: 0.4, fate: 'survive' },
    dragon_tree: { ease: 0.7, fate: 'survive' },
    sequoia: { ease: 0.6, fate: 'survive' },
    // Mokradła i las deszczowy: prawie się nie zajmują.
    bald_cypress: { ease: 0.3, fate: 'survive' },
    mangrove: { ease: 0.25, fate: 'survive' },
    kapok: { ease: 0.35, fate: 'survive' },
    banyan: { ease: 0.35, fate: 'survive' },
    // Nasiąknięty wodą - nie pali się wcale.
    baobab: { ease: 0, fate: 'survive' }
};

const DEFAULT_TRAITS = { ease: 1, fate: 'char' };
export function fireTraits(species) {
    return Object.hasOwn(FIRE_TRAITS, species ?? '') ? FIRE_TRAITS[species] : DEFAULT_TRAITS;
}

// Młode drzewko (tak mało kłód) zawsze idzie z dymem.
export const YOUNG_LOGS = 5;
// Od tej grubości pnia drzewo przeżywa pożar.
export const THICK_WIDTH = 2;

// Co zostanie po drzewie: gatunek, grubość pnia, liczba kłód.
export function fateOf(species, width = 1, logs = 99) {
    const traits = fireTraits(species);
    if (traits.fate === 'survive') return 'survive';
    if (logs <= YOUNG_LOGS) return 'ash';
    if (width >= THICK_WIDTH) return 'survive';
    return traits.fate;
}

// Jak długo płonie korona (sekundy): 20-60, im więcej liści, tym dłużej.
export const BURN_MIN = 20, BURN_MAX = 60;
export function burnSeconds(leaves) {
    return Math.max(BURN_MIN, Math.min(BURN_MAX, BURN_MIN + (leaves ?? 0) / 10));
}
// Jaką część liści traci drzewo, które przeżywa (ogień idzie dołem).
export const SURVIVOR_LOSS = 0.35;

// Pora roku: [wiosna, lato, jesień, zima].
export const SEASON_FIRE = [0.9, 1.3, 1, 0.4];
export function seasonFire(days) {
    return Number.isFinite(days) ? seasonValue(days, SEASON_FIRE) : 1;
}

// Mokro: deszcz gasi, mokra ziemia po deszczu hamuje (wetness 0-1).
// Od takiego deszczu nic się nie zajmuje, a płonące drzewa gasną.
export const RAIN_STOPS = 0.25;
export function dampness(rain = 0, wetness = 0) {
    if (rain >= RAIN_STOPS) return 0;
    const dry = 1 - Math.max(0, Math.min(1, wetness));
    return dry * dry * (1 - Math.max(0, rain) / RAIN_STOPS);
}

// Wiatr: ogień idzie tam, gdzie wieje. dx, dz - kierunek od płonącego
// drzewa do sąsiada; wind - { x, z, speed } (bloki/s).
// Z wiatrem do 2,5 raza łatwiej, pod mocny wiatr - prawie wcale.
export const FULL_WIND = 8;
export function windFactor(dx, dz, wind) {
    const speed = wind?.speed ?? 0, length = Math.hypot(dx, dz);
    if (!(speed > 0.2) || length === 0) return 1;
    const along = (dx * wind.x + dz * wind.z) / (length * speed);
    const strength = Math.min(1, speed / FULL_WIND);
    return Math.max(0.1, 1 + 1.5 * along * strength);
}

// Jak daleko przeskakuje ogień: tyle bloków od pnia do pnia plus promień
// płonącej korony (najwyżej CROWN_REACH), z wiatrem jeszcze dalej.
export const SPREAD_RADIUS = 5;
export const CROWN_REACH = 5;
export const WIND_REACH = 3;
// Szansa na sekundę, że płonące drzewo zapali sąsiada tuż obok, gdy
// wszystko sprzyja (sucho, bez wiatru, zwykłe drzewo, wiosna/jesień).
export const SPREAD_BASE = 0.04;

// Szansa na sekundę zapalenia sąsiada `species` w odległości `distance`
// (dx, dz - kierunek do niego; crown - promień płonącej korony).
export function spreadChance({ species, dx, dz, distance, crown = 0, days = 0, rain = 0, wetness = 0, wind = null }) {
    const reach = SPREAD_RADIUS + Math.max(0, Math.min(CROWN_REACH, crown)) + WIND_REACH * Math.max(0, windFactor(dx, dz, wind) - 1) / 1.5;
    if (!(distance < reach)) return 0;
    return SPREAD_BASE * fireTraits(species).ease * seasonFire(days) * dampness(rain, wetness) * windFactor(dx, dz, wind) * (1 - distance / reach);
}

// Czy da się teraz podpalić to drzewo (gracz ze starterem). Zwraca
// null (da się) albo powód słowami.
export function ignitionProblem(species, days = 0, rain = 0, wetness = 0) {
    const traits = fireTraits(species);
    if (traits.ease <= 0) return 'To drzewo jest nasiąknięte wodą - nie zapali się';
    if (rain >= RAIN_STOPS) return 'W deszczu nic się nie zajmie';
    if (traits.ease * seasonFire(days) * dampness(rain, wetness) < 0.12) return 'Za mokro - drzewo nie chce się zająć';
    return null;
}

// Ustawienie świata.
export const FIRE_MODES = { off: 'wyłączone', player: 'tylko od gracza', full: 'pełne' };
export const DEFAULT_FIRE_MODE = 'player';
// Najwyżej tyle drzew płonie naraz.
export const MAX_BURNING = 40;
// Spalone drzewo nie zajmie się ponownie przez tyle dób.
export const REBURN_DAYS = 3;

// ------------------------------------------------------------
// SUCHA TRAWA (1.48.0, docs/pozar.md)
//
// Poza drzewami ogień chodzi po PŁATACH TRAWY: kwadratach GRASS_PATCH ×
// GRASS_PATCH bloków. Płat się zajmuje, przez kilka-kilkanaście sekund
// płonie (rośliny znikają, trawa zamienia się w spaloną ziemię) i może
// zapalić sąsiednie płaty oraz drzewa, które w nim stoją.
//
// Czy trawa się pali, zależy od tego, ile jej jest (paliwo) i jak jest
// sucha: pora roku, deszcz i mokra ziemia (jak przy drzewach), klimat
// miejsca (na sawannie i półpustyni sucho, na mokradłach i w lesie
// deszczowym mokro) i śnieg.
// ------------------------------------------------------------

export const GRASS_PATCH = 4;
export const GRASS_CELLS = GRASS_PATCH * GRASS_PATCH;
// Tyle roślin (traw, kwiatów, paproci) w płacie to pełne paliwo.
export const GRASS_FULL_PLANTS = 6;
// Sam blok trawy bez roślin (krótko przystrzyżona murawa) pali się słabo.
export const GRASS_BARE_FUEL = 0.35;

// Paliwo płata 0-1: ile z 16 pól to trawa i ile stoi na niej roślin.
export function grassFuel(grassCells, plants) {
    const ground = Math.max(0, Math.min(1, grassCells / GRASS_CELLS));
    return ground * (GRASS_BARE_FUEL + (1 - GRASS_BARE_FUEL) * Math.min(1, Math.max(0, plants) / GRASS_FULL_PLANTS));
}

// Klimat miejsca (pola klimatu -1..1): sucho i gorąco - trawa schnie na
// wiór; wilgotno - trzyma wodę. Zwykła łąka: 0,6.
export function climateDryness(humidity = 0, warmth = 0) {
    return Math.max(0.15, Math.min(1.3, 0.6 - 0.5 * humidity + 0.4 * Math.max(0, warmth)));
}

// Suchość trawy: 0 - nie zapali się, ok. 0,8 - łąka latem w suszę,
// ponad 1 - sawanna latem. snow - pokrywa śnieżna 0-1.
export function grassDryness({ days = 0, rain = 0, wetness = 0, humidity = 0, warmth = 0, snow = 0 } = {}) {
    const open = 1 - Math.max(0, Math.min(1, snow));
    return seasonFire(days) * dampness(rain, wetness) * climateDryness(humidity, warmth) * open * open;
}

// Płat płonie tyle sekund (im więcej paliwa, tym dłużej).
export const GRASS_BURN_MIN = 6, GRASS_BURN_MAX = 14;
export function grassBurnSeconds(fuel) {
    return GRASS_BURN_MIN + (GRASS_BURN_MAX - GRASS_BURN_MIN) * Math.max(0, Math.min(1, fuel));
}

// Szansa na sekundę, że płonący płat zapali sąsiedni (paliwo sąsiada,
// suchość, wiatr; płat po przekątnej jest dalej).
// Liczby dobrane na prawdziwym terenie: przez czas palenia jednego płatu
// gęstej trawy sąsiad zajmuje się z szansą ok. 1/5 wiosną i ok. 1/4 latem
// na łące, ok. 2/5 na sawannie latem, ok. 1/12 zimą. To okolice progu, od
// którego ogień idzie sam: zimą zawsze gaśnie po kilku płatach, latem
// zwykle też, ale co któryś raz rozlewa się po całej gęstej trawie
// w zasięgu (GRASS_REACH).
export const GRASS_SPREAD_BASE = 0.05;
export const GRASS_DIAGONAL = 0.7;
export function grassSpreadChance({ fuel = 0, dryness = 0, dx = 0, dz = 0, wind = null }) {
    if (!(fuel > 0) || !(dryness > 0)) return 0;
    return GRASS_SPREAD_BASE * fuel * dryness * windFactor(dx, dz, wind) * (dx !== 0 && dz !== 0 ? GRASS_DIAGONAL : 1);
}

// Czy da się teraz podpalić ten płat trawy: null albo powód słowami.
export const GRASS_MIN_FUEL = 0.12;
export const GRASS_MIN_DRYNESS = 0.2;
export function grassProblem(fuel, dryness, rain = 0) {
    if (rain >= RAIN_STOPS) return 'W deszczu nic się nie zajmie';
    if (!(fuel >= GRASS_MIN_FUEL)) return 'Za mało tu trawy - ogień nie ma się czego chwycić';
    if (!(dryness >= GRASS_MIN_DRYNESS)) return 'Trawa jest za mokra - nie chce się zająć';
    return null;
}

// Najwyżej tyle płatów trawy płonie naraz.
export const MAX_GRASS = 48;
// Ogień w trawie niesie się najwyżej tyle płatów od miejsca zapłonu
// (64 bloki) - jeden pożar nie wypali całej krainy. Największa plama to
// kilkaset płatów (kilka tysięcy bloków).
export const GRASS_REACH = 16;
// Szansa na sekundę, że płonący płat zapali drzewo, które w nim stoi
// (razy łatwość gatunku, pora roku i mokro).
export const TREE_FROM_GRASS = 0.07;
// ...i że płonące drzewo zapali trawę pod sobą (razy paliwo i suchość).
export const GRASS_FROM_TREE = 0.06;

// ------------------------------------------------------------
// PO POŻARZE (1.48.0)
//
//   - spalona ziemia zarasta trawą (blok burnt_ground - blocks/burnt.js),
//   - drzewo, które przeżyło (albo które ugasił deszcz), wiosną odzyskuje
//     spalone liście,
//   - sosna, sekwoja i eukaliptus wysiewają się po pożarze: przy spalonym
//     drzewie po kilku dniach wschodzą sadzonki.
// ------------------------------------------------------------

// Spalona ziemia zarasta średnio po tylu sekundach gry (2,5 doby) -
// w dwóch krokach po połowie tego czasu (pierwsze źdźbła, potem trawa);
// wiosną szybciej, zimą wcale: [wiosna, lato, jesień, zima].
export const BURNT_GROUND_SECONDS = 3000;
export const BURNT_GROUND_SEASONS = [1.6, 1, 0.7, 0];
// Co wschodzi na świeżo zarośniętej ziemi i jak często.
export const REGROWTH_SPROUT = 0.4;
export const REGROWTH_PLANTS = ['short_grass', 'short_grass', 'tall_grass'];

// Ile sadzonek [najmniej, najwięcej] wschodzi przy spalonym drzewie.
export const FIRE_SEEDERS = { pine: [1, 2], sequoia: [1, 2], rainbow_eucalyptus: [1, 3] };
// Po ilu dobach [najwcześniej, najpóźniej] i jak daleko od pnia.
export const SEEDLING_DAYS = [2, 5];
export const SEEDLING_RADIUS = 5;
export function seedlingsOf(species, random = Math.random) {
    const range = Object.hasOwn(FIRE_SEEDERS, species ?? '') ? FIRE_SEEDERS[species] : null;
    return range ? range[0] + Math.floor(random() * (range[1] - range[0] + 1)) : 0;
}

// Liście wracają w pierwszą wiosnę po pożarze, nie wcześniej niż po tylu
// dobach (drzewo spalone wiosną nie zieleni się nazajutrz).
export const REGROW_WAIT_DAYS = 3;
// Tyle liści najwyżej wraca w jednym kroku (wszystkie drzewa razem).
export const REGROW_PER_STEP = 10;
// Najwyżej tyle drzew czeka na liście i tyle miejsc na sadzonki (najstarsze
// wpisy przepadają).
export const MAX_SCARS = 80;
export const MAX_SEEDLINGS = 120;
export function canRegrow(days, burntDay) {
    return seasonAt(days).index === 0 && days - burntDay >= REGROW_WAIT_DAYS;
}

// ------------------------------------------------------------
// OGIEŃ Z NATURY (1.50.0, docs/pozar.md) - tylko przy ustawieniu
// świata 'full' ("pełne"):
//
//   - PIORUN, który bije w ziemię we wczytanym terenie, trafia w najwyższe
//     drzewo w pobliżu (albo w trawę) i może je zapalić. W deszczu nic
//     się nie zajmie, więc pożary od pioruna zdarzają się na skraju burzy.
//   - ISKRY Z OGNISKA: gdy w ognisku pali się drewno strzelające iskrami,
//     jest sucho i wieje, iskra potrafi polecieć z wiatrem kilka bloków
//     i zapalić trawę albo drzewo. Bezpieczne jest ognisko na kamieniu,
//     piasku czy żwirze (na czymkolwiek, co nie jest ziemią) albo
//     w kręgu z kamieni.
//   - METEORYT zapala drzewa i trawę wokół krateru.
// ------------------------------------------------------------

// Ustawienie pożarów nowego świata (przy tworzeniu da się zmienić).
// Światy sprzed 1.50.0 zostają przy swoim (bez zapisu: DEFAULT_FIRE_MODE).
export const NEW_WORLD_FIRE_MODE = 'full';

// Piorun: szansa, że trafione drzewo albo trawa się zajmie (potem i tak
// decyduje pogoda), i jak daleko od miejsca uderzenia szuka drzewa.
export const LIGHTNING_IGNITES = 0.6;
export const LIGHTNING_RADIUS = 5;
// Drzewo trafione piorunem zajmuje się także w deszczu i na mokro (1.51.1)
// - deszcz gasi je dopiero po tylu sekundach. Ogień w deszczu się nie szerzy.
export const LIGHTNING_GRACE = 25;

// Iskry z ogniska. sparks - iskry drewna 0-3 (blocks/woodTraits.js),
// wind - wiatr (bloki/s), dryness - suchość trawy w tym miejscu.
// Szansa na sekundę, że iskra poleci: modrzew przy mocnym wietrze
// w suszę - raz na ok. półtorej minuty, sosna - raz na ok. 5 minut.
export const SPARK_BASE = 0.004;
export const SPARK_MIN_WIND = 2;
export const SPARK_MIN_DRYNESS = 0.45;
// Iskra leci z wiatrem tyle bloków [najbliżej, najdalej].
export const SPARK_REACH = [2, 6];
export function sparkChance({ sparks = 0, wind = 0, dryness = 0, rain = 0 } = {}) {
    if (!(sparks > 0) || !(wind >= SPARK_MIN_WIND) || !(dryness >= SPARK_MIN_DRYNESS) || rain > 0.02) return 0;
    return SPARK_BASE * sparks * Math.min(1, wind / FULL_WIND) * Math.min(1.3, dryness);
}
// Krąg z kamieni: tyle z ośmiu pól wokół ogniska musi być kamieniem.
export const STONE_RING = 6;

// Meteoryt: w tym promieniu od krateru zapala drzewa (z taką szansą)
// i tyle razy próbuje zapalić trawę.
export const METEOR_FIRE_RADIUS = 12;
export const METEOR_TREE = 0.6;
export const METEOR_GRASS_TRIES = 10;
