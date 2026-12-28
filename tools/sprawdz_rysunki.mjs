import assert from 'node:assert/strict';
import { WORLD_ATLAS_TILES as tiles } from '../src/rendering/TextureSheetData.js';
import { EXTRA_TILES, PATTERN_NAMES, surfacePattern } from '../src/rendering/SurfacePatterns.js';
import { drawSurfaceArt, drawMeadowArt } from '../src/rendering/SurfaceArt.js';
import { GRASS_TOP_TEXTURES } from '../src/rendering/SurfaceTextureVariants.js';
import { readTextureRegion } from './texture_regions.mjs';
import { drawItemArt } from '../src/rendering/ItemPixelArt.js';

// Każdy nowy kafelek musi się mieścić w starym atlasie, poza wszystkimi
// wielopolowymi arkuszami modeli i kory.
const occupied = new Set();
let width = 0, height = 0;
for (const { x, y, w = 1, h = 1 } of Object.values(tiles)) {
    width = Math.max(width, x + w);
    height = Math.max(height, y + h);
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) occupied.add(i + ',' + j);
}
for (const [name, { x, y, base }] of Object.entries(EXTRA_TILES)) {
    assert.ok(!tiles[name] && tiles[base] && x >= 0 && y >= 0 && x < width && y < height, name);
    assert.ok(!occupied.has(x + ',' + y), name);
    occupied.add(x + ',' + y);
}

const art = new Map(), unique = new Set();
for (const draw of [drawSurfaceArt, drawItemArt]) {
    draw((name, data) => {
        assert.ok(!art.has(name) && (tiles[name] || EXTRA_TILES[name]), name);
        assert.ok(data instanceof Uint8ClampedArray && data.length === 16 * 16 * 4, name);
        const colors = new Uint32Array(data.buffer, data.byteOffset, 256);
        assert.ok(new Set(colors).size >= 4, name);
        const alpha = new Set(data.filter((_, i) => i % 4 === 3));
        assert.deepEqual(alpha, draw === drawItemArt ? new Set([0, 255]) : new Set([255]), name);
        const key = Buffer.from(data).toString('base64');
        assert.ok(!unique.has(key), name);
        unique.add(key);
        art.set(name, data);
    });
    draw((name, data) => assert.deepEqual(data, art.get(name), name));
}
assert.equal(art.size, 239);
for (const [base, keys] of PATTERN_NAMES) {
    assert.equal(keys.length, 4);
    for (const key of keys) assert.ok(art.has(key) && (key === base || EXTRA_TILES[key].base === base));
}
for (let face = 0; face < 6; face++) {
    const counts = [0, 0, 0, 0];
    for (let z = -32; z < 32; z++) for (let x = -32; x < 32; x++) counts[surfacePattern(x, 30, z, face)]++;
    assert.ok(counts.every(count => count > 850 && count < 1200), counts.join(','));
}
const raw = name => new Uint8ClampedArray(readTextureRegion(name).rgba);
const original = new Set(new Uint32Array(raw('grass_top').buffer));
const meadows = new Set();
drawMeadowArt(raw, (key, rgba) => {
    const before = new Uint32Array(raw(key).buffer), after = new Uint32Array(rgba.buffer);
    const grass = new Uint32Array(art.get(PATTERN_NAMES.get('grass_top')[meadows.size % 4]).buffer);
    assert.ok(before.some(pixel => !original.has(pixel)), key);
    for (let i = 0; i < 256; i++) assert.equal(after[i], original.has(before[i]) ? grass[i] : before[i], key);
    meadows.add(key);
}, GRASS_TOP_TEXTURES.slice(1));
assert.equal(meadows.size, 42);
console.log('OK: ' + art.size + ' rysunków 16×16, 42 łąki, rozkład wzorów i bezkolizyjne pozycje w atlasie.');
