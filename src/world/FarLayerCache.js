import { summarizeFarLayers, refreshFarLayerColumns } from './SavedChunkSurface.js';

// Even a pathological chunk fits in 10.5 KiB of typed arrays (six runs per
// column). The cache never keeps a live Chunk or the full voxel array alive.
export const MAX_FAR_LAYER_CHUNKS = 256;

export class FarLayerCache {
    constructor(limit = MAX_FAR_LAYER_CHUNKS, onForget = null) {
        this.onForget = onForget;
        this.limit = limit;
        this.entries = new Map();
        this.arrayTokens = new WeakMap();
    }

    // Plain Map-backed saves (including network clients) have no revision API.
    // Its replacement array changes identity; an in-place network edit calls
    // World.invalidateFarLayerSource. A token cannot retain the large array.
    savedRevision(store, key) {
        if (store.revision) return store.revision(key);
        const blocks = store.get(key);
        if (!blocks) return undefined;
        let token = this.arrayTokens.get(blocks);
        if (!token) {
            token = {};
            this.arrayTokens.set(blocks, token);
        }
        return token;
    }

    read(world, cx, cz) {
        const key = world.chunkKey(cx, cz), chunk = world.chunks.get(key);
        const revision = chunk ? (chunk.farLayerToken ??= {}) : this.savedRevision(world.savedChunks, key);
        const old = this.entries.get(key);
        if (old && old.revision === revision) {
            if (old.dirty?.size && chunk) refreshFarLayerColumns(old.source, chunk.blocks, old.dirty, chunk.maxY);
            // Seen terrain ages out by use, independently of the main chunk LRU.
            this.entries.delete(key);
            this.entries.set(key, old);
            return old.source;
        }
        if (!chunk && !revision) return null;
        const blocks = chunk ? chunk.blocks : world.savedChunks.get(key);
        const source = summarizeFarLayers(blocks, chunk?.maxY);
        if (!chunk) world.savedChunks.releaseDecoded?.(key);
        if (source) this.put(key, revision, source);
        return source;
    }

    put(key, revision, source) {
        this.entries.delete(key);
        this.entries.set(key, { revision, source });
        if (this.entries.size > this.limit) {
            const [first, entry] = this.entries.entries().next().value;
            this.entries.delete(first);
            // Only previously visited natural terrain disappears on eviction;
            // loaded chunks and saved edits still have an authoritative source.
            if (entry.revision === undefined) this.onForget?.(first);
        }
    }

    changed(key, column) {
        const entry = this.entries.get(key);
        if (entry) (entry.dirty ??= new Set()).add(column);
    }

    // The saved store may have re-encoded an edited chunk on unload. Re-key
    // the summary to that exact saved revision, or to undefined for virgin
    // terrain: it then survives ordinary unloading without pinning its blocks.
    unload(world, chunk, key) {
        // During a teleport many hundreds of chunks can leave at once. A
        // chunk already evicted from the horizon cache must not be rescanned
        // just to displace another one. Saved edits remain available on demand.
        if (!chunk.farLayerToken || this.entries.get(key)?.revision !== chunk.farLayerToken) {
            if (!chunk.modified) world.onFarChunkChanged?.(chunk.cx, chunk.cz, false);
            return;
        }
        const source = this.read(world, chunk.cx, chunk.cz);
        if (source) {
            const revision = this.savedRevision(world.savedChunks, key);
            this.put(key, revision, source);
        }
    }
}
