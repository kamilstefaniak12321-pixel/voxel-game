// ------------------------------------------------------------
// SPRAWDZENIE SKRZYŃ (0.81.0)
//
// - 27 niezależnych pól, zamiana stosów, migracja zapisu dwuwarstwowego,
// - szybkie wkładanie, zapis i odczyt (z uszkodzonym zapisem),
// - blok: cztery kierunki, przód do gracza, przepis z 4 desek,
// - model: wymiary, ikonka przodem.
//
// - 0.89.0: skrzynie z każdego rodzaju desek (numery, przepisy, tekstury).
//
// Uruchomienie: node tools/sprawdz_skrzynie.mjs
// ------------------------------------------------------------
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        // The real click handler needs no DOM or renderer. Stub only unused
        // rendering dependencies; inventory and chest logic stay real.
        if (url.endsWith('/rendering/ModelMaterial.js')) return { format: 'module', shortCircuit: true,
            source: 'export const modelLight={}; export const setModelPreviewRenderer=()=>{};' };
        if (url.endsWith('/ui/chestWood.js')) return { format: 'module', shortCircuit: true,
            source: 'export function applyChestWood() {}' };
        if (url.endsWith('/sky/skyShader.js')) return { format: 'module', shortCircuit: true,
            source: 'export const skyUniforms={};' };
        return next(url, url.endsWith('.js') && url.includes('/src/') ? { ...context, format: 'module' } : context);
    }
});

const S = await import('../src/game/ChestState.js');
const { Inventory, SLOT_COUNT } = await import('../src/game/Inventory.js');
const { InventoryScreen } = await import('../src/ui/InventoryScreen.js');
const { CHEST_BLOCKS, CHEST_KINDS, WOOD_CHESTS, chestFacingForYaw, isChestId, isChestType, chestTexture, chestPlanks, CHEST_FACINGS } = await import('../src/blocks/chest.js');
const { getBlockId, getBlockDefinition, isSolidId } = await import('../src/blocks/BlockRegistry.js');
const { CHEST_FACES, getChestFaces, CHEST_BOUNDS } = await import('../src/rendering/ChestGeometry.js');
const { objectSelectionBoxes } = await import('../src/interaction/ObjectSelection.js');
const { getRecipe, findRecipe } = await import('../src/crafting/Crafting.js');
const { WORLD_ATLAS_TILES: ATLAS_TILES } = await import('../src/rendering/TextureSheetData.js');

let checks = 0;
const check = (condition, message) => { assert.ok(condition, message); checks++; };
const item = (type, count) => ({ type, count });


// --- Pola skrzyni ---------------------------------------------------------

check(S.CHEST_COLUMNS === 9 && S.CHEST_ROWS === 3 && S.CHEST_CELLS === 27, 'Trzy rzędy po dziewięć pól');
let chest = S.newChest(1, 20, -3);
check(chest.slots.length === 27 && S.isChestEmpty(chest) && S.chestItemCount(chest) === 0, 'Nowa skrzynia pusta');

let held = S.putIntoCell(chest, 0, item('stone', 10));
check(held === null && chest.slots[0].count === 10, 'Odłożenie na puste pole');
held = S.putIntoCell(chest, 0, item('oak_planks', 5));
check(held.type === 'stone' && held.count === 10 && chest.slots[0].type === 'oak_planks', 'Inny stos - natychmiastowa zamiana');
held = S.putIntoCell(chest, 0, item('oak_planks', 3));
check(held === null && chest.slots[0].count === 8, 'Ten sam przedmiot - dołożenie');
const one = item('dirt', 5);
held = S.putIntoCell(chest, 0, one, 1);
check(held === one && one.count === 5 && chest.slots[0].type === 'oak_planks', 'Niepełny stos nie wypiera innego');
const taken = S.takeFromCell(chest, 0, 4);
check(taken.type === 'oak_planks' && taken.count === 4 && chest.slots[0].count === 4, 'Wzięcie części stosu');
check(S.takeFromCell(chest, 0).count === 4 && !chest.slots[0], 'Wzięcie reszty opróżnia pole');
held = S.putIntoCell(chest, 26, item('torch', 1), 1);
check(held === null && chest.slots[26].type === 'torch', 'Ostatnie pole dostępne bezpośrednio');
held = S.putIntoCell(chest, 26, item('torch', 70));
check(chest.slots[26].count === 64 && held.count === 7, 'Stos najwyżej 64');
for (const invalid of [-1, 27, 1.5, NaN]) {
    const object = item('stick', 4);
    check(S.putIntoCell(chest, invalid, object) === object && !S.takeFromCell(chest, invalid), 'Nieprawidłowe pole nie zmienia przedmiotów');
}

chest = S.newChest(0, 0, 0);
chest.slots[3] = item('stone', 60);
let left = S.insertIntoChest(chest, 'stone', 10);
check(left === 0 && chest.slots[3].count === 64 && chest.slots[0].count === 6, 'Dokłada do zgodnego stosu, reszta na puste pole');
left = S.insertIntoChest(chest, 'dirt', 64 * 30);
check(left === 64 * 5 && S.chestItemCount(chest) === 27, 'Pełna skrzynia mieści dokładnie 27 stosów');

// Regresja: pełny ekwipunek nie zużywa przedmiotu po Shift+klik.
for (const cell of [0, 12, 26]) for (const room of [0, 2, 5]) {
    const inventory = Inventory.load({}, 'adventure');
    for (let slot = 0; slot < SLOT_COUNT; slot++) inventory.set(slot, item('stone', 64));
    if (room) inventory.set(0, item('oak_planks', 64 - room));
    const source = S.newChest(0, 20, 0);
    source.slots[cell] = item('oak_planks', 5);
    let changes = 0;
    const screen = Object.create(InventoryScreen.prototype);
    Object.assign(screen, { chest: source, cursor: null, game: { inventory, chests: { changed: () => changes++ } } });
    screen.clickChest(cell, false, true);
    const remainder = source.slots[cell]?.count ?? 0;
    check(remainder === 5 - room, `Shift+klik pole ${cell}, miejsce ${room}: zabiera tylko przyjęte`);
    check((inventory.get(0)?.type === 'oak_planks' ? inventory.get(0).count : 0) === (room ? 64 : 0), 'Przedmioty trafiają do ekwipunku');
    check(screen.cursor === null && changes === (room ? 1 : 0), 'Brak zgubionego kursora i zbędnej zmiany zapisu');
    if (room === 0) {
        for (let click = 0; click < 3; click++) screen.clickChest(cell, false, true);
        check(source.slots[cell].count === 5 && changes === 0, 'Powtórne kliknięcia pełnego ekwipunku niczego nie usuwają');
    }
    assert.deepEqual(S.restoreChest(S.chestState(source)), source);
}
for (const count of [0, -1, 0.5, NaN, -Infinity]) {
    const source = S.newChest(0, 20, 0);
    source.slots[0] = item('oak_planks', 5);
    check(S.takeFromCell(source, 0, count) === null && source.slots[0].count === 5, `Niepoprawna/zerowa liczba ${count} nie zmienia skrzyni`);
}

const restored = S.restoreChest(JSON.parse(JSON.stringify(S.chestState(chest))));
assert.deepEqual(restored, chest);
const bottom = Array.from({length: 12}, (_, i) => ({type: 'raspberry', count: i + 1, fresh: (i + 1) / 12}));
const top = Array.from({length: 12}, (_, i) => ({type: 'axe', count: 1, fresh: (i + 1) / 13}));
const look = { main: 'red', trim: 'blue', pattern: 'check' };
top[10] = {type: 'shirt_linen', count: 1, look};
top[11] = {type: 'birch_firewood', count: 32, fresh: 0.3};
const migrated = S.restoreChest({x: -5, y: 13, z: 10, layers: [bottom, top]});
check(S.chestItemCount(migrated) === 24, 'Migracja pełnych dwóch warstw zachowuje wszystkie 24 stosy');
assert.deepEqual(migrated.slots.slice(0, 12), bottom);
assert.deepEqual(migrated.slots.slice(12, 22), top.slice(0, 10));
check(migrated.slots[22].look.main === look.main && migrated.slots[22].look.pattern === look.pattern, 'Migracja zachowuje kolor i wzór ubrania');
assert.deepEqual(migrated.slots[23], top[11]);
assert.deepEqual(migrated.slots.slice(24), [null, null, null]);
const firstSave = S.chestState(migrated);
check(!('layers' in firstSave), 'Następny zapis używa tylko nowego formatu');
assert.deepEqual(S.restoreChest(firstSave), migrated);
assert.deepEqual(S.restoreChest({...firstSave, layers: [top, bottom]}), migrated);
firstSave.slots[0].count++;
check(migrated.slots[0].count === 1, 'Zapis jest niezależną kopią');
const broken = S.restoreChest({ x: 1, y: 2, z: 3, layers: [[null, item('nope', 3)], [item('stone', 5), item('stone', -1)]] });
check(broken.slots[12].type === 'stone' && S.chestItemCount(broken) === 1, 'Samotny stos górnej warstwy przetrwa, uszkodzone stosy pomijane');
check(S.restoreChest({ x: 0.5, y: 0, z: 0 }) === null && S.restoreChest({ x: 0, y: 999, z: 0 }) === null, 'Zła pozycja - pomijana');

// --- Blok -----------------------------------------------------------------

const types = Object.keys(CHEST_BLOCKS);
check(types.length === CHEST_KINDS.length * 4 && types.every((type) => isChestType(type) && isChestId(getBlockId(type))), 'Cztery kierunki każdej skrzyni');
check(CHEST_KINDS.length === 1 + WOOD_CHESTS.length && CHEST_KINDS[0].type === 'chest', 'Dębowa (dawna) i skrzynie z innych desek');
const ids = types.map((type) => getBlockId(type));
check(new Set(ids).size === ids.length, 'Numery bez powtórzeń');
check(['chest', 'chest_east', 'chest_south', 'chest_west'].map((type) => getBlockId(type)).join() === '10095,10096,10097,10098', 'Dębowa skrzynia - stare numery (zapisy światów)');
// 1.9.0: skrzynie trzynastu nowych rodzajów drewna leżą we wspólnym bloku
// numerów swojego drewna (od 12544, miejsce 108-111).
check(ids.filter((id) => id >= 10200 && id < 12544).every((id) => id < 10276) && getBlockId('spruce_chest') === 10200 && getBlockId('jacaranda_chest') === 10272, 'Skrzynie 0.89.0 w zakresie 10200-10299');
check(getBlockId('fir_chest') === 12544 + 108 && getBlockId('bristlecone_chest_west') === 12544 + 12 * 128 + 111 && ids.filter((id) => id >= 12544).length === 13 * 4, 'Skrzynie 1.9.0 w blokach swojego drewna');
for (const { type, planks, texture, label } of CHEST_KINDS) {
    const facings = getBlockDefinition(type).facings;
    check(CHEST_FACINGS.every((facing) => facings[facing] && getBlockDefinition(facings[facing]).drops === type && getBlockDefinition(facings[facing]).pick === type), `${type}: każdy kierunek daje tę skrzynię`);
    check(getBlockDefinition(type).inventory !== false && CHEST_FACINGS.slice(1).every((facing) => getBlockDefinition(facings[facing]).inventory === false), `${type}: w ekwipunku jedna`);
    check(CHEST_FACINGS.every((facing) => isSolidId(getBlockId(facings[facing]))), `${type}: stała`);
    check(getBlockId(planks) > 0 && /^Skrzynia|skrzynia$/.test(label), `${type}: z desek ${planks} (${label})`);
    check(ATLAS_TILES[texture]?.w === 2 && ATLAS_TILES[texture]?.h === 2, `${type}: tekstura 32 x 32 w atlasie (${texture})`);
    check(chestTexture(facings.west) === texture && chestPlanks(facings.east) === planks, `${type}: tekstura i deski w każdym kierunku`);
    const recipe = getRecipe(type);
    check(recipe && recipe.result[0] === type && recipe.pattern.join('') === 'PPPP' && recipe.key.P === planks, `${type}: przepis z 4 desek ${planks}`);
    check(findRecipe([planks, planks, planks, planks])?.result[0] === type, `${type}: siatka 2 x 2 tych desek daje tę skrzynię`);
}
check(new Set(CHEST_KINDS.map(({ texture }) => texture)).size === CHEST_KINDS.length, 'Każda skrzynia ma swoją teksturę');
check(findRecipe(['oak_planks', 'spruce_planks', 'oak_planks', 'oak_planks']) === null, 'Mieszane deski - bez skrzyni (z jakiego drewna?)');
check(chestFacingForYaw(0) === 'south' && chestFacingForYaw(Math.PI) === 'north' &&
    chestFacingForYaw(Math.PI / 2) === 'east' && chestFacingForYaw(-Math.PI / 2) === 'west', 'Przodem do gracza');
check(CHEST_FACINGS.every((facing) => getBlockDefinition('chest').facings[facing]), 'Placer zna wszystkie kierunki');

const recipe = getRecipe('chest');
check(recipe && recipe.result[0] === 'chest' && recipe.pattern.join('') === 'PPPP', 'Przepis: 4 deski');


// --- Model ----------------------------------------------------------------

check(CHEST_FACES.some((face) => face.part === 'lid') && CHEST_FACES.some((face) => face.part === 'body'), 'Korpus i wieko');
const ys = CHEST_FACES.flatMap((face) => face.vertices.map((v) => v[1]));
check(Math.abs(Math.max(...ys) - CHEST_BOUNDS.max[1]) < 1e-9 && Math.min(...ys) === 0, 'Wysokość 14 pikseli');
check(CHEST_FACES.every((face) => face.uv.every(([u, v]) => u >= 0 && u <= 1 && v >= 0 && v <= 1)), 'UV w kafelku');
const latch = getChestFaces().filter((face) => face.part === 'lid').flatMap((face) => face.vertices);
check(Math.max(...latch.map((v) => v[2])) > 15 / 16, 'Ikonka: zamek z przodu (do patrzącego)');
for (const [type, x, z] of [['chest', .5, .03], ['chest_east', .97, .5], ['chest_south', .5, .97], ['chest_west', .03, .5]]) {
    const boxes = objectSelectionBoxes(null, getBlockId(type), 0,0,0);
    check(boxes.some(b => x > b[0] && x < b[3] && z > b[2] && z < b[5] && .6 > b[1] && .6 < b[4]), type + ': zamek jest celem z właściwej strony');
}
const raised = objectSelectionBoxes({getChestLidAngle: () => Math.PI / 2}, getBlockId('chest'), 0,0,0);
check(raised.some(b => b[4] >= 1.5 && b[2] >= .9), 'Otwarte wieko sięga nad blok przy tylnym zawiasie');
check(raised.every(b => !(b[0] < .5 && b[3] > .5 && b[1] < .4 && b[4] > .4 && b[2] < .5 && b[5] > .5)), 'Wnętrze otwartej skrzyni jest puste');

console.log(`OK: skrzynie - ${checks} sprawdzeń (27 pól, migracja, wkładanie, zapis, skrzynie z 33 rodzajów desek, przepisy, model).`);
