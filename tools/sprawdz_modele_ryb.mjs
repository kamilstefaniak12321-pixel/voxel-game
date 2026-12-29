import assert from 'node:assert/strict';
import { buildFish, FISH_SWIM_GLSL } from '../src/rendering/FishModels.js';

const lengths = { sardine: 0.62, mackerel: 1.08, clownfish: 0.60, tang: 0.85, butterflyfish: 0.70 };
const axes = [0,1,2], eps = 1e-8;
const stats = {};
for (const [kind,len] of Object.entries(lengths)) {
    const boxes = [];
    buildFish(kind, (...data) => boxes.push(data));
    stats[kind] = boxes.length;
    assert.ok(boxes.length <= 100 && new Set(boxes.map(b => b[6])).size >= 8);
    assert.ok(Math.abs(Math.max(...boxes.map(b => b[2]+b[5]/2)) - len/2) < eps, 'pysk');
    assert.ok(Math.abs(Math.min(...boxes.map(b => b[2]-b[5]/2)) + len/2) < eps, 'ogon');
    const hinges = new Set();
    const neighbors = boxes.map(() => []);
    boxes.forEach((b, i) => {
        assert.ok(b.every(Number.isFinite) && b.slice(3,6).every(d => d > 0));
        assert.ok(b[6] >= 0 && b[6] <= 0xffffff);
        assert.ok(Math.abs((b[7] > 1 ? b[7]-1 : b[10]) - len) < eps);
        if (b[7] > 1) hinges.add(b.slice(8,11).join(','));
        for (let j = 0; j < i; j++) {
            const a = boxes[j];
            const overlap = axes.map(k => (a[k+3]+b[k+3])/2 - Math.abs(a[k]-b[k]));
            if (overlap.some(v => v < -eps)) continue;
            neighbors[i].push(j);
            neighbors[j].push(i);
            if (overlap.some(v => v < eps) || a[6] === b[6]) continue;
            const sharedFace = axes.some(k => Math.abs(Math.abs(a[k]-b[k]) - Math.abs(a[k+3]-b[k+3])/2) < eps);
            assert.ok(!sharedFace, kind + ' — migoczące ściany ' + i + ', ' + j);
        }
    });
    const connected = new Set([0]);
    for (const i of connected) for (const j of neighbors[i]) connected.add(j);
    assert.equal(connected.size, boxes.length, kind + ' — oddzielna część modelu');
    assert.equal(hinges.size, 2, 'dwa przeguby płetw piersiowych');
}

// Próbkujemy skalarne równania bezpośrednio z części shadera dla tułowia.
const equations = FISH_SWIM_GLSL.slice(FISH_SWIM_GLSL.indexOf('float u ='), FISH_SWIM_GLSL.indexOf('n = normalize'));
const swim = new Function('len','motion','p',
    'const {sin,cos,max}=Math; ' + equations.replaceAll('float ', 'const ') + ' return p;');
for (const len of Object.values(lengths)) {
    function pose(phase, d, turn = 0, effort = 1) {
        return swim(len, { x: phase, y: turn, z: effort, w: 0.5 }, { x: 0, z: len * (0.28 - d * 0.78) });
    }
    const crest = d => 4.3 * d + Math.PI / 2;
    assert.ok(pose(crest(1), 1).x > 0.1 * len);
    assert.ok(pose(crest(1), 1, 0, 0).x < 0.07 * len);
    assert.ok(pose(crest(0.65), 0.65).x > pose(crest(1), 0.65).x);
    assert.ok(pose(0, 1, 1).x < pose(0, 1, -1).x);
    for (let phase = 0; phase < 6.29; phase += 0.1) {
        for (const turn of [-1,0,1]) {
            assert.equal(Math.abs(pose(phase, 0, turn).x), 0, 'spokojna głowa');
            let prev = len;
            for (let j = 0; j <= 32; j++) {
                const {x,z} = pose(phase, j/32, turn);
                assert.ok(Math.abs(x) < 0.25 * len && z < prev, 'ciągły ruch bez zawijania ogona');
                prev = z;
            }
        }
    }
}
console.log('OK: pięć sylwetek ryb, przeguby, ruch, kolory i połączenia brył', stats);
