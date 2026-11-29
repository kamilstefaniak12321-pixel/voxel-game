// ------------------------------------------------------------
// DYMARKA (1.51.0, items/metal.js, docs/metal.md) - sam stan
//
// Dymarka to blok `bloomery` (płonąca: `bloomery_lit`) i wpis:
//    { x, y, z, coal, ore, phase: 'idle' | 'burning' | 'done', time }
// coal - kawałki węgla drzewnego (najwyżej BLOOM_COAL), ore - czy w środku
// leży meteoryt, time - sekundy wytopu. Po wytopie (done) w dymarce
// czeka kęs metalu.
// ------------------------------------------------------------

import { CHUNK_HEIGHT, WORLD_BORDER } from '../config.js';
import { BLOOM_COAL, BLOOM_SECONDS, COAL, ORE, INGOT } from '../items/metal.js';

export function newBloomery(x, y, z) {
    return { x, y, z, coal: 0, ore: false, phase: 'idle', time: 0 };
}

// Dymarka z zapisu albo od innego gracza: tylko poprawne wartości.
export function restoreBloomery(value) {
    if (!value || ![value.x, value.y, value.z].every(Number.isSafeInteger) || value.y < 0 || value.y >= CHUNK_HEIGHT ||
        value.x < -WORLD_BORDER || value.x >= WORLD_BORDER || value.z < -WORLD_BORDER || value.z >= WORLD_BORDER) return null;
    const bloomery = newBloomery(value.x, value.y, value.z);
    bloomery.coal = Math.max(0, Math.min(BLOOM_COAL, Math.floor(Number(value.coal)) || 0));
    bloomery.ore = value.ore === true;
    if (value.phase === 'done') { bloomery.phase = 'done'; bloomery.coal = 0; bloomery.ore = false; }
    else if (value.phase === 'burning' && bloomery.ore && bloomery.coal >= BLOOM_COAL) {
        bloomery.phase = 'burning';
        bloomery.time = Math.max(0, Math.min(BLOOM_SECONDS, Number.isFinite(value.time) ? value.time : 0));
    }
    return bloomery;
}

// Czego brakuje do wytopu (słowami) albo null.
export function bloomeryProblem(bloomery) {
    if (bloomery.phase === 'burning') return 'Dymarka już płonie';
    if (bloomery.phase === 'done') return 'W dymarce czeka kęs metalu - wyjmij go pustą ręką';
    if (!bloomery.ore) return 'Do dymarki włóż meteoryt (PPM meteorytem)';
    if (bloomery.coal < BLOOM_COAL) return `Do dymarki trzeba ${BLOOM_COAL} kawałków węgla drzewnego (jest ${bloomery.coal}) - PPM węglem`;
    return null;
}

// Co wypada z rozbitej dymarki (oprócz niej samej).
export function bloomeryDrops(bloomery) {
    if (!bloomery) return [];
    if (bloomery.phase === 'done') return [{ type: INGOT, count: 1 }];
    const drops = [];
    // Z płonącej zostaje sam meteoryt - węgiel już się pali.
    if (bloomery.coal > 0 && bloomery.phase !== 'burning') drops.push({ type: COAL, count: bloomery.coal });
    if (bloomery.ore) drops.push({ type: ORE, count: 1 });
    return drops;
}

// Podpis (gra ze znajomymi): wsad, etap i postęp wytopu (liczy go gospodarz).
export function bloomerySign(bloomery) {
    // (Od 1.51.2 z postępem co dziesiątą część - gość widział 0% do końca.)
    return `${bloomery.coal}:${bloomery.ore ? 1 : 0}:${bloomery.phase}${bloomery.phase === 'burning' ? Math.floor(Math.min(0.99, bloomery.time / BLOOM_SECONDS) * 10) : ''}`;
}
