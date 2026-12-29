// node tools/sprawdz_plywanie_lawic.mjs
import assert from 'node:assert/strict';
import { swimStep } from '../src/world/animals/Swimming.js';
import { SPECIES, SWIM_TICK as dt } from '../src/world/animals/MarinePopulation.js';

const home = Object.freeze({ x: 0, y: 5, z: 0, surface: 9 });
const open = (a, x, y, z) => y > 0.9 && y <= 8.7;
function school(kind, count) {
    const [length, cruise] = SPECIES[kind];
    return Array.from({ length: count }, (_, i) => ({
        kind, group: home, x: Math.sin(i * 9.5), z: Math.cos(i * 8.95), y: home.y + Math.cos(i * 9) * 0.45,
        yaw: i * 0.024, pitch: 0, turn: 0, activity: 0.5, phase: i, roll: 0,
        seed: (i * 0.497) % 1, scale: 1, length, cruise, speed: cruise
    }));
}

// Na otwartym morzu ławica trzyma wspólny kurs, zmienia głębokość,
// a członkowie nie zbiegają się w pojedynczy punkt.
for (const kind of ['clownfish', 'mackerel', 'sardine', 'tang', 'butterflyfish']) {
    const group = school(kind, SPECIES[kind][3]);
    let pairs = 0, direction = 0, gap = 0, furthest = 0, low = 9, high = 0;
    for (let i = 0; i < 1350; i++) {
        const { yaw, phase, pitch, roll } = group[0];
        swimStep(group, dt, dt * i, null, open);
        const first = group[0];
        assert.ok(Math.abs(first.yaw - yaw) < 0.09 && Math.abs(first.pitch - pitch) < 0.05 &&
            Math.abs(first.roll - roll) < 0.05 && first.phase > phase);
        for (const a of group) {
            assert.ok(open(a, a.x, a.y, a.z));
            assert.ok(a.activity >= 0 && a.activity <= 1 && Math.abs(a.turn) <= 1);
            furthest = Math.max(furthest, Math.hypot(a.x, a.z));
            low = Math.min(low, a.y);
            high = Math.max(high, a.y);
            for (const b of group) if (b !== a) {
                pairs++;
                gap += Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
                direction += Math.cos(a.yaw - b.yaw);
            }
        }
    }
    assert.ok(direction / pairs > 0.70, kind + ' — zgodność kursu');
    assert.ok(gap / pairs > 0.7 && gap / pairs < 4, kind + ' — odstępy');
    assert.ok(furthest > 4 && furthest < 12 && high - low > 1, kind + ' — zasięg');
}

// Ryby rozstępują się przed płynącym graczem i ponownie łączą.
const startled = school('sardine', 10), calm = school('sardine', 10);
let observer, burst = 0, spread = 0;
const width = () => Math.max(...startled.map(a => Math.hypot(a.x - startled[0].x, a.y - startled[0].y, a.z - startled[0].z)));
for (let i = 0; i < 360; i++) {
    const a = startled[0];
    if (i === 90) {
        assert.deepEqual(startled, calm, 'odtwarzalny ruch');
        observer = { x: a.x, y: a.y, z: a.z - 3, vx: 0, vy: 0, vz: 3 };
    }
    if (observer) observer.z += observer.vz * dt;
    swimStep(calm, dt, dt * i, null, open);
    swimStep(startled, dt, dt * i, observer, open);
    if (observer) {
        spread = Math.max(spread, width());
        burst = Math.max(burst, a.speed - calm[0].speed);
    }
}
assert.ok(burst > 0.6 && spread > width() + 1);
assert.ok(startled.every(a => a.alert === 0));

// Ściana przed pyskiem, niski strop, płytki basen i występ z boku.
// Ruch po domknięciu drogi nie może przeskoczyć przez suchą ścianę.
const pool = (a, x, y, z) => Math.abs(x) < 4 && Math.abs(z) < 3 && y > 4.25 && y < 5.75 &&
    !(x > 1.5 && z > 0.4) && z < 1.8;
for (const kind of ['turtle', 'jelly', 'sardine']) {
    const list = school(kind, 1), a = list[0];
    let path = 0;
    for (let i = 0; i < 900; i++) {
        const { x, y, z } = a;
        swimStep(list, dt, dt * i, null, pool);
        assert.ok(pool(a, a.x, a.y, a.z));
        path += Math.hypot(a.x - x, a.y - y, a.z - z);
    }
    assert.ok(path > 1.5, kind + ' — wyjście z narożnika');
}

// Żółw przeplata pracę płetw z szybowaniem, wypływa po powietrze
// i po krótkim odpoczynku znowu zanurza się w kierunku żerowiska.
const turtle = school('turtle', 1);
let breaths = 0, strokes = 0, glides = 0, dives = 0;
for (let i = 0; i < 1080; i++) {
    swimStep(turtle, dt, dt * i, null, open);
    const a = turtle[0];
    if (a.activity > 0.83) strokes++;
    if (a.activity < 0.18) glides++;
    if (a.y > 8.39) breaths++;
    if (breaths && a.y < 6.5) dives++;
}
assert.ok(breaths > 60 && dives > 30 && strokes > 30 && glides > 30);

// Odrzut meduzy następuje po skurczu dzwonu, nie przez cały cykl.
const bloom = school('jelly', 1);
let contracting = 0, relaxing = 0;
for (let i = 0; i < 600; i++) {
    swimStep(bloom, dt, dt * i, null, open);
    const { phase, lift } = bloom[0];
    const cycle = phase % (2 * Math.PI);
    if (cycle > 0.8 && cycle < 2.0) contracting += lift;
    if (cycle > 3.2 && cycle < 5.6) relaxing += lift;
}
assert.ok(contracting > 0 && relaxing < 0);
console.log('OK: 5 ławic, zgodność kierunków, ucieczka i powrót, omijanie ścian, oddech żółwia i puls meduzy.');
