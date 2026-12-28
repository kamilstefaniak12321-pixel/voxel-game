// Geometria koryta dla nowych światów. Zlewnie, przelewy i 16-blokowa
// siatka spływu pozostają wspólne z Rivers.js. Odległości w blokach.
import { RIVERS } from './TerrainShape.js';

export const CHANNEL = {
    halfWidth: [2.4, 12.5],
    estuary: 1.48,
    growthLength: 288,
    bank: 32,
    bend: 25,
    bendScale: 148,
    bendSlope: [0.012, 0.12]
};

function ramp(lo, hi, x) {
    const t = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
    return t * t * (3 - 2 * t);
}

export class RiverChannels {
    constructor(noise) {
        this.noise = noise;
        this.nodes = new Map();
    }

    // Współrzędne węzła muszą być jednakowe dla wszystkich dopływów.
    // Maksimum długości i minimum odległości od ujścia są niezależne od
    // kolejności odkrywania źródeł. Za jeziorem rzeka zachowuje rozmiar.
    collect(cells, levels, upstream, startLake, endLake, water) {
        const last = cells.length - 1;
        for (let i = 0; i <= last; i++) {
            const k = cells[i];
            const before = Math.max(0, i - 2), after = Math.min(last, i + 2);
            const grade = (levels[before] - levels[after]) / (RIVERS.cell * Math.max(1, after - before));
            const toShore = Math.min(last - i, startLake ? i : Infinity);
            let node = this.nodes.get(k);
            if (!node) {
                node = { length: -1, shore: Infinity, grade: 0, sea: Infinity, incoming: [] };
                this.nodes.set(k, node);
            }
            const length = upstream + i * RIVERS.cell;
            if (i && !node.incoming.includes(cells[i - 1])) node.incoming.push(cells[i - 1]);
            const prev = cells[i - 1] ?? Infinity;
            const next = cells[i + 1] ?? Infinity;
            const tie = length === node.length && (prev < (node.before ?? Infinity) ||
                (prev === (node.before ?? Infinity) && next < (node.after ?? Infinity)));
            if (length > node.length || tie) {
                node.length = length;
                node.before = cells[i - 1];
                node.after = cells[i + 1];
            }
            node.shore = Math.min(node.shore, toShore);
            node.grade = Math.max(node.grade, grade);
            if (!endLake) node.sea = Math.min(node.sea, last - i);
        }
        // Ten sam próg może należeć do dopływu i odpływu jeziora. Przy
        // wyższej wodzie na wspólnym odcinku wyrównaj również wcześniej
        // napotkane odnogi, tylko do pierwszego wyższego progu.
        const pending = [];
        for (let i = last; i >= 0; i--) {
            const k = cells[i];
            const required = Math.max(levels[i], i < last ? water.get(cells[i + 1]) : -Infinity);
            if (water.has(k) && required > water.get(k)) pending.push(k);
            water.set(k, Math.max(water.get(k) ?? required, required));
        }
        while (pending.length) {
            const k = pending.pop();
            const level = water.get(k);
            for (const prior of this.nodes.get(k).incoming) {
                if (water.get(prior) >= level) continue;
                water.set(prior, level);
                pending.push(prior);
            }
        }
        return upstream + last * RIVERS.cell;
    }

    point(k, x, z, level, count, slope) {
        const node = this.nodes.get(k);
        const length = node?.length ?? 0;
        const grade = node?.grade ?? slope;
        const flat = 1 - ramp(...CHANNEL.bendSlope, grade);
        const mature = ramp(0, CHANNEL.growthLength, length);
        const shelf = this.noise.noise2D((x + 271) / 86, (z - 109) / 86);
        const [spring, maxWidth] = CHANNEL.halfWidth;
        const flare = (CHANNEL.estuary - 1) * (1 - ramp(0, 4, node?.sea ?? Infinity));
        const width = (1 + flare) * Math.min(maxWidth, maxWidth * (0.95 + 0.13 * shelf),
            (spring + mature * (1.3 + flat * 1.15) + 2.45 * (Math.sqrt(count) - 1)) *
            (1 + shelf * 0.21) * (0.85 + 0.15 * flat));

        // Dwa kolejne przesunięcia w poprzek doliny. Faza zmienia się
        // powoli, żeby kolejne zakola miały różne promienie. Przesuwamy
        // węzły przed zaokrągleniem łuków, co utrzymuje ciągłość przy
        // skrętach i na zbiegu dopływów. Przelew i ujście są zakotwiczone.
        const bends = flat * ramp(0, 3, node?.shore ?? 0) * ramp(0, 64, length) * (0.62 + 0.38 * mature);
        if (bends > 0) {
            const u = 0.8 * x + 0.6 * z, v = 0.8 * z - 0.6 * x;
            const phase = this.noise.noise2D(u / 135, v / 135);
            const cycle = 2 * Math.PI / CHANNEL.bendScale;
            const du = bends * CHANNEL.bend * Math.sin(cycle * v + 2.4 * phase);
            const dv = bends * CHANNEL.bend * 0.85 * Math.sin(1.13 * cycle * (u + 0.55 * du) - 2.2 * phase);
            x += 0.8 * du - 0.6 * dv;
            z += 0.6 * du + 0.8 * dv;
        }

        return { x, z, level, width, meander: 0, bends,
            speed: Math.min(RIVERS.flow[1], RIVERS.flow[0] + RIVERS.flowSlope * slope) };
    }
}
