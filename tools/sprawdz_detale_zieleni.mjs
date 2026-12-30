// node tools/sprawdz_detale_zieleni.mjs
import assert from 'node:assert/strict';
import { PLANT_MODELS } from '../src/blocks/plantModels.js';
import { createPixelPlant } from '../src/rendering/PixelPlantBuilder.js';
import { makeTuftTemplate } from '../src/rendering/TuftGeometry.js';
import { getFruitBushFaces } from '../src/rendering/FruitBushGeometry.js';

// Rozkładamy połączone prostokąty z powrotem na piksele. Nawet przy
// ostrym łuku sąsiednie wiersze muszą mieć wspólną krawędź.
const palette = { leaf: [48, 96, 38], flower: [224, 97, 82] };
for (const spread of [-5, -3, -1, 0, 1, 3, 5]) {
    for (const height of [3, 5, 9, 18]) {
        const model = createPixelPlant(palette, false, 0, height / 16);
        model.sheet(2, 0, ({ leaf }) => leaf(0, 0, spread, height, 'leaf'), 1);
        const rows = Array.from({ length: height }, () => new Set());
        for (const { vertices } of model.finish()) {
            const xs = vertices.map(p => p[0] * 16), ys = vertices.map(p => p[1] * 16);
            for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
                for (let x = Math.min(...xs); x < Math.max(...xs); x++) rows[y].add(x);
            }
        }
        assert.ok(rows[0].has(0) && rows.at(-1).has(spread));
        for (let y = 1; y < height; y++) assert.ok([...rows[y]].some(x => rows[y-1].has(x)));
    }
}

// Cieniowanie korzysta z gotowych powierzchni. Kolor kwiatu pozostaje
// tą samą tablicą, po której TuftAnimation rozpoznaje płatki przy zbiorze.
const tips = new Set();
for (let variant = 0; variant < 8; variant++) {
    const model = createPixelPlant(palette, false, 0, 1, null, variant);
    model.sheet(2, 0, ({ rect }) => {
        rect(0, 0, 3, 2, 'leaf');
        rect(0, 12, 3, 2, 'leaf');
        rect(1, 14, 1, 2, 'flower');
    }, 1);
    const faces = model.finish();
    assert.equal(faces.length, 3);
    const [base, tip, bloom] = faces;
    assert.ok(base.color[1] < tip.color[1]);
    assert.ok(base.color[0] / base.color[2] < tip.color[0] / tip.color[2]);
    assert.equal(bloom.color, palette.flower);
    tips.add(tip.color.join(','));
}
assert.equal(tips.size, 8);
assert.deepEqual(palette.leaf, [48, 96, 38]);

// Budżety z wersji 1.72 dla gęstych kęp.
for (const [id, budget] of [['krotka-trawa', 111], ['wysoka-trawa', 252], ['paproc', 581]]) {
    const tuft = PLANT_MODELS.find(m => m.id === id).stages[0].detailed.tuft;
    const shapes = new Set();
    for (let variant = 0; variant < 8; variant++) {
        const faces = makeTuftTemplate(tuft, variant);
        assert.ok(faces.length <= budget, id + ' przekracza budżet');
        assert.ok(faces.some(face => face.weights.includes(0)));
        assert.ok(faces.every(face => face.color.every(c => Number.isInteger(c) && c >= 0 && c <= 255)));
        shapes.add(JSON.stringify(faces.map(f => f.vertices)));
    }
    assert.equal(shapes.size, 8);
}

for (const id of ['strawberry', 'chili', 'blackberry', 'hazel']) {
    const leaves = getFruitBushFaces(id, 'empty').filter(face => face.uv);
    const core = leaves.filter(face => face.partIndex < 6).flatMap(face => face.vertices);
    const levels = core.map(p => p[1]);
    const width = y => {
        const xs = core.filter(p => p[1] === y).map(p => p[0]);
        return Math.max(...xs) - Math.min(...xs);
    };
    assert.ok(width(Math.max(...levels)) > width(Math.min(...levels)), id + ' ma płaski profil korony');
    assert.ok(new Set(leaves.map(f => f.color.join(','))).size >= 3);
}
console.log('OK: ciągłość liści, światło, palety kwiatów, odmiany traw i paproci, pokrój krzaków owocowych.');
