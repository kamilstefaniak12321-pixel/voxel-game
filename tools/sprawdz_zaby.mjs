import assert from 'node:assert/strict';
import { AIR_ID, WATER_SOURCE_ID, getBlockId } from '../src/blocks/BlockRegistry.js';
import { WATER_SURFACE } from '../src/config.js';
import { Frogs } from '../src/world/animals/Frogs.js';

const dirt = getBlockId('dirt'), water = WATER_SOURCE_ID;
const far = {x:-8, y:12, z:0.5}, near = {x:-1, y:12, z:0.5};
function scene(biome = 'river', rise = 0, width = 3) {
    return {
        seed: 42, biomeAt: () => biome, edited: new Map(),
        getBlockId(x,y,z) {
            if (this.edited.has([x,y,z].join())) return this.edited.get([x,y,z].join());
            if (x <= 0) return y <= 10 + rise ? dirt : AIR_ID;
            if (x <= width && y === 10) return water;
            return AIR_ID;
        }
    };
}

function populate(world) {
    const frogs = new Frogs(world);
    for (let n = 0; n < 100; n++) frogs.offer(1,10,0);
    for (let n = 0; n < 30; n++) frogs.update(1/30,far);
    return frogs;
}

function cycle(biome, rise, width, fps) {
    const world = scene(biome, rise, width), frogs = populate(world);
    assert.equal(frogs.list.length, 1, 'bez duplikatów nad jednym brzegiem');
    const a = frogs.list[0], splashes = [], log = [];
    assert.equal(a.state, 'idle');
    assert.equal(a.y, 11 + rise);
    frogs.onSplash = (x,y,z) => splashes.push({x,y,z});
    let maxY = a.y, maxStretch = 0, returning = false;
    for (let i = 1; i <= 12 * fps; i++) {
        frogs.update(1/fps, i <= fps * 7 ? near : far);
        assert.equal(frogs.list[0], a);
        assert.equal(world.getBlockId(Math.floor(a.x), Math.floor(a.y), 0) === dirt, false);
        assert.ok(Math.abs(a.yaw - a.lastYaw) <= 0.26);
        if (i % (fps/5) === 0) log.push([a.x,a.y,a.state,a.phase,a.stretch]);
        maxY = Math.max(a.y,maxY);
        maxStretch = Math.max(a.stretch,maxStretch);
        if (a.state === 'return') returning = true;
        if (i >= fps && i <= 7 * fps) {
            assert.equal(a.state, 'swim', 'żaba czeka, aż gracz odejdzie');
            assert.ok(a.y < 10 + WATER_SURFACE && a.activity > 0);
        }
    }
    assert.ok(maxY > 11 + rise + 0.3 && maxStretch > 0.95);
    assert.equal(splashes.length,1);
    const s = splashes[0];
    assert.equal(world.getBlockId(Math.floor(s.x),10,Math.floor(s.z)), water);
    assert.equal(s.y, 10 + WATER_SURFACE);
    assert.ok(returning);
    assert.deepEqual([a.state,a.x,a.y,a.z], ['idle',0.5,11+rise,0.5]);
    return log;
}

assert.deepEqual(cycle('river',0,3,30),cycle('river',0,3,60));
cycle('lake',1,3,30);
cycle('lake',0,1,30);
for (const biome of ['sea','meadow',null]) assert.equal(populate(scene(biome)).list.length,0);
assert.equal(populate(scene('river',2)).list.length,0);
for (const [pos,id] of [['1,11,0',dirt],['1,12,0',dirt],['0,10,0',AIR_ID],['1,10,0',AIR_ID]]) {
    const world = scene();
    const frogs = populate(world);
    frogs.update(0.1,near);
    assert.equal(frogs.list[0].state,'leap');
    world.edited.set(pos,id);
    frogs.update(1/30,near);
    assert.equal(frogs.list.length,0, 'zmiana bloków na trasie skoku');
    assert.equal(populate(world).list.length,0, 'brak drożnej trasy');
}
console.log('Żaby OK — rzeka i jezioro, skok, plusk, pływanie, powrót, przeszkody, stały krok.');
