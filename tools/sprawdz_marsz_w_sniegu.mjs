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
const { BootTrail, snowStride } = await import('../src/player/BootTrail.js');
const { FOOT_WIDTH } = await import('../src/player/PlayerDimensions.js');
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

// Na suchej ziemi nie ma nawet instancji pokrywy. Pierwszy krok po
// wejściu w śnieg powinien wypaść z tej samej fazy, także przy cofaniu.
{
    const b = new BootTrail(), state = { onGround: true, yaw: 0 };
    const pos = { x: 0, y: 10, z: 0 }, stride = snowStride(state, 0);
    const { world, prints } = field(.03);
    const move = (dz, snow = null) => {
        const z = pos.z;
        pos.z += dz;
        b.update(snow, pos, state, snow ? .03 : 0, 0, pos.y, z, true, true, 0);
    };
    move(stride * .5);
    close(b.phase, Math.PI * .5);
    assert.equal(b.contacts, 1);
    move(stride, world.snow);
    close(b.phase, Math.PI * 1.5);
    assert.equal(b.contacts, 2);
    assert.equal(prints.length, 1);
    close(prints[0].x, -FOOT_WIDTH * .5);
    close(prints[0].dz, -1);
    b.bodyYaw = Math.PI / 2;
    move(stride, world.snow);
    close(prints[1].dx, -1);
    close(prints[1].z, pos.z - FOOT_WIDTH * .5);
    move(12, world.snow);
    assert.equal(b.contacts, 3);
    assert.equal(prints.length, 2);
    assert.ok(!b.active && b.phase === 0);
    move(stride * .25);
    pos.y += 10;
    b.update(world.snow, pos, state, .03, pos.x, pos.y, pos.z, true, true, 0);
    assert.ok(!b.active && b.phase === 0);
}

let reference;
for (const hz of [30, 60, 120]) {
    // Po zmianie ruchu ciało potrzebuje chwili, żeby skrócić krok.
    // Całkowita faza przejścia nie zależy od liczby klatek.
    const b = new BootTrail(), pos = { x: 0, y: 10, z: 0 };
    for (const [speed, mode] of [[6.5, 'sprinting'], [1.5, 'crouching'], [4, 'walking']]) {
        const state = { onGround: true, yaw: 0, [mode]: true };
        for (let i = 0; i < Math.round(hz * .4); i++) {
            const z = pos.z;
            pos.z -= speed / hz;
            b.update(null, pos, state, 0, 0, pos.y, z, true, true, 0, 1 / hz);
            if (!i && state.crouching) assert.ok(b.stride > .62 && b.stride < 1.53);
        }
    }
    reference ??= b;
    assert.equal(b.contacts, reference.contacts);
    close(b.phase, reference.phase);
    close(b.stride, reference.stride);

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
        assert.ok(p.bootTrail.active);
        assert.equal(p.bootTrail.contacts, Math.floor(speed*2/p.snowStride+.5));
        close(p.bootTrail.stride, p.snowStride);
        if (!depth) assert.equal(prints.length, 0);
        else {
            assert.ok(prints.length >= 5);
            assert.equal(prints.length, p.bootTrail.contacts);
            for (const [i, mark] of prints.entries()) {
                close(mark.x, .5 + FOOT_WIDTH*.5 * mark.side);
                close(mark.z, .5 - p.snowStride * (i+.5));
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
    assert.ok(prints.length && prints.every(m => m.dx === 0 && m.dz === -1), 'Obrót stopy zgodny z ciałem przy kroku w bok');
    const before = prints.length;
    go(p);
    assert.equal(p.bootTrail.phase,0);
    assert.ok(!p.bootTrail.active);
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
    const steps = ice.player.bootTrail.contacts;
    go(ice.player);
    assert.equal(ice.prints.length, marks, 'Ślizganie bez przebierania nogami');
    assert.equal(ice.player.bootTrail.contacts, steps);

    const swim = field(.52, 'water');
    go(swim.player, walk, 2);
    assert.ok(swim.player.swimming && swim.player.snowDepth === 0 && !swim.prints.length);
    assert.ok(!swim.player.bootTrail.active);
}
console.log('OK — śnieg, tempo chodu i biegu, wysokość wzroku, ślady, lądowanie, schody, lot, lód i woda 30/60/120 Hz.');
