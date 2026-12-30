// Grubość śniegu i trwałość śladów bez renderera. Polana na styku
// dwóch chunków, dąb, dach i niezasilany nurtem fragment jeziora.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(s, context, next) {
        return next(s === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : s, context);
    },
    load(url, context, next) {
        return next(url, url.endsWith('.js') ? { ...context, format: 'module' } : context);
    }
});

const { GroundSnow, MAX_SNOW, MAX_PRINTS } = await import('../src/world/GroundSnow.js');
const { snowRelief, drawSnowTile } = await import('../src/rendering/SnowRelief.js');
const { FOOT_WIDTH } = await import('../src/player/PlayerDimensions.js');
const { SurfaceIce, ICE_HEIGHT, ICE_SOLID } = await import('../src/world/SurfaceIce.js');
const { Chunk } = await import('../src/world/Chunk.js');
const { Weather } = await import('../src/weather/Weather.js');
const { DAY_SECONDS } = await import('../src/weather/WeatherField.js');
const { BIOME_INDEX: B } = await import('../src/world/terrain/Biomes.js');
const { CHUNK_SIZE: S, SEA_LEVEL: Y, WORLD_BORDER } = await import('../src/config.js');
const { getBlockId, WATER_SOURCE_ID, AIR_ID } = await import('../src/blocks/BlockRegistry.js');

const grass = getBlockId('grass'), stone = getBlockId('stone');
const chunks = [new Chunk(-1, 0), new Chunk(0, 0)];
const world = { getChunk(cx, cz) { return cz === 0 ? chunks[cx+1] : undefined; } };
for (const chunk of chunks) {
    chunk.skySources.fill(15);
    chunk.biomes = new Uint8Array(S*S).fill(B.meadow);
    for (let z=0; z<S; z++) for (let x=0; x<S; x++) chunk.setId(x, Y-1, z, grass);
}
const c = chunks[1];
c.setId(3, Y+3, 5, getBlockId('oak_leaves'));
c.setId(3, Y, 5, getBlockId('tall_grass'));
c.setId(5, Y+3, 5, stone);
c.setId(8, Y-1, 8, WATER_SOURCE_ID);
c.biomes[8*S+8] = B.lake;
const ice = world.ice = new SurfaceIce(world);
ice.invalidate(0,0);
const w = new Weather(42);
w.field.tempOverride = -10;
w.precipitationOverride = 1;
w.update(20, 0, 0, 0, Y);
const advance = seconds => w.update(w.days + seconds / DAY_SECONDS, seconds, 0, 0, Y);
const field = new GroundSnow(world,w);
const depth = () => field.depthAt(2.5,Y,3.5);
assert.equal(depth(), 0);
advance(6);
assert.equal(depth(), 0, 'Pierwsze płatki tylko bielą trawę');
advance(16);
const partial = depth();
advance(16);
const deep = depth();
assert.ok(0 < partial && partial < deep && deep <= MAX_SNOW);
assert.equal(field.depthAt(2.5,Y+1,3.5), 0);
assert.equal(field.depthAt(2.5,Y-1,3.5), 0);
assert.equal(field.depthAt(2.5,Y,-1), 0, 'Brak danych poza wczytanym światem');
assert.equal(field.stamp(2.5,Y+1,3.5,0,1,'boot',1), false);
assert.equal(field.depthAt(5.5,Y,5.5), 0, 'Pod dachem pozostaje sucho');
assert.ok(field.depthAt(5.5,Y+4,5.5) > 0);
assert.equal(field.surface(3,5).y, Y, 'Trawa i liście nie podnoszą gruntu');
const light = c.index(3,Y,5), full = field.surface(3,5).depth;
c.skySources[light] = 12;
const shade = field.depthAt(3.5,Y,5.5);
assert.ok(shade > 0 && shade < full);
c.skySources[light] = 7;
assert.equal(field.surface(3,5), null);
c.skySources[light] = 15;
w.snowSurfaces = false;
assert.equal(depth(), 0);
w.snowSurfaces = true;
assert.equal(depth(), deep);

// Zamarzanie i odwilż na tej samej kolumnie wody, bez zmiany bloków.
const frozen = Y-1 + ICE_HEIGHT;
const freeze = t => ice.update(w.days, 1, { map: { thermalAt: () => t }, seaLevel:Y, lapse:0 }, 8, 8, 80);
freeze(3);
assert.equal(field.surface(8,8), null);
freeze(-1);
assert.ok(ice.cover(8,Y-1,8) > 0 && ice.cover(8,Y-1,8) < ICE_SOLID);
assert.equal(field.surface(8,8), null);
freeze(-10);
assert.equal(field.surface(8,8).y, frozen);
const windblown = field.depthAt(8.5,frozen,8.5);
assert.ok(windblown > 0 && windblown < deep);
assert.ok(field.stamp(8.5,frozen,8.5,1,0,'web',1));
freeze(2);
field.update(w.days);
assert.equal(field.marks.length, 0);
assert.equal(field.surface(8,8), null);

// Edycja musi usunąć odcisk i pamiętaną wysokość kolumny.
assert.ok(field.stamp(2.5,Y,3.5,1,0,'paw',-1));
field.changed(2,3,Y-2);
assert.equal(field.marks.length, 1, 'Edycja pod ziemią nie ściera tropu na powierzchni');
c.setId(2,Y,3,stone);
field.changed(2,3);
assert.equal(field.marks.length, 0);
assert.equal(field.surface(2,3).y, Y+1);
assert.equal(depth(), 0);
c.setId(2,Y,3,AIR_ID);
field.changed(2,3);
assert.equal(depth(), deep);

// But przy X=0 ugniata śnieg po obu stronach szwu. Wielokrotne
// przejście ubija szlak, ale nie usuwa całej warstwy śniegu.
w.precipitationOverride = 0;
const imprint = [-.025,Y,3.4,3,4,'boot',-1,1];
const near = x => field.depthAt(x,Y,3.4);
const west = near(-.1), east = near(.1);
assert.ok(field.stamp(...imprint));
assert.ok(near(-.1) < west && near(.1) < east);
const once = near(.1);
assert.equal(field.marksAt(-1,3)[0],field.marksAt(0,3)[0]);
assert.equal(field.marks[0].dx,.6);
assert.equal(field.marks[0].dz,.8);
// Stopa leży na granicy dwóch bloków. Nacisk zmienia geometrię,
// a łączna powierzchnia wierzchów nie ma dziur ani zdublowanych pól.
{
    const tiles=new Array(12);
    for (let x=-1;x<=0;x++) {
        const tile=tiles[6+x]=field.surface(x,3);
        tile.drawDepth=tile.depth;
        tile.sink=.075/255;
        tile.imprint=snowRelief(tile,field.marksAt(x,3));
        assert.ok(tile.imprint.grid.some(p=>p>0));
        assert.ok(tile.imprint.grid.every(p=>p===0 || p===255), 'Równe dno odcisku');
        assert.equal(snowRelief(tile,field.marksAt(x,3)),tile.imprint);
    }
    let area=0,wall=0,bottom=0;
    const out={light(){},face(x,y,z,side,width,height,p) {
        assert.ok(Number.isFinite(x+y+z+side+width+height+p));
        assert.ok(width>0 && height>0 && y>=Y);
        if (!side) {
            area+=width*height;
            if (p>0) bottom+=width*height;
        } else if (p>0) wall++;
    }};
    drawSnowTile(out,tiles,5,4);
    drawSnowTile(out,tiles,6,4);
    assert.ok(Math.abs(area-2)<1e-6);
    assert.ok(wall>10 && Math.abs(bottom-FOOT_WIDTH**2)<.005);
}
assert.ok(field.stamp(...imprint));
assert.ok(near(.1) > 0 && near(.1) < once);
assert.equal(near(.9), east);
field.update(w.days + .02);
const rows = JSON.parse(JSON.stringify(field.save()));
assert.ok(rows[0][8] > 0 && rows[0][8] < 1);
const saved = new GroundSnow(world,w,rows);
assert.deepEqual(saved.save(), rows);
assert.equal(saved.depthAt(.1,Y,3.4), near(.1));
saved.changed(-1,3);
assert.equal(saved.tiles.size, 0);
assert.equal(saved.marks.length, 0);
assert.notEqual(field.marks.length, 0);

const invalid = [null, {}, [], rows[0].slice(0,8)];
for (const [index,val] of [[0,NaN],[1,null],[2,WORLD_BORDER+1],[3,Infinity],
    [5,'unknown'],[6,0],[7,2],[8,0],[8,1.1],[8,NaN]]) {
    const row = rows[0].slice();
    row[index] = val;
    invalid.push(row);
}
invalid.push([0,Y,0,0,0,'paw',1,1,1]);
assert.equal(new GroundSnow(world,w,invalid).marks.length, 0);
assert.equal(new GroundSnow(world,w,{}).marks.length, 0);
const bounded = new GroundSnow(world,w);
assert.ok(bounded.stamp(...imprint));
for (let i=0;i<MAX_PRINTS;i++) assert.ok(bounded.stamp(4.5,Y,5.5,1,0,'paw',1,.6));
assert.equal(bounded.marks.length, MAX_PRINTS);
assert.equal(bounded.marksAt(-1,3)[0].kind, 'boot', 'Tropy zwierząt nie wypierają całej trasy gracza');
assert.equal(bounded.marksAt(4,5).length, MAX_PRINTS-1);
const capped = new GroundSnow(world,w,[...rows,...bounded.save()]);
assert.deepEqual(capped.save(), bounded.save());
capped.update(20);
capped.update(19.999);
assert.equal(capped.marks.length, MAX_PRINTS, 'Drobna korekta zegara sieciowego');
capped.update(19);
assert.equal(capped.marks.length, 0);
assert.equal(capped.tiles.size, 0);

// Nawet przy pełnej pokrywie nowy śnieg wypełnia zagłębienia. W suchy
// mróz trop zostaje na dłużej, a dodatnia temperatura usuwa całą warstwę.
const fresh = new GroundSnow(world,w,rows);
fresh.update(w.days);
field.update(w.days+.04);
assert.ok(field.marks.length > 0);
w.precipitationOverride = 1;
fresh.update(w.days+.02);
assert.equal(fresh.marks.length, 0);
assert.equal(fresh.tiles.size, 0);
w.field.tempOverride = 8;
w.precipitationOverride = 0;
w.reset();
advance(0);
advance(40);
assert.ok(depth() > 0 && depth() < deep);
advance(72);
assert.equal(depth(), 0);
field.update(w.days);
assert.equal(field.marks.length, 0);
assert.equal(field.stamp(...imprint), false);
w.dispose();
console.log('OK. Grubość śniegu, osłona, lód, ugniatanie, szwy, edycje, limity, zapis, opad i roztopy.');
