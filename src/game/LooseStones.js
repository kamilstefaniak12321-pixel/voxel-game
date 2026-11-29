import { getBlockDefinition, getBlockTypeById, isSoilId } from '../blocks/BlockRegistry.js';
import { LOOSE_ROCK_BLOCKS } from '../blocks/looseRocks.js';

// Ostatnie słowo ma blok w świecie gospodarza. Dwie próby podniesienia
// tego samego kamienia mogą dać tylko jeden przedmiot.
export function takeLooseStone(world, x, y, z, expected) {
    const rock = LOOSE_ROCK_BLOCKS[expected]?.looseRock;
    if (!rock || world.getBlock(x, y, z) !== expected) return null;
    return world.setBlock(x, y, z, null) ? rock : null;
}

export function collectLooseStone(game, block) {
    const { x, y, z, type } = block;
    const rock = LOOSE_ROCK_BLOCKS[type]?.looseRock;
    if (!rock) return false;
    if (!game.inventory.canAdd(rock)) {
        game.onNotice?.('Ekwipunek pełny');
        return true;
    }
    const receive = (item) => {
        game.giveOrDrop(item, 1);
        game.playBlockSound('break', type, block);
        game.swingArm();
    };
    if (game.net?.isClient) {
        game.net.collectLooseStone({ x, y, z, type }, result => {
            if (result.ok && result.item === rock) receive(rock);
        });
    } else {
        const item = takeLooseStone(game.world, x, y, z, type);
        if (item) receive(item);
    }
    return true;
}

const START_GROUND = new Set(['snow', 'sand', 'gravel', 'clay', 'red_clay', 'white_clay']);
const CLEARABLE = new Set(['short_grass', 'tall_grass', 'dune_grass']);

// Trzy pojedyncze kamyki w pobliżu pierwszego gracza. Wstępne miejsca
// przed graczem pomagają je dostrzec. Na urwisku szukamy po innych stronach.
export function placeStarterStones(world, player, forward) {
    const px = Math.floor(player.x), pz = Math.floor(player.z);
    const spots = [[2, -1], [4, 0], [5, 2], [3, 3], [4, -3]];
    const candidates = spots.map(([ahead, side]) => [
        px + Math.round(forward.x * ahead - forward.z * side),
        pz + Math.round(forward.z * ahead + forward.x * side)
    ]);
    for (let radius = 2; radius <= 8; radius++) {
        for (let offset = -radius; offset <= radius; offset++) {
            candidates.push([px + offset, pz - radius], [px + offset, pz + radius]);
            if (Math.abs(offset) < radius) candidates.push([px - radius, pz + offset], [px + radius, pz + offset]);
        }
    }
    const seen = new Set();
    let count = 0;
    for (const [x, z] of candidates) {
        const key = x + ',' + z;
        if (seen.has(key)) continue;
        seen.add(key);
        const y = world.getGroundY(x, z);
        if (!y || Math.abs(y - player.y) > 3) continue;
        const surface = world.getBlock(x, y, z);
        if (getBlockDefinition(surface)?.looseRock) {
            if (++count === 3) break;
            continue;
        }
        if (surface && !CLEARABLE.has(surface)) continue;
        const id = world.getBlockId(x, y - 1, z), ground = getBlockTypeById(id);
        if (!isSoilId(id) && !START_GROUND.has(ground) && !LOOSE_ROCK_BLOCKS['loose_' + ground]) continue;
        // Sprawdzenie tuż pod glebą pozwala zachować lokalny rodzaj skały
        // także na terenie klasycznym lub już wczytanym z zapisu.
        let type = 'loose_stone';
        for (let depth = 1; depth <= 6 && depth <= y; depth++) {
            const local = 'loose_' + world.getBlock(x, y - depth, z);
            if (LOOSE_ROCK_BLOCKS[local]) { type = local; break; }
        }
        if (world.setBlock(x, y, z, type) && ++count === 3) break;
    }
    return count;
}
