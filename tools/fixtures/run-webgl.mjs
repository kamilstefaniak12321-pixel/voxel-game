import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const mime = {
    '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg',
    '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png',
    '.webp': 'image/webp', '.jpg': 'image/jpeg'
};

function serveFixture(fixture, mainProbe) {
    return createServer(async (req, res) => {
        try {
            const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
            if (pathname === '/') {
                res.setHeader('Content-Type', 'text/html');
                if (mainProbe) {
                    res.end(await readFile(resolve(root, 'index.html')));
                    return;
                }
                res.end(`<!doctype html><meta charset="utf-8"><body style="margin:0">
                    <script type="importmap">{"imports":{"three":"/lib/three/three.module.js"}}</script>
                    <script type="module">import {run} from '/tools/fixtures/${fixture}.js';
                        window.result = await run().catch(e => ({error:e.stack}));</script>`);
                return;
            }
            const path = resolve(root, '.' + pathname);
            if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) {
                res.writeHead(403).end();
                return;
            }
            res.setHeader('Content-Type', mime[extname(path)] ?? 'application/octet-stream');
            if (mainProbe && pathname === '/src/main.js') {
                res.end((await readFile(path, 'utf8')) + '\n' + mainProbe);
            } else res.end(await readFile(path));
        } catch {
            res.writeHead(404).end();
        }
    });
}

// Chromium/WebGL2 w odizolowanym profilu. Scena zwraca wyniki oraz opcjonalne PNG.
export async function runWebglFixture(fixture, defaultOutput, { mainProbe, drive } = {}) {
    const output = resolve(process.env.VOXEL_TEST_OUTPUT ?? defaultOutput);
    const profilePrefix = 'voxel-' + fixture + '-';
    const profile = await mkdtemp(resolve(tmpdir(), profilePrefix));
    await mkdir(output, {recursive: true});
    const server = serveFixture(fixture, mainProbe);
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const defaultChrome = process.platform === 'win32'
        ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' : 'google-chrome';
    let chrome, socket, startupError;
    let logs = '';
    try {
        chrome = spawn(process.env.CHROME_BIN ?? defaultChrome, [
            '--headless', '--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader',
            '--enable-unsafe-swiftshader', '--no-first-run', '--disable-background-networking',
            '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--window-size=960,600',
            '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'
        ], {stdio: ['ignore', 'pipe', 'pipe']});
        chrome.on('error', error => { startupError = error; });
        chrome.stdout.on('data', data => { logs += data; });
        chrome.stderr.on('data', data => { logs += data; });
        let port;
        const deadline = Date.now() + 20000;
        while (!(port = logs.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)?.[1])) {
            if (startupError) throw startupError;
            if (chrome.exitCode !== null || Date.now() >= deadline) throw Error('Chrome failed: ' + logs);
            await wait(100);
        }
        const pages = await fetch(`http://127.0.0.1:${port}/json/list`).then(response => response.json());
        socket = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
        await once(socket, 'open');
        let sequence = 0;
        const pending = new Map();
        socket.addEventListener('message', event => {
            const message = JSON.parse(event.data);
            const request = pending.get(message.id);
            if (request) {
                pending.delete(message.id);
                clearTimeout(request.timer);
                if (message.error) request.reject(Error(JSON.stringify(message.error)));
                else request.resolve(message.result);
            } else if (message.method === 'Runtime.exceptionThrown') {
                logs += '\n' + JSON.stringify(message.params);
            }
        });
        const call = (method, params = {}) => new Promise((resolve, reject) => {
            const id = ++sequence;
            const timer = setTimeout(() => {
                pending.delete(id);
                reject(Error('Timeout ' + method));
            }, 60000);
            pending.set(id, {resolve, reject, timer});
            socket.send(JSON.stringify({id, method, params}));
        });
        await call('Runtime.enable');
        await call('Page.enable');
        const query = process.env.VOXEL_TEST_DEBUG ? '?debug' : '';
        const origin = `http://127.0.0.1:${server.address().port}`;
        let result;
        if (drive) {
            result = await drive(call, origin);
        } else {
            await call('Page.navigate', {url: origin + '/' + query});
            const until = Date.now() + 420000;
            while (!result && Date.now() < until) {
                const response = await call('Runtime.evaluate', {expression: 'window.result', returnByValue: true});
                result = response.result?.value;
                if (!result) await wait(100);
            }
        }
        assert.ok(result, 'Browser test completed');
        assert.ok(!result.error, result.error);
        for (const [name, data] of Object.entries(result.shots ?? {})) {
            await writeFile(resolve(output, name + '.png'), Buffer.from(data, 'base64'));
        }
        delete result.shots;
        await writeFile(resolve(output, 'render.json'), JSON.stringify(result, null, 2));
        return result;
    } finally {
        await writeFile(resolve(output, 'chrome.log'), logs);
        socket?.close();
        if (chrome && chrome.exitCode === null && !chrome.signalCode && chrome.pid) {
            const exited = once(chrome, 'exit');
            chrome.kill('SIGKILL');
            await exited;
        }
        server.closeAllConnections();
        await new Promise(resolve => server.close(resolve));
        const checked = resolve(profile);
        assert.ok(checked.startsWith(resolve(tmpdir()) + sep) && checked.split(sep).at(-1).startsWith(profilePrefix));
        await rm(checked, {recursive: true, force: true, maxRetries: 5, retryDelay: 100});
    }
}
