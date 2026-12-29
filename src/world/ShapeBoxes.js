// ------------------------------------------------------------
// KSZTAŁTY WYROBÓW STOLARSKICH (0.90.0)
//
// Pudełka [x0, y0, z0, x1, y1, z1] w blokach (0-1 w komórce) dla schodów,
// półbloków, płotów, furtek, stołu stolarskiego, łóżek, posłań
// i budowli bobrów (woodShapes.js, bedding.js, beaverBlocks.js):
// - render: geometria modelu w świecie i przedmiotu, także podstawa celowania,
// - collision: kolizje gracza (płot i zamknięta furtka - 1,5 bloku, nie
//   da się ich przeskoczyć; otwarta furtka - bez kolizji).
// Kształty opisane dla kierunku "north" (tył schodów, przód stołu,
// furtka w poprzek osi z) i obracane wokół osi pionowej.
//
// Płot łączy się z sąsiednim płotem, furtką ustawioną wzdłuż tej strony
// i pełnym blokiem (connectMask).
// ------------------------------------------------------------

import { shapeInfo, SHAPE_FACINGS } from '../blocks/woodShapes.js';
import { isOpaqueId, isSolidId } from '../blocks/BlockRegistry.js';
import { BEAVER_BLOCKS, beaverMaterialSlot } from '../blocks/beaverBlocks.js';

const P = 1 / 16;
const px = (...values) => values.map((value) => value * P);

// Obrót pudełka z układu "north" do kierunku facing (wokół środka komórki).
export function rotateBox([x0, y0, z0, x1, y1, z1, slot], facing) {
    const map = {
        north: (x, z) => [x, z],
        east: (x, z) => [1 - z, x],
        south: (x, z) => [1 - x, 1 - z],
        west: (x, z) => [z, 1 - x]
    }[facing] ?? ((x, z) => [x, z]);
    const [ax, az] = map(x0, z0), [bx, bz] = map(x1, z1);
    const rotated = [Math.min(ax, bx), y0, Math.min(az, bz), Math.max(ax, bx), y1, Math.max(az, bz)];
    // Siódma liczba - numer tekstury pudełka (0 - tekstura bloku, 1... -
    // shapeTextures bloku, np. pościel na łóżku).
    if (slot) rotated.push(slot);
    return rotated;
}

const flipY = ([x0, y0, z0, x1, y1, z1]) => [x0, 1 - y1, z0, x1, 1 - y0, z1];

// Strony: maska bitów N=1, E=2, S=4, W=8 (kolejność SHAPE_FACINGS).
export const SIDE_BITS = { north: 1, east: 2, south: 4, west: 8 };
const SIDE_STEP = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] };

// --- Schody i półbloki --------------------------------------------------

const STAIRS = [[0, 0, 0, 1, .5, 1], [0, .5, 0, 1, 1, .5]];
const SLABS = { bottom: [[0, 0, 0, 1, .5, 1]], top: [[0, .5, 0, 1, 1, 1]], double: [[0, 0, 0, 1, 1, 1]] };

// --- Płot -------------------------------------------------------------------

const FENCE_POST = px(6, 0, 6, 10, 16, 10);
const FENCE_RAILS = [px(7, 12, 0, 9, 15, 6), px(7, 6, 0, 9, 9, 6)];
const FENCE_POST_COLLISION = px(6, 0, 6, 10, 24, 10);
const FENCE_ARM_COLLISION = px(6, 0, 0, 10, 24, 6);

// --- Furtka (north: w poprzek osi z, wzdłuż x; otwiera się na północ) ---

const GATE_CLOSED = [
    px(0, 5, 7, 2, 16, 9), px(14, 5, 7, 16, 16, 9),
    px(2, 6, 7, 14, 9, 9), px(2, 12, 7, 14, 15, 9),
    px(6, 9, 7, 8, 12, 9), px(8, 9, 7, 10, 12, 9)
];
const GATE_OPEN = [
    px(0, 5, 7, 2, 16, 9), px(14, 5, 7, 16, 16, 9),
    px(0, 6, 1, 2, 9, 7), px(0, 12, 1, 2, 15, 7), px(0, 9, 1, 2, 12, 3),
    px(14, 6, 1, 16, 9, 7), px(14, 12, 1, 16, 15, 7), px(14, 9, 1, 16, 12, 3)
];
const GATE_COLLISION = [px(0, 0, 6, 16, 24, 10)];

// --- Stół stolarski (north: przód na -z, część B na -x) --------------------

const TABLE_COMMON = [
    px(0, 13, 0, 16, 16, 16),                 // blat
    px(0, 11, 1, 16, 13, 2), px(0, 11, 14, 16, 13, 15), // oskrzynia z przodu i z tyłu
    px(0, 3, 2, 16, 4, 14)                    // półka
];
const TABLE_PART = {
    a: [px(13, 0, 1, 15, 13, 3), px(13, 0, 13, 15, 13, 15), px(9, 9, 0, 13, 13, 1)], // nogi i imadło
    b: [px(1, 0, 1, 3, 13, 3), px(1, 0, 13, 3, 13, 15)]
};
// Niski otoczak ze ściętymi krawędziami.
// Cztery bryły w czterech kierunkach. Wariant 0 jest też sylwetką przedmiotu.
const PEBBLES = [
    [px(4, 0, 5, 12, 2, 11), px(3, 1, 6, 13, 3, 10), px(5, 2, 5, 11, 4, 10)],
    [px(1, 0, 4, 13, 2, 12), px(2, 2, 4, 12, 4, 11), px(5, 4, 5, 11, 5, 10)],
    [px(2, 0, 3, 9, 2, 8), px(3, 2, 4, 8, 3, 7), px(10, 0, 9, 14, 2, 12)],
    [px(3, 0, 2, 13, 3, 12), px(4, 3, 3, 12, 5, 12), px(5, 5, 4, 10, 6, 10), px(1, 0, 7, 3, 2, 10)]
].flatMap(model => SHAPE_FACINGS.map(facing => model.map(box => rotateBox(box, facing))));

// Te same cztery bity wybierają model w siatce, celowniku i przy kruszeniu.
export function pebbleVariant(x, z) {
    let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    return (h ^ (h >>> 13)) & 15;
}

// Wspólny wybór modelu dla siatki, celownika i pęknięć. W żeremiu
// każda warstwa ma swój układ gałęzi, także w tej samej kolumnie.
export function shapeVariant(kind, x, y, z, world) {
    if (kind === 'pebble') return pebbleVariant(x, z);
    if (kind !== 'beaver' && kind !== 'beaver_slope') return 0;
    const mask = pebbleVariant(x + y * 17, z - y * 7) & 7;
    // Najwyższy stopień zbocza przylega do rdzenia kopca. Podczas
    // budowy rdzenia jeszcze nie ma, więc patrzymy też na fundamenty.
    if (kind === 'beaver_slope' && world) {
        for (const height of [y, y - 1]) for (let i = 0; i < 4; i++) {
            const [dx, dz] = SIDE_STEP[SHAPE_FACINGS[i]];
            if (world.getBlockId(x + dx, height, z + dz) === BEAVER_BLOCKS.beaver_lodge.id) return (mask & 4) | i;
        }
    }
    return mask;
}

// --- Tamy i żeremia (blocks/beaverBlocks.js) --------------------------------
// Wymiary w pikselach, siódme pole to materiał. Bez niego jest ubite błoto.
// Pale wystają z błota, a szczapy leżą na przemian wzdłuż i w poprzek tamy.
const DAM = [
    [0, 0, 2, 16, 16, 14],
    [1, 2, 0, 15, 5, 3, 'alder'], [0.5, 6, 13, 12.5, 9, 16, 'willow'],
    [3, 3, 0.5, 5, 15, 2.5, 'willow'], [11, 1, 13.5, 13, 13, 15.5, 'alder'],
    [2, 9, 0.25, 16, 11, 2, 'alder'], [6, 12, 0.5, 8, 14, 15, 'peeled']
];
const CREST = [
    [0, 0, 4, 16, 3, 12],
    [0, 1, 1, 16, 3.5, 4, 'alder'], [1, 0.5, 11, 14.5, 3.5, 14, 'willow'],
    [3, 3, 0, 5, 5, 12.5, 'willow'], [11, 2.5, 3, 13, 4.5, 16, 'alder'],
    [1, 4.5, 6, 15, 7, 8.5, 'peeled'], [8, 2, 8, 9.5, 8, 9.5, 'alder'],
    [6, 6.5, 4.5, 7, 7.5, 13, 'willow']
];
const LOW_CREST = [
    [0, 0, 4, 16, 2, 12],
    [2, 1.5, 0.5, 4.5, 3.5, 15, 'peeled'], [9, 0.5, 2, 11, 2.5, 16, 'alder'],
    [0, 2.5, 3, 16, 5, 5.5, 'willow'], [1, 2, 10, 13, 4, 12.5, 'alder'],
    [6, 3.5, 1, 7.5, 5.5, 14, 'willow'], [8, 4, 9, 15, 5, 10.5, 'peeled']
];
const LODGE = [
    [0, 0, 0, 16, 11, 16], [1, 11, 1, 15, 14, 15, 'earth'], [2, 14, 2, 14, 16, 14],
    [0.5, 11.25, 13, 16, 13.5, 16, 'alder'], [0, 11.5, 1.5, 2.5, 15, 13.5, 'willow'],
    [1.5, 12, 0, 13, 14.5, 2.5, 'peeled'], [13.5, 11.5, 3, 16, 15, 11, 'willow'],
    [5, 13.5, 13.5, 12, 15.5, 15.5, 'peeled'], [3, 13, 0.5, 4.5, 15.5, 6, 'alder']
];
// Wysoki koniec przy -Z. Krótsze, przesunięte odcinki gałęzi schodzą
// po zboczu do wody i przeplatają się z dłuższymi, poprzecznymi.
const SLOPE = [
    [0, 0, 0, 16, 2, 15], [1, 2, 0, 15, 5, 12, 'earth'],
    [1.5, 5, 0, 14.5, 8, 8], [2, 8, 0, 14, 11, 4, 'earth'],
    [0, 2.5, 10, 13, 5.5, 13, 'alder'], [3, 6, 6, 16, 8.5, 9, 'willow'],
    [2, 3.5, 10.5, 4, 6, 16, 'willow'], [2.5, 5.5, 5, 5, 9, 11, 'willow'],
    [4, 8.5, 0.5, 6, 12, 6.5, 'willow'], [10, 4, 7, 12, 7, 14, 'peeled'],
    [9, 7, 3, 11, 10, 9.5, 'peeled'], [8, 9.5, 0.5, 10, 13, 4.5, 'peeled'],
    [0.5, 9, 2, 15.5, 11.5, 5, 'alder'], [6.5, 6.5, 4.5, 8, 9.5, 11.5, 'alder']
];
const ROOF = [
    [2, 0, 2, 14, 2, 14, 'earth'], [4, 2, 4, 12, 4, 12, 'straw'],
    [0, 0.5, 3, 13, 3, 5.5, 'alder'], [3, 1, 5, 5, 3.5, 16, 'willow'],
    [11, 1, 0, 13.5, 3.5, 13, 'alder'], [1.5, 3, 9, 16, 5, 11, 'peeled'],
    [4.5, 3.5, 6, 14.5, 5.5, 8, 'willow'], [7, 4.5, 2, 8.5, 6, 12.5, 'alder'],
    [5.5, 3, 3, 7, 6, 7, 'peeled'], [4, 5.5, 4, 9, 7, 5.5, 'willow'],
    [9, 4, 7.5, 10.5, 6.5, 14, 'alder'], [9.5, 6, 9.5, 13, 7.5, 11, 'alder']
];

// Obracamy zbocza ku środkowi, sklepienie dowolnie. Na tamie odbicia
// lustrzane zachowują ciągłość osi. Kolizja pomija pojedyncze patyki.
function beaverShape(model, collision, facing, alternate = model) {
    const render = Array.from({ length: 8 }, (_, mask) => {
        const turn = facing ?? SHAPE_FACINGS[mask & 3];
        const source = mask & 4 ? alternate : model;
        return source.map(([x0, y0, z0, x1, y1, z1, material]) => {
            if (mask & (facing ? 1 : 4)) [x0, x1] = [16 - x1, 16 - x0];
            if (facing && (mask & 2)) [z0, z1] = [16 - z1, 16 - z0];
            const box = rotateBox(px(x0, y0, z0, x1, y1, z1), turn);
            if (material) box.push(beaverMaterialSlot(material, box));
            return box;
        });
    });
    return { render, collision: collision.map(box => rotateBox(box, facing)) };
}
const damBase = [px(0, 0, 1, 16, 16, 15)];
const damCrest = [px(0, 0, 2, 16, 4, 14), px(1, 4, 4, 15, 6, 12)];
const BEAVER_SHAPES = {
    beaver_dam_x: beaverShape(DAM, damBase, 'north'),
    beaver_dam_z: beaverShape(DAM, damBase, 'east'),
    beaver_crest_x: beaverShape(CREST, damCrest, 'north', LOW_CREST),
    beaver_crest_z: beaverShape(CREST, damCrest, 'east', LOW_CREST),
    beaver_lodge: beaverShape(LODGE, [px(0, 0, 0, 16, 16, 16)]),
    beaver_slope: beaverShape(SLOPE, [px(0, 0, 0, 16, 4, 15), px(1, 4, 0, 15, 8, 10), px(2, 8, 0, 14, 12, 5)]),
    beaver_roof: beaverShape(ROOF, [px(1, 0, 1, 15, 3, 15), px(3, 3, 3, 13, 6, 13)])
};
const SLOPE_COLLISIONS = SHAPE_FACINGS.map(turn => BEAVER_SHAPES.beaver_slope.collision.map(box => rotateBox(box, turn)));

// Kozioł (1.38.0): belka wzdłuż X, nogi rozstawione w Z (dół szerzej).
const SAWHORSE = [
    px(0, 9, 6, 16, 12, 10),
    ...[1, 13].flatMap((x) => [
        px(x, 0, 1, x + 2, 5, 4), px(x, 5, 3, x + 2, 9, 6),
        px(x, 0, 12, x + 2, 5, 15), px(x, 5, 10, x + 2, 9, 13)
    ])
];

// --- Drzwi i klapy (0.91.0) ------------------------------------------------
// Drzwi z modelu Kamila (drzwi.bbmodel): płyta 16 x 32 x 2 px przy
// północnym brzegu, zawias po zachodniej stronie (lewa patrzącego na
// północ), otwierają się o 90 stopni do środka bloku. Zawias prawy - lustro.
export const DOOR_THICKNESS = 2;
const DOOR = {
    closed: px(0, 0, 0, 16, 16, DOOR_THICKNESS),
    left: px(0, 0, 0, DOOR_THICKNESS, 16, 16),
    right: px(16 - DOOR_THICKNESS, 0, 0, 16, 16, 16)
};
// Klapa 2 px (od 1.16.0, model Kamila; wcześniej 3 px); otwarta stoi przy
// brzegu "facing" (tam, gdzie zawias).
export const TRAPDOOR_THICKNESS = 2;
const TRAPDOOR = {
    bottom: px(0, 0, 0, 16, TRAPDOOR_THICKNESS, 16),
    top: px(0, 16 - TRAPDOOR_THICKNESS, 0, 16, 16, 16),
    open: px(0, 0, 0, 16, 16, TRAPDOOR_THICKNESS)
};

// --- Łóżko i posłanie (0.98.0) -----------------------------------------
// Dwa bloki długości. Układ "north": wezgłowie na północ (-z), więc
// w bloku wezgłowia szczyt łóżka jest przy z = 0, a w bloku nóg - przy
// z = 16. Stelaż: narożne słupki, szczyt z płyciną (wyższy u wezgłowia),
// boki i dno. Pościel (materac i poduszka) to osobne pudełka z własną
// teksturą (miejsce 1) - są tylko na pościelonym łóżku.
const slot1 = (box) => [...box, 1];
const BED_FRAME = {
    head: [
        px(0, 0, 0, 2, 15, 2), px(14, 0, 0, 16, 15, 2),          // słupki wezgłowia
        px(2, 12, 0, 14, 14, 2), px(2, 4, 0, 14, 6, 2),          // górna i dolna listwa szczytu
        px(2, 6, 0.5, 14, 12, 1.5),                              // płycina (cofnięta)
        px(0, 4, 2, 2, 8, 16), px(14, 4, 2, 16, 8, 16),          // boki
        px(2, 5, 2, 14, 6, 16)                                   // dno
    ],
    foot: [
        px(0, 0, 14, 2, 12, 16), px(14, 0, 14, 16, 12, 16),      // słupki w nogach
        px(2, 9, 14, 14, 11, 16), px(2, 4, 14, 14, 6, 16),       // listwy szczytu
        px(2, 6, 14.5, 14, 9, 15.5),                             // płycina
        px(0, 4, 0, 2, 8, 14), px(14, 4, 0, 16, 8, 14),          // boki
        px(2, 5, 0, 14, 6, 14)                                   // dno
    ]
};
const BED_BEDDING = {
    head: [px(2, 6, 2, 14, 10, 16), px(3, 10, 3, 13, 12, 8)].map(slot1),   // materac i poduszka
    foot: [px(2, 6, 0, 14, 10, 14)].map(slot1)
};
// Posłanie na ziemi: gruby na 2 px materac z poduszką, bez kolizji.
const MAT = {
    head: [px(1, 0, 1, 15, 2, 16), px(3, 2, 3, 13, 4, 8)],
    foot: [px(1, 0, 0, 15, 2, 15)]
};

// Wysokość, na której leży śpiący (w blokach nad spodem bloku).
export const BED_TOP = 10 / 16;
export const MAT_TOP = 2 / 16;

// Wysokość blatu (przedmioty na stole leżą na niej).
export const TABLE_TOP = 1;

// --- Łączenie płotów --------------------------------------------------------

// Czy blok "id" po stronie "side" płotu przyjmuje połączenie.
export function connectsTo(id, side) {
    const info = shapeInfo(id);
    if (info?.kind === 'fence') return true;
    if (info?.kind === 'gate') {
        // Furtka north/south stoi wzdłuż x - łączy się na wschód i zachód.
        const alongX = info.facing === 'north' || info.facing === 'south';
        return alongX ? side === 'east' || side === 'west' : side === 'north' || side === 'south';
    }
    if (info) return false;
    return isOpaqueId(id) && isSolidId(id);
}

// Maska połączeń płotu w (x, y, z); getId(x, y, z) - numer bloku.
export function connectMask(getId, x, y, z) {
    let mask = 0;
    for (const side of SHAPE_FACINGS) {
        const [dx, dz] = SIDE_STEP[side];
        if (connectsTo(getId(x + dx, y, z + dz), side)) mask |= SIDE_BITS[side];
    }
    return mask;
}

// Młoda dynia (1.19.0): 10 x 9 x 10 pikseli na środku komórki.
const GOURD = [[3 / 16, 0, 3 / 16, 13 / 16, 9 / 16, 13 / 16]];

// --- Podpory i pnącza (1.30.0, blocks/vines.js) ----------------------------
// Kratka "north": płyta 1 px na środku komórki, wzdłuż x. Liście pnącza na
// kratce - cienkie płyty po obu stronach (miejsce tekstury 1), na tyczce -
// pudełko dookoła słupka, na pergoli - warstwa pod listwami daszku, a pod
// nią dwie skrzyżowane płyty z wiszącymi owocami (miejsce 2).
const slot = (n) => (box) => [...box, n];
const VINE_SHAPES = {
    vine_trellis: {
        support: [px(0, 0, 7.5, 16, 16, 8.5)],
        leaves: [px(0, 0, 6.4, 16, 16, 6.5), px(0, 0, 9.5, 16, 16, 9.6)].map(slot(1)),
    },
    vine_pole: {
        support: [px(7, 0, 7, 9, 16, 9)],
        leaves: [px(2.5, 0, 2.5, 13.5, 16, 13.5)].map(slot(1)),
    },
    // Chrust na groch (1.31.0): dwie skrzyżowane płyty gałązek; groch
    // oplata je z obu stron.
    vine_brush: {
        support: [px(0, 0, 7.5, 16, 16, 8.5), px(7.5, 0, 0, 8.5, 16, 16)],
        leaves: [px(0, 0, 6.4, 16, 16, 6.5), px(0, 0, 9.5, 16, 16, 9.6), px(6.4, 0, 0, 6.5, 16, 16), px(9.5, 0, 0, 9.6, 16, 16)].map(slot(1)),
    },
    // Fasola i groch bez podpory (1.31.0): dwie skrzyżowane płyty z liśćmi,
    // bez kolizji.
    vine_ground: {
        support: [],
        leaves: [px(0, 0, 7.95, 16, 16, 8.05), px(7.95, 0, 0, 8.05, 16, 16)].map(slot(1)),
        collision: [],
    },
    // Wigwam z tyczek (1.31.0): dwie skrzyżowane płyty 2 x 3 bloki z całym
    // obrazkiem (info.sprite - ChunkMesher rozciąga na nie teksturę), bez
    // kolizji. Z fasolą - te same płyty, inny obrazek.
    vine_wigwam: {
        support: [px(-8, 0, 7.95, 24, 48, 8.05), px(7.95, 0, -8, 8.05, 48, 24)],
        leaves: [],
        collision: [],
    },
    vine_roof: {
        support: [px(0, 14, 0, 16, 16, 16)],
        leaves: [px(0, 12, 0, 16, 15.9, 16)].map(slot(1)),
        hang: [px(0, 0, 7.95, 16, 16, 8.05), px(7.95, 0, 0, 8.05, 16, 16)].map(slot(2)),
    }
};

function vineShapeBoxes(info, purpose) {
    const shape = VINE_SHAPES[info.kind];
    const turn = (boxes) => (info.facing ? boxes.map((box) => rotateBox(box, info.facing)) : boxes);
    if (purpose === 'collision') return turn(shape.collision ?? shape.support);
    return turn(info.support ? shape.support : [...shape.support, ...shape.leaves, ...(info.hang ? shape.hang : [])]);
}

// Pudełka kształtu. purpose: 'render' | 'collision'; mask -
// połączenia płotu (connectMask) lub wariant zależny od miejsca (shapeVariant).
export function shapeBoxes(id, purpose = 'render', mask = 0) {
    const info = shapeInfo(id);
    if (!info) return null;
    switch (info.kind) {
        case 'beaver_slope':
        case 'beaver': {
            const shape = BEAVER_SHAPES[info.type];
            if (purpose === 'collision' && info.kind === 'beaver_slope') return SLOPE_COLLISIONS[mask & 3];
            return purpose === 'collision' ? shape.collision : shape.render[mask & 7];
        }
        case 'vine_trellis':
        case 'vine_pole':
        case 'vine_brush':
        case 'vine_ground':
        case 'vine_wigwam':
        case 'vine_roof':
            return vineShapeBoxes(info, purpose);
        case 'stairs': {
            const boxes = STAIRS.map((box) => rotateBox(box, info.facing));
            return info.half === 'top' ? boxes.map(flipY) : boxes;
        }
        case 'slab':
            return SLABS[info.half];
        case 'fence': {
            const boxes = [purpose === 'collision' ? FENCE_POST_COLLISION : FENCE_POST];
            for (const side of SHAPE_FACINGS) {
                if (!(mask & SIDE_BITS[side])) continue;
                const arms = purpose === 'collision' ? [FENCE_ARM_COLLISION] : FENCE_RAILS;
                for (const arm of arms) boxes.push(rotateBox(arm, side));
            }
            return boxes;
        }
        case 'gate': {
            if (purpose === 'collision') return info.open ? [] : GATE_COLLISION.map((box) => rotateBox(box, info.facing));
            const source = info.open ? GATE_OPEN : GATE_CLOSED;
            return source.map((box) => rotateBox(box, info.facing));
        }
        case 'door': {
            const box = info.open ? DOOR[info.hinge] : DOOR.closed;
            return [rotateBox(box, info.facing)];
        }
        case 'trapdoor': {
            const box = info.open ? TRAPDOOR.open : TRAPDOOR[info.half];
            return [rotateBox(box, info.facing)];
        }
        case 'bed': {
            const boxes = info.bedding ? [...BED_FRAME[info.part], ...BED_BEDDING[info.part]] : BED_FRAME[info.part];
            return boxes.map((box) => rotateBox(box, info.facing));
        }
        case 'pebble':
            if (purpose === 'collision') return [];
            return PEBBLES[mask & 15];
        case 'gourd':
            return GOURD;
        case 'mat':
            if (purpose === 'collision') return [];
            return MAT[info.part].map((box) => rotateBox(box, info.facing));
        case 'table':
        // Stół krawiecki (1.27.0, sewingTable.js) - ten sam kształt.
        case 'sewing':
            return [...TABLE_COMMON, ...TABLE_PART[info.part]].map((box) => rotateBox(box, info.facing));
        // Kozioł (1.38.0, blocks/sawhorse.js): belka na czterech nogach.
        case 'sawhorse':
            return SAWHORSE.map((box) => rotateBox(box, info.facing));
        default:
            return null;
    }
}

// Obrys (jedno pudełko obejmujące kształt) - do podświetlenia.
export function boundsOf(boxes) {
    if (!boxes?.length) return null;
    const out = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const box of boxes) for (let i = 0; i < 3; i++) {
        out[i] = Math.min(out[i], box[i]);
        out[i + 3] = Math.max(out[i + 3], box[i + 3]);
    }
    return out;
}

// ------------------------------------------------------------
// PŁYTY ZASŁANIAJĄCE ŚWIATŁO (1.16.0)
//
// Drzwi i klapa to cienka płyta przy jednej ścianie swojej komórki.
// Światło (Light.js) nie przechodzi przez TĘ ścianę komórki - resztą
// komórki płynie jak przez powietrze. Liczy się miejsce, w którym płyta
// naprawdę stoi (z pudełka kształtu), a nie napis "otwarte / zamknięte":
// drzwi otwarte w bok zasłaniają boczną ścianę, klapa w suficie - górną.
//
// Maska: bit 0 - zachód (-x), 1 - wschód (+x), 2 - północ (-z),
// 3 - południe (+z), 4 - góra, 5 - dół (ta sama kolejność co sąsiedzi
// w Light.js; przeciwna ściana to numer ^ 1).
// ------------------------------------------------------------

export const FACE_BITS = { west: 1, east: 2, north: 4, south: 8, up: 16, down: 32 };

const THIN = 3 / 16 + 1e-6;

export function lightFaceMask(id) {
    const info = shapeInfo(id);
    if (info?.kind !== 'door' && info?.kind !== 'trapdoor') return 0;
    const box = shapeBoxes(id, 'render')?.[0];
    if (!box) return 0;
    const [x0, y0, z0, x1, y1, z1] = box;
    const near = (value) => value <= 1e-6, far = (value) => value >= 1 - 1e-6;
    const full = (a0, a1, b0, b1) => near(a0) && far(a1) && near(b0) && far(b1);
    let mask = 0;
    if (full(y0, y1, z0, z1)) mask |= near(x0) && x1 <= THIN ? FACE_BITS.west : far(x1) && x0 >= 1 - THIN ? FACE_BITS.east : 0;
    if (full(x0, x1, y0, y1)) mask |= near(z0) && z1 <= THIN ? FACE_BITS.north : far(z1) && z0 >= 1 - THIN ? FACE_BITS.south : 0;
    if (full(x0, x1, z0, z1)) mask |= near(y0) && y1 <= THIN ? FACE_BITS.down : far(y1) && y0 >= 1 - THIN ? FACE_BITS.up : 0;
    return mask;
}
