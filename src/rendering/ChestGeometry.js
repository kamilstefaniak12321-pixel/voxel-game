// ------------------------------------------------------------
// SKRZYNIA - MODEL (0.81.0)
//
// Ściany z desek (1 piksel grubości), dno, wieko na zawiasie z tyłu
// i żelazny zamek z przodu. Środek jest pusty. Z tego samego modelu
// korzystają świat (ChestRenderer.js), ikonka i przedmiot w ręce.
//
// Układ modelu: x i z od -0,5 do 0,5 (środek bloku), y od 0; przód
// skrzyni na -z (północ). Tekstura: kafelek atlasu "chest" 32 x 32
// (obszar "chest" w assets/textures/drzewa.png - tools/skrzynia_tekstura.py).
// Ściany jak w innych modelach: wierzchołki TL, TR, BL, BR widziane z
// zewnątrz, uv - [u, v] w kafelku (v od góry).
// ------------------------------------------------------------

export const CHEST_TEXTURE = 'chest';

const P = 1 / 16;

// Wymiary w pikselach (z 16 na blok).
export const CHEST_BODY_HEIGHT = 10;
export const CHEST_LID_HEIGHT = 4;
export const CHEST_FLOOR = 1;

// Zawias wieka: tylna górna krawędź skrzyni.
export const CHEST_HINGE = { y: CHEST_BODY_HEIGHT * P, z: 15 * P - 0.5 };

// Obszary tekstury (piksele kafelka 32 x 32) i jak współrzędne ściany
// (piksele modelu) trafiają w obszar.
// Rama zajmuje skrajne piksele kafelka. Ścianka modelu ma szerokość 14 px.
const span = (h) => (h - 1) * 16 / 14;
const REGIONS = {
    side: { x: 0, y: 0, map: (h, y) => [span(h), CHEST_BODY_HEIGHT - y] },
    inner: { x: 16, y: 0, map: (h, v) => [h, v] },
    batten: { x: 16, y: 0, map: (x, z) => [z, x] },
    top: { x: 0, y: 16, map: (x, z) => [x, z] },
    rim: { x: 0, y: 16, map: (x, z) => [span(x), span(z)] },
    lidSide: { x: 16, y: 16, map: (h, y) => [span(h), CHEST_BODY_HEIGHT + CHEST_LID_HEIGHT - y] }
};

const FACE_CORNERS = {
    north: { normal: [0, 0, -1], corners: (a, b) => [[b[0], b[1], a[2]], [a[0], b[1], a[2]], [b[0], a[1], a[2]], [a[0], a[1], a[2]]] },
    south: { normal: [0, 0, 1], corners: (a, b) => [[a[0], b[1], b[2]], [b[0], b[1], b[2]], [a[0], a[1], b[2]], [b[0], a[1], b[2]]] },
    east: { normal: [1, 0, 0], corners: (a, b) => [[b[0], b[1], b[2]], [b[0], b[1], a[2]], [b[0], a[1], b[2]], [b[0], a[1], a[2]]] },
    west: { normal: [-1, 0, 0], corners: (a, b) => [[a[0], b[1], a[2]], [a[0], b[1], b[2]], [a[0], a[1], a[2]], [a[0], a[1], b[2]]] },
    up: { normal: [0, 1, 0], corners: (a, b) => [[a[0], b[1], a[2]], [b[0], b[1], a[2]], [a[0], b[1], b[2]], [b[0], b[1], b[2]]] },
    down: { normal: [0, -1, 0], corners: (a, b) => [[a[0], a[1], b[2]], [b[0], a[1], b[2]], [a[0], a[1], a[2]], [b[0], a[1], a[2]]] }
};

// Współrzędne ściany w obszarze tekstury: boczne - (poziomo, wysokość),
// góra / dół - (x, z).
function faceUv(face, region, corner) {
    const [x, y, z] = corner;
    if (region === 'latch') {
        // Krawędzie zamka muszą trafić w te same 4×4 piksele co przód.
        // Poza nimi atlas jest przezroczysty.
        const u = face === 'east' || face === 'west' ? z : (x - 7) / 2;
        const v = face === 'up' || face === 'down' ? z : (12 - y) / 4;
        return [(16.05 + 3.9 * u) / 32, (20.05 + 3.9 * v) / 32];
    }
    const [h, v] = face === 'north' || face === 'south' ? [x, y]
        : face === 'east' || face === 'west' ? [z, y] : [x, z];
    const [u, w] = REGIONS[region].map(h, v);
    return [(REGIONS[region].x + Math.max(0, Math.min(16, u))) / 32, (REGIONS[region].y + Math.max(0, Math.min(16, w))) / 32];
}

// Prostopadłościan w pikselach; faces: { ściana: obszar tekstury }.
// Wszystkie skrzynie (z każdego drewna) mają ten sam układ tekstury,
// więc ściany są wspólne, a tekstura - podmieniana (chestFaces).
export const CHEST_PART_BOXES = [];
function box(part, from, to, faces) {
    CHEST_PART_BOXES.push({part, box: [...from, ...to].map(value => value * P)});
    return surfaces(part, from, to, faces);
}

function surfaces(part, from, to, faces) {
    return Object.entries(faces).map(([face, region]) => {
        const corners = FACE_CORNERS[face].corners(from, to);
        return {
            part,
            texture: CHEST_TEXTURE,
            color: [255, 255, 255],
            normal: FACE_CORNERS[face].normal,
            vertices: corners.map(([x, y, z]) => [x * P - 0.5, y * P, z * P - 0.5]),
            uv: corners.map((corner) => faceUv(face, region, corner))
        };
    });
}

const H = CHEST_BODY_HEIGHT, L = CHEST_BODY_HEIGHT + CHEST_LID_HEIGHT;

// Wpuszczone deski i dwie listwy wzmacniające w obrysie wieka. Rysujemy
// tylko widoczne płaszczyzny. Całe wieko dalej ma jedno pudełko wyboru.
function lidTop() {
    const floor = L - .5;
    const panel = (x0, x1) => surfaces('lid', [x0, floor, 2], [x1, floor, 14], { up: 'top' });
    const batten = (x) => surfaces('lid', [x, floor, 2], [x + 1, L, 14],
        { up: 'batten', west: 'lidSide', east: 'lidSide' });
    return [
        ...surfaces('lid', [1, floor, 1], [15, L, 2], { up: 'rim', south: 'lidSide' }),
        ...surfaces('lid', [1, floor, 14], [15, L, 15], { up: 'rim', north: 'lidSide' }),
        ...surfaces('lid', [1, floor, 2], [2, L, 14], { up: 'rim', east: 'lidSide' }),
        ...surfaces('lid', [14, floor, 2], [15, L, 14], { up: 'rim', west: 'lidSide' }),
        ...panel(2, 4), ...batten(4), ...panel(5, 11), ...batten(11), ...panel(12, 14)
    ];
}

export const CHEST_FACES = [
    // Przednia i tylna ścianka (z końcami na bokach skrzyni).
    ...box('body', [1, 0, 1], [15, H, 2], { north: 'side', south: 'inner', east: 'side', west: 'side', up: 'inner', down: 'inner' }),
    ...box('body', [1, 0, 14], [15, H, 15], { south: 'side', north: 'inner', east: 'side', west: 'side', up: 'inner', down: 'inner' }),
    // Boczne ścianki.
    ...box('body', [1, 0, 2], [2, H, 14], { west: 'side', east: 'inner', up: 'inner', down: 'inner' }),
    ...box('body', [14, 0, 2], [15, H, 14], { east: 'side', west: 'inner', up: 'inner', down: 'inner' }),
    // Dno.
    ...box('body', [2, 0, 2], [14, CHEST_FLOOR, 14], { up: 'inner', down: 'inner' }),
    // Wieko i zamek (otwierają się razem).
    ...box('lid', [1, H, 1], [15, L, 15], { down: 'inner', north: 'lidSide', south: 'lidSide', east: 'lidSide', west: 'lidSide' }),
    ...lidTop(),
    ...box('lid', [7, 8, 0], [9, 12, 1], { north: 'latch', east: 'latch', west: 'latch', up: 'latch', down: 'latch' })
];

export const CHEST_BOUNDS = { min: [P, 0, P], max: [1 - P, L * P, 1 - P] };

// Model zamkniętej skrzyni do ikonki i dłoni: (x, z) od 0 do 1,
// przodem do patrzącego na ikonkę (+z).
export function getChestFaces(texture = CHEST_TEXTURE) {
    return CHEST_FACES.map((face) => ({
        ...face,
        texture,
        normal: [-face.normal[0], face.normal[1], -face.normal[2]],
        vertices: face.vertices.map(([x, y, z]) => [0.5 - x, y, 0.5 - z])
    }));
}
