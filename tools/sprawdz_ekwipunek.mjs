// Regresje ekwipunku i stosu pod kursorem. Uruchomienie:
//     node tools/sprawdz_ekwipunek.mjs
// Używa rzeczywistych Inventory i InventoryScreen. Atrapy dotyczą tylko
// DOM oraz grafiki; nie tworzymy WebGL, zapisu gry ani plików.

import assert from 'node:assert/strict';
import { register } from 'node:module';

const screenUrl = new URL('../src/ui/InventoryScreen.js', import.meta.url).href;

// Podgląd postaci nie jest potrzebny do testów przenoszenia stosów.
// Reszta importów (w tym crafting i rejestry przedmiotów) jest prawdziwa.
register(`data:text/javascript,${encodeURIComponent(`
    let screenUrl;
    export function initialize(data) { screenUrl = data.screenUrl; }
    export function resolve(specifier, context, nextResolve) {
        if (context.parentURL === screenUrl) {
            const sources = {
                'three': 'export {};',
                '../rendering/ModelMaterial.js': 'export const modelLight = {}; export function setModelPreviewRenderer() {}',
                '../sky/skyShader.js': 'export const skyUniforms = {};',
                './chestWood.js': 'export function applyChestWood() {}'
            };
            if (Object.hasOwn(sources, specifier)) {
                return { url: 'data:text/javascript,' + encodeURIComponent(sources[specifier]), shortCircuit: true };
            }
        }
        return nextResolve(specifier, context);
    }
`)}`, { parentURL: import.meta.url, data: { screenUrl } });

const { Inventory } = await import('../src/game/Inventory.js');
const { InventoryScreen } = await import(screenUrl);

class Element {
    constructor() {
        this.hidden = false;
        this.style = {};
        this.children = [];
    }
    append(...children) { this.children.push(...children); }
    addEventListener() {}
}

globalThis.document = { createElement: () => new Element(), getElementById: () => null, body: new Element() };
globalThis.window = { addEventListener() {} };
globalThis.localStorage = { getItem: () => null };

function empty() {
    return Inventory.load({}, 'adventure');
}

function screen(inventory, { mode = 'adventure', touchMode = false } = {}) {
    const ui = new InventoryScreen(new Map(), {});
    // Pomijamy tylko budowę i malowanie okna, nie jego obsługę.
    ui.build = () => {};
    ui.refresh = () => {};
    ui.open({ inventory, mode, touchMode });
    return ui;
}

function reload(inventory) {
    return Inventory.load({ inventory: JSON.parse(JSON.stringify(inventory.data)) }, 'adventure');
}

function total(inventory, type) {
    return [...inventory.slots, ...inventory.craft, inventory.cursor]
        .reduce((sum, item) => sum + (item?.type === type ? item.count : 0), 0);
}

function full() {
    const inventory = empty();
    inventory.add('stone', 36 * 64);
    inventory.craft.fill(null);
    return inventory;
}

function clickOutside(ui) {
    ui.onMouseDown({ target: { closest: () => null }, preventDefault() {}, button: 0 });
}

let passed = 0;
function test(name, run) {
    run();
    passed++;
    console.log(`OK: ${name}`);
}

test('podniesiony stos trafia do zapisu i wraca do ekwipunku po wczytaniu', () => {
    const inventory = empty();
    inventory.add('oak_log', 17);
    const ui = screen(inventory);
    ui.clickSlot('slot', 0, false, false);
    assert.equal(inventory.count('oak_log'), 0);
    assert.deepEqual(ui.cursor, { type: 'oak_log', count: 17 });
    assert.deepEqual(inventory.data.cursor, ui.cursor);
    const loaded = reload(inventory);
    assert.equal(loaded.count('oak_log'), 17);
    assert.equal(loaded.cursor, null);
    assert.equal(total(reload(loaded), 'oak_log'), 17);
});

test('zamknięcie i ponowne otwarcie odkłada stos bez duplikacji', () => {
    const inventory = empty();
    inventory.add('oak_log', 17);
    const ui = screen(inventory);
    ui.clickSlot('slot', 0, false, false);
    ui.close();
    ui.close();
    ui.open(ui.game);
    assert.equal(ui.cursor, null);
    assert.equal(total(inventory, 'oak_log'), 17);
});

test('wynik craftingu nie ginie przy pełnym ekwipunku i siatce', () => {
    const inventory = full();
    inventory.craft.splice(0, 4, ...Array.from({ length: 4 }, () => ({ type: 'clay', count: 64 })));
    const ui = screen(inventory);
    ui.clickResult(false);
    assert.deepEqual(ui.cursor, { type: 'terracotta', count: 4 });
    assert.equal(total(inventory, 'clay'), 252);
    ui.close();
    ui.open(ui.game);
    assert.deepEqual(ui.cursor, { type: 'terracotta', count: 4 });
    const loaded = reload(inventory);
    const restoredUi = screen(loaded);
    assert.deepEqual(restoredUi.cursor, { type: 'terracotta', count: 4 });
    clickOutside(restoredUi);
    restoredUi.close();
    assert.equal(total(loaded, 'terracotta'), 4);
    assert.equal(total(loaded, 'clay'), 252);
    assert.equal(loaded.count('stone'), 36 * 64);
    loaded.set(0, null);
    restoredUi.open(restoredUi.game);
    restoredUi.close();
    assert.equal(loaded.cursor, null);
    assert.equal(loaded.count('terracotta'), 4);
    assert.equal(total(loaded, 'clay'), 252);
    assert.equal(total(reload(loaded), 'terracotta'), 4);
});

test('wolna siatka przechowuje kursor, gdy ekwipunek jest pełny', () => {
    const inventory = full();
    inventory.cursor = { type: 'oak_log', count: 12 };
    const ui = screen(inventory);
    ui.close();
    assert.equal(inventory.cursor, null);
    assert.deepEqual(inventory.craft[0], { type: 'oak_log', count: 12 });
    assert.equal(total(reload(inventory), 'oak_log'), 12);
});

test('skrzynia z pełnym plecakiem zachowuje kursor po zamknięciu i nie rusza siatki wytwarzania', () => {
    const inventory = full();
    inventory.craft[1] = { type: 'clay', count: 3 };
    const ui = screen(inventory, { mode: 'creative' });
    const chest = { x: 4, y: 5, z: 6, slots: Array(27).fill(null) };
    const worn = { type: 'axe', count: 1, fresh: 0.47 };
    chest.slots[26] = { ...worn };
    ui.open(ui.game, chest);
    ui.clickChest(26, false, false);
    ui.close();
    assert.equal(chest.slots[26], null);
    assert.deepEqual(inventory.craft, [null, { type: 'clay', count: 3 }, null, null]);
    assert.deepEqual(inventory.cursor, worn);
    assert.deepEqual(reload(inventory).cursor, worn);
    assert.equal(ui.tab, 'blocks');
});

test('dotyk nie zużywa składników, kiedy wynik nie mieści się w ekwipunku', () => {
    const inventory = full();
    inventory.craft.splice(0, 4, ...Array.from({ length: 4 }, () => ({ type: 'clay', count: 64 })));
    const ui = screen(inventory, { touchMode: true });
    ui.clickResult(false);
    assert.equal(total(inventory, 'clay'), 256);
    assert.equal(total(inventory, 'terracotta'), 0);
    assert.equal(ui.cursor, null);
});

test('częściowe odłożenie do stosów i siatki zachowuje nadmiar', () => {
    const inventory = full();
    inventory.set(0, { type: 'oak_log', count: 60 });
    inventory.craft.splice(0, 4,
        { type: 'oak_log', count: 63 }, { type: 'sand', count: 64 },
        { type: 'dirt', count: 64 }, { type: 'grass', count: 64 });
    inventory.cursor = { type: 'oak_log', count: 10 };
    const ui = screen(inventory);
    ui.close();
    assert.equal(inventory.get(0).count, 64);
    assert.equal(inventory.craft[0].count, 64);
    assert.deepEqual(inventory.cursor, { type: 'oak_log', count: 5 });
    assert.equal(total(inventory, 'oak_log'), 133);
    const loaded = reload(inventory);
    assert.equal(total(loaded, 'oak_log'), 133);
    assert.equal(loaded.cursor.count, 5);
    const restoredUi = screen(loaded);
    restoredUi.close();
    restoredUi.open(restoredUi.game);
    clickOutside(restoredUi);
    assert.equal(total(loaded, 'oak_log'), 133);
    assert.equal(restoredUi.cursor.count, 5);
});

test('klik poza oknem w przygodzie odkłada stos, a w kreatywnym go usuwa', () => {
    const inventory = empty();
    inventory.cursor = { type: 'oak_log', count: 9 };
    const ui = screen(inventory);
    clickOutside(ui);
    assert.equal(inventory.count('oak_log'), 9);
    assert.equal(inventory.cursor, null);
    ui.game.mode = 'creative';
    ui.clickSlot('slot', 0, false, false);
    clickOutside(ui);
    assert.equal(total(inventory, 'oak_log'), 0);
});

test('klik poza oknem w świecie wyrzuca stos na ziemię (prawy przycisk - jedną sztukę), klawisz wyrzucania - z miejsca pod myszą', () => {
    const inventory = empty();
    inventory.cursor = { type: 'oak_log', count: 9 };
    const ui = screen(inventory);
    const thrown = [];
    ui.game.drops = { throwFromPlayer: (type, count) => { thrown.push([type, count]); return {}; } };
    ui.onMouseDown({ target: { closest: () => null }, preventDefault() {}, button: 2 });
    assert.deepEqual(thrown, [['oak_log', 1]]);
    assert.deepEqual(inventory.cursor, { type: 'oak_log', count: 8 });
    clickOutside(ui);
    assert.deepEqual(thrown.at(-1), ['oak_log', 8]);
    assert.equal(inventory.cursor, null);
    assert.equal(total(inventory, 'oak_log'), 0);
    // Klawisz wyrzucania: z kursora, a bez niego - z miejsca pod myszą.
    inventory.set(3, { type: 'stone', count: 5 });
    inventory.cursor = { type: 'stick', count: 2 };
    ui.dropHovered(false);
    assert.deepEqual(thrown.at(-1), ['stick', 1]);
    ui.dropHovered(true);
    assert.equal(inventory.cursor, null);
    ui.updateTooltip = () => { ui.hover = { kind: 'slot', index: 3 }; };
    globalThis.document ??= {};
    const before = document.elementFromPoint;
    document.elementFromPoint = () => null;
    ui.dropHovered(false);
    assert.deepEqual(thrown.at(-1), ['stone', 1]);
    assert.equal(inventory.get(3).count, 4);
    ui.dropHovered(true);
    assert.deepEqual(thrown.at(-1), ['stone', 4]);
    assert.equal(inventory.get(3), null);
    ui.hover = null; ui.updateTooltip = () => {};
    ui.dropHovered(false);
    assert.equal(thrown.length, 6);
    document.elementFromPoint = before;
});

test('wczytanie wykorzystuje wolne miejsce i zachowuje resztę kursora', () => {
    const inventory = full();
    inventory.set(0, { type: 'oak_log', count: 60 });
    inventory.cursor = { type: 'oak_log', count: 10 };
    const loaded = reload(inventory);
    assert.equal(loaded.count('oak_log'), 64);
    assert.deepEqual(loaded.cursor, { type: 'oak_log', count: 6 });
    assert.equal(total(loaded, 'oak_log'), 70);
});

test('stare zapisy i stare nazwy przedmiotów nadal się wczytują', () => {
    const old = Inventory.load({ hotbar: { slots: ['oak_log'], selected: 0 } }, 'adventure');
    assert.equal(old.count('oak_log'), 1);
    assert.equal(old.cursor, null);
    // Porzeczki z 0.4.0 to dziś papryczki chili.
    const loaded = Inventory.load({ inventory: { slots: [], cursor: { type: 'currants', count: 3 } } }, 'adventure');
    assert.equal(loaded.count('chili_pepper'), 3);
    assert.equal(loaded.cursor, null);
    // Maliny z krzewów (od 1.17.0) zostają malinami - do 1.43.0 stara
    // tabela nazw robiła z nich po wczytaniu truskawki.
    const berries = Inventory.load({ inventory: { slots: [{ type: 'raspberry', count: 5 }], cursor: { type: 'raspberry', count: 2 } } }, 'adventure');
    assert.equal(berries.count('raspberry'), 7);
    assert.equal(berries.count('strawberry'), 0);
    assert.equal(Inventory.load({ inventory: { slots: [], cursor: { type: 'unknown', count: 5 } } }, 'adventure').cursor, null);
});

test('maliny zostają malinami w skrzyni i na ziemi', async () => {
    const { restoreChest } = await import('../src/game/ChestState.js');
    const { restoreDrop } = await import('../src/game/Drops.js');
    const chest = restoreChest({ x: 0, y: 64, z: 0, layers: [[{ type: 'raspberry', count: 4 }], [{ type: 'currants', count: 1 }]] });
    assert.equal(chest.slots[0].type, 'raspberry');
    assert.equal(chest.slots[12].type, 'chili_pepper');
    assert.equal(restoreDrop({ type: 'raspberry', count: 2, x: 0.5, y: 64, z: 0.5 })?.type, 'raspberry');
});

test('wyczyszczenie ekwipunku obejmuje kursor', () => {
    const inventory = empty();
    inventory.cursor = { type: 'oak_log', count: 4 };
    inventory.clear();
    assert.equal(inventory.cursor, null);
    assert.equal(reload(inventory).count('oak_log'), 0);
});

test('przełączenie świata nie przenosi ani nie usuwa jego kursora', () => {
    const first = full();
    first.cursor = { type: 'oak_log', count: 5 };
    const second = full();
    second.cursor = { type: 'dirt', count: 3 };
    const ui = screen(first);
    ui.open({ inventory: second, mode: 'adventure' });
    assert.equal(ui.cursor.type, 'dirt');
    assert.equal(total(first, 'oak_log'), 5);
    assert.equal(total(second, 'dirt'), 3);
});

console.log(`Sprawdzonych scenariuszy: ${passed}, błędów: 0.`);
