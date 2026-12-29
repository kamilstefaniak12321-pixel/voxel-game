import { Chunk } from './Chunk.js';
import { summarizeFarLayers } from './SavedChunkSurface.js';
import { TerrainGenerationCache, generationCacheStats } from './terrain/GenerationCache.js';

export class ChunkGenerationData extends TerrainGenerationCache {

    generate(cx, cz, saved, withFarLayers = false) {
        const started = performance.now();
        this.prepare();
        const chunk = new Chunk(cx, cz, undefined, { generationOnly: true });
        const loaded = saved !== undefined && chunk.loadBlocks(saved);
        if (loaded) {
            this.generator.fillFlow?.(chunk);
        } else {
            this.generator.generateChunk(chunk);
            chunk.updateSolidBelow();
        }
        return {
            farLayers: withFarLayers ? summarizeFarLayers(chunk.blocks, chunk.maxY) : null,
            cx, cz, blocks: chunk.blocks, flow: chunk.flow, tint: chunk.tint, biomes: chunk.biomes, habitats: chunk.habitats,
            flowBounds: chunk.flowBounds,
            waterBounds: chunk.waterBounds,
            blockCount: chunk.blockCount, maxY: chunk.maxY,
            solidBelow: chunk.solidBelow, growing: [...chunk.growing], torches: [...chunk.torches],
            modified: loaded, invalidSaved: saved !== undefined && !loaded,
            workerMs: performance.now() - started,
            resets: this.resets, cache: generationCacheStats(this.generator)
        };
    }
}

export function generationTransfers(data) {
    return [data.blocks, data.flow, data.flowBounds, data.tint, data.biomes, data.habitats, data.waterBounds,
        ...Object.values(data.farLayers ?? {})].filter(Boolean).map(array => array.buffer);
}
