// node tools/sprawdz_sezon_w_wodzie.mjs
import assert from 'node:assert/strict';
import { getBlockId, WATER_SOURCE_ID as water, AIR_ID } from '../src/blocks/BlockRegistry.js';
import { nextSeasonStart, SEASON_DAYS } from '../src/sky/Seasons.js';
import { AnimalObserver } from '../src/game/AnimalObserver.js';
import { ANIMAL_FOODS } from '../src/world/animals/AnimalFoods.js';
import { FLEE } from '../src/world/animals/AnimalAwareness.js';
import { FreshwaterPopulation } from '../src/world/animals/FreshwaterPopulation.js';
import { Frogs } from '../src/world/animals/Frogs.js';
import { MarinePopulation, SPECIES, SWIM_TICK as dt } from '../src/world/animals/MarinePopulation.js';
import { riverStep } from '../src/world/animals/RiverSwimming.js';
import { swimStep } from '../src/world/animals/Swimming.js';

const rock = getBlockId('stone');
const world = {
    seed:42, biomeAt: () => 'lake', getWaterFlow: () => null,
    getBlockId: (x,y,z) => y < 3 ? rock : y <= 12 ? water : AIR_ID
};
function seasonAt(days) {
    const observer = new AnimalObserver(world);
    observer.update(dt,{pos:{x:-16,y:12,z:.5},vel:{x:0,y:0,z:0},eyeHeight:1.6},null,false,days);
    return observer.season;
}
const starts = [0,1,2,3].map(i => nextSeasonStart(i,0));
const [spring,summer,autumn,winter] = starts.map(d => seasonAt(d + SEASON_DAYS/2));
const far = season => ({x: -16, y: 13, z: .5, season});

// Stałe pozycje startowe. Dno, powierzchnia i rozmiary ciała są
// sprawdzane przez te same funkcje co w normalnej symulacji.
function school(kind, source = world) {
    const sea = !!SPECIES[kind], bottom = kind === 'crayfish';
    const pop = sea ? new MarinePopulation(source) : new FreshwaterPopulation(source);
    const group = {x:0, y:bottom ? 3 : 8, z:0, surface:12.875, kind, seed:42, bottom,
        bed:sea ? undefined : 3, seafloor:sea ? 3 : undefined, count:0, key:'1,1'};
    pop.populate(group,16,42);
    assert.ok(pop.list.length);
    Object.freeze(group);
    function tick(player) {
        pop.time += dt;
        if (sea) swimStep(pop.list,dt,pop.time,player,pop.canSwim);
        else riverStep(pop.list,dt,pop.time,player,pop.canSwim,source);
    }
    return {tick, list:pop.list, fits:pop.canSwim};
}

function patrol(kind, season, source) {
    const {tick,list,fits} = school(kind,source);
    const observer = far(season);
    let y = 0, speed = 0, spread = 0, breaths = 0, samples = 0;
    for (let i=0; i<1800; ++i) {
        tick(observer);
        for (const a of list) {
            assert.ok(fits(a,a.x,a.y,a.z),kind);
            if (a.rest > .5) ++breaths;
            if (i<720) continue;
            ++samples;
            speed += a.speed;
            y += a.y;
            spread += Math.hypot(a.x-list[0].x,a.z-list[0].z);
        }
    }
    return {y:y/samples, speed:speed/samples, spread:spread/samples, breaths, phase:list[0].phase};
}

for (const kind of ['roach','perch','pike','trout','sardine','mackerel','clownfish','tang','butterflyfish','jelly','turtle']) {
    const warm = patrol(kind,summer), cold = patrol(kind,winter);
    assert.ok(cold.y < warm.y - .6 && cold.speed < warm.speed,kind+' — zimą niżej i wolniej');
    if (kind === 'jelly') assert.ok(cold.phase < warm.phase * .75);
    if (kind === 'turtle') assert.ok(warm.breaths > 30 && cold.breaths > 30);
    if (kind === 'roach' || kind === 'sardine') {
        const fall = patrol(kind,autumn);
        assert.ok(cold.y < fall.y && fall.y < warm.y);
        assert.ok(cold.spread < warm.spread,kind+' — zimą bliżej siebie');
    }
}
assert.ok(patrol('perch',spring).y > patrol('perch',summer).y + .7);
const river = {...world,getWaterFlow: () => [.43,0]};
assert.ok(patrol('trout',autumn,river).y > patrol('trout',winter,river).y + 1);
const shelter = {...world,getBlockId: (x,y,z) => x === 1 ? rock : world.getBlockId(x,y,z)};
assert.ok(patrol('crayfish',winter,shelter).speed < patrol('crayfish',summer,shelter).speed * .45);

// Meduza dorastająca na płyciźnie powinna zachować miejsce na ramiona.
const bloom = school('jelly'), young = bloom.list[0];
bloom.list.length = 1;
const adult = {...young};
young.group = {...young.group,y:4.5};
young.y = 4.5;
young.adultScale = young.scale;
for (const key of ['scale','down','up','radius','length']) young[key] *= .35;
for (let i=0;i<900;i++) {
    bloom.tick(far(winter));
    assert.ok(bloom.fits(adult,young.x,young.y,young.z));
}

// Po obu stronach nowiu sprawdzamy ten sam krok na kopiach ławicy.
for (const start of starts) {
    const left = school('roach'), right = school('roach');
    left.tick(far(seasonAt(start-1e-6)));
    right.tick(far(seasonAt(start+1e-6)));
    for (let i=0; i<left.list.length; i++) {
        const a = left.list[i], b = right.list[i];
        assert.ok(Math.abs(a.aimY-b.aimY)<.00001 && Math.abs(a.pace-b.pace)<.00001);
    }
}

// Zimą przysmak nadal przywołuje, rodzina wyznacza kurs, alarm daje
// natychmiastowy zryw. Żółw może się wynurzyć nawet podczas ucieczki.
for (const kind of ['roach','crayfish','sardine','turtle','jelly']) {
    const {tick,list} = school(kind);
    const a = list[0];
    const player = {x:a.x,y:a.y,z:a.z+3,season:winter,heldItem:ANIMAL_FOODS[kind][1],quiet:true};
    tick(player);
    assert.ok(a.seeking);
    if (kind === 'crayfish') {
        tick({...player,quiet:false,splash:1,z:a.z+1});
        assert.ok(a.alarm>1.85);
        continue;
    }
    a.family = {};
    a.kinGoal = {x:a.x,y:a.y+1,z:a.z+2,pace:a.cruise};
    tick(far(winter));
    assert.ok(a.escorting && a.aimY>0);
    if (kind === 'jelly') continue;
    if (kind === 'turtle') a.diveTime=0;
    tick({...player,quiet:false,sprint:true,z:a.z+1});
    assert.ok(a.reaction===FLEE && !a.escorting && a.alert>0);
    if (kind === 'turtle') assert.ok(a.aimY>0);
}

const bank = {...world,getBlockId: (x,y,z) => x<=0 && y<=12 ? rock : world.getBlockId(x,y,z)};
function frog(season,fps=30) {
    const pop = new Frogs(bank), player = far(season);
    pop.offer(1,12,0);
    for (let i=0;i<fps*11;i++) pop.update(1/fps,player);
    return pop;
}
assert.equal(frog(spring).list[0].state,'swim');
assert.equal(frog(summer).list[0].state,'idle');
const frogs = frog(winter), a = frogs.list[0];
assert.deepEqual(a,frog(winter,120).list[0]);
assert.ok(a.state==='swim' && a.y<a.surface-.46 && a.y>12);
for (let i=0;i<150;i++) frogs.update(dt,{x:-2,y:13,z:.5,season:winter,quiet:true,heldItem:'wild_strawberry'});
assert.ok(a.seeking && a.x<0 && a.y===13);
console.log('OK — pory roku w ławicach, nurt, raki, żółwie, meduzy i żaby, przejścia, karmienie i alarm.');
