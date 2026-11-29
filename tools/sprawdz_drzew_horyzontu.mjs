import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(name, context, next) {
        return next(name === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : name, context);
    }
});

const { createGenerator } = await import('../src/world/terrain/generators.js');
const { CHUNK_SIZE } = await import('../src/config.js');
const { Chunk } = await import('../src/world/Chunk.js');
const { getBlockId } = await import('../src/blocks/BlockRegistry.js');
const { treeSilhouette, createFarVegetationJob, appendFarVegetation, VEGETATION_STRIDE } = await import('../src/world/farVegetation.js');
const { clipFarVegetation } = await import('../src/world/FarVegetationCoverage.js');
const { scanTree, fallingLeaves } = await import('../src/game/TreeScan.js');
const { summarizeFarLayers, summarizeSavedChunk } = await import('../src/world/SavedChunkSurface.js');
const { SavedChunkStore } = await import('../src/storage/SavedChunkStore.js');
const { modifiedChunksInBounds } = await import('../src/world/ModifiedChunks.js');
const { KINDS, createMeshScratch, kindIndex } = await import('../src/world/farSamples.js');
const { meshFarSources } = await import('../src/world/FarTileOverlay.js');

const generator = createGenerator('realistic-346', 731);
const grid = generator.forests.grid;
const tree = generator.forests.treeAt(Math.floor(-192 / grid), Math.floor(-277 / grid));
assert.deepEqual([tree.species, tree.x, tree.y, tree.z], ['birch', -192, 102, -277]);
const home = new Chunk(-12, -18), neighbor = new Chunk(-13, -18);
const homeKey = '-12,-18', neighborKey = '-13,-18';
const chunks = new Map([[homeKey, home], [neighborKey, neighbor]]);
for (const chunk of chunks.values()) generator.generateChunk(chunk);
const savedChunks = new SavedChunkStore({ summarize: summarizeSavedChunk });
const edits = () => modifiedChunksInBounds({ savedChunks, chunks }, -13, -18, -12, -18);
const raw = Float32Array.from(treeSilhouette(tree, 1)), original = raw.slice();
assert.equal(raw.length, VEGETATION_STRIDE * 4);
const unaffected = new Map([['-11,-18', home.blocks], [homeKey, null]]);
assert.equal(clipFarVegetation(raw, unaffected), raw);

// Check every actual box with half-open chunk boundaries, including at negative X.
function assertSide(parts, side, message) {
    assert.ok(parts.length > 0, message);
    for (let at = 0; at < parts.length; at += VEGETATION_STRIDE) {
        assert.ok(parts[at] < parts[at + 3], 'positive width');
        assert.ok(side === 'east' ? parts[at] >= tree.x : parts[at + 3] <= tree.x, message);
    }
}

const chunksWithLeaves = tree.shape.blocks.filter(block => block[3] === 'birch_leaves');
assert.equal(chunksWithLeaves.length, 37);
assert.equal(chunksWithLeaves.filter(([dx]) => tree.x + dx < tree.x).length, 2);
const surfaceBeforeEdit = summarizeSavedChunk(neighbor.blocks);
neighbor.setId(0, 99, 0, getBlockId('oak_planks'));
neighbor.modified = true;
assert.deepEqual(summarizeSavedChunk(neighbor.blocks), surfaceBeforeEdit, 'buried edit at (-208,99,-288)');
assert.equal(clipFarVegetation(raw, edits()), raw, 'a live neighbor edit preserves the whole living crown');
savedChunks.set(neighborKey, neighbor.blocks);
neighbor.modified = false;
const saved = edits();
assert.equal(clipFarVegetation(raw, saved), raw, 'the paged summary agrees with the live edit');
const empty = { positions: new Int16Array(), normals: new Int8Array(), colors: new Uint8Array(),
    surfaceAlbedo: new Uint8Array(), indices: new Uint16Array(), shadowIndices: new Uint16Array() };
const mesh = appendFarVegetation(empty, raw, tree.x, neighbor.cz * CHUNK_SIZE,
    new Uint8Array(KINDS.length * 9), null, saved);
assert.equal(mesh.vegetationStats.trees, 1);
assert.equal(mesh.vegetationStats.boxes, 4);
assert.equal(mesh.indices.length, 144);
assert.equal(mesh.shadowIndices.length, mesh.indices.length);

const oneHome = source => new Map([[homeKey, source]]);
home.setId(15, 88, 15, getBlockId('oak_planks'));
const measured = oneHome(summarizeFarLayers(home.blocks));
assert.equal(clipFarVegetation(raw, oneHome(home.blocks)), raw, 'an unrelated edit in the same chunk');
assert.equal(clipFarVegetation(raw, oneHome(summarizeSavedChunk(home.blocks))), raw, 'the saved home crown');
assertSide(clipFarVegetation(raw, null, measured), 'west', 'visited geometry owns its half of the crown');
const layeredNeighbor = new Map([[neighborKey, summarizeFarLayers(neighbor.blocks)]]);
assertSide(clipFarVegetation(raw, saved, layeredNeighbor), 'east', 'clipping the other side of the seam');
const fullyLayered = new Map([...measured, ...layeredNeighbor]);
assert.equal(clipFarVegetation(raw, saved, fullyLayered).length, 0, 'no duplicate crowns or shadows');

// Trunk in the east tile, part of its crown in the west tile. Whichever
// tile uses the coarse level must produce its own half of the tree. The
// tile with real layers has no duplicate proxy, in either configuration.
function treeAtSeam(chunk, spacing, layers) {
    const cells = CHUNK_SIZE / spacing, width = cells + 2;
    const x0 = chunk.cx * CHUNK_SIZE, z0 = chunk.cz * CHUNK_SIZE;
    const descriptors = createFarVegetationJob(generator, x0, z0, CHUNK_SIZE, spacing,
        new Int16Array(width * width), new Uint8Array(width * width), cells).step().data;
    const own = [];
    for (let at = 0; at < descriptors.length; at += VEGETATION_STRIDE) {
        if (descriptors[at + 8] === tree.x && descriptors[at + 9] === tree.z) {
            own.push(...descriptors.subarray(at, at + VEGETATION_STRIDE));
        }
    }
    assert.ok(own.length, 'the target tile discovers overhangs from a neighboring trunk');
    return appendFarVegetation(empty, Float32Array.from(own), x0, z0, new Uint8Array(KINDS.length * 9),
        null, null, layers, CHUNK_SIZE);
}
for (const [fine, coarse] of [[home, neighbor], [neighbor, home]]) {
    assert.equal(treeAtSeam(fine, 1, fullyLayered).indices.length, 0);
    const partial = treeAtSeam(coarse, 4, null);
    assert.ok(partial.indices.length > 0, 'coarse side of a mixed seam stays visible');
    const xs = partial.positions.filter((_, i) => i % 4 === 0);
    assert.ok(xs.every(x => x >= 0 && x <= CHUNK_SIZE), 'mesh never overlaps the finer tile');
    const sharedEdge = coarse === neighbor ? CHUNK_SIZE : 0;
    assert.ok(xs.includes(sharedEdge), 'the coarse proxy reaches its shared edge');
}

// A step-eight tile samples directly on the birch. Its canopy must remain
// separated from the ground. Boards and exposed logs placed at the exact
// same X/Y/Z still take precedence, including logs of the birch species.
const coarse = { x0: tree.x - 4, z0: tree.z - 4, cells: 1, spacing: 8 };
const ground = { heights: new Int16Array(9).fill(tree.y),
    kinds: new Uint8Array(9).fill(kindIndex('grass')),
    materialIds: new Uint16Array(9).fill(getBlockId('grass')),
    vegetation: Float32Array.from(treeSilhouette(tree, 8)) };
const coarseSources = oneHome(summarizeSavedChunk(home.blocks));
const sampleColumn = (tree.z - home.cz * CHUNK_SIZE) * CHUNK_SIZE + tree.x - home.cx * CHUNK_SIZE;
const savedHome = coarseSources.get(homeKey);
const coarseMesh = () => meshFarSources(ground, coarse, new Uint8Array(KINDS.length * 9), null,
    createMeshScratch(1), { modified: coarseSources, layers: new Map() });
assert.equal(savedHome.materials[sampleColumn], getBlockId('birch_leaves'));
assert.equal(coarseMesh().positions[1], tree.y, 'a leaf surface must not raise the whole coarse terrain column');
for (const type of ['oak_planks', 'birch_log']) {
    savedHome.materials[sampleColumn] = getBlockId(type);
    assert.equal(coarseMesh().positions[1], savedHome.heights[sampleColumn], 'retain a player-built ' + type);
}

const chunkAt = (x, z) => chunks.get(Math.floor(x / CHUNK_SIZE) + ',' + Math.floor(z / CHUNK_SIZE));
const world = {
    getBlockId(x, y, z) {
        const chunk = chunkAt(x, z);
        return chunk?.getId(x - chunk.cx * CHUNK_SIZE, y, z - chunk.cz * CHUNK_SIZE) ?? 0;
    }
};
const scan = scanTree(world, tree.x, tree.y + 1, tree.z);
assert.ok(scan.trunk && scan.living && scan.stump.length > 0);
const leaves = fallingLeaves(world, scan.species, scan.falling, scan.stump);
assert.equal(leaves.length, chunksWithLeaves.length);
for (const { x, y, z } of [...scan.falling, ...leaves]) {
    const chunk = chunkAt(x, z);
    chunk.setId(x - chunk.cx * CHUNK_SIZE, y, z - chunk.cz * CHUNK_SIZE, 0);
    chunk.modified = true;
}
assert.ok(scan.stump.every(({ x, y, z }) => world.getBlockId(x, y, z) === getBlockId('birch_log')));
// Even when only the home chunk is present, the stump must not leave a
// procedural crown in the neighboring area. Repeat after actual save / unload.
const afterCut = oneHome(summarizeFarLayers(home.blocks));
assert.equal(clipFarVegetation(raw, oneHome(home.blocks), afterCut).length, 0);
assert.equal(clipFarVegetation(raw, oneHome(home.blocks)).length, 0);
savedChunks.set(homeKey, home.blocks);
savedChunks.set(neighborKey, neighbor.blocks);
chunks.clear();
const restored = edits();
assert.equal(clipFarVegetation(raw, restored).length, 0);
assert.equal(clipFarVegetation(raw, oneHome(restored.get(homeKey))).length, 0);
const stumpWithPole = structuredClone(restored.get(homeKey));
stumpWithPole.heights[sampleColumn] = tree.y + 35;
stumpWithPole.materials[sampleColumn] = getBlockId('oak_planks');
assert.equal(clipFarVegetation(raw, oneHome(stumpWithPole)).length, 0, 'a tall structure does not regrow the tree');
assert.equal(savedChunks.misses, 0, 'no decompression to draw the saved horizon');
assert.deepEqual(raw, original, 'clipping keeps the reusable worker buffer intact');

console.log('Horyzont: naturalna brzoza 731, korona na granicy, obce edycje w obu chunkach, ścięcie z pniakiem i wyładowanie OK.');
