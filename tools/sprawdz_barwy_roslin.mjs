// node tools/sprawdz_barwy_roslin.mjs
// Mierzymy gotowe obszary półrealistycznych kart, łącznie z wariantami
// siedlisk. Dane wejściowe pochodzą z tego samego atlasu co gra.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readTextureRegion } from './texture_regions.mjs';

registerHooks({
    load(url, context, next) {
        return next(url, url.endsWith('.js') && url.includes('/src/') ? { ...context, format: 'module' } : context);
    }
});

const { PLANT_MODELS } = await import('../src/blocks/plantModels.js');
const { PLANE_REGIONS } = await import('../src/rendering/PlaneModelGeometry.js');
const { drawPlantArt } = await import('../src/rendering/PlantArt.js');
const { WORLD_ATLAS_TILES } = await import('../src/rendering/TextureSheetData.js');

const active = new Map();
for (const model of PLANT_MODELS) {
    for (const { semi } of [...model.stages, ...(model.variants ?? [])]) {
        if (!semi) continue;
        const { texture, spec } = semi;
        if (!active.has(texture)) active.set(texture, new Set());
        const regions = active.get(texture);
        if (spec.liscie) regions.add('leaf');
        if (spec.lodygi || spec.liscie?.pien) regions.add('stem');
        const kind = spec.kwiat?.rodzaj;
        if (['pompon', 'gwiazda', 'koszyczek', 'dzwonek'].includes(kind)) regions.add('side');
        if (['pompon', 'gwiazda', 'koszyczek', 'kielich'].includes(kind)) regions.add('top');
        if (['kielich', 'klos', 'wiecha', 'owoce'].includes(kind)) regions.add('petal');
    }
}
assert.ok(active.size >= 119);

const read = key => new Uint8ClampedArray(readTextureRegion(WORLD_ATLAS_TILES[key].region).rgba);
const painted = new Map();
drawPlantArt(read, (key, rgba) => painted.set(key, rgba), WORLD_ATLAS_TILES);

function pixels(tile, region) {
    const [x, y, w, h] = PLANE_REGIONS[region];
    const colors = new Map();
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const p = ((y + j) * 16 + x + i) * 4;
        if (tile[p + 3]) colors.set(j * 16 + i, tile[p] << 16 | tile[p + 1] << 8 | tile[p + 2]);
    }
    return colors;
}

function checkBlade(leaf, key) {
    // Korzeń przy osi karty. Pojedyncze źdźbła mogą się stykać
    // narożnikami, ale nie powinny kończyć się w powietrzu.
    const frontier = [7 * 16 + 3, 7 * 16 + 4];
    assert.ok(frontier.some(p => leaf.has(p)), key + ' — ogonek');
    const unseen = new Set(leaf.keys());
    while (frontier.length) {
        const p = frontier.pop();
        if (!unseen.delete(p)) continue;
        for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) frontier.push(p + y * 16 + x);
    }
    assert.equal(unseen.size, 0, key + ' — oderwane piksele');
}

const shoots = new Set();
const blades = new Set();
let count = 0;
for (const [key, regions] of active) {
    const tile = painted.get(key);
    const original = read(key);
    assert.equal(tile.length, 16 * 16 * 4);
    for (const region of regions) {
        const colors = pixels(tile, region);
        const label = key + ' — ' + region;
        assert.notDeepEqual(colors, pixels(original, region), label);
        assert.ok(new Set(colors.values()).size >= 4, label + ' — cieniowanie');
        if (region === 'leaf') {
            checkBlade(colors, key);
            blades.add([...colors.keys()].join(','));
            if (key.includes('/sadzonka-')) {
                const shoot = [...colors.entries()].join(',');
                assert.ok(!shoots.has(shoot), label + ' — nierozróżnialna sadzonka');
                shoots.add(shoot);
            }
        }
        if (region === 'stem') assert.equal(colors.size, 16, label + ' — przerwana łodyga');
        count++;
    }
}
assert.ok(shoots.size >= 42 && blades.size >= 30);

// Tylko zielone piksele podlegają barwieniu przez klimat i porę roku.
// Próbki brzegowe z łąki, mokradła, lasu i wysokiego piętra gór.
for (const id of ['stokrotki', 'kaczence', 'zawilce', 'szarotka']) {
    const tile = painted.get('models/rosliny/krotka-trawa/wariant-' + id);
    const green = c => (c >> 8 & 255) > Math.max(c >> 16, c & 255);
    assert.ok([...pixels(tile, 'leaf').values()].every(green), id + ' — zieleń');
    assert.ok(![...pixels(tile, 'top').values()].some(green), id + ' — kolor płatków');
}
console.log('OK: półrealistyczne rośliny —', active.size, 'arkuszy,', count, 'obszarów,', blades.size,
    'pokrojów liści i', shoots.size, 'sadzonek.');
