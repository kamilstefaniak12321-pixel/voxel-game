// node tools/sprawdz_nurt_ryb.mjs
import assert from 'node:assert/strict';
import { getBlockId } from '../src/blocks/BlockRegistry.js';
import { fitsWater, SWIM_TICK as dt } from '../src/world/animals/MarinePopulation.js';
import { riverStep } from '../src/world/animals/RiverSwimming.js';

const stone = getBlockId('stone'), water = getBlockId('water');
const home = { x: 0, y: 5, z: 0, bed: 2, surface: 8.875 };
const open = (a, x, y, z) => y > 2.5 && y < 8.35;
const still = { getWaterFlow: () => null };
function animal(kind, length, cruise, i = 0) {
    return {
        kind, group: home, x: Math.sin(i * 9.5), y: 5 + Math.cos(i * 9) * 0.4, z: Math.cos(i * 8.95),
        yaw: Math.PI / 2, pitch: 0, turn: 0, activity: 0.5, phase: i, roll: 0,
        seed: (i * 0.497) % 1, scale: 1, length, cruise, speed: cruise,
        radius: length * 0.53, up: length * 0.43, down: length * 0.43
    };
}

// Najpierw ryby płyną z nurtem. Po zwrocie pracują ogonem pod prąd,
// po zmianie kierunku strugi odwracają się ponownie. W jeziorze te same
// osobniki patrolują większy obszar. Kontrolujemy koszt próbkowania nurtu.
for (const [kind, size, pace, n] of [
    ['perch', 0.75, 1.05, 6], ['trout', 1, 1.55, 5], ['roach', 0.53, 1.22, 8], ['pike', 1.28, 0.85, 1]
]) {
    const school = () => Array.from({ length: n }, (_, i) => animal(kind, size, pace, i));
    const river = school(), lake = school();
    let flow = [0.6, 0], samples = 0;
    const world = {
        getWaterFlow(x, y, z) {
            assert.ok(Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(z));
            samples++;
            return flow;
        }
    };
    let riverPath = 0, lakePath = 0;
    for (let pass = 0; pass < 2; pass++) {
        if (pass) flow = [-3.2, 0];
        let facing = 0;
        for (let i = 0; i < 600; i++) {
            const a = river[0], b = lake[0], x = a.x, z = a.z, lx = b.x, lz = b.z, yaw = a.yaw;
            const time = (pass * 600 + i) * dt;
            riverStep(river, dt, time, null, open, world);
            riverStep(lake, dt, time, null, open, still);
            assert.ok(Math.abs(a.yaw - yaw) < 0.09);
            assert.equal(b.driftX, 0);
            if (!i && !pass) assert.ok(a.x > b.x, kind + ' — znoszenie z prądem');
            if (i >= 90) for (const fish of river) {
                facing -= Math.sign(flow[0]) * Math.sin(fish.yaw);
                assert.ok(Math.hypot(fish.x, fish.z) < 11 && fish.activity <= 1);
            }
            riverPath += Math.hypot(a.x - x, a.z - z);
            lakePath += Math.hypot(b.x - lx, b.z - lz);
        }
        assert.ok(facing / (510 * n) > 0.68, kind + ' — ustawienie pod prąd');
    }
    assert.ok(riverPath > 6 && lakePath > riverPath, kind + ' — utrzymywanie pozycji');
    assert.ok(samples < 210 * n);
    for (let i = 0; i < 60; i++) riverStep(river, dt, 40 + i * dt, null, open, still);
    assert.ok(river.every(a => a.driftX === 0 && a.driftZ === 0), 'wpłynięcie do jeziora');
}

// Na małym obszarze dno urywa się na zachodzie, a po przeciwnej stronie
// sterczy skała. Za nią jest woda. Prąd nie może przenieść ryb przez mur.
const pool = {
    getBlockId(x, y, z) {
        return y < (x < -2 ? 0 : 2) || x === 2 || Math.abs(z) > 2 || x < -4 ? stone : water;
    },
    getWaterFlow: () => [2.4, 1.6]
};
const fits = (a, x, y, z) => fitsWater(pool, a, x, y, z);
const cray = { ...animal('crayfish', 0.55, 0.28), y: 2, z: 0, down: 0 };
const fish = animal('trout', 1, 1.55);
const mixed = [cray, fish];
let walk = 0, swim = 0;
for (let i = 0; i < 900; i++) {
    const x = cray.x, z = cray.z, fx = fish.x, fz = fish.z;
    riverStep(mixed, dt, i * dt, i < 25 ? { x: 1.2, y: 2, z: 0 } : null, fits, pool);
    if (i === 17) assert.ok(cray.x < -0.75 && cray.speed < -1, 'odrzut ogonem do tyłu');
    assert.equal(pool.getBlockId(Math.floor(cray.x), cray.y - 1, Math.floor(cray.z)), stone, 'podparcie na dnie');
    for (const a of mixed) assert.ok(fits(a, a.x, a.y, a.z) && a.x < 2);
    if (i > 90) walk += Math.hypot(x - cray.x, z - cray.z);
    swim += Math.hypot(fx - fish.x, fz - fish.z);
}
assert.ok(walk > 1.5 && swim > 3, 'powrót raka do żerowania i omijanie ścian');
console.log('OK: 4 gatunki, nurt i zmiana kierunku, jezioro, żerowanie i odrzut raka, dno i przeszkody.');
