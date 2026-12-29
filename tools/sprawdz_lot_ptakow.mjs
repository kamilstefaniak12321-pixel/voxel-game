import assert from 'node:assert/strict';
import { startFlight,flyStep } from '../src/world/animals/BirdFlight.js';
import { AIR_ID,WATER_SOURCE_ID,getBlockId,isSolidId,isLeavesId } from '../src/blocks/BlockRegistry.js';
import { WATER_SURFACE } from '../src/config.js';
const rock = getBlockId('stone'), canopy = getBlockId('oak_leaves');
const observer = {x:-1.5,y:12,z:0.5};
const water = 10 + WATER_SURFACE;
function bird(kind) {
    return { kind, x:0.5, y:kind === 'heron'?11:water, z:0.5, yaw:Math.PI*1.5,pitch:0, roll:0,
        phase:1.55,seed:0.42,scale:1,age:10,surface:water,walk:0,feed:1,look:0.3,
        flight:0,glide:0,state:'alert',speed:0.1 };
}
function terrain(obstacle=()=>false,id=rock) {
    return { biomeAt:()=> 'river', count:0,
        getBlockId(x,y,z) {
            ++this.count;
            assert.ok(Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(z));
            if (obstacle(x,y,z)) return id;
            return y<=10? WATER_SOURCE_ID : AIR_ID;
        }
    };
}
const species=['duck','hen','swan','heron'];

function escape(kind,world,seed=0.42) {
    const a=bird(kind), rings=[];
    a.seed=seed;
    const splash=(x,y,z,power)=>{
        assert.equal(y,water);
        assert.equal(world.getBlockId(Math.floor(x),10,Math.floor(z)),WATER_SOURCE_ID);
        assert.ok(power>0 && power<=1);
        rings.push(power);
    };
    startFlight(a,observer,world);
    assert.equal(a.state,'takeoff');
    let launch,peakGlide=0,peakBank=0,peakBeat=0;
    for (let i=0;i<270;i++) {
        const {x,y,z,yaw,phase}=a;
        assert.ok(flyStep(a,1/30,world,observer,splash));
        if (a.state==='fly' && !launch) launch={t:i,x:a.x,y:a.y,z:a.z};
        if (a.state==='takeoff') assert.equal(a.y,kind==='heron'?11:water);
        assert.ok(Math.hypot(a.x-x,a.y-y,a.z-z)<0.42,'brak skokowych zmian położenia');
        assert.ok(Math.abs(a.yaw-yaw)<=0.201,'płynny skręt także przy przejściu przez π');
        assert.ok([a.walk,a.feed,a.flight,a.glide].every(t=>t>=0 && t<=1));
        assert.ok(a.phase>phase);
        peakBeat=Math.max(peakBeat,(a.phase-phase)*30/(2*Math.PI));
        peakGlide=Math.max(peakGlide,a.glide);
        peakBank=Math.max(peakBank,Math.abs(a.roll));
        const cell=world.getBlockId(Math.floor(a.x),Math.floor(a.y+0.12),Math.floor(a.z));
        assert.ok(!isSolidId(cell),'ominięcie przeszkody');
    }
    assert.ok(launch && a.state==='fly' && a.feed===0);
    assert.ok(Math.hypot(a.x,a.z)>30 && a.y>water+5 && a.y<water+18,'wylot poza brzeg');
    assert.ok(peakGlide>0.6 && peakBank>0.04);
    assert.ok(world.count<32000,'ograniczona liczba odczytów terenu');
    return {launch,peakBeat,rings,final:[a.x,a.y,a.z,a.phase]};
}

const results={};
for(const kind of species) {
    const world=kind==='heron'?terrain((x,y,z)=>x<=0 && y===10):terrain();
    const res=results[kind]=escape(kind,world);
    assert.ok(res.final[0]>37,'ucieczka od gracza');
    assert.equal(res.rings.length,kind==='heron'?0:kind==='swan'?6:1);
    for(const seed of [.16,.42,.87]) {
        escape(kind,terrain((x,y,z)=>x===5 && Math.abs(z)<3 && y<=16,canopy),seed);
        escape(kind,terrain((x,y,z)=>y===13 && x>=-2 && x<=2),seed);
        escape(kind,terrain((x,y,z)=>x===8),seed);
    }
}
assert.deepEqual(results.duck,escape('duck',terrain()),'ten sam ptak, ten sam lot');
assert.ok(results.swan.launch.x>3.5 && results.swan.launch.t>results.duck.launch.t+25);
assert.equal(results.heron.launch.x,0.5);
assert.ok(results.duck.peakBeat>results.swan.peakBeat && results.swan.peakBeat>results.heron.peakBeat);

const penned=bird('duck'), cage=terrain((x,y,z)=>y===12 || x!==0 || z!==0);
startFlight(penned,observer,cage);
for(let i=0;i<120;i++) {
    assert.ok(flyStep(penned,1/30,cage,observer));
    assert.ok(penned.x>0 && penned.x<1 && penned.z>0 && penned.z<1 && penned.y<12);
}
cage.biomeAt=()=>null;
assert.equal(flyStep(penned,1/30,cage,observer),false);
assert.equal(flyStep(penned,1/30,terrain(()=>true),observer),false);
console.log('OK — start z wody i lądu, rozbieg łabędzia, lot od gracza, szybowanie, obejście koron, mostów i ścian.');
