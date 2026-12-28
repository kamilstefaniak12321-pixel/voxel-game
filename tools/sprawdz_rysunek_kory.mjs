// Test nakładki w pamięci. Pliki źródłowe atlasu sprawdza sprawdz_kore.mjs.
import assert from 'node:assert/strict';
import { TREE_NAMES, treeBlocks } from '../src/blocks/trees.js';
import { drawBarkArt } from '../src/rendering/BarkArt.js';
import { BARK_SHEETS, BARK_GRID } from '../src/rendering/BarkSheets.js';
import { WORLD_ATLAS_TILES } from '../src/rendering/TextureSheetData.js';
import { PINE_BARK_TEXTURES } from '../src/rendering/WoodAtlasTextures.js';
import { readTextureRegion } from './texture_regions.mjs';

const read = name => new Uint8ClampedArray(readTextureRegion(WORLD_ATLAS_TILES[name].region).rgba);
const pixels = rgba => new Uint32Array(rgba.buffer, rgba.byteOffset, rgba.length / 4);

function render() {
    const result = new Map();
    drawBarkArt(read, (name, rgba) => {
        assert(!result.has(name), name);
        assert(rgba instanceof Uint8ClampedArray);
        assert.equal(rgba.length, read(name).length, name);
        for (let p = 3; p < rgba.length; p += 4) assert.equal(rgba[p], 255, name);
        result.set(name, rgba);
    });
    return result;
}

const art = render();
assert.deepEqual(art, render(), 'Rysunek niezależny od uruchomienia gry');
const blocks = treeBlocks();
const species = new Set();
let sheets = 0, plain = 0, rare = 0;

function checkTile(old, current, offset, width, ordinary, name) {
    let changes = 0;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const i = offset + x + width * y;
        if (old[i] === current[i]) continue;
        assert(ordinary && x > 0 && x < 15 && y > 0 && y < 15, name);
        changes++;
    }
    if (ordinary) assert(changes > 10, name);
}

for (const [block, sheet] of Object.entries(BARK_SHEETS)) {
    if (sheet.like) {
        assert(!art.has(sheet.texture), sheet.texture);
        continue;
    }
    const { tree, textures } = blocks[block];
    species.add(tree);
    const side = textures.side ?? textures.all;
    checkTile(pixels(read(side)), pixels(art.get(side)), 0, 16, true, side);
    const source = pixels(read(sheet.texture)), rgba = art.get(sheet.texture);
    const target = pixels(rgba), width = BARK_GRID * 16;
    const colors = new Set(), tiles = new Set();
    const pale = block === 'birch_log' || block === 'aspen_log';
    const marks = new Set(), overlap = new Uint8Array(256);
    sheet.tiles.forEach((kind, index) => {
        const offset = (index % BARK_GRID + width * Math.floor(index / BARK_GRID)) * 16;
        const ordinary = kind === 'zwykla';
        checkTile(source, target, offset, width, ordinary, sheet.texture);
        const tile = [], dark = [];
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
            const i = offset + x + width * y;
            tile.push(target[i]);
            if (!ordinary) continue;
            colors.add(target[i]);
            if (pale && x >= 3 && x <= 12 && y > 0 && y < 15 && rgba[4 * i] < 160) {
                dark.push(y * 16 + x);
                overlap[y * 16 + x]++;
            }
            if (sheet.edges === 'furrows') {
                const p = i * 4;
                const light = rgba[p] + rgba[p + 1] + rgba[p + 2];
                assert(light >= 146, block);
                if (y === 0 || y === 15) assert.equal(light === 146, [2, 7, 12].includes(x), block);
            }
        }
        tiles.add(tile.join(','));
        if (pale && ordinary) marks.add(dark.join(','));
        if (ordinary) plain++;
        else rare++;
    });
    assert.equal(tiles.size, 64, block);
    assert(colors.size <= 40, block);
    if (pale) {
        assert.equal(marks.size, 48, block);
        // Ten sam ciemny piksel nie może powtarzać się stale w środku pnia.
        assert(Math.max(...overlap) <= 24, block);
    }
    sheets++;
}

// Sprawdź każdy piksel zacieku i brązowych płatów na pomarańczowej korze.
const resin = 'pine_log_resin_side';
const oldPine = pixels(read('pine_log_side')), newPine = pixels(art.get('pine_log_side'));
const oldResin = pixels(read(resin)), newResin = pixels(art.get(resin));
for (let i = 0; i < 256; i++) {
    assert.equal(newResin[i], oldResin[i] === oldPine[i] ? newPine[i] : oldResin[i], resin);
}
for (const { name, overlay } of PINE_BARK_TEXTURES) {
    const layer = read(overlay), mask = pixels(layer);
    const base = pixels(art.get('pine_log_upper_side')), result = pixels(art.get(name));
    for (let i = 0; i < 256; i++) assert.equal(result[i], layer[i * 4 + 3] ? mask[i] : base[i], name);
    assert.notDeepEqual(art.get(name), read(name), name);
}
assert.deepEqual(species, new Set(TREE_NAMES));
assert.equal(sheets, 36);
assert.equal(art.size, 2 * sheets + 1 + PINE_BARK_TEXTURES.length);
console.log(`Kora — ${species.size} gatunki, ${sheets} arkuszy i boków, ${plain} nowych kafelków, ${rare} zachowanych dodatków. OK.`);
