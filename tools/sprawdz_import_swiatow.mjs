import assert from 'node:assert/strict';
import { mkdtempDisposableSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { installStorage } from '../native/storage.mjs';
import { readLegacy, importWorlds } from './importuj_swiaty.mjs';

const exe = process.argv[2] ?? join(import.meta.dirname, '..', 'node_modules', 'electron', 'dist', 'electron.exe');
const temp = mkdtempDisposableSync(join(tmpdir(), 'vr-read-test-'));
try {
    const source = join(temp.path, 'profile');
    const target = join(temp.path, 'native');
    readLegacy(temp.path, exe, true);
    const snapshot = () => Object.fromEntries(readdirSync(source, { recursive: true, withFileTypes: true })
        .filter(f => f.isFile()).map(f => [join(f.parentPath, f.name), readFileSync(join(f.parentPath, f.name))]));
    const before = snapshot();
    assert.throws(() => importWorlds(source, join(source, 'podkatalog'), exe), /osobny katalog/);
    assert.deepEqual(importWorlds(source, target, exe), { worlds: 2, skipped: 0, settings: 2 });
    const db = installStorage(target);
    try {
        const worlds = await db.listWorlds();
        assert.deepEqual(worlds.map(w => w.name), ['Łąka one', 'Łąka two']);
        for (const world of worlds) {
            const chunks = await db.loadChunks(world.id);
            assert.equal(chunks.size, 81);
            assert.deepEqual(chunks.get('-39,-3'), Uint8Array.of(7));
            assert.deepEqual(chunks.get('40,-3'), Uint16Array.of(333));
        }
        assert.equal(localStorage.getItem('voxel-game-settings'), '{"test":42}');
        assert.equal(localStorage.getItem('other'), null);
        localStorage.setItem('voxel-game-settings', '{"test":99}');
        await db.saveWorld({ ...worlds[0], name: 'Nowa' });
    } finally { await db.close(); }
    assert.deepEqual(importWorlds(source, target, exe), { worlds: 0, skipped: 2, settings: 0 });
    const again = installStorage(target);
    try {
        assert.equal((await again.listWorlds())[0].name, 'Nowa');
        assert.equal(localStorage.getItem('voxel-game-settings'), '{"test":99}');
    } finally { await again.close(); }
    assert.deepEqual(snapshot(), before);
    console.log('OK: import dwóch światów, 162 chunków i ustawień bez zmian oryginału i nadpisania nowych danych.');
} finally {
    temp.remove();
}
