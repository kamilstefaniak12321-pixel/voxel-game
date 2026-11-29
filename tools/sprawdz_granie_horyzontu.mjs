import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Only the GPU atlas requires a DOM; the generator, worker and quadtree below are real.
registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/rendering/TextureAtlas.js')) {
            return { format: 'module', shortCircuit: true, source: `
                import { Color } from 'three';
                export const blockAtlasTexture = null, atlasAverageTexture = null, atlasAveragesReady = Promise.resolve();
                export const atlasReady = Promise.resolve({tileSize:16,mipmaps:false});
                export const getAtlasAverage = () => new Color(.3,.4,.2), getTileColors = () => [];
                export const getAtlasUV = () => ({uMin:0,uMax:1,vMin:0,vMax:1});
                export const ATLAS_COLUMNS = 16, ATLAS_ROWS = 16, ATLAS_TILES = {water:{x:0,y:0}};
            ` };
        }
        return next(url, context);
    }
});

const { createGenerator } = await import('../src/world/terrain/generators.js');
const { FarTerrain } = await import('../src/world/FarTerrain.js');
const { WORLD_BORDER } = await import('../src/config.js');
const size = 256;

// Along each X, look through a complete 256-block depth (orthographic skyline).
function profile(generator, x0, z0, spacing, full, refine) {
    const line = new Int16Array(size);
    for (let i = 0; i < size; i += spacing) {
        let peak = 0;
        for (let j = 0; j < size; j += spacing) {
            const x = x0 + i + (spacing >> 1), z = z0 + j + (spacing >> 1);
            const y = full ? generator.getHeight(x, z) + 1 : generator.farSurface(x, z, spacing, spacing <= 8, refine).top;
            peak = Math.max(peak, y);
        }
        line.fill(peak, i, i + spacing);
    }
    return line;
}

function error(actual, expected) {
    let absolute = 0, deficit = 0;
    for (let i = 0; i < size; i++) {
        const difference = expected[i] - actual[i];
        absolute += Math.abs(difference);
        deficit = Math.max(deficit, difference);
    }
    return { mean: absolute / size, deficit };
}

for (const [seed, x0, z0, peak] of [[4242, -2240, -2752, 305], [731, 1280, 2048, 316]]) {
    const generator = createGenerator('realistic-346', seed);
    const actual = profile(generator, x0, z0, 1, true);
    assert.equal(Math.max(...actual), peak);
    for (const spacing of [4, 16, 32, 64]) {
        const old = profile(generator, x0, z0, spacing, false, false);
        const improved = profile(generator, x0, z0, spacing, false, true);
        const before = error(old, actual), after = error(improved, actual);
        const label = `seed ${seed}, spacing ${spacing}`;
        assert.ok(after.mean < before.mean, label + ' mean absolute skyline error');
        assert.ok(after.deficit < before.deficit, label + ' largest missing height');
        if (spacing === 4) assert.equal(Math.max(...improved), peak, label + ' summit');
        console.log(`${label}, MAE ${before.mean.toFixed(2)} → ${after.mean.toFixed(2)}, max deficit ${before.deficit} → ${after.deficit}`);
    }
}

const generator = createGenerator('realistic-346', 4242);
for (const [x, z] of [[-3000, -1238], [-3000, -476], [-401, -1111], [-WORLD_BORDER, WORLD_BORDER - 1]]) {
    for (const spacing of [1, 4, 16, 64, 128]) {
        const base = generator.farSurface(x, z, spacing);
        assert.deepEqual(generator.farSurface(x, z, spacing, false, true), base, 'sea, plain, bank and border controls');
    }
}

const originalCompute = generator.compute.bind(generator);
let samples = 0;
generator.compute = (...args) => { samples++; return originalCompute(...args); };
assert.equal(generator.hasFarRidge(-2304, -2816, 256), true);
assert.equal(samples, 5, 'bounded macro probes');
assert.equal(generator.hasFarRidge(-2304, -2816, 256), true);
assert.equal(samples, 5, 'selection reuses the cached decision');
assert.equal(generator.hasFarRidge(-3000, -476, 256), false);
generator.compute = originalCompute;

const far = Object.assign(Object.create(FarTerrain.prototype), {
    world: {}, generator, inner: 0, outer: 8192, lodSplits: new Set(), tiles: new Map()
});
function visit(level, distance, x = -2304, z = -2816, potato = false, scenery = false) {
    far.setDetail(level, potato, scenery);
    const tiles = [], splits = new Set();
    far.visit(8, x, z, { x: x - distance, z, height: 0 }, tiles, splits);
    far.lodSplits = splits;
    return tiles;
}

assert.equal(visit(2, 950).length, 4, 'rough tile gets a finer mesh beyond 800 blocks');
assert.equal(visit(2, 1160).length, 4, 'tile remains split across the hysteresis margin');
const detailedTile = visit(2, 1300)[0];
assert.equal(detailedTile.spacing, 8, 'one bounded ring of refinement');
assert.equal(detailedTile.refineRidges, true);
assert.equal(visit(2, 950, -3000, -476).length, 1, 'flat land keeps the ordinary ring');
const lowTile = visit(1, 1300)[0];
assert.equal(lowTile.spacing, detailedTile.spacing);
assert.equal(lowTile.refineRidges, false);
assert.notEqual(lowTile.key, detailedTile.key, 'switching quality cannot reuse heights from the previous profile');
assert.equal(visit(3, 1300)[0], detailedTile, 'mid and high can share the same sampled tile');
assert.equal(visit(3, 1300, -2304, -2816, true)[0].refineRidges, false);
assert.equal(visit(3, 1300, -2304, -2816, false, true)[0].refineRidges, false);

let packet;
globalThis.self = { postMessage(message) { if (message.type === 'tile') packet = message; } };
await import('../src/world/FarTerrainWorker.js');
self.onmessage({data:{type:'init', terrain:'realistic-346', seed:4242}});
const workerEntry = { ready:true, busy:0, worker:{postMessage(data){ self.onmessage({data}); }} };
const request = Object.assign(Object.create(FarTerrain.prototype), {
    generator, requests:new Map(), nextRequest:1, sourcesFor:()=>null, workerSources:()=>null
});
const results = [];
for (const refineRidges of [false, true]) {
    const tile = { x0:-2240, z0:-2752, cells:16, spacing:16, size:256, vegetation:false, refineRidges };
    request.workers = [];
    request.requestSamples(tile, Infinity);
    request.workers = [workerEntry];
    request.requestSamples({...tile, raw:null}, Infinity);
    for (const field of ['heights', 'kinds', 'materialIds']) {
        assert.deepEqual(tile.raw[field], packet[field], 'worker/fallback ' + field);
    }
    results.push(packet);
}
assert.notDeepEqual(results[0].heights, results[1].heights, 'quality reaches both samplers');
assert.deepEqual(results[0].materialIds, results[1].materialIds, 'ridge refinement preserves center materials');
console.log('OK — ridge geometry, selection, cache and worker/fallback.');
