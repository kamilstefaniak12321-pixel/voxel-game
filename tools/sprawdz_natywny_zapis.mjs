import assert from 'node:assert/strict';
import { mkdtempDisposableSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { installStorage } from '../native/storage.mjs';
import { openWorldDb } from '../native/world-db.mjs';
import { createWorldInfo, WorldStorage } from '../src/storage/WorldStorage.js';
import { CHUNK_SIZE } from '../src/config.js';

const temp = mkdtempDisposableSync(join(tmpdir(), 'vr-db-test-'));
const layer = CHUNK_SIZE ** 2;
const info = createWorldInfo('Wzgórza', 'lato');
const other = createWorldInfo('Pustynia', 87);
info.lastPlayed = 8;
other.lastPlayed = 7;

async function session(run) {
    const db = installStorage(temp.path);
    try {
        assert.equal(await WorldStorage.open(), db);
        await run(db);
    } finally {
        await db.close();
    }
}

try {
    await session(async db => {
        assert.deepEqual(await db.listWorlds(), []);
        localStorage.setItem('test', 'żółć');
        await db.saveWorld(other);
        // Trzy pełne strony i jedna niepełna. Zmiany po wywołaniu zapisu
        // nie mogą wpłynąć na migawkę i nie mogą odłączać żywych buforów.
        const chunks = Array.from({ length: 193 }, (_, i) => {
            const blocks = new Uint16Array(layer * 3);
            blocks[layer] = i % 2 ? i : 300 + i;
            return { cx: i - 95, cz: -5, blocks };
        });
        info.player = { x: 7 };
        const write = db.saveWorldAndChunks(info, chunks);
        info.player.x = 2;
        chunks[0].blocks[layer] = 9;
        await write;
        assert.equal((await db.listWorlds())[0].player.x, 7);
        assert.equal(chunks[0].blocks[layer], 9);
        await db.saveWorld(info);
        const bad = [chunks[0], { ...chunks[1], cx: null }];
        await assert.rejects(db.saveWorldAndChunks({ ...info, seed: 33 }, bad));
        assert.equal((await db.listWorlds())[0].seed, info.seed);
    });
    await session(async db => {
        assert.equal(localStorage.getItem('test'), 'żółć');
        localStorage.removeItem('test');
        assert.deepEqual(await db.listWorlds(), [info, other]);
        const saved = await db.loadSavedChunks(info.id);
        assert.equal(saved.size, 193);
        assert.equal(saved.get('-95,-5').length, layer * 2);
        assert.equal(saved.get('-95,-5')[layer], 300);
        assert.equal(saved.get('-95,-5').constructor, Uint16Array);
        assert.equal(saved.get('-94,-5').constructor, Uint8Array);
        saved.dispose();
        await assert.rejects(db.readChunks(info.id, { set() { throw new Error('test'); } }), /test/);
        await db.deleteWorld(info.id);
        assert.equal((await db.loadChunks(info.id)).size, 0);
        assert.deepEqual(await db.listWorlds(), [other]);
    });
    const direct = openWorldDb(temp.path);
    try {
        assert.equal(direct.save({ ...other, name: 'nadpisany' }, [], { importing: true }), false);
        assert.equal(direct.save(info, [{ cx: 1, cz: 2, blocks: Uint16Array.of(9) }], { importing: true }), true);
    } finally {
        direct.close();
    }
    await session(async db => {
        assert.equal(localStorage.getItem('test'), null);
        assert.deepEqual(await db.listWorlds(), [info, other]);
        assert.deepEqual((await db.loadChunks(info.id)).get('1,2'), Uint16Array.of(9));
    });
    console.log('OK: SQLite, atomowość, migawki, restart, strony, import i ustawienia.');
} finally {
    temp.remove();
}
