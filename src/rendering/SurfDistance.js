import { CHUNK_SIZE as S, CHUNK_HEIGHT, COAST_SURF_RANGE as RANGE } from '../config.js';
import { getWaterLevel, isOpaqueId } from '../blocks/BlockRegistry.js';
import { BIOME_INDEX } from '../world/terrain/Biomes.js';

const LAYER = S * S;
const WIDTH = S + RANGE * 2;
const SIDE = S + 1;
const SEA = 1, FRESH = 2, LAND = 4;
const proximity = Uint8Array.from({ length: RANGE * RANGE + 1 },
    (_, d2) => Math.round(255 * (1 - Math.sqrt(d2) / RANGE)));

// Only supported ground counts. A floating block or a pier deck is not a cliff.
// Low bits flag water so the four columns sharing a vertex can be combined.
function column(blocks, index, sea) {
    if (getWaterLevel(blocks[index]) >= 0) return sea ? SEA : FRESH;
    if (!isOpaqueId(blocks[index]) || !isOpaqueId(blocks[index - LAYER])) return 0;
    let rise = 0;
    while (rise < 4 && isOpaqueId(blocks[index + (rise + 1) * LAYER])) rise++;
    return LAND * (1 + rise);
}

// Scatter from actual shoreline corners. Keeping the squared distance until
// the last pass gives an exact Euclidean minimum, including around headlands.
// Equal distances use the higher cliff independently of chunk/iteration order.
function spread(x, z, height, distance, impact) {
    const x0 = Math.max(0, x - RANGE + 1), x1 = Math.min(S, x + RANGE - 1);
    const z0 = Math.max(0, z - RANGE + 1), z1 = Math.min(S, z + RANGE - 1);
    const strength = Math.round((height / LAND - 1) * 255 / 4);
    for (let iz = z0; iz <= z1; iz++) {
        const dz2 = (z - iz) ** 2;
        for (let ix = x0; ix <= x1; ix++) {
            const d2 = dz2 + (x - ix) ** 2;
            const i = iz * SIDE + ix;
            if (d2 < distance[i] || (d2 === distance[i] && strength > impact[i])) {
                distance[i] = d2;
                impact[i] = strength;
            }
        }
    }
}

// One finite halo for the mesh, read from real chunk snapshots including edits.
// Missing neighbors contribute nothing. World refreshes edges when they arrive.
export function buildSurfDistance(chunk, world) {
    const level = world.generator?.seaLevel;
    if (!Number.isInteger(level) || level < 1 || level >= CHUNK_HEIGHT ||
        !chunk.biomes?.includes(BIOME_INDEX.sea)) return null;

    const cells = new Uint8Array(WIDTH * WIDTH);
    let land = false, localSea = false;
    for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
            const source = dx || dz ? world.getChunk(chunk.cx + dx, chunk.cz + dz) : chunk;
            if (!source) continue;
            const ox = RANGE + S * dx, oz = RANGE + S * dz;
            const x0 = Math.max(0, -ox), x1 = Math.min(S, WIDTH - ox);
            const z0 = Math.max(0, -oz), z1 = Math.min(S, WIDTH - oz);
            for (let z = z0; z < z1; z++) {
                for (let x = x0; x < x1; x++) {
                    const local = z * S + x;
                    const value = column(source.blocks, level * LAYER + local,
                        source.biomes?.[local] === BIOME_INDEX.sea);
                    cells[(oz + z) * WIDTH + ox + x] = value;
                    if (value >= LAND) land = true;
                    if (value === SEA && source === chunk) localSea = true;
                }
            }
        }
    }
    if (!land || !localSea) return null;

    const distance = new Uint8Array(SIDE * SIDE).fill(RANGE * RANGE);
    const impact = new Uint8Array(SIDE * SIDE);
    const wet = new Uint8Array(SIDE * SIDE);
    for (let z = 1 - RANGE; z < S + RANGE; z++) {
        for (let x = 1 - RANGE; x < S + RANGE; x++) {
            const i = (z + RANGE) * WIDTH + x + RANGE;
            const a = cells[i], b = cells[i - 1], c = cells[i - WIDTH], d = cells[i - WIDTH - 1];
            // Leave all vertices shared with inland water neutral, even at sea level.
            if (((a | b | c | d) & (SEA | FRESH)) !== SEA) continue;
            if (x >= 0 && x <= S && z >= 0 && z <= S) wet[z * SIDE + x] = 1;
            const height = Math.max(a, b, c, d);
            if (height >= LAND) spread(x, z, height, distance, impact);
        }
    }
    for (let i = 0; i < distance.length; i++) {
        distance[i] = wet[i] ? proximity[distance[i]] : 0;
        if (!distance[i]) impact[i] = 0;
    }
    return { level, proximity: distance, impact };
}
