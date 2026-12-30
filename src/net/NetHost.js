// ------------------------------------------------------------
// GOSPODARZ - ŚWIAT OTWARTY DLA ZNAJOMYCH (0.92.0)
//
// Gospodarz gra dalej w swoim świecie i jest jego właścicielem: zapisuje
// go (także ekwipunki i pozycje gości - worldInfo.guests), rozsyła zmiany
// bloków, skrzyń, stołów, ognisk, drewutni, pochodni, nacięć i płomieni
// pożaru, porę dnia, meteoryty i tratwy. Goście
// wysyłają mu swoje zmiany, a on przekazuje je pozostałym.
// ------------------------------------------------------------

import { gatherAt } from './Foraging.js';
import { isForagedId } from '../game/Drops.js';
import { getBlockTypeById } from '../blocks/BlockRegistry.js';
import { CHUNK_SIZE, CHUNK_HEIGHT, PLAYER_REACH } from '../config.js';
import { isChestType } from '../blocks/chest.js';
import { chestState, isChestEmpty } from '../game/ChestState.js';
import { Chunk } from '../world/Chunk.js';
import { cleanFriends, GUEST_FRIEND_LIMIT } from '../world/animals/AnimalFriends.js';
import { cleanFamilies, GUEST_FAMILY_LIMIT } from '../world/animals/FamilyRecords.js';
import { TERRAIN_TYPES } from '../world/terrain/generators.js';
import { RaftBody } from '../game/RaftPhysics.js';
import { NetSession, validBlockChange } from './NetSession.js';
import { openHost, describeError } from './PeerTransport.js';
import { MSG, PROTOCOL_VERSION, MAX_GUESTS, newInviteCode, peerIdOf, cleanName, unpackPlayer,
    registryFingerprint, encodeBlocks } from './protocol.js';
import { skinDataURL } from '../player/skin.js';
import { entryKey, JOIN_STATE } from './StateSync.js';

const CHUNKS_PER_FRAME = 6;
const MAX_BUFFERED = 768 * 1024;
const TIME_INTERVAL = 4;
const RAFT_INTERVAL = 0.15;
const FIRE_RESYNC = 10;
const RAFT_CONTROL_TIMEOUT = 1.5;
const BLOCKS_PER_MESSAGE = 4096;

export class NetHost extends NetSession {

    get isHost() { return true; }

    constructor(options) {
        super(options);
        this.code = null;
        this.guests = new Map();          // Connection -> gość
        this.outgoing = [];               // [origin, x, y, z, id]
        this.origin = null;
        this.timeWait = 0;
        this.raftWait = 0;
        this.fireWait = FIRE_RESYNC;
        this.clock = 0;
        this.handle = null;
        this.server = options.server ?? '';
        this.skin = options.skin ?? (() => skinDataURL());
    }

    // Otwiera świat: rejestruje kod w serwerze połączeń.
    async open(game, { attempts = 3 } = {}) {
        this.attach(game);
        let lastError = null;
        for (let i = 0; i < attempts && !this.handle; i++) {
            const code = newInviteCode();
            try {
                this.handle = await openHost(peerIdOf(code), {
                    server: this.server,
                    onConnection: (connection) => this.accept(connection),
                    onError: (error) => this.onSystem?.(`Połączenia: ${describeError(error)}`)
                });
                this.code = code;
            } catch (error) {
                lastError = error;
                if (error?.type !== 'unavailable-id') break;
            }
        }
        if (!this.handle) {
            this.dispose();
            throw new Error(describeError(lastError));
        }
        game.meteorites.onSpawn = (target, flat) => this.broadcast({ t: MSG.METEOR, x: target.x, y: target.y, z: target.z, fx: flat.x, fz: flat.z });
        return this.code;
    }

    get guestList() { return [...this.guests.values()].filter((guest) => guest.ready); }

    accept(connection) {
        const guest = { connection, id: null, name: '', ready: false, chunkQueue: [], raft: null };
        this.guests.set(connection, guest);
        connection.onMessage = (message) => {
            try { this.receive(guest, message); }
            catch (error) { console.warn('Zła wiadomość od gościa', error); }
        };
        connection.onClose = () => this.leave(guest);
        // Bez przywitania w 20 s - rozłączamy.
        setTimeout(() => { if (!guest.ready && !connection.closed) connection.close(); }, 20000);
    }

    reject(guest, reason) {
        guest.connection.send({ t: MSG.REJECT, reason });
        setTimeout(() => guest.connection.close(), 500);
    }

    // --- Wiadomości od gości ----------------------------------------------------

    receive(guest, message) {
        if (this.closed) return;
        if (!guest.ready) {
            if (message.t === MSG.HELLO) this.hello(guest, message);
            return;
        }
        switch (message.t) {
            case MSG.CHUNK_REQUEST:
                if (Array.isArray(message.keys)) {
                    for (const key of message.keys.slice(0, 512)) {
                        if (typeof key === 'string' && /^-?\d+,-?\d+$/.test(key) && !guest.chunkQueue.includes(key)) guest.chunkQueue.push(key);
                    }
                    this.sendChunks(guest);
                }
                break;
            case MSG.BLOCKS: this.guestBlocks(guest, message.l); break;
            case MSG.PLAYER: {
                const state = unpackPlayer(message.s);
                if (!state) break;
                guest.state = state;
                this.players.receive(guest.id, state);
                this.broadcast({ t: MSG.PLAYER, id: guest.id, s: message.s }, guest);
                break;
            }
            case MSG.STATE:
                if (message.sys === 'chests' || (message.sys === 'drops' && isForagedId(message.key))) break;
                if (this.state.apply(message.sys, message.key, message.v ?? null)) {
                    this.broadcast({ t: MSG.STATE, sys: message.sys, key: message.key, v: message.v ?? null }, guest);
                }
                break;
            case MSG.CHEST: this.guestChest(guest, message); break;
            case MSG.GATHER: {
                const result = gatherAt(this, guest, message);
                if (Number.isSafeInteger(message.id)) guest.connection.send({ t: MSG.GATHER_RESULT, id: message.id, r: result ?? { ok: false } });
                break;
            }
            case MSG.STATION: {
                // Wkład albo odbiór ze stacji: decyduje gospodarz (1.51.2).
                let result = { ok: false };
                try { result = this.game.stationRequest?.(message) ?? result; } catch (error) { console.warn('Zła prośba o stację', error); }
                guest.connection.send({ t: MSG.STATION_RESULT, id: message.id, r: result });
                break;
            }
            case MSG.CHAT: {
                this.receiveChat(guest.name, message.text);
                this.broadcast({ t: MSG.CHAT, id: guest.id, name: guest.name, text: message.text }, guest);
                break;
            }
            case MSG.RAFT: this.guestRaft(guest, message.v); break;
            case MSG.RAFT_REMOVE: this.removeRaft(message.id); break;
            case MSG.SAVE:
                this.remember(guest, message);
                if (Number.isSafeInteger(message.request) && message.request > 0) {
                    void this.confirmGuestSave(guest, message.request);
                }
                break;
            case MSG.BYE: this.leave(guest); guest.connection.close(); break;
            default: break;
        }
    }

    hello(guest, message) {
        // Gość sam odtwarza niezmienione chunki. Nieznany typ terenu w starszej
        // grze dałby teren klasyczny zamiast tego, który widzi gospodarz.
        const game = this.game, info = game.worldInfo;
        const needsTerrain = TERRAIN_TYPES[info.terrain]?.requiresSupport;
        if (message.protocol !== PROTOCOL_VERSION ||
            (needsTerrain && !(Array.isArray(message.terrains) && message.terrains.includes(info.terrain))) ||
            (game.world.generator?.naturalTrees === true && message.supportsNaturalTrees !== true)) {
            this.reject(guest, 'Inna wersja gry - zaktualizujcie obaj grę do tej samej wersji.');
            return;
        }
        if (message.registry !== registryFingerprint()) {
            this.reject(guest, 'Inne bloki w grze (inna wersja gry albo paczki roślin).');
            return;
        }
        const id = typeof message.id === 'string' && /^[0-9a-f]{8,32}$/.test(message.id) ? message.id : null;
        if (!id || id === this.id || this.guestList.some((other) => other.id === id)) {
            this.reject(guest, 'Ten gracz już jest w tym świecie.');
            return;
        }
        if (this.guestList.length >= MAX_GUESTS) {
            this.reject(guest, `Świat jest pełny (najwyżej ${MAX_GUESTS + 1} graczy).`);
            return;
        }
        guest.id = id;
        guest.name = cleanName(message.name);
        guest.skin = typeof message.skin === 'string' && message.skin.length < 200000 ? message.skin : null;
        guest.ready = true;
        const saved = info.guests?.[id] ?? null;
        // Nowy gość pojawia się obok gospodarza.
        const host = game.player.getState();
        const start = saved?.player ?? { ...host, x: host.x + 1, flying: false };
        guest.connection.send({
            t: MSG.WELCOME,
            protocol: PROTOCOL_VERSION,
            saveAck: true,
            chestOwners: [...this.chestOwners],
            world: {
                name: info.name, seed: info.seed, terrain: info.terrain, gameMode: game.mode,
                naturalTrees: info.naturalTrees === true,
                beaverSites: info.beaverSites,
                snowPack: game.weather?.saveSnow?.(),
                snowPrints: game.world.snow?.save(),
                experiments: game.world.experiments, time: game.time.getState(), speed: game.time.speed
            },
            you: { player: start, inventory: saved?.inventory ?? null, wellbeing: saved?.wellbeing ?? null,
                animalFriends: cleanFriends(saved?.animalFriends, GUEST_FRIEND_LIMIT),
                animalFamilies: cleanFamilies(saved?.animalFamilies, GUEST_FAMILY_LIMIT) },
            modified: this.modifiedKeys(),
            state: { chests: this.state.snapshot('chests'), tables: this.state.snapshot('tables'), sewing: this.state.snapshot('sewing'), fires: this.state.snapshot('fires'), drops: this.state.snapshot('drops') },
            rafts: this.raftList(),
            host: { id: this.id, name: this.name, skin: this.skin(), s: this.playerMessage() },
            players: this.guestList.filter((other) => other !== guest)
                .map((other) => ({ id: other.id, name: other.name, skin: other.skin }))
        });
        for (const sys of JOIN_STATE) {
            const system = this.state.systems[sys];
            for (const value of this.state.snapshot(sys)) guest.connection.send({ t: MSG.STATE, sys, key: entryKey(system, value), v: value });
        }
        for (const other of this.guestList) {
            if (other === guest) continue;
            other.connection.send({ t: MSG.PLAYER_JOIN, id: guest.id, name: guest.name, skin: guest.skin });
        }
        this.players.add(guest.id, guest.name, guest.skin);
        this.onSystem?.(`${guest.name} dołącza do gry`);
    }

    setChestOwner(key, owner) {
        if (owner) this.chestOwners.set(key, owner);
        else this.chestOwners.delete(key);
        this.broadcast({ t: MSG.CHEST_LOCK, key, owner });
    }

    openChest(chest) {
        const key = this.chestKey(chest);
        if (this.chestOwners.has(key)) {
            this.game.onNotice?.('Ktoś już korzysta z tej skrzyni.');
            return;
        }
        this.setChestOwner(key, this.id);
        this.game.onOpenChest?.(chest);
        if (this.game.chests.open !== chest) this.closeChest(chest);
    }

    closeChest(chest) {
        const key = this.chestKey(chest);
        if (this.chestOwners.get(key) === this.id) this.setChestOwner(key, null);
    }

    guestChest(guest, request) {
        const { x, y, z } = request;
        if (!validBlockChange(x, y, z, 0)) return;
        const key = this.chestKey(request), game = this.game;
        if (request.op === 'open') {
            if (!Number.isSafeInteger(request.id)) return;
            let r = { ok: false };
            const actor = guest.state;
            if (actor && !actor.sleeping && !actor.frozen && !guest.chest && !this.chestOwners.has(key) &&
                Math.hypot(x + 0.5 - actor.x, y + 0.5 - actor.y - 1.6, z + 0.5 - actor.z) <= PLAYER_REACH + 1.2) {
                game.world.ensureColumnLoaded(x, z);
                if (isChestType(game.chests.blockType(request))) {
                    const chest = game.chests.ensure(request);
                    guest.chest = key;
                    this.setChestOwner(key, guest.id);
                    r = { ok: true, chest: chestState(chest) };
                }
            }
            guest.connection.send({ t: MSG.CHEST_RESULT, id: request.id, r });
            return;
        }
        if (guest.chest !== key || this.chestOwners.get(key) !== guest.id) return;
        if (request.op === 'break') {
            game.world.ensureColumnLoaded(x, z);
            if (Array.isArray(request.inventory?.slots) && isChestEmpty(game.chests.get(request)) && isChestType(game.chests.blockType(request))) {
                this.origin = guest;
                try { game.world.setBlock(x, y, z, null, false); } finally { this.origin = null; }
                this.remember(guest, request);
            }
            guest.chest = null;
            this.setChestOwner(key, null);
            return;
        }
        if (request.op !== 'close' && request.op !== 'sync') return;
        // Skrzynia i plecak (razem z kursorem) tworzą jeden punkt zapisu.
        // Po zerwaniu połączenia oba pochodzą z tej samej operacji.
        if (Array.isArray(request.v?.slots) && Array.isArray(request.inventory?.slots) && game.chests.get(request) &&
            this.state.apply('chests', key, request.v)) {
            this.remember(guest, request);
            this.broadcast({ t: MSG.STATE, sys: 'chests', key, v: chestState(game.chests.get(request)) }, guest);
        }
        if (request.op === 'close') {
            guest.chest = null;
            this.setChestOwner(key, null);
        }
    }

    // Klucze chunków zmienionych przez graczy (zapisane i wczytane).
    modifiedKeys() {
        const world = this.game.world, keys = new Set();
        for (const key of world.savedChunks.keys()) keys.add(key);
        for (const chunk of world.chunks.values()) if (chunk.modified) keys.add(`${chunk.cx},${chunk.cz}`);
        return [...keys];
    }

    chunkBlocks(key) {
        const world = this.game.world;
        const chunk = world.chunks.get(key);
        if (chunk) return chunk.modified ? chunk.blocks : null;
        const saved = world.savedChunks.get(key);
        world.savedChunks.releaseDecoded?.(key);
        if (saved instanceof Uint16Array && saved.length === CHUNK_SIZE * CHUNK_SIZE * CHUNK_HEIGHT) return saved;
        // Stary zapis (inny format) - przez Chunk.loadBlocks, jak przy wczytaniu.
        if (!saved) return null;
        const legacy = new Chunk(0, 0);
        return legacy.loadBlocks(saved) ? legacy.blocks : null;
    }

    sendChunks(guest) {
        let sent = 0;
        while (guest.chunkQueue.length && sent < CHUNKS_PER_FRAME && guest.connection.buffered < MAX_BUFFERED) {
            const key = guest.chunkQueue.shift();
            const blocks = this.chunkBlocks(key);
            guest.connection.send({ t: MSG.CHUNK, key, data: blocks ? encodeBlocks(blocks) : null });
            sent++;
        }
    }

    guestBlocks(guest, list) {
        if (!Array.isArray(list)) return;
        this.origin = guest;
        try {
            for (let i = 0; i + 3 < list.length && i < 4 * BLOCKS_PER_MESSAGE; i += 4) {
                const [x, y, z, id] = [list[i], list[i + 1], list[i + 2], list[i + 3]];
                if (!validBlockChange(x, y, z, id)) continue;
                // Gdy gość zaczął kopać tuż przed otwarciem przez drugą osobę,
                // jego opóźniona zmiana nie usuwa skrzyni spod otwartego panelu.
                const key = `${x},${y},${z}`;
                if (this.chestOwners.has(key) || !isChestEmpty(this.game.chests.chests.get(key))) {
                    this.game.world.ensureColumnLoaded(x, z);
                    guest.connection.send({ t: MSG.BLOCKS, l: [x, y, z, this.game.world.getBlockId(x, y, z)] });
                    continue;
                }
                this.stats.receivedBlocks++;
                // Zmiana gościa to "nasza" zmiana - rozsyłamy ją pozostałym
                // (onBlockSet), razem z jej skutkami (np. roślina bez podłoża).
                // setBlock wczytuje chunk (także z zapisu) i sprawdza poprzedni
                // blok. Przed wczytaniem getBlockId zwracałoby powietrze.
                this.game.world.setBlock(x, y, z, id ? getBlockTypeById(id) : null, false);
            }
        } finally { this.origin = null; }
    }

    localBlock(x, y, z, id) {
        this.outgoing.push(this.origin, x, y, z, id);
    }

    flushBlocks() {
        if (!this.outgoing.length) return;
        const guests = this.guestList;
        if (guests.length) {
            const lists = new Map(guests.map((guest) => [guest, []]));
            for (let i = 0; i < this.outgoing.length; i += 5) {
                const origin = this.outgoing[i];
                for (const [guest, list] of lists) {
                    if (guest !== origin) list.push(this.outgoing[i + 1], this.outgoing[i + 2], this.outgoing[i + 3], this.outgoing[i + 4]);
                }
            }
            for (const [guest, list] of lists) {
                for (let i = 0; i < list.length; i += BLOCKS_PER_MESSAGE * 4) {
                    guest.connection.send({ t: MSG.BLOCKS, l: list.slice(i, i + BLOCKS_PER_MESSAGE * 4) });
                }
            }
            this.stats.sentBlocks += this.outgoing.length / 5;
        }
        this.outgoing.length = 0;
    }

    broadcast(message, except = null) {
        for (const guest of this.guestList) if (guest !== except) guest.connection.send(message);
    }

    treeShaken(effect) { this.broadcast({ t: MSG.TREE_SHAKEN, effect }); }

    sendPlayer(s) { this.broadcast({ t: MSG.PLAYER, id: this.id, s }); }
    sendState(sys, key, v) { this.broadcast({ t: MSG.STATE, sys, key, v }); }
    sendChat(text) { this.broadcast({ t: MSG.CHAT, id: this.id, name: this.name, text }); }

    // Ekwipunek i pozycja gościa - w zapisie świata gospodarza.
    remember(guest, message) {
        const info = this.game.worldInfo;
        const previous = info.guests?.[guest.id] ?? {};
        const record = {
            name: guest.name,
            player: message.player && typeof message.player === 'object' ? message.player : previous.player,
            inventory: message.inventory && typeof message.inventory === 'object' ? message.inventory : previous.inventory,
            // Energia i samopoczucie gościa (Wellbeing.load naprawia zły kształt).
            wellbeing: message.wellbeing && typeof message.wellbeing === 'object' ? message.wellbeing : previous.wellbeing,
            // Edycja skrzyni i starszy klient nie przesyłają oswojonych zwierząt.
            animalFriends: message.t === MSG.SAVE && Array.isArray(message.animalFriends)
                ? cleanFriends(message.animalFriends, GUEST_FRIEND_LIMIT) : previous.animalFriends,
            animalFamilies: message.t === MSG.SAVE && Array.isArray(message.animalFamilies?.entries)
                ? cleanFamilies(message.animalFamilies, GUEST_FAMILY_LIMIT) : previous.animalFamilies,
            lastSeen: Date.now()
        };
        // Zapis końcowy rozpoznaje stan odebrany podczas trwającej transakcji.
        info.guests = { ...info.guests, [guest.id]: record };
    }

    async confirmGuestSave(guest, request) {
        // Odbiór na uporządkowanym kanale już objął poprzedzające SAVE bloki.
        let saved = false;
        try { saved = await this.game.saver.save(); }
        catch (error) { console.warn('Zapis końcowy gościa', error); }
        guest.connection.send({ t: MSG.SAVE_RESULT, request, saved: saved === true });
    }

    leave(guest) {
        if (!this.guests.has(guest.connection)) return;
        this.guests.delete(guest.connection);
        if (!guest.ready) return;
        if (guest.chest) this.setChestOwner(guest.chest, null);
        guest.ready = false;
        this.players.remove(guest.id);
        for (const body of this.game.rafts.bodies) if (body.controller === guest) { body.remote = false; body.controller = null; }
        this.broadcast({ t: MSG.PLAYER_LEAVE, id: guest.id });
        this.onSystem?.(`${guest.name} opuszcza grę`);
    }

    // --- Tratwy ------------------------------------------------------------------

    raftList() {
        return this.game.rafts.bodies.map((body) => ({ ...body.state(), c: body.controller?.id ?? null }));
    }

    guestRaft(guest, value) {
        if (!value || ![value.id, value.x, value.y, value.z, value.yaw, value.vx, value.vy, value.vz].every(Number.isFinite)) return;
        const rafts = this.game.rafts;
        let body = rafts.bodies.find((other) => other.id === value.id);
        if (!body) {
            if (rafts.bodies.length >= 32) return;
            body = new RaftBody(this.game.world, value);
            rafts.bodies.push(body);
            rafts.nextId = Math.max(rafts.nextId, value.id + 1);
            rafts.version++;
        }
        if (body === rafts.mounted) return;
        body.pos.set(value.x, value.y, value.z);
        body.vel.set(value.vx, value.vy, value.vz);
        body.yaw = value.yaw;
        body.remote = true;
        body.controller = guest;
        body.controlledAt = this.clock;
    }

    removeRaft(id) {
        const rafts = this.game.rafts;
        const index = rafts.bodies.findIndex((body) => body.id === id);
        if (index < 0 || rafts.bodies[index] === rafts.mounted) return;
        rafts.bodies.splice(index, 1);
        rafts.removeView(id);
        rafts.version++;
    }

    // Czas zmienił się skokiem (wszyscy przespali noc) - goście dostają
    // go od razu, nie przy następnym zwykłym wysłaniu.
    timeChanged() {
        this.timeWait = 0;
    }

    // --- Co klatkę ---------------------------------------------------------------

    update(dt) {
        if (this.closed || !this.game) return;
        this.clock += dt;
        super.update(dt);
        for (const guest of this.guestList) this.sendChunks(guest);
        if (!this.guestList.length) return;
        this.timeWait -= dt;
        if (this.timeWait <= 0) {
            this.timeWait = TIME_INTERVAL;
            this.broadcast({ t: MSG.TIME, days: this.game.time.days, speed: this.game.time.speed });
        }
        this.fireWait -= dt;
        if (this.fireWait <= 0) {
            this.fireWait = FIRE_RESYNC;
            this.state.resendAll('fires');
        }
        // Tratwy: gdy jakieś są (pływają) albo gdy coś się zmieniło.
        const rafts = this.game.rafts;
        this.raftWait -= dt;
        if (this.raftWait <= 0 && (rafts.bodies.length || rafts.version !== this.raftVersion)) {
            this.raftWait = RAFT_INTERVAL;
            this.raftVersion = rafts.version;
            for (const body of rafts.bodies) {
                if (body.remote && this.clock - (body.controlledAt ?? 0) > RAFT_CONTROL_TIMEOUT) { body.remote = false; body.controller = null; }
            }
            this.broadcast({ t: MSG.RAFTS, l: this.raftList() });
        }
    }

    describe() {
        return `Gospodarz • kod ${this.code} • graczy: ${this.guestList.length + 1}`;
    }

    // Zamknięcie świata dla znajomych (gra toczy się dalej sama).
    close(reason = 'Gospodarz zamknął świat.') {
        if (this.closed) return;
        this.closed = true;
        this.broadcast({ t: MSG.BYE, reason });
        const connections = [...this.guests.keys()];
        setTimeout(() => {
            for (const connection of connections) connection.close();
            this.handle?.close();
        }, 300);
        if (this.game) {
            for (const body of this.game.rafts.bodies) { body.remote = false; body.controller = null; }
            this.game.meteorites.onSpawn = null;
        }
        this.dispose();
    }
}
