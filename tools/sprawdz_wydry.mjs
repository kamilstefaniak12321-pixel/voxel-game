import assert from 'node:assert/strict';
import { getBlockId } from '../src/blocks/BlockRegistry.js';
import { otterStep, validOtter } from '../src/world/animals/Otters.js';

const stone = getBlockId('stone'), water = getBlockId('water');
const home = {x:.5, y:8.875, z:.5, dx:1, dz:0, top:8, seed:.72};
function river(flow, shallow = false) {
    return {
        getBlockId(x, y, z) {
            if (y > 8) return 0;
            if (x < 0 || x >= 9 || Math.abs(z) > 8 || x === 4 && Math.abs(z) <= 1) return stone;
            return y > (shallow ? 7 : Math.max(4, 7 - x)) ? water : stone;
        },
        getWaterFlow: () => flow
    };
}
function spawn(rank, seed) {
    return {kind:'otter',home,rank,x:1.5+rank,y:home.y,z:.5,yaw:Math.PI*.5,pitch:0,roll:0,
        age:0,phase:0,seed,scale:1,surface:home.y,state:'swim',speed:0,swim:1,
        activity:.5,turn:0,dive:0,play:0,carry:0,work:0};
}

const dt = 1/30;

function tick(a, w, observer = null, animals = [a], splash) {
    const {x,y,z,roll,phase} = a;
    a.age += dt;
    assert.ok(otterStep(a, dt, w, observer, animals, splash));
    assert.ok(validOtter(w, a.x, a.y, a.z, a.surface));
    assert.ok(Math.hypot(a.x - x, a.z - z) < .14 && Math.abs(a.y - y) < .06);
    assert.ok(Math.abs(a.roll - roll) <= .251 && a.phase > phase);
    assert.ok(Number.isFinite(a.pitch) && Number.isFinite(a.yaw));
    for (const f of [a.dive, a.play, a.activity, Math.abs(a.turn)]) assert.ok(f >= 0 && f <= 1);
}

// Głębszy kanał, płycizna, przeszkoda pośrodku i mocny nurt w poprzek przeszkody.
function simulate(flow, shallow = false) {
    const w = river(flow, shallow);
    const pair = [spawn(0, .15), spawn(1, .79)];
    const animals = [...pair, {kind:'beaver', x:2, y:home.y, z:-2}];
    const states = new Set();
    let deepest = 0, flips = 0, splashes = 0, pursuit = false;
    function splash(x,y,z,strength) {
        assert.ok(y === home.y && w.getBlockId(Math.floor(x),8,Math.floor(z)) === water);
        assert.ok(strength > 0 && strength <= 1);
        splashes++;
    }
    for (let i=0; i<30*55; i++) {
        for (const a of pair) {
            tick(a, w, null, animals, splash);
            states.add(a.state);
            deepest = Math.max(deepest, a.surface - a.y);
            if (a.play > .98) {
                assert.equal(a.state, 'play');
                assert.ok(a.dive < .05 && Math.hypot(a.x-home.x, a.z-home.z) < 6);
                flips++;
            }
        }
        const [lead, follower] = pair;
        const x = lead.x-follower.x, z = lead.z-follower.z;
        if (follower.state === 'chase' && Math.hypot(x,z) < 4 &&
            x * Math.sin(follower.yaw) + z * Math.cos(follower.yaw) > 1.2) pursuit = true;
    }
    assert.ok(states.has('chase') && pursuit && flips > 30 && splashes > 20);
    assert.ok(pair.every(a => a.round >= 1));
    if (shallow) assert.equal(deepest, 0);
    else assert.ok(states.has('dive') && states.has('surface') && deepest > 2);
    return pair;
}
const calm = simulate(null);
assert.deepEqual(calm, simulate([0,0]));
assert.notDeepEqual(calm, simulate([0,3]));
simulate(null, true);

// Podejście w trakcie przewrotu. Wydra prostuje się i oddala bez skoku pozy.
const a = spawn(0,.15), w = river(null);
for (let i=0; i<30*30 && a.play < .99; i++) tick(a, w);
assert.ok(a.play >= .99);
const observer = {x:a.x-1, y:a.y+1, z:a.z};
for (let i=0; i<30*2; i++) tick(a, w, observer);
assert.ok(a.play < .03 && a.state === 'flee');
assert.ok(Math.hypot(a.x-observer.x, a.z-observer.z) > 2);

// Zmiana terenu, zapora na tafli i wyładowany fragment świata.
assert.ok(!validOtter(w, .5, home.y-1, .5, home.y));
assert.ok(!validOtter(w, 3.9, home.y, .5, home.y));
assert.ok(validOtter(w, 3.5, home.y-2, .5, home.y));
const oldBlock = w.getBlockId;
w.getBlockId = (x,y,z) => x===3 && y===8 && z===0 ? stone : oldBlock(x,y,z);
assert.ok(!validOtter(w, 3.5, home.y-2, .5, home.y));
w.getBlockId = () => 0;
assert.equal(otterStep(a, dt, w, null, [a]), false);
console.log('Wydry — nurt, nurkowanie, zabawa w parze, przeszkody i reakcja na gracza OK.');
