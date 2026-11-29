import { CHUNK_SIZE, CHUNK_HEIGHT } from '../config.js';
import { MAX_BLOCK_ID, TRUNCATED_PLANT_IDS, isSolidId, isLiquidId, isLeavesId, getLiquidKindId } from '../blocks/BlockRegistry.js';

// The same solid/liquid column rule used by FarTerrain, without retaining a
// full block array for every old player edit. IDs stay IDs, never atlas colors.
const surfaceIds = new Uint16Array(MAX_BLOCK_ID + 1);
const visible = new Uint8Array(MAX_BLOCK_ID + 1);
for (let id = 0; id <= MAX_BLOCK_ID; id++) {
    if (isSolidId(id) || isLiquidId(id)) {
        visible[id] = 1;
        surfaceIds[id] = getLiquidKindId(id) || id;
    }
}

export function farSurfaceId(id) {
    return surfaceIds[id] || 0;
}

export function summarizeSavedChunk(blocks) {
    if (!blocks) return null;
    const columns = CHUNK_SIZE * CHUNK_SIZE;
    // (Uint16: świat ma 346 bloków wysokości; stary zapis bywa niższy.)
    const heights = new Uint16Array(columns);
    const materials = new Uint16Array(columns);
    const top = Math.min(CHUNK_HEIGHT, Math.floor(blocks.length / columns)) - 1;
    for (let column = 0; column < columns; column++) {
        for (let y = top; y >= 0; y--) {
            const id = blocks[y * columns + column];
            if (!visible[id]) continue;
            heights[column] = y + 1;
            materials[column] = surfaceIds[id];
            break;
        }
    }
    return { heights, materials };
}

// Local horizon only. The saved world's compact first-surface index above
// remains one KiB/chunk regardless of how far the player has travelled.
export const MAX_FAR_COLUMN_RUNS = 6;
const COLUMNS = CHUNK_SIZE * CHUNK_SIZE;
const STRIDE = 3; // bottom (inclusive), top (exclusive), normalized block ID
const legacySurfaceIds = Uint16Array.from({ length: 256 }, (_, id) => surfaceIds[TRUNCATED_PLANT_IDS[id] || id]);

function readColumn(blocks, column, height, runs, result) {
    const ids = blocks instanceof Uint8Array ? legacySurfaceIds : surfaceIds;
    let length = 0, current = 0;
    for (let y = height - 1; y >= 0; y--) {
        const id = ids[blocks[y * COLUMNS + column]] || 0;
        if (id && id === current) {
            runs[length - STRIDE] = y;
        } else if (id) {
            runs[length++] = y;
            runs[length++] = y + 1;
            runs[length++] = id;
        }
        current = id;
    }
    if (length <= MAX_FAR_COLUMN_RUNS * STRIDE) {
        for (let i = length - STRIDE; i >= 0; i -= STRIDE) {
            result.push(runs[i], runs[i + 1], runs[i + 2]);
        }
        return;
    }
    // A cave-rich or player-built checkerboard must not explode the mesh.
    // Keep the largest openings first, then water/leaf boundaries, then the
    // upper material changes. Buried strata are cheaper to simplify than air.
    const cuts = [];
    for (let i = STRIDE; i < length; i += STRIDE) {
        const gap = runs[i - STRIDE] - runs[i + 1];
        const upper = runs[i - 1], lower = runs[i + 2];
        const distinct = isLiquidId(upper) !== isLiquidId(lower) || isLeavesId(upper) !== isLeavesId(lower);
        const priority = gap > 0 ? CHUNK_HEIGHT + gap : distinct ? 2 : 1;
        let slot = cuts.length;
        while (slot && cuts[slot - 1].priority < priority) slot--;
        if (slot < MAX_FAR_COLUMN_RUNS - 1) {
            cuts.splice(slot, 0, { index: i, priority });
            if (cuts.length >= MAX_FAR_COLUMN_RUNS) cuts.pop();
        }
    }
    cuts.sort((a, b) => b.index - a.index);
    let bottom = runs[length - STRIDE];
    for (const { index } of cuts) {
        result.push(bottom, runs[index + 1], runs[index + 2]);
        bottom = runs[index - STRIDE];
    }
    result.push(bottom, runs[1], runs[2]);
}

export function readFarLayerColumn(source, column) {
    return source.layerRuns.subarray(source.layerOffsets[column], source.layerOffsets[column + 1]);
}

// Unlike summarizeSavedChunk(), this is only built for nearby/visited chunks.
// Never mutate or transfer the live voxel buffer. Old short and byte-wide
// saves produce the same visible block IDs as loading them through Chunk.
export function summarizeFarLayers(blocks, maxY = CHUNK_HEIGHT) {
    if (!blocks || blocks.length % COLUMNS || blocks.length > COLUMNS * CHUNK_HEIGHT) return null;
    const height = Math.min(maxY, blocks.length / COLUMNS);
    const heights = new Uint16Array(COLUMNS), materials = new Uint16Array(COLUMNS);
    const layerOffsets = new Uint16Array(COLUMNS + 1), packed = [];
    const scratch = new Uint16Array(height * STRIDE);
    for (let column = 0; column < COLUMNS; column++) {
        readColumn(blocks, column, height, scratch, packed);
        if (packed.length > layerOffsets[column]) {
            heights[column] = packed[packed.length - 2];
            materials[column] = packed[packed.length - 1];
        }
        layerOffsets[column + 1] = packed.length;
    }
    return { heights, materials, layerOffsets, layerRuns: Uint16Array.from(packed) };
}

// Rescan just the columns touched by a group of block edits. Repacking at
// most six triples per column preserves the compact immutable worker layout.
export function refreshFarLayerColumns(source, blocks, dirty, maxY) {
    if (!dirty.size) return;
    const offsets = new Uint16Array(COLUMNS + 1), packed = [];
    const height = Math.min(maxY, blocks.length / COLUMNS), scratch = new Uint16Array(height * STRIDE);
    for (let column = 0; column < COLUMNS; column++) {
        if (dirty.has(column)) {
            readColumn(blocks, column, height, scratch, packed);
            const filled = packed.length > offsets[column];
            source.heights[column] = filled ? packed[packed.length - 2] : 0;
            source.materials[column] = filled ? packed[packed.length - 1] : 0;
        } else {
            const end = source.layerOffsets[column + 1];
            for (let i = source.layerOffsets[column]; i < end; i++) packed.push(source.layerRuns[i]);
        }
        offsets[column + 1] = packed.length;
    }
    source.layerOffsets = offsets;
    source.layerRuns = Uint16Array.from(packed);
    dirty.clear();
}
