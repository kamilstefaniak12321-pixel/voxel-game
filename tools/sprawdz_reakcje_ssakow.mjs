import assert from 'node:assert/strict';
import { getBlockId, WATER_SOURCE_ID } from '../src/blocks/BlockRegistry.js';
import { RiverMammals } from '../src/world/animals/RiverMammals.js';
import { validOtter } from '../src/world/animals/Otters.js';

const mud=getBlockId('mud');
const far={x:-14,y:10,z:0};

function river() {
    const changes=new Map();
    const chunk={modified:false};
    return {
        seed:42,
        getChunk:()=>chunk,
        biomeAt:()=>'river',
        getBlockId(x,y,z) {
            const ground=x<0 || x>13 || Math.abs(z)>14 || y<7;
            return changes.get([x,y,z].join()) ?? (y>8 ? 0 : ground ? mud : WATER_SOURCE_ID);
        },
        setBlock(x,y,z,type) {
            const key=[x,y,z].join();
            assert.ok(!changes.has(key),'Nie wolno dwa razy wstawić tego samego bloku');
            changes.set(key,getBlockId(type));
            chunk.modified=true;
            return true;
        }
    };
}

function builder(rate) {
    const w=river(), pop=new RiverMammals(w);
    const h=pop.home(0,0,8,1,0);
    assert.ok(pop.settle({x:0,z:0,top:8,dx:1,dz:0,side:1,done:0},h));
    const a=pop.list[0], tick=observer=>pop.update(1/rate,observer);
    for(let i=0;i<15*rate && !(a.state==='build' && a.carry>.97);i++) tick(far);
    assert.equal(a.state,'build');
    const before=a.site.done;
    const visitor={x:a.x-5.7,y:9.6,z:a.z,still:0};
    for(let i=0;i<rate;i++) tick(visitor);
    assert.equal(a.state,'watch');
    assert.ok(Math.sin(a.yaw)<-.9 && a.carry>.97 && a.work<.01);
    const start=a.x;
    let alarm=0, deepest=0;
    pop.onSplash=(x,y,z,s)=>{
        assert.equal(y,a.surface);
        assert.equal(w.getBlockId(Math.floor(x),8,Math.floor(z)),WATER_SOURCE_ID);
        if(s===1) alarm++;
    };
    // Rozpędzony gracz podchodzi od brzegu. Bóbr musi odpłynąć,
    // a po jego odejściu dokończyć dokładnie tę samą dostawę.
    for(let i=0;i<rate*2;i++) {
        tick({...visitor,x:start-2.7,sprint:true,vx:6});
        deepest=Math.max(deepest,a.surface-a.y);
        if(i>=rate/30) assert.equal(a.state,'flee');
        assert.equal(a.site.done,before);
        assert.equal(w.getBlockId(Math.floor(a.x),8,Math.floor(a.z)),WATER_SOURCE_ID);
    }
    assert.ok(a.x-start>2 && deepest>.3 && a.carry>.97);
    assert.equal(alarm,1);
    const escaped=a.x;
    for(let i=0;i<rate*16 && a.site.done===before;i++) tick(far);
    assert.equal(a.site.done,before+1);
    assert.equal(a.state,'return');
    const p=a.steps[before];
    assert.ok(Math.hypot(p.x+.5-a.x,p.z+.5-a.z)<1.17);
    assert.equal(w.getBlockId(p.x,p.y,p.z),getBlockId(p.type));
    return [escaped,a.x,a.z,a.age];
}

function curious(rate) {
    const w=river(), pop=new RiverMammals(w);
    assert.ok(pop.otters(pop.home(0,0,8,1,0)));
    const a=pop.list[0];
    const visitor={x:a.x+5.25,y:9.5,z:a.z};
    const start=a.x;
    let interest=0;
    for(let i=0;i<rate*3;i++) {
        visitor.still=(i+1)/rate;
        pop.update(1/rate,visitor);
        if(i===rate/2) assert.equal(a.state,'watch');
        if(a.state==='curious') interest++;
        assert.ok(visitor.x-a.x>3.7);
    }
    assert.ok(interest>rate && a.x-start>.5);
    const end=a.x;
    for(let i=0;i<rate;i++) pop.update(1/rate,{...visitor,still:0,splash:1});
    assert.equal(a.state,'flee');
    assert.ok(a.dive>.9 && a.x<end);
    let play=false;
    for(let i=0;i<rate*35;i++) {
        pop.update(1/rate,far);
        if(a.state==='play') play=true;
        assert.ok(validOtter(w,a.x,a.y,a.z,a.surface));
    }
    assert.ok(play);
    return [end,a.age,a.x,a.z];
}

for(const scenario of [builder,curious]) {
    const expected=scenario(30);
    assert.deepEqual(scenario(60),expected);
    assert.deepEqual(scenario(120),expected);
}

// Za szczelną ścianą biegnący gracz nie przerywa pracy i zabawy.
{
    const w=river(), pop=new RiverMammals(w), h=pop.home(0,0,8,1,0);
    assert.ok(pop.settle({x:0,z:0,top:8,dx:1,dz:0,side:1,done:0},h));
    assert.ok(pop.otters(pop.home(0,4,8,1,0)));
    for(let i=0;i<30*10;i++) pop.update(1/30,{x:2,y:9,z:2,vx:7,visible:()=>false});
    for(const a of pop.list) assert.equal(a.reaction,0);
    assert.ok(pop.list[0].site.done>0);
}
console.log('OK — czujność i ucieczka bobra, alarm, powrót z gałęzią, ciekawość wydry, osłony i 30/60/120 Hz');
