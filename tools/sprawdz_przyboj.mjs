// node tools/sprawdz_przyboj.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COAST_SURF_RANGE as range } from '../src/config.js';
import { SURF_WAVE_GLSL, SURF_FOAM_GLSL } from '../src/rendering/CoastalSurf.js';

// Liczymy skalarne wzory z shadera, bez utrzymywania drugiej kopii fal
// w JS. Stała próbka szumu i tryb ziemniaka izolują sam ruch przyboju.
const scalar = (SURF_WAVE_GLSL + SURF_FOAM_GLSL)
    .replace(/#ifndef POTATO[^]*?#endif/g, '')
    .replace(/vec4 cells = textureLod\(.*?\);/, 'const cells = noiseMap;')
    .replace(/(?:float|vec2) (surf\w+\()/g, 'function $1')
    .replace(/const float /g, 'const ')
    .replace(/float (\w+) =/g, 'let $1 =')
    .replace(/(?:float|vec[23]|sampler2D) (\w+)/g, '$1');
const { surfLift, surfFoam } = new Function(`
    const { sin, cos, max, min, hypot } = Math;
    const smoothstep = (a,b,x) => {
        const t = max(0, min(1, (x-a)/(b-a)));
        return t*t*(3-2*t);
    };
    const uSeaWave = { w: 64 }, cameraPosition = { xz: { x: 0, y: 0 } };
    const distance = (a,b) => hypot(a.x-b.x, a.y-b.y);
    const vec2 = (x,y) => ({x,y});
    ${scalar}
    return { surfLift, surfFoam };
`)();

const coast = (d, cliff = 0) => ({ x: 1 - d / range, y: cliff, z: 1 });
const noise = { r: 0.5, g: 0.7, a: 0.5 };
const point = d => ({ x: d, y: 0 });
const lift = (d, t, cliff = 0) => surfLift(point(d), coast(d, cliff), t);
const foam = (d, t, cliff = 0) => surfFoam(noise, point(d), coast(d, cliff), t, 0, 0.01).x;
const times = Array.from({ length: 400 }, (_, i) => i / 100);
const peakTime = values => times[values.indexOf(Math.max(...values))];
let previousPeak = -1;
for (const d of [5, 4, 3, 2]) {
    const heights = times.map(t => lift(d, t));
    const peak = peakTime(heights);
    assert(peak > previousPeak, 'Grzbiet musi przechodzić od morza ku lądowi');
    assert(Math.max(...heights) > 0.18 && Math.min(...heights) < 0);
    assert(foam(d, peak) > 0.6 && Math.min(...times.map(t => foam(d, t))) < 0.1,
        'W ciszy piana płynie na grzbiecie fali i znika za nim');
    assert(lift(d, peak, 1) > lift(d, peak), 'Klif spiętrza falę');
    previousPeak = peak;
}
const wash = times.map(t => foam(0.9, t));
assert(Math.max(...wash) > 0.7 && Math.min(...wash) < 0.1, 'Piana powinna się cofać');
assert(times.some(t => foam(1.6, t, 1) > foam(1.6, t) + 0.5), 'Szersza piana pod klifem');
for (const time of times) {
    assert.equal(Math.abs(lift(0, time)), 0);
    assert.equal(Math.abs(lift(range, time)), 0);
    assert.equal(foam(range, time), 0);
    assert.equal(Math.abs(surfLift(point(64), coast(4), time)), 0);
    // Połowa bloku na granicy z rzeką: pół krycia, ta sama faza.
    const mixed = surfFoam(noise, point(0), { x: 0.5, y: 0, z: 0.5 }, time, 0, 0.01);
    assert.equal(mixed.x, foam(0, time) * 0.5);
}
const source = readFileSync(new URL('../src/rendering/BlockRenderData.js', import.meta.url), 'utf8');
assert.match(source, /vSurf = vec3\(tint\.rg, sign\(tint\.r\)\);/);
assert.match(source, /wave \+= surfLift\(waterWorld\.xz, vSurf\.xy, uTime\)/);
assert.match(source, /vSurf\.x > 0\.0 && vWaterFace > 0\.5 && !fallTop && uUnderwater < 0\.5/);
console.log('OK: przybój w ciszy, kierunek fal, piana na grzbietach, cofanie, klify i wygaszanie.');
