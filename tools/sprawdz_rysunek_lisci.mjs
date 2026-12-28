import assert from 'node:assert/strict';
import { readTextureRegion } from './texture_regions.mjs';
import { BLOCK_TYPES } from '../src/blocks/BlockRegistry.js';
import { WORLD_ATLAS_TILES } from '../src/rendering/TextureSheetData.js';
import { EXTRA_TILES } from '../src/rendering/SurfacePatterns.js';
import { LEAF_TILES, LEAF_TYPES, LEAF_PATTERNS } from '../src/rendering/LeafPatterns.js';
import { drawLeafArt } from '../src/rendering/LeafArt.js';

const occupied = new Set();
const previous = { ...WORLD_ATLAS_TILES, ...EXTRA_TILES };
let width = 0, height = 0;
for (const { x, y, w = 1, h = 1 } of Object.values(previous)) {
    width = Math.max(width, x + w);
    height = Math.max(height, y + h);
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) occupied.add(i + ',' + j);
}
for (const [name, { x, y, base }] of Object.entries(LEAF_TILES)) {
    assert.ok(!previous[name] && previous[base] && x >= 0 && y >= 0 && x < width && y < height, name);
    assert.ok(!occupied.has(x + ',' + y), name);
    occupied.add(x + ',' + y);
}
const materials = new Set(Object.values(BLOCK_TYPES)
    .filter(b => b.tree && b.part === 'leaves').map(b => b.textures.all));
assert.deepEqual(new Set(LEAF_PATTERNS.keys()), materials);
assert.equal(new Set(LEAF_TYPES.map(t => t.species)).size, 32);
const images = new Map(), unique = new Set();
const read = name => new Uint8ClampedArray(readTextureRegion(name).rgba);
drawLeafArt(read, (key, rgba) => {
    assert.ok(!images.has(key) && (previous[key] || LEAF_TILES[key]), key);
    assert.equal(rgba.length, 1024);
    assert.deepEqual(new Set(rgba.filter((_, i) => i % 4 === 3)), new Set([0, 255]), key);
    const count = rgba.filter((value, i) => i % 4 === 3 && value > 0).length;
    assert.ok(count >= 125 && count < 247, key + ' ' + count);
    assert.ok(new Set(new Uint32Array(rgba.buffer)).size >= 5, key);
    images.set(key, rgba);
    unique.add(Buffer.from(rgba).toString('base64'));
});
assert.equal(unique.size, materials.size * 4);
drawLeafArt(read, (key, rgba) => assert.deepEqual(rgba, images.get(key), key));

// Wariant z dodatkami ma je na każdym kafelku. Porównujemy ze źródłowymi
// pikselami owoców, szyszek, kwiatów i siewek nałożonych na zwykłą koronę.
let preserved = 0;
for (const { ordinary, base, keys } of LEAF_TYPES) {
    assert.equal(keys.length, 4);
    if (ordinary === base) continue;
    const before = new Uint32Array(read(ordinary).buffer), decorated = new Uint32Array(read(base).buffer);
    const details = [];
    for (let i = 0; i < 256; i++) if (decorated[i] && before[i] !== decorated[i]) details.push(i);
    if (details.length > 50) continue; // całe inne korony, m.in. jesienne i kwitnąca wiśnia
    for (const key of keys) {
        const pixels = new Uint32Array(images.get(key).buffer);
        for (const i of details) assert.equal(pixels[i], decorated[i], key);
    }
    preserved += details.length;
}
assert.ok(preserved > 350);
console.log('OK: 32 gatunki, ' + unique.size + ' rysunki listowia, ' + preserved + ' sprawdzonych pikseli dodatków.');
