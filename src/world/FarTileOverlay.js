// Warstwy odwiedzonych chunków i podsumowania zapisów przykrywają bazę
// generatora. Worker i ścieżka bez wątków składają z nich te same bufory.
import { CHUNK_HEIGHT, CHUNK_SIZE } from '../config.js';
import { getBlockTypeById, getLiquidKindId, isLiquidId, isSolidId } from '../blocks/BlockRegistry.js';
import { surfaceMaterialId } from '../rendering/SurfaceMaterials.js';
import { WATER_MAX_DEPTH } from '../rendering/WaterOptics.js';
import { readFarLayerColumn } from './SavedChunkSurface.js';
import { BLOCK_KINDS, GRASS_KINDS, KINDS, kindIndex, meshFarTile, samplePosition } from './farSamples.js';
import { appendFarVegetation } from './farVegetation.js';
import { clipFarVegetation, indexFarLeaves, matchesFarLeaf } from './FarVegetationCoverage.js';

function surface(id, top) {
    const material = getBlockTypeById(id);
    return { top, kind: BLOCK_KINDS[material] ?? 'grass', material };
}

function surfaceAtColumn(source, column) {
    if (source.heights) {
        const top = source.heights[column];
        return top ? surface(source.materials[column], top) : { top: 0, kind: 'rock' };
    }
    const columns = CHUNK_SIZE * CHUNK_SIZE;
    const height = Math.min(CHUNK_HEIGHT, Math.floor(source.length / columns));
    for (let y = height - 1; y >= 0; y--) {
        const id = source[y * columns + column];
        if (isSolidId(id) || isLiquidId(id)) return surface(getLiquidKindId(id) || id, y + 1);
    }
    return { top: 0, kind: 'rock' };
}

export function modifiedSurfaceAt(x, z, modified) {
    const cx = Math.floor(x / CHUNK_SIZE), cz = Math.floor(z / CHUNK_SIZE);
    const source = modified.get(`${cx},${cz}`);
    return source ? surfaceAtColumn(source, (z - cz * CHUNK_SIZE) * CHUNK_SIZE + x - cx * CHUNK_SIZE) : null;
}

function overlaySamples(raw, tile, sources, vegetation) {
    const leafBuckets = indexFarLeaves(vegetation, sources.modified, sources.layers);
    const heights = raw.heights.slice(), kinds = raw.kinds.slice(), materialIds = raw.materialIds.slice();
    let waterDepths = raw.waterDepths?.slice();
    const width = tile.cells + 2;
    const columns = sources.layers.size ? new Array(width * width) : null;
    for (let row = 0; row < width; row++) {
        const z = samplePosition(tile.z0, row - 1, tile.spacing), cz = Math.floor(z / CHUNK_SIZE);
        for (let col = 0; col < width; col++) {
            const x = samplePosition(tile.x0, col - 1, tile.spacing), cx = Math.floor(x / CHUNK_SIZE);
            const key = `${cx},${cz}`, detailed = sources.layers.get(key);
            const source = detailed ?? sources.modified.get(key);
            if (!source) continue;
            const local = (z - cz * CHUNK_SIZE) * CHUNK_SIZE + x - cx * CHUNK_SIZE;
            const i = row * width + col;
            const top = surfaceAtColumn(source, local);
            const bucket = leafBuckets.get(key);
            if (bucket && matchesFarLeaf(vegetation, bucket, x, top.top - 1, z,
                source.materials?.[local] ?? surfaceMaterialId(top.material))) continue;
            const baseKind = KINDS[raw.kinds[i]];
            // Prawdziwy blok trawy ma jeden ID. Zachowaj klimatyczny odcień
            // generatora zarówno na wierzchu, jak i na ścianie jego warstwy.
            const tint = GRASS_KINDS.includes(baseKind) ? baseKind : 'grass';
            const material = top.material === 'grass' ? tint : top.material ?? top.kind;
            heights[i] = top.top;
            kinds[i] = kindIndex(top.material === 'grass' ? tint : top.kind);
            materialIds[i] = surfaceMaterialId(material);
            const runs = detailed && readFarLayerColumn(detailed, local);
            if (top.kind === 'water') {
                waterDepths ??= new Uint8Array(width * width);
                // Pełna warstwa zna dno po edycji. Dawny skrót zapisu ma
                // tylko wierzch, więc zachowujemy dno z generatora.
                const floor = runs ? runs[runs.length - 3] : raw.heights[i] - waterDepths[i];
                waterDepths[i] = Math.min(WATER_MAX_DEPTH, Math.max(1, top.top - floor));
            }
            if (!detailed) continue;
            const segments = [];
            for (let at = 0; at < runs.length; at += 3) {
                const id = runs[at + 2], type = getBlockTypeById(id);
                const kind = type === 'grass' ? tint : BLOCK_KINDS[type] ?? 'grass';
                segments.push(runs[at], runs[at + 1], kindIndex(kind), type === 'grass' ? surfaceMaterialId(tint) : id);
            }
            columns[i] = segments;
        }
    }
    return { heights, kinds, materialIds, waterDepths, columns };
}

export function meshFarSources(raw, tile, colors, albedo, scratch, sources) {
    const vegetation = raw.vegetation && sources
        ? clipFarVegetation(raw.vegetation, sources.modified, sources.layers) : raw.vegetation;
    const samples = sources ? overlaySamples(raw, tile, sources, vegetation) : raw;
    const base = meshFarTile(samples.heights, samples.kinds, tile.cells, tile.spacing,
        colors, scratch, samples.materialIds, albedo, samples.columns, samples.waterDepths);
    const mesh = appendFarVegetation(base, vegetation, tile.x0, tile.z0, colors, albedo, null, null, tile.spacing * tile.cells);
    mesh.bounds = farMeshBounds(mesh);
    return mesh;
}

// Dokładnie ten sam środek i promień co w BufferGeometry.computeBoundingSphere.
// Pomiary gotowych buforów (także koron drzew) wykonuje wątek składający kafel.
export function farMeshBounds({ positions, colors }) {
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity, dryMaxY = -Infinity;
    for (let p = 0; p < positions.length; p += 4) {
        const x = positions[p], y = positions[p + 1], z = positions[p + 2];
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
        if (colors[p + 3] >= 75) dryMaxY = Math.max(dryMaxY, y);
    }
    const cx = (minX + maxX) * .5, cy = (minY + maxY) * .5, cz = (minZ + maxZ) * .5;
    let radiusSq = 0;
    for (let p = 0; p < positions.length; p += 4) {
        const dx = positions[p] - cx, dy = positions[p + 1] - cy, dz = positions[p + 2] - cz;
        radiusSq = Math.max(radiusSq, dx * dx + dy * dy + dz * dz);
    }
    return { minX, minY, minZ, maxX, maxY, maxZ, dryMaxY, radius: Math.sqrt(radiusSq) };
}
