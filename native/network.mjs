// PeerJS zostaje wspólny dla obu wersji. Sygnalizację obsługuje WebSocket
// środowiska Node, dane gry przesyła natywna biblioteka libdatachannel.
export async function installNetwork() {
    const { RTCPeerConnection, RTCIceCandidate, RTCSessionDescription } = await import('node-datachannel/polyfill');
    const { cleanup } = await import('node-datachannel');
    Object.assign(globalThis, { RTCIceCandidate, RTCSessionDescription });
    // PeerJS przy imporcie otwiera próbny kanał. Sprawdza jedynie dostępność
    // API, więc nie potrzebuje adresu serwera STUN ani TURN.
    globalThis.RTCPeerConnection = class extends RTCPeerConnection {
        constructor() { super({ iceServers: [] }); }
    };
    try {
        await import('../lib/peerjs/peerjs.min.js');
    } finally {
        globalThis.RTCPeerConnection = RTCPeerConnection;
    }
    if (!globalThis.Peer || !window.peerjs?.util.supports.data) {
        throw new Error('Kanał danych WebRTC jest niedostępny.');
    }
    // Najgorszy przypadek RLE w encodeBlocks to 4 bajty na blok. Po base64
    // pełny chunk 16 × 346 × 16 może zajmować ponad 460 KiB w jednym JSON-ie.
    window.peerjs.util.defaultConfig.maxMessageSize = 512 * 1024;
    return cleanup;
}
