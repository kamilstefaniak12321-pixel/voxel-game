// Porównujemy krzywe faktycznie wycinające koryto, łącznie z dawnym
// przesunięciem prostopadłym. Same środki komórek pomijałyby meandry.
import assert from 'node:assert/strict';
import { createGenerator } from '../src/world/terrain/generators.js';

function survey(terrain, seed) {
    const { rivers } = createGenerator(terrain, seed, true);
    rivers.zoneAt(0, 0);
    const seen = new Set();
    let widthSum = 0, distance = 0, chord = 0, walk = 0, chords = 0;
    for (const { cells } of rivers.runs) {
        const points = [];
        for (let i = 1; i + 1 < cells.length; i++) {
            const k = cells[i];
            const center = rivers.pointOf(k);
            if (Math.max(Math.abs(center.x), Math.abs(center.z)) > 4000 || rivers.slopes.get(k) > 0.06) {
                points.length = 0;
                continue;
            }

            // Nie liczymy wielokrotnie głównego koryta za ujściem dopływu.
            const zone = { segments: [], segmentStartLakes: [], segmentEndLakes: [] };
            rivers.addCurve(zone, cells[i - 1], k, cells[i + 1], null, null);
            const s = zone.segments;
            let length = 0;
            for (let j = 0; j < s.length; j += 10) {
                const d = Math.hypot(s[j + 2] - s[j], s[j + 3] - s[j + 1]);
                length += d;
                if (!seen.has(k)) {
                    widthSum += (s[j + 6] + s[j + 7]) * d;
                    distance += d;
                }
            }

            // Krętość jako stosunek długości koryta do odległości
            // w linii prostej na odcinkach po 9 komórek spływu.
            points.push({ x: s[0], z: s[1], length });
            if (points.length > 9) points.shift();
            if (points.length === 9 && !seen.has(k)) {
                walk += points.reduce((sum, p) => sum + p.length, 0);
                chord += Math.hypot(s.at(-8) - points[0].x, s.at(-7) - points[0].z);
                chords++;
            }
            seen.add(k);
        }
    }
    assert.ok(chords > 300 && distance > 20000, 'Brakuje długich, łagodnych odcinków');
    return { width: widthSum / distance, sinuosity: walk / chord };
}

for (const seed of [42, 4242, 749]) {
    const old = survey('realistic-alpine', seed), now = survey('realistic-rivers', seed);
    assert.ok(now.width > 2 * old.width && now.width < 15, 'Szerokość na nizinach');
    assert.ok(now.sinuosity > old.sinuosity + 0.05, 'Za mało zakoli');
    console.log(`Seed ${seed}, szerokość ${old.width.toFixed(2)} → ${now.width.toFixed(2)}, krętość ${old.sinuosity.toFixed(3)} → ${now.sinuosity.toFixed(3)}`);
}
