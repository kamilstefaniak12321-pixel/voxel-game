// Karmienie z wybranego stosu, indywidualne zaufanie i zapis świata.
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

const { AnimalFeeding } = await import('../src/game/AnimalFeeding.js');
const { AnimalFriends, cleanFriends } = await import('../src/world/animals/AnimalFriends.js');
const { ANIMAL_FOODS, TRUST_MEALS } = await import('../src/world/animals/AnimalFoods.js');
const { getItemLabel, itemExists } = await import('../src/items/ItemRegistry.js');
const { getFood } = await import('../src/items/foods.js');
const { Inventory } = await import('../src/game/Inventory.js');
const { Hedgehog } = await import('../src/world/animals/Hedgehog.js');
const { WorldSaver } = await import('../src/storage/WorldSaver.js');
const { sensePlayer, FLEE } = await import('../src/world/animals/AnimalAwareness.js');
const { getBlockId } = await import('../src/blocks/BlockRegistry.js');

const empty = () => ({list:[],restore(){}});
const inventory = Inventory.load({},'adventure');
inventory.selected = 2;
const game = {
    inventory, mode:'adventure', get selectedBlock(){ return inventory.selectedItem?.type; },
    hedgehogs:empty(), freshwater:{...empty(),frogs:empty()}, marine:empty(), mammals:empty(), waterbirds:empty(),
    swingArm(){ this.swings++; }, swings:0, achieve(id){ assert.equal(id,'hedgehogFed'); this.fed++; }, fed:0
};
const observer = {x:3,y:1,z:0};
const feeding = new AnimalFeeding(game);
let current;
feeding.target.hit = () => current ? {animal:current} : null;
const offer = (type,count=1) => inventory.set(2,type ? {type,count} : null);
const click = () => feeding.interact();
const home = {x:.5,z:.5,top:0,dx:1,dz:0,seed:.25};
const land = {getBlockId:(x,y,z)=>getBlockId(y===0?'stone':'air')};
const hedgehog = () => new Hedgehog(land,{id:5,home:{x:0,y:1,z:0},random:()=>.2});
function animal(kind) {
    if (kind === 'hedgehog') {
        const a = hedgehog();
        a.state = 'idle';
        return a;
    }
    const a = {x:0,y:1,z:0,kind,seed:.4};
    if (kind === 'frog') return {...a,home:{x:0,y:1,z:0,dx:1,dz:0,cells:2,waterY:0}};
    if (['duck','hen','heron','swan','otter','beaver'].includes(kind)) return {...a,home,rank:0};
    return {...a,group:{key: '2,-8'},member:1};
}
assert.equal(TRUST_MEALS,3);
assert.equal(click(),false);
const editions = Object.entries(ANIMAL_FOODS);
assert.equal(editions.length,20);
for (const [kind,[name,favorite,...others]] of editions) {
    for (const item of [favorite,...others]) assert(itemExists(item) && getFood(item),item);
    const a = current = animal(kind);
    game.marine.list = [a];
    offer('stone');
    assert.equal(click(),false);
    offer(null);
    assert(click() && feeding.hint.includes(name) && feeding.hint.includes(getItemLabel(favorite).toLowerCase()));
    offer('zucchini' === favorite ? 'peas' : 'zucchini');
    assert(click() && !a.meals && inventory.selectedItem.count===1);
    offer(favorite,3);
    inventory.set(0,{type:favorite,count:8});
    a.reaction = FLEE;
    assert(click() && !a.meals && inventory.selectedItem.count===3);
    a.reaction = 0;
    for (let n=1;n<=3;n++) {
        assert(click());
        assert.equal(a.meals,n,kind);
        assert.equal(a.tamed,n===3);
        assert(feeding.hint.includes(n===3 ? 'ufa' : n+'/3'));
        assert(click()); // drugi klik w trakcie tej samej porcji
        assert.equal(inventory.selectedItem?.count ?? 0,3-n);
        assert.equal(inventory.data.slots[0].count,8);
        const copy = new AnimalFriends(JSON.parse(JSON.stringify(feeding.getState())));
        const again = animal(kind);
        copy.recognize(again);
        assert.equal(again.meals,n);
        assert.equal(again.tamed,n===3);
        if (a.group) {
            const sibling = {...animal(kind),member:0};
            copy.recognize(sibling);
            assert.equal(sibling.meals,0);
        }
        feeding.update(2.5,observer,false);
        if (kind === 'hedgehog') a.update(2.5,{timeOfDay:.9,players:[]});
    }
}
assert.equal(game.fed,3);
assert.equal(game.swings,editions.length*3);
assert.equal(feeding.getState().length,editions.length);
const pet = hedgehog();
feeding.friends.recognize(pet);
for (let i=0;i<5;i++) pet.update(.1,{timeOfDay:.9,players:[{...observer,speed:0,food:false}]});
assert.equal(pet.state,'approach');
current = animal('duck');
game.mode = 'creative';
offer('pea_pod');
assert(click() && current.tamed && inventory.selectedItem.count===1);
const saved = {guests:{}};
let disk;
const saver = new WorldSaver({saveWorldAndChunks:async info=>{disk=structuredClone(info);}},
    saved,{takeUnsavedChunks:()=>[],markUnsaved(){}},{getState:()=>({})});
saver.feeding = feeding;
assert(await saver.save());
assert(!saver.hasUnsavedChanges());
current = {...animal('trout'),member:2};
offer('blackberry');
assert(click() && inventory.selectedItem.count===1);
assert(saver.hasUnsavedChanges());
assert.equal(disk.animalFriends.length,editions.length);
assert(await saver.save());
assert.equal(disk.animalFriends.length,editions.length+1);
const fresh = new AnimalFeeding(game,disk.animalFriends);
fresh.target.hit = () => null;
const first = animal('trout'), second = {...animal('trout'),member:2};
game.marine.list = [first,second];
current = null;
fresh.update(.05,observer,false);
assert(first.tamed && second.meals===1 && !second.tamed);
sensePlayer(first,observer,.1,3);
assert(first.seeking);
sensePlayer(first,{...observer,visible:()=>false,revision:1},.1,3);
assert(!first.seeking);
assert.deepEqual(cleanFriends([null,{}, {kind:'constructor',meals:1}, {kind:'frog',home:{},meals:3},
    {kind:'duck',home:{...home,dx:Infinity},rank:0,seed:.4,meals:2},
    {kind:'otter',home,rank:0,seed:.4,meals:4}]),[]);
console.log('OK — wszystkie przysmaki, osobne karmienia, dwa tryby gry, zaufanie, zapis i ponowne spotkanie.');
