// ------------------------------------------------------------
// ILE WARSTW CHUNKA ZAPISAĆ (1.44.0)
//
// Świat ma 346 bloków wysokości, a teren zwykle kończy się dużo niżej.
// Zapis chunka sięga do najwyższej warstwy z jakimkolwiek blokiem
// (co najmniej 1) - powietrza nad nią nie zapisujemy. Chunk.loadBlocks
// dopełnia krótszy zapis powietrzem; tak samo czyta zapisy sprzed 1.44.0
// (128 warstw) i sprzed 0.x (64).
//
// Warstwy liczy się z bloków, nie z chunk.maxY - żaden blok wpisany do
// tablicy z pominięciem setId nie może zniknąć z zapisu.
// ------------------------------------------------------------

import { CHUNK_SIZE } from '../config.js';

const LAYER = CHUNK_SIZE * CHUNK_SIZE;

export function usedLayers(blocks) {
    for (let y = Math.floor(blocks.length / LAYER) - 1; y > 0; y--) {
        const start = y * LAYER;
        for (let i = start; i < start + LAYER; i++) if (blocks[i] !== 0) return y + 1;
    }
    return 1;
}

// Bloki do zapisu: widok tablicy (bez kopii) do najwyższej użytej warstwy.
export function trimmedBlocks(blocks) {
    return blocks.subarray(0, usedLayers(blocks) * LAYER);
}
