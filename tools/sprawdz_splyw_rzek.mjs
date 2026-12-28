// node tools/sprawdz_splyw_rzek.mjs
// Seed liczbowy. Cztery drogi z gór w profilu 1.57, wraz z odpływem
// wysoko położonego jeziora. Współrzędne odnoszą się do siatki spływu.
import assert from 'node:assert/strict';
import { CHUNK_SIZE as N, CHUNK_HEIGHT } from '../src/config.js';
import { isLiquidId } from '../src/blocks/BlockRegistry.js';
import { Chunk } from '../src/world/Chunk.js';
import { createGenerator } from '../src/world/terrain/generators.js';
import { DETAIL_FULL } from '../src/world/terrain/RealisticGenerator.js';

const make = (seed = 42) => createGenerator('realistic-rivers', seed, true);

// Sprawdzamy całe sieci zasilające pierwszą strefę, łącznie z dopływami
// i ujściami poza nią. Każdy odpływ zaczyna się na poziomie tafli.
let reachesChecked = 0;
for (const seed of [42, 13291, 4242, 749]) {
    const world = make(seed);
    const { runs, levels } = world.rivers;
    world.rivers.zoneAt(0, 0);
    assert.ok(runs.length > 100, `Brak sieci spływu w świecie ${seed}`);
    for (const { cells, startLake, endLake } of runs) {
        const label = `Świat ${seed}, odcinek od ${cells[0]}`;
        let water = startLake ? Math.floor(startLake.level) : CHUNK_HEIGHT;
        if (startLake) assert.equal(levels.get(cells[0]), water, label);
        for (const k of cells) {
            const level = levels.get(k);
            assert.ok(Number.isInteger(level) && level <= water, `${label}, woda pod górę przy ${k}`);
            water = level;
        }
        assert.equal(water, endLake ? Math.floor(endLake.level) : world.seaLevel, label);
        reachesChecked++;
    }
}
const terrain = make(), reverse = make();
assert.equal(terrain.wideRivers, true);
const sea = terrain.seaLevel;
const rivers = terrain.rivers;
const sites = [
    { x: -5192, z: -4328, end: 'sea' },
    { x: -4792, z: -1288, end: 'sea', lake: [-4488, -1128] },
    { x: -3032, z: -1880, end: 'lake', lake: [-2968, -1752] }
];

// Szukamy drogi bokami bloków, po tafli lub w dół (także wodospadem).
// Wąskie gardło, skośny styk, przerwa w korycie lub próg pod górę
// nie mogą zostać ominięte przeskokiem do następnej próbki siatki.
function descend(x, z, lake) {
    const queue = [], seen = new Set();
    function visit(x, z, previous) {
        const key = x * 65536 + z;
        if (seen.has(key)) return;
        const s = terrain.compute(x, z, DETAIL_FULL);
        if (previous && s.water > previous.water) return;
        seen.add(key);
        if (s.water > s.height) {
            const { height, water, flowX, flowZ, ocean, lake, river } = s;
            queue.push({ x, z, height, water, flowX, flowZ, ocean, lake, river, previous });
        }
    }
    visit(x, z, null);
    for (let i = 0; i < queue.length && i < 60000; i++) {
        const p = queue[i];
        if (lake ? p.lake && p.x === lake[0] && p.z === lake[1] : p.ocean && p.water === sea) {
            const path = [];
            for (let node = p; node; node = node.previous) path.push(node);
            return path.reverse();
        }
        visit(p.x + 1, p.z, p);
        visit(p.x - 1, p.z, p);
        visit(p.x, p.z + 1, p);
        visit(p.x, p.z - 1, p);
    }
    assert.fail(`Brak ciągłej drogi wody od (${x},${z}) do ${lake ?? 'morza'}`);
}

const paths = [];
for (const { x, z, end, lake } of sites) {
    const s = terrain.compute(x, z, DETAIL_FULL, {});
    assert.ok(s.mountains > .6 && s.water > 230 && s.river === 1, `Górskie źródło ${x},${z}`);
    const drainage = rivers.downstream(x, z);
    assert.equal(drainage.end, end);
    assert.equal(drainage.lakes, lake ? 1 : 0);

    // Poziomy sieci spływu sprawdzamy niezależnie od ścieżki po blokach.
    const run = rivers.runs.find(r => {
        if (r.startLake) return false;
        const p = rivers.pointOf(r.cells[0]);
        return p.x === x && p.z === z;
    });
    assert.ok(run, `Źródło poza siecią ${x},${z}`);
    if (lake) {
        const basin = run.endLake;
        assert.ok(basin && basin.visible && !basin.shallow);
        const pit = rivers.pointOf(basin.pit);
        assert.deepEqual([pit.x, pit.z], lake);
        assert.equal(basin.outlet === null, end === 'lake');
        if (end === 'sea') assert.ok(rivers.runs.some(r => r.startLake === basin));
    }
    const path = descend(x, z, lake);
    if (lake) {
        assert.equal(path.at(-1).water, Math.floor(run.endLake.level));
        if (end === 'sea') {
            assert.ok(path.at(-1).water > 255, 'Wysokie jezioro poza zakresem jednego bajta');
            const outlet = descend(...lake, null);
            assert.ok(outlet.some(p => p.river === 1 && p.water < path.at(-1).water && p.water > sea));
            paths.push(outlet);
        }
    }
    paths.push(path);
}

// Nakładające się niecki. Dawniej w (5040, -5616) rzeka schodziła na
// Y=217, choć wyższe jezioro połączyło oba zbiorniki na poziomie 219.
// Dochodzimy do wnętrza wspólnej tafli, za miejscem dawnego uskoku.
const joined = descend(4648, -5144, [5052, -5628]);
assert.equal(joined.at(-1).water, 219);
assert.ok(joined[0].water > 280 && joined[0].river === 1);
const outlet = rivers.downstream(4648, -5144);
assert.equal(outlet.end, 'lake');
assert.equal(outlet.lakes, 1, 'Połączona tafla liczona jako dwa jeziora');
paths.push(joined);

// Drugi generator odwiedza zlewnie od ujścia do źródła. Sprawdzamy
// podłoże i nurt oraz rzeczywiste bloki od dna do tafli na całej trasie.
const blocks = new Uint16Array(CHUNK_HEIGHT);
let columns = 0;
for (const path of paths.reverse()) {
    for (const p of path.reverse()) {
        const { x, z, height, water, flowX, flowZ } = p;
        const s = reverse.compute(x, z, DETAIL_FULL);
        assert.deepEqual([s.height, s.water, s.flowX, s.flowZ], [height, water, flowX, flowZ],
            `Kolejność zmieniła wodę przy ${x},${z}`);
        reverse.columnBlocks(x, z, blocks);
        for (let y = height + 1; y <= water; y++) assert.ok(isLiquidId(blocks[y]), `Brak wody ${x},${y},${z}`);
        columns++;
    }
    const chunk = p => [Math.floor(p.x / N), Math.floor(p.z / N)];
    const crossing = path.findIndex((p, i) => i > 0 && p.river === 1 && path[i - 1].river === 1 &&
        chunk(p).some((n, axis) => n !== chunk(path[i - 1])[axis]));
    assert.ok(crossing > 0, 'Brak przekroczenia granicy chunka w korycie');
    for (const p of path.slice(crossing - 1, crossing + 1)) {
        const [cx, cz] = chunk(p), lx = p.x - N * cx, lz = p.z - N * cz;
        const a = new Chunk(cx, cz), b = new Chunk(cx, cz);
        terrain.generateChunk(a);
        reverse.generateChunk(b);
        assert.deepEqual(a.flow, b.flow);
        assert.deepEqual(a.waterBounds, b.waterBounds);
        assert.ok(isLiquidId(a.getId(lx, p.water, lz)));
        assert.equal(a.waterBounds[N * N + lz * N + lx], p.water + 1);
    }
}
// Teleportacja poza zlewnię i powrót. Gdy najpierw powstawał jeden z
// dopływów, wspólny odcinek przejmował jego poziom i kierunek nurtu.
// Okno obejmuje także brzegi, bo różnica poziomu zmienia położenie dna.
for (const [seed, x, z, fromX, fromZ] of [
    [4242, -5006, -5145, 2800, -5100],
    [13291, 338, 2552, 8240, 2600],
    [749, 1777, 7070, 1900, 14900]
]) {
    const direct = make(seed), afterJump = make(seed);
    afterJump.compute(fromX, fromZ, DETAIL_FULL);
    let wet = 0;
    for (let u = x - 12; u <= x + 12; u++) for (let v = z - 12; v <= z + 12; v++) {
        const a = direct.compute(u, v, DETAIL_FULL);
        const b = afterJump.compute(u, v, DETAIL_FULL);
        if (a.water > a.height) wet++;
        assert.deepEqual([a.height, a.water, a.river, a.lake, a.flowX, a.flowZ],
            [b.height, b.water, b.river, b.lake, b.flowX, b.flowZ],
            `Teleportacja zmieniła koryto przy ${u},${v} w świecie ${seed}`);
    }
    assert.ok(wet > 0, `Brak wody po teleportacji w świecie ${seed}`);
}
console.log(`OK: spływ z gór, jeziora i morze, ${reachesChecked} odcinków, ${columns} kolumn wody, teleportacja.`);
