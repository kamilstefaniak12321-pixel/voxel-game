// ------------------------------------------------------------
// DYMARKI W ŚWIECIE (1.51.0, docs/metal.md)
//
// Stan: BloomeryState.js, zasady i liczby: items/metal.js.
//
//   PPM węglem drzewnym   - dokłada kawałek (kucając: ile trzeba),
//   PPM meteorytem        - wkłada meteoryt,
//   starter ognia (PPM trzymany 3 s) - rozpala; wytop trwa 3 minuty,
//   PPM pustą ręką        - wyjmuje kęs metalu (albo to, co włożono),
//   PPM czymkolwiek innym - opis,
//   rozbicie              - oddaje dymarkę i to, co w niej było.
//
// Płonąca dymarka to blok `bloomery_lit` (świeci), dymi i sypie iskrami.
// ------------------------------------------------------------

import { newBloomery, restoreBloomery, bloomeryProblem, bloomeryDrops } from './BloomeryState.js';
import { BLOOMERY, BLOOMERY_LIT, BLOOM_COAL, BLOOM_SECONDS, BLOOM_HEAT, LIGHT_SECONDS, COAL, ORE, INGOT } from '../items/metal.js';
import { getBlockId, getBlockTypeById } from '../blocks/BlockRegistry.js';
import { fuelWood } from './CampfireState.js';

const keyOf = ({ x, y, z }) => `${x},${y},${z}`;
const STARTER = 'fire_starter';
const NOTICE_RANGE = 24;
export const isBloomery = (type) => type === BLOOMERY || type === BLOOMERY_LIT;

export class Bloomeries {

    constructor(game, saved = []) {
        this.game = game;
        this.bloomeries = new Map();
        this.version = 0;
        this.hold = { key: null, time: 0, noticeAt: 0, failed: false };
        for (const value of Array.isArray(saved) ? saved : []) {
            const bloomery = restoreBloomery(value);
            if (bloomery) this.bloomeries.set(keyOf(bloomery), bloomery);
        }
    }

    get(position) { return position ? this.bloomeries.get(keyOf(position)) : null; }
    // Wpis dymarki w tym miejscu - pusty, gdy go jeszcze nie ma.
    at(position) {
        let bloomery = this.get(position);
        if (!bloomery) { bloomery = newBloomery(position.x, position.y, position.z); this.bloomeries.set(keyOf(bloomery), bloomery); }
        return bloomery;
    }
    getState() { return [...this.bloomeries.values()].map((bloomery) => ({ ...bloomery })); }
    drops(position) { return [{ type: BLOOMERY, count: 1 }, ...bloomeryDrops(this.get(position))]; }
    changed() { this.version++; this.syncBlocks(); }
    notice(text) { this.game.onNotice?.(text); }
    near(bloomery, range = NOTICE_RANGE) {
        const pos = this.game.player?.pos;
        return Boolean(pos) && Math.hypot(pos.x - bloomery.x - 0.5, pos.y - bloomery.y, pos.z - bloomery.z - 0.5) < range;
    }

    description(bloomery) {
        if (bloomery.phase === 'done') return 'Dymarka wystygła: w środku kęs metalu meteorytowego - wyjmij pustą ręką';
        if (bloomery.phase === 'burning') {
            return `Dymarka płonie (${BLOOM_HEAT}°): wytop ${Math.min(99, Math.floor(bloomery.time / BLOOM_SECONDS * 100))}%, jeszcze ok. ${Math.max(1, Math.ceil((BLOOM_SECONDS - bloomery.time) / 60))} min`;
        }
        const ready = bloomery.ore && bloomery.coal >= BLOOM_COAL;
        return `Dymarka: węgiel drzewny ${bloomery.coal}/${BLOOM_COAL}, meteoryt ${bloomery.ore ? 'jest' : 'brak'}` +
            (ready ? ' - rozpal starterem ognia (trzymaj PPM)' : '');
    }

    // ---- Rdzeń: zmiany stanu, te same dla gracza u siebie i dla prośby gościa ----

    // Dokłada do `n` kawałków węgla; zwraca, ile weszło.
    addCoal(bloomery, n = 1) {
        if (bloomery.phase !== 'idle') return 0;
        const added = Math.max(0, Math.min(Math.floor(n), BLOOM_COAL - bloomery.coal));
        if (added > 0) { bloomery.coal += added; this.version++; }
        return added;
    }
    // Wkłada meteoryt; zwraca 1 albo 0.
    addOre(bloomery) {
        if (bloomery.phase !== 'idle' || bloomery.ore) return 0;
        bloomery.ore = true; this.version++;
        return 1;
    }
    // Wyjmuje to, co da się wyjąć: kęs, potem meteoryt, potem węgiel.
    // Zwraca stos { type, count } albo null.
    takeOut(bloomery) {
        if (bloomery.phase === 'burning') return null;
        let stack = null;
        if (bloomery.phase === 'done') { bloomery.phase = 'idle'; bloomery.time = 0; stack = { type: INGOT, count: 1 }; }
        else if (bloomery.ore) { bloomery.ore = false; stack = { type: ORE, count: 1 }; }
        else if (bloomery.coal > 0) { stack = { type: COAL, count: bloomery.coal }; bloomery.coal = 0; }
        if (stack) this.version++;
        return stack;
    }
    // Wkłada z powrotem to, co nie zmieściło się w ekwipunku.
    putBack(bloomery, stack) {
        if (stack.type === INGOT) bloomery.phase = 'done';
        else if (stack.type === ORE) bloomery.ore = true;
        else bloomery.coal = Math.min(BLOOM_COAL, bloomery.coal + stack.count);
        this.version++;
    }

    // Prośba gościa (Game.stationRequest): gospodarz zmienia stan i mówi,
    // ile weszło albo co wyjęto. Dwóch graczy naraz nie dostanie tego samego.
    serve(position, op, n = 1) {
        const world = this.game.world;
        if (!isBloomery(getBlockTypeById(world.getBlockId(position.x, position.y, position.z)))) return { ok: false };
        const bloomery = this.at(position);
        if (op === 'coal') return { ok: true, used: this.addCoal(bloomery, n) };
        if (op === 'ore') return { ok: true, used: this.addOre(bloomery) };
        if (op === 'take') { const stack = this.takeOut(bloomery); return { ok: true, items: stack ? [stack] : [] }; }
        return { ok: false };
    }

    // Gracz dostał kęs / wsad z dymarki.
    tookOut(stack) {
        if (stack.type !== INGOT) return;
        this.notice('Kęs metalu meteorytowego - starczy na jedno narzędzie: siekierę, kilof, łopatę albo nóż');
        this.game.achieve?.('ingotTaken', {});
    }

    // U gościa: wkład i odbiór załatwia gospodarz (bez tego dwóch graczy
    // odbierało ten sam kęs, a z dwóch wkładów zostawał jeden).
    interactRemote(bloomery, type, crouching) {
        const game = this.game, inventory = game.inventory, adventure = game.mode === 'adventure';
        if (this.waiting) return true;
        const ask = (op, n, done) => {
            this.waiting = true;
            game.net.station({ k: 'bloomery', x: bloomery.x, y: bloomery.y, z: bloomery.z, op, n }, (result) => { this.waiting = false; done(result ?? { ok: false }); });
        };
        if (type === COAL || type === ORE) {
            const have = adventure ? inventory.count(type) : BLOOM_COAL;
            const n = type === ORE ? 1 : Math.max(1, Math.min(BLOOM_COAL, crouching ? have : 1));
            ask(type === ORE ? 'ore' : 'coal', n, (result) => {
                const used = Math.max(0, Math.min(n, Math.floor(Number(result.used)) || 0));
                if (used === 0) { this.notice(type === ORE ? 'Meteoryt nie wszedł - w dymarce już jest albo właśnie płonie' : 'Węgiel nie wszedł - dymarka jest pełna albo właśnie płonie'); return; }
                if (adventure) inventory.remove(type, used);
                game.playBlockSound?.('place', type === ORE ? 'stone' : 'gravel', bloomery);
                this.notice(type === ORE ? 'Meteoryt włożony do dymarki' : `Węgiel dołożony do dymarki: ${used}`);
            });
            return true;
        }
        if (!type) {
            ask('take', 1, (result) => {
                const items = Array.isArray(result.items) ? result.items : [];
                if (items.length === 0) { this.notice(this.description(bloomery)); return; }
                for (const stack of items) {
                    if (![INGOT, ORE, COAL].includes(stack?.type) || !(stack.count >= 1)) continue;
                    const left = inventory.addItem({ type: stack.type, count: Math.min(BLOOM_COAL, Math.floor(stack.count)) });
                    // Nie zmieściło się: leży u stóp.
                    if (left > 0) game.drops?.spawn(stack.type, left, { x: game.player.pos.x, y: game.player.pos.y + 1, z: game.player.pos.z }, { x: 0, y: 1, z: 0 });
                    game.playBlockSound?.('break', 'stone', bloomery);
                    this.tookOut(stack);
                }
            });
            return true;
        }
        return null;
    }

    interact(hit, type, crouching = false) {
        const game = this.game;
        if (!hit?.hit || !isBloomery(hit.block.type)) return false;
        const inventory = game.inventory, adventure = game.mode === 'adventure';
        const bloomery = this.at(hit.block);

        if (bloomery.phase === 'burning') { this.notice(this.description(bloomery)); return true; }
        if (type === STARTER) return true;
        if (game.net?.isClient) {
            const handled = this.interactRemote(bloomery, type, crouching);
            if (handled !== null) return handled;
        }
        else if (type === COAL && bloomery.phase === 'idle') {
            const room = BLOOM_COAL - bloomery.coal;
            if (room <= 0) { this.notice(`Węgla jest dość (${BLOOM_COAL}). ${bloomeryProblem(bloomery) ?? 'Rozpal starterem ognia (trzymaj PPM)'}`); return true; }
            const have = adventure ? inventory.selectedItem?.count ?? 0 : room;
            const added = this.addCoal(bloomery, crouching ? have : 1);
            if (added === 0) return true;
            if (adventure) inventory.take(inventory.selected, added);
            game.playBlockSound?.('place', 'gravel', bloomery);
            this.notice(this.description(bloomery));
            return true;
        }
        else if (type === ORE && bloomery.phase === 'idle') {
            if (!this.addOre(bloomery)) { this.notice('W dymarce już leży meteoryt - na jeden wytop idzie jeden'); return true; }
            if (adventure) inventory.take(inventory.selected, 1);
            game.playBlockSound?.('place', 'stone', bloomery);
            this.notice(this.description(bloomery));
            return true;
        }
        else if (!type) {
            const stack = this.takeOut(bloomery);
            if (!stack) { this.notice('Pusta dymarka: włóż meteoryt i 8 kawałków węgla drzewnego, rozpal starterem ognia'); return true; }
            if (inventory.addItem({ ...stack }) > 0) { this.putBack(bloomery, stack); this.notice('Ekwipunek pełny'); return true; }
            game.playBlockSound?.('break', 'stone', bloomery);
            if (stack.type === INGOT) this.tookOut(stack);
            else this.notice(this.description(bloomery));
            return true;
        }
        // Z kucnięciem i blokiem w ręce - blok staje obok (jak przy skrzyni).
        if (crouching) return false;
        if (fuelWood(type)) this.notice(`Drewno nie da ${BLOOM_HEAT}° - do dymarki idzie tylko węgiel drzewny (z mielerza albo ze zwęglonych pni)`);
        else this.notice(this.description(bloomery));
        return true;
    }

    // Rozpala dymarkę. force - bez sprawdzania wsadu (komenda). Zwraca powód odmowy albo null.
    light(bloomery, force = false) {
        if (force && bloomery.phase !== 'burning') { bloomery.phase = 'idle'; bloomery.ore = true; bloomery.coal = BLOOM_COAL; }
        const problem = bloomeryProblem(bloomery);
        if (problem) return problem;
        bloomery.phase = 'burning'; bloomery.time = 0;
        this.version++;
        this.syncBlocks();
        return null;
    }

    finish(bloomery) {
        bloomery.phase = 'done'; bloomery.time = 0; bloomery.coal = 0; bloomery.ore = false;
        this.version++;
        this.syncBlocks();
        if (this.near(bloomery)) {
            this.notice('Dymarka się wypaliła - w środku jest kęs metalu meteorytowego. Wyjmij go pustą ręką.');
            this.game.sounds?.play('sizzle', { position: { x: bloomery.x + 0.5, y: bloomery.y + 0.5, z: bloomery.z + 0.5 }, pitch: 0.5 });
        }
        this.game.achieve?.('metalSmelted', { near: this.near(bloomery) });
    }

    // Blok w świecie ma zgadzać się ze stanem: płonąca świeci.
    syncBlocks() {
        const world = this.game.world, idle = getBlockId(BLOOMERY), lit = getBlockId(BLOOMERY_LIT);
        if (this.game.net?.isClient) return;
        for (const bloomery of this.bloomeries.values()) {
            if (!world.getChunk(world.toChunkCoord(bloomery.x), world.toChunkCoord(bloomery.z))) continue;
            const id = world.getBlockId(bloomery.x, bloomery.y, bloomery.z), want = bloomery.phase === 'burning' ? lit : idle;
            if ((id === idle || id === lit) && id !== want) world.setBlock(bloomery.x, bloomery.y, bloomery.z, bloomery.phase === 'burning' ? BLOOMERY_LIT : BLOOMERY);
        }
    }

    burn(seconds, effects = false) {
        const game = this.game, world = game.world;
        for (const bloomery of this.bloomeries.values()) {
            if (bloomery.phase !== 'burning') continue;
            if (!world.getChunk(world.toChunkCoord(bloomery.x), world.toChunkCoord(bloomery.z))) continue;
            if (effects && Math.random() < seconds * 6) {
                game.campfires?.renderer?.emit({ x: bloomery.x, y: bloomery.y + 0.45, z: bloomery.z }, Math.random() < 0.35, null, 0.7);
            }
            // Czas liczy gospodarz - gość dostaje wynik.
            if (game.net?.isClient) continue;
            bloomery.time += seconds;
            if (bloomery.time >= BLOOM_SECONDS) this.finish(bloomery);
        }
    }
    advance(seconds) { if (seconds > 0) this.burn(seconds); }

    // Starter ognia trzymany na dymarce.
    updateHold(dt, holding) {
        const game = this.game, hit = game.currentHit, hold = this.hold;
        const aimed = holding && hit?.hit && isBloomery(hit.block.type) && game.selectedBlock === STARTER;
        if (!aimed) { hold.key = null; hold.time = 0; return; }
        const bloomery = this.at(hit.block), key = keyOf(bloomery);
        if (hold.key !== key) { hold.key = key; hold.time = 0; hold.noticeAt = 0; hold.failed = false; }
        if (hold.failed) return;
        if (hold.time === 0) {
            const problem = game.net?.isClient ? 'Dymarkę może rozpalić tylko gospodarz gry' : bloomeryProblem(bloomery);
            if (problem) { hold.failed = true; this.notice(problem); return; }
        }
        hold.time += dt;
        if (hold.time < LIGHT_SECONDS) {
            if (hold.time >= hold.noticeAt) { hold.noticeAt = hold.time + 0.5; this.notice(`Rozpalanie dymarki: ${Math.round(hold.time / LIGHT_SECONDS * 100)}% — trzymaj PPM`); }
            return;
        }
        hold.failed = true;
        const problem = this.light(bloomery);
        if (problem) { this.notice(problem); return; }
        this.notice(`Dymarka płonie - ${BLOOM_HEAT}°. Za ${Math.round(BLOOM_SECONDS / 60)} minuty będzie kęs metalu.`);
        game.sounds?.play('sizzle', { position: { x: bloomery.x + 0.5, y: bloomery.y + 0.5, z: bloomery.z + 0.5 }, pitch: 0.6 });
        game.achieve?.('bloomeryLit', {});
    }

    update(dt, holding = false) {
        const game = this.game, world = game.world, idle = getBlockId(BLOOMERY), lit = getBlockId(BLOOMERY_LIT);
        for (const [key, bloomery] of this.bloomeries) {
            if (!world.getChunk(world.toChunkCoord(bloomery.x), world.toChunkCoord(bloomery.z))) continue;
            const id = world.getBlockId(bloomery.x, bloomery.y, bloomery.z);
            if (id !== idle && id !== lit) { this.bloomeries.delete(key); this.version++; }
        }
        this.updateHold(dt, holding);
        this.burn(dt, true);
    }

    dispose() { this.bloomeries.clear(); }

}
