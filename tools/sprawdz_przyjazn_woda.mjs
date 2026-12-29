// node tools/sprawdz_przyjazn_woda.mjs
import assert from 'node:assert/strict';
import { getBlockId, AIR_ID, WATER_SOURCE_ID as WATER } from '../src/blocks/BlockRegistry.js';
import { SWIM_TICK as dt, SPECIES, MarinePopulation, fitsWater } from '../src/world/animals/MarinePopulation.js';
import { FRESH_SPECIES, FreshwaterPopulation } from '../src/world/animals/FreshwaterPopulation.js';
import { ANIMAL_FOODS } from '../src/world/animals/AnimalFoods.js';
import { swimStep } from '../src/world/animals/Swimming.js';
import { riverStep } from '../src/world/animals/RiverSwimming.js';
import { Frogs } from '../src/world/animals/Frogs.js';

const soil = getBlockId('dirt');
const world = {
    seed: 42, biomeAt: () => 'river', getWaterFlow: () => [.5, 0],
    getBlockId: (x,y,z) => y < 5 ? soil : y <= 10 ? WATER : AIR_ID
};
const fits = (a,x,y,z) => fitsWater(world,a,x,y,z);
const observer = { x: 0, y: 6, z: 5, still: 2 };

// Sprawdzamy oba sposoby wabienia na prawdziwych rozmiarach ciał.
for (const kind of Object.keys({...SPECIES, ...FRESH_SPECIES})) {
    const sea = !!SPECIES[kind];
    const Population = sea ? MarinePopulation : FreshwaterPopulation;
    function populate(budget = 16) {
        const p = new Population(world);
        const bottom = kind === 'crayfish';
        p.populate({x:0, y:bottom ? 5 : 6, z:0, bed:5, kind, seed:42, surface:10.875,
            key:'1,1', bottom, count:0}, budget, 42);
        assert.ok(p.list.length, kind);
        return p.list;
    }
    const group = populate();
    const trimmed = populate((SPECIES[kind] ?? FRESH_SPECIES[kind])[2]);
    const slot = a => [a.member,a.seed,a.scale,a.x,a.y,a.z];
    assert.deepEqual(group.map(a => a.member), group.map((_,i) => i));
    assert.deepEqual(trimmed.map(slot),group.slice(0,trimmed.length).map(slot));
    for (const tamed of [true,false]) {
        const a = {...group[0], x:0, z:0, yaw:Math.PI, tamed};
        const player = tamed ? observer : {...observer, heldItem: ANIMAL_FOODS[kind][1]};
        const tick = (i, o) => sea ? swimStep([a],dt,i*dt,o,fits) : riverStep([a],dt,i*dt,o,fits,world);
        for (let i=0; i<720; ++i) {
            tick(i,player);
            assert.ok(fits(a,a.x,a.y,a.z), kind);
        }
        assert.equal(a.seeking,true,kind);
        const gap = Math.hypot(a.x, a.z - player.z);
        assert.ok(gap > 1.15 && gap < 2.2, kind+' odstęp '+gap);
        a.eating = .5;
        const phase = a.phase;
        tick(720,player);
        assert.ok(a.phase > phase);
        a.eating = 0;
        tick(721,{...player, x:30});
        assert.equal(a.seeking,false);
    }
}

const bank = {...world, getBlockId: (x,y,z) => x <= 0 && y <= 10 ? soil : world.getBlockId(x,y,z)};
const frogs = new Frogs(bank);
const land = { x:-4.5, y:11.5, z:.5, still:2 };
frogs.offer(1,10,0);
frogs.update(dt,land);
const frog = frogs.list[0];
frog.tamed = true;
const record = {kind:frog.kind, home:{...frog.home}, seed:frog.seed};
function wait(player) {
    for (let i=0; i<150; ++i) frogs.update(dt,player);
}
wait(land);
assert.ok(frog.x <= -2.5 && frog.y === 11);
wait({...land, x:6});
assert.ok(frog.x >= 3 && frog.state === 'swim');
wait({...land, x:8});
assert.ok(frog.x > 6 && frog.x < 6.7);
wait({...land, x:4});
wait(land);
assert.ok(frog.x <= -2.5 && frog.y === 11);
wait({...land,x:50});
assert.equal(frogs.list.length,0);
assert.ok(!frogs.restore({...record,home:{...record.home,cells:4}}));
assert.ok(!frogs.restore({...record,seed:0}));
assert.ok(!new Frogs({...bank, biomeAt:()=>'sea'}).restore(record));
assert.equal(frogs.restore(record).seed,record.seed);
assert.ok(!frogs.restore(record));
const full = new Frogs(bank);
full.list = Array.from({length:6}, (_,i) => {
    const h = {...record.home,x:record.home.x+14+i};
    return {...h,home:h,meals:i===5 ? 2 : 0};
});
const familiar = full.list.at(-1);
assert.ok(full.restore(record,true,record.home));
assert.ok(full.list.includes(familiar));
assert.equal(full.list.length,6);
frogs.offer(1,10,0);
frogs.update(dt,land);
assert.equal(frogs.list.length,1);
const island = new Frogs({...bank,getBlockId:(x,y,z)=>x === 4 && y <= 10 ? soil : bank.getBlockId(x,y,z)});
const cautious = island.restore(record);
cautious.tamed = true;
for (let i=0; i<270; ++i) island.update(dt,{...land,x:8});
assert.ok(cautious.x > 3 && cautious.x < 3.8);
console.log('OK — przysmaki i zaufanie w wodzie, nurt, odstępy, skoki i powrót żaby.');
