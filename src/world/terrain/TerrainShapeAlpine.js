// Profil nowych światów od 1.56.0. Wspólny z terenem 346 poziom morza,
// klimat, granice roślinności, warstwy podłoża i wysokość świata.
export * from './TerrainShapeTall.js';
import { SCALES as TALL_SCALES, BIOME_SHAPE as TALL_BIOMES } from './TerrainShapeTall.js';

export const ALPINE = true;
export const BIOME_SHAPE = {
    ...TALL_BIOMES,
    snowLine: 61, snowWobble: 6,
    snowSlope: 0.62, snowSlopeGain: 0.32
};

export const SCALES = {
    ...TALL_SCALES,
    continent: 3750,
    relief: 3450,
    erosion: 1450,
    warp: 840,
    basins: 970,
    plateaus: 880,
    depressions: 640,
    hills: 164,
    bumps: 38,
    ridges: 870,
    spurs: 326,
    peaks: 785,
    gullies: 92,
    crags: 25
};

export const WARP_STRENGTH = 198;
export const UPLAND_FROM = 0.035;
export const UPLAND_FULL = 0.34;
export const MOUNTAINS_FROM = 0.31;
export const MOUNTAINS_FULL = 0.63;
export const UPLAND_HEIGHT = 36;
export const MOUNTAIN_BASE = 31;
export const MOUNTAIN_RIDGE = 167;
export const HILLS = { lowland: 5, upland: 12, mountains: 15 };
export const HILLOCK_HEIGHT = 1.25;
export const GULLY_DEPTH = 10;
export const GULLY_EDGE = 0.8;
export const CRAG_HEIGHT = 15;

// Większe odsłonięcia łupka i kamienia na ścianach masywów. Łagodniejsze
// fałdy ograniczają liczbę naprzemiennych pasów na jednym zboczu.
export const STRATA_THICKNESS = 11;
export const STRATA_FOLDS = 30;

// Długie żebra zbiegają się z główną granią. Dwa układy próbek pod
// różnymi kątami rozbijają równoległe zbocza. Na przełęczach grzbiet
// obniża się, na przecięciach powstają wyraźne, wyższe wierzchołki.
// Ta sama rzeźba prowadzi rzeki oraz tworzy bliskie i odległe bloki.
export function alpineMassif(generator, x, z, ridge, mountains, flatness) {
    if (mountains <= 0) return 0;
    const { noise, shape } = generator;
    const scales = shape.SCALES;
    const u = .8 * x + .6 * z;
    const v = .8 * z - .6 * x;
    const spur = generator.ridged(noise.spurs, u + 177, v * .72 - 383, scales.spurs, 2);
    const crest = generator.field(noise.peaks, u - 227, v + 911, scales.peaks, 2);
    const peaks = .82 + .26 * crest;
    const valley = ridge * (2 - ridge);
    const ribs = spur * spur;
    const summit = ridge * Math.sqrt(ridge) * (.72 + .4 * ribs);
    const shoulder = (1 - ridge) * valley * (.12 + .45 * ribs);
    const relief = (summit + shoulder) * peaks * (1 - .25 * flatness);
    return mountains * (shape.MOUNTAIN_BASE * (.68 + .32 * valley) + shape.MOUNTAIN_RIDGE * relief);
}

// Łagodnie zmniejszaj przyrost wysokości dopiero przy górnym limicie.
// Zachowuje kształt grani zamiast ścinać całą górę na jednym poziomie.
export function roundSummit(height, ceiling) {
    const start = ceiling - 34;
    if (height <= start) return height;
    const t = (height - start) / 34;
    return start + 34 * t / Math.sqrt(1 + t * t);
}
