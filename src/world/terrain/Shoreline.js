import { WORLD_BORDER } from '../../config.js';
import { patch, random, smooth } from './RiverVegetation.js';

// Odległość od faktycznej krawędzi wody, nie od osi rzeki ani granicy
// komórki jeziora. Wystarczą cztery bloki, także za granicą chunka.
const offsets = [];
for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
    const distance = Math.hypot(dx, dz);
    if (distance > 0 && distance <= 4.25) offsets.push({ dx, dz, distance });
}
offsets.sort((a, b) => a.distance - b.distance);

const freshwater = s => s.water > s.height && (s.lake || s.river === 1 || s.waterfallPool);
const current = s => Math.hypot(s.flowX, s.flowZ);

// Próbki z pętli wysokości są już dostępne przed wypełnianiem kolumn.
// Brakujące sąsiedztwo zewnętrzne liczymy leniwie. Bufor kołowy należy
// do generatora, a klucz zawiera obie pełne współrzędne (także ujemne).
export class Shoreline {
    constructor(generator) {
        this.generator = generator;
        this.seed = generator.plantSeed;
        this.cache = new Array(64 * 64);
        this.sample = {};
    }

    remember(x, z, s) {
        const i = (z & 63) * 64 + (x & 63);
        const point = this.cache[i] ??= {};
        point.x = x;
        point.z = z;
        point.height = s.height;
        point.water = s.water;
        point.fresh = freshwater(s);
        point.lake = s.lake;
        point.speed = point.fresh ? current(s) : 0;
        point.bend = s.bankTurn;
        return point;
    }

    nearest(x, z, sample, wet) {
        for (const { dx, dz, distance } of offsets) {
            const nx = x + dx, nz = z + dz;
            if (nx < -WORLD_BORDER || nx >= WORLD_BORDER || nz < -WORLD_BORDER || nz >= WORLD_BORDER) continue;
            let p = this.cache[(nz & 63) * 64 + (nx & 63)];
            if (!p || p.x !== nx || p.z !== nz) {
                p = this.remember(nx, nz, this.generator.compute(nx, nz, undefined, this.sample));
            }
            if (wet ? p.water > p.height : !p.fresh) continue;
            const rise = wet ? p.height - sample.water : sample.height - p.water;
            if (rise < -1 || rise > 3) continue;
            return { distance, rise, lake: wet ? sample.lake : p.lake,
                speed: wet ? current(sample) : p.speed, bend: wet ? sample.bankTurn : p.bend };
        }
        return null;
    }

    at(x, z, sample) {
        const wet = sample.water > sample.height;
        if (wet ? (!freshwater(sample) || sample.water - sample.height > 3) :
            (sample.riverGap > 12 && sample.lakeGap > 11 && !sample.waterfallPool)) return null;
        const edge = this.nearest(x, z, sample, wet);
        if (!edge) return null;

        const { seed } = this;
        const { rise, speed, distance, lake, bend } = edge;
        const foothills = smooth(0.18, 0.72, sample.mountains);
        const rush = smooth(0.78, 2.45, speed);
        // Na wewnętrznych łukach odkładają się łachy. W bystrzach i górach
        // zostaje więcej grubego żwiru, w osłoniętych zatokach drobniejszy osad.
        const bar = patch(seed, x, z, 10, 807) * 0.58 + patch(seed, x, z, 4, 808) * 0.42;
        const grain = bar + 0.24 * rush + 0.21 * foothills + 0.1 * (bend ?? 0)
            - (lake ? 0.055 : 0) + (random(seed, x, z, 809) - 0.5) * 0.12;
        const band = 1 - smooth(1.05, 3.2 + 1.7 * bar, distance + 0.56 * Math.max(0, rise));
        const bare = random(seed, x, z, 810) < band;
        const gravel = bare && grain > 0.54;
        const sand = bare && !gravel && grain > 0.45;
        const mud = bare && grain < 0.31 && !foothills && !rush;
        const cover = patch(seed, x, z, 6, 811) * 0.64 + patch(seed, x, z, 15, 812) * 0.36;
        const shelter = (1 - 0.94 * rush) * (1 - foothills);
        const stones = (gravel ? 0.39 : sand ? 0.13 : 0.045 + 0.12 * foothills)
            * (0.25 + 0.95 * band) * (0.42 + patch(seed, x, z, 4, 813) * 1.17);
        return { distance, speed, lake, gravel, sand, mud, shelter, cover,
            stone: !wet && random(seed, x, z, 814) < stones };
    }
}
