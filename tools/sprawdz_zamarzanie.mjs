// Zamarzanie od brzegów, przejścia przez zero i zgodność CPU z mapą GPU.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/rendering/TextureAtlas.js')) {
            return { format: 'module', shortCircuit: true, source: `
                import { Color } from 'three';
                export const blockAtlasTexture = null, atlasAverageTexture = null, atlasImage = null;
                export const atlasReady = Promise.resolve({ tileSize: 16, mipmaps: false }), atlasAveragesReady = Promise.resolve();
                export const getTileColors = () => [], getAtlasAverage = () => new Color(.4, .5, .6), getTileMask = () => null, loadPackImage = async () => null;
                export const getAtlasUV = () => ({ uMin: 0, uMax: 1, vMin: 0, vMax: 1 });
                export const ATLAS_COLUMNS = 16, ATLAS_ROWS = 16, ATLAS_TILES = { water: { x: 0, y: 0 } }, ATLAS_TILE_SIZE = 16, atlasTileSize = 16, atlasUploadedAt = 0, ATLAS_UV_INSET = 0, PLANT_ATLAS_ROW = 0;` };
        }
        return next(url, url.endsWith('.js') && /\/(src|assets|lib)\//.test(url) ? { ...context, format: 'module' } : context);
    }
});

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

const { SurfaceIce, ICE_SIZE, ICE_SOLID, hasSolidIce, freezeThreshold } = await import('../src/world/SurfaceIce.js');
const { IceMap, iceUniforms } = await import('../src/rendering/IceMap.js');
const { Weather } = await import('../src/weather/Weather.js');
const { BIOME_INDEX:B } = await import('../src/world/terrain/Biomes.js');
const { Chunk } = await import('../src/world/Chunk.js');
const { CHUNK_SIZE:S } = await import('../src/config.js');
const { WATER_SOURCE_ID: water, getBlockId, fallingWaterId } = await import('../src/blocks/BlockRegistry.js');
const { createGenerator } = await import('../src/world/terrain/generators.js');
const N=S*S, stone=getBlockId('stone');
function patch(cx,cz,generate) {
    const world={chunks:new Map(),getChunk(x,z){return this.chunks.get(x+','+z);}};
    for(let dz=-1;dz<=1;dz++) for(let dx=-1;dx<=1;dx++) {
        const c=new Chunk(cx+dx,cz+dz);
        generate(c);
        c.skySources.fill(15);
        world.chunks.set(c.cx+','+c.cz,c);
    }
    const ice=world.ice=new SurfaceIce(world);
    ice.invalidate(cx,cz);
    return world;
}
const thermal = t => ({map:{thermalAt:()=>t},seaLevel:48,lapse:0});
function update(world,weather,time=1,x=0,z=0) {
    do { world.ice.update(time,1,weather,x,z,80); } while(world.ice.pending.size);
}

// Koryto przecina granicę chunków i południk X=0. Lód na wysokości
// powyżej 255 wymaga obu bajtów współrzędnej Y na karcie graficznej.
const y=270;
const world=patch(0,0,c=>{
    c.biomes=new Uint8Array(N);
    c.flow=new Int8Array(N*2);
    for(let k=0;k<N;k++) {
        const x=k%S, z=Math.floor(k/S), wx=c.cx*S+x, wz=c.cz*S+z;
        const land=wx < -6 || wx>6;
        c.biomes[k]=land ? B.meadow : wz>=14 ? B.sea : wz<0 ? B.river : B.lake;
        c.setId(x,y,z,land?stone:water);
        if (!land && wz<0) c.flow[k*2+1]=96;
    }
});
const ice=world.ice, gpu=new IceMap(ice);
const cover=(x,z)=>ice.cover(x,y,z);
const original=world.getChunk(0,0).blocks.slice();
assert.ok(freezeThreshold(1,1,.6)<freezeThreshold(5,1,.6));
assert.ok(freezeThreshold(5,1,.6)<freezeThreshold(5,1,2.4));
assert.ok(freezeThreshold(3,1,.6)<freezeThreshold(3,8,.6));
update(world,thermal(2));
gpu.update();
assert.equal(iceUniforms.uIceActive.value,0);
update(world,thermal(-1.7));
assert.ok(cover(-6,4)>cover(-4,4) && cover(6,4)>cover(4,4));
assert.equal(cover(0,4),0);
update(world,thermal(-3.2));
assert.ok(cover(-1,4)>0 && cover(0,4)>0,'Brak szwu między chunkami');
assert.ok(cover(0,4)<cover(6,4));
assert.equal(cover(7,4),0);
assert.equal(cover(0,-5),0);
assert.equal(cover(1,15),0);
assert.equal(ice.cover(5,y+1,4),0);
assert.equal(ice.cover(5,y-256,4),0);
assert.equal(ice.cover(5-ICE_SIZE,y,4),0);
update(world,thermal(-7));
assert.ok(hasSolidIce(world,-6,y,4) && hasSolidIce(world,0,y,4));
assert.equal(cover(0,-5),0,'Bystry środek pozostaje otwarty');
assert.ok(cover(6,-5)>=ICE_SOLID,'Zaciszny zakręt zamarza');
assert.equal(cover(2,14),0,'Morze pozostaje otwarte');
gpu.update();
assert.equal(iceUniforms.uIceActive.value,1);
const bytes=iceUniforms.uIceMap.value.image.data;
for(const x of [-6,-1,0,1,6]) {
    const index=4*(4*ICE_SIZE+(x+ICE_SIZE)%ICE_SIZE);
    assert.equal(bytes[index]/255,cover(x,4));
    assert.equal(bytes[index+1]+256*bytes[index+2],y);
}
const version=gpu.texture.version;
update(world,thermal(-7));gpu.update();
assert.equal(gpu.texture.version,version,'Stała temperatura nie wymusza przesyłania tekstury');
update(world,thermal(2));gpu.update();
assert.equal(ice.count,0);
assert.deepEqual(world.getChunk(0,0).blocks,original);
assert.equal(iceUniforms.uIceActive.value,0);
gpu.dispose();
assert.equal(iceUniforms.uIceMap.value,null);

// Płaskie, rozległe jezioro. Drugi i czwarty chunk od brzegu mają
// tę samą głębokość i temperaturę, ale zamarzają w różnym czasie.
{
    const w=patch(1,0,c=>{
        c.biomes=new Uint8Array(N);
        for(let k=0;k<N;k++) {
            const x=k%S, z=Math.floor(k/S), shore=c.cx===0 && x<4;
            c.biomes[k]=shore ? B.meadow : B.lake;
            c.setId(x,y,z,shore ? stone : water);
        }
    });
    update(w,thermal(-7.3),1,24,8);
    assert.equal(w.ice.cover(5,y,8),1);
    assert.ok(w.ice.cover(24,y,8)>w.ice.cover(44,y,8));
    assert.ok(w.ice.cover(44,y,8)<ICE_SOLID);
    update(w,thermal(-12),2,24,8);
    assert.equal(w.ice.cover(44,y,8),1);
}

// Edycja brzegu, próg wodospadu i brak światła pod dachem.
const c=world.getChunk(0,0);
update(world,thermal(-9));
assert.ok(cover(5,3));
c.setId(5,y,3,stone);
ice.blockChanged(5,y,3,stone,water);
assert.equal(cover(5,3),0);
c.setId(3,y,4,fallingWaterId(2));
c.skySources[c.index(0,y+1,9)]=0;
update(world,thermal(-9));
assert.equal(cover(3,4),0);
assert.equal(cover(2,4),0);
assert.equal(cover(0,9),0);
assert.equal(cover(0,8),1);
ice.unload(c);
assert.equal(cover(0,8),0);
assert.equal(cover(-1,8),1);

// Po chwilowym ociepleniu woda nadal przechowuje chłód. Przerwanie
// i wznowienie świata nie zeruje historii zamarzania.
const climate = new Weather(42);
function advance(t,temp) {
    climate.field.tempOverride=temp;
    climate.reset();
    climate.update(t,.016,0,0,48);
}
advance(10,4);
advance(10.02,-8);
assert.ok(climate.map.thermalAt(0,0)>0);
advance(10.42,-8);
assert.ok(climate.map.thermalAt(0,0)<-2);
advance(10.44,6);
assert.ok(climate.map.thermalAt(0,0)<-1);
const restored=new Weather(42);
restored.restoreSnow(JSON.parse(JSON.stringify(climate.saveSnow())));
restored.update(10.44,.016,0,0,48);
assert.ok(Math.abs(climate.map.thermalAt(0,0)-restored.map.thermalAt(0,0))<.003);
advance(10.95,6);
assert.ok(climate.map.thermalAt(0,0)>0);
climate.dispose();restored.dispose();

// Dwa naturalne akweny wygenerowane tym samym ziarnem co w grze.
const gen=createGenerator('realistic-coast',42,true);
for(const [x,z,biome] of [[541,84,B.river],[268,-288,B.lake]]) {
    const cx=Math.floor(x/S),cz=Math.floor(z/S);
    const w=patch(cx,cz,c=>gen.generateChunk(c));
    const k=(z-cz*S)*S+(x-cx*S);
    assert.equal(w.getChunk(cx,cz).biomes[k],biome);
    let last=0;
    for(const temp of [3,-1.7,-3.3,-10]) {
        update(w,thermal(temp),1,x,z);
        assert.ok(w.ice.count>=last);
        last=w.ice.count;
    }
    assert.ok(last>50);
    update(w,thermal(5),2,x,z);
    assert.equal(w.ice.count,0);
}
console.log('OK. Rzeki, jeziora, morze, nurt, lód pod dachem, odwilż, edycje, szwy, zapis i tekstura.');
