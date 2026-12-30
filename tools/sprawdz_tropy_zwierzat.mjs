// Równy krok przy różnych częstotliwościach klatek, łuki skoków, ruch po brzegu i odwilż.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({
    resolve(specifier, context, next) {
        return next(specifier==='three' ? new URL('../lib/three/three.module.js',import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/rendering/TextureAtlas.js')) return {
            format: 'module', shortCircuit:true, source:
                "import { Color } from 'three'; export const blockAtlasTexture=null,atlasAverageTexture=null;" +
                "export const atlasReady=Promise.resolve({tileSize:16,mipmaps:false}),atlasAveragesReady=Promise.resolve();" +
                "export const getTileColors=()=>[],getAtlasAverage=()=>new Color(.4,.5,.6);" +
                "export const getAtlasUV=()=>({uMin:0,uMax:1,vMin:0,vMax:1});" +
                "export const ATLAS_COLUMNS=16,ATLAS_ROWS=16,ATLAS_TILES={water:{x:0,y:0}};"
        };
        return next(url,url.endsWith('.js') && /\/(src|assets|lib)\//.test(url)
            ? {...context,format:'module'} : context);
    }
});
const THREE=await import('three');
const { AnimalSnow, animalSnowLift }=await import('../src/game/AnimalSnow.js');
const { AnimalTarget }=await import('../src/game/AnimalTarget.js');
const { Hedgehog }=await import('../src/world/animals/Hedgehog.js');
const { spawnFrog, stepFrog }=await import('../src/world/animals/Frogs.js');
const { Waterbirds }=await import('../src/world/animals/Waterbirds.js');
const { WaterbirdRenderer }=await import('../src/rendering/WaterbirdRenderer.js');
const { GroundSnow }=await import('../src/world/GroundSnow.js');
const { createGenerator }=await import('../src/world/terrain/generators.js');
const { Chunk }=await import('../src/world/Chunk.js');
const { CHUNK_SIZE }=await import('../src/config.js');
const { World }=await import('../src/world/World.js');
const { getBlockId }=await import('../src/blocks/BlockRegistry.js');

const marks=[];
const snow={stamp: (...args)=>marks.push(args), depthAt:()=>.52};
const ground={snow,getBlockId:(x,y)=>y<4 ? getBlockId('dirt') : 0};
const home={x:-2,y:4,z:0};
const game={world:ground,player:{pos:home},hedgehogs:{list:[]},waterbirds:{list:[]},
    mammals:{list:[]},freshwater:{frogs:{list:[]}}};

for (const hz of [10,30,60,120]) {
    const tracks=new AnimalSnow(game);
    const mother=new Hedgehog(ground,{home,id:1}), pup=new Hedgehog(ground,{home,id:2,z:1.5});
    mother.state=pup.state='walk';
    mother.yaw=pup.yaw=Math.PI/2;
    pup.scale=.5;
    game.hedgehogs.list=[mother];
    game.hedgehogs.kin=[pup];
    marks.length=0;
    tracks.update(1/hz);
    for(let i=0;i<hz*2;i++) {
        assert.ok(mother.step(1.12,1/hz));
        assert.ok(pup.step(1.12,1/hz));
        tracks.update(1/hz);
    }
    for (const [scale,count] of [[1,8],[.5,16]]) {
        const path=marks.filter(t=>t[7]===scale);
        assert.equal(path.length,count);
        path.forEach(([x,y,z,dx,dz,kind,side],i)=>{
            assert.equal(kind,'hedgehog');
            assert.ok(Math.abs(x+1.5-(i+1)*.28*scale)<1e-6);
            assert.ok(dx>.99 && Math.abs(dz)<1e-6);
            assert.equal(side,i%2 ? 1 : -1);
            assert.ok(Math.abs(z-(scale===1 ? .5 : 1.5)-side*.09*scale)<1e-6);
        });
    }
    mother.x=9;
    tracks.update(1/hz);
    mother.state='sleep';
    for (let i=0;i<hz;i++) tracks.update(1/hz);
    assert.equal(marks.length,24,'Bez śladów po teleportacji i we śnie');
    assert.ok(animalSnowLift(snow,pup)>animalSnowLift(snow,mother));
    assert.equal(animalSnowLift({...snow,visibleDepthAt:()=>0},pup),0,'Model w oddali pozostaje na ziemi');
    const camera=new THREE.PerspectiveCamera();
    camera.position.set(pup.x,pup.y+.56,pup.z+2);
    camera.lookAt(pup.x,pup.y+.56,pup.z);
    const aim=new AnimalTarget(game);
    assert.equal(aim.hit(camera)?.animal,pup,'Celownik uwzględnia jeża na zaspie');
    camera.position.y=pup.y+.13;
    camera.lookAt(pup.x,pup.y+.13,pup.z);
    assert.equal(aim.hit(camera),null);
}

game.hedgehogs.list=[]; game.hedgehogs.kin=[];
marks.length=0;
const tracks=new AnimalSnow(game);
const frog=spawnFrog({...home,waterY:3,dx:1,dz:0,cells:2},.5);
game.freshwater.frogs.list.push(frog);
const observer={x:-7,y:4,z:.5,quiet:true};
frog.tamed=true;
for (let i=0;i<30 && !marks.length;i++) {
    stepFrog(frog,observer,null,ground);
    tracks.update(1/30);
    if(frog.state==='hop') assert.equal(marks.length,0);
}
assert.equal(frog.state,'idle');
assert.equal(marks.length,2,'Para śladów żaby w miejscu lądowania');
assert.ok(marks.every(([x,y,z,dx,dz,kind])=>kind==='frog' && Math.abs(x+2.5)<1e-6));
assert.ok(marks[0][6]===-marks[1][6]);
frog.state='swim';
game.mammals.list=['beaver','otter'].map(kind=>({...home,kind,state:'play',surface:4}));
game.waterbirds.list=['duck','swan','heron'].map(kind=>({...home,kind,state:kind==='heron'?'fly':'swim'}));
for (let i=0;i<60;i++) {
    for(const a of [...game.mammals.list,...game.waterbirds.list,frog]) a.x+=.04;
    tracks.update(1/30);
}
assert.equal(marks.length,2,'Brak tropów pływających i lecących zwierząt');

// Rzeczywista linia brzegowa, położenie stóp i nośność lodu.
const eye={x:541,y:100,z:84,season:{winter:1,spring:0,summer:0,autumn:0}};
const world=Object.assign(Object.create(World.prototype),{generator:createGenerator('realistic-coast',42,true),
    seed:42,chunks:new Map(),getLight:()=>({sky:15,red:0,green:0,blue:0})});
const cx=Math.floor(eye.x/CHUNK_SIZE), cz=Math.floor(eye.z/CHUNK_SIZE);
for(let x=cx-2;x<=cx+2;x++) for(let z=cz-2;z<=cz+2;z++) {
    const c=new Chunk(x,z);
    world.generator.generateChunk(c);
    c.skySources.fill(15);
    world.chunks.set(world.chunkKey(x,z),c);
}
world.fluids={read:(x,y,z)=>world.getBlockId(x,y,z)};
let cover=1;
world.ice={cover:()=>cover};
world.snow=new GroundSnow(world,{coverOverride:1});
const birds=new Waterbirds(world);
const winter={world,waterbirds:birds,player:{pos:eye},scene:new THREE.Scene(),sky:{state:{daylight:1}}};
const winterTracks=new AnimalSnow(winter);
const tick=()=>{birds.update(1/30,eye); winterTracks.update(1/30)};
let splashes=0;
birds.onSplash=()=>splashes++;
for (let i=0;i<390;i++) {
    if (i>=120 && i<300) eye.z-=1/15;
    tick();
}
assert.ok(birds.list.length>0 && birds.list.length<=10);
assert.equal(splashes,0,'Bez plusków przez lód');
const duck=birds.list.find(a=>a.onIce && a.state==='wade' && world.snow.visibleDepthAt(a.x,a.y,a.z)>.03);
assert.ok(duck,'Kaczka na płacie śniegu poza pasami gołego lodu');
assert.ok(world.snow.marks.some(t=>t.kind==='web' && !Number.isInteger(t.y)));
assert.ok(world.snow.marks.some(t=>t.kind==='bird' && Number.isInteger(t.y)));
const renderer=new WaterbirdRenderer(winter);
const camera=new THREE.PerspectiveCamera();
camera.position.copy(eye);
renderer.update(birds,camera);
const slot=renderer.slots.find(s=>s.bird===duck);
assert.ok(slot.mesh.position.y>duck.y,'Łapy na powierzchni zaspy');
for (const {mesh,bird} of renderer.slots) {
    if (bird.onIce && !world.snow.visibleDepthAt(bird.x,bird.y,bird.z))
        assert.equal(mesh.position.y,bird.y,'Na gołym lodzie model nie zawisa w powietrzu');
}
renderer.dispose();
cover=.34;
tick();
assert.equal(duck.state,'takeoff','Odlot przy odwilży');
const count=world.snow.marks.filter(t=>t.kind==='web').length;
for(let i=0;i<40;i++) tick();
assert.equal(duck.state,'fly');
assert.equal(world.snow.marks.filter(t=>t.kind==='web').length,count);
console.log('OK. Tropy dorosłych i młodych, krok przy 10/30/60/120 Hz, skoki, celowanie, brzeg, lot, lód i odwilż.');
