import * as THREE from 'three';
import { CHUNK_SIZE, CHUNK_HEIGHT, WATER_SURFACE } from '../config.js';
import { getWaterLevel } from '../blocks/BlockRegistry.js';
import { renderFarTiles } from './FarTileVisibility.js';

export const waterReflectionUniforms = {
    uWaterMirror: { value: null },
    uWaterMirrorVP: { value: new THREE.Matrix4() },
    uWaterMirrorPlane: { value: new THREE.Vector2() }
};

// Jedno odbicie dla dominującej tafli w kadrze. Próbkujemy tylko wczytane
// kolumny. Siatka zakotwiczona w świecie nie przesuwa się razem z graczem.
export class WaterReflections {
    constructor() {
        this.mirror = new THREE.PerspectiveCamera();
        this.frustum = new THREE.Frustum();
        this.vp = new THREE.Matrix4();
        this.point = new THREE.Vector3();
        this.weights = new Float32Array(CHUNK_HEIGHT);
        this.row = [];
        this.plane = new THREE.Plane();
        this.clip = new THREE.Vector4();
        this.corner = new THREE.Vector4();
        this.size = new THREE.Vector2();
        this.clear = new THREE.Color();
        this.lastPosition = new THREE.Vector3();
        this.lastRotation = new THREE.Quaternion();
        this.level = -1;
        this.lastDraw = this.lastCheck = -Infinity;
        this.target = null;
    }

    findLevel(world, camera) {
        const { x, y, z } = camera.position;
        const weights = this.weights;
        weights.fill(0);
        this.frustum.setFromProjectionMatrix(this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        const size = CHUNK_SIZE;
        const x0 = Math.floor(x / 3) * 3 - 48;
        const first = Math.floor(x0 / size), last = Math.floor((x + 48) / size);
        // Zachowaj kolejność sumowania próbek. Jeden odczyt z mapy świata
        // na chunk zamiast tworzenia nowego klucza dla każdej kolumny.
        const row = this.row;
        let current;
        for (let wz = Math.floor(z / 3) * 3 - 48; wz <= z + 48; wz += 3) {
            const cz = Math.floor(wz / size);
            if (cz !== current) {
                for (let cx = first; cx <= last; cx++) row[cx - first] = world.getChunk(cx, cz);
                current = cz;
            }
            for (let wx = x0; wx <= x + 48; wx += 3) {
                const cx = Math.floor(wx / size);
                const chunk = row[cx - first];
                if (!chunk?.waterBounds) continue;
                const lx = wx - cx * size, lz = wz - cz * size;
                const top = chunk.waterBounds[size * size + lz * size + lx] - 1;
                if (top < 0 || top + WATER_SURFACE >= y) continue;
                this.point.set(wx + 0.5, top + WATER_SURFACE, wz + 0.5);
                if (!this.frustum.containsPoint(this.point)) continue;
                // waterBounds może jeszcze obejmować usunięty blok lub lawę.
                if (getWaterLevel(chunk.getId(lx, top, lz)) < 0) continue;
                weights[top] += 1 / (32 + this.point.distanceToSquared(camera.position));
            }
        }
        row.fill(null);
        let best = -1, score = 0;
        for (let i = 0; i < weights.length; ++i) {
            const w = weights[i] * (i === this.level ? 1.25 : 1);
            if (w > score) { best = i; score = w; }
        }
        return best;
    }

    prepare(camera, height, outer) {
        const mirror = this.mirror;
        mirror.position.copy(camera.position);
        mirror.position.y = height * 2 - camera.position.y;
        mirror.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
        mirror.up.y *= -1;
        camera.getWorldDirection(this.point);
        this.point.y *= -1;
        mirror.lookAt(this.point.add(mirror.position));
        mirror.updateMatrixWorld();
        mirror.near = camera.near;
        mirror.far = Math.max(camera.far, outer);
        const p = mirror.projectionMatrix.copy(camera.projectionMatrix).elements;
        if (outer > camera.far) {
            p[10] = -(outer + mirror.near) / (outer - mirror.near);
            p[14] = -2 * outer * mirror.near / (outer - mirror.near);
        }
        // Margines na przesunięcie obrazu przez zmarszczki.
        p[0] *= 0.92;
        p[5] *= 0.92;

        // Ukośna płaszczyzna bliska w miejscu tafli usuwa dno i jaskinie
        // z odbicia bez osobnego wariantu materiałów całego świata.
        const plane = this.plane;
        plane.normal.set(0, 1, 0);
        plane.constant = -height - 0.015;
        plane.applyMatrix4(mirror.matrixWorldInverse);
        const clip = this.clip.set(...plane.normal, plane.constant);
        const q = this.corner.set((Math.sign(clip.x) + p[8]) / p[0],
            (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
        const dot = clip.dot(q);
        if (dot <= 0.0001) return false;
        clip.multiplyScalar(2 / dot);
        p[2] = clip.x;
        p[6] = clip.y;
        p[10] = clip.z + 1;
        p[14] = clip.w;
        mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
        waterReflectionUniforms.uWaterMirrorVP.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
        return true;
    }

    moved(camera) {
        return this.lastPosition.distanceToSquared(camera.position) > 0.8
            || Math.abs(this.lastRotation.dot(camera.quaternion)) < 0.99;
    }

    refreshDue(camera, now) {
        if (!this.target || this.moved(camera)) return true;
        const still = this.lastPosition.distanceToSquared(camera.position) < 0.0001
            && Math.abs(this.lastRotation.dot(camera.quaternion)) > 0.99999;
        return now - this.lastDraw >= (still ? 180 : 72);
    }

    // Odbicie zleca drugi rysunek świata. Gdy już wiemy, że w tej
    // klatce będzie potrzebne, część pracy siatek zostaje na kolejną.
    // Nawet przy szybkim locie zostaje czas na odbiór i budowę terenu.
    streamBudget(camera, budget, now = performance.now()) {
        if (this.level < 0 || !this.refreshDue(camera, now + 4)) return budget;
        return Math.max(budget * 0.4, budget - 2.5);
    }

    update(renderer, scene, camera, world, waterMaterial, enabled, far, now = performance.now()) {
        const uniforms = waterReflectionUniforms;
        const plane = uniforms.uWaterMirrorPlane.value;
        plane.y = 0;
        if (!enabled || !world?.getChunk) {
            this.level = -1;
            this.lastCheck = -Infinity;
            return;
        }
        const previous = this.level;
        if (now - this.lastCheck >= 140 || (this.level >= 0 && this.moved(camera))) {
            this.level = this.findLevel(world, camera);
            this.lastCheck = now;
        }
        if (this.level < 0) return;
        const height = this.level + WATER_SURFACE;
        if (camera.position.y <= height) return;
        if (previous === this.level && !this.refreshDue(camera, now)) {
            plane.set(height, 1);
            return;
        }
        const distant = far?.active && far.shown.size > 0;
        if (!this.prepare(camera, height, distant ? far.outer * 1.6 + 400 : 0)) return;

        renderer.getDrawingBufferSize(this.size);
        const scale = Math.min(0.5, 640 / this.size.x, 400 / this.size.y);
        const w = Math.max(1, Math.round(this.size.x * scale)), h = Math.max(1, Math.round(this.size.y * scale));
        if (!this.target) this.target = new THREE.WebGLRenderTarget(w, h);
        else this.target.setSize(w, h);
        const target = renderer.getRenderTarget();
        const alpha = renderer.getClearAlpha(), background = scene.background;
        const visible = waterMaterial.visible;
        // Materiał dalekiej wody również używa odbicia. Na czas tego przejścia
        // odpinamy teksturę, do której właśnie zapisujemy.
        uniforms.uWaterMirror.value = null;
        renderer.getClearColor(this.clear);
        try {
            waterMaterial.visible = false;
            scene.background = null;
            renderer.setRenderTarget(this.target);
            renderer.setClearColor(0, 0);
            renderer.clear();
            if (distant) {
                renderFarTiles(renderer, far, this.mirror);
                renderer.clearDepth();
            }
            world.sectors?.cull(this.mirror);
            renderer.render(scene, this.mirror);
        } finally {
            renderer.setRenderTarget(target);
            renderer.setClearColor(this.clear, alpha);
            scene.background = background;
            waterMaterial.visible = visible;
            world.sectors?.cull(camera);
        }
        uniforms.uWaterMirror.value = this.target.texture;
        plane.set(height, 1);
        this.lastDraw = now;
        this.lastPosition.copy(camera.position);
        this.lastRotation.copy(camera.quaternion);
    }

    dispose() {
        this.target?.dispose();
        this.target = null;
        waterReflectionUniforms.uWaterMirror.value = null;
        waterReflectionUniforms.uWaterMirrorPlane.value.y = 0;
    }
}
