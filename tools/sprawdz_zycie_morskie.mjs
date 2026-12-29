// Załaduj modele w Node bez GPU i bitmap. Osobno sprawdzamy pływanie na rafie z generatora.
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
const { MarinePopulation, SPECIES, MARINE_LIMIT, fitsWater } = await import('../src/world/animals/MarinePopulation.js');
const { MarineRenderer } = await import('../src/rendering/MarineRenderer.js');
const { createGenerator } = await import('../src/world/terrain/generators.js');
const { BIOME_KEYS } = await import('../src/world/terrain/Biomes.js');
const { getBlockId } = await import('../src/blocks/BlockRegistry.js');
const { Chunk } = await import('../src/world/Chunk.js');
const { CHUNK_SIZE } = await import('../src/config.js');

const water = getBlockId('water'), rock = getBlockId('stone');
const observer = {x:-1584, y:92, z:2716, vx:0, vy:0, vz:0};
const sea = {
    seed:42, generator:{seaLevel:96}, biomeAt:()=> 'sea',
    getBlockId(x,y,z) { return y <= 82 ? rock : y <= 96 ? water : 0; }
};
function simulate(rate, source = sea, low = false) {
    const p = new MarinePopulation(source);
    for(let i=0; i<rate*4; ++i) p.update(1/rate,observer,low);
    return p;
}

const p = simulate(30);
assert.ok(p.list.length > 50 && p.list.length <= MARINE_LIMIT);
assert.ok(simulate(60,sea,true).list.length <= 51);
const positions = p => p.list.map(a=>[a.kind,a.x,a.y,a.z,a.phase]);
for(const fps of [60,120]) assert.deepEqual(positions(simulate(fps)),positions(p),'ten sam ruch na różnym sprzęcie');
assert.notDeepEqual(positions(simulate(30,{...sea,seed:43})),positions(p));

for (const biome of ['lake','river','beach',null]) {
    const dry = simulate(30,{...sea,biomeAt:()=>biome});
    assert.equal(dry.list.length,0);
}
assert.equal(simulate(30,{...sea,getBlockId:()=>0}).list.length,0);
assert.equal(simulate(30,{...sea,getBlockId:(_,y)=> y===96 ? water : rock}).list.length,0);

const turtle = p.list.find(a=>a.kind==='turtle');
assert.ok(turtle);
const roof = {...sea,getBlockId:(x,y,z)=> y===97 ? rock : sea.getBlockId(x,y,z)};
assert.ok(fitsWater(sea,turtle,0,96.45,0));
assert.ok(!fitsWater(roof,turtle,0,96.45,0));
assert.ok(!fitsWater(sea,turtle,0,97,0));
assert.ok(!fitsWater({...sea,getBlockId:()=>getBlockId('coral_branch')},turtle,0,90,0));
assert.ok(fitsWater({...sea,getBlockId:()=>getBlockId('kelp_stem')},turtle,0,90,0));
p.update(1/30,{...observer,y:150});
for(let i=0; i<20; ++i) p.update(1/30,{...observer,y:150});
assert.equal(p.list.length,0);
assert.equal(p.groups.size,0);

const generator = createGenerator('realistic-coast',42,true);
const loaded = new Map(), S=CHUNK_SIZE;
for(let z=165;z<=173;z++)for(let x=-103;x<=-95;x++){
    const c=new Chunk(x,z);
    generator.generateChunk(c);
    loaded.set(x*65536+z,c);
}
const at=(x,z)=>loaded.get(Math.floor(x/S)*65536+Math.floor(z/S));
const reef = {
    seed:42, generator,
    biomeAt(x,z){return BIOME_KEYS[at(x,z)?.biomes[(z & 15)*S+(x & 15)]];},
    getBlockId(x,y,z){return at(x,z)?.getId(x & 15,y,z & 15) ?? 0;}
};
// Bezpośredni odczyt kolumny z chunka musi dawać te same grupy co
// getBlockId, również przy ujemnych współrzędnych i na granicy zasięgu.
{
    const reference = new MarinePopulation(reef);
    let columns = 0, biomes = 0;
    const direct = new MarinePopulation({
        ...reef,
        biomeAt(x, z) { biomes++; return reef.biomeAt(x, z); },
        getChunk(cx, cz) { columns++; return loaded.get(cx * 65536 + cz); }
    });
    for (const low of [false, true]) {
        for (const [dx, y] of [[0, 92], [-0.5, 96], [12, 72], [-16, 50], [0, 152], [0, 92]]) {
            const pos = { ...observer, x: observer.x + dx, y };
            reference.scan(pos, low);
            direct.scan(pos, low);
            assert.deepEqual(direct.groups, reference.groups);
            assert.deepEqual(direct.list, reference.list);
        }
    }
    assert.ok(columns > 0 && columns <= biomes);
    biomes = 0;
    assert.equal(direct.habitat(0, 0, 12, 0, observer, 29), null);
    assert.equal(biomes, 0, 'Odległe siedlisko nie odczytuje nawet biomu');
}
const actual = simulate(30, reef);
assert.deepEqual(new Set(actual.list.map(a=>a.kind)),new Set(Object.keys(SPECIES)));
let breathing = false, diving = false;
for(let i=0;i<1800;i++){
    actual.update(1/30,observer);
    assert.ok(actual.list.length <= MARINE_LIMIT);
    for(const a of actual.list){
        assert.ok(Number.isFinite(a.phase+a.pitch+a.yaw+a.roll+a.x+a.y+a.z));
        assert.ok(actual.canSwim(a,a.x,a.y,a.z));
        if(a.kind==='turtle' && a.rest > 0.6) breathing=true;
        if(breathing && a.kind==='turtle' && a.rest === 0 && a.y < 95.5) diving=true;
    }
}
assert.ok(breathing && diving);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(82,1.6,0.01,100);
const renderer = new MarineRenderer(scene);
camera.position.set(observer.x,observer.y,observer.z);
const sky = {celestial:{sunDirection:new THREE.Vector3(0,1,0)},state:{daylight:1}};
for(let angle=0;angle<Math.PI*2;angle+=0.7){
    camera.rotation.y=angle;
    renderer.update(actual,camera,sky,false);
    assert.ok(scene.children.length <= 7 && scene.children.some(m=>m.visible));
    for(const mesh of scene.children) {
        assert.ok(mesh.isInstancedMesh);
        assert.equal(mesh.count>0,mesh.visible);
        assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
        assert.ok(mesh.geometry.attributes.motion.array.every(Number.isFinite));
    }
}
assert.ok(renderer.batches.has('turtle') && renderer.batches.has('jelly'));
assert.equal(renderer.batches.get('jelly').material.depthWrite,false);
loaded.clear();
actual.update(1/30,observer);
assert.equal(actual.list.length,0);
renderer.update(actual,camera,sky,false);
assert.ok(scene.children.every(m=>!m.visible));
renderer.dispose();
assert.equal(scene.children.length,0);
console.log('OK: 7 gatunków na rafie, 30/60/120 Hz, zanurzenie, oddech, limity, widoczność i zwalnianie zasobów.');
