import assert from 'node:assert/strict';
import { MARINE_BLOCKS } from '../src/blocks/riverPlants.js';
import { getRiverPlantFaces, plantTransform } from '../src/rendering/RiverPlantGeometry.js';

const counts = {};
for (const [kind, definition] of Object.entries(MARINE_BLOCKS)) {
    assert.equal(definition.riverPlant.kind, kind);
    const coral = kind.startsWith('coral_');
    const shapes = new Set();
    for (let variant = 0; variant < 8; variant++) {
        const faces = getRiverPlantFaces(kind, variant, true);
        assert.equal(getRiverPlantFaces(kind, variant + 8, true), faces);
        counts[kind] = Math.max(counts[kind] ?? 0, faces.length);
        assert.ok(faces.length > 0 && faces.length <= (coral ? 210 : 76), kind);
        shapes.add(JSON.stringify(faces.map(face => face.vertices)));
        const transform = plantTransform(-17, variant + 4, -15, null, kind);
        let rooted = false, moves = false;
        const colors = new Set();
        for (const face of faces) {
            assert.equal(Math.hypot(...face.normal), 1);
            assert.equal(face.movement, coral ? 0 : 160);
            colors.add(face.color.join(','));
            assert.ok([...face.color, ...face.weights].every(v => Number.isInteger(v) && v >= 0 && v <= 255));
            for (const [i, [x, y, z]] of face.vertices.entries()) {
                const px = transform.x + transform.cos * x - transform.sin * z;
                const pz = transform.z + transform.sin * x + transform.cos * z;
                assert.ok([px, y, pz].every(v => v >= 0 && v <= 1 && Number.isInteger(v * 16)), kind);
                if (y === 0) rooted = true;
                if (y === 0 || coral) assert.equal(face.weights[i], 0);
                if (face.weights[i] > 0) moves = true;
            }
        }
        assert.ok(colors.size >= 3 && rooted);
        assert.equal(moves, !coral);
    }
    assert.ok(shapes.size >= 4, kind);
}
console.log('OK: rafa — 56 modeli, kolory, zakorzenienie i ruch, maksymalna liczba ścian', counts);
