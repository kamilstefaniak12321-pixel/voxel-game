// Gospodarz rozstrzyga interakcję na aktualnym bloku. Gość nie usuwa go
// lokalnie i dostaje przedmiot dopiero po odpowiedzi.
import { CHUNK_SIZE, PLAYER_REACH } from '../config.js';
import { getBlockDefinition, getBlockTypeById } from '../blocks/BlockRegistry.js';
import { takeLooseStone } from '../game/LooseStones.js';
import { logSpecies } from '../game/TreeScan.js';
import { treeShapeLimits } from '../world/trees/TreeShapes.js';
import { validBlockChange } from './NetSession.js';

const BLOCK_MARGIN = 1.2; // środek komórki, ruch między próbkami pozycji

export function gatherAt(host, guest, request) {
    const game = host.game, actor = guest.state;
    if (!actor || actor.frozen || actor.sleeping) return null;
    if (request.k === 'drop') return game.drops.claimForaged(request.drop, request.room, actor);
    if (!['stone', 'shake', 'fruit'].includes(request.k)) return null;
    const { x, y, z } = request;
    if (!validBlockChange(x, y, z, 0) ||
        Math.hypot(x + 0.5 - actor.x, y + 0.5 - actor.y - 1.6, z + 0.5 - actor.z) > PLAYER_REACH + BLOCK_MARGIN) return null;
    const world = game.world;
    if (request.k === 'shake' && (actor.held || game.mode !== 'adventure' || (guest.nextShake ?? 0) > host.clock)) return null;
    world.ensureColumnLoaded(x, z);
    if (request.k === 'stone') {
        const item = takeLooseStone(world, x, y, z, request.type);
        return item ? { ok: true, item } : null;
    }
    if (request.k === 'shake') {
        guest.nextShake = host.clock + 0.45;
        const species = logSpecies(world.getBlockId(x, y, z));
        if (!species) return null;
        // Gość może stać poza zasięgiem gry gospodarza. Ten sam skan korony
        // potrzebuje również sąsiadów na granicy chunków.
        const reach = treeShapeLimits(species).reach;
        for (let cz = Math.floor((z - reach) / CHUNK_SIZE); cz <= Math.floor((z + reach) / CHUNK_SIZE); cz++) {
            for (let cx = Math.floor((x - reach) / CHUNK_SIZE); cx <= Math.floor((x + reach) / CHUNK_SIZE); cx++) {
                if (!world.getChunk(cx, cz)) world.ensureColumnLoaded(cx * CHUNK_SIZE, cz * CHUNK_SIZE);
            }
        }
        game.treeShaking.strike(x, y, z, actor);
        return null;
    }
    if (request.k === 'fruit') {
        const id = world.getBlockId(x, y, z), type = getBlockTypeById(id);
        const definition = getBlockDefinition(type);
        if (type !== request.type || definition?.part !== 'leaves' || !definition.harvest || world.shownBlockId(x, y, z) !== id) return null;
        const harvest = definition.harvest, [min, max] = harvest.count;
        const bonus = game.orchard?.level(x, y, z) ?? 0;
        if (!Number.isSafeInteger(request.room) || request.room < max + bonus || harvest.tool) return null;
        if (!world.setBlock(x, y, z, harvest.becomes)) return null;
        game.orchard?.harvested(x, y, z);
        return { ok: true, item: harvest.item, count: min + Math.floor(Math.random() * (max - min + 1)) + bonus };
    }
    return null;
}
