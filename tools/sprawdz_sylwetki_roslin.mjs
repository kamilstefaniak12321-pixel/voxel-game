import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makePlaneModel } from '../src/rendering/PlaneModelGeometry.js';
import { getRiverPlantFaces } from '../src/rendering/RiverPlantGeometry.js';

function model(name) {
    const url = new URL(`../assets/models/rosliny/${name}/model.json`, import.meta.url);
    return JSON.parse(readFileSync(url, 'utf8'));
}

const mature = name => model(name).etapy.at(-1).polrealistyczny;

for (const name of ['borowka', 'jezyna', 'chili', 'truskawka', 'leszczyna']) {
    const spec = mature(name);
    for (let i = 0; i < 8; ++i) {
        const faces = makePlaneModel(spec, name, i);
        assert.ok(faces.some(face => face.weights.includes(0)), `${name} bez zakorzenienia`);
        // Dwie strony karty opisują ten sam owoc. Miejsce zaczepienia
        // wyznacza środek górnej krawędzi bez względu na obrót karty.
        const fruit = faces.filter((face, index) => index % 2 === 0 &&
            face.uv.every(([u,v]) => u >= 10/16 && v >= 8/16));
        const positions = fruit.map(({ vertices: [a, b] }) =>
            a.map((n, axis) => ((n + b[axis]) / 2).toFixed(5)).join());
        assert.equal(new Set(positions).size, spec.kwiat.ile, `${name} ma nakładające się owoce`);
    }
}

// Oś obu kart dzwonka powinna zaczynać się dokładnie na końcu
// łodygi, nawet gdy podmuch porusza kwiatem.
const bell = mature('dzwonek');
const top = ({ vertices: [a, b] }) => a.map((n, i) => (n + b[i]) / 2);
for (let variant = 0; variant < 8; variant++) {
    const faces = makePlaneModel(bell, 'dzwonek', variant).filter((_, i) => i % 2 === 0);
    const stems = faces.filter(f => f.uv.every(([u, v]) => u >= 8/16 && u <= 10/16 && v >= 8/16));
    const flowers = faces.filter(f => f.uv.every(([u, v]) => u <= 8/16 && v <= 8/16));
    assert.equal(flowers.length, 2 * bell.lodygi.ile);
    for (const flower of flowers) {
        assert.ok(stems.some(s => s.weights[0] === flower.weights[0] &&
            top(s).every((n, i) => Math.abs(n - top(flower)[i]) < 1e-8)), 'Oderwany kwiat dzwonka');
    }
}

const fern = mature('paproc');
const forest = model('wysoka-trawa').warianty.lesna.polrealistyczny;
for (let variant = 0; variant < 8; ++variant) {
    const grass = makePlaneModel(forest, 'lesna', variant);
    assert.equal(grass.length, forest.liscie.ile * 2, 'Zwykła trawa leśna wymaga jednej karty na liść');
    const faces = makePlaneModel(fern, 'paproc', variant);
    assert.equal(faces.length, fern.liscie.ile * 4);
    for (let i = 0; i < faces.length; i += 4) {
        const lower = faces[i], upper = faces[i + 2];
        for (const j of [0,1]) {
            assert.equal(lower.weights[j + 2], 0);
            assert.equal(lower.weights[j], upper.weights[j + 2]);
            assert.deepEqual(lower.uv[j], upper.uv[j + 2]);
            const gap = lower.vertices[j].map((n, k) => n - upper.vertices[j + 2][k]);
            assert.ok(Math.hypot(...gap) < 1e-8, 'Przerwa na zgięciu liścia');
        }
    }
}

for (const kind of ['lily', 'milfoil', 'duckweed']) {
    const shapes = new Set();
    for (let variant = 0; variant < 8; ++variant) {
        shapes.add(JSON.stringify(getRiverPlantFaces(kind, variant, true).map(face => face.vertices)));
    }
    assert.equal(shapes.size, 8, `${kind} powtarza geometrię`);
}

console.log('OK: zakorzenienie i rozstaw owoców, zwis dzwonków, zgięcia paproci oraz odmiany roślin wodnych.');
