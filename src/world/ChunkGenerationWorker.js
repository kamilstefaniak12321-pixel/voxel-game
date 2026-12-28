import { ChunkGenerationData, generationTransfers } from './ChunkGenerationData.js';

let generation;
self.onmessage = ({ data: message }) => {
    try {
        if (message.type === 'init') {
            generation = new ChunkGenerationData(message.terrain, message.seed, undefined, message.naturalTrees);
        } else if (message.type === 'chunk' && generation) {
            const data = generation.generate(message.cx, message.cz, message.saved, message.withFarLayers);
            self.postMessage({ type: 'chunk', id: message.id, data }, generationTransfers(data));
        }
    } catch (error) {
        self.postMessage({ type: 'error', id: message.id, message: String(error?.message ?? error) });
    }
};

// Imports of the plant/tree packs use top-level await in browsers. Messages
// sent while those imports are awaiting fetch can otherwise be lost before
// the handler above exists (the same handshake as FarTerrainWorker).
self.postMessage({ type: 'ready' });
