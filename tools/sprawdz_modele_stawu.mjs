import assert from 'node:assert/strict';
import { buildFish } from '../src/rendering/FishModels.js';
import { buildPondAnimal } from '../src/rendering/PondModels.js';

const lengths = { perch: 0.75, trout: 1, roach: 0.53, pike: 1.28, frog: 0.36, crayfish: 0.55 };
const eps = 1e-7;
const stats = {};
const axes = [0,1,2];
for (const [kind,len] of Object.entries(lengths)) {
    const fish = kind !== 'frog' && kind !== 'crayfish';
    const build = fish ? buildFish : buildPondAnimal;
    const boxes = [], joints = new Map();
    build(kind, (x,y,z,w,h,d,color,part,px,py,pz,alpha = 1) => {
        assert.ok([x,y,z,w,h,d,color,part,px,py,pz].every(Number.isFinite));
        assert.ok(w > 0 && h > 0 && d > 0);
        assert.ok(Number.isInteger(color) && color >= 0 && color <= 0xffffff);
        assert.equal(alpha, 1);
        if (fish) assert.ok(Math.abs((part > 1 ? part-1 : pz) - len) < eps);
        if (part > 0) {
            if (!joints.has(part)) joints.set(part,new Set());
            joints.get(part).add([px,py,pz].join(','));
        }
        boxes.push({lo: [x-w/2,y-h/2,z-d/2], hi: [x+w/2,y+h/2,z+d/2], color, part});
    });
    stats[kind] = boxes.length;
    assert.ok(boxes.length <= 100 && new Set(boxes.map(b => b.color)).size >= 9, kind);
    assert.ok(Math.abs(Math.max(...boxes.map(b => b.hi[2])) - len/2) < eps);
    assert.ok(Math.abs(Math.min(...boxes.map(b => b.lo[2])) + len/2) < eps);
    if (!fish) assert.ok(Math.abs(Math.min(...boxes.map(b => b.lo[1]))) < eps, 'poziom gruntu');
    const sizes = [...joints.keys()].sort().map(k => joints.get(k).size);
    assert.deepEqual(sizes, fish ? [2] : kind === 'frog' ? [1,2,2,2] : [2,2,2,2,2,2]);
    const links = boxes.map(() => []);
    boxes.forEach((b,i) => {
        for (let j = 0; j < i; j++) {
            const a = boxes[j];
            const overlap = axes.map(k => Math.min(a.hi[k],b.hi[k]) - Math.max(a.lo[k],b.lo[k]));
            if (overlap.some(v => v < -eps)) continue;
            links[i].push(j);
            links[j].push(i);
            if (overlap.some(v => v < eps)) continue;
            const sharedFace = axes.some(k => Math.abs(a.lo[k]-b.lo[k]) < eps || Math.abs(a.hi[k]-b.hi[k]) < eps);
            assert.ok(!sharedFace, kind + ' — migoczące ściany ' + i + ', ' + j);
        }
    });
    const connected = new Set([0]);
    for (const i of connected) for (const j of links[i]) connected.add(j);
    assert.equal(connected.size, boxes.length, kind + ' — oddzielna część modelu');
}
assert.throws(() => buildPondAnimal('?', () => {}), RangeError);
console.log('OK: modele słodkowodne, rozmiary, osie stawów, kolory i połączenia brył', stats);
