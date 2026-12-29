// Rzeczywiste koryto, zmiany bloków i ruch ssaków bez GPU.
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
const { RiverMammals } = await import('../src/world/animals/RiverMammals.js');
const { Waterbirds } = await import('../src/world/animals/Waterbirds.js');
const { RiverMammalRenderer } = await import('../src/rendering/WaterbirdRenderer.js');
const eye={x:541,y:100,z:84,vx:0,vy:0,vz:0}, lake={...eye,x:293,y:103,z:-250};
function shore(o) {
    const w=wetland(o.x,o.z);
    w.generateChunk=(x,z)=>w.getChunk(x,z);
    w.unsavedChunks=new Set();
    w.light={blockChanged(){}};
    w.applyLightChanges=w.markDirtyAround=w.fluids.blockChanged=()=>{};
    return w;
}
const { packChunkBlocks }=await import('../src/storage/WorldStorage.js');
const { WATER_SOURCE_ID }=await import('../src/blocks/BlockRegistry.js');
const { planSite, validSite }=await import('../src/world/animals/Beavers.js');
const builder=pop=>pop.list.find(a=>a.kind==='beaver');
function advance(pop,o,seconds,hz=30,low=false,canBuild=true) {
    for(let i=0;i<hz*seconds;i++) pop.update(1/hz,o,low,canBuild);
}

for(const o of [eye,lake]) {
    const w=shore(o);
    const simulate=hz=>{
        const pop=new RiverMammals(w);
        advance(pop,o,2,hz);
        return pop.list.map(a=>[a.kind,a.state,a.x,a.y,a.z,a.phase]);
    };
    assert.deepEqual(simulate(60),simulate(30));
    assert.deepEqual(simulate(120),simulate(30));
    let info={},pop=new RiverMammals(w,info);
    const deliveries=[];
    w.onBlockSet=(x,y,z,id,prev)=>{
        const b=builder(pop);
        assert.equal(b.state,'build');
        assert.ok(b.carry>.9 && b.work>.8);
        assert.ok(Math.hypot(x+.5-b.x,z+.5-b.z)<1.17);
        assert.equal(prev,y>b.home.top ? 0 : WATER_SOURCE_ID);
        deliveries.push({x,y,z,id});
    };
    advance(pop,o,12,30,false,false);
    assert.ok(builder(pop));
    assert.equal(deliveries.length,0,'Gość nie buduje');
    pop.busy=()=>true;
    advance(pop,o,12);
    assert.equal(deliveries.length,0,'Bóbr czeka na odpłynięcie tratwy');
    pop.busy=null;
    advance(pop,o,19);
    assert.ok(deliveries.length>=2);
    const b=builder(pop), h=b.home;
    assert.equal(w.biomeAt(Math.floor(h.x),Math.floor(h.z)),o===eye?'river':'lake');
    assert.ok(pop.list.some(a=>a.kind==='otter'));
    assert.equal(info.beaverSites[0].done,deliveries.length);
    assert.ok(w.unsavedChunks.size>0);
    const saved=JSON.parse(JSON.stringify(info));
    assert.ok(validSite(saved.beaverSites[0]));
    assert.ok(!validSite({...saved.beaverSites[0],dx:2}));
    assert.ok(!validSite({...saved.beaverSites[0],done:Infinity}));
    const snapshot=JSON.stringify(info);

    for(const chunk of w.takeUnsavedChunks()) {
        const c=new Chunk(chunk.cx,chunk.cz);
        assert.ok(c.loadBlocks(packChunkBlocks(chunk.blocks)));
        c.modified=true;
        w.generator.fillFlow(c);
        w.chunks.set(w.chunkKey(c.cx,c.cz),c);
    }
    pop=new RiverMammals(w,saved);
    advance(pop,o,235);
    const after=builder(pop);
    assert.deepEqual(after.home,h);
    assert.equal(after.site.done,after.steps.length);
    assert.equal(deliveries.length,after.steps.length);
    assert.equal(snapshot,JSON.stringify(info));
    assert.equal(saved.beaverSites.length,1);
    assert.deepEqual(planSite(w,after.site),after.steps);
    assert.equal(after.steps.filter(p=>p.type.startsWith('beaver_crest')).length,4);
    assert.equal(after.steps.filter(p=>p.type==='beaver_slope').length,4);
    assert.equal(after.steps.filter(p=>p.type==='beaver_roof').length,1);
    for(const {x,y,z,id} of deliveries) assert.equal(w.getBlockId(x,y,z),id);
    const {x,z,dx,dz,top}=after.site;
    for(const u of [4,5]) assert.equal(w.getBlockId(x+u*dx,top,z+u*dz),WATER_SOURCE_ID);

    const game={scene:new THREE.Scene(),world:w,sky:{state:{daylight:1}}};
    w.getLight=()=>({sky:15,red:0,green:0,blue:0});
    const renderer=new RiverMammalRenderer(game);
    const camera=new THREE.PerspectiveCamera();
    camera.position.copy(o);
    renderer.update(pop,camera);
    assert.equal(renderer.geometries.size,2);
    for(const {lighting,mesh} of renderer.slots) {
        assert.ok(mesh.visible && mesh.geometry.index.count>0);
        for(const m of lighting.uBirdJoints.value) assert.ok(m.elements.every(Number.isFinite));
    }
    renderer.dispose();
    assert.equal(game.scene.children.length,0);
    w.onBlockSet=null;
    assert.ok(w.setBlock(x,top,z,null));
    assert.equal(planSite(w,after.site),null);
    pop=new RiverMammals(w,saved);
    advance(pop,o,12);
    assert.equal(w.getBlockId(x,top,z),0,'Rozebranej tamy nie odbudowujemy');
    advance(pop,o,1,30,true);
    assert.ok(pop.list.length<=3);
    w.chunks.clear();
    advance(pop,o,1);
    assert.equal(pop.list.length,0);
}

// Zmiana terenu w czasie dostawy. Bóbr nie może zabrać nowego bloku
// ani kontynuować budowy w pozostałej części zajętego planu.
{
    const w=shore(lake), pop=new RiverMammals(w);
    advance(pop,lake,12);
    const b=builder(pop), p=b.steps.at(-1), done=b.site.done;
    assert.ok(w.setBlock(p.x,p.y,p.z,'stone'));
    advance(pop,lake,21);
    assert.equal(w.getBlockId(p.x,p.y,p.z),getBlockId('stone'));
    assert.equal(pop.sites[0].done,done);
    assert.equal(builder(pop),undefined);
}
// Na tym odcinku rzeki łabędź i bóbr spotykają się w przesmyku
// przy tamie. Budowa musi się zakończyć bez przenikania modeli.
{
    const w=shore(eye), pop=new RiverMammals(w), birds=new Waterbirds(w);
    pop.busy=p=>birds.list.some(a=>Math.abs(p.y-a.y)<3 && (p.x+.5-a.x)**2+(p.z+.5-a.z)**2<1.2**2);
    let encounters=0;
    for(let i=0;i<30*300;i++) {
        birds.update(1/30,eye,false,pop.list);
        pop.update(1/30,eye,false,true,birds.list);
        const b=builder(pop);
        if(!b) continue;
        for(const a of birds.list) {
            if(a.kind==='heron' || Math.abs(a.y-b.y)>.48) continue;
            const d=Math.hypot(a.x-b.x,a.z-b.z);
            if(d<1.5) encounters++;
            assert.ok(d>.8);
        }
    }
    assert.ok(encounters>0);
    assert.equal(builder(pop).site.done,builder(pop).steps.length);
}
console.log('OK — bobry, wydry, budowa na płyciznach, zapis, przeszkody, gość i renderer');
