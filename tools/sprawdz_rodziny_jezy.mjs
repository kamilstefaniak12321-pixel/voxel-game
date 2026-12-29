// Rodzina na płaskim brzegu. Rzeczywista animacja i celownik, bez WebGL.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js',import.meta.url).href : specifier,context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/rendering/TextureAtlas.js')) return {
            format:'module', shortCircuit:true, source:`
                export const blockAtlasTexture=null, atlasAverageTexture=null;
                export const atlasReady=Promise.resolve({tileSize:16,mipmaps:false}), atlasAveragesReady=Promise.resolve();
                export const getTileColors=()=>[], getAtlasAverage=()=>null;
                export const getAtlasUV=()=>({uMin:0,uMax:1,vMin:0,vMax:1});
                export const ATLAS_COLUMNS=16, ATLAS_ROWS=16, ATLAS_TILES={water:{x:0,y:0}};`
        };
        return next(url,url.endsWith('.js') && /\/(src|assets|lib)\//.test(url)
            ? {...context,format:'module'} : context);
    }
});

const THREE = await import('three');
const {getBlockId,AIR_ID} = await import('../src/blocks/BlockRegistry.js');
const {Hedgehogs} = await import('../src/game/Hedgehogs.js');
const {SEASON_DAYS} = await import('../src/sky/Seasons.js');
const {compatibleHedgehog,stepHedgehog} = await import('../src/world/animals/HedgehogFamily.js');
const stone = getBlockId('stone'), water = getBlockId('water');
const world = {
    getBlockId(x,y,z) {
        if (x>=3 && y===9) return water;
        if (z<-2 && y>=8) return AIR_ID;
        return y<10 ? stone : AIR_ID;
    },
    getLight:()=>({sky:15,red:0,green:0,blue:0})
};
const game = {world, player:{pos:new THREE.Vector3(-12,10,0)}, time:{days:.9},
    scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera()};
const pop = new Hedgehogs(game);
const mother = pop.add({x:0,y:10,z:0});
const f = {id:1,kind:'hedgehog',parent:mother,mate:null,count:2,seed:.3,young:[],stage:'pair',growth:0};
mother.family = f;
const dt = 1/30;
const gap = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
function tick(n=1) {
    for (let i=0; i<n; i++) {
        pop.update(dt,()=>{
            stepHedgehog(f,pop,dt);
            pop.kin = [f.partner,...f.young].filter(Boolean);
        });
        for (const a of [mother,...pop.kin]) {
            a.random = () => .22;
            assert(a.x<3 && a.z>=-2 && a.y===10);
        }
    }
}
tick(100);
assert(f.together && compatibleHedgehog(mother,f.partner));
assert(!compatibleHedgehog(mother,mother));
assert.equal(f.young.length,0);
f.stage='nest';
tick(120);
assert(mother.atHome);
f.stage='care';
tick(30);
assert.equal(f.young.length,2);
const [first,second] = f.young;
assert.equal(pop.renderer.views.size,4);
assert.equal(new Set([mother,...pop.kin].map(a=>a.id)).size,4);
assert.equal(pop.renderer.views.get(first.id).root.scale.x,.45);
assert(first.awake && second.awake && first.canEat('blueberry'));
first.feed();
tick(15);
assert.equal(first.state,'eat');
tick(90);

// Matka zawraca po zwiniętego malca, nawet gdy odchodził w inną stronę.
first.x=-2.9;
first.hit();
const before=gap(mother,first);
tick(110);
assert.equal(first.state,'curl');
assert(gap(mother,first)<before-.6);
assert(!first.canEat('blueberry'));
tick(100);
assert.notEqual(first.state,'curl');
tick(230);
assert(f.young.every(pup=>gap(pup,mother)<2.2));

// Młode zajmuje mniejszy obszar pod celownikiem niż dorosły jeż.
first.x=-4; first.z=1;
game.camera.position.set(-4,10.15,3);
assert.equal(pop.hit(game.camera,null)?.hedgehog,first);
game.camera.position.y=10.36;
assert.equal(pop.hit(game.camera,null),null);
f.growth=.7;
tick();
assert.equal(pop.renderer.views.get(first.id).root.scale.x,.45+.55*.7);
f.stage='grown';
tick();
assert(first.scale===1 && first.familyGoal===null);
tick(300);
assert(first.stride>0 && first.awake);

game.time.days=3*SEASON_DAYS+.9;
tick(500);
assert([mother,...pop.kin].every(a=>a.hibernating && a.atHome && !a.awake));
game.time.days=.5;
tick();
assert([mother,...pop.kin].every(a=>!a.hibernating && !a.awake));
game.time.days=.9;
tick();
assert([mother,...pop.kin].every(a=>a.awake));
pop.kin=[];
pop.update(dt);
assert.equal(pop.renderer.views.size,1);
pop.dispose();
assert.equal(game.scene.children.length,0);

// Dwoje dorosłych żyjących w sąsiednich krzewach nie potrzebuje trzeciego jeża.
const couple = new Hedgehogs({...game,scene:null});
const parent = couple.add({x:0,y:10,z:0}), mate = couple.add({x:-2,y:10,z:0});
const pair = {id:2,parent,mate,stage:'pair',seed:.6,young:[],growth:0,count:1};
for(let i=0; i<120; i++) couple.update(dt,()=>stepHedgehog(pair,couple,dt));
assert(pair.together && !pair.partner);
pair.stage='care';
pair.growth=.5;
couple.update(dt,()=>stepHedgehog(pair,couple,dt));
assert.equal(pair.young.length,1);
assert(Math.abs(pair.young[0].scale-.725)<1e-8);
console.log('OK — pary jeży, krzew, dorastanie, opieka, zwijanie, zima, model i celownik.');
