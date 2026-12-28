// node tools/sprawdz_daleka_wode.mjs
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { Worker } from 'node:worker_threads';
import { getBlockId } from '../src/blocks/BlockRegistry.js';
import { CHUNK_SIZE } from '../src/config.js';
import { meshFarSources } from '../src/world/FarTileOverlay.js';
import { createMeshScratch, KINDS, sampleFarTile } from '../src/world/farSamples.js';
import { summarizeFarLayers } from '../src/world/SavedChunkSurface.js';
import { createGenerator } from '../src/world/terrain/generators.js';

const palette = new Uint8Array(KINDS.length * 9).fill(128);
const tile = { x0: 4, z0: 4, cells: 4, spacing: 1 };
const water = (depth, top = 16) => ({ kind: 'water', top, floor: top - depth });

function sample(farSurface, { x0, z0, spacing, cells } = tile) {
    const width = cells + 2;
    const heights = new Int16Array(width * width);
    const kinds = new Uint8Array(heights.length), materialIds = new Uint16Array(heights.length);
    let waterDepths = null;
    for (let row = 0; row < width; row++) {
        waterDepths = sampleFarTile({ farSurface }, x0, z0, spacing, cells, heights, kinds,
            row, row + 1, materialIds, false, false, waterDepths);
    }
    return { heights, kinds, materialIds, waterDepths };
}
function mesh(raw, area = tile, sources = null) {
    return meshFarSources(raw, area, palette, null, createMeshScratch(area.cells), sources);
}
function surface({ normals, colors, surfaceAlbedo }) {
    const rgb = [];
    for (let p = 0; p < normals.length; p += 4) {
        if (normals[p + 1] !== 127 || colors[p + 3] !== 0) continue;
        const color = colors.slice(p, p + 3);
        assert.deepEqual(surfaceAlbedo.slice(p, p + 3), color);
        rgb.push(color);
    }
    return rgb;
}

assert.equal(sample(() => ({ kind: 'rock', top: 16 })).waterDepths, null);
const deepRaw = sample(() => water(18)), deep = surface(mesh(deepRaw));
const shallow = surface(mesh(sample(() => water(1))));
assert.equal(deep.length, 4, 'Jedna płaska tafla w głębi morza');
assert.ok(shallow[0].every((v, i) => v > deep[0][i]), 'Dno rozjaśnia płyciznę');
assert.ok(deep[0][2] > deep[0][1] && deep[0][1] > deep[0][0]);
assert.equal(surface(mesh(sample(x => water(x < 6 ? 1 : 18)))).length, 8,
    'Scalanie wierzchów nie gubi zmiany głębokości');

const neighbour = { ...tile, x0: 8 };
const coast = x => water(x < 8 ? 1 : 18);
const left = surface(mesh(sample(coast))), right = surface(mesh(sample(coast, neighbour), neighbour));
assert.deepEqual(left[3], right[0], 'Oba kafle używają tych samych próbek na szwie');
assert.ok(left[3][1] < shallow[0][1] && left[3][1] > deep[0][1]);
assert.deepEqual(surface(mesh(sample(x => x < 8 ? water(1) : water(18, 19)))), shallow,
    'Górny bieg rzeki nie zmienia koloru tafli poniżej progu');

function falls(raw) {
    const { colors } = mesh(raw), drops = [];
    for (let p = 0; p < colors.length; p += 4) {
        const flag = colors[p + 3];
        if (flag === 10 || flag === 230) drops.push([colors[p], flag]);
    }
    return drops.sort();
}
assert.deepEqual(falls(deepRaw), [], 'Fartuchy kafli nie tworzą wodospadów');
assert.deepEqual(falls(sample(x => water(1, x < 6 ? 16 : 15))),
    [[0, 10], [0, 10], [1, 10], [1, 10]], 'Niski stopień ma barwę początku wodospadu');
assert.deepEqual(falls(sample(x => water(1, x < 6 ? 16 : 12))),
    [[0, 10], [0, 10], [4, 10], [4, 10]], 'Próg nad wodą');
assert.deepEqual(falls(sample((x, z) => z < 6 ? water(1) : { kind: 'rock', top: 10 })),
    [[0, 10], [0, 10], [6, 230], [6, 230]], 'Próg nad skałą');

const columns = CHUNK_SIZE ** 2;
const blocks = new Uint16Array(16 * columns).fill(getBlockId('stone'));
blocks.fill(getBlockId('water'), 15 * columns);
const edits = { modified: new Map(), layers: new Map([['0,0', summarizeFarLayers(blocks)]]) };
assert.deepEqual(surface(mesh(deepRaw, tile, edits)), shallow, 'Podniesione dno w zapisie');
assert.deepEqual(surface(mesh(deepRaw)), deep, 'Nałożenie zmian nie modyfikuje generatora');

// Prawdziwy worker i przeliczanie po wierszu w grze na przekroju rzeki.
const terrain = 'realistic-rivers', seed = 4242;
const generator = createGenerator(terrain, seed);
const area = { x0: 196, z0: -75, spacing: 1, cells: 8 };
const raw = sample(generator.farSurface.bind(generator), area);
assert.ok(raw.waterDepths?.some(d => d > 1));
const worker = new Worker(new URL('./fixtures/chunk-generation-worker.mjs', import.meta.url),
    { workerData: { module: 'FarTerrainWorker' } });
try {
    const receive = async () => (await once(worker, 'message', { signal: AbortSignal.timeout(30000) }))[0];
    assert.equal((await receive()).type, 'ready');
    worker.postMessage({ type: 'init', terrain, seed });
    worker.postMessage({ type: 'palette', colors: palette, albedo: null });
    worker.postMessage({ type: 'tile', id: 1, ...area });
    const result = await receive();
    assert.deepEqual(result.waterDepths, raw.waterDepths);
    assert.deepEqual(result.mesh, mesh(raw, area));
} finally {
    await worker.terminate();
}
console.log('OK: głębokość i kolor dalekiej wody, szwy, wodospady, edycje oraz zgodność wątku.');
