import { AIR_ID, isWaterSourceId } from '../../blocks/BlockRegistry.js';
import { hasSolidIce } from '../SurfaceIce.js';
import { sensePlayer, WATCH, FLEE } from './AnimalAwareness.js';

const TAU = Math.PI * 2;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const ease = t => t * t * (3 - 2 * t);
const angle = x => Math.atan2(Math.sin(x), Math.cos(x));

// Nie schodź pod półki ani pod konstrukcje. Nawet przy dnie wydra
// potrzebuje ciągłej kolumny wody, żeby móc zaczerpnąć powietrza.
function depth(world, x, z, top, limit, noseX = 0, noseZ = 0) {
    const x1 = Math.floor(x + Math.max(.31, noseX)), z1 = Math.floor(z + Math.max(.31, noseZ));
    for (let i = Math.floor(x + Math.min(-.31, noseX)); i <= x1; i++) {
        for (let j = Math.floor(z + Math.min(-.31, noseZ)); j <= z1; j++) {
            if (world.getBlockId(i, top + 1, j) !== AIR_ID || hasSolidIce(world, i, top, j)) return 0;
            for (let n = 0; n < limit; n++) {
                if (!isWaterSourceId(world.getBlockId(i, top - n, j))) {
                    if (!n) return 0;
                    limit = n;
                }
            }
        }
    }
    return limit;
}

export function validOtter(world, x, y, z, surface, noseX = 0, noseZ = 0) {
    const top = Math.floor(surface), need = top + 1 - Math.floor(y - .32);
    return y <= surface + .05 && need > 0 && depth(world, x, z, top, need, noseX, noseZ) === need;
}

function begin(a, state, seconds) {
    a.state = state;
    a.duration = a.left = seconds;
    a.chooseIn = 0;
}

function behavior(a, dt, observer, water, splash) {
    a.left ??= 2.7 + 1.6 * a.seed;
    a.left -= dt;
    const h = a.home;
    const level = sensePlayer(a, observer, dt, 3.65 + .4 * a.seed, .1);
    const variation = .5 + .5 * Math.sin(a.age * .73 + a.seed * TAU);
    if (level === FLEE) {
        if (a.state !== 'flee') {
            if (a.dive < .4) splash?.(a.x, a.surface, a.z, .89);
            begin(a, 'flee', 2.1 + variation);
        }
        a.alarmX = observer.x;
        a.alarmZ = observer.z;
        a.lookAgain = a.age + 7;
        a.left = Math.max(.9, a.left);
    } else if (a.seeking && a.state !== 'flee') {
        // Po nurkowaniu wydra wynurza się po drodze. Obie wydry
        // rozpoznają karmiącego niezależnie od roli w zabawie.
        if (a.state !== 'curious') begin(a, 'curious', 1);
        a.left = 1;
    } else if (a.state === 'watch' || a.state === 'curious') {
        // Po spostrzeżeniu człowieka wydra unosi pysk i przypatruje
        // mu się. Śmielsza z pary zbliża się wyłącznie do kogoś, kto
        // stoi spokojnie. Potem wraca do swoich zajęć.
        const quiet = a.calmTime >= 1.15;
        if (level !== WATCH || (a.state === 'curious' && !quiet)) {
            begin(a, 'swim', 2.5);
        } else if (a.state === 'watch' && !a.rank && quiet && a.left < .75) {
            begin(a, 'curious', 2.3 + .7 * a.seed);
        } else if (a.left <= 0) begin(a, 'swim', 2.5);
    } else if (level === WATCH && a.age >= (a.lookAgain ?? 0) &&
        (a.state === 'swim' || a.state === 'chase') && a.dive < .1) {
        begin(a, 'watch', 1.65 + .45 * a.seed);
        a.lookAgain = a.age + 12;
    }
    // Czas wybieramy przy rozpoczęciu czynności. Zmiana pory roku
    // nie urywa przewrotu ani nurkowania w połowie.
    const season = observer?.season;
    if (a.state === 'surface' && a.dive < .04) {
        begin(a, 'chase', 3.2 + 1.1 * variation + 1.8 * (season?.spring ?? 0));
    } else if (a.left <= 0) {
        switch (a.state) {
            case 'swim':
                if (water >= 2) begin(a, 'dive', 2.35 + 1.45 * variation + 1.75 * (season?.autumn ?? 0));
                else if (a.left < -1.5) begin(a, 'chase', 3.2 + variation + 1.8 * (season?.spring ?? 0));
                break;
            case 'dive':
            case 'flee':
                begin(a, 'surface', 0);
                break;
            case 'chase':
                if ((a.x - h.x) ** 2 + (a.z - h.z) ** 2 < 3.8 ** 2) {
                    begin(a, 'play', 2.75 + 1.2 * variation + (season ? 2.4 * season.summer - season.winter : 0));
                    a.rollStart = Math.round(a.roll / TAU) * TAU;
                } else if (a.left < -5) begin(a, 'swim', 2.8);
                break;
            case 'play':
                a.round = (a.round ?? 0) + 1;
                begin(a, 'swim', 3.1 + 1.9 * variation);
                break;
        }
    }
}

// Na przemian prowadzą zabawę i gonią za śladem drugiej wydry.
// Po wynurzeniu wracają ku brzegowi, na otwartej wodzie szukają głębi.
function chooseCourse(a, world, observer, animals) {
    const h = a.home, chase = a.state === 'chase', play = a.state === 'play';
    const flee = a.state === 'flee';
    const watching = a.state === 'watch' || a.state === 'curious';
    const out = a.state === 'swim' || a.state === 'dive';
    const wave = Math.sin(.78 * a.age + TAU * a.seed);
    const side = (a.rank ? -1 : 1) * (out ? 3.2 * wave : 2.1 * wave);
    // Latem wypływają dalej, zimą szukają głębi bliżej brzegu.
    const season = observer?.season;
    const forward = out ? 5.6 + wave + (season ? 1.25 * season.summer - 2.6 * season.winter : 0) : 1.1;
    let dx = h.x + h.dx * forward + h.dz * side - a.x;
    let dz = h.z + h.dz * forward - h.dx * side - a.z;
    if (flee) {
        dx = a.x - a.alarmX;
        dz = a.z - a.alarmZ;
    } else if (watching) {
        dx = observer.x - a.x;
        dz = observer.z - a.z;
    }
    let repelX = 0, repelZ = 0;
    for (const b of animals) {
        if (b === a || Math.abs(b.y - a.y) > 1) continue;
        const x = b.x - a.x, z = b.z - a.z;
        const d2 = x * x + z * z;
        if (d2 < 2.1) {
            const f = (2.1 - d2) * 2.5;
            repelX -= x * f;
            repelZ -= z * f;
        } else if (chase && a.left > 1 && (a.round ?? 0) % 2 !== a.rank &&
            b.kind === 'otter' && b.home === h && b.state !== 'flee' && d2 < 7 ** 2) {
            dx = x - .65 * Math.sin(b.yaw);
            dz = z - .65 * Math.cos(b.yaw);
        }
    }
    const flow = world.getWaterFlow?.(Math.floor(a.x), Math.floor(a.y), Math.floor(a.z));
    const strength = flow ? Math.min(.54, .58 / Math.max(1, Math.hypot(flow[0], flow[1]))) : 0;
    a.waterX = flow ? flow[0] * strength : 0;
    a.waterZ = flow ? flow[1] * strength : 0;
    const dist = Math.max(.9, Math.hypot(dx, dz));
    const aim = Math.atan2(dx / dist + repelX - a.waterX * .6, dz / dist + repelZ - a.waterZ * .6);
    // Sprawdź najpierw bliską przeszkodę, potem głębokość na wyprzedzenie.
    // W razie ślepego zaułka zawsze można wynurzyć się w miejscu.
    const need = h.top + 1 - Math.floor(a.y - .32);
    const probe = out || flee ? 4 : need;
    let best = -Infinity;
    a.course = a.yaw;
    a.room = 0;
    for (let i = 0; i < 8; i++) {
        const yaw = aim + i * TAU / 8, x = Math.sin(yaw), z = Math.cos(yaw);
        if (depth(world, a.x + .68 * x, a.z + .68 * z, h.top, need) < need) continue;
        const ahead = depth(world, a.x + 1.32 * x, a.z + 1.32 * z, h.top, probe);
        const score = Math.cos(yaw - aim) + .57 * Math.cos(yaw - a.yaw)
            + (ahead < need ? -1.65 : out ? .33 * ahead : 0);
        if (score > best) {
            best = score;
            a.course = yaw;
            a.room = ahead;
        }
    }
    a.pace = best === -Infinity ? 0 : flee ? 3.25 : play ? .23 : chase ? 2.12 : 1.48;
    if (out && season) a.pace *= 1 + .14 * season.spring - .29 * season.winter;
    if (watching) {
        if (a.seeking) {
            const x = a.x - h.x, z = a.z - h.z;
            const limit = x*x + z*z >= 10**2 && x*dx + z*dz >= 0;
            a.pace = limit || a.eating > 0 || best === -Infinity ? 0 : clamp((dist - 1.72) * 1.4, 0, 1.6);
            if (!a.pace || Math.sin(a.course)*dx + Math.cos(a.course)*dz <= 0) {
                a.course = Math.atan2(dx, dz);
            }
        } else {
            a.course = Math.atan2(dx, dz);
            a.pace = a.state === 'curious' && best > 0 ? clamp((dist - 3.95) * .85, 0, .93) : 0;
        }
        // Hamowanie w nurcie, żeby nie znosiło zwierzęcia pod nogi gracza.
        a.waterX *= a.seeking ? 0 : .12;
        a.waterZ *= a.seeking ? 0 : .12;
    }
    a.chooseIn = .15 + a.seed * .08;
}

function pose(a, dt, splash) {
    // Leżenie na plecach pomiędzy dwoma półobrotami. Kąt jest ciągły
    // podczas interpolacji klatek i przy przerwaniu zabawy przez gracza.
    let roll = Math.round(a.roll / TAU) * TAU - a.turn * .22;
    if (a.state === 'play') {
        const into = ease(clamp((a.duration - a.left) / .77, 0, 1));
        const out = ease(clamp(1 - a.left / .68, 0, 1));
        roll = a.rollStart + Math.PI * (a.rank ? -1 : 1) * (into + out);
    }
    a.roll += clamp(roll - a.roll, -7.5 * dt, 7.5 * dt);
    a.play = .5 - .5 * Math.cos(a.roll);
    const dive = clamp((a.surface - a.y) / .65, 0, 1);
    if ((dive >= .42 && a.dive < .42) || (dive <= .16 && a.dive > .16)) {
        splash?.(a.x, a.surface, a.z, .64);
    }
    a.dive = dive;
    a.activity = clamp(.13 + a.speed * .29 + Math.abs(a.vy) * .17, 0, 1);
    a.phase += dt * TAU * (.38 + 1.55 * a.activity);
    const lift = a.seeking && a.eating > 0 ? .13 + .19 * Math.cos(a.eating * 14) :
        a.state === 'watch' || a.state === 'curious' ? .19 : 0;
    const pitch = Math.atan2(a.vy, .8 + a.speed) + .035 * Math.sin(a.phase) + lift;
    a.pitch += (pitch - a.pitch) * dt * 8;
    a.wakeIn = (a.wakeIn ?? a.seed) - dt;
    if (a.wakeIn <= 0 && a.dive < .12) {
        const burst = a.state === 'play' || a.state === 'chase';
        splash?.(a.x, a.surface, a.z, burst ? .51 : .17 + .2 * a.activity);
        a.wakeIn = (burst ? .65 : 1.65) + .34 * Math.sin(.47 * a.phase);
    }
}

export function otterStep(a, dt, world, observer, animals, splash) {
    const water = depth(world, a.x, a.z, a.home.top, 4);
    if (!water || a.y - .32 < a.home.top + 1 - water || a.y > a.surface + .05) return false;
    behavior(a, dt, observer, water, splash);
    a.chooseIn = (a.chooseIn ?? 0) - dt;
    if (a.chooseIn <= 0) chooseCourse(a, world, observer, animals);
    a.flowX = (a.flowX ?? 0) + (a.waterX - (a.flowX ?? 0)) * dt * 5;
    a.flowZ = (a.flowZ ?? 0) + (a.waterZ - (a.flowZ ?? 0)) * dt * 5;
    const error = angle(a.course - a.yaw);
    a.turn = clamp(error * 1.8, -1, 1);
    a.yaw += dt * a.turn * (a.state === 'flee' ? 5.3 : a.state === 'play' ? .86 : 3.15);
    const pace = a.pace * (.89 + .11 * Math.sin(a.phase)) * Math.max(.12, Math.cos(error));
    a.speed += (pace - a.speed) * dt * 5;
    const dx = Math.sin(a.yaw), dz = Math.cos(a.yaw);
    const noseX = dx * .62 * a.scale, noseZ = dz * .62 * a.scale;
    let x = a.x + dt * (a.flowX + dx * a.speed);
    let z = a.z + dt * (a.flowZ + dz * a.speed);
    // Po nagłym zwrocie drugiej wydry wyhamuj przed zderzeniem.
    for (const b of animals) {
        if (b === a || Math.abs(b.y - a.y) > .42) continue;
        const distance = (x - b.x) ** 2 + (z - b.z) ** 2;
        if (distance < .63 ** 2 && distance < (a.x - b.x) ** 2 + (a.z - b.z) ** 2) {
            x = a.x;
            z = a.z;
            a.speed *= .7;
            break;
        }
    }

    const diving = a.state === 'dive' || a.state === 'flee';
    const target = diving ? Math.min(2.42 + .24 * Math.sin(a.phase * .44),
        water - .64, Math.max(0, a.room - .63)) : 0;
    const down = clamp((a.surface - target - a.y) * 3, -1.56, 1.75);
    a.vy = (a.vy ?? 0) + (down - (a.vy ?? 0)) * dt * 7;
    const y = Math.min(a.surface, a.y + dt * a.vy);
    if (validOtter(world, x, y, z, a.surface, noseX, noseZ)) {
        a.x = x;
        a.z = z;
        a.y = y;
    } else if (validOtter(world, a.x, y, a.z, a.surface)) {
        // Nurt może dociskać wydrę do brzegu. Zostaw ruch wzdłuż
        // przeszkody oraz w pionie, np. przy wynurzaniu nad progiem.
        a.y = y;
        if (validOtter(world, a.x, y, z, a.surface, noseX, noseZ)) a.z = z;
        else if (validOtter(world, x, y, a.z, a.surface, noseX, noseZ)) a.x = x;
        else a.speed *= .6;
    } else {
        a.vy = 0;
    }
    pose(a, dt, splash);
    return true;
}
