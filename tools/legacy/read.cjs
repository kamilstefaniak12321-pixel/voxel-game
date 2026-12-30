// Czytnik uruchamiany wyłącznie w tymczasowej kopii Electron.
const { app, BrowserWindow, protocol, session } = require('electron');
const { existsSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const codec = require('./codec.cjs');
const temp = resolve(__dirname, '../../..');

app.setPath('userData', join(temp, 'profile'));
app.disableHardwareAcceleration();
protocol.registerSchemesAsPrivileged([{
    scheme: 'gra', privileges: { standard: true, secure: true, supportFetchAPI: true }
}]);

async function openSource() {
    window.read = request => new Promise((ok, fail) => {
        request.onsuccess = () => ok(request.result);
        request.onerror = () => fail(request.error);
    });
    const request = indexedDB.open('voxel-game');
    request.onupgradeneeded = () => request.transaction.abort();
    window.db = await read(request);
    const worlds = await read(db.transaction('worlds').objectStore('worlds').getAll());
    const settings = ['voxel-game-settings', 'voxel-game-achievements', 'voxel-game-skin', 'voxel-game-recipe-book']
        .map(key => [key, localStorage.getItem(key)]).filter(([, value]) => value !== null);
    return { worlds, settings };
}

async function nextPage() {
    const query = window.after && IDBKeyRange.lowerBound(window.after, true);
    const page = await read(db.transaction('chunks').objectStore('chunks').getAll(query, 64));
    if (page.length) {
        const { worldId, cx, cz } = page.at(-1);
        window.after = [worldId, cx, cz];
    }
    return page;
}

app.whenReady().then(async () => {
    session.defaultSession.webRequest.onBeforeRequest((request, done) => {
        done({ cancel: !request.url.startsWith('gra://voxel-game/') });
    });
    protocol.handle('gra', () => new Response('<!doctype html>', {
        headers: { 'Content-Type': 'text/html', 'Content-Security-Policy': "default-src 'none'" }
    }));
    const win = new BrowserWindow({
        show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
    });
    await win.loadURL('gra://voxel-game/index.html');
    const run = fn => win.webContents.executeJavaScript(`(${fn.toString()})()`);
    if (existsSync(join(__dirname, 'fixture.cjs'))) {
        await run(require('./fixture.cjs'));
        await session.defaultSession.flushStorageData();
        return;
    }
    const { worlds, settings } = await run(openSource);
    const indices = new Map(worlds.map((world, i) => [world.id, i]));
    const pages = worlds.map(() => 0);
    for (;;) {
        const page = await run(nextPage);
        const groups = new Map();
        for (const { worldId, cx, cz, blocks } of page) {
            const index = indices.get(worldId);
            if (index === undefined) throw new Error('Znaleziono chunk bez świata.');
            if (!(blocks instanceof Uint8Array || blocks instanceof Uint16Array)) {
                throw new Error('Nieznany format bloków.');
            }
            if (!groups.has(index)) groups.set(index, []);
            groups.get(index).push({ cx, cz, blocks });
        }
        for (const [i, data] of groups) {
            writeFileSync(join(temp, `${i}-${pages[i]++}.json`), codec.encode(data));
        }
        if (page.length < 64) break;
    }
    writeFileSync(join(temp, 'index.json'), codec.encode({ worlds, pages, settings }));
}).then(() => app.quit(), error => {
    console.error('Nie udało się odczytać danych z kopii IndexedDB.', error);
    app.exit(1);
});
