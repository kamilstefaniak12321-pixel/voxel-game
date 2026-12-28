// node tools/sprawdz_szuwary.mjs
import assert from 'node:assert/strict';
import { PLANT_MODELS, PLANT_MODEL_ERRORS } from '../src/blocks/plantModels.js';
import { makePlaneModel } from '../src/rendering/PlaneModelGeometry.js';
import { getRiverPlantFaces } from '../src/rendering/RiverPlantGeometry.js';
import { WATER_SURFACE } from '../src/config.js';

assert.deepEqual(PLANT_MODEL_ERRORS, []);
const types = new Map([
    ['reed', 'kepka:model:trzcina:0'], ['cattail', 'cattail'], ['cattail_water', 'cattail'],
    ['river_sedge', 'sedge'], ['purple_loosestrife', 'loosestrife']
]);
const height = faces => Math.max(...faces.flatMap(face => face.vertices.map(p => p[1])));
const top = face => face.vertices.slice(0, 2);
const bottom = face => face.vertices.slice(2);
const midpoint = ([a, b]) => a.map((n, i) => (n + b[i]) / 2);
const same = (a, b) => a.every((n, i) => Math.abs(n - b[i]) < 1e-8);

for (const model of PLANT_MODELS) for (const [index, stage] of model.stages.entries()) {
    if (!types.has(stage.type)) continue;
    const kind = types.get(stage.type);
    types.delete(stage.type);
    const { spec, texture } = stage.semi;
    const heights = [];
    for (let variant = 0; variant < 8; variant++) {
        const faces = makePlaneModel(spec, texture, variant, index * 31 + model.id.length);
        const detailed = getRiverPlantFaces(kind, variant, stage.type === 'cattail_water', stage.detailed?.tuft);
        assert.ok(faces.length <= 88 && detailed.length <= 330, 'Budżet modelu ' + stage.type);
        for (const mesh of [faces, detailed]) {
            assert.ok(mesh.some(face => face.vertices.some(p => p[1] === 0)));
            assert.ok(height(mesh) < 2);
            if (stage.type === 'cattail_water') assert.ok(height(mesh) > WATER_SURFACE + 0.4);
            for (const face of mesh) face.vertices.forEach(([x, y, z], i) => {
                assert.ok(y >= 0 && Math.max(Math.abs(x), Math.abs(z)) <= 0.65);
                if (y === 0) assert.equal(face.weights[i], 0);
            });
        }
        heights.push(height(faces));

        // Dwie strony każdej karty. Sprawdzamy przody, żeby lustrzane
        // odbicie prawej i lewej krawędzi nie udawało złączonego liścia.
        const cards = faces.filter((_, i) => i % 2 === 0);
        const blades = cards.filter(face => face.uv.every(([u, v]) => u <= 0.5 && v >= 0.5));
        if (spec.liscie.uklad === 'szuwar') {
            assert.ok(blades.length >= 10 && blades.length % 2 === 0);
            for (let i = 0; i < blades.length; i += 2) {
                const lower = blades[i], upper = blades[i + 1];
                assert.ok(bottom(lower).every(p => p[1] === 0));
                assert.deepEqual(new Float32Array(top(lower).flat()), new Float32Array(bottom(upper).flat()));
                assert.deepEqual(lower.uv.slice(0, 2), upper.uv.slice(2));
                assert.deepEqual(lower.weights.slice(0, 2), upper.weights.slice(2));
                const lowerHeight = midpoint(top(lower))[1];
                assert.ok(midpoint(top(upper))[1] < 2 * lowerHeight, 'Zewnętrzna część opada');
            }
        } else {
            assert.equal(spec.liscie.uklad, 'parami');
            const stems = cards.filter(f => f.uv.every(([u]) => u >= 0.5 && u <= 10 / 16));
            for (let i = 0; i < blades.length; i += 2) {
                const start = midpoint(bottom(blades[i]));
                assert.ok(same(start, midpoint(bottom(blades[i + 1]))));
                assert.ok(stems.some(stem => {
                    const a = midpoint(bottom(stem)), b = midpoint(top(stem));
                    const t = (start[1] - a[1]) / (b[1] - a[1]);
                    return t >= -1e-8 && t <= 1.00000001 && same(start, a.map((n, k) => n + (b[k] - n) * t));
                }), 'Para liści styka się z łodygą');
            }
        }
    }
    assert.ok(Math.max(...heights) - Math.min(...heights) > 0.13, stage.type + ' — zmienność kęp');
}
assert.equal(types.size, 0);
console.log('OK — 5 modeli szuwarów, 8 odmian, dwa poziomy szczegółowości, ruch i łączenia liści.');
