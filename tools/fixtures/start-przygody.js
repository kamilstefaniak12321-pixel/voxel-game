// Sterownik kamery do próby pełnej aplikacji. Świat, skały i drzewa powstają
// normalnie, a przedmioty trafiają do plecaka tylko przez rozgrywkę.
import { getBlockDefinition, getBlockId } from '../../src/blocks/BlockRegistry.js';
import { getTool } from '../../src/items/ItemRegistry.js';
import { CHUNK_SIZE } from '../../src/config.js';
import { STONE_TOOL_MATERIALS } from '../../src/items/stoneTools.js';
const ROCKS = STONE_TOOL_MATERIALS.map(m => m.stone);

export function adventureProbe(getGame, start, state) {
    let spawn, tree, stones = [];
    // W razie przerwania próby log CI pokazuje czas i rzeczywisty cel
    // zdarzeń nadanych przez przeglądarkę, także po przekroczeniu progu tapnięcia.
    const recentTouch = [];
    for (const name of ['pointerdown','pointerup','pointercancel']) {
        document.addEventListener(name, event => {
            if (event.pointerType !== 'touch') return;
            recentTouch.push([name, Math.round(event.timeStamp), event.target.className]);
            if (recentTouch.length > 6) recentTouch.shift();
        }, {capture:true});
    }
    function aim(block, low = false) {
        const { player, world, camera, raycast } = getGame();
        // Punkt obserwacji i kierunek dobieramy do terenu. Sam cel zawsze
        // musi przejść właściwy raycast gry, również dla niskiego kamienia.
        for (const [ox, oz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
            const x = block.x + 0.5 + ox * 1.65, z = block.z + 0.5 + oz * 1.65;
            const y = block.y + (low ? 0.6 : -0.1);
            if (world.isSolid(Math.floor(x), Math.floor(y + 1), Math.floor(z))) continue;
            player.flying = true;
            player.pos.set(x, y, z);
            player.vel.set(0, 0, 0);
            for (const [dx, dz] of [[0, 0], [-0.2, 0], [0.2, 0], [0, -0.2], [0, 0.2]]) {
                const tx = block.x + 0.5 + dx - x, tz = block.z + 0.5 + dz - z;
                player.yaw = Math.atan2(-tx, -tz);
                player.pitch = Math.atan2(block.y + (low ? 0.15 : 0.5) - y - player.eyeHeight, Math.hypot(tx, tz));
                player.updateCamera();
                const b = raycast.castFromCamera(camera)?.block;
                if (b?.x === block.x && b.y === block.y && b.z === block.z) return true;
            }
        }
        return false;
    }
    function findTree() {
        const { world } = getGame(), forest = world.generator.forests;
        const trees = [];
        for (let gz = Math.floor((spawn.z - 36) / forest.grid); gz <= (spawn.z + 36) / forest.grid; gz++) {
            for (let gx = Math.floor((spawn.x - 36) / forest.grid); gx <= (spawn.x + 36) / forest.grid; gx++) {
                const t = forest.treeAt(gx, gz);
                if (t && !t.wade) trees.push(t);
            }
        }
        trees.sort((a, b) => Math.hypot(a.x - spawn.x, a.z - spawn.z) - Math.hypot(b.x - spawn.x, b.z - spawn.z));
        for (const t of trees) {
            const b = { x:t.x, y:t.y + 1, z:t.z, species:t.species };
            if (getBlockDefinition(world.getBlock(b.x, b.y, b.z))?.part === 'log' && aim(b)) return tree = b;
        }
        throw Error('Brak żywego pnia w zasięgu kamery przy miejscu startu');
    }
    function findStones() {
        const { world } = getGame();
        const ids = new Set(ROCKS.map(type => getBlockId('loose_' + type)).filter(Boolean));
        stones = [];
        for (const chunk of world.chunks.values()) {
            for (let i = 0; i < chunk.maxY * CHUNK_SIZE * CHUNK_SIZE; i++) {
                if (!ids.has(chunk.blocks[i])) continue;
                const x = chunk.cx * CHUNK_SIZE + i % CHUNK_SIZE;
                const z = chunk.cz * CHUNK_SIZE + Math.floor(i / CHUNK_SIZE) % CHUNK_SIZE;
                if (Math.hypot(x - spawn.x, z - spawn.z) > 18) continue;
                const y = Math.floor(i / (CHUNK_SIZE * CHUNK_SIZE));
                stones.push({x, y, z, type:world.getBlock(x,y,z)});
            }
        }
        return stones.sort((a,b) => Math.hypot(a.x-spawn.x,a.z-spawn.z) - Math.hypot(b.x-spawn.x,b.z-spawn.z));
    }
    return {
        state,
        async start(seed) {
            await start(seed);
            const game = getGame();
            if (!game) throw Error('Nie wczytano świata przygodowego');
            spawn = {...game.world.spawnPoint};
            return spawn;
        },
        tree:findTree, findStones,
        aimStone(i) {
            const b = stones[i];
            if (!aim(b, true)) throw Error('Nie można wycelować w ' + JSON.stringify(b));
            return b;
        },
        onTarget(target) {
            const b = getGame().currentHit?.block;
            return b?.x === target.x && b.y === target.y && b.z === target.z && b.type === target.type;
        },
        stoneGone(i) { const {x,y,z,type} = stones[i]; return getGame().world.getBlock(x,y,z) !== type; },
        approachDrop() {
            const { drops, player } = getGame();
            const stick = [...drops.drops.values()].find(item => item.type === 'stick');
            if (stick) {
                const ground = getGame().world.getGroundY(Math.floor(stick.x), Math.floor(stick.z));
                player.pos.set(stick.x, ground, stick.z); player.vel.set(0,0,0); player.updateCamera();
            }
            return Boolean(stick);
        },
        status() {
            const game = getGame(), inv = game.inventory;
            return {mode:game.mode, touch:game.touchMode, sticks:inv.count('stick'),
                rocks:ROCKS.reduce((sum,t) => sum + inv.count(t), 0),
                axes:inv.slots.reduce((sum,item) => sum + (item && getTool(item.type) === 'axe' ? item.count : 0), 0),
                items:inv.slots.filter(Boolean), selected: inv.selectedItem?.type ?? null,
                starter:game.starterLog.stonesPending, worldStone:stones.length, recentTouch,
                stickDrop:[...game.drops.drops.values()].some(d => d.type === 'stick'),
                shake:game.treeShaking?.getState?.(), cooldown:game.treeShaking?.cooldown, hit:game.currentHit?.block, ray:game.raycast.castFromCamera(game.camera)?.block, pos:game.player.pos.toArray(), yaw:game.player.yaw,pitch:game.player.pitch,
                trunk:tree && game.world.getBlock(tree.x,tree.y,tree.z)};
        }
    };
}
