import { AIR_ID, WATER_SOURCE_ID as WATER, isOpaqueId } from '../../blocks/BlockRegistry.js';
import { WATER_SURFACE } from '../../config.js';
import { hasSolidIce } from '../SurfaceIce.js';
import { seedToNumber } from '../Noise.js';
import { random } from '../terrain/RiverVegetation.js';
import { remember, SWIM_TICK as STEP } from './MarinePopulation.js';
import { sensePlayer, CALM, WATCH, FLEE } from './AnimalAwareness.js';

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
        clear(world, x, z, y + 1, top) && !hasSolidIce(world, x, y, z);
}

function valid(world, h) {
    if (!isOpaqueId(world.getBlockId(h.x, h.y - 1, h.z)) ||
        !clear(world, h.x, h.z, h.y, h.y + 1)) return false;
    for (let i = 1; i <= h.cells; i++) {
        if (!wet(world, h.x + i*h.dx, h.waterY, h.z + i*h.dz, h.y + 1)) return false;
    }
    return true;
}

export function usableBank(world, a) {
    if (!valid(world, a.home)) return false;
    if (a.hop && (!dry(world, a.hop.x, a.home.y, a.hop.z) ||
        !dry(world, a.hop.target.x, a.home.y, a.hop.target.z))) return false;
    if (a.trail?.length && !a.hop && !dry(world,Math.floor(a.x),a.home.y,Math.floor(a.z))) return false;
    return !(a.offset > a.reach) || wet(world,Math.floor(a.x),a.home.waterY,
        Math.floor(a.z),a.home.waterY+1);
}

export function spawnFrog(home, seed) {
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
        surface: home.waterY + WATER_SURFACE, offset: 0, dip: 0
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

function dry(world, x, y, z) {
    return isOpaqueId(world.getBlockId(x, y - 1, z)) && clear(world, x, z, y, y + 1);
}

// Krótkie skoki po płaskim brzegu. Zapamiętujemy drogę, żeby po odejściu
// gracza wrócić nią do sprawdzonego miejsca skoku do wody.
function hop(a, world, observer, back) {
    const x = Math.floor(a.x), z = Math.floor(a.z), y = a.home.y;
    let target = a.trail?.at(-1);
    if (!back) {
        const dx = observer.x - a.x, dz = observer.z - a.z;
        if (Math.hypot(dx, dz) <= 2 || a.eating > 0) return false;
        const alongX = Math.abs(dx) >= Math.abs(dz);
        const tx = x + (alongX ? Math.sign(dx) : 0), tz = z + (alongX ? 0 : Math.sign(dz));
        if (!dry(world, tx, y, tz)) return false;
        if (target?.x === tx && target.z === tz) back = true;
        else if (a.trail?.length >= 8) return false;
        else target = { x: tx, z: tz };
    }
    if (!face(a, Math.atan2(target.x - x, target.z - z))) return true;
    if (back) a.trail.pop();
    else (a.trail ??= []).push({ x, z });
    a.hop = { x, z, target };
    a.state = 'hop';
    a.timer = 0;
    return true;
}

// Za miejscem lądowania można płynąć dalej po ciągłej, wolnej tafli.
// Zachowujemy prostą drogę powrotną do brzegu.
function swimGoal(a, world, forward) {
    const h = a.home;
    const goal = Math.max(a.landing, Math.min(7, forward - 1.55));
    if (goal <= a.reach) return goal;
    let reach = a.reach;
    for (let i = h.cells + 1; reach < goal; ++i) {
        if (!wet(world, h.x + i*h.dx, h.waterY, h.z + i*h.dz, h.waterY + 1)) break;
        reach++;
    }
    return Math.min(goal, reach);
}

export function stepFrog(a, observer, splash, world) {
    remember(a);
    const h = a.home;
    a.age += STEP;
    a.timer += STEP;
    a.phase += TAU * STEP * (0.51 + a.seed * 0.17 + a.activity * 0.85);
    const reaction = sensePlayer(a, observer, STEP, 3.55 + 1.2 * a.seed, .16);
    if (a.state === 'hop') {
        const {x,z,target} = a.hop;
        const t = Math.min(1, a.timer / .47);
        a.x = x + .5 + (target.x - x) * t;
        a.z = z + .5 + (target.z - z) * t;
        a.y = h.y + 1.5 * t * (1 - t);
        a.stretch = Math.sin(Math.PI * t);
        a.pitch = .33 * Math.sin(TAU * t);
        if (t === 1) {
            a.pitch = a.stretch = a.timer = 0;
            a.state = 'idle';
            a.hop = null;
        }
        return;
    }
    const forward = a.seeking ? (observer.x - h.x - .5) * h.dx + (observer.z - h.z - .5) * h.dz : 0;
    const f = a.family;
    const nearby = f && (a === f.parent || a === f.mate || a === f.partner) &&
        (f.stage === 'nest' || (f.stage === 'care' && f.growth < .46));
    // Wiosną żaby same wskakują do wody, latem dłużej wygrzewają się
    // na brzegu. Różny czas postoju rozsuwa skoki sąsiadek.
    const season = (!f || f.stage === 'grown') && !a.seeking ? observer?.season : null;
    const bite = a.eating > 0 ? .16 * Math.sin(15 * a.eating) : 0;
    if (a.state === 'idle' || a.state === 'watch') {
        a.pitch = bite;
        // Po zauważeniu ruchu żaba zastyga. Przy alarmie kończy zwrot
        // w kierunku wody, także gdy gracz zdążył już przebiec obok.
        if (reaction === FLEE) a.launching = true;
        const bathing = season && reaction === CALM && a.timer > (0.7 + 0.65 * a.seed) *
            (7 * season.spring + 19 * season.summer + 13 * season.autumn + 4 * season.winter);
        const toWater = (!a.seeking && nearby) || forward > 1.55 + .5 * a.landing || bathing;
        if (a.trail?.length && (a.launching || !a.seeking || toWater)) {
            hop(a, world, observer, true);
            return;
        }
        if (a.seeking && !toWater && !a.launching && hop(a, world, observer, false)) return;
        if (!a.launching && !toWater && reaction === WATCH) {
            a.state = 'watch';
            face(a, Math.atan2(observer.x - a.x, observer.z - a.z));
            return;
        }
        a.state = 'idle';
        const glance = Math.sin(a.phase * 0.38) * Math.max(0, Math.sin(a.phase * 0.19));
        if (face(a, a.heading + (a.launching || toWater ? 0 : glance)) && (a.launching || toWater)) {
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
        const stay = season ? (8 * season.spring + 3 * season.summer + 13 * season.autumn
            + 48 * season.winter) * (0.8 + 0.4 * a.seed) : 0;
        const returning = a.seeking ? forward < .5 * a.landing : !nearby && safe && a.timer > 3.8 + a.seed * 2 + stay;
        const goal = returning ? a.landing : a.seeking ? swimGoal(a, world, forward)
            : nearby && reaction !== FLEE ? a.landing : a.reach;
        const moving = Math.abs(goal - a.offset) > 0.001;
        const ready = face(a, a.seeking && !returning && !moving
            ? Math.atan2(observer.x - a.x, observer.z - a.z)
            : a.heading + (returning || goal < a.offset ? Math.PI : moving ? 0 : .6 * Math.sin(a.phase * .42)));
        // Spokojny odpoczynek mieści się w sprawdzonej górnej warstwie
        // nawet na płyciźnie. Przed skokiem na brzeg najpierw się wynurz.
        const rest = season && !returning && !moving && reaction === CALM
            ? 0.35 * season.autumn + season.winter : 0;
        a.dip += (0.45 * rest - a.dip) * (rest ? 0.04 : 0.17);
        a.activity += ((moving ? 1 : 0.16 - 0.13 * rest) - a.activity) * 0.18;
        if (ready && moving) {
            const stride = STEP * (0.78 + 0.4 * Math.sin(a.phase));
            a.offset += Math.max(-stride, Math.min(stride, goal - a.offset));
        }
        a.y = a.surface - 0.105 + 0.017 * Math.sin(a.phase) - 0.13 * Math.exp(-5 * a.timer) - a.dip;
        a.pitch = a.eating > 0 ? bite : a.pitch * .72;
        if (returning && ready && !moving && a.dip < .02) {
            a.state = 'return';
            a.timer = 0;
            a.activity = a.dip = 0;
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

    makeRoom(observer, limit, minDistance) {
        if (this.list.length < limit) return true;
        if (!observer) return false;
        let far = -1;
        for (let i=0; i<this.list.length; i++) {
            const a = this.list[i];
            if (a.meals || a.family) continue;
            const d = Math.min(distance(a.home,observer),distance(a,observer));
            if (d > minDistance) { far = i; minDistance = d; }
        }
        if (far < 0) return false;
        this.list.splice(far,1);
        return true;
    }

    restore(record, low = false, observer) {
        const h = record?.home;
        if (!h || record.kind !== 'frog' ||
            ![h.x,h.y,h.z,h.dx,h.dz,h.waterY,h.cells].every(Number.isSafeInteger) ||
            Math.abs(h.dx) + Math.abs(h.dz) !== 1 || h.waterY < 0 ||
            h.y < h.waterY + 1 || h.y > h.waterY + 2 || h.cells < h.y - h.waterY || h.cells > 3 ||
            record.seed !== random(this.seed,h.x,h.z,8437) ||
            !isOpaqueId(this.world.getBlockId(h.x, h.waterY, h.z)) ||
            this.list.some(a => distance(h, a.home) < 4.5) || !valid(this.world, h)) return;
        if (!this.makeRoom(observer,low ? 6 : 12,observer ? Math.max(12,distance(h,observer)+4) : 0)) return;
        const a = spawnFrog({...h}, record.seed);
        this.list.push(a);
        return a;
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
            if (!this.makeRoom(observer,limit,d+4)) continue;
            this.list.push(spawnFrog(h, random(this.seed,bx,bz,8437)));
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
                if (n >= limit || distance(a.home,observer) > range + 6 || !usableBank(this.world,a)) continue;
                stepFrog(a, observer, this.onSplash, this.world);
                this.list[n++] = a;
            }
            this.list.length = n;
            for (let i = 0; i < 2 && this.queue.length; i++) {
                this.inspect(this.queue.shift(), observer, limit, range);
            }
        }
    }
}
