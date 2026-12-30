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

function card(faces, texture, region, base, up, right, height, flip = false, tip = right, color = [255, 255, 255]) {

    const [rx, ry, rw, rh] = region;

    const u0 = rx / 16, u1 = (rx + rw) / 16, v0 = ry / 16, v1 = (ry + rh) / 16;

    const left = flip ? u1 : u0, right_ = flip ? u0 : u1;

    const a = sub(base, right);
    const b = add(base, right);
    const end = add(base, up);
    const c = add(end, tip);
    const d = sub(end, tip);

    // Rogi ściany jak w ChunkMesher: 0 lewy górny, 1 prawy górny,
    // 2 lewy dolny, 3 prawy dolny. Obie strony skręconej karty
    // używają tej samej przekątnej 1–2, również w celowniku.
    const vertices = [d, c, a, b];
    const uv = [[left, v0], [right_, v0], [left, v1], [right_, v1]];

    // Normalna: jak zwykłe rośliny (do góry), z lekkim odchyleniem
    // w stronę karty - obie strony jasne jak obrazek prostej rośliny,
    // a karty pod różnymi kątami różnią się trochę odcieniem.
    const normal = (() => {
        const ab = add(right, tip), ad = up;
        let n = [ab[1] * ad[2] - ab[2] * ad[1], ab[2] * ad[0] - ab[0] * ad[2], ab[0] * ad[1] - ab[1] * ad[0]];
        const length = Math.hypot(...n) || 1;
        n = n.map((value) => value / length);
        if (n[1] < 0) n = n.map((value) => -value);
        const blended = [n[0] * 0.4, n[1] * 0.4 + 0.9, n[2] * 0.4];
        const size = Math.hypot(...blended);
        return blended.map((value) => value / size);
    })();

    for (const order of [[0, 1, 2, 3], [0, 2, 1, 3]]) {

        const points = order.map((i) => vertices[i]);

        faces.push({
            vertices: points,
            uv: order.map((i) => uv[i]),
            normal,
            texture,
            color,
            surfaceProfile: SURFACE_PROFILES.leaf,
            movement: 0,
            weights: points.map((point) => Math.round(Math.max(0, Math.min(1, point[1] / height)) * 255))
        });

    }

}


// Oś liścia pozostaje na pędzie. Zmienna szerokość i skręt końcówki
// dają smukły profil bez dorabiania ścian. Dwa odcinki współdzielą
// dokładnie tę samą krawędź, UV oraz wagę wiatru na zgięciu.
function blade(faces, texture, base, up, yaw, width, height, index, random, arc = null) {
    const flip = index % 2 === 1;
    const turn = (random() - .5) * .66;
    const edge = (angle, factor) => [Math.cos(angle) * width * factor, 0, -Math.sin(angle) * width * factor];
    const root = edge(yaw, .79 + .18 * random());
    const end = edge(yaw + turn, .68 + .27 * random());
    const shade = Math.round(14 * random() + 16 * Math.max(0, .6 - (base[1] + up[1]) / height));
    const color = [255 - Math.round(shade * 1.24), 255 - shade, 255 - Math.round(shade * .48)];
    if (arc) {
        const joint = edge(yaw + turn * .37, 1.04);
        card(faces, texture, [0, 12, 8, 4], base, up, root, height, flip, joint, color);
        card(faces, texture, [0, 8, 8, 4], add(base, up), arc, joint, height, flip, end, color);
    } else {
        card(faces, texture, PLANE_REGIONS.leaf, base, up, root, height, flip, end, color);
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
            // Wąska nasada kielicha, rozchylona krawędź płatka.
            const opening = .39 + .54 * random();
            const up = scale(direction(angle, opening), s * (.81 + .19 * random()));
            const rim = [Math.cos(angle) * s * .49, 0, -Math.sin(angle) * s * .49];
            card(faces, texture, PLANE_REGIONS.petal, top, up, scale(rim, .58), height, i % 2 === 1, rim);
        }

        flatCard(faces, texture, PLANE_REGIONS.top, add(top, [0, s * 0.18, 0]), s * 0.7, yaw, 0, height);

    }

    else if (kind === 'gwiazda' || kind === 'pompon') {

        // Główka z boku na skrzyżowanych kartach i z góry.
        const cards = kind === 'pompon' ? 3 : 2;
        const axis = direction(yaw, .08 + .2 * random());
        const center = add(top, scale(axis, s * (kind === 'pompon' ? .53 : .42)));
        for (let i = 0; i < cards; i++) {
            const angle = yaw + i * Math.PI / cards;
            const rim = [Math.cos(angle) * s / 2, 0, -Math.sin(angle) * s / 2];
            card(faces, texture, PLANE_REGIONS.side, sub(top, scale(axis, .11 * s)),
                scale(axis, s * (.77 + .17 * random())), scale(rim, .81), height, i % 2 === 1, rim);
        }
        flatCard(faces, texture, PLANE_REGIONS.top, center, s, yaw, .08 + .2 * random(), height);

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
            const rim = [Math.cos(angle) * s * .58, 0, -Math.sin(angle) * s * .58];
            card(faces, texture, PLANE_REGIONS.side, sub(top, up), up, rim, height, i === 1, scale(rim, .59));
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
            const ear = [Math.cos(angle) * s * .47, 0, -Math.sin(angle) * s * .47];
            card(faces, texture, PLANE_REGIONS.petal, top, up, ear, height, i === 1, scale(ear, .73));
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
        // Sadzonki iglaste tworzą piętra na przewodniku. U liściastych
        // korona jest luźniejsza i odchyla się razem z młodym pniem.
        const whorls = leaves.pien && leaves.nachylenie >= 64;
        const axis = scale(direction(yaw0, .025 + random() * .11), dome * .8);
        const crownYaw = yaw0 + random() * Math.PI;
        for (let i = 0; i < count; i++) {
            const t = (i + .5) / count;
            const yaw = yaw0 + i * 2.39996 + (random() - .5) * .48;
            const sun = Math.cos(yaw - crownYaw);
            const out = radius * Math.sqrt(1 - t) * (.58 + random() * .36 + sun * .1);
            const length = (leaves.dlugosc ?? 6) * PX * (.86 + random() * .26 + .07 * sun);
            const tilt = ((leaves.nachylenie ?? 50) * (1.3 - .76 * t) + (random() - .5) * 16) * Math.PI / 180;
            let base, up;
            if (leaves.pien) {
                const tier = (Math.floor(i / 3) + .17 * (i % 3)) / Math.ceil(count / 3);
                const leader = i === count - 1;
                base = scale(axis, leader ? 1 : .22 + .76 * (whorls ? tier : t));
                const angle = leader ? .1 : whorls ? 1.67 - tier * .7 : Math.min(1.48, tilt + .19);
                up = scale(direction(yaw, angle), length * (whorls ? 1.30 - .63 * t : 1) + .45 * out);
            } else {
                // Trzy pędy przy ziemi, dalsze wyrastają z węzłów.
                const root = out * .32;
                const origin = [Math.sin(yaw) * root, 0, Math.cos(yaw) * root];
                const reach = out * .80 - root;
                const top = add(scale(direction(yaw, Math.min(1.45, tilt)), length),
                    [Math.sin(yaw) * reach, Math.sqrt(t) * dome * (.65 + .09 * sun), Math.cos(yaw) * reach]);
                base = i >= 3 ? spots[i >= 5 ? i - 5 : i - 3].joint : origin;
                up = sub(add(origin, top), base);
            }
            const halfWidth = length * (whorls ? .57 - .16 * t : leaves.pien ? .54 : .69 - .14 * t);
            blade(faces, texture, base, up, yaw, halfWidth, height, i, random);
            spots.push({ yaw, joint: add(base, scale(up, .48)), tip: add(base, scale(up, .74)) });
        }
        if (leaves.pien) {
            for (let j = 0; j < 2; j++) {
                const angle = yaw0 + j * Math.PI / 2;
                const right = [Math.cos(angle) * PX, 0, -Math.sin(angle) * PX];
                card(faces, texture, PLANE_REGIONS.stem, [0, 0, 0], axis, right, height, j === 1, scale(right, .63));
            }
        }

        if (bloom?.rodzaj === 'owoce' && spots.length) {
            const s = (bloom.rozmiar ?? 4) * PX;
            // Wyżej położone pędy owocują jako pierwsze. Kolejność jest
            // wspólna dla etapów z kilkoma owocami i pełnego krzewu.
            if (!bloom.wzniesione) spots.sort((a, b) => b.tip[1] - a.tip[1]);
            for (let i = 0; i < (bloom.ile ?? 4); i++) {
                // Liście są już rozłożone spiralnie. Przeskok o trzy
                // powtarzał pozycje owoców na krzewach z 9 lub 12 liśćmi.
                const { tip, yaw } = spots[(i + (bloom.wzniesione ? variant : 0)) % spots.length];
                // Najniższe owoce nie mogą przechodzić przez ziemię.
                // Wiszą na gałązkach zwrócone na zewnątrz krzewu.
                const length = s * (1.13 + random() * 0.2);
                const tilt = 0.22 + random() * 0.2;
                // Wrzos i indygowiec mają na końcach kwitnące grona.
                const up = bloom.wzniesione ? scale(direction(yaw, tilt), length)
                    : scale(direction(yaw, -tilt), Math.min(tip[1], length));
                const base = bloom.wzniesione ? tip : sub(tip, up);
                card(faces, texture, PLANE_REGIONS.petal, base, up, [Math.cos(yaw) * s / 2, 0, -Math.sin(yaw) * s / 2], height, i % 2 === 1);
                // Obie strony kurczą się wokół wspólnego środka przy zbiorze.
                const center = add(base, scale(up, .5));
                for (let side = faces.length - 2; side < faces.length; side++) {
                    faces[side].fruitIndex = i;
                    faces[side].center = center;
                }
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
            const width = Math.min(2.9 * PX, length * .22);
            const lower = scale(direction(yaw, tilt * .34), length * .54);
            const upper = scale(direction(yaw + .15 * Math.sin(i), Math.min(1.79, tilt * 1.62)), length * .46);
            blade(faces, texture, base, lower, turn, width, height, i, random, upper);
        }
    }
    else if (layout === 'pion') {

        const radius = (leaves.promien ?? 3) * PX;
        const count = leaves.ile ?? 6;
        const vigor = .83 + random() * .24;
        const spread = .91 + random() * .48;
        // Źdźbła rosną razem u nasady. Krótsze obrzeże opada szerzej,
        // a cała kępa ma jeden subtelny kierunek wzrostu.
        const lean = scale(direction(yaw0, Math.PI / 2), .06 + .13 * random());
        for (let i = 0; i < count; i++) {
            const yaw = yaw0 + i * 2.39996 + (random() - .5) * .67;
            const edge = (i + .5) / count;
            const out = radius * Math.sqrt(edge) * (.31 + random() * .44);
            const length = (leaves.dlugosc ?? 12) * PX * vigor * (.96 - .34 * edge + random() * .3);
            const tilt = Math.min(76, (leaves.nachylenie ?? 12) * (.24 + 1.86 * edge * edge + random() * .46) * spread) * Math.PI / 180;
            const base = [Math.sin(yaw) * out, 0, Math.cos(yaw) * out];
            const up = scale(add(direction(yaw, tilt), lean), length);
            const width = length * (.30 + edge * .13) * (.91 + random() * .19);
            blade(faces, texture, base, up, yaw + (random() - .5) * 1.84, width, height, i, random);
        }
    }

    // Liście przy łodydze, rozłożone dookoła.

    else if (!paired && !onStem) for (let i = 0; i < (leaves.ile ?? 0); i++) {

        const yaw = yaw0 + i * 2.39996 + (random() - 0.5) * 0.46;
        const length = (leaves.dlugosc ?? 6) * PX * (0.85 + random() * 0.3);
        const spread = (i + 0.5) / leaves.ile - 0.5;
        const tilt = Math.min(84, (leaves.nachylenie ?? 50) + 22 * spread + (random() - 0.5) * 12) * Math.PI / 180;
        const base = [Math.sin(yaw) * PX * 0.6, (leaves.wysokosc ?? 0) * PX, Math.cos(yaw) * PX * 0.6];
        const width = length * (.42 + random() * .1);
        if (!stemCount && !leaves.wysokosc && leaves.dlugosc >= 10 && (leaves.nachylenie ?? 50) > 36) {
            const bend = .38 + .47 * (i / leaves.ile);
            const lower = scale(direction(yaw, Math.max(.08, tilt - bend)), length * .52);
            const upper = scale(direction(yaw + .16 * Math.sin(i + yaw0), tilt + bend), length * .48);
            blade(faces, texture, base, lower, yaw, width, height, i, random, upper);
        } else {
            blade(faces, texture, base, scale(direction(yaw, tilt), length), yaw, width, height, i, random);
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
        const stemRadius = PX * (marsh ? .78 : paired ? .68 : stems.cienkie ? .47 : .53);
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
                const angle = yaw + (paired ? Math.floor(k / 2) * 1.35 + (k % 2) * Math.PI : k * 2.39996)
                    + (random() - .5) * .29;
                const size = (leaves.dlugosc ?? 6) * PX * (1.08 - .49 * t) * (.91 + .14 * random());
                const tilt = (leaves.nachylenie ?? 50) * Math.PI / 180 * (1.26 - .69 * t + .14 * random());
                blade(faces, texture, joint, scale(direction(angle, tilt), size), angle, size * .46, height, k, random);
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

export function planeFruitCount(kind) {
    const bloom = REGISTERED.get(kind)?.spec.kwiat;
    return bloom?.rodzaj === 'owoce' ? (bloom.ile ?? 4) : 0;
}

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
