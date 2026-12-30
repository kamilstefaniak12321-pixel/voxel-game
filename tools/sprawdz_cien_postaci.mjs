// node tools/sprawdz_cien_postaci.mjs (Node 22.15+)
// Rzeczywista siatka i szkielet gracza. Zamiast GPU badamy materiały
// i położenie wierzchołków w chwili wysłania modelu do mapy głębi.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/player/skin.js')) return { format: 'module', shortCircuit: true,
            source: "import { Texture } from 'three'; export const skinTexture = new Texture();" };
        if (url.endsWith('/src/rendering/TextureAtlas.js')) return { format: 'module', shortCircuit: true,
            source: `import { Texture } from 'three';
                export const blockAtlasTexture = new Texture(), atlasAverageTexture = null;
                export { WORLD_ATLAS_TILES as ATLAS_TILES } from './TextureSheetData.js';
                export const ATLAS_COLUMNS = 16, ATLAS_ROWS = 16;
                export const ATLAS_TILE_SIZE = 16, ATLAS_UV_INSET = 1 / 16;
                export const atlasAveragesReady = Promise.resolve(), getAtlasAverage = () => null;
                export const atlasReady = Promise.resolve({ tileSize: 16, mipmaps: false });
                export const getAtlasUV = () => ({ uMin: 0, uMax: 1, vMin: 0, vMax: 1 });
                export const getTileMask = () => null, getTileColors = () => [];` };
        return next(url, url.endsWith('.js') ? { ...context, format: 'module' } : context);
    }
});

const THREE = await import('three');
const { PlayerModel, createPose } = await import('../src/player/PlayerModel.js');
const { MODEL_PIXEL, LEG_PIXELS } = await import('../src/player/PlayerDimensions.js');
const { PlayerAnimator } = await import('../src/player/PlayerAnimator.js');
const { CROUCH_EYE_HEIGHT } = await import('../src/config.js');
const { SunShadows, shadowUniforms } = await import('../src/rendering/Shadows.js');
const model = new PlayerModel();
const scene = new THREE.Scene();
scene.add(model.object);
const originalTarget = {};
const drawn = new Set();
let draws = 0, hand, item, fail = false;
const renderer = {
    target: originalTarget,
    setRenderTarget(target) { this.target = target; },
    getRenderTarget() { return this.target; },
    clear() {},
    render(root, camera) {
        draws++;
        assert.equal(root, model.object);
        assert.equal(root.visible, true);
        assert.equal(this.target, shadows.modelTarget);
        assert.ok(camera.getWorldDirection(new THREE.Vector3()).dot(shadows.direction) < -0.999999);
        const [skin, overlay] = model.mesh.material;
        assert.ok(skin.isMeshDepthMaterial && !skin.colorWrite && !skin.map);
        assert.equal(overlay.visible, model.overlay);
        if (model.overlay) {
            assert.ok(overlay.isMeshDepthMaterial);
            assert.equal(overlay.map, model.materials[1].map);
            assert.equal(overlay.alphaTest, 0.5);
            drawn.add(overlay);
        }
        if (model.held.visible) {
            const tool = model.held.material;
            assert.ok(tool.isMeshDepthMaterial && !tool.colorWrite);
            assert.equal(tool.map, model.heldPlantMaterial.map);
            assert.equal(tool.alphaTest, 0.5);
            drawn.add(tool);
        }
        if (model.heldTorch) {
            const { shaft, flame } = model.heldTorch.userData.torch;
            assert.equal(shaft.material, skin);
            assert.equal(flame.material.visible, false);
        }
        if (model.ice?.visible) {
            for (const part of model.ice.children) assert.equal(part.material.visible, false);
        }
        drawn.add(skin);
        model.mesh.skeleton.update();
        const indices = model.mesh.geometry.attributes.skinIndex;
        const index = Array.from({ length: indices.count }, (_, i) => i)
            .find(i => indices.getX(i) === model.boneIndex.elbowR);
        hand = model.mesh.getVertexPosition(index, new THREE.Vector3()).applyMatrix4(model.mesh.matrixWorld);
        item = new THREE.Vector3().setFromMatrixPosition(model.held.matrixWorld);
        if (fail) throw Error('przerwane rysowanie');
    }
};

const shadows = new SunShadows(renderer);
shadows.setQuality(1);
shadows.strength = 1;
shadows.valid = true;
shadows.direction.set(0.6, 0.8, 0);
const draw = (actor = model) => shadows.render({}, new THREE.Vector3(), actor, scene, 64);
const checkRestored = visible => {
    assert.equal(model.mesh.material, model.materials);
    assert.equal(model.held.material, model.heldPlantMaterial);
    assert.equal(model.object.visible, visible);
    assert.equal(model.object.matrixWorldAutoUpdate, true);
    assert.equal(model.mesh.layers.mask, 1);
    assert.equal(renderer.target, originalTarget);
};
model.setHeldBlock('axe');
model.object.position.set(33, 67, -29);
for (const style of ['smooth', 'blocks']) {
    model.setStyle(style);
    model.setOverlay(true);
    const pose = createPose();
    model.setPose(pose);
    model.object.visible = false;
    draw();
    checkRestored(false);
    const idleHand = hand, idleItem = item;
    pose.armR.swing = 1.1;
    model.setPose(pose);
    draw();
    assert.ok(hand.distanceTo(idleHand) > 0.2 && item.distanceTo(idleItem) > 0.2);
    const swingHand = hand, swingItem = item;
    model.object.visible = true;
    draw();
    checkRestored(true);
    assert.ok(swingHand.equals(hand) && swingItem.equals(item));
    model.setOverlay(false);
    shadows.direction.set(0, 1, 0);
    draw();
}
assert.equal(draws, 8);
model.setHeldBlock('torch');
model.setIce(0.7);
assert.ok(model.heldTorch && model.ice.visible);
draw();
assert.ok(model.heldTorch.userData.torch.flame.material.visible && model.ice.userData.material.visible);
model.setHeldBlock('axe');
model.setIce(0);
assert.equal(drawn.size, 3, 'Ponowne użycie materiałów głębi');
assert.equal(shadowUniforms.uSunShadowInfo.value.w, 1);
model.object.visible = false;
fail = true;
assert.throws(() => draw(), /przerwane rysowanie/);
checkRestored(false);
draw(null);
assert.equal(draws, 10);
assert.equal(shadowUniforms.uSunShadowInfo.value.w, 0);
assert.equal(shadowUniforms.uModelShadowMap.value, null);
let disposed = 0;
for (const material of drawn) material.addEventListener('dispose', () => disposed++);
shadows.dispose();
assert.equal(disposed, drawn.size);

// Kontrola na faktycznych kościach. Sprawdzamy narożniki podstawy
// obu nóg niezależnie od sposobu obliczania poprawki w PlayerModel.
model.object.position.set(0,0,0);
const animator = new PlayerAnimator();
const stand = { onGround:true, yaw:0, pitch:0 };
function poseAt(state, dt=1/60) {
    model.setPose(animator.update(dt,state));
    model.object.updateMatrixWorld(true);
}
const point = (name,x,y,z) => new THREE.Vector3(x,y,z).multiplyScalar(MODEL_PIXEL)
    .applyMatrix4(model.bones[name].matrixWorld);
for (const state of [stand, {...stand, vz:-6.5, sprinting:true}, {...stand, vx:5},
    {...stand, crouching:true, vz:-1.5}, {...stand, crouching:true}]) {
    for (let i=0;i<120;i++) {
        poseAt({...state, stepPhase:Math.PI*i/21});
        let min=Infinity;
        const extent=LEG_PIXELS/2;
        for (const x of [-extent,extent]) for(const z of [-extent,extent]) {
            for(const knee of ['kneeR','kneeL']) min=Math.min(min,point(knee,x,-6,z).y);
        }
        assert.ok(Math.abs(min)<1e-6,'Brak podparcia stopy');
        if (state.crouching && i>60) {
            const eye=point('neck',0,4,0).y;
            assert.ok(Math.abs(eye-CROUCH_EYE_HEIGHT)<.06,'Środek głowy: '+eye);
        }
    }
}
const handBefore=point('elbowR',0,-6,0);
model.setStyle('smooth');
model.object.updateMatrixWorld(true);
assert.ok(point('elbowR',0,-6,0).distanceTo(handBefore)<1e-6);
for (let i=0;i<180;i++) {
    poseAt({ yaw:0, pitch:0, swimming:true, onGround:false, vz:-2 });
    if(i>100) for (const knee of ['kneeR','kneeL']) assert.ok(point(knee,0,-6,0).z>.16);
}
for (let i=0;i<120;i++) poseAt(stand);
const shaft = () => new THREE.Vector3(1,1,0).transformDirection(model.held.matrixWorld);
animator.swing(.6);
poseAt(stand,.6*.34);
const lifted=shaft();
poseAt(stand,.6*.22);
assert.ok(lifted.y>.6 && shaft().z<-.85 && shaft().y<.45, 'Ostrze ma opaść w chwili trafienia');
model.dispose();
console.log('OK: cień obu modeli, ruch kości i narzędzia, maski alfa, zmiana kamery, brak gracza i zwalnianie zasobów.');
