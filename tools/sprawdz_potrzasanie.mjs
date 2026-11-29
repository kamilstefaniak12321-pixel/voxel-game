// Prawdziwe bloki korony, sezonowy zbiór, gest i zapis pod wspólną podstawą drzewa.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/rendering/TextureAtlas.js')) return { format:'module', shortCircuit:true,
            source:`export const blockAtlasTexture=null,atlasAverageTexture=null,getTileMask=()=>null;
            export const atlasReady=Promise.resolve({tileSize:16,mipmaps:false}),atlasAveragesReady=Promise.resolve();
            export const getTileColors=()=>[],getAtlasAverage=()=>null,getAtlasUV=()=>({uMin:0,uMax:1,vMin:0,vMax:1});
            export const ATLAS_COLUMNS=16,ATLAS_ROWS=16,ATLAS_TILES={water:{x:0,y:0}};`
        };
        return next(url, url.endsWith('.js') ? { ...context, format:'module' } : context);
    }
});

const { TreeShaking, TREE_HIT_SECONDS } = await import('../src/game/TreeShaking.js');
const { buildTree } = await import('../src/world/trees/TreeShapes.js');
const { getBlockId, getBlockTypeById, getBlockDefinition, isSolidId } = await import('../src/blocks/BlockRegistry.js');
const { shownPlantId } = await import('../src/blocks/plantSeasons.js');
const key = (x,y,z) => [x,y,z].join(',');
const actor = {x:14.5,z:0.5,yaw:0};
function fixture(species='jablon') {
    const blocks = new Map(), loot = [], bits = [], events = [], picked = [];
    const world = {
        version:0, days:12,
        getBlockId(x,y,z) { return y <= 0 ? getBlockId('grass') : blocks.get(key(x,y,z)) ?? 0; },
        setBlock(x,y,z,type) {
            const id = getBlockId(type), k = key(x,y,z);
            if (this.getBlockId(x,y,z) === id) return false;
            blocks.set(k,id); this.version++; return true;
        },
        shownBlockId(x,y,z) { return shownPlantId(this.getBlockId(x,y,z),x,y,z,this.days); }
    };
    const tree = buildTree(species, 471, 0.5);
    for (const [x,y,z,type] of tree.blocks) world.setBlock(16+x,1+y,z,type);
    const game = { world, mode:'adventure', player:{pos:actor,yaw:0}, selectedBlock:null,
        drops:{spawnForaged(type,count,position){ assert.equal(isSolidId(world.getBlockId(Math.floor(position.x),Math.floor(position.y),Math.floor(position.z))),false);loot.push({type,count,position}); }},
        treeParticles:{enabled:true,amount:1,leaf:cell=>bits.push(cell)}, net:{treeShaken:event=>events.push(event)},
        orchard:{level:()=>0,harvested:(x,y,z)=>picked.push([x,y,z])} };
    return {game,world,loot,bits,events,picked,blocks,tree,action:new TreeShaking(game)};
}

const f=fixture('birch');
assert.equal(f.action.interact({hit:true,block:{x:16,y:1,z:0}}),true);
assert.equal(f.events.length,1);
assert.equal(f.action.interact({hit:true,block:{x:16,y:1,z:0}}),true);
assert.equal(f.events.length,1,'holding between swings produces no extra strike');
f.action.update(TREE_HIT_SECONDS);
assert.ok(f.action.interact({hit:true,block:{x:16,y:2,z:0}}));
const loaded = new TreeShaking(f.game,JSON.parse(JSON.stringify(f.action.getState())));
assert.ok(loaded.strike(16,3,0,actor));
assert.equal(f.loot.filter(d=>d.type==='stick').length,1,'stick by third hit, including reload');
assert.equal(Object.keys(loaded.getState()).length,1,'same tree across trunk heights');
for(let i=0;i<12;i++) loaded.strike(16,1+i%3,0,actor);
assert.ok(f.loot.length>=1 && f.loot.length<=2);
assert.ok(f.bits.length>=2 && f.events.every(e=>e.x===f.events[0].x && e.y===f.events[0].y && e.z===f.events[0].z));
const final=loaded.getState(), exhausted = new TreeShaking(f.game, final);
const before = f.loot.length;
for(let i=0;i<3;i++) exhausted.strike(16,2,0,actor);
assert.equal(f.loot.length,before);
f.game.selectedBlock='stick';
assert.equal(loaded.interact({hit:true,block:{x:16,y:1,z:0}}),false);
f.game.selectedBlock=null; f.game.mode='creative';
assert.equal(loaded.interact({hit:true,block:{x:16,y:1,z:0}}),false);

// Nowa sadzonka w miejscu ściętego drzewa dostanie własny zapas.
exhausted.felled([{x:16,y:1,z:0}], 'birch');
assert.deepEqual(exhausted.getState(),{});
for (const species of ['baobab','mugo']) {
    const exempt = fixture(species);
    assert.equal(exempt.action.interact({hit:true,block:{x:16,y:1,z:0}}),false,
        'Gatunek ' + species + ' dalej można wykopać jak wcześniej');
}

const orchard=fixture();
const apples=()=>[...orchard.blocks].filter(([,id])=>getBlockDefinition(getBlockTypeById(id))?.harvest?.item==='jablon_jablko');
assert.ok(apples().length, 'fixture has real fruit');
const total=apples().length;
orchard.world.days=25;
orchard.action.strike(16,1,0,actor);
assert.equal(apples().length,total,'hidden winter apples remain on their actual cells');
orchard.world.days=12;
for(let i=0;i<total+1;i++) orchard.action.strike(16,1,0,actor);
assert.ok(orchard.picked.length>0);
assert.equal(total-apples().length,orchard.picked.length);
assert.equal(orchard.loot.filter(d=>d.type==='jablon_jablko').length,orchard.picked.length);
assert.equal(new Set(orchard.picked.map(p=>p.join(','))).size,orchard.picked.length,'one harvest per actual cell');
for(const [x,y,z] of orchard.picked) assert.equal(getBlockTypeById(orchard.world.getBlockId(x,y,z)),'jablon_leaves_jablka_growing');
orchard.world.setBlock(-4,1,0,'oak_log');
assert.equal(orchard.action.strike(-4,1,0,actor),null,'a placed bare log gives no sticks');
orchard.world.setBlock(-4,2,0,'oak_log');
for (const z of [-1,0,1]) orchard.world.setBlock(-3,2,z,'birch_leaves');
assert.equal(orchard.action.strike(-4,1,0,actor),null,'building beside leaves of another species gives no sticks');
orchard.world.setBlock(-4,1,0,'rotten_log_x');
assert.equal(orchard.action.strike(-4,1,0,actor),null);
orchard.game.net={isClient:true,shakeTree:pos=>{orchard.sent=pos;}};
const prior=orchard.loot.length;
assert.ok(orchard.action.interact({hit:true,block:{x:16,y:1,z:0}}));
assert.deepEqual(orchard.sent,{x:16,y:1,z:0});
assert.equal(orchard.loot.length,prior);
assert.equal(orchard.action.strike(16,1,0,actor),null);
console.log('OK: potrząsanie drzewem, patyk do trzeciego ciosu, zapis, sezon i rzeczywisty plon.');
