import { CROUCH_HEIGHT } from '../config.js';
import { SWIM_TICK } from '../world/animals/MarinePopulation.js';
import { animalSnowLift } from '../game/AnimalSnow.js';

// Promień tułowia, odległość od początku modelu w dół, wysokość i nacisk.
// U kaczki, łabędzia i ssaków rzecznych y odnosi się do linii wody.
// U czapli, jeża, żaby i raka jest już na wysokości stóp.
const mallard = [.26, .20, .57, .46];
const bodies = {
    duck: mallard, hen: mallard,
    swan:     [.41, .38, 1.49, .74],
    heron:    [.28,   0, 1.57, .54],
    beaver:   [.39, .22,  .44, .82],
    otter:    [.32, .22,  .39, .63],
    hedgehog: [.23,   0,  .44, .42],
    frog:     [.16,   0,  .17, .29],
    crayfish: [.19,   0,  .11, .26],
    turtle:   [.60, .16,  .36, .72],
    jelly:    [.33, .95, 1.28, .18]
};

function near(pos, x, z) {
    return (x - pos.x) ** 2 + (z - pos.z) ** 2 <= 15 ** 2;
}

function animal(visit, a, body, x, y, z, presence) {
    if (presence <= 0 || !Number.isFinite(y)) return;
    if (body) {
        const s = a.scale ?? 1;
        visit(a, x, y - body[1] * s, z, body[0] * s, body[2] * s,
            body[3] * Math.min(1, s) * presence);
    } else if (a.length > 0) {
        // Ryby mają już długość przeskalowaną do wieku osobnika.
        const length = a.length;
        visit(a, x, y - length * .18, z, length * .32, length * .36,
            Math.min(.38, length * .31) * presence);
    }
}

function mix(last, current, t) {
    return last === undefined ? current : last + (current - last) * t;
}

function population(game, pop, renderer, visit) {
    if (!pop) return;
    const pos = game.player.pos;
    // Siatki ptaków i ssaków mają już wliczoną interpolację ruchu,
    // start z wody i podniesienie o grubość śniegu.
    if (renderer?.slots) {
        for (const slot of renderer.slots) {
            const a = slot.bird;
            if (!a || a.dead || a.visible === false || !slot.mesh.visible) continue;
            const { x, y, z } = slot.mesh.position;
            if (near(pos, x, z)) animal(visit, a, bodies[a.kind], x, y, z, slot.lighting.uBirdPresence.value);
        }
        return;
    }

    const count = pop.list.length;
    const alpha = Math.min(1, (pop.accumulator ?? SWIM_TICK) / SWIM_TICK);
    const hedgehogs = pop === game.hedgehogs;
    for (let i = 0; i < count + (pop.kin?.length ?? 0); i++) {
        const a = i < count ? pop.list[i] : pop.kin[i - count];
        if (a.visible === false || a.dead || a.state === 'sleep' || a.age <= 0) continue;
        const t = hedgehogs || (i >= count && (pop === game.waterbirds || pop === game.mammals)) ? 1 : alpha;
        const x = mix(a.lastX, a.x, t), z = mix(a.lastZ, a.z, t);
        if (!near(pos, x, z)) continue;
        let y = mix(a.lastY, a.y, t);
        if (hedgehogs) {
            const root = pop.renderer?.views?.get(a.id)?.root;
            if (root?.visible === false) continue;
            y = root?.position.y ?? y;
        } else if (a.kind === 'frog') {
            y += animalSnowLift(game.world?.snow, a);
        }
        // Na początku życia ławica dopiero wyłania się z wody.
        const fade = a.age < .65 ? a.age / .65 : 1;
        animal(visit, a, hedgehogs ? bodies.hedgehog : bodies[a.kind],
            x, y, z, fade * fade * (3 - 2 * fade));
    }
}

// Stała tożsamość dla ruchu między klatkami. Pozycja z sieci może się
// zmienić skokowo, dlatego używamy wygładzonej pozycji widocznej postaci.
// visit(obiekt, x, dół, z, promień, wysokość, nacisk)
export function visitPlantBodies(game, visit) {
    const player = game.player, p = player.pos;
    if (!player.lying && !game.sleep?.lying && !game.freeze?.active) {
        visit(player, p.x, p.y + .27 * (player.snowDepth ?? 0), p.z,
            (player.width ?? .6) / 2, player.height ?? (player.crouching ? CROUCH_HEIGHT : 1.8), 1);
    }
    const others = game.net?.players?.players;
    if (others) for (const entry of others.values()) {
        const state = entry.state;
        if (!state || state.sleeping || state.frozen || !entry.model.object.visible) continue;
        const { x, y, z } = entry.pos;
        if (near(p, x, z)) visit(entry, x, y + .27 * (entry.snowDepth ?? 0), z,
            .30, state.crouching ? CROUCH_HEIGHT : 1.8, 1);
    }
    population(game, game.hedgehogs, null, visit);
    population(game, game.waterbirds, game.birdRenderer, visit);
    population(game, game.mammals, game.mammalRenderer, visit);
    population(game, game.freshwater?.frogs, null, visit);
    population(game, game.freshwater, null, visit);
    population(game, game.marine, null, visit);
}
