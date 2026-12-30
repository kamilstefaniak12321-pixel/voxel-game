// Ten sam odcinek przy 30/60/120 klatkach na sekundę. Dane o pokrywie
// podajemy bezpośrednio, żeby sprawdzić sterowanie także na stopniach.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(s, context, next) {
        return next(s === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : s, context);
    },
    load(url, context, next) {
        return next(url, url.endsWith('.js') && /\/(src|assets|lib)\//.test(url)
            ? { ...context, format: 'module' } : context);
    }
});

const { PerspectiveCamera } = await import('three');
const { Player } = await import('../src/player/Player.js');
const { getBlockId, WATER_SOURCE_ID } = await import('../src/blocks/BlockRegistry.js');
const { FULL_BLOCK } = await import('../src/world/BlockCollision.js');
const { MOVE_SPEED, SPRINT_SPEED_FACTOR } = await import('../src/config.js');

const stone = getBlockId('stone'), step = [[0, 0, 0, 1, .5, 1]];
const input = (...keys) => ({
    isKeyDown: key => keys.includes(key), consumeKeyPress: () => false, consumeMouseDelta: () => ({ x: 0, y: 0 })
});
const walk = input('KeyW'), sprint = input('KeyW', 'KeyR'), idle = input();
const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-5, x + ' ≠ ' + y);

function field(depth, terrain = 'path') {
    const prints = [];
    const world = {
        spawnPoint: { x: .5, z: .5 }, ensureColumnLoaded() {}, getGroundY: () => 10,
        snow: {
            depthAt: () => depth,
            stamp(x, y, z, dx, dz, kind, side, scale) {
                close(Math.hypot(dx, dz), 1);
                assert.equal(kind, 'boot');
                assert.equal(scale, 1);
                prints.push({ x, y, z, dx, dz, side });
            }
        },
        getBlockId(x, y) {
            if (terrain === 'ice' || terrain === 'water') return y <= 9 ? WATER_SOURCE_ID : 0;
            return y < 10 || (terrain === 'stairs' && x >= 1 && y === 10) ? stone : 0;
        },
        collisionBoxes(x, y, z) {
            if (this.getBlockId(x, y, z) !== stone) return null;
            return y === 10 && x <= 2 ? step : FULL_BLOCK;
        }
    };
    if (terrain === 'ice') world.ice = { cover: (x, y) => Number(y === 9) };
    const player = new Player(world, new PerspectiveCamera());
    return { player, world, prints };
}

for (const hz of [30, 60, 120]) {
    const go = (p, keys = idle, seconds = 1) => {
        for (let i = 0; i < Math.round(hz * seconds); i++) {
            p.update(1 / hz, keys);
            assert.ok(!p.collidesAt(p.pos));
        }
    };
    const trail = (depth, keys = walk) => {
        const { player: p, prints } = field(depth);
        go(p);
        assert.ok(!prints.length && p.onGround && p.eyeHeight < p.height);
        go(p, keys, 2);
        const speed = (.5 - p.pos.z) / 2;
        close(speed, p.moveSpeed);
        if (!depth) assert.equal(prints.length, 0);
        else {
            assert.ok(prints.length >= 5);
            for (const [i, mark] of prints.entries()) {
                close(mark.x, .5 + .115 * mark.side);
                close(mark.z, .5 - .18 - p.snowStride * i);
                close(mark.y, p.pos.y);
                assert.equal(mark.side, i % 2 ? -1 : 1);
            }
        }
        return speed;
    };
    close(trail(0), MOVE_SPEED);
    close(trail(.03), MOVE_SPEED);
    const medium = trail(.28), deep = trail(.52);
    assert.ok(deep < medium && medium < MOVE_SPEED);
    close(deep, .52 * MOVE_SPEED);
    close(trail(.52, sprint), deep * SPRINT_SPEED_FACTOR);

    const { player: p, prints, world } = field(.52);
    go(p);
    assert.ok(p.eyeHeight > 1.7 && p.eyeHeight < p.height);
    go(p, input('KeyD'));
    assert.ok(prints.length && prints.every(m => m.dx === 1 && m.dz === 0));
    const before = prints.length;
    go(p);
    p.pos.x += 120;
    go(p);
    assert.equal(prints.length, before, 'Postój i teleport bez śladów');
    p.update(1 / hz, input('Space'));
    go(p, walk, .25);
    assert.ok(!p.onGround && p.snowDepth === 0);
    assert.equal(prints.length, before);
    go(p);
    assert.equal(prints.length, before + 2, 'Oba buty po lądowaniu');
    p.flying = true;
    go(p, walk);
    assert.equal(prints.length, before + 2);
    close(p.moveSpeed, MOVE_SPEED * 2);
    p.flying = false;
    world.snow.depthAt = () => 0;
    go(p, walk);
    close(p.eyeHeight, 1.6);
    close(p.moveSpeed, MOVE_SPEED);

    const stairs = field(.52, 'stairs').player;
    go(stairs);
    go(stairs, input('KeyD'), 2);
    assert.ok(stairs.pos.y > 11 && stairs.onGround, 'Dwa półstopnie bez skoku');
    go(stairs, input('ShiftLeft'));
    assert.ok(stairs.eyeHeight < stairs.height && stairs.onGround);

    const ice = field(.52, 'ice');
    go(ice.player);
    go(ice.player, walk);
    assert.ok(ice.player.onIce && ice.prints.length >= 3);
    const marks = ice.prints.length;
    go(ice.player);
    assert.equal(ice.prints.length, marks, 'Ślizganie bez przebierania nogami');

    const swim = field(.52, 'water');
    go(swim.player, walk, 2);
    assert.ok(swim.player.swimming && swim.player.snowDepth === 0 && !swim.prints.length);
}
console.log('OK — śnieg, tempo chodu i biegu, wysokość wzroku, ślady, lądowanie, schody, lot, lód i woda 30/60/120 Hz.');
