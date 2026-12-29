import { WATER_SURFACE } from '../config.js';
import { hasSolidIce, ICE_HEIGHT } from './SurfaceIce.js';

// Kolizje z bryłami świata. Bez osi zwracamy true przy pierwszym trafieniu.
// Przy ruchu wynik to współrzędna pierwszej ściany na danej osi (0=x, 1=y, 2=z).
export const FULL_BLOCK = Object.freeze([Object.freeze([0, 0, 0, 1, 1, 1])]);
const ICE_SHEET = [[0, WATER_SURFACE, 0, 1, ICE_HEIGHT, 1]];

export function blockCollisionExtent(world, minX, minY, minZ, maxX, maxY, maxZ, axis = -1, direction = 0, ignoreIce = false) {
    let extent = null;
    // Płot i wieko skrzyni sięgają ponad swoją komórkę. Odchylone wieko
    // wystaje również za tylną ściankę do sąsiedniej kolumny.
    const pad = world.hasRaisedChestLid ? 0.5 : 0;
    for (let x = Math.floor(minX - pad); x <= Math.floor(maxX + pad); x++) {
        for (let y = Math.floor(minY) - 1; y <= Math.floor(maxY); y++) {
            for (let z = Math.floor(minZ - pad); z <= Math.floor(maxZ + pad); z++) {
                let boxes = world.collisionBoxes ? world.collisionBoxes(x, y, z)
                    : world.isSolid(x, y, z) ? FULL_BLOCK : null;
                // Lód zajmuje tylko taflę. Pod nią nadal można nurkować.
                if (!boxes && !ignoreIce && world.ice && minY < y + ICE_HEIGHT && maxY > y + WATER_SURFACE &&
                    hasSolidIce(world, x, y, z)) boxes = ICE_SHEET;
                if (!boxes) continue;
                for (const box of boxes) {
                    if (maxX <= x + box[0] || minX >= x + box[3] ||
                        maxY <= y + box[1] || minY >= y + box[4] ||
                        maxZ <= z + box[2] || minZ >= z + box[5]) continue;
                    if (axis < 0) return true;
                    const origin = axis === 0 ? x : axis === 1 ? y : z;
                    const face = origin + box[direction > 0 ? axis : axis + 3];
                    if (extent === null || (direction > 0 ? face < extent : face > extent)) extent = face;
                }
            }
        }
    }
    return extent;
}
