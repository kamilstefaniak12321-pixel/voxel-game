// Trzy dodatkowe rysunki każdej powierzchni. Pozycje w wolnym miejscu
// obok tyczek fasoli. Także duża paczka zachowuje dotychczasowe wymiary.
export const SURFACES = [
    'grass_top', 'grass_side', 'dirt', 'stone', 'sand', 'granite', 'limestone',
    'sandstone_top', 'sandstone_side', 'slate_top', 'slate_side', 'basalt_top', 'basalt_side',
    'humus', 'coarse_dirt', 'forest_floor_top', 'forest_floor_side', 'mud', 'gravel',
    'clay', 'red_clay', 'white_clay', 'clay_bricks', 'red_clay_bricks', 'white_clay_bricks',
    'lime_plaster', 'ochre_plaster', 'terracotta', 'polished_stone', 'snow', 'moss_top', 'moss_side',
    'tilled_dirt', 'tilled_compost', 'tilled_humus', 'tilled_coarse', 'bedding_straw', 'bedding_linen',
    'lepidolite', 'meteorite'
];

export const EXTRA_TILES = {};
export const PATTERN_NAMES = new Map();
for (const [index, name] of SURFACES.entries()) {
    const variants = [name];
    for (let n = 1; n <= 3; n++) {
        const key = name + '_pattern_' + n;
        EXTRA_TILES[key] = { x: 12 + index, y: 98 + n, base: name };
        variants.push(key);
    }
    PATTERN_NAMES.set(name, variants);
}

// Osobny wybór rysunku i obrotu. Przeciwległe ściany nie powtarzają
// tego samego wzoru, również po opuszczeniu i ponownym wczytaniu świata.
export function surfacePattern(x, y, z, face) {
    let n = Math.imul(x, 0x7feb352d) ^ Math.imul(y, 0x846ca68b)
        ^ Math.imul(z, 0x27d4eb2d) ^ Math.imul(face + 1, 0x9e3779b9);
    n = Math.imul(n ^ n >>> 16, 0x45d9f3b);
    return (n ^ n >>> 16) & 3;
}
