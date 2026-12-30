// node tools/sprawdz_kotwice_roslin.mjs
import assert from 'node:assert/strict';
import { BLOCK_TYPES } from '../src/blocks/BlockRegistry.js';
import { PLANT_MODELS } from '../src/blocks/plantModels.js';
import { getRiverPlantFaces } from '../src/rendering/RiverPlantGeometry.js';
import { getBushyGrassFaces } from '../src/rendering/BushyGrassGeometry.js';
import { createPixelPlant } from '../src/rendering/PixelPlantBuilder.js';
import { makePlaneModel } from '../src/rendering/PlaneModelGeometry.js';
import { makeTuftTemplate } from '../src/rendering/TuftGeometry.js';

let count = 0, hanging = 0, moving = 0;
const carpetLayers = new Map();
function check(faces, label, tuft, joint = false) {
    assert.ok(faces.length, label);
    for (const { vertices, weights } of faces) {
        for (let i = 0; i < vertices.length; i++) {
            const y = vertices[i][1], w = weights[i];
            count++;
            assert.ok(Number.isInteger(w) && w >= 0 && w <= 255, label);
            if ((y <= 0 && !joint) || tuft?.coating || tuft?.bracket) assert.equal(w, 0, label);
            if (!tuft?.carpet) continue;
            if (y < 0) hanging++;
            if (y <= .5 / 16) assert.equal(w, 0, label);
            else {
                assert.ok(w > 0 && w < 40, label);
                moving++;
            }
            if (carpetLayers.has(y)) assert.equal(w, carpetLayers.get(y), label);
            carpetLayers.set(y, w);
        }
    }
}

// Sprawdź wartości przed przesłaniem do bufora bajtów. W teście samego
// Uint8Array zawinięte ujemne liczby wyglądałyby jak poprawne wagi.
const panel = createPixelPlant({ leaf: [64, 112, 52] }, false, 0, .3);
panel.sheet(2, 0, ({ rect }) => rect(0, -16, 1, 32, 'leaf'));
check(panel.finish(), 'odcinek pod i nad nasadą');

for (let variant = 0; variant < 8; variant++) {
    for (const { id, stages, variants } of PLANT_MODELS) {
        for (const { simple, semi, detailed } of [...stages, ...(variants ?? [])]) {
            if (simple) check(makePlaneModel({ krzyz: { rozmiar: simple.size ?? 16 } }, simple.texture, variant), id);
            if (semi) check(makePlaneModel(semi.spec, semi.texture, variant), id);
            if (detailed) check(makeTuftTemplate(detailed.tuft, variant), id, detailed.tuft);
        }
    }
    for (const tall of [true, false]) for (let detail = 0; detail <= 2; detail++) {
        check(getBushyGrassFaces(tall, variant, detail), 'trawa kępiasta');
    }
    for (const { riverPlant } of Object.values(BLOCK_TYPES)) {
        if (!riverPlant) continue;
        const { kind, waterlogged, tuft } = riverPlant;
        const masks = tuft?.carpet ? [0, 15, 240, 3840] : tuft?.coating ? [63] : tuft?.bracket ? [15]
            : kind.startsWith('kelp_') ? [0, 1] : [0];
        for (const mask of masks) {
            // Styk kolejnych segmentów wodorostu porusza się razem z łodygą.
            check(getRiverPlantFaces(kind, variant, waterlogged, tuft, mask), kind, tuft, mask === 1);
        }
    }
}
assert.ok(hanging && moving);
console.log('OK: zakotwiczenie roślin,', count, 'wierzchołków,', hanging, 'na zwisach i', moving, 'ruchomych ponad dywanem.');
