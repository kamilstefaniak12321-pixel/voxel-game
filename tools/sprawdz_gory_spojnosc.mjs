// node tools/sprawdz_gory_spojnosc.mjs
// Stałe stanowiska z obu stron granic chunków. Generujemy je raz
// bezpośrednio, drugi raz od końca ścieżką workera i odtwarzamy z zapisu.
import assert from 'node:assert/strict';
import { CHUNK_SIZE as N, CHUNK_HEIGHT, WORLD_SPAWN_X, WORLD_SPAWN_Z } from '../src/config.js';
import { getBlockId, isSolidId, isLiquidId, isTreeId } from '../src/blocks/BlockRegistry.js';
import { RealisticGenerator, DETAIL_FULL } from '../src/world/terrain/RealisticGenerator.js';
import { BIOME_KEYS } from '../src/world/terrain/Biomes.js';
import { Chunk } from '../src/world/Chunk.js';
import { ChunkGenerationData } from '../src/world/ChunkGenerationData.js';
import { sampleFarTile } from '../src/world/farSamples.js';

const seed = 4242;
const terrain = new RealisticGenerator(seed, { shape: 'alpine', naturalTrees: true });
const worker = new ChunkGenerationData('realistic-alpine', seed, undefined, true);
assert.equal(worker.generator.shapeName, 'alpine');
assert.equal(worker.generator.naturalTrees, true);

const spawn = terrain.findSpawn(WORLD_SPAWN_X, WORLD_SPAWN_Z);

// Koryto może przesunąć się przy zmianie rzeźby. Od najbliższego
// odcinka szukamy przecięcia rzeki z kilkoma lokalnymi krawędziami.
function crossing(x, z, above = 0) {
    const river = terrain.rivers.nearest(x, z, 384);
    if (!river) return null;
    const axes = Math.abs(river.flowX) > Math.abs(river.flowZ) ? ['x', 'z'] : ['z', 'x'];
    for (const axis of axes) for (const offset of [0, -1, 1, -2, 2]) {
        const seam = (Math.round(river[axis] / N) + offset) * N;
        for (let i = -N; i <= N; i++) {
            const px = axis === 'x' ? seam : river.x + i;
            const pz = axis === 'z' ? seam : river.z + i;
            const ax = px - Number(axis === 'x'), az = pz - Number(axis === 'z');
            if (terrain.compute(px, pz).water <= above) continue;
            if (terrain.biomeAt(px, pz) === 'river' && terrain.biomeAt(ax, az) === 'river') {
                return { cx: Math.floor(ax / N), cz: Math.floor(az / N), axis, biome: 'river', river, x, z };
            }
        }
    }
    return null;
}

// Wysoka rzeka wykrywa obcięcie wysokości słupa wody do jednego bajta.
const high = crossing(-1920, -1792, 255) ?? crossing(-2432, 1792, 255);
const low = crossing(0, 0);
assert.ok(high && low, 'Brak rzeki na granicy górskich lub nizinnych chunków');

const sites = [
    { cx: -152, cz: 111, axis: 'z', biome: 'snowy' },
    // Na granicy śniegu pełna wysokość jest miejscami o 12 bloków
    // większa od zgrubnej. Materiał LOD musi uwzględniać korektę grani.
    { cx: -133, cz: -103, axis: 'x', biome: 'rocky' },
    { cx: -149, cz: -97, axis: 'x', biome: 'river' }, // Ujście przy górskim wybrzeżu.
    high, low,
    { cx: Math.floor(spawn.x / N), cz: Math.floor(spawn.z / N), axis: 'x' }
];
const pairs = sites.map(({ cx, cz, axis }) => [
    new Chunk(cx, cz), new Chunk(cx + Number(axis === 'x'), cz + Number(axis === 'z'))
]);
const chunks = pairs.flat();
for (const chunk of chunks) terrain.generateChunk(chunk);

const metadata = ['biomes', 'flow', 'flowBounds', 'waterBounds', 'tint', 'habitats', 'maxY'];
for (const chunk of [...chunks].reverse()) {
    const { cx, cz } = chunk;
    const generated = worker.generate(cx, cz);
    for (const field of ['blocks', ...metadata]) {
        assert.deepEqual(generated[field], chunk[field], `Kolejność generacji zmieniła ${field} w ${cx},${cz}`);
    }
}
for (const { x, z, river } of [high, low]) {
    assert.deepEqual(worker.generator.rivers.nearest(x, z, 384), river, 'Zmienił się odcinek rzeki');
}
for (const chunk of chunks) {
    const { cx, cz, blocks } = chunk;
    const restored = worker.generate(cx, cz, blocks);
    assert.ok(restored.modified && !restored.invalidSaved);
    for (const field of metadata) {
        assert.deepEqual(restored[field], chunk[field], `Wczytanie zmieniło ${field} w ${cx},${cz}`);
    }
}

// Nachylenie i kolory w narożnikach korzystają z ramki sąsiednich
// kolumn. Obie strony muszą niezależnie wyznaczyć ten sam kolor i chłód.
function corner(chunk, i) {
    const rgb = i * 3;
    return [...chunk.tint.subarray(rgb, rgb + 3), chunk.tint[3 * (N + 1) ** 2 + i]];
}

function column(chunk, lx, lz) {
    const x = chunk.cx * N + lx, z = chunk.cz * N + lz;
    const i = lz * N + lx;
    const sample = terrain.compute(x, z, DETAIL_FULL, {});
    const { height, water } = sample;
    const biome = BIOME_KEYS[chunk.biomes[i]];
    assert.equal(biome, terrain.biomeAt(x, z));
    const direct = terrain.columnBlocks(x, z);
    assert.equal(direct.height, height);
    assert.equal(chunk.getId(lx, height, lz), direct.blocks[height], `Podłoże na styku ${x},${z}`);
    if (biome === 'river') {
        assert.ok(water > height && water < CHUNK_HEIGHT && !sample.lake && !sample.ocean);
        assert.ok(chunk.flow[i * 2] || chunk.flow[i * 2 + 1]);
        // Baseny wodospadów są wycinane tylko przy kroku 1 (Rivers.shape).
        const far = worker.generator.farSurface(x, z, sample.waterfallPool ? 1 : 2, true, true);
        assert.equal(far.kind, 'water');
        assert.equal(far.top, water + 1);
        assert.ok(far.floor < far.top);
        for (const bounds of [chunk.waterBounds, chunk.flowBounds]) {
            assert.equal(bounds[i], height + 2);
            assert.equal(bounds[N * N + i], water + 1);
        }
        for (let y = height + 1; y <= water; y++) assert.ok(isLiquidId(chunk.getId(lx, y, lz)));
    }
    if (biome === 'snowy') {
        assert.equal(chunk.getId(lx, height, lz), getBlockId('snow'));
        assert.equal(terrain.forests.forestAt(x, z, sample).density, 0);
    }
    if ((biome === 'snowy' || biome === 'rocky') && sample.mountains > 0.3 &&
        sample.ridge > 0.3 && sample.riverGap > 2 && sample.lakeGap > 2) {
        const far = worker.generator.farSurface(x, z, 2, true, true);
        assert.equal(far.top, height + 1, `Wysokość grani ${x},${z}`);
        assert.equal(far.kind === 'snow', biome === 'snowy', `Granica śniegu ${x},${z}`);
    }
    return biome;
}

function tile(generator, chunk, spacing) {
    const cells = N / spacing, side = cells + 2;
    const height = new Int16Array(side ** 2), kind = new Uint8Array(side ** 2);
    const material = new Uint16Array(side ** 2);
    sampleFarTile(generator, chunk.cx * N, chunk.cz * N, spacing, cells,
        height, kind, 0, side, material, true, true);
    assert.ok(height.every(y => y > 0 && y <= CHUNK_HEIGHT));
    return i => [height[i], kind[i], material[i]];
}

for (const [site, [a, b]] of pairs.entries()) {
    const { axis, biome } = sites[site];
    const index = (i, j, side) => axis === 'x' ? j * side + i : i * side + j;
    const edge = (chunk, i, j) => axis === 'x' ? column(chunk, i, j) : column(chunk, j, i);
    let common = 0;
    for (let j = 0; j <= N; j++) {
        assert.deepEqual(corner(a, index(N, j, N + 1)), corner(b, index(0, j, N + 1)));
        if (j === N) continue;
        const left = edge(a, N - 1, j), right = edge(b, 0, j);
        if (left === biome && right === biome) common++;
    }
    if (biome) assert.ok(common > 0, `Brak wspólnej granicy biomu ${biome}`);

    // Ostatnia próbka kafla pokrywa się z ramką sąsiada i odwrotnie.
    for (const spacing of [2, 8, 16]) {
        const first = tile(terrain, a, spacing), next = tile(worker.generator, b, spacing);
        const side = N / spacing + 2;
        for (let i = 0; i < 2; i++) for (let j = 0; j < side; j++) {
            assert.deepEqual(first(index(side - 2 + i, j, side)), next(index(i, j, side)),
                `Szew dalekiego terenu wzdłuż ${axis} przy kroku ${spacing}`);
        }
    }
}

// Profil kontynentu jest tu pod wodą, lecz grzbiet wynosi całe koryto
// ponad morze. Nurt schodzi po skalnym progu, a niżej łączy się z morzem.
const mouth = terrain.describe(-2360, -1544);
assert.ok(mouth.sample.base < 0 && mouth.sample.macro > terrain.seaLevel);
assert.equal(mouth.sample.ocean, false);
assert.equal(mouth.biome, 'river');
assert.equal(mouth.water, 'river');
assert.ok(mouth.sample.water > terrain.seaLevel);
assert.equal(worker.generator.rivers.downstream(-2360, -1544).end, 'sea');
let level = mouth.sample.water;
for (let x = -2360; x >= -2380; x--) {
    const sample = terrain.compute(x, -1545);
    assert.ok(sample.height < sample.water, `Suche koryto przy ujściu ${x}`);
    assert.ok(sample.water <= level && sample.water >= terrain.seaLevel);
    if (sample.ocean) assert.equal(sample.water, terrain.seaLevel);
    else assert.ok(sample.flowX < 0);
    level = sample.water;
}
assert.equal(level, terrain.seaLevel);
assert.equal(worker.generator.biomeAt(-2380, -1545), 'sea');

assert.deepEqual(worker.generator.findSpawn(WORLD_SPAWN_X, WORLD_SPAWN_Z), spawn);
const home = pairs.at(-1)[0];
const block = y => home.getId(spawn.x - home.cx * N, y, spawn.z - home.cz * N);
const start = terrain.compute(spawn.x, spawn.z, DETAIL_FULL, {});
for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    assert.ok(Math.abs(terrain.getHeight(spawn.x + dx, spawn.z + dz) - start.height) <= 1, 'Stromy start');
}
assert.ok(!start.water && !start.river && !start.ocean && start.height > terrain.seaLevel);
assert.ok(isSolidId(block(start.height)) && !isTreeId(block(start.height)));
for (const y of [start.height + 1, start.height + 2]) {
    assert.ok(!isSolidId(block(y)) && !isLiquidId(block(y)), 'Brak miejsca na starcie');
}
console.log(`OK: Alpy, ${chunks.length} chunków w obu kolejnościach, zapis, granice biomów, rzeki, śnieg, LOD i start.`);
