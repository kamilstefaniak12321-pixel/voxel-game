import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { installBase } from '../native/base.mjs';
import { installNetwork } from '../native/network.mjs';

installBase();

// Zastępujemy wyłącznie serwer kojarzący graczy. Przez tę mapę przechodzą
// oferty, odpowiedzi i kandydaci ICE. Dane świata idą przez natywne WebRTC.
const sockets = new Map();
globalThis.WebSocket = class LocalSignalling {
    constructor(url) {
        const target = new URL(url);
        assert.equal(target.hostname, '127.0.0.1');
        this.id = target.searchParams.get('id');
        sockets.set(this.id, this);
        setImmediate(() => {
            this.readyState = 1;
            this.onopen?.();
            this.onmessage?.({ data: JSON.stringify({ type: 'OPEN' }) });
        });
    }

    send(text) {
        const signal = JSON.parse(text);
        if (signal.type === 'HEARTBEAT') return;
        assert.ok(['OFFER', 'ANSWER', 'CANDIDATE'].includes(signal.type));
        signal.src = this.id;
        const other = sockets.get(signal.dst);
        setImmediate(() => other?.onmessage?.({ data: JSON.stringify(signal) }));
    }

    close() {
        sockets.delete(this.id);
        this.readyState = 3;
    }
};

async function until(ready) {
    const limit = performance.now() + 10000;
    while (!ready()) {
        if (performance.now() > limit) assert.fail('Przekroczony czas połączenia lokalnego.');
        await wait(10);
    }
}

const stop = await installNetwork();
window.peerjs.util.defaultConfig.iceServers = [];  // bez STUN/TURN
const { openHost, connectTo } = await import('../src/net/PeerTransport.js');
const { MSG, peerIdOf, encodeBlocks, decodeBlocks } = await import('../src/net/protocol.js');
const { CHUNK_SIZE, CHUNK_HEIGHT } = await import('../src/config.js');
let host, guest, connection;
try {
    const peer = peerIdOf('VOXEL-K7M2-9QXA');
    const options = { server: 'http://127.0.0.1:1984', timeout: 10000 };
    host = await openHost(peer, { ...options, onConnection: conn => { connection = conn; } });
    guest = await connectTo(peer, options);
    await until(() => connection);

    // Naprzemienne bloki nie kompresują się w RLE. Sprawdzamy pełny rozmiar
    // zmienionego chunka oraz obsługę polskich znaków w drugą stronę.
    const blocks = new Uint16Array(CHUNK_SIZE * CHUNK_SIZE * CHUNK_HEIGHT);
    for (let i = 0; i < blocks.length; ++i) blocks[i] = i % 2;
    const chat = { t: MSG.CHAT, text: 'Łąka nad źródłem' };
    let message, response;
    connection.onMessage = data => { message = data; };
    guest.onMessage = data => { response = data; };
    assert.ok(guest.send(chat));
    await until(() => message);
    assert.deepEqual(message, chat);
    assert.ok(connection.send({ t: MSG.CHUNK, key: '0,0', data: encodeBlocks(blocks) }));
    await until(() => response);
    assert.equal(response.t, MSG.CHUNK);
    assert.deepEqual(decodeBlocks(response.data), blocks);
    assert.ok(await connection.waitForDrain(3000));
} finally {
    guest?.close();
    host?.close();
    await wait(100);
    stop();
}
assert.equal(sockets.size, 0);
console.log('Natywne WebRTC działa. Przesłano czat i pełny chunk bez zewnętrznego serwera.');
