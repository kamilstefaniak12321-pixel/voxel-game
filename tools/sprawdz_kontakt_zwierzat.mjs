import assert from 'node:assert/strict';
import { visitPlantBodies } from '../src/rendering/PlantContactSources.js';
import { SWIM_TICK } from '../src/world/animals/MarinePopulation.js';
import { Hedgehog } from '../src/world/animals/Hedgehog.js';
import { spawnFrog } from '../src/world/animals/Frogs.js';

function sample(game) {
    const seen = new Map();
    visitPlantBodies(game, (id, x, y, z, radius, height, strength) => {
        assert.ok(id && !seen.has(id), 'Jedna reakcja na osobnika, również w rodzinie');
        assert.ok([x,y,z,radius,height,strength].every(Number.isFinite));
        assert.ok(radius > 0 && height > 0 && strength > 0 && strength <= 1);
        seen.set(id, { x, y, z, radius, height, strength });
    });
    return seen;
}

const pos = { x: -2, y: 17, z: 8 };
const player = { pos, width: .6, height: 1.8 };
const world = { getBlockId() { assert.fail('Kontakty nie mogą przeszukiwać bloków'); } };
const game = { world, player };
assert.deepEqual(sample(game).get(player), { ...pos, radius: .3, height: 1.8, strength: 1 });
player.flying = true;
pos.y = 25;
assert.equal(sample(game).get(player).y, 25, 'Lot nie dociska roślin pod graczem');
pos.y = 17;
player.flying = false;
player.crouching = true;
player.height = 1.5;
player.snowDepth = .3;
assert.equal(sample(game).get(player).height, 1.5);
assert.equal(sample(game).get(player).y, 17 + .27 * .3);

const other = { state: { x: 8, crouching: true }, pos: { ...pos, x: 3 }, model: { object: { visible: true } } };
game.net = { players: { players: new Map([[1,other], [2,{state:null}]]) } };
assert.equal(sample(game).get(other).x, 3, 'Wygładzona pozycja gościa');
assert.equal(sample(game).get(other).height, 1.5);
other.model.object.visible = false;
assert.ok(!sample(game).has(other));
other.model.object.visible = true;
other.state.sleeping = true;
player.lying = true;
assert.equal(sample(game).size, 0);
player.lying = false;

const h = new Hedgehog(world, { id: 1, home: pos });
h.state = 'walk';
const young = { ...h, scale: .54, id: 2 };
game.hedgehogs = { list: [h], kin: [young], renderer: {
    views: new Map([[1, { root: { visible: true, position: { y: 17.12 } } }]])
} };
const frog = spawnFrog({ ...pos, waterY: 16, dx: 1, dz: 0, cells: 1 }, .5);
Object.assign(frog, { state: 'hop', age: 2, y: 17.6 });
const fish = { ...pos, kind: 'perch', length: .75, scale: 1, age: 5, y: 14, lastX: -2.04 };
const fry = { ...fish, length: .375, scale: .5 };
const crayfish = { ...pos, y: 13, kind: 'crayfish' };
game.freshwater = {
    list: [fish,crayfish], kin: [fry], accumulator: SWIM_TICK * .5,
    frogs: { list: [frog], accumulator: SWIM_TICK * .5 }
};
const turtle = { ...pos, kind: 'turtle', y: 13.7 };
game.marine = { list: [turtle, { ...turtle, dead: true }, { ...turtle, visible: false },
    { ...turtle, x: pos.x+11, z: pos.z+11 }, { ...turtle, age: 0 }] };
const duck = { ...pos, kind: 'duck', state: 'fly' };
const beaver = { ...pos, kind: 'beaver', scale: .8 };
function slot(a,y) {
    return { bird: a, mesh: { visible: true, position: { ...pos, y } },
        lighting: { uBirdPresence: { value: 1 } } };
}
game.waterbirds = { list: [duck] };
game.birdRenderer = { slots: [slot(duck,23), { bird: null }] };
game.mammals = { list: [], kin: [beaver] };
game.mammalRenderer = { slots: [slot(beaver,16.9)] };

const result = sample(game);
assert.equal(result.size, 10);
assert.equal(result.get(h).y, 17.12);
for (const key of ['radius','height','strength']) {
    assert.ok(result.get(young)[key] < result.get(h)[key]);
    assert.ok(result.get(fry)[key] < result.get(fish)[key]);
}
assert.equal(result.get(frog).y, 17.3, 'Interpolacja wysokości skoku');
assert.equal(result.get(fish).x, -2.02, 'Interpolacja ryby w ławicy');
assert.equal(result.get(crayfish).y, 13);
assert.equal(result.get(turtle).y, 13.7-.16);
assert.equal(result.get(duck).y, 23-.2, 'Wysokość przelatującego ptaka');
assert.equal(result.get(beaver).y, 16.9-.22*.8, 'Położenie łap bobra poniżej linii zanurzenia');
game.birdRenderer.slots[0].mesh.visible = false;
game.mammalRenderer.slots[0].lighting.uBirdPresence.value = 0;
assert.equal(sample(game).size, 8);
assert.equal(frog.y, 17.6, 'Ugięcie nie zmienia symulacji skoku');
console.log('OK: źródła ugięcia roślin, gracze, jeże, ptaki, ssaki, żaby, ryby, bezkręgowce i młode.');
