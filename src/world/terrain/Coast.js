import { smooth } from './RiverVegetation.js';

// Linia morza w układzie świata. Szerokość plaży liczymy w blokach
// od brzegu, a nie od wartości szumu, której gradient zmienia się o rzędy
// wielkości między zatoką a górskim cyplem. Próbki makro nie zawierają
// rzek ani tego etapu kształtowania terenu.
const STEP = 8, TILE = 10, MARGIN = 10;
const RANGE = MARGIN * STEP;
const mix = (a, b, t) => a + (b - a) * t;

export class Coast {
    constructor(generator, noise, macro) {
        this.generator = generator;
        this.macro = macro;
        this.temp = {};
        this.keys = new Int32Array(128 * 128);
        this.values = new Float64Array(128 * 128);
        this.tiles = new Map();
        this.exposure = noise(131);
        this.bays = noise(132);
        this.shoals = noise(133);
        this.erosion = noise(134);
        this.cracks = noise(135);
    }

    level(i, j) {
        const index = (j & 127) * 128 + (i & 127);
        const key = (i + 4096) * 8192 + j + 4096 + 1;
        if (this.keys[index] !== key) {
            const g = this.generator;
            const s = g.compute(i * STEP, j * STEP, this.macro, this.temp);
            const h = s.macro - g.seaLevel;
            this.values[index] = s.ocean ? Math.min(-0.001, h) : Math.max(0.001, h);
            this.keys[index] = key;
        }
        return this.values[index];
    }

    // Jeden kafel trzyma odcinki przecinające go i całe sąsiedztwo.
    // Wpływ każdego odcinka wygasa przed zewnętrzną krawędzią ramki.
    segments(tx, tz) {
        const key = tx * 2048 + tz;
        if (this.tiles.has(key)) return this.tiles.get(key);
        const lines = [];
        const line = (x, z, u, v) => {
            const dx = u - x, dz = v - z;
            lines.push(x, z, dx, dz, 1 / (dx * dx + dz * dz));
        };
        for (let j = tz * TILE - MARGIN; j < (tz + 1) * TILE + MARGIN; j++) {
            let i = tx * TILE - MARGIN;
            let a = this.level(i, j), d = this.level(i, j + 1);
            for (; i < (tx + 1) * TILE + MARGIN; i++) {
                const b = this.level(i + 1, j), c = this.level(i + 1, j + 1);
                if (a * b < 0 || a * d < 0 || a * c < 0) {
                    const x = i * STEP, z = j * STEP;
                    const ends = [];
                    if (a * b < 0) ends.push(x + STEP * a / (a - b), z);
                    if (b * c < 0) ends.push(x + STEP, z + STEP * b / (b - c));
                    if (c * d < 0) ends.push(x + STEP * d / (d - c), z + STEP);
                    if (a * d < 0) ends.push(x, z + STEP * a / (a - d));
                    // Siodło: połącz brzegi wokół wierzchołków o znaku
                    // przeciwnym do środka kwadratu.
                    if (ends.length === 8 && (a + b + c + d) * a < 0) {
                        line(ends[0], ends[1], ends[6], ends[7]);
                        line(ends[2], ends[3], ends[4], ends[5]);
                    } else {
                        line(ends[0], ends[1], ends[2], ends[3]);
                        if (ends.length === 8) line(ends[4], ends[5], ends[6], ends[7]);
                    }
                }
                a = b;
                d = c;
            }
        }
        if (this.tiles.size >= 256) this.tiles.delete(this.tiles.keys().next().value);
        this.tiles.set(key, lines);
        return lines;
    }

    distance(x, z) {
        const lines = this.segments(Math.floor(x / (STEP * TILE)), Math.floor(z / (STEP * TILE)));
        let best = RANGE * RANGE;
        for (let k = 0; k < lines.length; k += 5) {
            const u = x - lines[k], v = z - lines[k + 1];
            const dx = lines[k + 2], dz = lines[k + 3];
            const t = Math.max(0, Math.min(1, (u * dx + v * dz) * lines[k + 4]));
            const rx = u - t * dx, rz = v - t * dz;
            best = Math.min(best, rx * rx + rz * rz);
        }
        if (best === RANGE * RANGE) return Infinity;
        // Znak z tej samej siatki co odcinki. Na urwisku pojedyncza
        // próbka pełnego reliefu potrafi leżeć po drugiej stronie linii,
        // co przy dużej wysokości ściany tworzyłoby samotne iglice.
        const i = Math.floor(x / STEP), j = Math.floor(z / STEP);
        const u = x / STEP - i, v = z / STEP - j;
        const near = mix(this.level(i, j), this.level(i + 1, j), u);
        const far = mix(this.level(i, j + 1), this.level(i + 1, j + 1), u);
        return (mix(near, far, v) < 0 ? -1 : 1) * Math.sqrt(best);
    }

    shape(x, z, s, spacing) {
        const g = this.generator, sea = g.seaLevel;
        s.coast = null;
        s.coastRock = 0;
        s.coastDistance = s.ocean ? -Infinity : Infinity;
        const above = s.height - sea;
        // Dalszy horyzont (kratka szersza od pasa przyboju i klifu)
        // zachowuje bazowy zarys lądu tak samo jak odległe ujścia rzek.
        if (spacing > 32 || s.base > 6 || s.base < -36 || above > 94 || s.depression > 0.05 ||
            s.river || s.lake || s.waterfallPool || s.riverGap < 5 || s.lakeGap < 5) return;
        const signed = this.distance(x, z);
        const distance = Math.abs(signed);
        if (distance >= RANGE) return;
        const river = smooth(5, 23, Math.min(s.riverGap, s.lakeGap));
        const active = river * (1 - smooth(4, 6, s.base)) * smooth(-36, -22, s.base) *
            (1 - smooth(49, 94, above)) * (1 - smooth(0, 0.05, s.depression));
        const exposure = g.field(this.exposure, x, z, 290, 2);
        const bay = g.field(this.bays, x, z, 89, 2);
        const bar = g.field(this.shoals, x, z, 55, 2);
        const wear = g.field(this.erosion, x, z, 18, 2);
        const split = g.field(this.cracks, x, z, 8, 2);
        const rock = smooth(0.22, 0.61, exposure + 0.26 * bay + 0.74 * s.uplift);
        // Przy cyplach skała jest silniej rozcięta niż na ławicach.
        const blend = active * (1 - smooth(47, 79, distance));
        const d = mix(s.ocean ? -distance : distance, signed +
            bar * 5 + wear * (1.7 + 2.8 * rock) + split * (0.25 + rock), blend);
        s.coastRock = rock * blend;
        s.coastDistance = d;
        if (d < 0) {
            const depth = mix(0.14 - 0.04 * wear, 0.56 + 0.14 * split, rock);
            const shelf = d * depth;
            const floor = mix(above, shelf, blend * (1 - smooth(22, 53, -d)));
            s.height = sea + Math.min(-1, Math.floor(floor));
            s.water = sea;
            s.ocean = true;
            return;
        }

        // Łagodna plaża przechodzi w niską, nieregularną wydmę.
        // Powyżej grzbietu piasku wraca roślinność miejscowego biomu.
        const width = (47 + 12 * bay + 6 * bar + 3 * wear) * (1 - 0.88 * rock);
        const dune = smooth(0.46, 1.08, d / width);
        const beach = d * (0.069 + 0.018 * bar + 0.011 * wear) +
            dune * (1.6 + 1.1 * wear + bar);
        // Rozcięcia czoła, półki skalne i osypisko u stóp ściany.
        const front = d - 1.1 + 1.9 * wear + 1.2 * split;
        const wall = smooth(-1, 4.3 + bar, front);
        const crest = 22 + 10 * bar + 6 * wear + 2 * split + 10 * Math.max(0, s.uplift);
        const cliff = Math.max(0, above, crest * wall + 2 * smooth(3, 5, d) + 1.8 * split);
        const target = mix(beach, cliff, rock);
        const influence = blend * (1 - smooth(width, Math.max(47, width + 23), d));
        s.height = sea + Math.max(0, Math.floor(mix(above, target, influence)));
        s.water = 0;
        s.ocean = false;
        if (influence < 0.18) return;
        if (rock > 0.21 && d < 11 + 4 * wear + split * 2) {
            s.coast = wall < 0.25 && s.height <= sea + 3 ? 'shingle' : 'cliff';
        } else if (rock < 0.28 && d <= width) {
            s.coast = rock + 0.1 * split > 0.22 ? 'shingle' : 'beach';
            s.duneZone = dune * smooth(-0.4, 0.7, wear + bar);
        } else if (rock > 0.21) {
            s.coast = 'headland';
        }
    }
}
