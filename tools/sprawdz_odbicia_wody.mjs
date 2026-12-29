// node tools/sprawdz_odbicia_wody.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    }
});
const THREE = await import('three');
const { WaterReflections, waterReflectionUniforms: uniforms } = await import('../src/rendering/WaterReflections.js');
const { WATER_SURFACE } = await import('../src/config.js');
const { Chunk } = await import('../src/world/Chunk.js');
const { WATER_SOURCE_ID, AIR_ID } = await import('../src/blocks/BlockRegistry.js');

const camera = new THREE.PerspectiveCamera(64, 1.6, 0.1, 120);
camera.position.set(-8, 115, 3);
camera.lookAt(-8, 110, -8);
camera.updateMatrixWorld();
const mirror = new WaterReflections();
const chunk = new Chunk(-1, -1);
const world = { getChunk: (x, z) => x === -1 && z === -1 ? chunk : undefined };
assert.equal(mirror.findLevel(world, camera), -1);
for (let x = 0; x < 16; ++x) for (let z = 0; z < 16; ++z) {
    chunk.setId(x, x < 2 ? 111 : 110, z, WATER_SOURCE_ID);
}
assert.equal(mirror.findLevel(world, camera), 110);
const height = 110 + WATER_SURFACE;
assert(mirror.prepare(camera, height, 2400));
assert.equal(mirror.mirror.position.y, 2 * height - camera.position.y);
const vp = uniforms.uWaterMirrorVP.value;
const ndc = y => new THREE.Vector3(-8, y, -9).applyMatrix4(vp);
assert(ndc(height - 0.1).z < -1, 'Dno pod płaszczyzną odbicia jest odcięte');
assert(ndc(height + 0.1).z > -1, 'Brzeg nad wodą jest widoczny');
const peak = new THREE.Vector3(-8, 250, -640).applyMatrix4(vp);
assert(peak.z < 1 && peak.z > -1, 'Widać góry poza zasięgiem bliskich chunków');

const scene = { background: new THREE.Color(0.5, 0.6, 0.7) };
const previous = scene.background;
const far = { active: true, shown: new Set([1]), outer: 2048, scene: {} };
const material = { visible: true };
let draws = 0, target = 'HDR', alpha = 1, lastCulled;
world.sectors = { cull(cam) { lastCulled = cam; } };
const renderer = {
    getDrawingBufferSize: size => size.set(2560, 1600),
    getRenderTarget: () => target,
    setRenderTarget(value) { target = value; },
    getClearAlpha: () => alpha,
    getClearColor: color => color.set(0xabcdef),
    setClearColor(_, a) { alpha = a; },
    clear() {}, clearDepth() {},
    render(s, cam) {
        assert.equal(s, ++draws % 2 ? far.scene : scene);
        assert.equal(cam, mirror.mirror);
        assert.equal(target.width, 640);
        assert.equal(target.height, 400);
        assert.equal(uniforms.uWaterMirror.value, null, 'Brak sprzężenia zwrotnego tekstury');
        assert.equal(material.visible, false);
        assert.equal(alpha, 0);
    }
};
function frame(t, enabled = true) {
    mirror.update(renderer, scene, camera, world, material, enabled, far, t);
}
function restored() {
    assert.equal(material.visible, true);
    assert.equal(scene.background, previous);
    assert.equal(target, 'HDR');
    assert.equal(lastCulled, camera);
    assert.equal(alpha, 1);
}
frame(0);
restored();
assert.equal(uniforms.uWaterMirror.value, mirror.target.texture);
assert.deepEqual(uniforms.uWaterMirrorPlane.value.toArray(), [height, 1]);
frame(15);
assert.equal(draws, 2, 'Ponowne użycie obrazu');
assert.equal(mirror.streamBudget(camera, 4, 15), 4);
assert(mirror.streamBudget(camera, 4, 207) < 4, 'Zapas na odświeżenie odbicia');
assert(mirror.streamBudget(camera, 1, 207) > 0, 'Wczytywanie postępuje też przy małym budżecie');
frame(210);
assert.equal(draws, 4);
frame(220, false);
assert.equal(mirror.streamBudget(camera, 4, 430), 4, 'Pełny budżet poza wodą');
assert.equal(uniforms.uWaterMirrorPlane.value.y, 0);
assert.equal(draws, 4);
renderer.render = () => { throw Error('przerwanie'); };
assert.throws(() => frame(430), /przerwanie/);
restored();
for (let x = 0; x < 16; ++x) for (let z = 0; z < 16; ++z) {
    chunk.setId(x, x < 2 ? 111 : 110, z, AIR_ID);
}
assert.equal(mirror.findLevel(world, camera), -1, 'Usunięta woda nie wywołuje renderowania');
mirror.dispose();
assert.equal(uniforms.uWaterMirror.value, null);
console.log('OK — odbicia, odcięcie dna, dalekie góry i przywracanie stanu renderera');
