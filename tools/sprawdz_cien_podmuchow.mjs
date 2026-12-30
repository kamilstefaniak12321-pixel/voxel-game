// Dwie różne próbki wiatru w czasie budowy tej samej mapy cieni.
// Prawdziwy kontroler i materiały. Renderer zapisuje parametry wysyłane do GPU.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(id, context, next) {
        return next(id === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : id, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/rendering/TextureAtlas.js')) {
            return { format: 'module', shortCircuit: true, source: 'export const blockAtlasTexture = null, atlasAverageTexture = null;' };
        }
        return next(url, url.endsWith('.js') ? { ...context, format: 'module' } : context);
    }
});
const THREE = await import('three');
const { SunShadows, SHADOW_CASTER_MATERIALS, PLANT_SHADOW_BUILD_BUDGET, plantDepthMaterial } =
    await import('../src/rendering/Shadows.js');
const { CampfireLight } = await import('../src/rendering/CampfireLight.js');
const { plantWindUniforms: wind, plantShadowState } = await import('../src/rendering/PlantWind.js');
const uniforms = plantDepthMaterial.uniforms;
const samples = [], flames = [];
const renderer = {
    autoClear: true,
    getRenderTarget() { return this.target; },
    setRenderTarget(target) { this.target = target; },
    getViewport(v) { return v; }, getScissor(v) { return v; }, getScissorTest() { return false; },
    setViewport() {}, setScissor() {}, setScissorTest() {}, clear() {},
    render(scene) {
        if (scene !== sun.plantScene && this.target !== fire.target) return;
        const field = uniforms.uPlantBend.value;
        (scene === sun.plantScene ? samples : flames).push({
            field, pixel: field?.image.data[0], info: [...uniforms.uPlantBendInfo.value],
            flow: [...uniforms.uPlantFlow.value], sway: uniforms.uPlantSway.value, time: uniforms.uTime.value
        });
    }
};
const sun = new SunShadows(renderer), fire = new CampfireLight(renderer);
const world = { shadowScene: new THREE.Scene() };
const focus = new THREE.Vector3(0, 64, 0);
const sky = { space: 0, state: { sunLightIntensity: 1, moonLightIntensity: 0 },
    celestial: { sunDirection: new THREE.Vector3(.6, .8, 0) } };
const tile = new THREE.PlaneGeometry(1, 1);
tile.addGroup(0, 6, 1);
for (let i = 0; i <= PLANT_SHADOW_BUILD_BUDGET.draws; i++) {
    const mesh = new THREE.Mesh(tile, SHADOW_CASTER_MATERIALS);
    mesh.userData.chunk = { cx: 0, cz: 0, maxY: 65 };
    world.shadowScene.add(mesh);
}
const field = new THREE.DataTexture(new Uint8Array(64), 4, 4);
field.minFilter = field.magFilter = THREE.LinearFilter;
field.wrapS = field.wrapT = THREE.RepeatWrapping;
wind.uPlantBend.value = field;
function sample(t, sway, info, flow, pixel) {
    wind.uTime.value = t;
    wind.uPlantSway.value = sway;
    wind.uPlantBendInfo.value.splice(0, 4, ...info);
    wind.uPlantFlow.value.splice(0, 4, ...flow);
    field.image.data.fill(pixel);
    field.needsUpdate = true;
}
function step(dt) {
    sun.update(dt, sky, focus);
    sun.render(world, focus, null, null, 64);
    assert.ok(sun.plantLastFrame.draws <= PLANT_SHADOW_BUILD_BUDGET.draws);
    assert.equal(uniforms.uPlantBend, wind.uPlantBend);
    assert.equal(uniforms.uPlantFlow, wind.uPlantFlow);
    assert.equal(uniforms.uPlantSway, wind.uPlantSway);
}
try {
    sun.setQuality(3);
    sun.setNaturalLighting(true);
    sample(1, 2, [-4, 64, 0, 1], [1, 0, .75, .5], 5);
    step(.1);
    assert.ok(sun.plants.build);
    const copy = samples[0].field;
    assert.notEqual(copy, field);
    assert.notEqual(copy.image.data, field.image.data);
    for (const key of ['wrapS', 'wrapT', 'minFilter', 'magFilter']) assert.equal(copy[key], field[key]);
    let disposed = 0;
    copy.addEventListener('dispose', () => disposed++);

    // Po przesunięciu kamery i zmianie podmuchu ognisko rysuje nowy stan
    // we wszystkich sześciu kierunkach, słońce musi dokończyć stary.
    sample(2, 1, [1, 65, 2, 1], [0, -1, .5, .25], 200);
    fire.update([{ key: 'ogień', position: focus, power: 1 }], 2);
    fire.render(world, 2);
    assert.equal(flames.length, 6);
    for (const f of flames) {
        assert.equal(f.field, field);
        assert.equal(f.pixel, 200);
        assert.deepEqual(f.flow, [0, -1, .5, .25]);
        assert.deepEqual(f.info, [1, 65, 2, 1]);
    }
    for (let i = 0; i < 16 && sun.plants.build; i++) step(.016);
    assert.equal(sun.plants.draws, 1);
    assert.ok(samples.length > 1);
    for (const s of samples) {
        assert.equal(s.field, copy);
        assert.equal(s.pixel, 5);
        assert.deepEqual(s.info, [-4, 64, 0, 1]);
        assert.deepEqual(s.flow, [1, 0, .75, .5]);
        assert.equal(s.sway, 2);
        assert.equal(s.time, 1);
    }
    const last = samples.length;
    step(.05);
    assert.equal(samples.length, last);
    step(.02);
    assert.equal(samples.at(-1).pixel, 200);
    assert.equal(samples.at(-1).field, copy, 'Kolejna mapa ponownie używa bufora');
    sun.setQuality(2);
    assert.equal(sun.stats().plants.interval, .1);
    sun.setQuality(0);
    assert.equal(disposed, 1);
    assert.equal(field.image.data[0], 200);
} finally {
    fire.dispose(); sun.dispose(); tile.dispose(); field.dispose(); plantShadowState.natural = false;
}
console.log('OK: wiatr, ugięcie i cienie roślin, jedna próbka na mapę słoneczną, sześć ścian ogniska, zwalnianie tekstury.');
