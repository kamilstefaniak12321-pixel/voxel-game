// Wspólne dla chunków i siatek horyzontu w workerze (bez Three.js).
// Palety: color - kolor jesieni (sRGB), change - ile liść zmienia się
// jesienią (0 - wcale), winter - ile szarzeje zimą.
//
// Palety z "light" są dla liści, których TEKSTURA jest już jesienna
// (czerwony klon i złoty miłorząb z paczek Kamila, złote odmiany modrzewia
// i osiki): jesienią widać samą teksturę, a wiosną i latem liść jest
// zielony - color to wtedy kolor lata, light - średnia jasność tekstury
// (liniowo), do której odnosi się jej rysunek. Zmieniają się wszystkie
// piksele, nie tylko zielone.
export const LEAF_PALETTES = [
    { key: 'iglaste', color: [70, 110, 60], change: 0, winter: 0.25 },
    { key: 'zimozielone', color: [70, 120, 50], change: 0, winter: 0 },
    { key: 'zolty', color: [228, 190, 54], change: 1, winter: 1 },
    { key: 'zloty', color: [230, 164, 40], change: 1, winter: 1 },
    { key: 'pomaranczowy', color: [224, 122, 38], change: 1, winter: 1 },
    { key: 'czerwony', color: [200, 58, 40], change: 1, winter: 1 },
    { key: 'miedziany', color: [182, 100, 44], change: 1, winter: 1 },
    { key: 'brazowy', color: [156, 106, 54], change: 1, winter: 1 },
    { key: 'rdzawy', color: [182, 90, 40], change: 1, winter: 1 },
    // Drzewa suchych stron: jesienią płowieją, zimą nie szarzeją.
    { key: 'plowy', color: [196, 170, 84], change: 0.55, winter: 0.2 },
    { key: 'klon', color: [62, 108, 40], change: 1, winter: 1, light: 0.22 },
    { key: 'milorzab', color: [88, 130, 50], change: 1, winter: 1, light: 0.6 },
    { key: 'zlota-odmiana', color: [100, 134, 56], change: 1, winter: 1, light: 0.38 },
    // Kwiaty są częścią tekstury. Poza kwitnieniem wraca zieleń liści.
    { key: 'wisnia', color: [222, 113, 41], change: 1, winter: 1, bloom: 0.46 },
    { key: 'jakaranda', color: [68, 128, 62], change: 0, winter: 0, bloom: 0.11 }
];

export const LEAF_PALETTE_LIMIT = 15;
export const LEAF_CODE_FIRST = 8;

// Gatunek -> paleta. Iglaki i drzewa tropików zostają zielone; modrzew
// i cypryśnik to iglaki, które zrzucają igły.
const SPECIES_PALETTE = {
    spruce: 'iglaste', pine: 'iglaste', mugo: 'iglaste', sequoia: 'iglaste', fir: 'iglaste',
    araucaria: 'iglaste', cedar: 'iglaste', bristlecone: 'iglaste',
    olive: 'zimozielone', rainbow_eucalyptus: 'zimozielone', jacaranda: 'jakaranda', coconut_palm: 'zimozielone',
    mangrove: 'zimozielone', kapok: 'zimozielone', joshua_tree: 'zimozielone', banyan: 'zimozielone', dragon_tree: 'zimozielone',
    birch: 'zolty', linden: 'zolty', wierzba: 'zolty', ginkgo: 'milorzab', aspen: 'zolty',
    larch: 'zloty', olcha: 'brazowy', oak: 'brazowy',
    jablon: 'pomaranczowy', cherry: 'wisnia', maple: 'klon', beech: 'miedziany', bald_cypress: 'rdzawy',
    acacia: 'plowy', baobab: 'plowy',
    // Krzewy jagodowe (1.17.0, blocks/shrubs.js - pole palette gatunku).
    shrub_aronia: 'czerwony', shrub_currant: 'zolty', shrub_gooseberry: 'zolty', shrub_raspberry: 'zolty',
    shrub_dog_rose: 'pomaranczowy', shrub_elderberry: 'zolty', shrub_sea_buckthorn: 'plowy',
    shrub_highbush_blueberry: 'czerwony', shrub_bramble: 'miedziany', shrub_hazel: 'zolty'
};

// Opadłe liście gatunków z jesienną teksturą: zwykła paleta jesieni.
const LITTER_PALETTE = { maple: 'czerwony', ginkgo: 'zolty', cherry: 'pomaranczowy', jacaranda: 'zimozielone' };

const paletteIndex = new Map(LEAF_PALETTES.map((palette, index) => [palette.key, index]));

// autumn - blok liści ze stale jesienną teksturą u gatunku, który zwykle
// ma zielone liście (złota odmiana modrzewia i osiki - pole "autumn"
// odmiany w katalogu drzew).
export function leafPaletteIndex(species, litter = false, autumn = false) {
    const key = SPECIES_PALETTE[species] ?? 'zolty';
    if (litter) return paletteIndex.get(LITTER_PALETTE[species] ?? key);
    return paletteIndex.get(autumn && !LEAF_PALETTES[paletteIndex.get(key)].light ? 'zlota-odmiana' : key);
}

// Kod liścia w atrybucie tint (bez śniegu - dopisuje go siatka chunka).
export function leafCode(species, litter = false, autumn = false) {
    return LEAF_CODE_FIRST + leafPaletteIndex(species, litter, autumn) * 8 + (litter ? 1 : 0);
}
