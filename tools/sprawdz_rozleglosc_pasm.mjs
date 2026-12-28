import assert from 'node:assert/strict';
import { RealisticGenerator, DETAIL_MACRO, DETAIL_FULL } from '../src/world/terrain/RealisticGenerator.js';

// Przekroje z zachodu na wschód i z północy na południe. Liczymy ciągłe
// fragmenty powyżej Y=167, łącznie z przecięciami na krawędzi próbki.
// Pomiar w skali pasm pomija rozcięcia pojedynczym korytem rzeki lub żlebem.
const step = 112;
const count = 286;
const seeds = [42, 13291, 749];
function survey(shape) {
    let high = 0, runs = 0, ocean = 0, low = 0;
    const heights = [], peaks = [];
    for (const seed of seeds) {
        const g = new RealisticGenerator(seed, { shape });
        const north = new Uint8Array(count);
        let peak = 0;
        for (let j = 0; j < count; j++) {
            let west = false;
            for (let i = 0; i < count; i++) {
                const s = g.compute(-15917 + step * i, -15976 + step * j, DETAIL_MACRO);
                const h = s.macro;
                assert.ok(Number.isFinite(h) && h > 0 && h < g.top - 6, 'Ucięta rzeźba terenu');
                const mountain = h >= 168;
                if (mountain) {
                    high++;
                    if (!west) runs++;
                    if (!north[i]) runs++;
                }
                north[i] = west = mountain;
                if (s.ocean) ocean++;
                else {
                    heights.push(h);
                    if (h < 128) low++;
                }
                peak = Math.max(peak, h);
            }
        }
        peaks.push(Math.floor(peak));
    }
    heights.sort((a, b) => a - b);
    const total = count * count * seeds.length;
    return {
        span: Math.round(2 * high * step / runs),
        p99: Math.round(heights[Math.floor((heights.length - 1) * .99)]),
        peaks, ocean: ocean / total, low: low / total
    };
}

const old = survey('tall');
const alpine = survey('alpine');
assert.ok(alpine.span > 1.3 * old.span, 'Za krótkie pasma');
assert.ok(alpine.p99 >= old.p99 + 25, 'Brakuje większych masywów');
assert.ok(alpine.peaks.every(h => h > 320), 'Brakuje wysokich szczytów');
assert.ok(alpine.low > .8 * old.low && alpine.low > .25, 'Zanikają niziny');
assert.ok(Math.abs(alpine.ocean - old.ocean) < .06, 'Zbyt duża zmiana udziału oceanów');

// Na tej samej górze powinny powstać pola śnieżne i nagie skalne ściany.
const g = new RealisticGenerator(42, { shape: 'alpine' });
let rock = 0, snow = 0;
for (let x = 1328; x < 1700; x += 8) {
    for (let z = -1620; z < -1270; z += 8) {
        const s = g.compute(x, z, DETAIL_FULL);
        if (s.height < 270 || s.water > s.height) continue;
        const biome = g.biomes.classify(x, z, s);
        if (biome === 'snowy') {
            snow++;
            assert.ok(g.snowSlope(x, z) <= .94 + 1e-8);
        }
        if (biome === 'rocky' && g.snowSlope(x, z) > .94) rock++;
    }
}
assert.ok(rock > 25 && snow > 100, 'Brakuje śniegu lub stromych wychodni skalnych');
console.log('Przekroje pasm w blokach, 99. percentyl lądu i szczyty', { old, alpine, rock, snow });
