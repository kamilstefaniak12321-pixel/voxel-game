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
const { renderFarTiles } = await import('../src/rendering/FarTileVisibility.js');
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
const keys = new Set();
assert.equal(mirror.findLevel({ getChunk(cx, cz) {
    const key = cx + ',' + cz;
    assert(!keys.has(key), 'Jedno wyszukanie chunka na skan tafli');
    keys.add(key);
    return world.getChunk(cx, cz);
} }, camera), 110);
assert.equal(keys.size, 49);
assert(mirror.row.every(item => item === null), 'Skan nie przytrzymuje chunków');
const height = 110 + WATER_SURFACE;
assert(mirror.prepare(camera, height, 2400));
assert.equal(mirror.mirror.position.y, 2 * height - camera.position.y);
const vp = uniforms.uWaterMirrorVP.value;
const ndc = y => new THREE.Vector3(-8, y, -9).applyMatrix4(vp);
assert(ndc(height - 0.1).z < -1, 'Dno pod płaszczyzną odbicia jest odcięte');
assert(ndc(height + 0.1).z > -1, 'Brzeg nad wodą jest widoczny');
const peak = new THREE.Vector3(-8, 250, -640).applyMatrix4(vp);
assert(peak.z < 1 && peak.z > -1, 'Widać góry poza zasięgiem bliskich chunków');

// Kafle dalekiego terenu są nieruchome, ale ich geometria i położenie
// płaszczyzny cięcia mogą się zmienić pomiędzy kolejnymi obrazami odbicia.
const distant = {
    scene: new THREE.Scene(), pixelAngle: { value: 0.0015 },
    viewUniforms: { uCurvature: { value: 0 }, uFarOuter: { value: 2048 } }
};
function tile(x, z, bottom, top, dryMaxY = top) {
    const mesh = new THREE.Mesh();
    mesh.geometry.boundingBox = new THREE.Box3(
        new THREE.Vector3(-1, bottom, -1), new THREE.Vector3(1, top, 1));
    mesh.geometry.userData.dryMaxY = dryMaxY;
    mesh.position.set(x, 0, z);
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    distant.scene.add(mesh);
    return mesh;
}
const bank = tile(-8, -9, 108, 111);
const wet = tile(-8, -9, 108, 111, -Infinity);
const under = tile(-8, -9, 100, 109);
const mountain = tile(-8, -640, 115, 250);
const off = tile(-8, 24, 114, 125);
const inactive = tile(-8, -24, 110, 125);
inactive.visible = false;
const visible = (cam) => renderFarTiles({
    render(scene) { return scene.children.filter(m => m.visible); }
}, distant, cam);
assert.deepEqual(visible(mirror.mirror), [bank, mountain], 'Obniżona woda jest w całości pod taflą, suchy brzeg pozostaje');
assert.equal(wet.visible, true);
assert.equal(inactive.visible, false);
assert(mirror.prepare(camera, height - 1, 2400));
assert(visible(mirror.mirror).includes(wet), 'Wyższa woda widoczna nad niższą rzeką');
assert(mirror.prepare(camera, height, 2400));
wet.geometry.userData.dryMaxY = 111;
assert(visible(mirror.mirror).includes(wet), 'Zmiana siatki po zbudowaniu brzegu');
assert.throws(() => renderFarTiles({ render() { throw Error('przerwanie kafli'); } }, distant, mirror.mirror), /przerwanie kafli/);
assert.deepEqual([under.visible, off.visible, inactive.visible], [true, true, false]);
distant.viewUniforms.uCurvature.value = 0.001;
assert(visible(mirror.mirror).includes(under), 'Dla kuli ziemskiej obowiązuje oryginalny test');
distant.viewUniforms.uCurvature.value = 0;
const wide = new THREE.PerspectiveCamera(90, 1, 0.1, 4000);
const edge = tile(1001.5, -999, -3, 3);
const beyond = tile(0, -2500, -2, 2);
const solid = visible(wide);
assert(solid.includes(edge), 'Pół piksela rozsunięcia rogu dochodzi do krawędzi kadru');
assert(!solid.includes(beyond), 'Cały kafel poza okrągłym horyzontem');
wide.position.set(0, 0, -600);
assert(visible(wide).includes(beyond), 'Sprawdzenie z aktualnego położenia kamery');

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
