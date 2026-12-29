import { getBlockId } from '../../blocks/BlockRegistry.js';
import { patch, random, smooth } from './RiverVegetation.js';

const coral = ['coral_branch', 'coral_table', 'coral_tube', 'coral_fan'];

// Wysokości są liczone w dół od lustra morza. Używamy tych samych pól
// dla przekroju, chunków i horyzontu, bez losowania w kolejności ładowania.
export class Seabed {
    constructor(generator, noise) {
        this.g = generator;
        this.seed = generator.plantSeed;
        this.fault = noise(151);
        this.bend = noise(152);
        this.shelf = noise(153);
        this.ridge = noise(154);
        this.boulder = noise(155);
        this.reef = noise(156);
        this.substrate = noise(157);
        this.ids = Object.fromEntries([...coral, 'sea_grass', 'kelp_stem', 'kelp_tip',
            'sand', 'gravel', 'limestone', 'slate', 'basalt', 'stone'].map(type => [type, getBlockId(type)]));
    }

    shape(x, z, s) {
        s.bottom = 0;
        s.trench = s.reef = 0;
        const g = this.g, sea = g.seaLevel, depth = sea - s.height;
        if (!s.ocean || depth <= 0 || s.water !== sea || s.river || s.lake || s.waterfallPool) return;
        const open = smooth(3, 17, -s.coastDistance) * smooth(3, 18, Math.min(s.riverGap, s.lakeGap));
        if (open <= 0 || depth < 2) return;

        // Zostaw miejsce pod równiną abisalną na głębokie szczeliny. Ich
        // oś to kręta izolinia pola, a nie ciąg niezależnych okrągłych dołów.
        const deep = smooth(16, 50, depth);
        const shelf = g.field(this.shelf, x, z, 102, 3);
        const detail = g.field(this.boulder, x, z, 8, 2);
        const ridge = g.field(this.ridge, x, z, 30, 2);
        let floor = depth - Math.max(0, depth - 37) * 0.30 +
            (shelf * (3 + 5 * deep) + 1.65 * ridge + 0.7 * detail) * smooth(2, 14, depth);
        let trench = 0;
        if (depth > 20) {
            const bend = g.field(this.bend, x, z, 96, 2);
            const fault = g.field(this.fault, x + 23 * bend, z + 15 * shelf, 495, 1);
            const axis = Math.abs(fault + 0.13 * bend + 0.014 * ridge);
            const span = 0.108 + 0.026 * shelf;
            // Półki na zboczach, stroma ściana i wąska, nieregularna niecka.
            trench = smooth(20, 39, depth) * (0.25 * (1 - smooth(0, span * 1.9, axis)) +
                0.55 * (1 - smooth(span * 0.13, span, axis)) + 0.20 * (1 - smooth(0, span * 0.34, axis)));
            floor += (89 + 3 * ridge + detail - floor) * trench;
        }

        // Poszarpane grzbiety z drobniejszymi głazami u podstawy. Pomiędzy
        // nimi pozostają piaszczyste przełęcze i pola żwiru.
        const crag = smooth(0.13, 0.74, ridge + detail * 0.46 + 0.24 * s.coastRock);
        const stack = crag * (2.1 + 6.4 * smooth(5, 28, depth)) + 1.9 * smooth(0.44, 0.85, detail);
        const rock = stack * (1 - trench) * smooth(2, 8, depth);
        floor -= rock;

        // Kolonie na nasłonecznionych wapiennych ławicach. Przerwy w
        // pierścieniach i piaszczyste środki ławic tworzą płytkie laguny.
        let reef = 0;
        if (depth < 32 && depth > 3) {
            const warmth = smooth(-0.06, 0.36, g.temperatureAt(x, z));
            const rim = Math.abs(g.field(this.reef, x, z, 74, 2) - 0.21 + detail * 0.14);
            reef = warmth * (1 - smooth(0.08, 0.36, rim)) * smooth(3, 7, depth) *
                (1 - smooth(17, 32, depth)) * smooth(-0.55, 0.16, shelf + ridge * 0.38);
            floor -= reef * Math.min(7, floor * 0.43) * (1 + 0.36 * detail);
        }

        const target = Math.max(Math.min(depth, 3), Math.min(sea - 3, floor));
        s.height = sea - Math.round(depth + (target - depth) * open);
        s.trench = trench * open;
        s.reef = reef * open;
        const sediment = g.field(this.substrate, x, z, 21, 2) + 0.33 * detail;
        const ids = this.ids;
        let material = ids.sand;
        if (s.reef > 0.25) material = ids.limestone;
        else if (s.trench > 0.16 || rock * open > 0.86) {
            material = deep > 0.50 ? (shelf > 0 ? ids.slate : ids.basalt)
                : sediment > 0.25 ? ids.limestone : ids.stone;
        } else if (sediment + 0.55 * deep + 0.43 * s.coastRock > 0.35) material = ids.gravel;
        s.bottom = material;
        s.bedThickness = material === ids.gravel ? 2 : material === ids.sand ? 3 :
            3 + Math.ceil(rock + 5 * s.reef);
    }

    fillWater(x, z, s, blocks) {
        const depth = s.water - s.height;
        if (!s.bottom || depth < 3 || depth > 31) return;
        const base = s.height + 1, { ids, seed } = this;
        const roll = random(seed, x, z, 951);
        if (s.reef > 0.25 && depth <= 22) {
            const cluster = patch(seed, x, z, 5, 952);
            if (roll < (0.24 + 0.58 * cluster) * smooth(0.22, 0.77, s.reef)) {
                const species = patch(seed, x, z, 6, 953) * 0.68 + random(seed, x, z, 954) * 0.32;
                blocks[base] = ids[coral[species < 0.40 ? 0 : species < 0.53 ? 1 : species < 0.63 ? 2 : 3]];
            }
            return;
        }

        const grove = patch(seed, x, z, 19, 955);
        const cover = patch(seed, x, z, 6, 956);
        const kelp = smooth(0.45, 0.81, grove) * smooth(3, 9, depth) * (1 - smooth(21, 32, depth));
        if (roll < kelp * (0.08 + 0.28 * cover)) {
            const length = Math.min(depth - 2, 2 + Math.floor((2 + 7 * cover) * random(seed, x, z, 957) + 2 * kelp));
            blocks.fill(ids.kelp_stem, base, base + length - 1);
            blocks[base + length - 1] = ids.kelp_tip;
        } else if (depth < 16 && roll > 1 - 0.56 * smooth(0.42, 0.82, cover) * (1 - smooth(8, 16, depth))) {
            blocks[base] = ids.sea_grass;
        }
    }
}
