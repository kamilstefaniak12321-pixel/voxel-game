import { TerrainGenerationCache } from './terrain/GenerationCache.js';

import { sampleFarTile, createMeshScratch } from './farSamples.js';
import { meshFarSources } from './FarTileOverlay.js';
import { createFarVegetationJob } from './farVegetation.js';

// ------------------------------------------------------------
// WĄTEK DALEKIEGO TERENU
//
// Liczy kafelki dalekiego terenu (farSamples.js) obok gry, w osobnym
// wątku przeglądarki - tysiące wywołań generatora terenu i składanie
// siatek nie zabierają czasu klatkom. Ma własną kopię generatora (ten
// sam typ terenu i seed - ten sam teren).
//
// Wiadomości:
//   { type: 'init', terrain, seed, naturalTrees } - nowy świat
//   { type: 'palette', colors, albedo }           - kolory i albedo kratek
//   { type: 'tile', id, x0, z0, spacing, cells }  - policz kafelek
//   { type: 'overlay', id, raw, sources, ... }    - nałóż bieżące zmiany na próbki
// Odpowiedzi:
//   { type: 'overlay', id, mesh }                - nowa geometria po edycji
//   { type: 'ready' }                    - wątek wczytany (wiadomości
//                                          wysłane wcześniej mogłyby
//                                          przepaść - gra czeka na to)
//   { type: 'tile', id, heights, kinds, materialIds, waterDepths, mesh }
//                                        - wysokości, rodzaje, materiały
//                                          kratek i gotowa siatka (bez
//                                          kolorów - null); tablice
//                                          przekazane bez kopiowania.
// ------------------------------------------------------------

function assemble(raw, tile) {
    if (scratch.cells < tile.cells) scratch = createMeshScratch(tile.cells);
    return meshFarSources(raw, tile, palette, albedoPalette, scratch, tile.sources);
}

function meshBuffers(mesh) {
    return [mesh.positions.buffer, mesh.normals.buffer, mesh.colors.buffer,
        mesh.surfaceAlbedo.buffer, mesh.indices.buffer, mesh.shadowIndices.buffer];
}

let generatorCache = null;

let palette = null;
let albedoPalette = null;

let scratch = createMeshScratch(32);


self.onmessage = (event) => {

    const message = event.data;


    if (message.type === 'init') {

        generatorCache = new TerrainGenerationCache(message.terrain, message.seed, undefined, message.naturalTrees);

        return;

    }


    if (message.type === 'palette') {

        palette = message.colors;
        albedoPalette = message.albedo;

        return;

    }


    if (message.type === 'overlay') {
        const mesh = assemble(message.raw, message);
        self.postMessage({ type: 'overlay', id: message.id, mesh }, meshBuffers(mesh));
        return;
    }

    if (message.type === 'tile' && generatorCache) {

        const generator = generatorCache.prepare();

        const { id, x0, z0, spacing, cells, vegetation: withVegetation = false } = message;

        const W = cells + 2;

        const heights = new Int16Array(W * W);
        const kinds = new Uint8Array(W * W);
        const materialIds = new Uint16Array(W * W);

        const waterDepths = sampleFarTile(generator, x0, z0, spacing, cells, heights, kinds,
            0, W, materialIds, withVegetation, message.refineRidges);

        const vegetation = withVegetation
            ? createFarVegetationJob(generator, x0, z0, cells * spacing, spacing, heights, kinds, cells).step().data
            : null;

        const transfer = [heights.buffer, kinds.buffer, materialIds.buffer];
        if (waterDepths) transfer.push(waterDepths.buffer);
        if (vegetation) transfer.push(vegetation.buffer);

        let mesh = null;

        if (palette) {

            mesh = assemble({ heights, kinds, materialIds, waterDepths, vegetation }, message);
            transfer.push(...meshBuffers(mesh));

        }

        self.postMessage({ type: 'tile', id, heights, kinds, materialIds, waterDepths, vegetation, mesh }, transfer);

    }

};


self.postMessage({ type: 'ready' });
