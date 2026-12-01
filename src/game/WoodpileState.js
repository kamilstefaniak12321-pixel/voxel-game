// ------------------------------------------------------------
// DREWUTNIA - STOS POLAN (1.34.0, docs/drewno.md) - sam stan
//
// Stos to blok `woodpile` i wpis:
//    { x, y, z, axis: 'x' | 'z', logs: [{ wood, wet? }, ...] }
// logs - od spodu do wierzchu, najwyżej WOODPILE_CAPACITY (4 warstwy po
// 4 polana); wet - wilgotność polana 0-1 (items/moisture.js), suche
// polano pola nie ma. axis - w którą stronę leżą polana.
//
// Mielerz (1.51.0, items/metal.js, docs/metal.md): stos okryty ziemią
// i podpalony tli się - wpis ma wtedy pole kiln: { time, open } (sekundy
// tlenia i z tego odkryty). Gdy skończy, polan nie ma, a w polu coal
// jest liczba kawałków węgla drzewnego do zabrania.
//
// Polana na stosie schną jak na powietrzu (game/WoodDrying.js) i nie
// zajmują ekwipunku. Pod dachem nie mokną.
// ------------------------------------------------------------

import { CHUNK_HEIGHT, WORLD_BORDER } from '../config.js';
import { isFuelWood, fuelType } from './CampfireState.js';
import { KILN_SECONDS } from '../items/metal.js';

export const WOODPILE = 'woodpile';
export const WOODPILE_ROW = 4;
// Polana mają kwadratowy przekrój; cztery stykają się w jednym rzędzie.
export function logSlot(index) {
    return [(index % WOODPILE_ROW + .5) / WOODPILE_ROW - .5,
        (Math.floor(index / WOODPILE_ROW) + .5) / WOODPILE_ROW];
}
export const WOODPILE_CAPACITY = 16;

// Pełne warstwy stykają się bez przerw. Tylko ostatni rząd może być krótszy.
const pileShapes = [];
export function woodpileBoxes(pile, count) {
    const alongX = pile?.axis === 'x';
    const key = count * 2 + Number(alongX);
    if (pileShapes[key]) return pileShapes[key];
    const boxes = [];
    const complete = count - count % WOODPILE_ROW;
    if (complete) boxes.push([0, 0, 0, 1, complete / (WOODPILE_ROW * WOODPILE_ROW), 1]);
    if (count > complete) {
        const [start, height] = logSlot(complete);
        const [end] = logSlot(count - 1);
        const half = .5 / WOODPILE_ROW;
        const left = .5 + start - half, right = .5 + end + half;
        boxes.push(alongX ? [0, height - half, 1 - right, 1, height + half, 1 - left]
            : [left, height - half, 0, right, height + half, 1]);
    }
    return pileShapes[key] = boxes;
}

const clamp01 = (value) => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
const wetField = (wet) => (wet > 0 ? { wet } : {});

export function newWoodpile(x, y, z, axis = 'z') {
    return { x, y, z, axis: axis === 'x' ? 'x' : 'z', logs: [] };
}

// Stos z zapisu albo od innego gracza: tylko poprawne wartości.
export function restoreWoodpile(value) {
    if (!value || ![value.x, value.y, value.z].every(Number.isSafeInteger) || value.y < 0 || value.y >= CHUNK_HEIGHT ||
        value.x < -WORLD_BORDER || value.x >= WORLD_BORDER || value.z < -WORLD_BORDER || value.z >= WORLD_BORDER) return null;
    const pile = newWoodpile(value.x, value.y, value.z, value.axis);
    pile.logs = (Array.isArray(value.logs) ? value.logs : []).slice(0, WOODPILE_CAPACITY)
        .filter((log) => log && isFuelWood(log.wood))
        .map((log) => ({ wood: log.wood, ...wetField(clamp01(log.wet)) }));
    const coal = Math.floor(Number(value.coal));
    if (coal > 0 && pile.logs.length === 0) pile.coal = Math.min(WOODPILE_CAPACITY, coal);
    if (value.kiln && pile.logs.length > 0) {
        const number = (n) => Math.max(0, Number.isFinite(n) ? n : 0);
        pile.kiln = { time: number(value.kiln.time), open: number(value.kiln.open) };
    }
    return pile;
}

export const pileRoom = (pile) => WOODPILE_CAPACITY - pile.logs.length;

// Dokłada do `count` polan; zwraca, ile się zmieściło.
export function addLogs(pile, wood, count = 1, wet = 0) {
    if (!isFuelWood(wood) || pile.kiln || pile.coal > 0) return 0;
    const added = Math.max(0, Math.min(Math.floor(count), pileRoom(pile)));
    for (let i = 0; i < added; i++) pile.logs.push({ wood, ...wetField(clamp01(wet)) });
    return added;
}

// Zdejmuje z wierzchu polana tego samego gatunku co wierzchnie (najwyżej
// `count`). Zwraca stos { type, count, fresh? } albo null - wilgotność
// to średnia zdjętych (pole fresh to suchość, items/moisture.js).
export function takeLogs(pile, count = 1) {
    const top = pile.logs.at(-1);
    if (!top || !(count >= 1) || pile.kiln) return null;
    let taken = 0, wet = 0;
    while (taken < count && pile.logs.length > 0 && pile.logs.at(-1).wood === top.wood) {
        wet += pile.logs.pop().wet ?? 0;
        taken++;
    }
    return stackOf(top.wood, taken, wet / taken);
}

// Ile polan tego gatunku co wierzchnie leży na wierzchu pod rząd.
export function topRun(pile) {
    const top = pile.logs.at(-1);
    if (!top) return 0;
    let run = 0;
    for (let i = pile.logs.length - 1; i >= 0 && pile.logs[i].wood === top.wood; i--) run++;
    return run;
}

function stackOf(wood, count, wet) {
    return wet > 0 ? { type: fuelType(wood), count, fresh: Math.round((1 - wet) * 1000) / 1000 } : { type: fuelType(wood), count };
}

// Co wypada z rozebranego stosu: polana gatunkami, wilgotność - średnia.
export function woodpileDrops(pile) {
    if (!pile) return [];
    if (pile.coal > 0) return [{ type: 'charcoal', count: pile.coal }];
    const groups = new Map();
    for (const log of pile.logs) {
        const group = groups.get(log.wood) ?? { count: 0, wet: 0 };
        group.count++; group.wet += log.wet ?? 0;
        groups.set(log.wood, group);
    }
    return [...groups].map(([wood, group]) => stackOf(wood, group.count, group.wet / group.count));
}

// Średnia wilgotność stosu (0 - pusty albo suchy).
export function pileWet(pile) {
    return pile.logs.length ? pile.logs.reduce((sum, log) => sum + (log.wet ?? 0), 0) / pile.logs.length : 0;
}

// Podpis zawartości (obraz, gra ze znajomymi): gatunki i wilgotność co ćwierć.
export function pileSign(pile) {
    return `${pile.axis}:${pile.logs.map((log) => `${log.wood}${Math.round((log.wet ?? 0) * 4)}`).join(',')}${pile.kiln ? `:kiln${Math.floor(Math.min(0.99, pile.kiln.time / KILN_SECONDS) * 10)}` : ''}${pile.coal > 0 ? `:coal${pile.coal}` : ''}`;
}
