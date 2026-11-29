// Dane wielowarstwowego LOD, jego cykl życia oraz zgodność ze starymi zapisami.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, next) {
    if (specifier === 'three') specifier = new URL('../lib/three/three.module.js', import.meta.url).href;
    return next(specifier, context);
} });

const { CHUNK_SIZE, CHUNK_HEIGHT } = await import('../src/config.js');
const { getBlockId, TRUNCATED_PLANT_IDS } = await import('../src/blocks/BlockRegistry.js');
const { Chunk } = await import('../src/world/Chunk.js');
const { SavedChunkStore } = await import('../src/storage/SavedChunkStore.js');
const { FarLayerCache } = await import('../src/world/FarLayerCache.js');
const { MAX_FAR_COLUMN_RUNS, farSurfaceId, summarizeFarLayers, summarizeSavedChunk, readFarLayerColumn } = await import('../src/world/SavedChunkSurface.js');
const { ChunkGenerationData, generationTransfers } = await import('../src/world/ChunkGenerationData.js');

const columns = CHUNK_SIZE * CHUNK_SIZE;
const stone = getBlockId('stone'), water = getBlockId('water'), wood = getBlockId('oak_planks');
const testColumn = 7 * CHUNK_SIZE + 2;
const scene = new Uint16Array(39 * columns);
function fill(blocks, column, bottom, top, id) {
    for (let y = bottom; y < top; y++) blocks[y * columns + column] = id;
}
function runs(source, column = testColumn) {
    return [...readFarLayerColumn(source, column)];
}
fill(scene, testColumn, 0, 17, stone);
fill(scene, testColumn, 17, 19, water);
fill(scene, testColumn, 33, 34, wood);
assert.equal(farSurfaceId(getBlockId('water_flow_3')), water);
assert.equal(farSurfaceId(getBlockId('water_falling')), water);
assert.equal(farSurfaceId(getBlockId('indygowiec_etap3')), 0);
const expected = [0, 17, stone, 17, 19, water, 33, 34, wood];
assert.deepEqual(runs(summarizeFarLayers(scene)), expected);
assert.deepEqual(runs(summarizeFarLayers(scene), 0), []);
assert.equal(summarizeFarLayers(scene).heights[testColumn], 34);

// Stary format 8-bit i jego dawne identyfikatory roślin muszą zachowywać
// się tak jak rzeczywisty bliski chunk przy wczytaniu.
const bytes = Uint8Array.from(scene);
const migrated = TRUNCATED_PLANT_IDS.findIndex(id => id > 0);
assert.ok(migrated > 0);
fill(bytes, testColumn + 1, 35, 36, migrated);
const old = new Chunk(0, 0);
assert.ok(old.loadBlocks(bytes));
assert.deepEqual(summarizeFarLayers(bytes), summarizeFarLayers(old.blocks));
assert.equal(summarizeFarLayers(new Uint8Array(columns + 1)), null);

// Wysokości powyżej 255 i patologiczna kolumna nie przepełnią formatu.
const alternating = new Uint16Array(CHUNK_HEIGHT * columns);
for (let y = 0; y < CHUNK_HEIGHT; y += 2) fill(alternating, 0, y, y + 1, y % 4 ? stone : wood);
const dense = summarizeFarLayers(alternating);
assert.equal(dense.heights[0], CHUNK_HEIGHT - 1);
assert.equal(runs(dense, 0).length, MAX_FAR_COLUMN_RUNS * 3);
assert.equal(runs(dense, 0)[0], 0);
assert.equal(runs(dense, 0).at(-2), dense.heights[0]);

const saved = new SavedChunkStore({ summarize: summarizeSavedChunk, maxDecodedBytes: 0 });
const key = '-1,2', forgotten = [], cache = new FarLayerCache(2, key => forgotten.push(key));
const world = { savedChunks: saved, chunks: new Map(), chunkKey: (cx, cz) => `${cx},${cz}` };
saved.set(key, scene);
const savedSource = cache.read(world, -1, 2), misses = saved.stats().misses;
assert.deepEqual(runs(savedSource), expected);
assert.equal(cache.read(world, -1, 2), savedSource);
assert.equal(cache.read(world, 100, 100), null);
assert.equal(saved.stats().misses, misses);
assert.equal(saved.stats().decodedBytes, 0);
const changed = scene.slice();
fill(changed, testColumn, 33, 34, 0);
saved.set(key, changed);
assert.deepEqual(runs(cache.read(world, -1, 2)), [0, 17, stone, 17, 19, water]);

// Wielokrotna zmiana w jednej kolumnie przed odbudową daje dokładnie taki
// sam opis jak ponowne przeskanowanie wszystkich voxeli.
const live = new Chunk(-1, 2);
live.loadBlocks(scene);
world.chunks.set(key, live);
assert.deepEqual(runs(cache.read(world, -1, 2)), expected);
fill(live.blocks, testColumn, 19, 33, wood);
fill(live.blocks, 15, 63, 64, stone);
live.maxY = 64;
cache.changed(key, testColumn);
cache.changed(key, testColumn);
cache.changed(key, 15);
assert.deepEqual(cache.read(world, -1, 2), summarizeFarLayers(live.blocks));
saved.set(key, live.blocks);
cache.unload(world, live, key);
world.chunks.delete(key);
const missesAfterUnload = saved.stats().misses;
assert.deepEqual(cache.read(world, -1, 2), summarizeFarLayers(live.blocks));
assert.equal(saved.stats().misses, missesAfterUnload);

// Naturalny chunk pozostaje znany do wyparcia z LRU. Fallback nie tworzy ani
// bloku zapisu, ani świata poza odwiedzonym terenem.
const natural = new Chunk(1, 0);
natural.loadBlocks(scene);
world.chunks.set('1,0', natural);
cache.read(world, 1, 0);
cache.unload(world, natural, '1,0');
world.chunks.delete('1,0');
assert.deepEqual(runs(cache.read(world, 1, 0)), expected);
for (const x of [2, 3]) {
    const key = x + ',0';
    saved.set(key, scene);
    cache.read(world, x, 0);
}
assert.equal(cache.entries.size, 2);
assert.deepEqual(forgotten, ['1,0']);
assert.equal(cache.read(world, 1, 0), null);
assert.equal(saved.has('1,0'), false);
assert.deepEqual(runs(cache.read(world, -1, 2)), runs(summarizeFarLayers(live.blocks)));

// Teleport: usuwany chunk wypadł już z cache. Nie skanuj go na głównym
// wątku tylko po to, aby natychmiast wyrzucić inne widoczne podsumowanie.
const unmapped = [];
world.onFarChunkChanged = (...args) => unmapped.push(args);
cache.unload(world, { cx: 4, cz: 2, get blocks() { throw Error('zbędny skan'); } }, '4,2');
assert.deepEqual(unmapped, [[4, 2, false]]);
assert.equal(cache.entries.size, 2);

const generator = new ChunkGenerationData('flat', 731);
const data = generator.generate(-1, 2, scene, true);
const transferred = structuredClone(data, { transfer: generationTransfers(data) });
assert.deepEqual(runs(transferred.farLayers), expected);
assert.ok(Object.values(data.farLayers).every(array => array.byteLength === 0));
assert.equal(generator.generate(-1, 2, scene).farLayers, null);
console.log('OK: przedziały LOD, woda i prześwit, stary zapis, wersje, edycje, LRU, wyładowanie i transfer z workera.');
