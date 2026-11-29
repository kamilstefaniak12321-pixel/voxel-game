// ------------------------------------------------------------
// METAL METEORYTOWY (1.51.0, docs/metal.md)
//
// - zasady (items/metal.js): ile węgla z polana, liczby, przedmioty,
// - mielerz w prawdziwych Woodpiles: okrycie, podpalanie starterem,
//   tlenie, odkryty mielerz, węgiel, zapis, sen,
// - dymarka (Bloomeries): wsad, rozpalanie, wytop, kęs, rozbicie, zapis,
// - narzędzia: twardość, brak zużycia, potrójny cios, olbrzymy,
// - przepisy, bloki, osiągnięcia, komenda, poradnik, podpięcie w grze.
//
// Uruchomienie: node tools/sprawdz_metalu.mjs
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
                export const blockAtlasTexture=null,atlasAverageTexture=null,getTileMask=()=>null;
                export const atlasReady=Promise.resolve({tileSize:16,mipmaps:false}),atlasAveragesReady=Promise.resolve();
                export const getTileColors=()=>[],getAtlasAverage=()=>null;
                export const getAtlasUV=()=>({uMin:0,uMax:1,vMin:0,vMax:1});
                export const ATLAS_COLUMNS=16,ATLAS_ROWS=16,ATLAS_TILES={water:{x:0,y:0}};`
        };
        if (url.endsWith('/src/rendering/CampfireRenderer.js')) return {
            format: 'module', shortCircuit: true,
            source: 'export class CampfireRenderer { constructor() {} update() {} dispose() {} }'
        };
        // Stos bez rysowania (obraz sprawdzamy osobno, na samej geometrii).
        if (url.endsWith('/src/rendering/WoodpileRenderer.js') && !url.includes('?real')) return {
            format: 'module', shortCircuit: true,
            source: 'export class WoodpileRenderer { constructor() { this.updates = 0; } update() { this.updates++; } updateBounce() {} dispose() {} }'
        };
        if (url.endsWith('/src/rendering/ModelMaterial.js')) return {
            format: 'module', shortCircuit: true, source: 'export const createModelMaterial = (options) => ({ options, dispose() {} });'
        };
        if (url.endsWith('.js') && url.includes('/assets/models/')) return next(url, { ...context, format: 'module' });
        return next(url, context);
    }
});

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const M = await import('../src/items/metal.js');
const { WOODPILE, newWoodpile, restoreWoodpile, addLogs, woodpileDrops, pileSign } = await import('../src/game/WoodpileState.js');
const { Woodpiles, kilnCover, kilnProblem } = await import('../src/game/Woodpiles.js');
const { Bloomeries, isBloomery } = await import('../src/game/Bloomeries.js');
const B = await import('../src/game/BloomeryState.js');
const { Inventory } = await import('../src/game/Inventory.js');
const { makeItem } = await import('../src/items/freshness.js');
const { getBlockId, getBlockDefinition, getBlockTypeById, isSolidId } = await import('../src/blocks/BlockRegistry.js');
const { itemExists, getTool, getItemLabel } = await import('../src/items/ItemRegistry.js');
const T = await import('../src/items/toolWear.js');
const { ToolWear } = await import('../src/game/ToolWear.js');
const { stoneToolInfo } = await import('../src/items/stoneTools.js');
const { findRecipe, recipesFor } = await import('../src/crafting/Crafting.js');
const { ACHIEVEMENTS } = await import('../src/achievements/list.js');
const { GUIDE } = await import('../src/ui/guide.js');
const { WORLD_COMMANDS } = await import('../src/commands/worldCommands.js');
const { pileGeometry } = await import('../src/rendering/WoodpileRenderer.js?real');

let checks = 0;
const check = (value, message) => { assert.ok(value, message); checks++; };
const equal = (actual, expected, message) => { assert.deepEqual(actual, expected, message); checks++; };

// ------------------------------------------------------------
// 1. Zasady.
// ------------------------------------------------------------
equal([M.METAL_HARDNESS, M.METAL_CHOP_POWER, M.GIANT_WIDTH, M.KILN_MIN_LOGS, M.KILN_SECONDS, M.KILN_SIDES, M.BLOOM_COAL, M.BLOOM_SECONDS, M.LIGHT_SECONDS],
    [20, 3, 3, 8, 240, 3, 8, 180, 3], 'Liczby z opisu');
check(M.coalPerLog('oak') > M.coalPerLog('birch') && M.coalPerLog('birch') > M.coalPerLog('linden'), 'Twarde drewno daje więcej węgla');
check(M.coalPerLog('mangrove') > M.coalPerLog('olive') && M.coalPerLog('mangrove') <= 1, 'Namorzyn - najlepszy na węgiel');
check(Math.abs(M.coalPerLog('oak', 1) - M.coalPerLog('oak') / 2) < 1e-9 && M.coalPerLog('oak', 0.5) < M.coalPerLog('oak'), 'Mokre polano daje mniej - całkiem mokre połowę');
const oak = (count, wet) => Array.from({ length: count }, () => (wet ? { wood: 'oak', wet } : { wood: 'oak' }));
equal([M.coalYield(oak(16)), M.coalYield(oak(8)), M.coalYield(oak(16), 0.25), M.coalYield(oak(16), 0.6), M.coalYield([])], [11, 5, 8, 0, 0], 'Ile węgla ze stosu; odkryty daje mniej albo nic');
check(M.coalYield(oak(1)) === 1 && M.coalYield(oak(16, 1)) < M.coalYield(oak(16)), 'Co najmniej jeden kawałek; mokry stos - mniej');
for (const type of [M.INGOT, ...M.METAL_TOOL_KINDS.map(M.metalToolType)]) check(itemExists(type) && getItemLabel(type).length > 3, `Przedmiot ${type}`);
equal(M.METAL_TOOL_KINDS.map((tool) => getTool(M.metalToolType(tool))), ['axe', 'pickaxe', 'shovel', 'knife'], 'Narzędzia z metalu działają jak swoje kamienne');
equal(stoneToolInfo('axe_meteoric'), { tool: 'axe', stone: 'meteoric' }, 'Siekiera z metalu jest narzędziem');
check(M.isMetalTool('axe_meteoric') && !M.isMetalTool('axe_granite') && !M.isMetalTool(M.INGOT) && M.chopPower('axe_meteoric') === 3 && M.chopPower('axe') === 1, 'Potrójny cios tylko metalem');

// ------------------------------------------------------------
// 2. Narzędzia: twardość, zużycie, olbrzymy.
// ------------------------------------------------------------
equal([T.toolHardness('axe_meteoric'), T.toolHardness('pickaxe_meteoric'), T.toolHardness('axe_granite')], [20, 20, 7], 'Twardość metalu 20');
check(T.canCut('axe_meteoric', 10) && T.wearPerChop(20, 10) === 0 && T.chopsUntilBroken(20, 10) === Infinity, 'Metal bierze każde drewno i się nie zużywa');
check(T.canCutWidth('axe_meteoric', 4) && !T.canCutWidth('axe_granite', 3) && T.canCutWidth('axe_granite', 2) && T.canCutWidth(null, 4), 'Olbrzymy: tylko metal');
check(T.rockWord('axe_meteoric') === 'metalu meteorytowego' && T.wearNotes('axe_meteoric').join(' ').includes('Nie zużywa się') && T.wearBar({ type: 'axe_meteoric', count: 1 }) === null, 'Opis w ekwipunku');
{
    let selected = 'axe_granite';
    const game = { mode: 'adventure', get selectedBlock() { return selected; } };
    const wear = new ToolWear(game);
    const refused = wear.cutCheck('sequoia', 3);
    check(refused.includes('olbrzym') && refused.includes('metalu meteorytowego') && refused.includes('granitu'), `Granit na sekwoję 3 × 3: ${refused}`);
    check(wear.cutCheck('sequoia', 2) === null && wear.cutCheck('spruce', 1) === null, 'Młoda sekwoja (2 × 2) - jak dotąd');
    selected = 'axe_meteoric';
    check(wear.cutCheck('sequoia', 4) === null && wear.cutCheck('olive', 1) === null && wear.forChop('olive') === 0, 'Metal: olbrzym i oliwka, bez zużycia');
    game.mode = 'creative'; selected = 'axe_granite';
    check(wear.cutCheck('sequoia', 3) === null, 'Tryb twórczy bez zmian');
    const felling = read('src/game/Felling.js');
    check(felling.includes('cutCheck(scan.species, scan.trunk ? scan.width : 1)') && felling.includes('chopPower(game.selectedBlock)') && felling.includes('metal: fall.metal === true'), 'Ścinanie: grubość pnia, potrójny cios, zdarzenie');
    check(read('src/game/GameInteraction.js').includes('METAL_DIG_SPEED : 1'), 'Kopanie metalem szybsze');
}

// ------------------------------------------------------------
// 3. Mielerz.
// ------------------------------------------------------------
const grass = getBlockId('grass'), dirt = getBlockId('dirt'), pileId = getBlockId(WOODPILE);
const setup = (items = [], { mode = 'adventure' } = {}) => {
    const notices = [], achieved = [], smoke = [];
    const blocks = new Map();
    const inventory = Inventory.load({}, mode);
    for (let i = 0; i < inventory.slots.length; i++) inventory.set(i, null);
    items.forEach((item, i) => inventory.set(i, item));
    inventory.selected = 0;
    const world = { getChunk: () => ({}), toChunkCoord: (v) => Math.floor(v / 16),
        getBlockId: (x, y, z) => blocks.get(`${x},${y},${z}`) ?? (y < 60 ? grass : 0),
        setBlock: (x, y, z, type) => { blocks.set(`${x},${y},${z}`, getBlockId(type)); return true; },
        getLight: () => ({ sky: 15 }) };
    const game = { mode, inventory, world, onNotice: (text) => notices.push(text), achieve: (name, data) => achieved.push([name, data]),
        playBlockSound: () => {}, sounds: { play: () => {} }, player: { pos: { x: 0.5, y: 60, z: 3.5 }, yaw: 0, crouching: false },
        campfires: { renderer: { emit: (...args) => smoke.push(args) } }, currentHit: null,
        get selectedBlock() { return inventory.selectedItem?.type ?? null; } };
    return { game, world, blocks, inventory, notices, achieved, smoke, events: (name) => achieved.filter(([n]) => n === name).map(([, data]) => data) };
};
const cover = (blocks, sides = 3, top = true, type = dirt) => {
    if (top) blocks.set('0,61,0', type);
    [[1, 0], [-1, 0], [0, -1], [0, 1]].slice(0, sides).forEach(([dx, dz]) => blocks.set(`${dx},60,${dz}`, type));
};
const kiln = (logs = 16, wood = 'oak', items = [makeItem('fire_starter', 1)], options) => {
    const t = setup(items, options);
    t.piles = new Woodpiles(t.game, []);
    t.pile = newWoodpile(0, 60, 0);
    addLogs(t.pile, wood, logs);
    t.piles.piles.set('0,60,0', t.pile);
    t.blocks.set('0,60,0', pileId);
    t.hit = { hit: true, block: { x: 0, y: 60, z: 0, type: WOODPILE }, normal: { x: 0, y: 0, z: 1 } };
    t.hold = (seconds, step = 0.25) => { t.game.currentHit = t.hit; for (let s = 0; s < seconds - 1e-9; s += step) t.piles.update(step, true); };
    t.wait = (seconds, step = 1) => { t.game.currentHit = null; for (let s = 0; s < seconds - 1e-9; s += step) t.piles.update(step, false); };
    return t;
};
// Okrycie.
{
    const t = kiln();
    equal(kilnCover(t.world, t.pile), { top: false, sides: 0, ok: false }, 'Goły stos');
    check(kilnProblem(t.world, t.pile).includes('okryć'), 'Bez okrycia się nie da');
    cover(t.blocks, 2);
    check(/z trzech boków \(jest 2\)/.test(kilnProblem(t.world, t.pile)), 'Dwa boki to za mało');
    cover(t.blocks, 3);
    equal([kilnCover(t.world, t.pile), kilnProblem(t.world, t.pile)], [{ top: true, sides: 3, ok: true }, null], 'Góra i trzy boki: można');
    for (const type of ['oak_planks', 'oak_log', 'oak_leaves']) {
        const wood = kiln(); cover(wood.blocks, 3, true, getBlockId(type));
        check(!kilnCover(wood.world, wood.pile).ok, `Okrycie z ${type} się nie liczy`);
    }
    for (const type of ['sand', 'stone', 'clay']) {
        const other = kiln(); cover(other.blocks, 4, true, getBlockId(type));
        check(kilnCover(other.world, other.pile).ok, `Okrycie: ${type}`);
    }
    const small = kiln(7); cover(small.blocks);
    check(/co najmniej 8 polan/.test(kilnProblem(small.world, small.pile)), 'Mniej niż 8 polan - za mało');
}
// Podpalanie starterem i tlenie.
{
    const t = kiln(16, 'oak', [makeItem('fire_starter', 1), null, makeItem('oak_firewood', 4), makeItem('stone', 1)]);
    t.hold(1);
    check(/okryć/.test(t.notices.at(-1)) && !t.pile.kiln, 'Starter na gołym stosie: gra mówi, czego brakuje');
    const told = t.notices.length;
    t.hold(4);
    check(t.notices.length === told && !t.pile.kiln, 'Dalsze trzymanie nic nie robi (jeden napis)');
    cover(t.blocks);
    t.game.currentHit = null; t.piles.update(0.1, false);
    t.hold(2.5);
    check(!t.pile.kiln && /Podpalanie mielerza: \d+%/.test(t.notices.at(-1)), 'Trzymanie: postęp');
    t.hold(1);
    check(t.pile.kiln && t.pile.kiln.time < 1 && /Mielerz się tli - za 4 minuty/.test(t.notices.at(-1)) && t.events('kilnLit')[0].logs === 16, 'Po 3 sekundach mielerz się tli');
    check(pileSign(t.pile).endsWith(':kiln0'), 'Podpis stosu mówi o tleniu i postępie (obraz, sieć)');
    // Tlącego się nie rusza.
    t.inventory.selected = 1;
    check(t.piles.interact(t.hit, null) === true && t.pile.logs.length === 16 && /Mielerz tli się: 0%, jeszcze ok. 4 min - nie odkrywaj/.test(t.notices.at(-1)), `Pusta ręka: opis, polana zostają (${t.notices.at(-1)})`);
    t.inventory.selected = 2;
    check(t.piles.interact(t.hit, 'oak_firewood') === true && t.pile.logs.length === 16 && t.inventory.count('oak_firewood') === 4, 'Nie dołoży się polan');
    equal(woodpileDrops(t.pile), [{ type: 'oak_firewood', count: 16 }], 'Rozbity tlący się stos oddaje polana');
    t.wait(120);
    check(t.pile.kiln && Math.abs(t.pile.kiln.time - 120) < 1.5 && t.pile.kiln.open === 0 && t.smoke.length > 20, 'Po 2 minutach: połowa, dymi');
    t.wait(125);
    check(!t.pile.kiln && t.pile.coal === 11 && t.pile.logs.length === 0, 'Po 4 minutach: 11 kawałków węgla z 16 polan dębu');
    check(/Mielerz się wypalił: 11 kawałków węgla drzewnego z 16 polan$/.test(t.notices.at(-1)), `Napis (${t.notices.at(-1)})`);
    equal(t.events('charcoalKiln')[0], { coal: 11, logs: 16, wood: 'oak', ruined: false, open: 0 }, 'Zdarzenie');
    equal([woodpileDrops(t.pile), pileSign(t.pile)], [[{ type: 'charcoal', count: 11 }], 'z::coal11'], 'Rozbity stos oddaje węgiel; podpis');
    check(pileGeometry(t.pile).getAttribute('position').count > 0 && pileGeometry(t.pile).getAttribute('position').count === pileGeometry({ ...newWoodpile(0, 60, 0), logs: oak(11) }).getAttribute('position').count, 'Obraz: 11 kawałków węgla');
    // Węgiel: nie dołoży się polan, pustą ręką - jeden, kucając - reszta.
    t.inventory.selected = 2;
    check(t.piles.interact(t.hit, 'oak_firewood') === true && t.inventory.count('oak_firewood') === 4 && /Mielerz wypalony: 11/.test(t.notices.at(-1)), 'Najpierw trzeba zabrać węgiel');
    t.inventory.selected = 1;
    check(t.piles.interact(t.hit, null) && t.pile.coal === 10 && t.inventory.count('charcoal') === 1, 'Pusta ręka: jeden kawałek');
    check(t.piles.interact(t.hit, null, true) && t.pile.coal === undefined && t.inventory.count('charcoal') === 11, 'Kucając: reszta');
    t.inventory.selected = 2;
    check(t.piles.interact(t.hit, 'oak_firewood') && t.pile.logs.length === 1, 'Pusty stos przyjmuje znów polana');
}
// Odkryty mielerz.
{
    const t = kiln(); cover(t.blocks);
    check(t.piles.lightKiln(t.pile) === null, 'Zapalony');
    t.wait(60);
    t.blocks.delete('0,61,0');
    t.wait(60);
    check(Math.abs(t.pile.kiln.open - 60) < 1.5 && /ODKRYTY/.test(t.piles.description(t.pile)), 'Odkryty: czas leci na straty, opis ostrzega');
    t.blocks.set('0,61,0', dirt);
    t.wait(125);
    check(t.pile.coal === 8 && /stał odkryty - część spłonęła/.test(t.notices.at(-1)), `Ćwierć czasu odkryty: 8 zamiast 11 (${t.pile.coal})`);
    const lost = kiln(); cover(lost.blocks);
    lost.piles.lightKiln(lost.pile);
    lost.blocks.delete('0,61,0');
    lost.wait(125);
    check(!lost.pile.kiln && lost.pile.coal === undefined && lost.pile.logs.length === 0 && /spłonęło na popiół/.test(lost.notices.at(-1)), 'Odkryty ponad połowę czasu: nic nie zostaje');
    check(lost.events('charcoalKiln')[0].ruined === true && lost.events('charcoalKiln')[0].coal === 0, 'Zdarzenie: zmarnowany');
}
// Gatunek, wilgotność, sen, zapis, gość, niewczytany teren.
{
    const mangrove = kiln(16, 'mangrove'); cover(mangrove.blocks); mangrove.piles.lightKiln(mangrove.pile);
    mangrove.piles.advance(M.KILN_SECONDS);
    check(mangrove.pile.coal === 14, `Namorzyn: 14 z 16 (${mangrove.pile.coal}); sen liczy się jak czas`);
    const wet = kiln(0); addLogs(wet.pile, 'oak', 16, 1); cover(wet.blocks); wet.piles.lightKiln(wet.pile);
    wet.piles.advance(M.KILN_SECONDS);
    check(wet.pile.coal === 5, `Mokry dąb: 5 z 16 (${wet.pile.coal})`);
    const saved = kiln(); cover(saved.blocks); saved.piles.lightKiln(saved.pile); saved.wait(30);
    const state = JSON.parse(JSON.stringify(saved.piles.getState()));
    check(state[0].kiln.time > 29 && restoreWoodpile(state[0]).kiln.time === state[0].kiln.time && restoreWoodpile(state[0]).logs.length === 16, 'Tlący się mielerz jest w zapisie');
    equal([restoreWoodpile({ x: 0, y: 60, z: 0, coal: 7 }).coal, restoreWoodpile({ x: 0, y: 60, z: 0, coal: 99 }).coal, restoreWoodpile({ x: 0, y: 60, z: 0, coal: -3 }).coal,
        restoreWoodpile({ x: 0, y: 60, z: 0, coal: 5, logs: [{ wood: 'oak' }] }).coal, restoreWoodpile({ x: 0, y: 60, z: 0, kiln: { time: 5 } }).kiln], [7, 16, undefined, undefined, undefined], 'Zapis: tylko poprawne wartości');
    const guest = kiln(); cover(guest.blocks); guest.game.net = { isClient: true };
    guest.hold(1);
    check(/tylko gospodarz/.test(guest.notices.at(-1)) && !guest.pile.kiln, 'Gość nie podpala mielerza');
    guest.pile.kiln = { time: 0, open: 0 };
    guest.wait(30);
    check(guest.pile.kiln.time === 0 && guest.smoke.length > 0, 'U gościa czas stoi (liczy gospodarz), dym jest');
    const away = kiln(); cover(away.blocks); away.piles.lightKiln(away.pile);
    away.world.getChunk = () => null;
    away.wait(60);
    check(away.pile.kiln.time === 0, 'W niewczytanym terenie mielerz czeka');
    const forced = kiln(3);
    check(forced.piles.lightKiln(forced.pile, true) === null && forced.pile.kiln, 'Komenda zapala bez okrycia');
}

// ------------------------------------------------------------
// 4. Dymarka.
// ------------------------------------------------------------
const idle = getBlockId(M.BLOOMERY), lit = getBlockId(M.BLOOMERY_LIT);
const smelter = (items, options) => {
    const t = setup(items, options);
    t.bloomeries = new Bloomeries(t.game, []);
    t.blocks.set('0,60,0', idle);
    t.hit = () => ({ hit: true, block: { x: 0, y: 60, z: 0, type: getBlockTypeById(t.blocks.get('0,60,0')) }, normal: { x: 0, y: 0, z: 1 } });
    t.click = (slot, crouching = false) => { t.inventory.selected = slot; return t.bloomeries.interact(t.hit(), t.game.selectedBlock, crouching); };
    t.hold = (seconds, slot, step = 0.25) => { t.inventory.selected = slot; t.game.currentHit = t.hit(); for (let s = 0; s < seconds - 1e-9; s += step) t.bloomeries.update(step, true); };
    t.wait = (seconds, step = 1) => { t.game.currentHit = null; for (let s = 0; s < seconds - 1e-9; s += step) t.bloomeries.update(step, false); };
    t.bloomery = () => t.bloomeries.get({ x: 0, y: 60, z: 0 });
    return t;
};
{
    equal([M.BLOOMERY_ID, M.BLOOMERY_LIT_ID, idle, lit], [16307, 16308, 16307, 16308], 'Numery bloków');
    const cold = getBlockDefinition(M.BLOOMERY), hot = getBlockDefinition(M.BLOOMERY_LIT);
    check(isSolidId(idle) && cold.label === 'Dymarka' && !cold.light && hot.light === 12 && hot.drops === M.BLOOMERY && hot.inventory === false && hot.creative === false, 'Bloki: zimna i płonąca (świeci, nie ma jej w ekwipunku)');
    check(isBloomery(M.BLOOMERY) && isBloomery(M.BLOOMERY_LIT) && !isBloomery('clay_bricks'), 'Rozpoznanie bloku');

    const t = smelter([makeItem('charcoal', 12), makeItem('meteorite', 2), null, makeItem('fire_starter', 1), makeItem('oak_firewood', 3), makeItem('stone', 2)]);
    check(t.click(2) && /Pusta dymarka/.test(t.notices.at(-1)), 'Pusta ręka na pustej dymarce: podpowiedź');
    check(t.click(4) && /Drewno nie da 1200°/.test(t.notices.at(-1)) && t.inventory.count('oak_firewood') === 3, 'Drewno nie wejdzie');
    check(t.click(5) && /Dymarka: węgiel drzewny 0\/8, meteoryt brak/.test(t.notices.at(-1)) && t.click(5, true) === false, 'Kamień: opis; kucając - blok staje obok');
    t.hold(1, 3);
    check(/włóż meteoryt/.test(t.notices.at(-1)) && t.bloomery().phase === 'idle', 'Starter na pustej: czego brakuje');
    check(t.click(1) && t.bloomery().ore && t.inventory.count('meteorite') === 1, 'Meteoryt włożony');
    check(t.click(1) && t.inventory.count('meteorite') === 1 && /już leży meteoryt/.test(t.notices.at(-1)), 'Drugi nie wejdzie');
    check(t.click(0) && t.bloomery().coal === 1 && t.inventory.count('charcoal') === 11, 'Węgiel po kawałku');
    t.game.currentHit = null; t.bloomeries.update(0.1, false);
    t.hold(1, 3);
    check(/trzeba 8 kawałków węgla drzewnego \(jest 1\)/.test(t.notices.at(-1)), 'Za mało węgla');
    check(t.click(0, true) && t.bloomery().coal === 8 && t.inventory.count('charcoal') === 4, 'Kucając: tyle, ile trzeba');
    check(t.click(0) && t.inventory.count('charcoal') === 4 && /Węgla jest dość/.test(t.notices.at(-1)), 'Więcej nie wejdzie');
    check(/rozpal starterem ognia/.test(t.bloomeries.description(t.bloomery())), 'Opis: gotowa do rozpalenia');
    equal(t.bloomeries.drops({ x: 0, y: 60, z: 0 }), [{ type: 'bloomery', count: 1 }, { type: 'charcoal', count: 8 }, { type: 'meteorite', count: 1 }], 'Rozbita oddaje siebie i wsad');
    // Rozpalanie.
    t.game.currentHit = null; t.bloomeries.update(0.1, false);
    t.hold(2.5, 3);
    check(t.bloomery().phase === 'idle' && /Rozpalanie dymarki: \d+%/.test(t.notices.at(-1)), 'Trzymanie: postęp');
    t.hold(1, 3);
    check(t.bloomery().phase === 'burning' && t.blocks.get('0,60,0') === lit && /Dymarka płonie - 1200°/.test(t.notices.at(-1)) && t.events('bloomeryLit').length === 1, 'Płonie: blok świeci');
    check(t.click(2) && t.bloomery().ore && /Dymarka płonie \(1200°\): wytop \d+%/.test(t.notices.at(-1)), 'Z płonącej nic się nie wyjmie');
    equal(t.bloomeries.drops({ x: 0, y: 60, z: 0 }), [{ type: 'bloomery', count: 1 }, { type: 'meteorite', count: 1 }], 'Rozbita płonąca: sam meteoryt');
    t.wait(90);
    check(t.bloomery().phase === 'burning' && t.smoke.length > 60 && t.smoke.some((args) => args[1] === true), 'Po 1,5 minuty dalej płonie; dym i iskry');
    t.wait(95);
    check(t.bloomery().phase === 'done' && t.blocks.get('0,60,0') === idle && t.events('metalSmelted').length === 1, 'Po 3 minutach: wytop skończony, blok zgasł');
    equal(t.bloomeries.drops({ x: 0, y: 60, z: 0 }), [{ type: 'bloomery', count: 1 }, { type: 'meteoric_iron', count: 1 }], 'Rozbita po wytopie: kęs');
    check(t.click(0) && t.bloomery().coal === 0 && /kęs metalu/.test(t.notices.at(-1)), 'Przed wyjęciem kęsa nic się nie włoży');
    check(t.click(2) && t.inventory.count('meteoric_iron') === 1 && t.bloomery().phase === 'idle' && t.events('ingotTaken').length === 1, 'Pusta ręka wyjmuje kęs');
    check(t.click(1) && t.bloomery().ore && t.inventory.count('meteorite') === 0, 'Dymarka przyjmuje następny meteoryt');
    check(t.click(8) && !t.bloomery().ore && t.inventory.count('meteorite') === 1, 'Pustą ręką wsad da się wyjąć');
}
{
    // Zapis, sen, gość, zniknięcie bloku, komenda.
    const t = smelter([]);
    const one = t.bloomeries.at({ x: 0, y: 60, z: 0 });
    check(t.bloomeries.light(one, true) === null && one.phase === 'burning' && one.coal === 8 && one.ore, 'Komenda: wsad dokłada się sam');
    t.wait(40);
    const state = JSON.parse(JSON.stringify(t.bloomeries.getState()));
    const back = B.restoreBloomery(state[0]);
    check(back.phase === 'burning' && Math.abs(back.time - 40) < 1.5, 'Płonąca dymarka jest w zapisie');
    equal([B.restoreBloomery({ x: 0, y: 60, z: 0, phase: 'burning', coal: 3, ore: true }).phase, B.restoreBloomery({ x: 0, y: 60, z: 0, coal: 99 }).coal,
        B.restoreBloomery({ x: 0, y: 60, z: 0, phase: 'done', coal: 5, ore: true }), B.restoreBloomery({ x: 0.5, y: 60, z: 0 })],
        ['idle', 8, { x: 0, y: 60, z: 0, coal: 0, ore: false, phase: 'done', time: 0 }, null], 'Zapis: tylko poprawne wartości');
    t.bloomeries.advance(200);
    check(one.phase === 'done', 'Sen: wytop kończy się w nocy');
    check(B.bloomerySign(one) === '0:0:done' && B.bloomerySign({ coal: 3, ore: true, phase: 'idle' }) === '3:1:idle', 'Podpis dla gry ze znajomymi');
    t.blocks.delete('0,60,0');
    t.bloomeries.update(0.1, false);
    check(t.bloomeries.bloomeries.size === 0, 'Bez bloku wpis znika');
    const guest = smelter([makeItem('fire_starter', 1)]);
    guest.game.net = { isClient: true };
    Object.assign(guest.bloomeries.at({ x: 0, y: 60, z: 0 }), { ore: true, coal: 8 });
    guest.hold(1, 0);
    check(/tylko gospodarz/.test(guest.notices.at(-1)) && guest.bloomery().phase === 'idle', 'Gość nie rozpala dymarki');
    const creative = smelter([makeItem('charcoal', 1), makeItem('meteorite', 1)], { mode: 'creative' });
    check(creative.click(0, true) && creative.bloomery().coal === 8 && creative.inventory.count('charcoal') === 1 && creative.click(1) && creative.inventory.count('meteorite') === 1, 'Tryb twórczy: wsad nie ubywa z ręki');
}

// ------------------------------------------------------------
// 5. Przepisy.
// ------------------------------------------------------------
{
    const grid = (...cells) => cells.map((type) => (type ? { type, count: 1 } : null));
    const result = (...cells) => findRecipe(grid(...cells))?.result?.[0] ?? null;
    const { dryBrick, CLAY_TYPES } = await import('../src/items/clay.js');
    for (const clay of CLAY_TYPES) check(result(clay, clay, dryBrick(clay), dryBrick(clay)) === 'bloomery' && result(dryBrick(clay), clay, clay, dryBrick(clay)) === 'bloomery', `Dymarka: 2 × ${clay} i 2 suche cegły`);
    equal(recipesFor('bloomery').map((recipe) => recipe.ingredients.length), [4, 4, 4], 'Dymarka z każdej z trzech glin');
    equal([result('meteoric_iron', 'stick', null, 'stick'), result('meteoric_iron', 'stick', 'stick', 'stick'), result('meteoric_iron', null, 'stick', null), result(null, 'meteoric_iron', 'stick', null)],
        ['axe_meteoric', 'pickaxe_meteoric', 'shovel_meteoric', 'knife_meteoric'], 'Cztery narzędzia z kęsa i patyków');
    check(result('clay', 'clay', 'clay', 'clay') !== 'bloomery' && result('stone', 'stone', 'stone', 'stick') === 'axe', 'Stare przepisy bez zmian');
    check(recipesFor('axe_meteoric').length === 1 && recipesFor('axe_meteoric')[0].id === 'axe_meteoric', 'Przepis siekiery z metalu to nie przepis kamiennej');
}

// ------------------------------------------------------------
// 6. Komenda, osiągnięcia, poradnik, podpięcie, opisy.
// ------------------------------------------------------------
{
    const metal = WORLD_COMMANDS.find((command) => command.name === 'metal');
    check(metal && ['daj', 'kes', 'narzedzia', 'mielerz', 'wytop'].every((word) => metal.usage.includes(`/metal ${word}`)), 'Komenda /metal');
    const t = kiln(10, 'birch', []);
    t.game.woodpiles = t.piles;
    t.game.bloomeries = new Bloomeries(t.game, []);
    const run = (...args) => metal.run(args, { game: t.game });
    t.game.currentHit = null;
    check(run().includes('twardość 20') && run().includes('Wyceluj w stos drewna albo dymarkę'), '/metal: zasady');
    t.game.currentHit = t.hit;
    check(/stos 10 polan, okrycie: góra brak, boki 0\/4\. Wyszłoby z niego 6 kawałków/.test(run()), `/metal na stosie (${run().split('\n').at(-1)})`);
    check(/Mielerz wypalony od razu: 6 kawałków węgla drzewnego z 10 polan/.test(run('mielerz')) && t.pile.coal === 6, '/metal mielerz');
    check(/Mielerz wypalony: 6 kawałków/.test(run()), '/metal na wypalonym stosie');
    check(run('daj').startsWith('Dano: meteoryt, 8 kawałków') && t.inventory.count('bloomery') === 1 && t.inventory.count('charcoal') === 8 && t.inventory.count('meteorite') === 1, '/metal daj');
    check(run('kes').includes('kęs') && t.inventory.count('meteoric_iron') === 1 && run('narzedzia').includes('Dano') && t.inventory.count('axe_meteoric') === 1 && t.inventory.count('knife_meteoric') === 1, '/metal kes, /metal narzedzia');
    t.blocks.set('5,60,0', idle);
    t.game.currentHit = { hit: true, block: { x: 5, y: 60, z: 0, type: M.BLOOMERY } };
    check(/Dymarka: węgiel drzewny 0\/8/.test(run()), '/metal na dymarce');
    check(run('wytop').startsWith('Wytop skończony od razu') && t.game.bloomeries.get({ x: 5, y: 60, z: 0 }).phase === 'done' && run('wytop').includes('już czeka'), '/metal wytop');
    t.game.currentHit = null;
    assert.throws(() => run('mielerz'), /Wyceluj w stos drewna/); checks++;
    assert.throws(() => run('wytop'), /Wyceluj w dymarkę/); checks++;
    assert.throws(() => run('bzdura'), /Użycie/); checks++;
}
{
    const events = { charcoal_kiln: 'charcoalKiln', kiln_ruined: 'charcoalKiln', metal_smelted: 'ingotTaken', metal_tool: 'crafted', giant_felled: 'treeFelled' };
    for (const [id, event] of Object.entries(events)) {
        const achievement = ACHIEVEMENTS.find((entry) => entry.id === id);
        check(achievement && achievement.on === event && itemExists(achievement.icon), `Osiągnięcie ${id}`);
        equal(ACHIEVEMENTS.filter((entry) => entry.title === achievement.title).length, 1, `Tytuł „${achievement.title}” jest jeden`);
    }
    const by = (id) => ACHIEVEMENTS.find((entry) => entry.id === id);
    check(by('charcoal_kiln').when({ coal: 5 }) && !by('charcoal_kiln').when({ coal: 0, ruined: true }) && by('kiln_ruined').when({ ruined: true }) && by('kiln_ruined').secret, 'Węglarz i sekretne');
    check(by('metal_tool').when({ type: 'knife_meteoric' }) && !by('metal_tool').when({ type: 'knife' }) && by('giant_felled').when({ width: 3 }) && !by('giant_felled').when({ width: 2 }), 'Narzędzie z metalu i olbrzym');
    const chapter = GUIDE.find((entry) => entry.id === 'metal');
    const text = chapter.lines.map((line) => (typeof line === 'string' ? line : line.text)).join(' ');
    check(['Mielerz', 'co najmniej 8 polan', 'trzech bokach', '8 kawałków węgla', 'kęs metalu', 'Olbrzymy'].every((word) => text.includes(word)), 'Poradnik: rozdział o metalu');
    const game = read('src/game/Game.js'), saver = read('src/storage/WorldSaver.js'), sync = read('src/net/StateSync.js'), interaction = read('src/game/GameInteraction.js');
    check(game.includes('this.bloomeries = new Bloomeries(this, worldInfo.bloomeries)') && game.includes('this.bloomeries.update(dt, input.isMouseDown(2))') && game.includes('this.saver.bloomeries = this.bloomeries') &&
        game.includes('this.woodpiles?.advance(seconds)') && game.includes('this.bloomeries?.advance(seconds)') && game.includes('this.bloomeries.dispose()'), 'Gra: dymarki tworzone, liczone, zapisywane; sen');
    check(saver.includes('this.worldInfo.bloomeries = this.bloomeries.getState()') && saver.includes('savedBloomeryVersion !== (this.bloomeries.version'), 'Zapis świata z dymarkami');
    check(sync.includes("'bloomeries'") && sync.includes('restore: restoreBloomery') && sync.includes('sign: bloomerySign'), 'Gra ze znajomymi: dymarki w StateSync');
    check(interaction.includes('this.bloomeries.interact(this.currentHit, this.selectedBlock, this.player.crouching)') && interaction.includes('return this.bloomeries.drops(position)'), 'PPM na dymarce i jej rozbicie');
    const docs = read('docs/metal.md');
    check(['Mielerz', 'Dymarka', 'Olbrzymy', '/metal mielerz', 'Luki'].every((word) => docs.includes(word)) && read('CHANGELOG.md').includes('## 1.51.0') && read('docs/komendy.md').includes('/metal wytop') &&
        read('docs/numery-blokow.md').includes('16307-16308') && read('docs/drewno.md').includes('1.51.0, w grze'), 'Opisy');
    check(read('package.json').includes('sprawdz_metalu.mjs'), 'Test jest w npm test');
}

// ------------------------------------------------------------
// 7. Szlify 1.51.1: okrywanie bez kucania, ciepło dymarki, ikony zużycia.
// ------------------------------------------------------------
{
    const { coverBlock } = await import('../src/game/Woodpiles.js');
    equal(['dirt', 'sand', 'stone', 'clay', 'oak_planks', 'oak_log', 'stick', 'fire_starter', null].map(coverBlock), [true, true, true, true, false, false, false, false, false], 'Czym da się okryć mielerz');
    const t = kiln(10, 'oak', [makeItem('dirt', 5), makeItem('stick', 1), makeItem('oak_planks', 2)]);
    const told = t.notices.length;
    t.inventory.selected = 0;
    check(t.piles.interact(t.hit, 'dirt', false) === false && t.notices.length === told, 'Ziemia w ręce: PPM na stosie stawia blok (bez kucania, bez opisu)');
    t.inventory.selected = 1;
    check(t.piles.interact(t.hit, 'stick', false) === true && /^Stos drewna 10\/16/.test(t.notices.at(-1)), 'Patyk: opis stosu, jak dotąd');
    t.inventory.selected = 2;
    check(t.piles.interact(t.hit, 'oak_planks', false) === true && t.piles.interact(t.hit, 'oak_planks', true) === false, 'Deski: opis; kucając - blok obok');
    t.piles.lightKiln(t.pile, true); t.pile.kiln.time = M.KILN_SECONDS; t.piles.finishKiln(t.pile);
    check(t.piles.interact(t.hit, 'dirt', false) === false && t.pile.coal > 0, 'Na wypalonym stosie ziemia też staje');

    const { blockHeat, BLOOMERY_HEAT } = await import('../src/game/Warmth.js');
    equal([blockHeat(lit), blockHeat(idle), BLOOMERY_HEAT], [12, 0, 12], 'Płonąca dymarka grzeje, zimna nie');

    equal([T.iconKeyOf({ type: 'axe_granite', count: 1 }), T.iconKeyOf({ type: 'axe_granite', count: 1, fresh: 0.6 }), T.iconKeyOf({ type: 'axe_granite', count: 1, fresh: 0.4 }), T.iconKeyOf({ type: 'axe', count: 1, fresh: 0.1 }),
        T.iconKeyOf({ type: 'axe_meteoric', count: 1 }), T.iconKeyOf({ type: 'stick', count: 1, fresh: 0.1 }), T.iconKeyOf(null)],
        ['axe_granite', 'axe_granite', 'axe_granite@chipped', 'axe@cracked', 'axe_meteoric', 'stick', null], 'Ikonka według stanu siekiery');
    // Ikonka 16 × 16: szara głowica 6 × 5 w rogu, brązowy trzonek po skosie.
    const source = new Uint8ClampedArray(16 * 16 * 4);
    const put = (x, y, r, g, b) => source.set([r, g, b, 255], (y * 16 + x) * 4);
    for (let y = 2; y < 7; y++) for (let x = 8; x < 14; x++) put(x, y, 120, 122, 128);
    for (let k = 0; k < 8; k++) put(8 - k, 7 + k, 130, 90, 50);
    const alpha = (pixels) => { let n = 0; for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) n++; return n; };
    const dark = (pixels) => { let n = 0; for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3] && pixels[i] < 60) n++; return n; };
    const chipped = T.wornIconPixels(source, 16, 'chipped'), cracked = T.wornIconPixels(source, 16, 'cracked');
    equal([alpha(source) - alpha(chipped), alpha(source) - alpha(cracked)], [3, 5], 'Wyszczerbiona traci 3 piksele ostrza, pęknięta 5');
    check(dark(chipped) === 0 && dark(cracked) >= 3, `Pęknięta ma rysę (${dark(cracked)} ciemnych pikseli)`);
    const handle = (pixels) => { for (let k = 0; k < 8; k++) { const i = ((7 + k) * 16 + 8 - k) * 4; if (pixels[i] !== 130 || pixels[i + 3] !== 255) return false; } return true; };
    check(handle(chipped) && handle(cracked), 'Trzonek zostaje nietknięty');
    equal(Array.from(T.wornIconPixels(new Uint8ClampedArray(16 * 16 * 4), 16, 'cracked')).some(Boolean), false, 'Pusta ikonka zostaje pusta');
    const icons = read('src/ui/BlockIcons.js'), hotbar = read('src/ui/Hotbar.js'), inventory = read('src/ui/InventoryScreen.js');
    check(icons.includes('wornIconKey(type, stage)') && hotbar.includes('this.icons.get(iconKeyOf(items[i]))') && inventory.includes('this.icons.get(iconKeyOf(item))'), 'Ikony zużycia: budowane i używane na pasku i w ekwipunku');
    check(read('CHANGELOG.md').includes('## 1.51.1'), 'Historia zmian');
}

// ------------------------------------------------------------
// 8. Poprawki po audycie 1.51.1 (wersja 1.51.2).
// ------------------------------------------------------------
{
    // 06. Bok okrycia w niewczytanym kawałku świata: mielerz czeka, nie płonie.
    const t = kiln(); cover(t.blocks);
    check(t.piles.lightKiln(t.pile) === null, 'Zapalony');
    t.wait(30);
    const loaded = t.world.getChunk;
    t.world.getChunk = (cx, cz) => (cx === -1 ? null : loaded(cx, cz));
    t.world.getBlockId = ((real) => (x, y, z) => (x < 0 ? 0 : real(x, y, z)))(t.world.getBlockId);
    check(kilnCover(t.world, t.pile).unknown === true, 'Okrycie: bok w niewczytanym kawałku świata - nie wiadomo');
    const before = { ...t.pile.kiln };
    t.wait(121);
    equal([t.pile.kiln?.time, t.pile.kiln?.open, t.pile.logs.length], [before.time, 0, 16], 'Przez 121 s bez boku w pamięci mielerz czeka - nic nie ginie');
    t.piles.advance(600);
    check(t.pile.kiln && t.pile.logs.length === 16, 'Także sen go nie spala');
    t.world.getChunk = loaded;
    t.blocks.set('-1,60,0', dirt);
    t.world.getBlockId = (x, y, z) => t.blocks.get(`${x},${y},${z}`) ?? (y < 60 ? grass : 0);
    t.wait(215);
    check(!t.pile.kiln && t.pile.coal === 11, `Po powrocie terenu dopala się i daje pełny uzysk (${t.pile.coal})`);
}
{
    // 08. Okrywa tylko pełna, nieprzezroczysta bryła.
    const { BLOCK_TYPES, isOpaqueId } = await import('../src/blocks/BlockRegistry.js');
    const soft = Object.keys(BLOCK_TYPES).filter((type) => { const id = getBlockId(type), d = getBlockDefinition(type); return id && isSolidId(id) && (!isOpaqueId(id) || d.model || d.flat); });
    check(soft.length > 20, `Jest co sprawdzać (${soft.length} bloków, które nie są pełną bryłą)`);
    const { coverBlock } = await import('../src/game/Woodpiles.js');
    const leaky = soft.filter((type) => coverBlock(type));
    equal(leaky.slice(0, 5), [], 'Żaden niepełny albo przezroczysty blok nie okrywa mielerza');
    const t = kiln();
    t.blocks.set('0,61,0', dirt); t.blocks.set('1,60,0', dirt); t.blocks.set('-1,60,0', dirt);
    for (const type of soft.filter((name) => /leaves|mat|bed/.test(name)).slice(0, 6)) {
        t.blocks.set('0,60,-1', getBlockId(type));
        check(!kilnCover(t.world, t.pile).ok, `Trzeci bok z ${type} nie okrywa`);
    }
    t.blocks.set('0,60,-1', dirt);
    check(kilnCover(t.world, t.pile).ok, 'Ziemia okrywa');
}
{
    // 09. Osiągnięcie także wtedy, gdy gracz odszedł.
    const t = kiln(); cover(t.blocks);
    t.piles.lightKiln(t.pile);
    t.game.player.pos = { x: 25.5, y: 60, z: 0.5 };
    const told = t.notices.length;
    t.wait(245);
    check(t.pile.coal === 11 && t.notices.length === told && t.events('charcoalKiln').length === 1 && t.events('charcoalKiln')[0].coal === 11, 'Wypał 25 bloków od gracza: bez napisu, ale z osiągnięciem');
    // 10. Tlący się stos: blok okrycia w ręce staje, inne rzeczy pokazują opis.
    const b = kiln(16, 'oak', [makeItem('dirt', 4), makeItem('stick', 1)]); cover(b.blocks);
    b.piles.lightKiln(b.pile);
    b.blocks.delete('1,60,0');
    b.inventory.selected = 0;
    const seen = b.notices.length;
    check(b.piles.interact(b.hit, 'dirt', false) === false && b.piles.interact(b.hit, 'dirt', true) === false && b.notices.length === seen, 'Ziemią w tlący się stos: klik idzie do stawiania bloku');
    b.inventory.selected = 1;
    check(b.piles.interact(b.hit, 'stick', false) === true && /ODKRYTY/.test(b.notices.at(-1)), 'Patykiem: opis z ostrzeżeniem');
    // 04. Postęp w podpisie - gość widzi, ile zostało.
    const p = kiln(); cover(p.blocks); p.piles.lightKiln(p.pile);
    const signs = new Set([pileSign(p.pile)]);
    for (let k = 0; k < 8; k++) { p.wait(30, 1); if (p.pile.kiln) signs.add(pileSign(p.pile)); }
    check(signs.size >= 8 && [...signs].every((sign) => /:kiln\d$/.test(sign)), `Podpis mielerza zmienia się z postępem (${signs.size} razy)`);
    equal([B.bloomerySign({ coal: 8, ore: true, phase: 'burning', time: 0 }), B.bloomerySign({ coal: 8, ore: true, phase: 'burning', time: 120 }), B.bloomerySign({ coal: 8, ore: true, phase: 'burning', time: 9999 })],
        ['8:1:burning0', '8:1:burning6', '8:1:burning9'], 'Podpis dymarki niesie postęp wytopu');
    const copy = B.restoreBloomery(JSON.parse(JSON.stringify({ x: 0, y: 60, z: 0, coal: 8, ore: true, phase: 'burning', time: 120 })));
    const guestView = smelter([]); guestView.bloomeries.bloomeries.set('0,60,0', copy);
    check(/wytop 66%, jeszcze ok\. 1 min/.test(guestView.bloomeries.description(copy)), `Gość po 2 minutach widzi 66% (${guestView.bloomeries.description(copy)})`);
}
{
    // 02 i 03. Wspólna dymarka: wkład i odbiór załatwia gospodarz.
    const host = smelter([]);
    const station = (request, done) => done(request.k === 'bloomery' ? host.bloomeries.serve(request, request.op, request.n) : { ok: false });
    const guest = (items) => {
        const g = smelter(items);
        g.game.net = { isClient: true, station };
        g.mirror = () => { const real = host.bloomery(); g.bloomeries.bloomeries.set('0,60,0', B.restoreBloomery(JSON.parse(JSON.stringify(real)))); };
        return g;
    };
    host.bloomeries.at({ x: 0, y: 60, z: 0 });
    const ola = guest([makeItem('charcoal', 1)]), jan = guest([makeItem('charcoal', 1)]);
    ola.mirror(); jan.mirror();
    // Obaj dokładają po jednym węglu, zanim przyjdzie następna synchronizacja.
    check(ola.click(0) && jan.click(0), 'Dwóch gości dokłada węgiel naraz');
    equal([host.bloomery().coal, ola.inventory.count('charcoal'), jan.inventory.count('charcoal')], [2, 0, 0], 'Dymarka ma dwa kawałki, każdy wydał po jednym');
    // Prawie pełna: z dwóch wkładów wchodzi jeden, drugi gracz nic nie traci.
    host.bloomery().coal = 7;
    const a = guest([makeItem('charcoal', 3)]), b = guest([makeItem('charcoal', 3)]);
    a.mirror(); b.mirror();
    a.click(0, true); b.click(0, true);
    equal([host.bloomery().coal, a.inventory.count('charcoal') + b.inventory.count('charcoal')], [8, 5], 'Niemal pełna dymarka: przyjęty jeden kawałek, tylko on ubył');
    check(/nie wszedł/.test(b.notices.at(-1)), 'Drugi gracz dostaje napis, że węgiel nie wszedł');
    // Jeden wytop - jeden kęs, choć obaj sięgają naraz.
    host.bloomeries.light(host.bloomery(), true); host.bloomeries.finish(host.bloomery());
    const c = guest([]), d = guest([]);
    c.mirror(); d.mirror();
    check(c.bloomery().phase === 'done' && d.bloomery().phase === 'done', 'Obaj widzą gotowy kęs');
    c.click(3); d.click(3);
    equal([c.inventory.count('meteoric_iron') + d.inventory.count('meteoric_iron'), host.bloomery().phase], [1, 'idle'], 'Dwóch gości sięga naraz: jeden kęs łącznie');
    equal([c.events('ingotTaken').length, d.events('ingotTaken').length], [1, 0], 'Osiągnięcie dostaje ten, kto dostał kęs');
    // Gospodarz i gość naraz.
    host.bloomeries.light(host.bloomery(), true); host.bloomeries.finish(host.bloomery());
    const e = guest([]); e.mirror();
    host.inventory.selected = 5;
    host.bloomeries.interact(host.hit(), null);
    e.click(3);
    equal([host.inventory.count('meteoric_iron'), e.inventory.count('meteoric_iron')], [1, 0], 'Gospodarz wziął pierwszy - gość nie dostaje drugiego');
    // Złe prośby.
    equal([host.bloomeries.serve({ x: 9, y: 60, z: 9 }, 'take', 1), host.bloomeries.serve({ x: 0, y: 60, z: 0 }, 'bzdura', 1)], [{ ok: false }, { ok: false }], 'Prośba o nieistniejącą stację albo nieznana - odmowa');
    host.bloomeries.light(host.bloomery(), true);
    equal([host.bloomeries.serve({ x: 0, y: 60, z: 0 }, 'take', 1), host.bloomeries.serve({ x: 0, y: 60, z: 0 }, 'coal', 3)], [{ ok: true, items: [] }, { ok: true, used: 0 }], 'Z płonącej nic się nie wyjmie i nic do niej nie wejdzie');
    // Rozłączenie w trakcie: nic nie ginie.
    const lone = smelter([makeItem('charcoal', 2)]);
    lone.game.net = { isClient: true, station: (request, done) => done({ ok: false }) };
    lone.click(0);
    check(lone.inventory.count('charcoal') === 2, 'Bez odpowiedzi gospodarza węgiel zostaje w ręce');
}
{
    // 02. Węgiel z mielerza: partia 11 to łącznie 11, choć dwóch gości bierze naraz.
    const host = kiln(); cover(host.blocks);
    host.piles.lightKiln(host.pile); host.piles.advance(M.KILN_SECONDS);
    check(host.pile.coal === 11, 'Wypalone 11');
    const guest = () => {
        const g = kiln(0, 'oak', []);
        g.pile.coal = host.pile.coal;
        g.game.net = { isClient: true, station: (request, done) => done(host.piles.serve(request, request.op, request.n)) };
        return g;
    };
    const ola = guest(), jan = guest();
    ola.inventory.selected = 4; jan.inventory.selected = 4;
    check(ola.piles.interact(ola.hit, null, true) && jan.piles.interact(jan.hit, null, true), 'Obaj kucają i biorą wszystko');
    equal([ola.inventory.count('charcoal'), jan.inventory.count('charcoal'), host.pile.coal], [11, 0, undefined], 'Łącznie 11 kawałków, nie 22');
    check(/ktoś go zabrał/.test(jan.notices.at(-1)), 'Drugi gracz dowiaduje się, że węgla już nie ma');
    equal([host.piles.serve({ x: 5, y: 60, z: 5 }, 'coal', 3), host.piles.serve({ x: 0, y: 60, z: 0 }, 'logs', 3)], [{ ok: false }, { ok: false }], 'Złe prośby - odmowa');
    const P = await import('../src/net/protocol.js');
    equal([P.PROTOCOL_VERSION >= 4, P.MSG.STATION, P.MSG.STATION_RESULT], [true, 'st', 'str'], 'Protokół obsługuje prośby o stację');
    const hostCode = read('src/net/NetHost.js'), clientCode = read('src/net/NetClient.js'), gameCode = read('src/game/Game.js');
    check(hostCode.includes('case MSG.STATION:') && hostCode.includes('this.game.stationRequest?.(message)') && hostCode.includes('t: MSG.STATION_RESULT, id: message.id'), 'Gospodarz obsługuje prośby');
    check(clientCode.includes('case MSG.STATION_RESULT:') && clientCode.includes('station(request, done)') && clientCode.includes('for (const done of this.stationWaiters.values()) done({ ok: false })'), 'Gość wysyła prośby; rozłączenie je zamyka');
    check(gameCode.includes("if (k === 'bloomery') return this.bloomeries.serve({ x, y, z }, op, n);") && gameCode.includes("if (k === 'pile') return this.woodpiles.serve({ x, y, z }, op, n);"), 'Gra kieruje prośby do stacji');
}
{
    // 07. Siekiera z metalu rozłupuje kłody i polana w przepisach.
    const grid = (...cells) => cells.map((type) => (type ? { type, count: 1 } : null));
    const made = (...cells) => { const recipe = findRecipe(grid(...cells)); return recipe ? recipe.result : null; };
    equal([made('axe_granite', 'oak_log', null, null), made('axe_meteoric', 'oak_log', null, null)], [['oak_firewood', 4], ['oak_firewood', 4]], 'Kłoda dębu i siekiera: 4 polana - granitowa i meteorytowa');
    equal([made('axe_granite', 'pine_firewood', null, null), made('axe_meteoric', 'pine_firewood', null, null)], [['luczywo', 4], ['luczywo', 4]], 'Polano sosny i siekiera: 4 łuczywa');
    check(T.repairedCondition({ type: 'axe_meteoric', count: 1 }) === null, 'Siekiery z metalu nie klei się smołą (nie zużywa się)');
}

console.log(`OK: metal meteorytowy - ${checks} sprawdzeń (zasady, narzędzia i olbrzymy, mielerz, dymarka, przepisy, komenda, osiągnięcia, poradnik, zapis i sieć).`);
