import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { updatePlantFlow, plantWindUniforms, BEND_SCALE, BEND_SIZE, BEND_SPAN } from '../src/rendering/PlantWind.js';

registerHooks({ resolve(id, context, next) {
    return next(id === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : id, context);
} });
const { PlantBending } = await import('../src/rendering/PlantBending.js');
const flow = [1, 0, 0, 0];
const position = [-12654.86, 4567.43];
const phase = () => Math.sin(flow[3] - .43 * (flow[0] * position[0] + flow[1] * position[1]));
const wind = (x, z) => ({x, z, speed: Math.hypot(x, z)});
const tick = (v, enabled=true) => updatePlantFlow(flow, v, 1/60, ...position, enabled);
tick(wind(0,0));
assert.equal(flow[2], 0);
tick(wind(1,0));
const initial = flow[2];
for (let i=0; i<120; i++) tick(wind(1,0));
assert.ok(initial < flow[2] && flow[2] < .35);
const p = phase();
tick(wind(0,-11));
assert.ok(flow[1] < 0 && flow[1] > -.21);
for (let i=0; i<150; i++) tick(wind(0,-11));
assert.ok(flow[1] < -.999 && flow[2] > .94 && flow[2] <= 1);
assert.ok(Math.abs(phase()-p) < 1e-8, 'Skręt nie przewija podmuchu na odległej łące');
tick(wind(-1,0), false);
assert.equal(flow[2], 0);
for (let i=0; i<150; i++) tick(wind(-1,0));
assert.ok(flow[0] < -.999);
for (let i=0; i<150; i++) tick(wind(0,0));
assert.ok(flow[2] < .00001 && flow.every(Number.isFinite));

const field = new PlantBending();
const pos = { x: 0, y: 82, z: 0 };
const player = { pos };
const game = { player };
const scale = BEND_SIZE/BEND_SPAN;
const pixel = v => Math.floor(v*scale) & (BEND_SIZE-1);
const offset = (x,z) => (pixel(x) + BEND_SIZE*pixel(z))*4;
function read(x,z,c=0) { return (field.pixels[offset(x,z)+c]-128)*BEND_SCALE/127; }
function pass(speed, fps, x=.125) {
    field.clear();
    player.lying = false;
    pos.y=82; pos.z=.125;
    for (let i=1;i<=fps;i++) {
        pos.x = x + (i-fps)*speed/fps;
        field.update(1/fps,game);
    }
    return read(x,.125);
}
const slow = pass(1.5,60), fast = pass(5.5,60);
assert.ok(fast > slow && fast > .21 && fast <= BEND_SCALE);
assert.ok(read(.125,.375,1) > 0 && read(.125,-.125,1) < 0, 'Trawa rozchyla się po bokach');
assert.equal(read(.125,1.375,1),0);
assert.ok(pass(-5.5,60) < -.21);
assert.ok(Math.abs(pass(5.5,30,-32.875)-fast)<.01, 'Szew tekstury i ujemne współrzędne');
assert.ok(Math.abs(pass(5.5,120)-fast)<.01);
// Przelatujący nad graczem ptak nie zasłania odcisku biegnącego gracza.
game.waterbirds = {list:[{kind:'duck',x:.125,y:85,z:.125,state:'fly'}]};
assert.ok(Math.abs(pass(5.5,60)-fast)<.01);
assert.ok(field.pixels[offset(.375,.125)+2] < 140);
delete game.waterbirds;
const map = plantWindUniforms.uPlantBend.value;
assert.equal(map, field.texture);
const bytes = field.pixels;
player.lying=true;
let rebound=0;
for(let i=0; i<50; i++){
    field.update(1/30,game);
    if(i===0) assert.ok(read(.125,.125)>0);
    rebound=Math.min(rebound,read(.125,.125));
}
assert.ok(rebound < 0 && rebound>-.06, 'Lekkie wychylenie przy powrocie');
assert.equal(field.active.size,0);
assert.equal(field.info[3],0);
assert.equal(field.pixels,bytes);
player.lying=false;
for (let i=0;i<60;i++)field.update(1/30,game);
const version=map.version;
for (let i=0;i<60;i++)field.update(1/30,game);
assert.equal(map.version,version,'Bez zbędnych wysyłek na postoju');
pos.x+=9;
field.update(1/30,game);
assert.equal(read(4.125,.125),0,'Teleport nie wygina łąki po drodze');
pos.x+=BEND_SPAN*2;
field.update(1/30,game);
assert.ok([...field.active.values()].every(c=>Math.abs(c.x/scale-pos.x)<1.5));
field.clear();
assert.equal(plantWindUniforms.uPlantBendInfo.value[3],0);
assert.equal(field.active.size,0);
for(let i=0;i<bytes.length;i+=4)assert.ok(bytes[i]===128 && bytes[i+1]===128 && !bytes[i+2] && !bytes[i+3]);
field.dispose();
assert.equal(plantWindUniforms.uPlantBend.value,null);
console.log('OK: wiatr, skręt, brak skoku fazy, nacisk, kierunek, powrót, postój, teleport i 30/60/120 Hz.');
