// Wspólny cykl kalendarza, pogody, wzrostu i zwierząt, również po skoku czasu.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/rendering/TextureAtlas.js')) return {
            format: 'module', shortCircuit: true, source: `
                export const blockAtlasTexture=null,atlasAverageTexture=null;
                export const atlasReady=Promise.resolve({tileSize:16,mipmaps:false}),atlasAveragesReady=Promise.resolve();
                export const getTileColors=()=>[],getAtlasAverage=()=>null,getTileMask=()=>null;
                export const getAtlasUV=(name)=>({uMin:0,uMax:1,vMin:0,vMax:1,name});
                export const ATLAS_COLUMNS=16,ATLAS_ROWS=16,ATLAS_TILE_SIZE=16,ATLAS_TILES={water:{x:0,y:0}};`
        };
        return next(url, url.endsWith('.js') && /\/(src|lib\/three|assets\/models)\//.test(url)
            ? { ...context, format: 'module' } : context);
    }
});

const { seasonBlend, seasonAt, SEASONS, SEASON_DAYS, YEAR_DAYS } = await import('../src/sky/Seasons.js');
const { WeatherField } = await import('../src/weather/WeatherField.js');
const { AnimalObserver } = await import('../src/game/AnimalObserver.js');
const { AnimalFamilies, courtshipShare } = await import('../src/world/animals/AnimalFamilies.js');
const { PLANT_PACKS } = await import('../src/blocks/plantPacks.js');
const { plantGrowthFactor, shownPlantId } = await import('../src/blocks/plantSeasons.js');
const { PlantGrowth } = await import('../src/game/PlantGrowth.js');
const { seasonFlow, GIFTS } = await import('../src/blocks/treeGifts.js');
const { seasonFire } = await import('../src/blocks/fireTraits.js');
const { DAY_LENGTH_MINUTES } = await import('../src/config.js');
const { SKY_COMMANDS } = await import('../src/commands/skyCommands.js');

const start = seasonAt(0).start;
const at = phase => start + phase * SEASON_DAYS;
const close = (a,b,eps=1e-8) => assert.ok(Math.abs(a-b) < eps, a+' ≠ '+b);
const observer = new AnimalObserver({version:0});
const player = {pos:{x:1,y:1,z:1},vel:{x:0,y:0,z:0},eyeHeight:1.6};
const watch = t => observer.update(1/30, player, null, false, t);
watch(0);
const first = observer.season;
const field = new WeatherField(42);
for (let i=0; i<=YEAR_DAYS*48; i++) {
    const t = start + i/48;
    const w = seasonBlend(t);
    close(w.reduce((a,b)=>a+b),1);
    assert.ok(w.every(v=>v>=0 && v<=1));
    const next = seasonBlend(t+1/48);
    const year = seasonBlend(t+YEAR_DAYS);
    for (let j=0; j<4; j++) {
        close(w[j],year[j]);
        assert.ok(Math.abs(w[j]-next[j])<.005);
    }
    watch(t);
    assert.equal(observer.season,first);
    assert.deepEqual(Object.values(first),w);
    field.sample(541,84,t);
    assert.deepEqual(Array.from(field.season),w);
}
for (let i=0;i<4;i++) {
    const t=at(i);
    close(seasonBlend(t)[i],.5);
    close(seasonBlend(t)[(i+3)%4],.5);
    close(seasonBlend(at(i+.5))[i],1);
    close(seasonFire(t-1e-6),seasonFire(t+1e-6),1e-5);
    for (const gift of Object.values(GIFTS)) {
        close(seasonFlow(gift,t-1e-6),seasonFlow(gift,t+1e-6),1e-5);
    }
    for (const key of ['temp','tempSlow','gust','speed','rain','fog']) {
        close(field.sample(541,84,t-1e-7)[key],field.sample(541,84,t+1e-7)[key],1e-4);
    }
}
const warm = new WeatherField(42,{warmth:()=>1});
const cold = new WeatherField(42,{warmth:()=>-1});
assert.ok(warm.sample(0,0,at(3.5)).tempSlow > cold.sample(0,0,at(3.5)).tempSlow);
assert.ok(field.sample(0,0,at(1.5)).tempSlow > field.sample(0,0,at(3.5)).tempSlow+15);

const flower = PLANT_PACKS.find(p=>p.id==='zawilec');
assert.ok(seasonFlow(GIFTS.maple_sap,at(3.55)) > 0 && seasonFlow(GIFTS.maple_sap,at(3.55)) < 1);
close(seasonFlow(GIFTS.maple_sap,at(3.4)),0);
close(seasonFlow(GIFTS.maple_sap,at(4)),1);
const growth = phase => plantGrowthFactor(flower.firstId,at(phase));
close(growth(0),0);
assert.ok(growth(.12)>0 && growth(.12)<growth(.25) && growth(.25)<growth(.5));
close(growth(.5),flower.seasonBoost);
close(growth(1.2),0);
const open = (y,phase) => {
    let count=0;
    for (let x=0;x<48;x++) for (let z=0;z<48;z++) {
        if (shownPlantId(flower.firstId+2,x,y,z,at(phase))===flower.firstId+2) count++;
    }
    return count;
};
for (const phase of [.17,.86]) assert.ok(open(70,phase)>open(190,phase)+180);
const ticks = [];
PlantGrowth.prototype.advance.call({
    speed:1, world:{chunks:[{growing:new Set([1]),modified:true}]},
    tick(chunks,all,days){ assert.equal(all,true); ticks.push(days); }
},DAY_LENGTH_MINUTES*30,at(4)+.25);
assert.ok(ticks[0]<at(4) && ticks.at(-1)>at(4));
close((ticks[0]+ticks.at(-1))/2,at(4));

const group={key:'0,1'};
const freshwater={frogs:{},list:[0,1].map(member=>({
    kind:'roach',group,member,age:4,x:member+1,y:2,z:1
}))};
const game={world:{seed:42},feeding:{},hedgehogs:{},waterbirds:{},mammals:{},marine:{},freshwater};
const families=new AnimalFamilies(game);
const river=families.habitats.find(h=>h.pop===freshwater);
watch(at(3.5));
families.choose(river,observer,false);
assert.equal(families.families.length,0);
watch(at(4.5));
families.choose(river,observer,false);
const pair=families.families[0];
assert.ok(pair && pair.parent && pair.mate);
const state=families.getState();
watch(at(7.5));
families.choose(river,observer,false);
assert.deepEqual(families.getState(),state);
assert.equal(pair.mate.family,pair);
watch(at(2.5));
assert.ok(courtshipShare('trout',first)>courtshipShare('roach',first));
assert.equal(courtshipShare('tang',first),1);

const command=SKY_COMMANDS.find(c=>c.name==='pora');
const sky={celestial:{},refresh(days){this.days=days;}};
for (const hour of [.01,.47,.48,.53,.99]) {
    const time={days:hour};
    for (let i=0;i<4;i++) for (const day of [1,5,8]) {
        const before=time.days;
        command.run(['ustaw',SEASONS[i],String(day)],{time,sky});
        assert.equal(seasonAt(time.days).index,i);
        assert.equal(seasonAt(time.days).day,day);
        assert.equal(sky.days,time.days);
        assert.ok(time.days>=before);
        close(time.days%1,hour);
    }
    const before=time.days;
    assert.throws(()=>command.run(['ustaw','zima','9'],{time,sky}));
    assert.equal(time.days,before);
}
console.log('OK. Ciągłość roku, klimat, wysokość, sen, rodziny i komenda /pora.');
