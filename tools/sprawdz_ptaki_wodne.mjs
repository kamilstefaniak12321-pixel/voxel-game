// Załaduj modele w Node bez GPU i bitmap. Używamy terenu gry i sprawdzamy żerowanie oraz odlot.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/rendering/TextureAtlas.js')) return {
            format: 'module', shortCircuit: true, source: `
                import { Color } from 'three';
                export const blockAtlasTexture=null,atlasAverageTexture=null;
                export const atlasReady=Promise.resolve({tileSize:16,mipmaps:false}),atlasAveragesReady=Promise.resolve();
                export const getTileColors=()=>[],getAtlasAverage=()=>new Color(.4,.5,.6);
                export const getAtlasUV=()=>({uMin:0,uMax:1,vMin:0,vMax:1});
                export const ATLAS_COLUMNS=16,ATLAS_ROWS=16,ATLAS_TILES={water:{x:0,y:0}};`
        };
        return next(url, url.endsWith('.js') && /\/(src|assets|lib)\//.test(url)
            ? { ...context, format: 'module' } : context);
    }
});

const THREE = await import('three');
const { createGenerator } = await import('../src/world/terrain/generators.js');

const { getBlockId } = await import('../src/blocks/BlockRegistry.js');
const { Chunk } = await import('../src/world/Chunk.js');
const { CHUNK_SIZE } = await import('../src/config.js');
const { World } = await import('../src/world/World.js');
function wetland(x,z){
    const generator = createGenerator('realistic-coast',42,true);
    const w=Object.assign(Object.create(World.prototype),{generator,seed:42,chunks:new Map()});
    const cx=Math.floor(x/CHUNK_SIZE),cz=Math.floor(z/CHUNK_SIZE);
    for(let i=cx-2;i<=cx+2;i++) for(let j=cz-2;j<=cz+2;j++){
        const c=new Chunk(i,j);
        generator.generateChunk(c);
        w.chunks.set(w.chunkKey(i,j),c);
    }
    w.fluids={read:(x,y,z)=>w.getBlockId(x,y,z)};
    return w;
}
const { Waterbirds } = await import('../src/world/animals/Waterbirds.js');
const { WaterbirdRenderer } = await import('../src/rendering/WaterbirdRenderer.js');
const { floats, ledge } = await import('../src/world/animals/BirdForaging.js');
const eye={x:541,y:100,z:84,vx:0,vy:0,vz:0}, lake={...eye,x:293,y:103,z:-250};
function simulate(w,observer,rate=30,low=false) {
    const pop=new Waterbirds(w);
    for(let i=0;i<rate*6;i++)pop.update(1/rate,observer,low);
    return pop;
}

const w=wetland(eye.x,eye.z), l=wetland(lake.x,lake.z);
const snapshot = p=>p.list.map(a=>[a.kind,a.state,a.x,a.y,a.z,a.phase,a.feed]);
const birds=simulate(w,eye);
for (const rate of [60,120]) assert.deepEqual(snapshot(simulate(w,eye,rate)),snapshot(birds));
const low=simulate(w,eye,60,true);
assert.ok(low.list.length>0 && low.list.length<=5);
for(const [pop,observer] of [[birds,eye],[simulate(l,lake),lake]]) {
    const kinds=new Set(pop.list.map(a=>a.kind));
    assert.deepEqual(kinds,new Set(['duck','hen','swan','heron']));
    let splashes=0;
    const meals=new Set();
    pop.onSplash=(x,y,z,power)=>{
        assert.ok(Number.isFinite(x+y+z+power) && power>0 && power<=1);
        splashes++;
    };
    for(let i=0;i<560;i++){
        pop.update(1/30,observer);
        assert.ok(pop.list.length<=10);
        for(const a of pop.list) {
            assert.ok(Number.isFinite(a.x+a.y+a.z+a.yaw+a.phase+a.walk+a.feed));
            if(a.kind==='heron') {
                assert.ok(ledge(pop.world,Math.floor(a.x),Math.floor(a.z),a.home));
                assert.equal(a.y,a.home.top+1);
            } else {
                assert.ok(floats(pop.world,a.x,a.z,a.home,a.kind==='swan'));
                assert.ok(Math.abs(a.y-a.surface)<.05);
            }
            if(a.feed>.91) {
                meals.add(a.kind);
                assert.ok(Math.hypot(a.x-a.home.x,a.z-a.home.z)<5);
            }
        }
    }
    assert.deepEqual(meals,kinds,'Każdy gatunek żeruje przy brzegu');
    assert.ok(splashes>0);
}

for(const kind of ['duck','swan','heron']){
    const p=simulate(w,eye);
    const a=p.list.find(b=>b.kind===kind);
    const player={...eye,x:a.x-2*a.home.dx,z:a.z-2*a.home.dz,y:a.surface+1.5};
    const states=new Set();
    for(let i=0;i<110;i++){
        p.update(1/30,player);
        states.add(a.state);
    }
    for (const phase of ['alert','takeoff','fly']) assert.ok(states.has(phase),kind+' '+phase);
    assert.ok(a.y>a.surface+1.5 && Math.hypot(a.x-player.x,a.z-player.z)>9);
    assert.ok(p.resting.includes(a.home));
    for(let i=0;i<220;i++) p.update(1/30,player);
    assert.ok(!p.list.some(b=>b.home===a.home && b.state!=='fly'),'spłoszona rodzina nie odradza się od razu');
}

// Ściana rozdziela obserwatora i ptaka. Po rozebraniu ptak zauważa gracza.
{
    const p=simulate(w,eye);
    const a=p.list.find(b=>b.kind==='heron');
    const old=w.getBlockId;
    const blocked={...eye,x:a.x+3*a.home.dx,z:a.z+3*a.home.dz,y:a.y+1};
    const wx=Math.floor(a.x+2*a.home.dx),wz=Math.floor(a.z+2*a.home.dz);
    w.getBlockId=function(x,y,z) {
        if(y>=a.y && (a.home.dx ? x===wx : z===wz))return getBlockId('stone');
        return old.call(w,x,y,z);
    };
    for(let i=0;i<17;i++)p.update(1/30,blocked);
    assert.ok(['wade','feed'].includes(a.state));
    delete w.getBlockId;
    for(let i=0;i<60;i++)p.update(1/30,blocked);
    assert.equal(a.state,'fly');
}

const game={scene:new THREE.Scene(),world:w,sky:{state:{daylight:1}}};
w.getLight=()=>({sky:15,red:0,green:0,blue:0});
const renderer=new WaterbirdRenderer(game);
const camera=new THREE.PerspectiveCamera();
camera.position.set(eye.x,eye.y,eye.z);
renderer.shaderPrototypes();
renderer.update(birds,camera);
assert.equal(game.scene.children.length,birds.list.length);
assert.equal(renderer.geometries.size,4);
for(const {lighting,mesh} of renderer.slots) {
    assert.ok(mesh.visible && mesh.geometry.index.count>0);
    for(const bone of lighting.uBirdJoints.value)assert.ok(bone.elements.every(Number.isFinite));
}
birds.update(1/30,eye,true);
assert.ok(birds.list.length<=5);
w.chunks.clear();
birds.update(1/30,eye);
assert.equal(birds.list.length,0);
renderer.update(birds,camera);
assert.ok(game.scene.children.every(m=>!m.visible));
renderer.dispose();
assert.equal(game.scene.children.length+renderer.geometries.size,0);

for (const biome of ['sea','beach',null]){
    l.biomeAt=()=>biome;
    assert.equal(simulate(l,lake).list.length,0);
}
console.log('OK — żerowanie w rzece i jeziorze, czujność, odlot, przeszkody, 30/60/120 Hz, limity i zwolnienie zasobów.');
