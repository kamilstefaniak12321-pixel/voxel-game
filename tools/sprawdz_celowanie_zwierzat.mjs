// Trafienia w konkretne zwierzę bez GPU, z prawdziwymi modelami i promieniem gry.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        return next(url, url.endsWith('.js') && /\/(src|assets|lib)\//.test(url)
            ? { ...context, format: 'module' } : context);
    }
});

const THREE = await import('three');
const { AnimalTarget } = await import('../src/game/AnimalTarget.js');
const { PLAYER_REACH } = await import('../src/config.js');
const { getBlockId } = await import('../src/blocks/BlockRegistry.js');
const { VoxelRaycast } = await import('../src/interaction/VoxelRaycast.js');
const { buildWaterbird, poseWaterbird, JOINT_COUNT } = await import('../src/rendering/WaterbirdModels.js');
const { SWIM_TICK } = await import('../src/world/animals/MarinePopulation.js');

const camera = new THREE.PerspectiveCamera(70, 1, .05, 100);
const world = {getChunk: () => ({}), getBlockId: () => 0};
const game = {world, raycast:new VoxelRaycast(world, PLAYER_REACH)};
const target = new AnimalTarget(game);
const hit = () => target.hit(camera);
const animal = (kind,z=1) => ({kind, x:.5, y:8.5, z, age:1, scale:1, length:1});
function aim(x=.5,y=8.5) {
    camera.position.set(x,y,4.5);
    camera.lookAt(x,y,0);
}
function expect(group, a, height = 0) {
    aim(a.x,a.y+height);
    group.list = [a];
    assert.equal(hit()?.animal, a, a.kind ?? 'jeż');
    group.list = [];
}
game.marine = {list:[]};
game.freshwater = {list:[], frogs:{list:[]}};
game.waterbirds = {list:[]};
game.mammals = {list:[]};
game.hedgehogs = {list:[]};
for (const kind of ['sardine','clownfish','mackerel','butterflyfish','tang','jelly','turtle'])
    expect(game.marine, animal(kind));
for (const kind of ['pike','trout','roach','perch','crayfish'])
    expect(game.freshwater, animal(kind), kind === 'crayfish' ? .06 : 0);
expect(game.freshwater.frogs, animal('frog'), .07);
for (const kind of ['duck','hen','swan','heron'])
    expect(game.waterbirds, animal(kind), kind === 'heron' ? .73 : .05);
for (const kind of ['otter','beaver']) expect(game.mammals, animal(kind));
expect(game.hedgehogs, animal(undefined), .22);

const pup = {...animal(undefined),scale:.45};
game.hedgehogs.kin = [pup];
aim(pup.x,pup.y+.13);
assert.equal(hit()?.animal, pup);
aim(pup.x,pup.y+.38);
assert.equal(hit(),null,'ponad głową młodego jeża');
game.hedgehogs.kin = [];

aim();
const far = animal('turtle',.5), near = animal('trout',2.4);
game.marine.list = [far];
game.freshwater.list = [near];
assert.equal(hit().animal, near);
assert.ok(hit().distance > 1.4 && hit().distance < 1.7);
assert.equal(target.hit(camera, {hit:true,distance:1}), null, 'przekazana odległość do bloku');
game.freshwater.list.length = 0;
assert.equal(hit().animal, far);
game.marine.list.length = 0;
const second = animal('trout',1.2);
game.freshwater.list = [second,near];
assert.equal(hit().animal, near, 'najbliższa ryba z ławicy');
near.dead = true;
assert.equal(hit().animal, second);
near.dead = false;
game.freshwater.list = [near];
near.z = -1.5;
assert.equal(hit(), null, 'poza zasięgiem');
near.z = 2.4;
near.age = 0;
assert.equal(hit(), null, 'niewidoczny osobnik');
near.age = 1;
world.getChunk = () => null;
assert.equal(hit(), null, 'brak fragmentu świata');
world.getChunk = () => ({});
world.getBlockId = (x,y,z) => z === 3 ? getBlockId('water') : 0;
assert.equal(hit().animal, near, 'przez wodę');
world.getBlockId = (x,y,z) => z === 3 ? getBlockId('stone') : 0;
assert.equal(hit(), null, 'za ścianą');
camera.position.set(.5,11.5,2.4);
camera.lookAt(.5,8,2.4);
world.getBlockId = (x,y,z) => y === 10 ? getBlockId('stone') : 0;
assert.equal(hit(), null, 'pod podłogą');
world.getBlockId = () => 0;

// Szczupak płynie w poprzek celownika. Liczy się jego przeskalowany,
// interpolowany pysk, nawet gdy środek ryby minął już cel.
const pike = {...animal('pike'), lastX:.6, x:.4, yaw:Math.PI/2, scale:1.25};
game.freshwater = {list:[pike], accumulator:SWIM_TICK/2};
aim(1.32);
assert.equal(hit().animal, pike);
pike.scale = .65;
assert.equal(hit(), null);
aim();
game.marineRenderer = {batches:new Map([['pike',{visible:true,count:1}]]),frustum:new THREE.Frustum()};
game.marineRenderer.frustum.intersectsSphere = () => false;
assert.equal(hit(), null, 'poza kadrem');
game.marineRenderer.frustum.intersectsSphere = () => true;
assert.equal(hit().animal, pike);
game.marineRenderer.batches.get('pike').visible = false;
assert.equal(hit(), null, 'ukryta grupa');
game.freshwater.list.length = 0;

const bird = animal('heron');
game.waterbirds.list = [bird];
const mesh = new THREE.Object3D();
mesh.position.copy(bird);
mesh.rotation.y = Math.PI/2;
const joints = Array.from({length:JOINT_COUNT}, () => new THREE.Matrix4());
const lighting = {uBirdJoints:{value:joints}, uBirdPresence:{value:1}};
game.birdRenderer = {slots:[{mesh, bird, lighting}]};
const head = new THREE.Box3();
buildWaterbird('heron',(joint,x,y,z) => {
    if (joint === 7) head.expandByPoint(new THREE.Vector3(x,y,z));
});
for (const feed of [0,1]) {
    poseWaterbird('heron',{phase:.3,time:2,seed:.5,walk:0,feed,look:.1,flight:0,glide:0},joints);
    const p = head.getCenter(new THREE.Vector3()).applyMatrix4(joints[7]);
    mesh.localToWorld(p);
    aim(p.x,p.y);
    assert.equal(hit()?.animal, bird, 'głowa czapli podczas żerowania');
}
mesh.visible = false;
assert.equal(hit(), null);
mesh.visible = true;
for (const state of ['fly','takeoff']) {
    bird.state = state;
    assert.equal(hit(), null, 'odlot');
}
console.log('OK: celowanie w zwierzęta, zasięg, przeszkody, interpolacja i pozy.');
