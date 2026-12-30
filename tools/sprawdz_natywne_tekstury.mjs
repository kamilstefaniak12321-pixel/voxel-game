import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempDisposableSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';
import { installBase } from '../native/base.mjs';
import { installStorage } from '../native/storage.mjs';
import { importPack, resetPack, getPackInfo, setPackLimit } from '../native/packs.mjs';
import { loadPackTiles, maxResolution, startSucceeded } from '../src/rendering/TexturePacks.js';

function zip(entries) {
    const body = [], directory = [];
    let offset = 0;
    for (const [file, content, method = 8, size = content.length] of entries) {
        const name = Buffer.from(file);
        const data = method ? deflateRawSync(content) : content;
        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50);
        local.writeUInt16LE(20, 4);
        local.writeUInt16LE(method, 8);
        local.writeUInt32LE(crc32(content), 14);
        local.writeUInt32LE(data.length, 18);
        local.writeUInt32LE(size, 22);
        local.writeUInt16LE(name.length, 26);
        const central = Buffer.alloc(46);
        central.writeUInt32LE(0x02014b50);
        central.writeUInt16LE(20, 4);
        local.copy(central, 6, 4);
        central.writeUInt32LE(offset, 42);
        offset += local.length + name.length + data.length;
        body.push(local, name, data);
        directory.push(central, name);
    }
    const index = Buffer.concat(directory);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50);
    end.writeUInt16LE(entries.length, 8);
    end.writeUInt16LE(entries.length, 10);
    end.writeUInt32LE(index.length, 12);
    end.writeUInt32LE(offset, 16);
    return Buffer.concat([...body, index, end]);
}

async function firstRun(root) {
    const storage = installStorage(root);
    try {
        assert.equal(maxResolution(16), 512);
        assert.equal(await getPackInfo(), null);
        const cv = document.createElement('canvas');
        cv.width = 32;
        cv.height = 64;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#e0088a';
        ctx.fillRect(0, 0, 32, 32);
        ctx.fillStyle = '#0000ff';
        ctx.fillRect(0, 32, 32, 32);
        const png = await cv.encode('png');
        const path = join(root, 'własna.ZIP');
        const tile = 'test/bloki/grass_top.png';
        writeFileSync(path, zip([
            ['test/paczka.json', Buffer.from('{"nazwa":"Łąka"}')],
            [tile, png], ['test/niebo/ksiezyc.png', png, 0]
        ]));
        const report = await importPack(path);
        assert.equal(report.name, 'Łąka');
        assert.equal(report.tiles, 1);
        assert.deepEqual(report.extras, ['moon']);
        assert.equal(report.source, 32);
        const { atlasReady } = await import('../src/rendering/TextureAtlas.js');
        await atlasReady;
        assert.equal((await loadPackTiles(64)).tiles.size, 1);
        writeFileSync(path, zip([[tile, png, 8, 1]]));
        await assert.rejects(importPack(path), /zaniżony rozmiar/);
        writeFileSync(path, zip([['test/niebo/ksiezyc.png', Buffer.from('bad')]]));
        await assert.rejects(importPack(path), /Nieprawidłowy plik PNG/);
        assert.equal((await getPackInfo()).name, 'Łąka');
        assert.equal((await loadPackTiles(64)).tiles.size, 1);
    } finally { await storage.close(); }
}

async function afterRestart(root) {
    const storage = installStorage(root);
    try {
        const { atlasReady, ATLAS_TILES } = await import('../src/rendering/TextureAtlas.js');
        const atlas = await atlasReady;
        assert.equal(atlas.tileSize, 32);
        assert.equal(atlas.pack.name, 'Łąka');
        assert.equal(atlas.extras.moon.type, 'image/png');
        const { x, y } = ATLAS_TILES.grass_top;
        const rgba = atlas.image.getContext('2d').getImageData(x * 32 + 3, y * 32 + 30, 1, 1).data;
        assert.deepEqual([...rgba], [224, 8, 138, 255]);
        startSucceeded();
        const cached = await loadPackTiles(64);
        assert.equal((await createImageBitmap(cached.tiles.get('grass_top'))).width, 64);
        await resetPack();
        assert.equal(await getPackInfo(), null);
        assert.equal(await loadPackTiles(32), null);
    } finally { await storage.close(); }
}

installBase();
setPackLimit(8192);
if (process.argv[2]) {
    assert.equal(dirname(process.argv[2]), tmpdir());
    assert.match(basename(process.argv[2]), /^vr-texture-test-[A-Za-z0-9]{6}$/);
    await afterRestart(process.argv[2]);
} else {
    const temp = mkdtempDisposableSync(join(tmpdir(), 'vr-texture-test-'));
    try {
        await firstRun(temp.path);
        const proc = spawnSync(process.execPath, ['--no-warnings', import.meta.filename, temp.path], {
            stdio: 'inherit', timeout: 60000
        });
        if (proc.error) throw proc.error;
        assert.equal(proc.status, 0);
        console.log('OK: import ZIP, kontrola danych, PNG, trwała pamięć skalowania, atlas po ponownym uruchomieniu i reset.');
    } finally {
        temp.remove();
    }
}
