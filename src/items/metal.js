// ------------------------------------------------------------
// METAL METEORYTOWY (1.51.0, docs/metal.md, docs/drewno.md rozdział 5)
// - same zasady i liczby, bez świata.
//
// Droga do metalu łączy się z drewnem:
//
//   1. WĘGIEL DRZEWNY - z mielerza (stos drewna przysypany ziemią
//      i podpalony: tli się kilka minut) albo ze zwęglonych pni po
//      pożarze (blocks/burnt.js),
//   2. DYMARKA z gliny - tylko węgiel drzewny daje 1200°,
//   3. meteoryt → KĘS METALU → siekiera, kilof, łopata albo nóż.
//
// Jeden meteoryt to jedno narzędzie. Metal ma twardość 20: bierze każde
// drewno, nie zużywa się na żadnym, a siekiera jako jedyna ścina
// olbrzymy (pień 3 × 3 i grubszy).
//
// Stan w świecie: game/Woodpiles.js (mielerz), game/Bloomeries.js.
// ------------------------------------------------------------

import { woodTraits } from '../blocks/woodTraits.js';

export const METAL = 'meteoric';
export const INGOT = 'meteoric_iron';
export const ORE = 'meteorite';
export const COAL = 'charcoal';
export const METAL_HARDNESS = 20;
export const METAL_WORD = 'metalu meteorytowego';

// Narzędzia z metalu (osobno od narzędzi ze skał - items/stoneTools.js).
export const METAL_TOOL_KINDS = Object.freeze(['axe', 'pickaxe', 'shovel', 'knife']);
const LABELS = { axe: 'Siekiera meteorytowa', pickaxe: 'Kilof meteorytowy', shovel: 'Łopata meteorytowa', knife: 'Nóż meteorytowy' };
export const metalToolType = (tool) => `${tool}_${METAL}`;
export const METAL_TOOL_ITEMS = Object.freeze(Object.fromEntries(METAL_TOOL_KINDS.map((tool) => [metalToolType(tool),
    { name: `meteoric ${tool}`, label: LABELS[tool], icon: metalToolType(tool), tool, stone: METAL, category: 'narzedzia' }])));
export const METAL_ITEMS = Object.freeze({
    [INGOT]: { name: 'Meteoric Iron', label: 'Kęs metalu meteorytowego', icon: INGOT, category: 'narzedzia' },
    ...METAL_TOOL_ITEMS
});
export function isMetalTool(type) {
    return Object.hasOwn(METAL_TOOL_ITEMS, type ?? '');
}

// Siekiera z metalu tnie drzewo tyle razy szybciej (cios liczy się za tyle).
export const METAL_CHOP_POWER = 3;
// Kilof, łopata i siekiera z metalu kopią swoje bloki tyle razy szybciej
// niż kamienne (dodatek - docs/metal.md).
export const METAL_DIG_SPEED = 2;
// Pień tej grubości (w blokach) i grubszy bierze tylko metal.
export const GIANT_WIDTH = 3;
export function chopPower(type) {
    return isMetalTool(type) ? METAL_CHOP_POWER : 1;
}

// ---------------- Mielerz ----------------

// Tyle polan trzeba co najmniej, żeby stos dało się zapalić jako mielerz.
export const KILN_MIN_LOGS = 8;
// Tyle sekund tli się mielerz.
export const KILN_SECONDS = 240;
// Tyle sekund trzeba trzymać starter ognia (mielerz i dymarka).
export const LIGHT_SECONDS = 3;
// Okrycie: blok nad stosem i tyle z czterech boków musi być ziemią.
export const KILN_SIDES = 3;
// Gdy mielerz stał odkryty dłużej niż taką część czasu, drewno spłonęło.
export const KILN_RUINED = 0.5;
// Ile węgla daje jedno suche polano: twarde drewno więcej.
export const COAL_BASE = 0.35, COAL_PER_HARDNESS = 0.045;
// Namorzyn - najlepszy na węgiel (docs/drewno.md).
export const COAL_BONUS = { mangrove: 0.15 };
// Mokre polano daje mniej: przy pełnej wilgotności o tyle.
export const COAL_WET_LOSS = 0.5;

export function coalPerLog(wood, wet = 0) {
    const traits = woodTraits(wood);
    const dry = COAL_BASE + COAL_PER_HARDNESS * (traits?.hardness ?? 4) + (COAL_BONUS[wood] ?? 0);
    return Math.min(1, dry) * (1 - COAL_WET_LOSS * Math.max(0, Math.min(1, wet)));
}

// Ile węgla wyjdzie ze stosu polan [{ wood, wet? }]; `open` - jaką część
// czasu mielerz stał odkryty (0-1). 0 - wszystko spłonęło.
export function coalYield(logs, open = 0) {
    if (!logs?.length || open > KILN_RUINED) return 0;
    const sum = logs.reduce((total, log) => total + coalPerLog(log.wood, log.wet ?? 0), 0);
    return Math.max(1, Math.min(logs.length, Math.round(sum * (1 - Math.max(0, open)))));
}

// ---------------- Dymarka ----------------

export const BLOOMERY = 'bloomery';
export const BLOOMERY_LIT = 'bloomery_lit';
export const BLOOMERY_ID = 16307, BLOOMERY_LIT_ID = 16308;
// Tyle węgla drzewnego na jeden wytop i tyle sekund on trwa.
export const BLOOM_COAL = 8;
export const BLOOM_SECONDS = 180;
export const BLOOM_HEAT = 1200;

export function bloomeryBlocks() {
    const base = { name: 'Bloomery', label: 'Dymarka', sound: 'stone', solid: true, hardness: 1.6, category: 'narzedzia' };
    return {
        [BLOOMERY]: { ...base, id: BLOOMERY_ID, textures: { top: 'bloomery_top', bottom: 'bloomery_bottom', side: 'bloomery_side' } },
        [BLOOMERY_LIT]: { ...base, id: BLOOMERY_LIT_ID, name: 'Lit Bloomery', label: 'Dymarka (płonie)', inventory: false, creative: false,
            drops: BLOOMERY, pick: BLOOMERY, light: 12, lightColor: '#ff8a3c', textures: { top: 'bloomery_top_lit', bottom: 'bloomery_bottom', side: 'bloomery_side_lit' } }
    };
}
