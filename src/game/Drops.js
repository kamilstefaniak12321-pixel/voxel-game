// ------------------------------------------------------------
// WYRZUCONE PRZEDMIOTY (0.100.0)
//
// Pomysł Kamila: przedmiotu z ekwipunku da się pozbyć - wyrzucony (klawisz
// Q, albo kliknięcie poza oknem ekwipunku) leży w świecie jako
// pomniejszony model i można go podnieść, wchodząc na niego.
//
// Sama logika (bez rysowania - rendering/DropRenderer.js):
//   throwFromPlayer(type, count) - rzut przed siebie,
//   spawn(type, count, pozycja, prędkość) - przedmiot w świecie,
//   update(dt)   - spadanie, leżenie, podnoszenie, sklejanie stosów,
//   getState()   - do zapisu świata (worldInfo.drops).
//
// Jeden wpis: { id, type, count, x, y, z, vx, vy, vz, rest, age, wait }.
//   rest - leży (nie liczymy mu fizyki),
//   wait - ile sekund jeszcze nie da się go podnieść (żeby wyrzucony
//          przedmiot nie wrócił od razu do ręki),
//   dry  - ile sekund mokra gliniana rzecz schła już na słońcu (1.1.0 -
//          items/clay.js): po DRY_SECONDS zamienia się w suchą,
//   ret  - ile sekund len, pokrzywa albo kora lipowa moczy się w wodzie
//          (1.27.0 - items/clothing.js): po RET_SECONDS włókno puszcza,
//   look - wygląd ubrania (1.27.0).
//
// Przedmiot nie znika z czasem - leży, dopóki ktoś go nie podniesie.
// Gdy jest ich za dużo (DROP_LIMIT), znikają najstarsze.
//
// Gra ze znajomymi: wpisy rozsyła StateSync (net/StateSync.js, system
// 'drops') - każdy widzi leżące przedmioty i może je podnieść.
// ------------------------------------------------------------

import { CHUNK_HEIGHT, WORLD_BORDER } from '../config.js';
import { itemExists, currentType } from '../items/ItemRegistry.js';
import { isLiquidId } from '../blocks/BlockRegistry.js';
import { blockCollisionExtent } from '../world/BlockCollision.js';
import { STACK_SIZE } from './Inventory.js';
import { sunDries, DRY_SECONDS, DRY_SKY_LIGHT } from '../items/clay.js';
import { driesInto } from '../items/drying.js';
import { makeItem, sameBatch, blend, stackSize } from '../items/freshness.js';
import { isGarment, cleanLook, retsInto, RET_SECONDS } from '../items/clothing.js';

// Z jakiej odległości (bloki) gracz podnosi przedmiot.
export const DROP_PICKUP_RADIUS = 1.4;
// Tyle sekund wyrzucony przedmiot nie wraca do tego, kto go wyrzucił.
export const DROP_THROW_WAIT = 1.5;
// Cudzy albo wczytany przedmiot - krótka chwila, zanim da się go podnieść.
export const DROP_WAIT = 0.4;
// Leżące obok siebie takie same przedmioty łączą się w jeden stos.
export const DROP_MERGE_RADIUS = 0.9;
// Najwięcej leżących przedmiotów w świecie.
export const DROP_LIMIT = 400;

// Rzut: prędkość do przodu i w górę (bloki na sekundę).
const THROW_SPEED = 5.2;
const THROW_LIFT = 2.4;
const GRAVITY = 22;
// Połowa szerokości i wysokość przedmiotu (do kolizji).
const HALF = 0.14;
const MERGE_SECONDS = 0.5;

const finite = (value, fallback = 0) => (Number.isFinite(value) ? value : fallback);

let counter = 0;

// Niepowtarzalna nazwa wpisu (także między graczami w jednej grze).
function newId() {
    counter = (counter + 1) % 1e6;
    return `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}${counter.toString(36)}`;
}

// Łup ze strąconej korony ma jednego właściciela w sieci (gospodarza).
// Rozpoznajemy ID również po usunięciu stosu, żeby opóźniony stan go nie odtworzył.
export const isForagedId = id => typeof id === 'string' && /^tree_[a-z0-9]{4,32}$/.test(id);

// Wpis z zapisu albo od innego gracza - albo null, gdy jest uszkodzony.
export function restoreDrop(value) {
    if (!value || typeof value !== 'object') return null;
    const type = currentType(value.type);
    if (!itemExists(type)) return null;
    const count = Math.floor(value.count);
    if (!(count >= 1)) return null;
    const { x, y, z } = value;
    if (![x, y, z].every(Number.isFinite) || y < -8 || y > CHUNK_HEIGHT + 64 ||
        Math.abs(x) > WORLD_BORDER || Math.abs(z) > WORLD_BORDER) return null;
    const id = typeof value.id === 'string' && (/^[a-z0-9]{4,32}$/.test(value.id) || isForagedId(value.id)) ? value.id : newId();
    return {
        id, type, count: Math.min(count, STACK_SIZE * 4), x, y, z,
        vx: finite(value.vx), vy: finite(value.vy), vz: finite(value.vz),
        rest: value.rest === true, age: 0, wait: DROP_WAIT,
        dry: Math.max(0, Math.min(DRY_SECONDS, finite(value.dry))),
        ret: Math.max(0, Math.min(RET_SECONDS, finite(value.ret))),
        ...freshField(type, value.fresh),
        ...lookField(type, value.look)
    };
}

// Świeżość psującego się jedzenia (items/freshness.js) - pole wpisu.
function freshField(type, fresh) {
    const item = makeItem(type, 1, Number(fresh));
    return item.fresh === undefined ? {} : { fresh: Math.round(item.fresh * 1000) / 1000 };
}

// Wygląd ubrania (items/clothing.js) - pole wpisu.
function lookField(type, look) {
    return isGarment(type) ? { look: cleanLook(look) } : {};
}

// To, co idzie do zapisu i do innych graczy.
export function dropState(drop) {
    const round = (value) => Math.round(value * 100) / 100;
    return {
        id: drop.id, type: drop.type, count: drop.count,
        x: round(drop.x), y: round(drop.y), z: round(drop.z),
        vx: round(drop.vx), vy: round(drop.vy), vz: round(drop.vz), rest: drop.rest,
        ...(drop.dry > 0 ? { dry: Math.round(drop.dry) } : {}),
        ...(drop.ret > 0 ? { ret: Math.round(drop.ret) } : {}),
        ...freshField(drop.type, drop.fresh),
        ...lookField(drop.type, drop.look)
    };
}

export class Drops {

    // saved - worldInfo.drops (albo nic).
    constructor(game, saved = []) {
        this.game = game;
        this.drops = new Map();
        this.version = 0;
        this.mergeIn = MERGE_SECONDS;
        this.pendingClaims = new Set();
        // Rysowanie (DropRenderer) - ustawia Game; w testach null.
        this.renderer = null;
        for (const value of Array.isArray(saved) ? saved.slice(0, DROP_LIMIT) : []) {
            const drop = restoreDrop(value);
            if (drop) this.drops.set(drop.id, drop);
        }
    }

    getState() { return [...this.drops.values()].map(dropState); }

    // Zmiana z sieci (StateSync).
    changed() { this.version++; }

    // Nowy przedmiot w świecie. position - { x, y, z } (dół przedmiotu),
    // velocity - { x, y, z } albo nic. Zwraca wpis.
    // fresh - świeżość jedzenia (pominięte: świeże), look - wygląd ubrania.
    spawn(type, count, position, velocity = null, wait = DROP_WAIT, fresh, look, id = newId()) {
        if (!itemExists(type) || !(count >= 1)) return null;
        const drop = {
            id, type, count: Math.floor(count),
            x: position.x, y: position.y, z: position.z,
            vx: velocity?.x ?? 0, vy: velocity?.y ?? 0, vz: velocity?.z ?? 0,
            rest: false, age: 0, wait, dry: 0, ret: 0,
            ...freshField(type, fresh),
            ...lookField(type, look)
        };
        this.drops.set(drop.id, drop);
        // Za dużo przedmiotów: znikają najstarsze (Map trzyma kolejność).
        while (this.drops.size > DROP_LIMIT) this.drops.delete(this.drops.keys().next().value);
        this.version++;
        return drop;
    }

    spawnForaged(type, count, position, velocity = null) {
        return this.spawn(type, count, position, velocity, DROP_WAIT, undefined, undefined, 'tree_' + newId());
    }

    // Tylko gospodarz odejmuje tę część stosu, która zmieści się gościowi.
    claimForaged(id, room, player) {
        const drop = this.drops.get(id);
        if (!player || !isForagedId(id) || !Number.isSafeInteger(room) || room < 1) return null;
        if (!drop) return { ok: false, missing: true };
        if (drop.wait > 0) return null;
        const distance = Math.hypot(drop.x - player.x, (drop.y - player.y - 0.8) * 0.7, drop.z - player.z);
        if (distance > DROP_PICKUP_RADIUS + 0.75) return null;
        const count = Math.min(room, drop.count);
        drop.count -= count;
        if (!drop.count) this.drops.delete(id);
        this.version++;
        return { ok: true, item: drop.type, count, fresh: drop.fresh, remaining: drop.count };
    }

    requestPickup(drop) {
        if (this.pendingClaims.has(drop.id)) return;
        const { inventory, net } = this.game;
        const room = inventory.room(drop.type, drop.fresh, drop.look);
        if (room < 1) return;
        this.pendingClaims.add(drop.id);
        net.gather({ k: 'drop', drop: drop.id, room }, result => {
            this.pendingClaims.delete(drop.id);
            // Gospodarz może jeszcze widzieć przedmiot w powietrzu.
            drop.wait = DROP_WAIT;
            if (result.missing && this.drops.delete(drop.id)) this.version++;
            if (!result.ok || result.item !== drop.type || !(result.count > 0)) return;
            const left = inventory.add(result.item, result.count, 0, inventory.slots.length, result.fresh);
            if (left) this.throwFromPlayer(result.item, left, result.fresh);
            this.pickedUp(result.item, result.count - left);
            const current = this.drops.get(drop.id);
            if (!result.remaining) this.drops.delete(drop.id);
            else if (current) current.count = result.remaining;
            this.version++;
        });
    }

    pickedUp(type, count) {
        if (count < 1) return;
        this.game.sounds?.play('harvest', { volume: 0.5, pitch: 1.25 });
        this.game.achieve?.('pickedUp', { type, count });
    }

    // Rzut przed siebie z wysokości oczu: tam, gdzie gracz patrzy.
    throwFromPlayer(type, count, fresh, look) {
        const player = this.game.player;
        const yaw = player.yaw, pitch = player.pitch ?? 0;
        const flat = Math.cos(pitch);
        const direction = { x: -Math.sin(yaw) * flat, y: Math.sin(pitch), z: -Math.cos(yaw) * flat };
        const position = {
            x: player.pos.x + direction.x * 0.35,
            y: player.pos.y + (player.eyeHeight ?? 1.6) - 0.35,
            z: player.pos.z + direction.z * 0.35
        };
        // Twarzą przy ścianie: przedmiot startuje z miejsca gracza, nie ze
        // środka bloku.
        if (this.solid(position.x, position.y, position.z)) {
            position.x = player.pos.x;
            position.z = player.pos.z;
            if (this.solid(position.x, position.y, position.z)) {
                position.x -= direction.x * HALF;
                position.z -= direction.z * HALF;
            }
        }
        return this.spawn(type, count, position, {
            x: direction.x * THROW_SPEED + (player.vel?.x ?? 0) * 0.5,
            y: direction.y * THROW_SPEED + THROW_LIFT,
            z: direction.z * THROW_SPEED + (player.vel?.z ?? 0) * 0.5
        }, DROP_THROW_WAIT, fresh, look);
    }

    // Wyrzucenie z wybranego miejsca paska: jedna sztuka albo cały stos.
    // Zwraca true, gdy coś wyrzucono.
    throwSelected(all = false) {
        const inventory = this.game.inventory;
        const item = inventory.selectedItem;
        if (!item) return false;
        const count = all ? item.count : 1;
        if (!this.throwFromPlayer(item.type, count, item.fresh, item.look)) return false;
        inventory.take(inventory.selected, count);
        this.game.sounds?.play('harvest', { volume: 0.45, pitch: 0.75 });
        this.game.achieve?.('dropped', { type: item.type, count });
        return true;
    }

    solid(x, y, z) {
        return blockCollisionExtent(this.game.world, x - HALF, y, z - HALF, x + HALF, y + HALF * 2, z + HALF) !== null;
    }

    // Fizyka jednego przedmiotu: grawitacja, kolizje osobno w każdej osi.
    move(drop, dt) {
        const world = this.game.world;
        // Niewczytany teren: przedmiot czeka w powietrzu (nie przeleci przez ziemię).
        if (world.getChunk && !world.getChunk(world.toChunkCoord(Math.floor(drop.x)), world.toChunkCoord(Math.floor(drop.z)))) {
            const net = this.game.net;
            // Przy koronie odwiedzonej wyłącznie przez gościa gospodarz też
            // musi policzyć lot, żeby mógł później przyznać leżący przedmiot.
            if (!isForagedId(drop.id) || !net?.isHost || !net.guestList.some(({ state }) =>
                state && Math.abs(drop.x - state.x) < 24 && Math.abs(drop.z - state.z) < 24)) return;
            world.ensureColumnLoaded(drop.x, drop.z);
        }

        const inWater = isLiquidId(world.getBlockId(Math.floor(drop.x), Math.floor(drop.y + 0.1), Math.floor(drop.z)));
        drop.vy -= GRAVITY * dt * (inWater ? 0.25 : 1);
        if (inWater) {
            const drag = Math.max(0, 1 - 4 * dt);
            drop.vx *= drag; drop.vz *= drag;
            drop.vy = Math.max(drop.vy * drag, -1.2);
        }

        // Krótkie kroki, żeby szybki przedmiot nie przeskoczył cienkiej ściany.
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(drop.vx), Math.abs(drop.vy), Math.abs(drop.vz)) * dt / 0.4));
        const step = dt / steps;

        for (let i = 0; i < steps; i++) {
            // Badamy cały odcinek przebytej drogi, także przy cienkich
            // płytach i półkach pomiędzy początkiem a końcem kroku.
            if (drop.vx) {
                const nx = drop.x + drop.vx * step;
                const edge = Math.sign(drop.vx) * HALF;
                const wall = blockCollisionExtent(world, Math.min(drop.x, nx) + edge, drop.y, drop.z - HALF,
                    Math.max(drop.x, nx) + edge, drop.y + HALF * 2, drop.z + HALF, 0, drop.vx);
                drop.x = wall === null ? nx : wall - edge;
                if (wall !== null) drop.vx = 0;
            }
            if (drop.vz) {
                const nz = drop.z + drop.vz * step;
                const edge = Math.sign(drop.vz) * HALF;
                const wall = blockCollisionExtent(world, drop.x - HALF, drop.y, Math.min(drop.z, nz) + edge,
                    drop.x + HALF, drop.y + HALF * 2, Math.max(drop.z, nz) + edge, 2, drop.vz);
                drop.z = wall === null ? nz : wall - edge;
                if (wall !== null) drop.vz = 0;
            }
            const ny = drop.y + drop.vy * step;
            const edge = drop.vy > 0 ? HALF * 2 : 0;
            const surface = blockCollisionExtent(world, drop.x - HALF, Math.min(ny, drop.y) + edge, drop.z - HALF,
                drop.x + HALF, Math.max(ny, drop.y) + edge, drop.z + HALF, 1, drop.vy);
            if (surface === null) drop.y = ny;
            else if (drop.vy <= 0) {
                drop.y = surface;
                drop.vy = 0;
                drop.vx *= 0.5; drop.vz *= 0.5;
                if (Math.hypot(drop.vx, drop.vz) < 0.3) {
                    drop.vx = 0; drop.vz = 0; drop.rest = true;
                    this.version++;
                    return;
                }
            }
            else {
                drop.y = surface - edge;
                drop.vy = 0;
            }
        }

        // Poniżej świata nic nie ma - przedmiot wraca na dno.
        if (drop.y < -4) { drop.y = 0; drop.vy = 0; drop.rest = true; this.version++; }
    }

    // SUSZENIE GLINY (1.1.0). Mokry kubek albo cegła schnie, gdy leży
    // w dzień pod gołym niebem i nie w wodzie; po DRY_SECONDS zamienia
    // się w suchą rzecz (cały stos naraz).
    updateDrying(drop, dt) {
        const into = driesInto(drop.type);
        if (!into || !drop.rest) return;
        const game = this.game, world = game.world;
        if (!sunDries(game.time?.days ?? 0.5)) return;
        const x = Math.floor(drop.x), y = Math.floor(drop.y + 0.1), z = Math.floor(drop.z);
        if (isLiquidId(world.getBlockId(x, y, z))) return;
        if ((world.getLight?.(x, y, z)?.sky ?? 15) < DRY_SKY_LIGHT) return;
        drop.dry = (drop.dry ?? 0) + dt;
        if (drop.dry < DRY_SECONDS) return;
        drop.type = into;
        drop.dry = 0;
        delete drop.fresh;
        this.version++;
        game.achieve?.('dried', { type: into, count: drop.count });
    }

    // MOCZENIE (1.27.0, items/clothing.js). Wiązka lnu, pokrzywa albo
    // kora lipowa leżąca w wodzie po RET_SECONDS zamienia się w moczony
    // len, moczoną pokrzywę albo łyko (cały stos naraz). Wyjęta z wody
    // przed czasem - zaczyna od nowa.
    updateRetting(drop, dt) {
        const into = retsInto(drop.type);
        if (!into) return;
        const world = this.game.world;
        if (!isLiquidId(world.getBlockId(Math.floor(drop.x), Math.floor(drop.y + 0.1), Math.floor(drop.z)))) {
            drop.ret = 0;
            return;
        }
        drop.ret = (drop.ret ?? 0) + dt;
        if (drop.ret < RET_SECONDS) return;
        drop.type = into;
        drop.ret = 0;
        this.version++;
        this.game.achieve?.('retted', { type: into, count: drop.count });
    }

    // Czy leżący przedmiot dalej ma na czym leżeć (ktoś wykopał blok).
    supported(drop) {
        return blockCollisionExtent(this.game.world, drop.x - HALF, drop.y - 0.05, drop.z - HALF,
            drop.x + HALF, drop.y, drop.z + HALF) !== null;
    }

    update(dt) {
        if (!(dt > 0)) return;
        const game = this.game, player = game.player, inventory = game.inventory;
        const canPick = !game.sleep?.active && !game.blackout?.active;
        const px = player.pos.x, py = player.pos.y + 0.8, pz = player.pos.z;

        for (const [id, drop] of this.drops) {
            drop.age += dt;
            drop.wait = Math.max(0, drop.wait - dt);

            if (!drop.rest) this.move(drop, Math.min(dt, 0.1));
            else if (Math.abs(drop.x - px) < 24 && Math.abs(drop.z - pz) < 24 && !this.supported(drop)) drop.rest = false;

            this.updateDrying(drop, dt);
            this.updateRetting(drop, dt);

            // Podnoszenie: tyle, ile się zmieści; reszta zostaje.
            if (!canPick || drop.wait > 0) continue;
            const distance = Math.hypot(drop.x - px, (drop.y - py) * 0.7, drop.z - pz);
            if (distance > DROP_PICKUP_RADIUS) continue;
            if (game.net?.isClient && isForagedId(id)) {
                this.requestPickup(drop);
                continue;
            }
            const left = inventory.add(drop.type, drop.count, 0, inventory.slots.length, drop.fresh, drop.look);
            if (left === drop.count) continue;
            const taken = drop.count - left;
            this.pickedUp(drop.type, taken);
            this.version++;
            if (left > 0) drop.count = left;
            else this.drops.delete(id);
        }

        this.mergeIn -= dt;
        if (this.mergeIn <= 0) {
            this.mergeIn = MERGE_SECONDS;
            this.merge();
        }

        this.renderer?.update(dt, this.drops);
    }

    // Leżące blisko siebie takie same przedmioty łączą się w jeden stos.
    merge() {
        const resting = [...this.drops.values()].filter(drop => drop.rest && !(this.game.net?.isClient && isForagedId(drop.id)));
        for (let i = 0; i < resting.length; i++) {
            const a = resting[i];
            if (!this.drops.has(a.id)) continue;
            for (let j = i + 1; j < resting.length; j++) {
                const b = resting[j];
                if (!this.drops.has(b.id) || a.count + b.count > stackSize(a.type) || !sameBatch(a, b.type, b.fresh, b.look)) continue;
                if (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > DROP_MERGE_RADIUS || isForagedId(a.id) !== isForagedId(b.id)) continue;
                blend(a, b.count, b.fresh);
                a.wait = Math.max(a.wait, b.wait);
                // Połączony stos jest tak suchy, jak jego wilgotniejsza część.
                a.dry = Math.min(a.dry ?? 0, b.dry ?? 0);
                this.drops.delete(b.id);
                this.version++;
            }
        }
    }

    dispose() {
        this.renderer?.dispose();
        this.drops.clear();
    }
}
