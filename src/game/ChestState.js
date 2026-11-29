import { CHUNK_HEIGHT, WORLD_BORDER } from '../config.js';
import { cleanItem } from './Inventory.js';
import { makeItem, withCount, sameBatch, blend, stackSize } from '../items/freshness.js';

export const CHEST_COLUMNS = 9;
export const CHEST_ROWS = 3;
export const CHEST_CELLS = CHEST_COLUMNS * CHEST_ROWS;

// Światy do 1.53.0 miały 12 przegródek, każdą ze spodem i wierzchem.
const LEGACY_CELLS = 12;

export function newChest(x, y, z) {
    return { x, y, z, slots: Array(CHEST_CELLS).fill(null) };
}

export function restoreChest(value) {
    if (!value || ![value.x, value.y, value.z].every(Number.isSafeInteger) || value.y < 0 || value.y >= CHUNK_HEIGHT ||
        value.x < -WORLD_BORDER || value.x >= WORLD_BORDER || value.z < -WORLD_BORDER || value.z >= WORLD_BORDER) return null;
    const chest = newChest(value.x, value.y, value.z);
    if (Array.isArray(value.slots)) {
        for (let cell = 0; cell < CHEST_CELLS; cell++) chest.slots[cell] = cleanItem(value.slots[cell]);
    } else if (Array.isArray(value.layers)) {
        // Stałe indeksy zachowują osobne stosy, ich kolejność i wolne miejsca.
        // Odczyt nowego formatu powyżej nie powtarza migracji.
        for (let cell = 0; cell < LEGACY_CELLS; cell++) {
            chest.slots[cell] = cleanItem(value.layers[0]?.[cell]);
            chest.slots[LEGACY_CELLS + cell] = cleanItem(value.layers[1]?.[cell]);
        }
    }
    return chest;
}

export function chestState(chest) {
    return { x: chest.x, y: chest.y, z: chest.z,
        slots: chest.slots.map(item => item ? withCount(item, item.count) : null) };
}

export function visibleItem(chest, cell) {
    return chest.slots[cell] ?? null;
}

export function isChestEmpty(chest) {
    return !chest || chest.slots.every(item => !item);
}

export function chestItemCount(chest) {
    return chest.slots.filter(Boolean).length;
}

export function takeFromCell(chest, cell, count = Infinity) {
    const item = visibleItem(chest, cell);
    if (!item) return null;
    const taken = Math.min(item.count, Math.floor(count));
    if (!(taken > 0)) return null;
    if (taken === item.count) chest.slots[cell] = null;
    else item.count -= taken;
    return withCount(item, taken);
}

// Zwraca to, co po odłożeniu rzeczy zostaje w ręce.
export function putIntoCell(chest, cell, held, count = Infinity) {
    if (!held || !Number.isInteger(cell) || cell < 0 || cell >= CHEST_CELLS) return held;
    const amount = Math.min(held.count, Math.floor(count), stackSize(held.type));
    if (!(amount > 0)) return held;
    const current = chest.slots[cell];
    if (!current) {
        chest.slots[cell] = withCount(held, amount);
        held.count -= amount;
    } else if (current.type === held.type && stackSize(held.type) > 1) {
        // Ręczne łączenie uśrednia świeżość. Szybki transfer dobiera partię.
        const moved = Math.min(amount, stackSize(held.type) - current.count);
        blend(current, moved, held.fresh);
        held.count -= moved;
    } else {
        if (amount !== held.count) return held;
        chest.slots[cell] = withCount(held, amount);
        return current;
    }
    return held.count > 0 ? held : null;
}

// Shift + klik: najpierw zgodne stosy, potem puste pola w kolejności siatki.
export function insertIntoChest(chest, type, count, fresh, look) {
    let left = count;
    const limit = stackSize(type);
    for (const item of chest.slots) {
        if (left <= 0) break;
        if (item && item.count < limit && sameBatch(item, type, fresh, look)) {
            const moved = Math.min(left, limit - item.count);
            blend(item, moved, fresh);
            left -= moved;
        }
    }
    for (let cell = 0; cell < CHEST_CELLS && left > 0; cell++) {
        if (chest.slots[cell]) continue;
        const moved = Math.min(left, limit);
        chest.slots[cell] = makeItem(type, moved, fresh, look);
        left -= moved;
    }
    return left;
}
