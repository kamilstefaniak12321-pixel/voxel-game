import { WATER_SURFACE } from '../config.js';
import { createPixelPlant } from './PixelPlantBuilder.js';
import { isKelp, isMarine, marineTemplate } from './MarineGeometry.js';
import { makeTuftTemplate } from './TuftGeometry.js';
import { getBlueberryFaces } from './BlueberryGeometry.js';
import { getFruitBushFaces } from './FruitBushGeometry.js';
import { getPlaneModelFaces } from './PlaneModelGeometry.js';

// Small reusable templates, appended to the ordinary chunk plant batch. There
// are no Object3Ds, materials or draw calls per plant. Colours are linear RGB
// multipliers for one neutral texel of the snow atlas tile.
const linear = (hex) => [16, 8, 0].map((shift) => {
    const value = ((hex >> shift) & 255) / 255;
    return Math.round((value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4) * 255);
});
const COLORS = {
    leaf: linear(0x59854a), light: linear(0x91ac59), dark: linear(0x386347),
    stem: linear(0x748641), stemDark: linear(0x485f37), reed: linear(0x889a4a), brown: linear(0x774832),
    brownTop: linear(0xa87048), purple: linear(0x994985), pink: linear(0xdb85b6), bud: linear(0xf1afcb),
    submerged: linear(0x438165), pad: linear(0x478050), padLight: linear(0x7d9e58),
    white: linear(0xfff7df), petalPink: linear(0xf8cad4), pollen: linear(0xeeb540),
};
const cache = new Map();
const MAX_CACHED_FACES = 65536;
const MAX_CACHED_MODELS = 512;
let cachedFaces = 0;

export function riverPlantCacheStats() {
    return { models: cache.size, faces: cachedFaces, maxFaces: MAX_CACHED_FACES, maxModels: MAX_CACHED_MODELS };
}

// Wspólne z mesherem i celownikiem: ta sama odmiana, obrót i pozycja.
export function plantRandom(x, y, z, salt) {
    let h = Math.imul(x, 668265263) ^ Math.imul(y, 374761393) ^
        Math.imul(z, 2246822519) ^ Math.imul(salt, 3266489917);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    h = Math.imul(h ^ (h >>> 13), 3266489917);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}

export function riverPlantTransform(x, y, z) {
    const turn = Math.floor(plantRandom(x, y, z, 23) * 4);
    return {
        variant: Math.floor(plantRandom(x, y, z, 19) * 8),
        cos: [1, 0, -1, 0][turn], sin: [0, 1, 0, -1][turn],
        x: 0.5 + (Math.floor(plantRandom(x, y, z, 31) * 3) - 1) / 16,
        z: 0.5 + (Math.floor(plantRandom(x, y, z, 37) * 3) - 1) / 16
    };
}

function randomFor(seed) {
    let value = seed | 0;
    return () => {
        value = Math.imul(value ^ (value >>> 15), 2246822519);
        value = Math.imul(value ^ (value >>> 13), 3266489917);
        value ^= value >>> 16;
        return (value >>> 0) / 4294967296;
    };
}

function makeTemplate(kind, variant, waterlogged, mask) {
    const random = randomFor(8191 + variant * 6299);
    const pick = n => Math.floor(random() * n);
    if (isMarine(kind)) return marineTemplate(kind, variant, pick, linear, mask);
    const floating = kind === 'lily' || kind === 'duckweed';
    const movement = floating ? 255 : kind === 'milfoil' ? 128 : 0;
    const height = kind === 'cattail' ? 1.9 : kind === 'loosestrife' ? 1.25 : kind === 'propagule' ? 1.6 : 1;
    const model = createPixelPlant(COLORS, floating, movement, height,
        { light: 'leaf', dark: 'leaf', reed: 'leaf', submerged: 'leaf', pad: 'leaf', padLight: 'leaf', stemDark: 'branch' },
        variant);
    const { sheet, box } = model;

    if (kind === 'sedge') {
        const crown = 9 + pick(6);
        for (const axis of [2, 0]) {
            sheet(axis, pick(3) - 1, ({ leaf }) => {
                leaf(-1, 0, -3 - pick(3), crown - 4 + pick(3), 'dark');
                leaf(-1, 0, -2, crown - 2 + pick(3), 'light');
                leaf(0, 0, 0, crown + pick(2), 'leaf');
                leaf(0, 0, 2, crown - 3 + pick(3), 'reed');
                leaf(0, 0, 4 + pick(2), crown - 4 + pick(3), 'leaf');
            });
        }
    } else if (kind === 'cattail') {
        const stems = variant % 3 === 1 ? 1 : 2;
        for (let i=0; i<stems; i++) {
            const x = stems === 1 ? -1 : i ? 1 + pick(2) : -3 + pick(2);
            const z = i ? 1 + pick(2) : -2 + pick(2);
            const top = (waterlogged ? 25 : 21) + pick(5) - i * 2;
            const spike = 4 + pick(3);
            // One-pixel square stems, two-pixel thick brown heads.
            box(x, 0, z, 1, top+1, 1, 'stem', 'brownTop');
            box(x, top-spike, z, 2, spike, 2, 'brown', 'brownTop');
            sheet(2, z, ({ leaf }) => {
                leaf(x + (i ? 1 : -1), 0, i ? 3 : -3, top - 8 + pick(3), 'leaf');
                leaf(x + (i ? -2 : 1), 0, i ? -2 : 2, top - 6 + pick(3), 'reed');
            });
            sheet(0, x, ({ leaf }) => {
                leaf(z + (i ? -2 : 1), 0, i ? -3 : 3, top - 9 + pick(4), 'light');
                if (stems === 1) leaf(z - 1, 0, -3, top - 6, 'dark');
            });
        }
    } else if (kind === 'propagule') {
        // Siewka namorzynu w wodzie (1.10.0): cienki pęd od dna ponad
        // taflę płytkiej wody, na szczycie dwie pary liści.
        const top = 19 + pick(4);
        box(0, 0, 0, 1, top, 1, 'brown', 'brownTop');
        box(-1, 0, 0, 3, 1, 1, 'brown');
        box(0, 0, -1, 1, 1, 3, 'brown');
        // Dwa piętra naprzeciwległych liści. Dolne są ciemniejsze,
        // młode rozchylają się pod kątem prostym do poprzedniej pary.
        for (const axis of [2, 0]) {
            const upper = (variant & 1 ? 2 : 0) === axis;
            const y = top - (upper ? 2 : 5);
            const length = upper ? 3 : 4;
            sheet(axis, 0, ({ rect }) => {
                rect(-length, y, length, 1, upper ? 'leaf' : 'dark');
                rect(1, y, length, 1, upper ? 'light' : 'leaf');
                rect(-length, y+1, 2, 1, upper ? 'light' : 'leaf');
                rect(length-1, y+1, 2, 1, upper ? 'light' : 'leaf');
                rect(0, top, 1, 2, 'light');
            });
        }
    } else if (kind === 'loosestrife') {
        for (let i=0; i<2; i++) {
            const x = i ? 1 + pick(2) : -3 + pick(2);
            const z = i ? 1 + pick(2) : -2 + pick(2);
            const top = i ? 14 + pick(5) : 18 + pick(3);
            box(x, 0, z, 1, top, 1, 'stemDark');
            for (const axis of [2, 0]) sheet(axis, axis === 2 ? z : x, ({ rect }) => {
                const root = axis === 2 ? x : z;
                for (let y=axis === 2 ? 3 : 5; y<top-5; y+=4) {
                    const reach = y < 7 ? 3 : 2;
                    rect(root-reach, y, reach, 1, 'leaf');
                    rect(root+1, y, reach, 1, 'light');
                }
            });
            // Rozwinięte kwiaty u dołu, nad nimi coraz węższe okółki
            // i jasny pąk. Sąsiednie kłosy rozkwitają z innej strony.
            const side = (i + variant) % 2;
            box(x-1, top-6, z, 3, 2, 1, 'purple', 'pink');
            box(x, top-4, z-side, 1, 2, 2, 'purple');
            box(x, top-2, z, 1, 2, 1, 'pink', 'bud');
        }
    } else if (kind === 'milfoil') {
        for (const axis of [2, 0]) sheet(axis, 0, ({ rect }) => {
            for (const side of [-1, 1]) {
                const root = side * (1 + pick(2));
                const top = 9 + pick(4);
                rect(root, 0, 1, top, 'dark');
                // Krótsze, młode okółki przy wierzchołku, dłuższe
                // u dołu. Końce listków przylegają do rośliny bokiem.
                for (let y=2+pick(2); y<top-1; y+=3) {
                    const reach = y + 4 >= top ? 1 : 2;
                    const outer = reach + 1;
                    rect(root - (side < 0 ? outer : reach), y, outer + reach + 1, 1, 'submerged');
                    rect(root - side * reach, y+1, 1, 1, 'leaf');
                    rect(root + side * outer, y+1, 1, 1, 'leaf');
                }
            }
        });
    } else if (kind === 'lily') {
        // The resting leaf is at 15/16 block, clear of the 14/16 water plane.
        const level = Math.ceil((WATER_SURFACE + .05) * 16);
        const radius = 4 + (variant & 1);
        const depth = 4 + ((variant >> 1) & 1);
        const notch = variant < 4 ? 1 : -1;
        sheet(1, level, ({ pixel }) => {
            for (let z=-depth; z<depth; z++) for (let x=-radius; x<radius; x++) {
                if (((x+.5)/radius)**2 + ((z+.5)/depth)**2 > 1) continue;
                const u = notch === 1 ? x : -x-1;
                if (z >= 0 && u >= 0 && u <= Math.floor(z/2)) continue;
                // Nerw od nasady wycięcia, dwa krótsze po bokach.
                const vein = (u === -1 && z <= 0) || (z === -1 && Math.abs(u) <= 2);
                pixel(x, z, vein ? 'padLight' : 'pad');
            }
        });
        if (variant % 3 === 0) {
            const petal = variant % 2 ? 'petalPink' : 'white';
            box(0, level, -3, 3, 1, 3, petal);
            box(-1, level, -2, 1, 2, 1, petal);
            box(3, level, -2, 1, 2, 1, petal);
            box(1, level, -4, 1, 2, 1, petal);
            box(1, level, 0, 1, 2, 1, petal);
            box(1, level+1, -2, 1, 1, 1, 'pollen');
        }
    } else if (kind === 'duckweed') {
        const level = Math.ceil((WATER_SURFACE + .05) * 16);
        sheet(1, level, ({ rect }) => {
            // Pary starszych i młodszych listków rzęsy. Każda para
            // zajmuje osobny wycinek tafli, więc nie zlewa się z innymi.
            for (const [x,z] of [[-5,-3],[1,-4],[-2,1]]) {
                const u = x + pick(2), v = z + pick(2);
                rect(u, v, 2, 2, pick(2) ? 'padLight' : 'pad');
                rect(u + 2, v + pick(3) - 1, 1 + pick(2), 1, 'light');
            }
        });
    }
    return model.finish();
}

// tuft - kępka z paczki roślin (model "kepka", TuftGeometry.js): ten sam
// model z pikseli, tylko kształt z parametrów rośliny, nie z nazwy.
// mask - sąsiedzi dywanu (barwinek, TuftGeometry.js - carpet: bity 0-3
// łączenie, 4-7 krótka zasłona, 8-11 zasłona do dywanu niżej); inne
// rośliny jej nie używają.
export function getRiverPlantFaces(kind, variant, waterlogged = false, tuft = null, mask = 0) {
    if (kind.startsWith('blueberry:')) return getBlueberryFaces(kind.slice(10));
    // Półrealistyczny poziom modelu rośliny (PlantModelLevels.js).
    if (kind.startsWith('plane:')) return getPlaneModelFaces(kind, variant);
    if (kind.startsWith('fruitBush:')) {
        const [, species, stage] = kind.split(':');
        return getFruitBushFaces(species, stage);
    }
    const normalizedVariant = variant & 7;
    // Duża roślina (tuft.wide): maska litych bloków obok (ChunkMesher reachMask).
    const carpetMask = tuft?.carpet || tuft?.coating || tuft?.bracket ? mask & 0xfff
        : tuft?.wide ? mask & 0x1ffff : isKelp(kind) ? mask & 1 : 0;
    const key = `${kind}:${normalizedVariant}:${waterlogged ? 1 : 0}:${carpetMask}`;
    let faces = cache.get(key);
    if (faces) {
        cache.delete(key);
        cache.set(key, faces);
        return faces;
    }
    faces = tuft ? makeTuftTemplate(tuft, normalizedVariant, carpetMask) : makeTemplate(kind, normalizedVariant, waterlogged, carpetMask);
    // Neighbor masks can create many variants during exploration/building.
    // These are deterministic derived models: eviction never changes blocks,
    // silhouettes, vertex order, or arrays already held by an active animation.
    while (cache.size && (cachedFaces + faces.length > MAX_CACHED_FACES || cache.size >= MAX_CACHED_MODELS)) {
        const oldest = cache.keys().next().value;
        cachedFaces -= cache.get(oldest).length;
        cache.delete(oldest);
    }
    if (faces.length <= MAX_CACHED_FACES) {
        cache.set(key, faces);
        cachedFaces += faces.length;
    }
    return faces;
}

// Dywan (barwinek), porost i huba leżą na całej komórce bez obrotu
// i przesunięcia - brzegi kobierców sąsiadów i ściany muszą pasować.
// Duża roślina (wystaje poza komórkę) też - maska sąsiadów jest w kierunkach
// świata.
export function plantTransform(x, y, z, tuft, kind) {
    const transform = riverPlantTransform(x, y, z);
    // Kelp joints must share the same centre across all Y levels.
    if (isKelp(kind)) transform.x = transform.z = 0.5;
    return tuft?.carpet || tuft?.coating || tuft?.bracket || tuft?.wide ? { variant: transform.variant, cos: 1, sin: 0, x: 0.5, z: 0.5 } : transform;
}
