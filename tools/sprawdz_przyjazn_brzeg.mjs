import assert from 'node:assert/strict';
import { getBlockId, WATER_SOURCE_ID as water } from '../src/blocks/BlockRegistry.js';
import { WATER_SURFACE } from '../src/config.js';
import { Waterbirds } from '../src/world/animals/Waterbirds.js';
import { RiverMammals } from '../src/world/animals/RiverMammals.js';
import { ANIMAL_FOODS } from '../src/world/animals/AnimalFoods.js';
import { AnimalFriends } from '../src/world/animals/AnimalFriends.js';

const top=8, y=top+WATER_SURFACE, mud=getBlockId('mud');
const far={x:-20,y,z:0};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function river() {
    const blocks=new Map(), chunk={modified:false};
    return {
        seed:42, biomeAt:()=>'river', getChunk:()=>chunk, getWaterFlow:()=>null,
        getBlockId(x,h,z) {
            return blocks.get([x,h,z].join()) ?? (h>top ? 0 : x<0 || h<7 ? mud : water);
        },
        setBlock(x,h,z,type) {
            chunk.modified=true;
            blocks.set([x,h,z].join(),getBlockId(type));
            return true;
        }
    };
}
function run(pop,o,seconds) {
    for(let i=0;i<seconds*30;i++) pop.update(1/30,o);
}
function meal(pop,a,observer) {
    a.eating=.8;
    run(pop,observer,.4);
    a.eating=0;
}
function reload(pop,animal) {
    const friends=new AnimalFriends(), a={...animal};
    for(let i=0;i<3;i++) friends.remember(a);
    const saved=new AnimalFriends(JSON.parse(JSON.stringify(friends.getState())));
    const restored=pop.restore(saved.getState()[0],true);
    assert.ok(restored);
    saved.recognize(restored);
    assert.equal(restored.tamed,true);
    return restored;
}

for (const kind of ['duck','hen','swan','heron']) {
    const w=river(), pop=new Waterbirds(w);
    const seed=kind==='heron' ? .26 : kind==='swan' ? .8 : .55;
    assert.ok(pop.settle({x:.5,z:.5,top,y,dx:1,dz:0,seed},far,false));
    const bird=pop.list.find(b=>b.kind===kind);
    const restored=new Waterbirds(w);
    const a=reload(restored,bird);
    assert.ok(a && a.home!==bird.home);
    assert.equal(restored.restore(bird),a);
    assert.equal(restored.list.length,1);
    const o={x:a.x,y,z:a.z+5,still:2};
    // Po oswojeniu podchodzi też bez pokarmu. Czapla pozostaje na lądzie.
    run(restored,o,12);
    assert.ok(distance(a,o)>=1.5 && distance(a,o)<=2.2,kind+' '+distance(a,o));
    assert.equal(a.x<0,kind==='heron');
    meal(restored,a,o);
    assert.ok(a.feed>.1,kind);
    run(restored,far,1);
    assert.ok(!a.seeking && a.state!=='watch');
    // Także dziki ptak zbliża się na widok przysmaku.
    pop.list=[bird];
    run(pop,{...o,heldItem:ANIMAL_FOODS[kind][1]},12);
    assert.ok(distance(bird,o)<=2.2,kind);
    w.setBlock(0,top+1,0,'mud');
    assert.equal(new Waterbirds(w).restore(bird),null);
}

{
    const w=river(), pop=new Waterbirds(w);
    pop.settle({x:.5,z:.5,top,y,dx:1,dz:0,seed:.55},far,false);
    const [duck,hen]=pop.list;
    hen.tamed=true;
    const o={x:duck.x,y,z:duck.z+1,still:2};
    run(pop,o,.1);
    assert.equal(duck.state,'alert');
    assert.equal(hen.state,'watch');
    pop.list=[];
    assert.equal(pop.restore(duck),null,'Po alarmie ptak nie pojawia się ponownie od razu');
    run(pop,far,60);
    assert.ok(pop.restore(duck));
}

{
    const w=river(), pop=new RiverMammals(w);
    assert.ok(pop.otters(pop.home(0,0,top,1,0)));
    const restored=new RiverMammals(w);
    const a=reload(restored,pop.list[1]);
    assert.equal(a.rank,1);
    assert.equal(restored.restore(pop.list[0],true),restored.list[0]);
    assert.equal(restored.list.length,2);
    const o={x:a.x+5,y,z:a.z,still:2};
    run(restored,o,8);
    assert.ok(distance(a,o)>1.45 && distance(a,o)<2.2,'Wydra '+distance(a,o));
    meal(restored,a,o);
    assert.equal(a.state,'curious');
    run(restored,far,1);
    assert.equal(a.state,'swim');
}

{
    const w=river(), info={}, pop=new RiverMammals(w,info);
    const site={x:0,z:0,top,dx:1,dz:0,side:1,done:0};
    assert.ok(pop.settle(site,pop.home(0,0,top,1,0)));
    const restored=new RiverMammals(w,info);
    const a=reload(restored,pop.list[0]);
    assert.equal(a.site.done,0);
    for(let i=0;i<150 && a.state!=='build';i++) run(restored,far,1/30);
    assert.equal(a.state,'build');
    const o={x:a.x+6,y,z:a.z,still:2};
    run(restored,o,6);
    assert.ok(distance(a,o)>1.5 && distance(a,o)<2.2,'Bóbr '+distance(a,o));
    assert.ok(a.carry>.95 && a.site.done===0);
    meal(restored,a,o);
    assert.ok(a.work>.2);
    run(restored,o,11);
    assert.ok(a.site.done>=1,'Powrót do budowy w obecności gracza');
    const saved=new RiverMammals(w,info);
    const b=saved.restore(pop.list[0]);
    assert.equal(b.site.done,a.site.done,'Pierwszeństwo aktualnej kolonii przed dawnym zapisem');
    assert.equal(saved.restore(a),b);
    assert.equal(saved.list.length,1);
}
// Na zatłoczonym brzegu znajome zwierzę może zastąpić tylko odległe,
// dzikie zwierzę swojego rodzaju i dopiero gdy jego dawne miejsce jest wolne.
const close={x:-1,y,z:0};
{
    const w=river(), pop=new Waterbirds(w);
    const h={x:.5,z:.5,top,y,dx:1,dz:0,seed:.26};
    pop.settle(h,far,true);
    const friend={...pop.list.pop(),meals:1};
    pop.settle({...h,z:25.5},far,true);
    const wild=pop.list[0];
    assert.equal(pop.restore(friend,true),null);
    assert.equal(pop.restore(friend,true,far),null);
    wild.state='fly';
    assert.equal(pop.restore(friend,true,close),null);
    wild.state='wade';
    wild.meals=1;
    assert.equal(pop.restore(friend,true,close),null);
    wild.meals=0;
    wild.z=17;
    assert.equal(pop.restore(friend,true,close),null);
    wild.z=25.5;
    w.setBlock(0,top+1,0,'mud');
    assert.equal(pop.restore(friend,true,close),null);
    assert.deepEqual(pop.list,[wild]);
    w.setBlock(0,top+1,0,'air');
    const returned=pop.restore(friend,true,close);
    assert.ok(returned && returned!==wild);
    assert.deepEqual(pop.list,[returned]);
}
{
    const w=river(), pop=new RiverMammals(w);
    pop.otters(pop.home(0,0,top,1,0));
    const friend={...pop.list[1],meals:2};
    pop.list.length=0;
    pop.otters(pop.home(0,26,top,1,0));
    const pair=pop.list.slice();
    pair[1].meals=1;
    assert.equal(pop.restore(friend,true,close),null);
    pair[1].meals=0;
    w.setBlock(4,top+1,0,'mud');
    assert.equal(pop.restore(friend,true,close),null);
    assert.deepEqual(pop.list,pair);
    w.setBlock(4,top+1,0,'air');
    assert.equal(pop.restore(friend,true,close),pop.list[1]);
    assert.equal(pop.list.length,2);
    assert.equal(pop.list[0].home,pop.list[1].home);
    assert.equal(pop.list[0].home.z,.5);
}
{
    const w=river(), info={}, pop=new RiverMammals(w,info);
    // Dwa niezależne place budowy w różnych chunkach.
    w.getChunk=()=>({modified:false});
    const builder=z=>{
        assert.ok(pop.settle({x:0,z,top,dx:1,dz:0,side:1,done:0},pop.home(0,z,top,1,0)));
        const b=pop.list[0];
        assert.ok(pop.deliver(b,b.steps[0]));
        return b;
    };
    const friend=builder(0);
    friend.meals=3;
    pop.list.length=0;
    const wild=builder(50), sites=info.beaverSites.slice();
    wild.tamed=true;
    assert.equal(pop.restore(friend,true,close),null);
    wild.tamed=false;
    w.setBlock(1,top+1,-1,'mud');
    assert.equal(pop.restore(friend,true,close),null);
    assert.deepEqual(pop.list,[wild]);
    w.setBlock(1,top+1,-1,'air');
    const returned=pop.restore(friend,true,close);
    assert.equal(returned.site,friend.site);
    assert.deepEqual(pop.list,[returned]);
    assert.deepEqual(info.beaverSites,sites);
}
console.log('OK — karmienie ptaków i ssaków, powroty na zatłoczony brzeg, alarm stada i dalsza praca bobra');
