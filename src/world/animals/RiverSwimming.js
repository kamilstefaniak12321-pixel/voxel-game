import { isSolidId } from '../../blocks/BlockRegistry.js';
import { swimStep } from './Swimming.js';
import { sensePlayer, WATCH, FLEE } from './AnimalAwareness.js';

const TAU = Math.PI * 2;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// Ten sam lokalny prąd co dla gracza, z uwzględnieniem zapór i rozlewisk.
// Próbki kolejnych osobników są przesunięte w czasie. Na granicy komórek
// bezwładność łagodzi zmianę kierunku, również przy wpływaniu do jeziora.
function sampleCurrent(a, dt, world) {
    if (!(a.sampleIn > 0)) {
        const flow = world.getWaterFlow(Math.floor(a.x), Math.floor(a.y), Math.floor(a.z));
        a.waterX = flow?.[0] ?? 0;
        a.waterZ = flow?.[1] ?? 0;
        a.sampleIn = a.flowX === undefined ? 0.05 + a.seed * 0.21 : 0.24;
    }
    a.sampleIn -= dt;
    a.flowX = (a.flowX ?? 0) + (a.waterX - (a.flowX ?? 0)) * dt * 6;
    a.flowZ = (a.flowZ ?? 0) + (a.waterZ - (a.flowZ ?? 0)) * dt * 6;
}

function riverCourse(a, time) {
    const speed = Math.sqrt(a.flowX * a.flowX + a.flowZ * a.flowZ);
    const calm = 1 - (a.alert || 0);
    if (a.kind === 'pike' && !a.seeking && !a.escorting) {
        // Samotny szczupak zawisa w zasadzce, po czym zmienia stanowisko.
        const stalk = clamp(1.7 * Math.cos(time * 0.74 + a.seed * TAU), 0, 1) * calm;
        a.pace *= 1 - 0.89 * stalk;
        a.effort *= 1 - 0.77 * stalk;
    }
    if (speed < 0.005) {
        a.driftX = a.driftZ = 0;
        return;
    }
    const ux = a.flowX / speed, uz = a.flowZ / speed;
    // Przy dnie opór kamieni osłabia znoszenie. W bystrzu ryba wybiera
    // spokojniejsze strugi, ale wciąż musi pracować ogonem nawet w miejscu.
    const shelter = clamp((a.y - a.group.bed) * 0.56, 0.44, 1);
    const drift = Math.min(0.82 * a.cruise, speed * 0.74 * shelter);
    a.driftX = ux * drift;
    a.driftZ = uz * drift;
    if (a.seeking || a.escorting) {
        // Po podpłynięciu do gracza ryba pracuje ogonem pod prąd,
        // utrzymując pozycję nawet w poprzek nurtu.
        const pace = a.pace / Math.max(.01, Math.hypot(a.aimX, a.aimZ));
        a.aimX = a.aimX * pace - a.driftX;
        a.aimZ = a.aimZ * pace - a.driftZ;
        a.pace = Math.hypot(a.aimX, a.aimZ);
        a.effort = Math.min(1, a.effort + .3 * drift / a.cruise);
        return;
    }
    const strength = clamp(speed * 1.45, 0, 1) * calm;
    const upstream = (a.kind === 'trout' ? 2.85 : 2.42) * strength;
    a.aimX -= ux * upstream;
    a.aimZ -= uz * upstream;

    // Pod prąd ryba wyrównuje znoszenie. Po dojściu powyżej żerowiska
    // odpuszcza i daje się znieść, zamiast zawracać całą ławicą.
    const ahead = (a.group.x - a.x) * ux + (a.group.z - a.z) * uz;
    const facing = Math.max(0, -ux * a.forwardX - uz * a.forwardZ);
    const hold = clamp(0.25 - ahead * 0.095, -0.42, 0.61);
    const target = Math.max(0.09 * a.cruise, drift + a.pace * hold);
    a.pace += (target - a.pace) * strength * facing;
    a.effort = Math.min(1, a.effort + 0.32 * drift * facing / a.cruise);
}

function supported(world, x, y, z) {
    return isSolidId(world.getBlockId(Math.floor(x), y - 1, Math.floor(z)));
}

// Rak mieści się na pojedynczym bloku. Uskok o pełny blok jest wyższy
// od niego, więc obchodzi go po dnie i szuka osłony przy ścianie.
function seekCover(a, time, world, canSwim, cold) {
    const wander = Math.sin(time * 1.61 + a.seed * TAU);
    let best = -Infinity;
    for (let i = 0; i < 6; i++) {
        const yaw = a.yaw + wander * 0.69 + i * TAU / 6;
        const dx = Math.sin(yaw), dz = Math.cos(yaw);
        const x = a.x + dx * 0.46, z = a.z + dz * 0.46;
        if (!supported(world, x, a.y, z) || !canSwim(a, x, a.y, z)) continue;
        const cover = isSolidId(world.getBlockId(Math.floor(x + dx * 0.67), a.y, Math.floor(z + dz * 0.67)));
        const score = Math.cos(yaw - a.yaw) + (cover ? 1.4 + 1.8 * cold : 0)
            - 0.32 * ((x - a.group.x) ** 2 + (z - a.group.z) ** 2);
        if (score > best) {
            best = score;
            a.courseYaw = yaw;
            a.cover = cover;
        }
    }
    if (best === -Infinity) {
        a.courseYaw = a.yaw + 1.5;
        a.cover = false;
    }
    a.seekIn = 1.1 + 0.47 * wander + (a.cover ? 2 * cold : 0);
}

function crawl(a, dt, time, observer, canSwim, world) {
    const previous = a.reaction;
    const reaction = sensePlayer(a, observer, dt, 2.46 + .25 * a.seed, .11);
    const watching = reaction === WATCH || reaction === FLEE;
    a.alarm = Math.max(0, (a.alarm ?? 0) - dt);
    // Po jednym odrzucie rak zastyga ze szczypcami skierowanymi ku
    // zagrożeniu. Nie uderza raz za razem w tę samą przeszkodę.
    if (reaction === FLEE && previous !== FLEE && a.alarm === 0) {
        a.alarm = 2.6;
        a.seekIn = 0;
    }
    const escaping = a.alarm > 1.85;
    const goal = !escaping && !watching && a.family && a.kinGoal;
    const season = observer?.season;
    const cold = season ? 0.45 * season.autumn + season.winter : 0;
    if (goal) {
        a.courseYaw = Math.atan2(goal.x - a.x, goal.z - a.z);
        a.seekIn = 0;
    } else if (watching && (!escaping || reaction === FLEE)) {
        a.courseYaw = Math.atan2(observer.x - a.x, observer.z - a.z);
        a.seekIn = 0;
    } else if (!escaping && !(a.seekIn > 0)) seekCover(a, time, world, canSwim, cold);
    a.seekIn -= dt;
    const angle = a.courseYaw - a.yaw;
    a.turn = clamp(Math.atan2(Math.sin(angle), Math.cos(angle)) * 1.9, -1, 1);
    a.yaw += a.turn * dt * (escaping ? 7.8 : 2.55);
    const burst = escaping && Math.cos(angle) > 0.72;
    // Jesienią rak wybiera osłonięte miejsce, zimą dłużej tam odpoczywa.
    // Odrzut, rodzina i pokarm mają pierwszeństwo przed żerowaniem.
    const forage = clamp(0.75 + 0.91 * Math.sin(time * 2.1 + a.seed * TAU)
        + 0.18 * (season?.summer ?? 0) - (a.cover ? 1.35 : 0.76) * cold, 0, 1);
    const stride = a.seeking ? clamp((Math.hypot(observer.x - a.x, observer.z - a.z) - 1.5) * 2, 0, 1.4)
        : watching ? 0 : goal ? clamp(Math.hypot(goal.x-a.x,goal.z-a.z)*5,0,goal.pace/a.cruise) : forage;
    const speed = burst ? -2.35 : escaping ? 0 : a.cruise * stride * Math.max(0, Math.cos(angle));
    a.speed += (speed - a.speed) * dt * (escaping ? 16 : 8);
    const x = a.x + Math.sin(a.yaw) * a.speed * dt, z = a.z + Math.cos(a.yaw) * a.speed * dt;
    if (supported(world, x, a.y, z) && canSwim(a, x, a.y, z)) {
        a.x = x;
        a.z = z;
    } else {
        a.speed = 0;
        a.seekIn = 0;
        if (escaping) a.alarm = 1.85;
    }
    a.activity = Math.min(1, Math.abs(a.speed) / a.cruise);
    const bite = a.eating > 0;
    a.pitch += ((burst ? -0.13 : bite ? .13 * Math.sin(15 * a.eating) : 0) - a.pitch) * dt * 10;
    a.phase += dt * TAU * ((bite ? 1.6 : 0.12) + Math.abs(a.speed) * 4);
}

// Bufor roboczy na jeden krok, bez tworzenia dwóch list 30 razy na sekundę.
const fish = [];
export function riverStep(animals, dt, time, observer, canSwim, world) {
    for (const a of animals) {
        if (a.kind === 'crayfish') crawl(a, dt, time, observer, canSwim, world);
        else {
            sampleCurrent(a, dt, world);
            fish.push(a);
        }
    }
    swimStep(fish, dt, time, observer, canSwim, riverCourse);
    fish.length = 0;
}
