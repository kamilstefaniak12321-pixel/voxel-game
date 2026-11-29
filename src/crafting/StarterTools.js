import { Inventory } from '../game/Inventory.js';
import { craftFromInventory, getRecipe, ingredientTypes, recipeIngredients, stockOf } from './Crafting.js';

const ROCKS = ingredientTypes('#rock');
const TOOLS = ['knife', 'shovel', 'pickaxe', 'axe'].map(id => {
    const recipe = getRecipe(id);
    const ingredients = recipeIngredients(recipe);
    return { id, recipe,
        rocks: ingredients.find(item => item.spec === '#rock').count,
        sticks: ingredients.find(item => item.spec === 'stick').count };
});

export function starterMaterials(inventory) {
    const stock = stockOf(inventory);
    return { sticks: stock.get('stick') ?? 0, rocks: ROCKS.reduce((n, type) => n + (stock.get(type) ?? 0), 0) };
}

// Plan na kopii zachowuje układ i stan stosów przy braku miejsca. Wspólne
// wytwarzanie wybiera skałę, oblicza faktyczny wynik i sprawdza, czy po
// pobraniu składników zmieści się on w ekwipunku.
function planTool(inventory, tool, materials) {
    if (materials.rocks < tool.rocks || materials.sticks < tool.sticks) return null;
    const copyStacks = stacks => stacks.map(stack => stack && { ...stack });
    const draft = new Inventory({ slots: copyStacks(inventory.slots), craft: copyStacks(inventory.craft) });
    let result = null;
    craftFromInventory(draft, tool.recipe, 1, item => { result = item; });
    return result;
}

export function starterToolOptions(inventory) {
    const materials = starterMaterials(inventory);
    const options = TOOLS.map(tool => ({
        ...tool, result: planTool(inventory, tool, materials),
        missingRock: Math.max(0, tool.rocks - materials.rocks),
        missingStick: Math.max(0, tool.sticks - materials.sticks)
    }));
    return { materials, options };
}

export function craftStarterTool(inventory, id) {
    const tool = TOOLS.find(entry => entry.id === id);
    if (!tool || !planTool(inventory, tool, starterMaterials(inventory))) return null;
    let crafted = null;
    craftFromInventory(inventory, tool.recipe, 1, result => { crafted = result; });
    return crafted;
}
