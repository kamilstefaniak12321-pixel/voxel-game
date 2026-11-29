// ------------------------------------------------------------
// WSPÓLNE STACJE I POŻAR TRAWY W PRAWDZIWEJ GRZE (1.51.2) - dwie karty
// Chrome, tryb przygody (audyt 1.51.1, ustalenia 01-04)
//
// Gospodarz i gość w osobnych kartach (prawdziwe Game, NetHost,
// NetClient - jak tools/sprawdz_multiplayer_webgl.mjs). Sprawdza:
// - jeden wytop to jeden kęs, gdy obaj sięgają w tej samej chwili,
// - partia 11 kawałków węgla z mielerza to łącznie 11,
// - dwa wkłady węgla naraz to dwa kawałki w dymarce,
// - postęp wytopu u gościa,
// - płomienie trawy u gościa: te same klucze, ciepło, zniknięcie po
//   ugaszeniu,
// - wspólny kamień i patyk, jedno owocowanie oraz zachowany zapas drzewa
//   i ekwipunek po ponownym wejściu gościa (1.53.0).
// Zrzuty: test-results/stacje/.
//
// Uruchomienie: node tools/sprawdz_stacje_webgl.mjs
// ------------------------------------------------------------
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(process.env.VOXEL_TEST_OUTPUT ?? 'test-results/stacje');
await mkdir(output, { recursive: true });
const profile = await mkdtemp(resolve(tmpdir(), 'voxel-multiplayer-'));
const mime = { '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css', '.webp': 'image/webp' };
const server = createServer(async (req, res) => {
    try {
        const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
        if (pathname === '/favicon.ico') { res.writeHead(204).end(); return; }
        if (pathname === '/') {
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(`<!doctype html><html lang="pl"><meta charset="utf-8"><style>body{margin:0;background:#888}canvas{display:block}</style><body>
                <script type="importmap">{"imports":{"three":"/lib/three/three.module.js"}}</script>
                <script type="module">import * as mp from '/tools/fixtures/multiplayer.js'; window.mp = mp; window.ready = true;</script>`);
            return;
        }
        const path = resolve(root, '.' + pathname);
        if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) { res.writeHead(403).end(); return; }
        res.setHeader('Content-Type', mime[extname(path)] ?? 'application/octet-stream'); res.end(await readFile(path));
    } catch { res.writeHead(404).end(); }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const pageUrl = `http://127.0.0.1:${server.address().port}/`;

const pause = (ms) => new Promise((done) => setTimeout(done, ms));
let chrome, logs = '', startupError;
const sockets = [];
let checks = 0;
const check = (condition, message) => { assert.ok(condition, message); checks++; };

async function page(port, url) {
    const target = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' }).then((r) => r.json());
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    sockets.push(socket);
    await once(socket, 'open');
    let sequence = 0;
    const pending = new Map(), exceptions = [];
    socket.addEventListener('message', (event) => {
        const message = JSON.parse(event.data), request = pending.get(message.id);
        if (request) {
            pending.delete(message.id); clearTimeout(request.timer);
            message.error ? request.reject(Error(JSON.stringify(message.error))) : request.resolve(message.result);
        } else if (message.method === 'Runtime.exceptionThrown') {
            exceptions.push(message.params); logs += '\n' + JSON.stringify(message.params);
        }
    });
    const call = (method, params = {}, timeout = 240000) => new Promise((done, reject) => {
        const id = ++sequence, timer = setTimeout(() => { pending.delete(id); reject(Error(`Timeout ${method}`)); }, timeout);
        pending.set(id, { resolve: done, reject, timer }); socket.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async (expression) => {
        const response = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        assert.ok(!response.exceptionDetails, JSON.stringify(response.exceptionDetails));
        return response.result?.value;
    };
    await call('Runtime.enable');
    await call('Emulation.setDeviceMetricsOverride', { width: 960, height: 600, deviceScaleFactor: 1, mobile: false });
    const deadline = Date.now() + 60000;
    while (!(await evaluate('Boolean(window.ready)').catch(() => false))) {
        assert.ok(Date.now() < deadline, 'Strona testu się wczytuje');
        await pause(100);
    }
    return { evaluate, exceptions };
}

async function savePng(name, dataUrl) {
    assert.ok(typeof dataUrl === 'string' && dataUrl.startsWith('data:image/png;base64,'), `Zrzut ${name}`);
    await writeFile(resolve(output, name), Buffer.from(dataUrl.split(',')[1], 'base64'));
}

try {
    chrome = spawn(process.env.CHROME_BIN ?? (process.platform === 'win32'
        ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' : 'google-chrome'), [
        '--headless', '--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
        '--no-first-run', '--disable-background-networking', '--disable-renderer-backgrounding',
        '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--window-size=960,600',
        '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'
    ], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    chrome.on('error', (error) => { startupError = error; });
    chrome.stdout.on('data', (data) => { logs += data; });
    chrome.stderr.on('data', (data) => { logs += data; });
    let port;
    const startupDeadline = Date.now() + 20000;
    while (!(port = logs.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)?.[1])) {
        if (startupError) throw startupError;
        if (chrome.exitCode !== null || Date.now() > startupDeadline) throw Error(`Chrome failed: ${logs}`);
        await pause(100);
    }
    const host = await page(port, pageUrl);
    const guest = await page(port, pageUrl);

    // --- Gospodarz: dymarka z gotowym kęsem, wypalony mielerz, kod ---------------
    const code = await host.evaluate(`(async () => {
        window.h = await mp.startHost({ mode: 'adventure' });
        const g = h.game, p = g.player.pos;
        const x = Math.floor(p.x), z = Math.floor(p.z);
        const by = h.ground(x + 3, z) + 1;
        h.set(x + 3, by, z, 'bloomery');
        window.bloom = { x: x + 3, y: by, z };
        const b = g.bloomeries.at(window.bloom);
        g.bloomeries.light(b, true); g.bloomeries.finish(b);
        const py = h.ground(x + 5, z + 2) + 1;
        h.set(x + 5, py, z + 2, 'woodpile');
        window.pile = { x: x + 5, y: py, z: z + 2 };
        const W = await import('/src/game/WoodpileState.js');
        const pile = W.newWoodpile(window.pile.x, window.pile.y, window.pile.z); pile.coal = 11;
        g.woodpiles.piles.set(window.pile.x + ',' + window.pile.y + ',' + window.pile.z, pile); g.woodpiles.version++;
        for (let i = 0; i < g.inventory.slots.length; i++) g.inventory.set(i, null);
        window.hitOf = (pos, type) => ({ hit: true, block: { ...pos, type }, normal: { x: 0, y: 0, z: 1 } });
        window.hand = (item) => { g.inventory.set(0, item); g.inventory.selected = 0; };
        await h.run(1);
        return JSON.stringify({ code: await h.open(), bloom: window.bloom, pile: window.pile });
    })()`).then(JSON.parse);
    check(/^VOXEL-[2-9A-Z]{4}-[2-9A-Z]{4}$/.test(code.code), `Kod zaproszenia ${code.code}`);
    const hostLoop = (seconds) => host.evaluate(`h.run(${seconds})`);
    const loop = host.evaluate('(async () => { window.hostRunning = true; while (window.hostRunning) await h.run(0.2); })()');
    await guest.evaluate(`(async () => {
        window.g = await mp.startGuest(${JSON.stringify(code.code)});
        window.bloom = ${JSON.stringify(code.bloom)}; window.pile = ${JSON.stringify(code.pile)};
        const game = g.game;
        for (let i = 0; i < game.inventory.slots.length; i++) game.inventory.set(i, null);
        window.hitOf = (pos, type) => ({ hit: true, block: { ...pos, type }, normal: { x: 0, y: 0, z: 1 } });
        window.hand = (item) => { game.inventory.set(0, item); game.inventory.selected = 0; };
    })()`);
    await host.evaluate('window.hostRunning = false'); await loop;
    const both = (seconds) => Promise.all([hostLoop(seconds), guest.evaluate(`g.run(${seconds})`)]);
    await both(3);

    // --- 02. Jeden wytop - jeden kęs, choć obaj sięgają w tej samej chwili -------
    const seen = await guest.evaluate('JSON.stringify({ mode: g.game.mode, phase: g.game.bloomeries.get(bloom)?.phase, coal: g.game.woodpiles.get(pile)?.coal })').then(JSON.parse);
    check(seen.mode === 'adventure' && seen.phase === 'done' && seen.coal === 11, `Gość widzi gotowy kęs i 11 kawałków węgla (${JSON.stringify(seen)})`);
    await guest.evaluate("hand(null); g.game.bloomeries.interact(hitOf(bloom, 'bloomery'), null); true");
    await host.evaluate("hand(null); h.game.bloomeries.interact(hitOf(bloom, 'bloomery'), null); true");
    await both(2);
    const ingots = await Promise.all([host.evaluate("h.game.inventory.count('meteoric_iron')"), guest.evaluate("g.game.inventory.count('meteoric_iron')")]);
    check(ingots[0] + ingots[1] === 1, `Gospodarz i gość sięgają naraz: jeden kęs łącznie (gospodarz ${ingots[0]}, gość ${ingots[1]})`);
    const after = await Promise.all([host.evaluate('h.game.bloomeries.get(bloom).phase'), guest.evaluate('g.game.bloomeries.get(bloom).phase')]);
    check(after[0] === 'idle' && after[1] === 'idle', 'Po odbiorze dymarka jest pusta u obu');

    // --- 02. Węgiel z mielerza: partia 11 to łącznie 11 -------------------------
    await host.evaluate("for (let i = 0; i < h.game.inventory.slots.length; i++) h.game.inventory.set(i, null); true");
    await guest.evaluate("for (let i = 0; i < g.game.inventory.slots.length; i++) g.game.inventory.set(i, null); g.game.inventory.selected = 0; g.game.woodpiles.interact(hitOf(pile, 'woodpile'), null, true); true");
    await host.evaluate("h.game.inventory.selected = 0; h.game.woodpiles.interact(hitOf(pile, 'woodpile'), null, true); true");
    await both(2);
    const coal = await Promise.all([host.evaluate("h.game.inventory.count('charcoal')"), guest.evaluate("g.game.inventory.count('charcoal')"), host.evaluate('h.game.woodpiles.get(pile)?.coal ?? 0')]);
    check(coal[0] + coal[1] === 11 && coal[2] === 0, `Obaj biorą cały węgiel naraz: łącznie 11, nie 22 (gospodarz ${coal[0]}, gość ${coal[1]}, w stosie ${coal[2]})`);

    // --- 03. Dwa wkłady naraz - dwa kawałki w dymarce ---------------------------
    await guest.evaluate("for (let i = 0; i < g.game.inventory.slots.length; i++) g.game.inventory.set(i, null); hand({ type: 'charcoal', count: 1 }); g.game.bloomeries.interact(hitOf(bloom, 'bloomery'), 'charcoal'); true");
    await host.evaluate("for (let i = 0; i < h.game.inventory.slots.length; i++) h.game.inventory.set(i, null); hand({ type: 'charcoal', count: 1 }); h.game.bloomeries.interact(hitOf(bloom, 'bloomery'), 'charcoal'); true");
    await both(2);
    const put = await Promise.all([host.evaluate('h.game.bloomeries.get(bloom).coal'), guest.evaluate('g.game.bloomeries.get(bloom).coal'), host.evaluate("h.game.inventory.count('charcoal')"), guest.evaluate("g.game.inventory.count('charcoal')")]);
    check(put[0] === 2 && put[1] === 2 && put[2] === 0 && put[3] === 0, `Dwaj gracze dokładają po węglu: w dymarce 2 u obu, każdy wydał jeden (${put.join(', ')})`);
    // Gość wkłada meteoryt i resztę węgla.
    await guest.evaluate("hand({ type: 'meteorite', count: 1 }); g.game.bloomeries.interact(hitOf(bloom, 'bloomery'), 'meteorite'); true");
    await both(1);
    await guest.evaluate("hand({ type: 'charcoal', count: 9 }); g.game.player.crouching = true; g.game.bloomeries.interact(hitOf(bloom, 'bloomery'), 'charcoal', true); true");
    await both(2);
    const load = await Promise.all([host.evaluate('JSON.stringify(h.game.bloomeries.get(bloom))'), guest.evaluate("g.game.inventory.count('charcoal') + ':' + g.game.inventory.count('meteorite')")]);
    check(JSON.parse(load[0]).coal === 8 && JSON.parse(load[0]).ore === true && load[1] === '3:0', `Gość dokłada wsad: 8 kawałków i meteoryt, z 9 kawałków ubyło 6 (${load[1]})`);

    // --- 04. Postęp wytopu widać u gościa ---------------------------------------
    await host.evaluate('(() => { const b = h.game.bloomeries.get(bloom); h.game.bloomeries.light(b); b.time = 120; return b.phase; })()');
    await both(3);
    const progress = await Promise.all([host.evaluate('h.game.bloomeries.description(h.game.bloomeries.get(bloom))'), guest.evaluate('g.game.bloomeries.description(g.game.bloomeries.get(bloom))'), guest.evaluate("g.block(bloom.x, bloom.y, bloom.z)")]);
    check(/wytop [67]\d%/.test(progress[0]) && /wytop [67]\d%/.test(progress[1]), `Po dwóch minutach obaj widzą ten sam postęp (gospodarz: ${progress[0]} | gość: ${progress[1]})`);
    check(progress[2] === 'bloomery_lit', 'Gość widzi płonącą dymarkę');

    // --- 01. Pożar trawy: ten sam u obu, znika razem z ogniem --------------------
    const fire = await host.evaluate(`(async () => {
        const g = h.game, p = g.player.pos;
        let spot = null;
        for (let r = 6; r < 40 && !spot; r += 2) for (let a = 0; a < 12 && !spot; a++) {
            const x = Math.floor(p.x + Math.cos(a) * r), z = Math.floor(p.z + Math.sin(a) * r), y = h.ground(x, z);
            if (h.block(x, y, z) === 'grass' && g.wildfire.igniteGrass(x, y, z, 'player', true).ok) spot = { x, y, z };
        }
        return JSON.stringify({ spot, mode: g.wildfire.mode, keys: [...g.wildfire.flames.keys()] });
    })()`).then(JSON.parse);
    check(fire.spot && fire.keys.length >= 1 && fire.keys.every((key) => key.startsWith('g:')), `Gospodarz podpalił trawę (${JSON.stringify(fire)})`);
    await both(2);
    const burning = await Promise.all([host.evaluate('JSON.stringify([...h.game.wildfire.flames.keys()].sort())'), guest.evaluate('JSON.stringify([...g.game.wildfire.flames.keys()].sort())'),
        guest.evaluate(`g.game.wildfire.heatAt(${fire.spot.x + 0.5}, ${fire.spot.y + 1}, ${fire.spot.z + 0.5})`)]);
    const hostKeys = JSON.parse(burning[0]), guestKeys = JSON.parse(burning[1]);
    check(guestKeys.length >= 1 && guestKeys.every((key) => key.startsWith('g:')) && guestKeys.some((key) => hostKeys.includes(key)), `Gość obecny przy zapłonie widzi płomienie trawy pod tymi samymi kluczami (${burning[1]})`);
    check(burning[2] > 0, `Gość czuje ciepło pożaru (+${Number(burning[2]).toFixed(1)}°)`);
    const eye = [fire.spot.x - 6, fire.spot.y + 5, fire.spot.z - 6], target = [fire.spot.x, fire.spot.y, fire.spot.z];
    await savePng('pozar-gospodarz.png', await host.evaluate(`h.frame(${JSON.stringify(eye)}, ${JSON.stringify(target)})`));
    await savePng('pozar-gosc.png', await guest.evaluate(`g.frame(${JSON.stringify(eye)}, ${JSON.stringify(target)})`));
    await host.evaluate('h.game.wildfire.putOutAll(); true');
    await both(3);
    const out = await Promise.all([host.evaluate('h.game.wildfire.flames.size'), guest.evaluate('g.game.wildfire.flames.size'),
        guest.evaluate(`g.game.wildfire.heatAt(${fire.spot.x + 0.5}, ${fire.spot.y + 1}, ${fire.spot.z + 0.5})`)]);
    check(out[0] === 0 && out[1] === 0 && out[2] === 0, `Po ugaszeniu: bez płomieni i bez ciepła u obu (${out.join(', ')})`);

    // Dwie dłonie przy jednym kamieniu i tym samym owocującym drzewie.
    const location = await host.evaluate(`(async () => {
        h.game.time.days = 10.45;
        window.early = (await import('/tools/fixtures/shared-foraging.js')).setupSharedForaging(h);
        return early.location;
    })()`);
    const setupGuest = `(async () => {
        window.early = (await import('/tools/fixtures/shared-foraging.js')).setupSharedForaging(g, ${JSON.stringify(location)});
        return early.report();
    })()`;
    await guest.evaluate(setupGuest);
    await both(1);
    const reports = () => Promise.all([host.evaluate('early.report()'), guest.evaluate('early.report()')]);
    const pair = action => Promise.all([host.evaluate(action), guest.evaluate(action)]);
    check((await reports()).every(side => side.stone === 'loose_basalt' && side.leaf === 'jablon_leaves_jablka'), 'Ten sam kamień i te same jabłka na obu końcach połączenia');
    await pair('early.stone()');
    await both(0.8);
    const afterStone = await reports();
    check(afterStone.every(side => side.stone === null) && afterStone[0].basalt + afterStone[1].basalt === 1,
        'Jeden luźny bazalt daje jedną głowicę łącznie');
    await guest.evaluate('early.granite()');
    await both(0.5);
    check((await reports())[1].granite === 1, 'Gość sam zbiera drugi rodzaj skały przez gospodarza');
    // Uderzają obaj, w różne bloki tego samego pnia, aż zapas się skończy.
    for (let hit = 0; hit < 4; hit++) {
        await Promise.all([host.evaluate('early.shake(1)'), guest.evaluate('early.shake(2)')]);
        await both(0.5);
        if (hit === 0) check((await reports())[0].treeHits === 2,
            'Dwa pierwsze ciosy z osobnych kart zostały rozliczone przez gospodarza na jednym korzeniu');
        await Promise.all([host.evaluate('h.step(20)'), guest.evaluate('g.step(20)')]);
    }
    await both(0.8);
    const shaken = await reports();
    check(shaken[0].treeHits >= 2 && shaken[0].treeHits <= 5 && shaken[0].twigDrops.length > 0, 'Gospodarz zużył zapas jednego drzewa');
    check(shaken.every(side => side.leaf === 'jablon_leaves_jablka_growing') &&
        shaken[0].appleDrops.length === 1 && JSON.stringify(shaken[0].appleDrops) === JSON.stringify(shaken[1].appleDrops),
        'Jeden zbiór z jednej dojrzałej korony oraz te same ID łupu owocowego u gościa');
    const sharedSticks = shaken[0].twigDrops.reduce((n, d) => n + d.count, 0);
    check(sharedSticks >= 1 && sharedSticks <= 2 && JSON.stringify(shaken[0].twigDrops) === JSON.stringify(shaken[1].twigDrops),
        'Wspólne patyki są widoczne w obu światach');
    const pickedId = shaken[0].twigDrops[0].id;
    check((await pair(`early.walkTo(${JSON.stringify(pickedId)})`)).every(Boolean), 'Obaj podchodzą do tego samego patyka');
    await both(1.2);
    const picked = await reports();
    check(picked.every(side => side.twigDrops.every(d => d.id !== pickedId)) &&
        picked[0].sticks + picked[1].sticks + picked[0].twigDrops.reduce((n,d) => n + d.count,0) === sharedSticks,
        'Wspólne podniesienie zachowuje łączną liczbę patyków');

    check(await guest.evaluate('g.game.stop()'), 'Potwierdzony zapis ekwipunku gościa przed ponownym wejściem');
    await hostLoop(0.4);
    const disk = await host.evaluate(`(async () => {
        const saved = (await h.game.saver.storage.listWorlds()).find(w => w.id === h.game.worldInfo.id);
        return saved?.treeShaking?.[early.key];
    })()`);
    check(disk === shaken[0].treeHits, 'Zapas potrząśniętego drzewa zapisany na dysku gospodarza');
    const reconnect = host.evaluate('(async () => { window.hostRunning = true; while (window.hostRunning) await h.run(0.2); })()');
    try {
        await guest.evaluate(`(async () => { window.g = await mp.startGuest(${JSON.stringify(code.code)}); })()`);
    } finally {
        await host.evaluate('window.hostRunning = false'); await reconnect;
    }
    await guest.evaluate(setupGuest);
    await both(0.5);
    const restored = await reports();
    check(restored[1].stone === null && restored[1].granite === 1 && restored[1].sticks === picked[1].sticks && restored[1].basalt === picked[1].basalt &&
        restored[1].twigDrops.every(d=>d.id !== pickedId), 'Powrót gościa zachowuje odbiór kamienia, patyka i zapis ekwipunku');
    await guest.evaluate('early.shake(2)');
    await both(0.6);
    const exhausted = await reports();
    check(exhausted[0].treeHits === disk && exhausted[0].twigDrops.reduce((n,d)=>n+d.count,0) + exhausted[0].sticks + exhausted[1].sticks === sharedSticks,
        'Kolejne wejście gościa nie odnawia zapasu patyków');

    const [hostReport, guestErrors] = await Promise.all([host.evaluate('h.report()'), guest.evaluate('g.errors')]);
    check(hostReport.errors.length === 0 && guestErrors.length === 0 && host.exceptions.length === 0 && guest.exceptions.length === 0,
        `Bez błędów (${[...hostReport.errors, ...guestErrors].join(' | ')})`);
    await writeFile(resolve(output, 'raport.json'), JSON.stringify({ ingots, coal, put, progress, fire, foraging:{afterStone,shaken,picked,restored,exhausted}, checks }, null, 2) + '\n');
    await host.evaluate('h.net.close()');
    console.log(`OK: wspólne stacje, pożar i zbiór na start w dwóch kartach - ${checks} sprawdzeń (kęs, węgiel z mielerza, wkłady, postęp, płomienie, potrząsanie, łupy i ponowne wejście).`);
} finally {
    await writeFile(resolve(output, 'chrome.log'), logs);
    for (const socket of sockets) socket.close();
    if (chrome && chrome.exitCode === null && !chrome.signalCode) { const exited = once(chrome, 'exit'); chrome.kill('SIGKILL'); await exited; }
    server.closeAllConnections(); await new Promise((done) => server.close(done));
    const checked = resolve(profile);
    assert.ok(checked.startsWith(resolve(tmpdir()) + sep) && checked.split(sep).at(-1).startsWith('voxel-multiplayer-'));
    await rm(checked, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
