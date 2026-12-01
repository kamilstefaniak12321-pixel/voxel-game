import * as THREE from 'three';
import { FULL_CELL } from './BlockBounds.js';

function sameBoxes(a, b) {
    if (a === b) return true;
    if (a?.length !== b.length) return false;
    for (let i = 0; i < b.length; i++) {
        for (let j = 0; j < 6; j++) if (a[i][j] !== b[i][j]) return false;
    }
    return true;
}

export class BlockHighlight {
    constructor(scene) {
        this.geometry = new THREE.BufferGeometry();
        this.mesh = new THREE.LineSegments(this.geometry, new THREE.LineBasicMaterial({ color: 0xffffff }));
        this.mesh.frustumCulled = false;
        this.mesh.visible = false;
        this.boxes = null;
        scene.add(this.mesh);
    }

    // Dwanaście krawędzi każdej bryły. Prześwity między nogami stołu
    // i między żerdziami płotu pozostają widoczne również w zaznaczeniu.
    setBoxes(boxes, center, size, waterCorners) {
        const points = boxes.length * 24;
        let position = this.geometry.getAttribute('position');
        if (!position || position.count < points) {
            this.geometry.dispose();
            position = new THREE.Float32BufferAttribute(new Float32Array(points * 3), 3);
            position.setUsage(THREE.DynamicDrawUsage);
            this.geometry.setAttribute('position', position);
        }
        let vertex = 0;
        for (const box of boxes) {
            const coords = [];
            for (let i = 0; i < 6; i++) {
                const axis = i % 3;
                coords[i] = (box[i] - center[axis] + (i < 3 ? -0.001 : 0.001)) / size[axis];
            }
            for (let axis = 0; axis < 3; axis++) {
                const bit = 1 << axis;
                for (let corner = 0; corner < 8; corner++) {
                    if (corner & bit) continue;
                    for (const end of [corner, corner | bit]) {
                        const top = waterCorners && (end & 2)
                            ? waterCorners[(end & 1) + ((end & 4) >> 1)] - center[1] + 0.001
                            : coords[end & 2 ? 4 : 1];
                        position.setXYZ(vertex++, coords[end & 1 ? 3 : 0], top, coords[end & 4 ? 5 : 2]);
                    }
                }
            }
        }
        this.geometry.setDrawRange(0, points);
        position.needsUpdate = true;
        this.boxes = boxes;
        this.waterCorners = waterCorners;
    }

    update(hit) {
        this.mesh.visible = !!hit?.hit;
        if (!this.mesh.visible) return;
        const boxes = hit.boxes ?? (hit.bounds ? [hit.bounds] : FULL_CELL);
        const bounds = hit.bounds ?? FULL_CELL[0];
        const size = [0, 1, 2].map(i => Math.max(0.01, bounds[i + 3] - bounds[i]));
        const center = [0, 1, 2].map(i => (bounds[i] + bounds[i + 3]) / 2);
        const water = hit.waterCorners;
        const sameSurface = water === this.waterCorners || (water && this.waterCorners && water.every((h, i) => h === this.waterCorners[i]));
        if (!sameSurface || !sameBoxes(this.boxes, boxes)) this.setBoxes(boxes, center, size, water);
        this.mesh.scale.set(...size);
        this.mesh.position.set(hit.block.x + center[0], hit.block.y + center[1], hit.block.z + center[2]);
    }

    dispose() {
        this.mesh.removeFromParent();
        this.geometry.dispose();
        this.mesh.material.dispose();
    }
}
