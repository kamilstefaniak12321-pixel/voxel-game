import { AIR_ID, WATER_SOURCE_ID as WATER, isOpaqueId } from '../../blocks/BlockRegistry.js';
import { WATER_SURFACE } from '../../config.js';
import { seedToNumber } from '../Noise.js';
import { random } from '../terrain/RiverVegetation.js';
import { remember, SWIM_TICK as STEP } from './MarinePopulation.js';
import { sensePlayer, WATCH, FLEE } from './AnimalAwareness.js';

const TAU = Math.PI * 2;
const DIRECTIONS = [[1,0], [0,1], [-1,0], [0,-1]];
const fresh = biome => biome === 'river' || biome === 'lake';
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// Rezerwujemy wąski pas prostopadły do brzegu, z prześwitem dla całego
// łuku w obie strony. Bez wywołań generatora i szukania dna w kolumnie.
function clear(world, x, z, bottom, top) {
    for (let y = bottom; y <= top; y++) {
        if (world.getBlockId(x, y, z) !== AIR_ID) return false;
    }
    return true;
}

function wet(world, x, y, z, top) {
    return world.getBlockId(x, y, z) === WATER && fresh(world.biomeAt(x,z)) &&
        clear(world, x, z, y + 1, top);
}

function valid(world, h) {
    if (!isOpaqueId(world.getBlockId(h.x, h.y - 1, h.z)) ||
        !clear(world, h.x, h.z, h.y, h.y + 1)) return false;
    for (let i = 1; i <= h.cells; i++) {
        if (!wet(world, h.x + i*h.dx, h.waterY, h.z + i*h.dz, h.y + 1)) return false;
    }
    return true;
}

function spawn(home, seed) {
    const { x, y, z, dx, dz } = home;
    const scale = 0.88 + 0.24 * seed;
    const yaw = Math.atan2(dx, dz);
    const a = {
        kind: 'frog', home, seed, scale, length: 0.36 * scale,
        x: x + 0.5, y, z: z + 0.5, yaw, pitch: 0, roll: 0, turn: 0,
        phase: TAU * seed, age: 0, activity: 0, stretch: 0,
        state: 'idle', timer: 0, heading: yaw,
        landing: home.cells === 1 ? 0.95 : 1.55 + 0.15 * seed,
        reach: home.cells + 0.05 + 0.16 * seed,
        surface: home.waterY + WATER_SURFACE, offset: 0
    };
    remember(a);
    return a;
}

function face(a, heading) {
    const d = heading - a.yaw;
    const angle = Math.atan2(Math.sin(d), Math.cos(d));
    a.yaw += Math.max(-0.25, Math.min(0.25, angle));
    return Math.abs(angle) < 0.25;
}

function step(a, observer, splash) {
    remember(a);
    const h = a.home;
    a.age += STEP;
    a.timer += STEP;
    a.phase += TAU * STEP * (0.51 + a.seed * 0.17 + a.activity * 0.85);
    const reaction = sensePlayer(a, observer, STEP, 3.55 + 1.2 * a.seed, .16);
    if (a.state === 'idle' || a.state === 'watch') {
        // Po zauważeniu ruchu żaba zastyga. Przy alarmie kończy zwrot
        // w kierunku wody, także gdy gracz zdążył już przebiec obok.
        if (reaction === FLEE) a.launching = true;
        if (!a.launching && reaction === WATCH) {
            a.state = 'watch';
            face(a, Math.atan2(observer.x - a.x, observer.z - a.z));
            return;
        }
        a.state = 'idle';
        const glance = Math.sin(a.phase * 0.38) * Math.max(0, Math.sin(a.phase * 0.19));
        if (face(a, a.heading + (a.launching ? 0 : glance)) && a.launching) {
            a.launching = false;
            a.state = 'leap';
            a.timer = 0;
        }
        return;
    }
    if (a.state === 'swim') {
        // Po pierwszym zanurzeniu żaba odpływa od brzegu. Wraca dopiero
        // po odejściu gracza, z zapasem dystansu żeby uniknąć pętli skoków.
        const safe = reaction !== FLEE && distance(h, observer) > 6.5 && distance(a, observer) > 5;
        const returning = safe && a.timer > 3.8 + a.seed * 2;
        const goal = returning ? a.landing : a.reach;
        const moving = Math.abs(goal - a.offset) > 0.001;
        const ready = face(a, a.heading + (returning ? Math.PI : moving ? 0 : 0.6 * Math.sin(a.phase * 0.42)));
        a.activity += ((moving ? 1 : 0.16) - a.activity) * 0.18;
        if (ready && moving) {
            const stride = STEP * (0.78 + 0.4 * Math.sin(a.phase));
            a.offset += Math.max(-stride, Math.min(stride, goal - a.offset));
        }
        a.y = a.surface - 0.105 + 0.017 * Math.sin(a.phase) - 0.13 * Math.exp(-5 * a.timer);
        a.pitch *= 0.72;
        if (returning && ready && !moving) {
            a.state = 'return';
            a.timer = 0;
            a.activity = 0;
        }
    } else {
        const outward = a.state === 'leap';
        const high = h.y > h.waterY + 1;
        const t = Math.min(1, a.timer / (high ? 0.65 : h.cells === 1 ? 0.4 : 0.52));
        const u = outward ? t : 1 - t;
        // Parabola liczona od brzegu do tafli. Przy powrocie odtwarzamy
        // dokładnie ten sam tor, również przy brzegu wyższym o jeden blok.
        const rise = high ? 4.65 : h.cells === 1 ? 2 : 2.85;
        a.offset = a.landing * u;
        a.y = h.y + (a.surface - 0.105 - h.y + rise * (1 - u)) * u;
        a.pitch = 0.46 * Math.cos(Math.PI * t);
        a.stretch = Math.sin(Math.PI * t) ** 0.55;
        if (t === 1) {
            a.state = outward ? 'swim' : 'idle';
            a.stretch = 0;
            a.timer = 0;
            if (!outward) a.pitch = 0;
        }
    }
    a.x = h.x + 0.5 + h.dx * a.offset;
    a.z = h.z + 0.5 + h.dz * a.offset;
    if (a.state === 'swim' && a.timer === 0) splash?.(a.x, a.surface, a.z);
}

export class Frogs {
    constructor(world) {
        this.world = world;
        this.seed = seedToNumber(world.seed);
        this.list = [];
        this.queue = [];
        this.time = this.accumulator = 0;
        this.onSplash = null;
    }

    offer(x, waterY, z) {
        if (this.queue.length < 32) this.queue.push({x, waterY, z});
    }

    inspect({x, waterY, z}, observer, limit, range) {
        const w = this.world;
        if (w.getBlockId(x, waterY, z) !== WATER || !fresh(w.biomeAt(x,z))) return;
        for (const [dx,dz] of DIRECTIONS) {
            let bx = x, bz = z;
            for (let i = 0; i < 3 && w.getBlockId(bx,waterY,bz) === WATER; i++) {
                bx -= dx;
                bz -= dz;
            }
            if (!isOpaqueId(w.getBlockId(bx,waterY,bz))) continue;
            let y = waterY + 1;
            if (isOpaqueId(w.getBlockId(bx,y,bz))) y++;
            if (!clear(w,bx,bz,y,y+1)) continue;
            const h = {x: bx, y, z: bz, dx, dz, waterY, cells: 0};
            const d = distance(h, observer);
            if (d > range || this.list.some(a => distance(h, a.home) < 4.5)) continue;
            for (let i = 1; i <= 3 && wet(w,bx+dx*i,waterY,bz+dz*i,y+1); i++) h.cells++;
            if (!h.cells || (y > waterY + 1 && h.cells < 2)) continue;
            if (this.list.length >= limit) {
                let far = -1, max = d + 4;
                for (let i = 0; i < this.list.length; i++) {
                    const r = distance(this.list[i].home, observer);
                    if (r > max) { far = i; max = r; }
                }
                if (far < 0) continue;
                this.list.splice(far, 1);
            }
            this.list.push(spawn(h, random(this.seed,bx,bz,8437)));
            return;
        }
    }

    update(dt, observer, low = false) {
        const range = low ? 17 : 26, limit = low ? 6 : 12;
        this.accumulator += Math.min(0.15, dt);
        while (this.accumulator + 1e-10 >= STEP) {
            this.accumulator = Math.max(0, this.accumulator - STEP);
            this.time += STEP;
            let n = 0;
            for (const a of this.list) {
                if (n >= limit || distance(a.home, observer) > range + 6 || !valid(this.world, a.home)) continue;
                step(a, observer, this.onSplash);
                this.list[n++] = a;
            }
            this.list.length = n;
            for (let i = 0; i < 2 && this.queue.length; i++) {
                this.inspect(this.queue.shift(), observer, limit, range);
            }
        }
    }
}
