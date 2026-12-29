// Ruch po tafli, zamarzanie pod graczem i odwilż. Prawdziwy krok gry
// na kontrolowanym odcinku rzeki z różną pokrywą lodową.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(s, context, next) {
        return next(s === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : s, context);
    },
    load(url, context, next) {
        // Test sterowania tratwą nie potrzebuje rysowania atlasu w przeglądarce.
        if (url.endsWith('/src/rendering/TextureAtlas.js')) return {
            format: 'module', shortCircuit: true,
            source: 'export const blockAtlasTexture = null, atlasAverageTexture = null, getAtlasUV = () => null;'
        };
        return next(url, url.endsWith('.js') && /\/(src|assets|lib)\//.test(url)
            ? { ...context, format: 'module' } : context);
    }
});

const { PerspectiveCamera } = await import('three');
const { Player } = await import('../src/player/Player.js');
const { getBlockId, isSolidId, WATER_SOURCE_ID } = await import('../src/blocks/BlockRegistry.js');
const { WATER_SURFACE } = await import('../src/config.js');
const { ICE_HEIGHT, ICE_SOLID } = await import('../src/world/SurfaceIce.js');
const { FULL_BLOCK } = await import('../src/world/BlockCollision.js');
const { Rafts } = await import('../src/game/Rafts.js');
const { Drops } = await import('../src/game/Drops.js');
const { WaterEffects } = await import('../src/game/WaterEffects.js');
const { floats } = await import('../src/world/animals/BirdForaging.js');
const { usableBank } = await import('../src/world/animals/Frogs.js');
const { validOtter } = await import('../src/world/animals/Otters.js');
const { fitsWater } = await import('../src/world/animals/MarinePopulation.js');

const TOP = 12, ICE = TOP + ICE_HEIGHT, WATER = TOP + WATER_SURFACE, STONE = getBlockId('stone');
const input = (...keys) => ({
    isKeyDown: key => keys.includes(key), consumeKeyPress: () => false, consumeMouseDelta: () => ({ x: 0, y: 0 })
});
const still = input();

function river(x = .5, y = TOP + 3) {
    const world = {
        spawnPoint: { x, z: .5 }, loads: 0, ensureColumnLoaded() { this.loads++; },
        getGroundY: () => TOP + 1, getChunk: () => ({}), toChunkCoord: n => Math.floor(n / 16),
        biomeAt: () => 'river', flow: null, getWaterFlow() { return this.flow; },
        cover: () => ICE_SOLID, bank: Infinity, roof: -Infinity,
        getBlockId(x, y, z) {
            if (y <= TOP - 6 || (x >= this.bank && y <= TOP) || (x < this.roof && y === TOP + 2)) return STONE;
            return y <= TOP ? WATER_SOURCE_ID : 0;
        },
        collisionBoxes(x, y, z) { return isSolidId(this.getBlockId(x, y, z)) ? FULL_BLOCK : null; },
        ice: {
            cover(x, y, z) {
                assert.ok(Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(z));
                return y === TOP && x < world.bank ? world.cover(x, z) : 0;
            }
        }
    };
    const camera = new PerspectiveCamera(), player = new Player(world, camera);
    player.pos.set(x, y, .5);
    return { world, player, camera };
}

function run(player, hz, seconds, keys = still) {
    let splashes = 0;
    for (let i = 0; i < Math.round(hz * seconds); i++) {
        player.update(1 / hz, keys);
        if (player.splash) splashes++;
        assert.ok(!player.collidesAt(player.pos), 'Gracz nie przenika przez przeszkodę');
    }
    return splashes;
}

function onIce(p) {
    assert.ok(p.onIce && p.onGround && Math.abs(p.pos.y - ICE) < .001, 'Stopy na lodzie');
    assert.ok(!p.swimming && p.submerged === 0 && p.buoyantSubmerged === 0 && !p.current, 'Brak pływania i dryfu');
}

for (const hz of [30, 60, 120]) {
    const { world, player: p } = river(-16.5);
    world.flow = [1.5, 0];
    p.vel.y = -50;
    assert.equal(run(p, hz, 1), 0, 'Szybkie lądowanie bez plusku');
    onIce(p);
    assert.equal(p.riverDistance, 0);
    run(p, hz, .8, input('KeyD'));
    assert.ok(p.pos.x > -16, 'Przejście przez granicę chunków');
    const stop = p.pos.x;
    run(p, hz, .5);
    assert.ok(p.pos.x - stop > .8 && p.pos.x - stop < 1.2 && p.vel.x < 1, 'Wyhamowanie z poślizgiem');
    p.update(1 / hz, input('Space'));
    assert.ok(!p.onGround && p.vel.y > 0 && p.jumpCount === 1);
    assert.equal(run(p, hz, 2), 0);
    onIce(p);
    world.cover = () => ICE_SOLID - .01;
    assert.equal(run(p, hz, 3), 1, 'Po odwilży jeden plusk');
    assert.ok(p.swimming && p.riverDistance > 1, 'Znowu działa nurt');
    world.cover = () => 1;
    run(p, hz, .2);
    onIce(p);
    assert.equal(world.loads, 1, 'Po starcie ruch nie ładuje kolumn');

    // Gracz pod wodą może nurkować i bezpiecznie wrócić na powierzchnię.
    const diver = river(.5, TOP - 2).player;
    run(diver, hz, .3, input('ShiftLeft'));
    assert.ok(diver.swimming && diver.pos.y < TOP - 2);
    run(diver, hz, 5);
    onIce(diver);

    const bridge = river(.5, WATER - 1.4);
    bridge.world.roof = 2;
    run(bridge.player, hz, .5);
    assert.ok(bridge.player.swimming && bridge.player.pos.y + bridge.player.height < TOP + 2);
    run(bridge.player, hz, 1.5, input('KeyD'));
    onIce(bridge.player);

    const edge = river().player;
    edge.world.cover = x => x < 2 ? 1 : 0;
    run(edge, hz, 1);
    run(edge, hz, 2, input('ShiftLeft', 'KeyD'));
    onIce(edge);
    assert.ok(edge.pos.x < 2 + edge.width / 2, 'Kucanie chroni na krawędzi');
    assert.equal(run(edge, hz, 1.5, input('KeyD')), 1);
    assert.ok(edge.swimming);
    run(edge, hz, 2, input('KeyA'));
    assert.ok(edge.touchingWall && edge.pos.x >= 2 + edge.width / 2, 'Krawędź zatrzymuje wpław');
    run(edge, hz, 1, input('KeyA', 'Space'));
    run(edge, hz, 1);
    onIce(edge);
}

{
    const { world, player } = river(.5, WATER - 1.4);
    world.bank = 2;
    assert.ok(player.setState(player.getState()), 'Wczytanie gracza w zamarzającej wodzie');
    onIce(player);
    run(player, 60, 1, input('KeyD'));
    assert.ok(player.pos.x > 3 && player.onGround && !player.onIce, 'Wejście na brzeg bez skoku');
    const x = player.pos.x;
    run(player, 60, .1);
    assert.equal(player.pos.x, x, 'Na brzegu nie ma poślizgu');
    assert.equal(run(player, 60, 1, input('KeyA')), 0, 'Z brzegu na lód bez plusku');
    onIce(player);
}

{
    const game = river(), { world, player } = game;
    const rafts = new Rafts(game);
    const hit = { hit: true, block: { x: 0, y: TOP, z: 0, type: 'water' } };
    assert.ok(!rafts.place(hit) && /lód/.test(rafts.hint), 'Nie da się postawić tratwy na lodzie');
    world.cover = (x, z) => z < 0 ? 1 : 0;
    assert.ok(!rafts.place(hit), 'Cały kadłub wymaga wolnej wody');
    world.cover = x => x >= 3 ? 1 : 0;
    world.flow = [2, 0];
    assert.ok(rafts.place(hit));
    const raft = rafts.bodies[0];
    for (let i = 0; i < 180; i++) raft.update(1 / 60);
    assert.ok(raft.blocked && raft.pos.x > 2.49 && raft.pos.x < 2.51, 'Tratwa nie wpływa pod lód');
    assert.ok(rafts.mount(raft));
    world.cover = () => 1;
    raft.update(1 / 60, input('KeyW'), player);
    assert.ok(raft.frozen && raft.vel.length() === 0 && raft.water === null);
    assert.ok(rafts.dismount(), 'Można wysiąść na lód');
    run(player, 60, .5);
    onIce(player);
    world.cover = () => 0;
    raft.update(1 / 60);
    assert.ok(!raft.frozen && raft.vel.x > 0 && raft.water, 'Po odwilży wraca dryf');
    rafts.dispose();
}

{
    const game = river(), { world, camera } = game;
    camera.position.set(.5, ICE + 1.6, .5);
    const effects = new WaterEffects(game);
    effects.measureWaves();
    assert.equal(effects.nearbyWater, 0, 'Nie słychać fal na lodzie');
    const drops = new Drops(game);
    const stone = drops.spawn('stone', 1, { x: .5, y: TOP + 4, z: .5 });
    for (let i = 0; i < 60 && !stone.rest; i++) drops.move(stone, 1 / 30);
    assert.ok(stone.rest && stone.y === ICE && drops.supported(stone), 'Przedmiot leży na tafli');
    world.bank = 1;
    const frog = { home: { x: 1, y: TOP + 1, z: 0, waterY: TOP, dx: -1, dz: 0, cells: 1 } };
    for (const frozen of [true, false]) {
        world.cover = () => Number(frozen);
        assert.equal(floats(world, .5, .5, { top: TOP }, false), !frozen);
        assert.equal(validOtter(world, .5, WATER, .5, WATER), !frozen);
        assert.equal(usableBank(world, frog), !frozen);
        const fish = { group: { surface: WATER }, radius: .2, up: .2, down: .2 };
        assert.ok(fitsWater(world, fish, .5, WATER - .3, .5), 'Pod taflą ryby nadal pływają');
        assert.ok(!fitsWater(world, fish, .5, WATER, .5));
    }
    effects.measureWaves();
    assert.ok(effects.nearbyWater > 0 && !drops.supported(stone), 'Odwilż przywraca fale i usuwa podparcie');
}

console.log('OK — lód przy 30/60/120 Hz, poślizg, odwilż, nurt, wynurzanie, tratwa, przedmioty i zwierzęta.');
