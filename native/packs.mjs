import { existsSync, openAsBlob } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
    getPackInfo, importTexturePack, reducedResolution, removeTexturePack,
    setTexturePackStorage, startSucceeded
} from '../src/rendering/TexturePacks.js';

export { getPackInfo };

const MAX_BYTES = 512 * 1024 * 1024;
let maxTextureSize = 4096;
let busy = false;

export function setPackLimit(limit) {
    if (Number.isInteger(limit) && limit > 0) maxTextureSize = limit;
}

function checkPng(data, name) {
    if (data.length < 33 || !data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ||
        data.toString('ascii', 12, 16) !== 'IHDR') {
        throw new Error(`Nieprawidłowy plik PNG: ${name}`);
    }
    const width = data.readUInt32BE(16);
    const height = data.readUInt32BE(20);
    if (!width || !height || width * height > 4096 * 4096) {
        throw new Error(`Nieobsługiwane wymiary tekstury ${name}: ${width} × ${height}.`);
    }
}

// Nazwy obrazków z archiwum są wyłącznie kluczami w bazie. Nie tworzą
// ścieżek do plików. Menu do pokazania informacji nie musi czytać PNG.
export function installPacks(root) {
    const file = join(root, 'textures.sqlite');
    let db;
    function open() {
        if (db) return db;
        db = new DatabaseSync(file, { timeout: 5000 });
        db.exec(`PRAGMA foreign_keys=ON;
            CREATE TABLE IF NOT EXISTS packs (
                id INTEGER PRIMARY KEY, store TEXT NOT NULL, key TEXT NOT NULL,
                metadata TEXT NOT NULL, UNIQUE (store, key)
            ) STRICT;
            CREATE TABLE IF NOT EXISTS images (
                pack INTEGER NOT NULL REFERENCES packs(id) ON DELETE CASCADE,
                section TEXT NOT NULL, name TEXT NOT NULL, png BLOB NOT NULL,
                PRIMARY KEY (pack, section, name)
            ) STRICT, WITHOUT ROWID;`);
        return db;
    }

    setTexturePackStorage({
        get maxTextureSize() { return maxTextureSize; },
        maxBytes: MAX_BYTES,
        get(store, key, infoOnly) {
            if (!db && !existsSync(file)) return;
            const row = open().prepare('SELECT id, metadata FROM packs WHERE store=? AND key=?').get(store, key);
            if (!row) return;
            const pack = JSON.parse(row.metadata);
            if (!infoOnly) {
                const images = db.prepare('SELECT section, name, png FROM images WHERE pack=?');
                for (const { section, name, png } of images.iterate(row.id)) {
                    pack[section][name] = new Blob([png], { type: 'image/png' });
                }
            }
            return pack;
        },
        clear(store) {
            if (db || existsSync(file)) open().prepare('DELETE FROM packs WHERE store=?').run(store);
        },
        async put(store, key, pack) {
            const metadata = { ...pack };
            const records = [];
            for (const section of ['files', 'extras', 'tiles']) {
                if (!pack[section]) continue;
                metadata[section] = Object.create(null);
                for (const [name, blob] of Object.entries(pack[section])) {
                    const bytes = Buffer.from(await blob.arrayBuffer());
                    checkPng(bytes, name);
                    records.push([section, name, bytes]);
                    metadata[section][name] = null;
                }
            }
            open().exec('BEGIN IMMEDIATE');
            try {
                const add = db.prepare('INSERT OR REPLACE INTO packs(store,key,metadata) VALUES(?,?,?)');
                const { lastInsertRowid } = add.run(store, key, JSON.stringify(metadata));
                const image = db.prepare('INSERT INTO images VALUES(?,?,?,?)');
                for (const row of records) image.run(lastInsertRowid, ...row);
                db.exec('COMMIT');
            } catch (error) {
                if (db.isTransaction) db.exec('ROLLBACK');
                throw error;
            }
        }
    });
    return () => {
        setTexturePackStorage(null);
        db?.close();
    };
}

export async function importPack(path, onProgress) {
    if (busy) throw new Error('Zaczekaj na zakończenie importu.');
    if (extname(path).toLowerCase() !== '.zip') throw new Error('Wybierz paczkę tekstur .zip.');
    busy = true;
    try {
        const zip = await openAsBlob(path);
        if (zip.size > MAX_BYTES) throw new Error('Paczka tekstur jest większa niż 512 MB.');
        const { ATLAS_TILES } = await import('../src/rendering/TextureAtlas.js');
        await importTexturePack(new File([zip], basename(path)), Object.keys(ATLAS_TILES), onProgress);
        reducedResolution(true);
        startSucceeded();
        return await getPackInfo();
    } finally {
        busy = false;
    }
}

export async function resetPack() {
    if (busy) throw new Error('Zaczekaj na zakończenie importu.');
    await removeTexturePack();
    reducedResolution(true);
    startSucceeded();
}
