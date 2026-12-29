import assert from 'node:assert/strict';
import { Waterbirds } from '../src/world/animals/Waterbirds.js';
import { AIR_ID, WATER_SOURCE_ID, getBlockId } from '../src/blocks/BlockRegistry.js';
import { WATER_SURFACE } from '../src/config.js';

const bank=getBlockId('mud');
const top=10, surface=top+WATER_SURFACE;
function shore(kind) {
    // Otwarty brzeg przy x = 0. Żadna losowa grupa nie dołącza do próby.
    const world={
        seed:42, biomeAt:()=>null, getWaterFlow:()=>null,
        getBlockId(x,y,z) {
            if (y>top) return AIR_ID;
            return x<0 || y<top ? bank : WATER_SOURCE_ID;
        }
    };
    const pop=new Waterbirds(world);
    const seed=kind==='duck' ? .55 : kind==='swan' ? .80 : .26;
    const home={x:.5,z:.5,top,y:surface,seed,dx:1,dz:0};
    assert.ok(pop.settle(home,{x:-20,z:0,y:surface},false));
    const a=pop.list[0];
    assert.equal(a.kind,kind);
    const viewer=(x,z=0)=>({x:a.x+x,y:surface+1,z:a.z+z,vx:0,vz:0,still:0});
    return {pop,a,viewer};
}
function run(pop,o,seconds,hz=30) {
    const seen=new Set();
    for(let i=0;i<seconds*hz;i++) {
        if(!o.vx && !o.vz) o.still+=1/hz;
        pop.update(1/hz,o);
        for(const a of pop.list) seen.add(a.state);
    }
    return seen;
}

// Cichy krok na tym samym otwartym brzegu. Czapla i łabędź nie
// opuszczają miejsca, krzyżówki oddalają się po wodzie.
for (const kind of ['duck','swan','heron']) {
    const {pop,a,viewer}=shore(kind);
    const x=a.x, z=a.z, o=viewer(kind==='heron' ? -5.25 : -4);
    o.quiet=true;
    o.vx=.6;
    const seen=run(pop,o,3);
    assert.ok(seen.has('watch') && !seen.has('alert'),kind);
    if(kind==='duck') {
        assert.ok(seen.has('withdraw') && a.x>x+.65);
    } else {
        assert.deepEqual([a.x,a.z],[x,z]);
        assert.ok(Math.sin(a.yaw+a.look)<-.95);
    }
    o.vx=0;
    o.x=x-8;
    assert.ok(run(pop,o,15).has('feed'),'Powrót do żerowania: '+kind);
}

// Bieg podrywa całą rodzinę, z różnymi chwilami odlotu.
{
    const {pop,a,viewer}=shore('duck'),o=viewer(-6.4);
    o.vx=6;
    o.sprint=true;
    run(pop,o,.1);
    assert.ok(pop.list.length>1 && pop.list.every(b=>b.state==='alert'));
    assert.ok(pop.list.some(b=>b.liftAt!==a.liftAt));
    assert.deepEqual(pop.resting,[a.home]);
    assert.ok(run(pop,o,.7).has('takeoff'));
}

// Nie wabi przez ściany. Po odsłonięciu brzegu krzyżówka podpływa
// do nieruchomej postaci, ale zatrzymuje się przed lądem.
function entice(hz) {
    const {pop,a,viewer}=shore('duck');
    const o=viewer(-6.5);
    o.peas=true;
    let visible=false;
    o.visible=()=>visible;
    assert.ok(!run(pop,o,1,hz).has('approach'));
    visible=true;
    o.revision=1;
    const seen=run(pop,o,11,hz);
    assert.ok(seen.has('approach') && !seen.has('alert'));
    assert.equal(a.state,'watch');
    assert.ok(a.x>.31 && a.x<1.1);
    assert.ok(Math.hypot(a.x-o.x,a.z-o.z)>4);
    assert.ok(o.peas);
    const pose=[a.x,a.y,a.z,a.look,a.yaw];
    // Nagły plusk przerywa nawet utrwalone zainteresowanie grochem.
    o.splash=1;
    run(pop,o,.1,hz);
    assert.ok(pop.list.every(b=>b.state==='alert'));
    return pose;
}
const calm=entice(30);
assert.deepEqual(entice(60),calm);
assert.deepEqual(entice(120),calm);

// Łabędzie i czaple nie podpływają po groch.
for(const kind of ['swan','heron']) {
    const {pop,viewer}=shore(kind),o=viewer(kind==='swan' ? -6 : -9);
    o.peas=true;
    const seen=run(pop,o,18);
    assert.ok(!seen.has('approach') && seen.has('feed'));
}
console.log('OK — czujność ptaków, skradanie, ucieczka stada, groch, przeszkody i powrót do żerowania');
