// Rzeczywisty generator, rejestr, kształty i reguły zbioru, bez WebGL.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, next) {
    return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
} });
const { LOOSE_ROCK_BLOCKS } = await import('../src/blocks/looseRocks.js');
const { getBlockId, getBlockTypeById, getAttach, ATTACH_DOWN, isSolidId } = await import('../src/blocks/BlockRegistry.js');
const { shapeBoxes } = await import('../src/world/ShapeBoxes.js');
const { collectLooseStone, takeLooseStone, placeStarterStones } = await import('../src/game/LooseStones.js');
const { RealisticGenerator } = await import('../src/world/terrain/RealisticGenerator.js');
const { Chunk } = await import('../src/world/Chunk.js');
const { placeFallenInWorld } = await import('../src/world/trees/FallenTrees.js');
const { StarterLog } = await import('../src/game/StarterLog.js');

function groundWorld(ground = 'grass') {
    const blocks = new Map();
    const key = (x, y, z) => [x, y, z].join(',');
    const world = {
        getBlock(x, y, z) {
            return blocks.get(key(x, y, z)) ?? (y === 20 ? ground : y < 20 ? 'granite' : null);
        },
        getBlockId(x, y, z) { return getBlockId(world.getBlock(x, y, z)) ?? 0; },
        setBlock(x, y, z, type) {
            if (type === world.getBlock(x, y, z)) return false;
            blocks.set(key(x, y, z), type);
            return true;
        },
        getGroundY: () => 21,
        toChunkCoord: (v) => Math.floor(v / 16),
        getChunk: () => ({}), blocks
    };
    return world;
}

const pos = { x: -0.5, y: 21, z: -7.5 }, direction = { x: 0, z: -1 };
const world = groundWorld();
assert.equal(placeStarterStones(world, pos, direction), 3);
assert.equal(world.blocks.size, 3);
assert.deepEqual(new Set(world.blocks.values()), new Set(['loose_granite']));
assert.equal(placeStarterStones(world, pos, direction), 3);
assert.equal(world.blocks.size, 3, 'istniejące otoczaki liczymy tylko raz, bez dokładania następnych');

for (const [type, block] of Object.entries(LOOSE_ROCK_BLOCKS)) {
    const id = getBlockId(type);
    assert.equal(getBlockTypeById(id), type);
    assert.equal(getAttach(id), ATTACH_DOWN);
    assert.equal(isSolidId(id), false);
    assert.ok(shapeBoxes(id).every(box => box[4] <= 0.25));
    assert.deepEqual(shapeBoxes(id, 'collision'), []);
    const p = { x: 3, y: 21, z: -1, type };
    world.setBlock(p.x, p.y, p.z, type);
    let reward = 0;
    const game = { world, playBlockSound(){}, swingArm(){}, onNotice(){},
        inventory:{ canAdd:() => false }, giveOrDrop(item, count){assert.equal(item, block.looseRock); reward += count;} };
    collectLooseStone(game, p);
    assert.equal(world.getBlock(p.x, p.y, p.z), type, 'pełny ekwipunek zostawia przedmiot na ziemi');
    game.inventory.canAdd = () => true;
    collectLooseStone(game, p);
    collectLooseStone(game, p);
    assert.equal(reward, 1, 'tylko pierwszy zbierający otrzymuje skałę');
    assert.equal(takeLooseStone(world, p.x, p.y, p.z, type), null);
    assert.equal(takeLooseStone(world, p.x, 20, p.z, 'grass'), null);
}

// Gałąź i cały pień próbują zająć miejsce istniejącego kamienia. Dotyczy
// również próby opóźnionej o klatkę, gdy kamienie już policzono i zapisano.
const collisionWorld = groundWorld();
const logAt = (x, z) => placeFallenInWorld(collisionWorld, x, z, 0, 'birch', 6, () => 0.25);
collisionWorld.setBlock(3, 21, 0, 'loose_slate');
assert.equal(logAt(0, 0), null, 'odłożony pień nie zasłania kamienia w swoim śladzie');
collisionWorld.setBlock(3, 21, -1, 'loose_limestone');
assert.ok(logAt(0, -1) === null, 'próba na sąsiednim pasie również chroni kamień');
collisionWorld.setBlock(3, 21, 0, null);
assert.ok(logAt(0, 0), 'wolny ślad pnia jest dostępny');
assert.equal(collisionWorld.getBlock(3, 21, -1), 'loose_limestone', 'boczna gałązka nie może nadpisać kamienia');

const nextWorld = groundWorld('stone');
const nextGame = {world: nextWorld, worldInfo:{}, player:{pos, yaw:0}};
const nextStart = new StarterLog(nextGame, true);
nextStart.update(2);
assert.ok(nextStart.pending && !nextStart.stonesPending, 'na skale położono kamienie, pień nadal czeka');
const savedPositions = [...nextWorld.blocks].filter(([,type]) => LOOSE_ROCK_BLOCKS[type]);
assert.equal(savedPositions.length, 3);
for (let x = -16; x <= 16; x++) for (let z = -24; z <= 8; z++) nextWorld.setBlock(x, 20, z, 'grass');
nextStart.update(2);
assert.ok(!nextStart.pending && nextStart.placed, 'ponowienie stawia pień na udostępnionej ziemi');
for (const [key, type] of savedPositions) assert.equal(nextWorld.blocks.get(key), type);
new StarterLog(nextGame, false).update(2);
assert.equal([...nextWorld.blocks.values()].filter(type => LOOSE_ROCK_BLOCKS[type]).length, 3);

const snapshot = {};
const wg = groundWorld('water'), thrown = [];
const g = {world:wg, worldInfo:snapshot, player:{pos, yaw:0}, drops:{spawnForaged:(...args) => thrown.push(args)}};
new StarterLog(g, true);
assert.equal(snapshot.starterStones, 'pending', 'zapis przed pierwszym wczytaniem może dokończyć start');
new StarterLog(g, false).update(2);
assert.equal(thrown.length, 1);
assert.deepEqual(thrown[0].slice(0,2), ['stone',3], 'awaryjne przedmioty po starcie bez podłoża');
assert.equal(snapshot.starterStones, true);
new StarterLog(g, false).update(2);
assert.equal(thrown.length, 1);
const old = new StarterLog({...g, worldInfo:{}}, false);
assert.equal(old.stonesPending, false);
const guest = new StarterLog({...g, worldInfo:{}, net:{isHost:false}}, true);
assert.equal(guest.stonesPending, false);

const gen = new RealisticGenerator(4242, {shape:'tall'});
const found = [];
for (let cz = -174; cz < -166; cz++) for (let cx = -142; cx < -134; cx++) {
    const chunk = new Chunk(cx, cz);
    gen.generateChunk(chunk);
    for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
        const x = cx * 16 + lx, z = cz * 16 + lz;
        const h = gen.getHeight(x, z);
        const type = getBlockTypeById(chunk.getId(lx, h + 1, lz));
        if (!LOOSE_ROCK_BLOCKS[type]) continue;
        const check = gen.columnBlocks(x, z);
        assert.equal(getBlockTypeById(check.blocks[h + 1]), type, 'chunk i odczyt pojedynczej kolumny zgadzają się');
        assert.ok(Array.from(check.blocks.subarray(Math.max(0,h - 7), h + 1)).includes(getBlockId(LOOSE_ROCK_BLOCKS[type].looseRock)));
        found.push(type);
    }
}
assert.ok(found.length >= 5, 'odkrywka i jej okolice zawierają luźne skały');
console.log(`OK: luźne kamienie — 6 kształtów, zbiór jednorazowy, start i zapis, ${found.length} kamieni geologicznych w zgodnych kolumnach.`);
