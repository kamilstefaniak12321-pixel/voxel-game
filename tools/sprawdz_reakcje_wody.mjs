// node tools/sprawdz_reakcje_wody.mjs
import assert from 'node:assert/strict';
import { AIR_ID, WATER_SOURCE_ID, getBlockId } from '../src/blocks/BlockRegistry.js';
import { CALM, WATCH, FLEE } from '../src/world/animals/AnimalAwareness.js';
import { SWIM_TICK as dt } from '../src/world/animals/MarinePopulation.js';
import { swimStep } from '../src/world/animals/Swimming.js';
import { riverStep } from '../src/world/animals/RiverSwimming.js';
import { Frogs } from '../src/world/animals/Frogs.js';

const dirt = getBlockId('dirt');
const bed = {
    getBlockId: (x,y,z) => y < 5 ? dirt : WATER_SOURCE_ID,
    getWaterFlow: () => null
};
const open = () => true;
const still = { x: 0, y: 5, z: -2.8 };
const rushed = { ...still, sprint: true, vz: 6 };
const hidden = { ...rushed, visible: () => false };
function animal(kind) {
    return { kind, x: 0, y: 5, z: 0, yaw: 0, pitch: 0, turn: 0, activity: .5, phase: 0, roll: 0,
        group: { x: 0, y: 5, z: 0, bed: 5, surface: 8.875 },
        seed: .42, scale: 1, length: .75, cruise: 1, speed: 1 };
}

// Kiedy nurek zwalnia i skrada się w tej samej odległości od zwierzęcia,
// ryba robi miejsce bez przyspieszania. Mur odcina alarm całkowicie.
for (const kind of ['trout', 'sardine', 'turtle']) {
    function advance(a, observer) {
        if (kind === 'trout') riverStep([a], dt, 0, observer, open, bed);
        else swimStep([a], dt, 0, observer, open);
    }
    const calm = animal(kind), quiet = animal(kind), fast = animal(kind), blocked = animal(kind);
    advance(calm, null);
    advance(blocked, hidden);
    advance(quiet, { ...still, quiet: true, vz: 1 });
    advance(fast, rushed);
    assert.equal(blocked.reaction, CALM);
    assert.equal(blocked.speed, calm.speed);
    assert.equal(quiet.reaction, WATCH);
    assert.equal(quiet.alert, 0);
    assert.equal(fast.reaction, FLEE);
    assert.ok(fast.speed > quiet.speed && fast.aimZ > quiet.aimZ);
    for (let i=0; i<60; i++) advance(fast, null);
    assert.equal(fast.alert, 0);
}
const turtle = animal('turtle');
turtle.diveTime = -.01;
turtle.y = turtle.group.surface - .45;
swimStep([turtle], dt, 0, { ...rushed, z: -.2, y: turtle.y + 1 }, open);
assert.equal(turtle.reaction, FLEE);
assert.ok(turtle.aimY > 0, 'spłoszony żółw musi móc wypłynąć po oddech');

const jelly = animal('jelly'), drifting = animal('jelly');
for (let t=0; t<90; t++) {
    swimStep([jelly], dt, t*dt, { ...rushed, z: jelly.z, y: jelly.y }, open);
    swimStep([drifting], dt, t*dt, null, open);
}
assert.deepEqual(jelly, drifting, 'meduzy dryfują niezależnie od gracza');

// Rak obserwuje człowieka i odskakuje tyłem dopiero po nagłym ruchu.
// Przy ścianie nie powinien powtarzać odrzutu co kilka sekund.
const cray = { ...animal('crayfish'), cruise: .28, speed: 0 };
const nearby = { ...still, z: 1.96 };
for (let t=0; t<20; t++) riverStep([cray],dt,t*dt,{ ...nearby, quiet:true },open,bed);
assert.equal(cray.reaction,WATCH);
assert.equal(cray.z,0);
const wall = (a,x,y,z) => z >= -.32;
for (let t=0; t<95; t++) {
    riverStep([cray],dt,t*dt,{ ...nearby, splash:1 },wall,bed);
    assert.ok(cray.z >= -.32);
}
assert.ok(cray.z < -.2);
assert.equal(cray.alarm,0);
for (let t=0; t<90; t++) riverStep([cray],dt,t*dt,null,open,bed);
assert.equal(cray.reaction,CALM);
assert.ok(cray.z > 0, 'po uspokojeniu rak wraca do żerowania');

function frogAtBank(fps) {
    const frogs = new Frogs({
        seed:42, biomeAt: () => 'river',
        getBlockId: (x,y,z) => y>10 ? AIR_ID : x<=0 ? dirt : WATER_SOURCE_ID
    });
    const far = { x:-12, y:11, z:.5 };
    const close = { x:-2.5, y:11, z:.5, quiet:true };
    let splashes=0;
    frogs.onSplash=()=>splashes++;
    frogs.offer(1,10,0);
    function wait(player,seconds) {
        for(let i=0; i<Math.round(fps*seconds); i++) frogs.update(1/fps,player);
    }
    wait(far,.5);
    const frog=frogs.list[0];
    wait({ ...close, sprint:true, quiet:false, visible:()=>false, revision:1 },.5);
    assert.equal(frog.state,'idle');
    wait({ ...close, visible:()=>true, revision:2 },1);
    assert.equal(frog.state,'watch');
    assert.ok(Math.sin(frog.yaw)<-.95);
    wait(close,5);
    assert.equal(frog.state,'idle');
    wait({ ...close, vx:1 },.5);
    assert.equal(frog.state,'watch');
    wait({ ...close, quiet:false, sprint:true, vx:6 },dt);
    wait(far,1.3);
    assert.equal(frog.state,'swim','żaba kończy skok mimo krótkiego alarmu');
    assert.equal(splashes,1);
    const position=[frog.x,frog.y,frog.z,frog.yaw];
    wait(far,8);
    assert.equal(frog.state,'idle');
    return position;
}
const trajectory=frogAtBank(30);
for(const fps of [60,120]) assert.deepEqual(frogAtBank(fps),trajectory);
console.log('OK — skradanie i sprint, przeszkody, oddech żółwia, dryf meduz, reakcje raków i żab.');
