// Wspólne piktogramy HUD, ekwipunku i sterowania dotykowego.
// Każda ścieżka biegnie po siatce 16 × 16. Druga warstwa to detal
// w kolorze akcentu motywu. Bez fontów systemowych i pobierania grafik.
const paths = {
    sprout: [
        'M1 4h4v1h2v2h1v3H5V9H3V8H2V6H1zM7 10h2v4H7zM9 8h2v2H9z',
        'M15 1v4h-1v2h-2v1H9V5h1V3h2V2h2V1zM4 13h3v1h2v-1h3v1h2v1H2v-1h2z'
    ],
    check: ['M1 8h1V7h1v1h1v1h1v1h2V9h1V8h1V7h1V6h1V5h1V4h1V3h1v1h1v2h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H8v1H5v-1H4v-1H3v-1H2V9H1z'],
    jump: ['M1 10h1V9h1V8h1V7h1V6h1V5h1V4h2v1h1v1h1v1h1v1h1v1h1v1h1v2h-3v-1h-1v-1h-1V9H9V8H7v1H6v1H5v1H4v1H1z'],
    break: [
        'M1 14h1v-2h1v-1h1v-1h1V9h1V8h1V7h1V6h1V5h2v2h-1v1H9v1H8v1H7v1H6v1H5v1H4v1H3v1H1z',
        'M4 2h5v1h2V2h1V1h2v2h-1v1h-1v1h1v2h1v2h1v4h-1v-2h-1V9h-1V8h-2V6H8V5H6V4H3V3h1z'
    ],
    place: [
        'M1 6h2v1h2v1h2v7H5v-1H3v-1H1zM15 6v7h-2v1h-2v1H9V8h2V7h2V6z',
        'M1 4h2V3h2V2h2V1h2v1h2v1h2v1h2v1h-3v1h-2v1H6V6H4V5H1z'
    ],
    pause: ['M2 3h12v2H2zM2 7h12v2H2zM2 11h12v2H2z'],
    inventory: [
        'M5 1h6v2h2v2h1v9H2V5h1V3h2zM7 2v1h2V2zM4 6v6h8V6z',
        'M5 7h6v1H9v2H7V8H5z'
    ],
    chat: [
        'M1 2h14v10H8v1H6v1H4v1H3v-3H1zM3 4v6h10V4z',
        'M4 6h2v2H4zM7 6h2v2H7zM10 6h2v2h-2z'
    ],
    book: [
        'M1 2h5v1h4V2h5v11h-5v1H6v-1H1zM3 4v7h3v1h1V5H6V4zM13 4h-3v1H9v7h1v-1h3z',
        'M4 6h2v1H4zM4 8h2v1H4zM10 6h2v1h-2zM10 8h2v1h-2z'
    ],
    camera: [
        'M1 7h1V6h1V5h1V4h2V3h4v1h2v1h1v1h1v1h1v2h-1v1h-1v1h-1v1h-2v1H6v-1H4v-1H3v-1H2V9H1zM4 7v2h1v1h1v1h4v-1h1V9h1V7h-1V6h-1V5H6v1H5v1z',
        'M6 6h4v4H6z'
    ],
    map: [
        'M1 3h2V2h2V1h2v1h2v1h2V2h2V1h2v12h-2v1h-2v1H9v-1H7v-1H5v1H3v1H1zM3 5v7h1v-1h1V4H4v1zM7 4v7h1v1h1V5H8V4zM11 5v7h1v-1h1V4h-1v1z'
    ],
    fullscreen: ['M1 1h5v2H3v3H1zM15 1v5h-2V3h-3V1zM15 15h-5v-2h3v-3h2zM1 15v-5h2v3h3v2z'],
    close: ['M2 2h2v1h1v1h1v1h1v1h2V5h1V4h1V3h1V2h2v2h-1v1h-1v1h-1v1h-1v2h1v1h1v1h1v1h1v2h-2v-1h-1v-1h-1v-1H9v-1H7v1H6v1H5v1H4v1H2v-2h1v-1h1v-1h1V9h1V7H5V6H4V5H3V4H2z'],
    arrow: ['M1 7h9V6H9V5H8V4H7V2h2v1h1v1h1v1h1v1h1v1h2v2h-2v1h-1v1h-1v1h-1v1H9v1H7v-2h1v-1h1v-1h1V9H1z'],
    trash: ['M2 3h4V1h4v2h4v2H2zM3 6h10v8H3zM5 7v5h2V7zM9 7v5h2V7z'],
    cap: ['M2 6h1V4h2V3h6v1h2v2h1v6h-2V9H4v3H2z'],
    shirt: ['M1 5h1V4h2V3h2v2h4V3h2v1h2v1h1v4h-3V8h-1v6H5V8H4v1H1z'],
    pants: ['M3 2h10v12H9V8H7v6H3zM5 3v1h6V3z'],
    boots: ['M3 3h4v10H1V9h2zM9 3h4v6h2v4H9z']
};

// Uniwersalny element dekoracyjny. Nazwa przycisku jest w jego etykiecie.
export function uiIcon(name) {
    const [main, detail] = paths[name === 'down' ? 'jump' : name];
    const icon = document.createElement('span');
    icon.className = 'ui-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = `<svg viewBox="0 0 16 16" fill="currentColor" fill-rule="evenodd" shape-rendering="crispEdges">
        <path d="${main}"/>${detail ? `<path fill="var(--icon-accent, currentColor)" d="${detail}"/>` : ''}
    </svg>`;
    return icon;
}
