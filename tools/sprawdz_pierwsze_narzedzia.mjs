// Szybki wybór i zwykła siatka powinny pobrać ten sam materiał i dać ten sam przedmiot.
import assert from 'node:assert/strict';
import { Inventory } from '../src/game/Inventory.js';
import { STONE_TOOL_MATERIALS, stoneToolType } from '../src/items/stoneTools.js';
import { craftFromInventory, getRecipe } from '../src/crafting/Crafting.js';
import { craftStarterTool, starterMaterials, starterToolOptions } from '../src/crafting/StarterTools.js';
import { Bindings } from '../src/input/bindings.js';

const empty = () => Inventory.load({}, 'adventure');
const materials = { knife: 1, shovel: 1, pickaxe: 2, axe: 3 };
const start = empty();
assert.deepEqual(starterMaterials(start), { rocks: 0, sticks: 0 });
start.add('stick'); start.add('slate');
const { options } = starterToolOptions(start);
assert.deepEqual(options.map(o => [o.id, o.result?.type, o.missingRock]),
    [['knife', 'knife_slate', 0], ['shovel','shovel_slate',0], ['pickaxe',undefined,1], ['axe',undefined,2]]);
const before = structuredClone(start.data);
assert.equal(craftStarterTool(start, 'axe'), null);
assert.equal(craftStarterTool(start, 'invalid'), null);
assert.deepEqual(start.data, before, 'Brakujące składniki nie zmieniają ekwipunku');
for (const { stone } of STONE_TOOL_MATERIALS) for (const [id, rocks] of Object.entries(materials)) {
    const inventory = empty();
    inventory.add('stick'); inventory.add(stone, rocks);
    const grid = new Inventory(structuredClone(inventory.data));
    let normal;
    assert.equal(craftFromInventory(grid, getRecipe(id), 1, r => { normal = r; }), 1);
    assert.equal(craftStarterTool(inventory, id)?.type, normal.type);
    assert.equal(normal.type, stoneToolType(id, stone));
    assert.deepEqual(inventory.data, grid.data);
    assert.equal(craftStarterTool(inventory, id), null, 'Wielokrotne kliknięcie nie powiela przedmiotu');
}

const mixed = empty();
mixed.add('stick'); mixed.add('granite'); mixed.add('basalt', 2);
assert.equal(craftStarterTool(mixed, 'axe')?.type, 'axe');

const full = empty();
for (let slot = 0; slot < full.slots.length; slot++) full.set(slot, {type:'sand', count:64});
full.set(0, { type:'stick', count:4 }); full.set(1, { type:'stone', count:4 });
const fullBefore = structuredClone(full.data);
assert.equal(starterToolOptions(full).options.find(entry => entry.id === 'axe').result, null);
assert.equal(craftStarterTool(full, 'axe'), null);
assert.deepEqual(full.data, fullBefore, 'Brak miejsca nie zmienia kolejności stosów ani siatki');
full.set(1, { type:'stone', count:3 });
assert.equal(craftStarterTool(full, 'axe')?.type, 'axe', 'Zużycie ostatnich trzech skał zwalnia miejsce na siekierę');
assert.equal(full.get(1).type, 'axe');

const overflow = new Inventory(structuredClone(fullBefore));
overflow.craft[0] = { type:'coal', count:6 };
const overflowBefore = structuredClone(overflow.data);
assert.equal(craftStarterTool(overflow, 'knife'), null);
assert.deepEqual(overflow.data, overflowBefore, 'Pełna siatka i plecak zachowują wcześniejsze przedmioty');
const legacy = new Bindings({ inventory: 'KeyN' });
assert.equal(legacy.logical('KeyN'), 'KeyE', 'Stary skrót ekwipunku zachowany');
assert.equal(legacy.logical('KeyE'), 'KeyN', 'Nowe narzędzia pod zwolnionym klawiszem');
console.log('OK: cztery koszty, 24 narzędzia z sześciu skał, mieszana głowica, pełny plecak, powtórny klik i migracja skrótu.');
