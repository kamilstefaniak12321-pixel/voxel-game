// ------------------------------------------------------------
// GOŚĆ - CHUNKI ZMIENIONE U GOSPODARZA (0.92.0)
//
// Zastępuje zapis świata u gościa (World.savedChunks): Map "cx,cz" ->
// bloki chunka zmienionego przez graczy. Klucze takich chunków gość
// dostaje od razu po wejściu (known), bloki - na prośbę, gdy zbliży się
// do chunka (request). Dopóki nie przyjdą, chunk czeka (World.chunkGate).
// Nowe zmiany bloków w chunkach, których gość nie ma w pamięci, trafiają
// do zapisanych bloków albo do listy, którą przykładamy po wczytaniu.
// ------------------------------------------------------------

import { CHUNK_SIZE } from '../config.js';
import { farSurfaceId } from '../world/SavedChunkSurface.js';

const LOG_LIMIT = 4096;

export class RemoteChunkStore extends Map {

    constructor(knownKeys = []) {
        super();
        this.known = new Set(knownKeys);
        this.requested = new Set();
        this.logs = new Map();
        this.onRequest = null;
    }

    // Czy chunk można już wczytać (zmieniony - gdy przyszły jego bloki).
    ready(key) {
        if (!this.known.has(key) || this.has(key)) return true;
        this.request(key);
        return false;
    }

    request(key) {
        if (this.requested.has(key) || !this.known.has(key) || this.has(key)) return;
        this.requested.add(key);
        this.onRequest?.(key);
    }

    // Bloki od gospodarza (null - chunk jednak niezmieniony).
    receive(key, blocks) {
        this.requested.delete(key);
        this.known.delete(key);
        // Pełna odpowiedź gospodarza uwzględnia wcześniejsze zmiany tej pozycji.
        this.logs.delete(key);
        if (blocks) this.set(key, blocks);
        else this.delete(key);
    }

    // Zwraca true, gdy daleki widok tego chunka mógł się zmienić.
    record(key, x, y, z, id) {
        const blocks = this.get(key);
        if (this.known.has(key) && !blocks) return false;
        let changed = true;
        if (blocks) {
            const [cx, cz] = key.split(',').map(Number);
            const lx = x - cx * CHUNK_SIZE, lz = z - cz * CHUNK_SIZE;
            const index = (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
            changed = farSurfaceId(blocks[index]) !== farSurfaceId(id);
            blocks[index] = id;
        }
        // Gdy bloki właśnie się wczytują w wątku, mogą nie mieć tej
        // zmiany - przykładamy ją jeszcze raz po wczytaniu.
        let log = this.logs.get(key);
        if (!log) this.logs.set(key, log = []);
        if (log.length >= LOG_LIMIT * 4) {
            // Za dużo zmian - lepiej pobrać cały chunk jeszcze raz.
            this.logs.delete(key);
            this.delete(key);
            this.known.add(key);
            return true;
        }
        log.push(x, y, z, id);
        return changed;
    }

    takeLog(key) {
        const log = this.logs.get(key);
        this.logs.delete(key);
        return log ?? null;
    }
}
