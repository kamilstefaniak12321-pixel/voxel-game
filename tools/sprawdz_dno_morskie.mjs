import assert from 'node:assert/strict';
import { CHUNK_SIZE, DEFAULT_TERRAIN } from '../src/config.js';
import { getBlockTypeById as type, getBlockId, getWaterLevel, canPlantStay } from '../src/blocks/BlockRegistry.js';
import { createGenerator } from '../src/world/terrain/generators.js';
import { Chunk } from '../src/world/Chunk.js';

const g = createGenerator(DEFAULT_TERRAIN, 42, true);
const previous = createGenerator('realistic-shores', 42, true);
const sea = g.seaLevel, water = getBlockId('water');
assert.ok(g.seabed && !previous.seabed);
const sites = [[-1272,1684], [-1584,2716], [-1524,3244], [-1936,1000], [-1296,2500], [-1692,784]];
const substrates = new Set(), life = new Set();
let columns = 0, stems = 0, tips = 0;
const chunks = [];
for (const [cx, cz] of sites) {
    const chunk = new Chunk(Math.floor(cx / CHUNK_SIZE), Math.floor(cz / CHUNK_SIZE));
    g.generateChunk(chunk);
    chunks.push(chunk);
    for (let i = 0; i < CHUNK_SIZE; ++i) for (let j = 0; j < CHUNK_SIZE; ++j) {
        const x = chunk.cx * CHUNK_SIZE + i, z = chunk.cz * CHUNK_SIZE + j;
        const s = g.compute(x, z, undefined, {});
        assert.ok(s.ocean && s.height >= 3 && s.height < sea);
        const {height, blocks, top} = g.columnBlocks(x, z);
        assert.equal(height, s.height);
        assert.equal(top, sea);
        assert.equal(g.surfaceBlock(x, z), type(blocks[height]));
        assert.equal(g.farSurface(x, z, 2).floor, height + 1);
        substrates.add(type(blocks[height]));
        for (let y = 0; y <= sea; ++y) {
            assert.equal(chunk.getId(i, y, j), blocks[y], 'przekrój i chunk');
            if (y <= height) continue;
            const id = blocks[y];
            assert.equal(getWaterLevel(id), 0);
            if (id === water) continue;
            assert.ok(y < sea && canPlantStay(id, blocks[y-1], blocks[y+1]));
            const name = type(id);
            life.add(name);
            if (name.startsWith('coral_')) {
                assert.equal(type(blocks[y-1]), 'limestone');
                assert.ok(s.reef > 0.25 && sea-height <= 22);
            }
            if (name === 'kelp_stem') {
                assert.ok(['kelp_stem', 'kelp_tip'].includes(type(blocks[y+1])));
                stems++;
            } else if (name === 'kelp_tip') {
                assert.equal(type(blocks[y-1]), 'kelp_stem');
                tips++;
            }
        }
        columns++;
    }
}
assert.deepEqual([...life].sort(), ['coral_branch','coral_fan','coral_table','coral_tube','kelp_stem','kelp_tip','sea_grass']);
assert.ok(substrates.has('limestone') && substrates.has('sand') && substrates.has('gravel') && substrates.size >= 5);
assert.ok(stems > 2 * tips && tips > 20);
const reverse = createGenerator(DEFAULT_TERRAIN, 42, true);
for (const chunk of chunks.reverse()) {
    const fresh = new Chunk(chunk.cx, chunk.cz);
    reverse.generateChunk(fresh);
    assert.deepEqual(fresh.blocks, chunk.blocks, 'niezależność od kolejności generowania');
}

// Głęboki rów z dwiema krawędziami, ciągły wzdłuż osi, z miejscem na podłoże.
for (let x = -1938; x <= -1932; ++x) {
    const bottom = g.getHeight(x, 1000);
    assert.ok(bottom >= 3 && sea - bottom >= 85);
    for (const z of [986, 1014]) assert.ok(g.getHeight(x,z) > bottom + 32);
    assert.ok(previous.getHeight(x,1000) > bottom + 30);
}
for (const seed of [42, 4242, -703]) {
    const generator = createGenerator(DEFAULT_TERRAIN, seed, true);
    for (let x = -4500; x < 4500; x += 103) for (let z = -4500; z < 4500; z += 113) {
        const s = generator.compute(x,z);
        assert.ok(Number.isInteger(s.height) && s.height >= 2 && s.height < generator.top);
        if (!s.ocean || s.river || s.lake || s.waterfallPool) {
            assert.ok(!s.bottom && !s.trench && !s.reef, 'morze nie zmienia rzek, jezior ani lądu');
        }
        if (s.reef > 0.25) assert.ok(generator.temperatureAt(x,z) > 0);
    }
}
console.log('OK — dno morskie,', columns, 'kolumn,', substrates.size, 'podłoży,', life.size, 'typów życia,', tips, 'listownic');
