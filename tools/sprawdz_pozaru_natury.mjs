// ------------------------------------------------------------
// POŻAR: OGIEŃ Z NATURY (1.50.0, docs/pozar.md)
//
// - piorun zapala najwyższe drzewo w pobliżu albo trawę - tylko przy
//   pełnych pożarach, nie w deszczu,
// - iskry z ogniska: żywiczne drewno, susza i wiatr; bezpieczne miejsca
//   (kamień, piasek, krąg z kamieni), ostrzeżenie,
// - meteoryt zapala drzewa i trawę wokół krateru,
// - nowy świat ma pożary pełne, stare zostają przy swoim; wybór w menu,
// - komenda, osiągnięcia, poradnik, podpięcie w grze.
//
// Uruchomienie: node tools/sprawdz_pozaru_natury.mjs
// ------------------------------------------------------------
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/rendering/TextureAtlas.js')) return {
            format: 'module', shortCircuit: true, source: `
                import { Color } from 'three';
                export const blockAtlasTexture=null,atlasAverageTexture=null,atlasImage=null,getTileMask=()=>null,loadPackImage=async()=>null;
                export const atlasReady=Promise.resolve({tileSize:16,mipmaps:false}),atlasAveragesReady=Promise.resolve();
                export const getTileColors=()=>[],getAtlasAverage=()=>new Color(.4,.5,.6);
                export const getAtlasUV=()=>({uMin:0,uMax:1,vMin:0,vMax:1});
                export const ATLAS_COLUMNS=16,ATLAS_ROWS=16,ATLAS_TILES={water:{x:0,y:0}},ATLAS_TILE_SIZE=16,atlasTileSize=16,atlasUploadedAt=0,ATLAS_UV_INSET=0,PLANT_ATLAS_ROW=0;`
        };
        return next(url, url.endsWith('.js') && /\/(src|assets|lib)\//.test(url) ? { ...context, format: 'module' } : context);
    }
});
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const { CHUNK_SIZE } = await import('../src/config.js');
const { getBlockId, getBlockTypeById, getBlockDefinition, getGrowth, isSoilId, isSolidId, isPlantId } = await import('../src/blocks/BlockRegistry.js');
const { buildTree } = await import('../src/world/trees/TreeShapes.js');
const F = await import('../src/blocks/fireTraits.js');
const W = await import('../src/game/Wildfire.js');
const B = await import('../src/blocks/burnt.js');
const { soilGrowth } = await import('../src/blocks/soil.js');
const { treeKind } = await import('../src/game/TreeScan.js');
const { PlantGrowth } = await import('../src/game/PlantGrowth.js');
const { nextSeasonStart, SEASON_DAYS, seasonAt } = await import('../src/sky/Seasons.js');
const { ACHIEVEMENTS } = await import('../src/achievements/list.js');
const { GUIDE } = await import('../src/ui/guide.js');
const { WORLD_COMMANDS } = await import('../src/commands/worldCommands.js');

let checks = 0;
const check = (condition, message) => { assert.ok(condition, message); checks++; };
const equal = (actual, expected, message) => { assert.deepEqual(actual, expected, message); checks++; };

const mid = (season) => Math.floor(nextSeasonStart(season, 1000) + SEASON_DAYS * 0.5) + 0.5;
const SPRING = mid(0), SUMMER = mid(1), AUTUMN = mid(2), WINTER = mid(3);

const GRASS = getBlockId('grass'), DIRT = getBlockId('dirt'), BURNT = getBlockId('burnt_ground');
const { createWorldInfo } = await import('../src/storage/WorldStorage.js');
const { TEXTS } = await import('../src/ui/texts.js');
const { woodTraits } = await import('../src/blocks/woodTraits.js');

// ------------------------------------------------------------
// 1. Zasady.
// ------------------------------------------------------------
equal([F.NEW_WORLD_FIRE_MODE, F.DEFAULT_FIRE_MODE], ['full', 'player'], 'Nowy świat: pożary pełne; zapis bez ustawienia: tylko od gracza');
check(F.LIGHTNING_IGNITES > 0.3 && F.LIGHTNING_IGNITES <= 1 && F.LIGHTNING_RADIUS >= 3, 'Piorun: szansa i promień');
const spark = (more) => F.sparkChance({ sparks: 3, wind: 8, dryness: 1, ...more });
equal([spark({ sparks: 0 }), spark({ wind: 1 }), spark({ dryness: 0.3 }), spark({ rain: 0.2 })], [0, 0, 0, 0], 'Iskry: nie z drewna bez iskier, nie bez wiatru, nie na mokro, nie w deszczu');
check(spark({}) > 2 * spark({ sparks: 1 }) && spark({}) > spark({ wind: 4 }) && spark({}) > spark({ dryness: 0.5 }), 'Więcej iskier, wiatru i suszy - częściej');
check(1 / spark({}) > 60 && 1 / spark({}) < 150 && 1 / spark({ sparks: 1 }) > 200, `Modrzew przy mocnym wietrze: iskra co ok. ${Math.round(1 / spark({}))} s, sosna co ok. ${Math.round(1 / spark({ sparks: 1 }))} s`);
check(woodTraits('larch').sparks === 3 && woodTraits('oak').sparks === 0, 'Modrzew strzela iskrami, dąb nie');

const GROUND = 10, BASE = GROUND + 1;
const TALL = getBlockId('tall_grass'), SHORT = getBlockId('short_grass'), POPPY = getBlockId('poppy');

// Świat: ziemia do GROUND; `turf(x, z)` mówi, co jest na wierzchu.
function makeGame({ days = SUMMER, turf = () => 'grass', plants = () => 'tall_grass', climate = null } = {}) {
    const blocks = new Map();
    const base = (x, y, z) => {
        if (y < GROUND) return DIRT;
        if (y === GROUND) { const type = turf(x, z); return type ? getBlockId(type) : 0; }
        if (y === BASE && turf(x, z) === 'grass') { const type = plants(x, z); return type ? getBlockId(type) : 0; }
        return 0;
    };
    const world = {
        blocks, changes: 0,
        generator: climate ? { humidityAt: () => climate.humidity, temperatureAt: () => climate.warmth } : null,
        getBlockId: (x, y, z) => blocks.get(`${x},${y},${z}`) ?? base(x, y, z),
        getBlock: (x, y, z) => getBlockTypeById(world.getBlockId(x, y, z)),
        setBlock(x, y, z, type) { blocks.set(`${x},${y},${z}`, type === null ? 0 : getBlockId(type)); world.changes++; return true; },
        clearBlock(x, y, z) { blocks.set(`${x},${y},${z}`, 0); world.changes++; return true; },
        toChunkCoord: (value) => Math.floor(value / 16), getChunk: () => ({})
    };
    const game = {
        world, mode: 'adventure', time: { days }, rainNow: 0, weather: { wetness: 0, wind: { x: 0, z: 0, speed: 0 }, snowCover: 0 },
        notices: [], events: [], onNotice: (text) => game.notices.push(text), achieve: (name, data) => game.events.push([name, data]),
        sounds: { play() {} }, selectedBlock: null, currentHit: null, player: { pos: { x: 0, y: BASE, z: 0 } }, inventory: { add() {} }
    };
    game.fire = new W.Wildfire(game);
    let seed = 12345;
    game.fire.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    return game;
}
function plant(world, species, x, z, seed = 7) {
    const shape = buildTree(species, seed);
    for (const [dx, dy, dz, type] of shape.blocks ?? shape) {
        const key = `${x + dx},${BASE + dy},${z + dz}`, id = getBlockId(type);
        if (treeKind(world.blocks.get(key) ?? 0)?.log && !treeKind(id)?.log) continue;
        world.blocks.set(key, id);
    }
}
const run = (fire, seconds) => { for (let t = 0; t < seconds; t += W.FIRE_STEP_SECONDS) fire.step(W.FIRE_STEP_SECONDS); };
const burnOut = (fire, limit = 3000) => { let t = 0; while (fire.burning > 0 && t < limit) { fire.step(W.FIRE_STEP_SECONDS); t += W.FIRE_STEP_SECONDS; } return t; };
const events = (game, name) => game.events.filter(([event]) => event === name).map(([, data]) => data);
const last = (game) => game.notices[game.notices.length - 1] ?? '';
// Ile bloków `id` leży w kwadracie [x0, x1] × [z0, z1] na wysokości y.
const area = (world, id, y, x0, z0, x1, z1) => { let n = 0; for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (world.getBlockId(x, y, z) === id) n++; return n; };


const full = (options) => { const game = makeGame(options); game.fire.setMode('full'); return game; };

// ------------------------------------------------------------
// 2. Piorun.
// ------------------------------------------------------------
{
    const game = full({ turf: () => 'dirt' }), { fire, world } = game;
    world.getGroundY = () => BASE;
    plant(world, 'spruce', 3, 2);
    fire.random = () => 0;
    const top = fire.tallestTree(0, 0, BASE);
    check(top && top.y > BASE + 6 && treeKind(world.getBlockId(top.x, top.y, top.z)), 'Najwyższe drzewo w pobliżu: jego czubek');
    equal(fire.tallestTree(40, 40, BASE), null, 'Bez drzew w promieniu - nic');
    const result = fire.lightning(0.5, 0.5);
    check(result.ok && result.target === 'tree' && result.tree.species === 'spruce' && result.tree.source === 'lightning', 'Piorun zapalił świerk');
    equal(events(game, 'lightningFire')[0], { tree: true, species: 'spruce', distance: 0 }, 'Zdarzenie: pożar od pioruna');
    // Trawa, gdy nie ma drzewa.
    const meadow = full(), field = meadow.fire;
    meadow.world.getGroundY = () => BASE;
    field.random = () => 0;
    const lit = field.lightning(100, 100);
    check(lit.ok && lit.target === 'grass' && lit.grass.source === 'lightning' && field.grass.size === 1, 'Na łące piorun zapala trawę');
    // Drzewo, które się nie zajmie (baobab) - piorun bierze trawę pod nim.
    const soaked = full(), wetTree = soaked.fire;
    soaked.world.getGroundY = () => BASE;
    plant(soaked.world, 'baobab', 3, 3);
    wetTree.random = () => 0;
    check(wetTree.tallestTree(-4, -4, BASE), 'Baobab jest w zasięgu pioruna');
    const hit = wetTree.lightning(-3.5, -3.5);
    check(hit.ok && hit.target === 'grass' && wetTree.trees.size === 0, 'Baobab się nie zajął - piorun zapalił trawę');
    // Los: nie każdy piorun coś zapala.
    const unlucky = full();
    unlucky.world.getGroundY = () => BASE;
    unlucky.fire.random = () => 0.99;
    equal([unlucky.fire.lightning(0, 0), unlucky.fire.burning], [null, 0], 'Nie każdy piorun zapala');
}
// Deszcz, ustawienie świata, gość, niewczytany teren.
{
    const wet = full();
    wet.world.getGroundY = () => BASE; wet.fire.random = () => 0;
    wet.rainNow = 0.6; wet.rainAt = () => 0.6;
    const result = wet.fire.lightning(0, 0);
    check(!result.ok && result.reason.includes('deszczu') && wet.fire.burning === 0, 'W deszczu piorun niczego nie zapali');
    check(wet.fire.lightning(0, 0, true).ok, 'Komenda z siłą - mimo deszczu');
    // Drzewo trafione piorunem zajmuje się także w deszczu - i płonie chwilę (1.51.1).
    const storm = full({ turf: () => 'dirt' });
    storm.world.getGroundY = () => BASE; storm.fire.random = () => 0;
    plant(storm.world, 'spruce', 3, 2);
    storm.rainNow = 0.6; storm.rainAt = () => 0.6;
    const struck = storm.fire.lightning(0.5, 0.5);
    check(struck.ok && struck.target === 'tree' && struck.tree.grace === F.LIGHTNING_GRACE && storm.fire.trees.size === 1, 'Piorun zapala drzewo także w deszczu');
    for (let t = 0; t < F.LIGHTNING_GRACE - 5; t += 0.25) storm.fire.step(0.25);
    check(storm.fire.trees.size === 1 && events(storm, 'fireRainedOut').length === 0, 'Deszcz nie gasi go od razu');
    for (let t = 0; t < 8; t += 0.25) storm.fire.step(0.25);
    check(storm.fire.trees.size === 0 && events(storm, 'fireRainedOut').length === 1, `Po ${F.LIGHTNING_GRACE} sekundach deszcz gasi trafione drzewo`);
    const dryStrike = full({ turf: () => 'dirt' });
    dryStrike.world.getGroundY = () => BASE; dryStrike.fire.random = () => 0;
    plant(dryStrike.world, 'spruce', 3, 2);
    check(dryStrike.fire.lightning(0.5, 0.5).tree.grace === undefined, 'Bez deszczu - zwykły pożar');
    for (const [name, prepare] of [['tylko od gracza', (game) => game.fire.setMode('player')], ['wyłączone', (game) => game.fire.setMode('off')], ['gość', (game) => { game.net = { isClient: true }; }]]) {
        const game = full();
        game.world.getGroundY = () => BASE; game.fire.random = () => 0;
        prepare(game);
        equal([game.fire.lightning(0, 0), game.fire.burning, game.fire.natural], [null, 0, false], `Piorun nie zapala: ${name}`);
    }
    const away = full();
    away.world.getGroundY = () => BASE; away.fire.random = () => 0;
    away.world.getChunk = () => null;
    equal(away.fire.lightning(0, 0), null, 'Piorun w niewczytany teren - nic');
}

// ------------------------------------------------------------
// 3. Iskry z ogniska.
// ------------------------------------------------------------
const campfire = (wood = 'larch', x = 0, z = 0) => ({ x, y: BASE, z, phase: 'burning', logs: [{ wood: 'oak' }, { wood }], rain: 0 });
{
    const game = full({ climate: { humidity: -0.4, warmth: 0.5 } }), { fire, world } = game;
    game.weather.wind = { x: 8, z: 0, speed: 8 };
    const camp = campfire();
    equal(fire.campfireSafe(camp), null, 'Ognisko na trawie: iskry groźne');
    const risk = fire.sparkRisk(camp);
    check(risk > 0.005 && risk < 0.02, `Modrzew, susza, wiatr: szansa ${risk.toFixed(4)} na sekundę`);
    equal([fire.sparkRisk(campfire('oak')), fire.sparkRisk({ ...camp, phase: 'unlit' }), fire.sparkRisk({ ...camp, rain: 0.4 })], [0, 0, 0], 'Dąb, zgaszone ognisko i deszcz: bez iskier');
    // Los nie sprzyja - nic; sprzyja - iskra leci z wiatrem.
    fire.random = () => 0.999;
    equal([fire.campfireSparks(camp, 1), fire.burning], [null, 0], 'Zwykle iskra nie leci');
    check(game.notices.some((text) => text.includes('iskry z tego ogniska')), 'Ostrzeżenie przy ognisku (gracz stoi obok)');
    const notices = game.notices.length;
    fire.campfireSparks(camp, 1);
    equal(game.notices.length, notices, 'Ostrzeżenie tylko raz na ognisko');
    let seed = 5;
    fire.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 * 0.004; };
    const result = fire.campfireSparks(camp, 1);
    check(result?.ok && result.target === 'grass' && result.grass.source === 'campfire', 'Iskra zapaliła trawę');
    const patch = result.grass;
    check(patch.x > 0 && patch.x <= F.SPARK_REACH[1] + 4 && Math.abs(patch.z) <= 6, `Poleciała z wiatrem (płat w ${patch.x}, ${patch.z})`);
    equal(events(game, 'sparkFire')[0], { target: 'grass', wood: 'larch' }, 'Zdarzenie: iskra');
    check(game.notices.at(-1) === 'Iskra z ogniska zapaliła trawę!', 'Napis dla gracza');
    // Na 400 sekund palenia modrzewia - kilka iskier.
    const many = full({ climate: { humidity: -0.4, warmth: 0.5 } });
    many.weather.wind = { x: 8, z: 0, speed: 8 };
    let flown = 0;
    const original = many.fire.igniteGrass.bind(many.fire);
    many.fire.igniteGrass = (...args) => { if (args[3] === 'campfire') { flown++; return { ok: false, reason: null }; } return original(...args); };
    for (let t = 0; t < 4000; t++) many.fire.campfireSparks(campfire('larch', 0, 0), 0.1);
    check(flown >= 1 && flown <= 14, `Modrzew przez 400 s w suszę i wiatr: ${flown} iskier`);
}
// Bezpieczne miejsca.
{
    for (const ground of ['stone', 'sand', 'gravel']) {
        const game = full({ turf: (x, z) => x === 0 && z === 0 ? ground : 'grass', climate: { humidity: -0.4, warmth: 0.5 } });
        game.weather.wind = { x: 8, z: 0, speed: 8 };
        check(game.fire.campfireSafe(campfire()) === 'stoi nie na ziemi' && game.fire.sparkRisk(campfire()) === 0, `Ognisko na ${ground}: bezpieczne`);
        game.fire.random = () => 0;
        equal([game.fire.campfireSparks(campfire(), 1), game.notices.length], [null, 0], `Ognisko na ${ground}: bez iskier i bez ostrzeżenia`);
    }
    const ring = full({ climate: { humidity: -0.4, warmth: 0.5 } });
    ring.weather.wind = { x: 8, z: 0, speed: 8 };
    const spots = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (const [dx, dz] of spots.slice(0, F.STONE_RING - 1)) ring.world.setBlock(dx, BASE, dz, 'stone');
    equal(ring.fire.campfireSafe(campfire()), null, 'Pięć kamieni to jeszcze nie krąg');
    ring.world.setBlock(spots[F.STONE_RING - 1][0], BASE, spots[F.STONE_RING - 1][1], 'granite');
    check(ring.fire.campfireSafe(campfire()) === 'stoi w kręgu z kamieni' && ring.fire.sparkRisk(campfire()) === 0, 'Sześć kamieni wokół: krąg, bezpiecznie');
    const wood = full();
    for (const [dx, dz] of spots) wood.world.setBlock(dx, BASE, dz, 'oak_planks');
    equal(wood.fire.campfireSafe(campfire()), null, 'Deski to nie kamień');
    // Tylko przy pełnych pożarach.
    const player = makeGame({ climate: { humidity: -0.4, warmth: 0.5 } });
    player.weather.wind = { x: 8, z: 0, speed: 8 };
    player.fire.random = () => 0;
    equal([player.fire.campfireSparks(campfire(), 1), player.fire.burning, player.notices.length], [null, 0, 0], '„Tylko od gracza”: iskry niczego nie zapalą');
    check(player.fire.campfireSparks(campfire(), 1, true)?.ok, 'Komenda /pozar iskra działa i wtedy');
}
// Iskra na drzewo.
{
    const game = full({ turf: () => 'dirt' }), { fire, world } = game;
    game.weather.wind = { x: 8, z: 0, speed: 8 };
    for (let z = -6; z <= 6; z += 3) plant(world, 'spruce', 4, z, 3 + z);
    fire.random = () => 0.5;
    const result = fire.campfireSparks(campfire(), 1, true);
    check(result?.ok && result.target === 'tree' && result.tree.source === 'campfire', 'Iskra spadła na świerk i go zapaliła');
    check(game.notices.at(-1) === 'Iskra z ogniska zapaliła drzewo!', 'Napis: drzewo');
}

// ------------------------------------------------------------
// 4. Meteoryt.
// ------------------------------------------------------------
{
    const game = full({ climate: { humidity: -0.4, warmth: 0.5 } }), { fire, world } = game;
    world.getGroundY = () => BASE;
    for (const [x, z] of [[6, 0], [-7, 3], [0, 9], [30, 30]]) plant(world, 'spruce', x, z, x + z + 20);
    fire.random = (() => { let seed = 9; return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 * 0.5; }; })();
    const done = fire.meteor(0, BASE, 0);
    check(done.trees === 3 && done.grass >= 3, `Meteoryt zapalił drzewa wokół krateru (${done.trees}) i trawę (${done.grass} płatów)`);
    check([...fire.trees.values()].every((burn) => burn.source === 'meteor' && Math.hypot(burn.x, burn.z) <= F.METEOR_FIRE_RADIUS + 1), 'Tylko w promieniu krateru');
    equal(events(game, 'meteorFire')[0], { trees: done.trees, grass: done.grass }, 'Zdarzenie: pożar od meteorytu');
    const player = makeGame();
    player.world.getGroundY = () => BASE;
    equal([player.fire.meteor(0, BASE, 0), player.fire.burning], [{ trees: 0, grass: 0 }, 0], '„Tylko od gracza”: meteoryt niczego nie zapali');
    const wet = full();
    wet.world.getGroundY = () => BASE;
    wet.rainNow = 0.6; wet.rainAt = () => 0.6;
    equal(wet.fire.meteor(0, BASE, 0), { trees: 0, grass: 0 }, 'W deszczu od meteorytu nic się nie zajmie');
}

// ------------------------------------------------------------
// 5. Nowy świat, menu, podpięcie.
// ------------------------------------------------------------
{
    equal(createWorldInfo('Nowy', 1).wildfire, { mode: 'full' }, 'Nowy świat: pożary pełne');
    equal([createWorldInfo('A', 1, undefined, undefined, 'player').wildfire.mode, createWorldInfo('A', 1, undefined, undefined, 'off').wildfire.mode, createWorldInfo('A', 1, undefined, undefined, 'bzdura').wildfire.mode],
        ['player', 'off', 'full'], 'Wybór przy tworzeniu świata');
    equal([new W.Wildfire({}, createWorldInfo('Nowy', 1).wildfire).mode, new W.Wildfire({}, undefined).mode, new W.Wildfire({}, { mode: 'player' }).mode], ['full', 'player', 'player'], 'Stare światy zostają przy „tylko od gracza”');
    equal(Object.keys(TEXTS.fireModes).sort(), Object.keys(F.FIRE_MODES).sort(), 'Menu: trzy ustawienia');
    check(Object.keys(F.FIRE_MODES).every((mode) => TEXTS.fireModeNotes[mode].length > 30) && TEXTS.fireMode('pełne') === 'Pożary: pełne' && TEXTS.fireModeNotes.full.includes('pioruna'), 'Menu: opisy ustawień');
    const menu = read('src/ui/Menu.js');
    check(menu.includes('let fireMode = NEW_WORLD_FIRE_MODE') && menu.includes('fireButton, fireNote') && menu.includes('this.handlers.createWorld(name, seedInput.value, terrain, gameMode, fireMode)'), 'Menu: przycisk pożarów przy tworzeniu świata');
    check(read('src/main.js').includes('createWorldInfo(name, seedFromText(seedText), terrain, gameMode, fireMode)'), 'main.js przekazuje wybór');
    check(read('src/game/Game.js').includes('if (strike.ground) this.wildfire?.lightning(strike.x, strike.z)'), 'Gra: piorun w ziemię woła pożar');
    check(read('src/game/Campfires.js').includes('game.wildfire?.campfireSparks(fire, dt)'), 'Gra: płonące ognisko sypie iskrami');
    check(read('src/game/Meteorites.js').includes('this.game.wildfire?.meteor(x, bottom, z)'), 'Gra: meteoryt woła pożar');
}

// ------------------------------------------------------------
// 6. Komenda, osiągnięcia, poradnik, opisy.
// ------------------------------------------------------------
{
    const pozar = WORLD_COMMANDS.find((command) => command.name === 'pozar');
    check(['/pozar piorun', '/pozar iskra', '/pozar meteor'].every((part) => pozar.usage.includes(part)), 'Opis komendy');
    const game = makeGame({ climate: { humidity: -0.4, warmth: 0.5 } });
    game.wildfire = game.fire;
    game.world.getGroundY = () => BASE;
    const camp = campfire();
    game.campfires = { get: (block) => block.x === 0 && block.y === BASE && block.z === 0 ? camp : null };
    check(pozar.run(['ustaw', 'pelne'], { game }).includes('pioruna, iskier z ogniska i meteorytu'), '/pozar ustaw pelne mówi o ogniu z natury');
    game.fire.setMode('player');
    game.currentHit = { hit: true, block: { x: 20, y: GROUND, z: 20 } };
    const strike = pozar.run(['piorun'], { game });
    check(strike.startsWith('Piorun uderzył w 20, 20 i zapalił trawę') && game.fire.grass.size === 1 && game.fire.mode === 'player', `/pozar piorun: ${strike}`);
    game.rainNow = 0.6; game.rainAt = () => 0.6;
    game.fire.step(0.25);
    game.currentHit = { hit: true, block: { x: 60, y: GROUND, z: 20 } };
    check(pozar.run(['piorun'], { game }).includes('nic się nie zajęło (w deszczu'), '/pozar piorun w deszczu');
    check(pozar.run(['piorun', 'sila'], { game }).includes('zapalił trawę'), '/pozar piorun sila');
    game.rainNow = 0; game.rainAt = () => 0;
    game.fire.putOutAll();
    game.currentHit = { hit: true, block: { x: 0, y: BASE, z: 0 } };
    game.weather.wind = { x: 8, z: 0, speed: 8 };
    const info = pozar.run([], { game });
    check(info.includes('Pod celownikiem: ognisko - stoi na ziemi, bez kręgu z kamieni') && info.includes('iskra leci średnio co') && info.includes('pożary nie są pełne'), `/pozar: ognisko pod celownikiem (${info.slice(-160)})`);
    check(/^Iskra (z ogniska zapaliła|spadła i zgasła)/.test(pozar.run(['iskra'], { game })), '/pozar iskra');
    game.currentHit = { hit: true, block: { x: 5, y: GROUND, z: 5 } };
    assert.throws(() => pozar.run(['iskra'], { game }), /Wyceluj w ognisko/); checks++;
    check(pozar.run(['meteor'], { game }).startsWith('Ogień jak od meteorytu w 5, 5'), '/pozar meteor');
    game.fire.setMode('off');
    assert.throws(() => pozar.run(['piorun'], { game }), /wyłączone/); checks++;
}
{
    const ids = { lightning_fire: 'lightningFire', spark_fire: 'sparkFire', meteor_fire: 'meteorFire' };
    for (const [id, event] of Object.entries(ids)) {
        const achievement = ACHIEVEMENTS.find((entry) => entry.id === id);
        check(achievement && achievement.on === event && achievement.task.length > 20, `Osiągnięcie ${id}`);
        equal(ACHIEVEMENTS.filter((entry) => entry.title === achievement.title).length, 1, `Tytuł „${achievement.title}” jest jeden`);
    }
    const lightning = ACHIEVEMENTS.find((entry) => entry.id === 'lightning_fire');
    check(lightning.when({ distance: 100 }) && !lightning.when({ distance: 400 }), 'Pożar od pioruna liczy się z bliska');
    const text = GUIDE.find((entry) => entry.id === 'wildfire').lines.map((line) => typeof line === 'string' ? line : line.text).join(' ');
    check(text.includes('Piorun zapala drzewo nawet w deszczu') && text.includes('Iskry z ogniska') && text.includes('kręgu z kamieni'), 'Poradnik: ogień z natury');
    const docs = read('docs/pozar.md');
    check(docs.includes('Ogień z natury (1.50.0)') && docs.includes('/pozar piorun') && read('CHANGELOG.md').includes('## 1.50.0') && read('docs/komendy.md').includes('/pozar piorun'), 'Opisy');
    check(read('package.json').includes('sprawdz_pozaru_natury.mjs'), 'Test jest w npm test');
}

// ------------------------------------------------------------
// 7. Poprawki po audycie 1.51.1 (wersja 1.51.2).
// ------------------------------------------------------------
{
    // 11. Piorun nad pniem: korona z konarami (dąb, buk, klon) też się zajmuje.
    const tally = {};
    for (const species of ['spruce', 'birch', 'oak', 'beech', 'maple', 'olive', 'dragon_tree', 'acacia', 'pine']) {
        let lit = 0, tried = 0;
        for (let seed = 1; seed <= 8; seed++) {
            const game = full({ turf: () => 'dirt' });
            game.world.getGroundY = () => BASE; game.fire.random = () => 0;
            game.rainNow = 0.8; game.rainAt = () => 0.8;
            plant(game.world, species, 0, 0, seed);
            tried++;
            const result = game.fire.lightning(0.5, 0.5);
            if (result?.ok && result.target === 'tree') lit++;
        }
        tally[species] = `${lit}/${tried}`;
        check(tried >= 4 && lit === tried, `Piorun nad pniem zapala każde drzewo: ${species} ${lit}/${tried}`);
    }
    // Kłoda konaru prowadzi do podstawy pnia.
    const game = full({ turf: () => 'dirt' });
    plant(game.world, 'oak', 0, 0, 7);
    const { wholeTree, trunkFoot } = W;
    let branch = null;
    for (let y = BASE + 20; y > BASE + 2 && !branch; y--) for (let x = -6; x <= 6 && !branch; x++) for (let z = -6; z <= 6; z++) {
        if ((x || z) && treeKind(game.world.getBlockId(x, y, z))?.log && !treeKind(game.world.getBlockId(x, y - 1, z))?.log) { branch = { x, y, z }; break; }
    }
    if (branch) {
        const foot = trunkFoot(game.world, branch.x, branch.y, branch.z, 'oak');
        check(foot && foot.y < branch.y && wholeTree(game.world, branch.x, branch.y, branch.z)?.species === 'oak', 'Z konaru dębu gra dochodzi do pnia');
    }
    // Baobab dalej nie płonie.
    const soaked = full({ turf: () => 'dirt' });
    soaked.world.getGroundY = () => BASE; soaked.fire.random = () => 0;
    plant(soaked.world, 'baobab', 0, 0);
    check(!(soaked.fire.lightning(0.5, 0.5)?.target === 'tree' && soaked.fire.trees.size > 0), 'Baobab zostaje odporny');
}
{
    // 13. Drugi pożar przed wiosną nie kasuje liści z pierwszego.
    const game = full(), fire = game.fire;
    const burn = (lost) => ({ x: 5, y: BASE, z: 5, species: 'oak', lost });
    const leaf = getBlockId('oak_leaves');
    fire.scar(burn([5, BASE + 6, 5, leaf, 6, BASE + 6, 5, leaf]));
    fire.scar(burn([6, BASE + 6, 5, leaf, 5, BASE + 7, 5, leaf, 4, BASE + 7, 5, leaf]));
    equal([fire.scars.length, fire.scars[0].leaves.reduce((sum, [, cells]) => sum + cells.length, 0)], [1, 4], 'Dwa pożary: jedna blizna, cztery różne liście');
    // 12. Ścięte drzewo: blizna znika - nic nie odrośnie nad pniakiem.
    fire.scar({ x: 30, y: BASE, z: 30, species: 'oak', lost: [30, BASE + 6, 30, leaf] });
    const version = fire.settingsVersion;
    equal([fire.treeFelled([{ x: 5, y: BASE + 1, z: 5 }, { x: 5, y: BASE, z: 5 }]), fire.scars.length, fire.scars[0].x], [1, 1, 30], 'Ścięcie usuwa bliznę tego drzewa, innych nie');
    check(fire.settingsVersion > version && fire.treeFelled([{ x: 99, y: BASE, z: 99 }]) === 0 && fire.treeFelled([]) === 0, 'Zapis świata wie o zmianie; obce drzewo nic nie rusza');
    check(read('src/game/Felling.js').includes('game.wildfire?.treeFelled([...scan.cut, ...scan.stump])'), 'Ścinanie woła pożar');
}
{
    // 14. Drzewo trafione piorunem w deszczu: ochrona jest w zapisie.
    const game = full({ turf: () => 'dirt' });
    game.world.getGroundY = () => BASE; game.fire.random = () => 0;
    plant(game.world, 'spruce', 3, 2);
    game.rainNow = 0.8; game.rainAt = () => 0.8;
    check(game.fire.lightning(0.5, 0.5).tree.grace === F.LIGHTNING_GRACE, 'Trafione w deszczu');
    for (let t = 0; t < 2; t += 0.25) game.fire.step(0.25);
    const saved = JSON.parse(JSON.stringify(game.fire.getState()));
    const entry = saved.away.find((item) => item.t === 'tree');
    check(entry.grace >= F.LIGHTNING_GRACE - 3 && entry.grace <= F.LIGHTNING_GRACE, `Zapis pamięta resztę ochrony (${entry.grace} s)`);
    equal([W.restoreAway([{ ...entry, grace: 999 }])[0].grace, W.restoreAway([{ ...entry, grace: -4 }])[0].grace, W.restoreAway([{ t: 'grass', x: 0, y: 5, z: 0, grace: 9 }])[0].grace],
        [F.LIGHTNING_GRACE, undefined, undefined], 'Zapis: ochrona tylko dla drzewa i w granicach');
    game.fire.putOutAll();
    game.fire.burnt.clear();
    game.fire.away = W.restoreAway(saved.away);
    game.fire.resumeAway();
    check(game.fire.trees.size === 1 && [...game.fire.trees.values()][0].grace > 0, 'Po wczytaniu drzewo płonie dalej mimo deszczu');
    for (let t = 0; t < 10; t += 0.25) game.fire.step(0.25);
    check(game.fire.trees.size === 1, 'Deszcz nie gasi go od razu po wczytaniu');
    for (let t = 0; t < F.LIGHTNING_GRACE; t += 0.25) game.fire.step(0.25);
    check(game.fire.trees.size === 0, 'Po czasie ochrony deszcz gasi');
}
{
    // 16. Ciepło pożaru: nie grzeje głęboko pod drzewem.
    const game = full();
    game.fire.flames.set('0,120,0', { key: '0,120,0', x: 0, y: 120, z: 0, radius: 3, height: 10, left: 30 });
    equal([game.fire.heatAt(0.5, 120, 0.5), game.fire.heatAt(0.5, 125, 0.5), game.fire.heatAt(0.5, 0, 0.5), game.fire.heatAt(0.5, 151, 0.5)], [14, 14, 0, 0], 'Grzeje przy płomieniu, nie 120 bloków niżej ani wysoko nad nim');
    check(game.fire.heatAt(0.5, 116, 0.5) > 0 && game.fire.heatAt(0.5, 116, 0.5) < 14, 'Tuż pod płomieniem - słabiej');
}
{
    // 01. Płomień trawy ma u wszystkich ten sam klucz - dociera do gości i znika.
    const game = full({ climate: { humidity: -0.4, warmth: 0.5 } });
    game.fire.random = () => 0;
    check(game.fire.igniteGrass(1, GROUND, 1, 'player').ok, 'Trawa płonie');
    const [key, flame] = [...game.fire.flames.entries()][0];
    check(key.startsWith('g:') && flame.key === key && W.flameKey(flame) === key, `Płomień trawy niesie swój klucz (${key})`);
    equal(W.restoreFlames(JSON.parse(JSON.stringify(flame))), flame, 'Klucz przechodzi przez sieć');
    equal([W.restoreFlames({ x: 1, y: 2, z: 3, key: 'g:1,2' }).key, W.restoreFlames({ x: 1, y: 2, z: 3, key: 'zły klucz<script>' }).key, W.restoreFlames({ x: 1, y: 2, z: 3, key: '4,5,6' }).key],
        ['g:1,2', '1,2,3', '4,5,6'], 'Klucz: tylko poprawny kształt');
    const { StateSync, entryKey } = await import('../src/net/StateSync.js');
    const side = (wildfire) => ({ chests: { chests: new Map(), changed() {} }, carpenterTables: { tables: new Map(), version: 0 }, campfires: { fires: new Map(), version: 0 },
        drops: { drops: new Map(), changed() {} }, wildfire });
    const guestFire = new W.Wildfire({ net: { isClient: true }, world: game.world, time: game.time });
    const wire = [];
    const host = new StateSync(side(game.fire), (name, k, value) => wire.push([name, k, value && JSON.parse(JSON.stringify(value))]));
    const guest = new StateSync(side(guestFire), () => {});
    const deliver = () => { for (const [name, k, value] of wire.splice(0)) guest.apply(name, k, value); };
    for (let t = 0; t < 1; t += 0.1) host.update(0.1);
    deliver();
    equal([guestFire.flames.size, [...guestFire.flames.keys()][0]], [1, key], 'Gość obecny przy zapłonie widzi płomień trawy');
    check(guestFire.heatAt(flame.x + 0.5, flame.y, flame.z + 0.5) > 0, 'i czuje jego ciepło');
    // Gość dołączający w trakcie dostaje go pod tym samym kluczem.
    const late = new W.Wildfire({ net: { isClient: true }, world: game.world, time: game.time }), lateSync = new StateSync(side(late), () => {});
    for (const value of host.snapshot('wildfire')) lateSync.apply('wildfire', entryKey(host.systems.wildfire, value), JSON.parse(JSON.stringify(value)));
    equal([...late.flames.keys()], [key], 'Dołączający w trakcie pożaru: ten sam klucz');
    game.fire.putOutAll();
    for (let t = 0; t < 3; t += 0.1) host.update(0.1);
    for (const [name, k, value] of wire.splice(0)) { guest.apply(name, k, value); lateSync.apply(name, k, value); }
    equal([guestFire.flames.size, late.flames.size, late.heatAt(flame.x + 0.5, flame.y, flame.z + 0.5)], [0, 0, 0], 'Po ugaszeniu płomień i ciepło znikają u obu gości');
}

console.log(`OK: pożar - ogień z natury - ${checks} sprawdzeń (piorun, iskry z ogniska, bezpieczne miejsca, meteoryt, nowy świat i menu, komenda, osiągnięcia, poradnik).`);
