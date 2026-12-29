// Rodziny obu środowisk wodnych i rysowanie skrzeku oraz kijanek bez GPU.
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
const { FreshwaterPopulation, FRESH_SPECIES } = await import('../src/world/animals/FreshwaterPopulation.js');
const { Frogs } = await import('../src/world/animals/Frogs.js');
const { swimStep } = await import('../src/world/animals/Swimming.js');
const { riverStep } = await import('../src/world/animals/RiverSwimming.js');
const { compatiblePond, stepPond } = await import('../src/world/animals/PondFamily.js');
const { getBlockId, WATER_SOURCE_ID: water } = await import('../src/blocks/BlockRegistry.js');
const rock = getBlockId('stone');
const observer = {x:-8,y:13,z:8,still:2};
const dt=1/30;
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const world = {
    seed:42, biomeAt:()=> 'lake', getWaterFlow:()=>[.32,-.1],
    getBlockId:(x,y,z)=>y<5 || x>8 ? rock : y<=10 ? water : 0
};
function family(pop,count) {
    const parent=pop.list[0], mate=pop.list.find(a=>compatiblePond(parent,a));
    const f={kind:parent.kind,parent,mate,young:[],count,stage:'pair',time:0,growth:0,elapsed:0,seed:.55};
    parent.family=f;
    if (mate) mate.family=f;
    return f;
}
for (const kind of Object.keys({...SPECIES,...FRESH_SPECIES})) {
    const sea=!!SPECIES[kind], bottom=kind==='crayfish';
    const pop = sea ? new MarinePopulation(world) : new FreshwaterPopulation(world);
    pop.populate({x:0,y:bottom ? 5 : 6.5,z:0,kind,bed:sea ? undefined : 5,surface:10.875,
        key:'1,1',bottom,seed:42,count:0},20,42);
    const f=family(pop,3);
    const p=f.parent;
    assert.ok(!compatiblePond(p,p));
    assert.ok(!compatiblePond(p,{...p,kind:'frog'}));
    assert.ok(!compatiblePond(p,{...p,group:{...p.group}}));
    function tick(obs=observer) {
        pop.time+=dt;
        if (sea) swimStep(pop.list,dt,pop.time,obs,pop.canSwim);
        else riverStep(pop.list,dt,pop.time,obs,pop.canSwim,world);
        f.time+=dt;
        f.elapsed+=dt;
        stepPond(f,pop,dt,obs);
        for (const a of f.pondKin) {
            assert.ok(fitsWater(world,a,a.x,a.y,a.z),kind+' w wodzie');
            assert.ok([a.x,a.y,a.z,a.phase,a.scale,a.speed,a.yaw,a.activity].every(Number.isFinite));
            if (bottom) assert.equal(a.y,5);
        }
    }
    let paired=0;
    for (let i=0;i<600;i++) {
        tick();
        if (f.together) paired++;
    }
    assert.ok(paired>200,kind+' spotkanie '+paired);
    assert.ok(f.mate || f.partner);
    assert.equal(f.young.length,0);
    f.stage='nest';
    for (let i=0;i<120;i++) tick();
    if (kind==='clownfish') assert.ok(f.roe);
    f.stage='care';
    for (let i=0;i<30;i++) tick();
    assert.equal(f.young.length,3,kind);
    const c=f.young[0], start=c.scale;
    assert.ok(c.scale<.5);
    let far=0;
    for (let i=0;i<1200;i++) {
        f.growth=i/1200;
        tick();
        far=Math.max(far,d(c,p));
    }
    assert.ok(c.scale>2*start,kind+' rośnie');
    assert.ok(!f.roe);
    if (!['jelly','turtle'].includes(kind)) {
        assert.ok(far<9,kind+' odległość '+far);
        assert.ok(c.kinGoal);
    } else assert.ok(!c.kinGoal);
    c.tamed=true;
    tick({...observer,x:c.x+1,y:c.y,z:c.z+1});
    assert.ok(c.seeking,kind);
    f.stage='grown';
    f.growth=1;
    tick();
    assert.ok(!p.kinGoal && !c.kinGoal,kind+' samodzielność');
}

// Para po dwóch stronach ściany nie rozpocznie tarła.
const wall={...world,getBlockId:(x,y,z)=>x===0 ? rock : world.getBlockId(x,y,z)};
const river=new FreshwaterPopulation(wall);
river.populate({x:-2,y:6,z:0,key:'-2,0',kind:'pike',bed:5,count:0,surface:10.875},1,44);
const pair=family(river,2);
pair.parent.x=-.8;
pair.mate={...pair.parent,x:1.75};
stepPond(pair,river,dt,observer);
assert.equal(pair.together,false);
// Po wczytaniu świata można od razu trafić na dorastający narybek.
pair.mate=null;
pair.stage='care';
pair.growth=.5;
stepPond(pair,river,dt,observer);
assert.equal(pair.young.length,2);
assert.ok(pair.young.every(c=>c.x<0));

const bank={...world,getBlockId:(x,y,z)=>x<=0 && y<=10 ? rock : world.getBlockId(x,y,z)};
const frogs=new Frogs(bank);
frogs.offer(1,10,0);
frogs.update(dt,observer);
const f=family(frogs,3);
function advance(n) {
    for (let i=0;i<n;i++) {
        frogs.update(dt,observer);
        f.time+=dt;
        f.elapsed+=dt;
        stepPond(f,frogs,dt,observer);
        frogs.kin=[f.partner,...f.young];
    }
}
advance(100);
assert.ok(f.together && f.partner);
f.stage='nest';
advance(100);
assert.ok(f.roe && f.parent.state==='swim' && f.partner.state==='swim');
const renderer=new MarineRenderer(new THREE.Scene());
const camera=new THREE.PerspectiveCamera(88,1,.1,100);
camera.position.set(1,12,-7);
camera.lookAt(1,11,0);
const empty={time:1,accumulator:0,list:[]};
const render=()=>renderer.update(empty,camera,{celestial:{sunDirection:new THREE.Vector3(0,1,0)},state:{daylight:1}},false,{...empty,frogs});
render();
assert.equal(renderer.batches.get('roe').count,1);
f.stage='care';
advance(20);
assert.equal(f.young.length,3);
assert.ok(f.young.every(c=>c.tadpole && c.y<10.875));
render();
assert.equal(renderer.batches.get('roe').count,0);
const mesh=renderer.batches.get('frog');
assert.ok(mesh.instanceMatrix.count>=MARINE_LIMIT+12);
assert.equal(mesh.count,5);
assert.ok(mesh.geometry.attributes.swimState.array.every(Number.isFinite));
assert.equal(mesh.geometry.attributes.swimState.getW(0),1);
assert.equal(mesh.geometry.attributes.swimState.getW(2),0);
f.growth=.93;
advance(320);
assert.ok(f.young.every(c=>!c.tadpole && c.state==='idle'));
renderer.dispose();

// Jedyny wolny blok w trzcinach. Każda żaba ma własny tor,
// nawet gdy żaden inny fragment brzegu nie nadaje się do skoków.
const narrow=new Frogs({...bank,getBlockId:(x,y,z)=>z!==0 ? rock : bank.getBlockId(x,y,z)});
narrow.offer(1,10,0);
narrow.update(dt,observer);
const clutch=family(narrow,3);
clutch.stage='care';
for (let i=0;i<180;i++) {
    narrow.update(dt,observer);
    stepPond(clutch,narrow,dt,observer);
    assert.ok(clutch.young.every(a=>a.z>0 && a.z<1 && a.y<10.875 && a.x>1));
}
assert.equal(clutch.young.length,3);
assert.equal(new Set(clutch.young.map(a=>[a.x,a.y,a.z].join(','))).size,3);
console.log('OK — rodziny w ławicach i na dnie, kijanki, wzrost i samodzielność.');
