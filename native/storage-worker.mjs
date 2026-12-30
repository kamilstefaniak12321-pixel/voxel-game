import { on, once } from 'node:events';
import { MessageChannel, parentPort, workerData } from 'node:worker_threads';
import { openWorldDb } from './world-db.mjs';

const db = openWorldDb(workerData);

// Jeden kursor SQLite dla całego odczytu. Poczekaj na spakowanie strony
// przez SavedChunkStore, żeby nie odkładać w kolejce całego świata.
async function read(id, world) {
    const { port1, port2 } = new MessageChannel();
    try {
        parentPort.postMessage({ id, port: port2 }, [port2]);
        let page = [];
        for (const chunk of db.read(world)) {
            page.push(chunk);
            if (page.length < 64) continue;
            parentPort.postMessage({ id, page });
            if (!(await once(port1, 'message'))[0]) return;
            page = [];
        }
        if (page.length) parentPort.postMessage({ id, page });
    } finally {
        port1.close();
    }
}

try {
    // Odczyty, autozapisy i zapis przy zamknięciu zawsze w tej samej kolejce.
    for await (const [{ id, method, world, edits }] of on(parentPort, 'message')) {
        try {
            if (method === 'close') {
                parentPort.postMessage({ id });
                break;
            }
            let result;
            if (method === 'read') await read(id, world);
            else if (method === 'list') result = db.list();
            else if (method === 'delete') db.delete(world);
            else if (method === 'save') db.save(world, edits);
            else throw new Error('Nieznana operacja zapisu.');
            parentPort.postMessage({ id, result });
        } catch (error) {
            parentPort.postMessage({ id, error });
        }
    }
} finally {
    db.close();
    parentPort.close();
}
