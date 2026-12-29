// VOXEL_QA_ELECTRON — ten sam ukryty host co w sprawdz_atlasy_webgl.mjs.
// VOXEL_TERRAIN_TYPE — realistic-coast, realistic-shores, realistic-rivers, realistic-alpine lub realistic-346. Do porównania
// zmieniamy tylko ten parametr, zachowując ziarno i bezwzględne pozycje.
// VOXEL_TERRAIN_CAMERAS — np. [{"name":"szczyt","eye":[1280,199,-960],"target":[1392,202,-1296],"fov":56}]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, resolve, sep } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const terrain = process.env.VOXEL_TERRAIN_TYPE ?? 'realistic-alpine';
assert(['realistic-346', 'realistic-alpine', 'realistic-rivers', 'realistic-shores', 'realistic-coast'].includes(terrain), 'Nieznany VOXEL_TERRAIN_TYPE');
const seed = Number(process.env.VOXEL_TERRAIN_SEED ?? 42);
assert(Number.isSafeInteger(seed), 'Ziarno musi być liczbą całkowitą');
const views = process.env.VOXEL_TERRAIN_CAMERAS ? JSON.parse(process.env.VOXEL_TERRAIN_CAMERAS) : [
    { name: 'dolina', eye: [1280, 199, -960], target: [1392, 202, -1296], fov: 56 },
    { name: 'grzbiet', eye: [1890, 347, -1340], target: [1680, 256, -1584] }
];
const point = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
assert(Array.isArray(views) && views.length, 'Potrzeba co najmniej jednego ujęcia');
const cameras = views.map(({ name, eye, target, fov = 60 }) => {
    assert(typeof name === 'string' && /^[a-z0-9_-]+$/i.test(name), 'Niedozwolona nazwa PNG');
    assert(point(eye) && point(target) && eye.some((v, i) => v !== target[i]), name + ' — położenie kamery i celu');
    assert(Number.isInteger(fov) && fov >= 50 && fov <= 110, name + ' — pole widzenia 50–110°');
    return { name, eye, target, fov };
});
assert.equal(new Set(cameras.map(c => c.name.toLowerCase())).size, cameras.length, 'Powtórzona nazwa ujęcia');
const electron = process.env.VOXEL_QA_ELECTRON;
assert(electron, 'Ustaw VOXEL_QA_ELECTRON na ścieżkę do Electron');
const output = resolve(process.env.VOXEL_TEST_OUTPUT ?? 'test-results/pasma-' + terrain);
const mime = { '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png',
    '.ogg': 'audio/ogg', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const missing = [];
const server = createServer(async (req, res) => {
    try {
        const path = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
        if (path === '/favicon.ico') return res.writeHead(204).end();
        if (path === '/') {
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'");
            return res.end(`<!doctype html><meta charset="utf-8"><body style="margin:0">
                <script type="importmap">{"imports":{"three":"/lib/three/three.module.js"}}</script>`);
        }
        const filename = resolve(root, '.' + path);
        if (!filename.startsWith(root) || !/^\/(src|assets|lib|tools\/fixtures)\//.test(path)) {
            return res.writeHead(403).end();
        }
        res.setHeader('Content-Type', mime[extname(filename)] ?? 'application/octet-stream');
        res.end(await readFile(filename));
    } catch { missing.push(req.url); res.writeHead(404).end(); }
});

await mkdir(output, { recursive: true });
const prefix = resolve(tmpdir(), 'voxel-pasma-');
const profile = await mkdtemp(prefix);
let host, socket, logs = '', failed;
try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    host = spawn(electron, [resolve(root, 'tools/fixtures/tree-showcase-electron.cjs'), '--remote-debugging-port=0'], {
        windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, VOXEL_TREE_QA_PROFILE: profile }
    });
    host.on('error', error => failed = error);
    for (const stream of [host.stdout, host.stderr]) stream.on('data', data => logs += data);
    const deadline = Date.now() + 30000;
    let page;
    while (!page) {
        if (failed) throw failed;
        if (host.exitCode !== null || Date.now() > deadline) throw Error('Nie uruchomiono Electron. ' + logs);
        await pause(100);
        const port = logs.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)?.[1];
        // CDP widzi kartę, zanim Electron zakończy pierwsze loadURL.
        // Zbyt wczesne Page.navigate przerywa start okna (ERR_ABORTED).
        if (port && logs.includes('VOXEL_QA_WINDOW_READY')) {
            const pages = await fetch('http://127.0.0.1:' + port + '/json/list').then(r => r.json());
            page = pages.find(p => p.type === 'page' && p.url === 'about:blank');
        }
    }
    assert.equal(new URL(page.webSocketDebuggerUrl).hostname, '127.0.0.1');
    socket = new WebSocket(page.webSocketDebuggerUrl);
    await once(socket, 'open', { signal: AbortSignal.timeout(10000) });
    let sequence = 0;
    async function call(method, params) {
        const id = ++sequence;
        const signal = AbortSignal.timeout(210000);
        socket.send(JSON.stringify({ id, method, params }));
        for (;;) {
            const [event] = await once(socket, 'message', { signal });
            const response = JSON.parse(event.data);
            if (response.id !== id) continue;
            if (response.error) throw Error(response.error.message);
            return response.result;
        }
    }
    async function evaluate(expression) {
        const { result, exceptionDetails } = await call('Runtime.evaluate',
            { expression, awaitPromise: true, returnByValue: true });
        if (exceptionDetails) throw Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value;
    }
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    await call('Page.navigate', { url });
    const until = Date.now() + 15000;
    while (!(await evaluate(`location.href === "${url}" && document.readyState === "complete"`))) {
        assert(Date.now() < until, 'Nie załadowano strony testu');
        await pause(50);
    }
    const options = { terrain, seed, cameras };
    await evaluate(`import('/tools/fixtures/pasma.js').then(async m => {
        window.qa = await m.start(${JSON.stringify(options)});
    })`);
    const captures = [];
    for (const [i, camera] of cameras.entries()) {
        console.log(terrain, seed, camera.name);
        const { png, ...stats } = await evaluate(`window.qa.capture(${i})`);
        const data = Buffer.from(png, 'base64');
        assert.equal(data.readUInt32BE(16), 1280);
        assert.equal(data.readUInt32BE(20), 800);
        assert(stats.far.shown > 0 && stats.far.missing === 0 && !stats.far.transitioningTiles);
        await writeFile(resolve(output, camera.name + '.png'), data);
        captures.push({ ...camera, ...stats });
    }
    await evaluate('window.qa.stop()');
    await writeFile(resolve(output, 'render.json'), JSON.stringify({ terrain, seed, captures, missing }, null, 2) + '\n');
    assert.deepEqual(missing, [], 'Brakujące pliki gry');
    console.log('OK — zapisano', captures.length, 'ujęć w', output);
} finally {
    socket?.close();
    if (host?.pid && host.exitCode === null && !host.signalCode) {
        const exited = once(host, 'exit');
        host.kill('SIGKILL');
        await exited;
    }
    server.closeAllConnections();
    server.close();
    await writeFile(resolve(output, 'chrome.log'), logs);
    assert(profile.startsWith(prefix) && profile.startsWith(resolve(tmpdir()) + sep));
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
