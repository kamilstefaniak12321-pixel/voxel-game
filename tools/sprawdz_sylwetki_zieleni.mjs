// node tools/sprawdz_sylwetki_zieleni.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readTextureRegion } from './texture_regions.mjs';
import { WORLD_ATLAS_TILES as tiles } from '../src/rendering/TextureSheetData.js';
import { drawPlantSprites, isPlantSprite } from '../src/rendering/PlantSprites.js';

const source = new Map();
const painted = new Map();
function read(key) {
    const { width, height, rgba } = readTextureRegion(tiles[key].region);
    assert.deepEqual([width, height], [16, 16], key);
    source.set(key, rgba);
    return new Uint8ClampedArray(rgba);
}
drawPlantSprites(read, (key, data) => {
    assert.ok(isPlantSprite(key) && !painted.has(key), key);
    const raw = source.get(key);
    const colors = new Set();
    let changed = 0;
    for (let p = 0; p < raw.length; p += 4) {
        assert.equal(data[p + 3], raw[p + 3], key + ' — obrys celownika');
        if (!raw[p + 3]) continue;
        const rgb = data[p] << 16 | data[p + 1] << 8 | data[p + 2];
        assert.ok(rgb !== 0, key + ' — brakująca barwa');
        colors.add(rgb);
        if (rgb !== (raw[p] << 16 | raw[p + 1] << 8 | raw[p + 2])) changed++;
    }
    assert.ok(colors.size >= 4 && changed >= 4, key + ' — rysunek i cieniowanie');
    painted.set(key, data);
}, tiles);

for (const name of ['fern', 'clover', 'nettle', 'plantain', 'poppy', 'cornflower',
    'chamomile', 'dandelion', 'heather', 'crocus', 'reed', 'short_grass', 'tall_grass', 'dune_grass']) {
    assert.ok(painted.has(name), name);
}
for (const key of Object.keys(tiles)) {
    if (key.startsWith('models/rosliny/') && key.includes('prosty')) assert.ok(painted.has(key), key);
    else if (key.includes('polrealistyczny') || key.includes('/wariant-') || key.startsWith('item_')) {
        assert.ok(!painted.has(key), key + ' — inny poziom albo ikona przedmiotu');
    }
}

function count(key, match) {
    const data = painted.get(key);
    let sum = 0;
    for (let p = 0; p < data.length; p += 4) {
        if (data[p + 3] && match(data[p], data[p+1], data[p+2])) sum++;
    }
    return sum;
}
const blue = (r,g,b) => b > r + 30 && b > g + 25;
const flax = 'models/rosliny/len/prosty-';
assert.ok(count('cornflower', blue) > 10);
assert.ok(count('poppy', (r,g,b) => r > g + 65 && r > b + 65) > 10);
assert.equal(count(flax + '1', blue), 0);
assert.ok(count(flax + '2', blue) >= 20);
assert.equal(count(flax + '3', blue), 0);
assert.ok(count(flax + '3', (r,g,b) => r > g && g > b) > 50);
assert.ok(count('models/rosliny/krotka-trawa/wariant-niezapominajki-prosty', blue) >= 4);

// Sprawdzaj kafelki faktycznie wybrane przez etapy, łącznie z sadzonką
// i wspólnym krzewem tuż po zbiorze.
const red = (r,g,b) => r > g + 55 && r > b + 55;
for (const [name, fruit] of [
    ['borowka', blue],
    ['jezyna', (r,g,b) => b > r && b > g + 18],
    ['leszczyna', (r,g,b) => r > g + 38 && g > b + 26],
    ['chili', red],
    ['truskawka', red]
]) {
    const url = new URL('../assets/models/rosliny/' + name + '/model.json', import.meta.url);
    const stages = JSON.parse(readFileSync(url, 'utf8')).etapy.map(stage => stage.prosty.kafelek);
    for (const key of stages) {
        assert.ok(painted.has(key), key);
        assert.equal(count(key, (r,g,b) => Math.min(r,g,b) === 0), 0, key + ' — jaskrawe kolory starego atlasu');
    }
    const [young, leaves, few, full] = stages.map(key => count(key,fruit));
    assert.ok(young === 0 && leaves === 0 && few > 0 && full > few, name + ' — ilość owoców');
}
console.log('OK: ' + painted.size + ' sylwetek, obrysy atlasu, barwy kwiatów, dojrzewanie lnu i pięć krzewów.');
