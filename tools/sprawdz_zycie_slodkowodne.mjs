// Załaduj modele w Node bez GPU i bitmap. Sprawdzamy rzeczywiste koryto, jezioro i nurt.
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
const { MarinePopulation } = await import('../src/world/animals/MarinePopulation.js');
const { MarineRenderer } = await import('../src/rendering/MarineRenderer.js');
const { createGenerator } = await import('../src/world/terrain/generators.js');
const { isSolidId } = await import('../src/blocks/BlockRegistry.js');
const { Chunk } = await import('../src/world/Chunk.js');
const { CHUNK_SIZE } = await import('../src/config.js');

const { FreshwaterPopulation } = await import('../src/world/animals/FreshwaterPopulation.js');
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

const river = {x:541,y:98,z:84,vx:0,vy:0,vz:0};
const lake = {...river,x:268,y:100,z:-288};
function simulate(w, observer, rate=30, low=false) {
    const pop = new FreshwaterPopulation(w);
    for(let i=0;i<rate*4;i++) pop.update(1/rate,observer,low);
    return pop;
}

const w = wetland(river.x,river.z);
const p = simulate(w,river);
const snapshot = p=>[...p.list,...p.frogs.list].map(a=>[a.kind,a.x,a.y,a.z,a.phase]);
for(const fps of [60,120]) assert.deepEqual(snapshot(simulate(w,river,fps)),snapshot(p));
assert.ok(p.list.length > 10 && p.list.length <= 61 && p.frogs.list.length > 0);
assert.ok(simulate(w,river,60,true).list.length<=26);
assert.equal(w.biomeAt(river.x,river.z),'river');
assert.ok(p.list.some(a=>a.kind==='trout' && Math.hypot(a.flowX,a.flowZ)>.3));
const l = wetland(lake.x,lake.z);
assert.equal(l.biomeAt(lake.x,lake.z),'lake');
const q = simulate(l,lake);
assert.ok(q.list.some(a=>a.kind==='perch'));
assert.ok(q.list.some(a=>a.kind==='roach' && a.flowX===0 && a.flowZ===0));
assert.deepEqual(new Set([...p.list,...q.list].map(a=>a.kind)),new Set(['trout','perch','pike','roach','crayfish']));

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(88,1.6,.01,100);
const renderer = new MarineRenderer(scene), marine = new MarinePopulation(w);
const sky = {celestial:{sunDirection:new THREE.Vector3(0,1,0)},state:{daylight:1}};
for (const [pop,eye] of [[p,river],[q,lake]]) {
    camera.position.set(eye.x,eye.y,eye.z);
    for(let yaw=0; yaw<Math.PI*2; yaw+=.6) {
        camera.rotation.y=yaw;
        renderer.update(marine,camera,sky,false,pop);
        for (const mesh of scene.children) {
            assert.equal(mesh.count>0,mesh.visible);
            assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
            assert.ok(mesh.geometry.attributes.swimState.array.every(Number.isFinite));
            assert.ok(mesh.geometry.attributes.motion.array.every(Number.isFinite));
        }
    }
}
assert.equal(renderer.batches.size,6);
renderer.dispose();
assert.equal(scene.children.length,0);

const frog = p.frogs.list[0], splashes = [];
p.frogs.onSplash = (...args) => splashes.push(args);
const visitor = {...river,x:frog.x,z:frog.z,y:frog.y+1};
for(let i=0;i<150;i++){
    p.update(1/30,visitor);
    for(const a of p.list) {
        assert.ok(p.canSwim(a,a.x,a.y,a.z));
        if(a.kind==='crayfish') assert.ok(isSolidId(w.getBlockId(Math.floor(a.x),a.y-1,Math.floor(a.z))));
        if(a.kind==='pike') assert.equal(a.group.count,1);
    }
}
assert.equal(frog.state,'swim');
assert.equal(splashes.length,1);
assert.equal(splashes[0][1],frog.surface);
const cray = p.list.find(a=>a.kind==='crayfish');
const chunk = w.getChunk(Math.floor(cray.x/CHUNK_SIZE),Math.floor(cray.z/CHUNK_SIZE));
chunk.setId(Math.floor(cray.x)-chunk.cx*CHUNK_SIZE,cray.y-1,Math.floor(cray.z)-chunk.cz*CHUNK_SIZE,0);
p.update(1/30,visitor);
assert.ok(!p.list.includes(cray),'brak zawieszonych raków po przekopaniu dna');
w.chunks.clear();
p.update(1/30,river);
assert.equal(p.list.length+p.frogs.list.length+p.groups.size,0);
for(const biome of ['sea','beach',null]){
    l.biomeAt=()=>biome;
    const dry=simulate(l,lake);
    assert.equal(dry.list.length+dry.frogs.list.length,0);
}
console.log('OK — 6 gatunków w prawdziwej rzece i jeziorze, skok żaby, zmiany dna, renderowanie, limity i 30/60/120 Hz.');
