import { CHUNK_SIZE } from '../config.js';
import { getBlockDefinition, getBlockTypeById, isLeavesId } from '../blocks/BlockRegistry.js';

export const VEGETATION_STRIDE = 12;
const columns = CHUNK_SIZE * CHUNK_SIZE;

// A cut may leave a stump at the anchor. A procedural crown extending past
// the saved chunk should only survive if that same species still has foliage
// inside the actual crown footprint in the authoritative chunk.
function crownInChunk(data, start, end, source, cx, cz) {
    if (!source?.heights && !ArrayBuffer.isView(source)) return true;
    const originX = cx * CHUNK_SIZE, originZ = cz * CHUNK_SIZE;
    const log = getBlockDefinition(getBlockTypeById(data[start + 6]));
    const species = log?.tree;
    if (!species) return true;
    const isLeaf = id => {
        const block = id && getBlockDefinition(getBlockTypeById(id));
        return block?.part === 'leaves' && block.tree === species;
    };
    let sampled = false, visibleSurface = false;
    for (let at = start; at < end; at += VEGETATION_STRIDE) {
        if (!isLeaf(data[at + 6])) continue;
        const minX = Math.max(0, data[at] - originX);
        const maxX = Math.min(CHUNK_SIZE, data[at + 3] - originX);
        const minZ = Math.max(0, data[at + 2] - originZ);
        const maxZ = Math.min(CHUNK_SIZE, data[at + 5] - originZ);
        // Proxies and real crowns have slightly different outlines.
        const lowY = Math.max(0, data[at + 1] - 2), highY = data[at + 4] + 2;
        for (let z = minZ; z < maxZ; z++) for (let x = minX; x < maxX; x++) {
            sampled = true;
            const column = z * CHUNK_SIZE + x;
            if (source.layerOffsets) {
                for (let i = source.layerOffsets[column]; i < source.layerOffsets[column + 1]; i += 3) {
                    if (source.layerRuns[i] >= highY) break;
                    if (source.layerRuns[i + 1] > lowY && isLeaf(source.layerRuns[i + 2])) return true;
                }
            } else if (source.heights) {
                // Older surface-only records cannot see through an overhang.
                if (source.heights[column] <= highY) {
                    visibleSurface = true;
                    if (source.heights[column] > lowY && isLeaf(source.materials[column])) return true;
                }
            } else {
                const top = Math.min(highY, Math.floor(source.length / columns));
                for (let y = lowY; y < top; y++) if (isLeaf(source[y * columns + column])) return true;
            }
        }
    }
    // Keep a completely hidden crown conservatively. A single tall roof
    // column next to an otherwise empty stump is not evidence of a tree.
    return !sampled || Boolean(source.heights && !source.layerOffsets && !visibleSurface);
}

// Clip only the part of a box actually covered by authoritative geometry.
// A change in another chunk inside the species' *possible* reach can leave
// every box untouched. Tiles without an overlay reuse the worker's buffer.
export function clipFarVegetation(data, modified, layers) {
    if (!modified?.size && !layers?.size) return data;
    let result;
    const beginChange = at => { result ??= Array.from(data.subarray(0, at)); };
    for (let start = 0; start < data.length;) {
        const treeX = data[start + 8], treeZ = data[start + 9];
        const cx = Math.floor(treeX / CHUNK_SIZE), cz = Math.floor(treeZ / CHUNK_SIZE);
        const key = cx + ',' + cz;
        let end = start + VEGETATION_STRIDE;
        const home = modified?.get(key);
        if (data[start + 10] === 0) {
            // Actual solid/liquid layers omit grass blades. Preserve the
            // usual sparse ground cover except in explicitly edited chunks.
            if (home == null) result?.push(...data.subarray(start, end));
            else beginChange(start);
            start = end;
            continue;
        }
        while (end < data.length && data[end + 10] !== 0 &&
            data[end + 8] === treeX && data[end + 9] === treeZ) end += VEGETATION_STRIDE;
        const crownStates = new Map();
        const hasCrown = (gx, gz, chunkKey, source) => {
            if (!crownStates.has(chunkKey)) {
                crownStates.set(chunkKey, crownInChunk(data, start, end, source, gx, gz));
            }
            return crownStates.get(chunkKey);
        };
        const covered = (gx, gz) => {
            const chunkKey = gx + ',' + gz;
            if (layers?.get(chunkKey)) return true;
            const source = modified?.get(chunkKey);
            if (!source) return false;
            // A top-only source may miss a living tree entirely at spacing
            // four or eight. Keep its proxy if its actual crown survives.
            return source === true || !hasCrown(gx, gz, chunkKey, source);
        };
        for (let at = start; at < end; at += VEGETATION_STRIDE) {
            const left = data[at], right = data[at + 3], front = data[at + 2], back = data[at + 5];
            const cx0 = Math.floor(left / CHUNK_SIZE), cx1 = Math.ceil(right / CHUNK_SIZE) - 1;
            const cz0 = Math.floor(front / CHUNK_SIZE), cz1 = Math.ceil(back / CHUNK_SIZE) - 1;
            let occupied = 0;
            for (let gz = cz0; gz <= cz1; gz++) for (let gx = cx0; gx <= cx1; gx++) {
                if (covered(gx, gz)) occupied++;
            }
            if (occupied === (cx1 - cx0 + 1) * (cz1 - cz0 + 1)) { beginChange(at); continue; }
            if (home && !hasCrown(cx, cz, key, layers?.get(key) ?? home)) { beginChange(at); continue; }
            if (!occupied) {
                result?.push(...data.subarray(at, at + VEGETATION_STRIDE));
                continue;
            }
            beginChange(at);
            for (let gz = cz0; gz <= cz1; gz++) for (let gx = cx0; gx <= cx1; gx++) {
                if (covered(gx, gz)) continue;
                result.push(Math.max(left, gx * CHUNK_SIZE), data[at + 1], Math.max(front, gz * CHUNK_SIZE),
                    Math.min(right, (gx + 1) * CHUNK_SIZE), data[at + 4], Math.min(back, (gz + 1) * CHUNK_SIZE),
                    ...data.subarray(at + 6, at + VEGETATION_STRIDE));
            }
        }
        start = end;
    }
    return result ? Float32Array.from(result) : data;
}

// Adjacent tiles may select different detail levels independently. Each owns
// half-open X/Z bounds, including geometry whose trunk lives across a seam.
export function clipVegetationToTile(data, x0, z0, size) {
    const x1 = x0 + size, z1 = z0 + size;
    let result;
    for (let at = 0; at < data.length; at += VEGETATION_STRIDE) {
        if (data[at] >= x0 && data[at + 3] <= x1 && data[at + 2] >= z0 && data[at + 5] <= z1) {
            result?.push(...data.subarray(at, at + VEGETATION_STRIDE));
            continue;
        }
        result ??= Array.from(data.subarray(0, at));
        const left = Math.max(x0, data[at]), right = Math.min(x1, data[at + 3]);
        const front = Math.max(z0, data[at + 2]), back = Math.min(z1, data[at + 5]);
        if (left < right && front < back) {
            result.push(left, data[at + 1], front, right, data[at + 4], back,
                ...data.subarray(at + 6, at + VEGETATION_STRIDE));
        }
    }
    return result ? Float32Array.from(result) : data;
}

// Top-only saves can mistake a tree top for solid ground all the way down
// to the terrain. Only matching leaf samples inside a retained crown can use
// the generator's ground below it. Logs, planks and roofs always own their
// saved surface, even when the player builds right inside a natural tree.
export function indexFarLeaves(data, modified, layers) {
    const buckets = new Map();
    if (!data?.length || !modified?.size) return buckets;
    for (let at = 0; at < data.length; at += VEGETATION_STRIDE) {
        if (!isLeavesId(data[at + 6])) continue;
        for (let cz = Math.floor(data[at + 2] / CHUNK_SIZE); cz < Math.ceil(data[at + 5] / CHUNK_SIZE); cz++) {
            for (let cx = Math.floor(data[at] / CHUNK_SIZE); cx < Math.ceil(data[at + 3] / CHUNK_SIZE); cx++) {
                const key = cx + ',' + cz;
                if (!modified.get(key) || layers?.get(key)) continue;
                let bucket = buckets.get(key);
                if (!bucket) buckets.set(key, bucket = []);
                bucket.push(at);
            }
        }
    }
    return buckets;
}

export function matchesFarLeaf(data, bucket, x, y, z, id) {
    return bucket?.some(at => data[at + 6] === id &&
        x >= data[at] && x < data[at + 3] && z >= data[at + 2] && z < data[at + 5] &&
        y >= data[at + 1] - 2 && y < data[at + 4] + 2);
}
