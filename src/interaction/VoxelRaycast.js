import * as THREE from 'three';
import { isLiquidId, getBlockTypeById } from '../blocks/BlockRegistry.js';
import { waterSurfaceHeight } from '../world/WaterSurface.js';
import { boundsOf } from '../world/ShapeBoxes.js';
import { cellBoxes, FULL_CELL, mayOverhang } from './BlockBounds.js';

const AXES = ['x', 'y', 'z'];
// Paczki dopuszczają sprite 4 × 4, a modele zwisające sięgają poniżej korzenia.
const SIDE_REACH = 2, ABOVE_ROOT = 3, BELOW_ROOT = 1;

function intersectBoxes(origin, dir, x, y, z, boxes, limit) {
    const local = [origin.x - x, origin.y - y, origin.z - z];
    let best = null;
    for (const box of boxes) {
        let near = -Infinity, far = Infinity, face = 0;
        for (let i = 0; i < 3; i++) {
            const v = dir[AXES[i]], p = local[i];
            if (v === 0) {
                if (p < box[i] || p > box[i + 3]) { far = -Infinity; break; }
            } else {
                const a = (box[i] - p) / v, b = (box[i + 3] - p) / v;
                const entry = Math.min(a, b);
                if (entry > near) { near = entry; face = i; }
                far = Math.min(far, Math.max(a, b));
                if (near > far) break;
            }
        }
        if (far <= 0 || near > far) continue;
        // Kamera wewnątrz modelu: inne jego części też nie przesłaniają celu.
        if (near < 0) return null;
        if (near > limit || (best && near >= best.distance)) continue;
        const normal = { x: 0, y: 0, z: 0 };
        normal[AXES[face]] = dir[AXES[face]] > 0 ? -1 : 1;
        best = { distance: near, normal };
    }
    return best;
}

// W obrębie komórki DDA tafla ma dwa płaskie trójkąty, rozdzielone
// przekątną fx + fz = 1. Odcinek promienia przecinamy w tym samym
// miejscu, więc nie trafia w powietrze nad płytką lub pochyłą strugą.
function intersectWater(world, origin, direction, x, y, z, start, end, normal) {
    const gapAt = distance => {
        const fx = Math.max(0, Math.min(1, origin.x + direction.x * distance - x));
        const fz = Math.max(0, Math.min(1, origin.z + direction.z * distance - z));
        return origin.y + direction.y * distance - y - waterSurfaceHeight(world, x, y, z, fx, fz);
    };
    let distance = start, gap = gapAt(start);
    if (gap <= 1e-10) return { distance, normal };

    const diagonalSpeed = direction.x + direction.z;
    const diagonal = Math.abs(diagonalSpeed) > 1e-12
        ? (1 - (origin.x - x) - (origin.z - z)) / diagonalSpeed : Infinity;
    const boundaries = diagonal > start && diagonal < end ? [diagonal, end] : [end];
    for (const next of boundaries) {
        const nextGap = gapAt(next);
        if (nextGap <= 1e-10) {
            return {
                distance: distance + (next - distance) * gap / (gap - nextGap),
                // Stawianie bloków korzysta z całkowitej normalnej ściany.
                normal: { x: 0, y: 1, z: 0 }
            };
        }
        distance = next;
        gap = nextGap;
    }
    return null;
}

export class VoxelRaycast {
    constructor(world, maxDistance) {
        this.world = world;
        this.maxDistance = maxDistance;
        this.origin = new THREE.Vector3();
        this.direction = new THREE.Vector3();
    }

    idAt(x, y, z) {
        return this.world.shownBlockId ? this.world.shownBlockId(x, y, z) : this.world.getBlockId(x, y, z);
    }

    castFromCamera(camera, includeWater = false) {
        camera.getWorldPosition(this.origin);
        camera.getWorldDirection(this.direction);
        return this.cast(this.origin, this.direction, includeWater);
    }

    cast(origin, direction, includeWater = false) {
        const dir = direction.clone().normalize();
        if (!dir.lengthSq()) return { hit: false };
        let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
        const sx = Math.sign(dir.x), sy = Math.sign(dir.y), sz = Math.sign(dir.z);
        const dx = Math.abs(1 / dir.x), dy = Math.abs(1 / dir.y), dz = Math.abs(1 / dir.z);
        let tx = sx ? (x + (sx > 0 ? 1 : 0) - origin.x) / dir.x : Infinity;
        let ty = sy ? (y + (sy > 0 ? 1 : 0) - origin.y) / dir.y : Infinity;
        let tz = sz ? (z + (sz > 0 ? 1 : 0) - origin.z) / dir.z : Infinity;
        let start = 0, normal = { x: 0, y: 1, z: 0 }, best = null;
        let prevX = Infinity, prevY = Infinity, prevZ = Infinity;
        const consider = (id, bx, by, bz, boxes, hit) => {
            if (hit && (!best || hit.distance < best.distance)) {
                best = { hit: true, block: { x: bx, y: by, z: bz, type: getBlockTypeById(id) }, boxes, ...hit };
            }
        };
        const testOwner = (id, bx, by, bz) => {
            const boxes = cellBoxes(this.world, id, bx, by, bz);
            if (boxes.length) consider(id, bx, by, bz, boxes,
                intersectBoxes(origin, dir, bx, by, bz, boxes, best?.distance ?? this.maxDistance));
        };

        while (start <= this.maxDistance) {
            const end = Math.min(tx, ty, tz, this.maxDistance);
            const id = this.idAt(x, y, z);
            if (id && !mayOverhang(id)) testOwner(id, x, y, z);
            if (includeWater && isLiquidId(id)) {
                consider(id, x, y, z, null, intersectWater(this.world, origin, dir, x, y, z, start, end, normal));
            }
            // DDA przesuwa się monotonicznie. Sprawdzamy tylko nowy pas sąsiadów,
            // a trafienie wystającej części zapamiętujemy do jej odcinka promienia.
            if (!best || best.distance > start) {
                for (let bx = x - SIDE_REACH; bx <= x + SIDE_REACH; bx++)
                    for (let bz = z - SIDE_REACH; bz <= z + SIDE_REACH; bz++)
                        for (let by = y - ABOVE_ROOT; by <= y + BELOW_ROOT; by++) {
                            if (Math.abs(bx - prevX) <= SIDE_REACH && Math.abs(bz - prevZ) <= SIDE_REACH &&
                                by >= prevY - ABOVE_ROOT && by <= prevY + BELOW_ROOT) continue;
                            const owner = this.idAt(bx, by, bz);
                            if (mayOverhang(owner)) testOwner(owner, bx, by, bz);
                        }
            }
            if (best && best.distance <= end) {
                best.bounds = best.boxes && best.boxes !== FULL_CELL ? boundsOf(best.boxes) : null;
                if (!best.boxes) {
                    const block = best.block;
                    best.waterCorners = [0, 1, 2, 3].map(i =>
                        waterSurfaceHeight(this.world, block.x, block.y, block.z, i & 1, i >> 1));
                }
                best.point = { x: origin.x + dir.x * best.distance, y: origin.y + dir.y * best.distance, z: origin.z + dir.z * best.distance };
                return best;
            }
            if (Math.min(tx, ty, tz) > this.maxDistance) break;
            prevX = x; prevY = y; prevZ = z;
            start = end;
            // Przy przejściu przez krawędź lub róg pomijamy komórki dotknięte tylko w jednym punkcie.
            normal = { x: 0, y: 0, z: 0 };
            if (tx === end) { x += sx; tx += dx; normal.x = -sx; }
            if (ty === end) { y += sy; ty += dy; if (!normal.x) normal.y = -sy; }
            if (tz === end) { z += sz; tz += dz; if (!normal.x && !normal.y) normal.z = -sz; }
        }
        return { hit: false };
    }
}
