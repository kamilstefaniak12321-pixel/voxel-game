import { mkdirSync } from 'node:fs';
import { Worker } from 'node:worker_threads';
import { WorldStorage } from '../src/storage/WorldStorage.js';
import { trimmedBlocks } from '../src/storage/chunkLayers.js';
import { openPreferences } from './world-db.mjs';
import { installPacks } from './packs.mjs';

class NativeStorage extends WorldStorage {
    pending = new Map();
    nextId = 0;

    constructor(root) {
        super(null);
        this.worker = new Worker(new URL('./storage-worker.mjs', import.meta.url), {
            workerData: root,
            execArgv: process.execArgv.filter(arg => arg === '--no-warnings' || arg.startsWith('--disable-warning='))
        });
        this.worker.on('message', data => this.reply(data));
        this.worker.on('messageerror', error => {
            this.fail(error);
            this.worker.terminate();
        });
        this.worker.on('error', error => this.fail(error));
        this.exited = new Promise(resolve => this.worker.once('exit', code => {
            this.fail(new Error(`Zamknięto bazę światów (kod ${code}).`));
            resolve();
        }));
        this.worker.unref();
    }

    fail(error) {
        this.error ??= error;
        for (const job of this.pending.values()) job.reject(error);
        this.pending.clear();
    }

    reply({ id, result, error, port, page }) {
        const job = this.pending.get(id);
        if (!job) return;
        if (port) {
            job.port = port;
            return;
        }
        if (page) {
            try {
                for (const { cx, cz, blocks } of page) job.chunks.set(`${cx},${cz}`, blocks);
                if (page.length === 64) job.port.postMessage(true);
                return;
            } catch (err) {
                job.port.postMessage(false);
                error = err;
            }
        }
        job.port?.close();
        this.pending.delete(id);
        if (!this.pending.size && !this.closing) this.worker.unref();
        if (error) job.reject(error);
        else job.resolve(job.chunks ?? result);
    }

    request(method, world, edits, chunks) {
        if (this.error || this.closing) return Promise.reject(this.error ?? new Error('Zamknięto bazę światów.'));
        const id = this.nextId++;
        return new Promise((resolve, reject) => {
            this.worker.postMessage({ id, method, world, edits }, edits?.map(chunk => chunk.blocks.buffer));
            this.worker.ref();
            this.pending.set(id, { resolve, reject, chunks });
        });
    }

    listWorlds() { return this.request('list'); }
    readChunks(id, chunks) { return this.request('read', id, undefined, chunks); }
    deleteWorld(id) { return this.request('delete', id); }
    saveWorld(world) { return this.saveWorldAndChunks(world, []); }

    async saveWorldAndChunks(world, chunks) {
        // Kopia przed pierwszym await. Wątek gry może od razu dalej zmieniać
        // bloki i ekwipunek, a pakowanie i zapis na dysk trwają w tle.
        const edits = chunks.map(({ cx, cz, blocks }) => ({
            cx, cz, blocks: trimmedBlocks(blocks).slice()
        }));
        return this.request('save', world, edits);
    }

    close() {
        this.closing ??= this.request('close').finally(async () => {
            await this.exited;
            this.disposePreferences();
        });
        return this.closing;
    }
}

export function installStorage(rootDir) {
    if (WorldStorage.platformStorage) throw new Error('Baza światów jest już otwarta.');
    mkdirSync(rootDir, { recursive: true });
    const prefs = openPreferences(rootDir);
    const closePacks = installPacks(rootDir);
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    const storage = new NativeStorage(rootDir);
    Object.defineProperty(globalThis, 'localStorage', { value: prefs, configurable: true, writable: true });
    WorldStorage.platformStorage = storage;
    storage.disposePreferences = () => {
        closePacks();
        prefs.close();
        delete WorldStorage.platformStorage;
        if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
        else delete globalThis.localStorage;
    };
    return storage;
}
