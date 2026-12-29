// node tools/sprawdz_wybrzeza.mjs
import assert from 'node:assert/strict';
import { CHUNK_SIZE } from '../src/config.js';
import { getBlockTypeById as type } from '../src/blocks/BlockRegistry.js';
import { Chunk } from '../src/world/Chunk.js';
import { createGenerator } from '../src/world/terrain/generators.js';
import { DETAIL_MACRO } from '../src/world/terrain/RealisticGenerator.js';

const make = seed => createGenerator('realistic-coast', seed, true);
const g = make(42), old = createGenerator('realistic-shores', 42, true);

// Dziewięć równoległych przekrojów zatoki. Liczy się ciągły pas
// piasku od wody, a nie odizolowane plamy na zapleczu wydm.
function width(generator, x) {
    let count = 0;
    for (let z = 992; z > 918; z--) {
        const s = generator.compute(x, z);
        if (!count && s.ocean) continue;
        if (generator.surfaceKind(x, z, s, 0) !== 'sand') break;
        assert.ok(!s.water && s.height >= generator.seaLevel);
        count++;
    }
    return count;
}
const widths = [];
for (let x = -220; x <= -180; x += 5) {
    const next = width(g, x);
    assert.ok(next > 1.6 * width(old, x) && next >= 32);
    widths.push(next);
}
assert.ok(new Set(widths).size > 3, 'Zmienna szerokość plaży');

// Cypel ma skalną ścianę nad wodą i stromą krawędź, bez zmiany
// poziomu morza. Obok są osypiska z grubego żwiru.
const face = [];
for (let x = -1672; x <= -1654; x++) {
    const s = g.compute(x, 2649);
    face.push(s.height - g.seaLevel);
    if (s.ocean) assert.equal(s.water, g.seaLevel);
    if (s.coast === 'cliff') assert.equal(g.surfaceKind(x, 2649, s, 0), 'rock');
}
assert.ok(Math.max(...face) > 24 && Math.min(...face) < 0);
assert.ok(face.some((h, i) => h - face[i + 1] > 6));

for (const [x, z, coast] of [[-190, 950, 'beach'], [3182, -256, 'shingle'],
    [-1667, 2650, 'cliff'], [-1923, 2084, 'cliff']]) {
    const s = g.compute(x, z, 0, {});
    assert.equal(s.coast, coast);
    assert.equal(g.biomes.classify(x, z, s), coast === 'cliff' ? 'rocky' : 'beach');
    const { blocks, height } = g.columnBlocks(x, z);
    const surface = type(blocks[height]);
    assert.equal(g.surfaceBlock(x, z), surface);
    if (coast === 'shingle') assert.equal(surface, 'gravel');
    const far = g.farSurface(x, z, 2, true, true);
    assert.equal(far.kind, surface);
    assert.equal(far.top, height + 1);
    const chunk = new Chunk(Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE));
    g.generateChunk(chunk);
    assert.equal(chunk.getId(x - chunk.cx * CHUNK_SIZE, height, z - chunk.cz * CHUNK_SIZE), blocks[height]);
}

// Styk dwóch kafli z ujemnymi współrzędnymi. Zmiana kolejności
// i wyparcie próbek z bufora nie mogą zmienić wysokości ani biomu.
const other = make(42);
const points = [];
for (let x = -1929; x < -1910; x++) {
    for (let z = 2077; z <= 2088; z++) {
        const { height, coast, water } = g.compute(x, z);
        points.push({ x, z, height, coast, water });
        assert.deepEqual(g.compute(x, z, DETAIL_MACRO, {}), old.compute(x, z, DETAIL_MACRO, {}));
    }
}
for (const { x, z, height, coast, water } of points.reverse()) {
    other.coast.distance(x + 1024, z);
    const s = other.compute(x, z);
    assert.deepEqual([s.height, s.coast, s.water], [height, coast, water]);
}

for (const [x, z] of [[532,76], [248,-205], [338,-300], [2192,-1192]]) {
    const s = g.compute(x, z), before = old.compute(x, z);
    assert.equal(s.coast, null);
    for (const k of ['height', 'water', 'river', 'lake', 'flowX', 'flowZ']) assert.equal(s[k], before[k]);
}
const otherSeed = make(4242);
assert.equal(otherSeed.compute(-4096, -3802).coast, 'beach');
assert.equal(otherSeed.compute(-4096, -3760).ocean, true);

// Ta plaża miała ciągły pas namorzynów zasłaniający przybój.
// Pozostają palmy na górnym piasku i las dalej w głębi lądu.
const grid = g.forests.F.grid;
let palms = 0, trees = 0;
for (let i = Math.floor(-2041 / grid); i < Math.ceil(-1921 / grid); i++) {
    for (let j = Math.floor(1604 / grid); j < Math.ceil(1724 / grid); j++) {
        const tree = g.forests.descriptorAt(i, j);
        if (!tree) continue;
        const s = g.compute(tree.x, tree.z);
        assert.ok(!s.ocean);
        if (s.coast === 'beach') {
            assert.ok(s.coastDistance >= 19);
            palms++;
        } else trees++;
    }
}
assert.ok(palms > 0 && trees > 0);

console.log('OK: wybrzeża, piasek w zatoce', Math.min(...widths), '–', Math.max(...widths),
    'bloków, klif', Math.max(...face), 'bloków, zgodność z horyzontem i hydrologią.');
