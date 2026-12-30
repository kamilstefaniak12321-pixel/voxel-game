// Geometria ramienia i przedmiotów działa w Node, bez ładowania PNG i WebGL.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        const stub = source => ({ format: 'module', shortCircuit: true, source });
        if (url.endsWith('/src/player/skin.js')) return stub('export const skinTexture = null;');
        if (url.endsWith('/src/rendering/TextureAtlas.js')) return stub(`
            import { Color } from 'three';
            export const blockAtlasTexture = null, atlasAverageTexture = null, atlasImage = null;
            export const atlasReady = Promise.resolve({ tileSize: 16, mipmaps: false }), atlasAveragesReady = Promise.resolve();
            export const getTileColors = () => [], getAtlasAverage = () => new Color(), getTileMask = () => null, loadPackImage = async () => null;
            export const getAtlasUV = () => ({ uMin: 0, uMax: 1, vMin: 0, vMax: 1 });
            export const ATLAS_COLUMNS = 16, ATLAS_ROWS = 16, ATLAS_TILES = { water: { x: 0, y: 0 } }, ATLAS_TILE_SIZE = 16, atlasTileSize = 16, atlasUploadedAt = 0, ATLAS_UV_INSET = 0, PLANT_ATLAS_ROW = 0;`);
        return next(url, url.endsWith('.js') && /\/(src|assets|lib)\//.test(url) ? { ...context, format: 'module' } : context);
    }
});
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

const { FirstPersonHand } = await import('../src/player/FirstPersonHand.js');
const { PlayerAnimator } = await import('../src/player/PlayerAnimator.js');
const { Vector3 } = await import('three');
const hand = new FirstPersonHand({ attachLights() {} });
const player = { vel: { x: 0, y: 0, z: 0 }, onGround: true, yaw: Math.PI - .001, pitch: 0 };
const idle = {
    phase: 0, bob: 0, crouch: 0, air: 0, fly: 0, swim: 0, swimPhase: 0,
    breath: 0, land: 0, brake: 0, accel: 0, step: 0, weight: 0, swing: 0, strike: 0,
    eat: 0, chew: 0, armSwing: 0, armBend: 0, equip: 1
};
function sample(state = {}, dt = 1 / 60) {
    hand.update(dt, player, { ...idle, equip: hand.equip, ...state });
    hand.scene.updateMatrixWorld(true);
    return hand.root.position.clone();
}
function verifyGrip() {
    const wrist = hand.arm.localToWorld(new Vector3(0, .095, 0));
    const grip = hand.root.localToWorld(hand.grip.clone());
    assert(wrist.distanceTo(grip) < 1e-6, 'Dłoń musi pozostać na uchwycie');
    assert(hand.arm.visible, 'Zniknęło przedramię');
    const vertices = hand.arm.geometry.attributes.position;
    for (let i = 0; i < vertices.count; ++i) {
        if (vertices.getY(i) < .6) continue;
        const corner = hand.arm.localToWorld(new Vector3().fromBufferAttribute(vertices, i));
        assert(corner.project(hand.camera).y < -1, 'W kadrze widać odciętą końcówkę rękawa');
    }
}

hand.resize(16 / 9);
const rest = sample();
assert(rest.equals(sample({}, 2)), 'Ręka ma niezależny zegar');
assert(sample({ land: 1 }).y < rest.y);
assert(sample({ air: 1 }).y > rest.y);
assert(sample({ crouch: 1 }).y < rest.y);
assert(sample({ brake: 1 }).z < sample({ accel: 1 }).z);
assert(sample({ armSwing: .5 }).z < sample({ armSwing: -.5 }).z);
assert(sample({ swim: 1, swimPhase: 1 }).distanceTo(sample({ swim: 1, swimPhase: -1 })) > .1);
const reach = sample({ swing: .7, strike: 1 });
assert(reach.z < rest.z - .25 && reach.x < rest.x - .2, 'Brak wyprostu do ciosu');
assert(reach.equals(sample({ frozen: true })));
player.yaw = -Math.PI + .001;
assert(sample().distanceTo(rest) < .001, 'Szarpnięcie przy przekroczeniu ±π');

hand.setHeld('stick');
hand.advanceEquip(.055);
assert.equal(hand.equip, .5);
assert.equal(hand.displayedType, null);
sample();
assert.equal(hand.equip, .5, 'Zmiana przedmiotu naliczona podwójnie');
hand.advanceEquip(.055);
sample();
assert.equal(hand.displayedType, 'stick');
assert(!hand.root.visible, 'Widać przeskok między przedmiotami');
hand.advanceEquip(.11);
assert.equal(hand.equip, 1);
hand.setHeld('stone');
hand.advanceEquip(.05);
hand.setHeld('stick');
hand.advanceEquip(.05);
assert.equal(hand.displayedType, 'stick');
assert.equal(hand.equip, 1, 'Powrót do poprzedniego przedmiotu cofnął animację');

for (const type of ['stick', 'torch_red', 'stone', 'raft', 'jablon_jablko']) {
    hand.setHeld(type);
    hand.advanceEquip(.22);
    assert.equal(hand.displayedType, type);
    assert.equal(Boolean(hand.torch), type === 'torch_red');
    assert.equal(hand.held.visible, type !== 'torch_red');
    for (const aspect of [1, 16 / 9]) {
        hand.resize(aspect);
        for (const state of [{}, { swing: 1 }, { swing: .72, strike: 1 }, { crouch: 1, eat: .9 }]) {
            sample(state);
            verifyGrip();
        }
    }
}
const apple = sample(), bite = sample({ eat: 1, chew: 1 });
assert(bite.z > apple.z && bite.x < apple.x - .25);
assert(bite.y > sample({ eat: 1, chew: -1 }).y);
hand.setOverlay(false);
assert(!hand.armMaterials[1].visible && hand.armMaterials[0].visible);

// Podgląd bez gry musi używać tego samego przebiegu akcji co wspólny animator.
const animator = new PlayerAnimator();
const preview = new FirstPersonHand({ attachLights() {} });
hand.resize(1);
preview.resize(1);
hand.setHeld(null);
hand.advanceEquip(.22);
const dt = .01;
let angle = 0, previous;
for (let frame = 0; frame < 210; ++frame) {
    const type = frame < 110 ? 'stick' : 'jablon_jablko';
    const eating = frame > 136 && frame < 184;
    if (frame === 45) {
        animator.swing(.5);
        preview.swing(.5);
    }
    hand.setHeld(type);
    hand.advanceEquip(dt);
    const pose = animator.update(dt, { onGround: true, yaw: player.yaw, pitch: 0, eating, held: !!hand.displayedType, equip: hand.equip });
    const m = animator.motion;
    assert.equal(pose.armR.swing, m.armSwing);
    hand.update(dt, player, m);
    preview.setHeld(type);
    preview.setEating(eating);
    preview.update(dt, player);
    if (frame >= 25) {
        assert(hand.root.position.distanceTo(preview.root.position) < 1e-4);
        assert(hand.root.quaternion.angleTo(preview.root.quaternion) < 1e-4);
    }
    if (frame >= 45 && frame < 95) {
        verifyGrip();
        const q = hand.arm.getWorldQuaternion(hand.arm.quaternion.clone());
        if (previous) angle += previous.angleTo(q);
        previous = q;
    }
    if (frame === 72) {
        assert(m.strike > .999 && hand.root.position.z < -1, 'Cios w innym momencie niż w widoku postaci');
    }
    if (frame === 183) assert(m.eat > .99 && hand.root.position.x < .1);
}
assert(angle > .1 && angle < Math.PI, 'Przedramię skręca się wokół narzędzia');
assert.equal(hand.preview, undefined);
preview.dispose();
hand.dispose();
console.log('OK: ruch ręki, zmiany przedmiotu, chwyt, obrót, lądowanie, pływanie i jedzenie.');
