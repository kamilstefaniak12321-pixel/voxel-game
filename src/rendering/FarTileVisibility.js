import { Box3, Frustum, Matrix4 } from 'three';
import { WATER_SURFACE, WATER_WAVE_HEIGHT } from '../config.js';

// Identycznie jak farWaterDrop w FarTerrain. Współrzędne w boundingBox
// dotyczą płaskiej siatki przed obniżeniem wody i rozsunięciem rogów.
const WATER_DROP = Number((1 - WATER_SURFACE + WATER_WAVE_HEIGHT + 0.02).toFixed(4));
const vp = new Matrix4();
const frustum = new Frustum();
const box = new Box3();
const hidden = [];

// Płaski daleki teren składa się z nieruchomych kafli przesuniętych o x0,z0.
// Sfera szerokiego kafla rozciąga się też wysoko w górę, nawet jeśli cała
// geometria jest pod ukośną płaszczyzną odbicia. Zostawiamy oryginalną sferę
// i kolejność sortowania Three dla wszystkiego, co może dać choć jeden piksel.
export function renderFarTiles(renderer, far, camera) {
    const scene = far.scene;
    const angle = far.pixelAngle?.value;
    const view = far.viewUniforms;
    // W kosmosie wierzchołki wyginają się w kulę. Tam test płaskiego
    // prostokąta mógłby wyciąć brzeg globu, więc korzystamy z samego Three.
    if (!scene.children || view?.uCurvature?.value !== 0 || !(angle > 0) || hidden[0]) {
        return renderer.render(scene, camera);
    }

    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const eye = camera.position;
    const outer = view.uFarOuter?.value ?? Infinity;
    const outer2 = outer * outer;
    const meshes = scene.children;
    const lo = box.min, hi = box.max;
    // Zapas na precyzję float32 rośnie także przy bardzo dużych współrzędnych.
    const margin = 0.012 + 0.000003 * Math.max(Math.abs(eye.x), Math.abs(eye.y), Math.abs(eye.z));
    let count = 0;
    try {
        for (let i = 0; i < meshes.length; i++) {
            const mesh = meshes[i];
            if (!mesh.isMesh || !mesh.visible || mesh.matrixAutoUpdate || mesh.children.length) continue;
            const geometry = mesh.geometry;
            const bounds = geometry.boundingBox;
            if (!bounds || bounds.isEmpty()) continue;
            const m = mesh.matrix.elements;
            lo.set(bounds.min.x + m[12], bounds.min.y + m[13] - WATER_DROP, bounds.min.z + m[14]);
            hi.set(bounds.max.x + m[12], bounds.max.y + m[13], bounds.max.z + m[14]);

            // farSamples: normalna Y górnego rogu boku to 0, dolnego -1,
            // a powierzchni poziomej ±127. W żadnym z tych przypadków shader
            // nie podnosi rogu. Rośliny mają osiowe normalne bez rozsunięcia.
            const dry = geometry.userData.dryMaxY;
            if (dry < bounds.max.y) hi.y = Math.max(dry, bounds.max.y - WATER_DROP) + m[13];

            const dx = Math.max(hi.x - eye.x, eye.x - lo.x);
            const dy = Math.max(hi.y - eye.y, eye.y - lo.y);
            const dz = Math.max(hi.z - eye.z, eye.z - lo.z);
            const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
            const error = margin + 0.000003 * distance;
            const grow = error + angle * 0.5 * distance;
            lo.x -= grow; lo.y -= grow; lo.z -= grow;
            hi.x += grow; hi.y += error; hi.z += grow;

            // Za końcem okrągłego horyzontu shader zawsze odrzuca fragment.
            const x = Math.max(lo.x - eye.x, eye.x - hi.x, 0);
            const z = Math.max(lo.z - eye.z, eye.z - hi.z, 0);
            if (x * x + z * z <= outer2 && frustum.intersectsBox(box)) continue;
            mesh.visible = false;
            hidden[count++] = mesh;
        }
        return renderer.render(scene, camera);
    } finally {
        // Ta sama tablica robocza dla odbicia i kamery, bez trzymania
        // kafli po ich usunięciu ze świata.
        for (let i = 0; i < count; ++i) {
            hidden[i].visible = true;
            hidden[i] = null;
        }
    }
}
