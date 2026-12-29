import { SURFACE_PROFILES } from './SurfaceProfiles.js';

// ------------------------------------------------------------
// MODEL Z PŁASZCZYZN (poziom "półrealistyczny" - src/blocks/plantModels.js)
//
// Roślina złożona z małych, płaskich kart z tekstury 16 x 16: łodygi
// (dwie skrzyżowane karty), liście odchylone od łodygi, kwiat z kilku
// kart pod różnymi kątami. Piksele zostają pikselami (1 piksel tekstury
// = 1/16 bloku), a cieniowanie jest namalowane w teksturze.
//
// Tekstura (16 x 16, assets/models/rosliny/<roślina>/polrealistyczny.png):
//
//    x 0-7     x 8-15
//   +---------+---------+
//   | kwiat   | kwiat   |  y 0-7
//   | z boku  | z góry  |
//   +---------+-+-------+
//   | liść    |Ł| płatek|  y 8-15   Ł - łodyga (x 8-9)
//   |         | | / pąk |           płatek - x 10-15
//   +---------+-+-------+
//
// Opis kształtu (model.json, "polrealistyczny"):
//   lodygi:  { ile, wysokosc, promien, pochylenie, cienkie }  (piksele,
//            stopnie; cienkie - łodyga z jednej karty)
//   liscie:  { ile, dlugosc, wysokosc, nachylenie }  (wysokosc - gdzie
//            liść odchodzi od łodygi; nachylenie - od pionu)
//   kwiat:   { rodzaj, rozmiar }  rodzaj: kielich | gwiazda | pompon |
//            koszyczek | klos
//
// Wynik - ściany jak w BushyGrassGeometry.js (karty z teksturą, obie
// strony, waga wiatru rośnie z wysokością - korzenie stoją).
// ------------------------------------------------------------

const PX = 1 / 16;

// Obszary tekstury w pikselach: [x, y, szerokość, wysokość].
export const PLANE_REGIONS = {
    side: [0, 0, 8, 8],
    top: [8, 0, 8, 8],
    leaf: [0, 8, 8, 8],
    stem: [8, 8, 2, 8],
    petal: [10, 8, 6, 8]
};

export const PLANE_FLOWERS = ['kielich', 'gwiazda', 'pompon', 'koszyczek', 'klos', 'wiecha', 'dzwonek', 'owoce'];

// Układ liści: wokol - od podstawy łodygi dookoła (rozeta, kępa),
// kopula - na kopułce (krzaki, sadzonki drzew), pion - prawie pionowe
// źdźbła rozstawione w promieniu (trawy), szuwar - wygięte wstęgi
// wyrastające z ziemi, parami - naprzeciwległe liście na łodydze.
export const PLANE_LEAF_LAYOUTS = ['wokol', 'kopula', 'pion', 'szuwar', 'parami'];

function randomFor(seed) {
    let value = seed | 0;
    return () => {
        value = Math.imul(value ^ (value >>> 15), 2246822519);
        value = Math.imul(value ^ (value >>> 13), 3266489917);
        value ^= value >>> 16;
        return (value >>> 0) / 4294967296;
    };
}

const sub = (a, b) => a.map((n, i) => n - b[i]);
const add = (a, b) => a.map((n, i) => n + b[i]);
const scale = (a, s) => a.map((n) => n * s);

// Obrót wokół osi Y (yaw) i odchylenie od pionu w stronę (sin, cos) yaw.
function direction(yaw, tilt) {
    return [Math.sin(yaw) * Math.sin(tilt), Math.cos(tilt), Math.cos(yaw) * Math.sin(tilt)];
}


// Karta: dolna krawędź na środku w punkcie base, "up" - kierunek do góry
// karty (długość = wysokość), "right" - połowa szerokości w bok.
// region - obszar tekstury; flip - lustrzane odbicie poziome.

function card(faces, texture, region, base, up, right, height, flip = false) {

    const [rx, ry, rw, rh] = region;

    const u0 = rx / 16, u1 = (rx + rw) / 16, v0 = ry / 16, v1 = (ry + rh) / 16;

    const left = flip ? u1 : u0, right_ = flip ? u0 : u1;

    const a = sub(base, right);
    const b = add(base, right);
    const c = add(b, up);
    const d = add(a, up);

    // Rogi ściany jak w ChunkMesher: 0 lewy górny, 1 prawy górny,
    // 2 lewy dolny, 3 prawy dolny; druga strona - lustrzana.
    const vertices = [d, c, a, b];
    const uv = [[left, v0], [right_, v0], [left, v1], [right_, v1]];

    // Normalna: jak zwykłe rośliny (do góry), z lekkim odchyleniem
    // w stronę karty - obie strony jasne jak obrazek prostej rośliny,
    // a karty pod różnymi kątami różnią się trochę odcieniem.
    const normal = (() => {
        const ab = sub(b, a), ad = sub(d, a);
        let n = [ab[1] * ad[2] - ab[2] * ad[1], ab[2] * ad[0] - ab[0] * ad[2], ab[0] * ad[1] - ab[1] * ad[0]];
        const length = Math.hypot(...n) || 1;
        n = n.map((value) => value / length);
        if (n[1] < 0) n = n.map((value) => -value);
        const blended = [n[0] * 0.4, n[1] * 0.4 + 0.9, n[2] * 0.4];
        const size = Math.hypot(...blended);
        return blended.map((value) => value / size);
    })();

    for (const order of [[0, 1, 2, 3], [1, 0, 3, 2]]) {

        const points = order.map((i) => vertices[i]);

        faces.push({
            vertices: points,
            uv: order.map((i) => uv[i]),
            normal,
            texture,
            color: [255, 255, 255],
            surfaceProfile: SURFACE_PROFILES.leaf,
            movement: 0,
            weights: points.map((point) => Math.round(Math.max(0, Math.min(1, point[1] / height)) * 255))
        });

    }

}


// Karta pozioma (kwiat z góry): środek w center, bok size, lekko
// pochylona (tilt) w stronę yaw.

function flatCard(faces, texture, region, center, size, yaw, tilt, height) {

    const half = size / 2;
    const forward = [Math.sin(yaw) * Math.cos(tilt), -Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt)];
    const right = [Math.cos(yaw) * half, 0, -Math.sin(yaw) * half];

    card(faces, texture, region, sub(center, scale(forward, half)), scale(forward, size), right, height);

}


// Kwiat na szczycie łodygi (top - punkt w blokach, size - piksele).

function flower(faces, texture, kind, top, size, yaw, height, random) {

    const s = size * PX;

    if (kind === 'kielich') {

        // Cztery płatki odchylone na zewnątrz i dno kielicha z góry.
        for (let i = 0; i < 4; i++) {
            const angle = yaw + Math.PI / 4 + i * Math.PI / 2;
            const up = scale(direction(angle, 0.44 + random() * 0.34), s * (0.9 + random() * 0.1));
            const right = [Math.cos(angle) * s * 0.42, 0, -Math.sin(angle) * s * 0.42];
            card(faces, texture, PLANE_REGIONS.petal, top, up, right, height, i % 2 === 1);
        }

        flatCard(faces, texture, PLANE_REGIONS.top, add(top, [0, s * 0.18, 0]), s * 0.7, yaw, 0, height);

    }

    else if (kind === 'gwiazda' || kind === 'pompon') {

        // Główka z boku na skrzyżowanych kartach i z góry.
        const cards = kind === 'pompon' ? 3 : 2;
        for (let i = 0; i < cards; i++) {
            const angle = yaw + i * Math.PI / cards;
            card(faces, texture, PLANE_REGIONS.side, add(top, [0, -s * 0.15, 0]), [0, s, 0], [Math.cos(angle) * s / 2, 0, -Math.sin(angle) * s / 2], height, i % 2 === 1);
        }
        flatCard(faces, texture, PLANE_REGIONS.top, add(top, [0, s * (kind === 'pompon' ? 0.62 : 0.5), 0]), s, yaw, 0.12, height);

    }

    else if (kind === 'koszyczek') {

        // Rumianek: koszyczek z góry, lekko przechylony, i wypukły środek z boku.
        flatCard(faces, texture, PLANE_REGIONS.top, add(top, [0, s * 0.12, 0]), s, yaw, 0.2 + random() * 0.25, height);
        card(faces, texture, PLANE_REGIONS.side, add(top, [0, -s * 0.3, 0]), [0, s * 0.7, 0], [Math.cos(yaw) * s * 0.35, 0, -Math.sin(yaw) * s * 0.35], height);

    }

    else if (kind === 'dzwonek') {

        // Górna krawędź obu kart styka się z końcem łodygi. Dopiero
        // sam kielich odchyla się pod własnym ciężarem na zewnątrz.
        const up = scale(direction(yaw, -0.48 - random() * 0.32), s);
        for (let i = 0; i < 2; i++) {
            const angle = yaw + i * Math.PI / 2;
            card(faces, texture, PLANE_REGIONS.side, sub(top, up), up, [Math.cos(angle) * s / 2, 0, -Math.sin(angle) * s / 2], height, i === 1);
        }

    }

    else if (kind === 'wiecha') {
        // Drobne odgałęzienia trzciny wyrastają z jednej osi. Dwie
        // krótsze boczne gałązki odróżniają wiechę od zwartej pałki.
        for (let i = 0; i < 3; i++) {
            const angle = yaw + i * 2.4;
            const reach = i === 0 ? 1.16 : 0.62 + random() * 0.24;
            const tilt = i === 0 ? 0.07 : 0.34 + random() * 0.24;
            const base = add(top, [0, -s * 0.07, 0]);
            card(faces, texture, PLANE_REGIONS.petal, base, scale(direction(angle, tilt), reach * s),
                [Math.cos(angle) * s * 0.24, 0, -Math.sin(angle) * s * 0.24], height, i === 1);
        }
    }

    else if (kind === 'klos') {

        // Obie karty kłosa dzielą tę samą, lekko odgiętą oś.
        const up = scale(direction(yaw, 0.06 + random() * 0.28), s * 4 / 3);
        for (let i = 0; i < 2; i++) {
            const angle = yaw + i * Math.PI / 2;
            card(faces, texture, PLANE_REGIONS.petal, top, up, [Math.cos(angle) * s / 2, 0, -Math.sin(angle) * s / 2], height, i === 1);
        }

    }

}


// spec - "polrealistyczny" z model.json (już sprawdzony - plantModels.js),
// texture - nazwa kafelka atlasu, variant 0-7 - odmiana (obrót liści,
// pochylenie łodyg). Zwraca listę ścian.

export function makePlaneModel(spec, texture, variant, seed = 0) {

    const random = randomFor(seed * 7919 + variant * 104729 + 17);

    const faces = [];


    // Prosty poziom bloku z własnym modelem (krzaki, rośliny nad wodą):
    // dwie skrzyżowane karty z całym obrazkiem 16 x 16.

    if (spec.krzyz) {

        const size = spec.krzyz.rozmiar * PX;
        const yaw = variant * Math.PI / 8;

        for (let i = 0; i < 2; i++) {
            const angle = yaw + Math.PI / 4 + i * Math.PI / 2;
            card(faces, texture, [0, 0, 16, 16], [0, 0, 0], [0, size, 0], [Math.cos(angle) * size * 0.45, 0, -Math.sin(angle) * size * 0.45], size, i === 1);
        }

        return faces;

    }

    const stems = spec.lodygi ?? { ile: 0 };
    const leaves = spec.liscie ?? { ile: 0 };
    const bloom = spec.kwiat ?? null;

    const marsh = leaves.uklad === 'szuwar';
    const paired = leaves.uklad === 'parami';
    const onStem = (leaves.uklad ?? 'wokol') === 'wokol' && leaves.wysokosc > 0 && stems.ile > 0;
    const sparse = (marsh || paired) && stems.ile > 1 && variant % 3 === 1;
    const stemCount = (stems.ile ?? 0) - (sparse ? 1 : 0);
    const stemHeight = (stems.wysokosc ?? 8) * PX;
    const flowerSize = bloom ? (bloom.rozmiar ?? 6) : 0;
    const layout = leaves.uklad ?? 'wokol';
    const dome = (leaves.kopula ?? 8) * PX;
    const height = Math.max(stemHeight + flowerSize * PX, (leaves.dlugosc ?? 0) * PX + (layout === 'kopula' ? dome : 0), 0.1);
    const yaw0 = variant * Math.PI / 4 + random() * 0.4;


    // Kopułka: najniższe liście rozłożyste, górne bardziej pionowe.

    if (layout === 'kopula') {

        const radius = (leaves.promien ?? 4) * PX;
        const count = leaves.ile ?? 8;
        const spots = [];

        for (let i = 0; i < count; i++) {
            const t = (i + 0.5) / count;
            const yaw = yaw0 + i * 2.39996 + (random() - 0.5) * 0.4;
            const level = Math.sqrt(t) * dome;
            const out = radius * Math.sqrt(Math.max(0, 1 - (level / Math.max(dome, PX)) ** 2)) * (0.6 + random() * 0.4);
            const length = (leaves.dlugosc ?? 6) * PX * (0.85 + random() * 0.3);
            // Niżej - liście bardziej na boki, u góry - w górę: okrągła kopułka.
            const tilt = ((leaves.nachylenie ?? 50) * (1.25 - 0.7 * t) + (random() - 0.5) * 14) * Math.PI / 180;
            // Sadzonki wypuszczają liście z pnia. W krzewach bez pnia
            // dolny okółek wyrasta z ziemi i podtrzymuje wyższe piętra.
            const root = leaves.pien ? 0 : out * 0.34;
            const y = leaves.pien ? level * 0.8 : Math.max(0, (i - 2) / Math.max(1, count - 3)) * dome * 0.78;
            const origin = [Math.sin(yaw) * root, y, Math.cos(yaw) * root];
            const reach = out * 0.7 - root;
            const shoot = add(scale(direction(yaw, Math.min(1.45, tilt)), length),
                [Math.sin(yaw) * reach, (level * 0.8 - y) * 0.65, Math.cos(yaw) * reach]);
            // Wyższe liście bez pnia wyrastają z dolnego pędu. Pięć
            // kroków spirali to kolejna gałązka po tej samej stronie.
            const base = !leaves.pien && i >= 3 ? spots[i >= 5 ? i - 5 : i - 3].joint : origin;
            const up = sub(add(origin, shoot), base);
            const halfWidth = length * (leaves.pien ? 0.5 : 0.62 - 0.1 * t);
            const right = [Math.cos(yaw) * halfWidth, 0, -Math.sin(yaw) * halfWidth];
            card(faces, texture, PLANE_REGIONS.leaf, base, up, right, height, i % 2 === 1);
            spots.push({ yaw, joint: add(base, scale(up, 0.46)), tip: add(base, scale(up, 0.7)) });
        }

        // Pień / gałązki w środku (sadzonki, krzaki).
        if (leaves.pien) {
            for (let j = 0; j < 2; j++) {
                const angle = yaw0 + j * Math.PI / 2;
                card(faces, texture, PLANE_REGIONS.stem, [0, 0, 0], [0, dome * 0.8, 0], [Math.cos(angle) * PX, 0, -Math.sin(angle) * PX], height, j === 1);
            }
        }

        if (bloom?.rodzaj === 'owoce' && spots.length) {
            const s = (bloom.rozmiar ?? 4) * PX;
            for (let i = 0; i < (bloom.ile ?? 4); i++) {
                // Liście są już rozłożone spiralnie. Przeskok o trzy
                // powtarzał pozycje owoców na krzewach z 9 lub 12 liśćmi.
                const { tip, yaw } = spots[(i + variant) % spots.length];
                // Najniższe owoce nie mogą przechodzić przez ziemię.
                // Wiszą na gałązkach zwrócone na zewnątrz krzewu.
                const length = s * (1.13 + random() * 0.2);
                const tilt = 0.22 + random() * 0.2;
                // Wrzos i indygowiec mają na końcach kwitnące grona.
                const up = bloom.wzniesione ? scale(direction(yaw, tilt), length)
                    : scale(direction(yaw, -tilt), Math.min(tip[1], length));
                const base = bloom.wzniesione ? tip : sub(tip, up);
                card(faces, texture, PLANE_REGIONS.petal, base, up, [Math.cos(yaw) * s / 2, 0, -Math.sin(yaw) * s / 2], height, i % 2 === 1);
            }
        }

    }


    // Źdźbła: prawie pionowe, w promieniu, różnej długości.

    else if (marsh) {
        // Liście zewnętrzne są krótsze i bardziej się przewieszają.
        // Obie połowy dzielą przekrój, UV i wagę wiatru na zgięciu.
        const vigor = 0.81 + 0.23 * random() - (sparse ? 0.08 : 0);
        const count = Math.round(leaves.ile * vigor);
        for (let i = 0; i < count; i++) {
            const yaw = yaw0 + i * 2.39996 + (random() - 0.5) * 0.6;
            const edge = (i + 0.5) / count;
            const out = leaves.promien * PX * Math.sqrt(edge) * (0.32 + random() * 0.42);
            const base = [Math.sin(yaw) * out, 0, Math.cos(yaw) * out];
            const length = leaves.dlugosc * PX * vigor * (0.96 - 0.22 * edge + random() * 0.12);
            const tilt = leaves.nachylenie * Math.PI / 180 * (0.36 + edge * 1.36 + random() * 0.24);
            const turn = yaw + (random() - 0.5) * 1.45;
            const width = Math.min(2.8 * PX, length * 0.20);
            const right = [Math.cos(turn) * width, 0, -Math.sin(turn) * width];
            const lower = scale(direction(yaw, tilt * 0.36), length / 2);
            const upper = scale(direction(yaw, Math.min(1.48, tilt * 1.55)), length / 2);
            card(faces, texture, [0, 12, 8, 4], base, lower, right, height, i % 2 === 1);
            card(faces, texture, [0, 8, 8, 4], add(base, lower), upper, right, height, i % 2 === 1);
        }
    }
    else if (layout === 'pion') {

        const radius = (leaves.promien ?? 3) * PX;
        const count = leaves.ile ?? 6;
        const vigor = 0.83 + random() * 0.24;
        const spread = 0.86 + random() * 0.55;

        for (let i = 0; i < count; i++) {
            const yaw = yaw0 + i * 2.39996 + (random() - 0.5) * 0.6;
            const edge = (i + 0.5) / count;
            const out = radius * Math.sqrt(edge) * (0.45 + random() * 0.5);
            // W środku młode źdźbła są wyższe i bardziej pionowe.
            const length = (leaves.dlugosc ?? 12) * PX * vigor * (0.96 - 0.28 * edge + random() * 0.24);
            const tilt = Math.min(82, (leaves.nachylenie ?? 12) * (0.2 + 1.65 * edge * edge + random() * 0.48) * spread) * Math.PI / 180;
            const base = [Math.sin(yaw) * out, 0, Math.cos(yaw) * out];
            const width = length * (0.55 + edge * 0.13);
            const turn = yaw + (random() - 0.5) * 1.8;
            const right = [Math.cos(turn) * width / 2, 0, -Math.sin(turn) * width / 2];
            card(faces, texture, PLANE_REGIONS.leaf, base, scale(direction(yaw, tilt), length), right, height, i % 2 === 1);
        }

    }


    // Liście przy łodydze, rozłożone dookoła.

    else if (!paired && !onStem) for (let i = 0; i < (leaves.ile ?? 0); i++) {

        const yaw = yaw0 + i * 2.39996 + (random() - 0.5) * 0.46;
        const length = (leaves.dlugosc ?? 6) * PX * (0.85 + random() * 0.3);
        const spread = (i + 0.5) / leaves.ile - 0.5;
        const tilt = Math.min(84, (leaves.nachylenie ?? 50) + 22 * spread + (random() - 0.5) * 12) * Math.PI / 180;
        const base = [Math.sin(yaw) * PX * 0.6, (leaves.wysokosc ?? 0) * PX, Math.cos(yaw) * PX * 0.6];
        const right = [Math.cos(yaw) * length / 2, 0, -Math.sin(yaw) * length / 2];

        if (!stemCount && !leaves.wysokosc && leaves.dlugosc >= 10 && (leaves.nachylenie ?? 50) > 36) {
            // Tylko długie, rozłożyste liście wyrastające z ziemi (paproć
            // i orlica) dostają zgięcie. Pionowe liście trawy leśnej
            // pozostają na jednej karcie. Obie połowy zgiętego liścia
            // dzielą krawędź, UV i wagi wiatru.
            const bend = 0.34 + 0.34 * (i / leaves.ile);
            const lower = scale(direction(yaw, Math.max(0.08, tilt - bend)), length / 2);
            const upper = scale(direction(yaw, tilt + bend), length / 2);
            card(faces, texture, [0, 12, 8, 4], base, lower, right, height, i % 2 === 1);
            card(faces, texture, [0, 8, 8, 4], add(base, lower), upper, right, height, i % 2 === 1);
        }
        else {
            card(faces, texture, PLANE_REGIONS.leaf, base, scale(direction(yaw, tilt), length), right, height, i % 2 === 1);
        }

    }


    // Łodygi (skrzyżowane karty) z kwiatem na końcu.

    for (let i = 0; i < stemCount; i++) {

        const yaw = yaw0 + i * 2 * Math.PI / Math.max(1, stemCount) + random();
        const offset = stemCount > 1 ? (stems.promien ?? 2) * PX * (0.32 + random() * 0.58) : 0;
        const base = [Math.sin(yaw) * offset, 0, Math.cos(yaw) * offset];
        const lean = ((stems.pochylenie ?? 6) + random() * 6) * Math.PI / 180 * (stemCount > 1 ? 1 : 0.78);
        const stature = marsh || paired
            ? Math.max(0.55, (sparse ? 0.81 : 0.93) - 0.12 * i + random() * 0.09)
            : (i > 0 ? 0.78 + random() * 0.22 : 1);
        const length = stemHeight * (0.85 + random() * 0.15) * stature;
        const up = scale(direction(yaw, lean), length);

        // Łodyga: odcinki po 8 pikseli (cała wysokość obszaru tekstury).
        // (stems.cienkie - jedna karta na całą wysokość: mniej ścian.)
        const segments = stems.cienkie ? 1 : Math.max(1, Math.ceil(length / (8 * PX)));
        // Dwa odcienie z arkusza na jednym smukłym pędzie. Szuwary
        // i grubsze łodygi roślin przybrzeżnych zachowują pełną szerokość.
        const stemRadius = PX * (marsh || paired ? 1 : stems.cienkie ? 0.53 : 0.6);
        for (let k = 0; k < segments; k++) {
            // Młoda łodyga wyrasta pionowo, dopiero bliżej kwiatostanu
            // odchyla się na bok. Używamy istniejących odcinków karty.
            const t = k / segments, end = (k + 1) / segments;
            const from = add(base, [up[0] * t * t, up[1] * t, up[2] * t * t]);
            const reach = end * end - t * t;
            const part = [up[0] * reach, up[1] / segments, up[2] * reach];
            for (let j = 0; j < (stems.cienkie ? 1 : 2); j++) {
                const angle = yaw + j * Math.PI / 2;
                card(faces, texture, PLANE_REGIONS.stem, from, part, [Math.cos(angle) * stemRadius, 0, -Math.sin(angle) * stemRadius], height, j === 1);
            }
        }

        if (paired || onStem) {
            // Osadź nasady na faktycznej, odcinkowej osi łodygi. Bez
            // tego nawet małe pochylenie odrywa wyższe liście od pędu.
            // Rozetę powyżej ziemi rozdzielamy między istniejące pędy.
            const count = paired ? leaves.ile : Math.ceil((leaves.ile - i) / stemCount);
            for (let k = 0; k < count; k++) {
                const t = paired ? (1 + Math.floor(k / 2)) / (1 + Math.ceil(count / 2))
                    : Math.min(0.82, leaves.wysokosc * PX / up[1] + k * 0.49 / count);
                const start = Math.floor(t * segments) / segments;
                const shift = start * start + (t - start) * (2 * start + 1 / segments);
                const joint = add(base, [up[0] * shift, up[1] * t, up[2] * shift]);
                const angle = paired ? yaw + Math.floor(k / 2) * Math.PI / 2 + (k % 2) * Math.PI : yaw + k * 2.39996;
                const size = (leaves.dlugosc ?? 6) * PX * (1.0 - 0.42 * t);
                const tilt = (leaves.nachylenie ?? 50) * Math.PI / 180 * (1.1 - 0.5 * t);
                card(faces, texture, PLANE_REGIONS.leaf, joint, scale(direction(angle, tilt), size),
                    [Math.cos(angle) * size * 0.42, 0, -Math.sin(angle) * size * 0.42], height, k % 2 === 1);
            }
        }

        if (bloom && bloom.rodzaj !== 'owoce') {
            flower(faces, texture, bloom.rodzaj, add(base, up), flowerSize * (0.85 + random() * 0.15), yaw, height, random);
        }

    }

    return faces;

}


// Modele zarejestrowane pod nazwą rodzaju ("plane:<roślina>:<etap>") -
// RiverPlantGeometry.getRiverPlantFaces bierze je stąd (osobno dla
// każdej odmiany 0-7, raz policzone).

const REGISTERED = new Map();
const FACES = new Map();

export function registerPlaneModel(kind, spec, texture) {

    // Wszystkie etapy jednego krzaka używają tego samego arkusza.
    // Dojrzewanie i zbiór zmieniają owoce, nie obracają całej korony.
    let seed = 0;
    for (const char of texture) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) | 0;
    REGISTERED.set(kind, { spec, texture, seed });

    for (let variant = 0; variant < 8; variant++) {
        FACES.delete(`${kind}:${variant}`);
    }

}

export function getPlaneModelFaces(kind, variant) {

    const key = `${kind}:${variant & 7}`;

    let faces = FACES.get(key);

    if (!faces) {
        const model = REGISTERED.get(kind);
        faces = model ? makePlaneModel(model.spec, model.texture, variant & 7, model.seed) : [];
        FACES.set(key, faces);
    }

    return faces;

}
