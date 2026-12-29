import assert from 'node:assert/strict';
import { buildOceanAnimal } from '../src/rendering/OceanModels.js';

const axes = [0, 1, 2];
const near = (a, b) => Math.abs(a - b) < 1e-7;
function model(kind, budget) {
    const boxes = [];
    buildOceanAnimal(kind, (...box) => {
        assert.equal(box.length, 12);
        assert.ok(box.every(Number.isFinite));
        const [x, y, z, w, h, d, color, part, px, py, pz, alpha] = box;
        assert.ok(w > 0 && h > 0 && d > 0);
        assert.ok(Number.isInteger(color) && color >= 0 && color <= 0xffffff);
        assert.ok(Number.isInteger(part) && part >= 0 && part <= 3);
        assert.ok(alpha > 0 && alpha <= 1);
        boxes.push({
            lo: [x - w / 2, y - h / 2, z - d / 2],
            hi: [x + w / 2, y + h / 2, z + d / 2],
            pivot: [px, py, pz], color, part, alpha
        });
    });
    assert.ok(boxes.length > 0 && boxes.length <= budget);
    // Współpłaszczyznowe, nakładające się zewnętrzne ściany migoczą przy ruchu.
    for (const [i, a] of boxes.entries()) {
        for (const b of boxes.slice(i + 1)) {
            for (const axis of axes) {
                if (!near(a.lo[axis], b.lo[axis]) && !near(a.hi[axis], b.hi[axis])) continue;
                assert.ok(axes.some(k => k !== axis &&
                    Math.min(a.hi[k], b.hi[k]) - Math.max(a.lo[k], b.lo[k]) < 1e-7),
                    kind + ' — nakładające się ściany w osi ' + axis);
            }
        }
    }
    return boxes;
}

const turtle = model('turtle', 220);
assert.ok(turtle.every(b => b.alpha === 1));
assert.ok(new Set(turtle.map(b => b.color)).size >= 15);
assert.ok(turtle.some(b => b.hi[2] >= 0.80 && b.part === 3));
assert.ok(turtle.every(b => b.hi[2] < 0.84 && b.lo[2] > -0.75));
for (const part of [1, 2]) {
    const fins = turtle.filter(b => b.part === part);
    assert.equal(new Set(fins.map(b => b.pivot.join(','))).size, 2);
    for (const b of fins) {
        const [x, , z] = b.pivot;
        assert.ok(b.lo[0] * x > 0 && b.hi[0] * x > 0);
        assert.equal(Math.sign(z), part === 1 ? 1 : -1);
        assert.ok(fins.some(other => other.color === b.color && near(other.pivot[0], -x) &&
            near(other.lo[0], -b.hi[0]) && near(other.hi[0], -b.lo[0]) &&
            near(other.lo[1], b.lo[1]) && near(other.hi[2], b.hi[2])));
    }
    if (part === 1) assert.ok(fins.some(b => b.hi[0] > 0.9 && b.hi[0] < 1));
}

const jelly = model('jelly', 120);
assert.ok(jelly.every(b => b.alpha < 1 && b.lo[1] >= -0.96 && b.hi[1] <= 0.34));
const bell = jelly.filter(b => !b.part);
assert.ok(bell.some(b => b.alpha < 0.5 && b.hi[0] > 0.35));
const strands = new Map();
for (const b of jelly.filter(b => b.part === 1)) {
    const key = b.pivot.join(',');
    if (!strands.has(key)) strands.set(key, []);
    strands.get(key).push(b);
}
assert.equal(strands.size, 12);
for (const chain of strands.values()) {
    chain.sort((a,b) => b.hi[1] - a.hi[1]);
    assert.ok(chain[0].hi[1] >= 0 && chain.at(-1).lo[1] < -0.55);
    for (let k = 1; k < chain.length; k++) {
        assert.ok(near(chain[k-1].lo[1], chain[k].hi[1]), 'przerwana nić');
    }
}
console.log('OK: żółw i meduza —', turtle.length + jelly.length, 'brył, symetria płetw, osie stawów, przezroczystość i ciągłość nici.');
