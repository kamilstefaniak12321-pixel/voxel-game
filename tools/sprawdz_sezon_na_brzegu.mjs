// Ten sam brzeg i te same zwierzęta przez rok. Bez WebGL i losowego terenu.
import assert from 'node:assert/strict';
import { getBlockId, WATER_SOURCE_ID } from '../src/blocks/BlockRegistry.js';
import { CHUNK_SIZE, WATER_SURFACE } from '../src/config.js';
import { SEASON_DAYS, seasonAt } from '../src/sky/Seasons.js';
import { AnimalObserver } from '../src/game/AnimalObserver.js';
import { Waterbirds } from '../src/world/animals/Waterbirds.js';
import { RiverMammals } from '../src/world/animals/RiverMammals.js';
import { Hedgehog } from '../src/world/animals/Hedgehog.js';
import { stepHedgehog } from '../src/world/animals/HedgehogFamily.js';

const dt=1/30, mud=getBlockId('mud');
const bank={x:.5,y:8+WATER_SURFACE,z:.5,dx:1,dz:0,top:8};
function river() {
    const built=new Map(), chunk={};
    return {
        seed:42, built, chunk, biomeAt:()=>'river', getWaterFlow:()=>null,
        getChunk:(x,z)=>x===0 && z===0 ? chunk : {},
        getBlockId(x,y,z) {
            return built.get([x,y,z].join()) ?? (y>8 ? 0 : x<0 || y<6 ? mud : WATER_SOURCE_ID);
        },
        setBlock(x,y,z,type) {
            const key=[x,y,z].join();
            assert(!built.has(key),'Każda dostawa na budowę tylko raz');
            built.set(key,getBlockId(type));
            return true;
        }
    };
}

function observe(index) {
    const observer=new AnimalObserver(river());
    const player={pos:{x:-16,y:9,z:.5},vel:{x:0,y:0,z:0},eyeHeight:1.6};
    observer.update(dt,player,null,false,seasonAt(0).start+index*SEASON_DAYS);
    return observer;
}
const [spring,summer,autumn,turn,winter]=[.5,1.5,2.5,3,3.5].map(observe);
assert.equal(turn.season.winter,.5);

function flock(observer,seed=.52) {
    const pop=new Waterbirds(river());
    assert(pop.settle({...bank,seed},observer,false));
    return pop;
}
function forage(observer,seed) {
    const pop=flock(observer,seed), a=pop.list[0];
    let reach=0, meals=0, distance=0;
    for(let i=0;i<30*30;i++) {
        const {x,z,state}=a;
        pop.update(dt,observer);
        reach=Math.max(reach,a.x-bank.x,Math.abs(a.offset));
        if (state!=='feed' && a.state==='feed') meals++;
        distance+=Math.hypot(a.x-x,a.z-z);
    }
    return {reach,meals,distance};
}
for(const seed of [.52,.76]) { // krzyżówki i łabędzie
    assert(forage(summer,seed).reach>forage(spring,seed).reach+.5);
    assert(forage(winter,seed).distance<forage(summer,seed).distance*.8);
}
assert(forage(autumn,.52).meals>forage(summer,.52).meals);
assert(forage(autumn,.2).meals>forage(turn,.2).meals);
assert(forage(turn,.2).meals>forage(winter,.2).meals);
assert(forage(summer,.2).distance>2*forage(winter,.2).distance,'Zimą czapla częściej stoi');

function departure(observer,hz) {
    const pop=flock(observer), birds=pop.list.slice();
    for(let i=0;i<hz*240;i++) {
        pop.update(1/hz,observer);
        for(const a of birds) assert(Math.hypot(a.x-a.lastX,a.y-a.lastY,a.z-a.lastZ)<.42);
        if (birds.every(a=>a.y>a.surface+5)) {
            assert(birds.every(a=>a.state==='fly' && a.z>bank.z+3));
            // Jedyne wolne stanowisko to brzeg, z którego właśnie odleciały.
            const bounds=pop.world.chunk.waterBounds=new Uint8Array(2*CHUNK_SIZE**2);
            bounds[CHUNK_SIZE**2]=9;
            for(let k=0;k<30*120;k++) pop.update(dt,observer);
            assert.equal(pop.list.length,0,'Bez powtórek tego samego odlotu');
            for(let k=0;k<30*40;k++) pop.update(dt,winter);
            assert.equal(pop.list.length,0,'Stado spędza zimę na południu');
            pop.resting.length=0;
            for(let k=0;k<30*40;k++) pop.update(dt,winter);
            assert.equal(pop.list.length,0,'Po wczytaniu zimą stado nie wróci przedwcześnie');
            for(let k=0;k<30*40 && !pop.list.length;k++) pop.update(dt,spring);
            assert(pop.list.length>0,'Wiosną brzeg znowu dostępny');
            return i/hz;
        }
    }
    assert.fail('Jesienny odlot stada');
}
const flight=departure(autumn,30);
assert(Math.abs(flight-departure(autumn,60))<dt);
assert(departure(turn,30)>flight*2);
for(const protectedBird of [{meals:1},{tamed:true},{family:{stage:'care'}}]) {
    const pop=flock(autumn);
    Object.assign(pop.list[1],protectedBird);
    for(let i=0;i<30*150;i++) pop.update(dt,autumn);
    assert.equal(pop.list.length,3);
    assert(pop.list.every(a=>a.state==='swim' || a.state==='feed'));
}
{
    const pop=flock(autumn), duck=pop.list[0];
    const visitor={x:duck.x,y:duck.y,z:duck.z+5,still:2,heldItem:'peas'};
    for (const {season} of [autumn,turn,winter]) {
        visitor.season=season;
        for(let i=0;i<30*5;i++) pop.update(dt,visitor);
        assert(duck.seeking && Math.hypot(visitor.x-duck.x,visitor.z-duck.z)<2.2);
    }
}

function otters(observer) {
    const pop=new RiverMammals(river());
    assert(pop.otters(pop.home(0,0,8,1,0)));
    const stats={chase:0,play:0,dive:0,reach:0};
    for(let i=0;i<30*120;i++) {
        pop.update(dt,observer);
        for(const a of pop.list) {
            if (a.state in stats) stats[a.state]++;
            stats.reach=Math.max(stats.reach,a.x);
            assert(a.y<=bank.y && a.y>=6);
        }
    }
    assert.equal(pop.list.length,2);
    return stats;
}
const [chasing,playing,diving,close]=[spring,summer,autumn,winter].map(otters);
assert(chasing.chase>playing.chase && playing.play>close.play);
assert(diving.dive>playing.dive && close.reach<.7*playing.reach);

function lodge(observer) {
    const w=river(), pop=new RiverMammals(w);
    assert(pop.settle({x:0,z:0,top:8,dx:1,dz:0,side:1,done:0},pop.home(0,0,8,1,0)));
    const a=pop.list[0];
    let finish=0, storing=0, atHome=0, outside=0;
    for(let i=1;i<=30*480;i++) {
        pop.update(dt,observer);
        if(a.site.done!==a.steps.length) continue;
        if(!finish) finish=i;
        if(i-finish>=30*120) break;
        if(a.state==='patrol' && a.carry>.9) storing++;
        if(a.state==='rest') {
            if(Math.abs(a.x-.5-a.entrance.x)<.1) atHome++;
            if(Math.abs(a.x-.5-a.outer.x)<.1) outside++;
        }
    }
    assert(finish>0 && w.built.size===a.steps.length && pop.info.beaverSites[0].done===a.steps.length);
    return {finish,storing,atHome,outside};
}
const [repair,patrol,stock,rest]=[spring,summer,autumn,winter].map(lodge);
assert(stock.finish<repair.finish && repair.finish<patrol.finish && patrol.finish<rest.finish);
assert(stock.storing>0 && rest.storing+patrol.storing+repair.storing===0);
assert(rest.atHome>2*patrol.atHome && patrol.outside>2*rest.outside);
{
    // Pierwsza gałąź zebrana jesienią, dostarczona już po nadejściu mrozu.
    const w=river(), pop=new RiverMammals(w);
    assert(pop.settle({x:0,z:0,top:8,dx:1,dz:0,side:1,done:0},pop.home(0,0,8,1,0)));
    const a=pop.list[0];
    for(let i=0;i<30*20 && a.state!=='carry';i++) pop.update(dt,autumn);
    assert.equal(a.state,'carry');
    for(let i=0;i<30*20 && !a.site.done;i++) pop.update(dt,winter);
    assert.equal(a.site.done,1);
    assert.equal(w.built.size,1);
}

// Różne krzewy mają własny rytm, a matka z młodymi zasypiają razem.
const land={getBlockId:(x,y)=>y<9 ? mud : 0};
const make=shift=>new Hedgehog(land,{home:{x:0,y:9,z:0},shift,random:()=>.6});
const mother=make(.03), early=make(0), env={season:summer.season,timeOfDay:.75};
early.update(dt,env);
assert(!early.awake);
env.season=autumn.season;
early.update(dt,env);
assert(early.awake);
const f={stage:'care',parent:mother,seed:.3,growth:.4,count:2,young:[]};
const group={env,nextId:1};
mother.family=f;
env.timeOfDay=.95;
function night(observer) {
    env.season=observer.season;
    for(let i=0;i<30*20;i++) {
        early.update(dt,env);
        mother.update(dt,env);
        stepHedgehog(f,group,dt);
        for(const a of [f.partner,...f.young]) a.random=mother.random;
    }
}
night(autumn);
assert(f.young.length===2 && f.young.every(a=>a.awake));
night(turn);
assert(early.awake && [mother,...f.young].every(a=>a.hibernating && a.atHome && !a.awake));
night(winter);
assert(early.hibernating && !early.awake && early.atHome);
night(spring);
assert([early,mother,...f.young].every(a=>a.awake && a.canEat('blueberry')));
console.log('OK — sezonowe żerowanie i odloty stad, wydry, tama i zapasy bobra oraz sen rodziny jeży.');
