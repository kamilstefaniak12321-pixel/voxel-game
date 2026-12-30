import { Worker as Thread } from 'node:worker_threads';

// Do wątków trafia tylko kod generatorów dostarczonych z grą. Adres z zapisu
// świata ani ścieżka przekazana w wierszu poleceń nie wybiera modułu.
const modules = new Set([
    new URL('../src/world/ChunkGenerationWorker.js', import.meta.url).href,
    new URL('../src/world/FarTerrainWorker.js', import.meta.url).href
]);

export function installWorkers() {
    const live = new Set();

    globalThis.Worker = class TerrainWorker {
        #thread;
        #closing;

        constructor(url) {
            if (!modules.has(url.href)) throw new Error('Nieznany wątek gry');
            const thread = new Thread(new URL('./worker-entry.mjs', import.meta.url), {
                workerData: url.href,
                execArgv: []
            });
            this.#thread = thread;
            live.add(this);
            thread.on('message', data => {
                if (!this.#closing) this.onmessage?.({ data });
            });
            thread.on('messageerror', error => {
                if (!this.#closing) (this.onmessageerror ?? this.onerror)?.(error);
            });
            thread.once('error', error => {
                if (!this.#closing) {
                    this.terminate();
                    this.onerror?.(error);
                }
            });
            thread.once('exit', code => {
                live.delete(this);
                if (!this.#closing) this.onerror?.(new Error('Przerwano generowanie terenu, kod ' + code));
            });
        }

        postMessage(data, transfer) {
            if (!this.#closing) this.#thread.postMessage(data, transfer);
        }

        terminate() {
            return this.#closing ??= this.#thread.terminate();
        }
    };

    return () => Promise.all(Array.from(live, worker => worker.terminate()));
}
