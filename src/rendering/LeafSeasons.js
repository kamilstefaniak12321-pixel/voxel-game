import * as THREE from 'three';
import { seasonBlend, SEASON_DAYS, yearPosition } from '../sky/Seasons.js';
import { GRASS_TINT_UNIT } from '../config.js';
import { LEAF_CODE_FIRST, LEAF_PALETTES, LEAF_PALETTE_LIMIT, leafPaletteIndex } from './LeafPalettes.js';
export * from './LeafPalettes.js';

// ------------------------------------------------------------
// Kolor roślinności bierze się z czasu, tekstury i klimatu. Ten sam
// rachunek obsługuje bloki oraz wierzchołki horyzontu. Zmiana barwy
// nie wymaga wymiany siatek ani wysyłania nowych palet do workerów.
// ------------------------------------------------------------

// Kolor liści z klimatu: złagodzony kolor trawy (bajt chunk.tint ->
// bajt atrybutu). Na sawannie liście płowieją, w mokrych biomach
// ciemnieją - słabiej niż trawa.
export const LEAF_TINT_SOFTNESS = 0.35;
export const LEAF_TINT_BYTES = Uint8Array.from({ length: 256 }, (_, byte) =>
    Math.min(255, Math.round((byte / GRASS_TINT_UNIT) ** LEAF_TINT_SOFTNESS * GRASS_TINT_UNIT)));


const linear = (value) => (value / 255) ** 2.2;
const toLinear = (color) => new THREE.Vector3(linear(color[0]), linear(color[1]), linear(color[2]));

// Jasność przeciętnego piksela liści (liniowo) - do niej odnosi się
// rysunek tekstury, gdy zmienia się jej barwa.
export const LEAF_LUMINANCE = 0.13;
// Opadłe liście mają w teksturach bardzo różną jasność (olcha 0,07,
// osika 0,5) - ich rysunek odnosi się do tej jasności, a pierwiastek
// zbliża ciemne do jasnych.
export const LITTER_LUMINANCE = 0.26;
// Zima: szarobrązowe liście; opadłe liście poza jesienią: zbrązowiałe.
const GREY = [134, 124, 112], LITTER_BROWN = [128, 92, 56], SNOW = [238, 242, 248];
// Pora = 1. Pierwsze przebarwienia pod koniec lata, potem pełna jesień.
// Jesienne tony gasną jeszcze pod zimową szarością, zanim spod niej
// wyjdzie wiosenna zieleń.
export const LEAF_TIMES = { turn: [1.82, 2.56], grey: [2.7, 3.32], fade: 0.43, shift: 0.3, snow: 0.79 };
const FRESH = new THREE.Vector3(1.43, 1.24, 0.94);
const BLOSSOM_LEAVES = toLinear([81, 142, 49]);

const pad = (list, make) => Array.from({ length: LEAF_PALETTE_LIMIT }, (_, i) => make(list[Math.min(i, list.length - 1)]));

export const leafSeasonUniforms = {
    uLeafAutumn: { value: pad(LEAF_PALETTES, (palette) => toLinear(palette.color)) },
    // Zmiana jesienią, szarość zimą i jasność tekstury (+ jesienna, − kwiaty).
    uLeafRule: { value: pad(LEAF_PALETTES, (palette) => new THREE.Vector3(palette.change, palette.winter, palette.light ?? -(palette.bloom ?? 0))) },
    uGrassTone: { value: new THREE.Vector4(0, 0, 0, 0) },
    uFlowerFade: { value: new THREE.Vector4() },
    uLeafGrey: { value: toLinear(GREY) },
    uLitterBrown: { value: toLinear(LITTER_BROWN) },
    uLeafSnowColor: { value: toLinear(SNOW) },
    // Faza roku 0-4, siła pór (0 - świat bez pór roku) i śnieg 0-1.
    uLeafPhase: { value: 1.5 },
    uLeafSeason: { value: 0 },
    uCrownLoss: { value: 0 },
    uLeafSnow: { value: 0 }
};

// 0 = początek wiosny, 1 = lata, 2 = jesieni, 3 = zimy.
export const leafPhase = (days) => yearPosition(days) / SEASON_DAYS;

const weights = [0, 0, 0, 0];

// Śnieg zastępczy dla podglądu. Gra podstawia prawdziwą pokrywę z pogody.
export const leafSnow = (days) => seasonBlend(days, weights)[3];

// Runo: barwa względem jasności piksela (RGB w przestrzeni liniowej)
// i udział tej barwy. Latem zostaje w całości tekstura w kolorze biomu.
// Wagi są już wliczone w RGB, więc także przy granicach pór wystarcza
// w shaderze jedno mnożenie przez jasność i zachowujemy rysunek trawy.
export function setLeafSeason(days) {
    const on = days != null;
    const [spring, summer, autumn, winter] = on ? seasonBlend(days, weights) : weights.fill(0);
    leafSeasonUniforms.uLeafSeason.value = on ? 1 : 0;
    leafSeasonUniforms.uLeafPhase.value = on ? leafPhase(days) : 1.5;
    leafSeasonUniforms.uLeafSnow.value = on ? winter : 0;
    leafSeasonUniforms.uCrownLoss.value = winter;
    const fresh = 0.55 * spring, dry = 0.84 * autumn, pale = 0.91 * winter;
    leafSeasonUniforms.uGrassTone.value.set(
        0.62 * fresh + 1.87 * dry + 1.03 * pale,
        1.78 * fresh + 1.08 * dry + 0.84 * pale,
        0.14 * fresh + 0.24 * dry + 0.48 * pale,
        fresh + dry + pale);
    // Krokus, mniszek, kwiaty letnie i wrzos (rośliny bez etapów).
    leafSeasonUniforms.uFlowerFade.value.set(1 - spring, autumn + winter, 1 - summer - 0.55 * spring, 1 - autumn - 0.45 * summer);
}

export const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
};

// Ile jesieni (turn) i szarości (grey) w fazie roku - ten sam rachunek
// co w shaderze.
export function leafStage(phase) {
    const p = ((phase % 4) + 4) % 4;
    return {
        turn: smooth(...LEAF_TIMES.turn, p) * (1 - smooth(3.55, 3.92, p)),
        grey: smooth(...LEAF_TIMES.grey, p) + 1 - smooth(0, LEAF_TIMES.fade, p)
    };
}

export function blossomStrength(species, phase) {
    const p = ((phase % 4) + 4) % 4;
    if (species === 'cherry') return smooth(0.06, 0.36, p) * (1 - smooth(0.57, 0.96, p));
    if (species === 'jacaranda') return smooth(0.72, 1.1, p) * (1 - smooth(1.39, 1.78, p));
    return 0;
}

// Kolor liścia gatunku w danej fazie roku (liniowy THREE.Color -> out):
// Ten sam rachunek co w shaderze, dla spadających liści i mapy.
// Zmienia zieleń, kwiaty ozdobne i odmiany z jesienną teksturą.
// litter: ściółka; whole: średni kolor całej korony.
export function seasonLeafColor(color, species, phase, out = new THREE.Color(), litter = false, whole = false, autumn = false) {
    const index = leafPaletteIndex(species, litter, autumn), palette = LEAF_PALETTES[index];
    const { turn, grey } = leafStage(phase);
    const p = ((phase % 4) + 4) % 4;
    const fresh = litter ? 0 : palette.winter * smooth(0.0, 0.36, p) * (1 - smooth(0.55, 1.3, p));
    const petal = palette.bloom && (whole || color.b > color.g) ? 1 : 0;
    const flower = petal ? blossomStrength(species, p) : 0;
    if (flower === 1 && !grey) return out.copy(color);
    const texture = !litter && Boolean(palette.light);
    const green = color.g - Math.max(color.r, color.b);
    const mask = litter || whole || texture || petal ? 1 : smooth(0.01, 0.07, green);
    const light = 0.3 * color.r + 0.59 * color.g + 0.11 * color.b;
    const lum = litter ? Math.min(1.5, Math.max(0.55, Math.sqrt(light / LITTER_LUMINANCE)))
        : Math.min(1.9, Math.max(0.35, light / (petal ? palette.bloom : texture ? palette.light : LEAF_LUMINANCE)));
    const tone = leafSeasonUniforms.uLeafAutumn.value[index];
    const greyColor = leafSeasonUniforms.uLeafGrey.value, brown = leafSeasonUniforms.uLitterBrown.value;
    const channel = (value, k) => {
        const paint = tone.getComponent(k) * lum;
        // Lato: tekstura (opadłe liście - brąz; jesienna tekstura - zieleń).
        let base = litter ? brown.getComponent(k) * lum : texture ? paint : value;
        if (petal) base = (palette.winter ? BLOSSOM_LEAVES : tone).getComponent(k) * lum;
        base *= 1 + (FRESH.getComponent(k) - 1) * fresh;
        base += (value - base) * flower;
        // Jesień: kolor palety (jesienna tekstura - ona sama).
        base += ((texture ? value : paint) - base) * turn * (litter ? 1 : palette.change);
        base += (greyColor.getComponent(k) * lum - base) * grey * (litter ? 1 : palette.winter);
        return value + (base - value) * mask;
    };
    return out.setRGB(channel(color.r, 0), channel(color.g, 1), channel(color.b, 2));
}


// --- Shader bloków (BlockRenderData.js) ----------------------------------------

export const LEAF_HASH_GLSL = `
    float leafHash(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
    }`;

// Te same prześwity w koronie i jej cieniu. Wzór podąża za UV liści,
// więc przy ruchu kamery i wietrze nie pełza po obrzeżach gałązek.
export const LEAF_SHED_GLSL = `
    uniform float uCrownLoss;
    bool shedLeaf(vec2 uv, vec3 base) {
        float light = dot(base, vec3(0.3, 0.59, 0.11));
        float cells = leafHash(floor(uv * 256.0));
        float loss = 0.82 * cells + 0.18 * smoothstep(0.025, 0.22, light);
        return loss > 1.0 - 0.51 * uCrownLoss;
    }`;

const PALETTE_GLSL = `
        uniform vec3 uLeafAutumn[${LEAF_PALETTE_LIMIT}];
        uniform vec3 uLeafRule[${LEAF_PALETTE_LIMIT}];
        ${LEAF_HASH_GLSL}
        // Przesunięcie terminu: gładki szum po świecie (ok. 9 bloków).
        float leafShift(vec2 p) {
            p *= 0.11;
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return (mix(mix(leafHash(i), leafHash(i + vec2(1.0, 0.0)), f.x),
                mix(leafHash(i + vec2(0.0, 1.0)), leafHash(i + vec2(1.0, 1.0)), f.x), f.y) - 0.5) * ${LEAF_TIMES.shift.toFixed(2)};
        }
        void leafData(int index, vec2 place, out vec4 leaf, out vec4 tone) {
            vec3 rule = uLeafRule[index];
            leaf = vec4(1.0 + rule.y + (rule.z > 0.0 ? 4.0 : 0.0), 0.0, leafShift(place), 0.0);
            tone = vec4(uLeafAutumn[index], rule.z != 0.0 ? rule.z : rule.x);
        }`;

// Ten sam kod w shaderze fragmentów bloków i wierzchołków horyzontu.
const SEASON_COLOR_GLSL = `
        uniform vec3 uLeafGrey;
        uniform vec3 uLitterBrown;
        uniform vec4 uGrassTone;
        uniform float uLeafPhase;
        uniform float uLeafSeason;

        vec3 grassAtSeason(vec3 base, float strength) {
            float light = dot(base, vec3(0.3, 0.59, 0.11));
            return base + strength * (light * uGrassTone.rgb - base * uGrassTone.a);
        }

        vec3 leafAtSeason(vec3 base, vec3 climate, vec4 leaf, vec4 tone, float greenMask, bool whole) {
            float p = mod(uLeafPhase + leaf.z + 4.0, 4.0);
            float turn = smoothstep(${LEAF_TIMES.turn.join(', ')}, p) * (1.0 - smoothstep(3.55, 3.92, p));
            float grey = smoothstep(${LEAF_TIMES.grey.join(', ')}, p) + (1.0 - smoothstep(0.0, ${LEAF_TIMES.fade}, p));
            float textureAutumn = step(3.0, leaf.x);
            float winter = leaf.x - 1.0 - 4.0 * textureAutumn;
            float change = mix(tone.a, 1.0, textureAutumn);
            float fresh = smoothstep(0.0, 0.36, p) * (1.0 - smoothstep(0.55, 1.3, p));
            float light = dot(base, vec3(0.3, 0.59, 0.11));
            float reference = mix(${LEAF_LUMINANCE}, tone.a, textureAutumn);
            float mask = max(greenMask, max(leaf.w, textureAutumn));
            float bloom = 0.0;
            bool petal = tone.a < 0.0 && (whole || base.b > base.g);
            if (tone.a < 0.0) {
                // Kwitnąca wiśnia i jakaranda. Na wiśni zielone fragmenty
                // tekstury pozostają widoczne między różowymi kwiatami.
                change = winter;
                if (petal) {
                    reference = -tone.a;
                    mask = 1.0;
                    bloom = winter > 0.5
                        ? smoothstep(0.06, 0.36, p) * (1.0 - smoothstep(0.57, 0.96, p))
                        : smoothstep(0.72, 1.1, p) * (1.0 - smoothstep(1.39, 1.78, p));
                }
            }
            float lum = leaf.w > 0.5 ? clamp(sqrt(light / ${LITTER_LUMINANCE}), 0.55, 1.5)
                : clamp(light / reference, 0.35, 1.9);
            vec3 paint = tone.rgb * lum;
            vec3 color = mix(base, uLitterBrown * lum, leaf.w);
            color = mix(color, paint * climate, textureAutumn);
            if (petal) color = (winter > 0.5 ? vec3(${BLOSSOM_LEAVES.toArray().join(', ')}) : tone.rgb) * lum * climate;
            color *= mix(vec3(1.0), vec3(${FRESH.toArray().join(', ')}), fresh * winter * (1.0 - leaf.w));
            color = mix(color, base, bloom);
            color = mix(color, mix(paint, base, textureAutumn), turn * mix(change, 1.0, leaf.w));
            color = mix(color, uLeafGrey * lum, grey * mix(winter, 1.0, leaf.w));
            return mix(base, color, mask);
        }`;

export const LEAF_VERTEX_PARS_GLSL = `
        varying vec4 vLeaf;
        varying vec4 vLeafColor;
        uniform vec4 uFlowerFade;
        ${PALETTE_GLSL}`;

// tint.a w bajtach. 0–7 trawa z klimatem, 8–127 korony i ściółka.
// 128+ modele z własną barwą, 192+ zwykłe obrazki, 255 bez zmiany.
// U roślin dolne trzy bity to podatność na zmianę pór, kolejne
// trzy wskazują termin kwitnienia w uFlowerFade.
export const LEAF_VERTEX_GLSL = `
        float leafCode = floor(tint.a * 255.0 + 0.5);
        vLeaf = vec4(0.0);
        vLeafColor = vec4(0.0);
        if (leafCode >= ${LEAF_CODE_FIRST}.0 && leafCode < 128.0) {
            float bits = leafCode - ${LEAF_CODE_FIRST}.0;
            vec2 place = (modelMatrix * vec4(position, 1.0)).xz;
            leafData(int(floor(bits / 8.0)), place, vLeaf, vLeafColor);
            // Wysokość sprzed kołysania trzyma płat na gałęzi.
            vLeaf.y = position.y;
            vLeaf.w = mod(bits, 2.0);
        }
        else if (leafCode < 255.0) {
            float code = mod(leafCode, 64.0);
            vLeaf.x = -mod(code, 8.0) / 7.0;
            if (code >= 8.0) vLeaf.y = uFlowerFade[int(floor(code / 8.0)) - 1];
        }`;

export const LEAF_FRAGMENT_PARS_GLSL = `
        varying vec4 vLeaf;
        varying vec4 vLeafColor;
        uniform vec3 uLeafSnowColor;
        uniform float uLeafSnow;
        ${SEASON_COLOR_GLSL}
        ${LEAF_HASH_GLSL}
        ${LEAF_SHED_GLSL}`;

// Po zabarwieniu klimatem; tintMask - zielone piksele tekstury.
export const LEAF_FRAGMENT_GLSL = `
        if (vLeaf.x < 0.0 && uLeafSeason > 0.0) {
            // W modelach z barwą wierzchołka zieleń widać dopiero po
            // mnożeniu tekstury. Płatki, owoce i ziemia zachowują rysunek.
            float green = vTint.a > 0.5
                ? smoothstep(0.005, 0.055, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) : tintMask;
            diffuseColor.rgb = grassAtSeason(diffuseColor.rgb, -vLeaf.x * green);
            if (vLeaf.y > 0.0) {
                float light = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
                vec3 dry = vec3(0.79, 0.60, 0.30) * light;
                diffuseColor.rgb = mix(diffuseColor.rgb, dry, 0.86 * vLeaf.y * (1.0 - green));
            }
        }
        else if (vLeaf.x > 0.5 && uLeafSeason > 0.0) {
            diffuseColor.rgb = leafAtSeason(diffuseColor.rgb, vTint.rgb, vLeaf, vLeafColor, tintMask, false);
            #ifndef WATER_SURFACE_RENDER
            // Wierzchy pod niebem łapią śnieg. Ściółka ma bilans ziemi.
            float leafOpen = smoothstep(0.16, 0.63, blockSky) * step(-0.1, vWorldNormal.y);
            if (leafOpen > 0.0 && (uSnow.x > 0.0 || uLeafSnow > 0.0)) {
                float leafCover = uSnow.x <= 0.0 ? uLeafSnow :
                    (vLeaf.w > 0.5 ? snowCoverAt(vWorldPosition) : treeSnowAt(vWorldPosition));
                if (leafCover > 0.005) {
                    // Piksele jak na liściu 16 × 16, także z paczką HD.
                    vec2 texel = floor(vMapUv * vec2(textureSize(uAtlasAverage, 0)) * 16.0);
                    float tuft = leafHash(floor(texel * vec2(0.25, 0.5)) + floor(vLeaf.y - 0.001));
                    float leafFlake = mix(leafHash(texel), tuft, 0.49);
                    // Nierówne czapy schodzą coraz niżej po bokach korony,
                    // zwłaszcza od strony, z której wiatr niesie płatki.
                    float rim = fract(vLeaf.y - 0.001) + 0.23 * (0.5 - tuft);
                    float windward = max(0.0, -dot(uSnowWind, vWorldNormal.xz));
                    float side = 0.34 + 0.15 * windward + 0.68 * smoothstep(0.24, 0.88, rim);
                    float catchment = mix(side * (1.0 - vLeaf.w), 1.0, max(0.0, vWorldNormal.y));
                    float cover = leafCover * leafOpen * catchment * ${LEAF_TIMES.snow.toFixed(2)};
                    float flake = smoothstep(leafFlake, leafFlake + 0.035, cover);
                    diffuseColor.rgb = mix(diffuseColor.rgb, uLeafSnowColor, flake * 0.98);
                }
            }
            #endif
        }`;

export const FAR_FLORA_PARS_GLSL = PALETTE_GLSL + SEASON_COLOR_GLSL;
