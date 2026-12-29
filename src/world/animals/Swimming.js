import { sensePlayer, WATCH, FLEE } from './AnimalAwareness.js';

// Kierunki świata takie jak w modelach: +Z to przód, dodatni yaw skręca
// do +X. Kąty i faza nie zawijają się, także przy interpolacji klatek.
const TAU = Math.PI * 2;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const approach = (a, b, step) => a + clamp(b - a, -step, step);

// Przesuwamy cel w obrębie stałego siedliska ławicy. Dno znamy
// z tej samej kolumny co przy jej zasiedleniu.
function feedingLevel(a, season, cold) {
    const h = a.group;
    if (!season) return h.y;
    const { spring, summer } = season;
    let shift;
    if (a.kind === 'jelly') shift = 0.9 * spring + 2.4 * summer - 3.2 * cold;
    else if (a.kind === 'turtle') shift = 0.4 * spring + 1.4 * summer - 2.4 * cold;
    else if (a.kind === 'sardine' || a.kind === 'mackerel') shift = spring + 1.8 * summer - 3.8 * cold;
    // Mieszkańcy rafy nie oddalają się od osłony korali.
    else if (a.kind === 'clownfish' || a.kind === 'tang' || a.kind === 'butterflyfish') {
        shift = 0.3 * spring + 0.7 * summer - 0.85 * cold;
    } else {
        // Wiosną ryby wędrują ku nagrzanym płyciznom. Jesienią pstrąg
        // nadal żeruje w nurcie, a płoć i okoń schodzą ku dnu.
        shift = a.kind === 'trout' ? 0.7 * spring - 0.4 * summer + 0.4 * season.autumn - 1.6 * season.winter
            : 1.5 * spring + 0.3 * summer - 3.4 * cold;
    }
    // Zostaw miejsce na rosnące ciało i opadanie meduz między skurczami.
    // Bez danych o dnie przyjmujemy zapas z wyboru siedliska morskiego.
    const floor = h.bed ?? h.seafloor ?? (h.y - 1.05);
    const size = a.adultScale ? a.adultScale / a.scale : 1;
    const clearance = a.kind === 'jelly' ? 0.56 : 0.32;
    return clamp(h.y + shift, floor + (a.down ?? 0.4) * size + clearance,
        (h.surface ?? Infinity) - (a.up ?? 0.4) * size - 0.44);
}

// Najpierw cała ławica wybiera kurs z tych samych pozycji i prędkości.
// Oddzielamy się również od sąsiadów z innych ławic i większych żółwi.
function course(a, animals, time, observer, dt) {
    const home = a.group, turtle = a.kind === 'turtle', jelly = a.kind === 'jelly';
    let cx = 0, cy = 0, cz = 0, ax = 0, az = 0, count = 0;
    let sx = 0, sy = 0, sz = 0;
    for (const b of animals) {
        if (b === a) continue;
        const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z;
        const d2 = x * x + y * y + z * z;
        if (a.group === b.group && !jelly && !turtle) {
            cx += x;
            cy += y;
            cz += z;
            ax += b.forwardX;
            az += b.forwardZ;
            count++;
        }
        if (d2 > 12 || turtle && b.kind !== 'turtle') continue;
        const radius = (a.length + b.length) * 0.62 + (b.kind === 'turtle' ? 0.8 : 0.23);
        if (d2 >= radius * radius) continue;
        const d = Math.sqrt(d2);
        // Dwie ryby zbliżające się czołowo potrzebują więcej miejsca
        // na manewr niż dwie już płynące równolegle.
        const closing = Math.max(0, (a.forwardX * a.speed - b.forwardX * b.speed) * x +
            (a.forwardZ * a.speed - b.forwardZ * b.speed) * z);
        const weight = (3.2 + 2.4 * closing) * (1 - d / radius) / Math.max(0.01, d);
        sx -= weight * x;
        sy -= weight * y;
        sz -= weight * z;
    }
    const groupPhase = home.x * 0.337 + home.z * 0.185;
    const phase = a.seed * TAU;
    const beat = Math.sin(time * (0.93 + 0.32 * a.seed) + phase);
    const wander = Math.sin(time * 0.58 + 2.7 * phase) + 0.42 * beat;
    const dx = home.x - a.x, dz = home.z - a.z;
    const distance = Math.sqrt(dx * dx + dz * dz);
    const season = observer?.season;
    const cold = season ? 0.44 * season.autumn + season.winter : 0;
    const level = feedingLevel(a, season, cold);
    let x, y, z, speed, activity;

    if (jelly) {
        // Bez pokarmu ani więzi meduza tylko dryfuje, nawet przy hałasie.
        if (observer?.heldItem || a.tamed || a.eating > 0 || a.seeking) {
            sensePlayer(a, observer, dt, 2.45);
        }
        // Prąd jest wspólny dla pobliskich meduz. Ich dzwony kurczą się
        // niezależnie, a podczas rozkurczu powoli opadają pod własnym ciężarem.
        const current = time * 0.23 + a.x * 0.095 + a.z * 0.13;
        x = Math.sin(current) + 0.17 * dx + 0.28 * sx;
        z = Math.cos(current * 0.73) + 0.17 * dz + 0.28 * sz;
        y = level + (0.74 - 0.38 * cold) * Math.sin(time * 0.32 + phase) - a.y + 0.38 * sy;
        speed = a.cruise * (0.77 + 0.20 * beat) * (1 - 0.35 * cold);
        activity = (0.55 + 0.13 * wander) * (1 - 0.35 * cold);
    } else {
        // Wspólna trasa meandruje wokół siedliska. Kierunek do punktu
        // na trasie liczymy od środka ławicy, nie ściągamy ryb w jedno miejsce.
        const fast = a.kind === 'sardine' || a.kind === 'mackerel';
        const pace = fast ? 0.216 : turtle ? 0.098 : 0.143;
        // Jesienią ławice zacieśniają szyk, zimą krążą po krótszej
        // trasie. Faza trasy pozostaje ciągła, nawet po zmianie kalendarza.
        const rest = a.kind === 'trout' && season ? 0.58 * season.winter : cold;
        const reach = (fast || turtle ? 6.7 : a.kind === 'clownfish' ? 3.9 : 5.3) * (1 - 0.45 * rest);
        const path = time * pace;
        const n = Math.max(1, count);
        cx /= n;
        cy /= n;
        cz /= n;
        const gx = dx - cx + reach * Math.sin(path + groupPhase);
        const gz = dz - cz + reach * Math.cos(path * 1.37 + groupPhase);
        const weight = 1.32 / Math.max(0.9, Math.sqrt(gx * gx + gz * gz));
        const pull = 0.17 + 0.2 * rest + 0.45 * clamp((cx * cx + cz * cz - 4) / 19, 0, 1);
        x = gx * weight + cx * pull + ax * 0.80 / n + sx + 0.26 * wander * a.forwardZ;
        z = gz * weight + cz * pull + az * 0.80 / n + sz - 0.26 * wander * a.forwardX;
        y = level - a.y + (Math.sin(path * 1.64 + groupPhase) * (turtle ? 1.55 : 0.81)
            + 0.36 * wander) * (1 - 0.58 * rest) + cy * 0.55 + sy * 1.12;
        const behind = cx * a.forwardX + cz * a.forwardZ;
        speed = a.cruise * clamp(0.92 + 0.17 * beat + 0.12 * wander + behind * 0.14, 0.52, 1.47);
        activity = 0.48 + 0.17 * beat;

        if (turtle) {
            // Kilka pociągnięć płetw, następnie szybowanie. Po zaczerpnięciu
            // powietrza zwierzę wraca na głębokość żerowania. Pod sklepieniem
            // lub pomostem po pewnym czasie podejmuje próbę w innym miejscu.
            const stroke = clamp(0.57 + 0.79 * Math.sin(1.05 * time + phase), 0.05, 1);
            speed = a.cruise * (0.52 + 0.61 * stroke + 0.10 * Math.sin(a.phase));
            activity = stroke;
            if (Number.isFinite(home.surface)) {
                a.diveTime = (a.diveTime ?? (10 + 31 * a.seed)) - dt;
                if (a.diveTime <= 0) {
                    const air = home.surface - 0.32 * a.scale - a.y;
                    y = Math.max(0, air) * 2.5;
                    if (air < 0.18) {
                        speed *= 0.43;
                        activity = 0.09;
                        a.rest = (a.rest ?? 0) + dt;
                    } else activity = Math.max(0.7, activity);
                    if (a.rest > 2.8 || a.diveTime < -15 - Math.max(0, home.surface - home.y) * 3.5) {
                        a.diveTime = 31 + 17 * a.seed;
                        a.rest = 0;
                    }
                }
            }
        }

        // Szczupak dłużej zostaje w zasadzce. Żółw wcześniej odchodzi
        // szerokim łukiem, ale w drodze po oddech nie daje się zepchnąć na dno.
        const range = (turtle ? 3.25 : a.kind === 'pike' ? 1.94 : 2.45) + .36 * a.seed;
        const reaction = sensePlayer(a, observer, dt, range);
        a.alert = Math.max(0, (a.alert ?? 0) - dt * .82);
        if (!a.seeking && (reaction === WATCH || reaction === FLEE)) {
            // Wyprzedź tor ruchu gracza, najwyżej do połowy odległości.
            // Dzięki temu tuż przed nosem nie zmienia się strona uniku.
            const vx = observer.vx ?? 0, vy = observer.vy ?? 0, vz = observer.vz ?? 0;
            const ox = a.x - observer.x, oy = a.y - observer.y, oz = a.z - observer.z;
            const gap = Math.sqrt(ox * ox + oy * oy + oz * oz);
            const lead = Math.min(.25, .5 * gap / Math.max(.01, Math.sqrt(vx * vx + vy * vy + vz * vz)));
            // Przyglądając się, ryba łagodnie omija człowieka. Dopiero
            // alarm rozprasza ławicę i przyspiesza uderzenia ogonów.
            const burst = reaction === FLEE;
            if (burst) a.alert = Math.max(a.alert, clamp(1 - .63 * gap / range, .45, 1));
            const strength = (burst ? (turtle ? 4.1 : 7.3) * a.alert : .75) / Math.max(.1, gap);
            x += (ox - vx * lead) * strength;
            z += (oz - vz * lead) * strength;
            if (!(turtle && a.diveTime <= 0)) y += (oy - vy * lead) * strength;
            if (!burst && !a.alert) speed *= .83;
        }
        // Spowolnienie dotyczy tylko spokojnego patrolu. Alarm, oddech,
        // podążanie za rodziną i przysmakiem zachowują własne tempo.
        if (season && !a.alert && !(turtle && a.diveTime <= 0)) {
            const tempo = 1 + 0.12 * (a.kind === 'trout' ? season.autumn : season.summer)
                - (turtle || fast ? 0.33 : 0.53) * rest;
            speed *= tempo;
            activity *= tempo;
        }
        speed *= 1 + a.alert * (turtle ? .65 : 1.72);
        activity += 1.16 * a.alert;
    }

    // Podczas zalotów i opieki cel podaje rodzina. Wciąż działają
    // odstępy w ławicy, uniki, prąd, wynurzenia i pierwszeństwo karmienia.
    const goal = a.family && a.kinGoal;
    a.escorting = !!goal && !a.seeking && !a.alert && a.reaction !== FLEE;
    if (a.escorting) {
        const tx = goal.x - a.x, tz = goal.z - a.z;
        const gap = Math.max(.01, Math.hypot(tx,tz));
        x = tx / gap + .34*sx;
        z = tz / gap + .34*sz;
        if (!(turtle && a.diveTime <= 0)) {
            y = goal.y - a.y + .31*sy;
            speed = Math.min(goal.pace, gap * 1.65) * clamp((tx*a.forwardX+tz*a.forwardZ)/gap,.16,1);
            activity = .24 + .42 * clamp(speed / a.cruise,0,1);
        }
    } else if (a.seeking) {
        // Hamowanie przed dłonią i odstęp od sąsiadów, nawet gdy z tej
        // samej ławicy podpływa kilka ryb. Żółw nadal może wziąć oddech.
        const ox = observer.x - a.x, oz = observer.z - a.z;
        const gap = Math.max(.01, Math.hypot(ox, oz));
        x = ox / gap + .52 * sx;
        z = oz / gap + .52 * sz;
        if (!(turtle && a.diveTime <= 0)) {
            const ceiling = (home.surface ?? Infinity) - (a.up ?? .4) - .08;
            y = Math.min(ceiling, observer.y + .4) - a.y + .5 * sy;
        }
        const remaining = gap - (turtle ? 1.92 : 1.57);
        const facing = clamp((ox * a.forwardX + oz * a.forwardZ) / gap, .12, 1);
        speed = Math.min(a.cruise * (jelly ? 1.8 : 1.1),
            Math.max(0, remaining) * (turtle ? .72 : 1.12)) * (a.flowX == null ? facing : 1);
        activity = .24 + .44 * clamp(speed / a.cruise, 0, 1);
    }

    // Stopniowy powrót również po ucieczce poza ławicę.
    const tether = clamp((distance - (a.seeking ? 12 : 7)) * 0.34, 0, 1.3);
    a.aimX = x + dx * tether;
    a.aimY = y;
    a.aimZ = z + dz * tether;
    a.pace = speed;
    a.effort = a.eating > 0 ? .9 : clamp(activity, 0, 1);
}

function advance(a, dt, canSwim, season) {
    const turtle = a.kind === 'turtle', jelly = a.kind === 'jelly';
    const alert = a.alert || 0;
    const rotation = jelly ? 1.05 : turtle ? 1.15 : 2.45 + 2.0 * alert;
    const slope = turtle ? 0.72 : 0.49;
    let pitch = jelly ? 0 : clamp(a.aimY * 0.38, -slope, slope);
    if (a.eating > 0 && !jelly) pitch += .16 * Math.sin(14 * a.eating);
    let heading = Math.atan2(a.aimX * a.forwardZ - a.aimZ * a.forwardX,
        a.aimZ * a.forwardZ + a.aimX * a.forwardX);
    let speed = a.pace;

    // Sonda przed głową obejmuje drogę przebywaną podczas zwrotu. Zapamiętanie
    // strony manewru zapobiega przeskakiwaniu na przemian w lewo i w prawo.
    const range = a.length * 0.42 + a.speed * (turtle ? 1.2 : 0.75);
    const px = a.x + a.forwardX * range, pz = a.z + a.forwardZ * range;
    // Przy wynurzeniu kieruj sondę ku tafli, a nie ponad nią.
    let py = a.y + Math.sin(pitch) * range;
    if (turtle && a.diveTime <= 0) py = Math.min(py, a.group.surface - 0.32 * a.scale);
    if (!canSwim(a, px, py, pz)) {
        if (!jelly && Math.abs(pitch) > 0.05 && canSwim(a, px, a.y, pz)) {
            pitch = 0;
        } else {
            if (!(a.avoidTime > 0)) {
                const right = canSwim(a, a.x + a.forwardZ * range, a.y, a.z - a.forwardX * range);
                const left = canSwim(a, a.x - a.forwardZ * range, a.y, a.z + a.forwardX * range);
                a.avoidSide = right !== left ? (right ? 1 : -1)
                    : Math.abs(heading) > 0.2 ? Math.sign(heading) : a.seed < 0.5 ? -1 : 1;
            }
            a.avoidTime = 0.40;
            speed *= 0.51;
        }
    }
    if (a.avoidTime > 0) {
        heading = a.avoidSide * 1.42;
        a.avoidTime -= dt;
    }
    const turn = clamp(heading * 1.68, -1, 1);
    a.turn += (turn - a.turn) * Math.min(1, dt * (turtle ? 4 : 9));
    a.yaw += rotation * a.turn * dt;
    a.pitch = approach(a.pitch, pitch, dt * (turtle ? 0.74 : 1.4));
    a.roll = approach(a.roll, -a.turn * (jelly ? 0.07 : turtle ? 0.22 : 0.32), dt * 1.18);
    a.speed += (speed - a.speed) * Math.min(1, dt * (turtle ? 1.3 : 3.4));
    a.activity += (a.effort - a.activity) * Math.min(1, dt * 5);
    let frequency = jelly ? 0.48 + 0.12 * a.seed : turtle ? 0.21 + 0.40 * a.activity
        : 0.66 + 0.71 * a.speed / a.length + 0.28 * Math.abs(a.turn);
    if (jelly && season && !a.seeking && !a.escorting && !(a.eating > 0)) {
        frequency *= 1 + 0.1 * season.summer - 0.14 * season.autumn - 0.32 * season.winter;
    }
    a.phase += TAU * frequency * dt * (a.eating > 0 ? 1.65 : 1);

    let vertical = a.speed * Math.sin(a.pitch);
    if (jelly) {
        const pulse = a.phase % TAU;
        const thrust = pulse < 1.6 ? 0.68 * Math.sin(pulse * Math.PI / 1.6) : 0;
        a.lift = (a.lift ?? 0) + (thrust - 0.11 + clamp(0.26 * a.aimY, -0.26, 0.26) - (a.lift ?? 0)) * dt * 5;
        vertical = a.lift;
    } else if (a.seeking || a.escorting) {
        // Nawet po wyhamowaniu pod graczem ryba może się wynurzyć.
        vertical += clamp(a.aimY * .64, -.42, .42);
    }
    const step = a.speed * Math.cos(a.pitch) * dt;
    // Ruch wody przenosi całe ciało. Płetwy pracują względem wody,
    // a kolizję sprawdzamy dla wynikowego przesunięcia względem brzegu.
    const x = a.x + Math.sin(a.yaw) * step + (a.driftX ?? 0) * dt;
    const y = a.y + vertical * dt;
    const z = a.z + Math.cos(a.yaw) * step + (a.driftZ ?? 0) * dt;
    if (canSwim(a, x, y, z)) {
        a.x = x;
        a.y = y;
        a.z = z;
    } else if (canSwim(a, x, a.y, z)) {
        // Wzdłuż dna lub pod lustrem można płynąć poziomo.
        a.x = x;
        a.z = z;
    } else {
        // Prąd może dociskać bok ryby do przeszkody, choć sam pysk
        // jest już skierowany na otwartą wodę. Pozwól wtedy odpłynąć.
        if (a.driftX || a.driftZ) {
            const freeX = x - a.driftX * dt, freeZ = z - a.driftZ * dt;
            if (canSwim(a, freeX, a.y, freeZ)) {
                a.x = freeX;
                a.z = freeZ;
                return;
            }
        }
        a.speed *= 0.81;
        if (canSwim(a, a.x, y, a.z)) a.y = y;
        if (!(a.avoidTime > 0)) a.avoidSide = a.turn >= 0 ? 1 : -1;
        a.avoidTime = 0.4;
    }
}

// Stały krok 1/30 s. canSwim sprawdza zanurzony obrys danego zwierzęcia na
// wczytanych blokach, razem z przeszkodami dodanymi przez gracza.
export function swimStep(animals, dt, time, observer, canSwim, adjustCourse) {
    for (const a of animals) {
        a.forwardX = Math.sin(a.yaw);
        a.forwardZ = Math.cos(a.yaw);
    }
    for (const a of animals) {
        course(a, animals, time, observer, dt);
        if (adjustCourse) adjustCourse(a, time);
    }
    for (const a of animals) advance(a, dt, canSwim, observer?.season);
}
