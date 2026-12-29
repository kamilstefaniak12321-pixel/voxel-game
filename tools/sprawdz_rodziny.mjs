// Cykl życia w prawdziwym korycie, wyładowanie okolicy i zapis świata.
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


const { createGenerator } = await import('../src/world/terrain/generators.js');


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
const { RiverMammals } = await import('../src/world/animals/RiverMammals.js');

const eye={x:541,y:100,z:84,vx:0,vy:0,vz:0};
function shore(o) {
    const w=wetland(o.x,o.z);
    w.generateChunk=(x,z)=>w.getChunk(x,z);
    w.unsavedChunks=new Set();
    w.light={blockChanged(){}};
    w.applyLightChanges=w.markDirtyAround=w.fluids.blockChanged=()=>{};
    return w;
}
const { AnimalFamilies } = await import('../src/world/animals/AnimalFamilies.js');
const { AnimalFriends } = await import('../src/world/animals/AnimalFriends.js');
const { Waterbirds } = await import('../src/world/animals/Waterbirds.js');
const { MarinePopulation } = await import('../src/world/animals/MarinePopulation.js');
const { FreshwaterPopulation } = await import('../src/world/animals/FreshwaterPopulation.js');
function fauna(w,info={}) {
    const g={world:w,worldInfo:info,hedgehogs:{list:[]},waterbirds:new Waterbirds(w),mammals:new RiverMammals(w,info),
        marine:new MarinePopulation(w),freshwater:new FreshwaterPopulation(w),feeding:{friends:new AnimalFriends(info.animalFriends)}};
    g.families=new AnimalFamilies(g,info.animalFamilies);
    return g;
}
function tick(g,obs,n,dt=1/30,low=false) {
    for(let i=0;i<n;i++) {
        const {families:f,marine:m,freshwater:p,waterbirds:b,mammals:r}=g;
        g.feeding.friends.update(dt,g,obs,low);
        f.advance(dt);
        m.update(dt,obs,low);
        p.update(dt,obs,low);
        for (const pop of [m,p,p.frogs]) f.update(pop,dt,obs,low);
        b.update(dt,obs,low,r.list);
        f.update(b,dt,obs,low);
        r.update(dt,obs,low,true,b.list);
        f.update(r,dt,obs,low);
    }
}

const { cleanFamilies, familyHint, brood } = await import('../src/world/animals/FamilyRecords.js');
const { ANIMAL_FOODS } = await import('../src/world/animals/AnimalFoods.js');
const { WorldSaver } = await import('../src/storage/WorldSaver.js');
for (const kind of Object.keys(ANIMAL_FOODS)) {
    const f=brood({first:{kind,school:'1,2',member:0},id:12},42);
    assert.ok(f.duration.care>=120 && f.duration.care<=300 && f.count>=1 && f.count<=3);
}
const g=fauna(shore(eye));
tick(g,eye,5*30);
assert.ok(g.families.families.length);
assert.ok(g.families.families.every(f=>f.stage==='pair' && !f.young.length));
// Przeskok czasu przed spotkaniem nie zastępuje zalotów.
g.families.advance(20);
assert.ok(g.families.families.every(f=>f.stage==='pair'));
tick(g,eye,20*30);
assert.ok(g.families.families.some(f=>f.stage==='nest'));
tick(g,eye,46*30);
const families=g.families.families;
assert.ok(families.some(f=>f.kind==='frog' && f.young.some(a=>a.tadpole)));
assert.ok(families.some(f=>f.kind==='trout' && f.mate && f.young.length));
assert.ok(families.some(f=>f.kind==='otter' && f.young.length));
const found=families.find(f=>f.kind==='duck' && f.young.length>=2);
assert.ok(found);
const members=families.flatMap(f=>[f.parent,f.mate,f.partner,...f.young]).filter(Boolean);
assert.equal(new Set(members).size,members.length);
const chick=found.young[0];
assert.ok(chick.scale<.8 && familyHint(chick).includes('%'));
assert.ok(g.waterbirds.kin.includes(chick));
for(let i=0;i<3;i++) g.feeding.friends.remember(chick);
assert.ok(chick.tamed && !found.young[1].tamed && !found.parent.tamed);
const firstScale=chick.scale, firstAge=found.growth;
let disk;
const saver=new WorldSaver({saveWorldAndChunks:async info=>{disk=JSON.parse(JSON.stringify(info));}},
    g.worldInfo,{takeUnsavedChunks:()=>[],markUnsaved(){}},{getState:()=>({})});
saver.families=g.families;
saver.feeding=g.feeding.friends;
assert.ok(await saver.save());
assert.ok(!saver.hasUnsavedChanges());
assert.deepEqual(cleanFamilies(disk.animalFamilies),disk.animalFamilies);
const record=disk.animalFamilies.entries.find(e=>e.id===found.id);
assert.ok(!('young' in record) && !('parent' in record));
assert.deepEqual(cleanFamilies({entries:[record,record,null,{...record,id:14,elapsed:Infinity},
    {...record,id:15,first:{kind:'duck',kinKey:'3:2'}},{...record,id:16,stage:'alien'}]}).entries,[record]);

const back=fauna(shore(eye),disk);
tick(back,eye,4*60,1/60);
const same=back.families.families.find(f=>f.id===found.id);
assert.ok(same.parent && same.growth>firstAge && same.growth<firstAge+.05);
const young=same.young.find(c=>c.kinKey===chick.kinKey);
assert.ok(young.tamed && young.scale>firstScale);
assert.ok(!same.young[1].tamed && !same.parent.tamed);
assert.equal(same.young.length,found.young.length);
back.families.advance(320);
tick(back,eye,12);
assert.equal(same.stage,'grown');
assert.equal(same.growth,1);
assert.ok(young.tamed && young.scale>.85);
assert.ok(!familyHint(young).includes('%'));

// Zbyt duża odległość zwalnia aktorów, a nie historię oswojonego pisklęcia.
tick(back,{...eye,x:eye.x+125},60);
assert.equal(same.parent,null);
assert.ok(!back.waterbirds.kin.includes(young));
tick(back,eye,90);
assert.ok(same.young.some(a=>a.kinKey===chick.kinKey && a.tamed));
tick(back,eye,45,1/30,true);
for (const h of back.families.habitats) assert.ok(h.active.length<=1 && h.pop.kin.length<=4);
console.log('OK — 19 gatunków, zaloty, rodziny na rzece, czas snu, dorastanie, pamięć, samodzielność i limity.');
