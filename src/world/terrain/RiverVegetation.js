import { SEA_LEVEL } from '../../config.js';
import { getBlockId } from '../../blocks/BlockRegistry.js';

// Małe siedliska mają wspólne, ciągłe pole niezależne od chunków.
// Starsze profile korzystają tylko z przybliżonej odległości od koryta.
export function random(seed, x, z, salt) {
    let h = seed ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1) ^ Math.imul(salt, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function smooth(a, b, value) {
    const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
    return t * t * (3 - 2 * t);
}

export function patch(seed, x, z, size, salt) {
    const gx = Math.floor(x / size), gz = Math.floor(z / size);
    const tx = smooth(0, 1, x / size - gx), tz = smooth(0, 1, z / size - gz);
    const a = random(seed, gx, gz, salt), b = random(seed, gx + 1, gz, salt);
    const c = random(seed, gx, gz + 1, salt), d = random(seed, gx + 1, gz + 1, salt);
    return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
}

// lowland(height) - czy to jeszcze nizina (do 38 bloków nad morzem
// w skali starego terenu).
function suitable(sample, biome, lowland) {
    return !sample.ocean && (sample.mountains ?? 0) < 0.45 &&
        lowland(sample.height) &&
        biome !== 'snowy' && biome !== 'alpine' && biome !== 'rocky';
}

export class RiverVegetation {
    // generator - jego poziom morza i profil (shapes.js); bez niego stary teren.
    constructor(seed, generator = null) {
        this.seed = seed;
        const sea = generator?.seaLevel ?? SEA_LEVEL;
        const toLegacy = generator?.shape?.toLegacy;
        this.lowland = toLegacy ? (height) => toLegacy(height - sea) < 38 : (height) => height < sea + 38;
        this.ids = Object.fromEntries([
            'river_sedge', 'cattail', 'purple_loosestrife', 'reed',
            'water_milfoil', 'water_lily', 'duckweed', 'cattail_water',
            'fern', 'clover', 'chamomile', 'tall_grass', 'plantain'
        ].map(type => [type, getBlockId(type)]));
    }

    bankPlant(x, z, sample, biome, edge) {
        if (!edge || edge.gravel || edge.stone || !suitable(sample, biome, this.lowland)) return 0;
        const { seed, ids } = this;
        const { distance, shelter, cover, sand } = edge;
        const stand = smooth(0.26, 0.69, cover);
        const density = (0.13 + 0.74 * stand) * shelter * (1 - smooth(2.1, 5.2, distance));
        if (random(seed, x, z, 821) > density) return 0;
        const species = patch(seed, x, z, 8, 822);
        const pick = random(seed, x, z, 823);
        if (distance <= 2.25) {
            if (pick < 0.14) return ids.river_sedge;
            if (species > 0.64 && pick < 0.87) return ids.cattail;
            if (species < 0.50 && pick < 0.92) return ids.reed;
            if (pick > 0.8) return ids.purple_loosestrife;
            return ids.river_sedge;
        }
        if (sand) return pick < 0.62 ? ids.river_sedge : ids.reed;
        if (species < 0.28) return pick < 0.7 ? ids.fern : ids.clover;
        if (species > 0.7) return pick < 0.74 ? ids.tall_grass : ids.plantain;
        return pick > 0.71 ? ids.chamomile : pick < 0.28 ? ids.purple_loosestrife : ids.river_sedge;
    }

    shoreAt(x, z, sample, biome, kind) {
        if ((kind !== 'grass' && kind !== 'sand') || sample.water > sample.height || !suitable(sample, biome, this.lowland)) return 0;
        const gap = Math.min(sample.riverGap ?? Infinity, sample.lakeGap ?? Infinity);
        if (gap < 0 || gap >= 5) return 0;

        const cover = patch(this.seed, x, z, 13, 71);
        // Przerwy między kępami pozostają porośnięte zwykłą niską
        // roślinnością biomu. Brzeg nie staje się jednolitą ścianą.
        const density = (0.08 + 0.6 * smooth(0.28, 0.75, cover)) * (1 - smooth(1.5, 5, gap));
        if (random(this.seed, x, z, 72) >= density) return 0;
        const species = patch(this.seed, x, z, 19, 73);
        const mix = random(this.seed, x, z, 74);
        if (gap < 1.5 && species > 0.56 && mix < 0.65) return this.ids.cattail;
        if (gap < 2.5 && species < 0.4 && mix < 0.4) return this.ids.reed;
        if (gap > 0.4 && species > 0.36 && species < 0.7 && mix < 0.25) return this.ids.purple_loosestrife;
        return this.ids.river_sedge;
    }

    fillWater(x, z, sample, biome, blocks, edge = undefined) {
        const depth = sample.water - sample.height;
        if (depth < 1 || depth > 3 || !suitable(sample, biome, this.lowland) || (!sample.lake && sample.river !== 1)) return;
        const speed = Math.hypot(sample.flowX ?? 0, sample.flowZ ?? 0);
        if (edge !== undefined) {
            if (!edge || speed > 1.45 || edge.distance > 3.65) return;
            const shelter = smooth(0.21, 0.68, edge.cover) * (1 - smooth(0.72, 1.45, speed));
            const roll = random(this.seed, x, z, 824);
            const colony = patch(this.seed, x, z, 7, 825);
            const top = sample.water;
            if (depth === 1 && edge.distance <= 1.5 && !edge.gravel && roll < 0.47 * shelter) {
                blocks[top] = this.ids.cattail_water;
                return;
            }
            if (speed < 1.0 && roll > 1 - (sample.lake ? 0.48 : 0.27) * shelter) {
                blocks[top] = colony < 0.43 && depth < 3 ? this.ids.duckweed : this.ids.water_lily;
            }
            if ((depth > 1 || blocks[top] !== this.ids.water_lily && blocks[top] !== this.ids.duckweed)
                && random(this.seed, x, z, 826) < 0.42 * shelter) {
                blocks[sample.height + 1] = this.ids.water_milfoil;
            }
            return;
        }
        // Środek nurtu, bystrza i głębokie jeziora zostają wolne.
        const gap = sample.riverGap ?? -Infinity;
        const shallow = sample.lake ? depth <= 2 : gap > -1.65;
        if (!shallow || speed > 1.5) return;

        const cover = patch(this.seed, x, z, 11, 75);
        const shelter = smooth(0.3, 0.76, cover);
        const roll = random(this.seed, x, z, 76);
        let surface = 0;
        // Pływające liście tylko w spokojnej wodzie blisko brzegu.
        // Rzęsa ma rzadsze, małe płaty; nie zakrywa całej tafli.
        if (speed < 1.05 && roll < 0.22 * shelter) {
            const species = patch(this.seed, x, z, 23, 77);
            surface = species < 0.4 && depth <= 2 ? this.ids.duckweed : this.ids.water_lily;
        }

        let root = 0;
        if (depth === 1 && !surface && random(this.seed, x, z, 78) < 0.22 * shelter) {
            root = this.ids.cattail_water;
        } else if (random(this.seed, x, z, 79) < (0.08 + 0.3 * shelter) * (1 - smooth(0.85, 1.5, speed))) {
            root = this.ids.water_milfoil;
        }
        if (root && (depth > 1 || !surface)) blocks[sample.height + 1] = root;
        if (surface) blocks[sample.water] = surface;
    }
}
