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
const { Waterbirds } = await import('../src/world/animals/Waterbirds.js');
const { RiverMammals } = await import('../src/world/animals/RiverMammals.js');
const { WaterbirdRenderer, RiverMammalRenderer } = await import('../src/rendering/WaterbirdRenderer.js');
const { getBlockId, WATER_SOURCE_ID:water } = await import('../src/blocks/BlockRegistry.js');
const { WATER_SURFACE } = await import('../src/config.js');
const { compatibleShore, stepShore } = await import('../src/world/animals/ShoreFamily.js');
const { ledge, floats } = await import('../src/world/animals/BirdForaging.js');
const top=8, y=top+WATER_SURFACE, mud=getBlockId('mud');
const far={x:-20,y,z:0};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function river() {
    const blocks=new Map(), chunk={modified:false};
    return {
        seed:42, biomeAt:()=>'river', getChunk:()=>chunk, getWaterFlow:()=>null,
        getBlockId(x,h,z) {
            return blocks.get([x,h,z].join()) ?? (h>top ? 0 : x<0 || h<7 ? mud : water);
        },
        setBlock(x,h,z,type) {
            chunk.modified=true;
            blocks.set([x,h,z].join(),getBlockId(type));
            return true;
        }
    };
}

function setup(kind,solo=false) {
    const world=river();
    const mammal=kind==='beaver' || kind==='otter';
    const pop=mammal ? new RiverMammals(world) : new Waterbirds(world);
    if (kind==='beaver') {
        assert.ok(pop.settle({x:0,z:0,top,dx:1,dz:0,side:1,done:0},pop.home(0,0,top,1,0)));
    } else if (kind==='otter') {
        assert.ok(pop.otters(pop.home(0,0,top,1,0)));
    } else {
        const seed=kind==='heron' ? .26 : kind==='swan' ? .8 : .55;
        assert.ok(pop.settle({x:.5,z:.5,top,y,dx:1,dz:0,seed},far,false));
    }
    const a=pop.list.find(a=>a.kind===kind);
    if (solo) pop.list=[a];
    const b=pop.list.find(b=>compatibleShore(a,b));
    if (!solo && ['otter','duck','swan'].includes(kind)) assert.ok(b);
    const f={id:1,kind:kind==='hen' ? 'duck' : kind,parent:a,mate:b,young:[],
        count:kind==='duck' ? 3 : 2,stage:'pair',time:0,elapsed:0,growth:0,seed:.45};
    a.family=f;
    if (b) b.family=f;
    const run=(seconds,observer=far)=>{
        for (let i=0;i<seconds*30;i++) {
            f.time+=1/30;
            f.elapsed+=1/30;
            pop.update(1/30,observer);
            stepShore(f,pop,1/30,observer);
            pop.kin=f.partner ? [f.partner,...f.young] : [...f.young];
            assert.ok(pop.list.includes(a),kind+' rodzic');
            if (b) assert.ok(pop.list.includes(b));
            for (const k of pop.kin) {
                if (!k.visible) continue;
                assert.ok([k.x,k.y,k.z,k.pitch,k.yaw,k.roll,k.scale].every(Number.isFinite));
                if (kind==='heron') assert.ok(ledge(world,Math.floor(k.x),Math.floor(k.z),k.home));
                else assert.ok(floats(world,k.x,k.z,k.home,kind==='swan'));
            }
        }
    };
    return {f,a,run,pop,world,mammal};
}

for (const kind of ['duck','swan','heron','beaver','otter','hen']) {
    const {f,a,run,pop,world,mammal}=setup(kind,kind==='hen');
    run(8);
    assert.ok(f.together,kind+' zaloty');
    assert.equal(f.young.length,0);
    if (kind==='hen') assert.equal(f.partner.kind,'duck');
    f.stage='nest';
    run(17);
    assert.equal(f.young.length,0);
    f.stage='care';
    run(14);
    assert.equal(f.young.length,f.count);
    const small=f.young[0];
    const original=small.scale;
    assert.ok(f.young.every(k=>k.visible && k.scale<.6));
    const game={scene:new THREE.Scene(),world,sky:{state:{daylight:1}}};
    world.getLight=()=>({sky:15,red:0,green:0,blue:0});
    const renderer=mammal ? new RiverMammalRenderer(game) : new WaterbirdRenderer(game);
    const camera=new THREE.PerspectiveCamera();
    renderer.update(pop,camera);
    assert.equal(game.scene.children.length,pop.list.length+pop.kin.length);
    const slot=renderer.slots.find(s=>s.bird===small);
    assert.equal(slot.lighting.uYouth.value,1);
    assert.equal(slot.mesh.scale.x,small.scale);
    assert.equal(slot.mesh.geometry.attributes.juvenileColor.count,slot.mesh.geometry.attributes.color.count);
    for(const bone of slot.lighting.uBirdJoints.value)assert.ok(bone.elements.every(Number.isFinite));
    const colors=slot.mesh.geometry.attributes;
    assert.notDeepEqual(colors.color.array,colors.juvenileColor.array);
    // Podczas karmienia nie odziedzicz zaufania rodzica.
    a.tamed=true;
    assert.ok(!small.tamed);
    small.eating=1;
    run(.32);
    assert.ok((mammal ? small.work : small.feed)>.1);
    small.eating=0;
    const start={x:small.x,z:small.z};
    f.growth=.5;
    run(6);
    assert.ok(distance(small,start)>.025,kind+' ruch młodego');
    assert.ok(small.scale>original && small.scale<.87);
    const caregiver=f.partner ?? f.mate;
    const close={x:a.x+.9,y,z:a.z+.7,sprint:true};
    run(3,close);
    assert.ok(!a.flight && !caregiver.flight && !f.together);
    run(15);
    assert.ok(f.young.every(k=>Math.min(distance(k,a),distance(k,caregiver))<5),kind+' opieka');
    if (kind==='beaver') assert.ok(a.site.done>=1,'Opieka nie wstrzymała dostaw');
    f.growth=1;
    f.stage='grown';
    run(4);
    assert.equal(small.scale,small.adultScale);
    assert.ok(['swim','wade'].includes(small.state));
    assert.ok(!a.raising);
    renderer.update(pop,camera);
    assert.equal(slot.lighting.uYouth.value,0);
    renderer.dispose();
}
{
    const {f,run,a}=setup('duck',true);
    f.stage='care';
    f.growth=.45;
    run(.4);
    assert.equal(f.partner.kind,'hen');
    assert.ok(f.young.every(k=>k.visible && k.scale>.5));
    assert.equal(compatibleShore(a,a),false);
    assert.equal(compatibleShore(a,{...a}),false);
    assert.equal(compatibleShore(a,{...a,kind:'hen',home:{...a.home,x:32}}),false);
}
{
    const {f,run,world,pop}=setup('heron');
    const dry=world.getBlockId;
    world.getBlockId=(x,h,z)=>z!==0 && x<0 && h===top ? water : dry(x,h,z);
    f.stage='care';
    run(2);
    assert.ok(!f.young.some(b=>b.visible));
    world.getBlockId=dry;
    run(2);
    assert.ok(pop.kin.every(b=>b.visible) && f.young.length===f.count);
}
{
    const {f,a,world,pop}=setup('otter');
    a.x=3.45; a.z=.5;
    f.mate.x=2.5; f.mate.z=1.5;
    world.setBlock(2,top+1,0,'mud');
    stepShore(f,pop,1/30,far);
    assert.ok(f.together && f.meeting,'Para spotyka się za rogiem przeszkody');
    f.mate.z=2.5;
    for (let x=0;x<8;x++) world.setBlock(x,top+1,1,'mud');
    f.time++;
    stepShore(f,pop,1/30,far);
    assert.ok(!f.together && !f.meeting,'Pełna ściana rozdziela parę');
}
console.log('OK — zaloty, pisklęta i młode ssaki, ochrona przed alarmem, dorastanie oraz opieka podczas budowy.');
