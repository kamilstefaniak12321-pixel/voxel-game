// Ten sam format stanu co w grze, wraz z tablicami typowanymi i wartościami
// innymi niż JSON. Nie odtwarzamy klas ani nie wykonujemy kodu z plików.
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { deserialize, serialize } from 'node:v8';
import { packChunkBlocks } from '../src/storage/WorldStorage.js';

export function openWorldDb(root) {
    const db = new DatabaseSync(join(root, 'worlds.sqlite'), { timeout: 5000 });
    db.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = FULL;
        PRAGMA foreign_keys = ON;
        CREATE TABLE IF NOT EXISTS worlds(id TEXT PRIMARY KEY, data BLOB NOT NULL) STRICT;
        CREATE TABLE IF NOT EXISTS chunks(
            world TEXT NOT NULL REFERENCES worlds(id) ON DELETE CASCADE,
            cx INTEGER NOT NULL, cz INTEGER NOT NULL, data BLOB NOT NULL,
            PRIMARY KEY (world, cx, cz)
        ) STRICT, WITHOUT ROWID;
    `);
    const worlds = db.prepare('SELECT data FROM worlds');
    const chunks = db.prepare('SELECT cx, cz, data FROM chunks WHERE world=? ORDER BY cx, cz');
    const remove = db.prepare('DELETE FROM worlds WHERE id=?');
    const update = db.prepare(`INSERT INTO worlds VALUES(?, ?)
        ON CONFLICT(id) DO UPDATE SET data=excluded.data`);
    const insert = db.prepare('INSERT INTO worlds VALUES(?, ?) ON CONFLICT(id) DO NOTHING');
    const edit = db.prepare('INSERT OR REPLACE INTO chunks VALUES(?, ?, ?, ?)');

    return {
        list() {
            return worlds.all().map(row => deserialize(row.data))
                .sort((a, b) => b.lastPlayed - a.lastPlayed);
        },
        *read(id) {
            for (const { cx, cz, data } of chunks.iterate(id)) {
                yield { cx, cz, blocks: deserialize(data) };
            }
        },
        delete(id) { remove.run(id); },
        // Nigdy nie używaj INSERT OR REPLACE na tabeli worlds. Usunięcie
        // poprzedniego wiersza skasowałoby też niezmienione chunki świata.
        save(info, edits, { importing = false } = {}) {
            db.exec('BEGIN IMMEDIATE');
            try {
                const { changes } = (importing ? insert : update).run(info.id, serialize(info));
                if (changes) {
                    for (const { cx, cz, blocks } of edits) {
                        // Nawet gdy wszystkie numery są małe, przy przenoszeniu
                        // zachowaj typ zapisu. Od niego zależy odczyt dawnych roślin.
                        const data = importing ? blocks : packChunkBlocks(blocks);
                        edit.run(info.id, cx, cz, serialize(data));
                    }
                }
                db.exec('COMMIT');
                return changes > 0;
            } catch (error) {
                if (db.isTransaction) db.exec('ROLLBACK');
                throw error;
            }
        },
        close() { db.close(); }
    };
}

export function openPreferences(root) {
    const db = new DatabaseSync(join(root, 'preferences.sqlite'), { timeout: 5000 });
    db.exec(`PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS preferences(key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;`);
    const get = db.prepare('SELECT value FROM preferences WHERE key=?');
    const put = db.prepare('INSERT OR REPLACE INTO preferences VALUES(?, ?)');
    const add = db.prepare('INSERT OR IGNORE INTO preferences VALUES(?, ?)');
    const remove = db.prepare('DELETE FROM preferences WHERE key=?');
    return {
        getItem(key) { return get.get(String(key))?.value ?? null; },
        setItem(key, value) { put.run(String(key), String(value)); },
        removeItem(key) { remove.run(String(key)); },
        insertMissing(key, value) { return add.run(key, value).changes > 0; },
        close() { db.close(); }
    };
}
