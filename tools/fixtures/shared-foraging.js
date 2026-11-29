// Small, reproducible stand next to the players. All harvesting, item claims,
// block updates, avatars and world saves still travel through the real game.
import { collectLooseStone } from '../../src/game/LooseStones.js';
import { isForagedId } from '../../src/game/Drops.js';

export function setupSharedForaging(api, location = null) {
    const game = api.game;
    if (!location) {
        const x = Math.floor(game.player.pos.x) + 13, z = Math.floor(game.player.pos.z);
        const y = Math.max(game.player.pos.y | 0, api.ground(x, z)) + 6;
        location = {x, y, z};
        for (let dx = -2; dx <= 5; dx++) for (let dz = -2; dz <= 2; dz++) {
            api.set(x + dx, y - 1, z + dz, 'grass');
            for (let dy = 0; dy <= 6; dy++) api.set(x + dx, y + dy, z + dz, null);
        }
        for (let dy = 0; dy < 4; dy++) api.set(x, y + dy, z, 'jablon_log');
        api.set(x, y + 4, z, 'jablon_leaves');
        api.set(x + 1, y + 3, z, 'jablon_leaves_jablka');
        api.set(x - 1, y + 3, z, 'jablon_leaves');
        api.set(x, y + 3, z + 1, 'jablon_leaves');
        api.set(x + 2, y, z, 'loose_basalt');
        api.set(x + 3, y, z + 1, 'loose_granite');
    }
    const {x,y,z} = location;
    const stone = {x:x+2, y, z, type:'loose_basalt'};
    const fruit = 'jablon_jablko';
    const shared = () => [...game.drops.drops.values()].filter(d => isForagedId(d.id));
    const hand = () => { game.inventory.selected = 8; game.inventory.set(8, null); };
    const move = (px, py, pz) => {
        game.player.pos.set(px, py, pz);
        game.player.vel.set(0,0,0);
        game.player.flying = false;
        game.player.crouching = false;
    };
    const stand = () => move(x + 4.4, y + 0.02, z + 0.5);
    stand();
    hand();
    const key = x + ',' + y + ',' + z + ':jablon';
    return {
        location, key, stand,
        stone: () => collectLooseStone(game, stone),
        granite: () => collectLooseStone(game, {x:x+3, y, z:z+1, type:'loose_granite'}),
        shake(level) {
            hand();
            return game.treeShaking.interact({hit:true, block:{x, y:y+level, z, type:'jablon_log'}});
        },
        report() {
            const drops = shared();
            return {
                stone:api.block(stone.x, y, z), leaf:api.block(x + 1, y + 3, z),
                basalt:game.inventory.count('basalt'), granite:game.inventory.count('granite'), sticks:game.inventory.count('stick'), apples:game.inventory.count(fruit),
                treeHits:game.treeShaking.getState()[key] ?? 0,
                twigDrops:drops.filter(d=>d.type === 'stick').map(d=>({id:d.id,count:d.count})),
                appleDrops:drops.filter(d=>d.type === fruit).map(d=>({id:d.id,count:d.count}))
            };
        },
        walkTo(id) {
            const drop = game.drops.drops.get(id);
            if (!drop) return false;
            move(drop.x, y + 0.02, drop.z);
            return true;
        }
    };
}
