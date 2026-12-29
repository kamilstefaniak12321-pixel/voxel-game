// node tools/sprawdz_brzegi.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { DEFAULT_TERRAIN, CHUNK_SIZE } from '../src/config.js';
import { getBlockTypeById as type, getBlockId, canPlantStay, getWaterLevel } from '../src/blocks/BlockRegistry.js';
import { LOOSE_ROCK_BLOCKS } from '../src/blocks/looseRocks.js';
import { Chunk } from '../src/world/Chunk.js';
import { createGenerator } from '../src/world/terrain/generators.js';
import { pebbleVariant, shapeBoxes } from '../src/world/ShapeBoxes.js';
import { KINDS } from '../src/world/farSamples.js';

const make = terrain => createGenerator(terrain, 42, true);
const old = make('realistic-rivers'), shores = make('realistic-shores'), reversed = make('realistic-shores');
assert.equal(DEFAULT_TERRAIN, 'realistic-coast');
assert.ok(shores.shoreline && !shores.coast);
const generate = (generator, x, z) => {
    const chunk = new Chunk(x, z);
    generator.generateChunk(chunk);
    return chunk;
};
// Skróty z 1.58.0. Odtworzenie bloków starej doliny, jeziora, wodospadu i gór.
const fixtures = [
    [33, 5, 'e0f68d3bb063dc5ccc4f8d55eb1c8d66a8f9877ff7de8596e30b80d6d5a4bd9f'],
    [15, -13, '840090133c5453cf6342b2a76e723c05eed36e68913ba571a5ad78a85b456c9a'],
    [137, -75, '9800456d5b7e92d554ec58147c7152ecfd056d90d4d919fba4aa0c6cc938cbca'],
    [-4, -86, '356fa39585fe70fc7362354a17661e882b67089b9fa3a3e3262eee0fc31dc00a']
];
const forward = [];
for (const [x, z, hash] of fixtures) {
    const before = generate(old, x, z), after = generate(shores, x, z);
    assert.equal(createHash('sha256').update(before.blocks).digest('hex'), hash);
    for (const field of ['flow', 'flowBounds', 'waterBounds', 'biomes']) assert.deepEqual(after[field], before[field]);
    forward.push(after);
}
for (const { cx, cz, blocks } of forward.reverse()) {
    assert.deepEqual(generate(reversed, cx, cz).blocks, blocks, 'Kolejność generowania nie może zmieniać brzegu');
}

// Płaska plaża i stromy brzeg morski z 1.59.0, także w dotąd nieodkrytych chunkach.
for (const [cx, cz, hash] of [
    [-124, 104, '8cff7c229ceb35a6b222d467f5fba8a3b021b9ac735d04eef17dcca50509e82f'],
    [-119, 196, '9b25832bb4c9864b0e1fced7c432291228f6220257102e9b635975b5f1a5ac3a']
]) {
    assert.equal(createHash('sha256').update(generate(shores, cx, cz).blocks).digest('hex'), hash);
}

const stones = getBlockId('loose_stone'), seen = new Set();
for (let x = -128; x <= 128; x++) seen.add(pebbleVariant(x, -x - 3));
assert.equal(seen.size, 16);
for (const variant of seen) {
    const boxes = shapeBoxes(stones, 'render', variant);
    assert.ok(boxes.length >= 3 && boxes.some(b => b[1] === 0));
    for (const b of boxes) for (let a = 0; a < 3; a++) assert.ok(b[a] >= 0 && b[a] < b[a + 3] && b[a + 3] <= 1);
    assert.deepEqual(shapeBoxes(stones, 'collision', variant), []);
}

const plants = new Set(['reed', 'cattail', 'river_sedge', 'purple_loosestrife', 'fern', 'clover',
    'chamomile', 'plantain', 'water_lily', 'cattail_water', 'water_milfoil', 'duckweed']);
const counted = new Set();
let total = 0, pairs = 0;
for (const [x0, z0, alpine] of [[532,76,false], [248,-205,false], [338,-300,false], [-58,-1371,true], [2192,-1192,false]]) {
    let gravel = 0, stones = 0, dry = 0, reeds = 0;
    for (let z = z0 - 16; z < z0 + 16; z++) for (let x = x0 - 22; x < x0 + 22; x++) {
        const sample = shores.compute(x, z, 0, {});
        const edge = shores.shoreline.at(x, z, sample);
        if (!edge) continue;
        const { blocks, height, top } = shores.columnBlocks(x, z);
        assert.equal(height, old.getHeight(x, z));
        assert.ok(edge.distance >= 1 && edge.distance <= 4.25);
        if (sample.water <= height) {
            dry++;
            const ground = type(blocks[height]);
            assert.equal(shores.surfaceBlock(x, z), ground);
            if (ground === 'gravel') {
                gravel++;
                assert.ok(KINDS.includes(ground));
                if (shores.surfaceBlock(x+1,z) === ground || shores.surfaceBlock(x,z+1) === ground) pairs++;
            }
            const rock = LOOSE_ROCK_BLOCKS[type(blocks[height+1])];
            if (rock) {
                stones++;
                assert.ok(blocks.subarray(height - 6, height + 1).includes(getBlockId(rock.looseRock)));
            }
        }
        for (let y = height+1; y <= top; y++) {
            const id = blocks[y], name = type(id);
            if (y <= sample.water) assert.ok(getWaterLevel(id) >= 0);
            if (!plants.has(name)) continue;
            counted.add(name);
            if (name === 'reed' || name === 'cattail') reeds++;
            assert.ok(canPlantStay(id, blocks[y-1], blocks[y+1]), name + ' na ' + type(blocks[y-1]));
            if (name === 'duckweed' || name === 'water_lily') {
                assert.ok(edge.speed < 1 && y === sample.water);
            }
        }
        total++;
    }
    assert.ok(gravel > dry * 0.06 && gravel < dry * 0.8);
    assert.ok(stones > dry * 0.04 && stones < dry * 0.4);
    if (alpine) assert.equal(reeds, 0);
    else assert.ok(reeds > 0);
}
assert.ok(pairs >= 80, 'Żwir tworzy łachy');
assert.deepEqual(counted, plants);

// Wypełnienie ramki po obu stronach granicy daje te same materiały co
// samodzielny przekrój, także gdy bufor sąsiedztwa nadpisano daleko stąd.
for (const cx of [32, 33, 34]) {
    const chunk = generate(shores, cx, 5);
    for (const lx of [0, CHUNK_SIZE - 1]) for (let lz=0; lz<CHUNK_SIZE; ++lz) {
        const x = cx * CHUNK_SIZE + lx, z = 5 * CHUNK_SIZE + lz;
        const { height, blocks } = reversed.columnBlocks(x,z);
        assert.equal(chunk.getId(lx,height,lz), blocks[height]);
    }
}
console.log(`OK — ${total} kolumn brzegu, ${pairs} połączeń żwiru, ${counted.size} roślin, 16 wariantów kamieni, archiwalne światy i szwy.`);
