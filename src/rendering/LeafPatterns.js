import { TREE_CATALOG } from '../blocks/treeCatalog.js';

// Cztery rysunki każdego rodzaju liści, także z owocami i kwiatami.
// Wolne miejsca w obecnym atlasie. Kolejność gatunków pochodzi z katalogu.
export const LEAF_TILES = {};
export const LEAF_PATTERNS = new Map();
export const LEAF_TYPES = [];
let slot = 0;
for (const tree of Object.values(TREE_CATALOG)) {
    const { id, textures, variants } = tree;
    const types = [textures.leaves, ...variants.map(v => v.texture)];
    if (id === 'linden') types.push('linden_leaves_flowering');
    for (const base of types) {
        const keys = [base];
        for (let i = 1; i < 4; i++, slot++) {
            const key = base.replace(/(\.png)?$/, '_pattern_' + i + '$1');
            const x = slot < 128 ? slot % 64 : slot < 164 ? 52 + (slot - 128) % 12 : 37 + slot - 164;
            const y = slot < 64 ? 60 : slot < 128 ? 98 : slot < 164 ? 99 + Math.floor((slot - 128) / 12) : 97;
            LEAF_TILES[key] = { x, y, base };
            keys.push(key);
        }
        LEAF_TYPES.push({ species: id, base, ordinary: textures.leaves, keys });
        LEAF_PATTERNS.set(base, keys);
    }
}
