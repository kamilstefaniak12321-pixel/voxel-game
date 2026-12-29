import { CHUNK_SIZE, WATER_SURFACE } from '../../config.js';
import { getBlockId, isSolidId, isWaterSourceId } from '../../blocks/BlockRegistry.js';
import { seedToNumber } from '../Noise.js';
import { random } from '../terrain/RiverVegetation.js';
import { swimStep } from './Swimming.js';

// Długość modelu, prędkość w blokach/s, najmniejsza i największa grupa.
export const SPECIES = {
    sardine:       [0.62, 1.65, 10, 15],
    mackerel:      [1.08, 2.00,  6, 10],
    clownfish:     [0.60, 0.78,  3,  6],
    tang:          [0.85, 1.15,  5,  8],
    butterflyfish: [0.70, 1.05,  4,  7],
    turtle:        [1.55, 0.83,  1,  1],
    jelly:         [1.25, 0.18,  2,  4]
};

export const MARINE_LIMIT = 108;
export const SWIM_TICK = 1 / 30;
const TAU = 2 * Math.PI;
const reef = new Set(['coral_branch', 'coral_table', 'coral_tube', 'coral_fan'].map(getBlockId));
const kelp = getBlockId('kelp_stem');
const limestone = getBlockId('limestone');
const sq = (a) => a * a;
const distance2 = (a, b) => sq(a.x - b.x) + sq(a.y - b.y) + sq(a.z - b.z);

// Kolizje z faktyczną wodą, również po przebudowie dna przez gracza.
// Brak danych sąsiada jest przeszkodą. Liście glonów są giętkie, korale nie.
export function fitsWater(world, a, x, y, z) {
    if (y + a.up > a.group.surface || y - a.down < 0) return false;
    const x1 = Math.floor(x + a.radius), z1 = Math.floor(z + a.radius);
    const lo = Math.floor(y - a.down), hi = Math.floor(y + a.up);
    const nearAir = a.kind === 'turtle' && y + a.scale > a.group.surface;
    for (let ix = Math.floor(x - a.radius); ix <= x1; ix++) {
        for (let iz = Math.floor(z - a.radius); iz <= z1; iz++) {
            if (nearAir && isSolidId(world.getBlockId(ix, Math.ceil(a.group.surface), iz))) return false;
            for (let iy = lo; iy <= hi; iy++) {
                const id = world.getBlockId(ix, iy, iz);
                if (!isWaterSourceId(id) || reef.has(id)) return false;
            }
        }
    }
    return true;
}

export function remember(a) {
    a.lastX = a.x; a.lastY = a.y; a.lastZ = a.z;
    a.lastYaw = a.yaw; a.lastPitch = a.pitch; a.lastRoll = a.roll;
    a.lastPhase = a.phase;
}

// Grupy są lokalne jak jeżyki. Te same współrzędne i ziarno odtwarzają
// te same siedliska, bez śledzenia ryb w zapisie ani w pustych chunkach.
export class MarinePopulation {
    constructor(world) {
        this.world = world;
        this.seed = seedToNumber(world.seed);
        this.list = [];
        this.groups = new Map();
        this.canSwim = (a, x, y, z) => fitsWater(world, a, x, y, z);
        this.time = this.accumulator = this.scanIn = 0;
    }

    // Dwa niezależne rozstawy siedlisk: ławice i rzadsi mieszkańcy morza.
    // Próbkujemy tylko odczytane kolumny. Bez generowania terenu ani
    // wyszukiwania bloków w całym zasięgu wzroku.
    habitat(i, j, spacing, layer, observer, range) {
        const salt = spacing * 100 + layer * 31, seed = this.seed;
        const roll = k => random(seed, i, j, salt + k);
        const x = Math.floor((i + 0.12 + 0.76 * roll(1)) * spacing);
        const z = Math.floor((j + 0.12 + 0.76 * roll(2)) * spacing);
        // Jeśli już w poziomie jest zbyt daleko, głębokość tego nie zmieni.
        if (observer && sq(x + 0.5 - observer.x) + sq(z + 0.5 - observer.z) > range * range) return null;
        const key = [spacing, i, j, layer].join(',');
        if (observer && this.groups.has(key)) return null;
        const world = this.world, sea = world.generator.seaLevel;
        if (world.biomeAt(x, z) !== 'sea') return null;
        // Cała pionowa kolumna leży w jednym chunku. Nadal czytamy bieżące
        // bloki, w tym dno i przeszkody przebudowane przez gracza.
        const cx = Math.floor(x / CHUNK_SIZE), cz = Math.floor(z / CHUNK_SIZE);
        const chunk = world.getChunk?.(cx, cz);
        const lx = x - cx * CHUNK_SIZE, lz = z - cz * CHUNK_SIZE;
        let y = sea, coral = false, forest = false;
        while (y > 0) {
            const id = chunk ? chunk.getId(lx, y, lz) : world.getBlockId(x, y, z);
            if (!isWaterSourceId(id)) break;
            if (reef.has(id)) coral = true;
            if (id === kelp) forest = true;
            y--;
        }
        const depth = sea - y;
        if (depth < 3 || (layer && depth < 21 * layer + 6)) return null;
        const surface = sea + WATER_SURFACE;
        const reefFlat = coral || (depth <= 22 && (chunk ? chunk.getId(lx, y, lz) : world.getBlockId(x, y, z)) === limestone);
        const r = roll(3);
        let kind;
        if (spacing === 19) {
            kind = !layer && depth >= 4 && r < (forest || reefFlat ? 0.58 : 0.30) ? 'turtle' : 'jelly';
        } else if (reefFlat || (!layer && depth < 14 && r < 0.63)) {
            const species = roll(4);
            kind = species < 0.33 ? 'clownfish' : species < 0.69 ? 'tang' : 'butterflyfish';
        } else {
            kind = depth < 6 || r < 0.55 ? 'sardine' : 'mackerel';
        }
        // Na rafie ryby trzymają się kryjówek, w toni zostawiają nad
        // sobą kilka bloków wody. Głębsze warstwy nie zasiedlają płycizn.
        const nearBed = kind === 'clownfish' || kind === 'butterflyfish' || kind === 'tang';
        const immersion = nearBed ? depth - (1.7 + 2.1 * roll(5)) :
            layer * 21 + 1.4 + (kind === 'turtle' ? 3.8 : 8) * roll(5);
        const level = Math.max(y + 2.05, surface - Math.max(1.05, immersion));
        return { x: x + 0.5, y: level, z: z + 0.5, surface, seafloor: y + 1, kind, key,
            seed: Math.floor(roll(6) * 4294967296) };
    }

    populate(group, budget) {
        const { kind, seed } = group;
        const [size, speed, min, max] = SPECIES[kind];
        const roll = (i, salt) => random(seed, i, 0, salt);
        // Przy mniejszym limicie skracamy listę, bez przestawiania ławicy.
        const total = min + Math.floor(roll(0, 7) * (max - min + 1));
        const count = Math.min(budget, total);
        if (count < min) return;
        const heading = roll(0, 8) * TAU, sin = Math.sin(heading), cos = Math.cos(heading);
        const turtle = kind === 'turtle', jelly = kind === 'jelly';
        const spread = turtle ? 1.8 : jelly ? 2.6 : Math.sqrt(total) * size * 0.96;
        const start = this.list.length;
        for (let i = 0; i < count * 5 && this.list.length - start < count; i++) {
            const scale = 0.82 + roll(i, 9) * 0.34;
            const length = size * scale;
            const side = spread * (2 * roll(i,10) - 1), along = spread * (2 * roll(i,11) - 1);
            const x = group.x + side * cos + along * sin;
            const y = group.y + (roll(i,12) - 0.5) * (jelly ? 2.4 : 1.4);
            const z = group.z - side * sin + along * cos;
            const cruise = speed * (0.93 + 0.14 * roll(i,13));
            const a = {
                kind, group, x, y, z, scale, length, cruise, speed: cruise,
                yaw: heading + (roll(i,14) - 0.5) * 0.62, pitch: 0, roll: 0,
                phase: roll(i,15) * TAU, turn: 0, activity: 0.5, seed: roll(i,16),
                age: 0, radius: turtle ? 0.98 * scale : jelly ? 0.48 * scale : length * 0.53,
                up: turtle ? 0.3 * scale : jelly ? 0.37 * scale : length * 0.43,
                down: turtle ? 0.65 * scale : jelly ? 1.03 * scale : length * 0.43
            };
            if (!this.canSwim(a,x,y,z) || this.list.some(b => distance2(a,b) < sq((a.length+b.length) * 0.46))) continue;
            // Odrzucone miejsca rozstawienia nie zmieniają numeracji ławicy.
            a.member = this.list.length - start;
            remember(a);
            this.list.push(a);
        }
        if (this.list.length - start < min) this.list.length = start;
        else this.groups.set(group.key, group);
    }

    scan(observer, low) {
        const sea = this.world.generator?.seaLevel;
        const range = low ? 20 : 29, limit = low ? 51 : MARINE_LIMIT;
        if (!sea || observer.y > sea + range + 8) {
            this.list.length = 0;
            this.groups.clear();
            return;
        }
        const candidates = [];
        for (const spacing of [12, 19]) {
            const radius = Math.ceil(range / spacing);
            const cx = Math.floor(observer.x / spacing), cz = Math.floor(observer.z / spacing);
            for (let i = cx - radius; i <= cx + radius; i++) {
                for (let j = cz - radius; j <= cz + radius; j++) {
                    for (let layer = 0; layer <= 4; layer++) {
                        if (Math.abs(sea - 21 * layer - observer.y - 5) > range + 10) continue;
                        const home = this.habitat(i, j, spacing, layer, observer, range);
                        if (home && distance2(home,observer) <= range * range) candidates.push(home);
                    }
                }
            }
        }
        // Zachowaj aktywne grupy w pasie przejściowym, ale oddaj miejsce
        // bliższym siedliskom podczas długiego płynięcia lub nurkowania.
        candidates.push(...this.groups.values());
        candidates.sort((a,b) => distance2(a,observer) - distance2(b,observer));
        const retained = new Map();
        let remaining = limit;
        for (const home of candidates) {
            if (distance2(home,observer) > sq(range + 8)) break;
            if (!this.groups.has(home.key)) {
                const before = this.list.length;
                this.populate(home, remaining);
                remaining -= this.list.length - before;
            } else {
                const size = this.list.reduce((n,a)=>n + (a.group === home), 0);
                if (!size || size > remaining) continue;
                remaining -= size;
            }
            if (this.groups.has(home.key)) retained.set(home.key, home);
            if (!remaining) break;
        }
        this.groups = retained;
        this.list = this.list.filter(a => retained.has(a.group.key));
    }

    update(dt, observer, low = false) {
        this.scanIn -= dt;
        if (this.scanIn <= 0) {
            this.scan(observer, low);
            this.scanIn = 0.55;
        }
        this.accumulator += Math.min(0.15, dt);
        while (this.accumulator + 1e-10 >= SWIM_TICK) {
            this.accumulator = Math.max(0, this.accumulator - SWIM_TICK);
            this.time += SWIM_TICK;
            if (!this.list.length) continue;
            // Przy teleportacji, wyładowaniu chunka lub zmianie dna nie
            // zostawiaj zwierzęcia w powietrzu ani wewnątrz nowej skały.
            let n = 0;
            for (const a of this.list) {
                if (!this.canSwim(a,a.x,a.y,a.z)) continue;
                this.list[n++] = a;
                remember(a);
                a.age += SWIM_TICK;
            }
            this.list.length = n;
            swimStep(this.list, SWIM_TICK, this.time, observer, this.canSwim);
        }
    }
}
