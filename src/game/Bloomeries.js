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
import { getBlockId } from '../blocks/BlockRegistry.js';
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

    interact(hit, type, crouching = false) {
        const game = this.game;
        if (!hit?.hit || !isBloomery(hit.block.type)) return false;
        const inventory = game.inventory, adventure = game.mode === 'adventure';
        const bloomery = this.at(hit.block);

        if (bloomery.phase === 'burning') { this.notice(this.description(bloomery)); return true; }
        if (type === STARTER) return true;
        if (type === COAL && bloomery.phase === 'idle') {
            const room = BLOOM_COAL - bloomery.coal;
            if (room <= 0) { this.notice(`Węgla jest dość (${BLOOM_COAL}). ${bloomeryProblem(bloomery) ?? 'Rozpal starterem ognia (trzymaj PPM)'}`); return true; }
            const have = adventure ? inventory.selectedItem?.count ?? 0 : room;
            const added = Math.max(0, Math.min(room, crouching ? have : 1));
            if (added === 0) return true;
            if (adventure) inventory.take(inventory.selected, added);
            bloomery.coal += added;
            this.version++;
            game.playBlockSound?.('place', 'gravel', bloomery);
            this.notice(this.description(bloomery));
            return true;
        }
        if (type === ORE && bloomery.phase === 'idle') {
            if (bloomery.ore) { this.notice('W dymarce już leży meteoryt - na jeden wytop idzie jeden'); return true; }
            if (adventure) inventory.take(inventory.selected, 1);
            bloomery.ore = true;
            this.version++;
            game.playBlockSound?.('place', 'stone', bloomery);
            this.notice(this.description(bloomery));
            return true;
        }
        if (!type) {
            const give = (stack) => {
                if (inventory.addItem({ ...stack }) > 0) { this.notice('Ekwipunek pełny'); return false; }
                return true;
            };
            if (bloomery.phase === 'done') {
                if (!give({ type: INGOT, count: 1 })) return true;
                bloomery.phase = 'idle'; bloomery.time = 0;
                this.version++;
                game.playBlockSound?.('break', 'stone', bloomery);
                this.notice('Kęs metalu meteorytowego - starczy na jedno narzędzie: siekierę, kilof, łopatę albo nóż');
                game.achieve?.('ingotTaken', {});
            }
            // Pusta ręka: wyjmuje to, co włożono (najpierw meteoryt).
            else if (bloomery.ore) { if (give({ type: ORE, count: 1 })) { bloomery.ore = false; this.version++; this.notice(this.description(bloomery)); } }
            else if (bloomery.coal > 0) { if (give({ type: COAL, count: bloomery.coal })) { bloomery.coal = 0; this.version++; this.notice(this.description(bloomery)); } }
            else this.notice('Pusta dymarka: włóż meteoryt i 8 kawałków węgla drzewnego, rozpal starterem ognia');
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
