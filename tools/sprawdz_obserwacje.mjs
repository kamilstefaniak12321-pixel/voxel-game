import assert from 'node:assert/strict';
import { getBlockId } from '../src/blocks/BlockRegistry.js';
import { Hedgehog } from '../src/world/animals/Hedgehog.js';
import { sensePlayer, CALM, WATCH, FLEE } from '../src/world/animals/AnimalAwareness.js';
import { AnimalObserver } from '../src/game/AnimalObserver.js';

const stone=getBlockId('stone');
let reads=0,wall=false;
const world={
    version:0,
    getBlockId(x,y,z) {
        reads++;
        assert.ok(Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(z));
        return y<0 || (wall && x===-2 && y<=2) ? stone : 0;
    }
};
const observer=new AnimalObserver(world);
const player={
    pos:{x:-4.5,y:0,z:.5},vel:{x:1.5,y:0,z:0},eyeHeight:1.27,crouching:true,
    sprinting:false,splash:0,landed:0
};
const a={x:.5,y:1,z:.5,seed:.5};
const dt=1/30;
const sense=()=>sensePlayer(a,observer,dt,5,.25);
observer.update(dt,player,'pea_pod');
assert.ok(observer.quiet && observer.peas);
assert.equal(sense(),WATCH);
player.crouching=false;
player.sprinting=true;
player.vel.x=6.5;
player.eyeHeight=1.6;
observer.update(dt,player,null);
assert.ok(observer.sprint && !observer.peas);
assert.equal(sense(),FLEE,'Bieg w stronę zwierzęcia');
wall=true; world.version++;
observer.update(dt,player,null);
assert.equal(sense(),CALM,'Nie widać gracza przez ścianę');
assert.ok(observer.visible(.5,4.8,.5),'Widać gracza nad ścianą');
assert.ok(!observer.visible(.5,1.6,.5),'Promień równoległy do osi');
assert.ok(!observer.visible(2,1.6,4),'Promień ukośny, ujemne współrzędne');
player.sprinting=false;
player.vel.x=0;
for(let i=0;i<180;i++) {
    observer.update(dt,player,'peas');
    assert.equal(sense(),CALM);
}
assert.equal(a.calmTime,0);
wall=false; world.version++;
observer.update(dt,player,'peas');
assert.ok(observer.peas && observer.still>5);
assert.equal(sense(),WATCH,'Długi postój za ścianą nie oswaja');
reads=0;
for(let i=0;i<150;i++) {
    observer.update(dt,player,'peas');
    sense();
}
assert.equal(a.reaction,CALM,'Spokój po kilku sekundach');
assert.ok(reads>0 && reads<200,'Powtórne użycie wyniku widoczności');
reads=0;
for(let i=0;i<150;i++) sensePlayer({x:60,y:2,z:5},observer,dt,7);
assert.equal(reads,0,'Brak promieni dla odległych zwierząt');
player.pos.x=-.5;
observer.update(dt,player,null);
assert.equal(observer.still,0);
assert.equal(sense(),FLEE,'Nie można podejść dowolnie blisko');
player.pos.x=-5.5;
for(const event of ['splash','landed','strike']) {
    const o=new AnimalObserver(world);
    const animal={x:.5,y:.9,z:.5};
    for(let i=0;i<4;i++) {
        player.splash=event==='splash' && !i ? 9 : 0;
        player.landed=event==='landed' && !i ? 10 : 0;
        o.update(1/120,player,null,event==='strike' && !i);
    }
    assert.equal(sensePlayer(animal,o,dt,5),FLEE,event+' dociera do kolejnego kroku');
    for(let i=0;i<180;i++) {
        o.update(dt,player,null);
        sensePlayer(animal,o,dt,5);
    }
    assert.equal(animal.reaction,CALM);
}

// Jeż zachowuje swój własny odruch obronny i zaufanie po karmieniu.
player.pos.x=-2.2;
const h=new Hedgehog(world,{id:1,home:{x:0,y:0,z:0},random:()=>.25});
h.enter('idle',2);
h.curl=0;
const person={...player.pos,visible:observer.visible,speed:0,food:false};
const env={players:[person],winter:false,timeOfDay:.9};
observer.update(dt,player,null);
wall=true;
person.noise=1;
h.update(dt,env);
assert.equal(h.state,'idle');
wall=false;
person.noise=0;
h.update(dt,env);
assert.equal(h.state,'watch');
for(let i=0;i<130;i++) h.update(dt,env);
assert.notEqual(h.state,'watch');
person.noise=1;
h.update(dt,env);
assert.equal(h.state,'curl');
console.log('OK — zachowanie gracza, widoczność, hałas i powrót jeżyka do żerowania.');
