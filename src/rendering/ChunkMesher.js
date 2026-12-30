import * as THREE from 'three';


import {
    CHUNK_SIZE,
    CHUNK_HEIGHT,
    AMBIENT_OCCLUSION,
    WATER_SURFACE,
    WATER_DEPTH_LIGHT,
    WATER_DEPTH_LIGHT_MIN
} from '../config.js';

import { WATER_FLOW_UV, WATER_FALL_MARK } from './BlockRenderData.js';
import { WATER_MAX_DEPTH as WATER_PROFILE_DEPTH } from './WaterOptics.js';
import { buildSurfDistance } from './SurfDistance.js';
import { getWaterCornerHeight } from '../world/WaterSurface.js';
import { atmosphericLightToBrightness } from './LightPolicy.js';
import { getRiverPlantFaces, plantRandom, plantTransform, riverPlantTransform } from './RiverPlantGeometry.js';
import { isMarine, isKelp } from './MarineGeometry.js';
import { pickRegionalPlant, REGIONAL_SALT } from './PlantDrawData.js';
import { barkTile } from './BarkSheets.js';
import { SEASONAL, FRUIT_SEASONAL, shownPlantId, nextPlantChange } from '../blocks/plantSeasons.js';
import { getBushyGrassFaces } from './BushyGrassGeometry.js';
import { LEAF_TINT_BYTES } from './LeafSeasons.js';
import { GRASS_TINT_UNIT } from '../config.js';
import { LEAF_PARTS } from '../../assets/models/leaves/model-data.js';
import { BUSHY_GRASS_TEXTURE } from '../blocks/bushyGrass.js';
import { getAtlasUV } from './TextureAtlas.js';
import { getPlantMeshTemplate, lightPlantMeshTemplate } from './PlantMeshTemplate.js';
import { createPlantDetailLookup } from './PlantDistanceModels.js';
import { PINE_UPPER_ID, pineBarkTransitionStage, mossCarpetVariant, GRASS_ID, grassTopVariant, getRotationAt } from './SurfaceTextureVariants.js';
import { surfacePattern } from './SurfacePatterns.js';
import { createCanopySampler } from './CanopyLighting.js';
import { shapeInfo } from '../blocks/woodShapes.js';
import { shapeBoxes, SIDE_BITS, shapeVariant } from '../world/ShapeBoxes.js';
const plantFaceUvCache = new Map();
const plantFaceUV = texture => {
    if (!plantFaceUvCache.has(texture)) plantFaceUvCache.set(texture, getAtlasUV(texture));
    return plantFaceUvCache.get(texture);
};


import {
    AIR_ID,
    getBlockId,
    isOpaqueId,
    isLiquidId,
    getLiquidKindId,
    getWaterBaseHeight,
    waterFallDistance,
    WATER_FALL_MAX,
    WATER_SOURCE_ID,
    isLeavesId,
    isSolidId,
    getLightEmission
} from '../blocks/BlockRegistry.js';


import {
    MAX_LIGHT,
    COLOR_LEVEL,
    lightToBrightness
} from '../world/Light.js';


import {
    BLOCK_FACES,
    blockRenderData
} from './BlockRenderData.js';

// ------------------------------------------------------------
// KOPIA OKOLICY CHUNKA
//
// Ściany na krawędzi chunka potrzebują bloków i światła z
// sąsiednich chunków. Żeby nie sprawdzać przy każdej ścianie,
// w którym chunku leży sąsiad, przed budowaniem kopiujemy chunk
// razem z jednoblokową obwódką dookoła (także z góry i z dołu)
// do trzech płaskich tablic:
//
//   padOpaque - 1, jeśli blok zasłania (światło i widok)
//   padShade  - 1, jeśli blok rzuca cień w kąty (zasłaniający albo
//               liście - korona drzewa ma cienie we wgłębieniach)
//   padSky    - światło nieba
//   padR, padG, padB - kolorowe światło lamp
//
// Współrzędne w kopii: x i z od -1 do CHUNK_SIZE, y od -1 do
// wysokości chunka. Pod światem (y = -1) jest "pełny blok",
// więc spodu najniższej warstwy nie trzeba rysować.
// ------------------------------------------------------------

const S = CHUNK_SIZE;
const H = CHUNK_HEIGHT;
const LAYER = S * S;

const P = S + 2;
const P_LAYER = P * P;


let padOpaque = new Uint8Array(P_LAYER * (H + 2));
let padShade = new Uint8Array(P_LAYER * (H + 2));

// ID cieczy w komórce (0 = nie ciecz) - między dwiema komórkami tej
// samej cieczy (np. woda przy wodzie) nie rysujemy ściany.
let padLiquid = new Uint8Array(P_LAYER * (H + 2));
// Water heights are exact multiples of 1/128; keep their state separately
// from the canonical liquid kind (which suppresses internal water faces).
let padWaterHeight = new Uint8Array(P_LAYER * (H + 2));
let padSky = new Uint8Array(P_LAYER * (H + 2));
let padR = new Uint8Array(P_LAYER * (H + 2));
let padG = new Uint8Array(P_LAYER * (H + 2));
let padB = new Uint8Array(P_LAYER * (H + 2));

// Numer dywanu w komórce (barwinek - TuftGeometry.js carpet), 0 - nie
// dywan. Dywan łączy się z sąsiadem o tym samym numerze, także przez
// granicę chunka.
let padCarpet = new Uint8Array(P_LAYER * (H + 2));
const CARPET_OF = new Uint8Array(blockRenderData.length);

// Niskie płyty (rośliny niskie, 1.19.0) zapisują tu swoją wysokość:
// PLATE_CODE + piksele (1-16) - sąsiednia płyta co najmniej tak wysoka
// zasłania bok (addPlate). Numery dywanów paczek są dużo niższe.
const PLATE_CODE = 200;

blockRenderData.forEach((data, id) => {
    CARPET_OF[id] = data?.plate ? PLATE_CODE + Math.round(data.plate * 16) : data?.riverPlant?.carpet ?? 0;
});

// Wyroby stolarskie (0.90.0): z czym łączy się płot. 1 - płot, 2 - furtka
// wzdłuż x (łączy na wschód i zachód), 3 - furtka wzdłuż z, 4 - pełny blok.
// Ta sama zasada co connectsTo w ShapeBoxes.js.
let padConnect = new Uint8Array(P_LAYER * (H + 2));
const CONNECT_OF = new Uint8Array(blockRenderData.length);

blockRenderData.forEach((data, id) => {
    const info = shapeInfo(id);
    CONNECT_OF[id] = info?.kind === 'fence' ? 1
        : info?.kind === 'gate' ? (info.facing === 'north' || info.facing === 'south' ? 2 : 3)
        : info ? 0 : isOpaqueId(id) && isSolidId(id) ? 4 : 0;
});


// Najwyższa warstwa skopiowana dla obecnego chunka - wyżej w kopii
// zostały dane poprzedniego chunka.
let padTop = 0;

// Najniższa skopiowana warstwa (niżej - też dane poprzedniego chunka).
let padBottom = 0;


function padIndex(x, y, z) {

    return ((y + 1) * P + (z + 1)) * P + (x + 1);

}


// Przesunięcie indeksu w kopii o (dx, dy, dz).

function padOffset(dx, dy, dz) {

    return dy * P_LAYER + dz * P + dx;

}


function fillPadding(chunk, world, height, first) {
    for (const _ of fillPaddingSteps(chunk, world, height, first)) { /* synchronous callers */ }
}

function* fillPaddingSteps(chunk, world, height, first) {

    // Warstwy do skopiowania: od `first` do `last` (jedna nad
    // najwyższym blokiem chunka, jeśli mieści się w świecie).
    // Niżej sięga tylko pomiar głębokości w narożnikach (patrz hiddenBelow).

    const last = Math.min(height, H - 1);

    padTop = last;
    padBottom = first;
    let columns = 0;
    const seasonDays = world.seasonDays ?? null;

    for (let dz = -1; dz <= 1; dz++) {

        for (let dx = -1; dx <= 1; dx++) {

            const source =
                dx === 0 && dz === 0
                    ? chunk
                    : world.getChunk(chunk.cx + dx, chunk.cz + dz);


            // Które kolumny kopii pochodzą z tego chunka.

            const xFrom = dx === -1 ? -1 : dx === 0 ? 0 : S;
            const xTo = dx === -1 ? -1 : dx === 0 ? S - 1 : S;
            const zFrom = dz === -1 ? -1 : dz === 0 ? 0 : S;
            const zTo = dz === -1 ? -1 : dz === 0 ? S - 1 : S;
            // hiddenBelow only checks the four face neighbors. At a shared
            // water corner the single diagonal column can have a deeper bed.
            const firstY = dx && dz && source && source.solidBelow <= first
                ? Math.max(0, first - WATER_PROFILE_DEPTH) : first;


            for (let z = zFrom; z <= zTo; z++) {

                for (let x = xFrom; x <= xTo; x++) {

                    const column = (z - dz * S) * S + (x - dx * S);


                    for (let y = firstY; y <= last; y++) {

                        const p = padIndex(x, y, z);


                        // Niewczytany chunk (np. za granicą świata)
                        // traktujemy jak otwarte powietrze.

                        if (!source) {

                            padOpaque[p] = 0;
                            padShade[p] = 0;
                            padLiquid[p] = 0;
                            padWaterHeight[p] = 0;
                            padCarpet[p] = 0;
                            padConnect[p] = 0;
                            padSky[p] = MAX_LIGHT;
                            padR[p] = padG[p] = padB[p] = 0;

                            continue;

                        }


                        const i = y * LAYER + column;

                        let blockId = source.blocks[i];

                        // Dywan z kwiatów poza porą roku łączy się jak młody.
                        if (seasonDays !== null && blockId < SEASONAL.length && SEASONAL[blockId] === 1) {
                            blockId = shownPlantId(blockId, source.cx * S + x - dx * S, y, source.cz * S + z - dz * S, seasonDays);
                        }

                        padOpaque[p] = isOpaqueId(blockId) ? 1 : 0;
                        padShade[p] = padOpaque[p] | (isLeavesId(blockId) ? 1 : 0);
                        padLiquid[p] = getLiquidKindId(blockId);
                        padWaterHeight[p] = padLiquid[p] === WATER_SOURCE_ID ? getWaterBaseHeight(blockId) * 128 : 0;
                        padCarpet[p] = CARPET_OF[blockId];
                        padConnect[p] = CONNECT_OF[blockId];
                        padSky[p] = source.skyLight[i];
                        // (lightChannels, nie lightR - getter dałby chunkowi
                        // własną tablicę; Chunk.js - NO_COLOR.)
                        padR[p] = source.lightChannels[1][i];
                        padG[p] = source.lightChannels[2][i];
                        padB[p] = source.lightChannels[3][i];

                    }


                    // Pod światem: pełny blok.

                    const below = padIndex(x, -1, z);

                    padOpaque[below] = 1;
                    padShade[below] = 1;
                    padLiquid[below] = 0;
                    padWaterHeight[below] = 0;
                    padSky[below] = 0;
                    padR[below] = padG[below] = padB[below] = 0;


                    // Nad światem: otwarte niebo.

                    if (height === H) {

                        const above = padIndex(x, H, z);

                        padOpaque[above] = 0;
                        padShade[above] = 0;
                        padLiquid[above] = 0;
                        padWaterHeight[above] = 0;
                        padSky[above] = MAX_LIGHT;
                        padR[above] = padG[above] = padB[above] = 0;

                    }

                    // At most eight short columns per unit (including edges).
                    if ((++columns & 7) === 0) yield;
                }

            }

        }

    }

}

// ------------------------------------------------------------
// ŚWIATŁO I CIENIE W ROGACH ŚCIAN
//
// Każdy róg ściany patrzy na 4 komórki przed ścianą: tę na
// wprost (front), dwie obok rogu (side1, side2) i jedną po
// skosie (corner). Z nich liczymy:
//
//   - światło rogu: średnia z komórek bez bloku, więc światło
//     płynnie przechodzi między blokami (gładkie oświetlenie),
//   - cień rogu: im więcej z tych komórek zajmują bloki, tym
//     róg ciemniejszy (ambient occlusion - kąty są ciemniejsze).
//
// Tu liczymy raz, gdzie (względem bloku) leżą te komórki dla
// każdej ściany i każdego rogu.
// ------------------------------------------------------------

const FACE_FRONT = new Int32Array(BLOCK_FACES.length);

// [ściana * 12 + róg * 3 + 0/1/2] = side1, side2, corner

const CORNER_SAMPLES = new Int32Array(BLOCK_FACES.length * 12);


BLOCK_FACES.forEach((face, faceIndex) => {

    const [nx, ny, nz] = face.normal;

    FACE_FRONT[faceIndex] = padOffset(nx, ny, nz);


    face.corners.forEach((corner, cornerIndex) => {

        // Dla dwóch osi wzdłuż ściany: w którą stronę leży róg.

        const steps = [];

        for (let axis = 0; axis < 3; axis++) {

            if (face.normal[axis] !== 0) {
                continue;
            }

            const step = [0, 0, 0];

            step[axis] = corner[axis] === 1 ? 1 : -1;

            steps.push(step);

        }


        const [a, b] = steps;

        const base = faceIndex * 12 + cornerIndex * 3;

        CORNER_SAMPLES[base] =
            padOffset(nx + a[0], ny + a[1], nz + a[2]);

        CORNER_SAMPLES[base + 1] =
            padOffset(nx + b[0], ny + b[1], nz + b[2]);

        CORNER_SAMPLES[base + 2] =
            padOffset(nx + a[0] + b[0], ny + a[1] + b[1], nz + a[2] + b[2]);

    });

});


// Jasność dla poziomu światła (także ułamkowego - średniej
// z kilku komórek). Tablica co 1/16 poziomu.

const LEVEL_STEPS = 16;

const BRIGHTNESS = new Float32Array(MAX_LIGHT * LEVEL_STEPS + 1);
const ATMOSPHERE_BRIGHTNESS = new Float32Array(BRIGHTNESS.length);

for (let i = 0; i < BRIGHTNESS.length; i++) {
    BRIGHTNESS[i] = lightToBrightness(i / LEVEL_STEPS);
    ATMOSPHERE_BRIGHTNESS[i] = atmosphericLightToBrightness(i / LEVEL_STEPS);
}


// Przyciemnienie rogu przy 0, 1, 2 i 3 zasłaniających blokach.

const SHADE = [0, 1, 2, 3].map(
    count => 1 - AMBIENT_OCCLUSION * count / 3
);


// Ustawienie "Cienie w kątach" (0 = brak, 1 = bardzo mocne).
// Działa na meshe budowane od tej chwili - stare trzeba przebudować
// (World.remeshAll()).

export function setAmbientOcclusion(strength) {

    for (let count = 0; count < SHADE.length; count++) {
        SHADE[count] = 1 - strength * count / 3;
    }

}


// Szybkie liście (ustawienie "Liście drzew: Szybkie" i tryb
// ziemniaka): bez ścian między dwoma blokami liści - korona to sam
// wierzch, prześwity są zamalowane (leafMaterial, FAST_LEAVES). Działa
// na meshe budowane od tej chwili (World.remeshAll()).

let fastLeaves = false;

export function setFastLeaves(on) {

    fastLeaves = on;

}


// Liście z 8 części (Ustawienia -> Modele -> Liście drzew, koncept
// Kamila - assets/models/leaves): blok liści to 8 sześcianików, każdy
// z inną ćwiartką tekstury, lekko kołyszący się osobno (leafMaterial).
// Zwraca true, gdy się zmieniło (trzeba przebudować chunki).

let leafParts = false;

export function setLeafParts(on) {

    const changed = leafParts !== Boolean(on);

    leafParts = Boolean(on);

    return changed;

}


// Ściany części przygotowane raz: dla każdej - numer ściany sześcianu
// (ten sam kierunek), rogi w kolejności ścian bloku (BLOCK_FACES),
// UV 0-1 z pliku Kamila i wagi czterech rogów ściany bloku (światło).
// Ściany w środku bloku (między częściami) pomijamy - widać je tylko
// przez prześwity, a byłoby ich drugie tyle.


function compileLeafPartFaces(parts) {
    return parts.map((part, partIndex) => BLOCK_FACES.flatMap((face, faceIndex) => {

    const axis = face.normal.findIndex((n) => n !== 0);
    const sign = face.normal[axis];
    const plane = sign > 0 ? part.max[axis] : part.min[axis];

    // Ściana zakryta w całości inną częścią (tuż przed nią) - pomijamy.
    const covered = parts.some((other, otherIndex) => otherIndex !== partIndex &&
        [0, 1, 2].every((i) => i === axis
            ? other.min[i] <= plane + sign / 32 && other.max[i] >= plane + sign / 32
            : other.min[i] <= part.min[i] + 1e-6 && other.max[i] >= part.max[i] - 1e-6));

    if (covered) {
        return [];
    }

    // Na krawędzi bloku (do piksela) czy cofnięta w głąb.
    const edge = sign > 0 ? plane >= 1 - 1 / 16 - 1e-6 : plane <= 1 / 16 + 1e-6;


    const source = part.faces.find((candidate) => {
        const values = candidate.vertices.map((v) => v[axis]);
        return values.every((n) => Math.abs(n - plane) < 1e-6);
    });

    const corners = face.corners.map((corner) => corner.map((c, i) => (i === axis ? plane : c ? part.max[i] : part.min[i])));

    // UV rogu: z najbliższego wierzchołka tej ściany w pliku.
    const uv = corners.map((point) => {
        let best = 0, distance = Infinity;
        source.vertices.forEach((v, i) => {
            const d = Math.hypot(v[0] - point[0], v[1] - point[1], v[2] - point[2]);
            if (d < distance) { distance = d; best = i; }
        });
        return source.uv[best];
    });

    // Wagi rogów ściany bloku dla każdego rogu części (dwie osie ściany).
    const weights = corners.map((point) => face.corners.map((corner) => {
        let w = 1;
        for (let i = 0; i < 3; i++) {
            if (i === axis) continue;
            const t = Math.min(1, Math.max(0, point[i]));
            w *= corner[i] ? t : 1 - t;
        }
        return w;
    }));

    return [{ faceIndex, corners, uv, weights, partIndex, edge }];

    }));
}

// The middle level joins vertically adjacent source pieces, retaining their
// outer bounds. The last level keeps one envelope of the original leaf block.
// Atlas coordinates remain block-sized, so simplifying geometry does not turn
// the species texture into an unrelated solid color or change its texel scale.
function mergeLeafParts(groups) {
    return groups.map(group => {
        const min = [0, 1, 2].map(axis => Math.min(...group.map(part => part.min[axis])));
        const max = [0, 1, 2].map(axis => Math.max(...group.map(part => part.max[axis])));
        return { min, max, faces: BLOCK_FACES.map(face => {
            const vertices = face.corners.map(corner => corner.map((c, axis) => c ? max[axis] : min[axis]));
            const uAxis = face.corners[1].findIndex((value, axis) => value !== face.corners[0][axis]);
            const vAxis = face.corners[2].findIndex((value, axis) => value !== face.corners[0][axis]);
            const uv = vertices.map(vertex => [uAxis, vAxis].map(axis => {
                const start = face.corners[0][axis];
                return Math.min(1, Math.max(0, start ? 1 - vertex[axis] : vertex[axis]));
            }));
            return { vertices, uv };
        }) };
    });
}

const LEAF_PART_FACES = compileLeafPartFaces(LEAF_PARTS);
const LEAF_PART_LODS = [LEAF_PART_FACES,
    compileLeafPartFaces(mergeLeafParts([[0, 4], [1, 5], [2, 6], [3, 7]].map(indices => indices.map(i => LEAF_PARTS[i])))),
    compileLeafPartFaces(mergeLeafParts([LEAF_PARTS]))];


const leafLight = new Float32Array(BLOCK_FACES.length * 4 * 10);

const leafLightReady = new Uint8Array(BLOCK_FACES.length);

const leafValues = new Float64Array(10);


function addLeafParts(id, renderData, lx, y, lz, faceCount, baseX, baseZ, faceGroups = LEAF_PART_FACES) {

    const block = padIndex(lx, y, lz);

    const tinted = renderData.tint && meshTint !== null;
    const leafCode = renderData.leafCode;

    const wx = baseX + lx, wz = baseZ + lz;

    const leafSwayBase = swayBase(renderData, lx, y, lz);

    leafLightReady.fill(0);

    for (const faces of faceGroups) {

        for (const part of faces) {

            const faceIndex = part.faceIndex;

            const front = block + FACE_FRONT[faceIndex];

            if (padOpaque[front]) continue;

            // Ściana na krawędzi bloku znika w głębi korony jak ściana
            // zwykłych liści; cofnięta w głąb bloku - przy każdym sąsiednim
            // bloku liści (szczelina między blokami liści i tak prześwituje).
            if (padShade[front] && (!part.edge || fastLeaves || deepInLeaves(block, lx, y, lz, faceIndex))) continue;


            // Światło czterech rogów ściany bloku - raz na kierunek.

            const depthShade = padLiquid[front] ? waterDepthShade(front) : 1;

            if (!leafLightReady[faceIndex]) {

                for (let i = 0; i < 4; i++) {
                    const light = cornerLight(block, faceIndex, i, front, depthShade);
                    const o = (faceIndex * 4 + i) * 10;
                    leafLight[o] = light.r; leafLight[o + 1] = light.g; leafLight[o + 2] = light.b; leafLight[o + 3] = light.a;
                    leafLight[o + 4] = light.atmosphereR; leafLight[o + 5] = light.atmosphereG;
                    leafLight[o + 6] = light.atmosphereB; leafLight[o + 7] = light.atmosphereA;
                    leafLight[o + 8] = light.brightness; leafLight[o + 9] = light.occlusion;
                }

                leafLightReady[faceIndex] = 1;

            }


            ensureCapacity(faceCount + 1);

            const p = faceCount * 12, t = faceCount * 8, c = faceCount * 16;

            // Wszystkie części po tej samej stronie korzystają z jednego
            // rysunku, tak samo jak pełny blok i uproszczone modele w oddali.
            const patterns = renderData.patterns?.[faceIndex];
            const uv = patterns ? patterns[surfacePattern(wx, y, wz, faceIndex)][0] : renderData.uv[faceIndex][0];
            const uMin = Math.min(uv[0], uv[2], uv[4], uv[6]), uMax = Math.max(uv[0], uv[2], uv[4], uv[6]);
            const vMin = Math.min(uv[1], uv[3], uv[5], uv[7]), vMax = Math.max(uv[1], uv[3], uv[5], uv[7]);

            // Drżenie części: faza z miejsca bloku i numeru części (1-255;
            // siła wynika z fazy). Od 1.40.0 w x jest wysokość dla kołysania
            // całego drzewa (swayBase).
            const phase = 1 + plantRandom(wx, y, wz, 71 + part.partIndex) * 254;

            const face = BLOCK_FACES[faceIndex];

            let b0 = 0, b1 = 0, b2 = 0, b3 = 0;

            for (let i = 0; i < 4; i++) {

                const corner = part.corners[i];

                positionBuffer[p + i * 3] = lx + corner[0];
                positionBuffer[p + i * 3 + 1] = y + corner[1];
                positionBuffer[p + i * 3 + 2] = lz + corner[2];

                normalBuffer[p + i * 3] = face.normal[0];
                normalBuffer[p + i * 3 + 1] = face.normal[1];
                normalBuffer[p + i * 3 + 2] = face.normal[2];

                uvBuffer[t + i * 2] = uMin + part.uv[i][0] * (uMax - uMin);
                uvBuffer[t + i * 2 + 1] = vMax - part.uv[i][1] * (vMax - vMin);

                plantMotionBuffer[t + i * 2] = leafSwayBase < 0 ? 0 : swayByte(y + corner[1] - leafSwayBase, renderData.sway);
                plantMotionBuffer[t + i * 2 + 1] = phase;

                const values = leafValues.fill(0);
                const weights = part.weights[i];
                for (let k = 0; k < 4; k++) {
                    const o = (faceIndex * 4 + k) * 10;
                    for (let n = 0; n < 10; n++) values[n] += leafLight[o + n] * weights[k];
                }

                colorBuffer[c + i * 4] = values[0] + 0.5;
                colorBuffer[c + i * 4 + 1] = values[1] + 0.5;
                colorBuffer[c + i * 4 + 2] = values[2] + 0.5;
                colorBuffer[c + i * 4 + 3] = values[3] + 0.5;
                atmosphereLightBuffer[c + i * 4] = values[4] + 0.5;
                atmosphereLightBuffer[c + i * 4 + 1] = values[5] + 0.5;
                atmosphereLightBuffer[c + i * 4 + 2] = values[6] + 0.5;
                atmosphereLightBuffer[c + i * 4 + 3] = values[7] + 0.5;
                surfaceOcclusionBuffer[faceCount * 4 + i] = values[9] * 255 + 0.5;
                surfaceEmissionBuffer[faceCount * 4 + i] = 0;
                surfaceProfileBuffer[t + i * 2] = renderData.surfaceProfiles[faceIndex][0];
                surfaceProfileBuffer[t + i * 2 + 1] = renderData.surfaceProfiles[faceIndex][1];

                if (leafCode) writeLeafTint(c + i * 4, lx, lz, leafCode);
                else if (tinted) writeTint(c + i * 4, lx + corner[0], lz + corner[2], renderData.groundCode);
                else clearTint(c + i * 4);

                if (i === 0) b0 = values[8]; else if (i === 1) b1 = values[8]; else if (i === 2) b2 = values[8]; else b3 = values[8];

            }

            splitBuffer[faceCount] = b0 + b3 > b1 + b2 ? 1 : 0;

            faceCount++;

        }

    }

    return faceCount;

}


// Numer górnej ściany (+Y) w BLOCK_FACES.

const TOP_FACE = BLOCK_FACES.findIndex((face) => face.normal[1] === 1);


// Ściana pod wodą: światło nieba razy WATER_DEPTH_LIGHT do potęgi
// głębokości (ile bloków wody nad komórką przed ścianą).

const WATER_DEPTH_MAX = 40;

const DEPTH_SHADE = Array.from(
    { length: WATER_DEPTH_MAX + 1 },
    (_, depth) => Math.max(WATER_DEPTH_LIGHT_MIN, WATER_DEPTH_LIGHT ** depth)
);


function waterDepthShade(cell) {

    let depth = 0;

    let y = Math.floor(cell / P_LAYER) - 1;

    while (depth < WATER_DEPTH_MAX && y <= padTop && padLiquid[cell]) {

        depth++;
        y++;
        cell += P_LAYER;

    }

    return DEPTH_SHADE[depth];

}


// Komórki, z których bierzemy światło dla jednego rogu ściany.

const sampleCells = new Int32Array(4);


// Światło nieba cieniuje karta graficzna (słońce świeci z jednej
// strony). Światło lamp nie zależy od słońca, więc ściany cieniujemy
// sami: góra najjaśniejsza, spód najciemniejszy (świecący blok też,
// żeby nie wyglądał płasko).
// Kolejność ścian jak w FACE_NAMES: +X, -X, góra, dół, +Z, -Z.

const FACE_SHADE = [0.8, 0.8, 1, 0.65, 0.9, 0.9];

// Mnożnik 0.75 sprawia, że ściana tuż przy lampie jest mniej
// więcej tak jasna jak w dzień.

const LAMP_FACE_SHADE = FACE_SHADE.map(
    shade => shade * 0.75
);


// Dwa sposoby podziału ściany na trójkąty (rogi: 0 lewy górny,
// 1 prawy górny, 2 lewy dolny, 3 prawy dolny). Wybieramy ten,
// którego przekątna łączy jaśniejsze rogi - inaczej cień w rogu
// rozlewa się w brzydki pasek po skosie ściany.

const SPLIT_1_2 = BLOCK_FACES[0].indices;   // przekątna 1-2
const SPLIT_0_3 = [0, 2, 3, 0, 3, 1];       // przekątna 0-3

// ------------------------------------------------------------
// Bufory wielokrotnego użytku. Zamiast tworzyć nowe tablice dla
// każdego chunka, piszemy do tych samych (rosną w razie potrzeby),
// a na końcu kopiujemy tylko potrzebny kawałek.
// ------------------------------------------------------------

let faceCapacity = 0;

let positionBuffer = null;
let normalBuffer = null;
let uvBuffer = null;
let colorBuffer = null;
let atmosphereLightBuffer = null;
let surfaceOcclusionBuffer = null;
let surfaceEmissionBuffer = null;
let surfaceProfileBuffer = null;
let tintBuffer = null;
let plantMotionBuffer = null;

// ------------------------------------------------------------
// Kołysanie drzew (1.40.0, blocks/treeSway.js): wierzchołek pnia albo
// liści niesie w plantMotion.x wysokość nad ziemią (× giętkość gatunku).
// Ziemię pod kolumną i najwyższe liście w kolumnie liczymy raz na
// kolumnę chunka (dopiero gdy stoi w niej drzewo).
// ------------------------------------------------------------
let swayChunk = null;
let swayStamp = 0;
const swayColumnStamp = new Uint32Array(S * S);
const swayGroundY = new Int16Array(S * S);
const swayLeafY = new Int16Array(S * S);
const swayLeafTree = new Array(S * S).fill(null);

function swayColumn(lx, lz) {
    const column = lz * S + lx;
    if (swayColumnStamp[column] === swayStamp) return column;
    swayColumnStamp[column] = swayStamp;
    let leafY = -1, leafTree = null, ground = 0;
    for (let y = Math.min(swayChunk.maxY, H - 1); y >= 0; y--) {
        const id = swayChunk.getId(lx, y, lz);
        if (id === 0) continue;
        const data = blockRenderData[id];
        // Bloki drzewa (pień, liście) to nie ziemia.
        if (data && data.sway !== null) {
            if (leafY < 0 && data.leaves) { leafY = y; leafTree = data.swayTree; }
            continue;
        }
        if (isSolidId(id) && isOpaqueId(id)) { ground = y + 1; break; }
    }
    swayGroundY[column] = ground;
    swayLeafY[column] = leafY;
    swayLeafTree[column] = leafTree;
    return column;
}

// Ziemia pod blokiem drzewa w (lx, y, lz), od której liczy się wygięcie,
// albo -1: blok się nie kołysze (olbrzym, pień bez własnej korony nad
// sobą - np. ściana domu z pni).
function swayBase(renderData, lx, y, lz) {
    if (!(renderData.sway > 0) || swayChunk === null || lx < 0 || lz < 0 || lx >= S || lz >= S) return -1;
    const column = swayColumn(lx, lz);
    if (renderData.swayLog && !(swayLeafY[column] > y && swayLeafTree[column] === renderData.swayTree)) return -1;
    return swayGroundY[column];
}

const swayByte = (height, scale) => (height <= 0 ? 0 : Math.min(255, Math.round(height * scale)));
let splitBuffer = null;


function ensureCapacity(faces) {

    if (faces <= faceCapacity) {
        return;
    }


    const capacity = Math.max(faces, faceCapacity * 2, 2048);

    const grow = (old, Type, size) => {

        const buffer = new Type(size);

        if (old) {
            buffer.set(old);
        }

        return buffer;

    };


    positionBuffer = grow(positionBuffer, Float32Array, capacity * 12);
    normalBuffer = grow(normalBuffer, Float32Array, capacity * 12);
    uvBuffer = grow(uvBuffer, Float32Array, capacity * 8);
    colorBuffer = grow(colorBuffer, Uint8Array, capacity * 16);
    atmosphereLightBuffer = grow(atmosphereLightBuffer, Uint8Array, capacity * 16);
    surfaceOcclusionBuffer = grow(surfaceOcclusionBuffer, Uint8Array, capacity * 4);
    surfaceEmissionBuffer = grow(surfaceEmissionBuffer, Uint8Array, capacity * 4);
    surfaceProfileBuffer = grow(surfaceProfileBuffer, Uint8Array, capacity * 8);
    tintBuffer = grow(tintBuffer, Uint8Array, capacity * 16);
    plantMotionBuffer = grow(plantMotionBuffer, Uint8Array, capacity * 8);
    splitBuffer = grow(splitBuffer, Uint8Array, capacity);

    faceCapacity = capacity;

}

// ------------------------------------------------------------
// KOLOR TRAWY: chunk.tint (generator - teren realistyczny) to kolor
// w każdym rogu kolumny (17 x 17 rogów, r g b; GRASS_TINT_UNIT = 1).
// Ściany bloków z tint (trawa, mech, rośliny trawiaste) dostają go
// w atrybucie "tint" (r, g, b i siła zmiany pory; inne bloki -
// 0, 0, 0, 255: bez zmiany; siatka bez tego atrybutu też bez zmiany).
// ------------------------------------------------------------

let meshTint = null;

// SIEDLISKA: chunk.habitats (generator) - numer siedliska każdej kolumny
// (16 x 16, src/blocks/plantHabitats.js); bez siatki - wszędzie 0 (łąka).
// Od siedliska zależy wygląd trawy (PlantRegionalVariants.js).

let meshHabitats = null;

// PORY ROKU: czas gry (doby) z world.seasonDays - od niego zależy, który
// etap kwiatu widać (src/blocks/plantSeasons.js); null - bez pór roku
// (podglądy, testy): każdy blok wygląda jak jest.
let meshDays = null;

function habitatOfColumn(lx, lz) {
    return meshHabitats ? meshHabitats[lz * S + lx] : 0;
}

const TINT_SIDE = S + 1;

// Kolor klimatu z generatora: na sawannie (dużo czerwieni) i w mokrych
// tropikach (ciemna zieleń) trawy słabo reagują na zmianę pór.
// Podobnie w miejscach bez mrozu. Grupa kwitnienia w starszych bitach
// zostaje bez zmian. Wierzchołki bloków współdzielą wartości na szwach.
function localGroundCode(code, ix, iz) {
    if (!meshTint || !code) return code;
    const corner = iz * TINT_SIDE + ix;
    const cold = meshTint[TINT_COLD + corner] ?? 255;
    const red = meshTint[corner * 3], green = meshTint[corner * 3 + 1];
    const climate = Math.min(1, (232 - red) / 139, (green - 20) / 31);
    const strength = (code & 7) * (0.72 + 0.28 * cold / 255) * climate;
    return (code & ~7) + Math.max(1, Math.round(strength));
}

// Kolor rogu (ix, iz - 0..16) do tintBuffer[at].
function writeTint(at, ix, iz, code) {

    const n = (iz * TINT_SIDE + ix) * 3;

    tintBuffer[at] = meshTint[n];
    tintBuffer[at + 1] = meshTint[n + 1];
    tintBuffer[at + 2] = meshTint[n + 2];
    tintBuffer[at + 3] = localGroundCode(code, ix, iz);

}


// LIŚCIE (1.10.0): kolor z klimatu biomu (złagodzony kolor trawy) i kod
// liścia z poziomem śniegu - shader liczy z nich kolor pory roku
// (LeafSeasons.js). Za rogami koloru chunk.tint ma po bajcie chłodu
// każdego rogu (Biomes.tintGrid): w ciepłych stronach śnieg nie leży.
// Chunk bez koloru (plac testowy): liście bez zmiany, śnieg wszędzie.

const TINT_COLD = TINT_SIDE * TINT_SIDE * 3;
const LEAF_NEUTRAL = Math.round(GRASS_TINT_UNIT);

function writeLeafTint(at, ix, iz, code) {

    if (meshTint === null) {

        tintBuffer[at] = tintBuffer[at + 1] = tintBuffer[at + 2] = LEAF_NEUTRAL;
        tintBuffer[at + 3] = code + 6;

        return;

    }

    const corner = iz * TINT_SIDE + ix;
    const n = corner * 3;

    tintBuffer[at] = LEAF_TINT_BYTES[meshTint[n]];
    tintBuffer[at + 1] = LEAF_TINT_BYTES[meshTint[n + 1]];
    tintBuffer[at + 2] = LEAF_TINT_BYTES[meshTint[n + 2]];

    const cold = meshTint.length > TINT_COLD ? meshTint[TINT_COLD + corner] : 255;

    tintBuffer[at + 3] = code + ((cold * 3 + 127) / 255 | 0) * 2;

}


function clearTint(at, groundCode = 0) {

    tintBuffer[at] = 0;
    tintBuffer[at + 1] = 0;
    tintBuffer[at + 2] = 0;
    tintBuffer[at + 3] = groundCode ? 192 + groundCode : 255;

}


// Środek kolumny (rośliny, płaskie dekoracje): średnia czterech rogów.

const columnTint = new Uint8Array(3);

function tintOfColumn(lx, lz) {

    for (let k = 0; k < 3; k++) {

        const a = meshTint[(lz * TINT_SIDE + lx) * 3 + k];
        const b = meshTint[(lz * TINT_SIDE + lx + 1) * 3 + k];
        const c = meshTint[((lz + 1) * TINT_SIDE + lx) * 3 + k];
        const d = meshTint[((lz + 1) * TINT_SIDE + lx + 1) * 3 + k];

        columnTint[k] = (a + b + c + d + 2) >> 2;

    }

    return columnTint;

}

// Mokradła mocno chłodzą kolor podłoża. Na ciemniejszych, cieniowanych
// źdźbłach i paprociach zachowaj także jasny rysunek nerwów i końcówek.
// Płynnie wycofaj korektę przy neutralnym i suchym klimacie.
function plantTintOfColumn(lx, lz) {
    const tint = tintOfColumn(lx, lz);
    const wet = Math.min(1, (.85 - tint[0] / GRASS_TINT_UNIT) / .70);
    if (wet > 0) {
        for (let k = 0; k < 3; k++) tint[k] = Math.round(tint[k] + (GRASS_TINT_UNIT - tint[k]) * wet * .52);
    }
    return tint;
}

// ------------------------------------------------------------
// ROŚLINY: kilka pionowych płaszczyzn skrzyżowanych w środku bloku
// (2 albo 3 - plant.planes), każda z dwiema stronami. Obrót,
// przesunięcie i wysokość zależą od pozycji (kępki nie stoją w równym
// rzędzie). Światło - z komórki rośliny; dół ciemniejszy (głębia
// kępki). Normalna w górę: obie strony oświetlone jak wierzch bloku.
// ------------------------------------------------------------

const PLANT_BOTTOM_SHADE = 0.68;
const SHORT_GRASS_ID = getBlockId('short_grass');
const TALL_GRASS_ID = getBlockId('tall_grass');

function addPlants(plants, faceCount, baseX, baseZ, first = 0, end = plants.length, plantData = null) {

    for (let k = first; k < end; k += 4) {

        const lx = plants[k];
        const y = plants[k + 1];
        const lz = plants[k + 2];
        const id = plants[k + 3];
        const emission = getLightEmission(id) / MAX_LIGHT * 255;

        const { cross: plain, tint, surfaceProfiles, groundCode } = plantData ? plantData(id) : blockRenderData[id];
        const profile = surfaceProfiles[4];

        const wx = baseX + lx;
        const wz = baseZ + lz;

        // Trawa: obrazek zależny od siedliska (PlantRegionalVariants.js).
        const cross = plain.regional ? pickRegionalPlant(plain, habitatOfColumn(lx, lz), plantRandom(wx, y, wz, REGIONAL_SALT)) : plain;

        const plantTint = tint && meshTint ? plantTintOfColumn(lx, lz) : null;
        const code = localGroundCode(groundCode, lx, lz);


        // Światło komórki rośliny.

        const cell = padIndex(lx, y, lz);

        const red = padR[cell];
        const green = padG[cell];
        const blue = padB[cell];

        const strongest = Math.max(red, green, blue);

        const sky = BRIGHTNESS[padSky[cell] * LEVEL_STEPS];

        const lamp = BRIGHTNESS[Math.round(COLOR_LEVEL[strongest] * LEVEL_STEPS)] * 0.75;

        const lampR = strongest > 0 ? lamp * red / strongest : lamp;
        const lampG = strongest > 0 ? lamp * green / strongest : lamp;
        const lampB = strongest > 0 ? lamp * blue / strongest : lamp;

        const atmosphereSky = ATMOSPHERE_BRIGHTNESS[padSky[cell] * LEVEL_STEPS];
        const atmosphereLamp = ATMOSPHERE_BRIGHTNESS[Math.round(COLOR_LEVEL[strongest] * LEVEL_STEPS)] * 0.75;
        const atmosphereScale = lamp > 0 ? atmosphereLamp / lamp : 0;


        // Kształt kępki.

        const angle0 = plantRandom(wx, y, wz, 1) * Math.PI;
        const centerX = lx + 0.5 + (plantRandom(wx, y, wz, 2) - 0.5) * 0.3;
        const centerZ = lz + 0.5 + (plantRandom(wx, y, wz, 3) - 0.5) * 0.3;

        // Roślina z paczki (cross.sprite): płaszczyzna ma rozmiar
        // obrazka w atlasie (w blokach) - dokładnie 16 pikseli na blok.
        const sprite = cross.sprite;
        const halfWidth = sprite ? sprite.width / 2 : cross.width;
        const top = sprite ? y + sprite.height : y + cross.height * (0.85 + 0.3 * plantRandom(wx, y, wz, 4));

        const { uMin, uMax, vMin, vMax } = cross.uv;


        for (let plane = 0; plane < cross.planes; plane++) {

            const angle = angle0 + plane * Math.PI / cross.planes;

            const dx = Math.cos(angle) * halfWidth;
            const dz = Math.sin(angle) * halfWidth;

            // Dwie strony płaszczyzny: rogi lewy górny, prawy górny,
            // lewy dolny, prawy dolny (patrząc na daną stronę).

            for (let side = 0; side < 2; side++) {

                ensureCapacity(faceCount + 1);

                const s = side === 0 ? 1 : -1;

                const xs = [centerX - dx * s, centerX + dx * s];
                const zs = [centerZ - dz * s, centerZ + dz * s];
                const us = side === 0 ? [uMin, uMax] : [uMax, uMin];

                const p = faceCount * 12;
                const t = faceCount * 8;
                const c = faceCount * 16;

                for (let i = 0; i < 4; i++) {

                    const right = i & 1;
                    const bottom = i >> 1;

                    positionBuffer[p + i * 3] = xs[right];
                    positionBuffer[p + i * 3 + 1] = bottom ? y : top;
                    positionBuffer[p + i * 3 + 2] = zs[right];

                    normalBuffer[p + i * 3] = 0;
                    normalBuffer[p + i * 3 + 1] = 1;
                    normalBuffer[p + i * 3 + 2] = 0;

                    uvBuffer[t + i * 2] = us[right];
                    uvBuffer[t + i * 2 + 1] = bottom ? vMin : vMax;
                    plantMotionBuffer[t + i * 2] = bottom ? 0 : 255;
                    plantMotionBuffer[t + i * 2 + 1] = 0;

                    const shade = bottom ? PLANT_BOTTOM_SHADE : 1;

                    colorBuffer[c + i * 4] = lampR * shade * 255 + 0.5;
                    colorBuffer[c + i * 4 + 1] = lampG * shade * 255 + 0.5;
                    colorBuffer[c + i * 4 + 2] = lampB * shade * 255 + 0.5;
                    colorBuffer[c + i * 4 + 3] = sky * shade * 255 + 0.5;

                    atmosphereLightBuffer[c + i * 4] = lampR * atmosphereScale * shade * 255 + 0.5;
                    atmosphereLightBuffer[c + i * 4 + 1] = lampG * atmosphereScale * shade * 255 + 0.5;
                    atmosphereLightBuffer[c + i * 4 + 2] = lampB * atmosphereScale * shade * 255 + 0.5;
                    atmosphereLightBuffer[c + i * 4 + 3] = atmosphereSky * 255 + 0.5;
                    surfaceOcclusionBuffer[faceCount * 4 + i] = shade * 255 + 0.5;
                    surfaceEmissionBuffer[faceCount * 4 + i] = emission + 0.5;
                    surfaceProfileBuffer[t + i * 2] = profile[0];
                    surfaceProfileBuffer[t + i * 2 + 1] = profile[1];

                    if (plantTint) {
                        tintBuffer[c + i * 4] = plantTint[0];
                        tintBuffer[c + i * 4 + 1] = plantTint[1];
                        tintBuffer[c + i * 4 + 2] = plantTint[2];
                        tintBuffer[c + i * 4 + 3] = code;
                    }
                    else {
                        clearTint(c + i * 4, code);
                    }

                }

                splitBuffer[faceCount] = 0;

                faceCount++;

            }

        }

    }

    return faceCount;

}

// Dywan (barwinek - TuftGeometry.js carpet): z których stron (bity
// +x, +z, -x, -z) rośnie taki sam dywan albo dywan wyżej na ścianie
// (bity 0-3, łączenie), gdzie teren opada o blok - krótka zasłona po boku
// pełnego bloku pod dywanem (bity 4-7), a gdy niżej rośnie taki sam dywan -
// zasłona aż do niego (bity 8-11, dywany po schodkach).

const CARPET_STEPS = [[1, 1], [2, P], [4, -1], [8, -P]];

function carpetMask(cell, y, group) {

    let mask = 0;

    for (const [bit, step] of CARPET_STEPS) {

        const side = cell + step;

        if (padCarpet[side] === group) {
            mask |= bit;
        }
        else if (padOpaque[side]) {
            if (y + 1 <= padTop && padCarpet[side + P_LAYER] === group) {
                mask |= bit;
            }
        }
        else if (y - 1 >= padBottom && padOpaque[cell - P_LAYER] && !padOpaque[side - P_LAYER]) {
            mask |= padCarpet[side - P_LAYER] === group ? bit << 8 : bit << 4;
        }

    }

    return mask;

}

// Porost i huba (TuftGeometry.js coating, bracket): lite bloki obok -
// bity 1 +x, 2 +z, 4 -x, 8 -z, 16 dół, 32 góra.

function wallMask(cell) {

    return (padOpaque[cell + 1] ? 1 : 0) | (padOpaque[cell + P] ? 2 : 0) |
        (padOpaque[cell - 1] ? 4 : 0) | (padOpaque[cell - P] ? 8 : 0) |
        (padOpaque[cell - P_LAYER] ? 16 : 0) | (padOpaque[cell + P_LAYER] ? 32 : 0);

}

// Duża roślina (TuftGeometry.js reachClipper): lite bloki wokół komórki -
// bity 0-7 na tej samej wysokości (+x, +z, -x, -z, +x+z, -x+z, -x-z,
// +x-z), 8-15 piętro wyżej, 16 - blok nad rośliną.

const REACH_STEPS = [1, P, -1, -P, 1 + P, -1 + P, -1 - P, 1 - P];

function reachMask(cell, y) {

    let mask = 0;
    const above = y + 1 <= padTop;

    REACH_STEPS.forEach((step, bit) => {
        if (padOpaque[cell + step]) mask |= 1 << bit;
        if (above && padOpaque[cell + step + P_LAYER]) mask |= 1 << (bit + 8);
    });

    if (above && padOpaque[cell + P_LAYER]) mask |= 1 << 16;

    return mask;

}

// ------------------------------------------------------------
// Generated river plants share the existing plant material and chunk batch.
// Their cached templates carry actual surface normals and a linear albedo tint.
function addRiverPlants(plants, faceCount, baseX, baseZ, grassDetail = null, overrides = null, animationRanges = null, first = 0, end = plants.length, plantData = null) {
    const grass = grassDetail !== null;
    const grassUv = grass ? getAtlasUV(BUSHY_GRASS_TEXTURE) : null;
    for (let k = first; k < end; k += 4) {
        const lx = plants[k], y = plants[k + 1], lz = plants[k + 2];
        const event = overrides?.get(y * LAYER + lz * S + lx);
        // An active clip owns the original topology, even if its chunk crosses
        // a detail boundary. Never bind full-model vertices to simplified cards.
        const plain = grass ? { kind: 'grass', uv: grassUv }
            : (plantData && !event ? plantData(plants[k + 3]) : blockRenderData[plants[k + 3]]).riverPlant;
        const wx = baseX + lx, wz = baseZ + lz;
        // Trawa: model zależny od siedliska (PlantRegionalVariants.js).
        const data = plain.regional ? pickRegionalPlant(plain, habitatOfColumn(lx, lz), plantRandom(wx, y, wz, REGIONAL_SALT)) : plain;
        const transform = grass ? riverPlantTransform(wx, y, wz) : plantTransform(wx, y, wz, data.tuft, data.kind);
        const cell = padIndex(lx, y, lz);
        const mask = grass ? 0 : isKelp(data.kind) ? Number(!!padLiquid[cell - P_LAYER])
            : data.carpet ? carpetMask(cell, y, data.carpet)
                : data.tuft?.coating || data.tuft?.bracket ? wallMask(cell)
                    : data.tuft?.wide ? reachMask(cell, y) : 0;
        const faces = grass
            ? getBushyGrassFaces(plants[k + 3] === TALL_GRASS_ID, transform.variant, grassDetail)
            : getRiverPlantFaces(data.kind, transform.variant, data.waterlogged, data.tuft, mask);
        if (event) animationRanges.push({ event, start: faceCount, transform, mask, faces, kind: data.kind });
        // Trawa (kępiasta i modele trawy - PlantModelLevels.js: tint)
        // dostaje kolor klimatu jak zwykła trawa.
        const climate = (grass || data.tint) && meshTint ? plantTintOfColumn(lx, lz) : null;
        const { cos, sin } = transform;
        const centerX = lx + transform.x;
        const centerZ = lz + transform.z;
        const red = padR[cell], green = padG[cell], blue = padB[cell];
        const strongest = Math.max(red, green, blue);
        const sky = BRIGHTNESS[padSky[cell] * LEVEL_STEPS];
        const lamp = BRIGHTNESS[Math.round(COLOR_LEVEL[strongest] * LEVEL_STEPS)] * 0.75;
        const lampR = strongest > 0 ? lamp * red / strongest : lamp;
        const lampG = strongest > 0 ? lamp * green / strongest : lamp;
        const lampB = strongest > 0 ? lamp * blue / strongest : lamp;
        const atmosphereSky = ATMOSPHERE_BRIGHTNESS[padSky[cell] * LEVEL_STEPS];
        const atmosphereLamp = ATMOSPHERE_BRIGHTNESS[Math.round(COLOR_LEVEL[strongest] * LEVEL_STEPS)] * 0.75;
        const atmosphereScale = lamp > 0 ? atmosphereLamp / lamp : 0;
        // The ocean canopy gathers diffuse light from both sides of each
        // frond. Keep a depth gradient without the full opaque-floor loss.
        const depthShade = data.kind === 'milfoil' ? waterDepthShade(cell)
            : isMarine(data.kind) ? Math.sqrt(waterDepthShade(cell)) : 1;
        ensureCapacity(faceCount + faces.length);

        const template = getPlantMeshTemplate(faces, data.uv, transform, plantFaceUV);
        const code = localGroundCode(blockRenderData[plants[k + 3]].groundCode, lx, lz);
        lightPlantMeshTemplate(template, sky, lampR, lampG, lampB, atmosphereSky, atmosphereScale, depthShade, climate, code);
        const p = faceCount * 12, t = faceCount * 8, c = faceCount * 16, v = faceCount * 4;
        const positions = template.positions;
        for (let i = 0; i < positions.length; i += 3) {
            positionBuffer[p + i] = centerX + cos * positions[i] - sin * positions[i + 2];
            positionBuffer[p + i + 1] = y + positions[i + 1];
            positionBuffer[p + i + 2] = centerZ + sin * positions[i] + cos * positions[i + 2];
        }
        normalBuffer.set(template.normal, p);
        uvBuffer.set(template.uv, t);
        plantMotionBuffer.set(template.motion, t);
        colorBuffer.set(template.color, c);
        atmosphereLightBuffer.set(template.atmosphere, c);
        surfaceOcclusionBuffer.set(template.occlusion, v);
        surfaceEmissionBuffer.fill(0, v, v + template.count);
        surfaceProfileBuffer.set(template.profile, t);
        tintBuffer.set(template.tint, c);
        splitBuffer.fill(0, faceCount, faceCount + faces.length);
        faceCount += faces.length;
    }
    return faceCount;
}

// PŁASKIE DEKORACJE (model 'flat'): jeden obrazek tuż przy ścianie
// sąsiada, do którego blok przylega - opadłe liście leżą na ziemi,
// wieniec wisi na ścianie. Światło - z komórki dekoracji.
// ------------------------------------------------------------

// Jak daleko od ściany sąsiada (żeby nie migotała razem z nią).
const FLAT_GAP = 0.03;

// ------------------------------------------------------------
// NISKA PŁYTA (rośliny niskie, 1.19.0): wierzch na wysokości płyty
// i cztery boki. Bok bierze dolne wiersze rysunku (tyle, ile płyta ma
// pikseli wysokości) - tak są narysowane boki w paczce. Bok przy pełnym
// bloku albo przy płycie co najmniej tak wysokiej jest pomijany.
// Ta sama grupa geometrii co liście (prześwity w rysunku).
// ------------------------------------------------------------

const PLATE_FACES = [0, 1, 2, 4, 5];

function addPlate(id, lx, y, lz, faceCount) {

    const { plate, uv, surfaceProfiles, groundCode } = blockRenderData[id];
    const code = localGroundCode(groundCode, lx, lz);
    const emission = getLightEmission(id) / MAX_LIGHT * 255;
    const cell = padIndex(lx, y, lz);
    const own = PLATE_CODE + Math.round(plate * 16);

    const red = padR[cell], green = padG[cell], blue = padB[cell];
    const strongest = Math.max(red, green, blue);
    const sky = BRIGHTNESS[padSky[cell] * LEVEL_STEPS];
    const atmosphereSky = ATMOSPHERE_BRIGHTNESS[padSky[cell] * LEVEL_STEPS];

    for (const faceIndex of PLATE_FACES) {

        const face = BLOCK_FACES[faceIndex];
        const normal = face.normal;
        const axis = normal[0] !== 0 ? 0 : normal[1] !== 0 ? 1 : 2;

        if (axis !== 1) {
            const front = cell + FACE_FRONT[faceIndex];
            if (padOpaque[front] || padCarpet[front] >= own) continue;
        }

        const fullUv = uv[faceIndex][0];
        const profile = surfaceProfiles[faceIndex];
        const a1 = (axis + 1) % 3, a2 = (axis + 2) % 3;

        const lamp = BRIGHTNESS[Math.round(COLOR_LEVEL[strongest] * LEVEL_STEPS)] * LAMP_FACE_SHADE[faceIndex] * 255;
        const r = strongest > 0 ? lamp * red / strongest : lamp;
        const g = strongest > 0 ? lamp * green / strongest : lamp;
        const b = strongest > 0 ? lamp * blue / strongest : lamp;
        const atmosphereLamp = ATMOSPHERE_BRIGHTNESS[Math.round(COLOR_LEVEL[strongest] * LEVEL_STEPS)] * LAMP_FACE_SHADE[faceIndex] * 255;
        const atmosphereScale = lamp > 0 ? atmosphereLamp / lamp : 0;

        ensureCapacity(faceCount + 1);

        const p = faceCount * 12;
        const t = faceCount * 8;
        const c = faceCount * 16;

        for (let i = 0; i < 4; i++) {

            const corner = face.corners[i];
            const local = [corner[0], corner[1] ? plate : 0, corner[2]];

            positionBuffer[p + i * 3] = lx + local[0];
            positionBuffer[p + i * 3 + 1] = y + local[1];
            positionBuffer[p + i * 3 + 2] = lz + local[2];

            normalBuffer[p + i * 3] = normal[0];
            normalBuffer[p + i * 3 + 1] = normal[1];
            normalBuffer[p + i * 3 + 2] = normal[2];

            // UV: punkt płyty w pełnej ścianie komórki (dwuliniowo z rogów).
            let u = 0, v = 0;

            for (let j = 0; j < 4; j++) {
                const other = face.corners[j];
                const w = (other[a1] ? local[a1] : 1 - local[a1]) * (other[a2] ? local[a2] : 1 - local[a2]);
                u += w * fullUv[j * 2];
                v += w * fullUv[j * 2 + 1];
            }

            uvBuffer[t + i * 2] = u;
            uvBuffer[t + i * 2 + 1] = v;
            plantMotionBuffer[t + i * 2] = 0;
            plantMotionBuffer[t + i * 2 + 1] = 0;

            colorBuffer[c + i * 4] = r + 0.5;
            colorBuffer[c + i * 4 + 1] = g + 0.5;
            colorBuffer[c + i * 4 + 2] = b + 0.5;
            colorBuffer[c + i * 4 + 3] = sky * 255 + 0.5;

            atmosphereLightBuffer[c + i * 4] = r * atmosphereScale + 0.5;
            atmosphereLightBuffer[c + i * 4 + 1] = g * atmosphereScale + 0.5;
            atmosphereLightBuffer[c + i * 4 + 2] = b * atmosphereScale + 0.5;
            atmosphereLightBuffer[c + i * 4 + 3] = atmosphereSky * 255 + 0.5;
            surfaceOcclusionBuffer[faceCount * 4 + i] = 255;
            surfaceEmissionBuffer[faceCount * 4 + i] = emission + 0.5;
            surfaceProfileBuffer[t + i * 2] = profile[0];
            surfaceProfileBuffer[t + i * 2 + 1] = profile[1];

            clearTint(c + i * 4, code);

        }

        splitBuffer[faceCount] = 0;

        faceCount++;

    }

    return faceCount;

}

function addFlats(flats, faceCount, baseX, baseZ, first = 0, end = flats.length) {

    for (let k = first; k < end; k += 4) {

        const lx = flats[k];
        const y = flats[k + 1];
        const lz = flats[k + 2];

        const id = flats[k + 3];

        if (blockRenderData[id].plate) {
            faceCount = addPlate(id, lx, y, lz, faceCount);
            continue;
        }

        const { flat, uv, rotate, tint, surfaceProfiles, worldTextureVariants, leafCode } = blockRenderData[id];
        const emission = getLightEmission(id) / MAX_LIGHT * 255;

        const flatTint = tint && meshTint ? tintOfColumn(lx, lz) : null;
        const code = localGroundCode(blockRenderData[id].groundCode, lx, lz);

        const faceIndex = flat.face;
        const profile = surfaceProfiles[faceIndex];

        const face = BLOCK_FACES[faceIndex];

        const rotation = rotate[faceIndex] ? getRotationAt(baseX + lx, y, baseZ + lz) : 0;

        const variantUV = worldTextureVariants?.[mossCarpetVariant(baseX + lx, y, baseZ + lz)] ?? uv;
        const faceUv = variantUV[faceIndex][rotation];


        const cell = padIndex(lx, y, lz);

        const red = padR[cell];
        const green = padG[cell];
        const blue = padB[cell];

        const strongest = Math.max(red, green, blue);

        const sky = BRIGHTNESS[padSky[cell] * LEVEL_STEPS];

        const lamp = BRIGHTNESS[Math.round(COLOR_LEVEL[strongest] * LEVEL_STEPS)] * LAMP_FACE_SHADE[faceIndex] * 255;

        const r = strongest > 0 ? lamp * red / strongest : lamp;
        const g = strongest > 0 ? lamp * green / strongest : lamp;
        const b = strongest > 0 ? lamp * blue / strongest : lamp;

        const atmosphereSky = ATMOSPHERE_BRIGHTNESS[padSky[cell] * LEVEL_STEPS];
        const atmosphereLamp = ATMOSPHERE_BRIGHTNESS[Math.round(COLOR_LEVEL[strongest] * LEVEL_STEPS)] * LAMP_FACE_SHADE[faceIndex] * 255;
        const atmosphereScale = lamp > 0 ? atmosphereLamp / lamp : 0;


        ensureCapacity(faceCount + 1);

        const p = faceCount * 12;
        const t = faceCount * 8;
        const c = faceCount * 16;

        for (let i = 0; i < 4; i++) {

            const corner = face.corners[i];

            // Ściana sześcianu przesunięta pod samą ścianę sąsiada.

            const position = [lx + corner[0], y + corner[1], lz + corner[2]];

            position[flat.axis] = [lx, y, lz][flat.axis] + (flat.far ? 1 - FLAT_GAP : FLAT_GAP);

            positionBuffer[p + i * 3] = position[0];
            positionBuffer[p + i * 3 + 1] = position[1];
            positionBuffer[p + i * 3 + 2] = position[2];

            normalBuffer[p + i * 3] = face.normal[0];
            normalBuffer[p + i * 3 + 1] = face.normal[1];
            normalBuffer[p + i * 3 + 2] = face.normal[2];

            uvBuffer[t + i * 2] = faceUv[i * 2];
            uvBuffer[t + i * 2 + 1] = faceUv[i * 2 + 1];
            plantMotionBuffer[t + i * 2] = 0;
            plantMotionBuffer[t + i * 2 + 1] = 0;

            colorBuffer[c + i * 4] = r + 0.5;
            colorBuffer[c + i * 4 + 1] = g + 0.5;
            colorBuffer[c + i * 4 + 2] = b + 0.5;
            colorBuffer[c + i * 4 + 3] = sky * 255 + 0.5;

            atmosphereLightBuffer[c + i * 4] = r * atmosphereScale + 0.5;
            atmosphereLightBuffer[c + i * 4 + 1] = g * atmosphereScale + 0.5;
            atmosphereLightBuffer[c + i * 4 + 2] = b * atmosphereScale + 0.5;
            atmosphereLightBuffer[c + i * 4 + 3] = atmosphereSky * 255 + 0.5;
            surfaceOcclusionBuffer[faceCount * 4 + i] = 255;
            surfaceEmissionBuffer[faceCount * 4 + i] = emission + 0.5;
            surfaceProfileBuffer[t + i * 2] = profile[0];
            surfaceProfileBuffer[t + i * 2 + 1] = profile[1];

            if (leafCode) {
                writeLeafTint(c + i * 4, lx, lz, leafCode);
            }
            else if (flatTint) {
                tintBuffer[c + i * 4] = flatTint[0];
                tintBuffer[c + i * 4 + 1] = flatTint[1];
                tintBuffer[c + i * 4 + 2] = flatTint[2];
                tintBuffer[c + i * 4 + 3] = code;
            }
            else {
                clearTint(c + i * 4, code);
            }

        }

        splitBuffer[faceCount] = 0;

        faceCount++;

    }

    return faceCount;

}

// ------------------------------------------------------------
// LIŚCIE: ściana między dwoma blokami liści jest potrzebna, bo przez
// prześwity w liściach widać głąb korony. Ale tylko przy wierzchu
// korony - przez dwie warstwy prześwitów prawie nic już nie widać,
// więc ścianę głębiej w środku (za sąsiednimi liśćmi w tę stronę jest
// jeszcze blok liści albo pełny blok) pomijamy. Poza kopią okolicy
// chunka (krawędź) - rysujemy.
// ------------------------------------------------------------

function deepInLeaves(block, lx, y, lz, faceIndex) {

    const [nx, ny, nz] = BLOCK_FACES[faceIndex].normal;

    const x = lx + nx * 2;
    const yy = y + ny * 2;
    const z = lz + nz * 2;

    if (x < -1 || x > S || z < -1 || z > S || yy < padBottom || yy > padTop) {
        return false;
    }

    return padShade[block + FACE_FRONT[faceIndex] * 2] === 1;

}

// ------------------------------------------------------------
// ŚCIANY JEDNEGO BLOKU (sześcian, liście albo woda). Zwraca nową
// liczbę ścian w buforach.
// ------------------------------------------------------------

// Nurt rzeki budowanego chunka (chunk.flow) - do ścian wody.

let meshFlow = null;

// UV ściany wody: środek kafelka wody przesunięty o nurt (shader wody
// odczytuje z tego kierunek i siłę nurtu - BlockRenderData.js). Woda bez
// nurtu - sam środek kafelka.

const flowUv = new Float32Array(8);
const waterCorners = new Float64Array(4); // (0,0), (1,0), (0,1), (1,1)
const waterNormals = new Float64Array(12);
let waterSlopeX = 0, waterSlopeZ = 0;

function paddedWaterHeight(cell) {
    const height = padWaterHeight[cell];
    return height && (padLiquid[cell + P_LAYER] === WATER_SOURCE_ID || padOpaque[cell + P_LAYER])
        ? 1 : height / 128;
}

// Measure only the continuous water below this surface, including flowing
// levels and waterlogged plants. All faces sharing the vertex average the
// same four wet columns, in the same order, even across a chunk boundary.
function waterCornerDepthByte(corner, height) {
    let total = 0, count = 0;
    for (let i = 0; i < 4; i++) {
        let cell = corner - (i & 1) - (i >> 1) * P;
        if (padLiquid[cell] !== WATER_SOURCE_ID) continue;
        let depth = height;
        while (depth < WATER_PROFILE_DEPTH && padLiquid[cell - P_LAYER] === WATER_SOURCE_ID) {
            depth++;
            cell -= P_LAYER;
        }
        total += Math.min(WATER_PROFILE_DEPTH, depth);
        count++;
    }
    return count ? Math.round(total * 255 / (count * WATER_PROFILE_DEPTH)) : 0;
}

function prepareWaterSurface(block) {
    const center = paddedWaterHeight(block);
    if (center === 1) {
        waterCorners.fill(1);
    } else {
        const west = paddedWaterHeight(block - 1), east = paddedWaterHeight(block + 1);
        const north = paddedWaterHeight(block - P), south = paddedWaterHeight(block + P);
        waterCorners[0] = getWaterCornerHeight(paddedWaterHeight(block - P - 1), north, west, center);
        waterCorners[1] = getWaterCornerHeight(north, paddedWaterHeight(block - P + 1), center, east);
        waterCorners[2] = getWaterCornerHeight(west, center, paddedWaterHeight(block + P - 1), south);
        waterCorners[3] = getWaterCornerHeight(center, east, south, paddedWaterHeight(block + P + 1));
    }

    // Area-weighted normals of the fixed two triangles. Their shared vertices
    // average both planes; flat source water retains exactly (0,1,0).
    const ax = waterCorners[0] - waterCorners[1], az = waterCorners[0] - waterCorners[2];
    const bx = waterCorners[2] - waterCorners[3], bz = waterCorners[1] - waterCorners[3];
    waterSlopeX = ax + bx;
    waterSlopeZ = az + bz;
    const slopeLength = Math.hypot(waterSlopeX, waterSlopeZ);
    if (slopeLength > 0) {
        waterSlopeX *= 32 / (127 * slopeLength);
        waterSlopeZ *= 32 / (127 * slopeLength);
    }
    if (ax === 0 && az === 0 && bx === 0 && bz === 0) {
        waterNormals.fill(0);
        waterNormals[1] = waterNormals[4] = waterNormals[7] = waterNormals[10] = 1;
        return;
    }
    for (let i = 0; i < 4; i++) {
        const nx = i === 0 ? ax : i === 3 ? bx : (ax + bx) * 0.5;
        const nz = i === 0 ? az : i === 3 ? bz : (az + bz) * 0.5;
        const length = Math.sqrt(nx * nx + nz * nz + 1);
        waterNormals[i * 3] = nx / length;
        waterNormals[i * 3 + 1] = 1 / length;
        waterNormals[i * 3 + 2] = nz / length;
    }
}

// Tylko spadająca woda ma surową wysokość 128/128. Sąsiedztwo
// odczytujemy z tej samej kopii co przy łączeniu ścian między chunkami.
// Maska otwartych boków pozwala zawinąć smugi na właściwą krawędź
// tafli także w strumieniu postawionym przez gracza (bez mapy nurtu).
function waterfallRim(block) {
    let mask = 0;
    if (!padOpaque[block - 1] && !padLiquid[block - 1]) mask |= 1;
    if (!padOpaque[block + 1] && !padLiquid[block + 1]) mask |= 2;
    if (!padOpaque[block - P] && !padLiquid[block - P]) mask |= 4;
    if (!padOpaque[block + P] && !padLiquid[block + P]) mask |= 8;
    return mask;
}

// Bok spadającej wody: w UV zamiast nurtu - spadek (u: 1/16 na blok)
// i znacznik (v poza kafelkiem). Spadek 0 to blok na samym progu.
function fallingWaterUv(uv, fall) {

    const uMin = Math.min(uv[0], uv[2], uv[4], uv[6]);
    const uMax = Math.max(uv[0], uv[2], uv[4], uv[6]);
    const vMin = Math.min(uv[1], uv[3], uv[5], uv[7]);
    const vMax = Math.max(uv[1], uv[3], uv[5], uv[7]);

    const u = uMin + (0.5 + WATER_FLOW_UV * fall / WATER_FALL_MAX) * (uMax - uMin);
    const v = vMin + (0.5 + WATER_FLOW_UV * WATER_FALL_MARK) * (vMax - vMin);

    for (let i = 0; i < 4; i++) {
        flowUv[i * 2] = u;
        flowUv[i * 2 + 1] = v;
    }

    return flowUv;

}

function waterUv(uv, lx, y, lz, sloped) {

    const uMin = Math.min(uv[0], uv[2], uv[4], uv[6]);
    const uMax = Math.max(uv[0], uv[2], uv[4], uv[6]);
    const vMin = Math.min(uv[1], uv[3], uv[5], uv[7]);
    const vMax = Math.max(uv[1], uv[3], uv[5], uv[7]);

    let fx = 0;
    let fz = 0;

    // Basen zbudowany nad rzeką albo jaskinia pod nią nie dziedziczy nurtu.
    const column = lz * S + lx, bounds = meshFlow?.bounds;
    if (meshFlow && (!bounds || (bounds[column] && y >= bounds[column] - 1 && y < bounds[S * S + column]))) {
        fx = meshFlow.flow[column * 2] / 127;
        fz = meshFlow.flow[column * 2 + 1] / 127;
    }

    // Generated river currents keep their direction and speed. New streams
    // outside rivers derive a downhill current from this cell's surface.
    if (sloped && fx === 0 && fz === 0) {
        fx = waterSlopeX;
        fz = waterSlopeZ;
    }

    const u = uMin + (0.5 + WATER_FLOW_UV * fx) * (uMax - uMin);
    const v = vMin + (0.5 + WATER_FLOW_UV * fz) * (vMax - vMin);

    for (let i = 0; i < 4; i++) {
        flowUv[i * 2] = u;
        flowUv[i * 2 + 1] = v;
    }

    return flowUv;

}


// Światło jednego rogu ściany sześcianu (ściana faceIndex bloku block,
// róg i; front - komórka przed ścianą). Wspólne dla zwykłych ścian
// i liści z części (addLeafParts). Wynik w CORNER (bez kopiowania).

const CORNER = { r: 0, g: 0, b: 0, a: 0, atmosphereR: 0, atmosphereG: 0, atmosphereB: 0, atmosphereA: 0, brightness: 1, occlusion: 1 };

function cornerLight(block, faceIndex, i, front, depthShade) {

    let r = FACE_SHADE[faceIndex] * 255;
    let g = r;
    let b = r;
    let a = 255;

    // Atmosfera zawsze próbuje rzeczywiste światło otoczenia,
    // również dla emisyjnych powierzchni.
    let atmosphereR = r;
    let atmosphereG = g;
    let atmosphereB = b;
    let atmosphereA = a;

    let brightness = 1;
    let occlusion = 1;


    {

        const s = faceIndex * 12 + i * 3;

        const side1 = block + CORNER_SAMPLES[s];
        const side2 = block + CORNER_SAMPLES[s + 1];
        const diagonal = block + CORNER_SAMPLES[s + 2];


        // Światło bierzemy z komórek bez bloku.
        // Gdy oba boki są zajęte, komórka po skosie
        // jest od ściany odcięta - nie liczy się.
        // Cień w kącie rzucają też liście (padShade).

        let count = 0;

        sampleCells[count++] = front;

        const shadeCount =
            padShade[side1] && padShade[side2]
                ? 3
                : padShade[side1] + padShade[side2] + padShade[diagonal];


        if (!(padOpaque[side1] && padOpaque[side2]) && !padOpaque[diagonal]) {
            sampleCells[count++] = diagonal;
        }

        if (!padOpaque[side1]) sampleCells[count++] = side1;
        if (!padOpaque[side2]) sampleCells[count++] = side2;


        // Średnia: poziom nieba, poziom lamp (z najmocniejszego
        // kanału) i suma kanałów - z niej bierzemy kolor.

        let sky = 0;
        let lampLevel = 0;
        let red = 0;
        let green = 0;
        let blue = 0;

        for (let n = 0; n < count; n++) {

            const cell = sampleCells[n];

            const cr = padR[cell];
            const cg = padG[cell];
            const cb = padB[cell];

            sky += padSky[cell];

            red += cr;
            green += cg;
            blue += cb;

            lampLevel += COLOR_LEVEL[cr > cg ? (cr > cb ? cr : cb) : (cg > cb ? cg : cb)];

        }


        const skyBrightness =
            BRIGHTNESS[Math.round(sky * LEVEL_STEPS / count)];

        const lampBrightness =
            BRIGHTNESS[Math.round(lampLevel * LEVEL_STEPS / count)];

        const shade = SHADE[shadeCount];
        occlusion = shade;

        const skyValue = skyBrightness * shade;

        const lampValue =
            lampBrightness * shade * LAMP_FACE_SHADE[faceIndex] * 255;


        // Kolor lamp: proporcje kanałów (najmocniejszy = 1).

        const strongest = Math.max(red, green, blue);

        if (strongest > 0) {

            r = lampValue * red / strongest;
            g = lampValue * green / strongest;
            b = lampValue * blue / strongest;

        }
        else {

            r = g = b = lampValue;

        }

        a = skyValue * depthShade * 255;

        const atmosphereLampValue =
            ATMOSPHERE_BRIGHTNESS[Math.round(lampLevel * LEVEL_STEPS / count)] * shade * LAMP_FACE_SHADE[faceIndex] * 255;
        const atmosphereScale = lampValue > 0 ? atmosphereLampValue / lampValue : 0;
        atmosphereR = r * atmosphereScale;
        atmosphereG = g * atmosphereScale;
        atmosphereB = b * atmosphereScale;
        atmosphereA = ATMOSPHERE_BRIGHTNESS[Math.round(sky * LEVEL_STEPS / count)] * depthShade * 255;

        brightness = Math.max(skyValue, lampValue / 255);

    }

    CORNER.r = r; CORNER.g = g; CORNER.b = b; CORNER.a = a;
    CORNER.atmosphereR = atmosphereR; CORNER.atmosphereG = atmosphereG;
    CORNER.atmosphereB = atmosphereB; CORNER.atmosphereA = atmosphereA;
    CORNER.brightness = brightness; CORNER.occlusion = occlusion;

    return CORNER;

}


// ------------------------------------------------------------
// WYROBY STOLARSKIE (0.90.0): pudełka z ShapeBoxes.js z teksturą desek.
// UV jak na pełnej ścianie sześcianu (te same rogi, część kafelka), więc
// słoje biegną tak samo jak na deskach. Ściana na brzegu komórki - jak
// ściana sześcianu (znika przy zasłaniającym sąsiedzie, światło i cienie
// w rogach z komórki przed nią), ściana w środku - światło własnej komórki.
// ------------------------------------------------------------

const SHAPE_SIDES = ['north', 'east', 'south', 'west'];
const SHAPE_STEP = [-P, 1, P, -1];

function fenceMask(block) {

    let mask = 0;

    for (let side = 0; side < 4; side++) {
        const code = padConnect[block + SHAPE_STEP[side]];
        const name = SHAPE_SIDES[side];
        if (code === 1 || code === 4 || (code === 2 && (side === 1 || side === 3)) || (code === 3 && (side === 0 || side === 2))) {
            mask |= SIDE_BITS[name];
        }
    }

    return mask;

}

function addShape(id, renderData, lx, y, lz, faceCount, baseX, baseZ, world) {

    const block = padIndex(lx, y, lz);
    const info = renderData.shape;
    const mask = info.kind === 'fence' ? fenceMask(block) : shapeVariant(info.kind, baseX + lx, y, baseZ + lz, world);
    const boxes = shapeBoxes(id, 'render', mask);

    if (!boxes) return faceCount;

    const groundCode = localGroundCode(renderData.groundCode, lx, lz);
    const emission = getLightEmission(id) / MAX_LIGHT * 255;
    // side - o ile obrazek wystaje w bok poza komórkę (z każdej strony).
    const sprite = info.sprite ? { width: info.sprite.width, height: info.sprite.height, side: (info.sprite.width - 1) / 2 } : null;

    for (const box of boxes) {

        for (let faceIndex = 0; faceIndex < BLOCK_FACES.length; faceIndex++) {

            const face = BLOCK_FACES[faceIndex];
            const normal = face.normal;
            const axis = normal[0] !== 0 ? 0 : normal[1] !== 0 ? 1 : 2;
            const positive = normal[axis] > 0;
            const plane = positive ? box[axis + 3] : box[axis];
            const edge = positive ? plane >= 1 : plane <= 0;

            // Na brzegu komórki - jak ściana sześcianu.
            const front = edge ? block + FACE_FRONT[faceIndex] : block;

            if (edge && padOpaque[front]) continue;

            // Wierzch może być obrócony (stół krawiecki - miarka z przodu).
            const fullUv = (box[6] ? renderData.shapeUv[box[6] - 1] : renderData.uv)[faceIndex][normal[1] > 0 ? info.topTurn ?? 0 : 0];

            ensureCapacity(faceCount + 1);

            const p = faceCount * 12;
            const t = faceCount * 8;
            const c = faceCount * 16;
            const a1 = (axis + 1) % 3, a2 = (axis + 2) % 3;

            let brightness0 = 0, brightness1 = 0, brightness2 = 0, brightness3 = 0;

            for (let i = 0; i < 4; i++) {

                const corner = face.corners[i];
                const local = [0, 0, 0];

                for (let k = 0; k < 3; k++) local[k] = corner[k] ? box[k + 3] : box[k];

                positionBuffer[p + i * 3] = lx + local[0];
                positionBuffer[p + i * 3 + 1] = y + local[1];
                positionBuffer[p + i * 3 + 2] = lz + local[2];

                normalBuffer[p + i * 3] = normal[0];
                normalBuffer[p + i * 3 + 1] = normal[1];
                normalBuffer[p + i * 3 + 2] = normal[2];

                // UV: punkt ściany pudełka w pełnej ścianie (dwuliniowo
                // z jej czterech rogów). Obrazek większy niż blok
                // (info.sprite, wigwam - 1.31.0): pudełka sięgają poza
                // komórkę, a obrazek rozciąga się na całą ich szerokość
                // i wysokość.
                let u = 0, v = 0;
                const at = sprite ? [(local[0] + sprite.side) / sprite.width, local[1] / sprite.height, (local[2] + sprite.side) / sprite.width] : local;

                for (let j = 0; j < 4; j++) {
                    const other = face.corners[j];
                    const w = (other[a1] ? at[a1] : 1 - at[a1]) * (other[a2] ? at[a2] : 1 - at[a2]);
                    u += w * fullUv[j * 2];
                    v += w * fullUv[j * 2 + 1];
                }

                uvBuffer[t + i * 2] = u;
                uvBuffer[t + i * 2 + 1] = v;
                plantMotionBuffer[t + i * 2] = 0;
                plantMotionBuffer[t + i * 2 + 1] = 0;

                let r, g, b, al, ar, ag, ab, aa, brightness, occlusion;

                if (edge) {
                    const light = cornerLight(block, faceIndex, i, front, 1);
                    r = light.r; g = light.g; b = light.b; al = light.a;
                    ar = light.atmosphereR; ag = light.atmosphereG; ab = light.atmosphereB; aa = light.atmosphereA;
                    brightness = light.brightness; occlusion = light.occlusion;
                }
                else {
                    const red = padR[block], green = padG[block], blue = padB[block];
                    const strongest = Math.max(red, green, blue);
                    const sky = BRIGHTNESS[padSky[block] * LEVEL_STEPS];
                    const lamp = BRIGHTNESS[Math.round(COLOR_LEVEL[strongest] * LEVEL_STEPS)] * LAMP_FACE_SHADE[faceIndex] * 255;
                    r = strongest > 0 ? lamp * red / strongest : lamp;
                    g = strongest > 0 ? lamp * green / strongest : lamp;
                    b = strongest > 0 ? lamp * blue / strongest : lamp;
                    al = sky * 255;
                    const atmosphereLamp = ATMOSPHERE_BRIGHTNESS[Math.round(COLOR_LEVEL[strongest] * LEVEL_STEPS)] * LAMP_FACE_SHADE[faceIndex] * 255;
                    const scale = lamp > 0 ? atmosphereLamp / lamp : 0;
                    ar = r * scale; ag = g * scale; ab = b * scale;
                    aa = ATMOSPHERE_BRIGHTNESS[padSky[block] * LEVEL_STEPS] * 255;
                    brightness = Math.max(sky, lamp / 255);
                    occlusion = 1;
                }

                colorBuffer[c + i * 4] = r + 0.5;
                colorBuffer[c + i * 4 + 1] = g + 0.5;
                colorBuffer[c + i * 4 + 2] = b + 0.5;
                colorBuffer[c + i * 4 + 3] = al + 0.5;

                atmosphereLightBuffer[c + i * 4] = ar + 0.5;
                atmosphereLightBuffer[c + i * 4 + 1] = ag + 0.5;
                atmosphereLightBuffer[c + i * 4 + 2] = ab + 0.5;
                atmosphereLightBuffer[c + i * 4 + 3] = aa + 0.5;
                surfaceOcclusionBuffer[faceCount * 4 + i] = occlusion * 255 + 0.5;
                surfaceEmissionBuffer[faceCount * 4 + i] = emission + 0.5;
                surfaceProfileBuffer[t + i * 2] = renderData.surfaceProfiles[faceIndex][0];
                surfaceProfileBuffer[t + i * 2 + 1] = renderData.surfaceProfiles[faceIndex][1];
                clearTint(c + i * 4, groundCode);

                if (i === 0) brightness0 = brightness;
                else if (i === 1) brightness1 = brightness;
                else if (i === 2) brightness2 = brightness;
                else brightness3 = brightness;

            }

            splitBuffer[faceCount] = brightness0 + brightness3 > brightness1 + brightness2 ? 1 : 0;

            faceCount++;

        }

    }

    return faceCount;

}

function addCubeFaces(id, renderData, lx, y, lz, faceCount, baseX, baseZ, textureVariant = 0, surf = null) {

    const block = padIndex(lx, y, lz);

    const leaves = renderData.leaves;
    const surfaceUV = renderData.worldTextureVariants?.[textureVariant] ?? renderData.uv;
    // Pień z arkuszem kory: każdy bok dostaje własny kafelek (BarkSheets.js).
    // (Sosna: blok z przejściem kory - textureVariant > 0 - zostaje przy
    // swoim obrazku przejścia.)
    const bark = textureVariant === 0 ? renderData.bark ?? null : null;

    // W klasycznym modelu świecący blok jest jasny cały, bez cieni.
    // Atmosfera otrzymuje osobną emisję, niezależną od światła otoczenia.

    const emission = getLightEmission(id) / MAX_LIGHT * 255;
    const glowing = emission > 0;

    const liquid = getLiquidKindId(id);
    const water = liquid === WATER_SOURCE_ID;

    const tinted = renderData.tint && meshTint !== null;

    const cubeSwayBase = renderData.sway === null ? -1 : swayBase(renderData, lx, y, lz);
    // Spód bocznego konaru pod własną koroną ma korę. Nie pokazuj
    // przekroju ściętego drewna na każdym stopniu żywej gałęzi.
    const limb = bark && renderData.swayLog && cubeSwayBase >= 0 && y >= cubeSwayBase + 2
        && (padOpaque[block - 1] || padOpaque[block + 1] || padOpaque[block - P] || padOpaque[block + P]);

    // Górny blok wody (nad nim nie ma wody ani pełnego bloku) jest
    // trochę niższy - jego górne rogi są na wysokości WATER_SURFACE.

    const above = block + FACE_FRONT[TOP_FACE];

    const topHeight =
        liquid && padLiquid[above] !== liquid && !padOpaque[above]
            ? WATER_SURFACE
            : 1;

    if (water) prepareWaterSurface(block);

    // Pierwszy blok pod progiem ma spadek 1. Bez tego dodatkowego
    // sprawdzenia źródło lub poziomy strumień nad nim wygląda jak basen.
    const fall = water ? waterFallDistance(id) : 0;
    const rim = water && !fall && padWaterHeight[block - P_LAYER] === 128
        ? waterfallRim(block) : 0;


    for (
        let faceIndex = 0;
        faceIndex < BLOCK_FACES.length;
        faceIndex++
    ) {

        // Komórka przed ścianą. Jeśli zajmuje ją
        // zasłaniający blok, ściany nie widać.

        const front = block + FACE_FRONT[faceIndex];

        if (padOpaque[front]) {
            continue;
        }

        // Liście przy liściach - tylko przy wierzchu korony
        // (szybkie liście - wcale).

        if (leaves && padShade[front] && (fastLeaves || deepInLeaves(block, lx, y, lz, faceIndex))) {
            continue;
        }

        // Woda przy wodzie - bez ściany między nimi.

        if (liquid && padLiquid[front] === liquid) {
            continue;
        }


        const face = BLOCK_FACES[faceIndex];

        const rotation =
            renderData.rotate[faceIndex]
                ? getRotationAt(baseX + lx, y, baseZ + lz)
                : renderData.turn[faceIndex];

        // Nie zastępuj wierzchu trawy z kwiatami i innymi dodatkami.
        const patterns = renderData.patterns && !(textureVariant && faceIndex === TOP_FACE)
            ? renderData.patterns[faceIndex] : null;
        const uv = liquid
            ? ((fall || rim) && face.normal[1] === 0
                ? fallingWaterUv(surfaceUV[faceIndex][rotation], fall)
                : waterUv(surfaceUV[faceIndex][rotation], lx, y, lz, water))
            : bark !== null && (renderData.barkFaces[faceIndex] || (limb && face.normal[1] < 0))
                ? bark.uv[barkTile(bark.lookup, baseX + lx, y, baseZ + lz, faceIndex)][rotation]
                : patterns
                    ? patterns[surfacePattern(baseX + lx, y, baseZ + lz, faceIndex)][rotation]
                    : surfaceUV[faceIndex][rotation];

        // Ściana pod wodą (np. dno morza) ciemnieje z głębokością.

        const depthShade = !liquid && padLiquid[front] ? waterDepthShade(front) : 1;


        ensureCapacity(faceCount + 1);


        // 4 rogi ściany.

        const p = faceCount * 12;
        const t = faceCount * 8;
        const c = faceCount * 16;

        let brightness0 = 0;
        let brightness1 = 0;
        let brightness2 = 0;
        let brightness3 = 0;


        for (let i = 0; i < 4; i++) {

            const corner = face.corners[i];
            const waterCorner = corner[2] * 2 + corner[0];
            const height = water ? waterCorners[waterCorner] : topHeight;

            positionBuffer[p + i * 3] = lx + corner[0];
            positionBuffer[p + i * 3 + 1] = y + (corner[1] === 1 ? height : 0);
            positionBuffer[p + i * 3 + 2] = lz + corner[2];

            normalBuffer[p + i * 3] = water && faceIndex === TOP_FACE ? waterNormals[waterCorner * 3] : face.normal[0];
            normalBuffer[p + i * 3 + 1] = water && faceIndex === TOP_FACE ? waterNormals[waterCorner * 3 + 1] : face.normal[1];
            normalBuffer[p + i * 3 + 2] = water && faceIndex === TOP_FACE ? waterNormals[waterCorner * 3 + 2] : face.normal[2];

            uvBuffer[t + i * 2] = uv[i * 2];
            uvBuffer[t + i * 2 + 1] = uv[i * 2 + 1];
            // Water reuses the otherwise idle plant bytes: x = wave weight,
            // y = top (255), bottom (0), side (128). Side upper edges receive
            // the same wave as the top; integer-height waterfall joins do not.
            // (Pień i liście drzewa - 1.40.0 - niosą tu wysokość do kołysania.)
            plantMotionBuffer[t + i * 2] = water && corner[1] === 1 && height < 1
                ? Math.round(height / WATER_SURFACE * 255)
                : cubeSwayBase < 0 ? 0 : swayByte(y + corner[1] - cubeSwayBase, renderData.sway);
            plantMotionBuffer[t + i * 2 + 1] = water
                ? face.normal[1] > 0 ? 255 : face.normal[1] < 0 ? 0 : 128 : 0;


            // Kolor rogu:
            //   r, g, b - światło lamp (już w kolorze lamp)
            //   a       - światło nieba
            // Świecący blok: pełne światło, bez cieni w kątach.

            const light = cornerLight(block, faceIndex, i, front, depthShade);

            let r = light.r;
            let g = light.g;
            let b = light.b;
            let a = light.a;
            let atmosphereR = light.atmosphereR;
            let atmosphereG = light.atmosphereG;
            let atmosphereB = light.atmosphereB;
            let atmosphereA = light.atmosphereA;
            let brightness = light.brightness;
            const occlusion = light.occlusion;

            // Zachowujemy bajty i przekątną klasycznego mesha lampy.
            // Jej własna emisja nie udaje już pełnego dostępu do nieba.
            if (glowing) {
                r = g = b = FACE_SHADE[faceIndex] * 255;
                a = 255;
                brightness = 1;
            }

            colorBuffer[c + i * 4] = r + 0.5;
            colorBuffer[c + i * 4 + 1] = g + 0.5;
            colorBuffer[c + i * 4 + 2] = b + 0.5;
            colorBuffer[c + i * 4 + 3] = a + 0.5;

            atmosphereLightBuffer[c + i * 4] = atmosphereR + 0.5;
            atmosphereLightBuffer[c + i * 4 + 1] = atmosphereG + 0.5;
            atmosphereLightBuffer[c + i * 4 + 2] = atmosphereB + 0.5;
            atmosphereLightBuffer[c + i * 4 + 3] = atmosphereA + 0.5;
            surfaceOcclusionBuffer[faceCount * 4 + i] = occlusion * 255 + 0.5;
            surfaceEmissionBuffer[faceCount * 4 + i] = emission + 0.5;
            // Wierzch progu przekazuje maskę w starszych czterech bitach.
            // Dolne numery profili liści i owoców pozostają zarezerwowane.
            surfaceProfileBuffer[t + i * 2] = rim && faceIndex === TOP_FACE
                ? rim << 4 : renderData.surfaceProfiles[faceIndex][0];
            // Drugi bajt nadal niesie głębokość. UV wierzchu zachowuje nurt.
            surfaceProfileBuffer[t + i * 2 + 1] = water && faceIndex === TOP_FACE
                ? waterCornerDepthByte(block + corner[0] + P * corner[2], height)
                : renderData.surfaceProfiles[faceIndex][1];

            if (renderData.leafCode) {
                writeLeafTint(c + i * 4, lx, lz, renderData.leafCode);
            }
            else if (tinted) {
                writeTint(c + i * 4, lx + corner[0], lz + corner[2], renderData.groundCode);
            }
            else {
                clearTint(c + i * 4, renderData.groundCode);
                // Water has no foliage tint. Its top and adjoining side vertices
                // share RG for proximity and cliff height, leaving alpha neutral.
                if (surf && water && y === surf.level && corner[1] && height < 1) {
                    const at = (lz + corner[2]) * (S + 1) + lx + corner[0];
                    tintBuffer[c + i * 4] = surf.proximity[at];
                    tintBuffer[c + i * 4 + 1] = surf.impact[at];
                }
            }


            if (i === 0) brightness0 = brightness;
            else if (i === 1) brightness1 = brightness;
            else if (i === 2) brightness2 = brightness;
            else brightness3 = brightness;

        }


        splitBuffer[faceCount] =
            !water && brightness0 + brightness3 > brightness1 + brightness2
                ? 1
                : 0;


        faceCount++;

    }


    return faceCount;

}

// ------------------------------------------------------------
// Ile dolnych warstw chunka na pewno jest schowanych.
//
// Poniżej solidBelow (Chunk.js) wszystkie komórki chunka są
// zasłaniającymi blokami. Blok na wysokości y nie ma widocznej
// ściany, jeśli zasłaniające są: jego warstwa i warstwa nad nim -
// także w czterech sąsiednich chunkach (ściany na krawędzi).
// Brak sąsiada (np. granica świata) = nic nie pomijamy.
// ------------------------------------------------------------

const NEIGHBORS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function hiddenBelow(chunk, world) {

    let solid = chunk.solidBelow;

    for (const [dx, dz] of NEIGHBORS) {

        const neighbor = world.getChunk(chunk.cx + dx, chunk.cz + dz);

        if (!neighbor) {
            return 0;
        }

        solid = Math.min(solid, neighbor.solidBelow);

    }

    return Math.max(0, solid - 1);

}

// ------------------------------------------------------------
// Buduje geometrię całego chunka jako JEDEN mesh.
//
// Dodawane są tylko te ściany, które graniczą z powietrzem
// (albo z blokiem, który nie zasłania - np. przyszłe szkło).
// Ściany schowane między blokami w ogóle nie powstają.
// Sąsiad w niewczytanym chunku liczy się jako powietrze.
//
// Każdy róg ściany dostaje "kolor" ze światłem lamp (r, g, b)
// i światłem nieba (a). Klasyczny kolor zawiera też cień w kącie;
// atmosfera trzyma AO osobno od nieba, żeby nie przyciemniać nim
// bezpośredniego słońca. Lampy rozproszone nadal zawierają AO.
// Karta miesza dane między rogami (patrz BlockRenderData.js).
//
// Wierzchołki są w współrzędnych lokalnych chunka, mesh jest
// potem przesuwany na właściwe miejsce w świecie.
//
// Zwraca null, jeśli chunk nie ma żadnej widocznej ściany.
// ------------------------------------------------------------

const plantPreparation = new WeakMap();

// Preparing eight unseen detailed models in one mesh used to make the first
// visit much slower than later rebuilds. The visible update path warms one
// model at a time until its deadline, leaving the old mesh intact. The cursor
// only advances (even if the bounded template cache evicts earlier entries),
// so a diverse garden cannot keep the chunk waiting forever.
export function prepareChunkPlantGeometry(chunk, world, deadline) {
    if (!Number.isFinite(deadline)) return true;
    if (performance.now() >= deadline) return false;
    if (plantPreparation.get(chunk) === Infinity) return true;
    const overrides = world.plantAnimations?.overridesFor(chunk);
    let height = Math.min(chunk.maxY, H);
    if (overrides) for (const event of overrides.values()) height = Math.max(height, event.y + 1);
    let start = hiddenBelow(chunk, world);
    if (overrides) for (const event of overrides.values()) start = Math.min(start, event.y);
    fillPadding(chunk, world, height, Math.max(0, start - 1));
    const baseX = chunk.cx * S, baseZ = chunk.cz * S;
    const grassDetail = world.experiments?.bushyGrass ? (world.getGrassDetail?.(chunk) ?? 0) : null;
    let cursor = Math.max(start * LAYER, plantPreparation.get(chunk) ?? 0);
    const end = height * LAYER;
    for (; cursor < end; cursor++) {
        let id = overrides?.get(cursor)?.renderId ?? chunk.blocks[cursor];
        if (id < SEASONAL.length && SEASONAL[id] === 1 && (world.seasonDays ?? null) !== null && !overrides?.has(cursor)) {
            id = shownPlantId(id, baseX + cursor % S, Math.floor(cursor / LAYER), baseZ + Math.floor(cursor / S) % S, world.seasonDays);
        }
        const grass = grassDetail !== null && (id === SHORT_GRASS_ID || id === TALL_GRASS_ID);
        const plain = blockRenderData[id]?.riverPlant;
        if (!grass && !plain) continue;
        const lx = cursor % S, lz = Math.floor(cursor / S) % S, y = Math.floor(cursor / LAYER);
        const data = plain?.regional
            ? pickRegionalPlant(plain, chunk.habitats ? chunk.habitats[lz * S + lx] : 0, plantRandom(baseX + lx, y, baseZ + lz, REGIONAL_SALT))
            : plain;
        const transform = grass ? riverPlantTransform(baseX + lx, y, baseZ + lz)
            : plantTransform(baseX + lx, y, baseZ + lz, data.tuft, data.kind);
        const cell = padIndex(lx, y, lz);
        const mask = grass ? 0 : isKelp(data.kind) ? Number(!!padLiquid[cell - P_LAYER]) : data.carpet ? carpetMask(cell, y, data.carpet)
            : data.tuft?.coating || data.tuft?.bracket ? wallMask(cell)
                : data.tuft?.wide ? reachMask(cell, y) : 0;
        const faces = grass ? getBushyGrassFaces(id === TALL_GRASS_ID, transform.variant, grassDetail)
            : getRiverPlantFaces(data.kind, transform.variant, data.waterlogged, data.tuft, mask);
        getPlantMeshTemplate(faces, grass ? getAtlasUV(BUSHY_GRASS_TEXTURE) : data.uv, transform, plantFaceUV);
        if (performance.now() >= deadline) {
            plantPreparation.set(chunk, cursor + 1);
            return false;
        }
    }
    // The caller may spend its last fraction of a millisecond on this scan.
    // Keep completion until the actual build consumes it, otherwise small
    // budgets could repeatedly scan a ready chunk without ever drawing it.
    plantPreparation.set(chunk, Infinity);
    return true;
}

// Only unfinished jobs own scratch arrays. A tiny pool reuses allocations across
// chunks without retaining chunk/world references or a buffer for every chunk.
const meshScratchPool = [];

function captureMeshScratch() {
    return { padOpaque, padShade, padLiquid, padWaterHeight, padSky, padR, padG, padB, padCarpet, padConnect,
        padTop, padBottom, faceCapacity, positionBuffer, normalBuffer, uvBuffer,
        colorBuffer, atmosphereLightBuffer, surfaceOcclusionBuffer, surfaceEmissionBuffer,
        surfaceProfileBuffer, tintBuffer, plantMotionBuffer, splitBuffer,
        meshTint, meshHabitats, meshDays, meshFlow, fastLeaves, leafParts, shade: SHADE.slice() };
}

function activateMeshScratch(state) {
    ({ padOpaque, padShade, padLiquid, padWaterHeight, padSky, padR, padG, padB, padCarpet, padConnect,
        padTop, padBottom, faceCapacity, positionBuffer, normalBuffer, uvBuffer,
        colorBuffer, atmosphereLightBuffer, surfaceOcclusionBuffer, surfaceEmissionBuffer,
        surfaceProfileBuffer, tintBuffer, plantMotionBuffer, splitBuffer,
        meshTint, meshHabitats, meshDays, meshFlow, fastLeaves, leafParts } = state);
    for (let i = 0; i < SHADE.length; i++) SHADE[i] = state.shade[i];
}

function acquireMeshScratch() {
    const state = meshScratchPool.pop() ?? {
        padOpaque: new Uint8Array(P_LAYER * (H + 2)), padShade: new Uint8Array(P_LAYER * (H + 2)),
        padLiquid: new Uint8Array(P_LAYER * (H + 2)), padSky: new Uint8Array(P_LAYER * (H + 2)),
        padWaterHeight: new Uint8Array(P_LAYER * (H + 2)),
        padR: new Uint8Array(P_LAYER * (H + 2)), padG: new Uint8Array(P_LAYER * (H + 2)),
        padB: new Uint8Array(P_LAYER * (H + 2)), padCarpet: new Uint8Array(P_LAYER * (H + 2)),
        padConnect: new Uint8Array(P_LAYER * (H + 2)),
        faceCapacity: 0, positionBuffer: null, normalBuffer: null, uvBuffer: null,
        colorBuffer: null, atmosphereLightBuffer: null, surfaceOcclusionBuffer: null,
        surfaceEmissionBuffer: null, surfaceProfileBuffer: null, tintBuffer: null,
        plantMotionBuffer: null, splitBuffer: null
    };
    Object.assign(state, { padTop: 0, padBottom: 0, meshTint: null, meshHabitats: null, meshDays: null, meshFlow: null,
        fastLeaves, leafParts, shade: SHADE.slice() });
    return state;
}

function releaseMeshScratch(state) {
    state.meshTint = state.meshHabitats = state.meshFlow = null;
    // Do not retain an exceptional giant plant/chunk allocation indefinitely.
    if (meshScratchPool.length < 2 && state.faceCapacity <= 65536) meshScratchPool.push(state);
}

/**
 * Incremental, unpublished geometry. World validates its chunk revision before
 * each step and installs the result atomically. Terrain includes water inside
 * waterlogged plants; plants-only never duplicates that water or tree leaves.
 * Independent jobs can be interleaved safely, including synchronous builds.
 */
export function createChunkGeometryJob(chunk, world, options = {}) {
    const plantDetail = Math.max(0, Math.min(2, Math.floor(Number(options.plantDetail) || 0)));
    let iterator = buildChunkGeometrySteps(chunk, world,
        { terrain: true, plants: false, legacyGroups: false, ...options, plantDetail,
            plantData: plantDetail > 0 ? createPlantDetailLookup(plantDetail) : null });
    let scratch = acquireMeshScratch();
    let result = { done: false, geometry: null };
    return {
        step(deadline = Infinity) {
            if (result.done || !iterator || performance.now() >= deadline) return result;
            const previous = captureMeshScratch();
            activateMeshScratch(scratch);
            let failed = false;
            try {
                do {
                    const next = iterator.next();
                    if (next.done) {
                        result = { done: true, geometry: next.value };
                        iterator = null;
                        break;
                    }
                } while (deadline === Infinity || performance.now() < deadline);
            } catch (error) {
                failed = true;
                iterator = null;
                throw error;
            } finally {
                scratch = captureMeshScratch();
                activateMeshScratch(previous);
                if (result.done || failed) {
                    releaseMeshScratch(scratch);
                    scratch = null;
                }
            }
            return result;
        },
        cancel() {
            if (!iterator) return;
            // The generator disposes a partially copied BufferGeometry in its
            // finally block. The old visible mesh belongs to World throughout.
            iterator.return();
            iterator = null;
            releaseMeshScratch(scratch);
            scratch = null;
            result = { done: true, geometry: null };
        }
    };
}

// Compatibility for loading/tools that need one synchronous combined geometry.
// Runtime uses the split incremental jobs above; tests can request split output
// synchronously by passing the same terrain/plants options.
export function buildChunkGeometry(chunk, world, options) {
    const job = createChunkGeometryJob(chunk, world, options === undefined
        ? { terrain: true, plants: true, legacyGroups: true } : options);
    const geometry = job.step(Infinity).geometry;
    if (geometry?.userData.plantAnimationRanges?.length) {
        world.plantAnimations?.bindGeometry(geometry, geometry.userData.plantAnimationRanges);
        delete geometry.userData.plantAnimationRanges;
    }
    return geometry;
}

function* buildChunkGeometrySteps(chunk, world, { terrain, plants: includePlants, legacyGroups, leafDetail = 0, plantDetail, plantData }) {

    leafDetail = Math.max(0, Math.min(2, Math.floor(Number(leafDetail) || 0)));
    const leafFaces = LEAF_PART_LODS[leafDetail];

    plantPreparation.delete(chunk);

    // Completion removes an event from the live map without invalidating the
    // mesh: its last painted pose already matches the block. Keep that event
    // through scan/emission/install, even if it completes between slices, or a
    // scanned full-size animation model could be emitted without its final pose.
    // Other animation changes invalidate World revisions and cancel this job.
    const liveOverrides = world.plantAnimations?.overridesFor(chunk);
    const overrides = liveOverrides?.size ? new Map(liveOverrides) : null;
    const animationRanges = [];
    if (chunk.blockCount === 0 && !overrides?.size) {
        return null;
    }


    const blocks = chunk.blocks;
    let height = Math.min(chunk.maxY, H);
    if (overrides) for (const event of overrides.values()) height = Math.max(height, event.y + 1);

    meshFlow = chunk.flow ? { flow: chunk.flow, bounds: chunk.flowBounds } : null;

    swayChunk = chunk;
    swayStamp = (swayStamp + 1) >>> 0 || 1;

    meshTint = chunk.tint ?? null;
    meshHabitats = chunk.habitats ?? null;
    meshDays = world.seasonDays ?? null;
    if (includePlants) chunk.seasonNext = Infinity;
    // Owocujące krzewy, drzewa i płyty są w geometrii terenu (1.21.0).
    if (terrain) chunk.seasonTerrainNext = Infinity;


    // Lity kamień głęboko pod terenem nie ma żadnej widocznej
    // ściany - zaczynamy od pierwszej warstwy, która może ją mieć.

    let start = hiddenBelow(chunk, world);
    if (overrides) for (const event of overrides.values()) start = Math.min(start, event.y);


    yield* fillPaddingSteps(chunk, world, height, Math.max(0, start - 1));


    // Pozycja rogu chunka w świecie (w blokach) - do obrotu tekstur.

    const baseX = chunk.cx * S;
    const baseZ = chunk.cz * S;


    let faceCount = 0;

    // Rośliny dokładamy na końcu (osobny materiał - przezroczystość
    // i kołysanie na wietrze), po nich liście i płaskie dekoracje
    // (przezroczystość bez wiatru), a na koniec wodę (półprzezroczysta,
    // fale): x, y, z, id po kolei.

    const plants = [];
    const riverPlants = [];
    const bushyGrass = [];
    const grassDetail = world.experiments?.bushyGrass ? Math.max(plantDetail, world.getGrassDetail?.(chunk) ?? 0) : null;

    // Najwyższa roślina z paczki (bloki) - wystaje nad swoją komórkę.
    let spriteReach = 0;

    const leaves = [];

    const flats = [];
    const cutoutShapes = [];

    const liquids = [];


    for (let y = start; y < height; y++) {

        for (let lz = 0; lz < S; lz++) {

            for (let lx = 0; lx < S; lx++) {

                const index = y * LAYER + lz * S + lx;
                let id = overrides?.get(index)?.renderId ?? blocks[index];

                if (id === AIR_ID) {
                    continue;
                }

                // Kwiat poza swoją porą roku: widać niższy etap (liście).
                if (meshDays !== null && id < SEASONAL.length && SEASONAL[id] === 1 && !overrides?.has(index)) {
                    if (includePlants) {
                        const change = nextPlantChange(id, baseX + lx, y, baseZ + lz, meshDays);
                        if (change < chunk.seasonNext) chunk.seasonNext = change;
                    }
                    if (terrain && FRUIT_SEASONAL[id] === 1) {
                        const change = nextPlantChange(id, baseX + lx, y, baseZ + lz, meshDays);
                        if (change < chunk.seasonTerrainNext) chunk.seasonTerrainNext = change;
                    }
                    id = shownPlantId(id, baseX + lx, y, baseZ + lz, meshDays);
                }


                const renderData = plantData && !overrides?.has(index) ? plantData(id) : blockRenderData[id];

                if (!renderData) {
                    continue;
                }


                // Eksperyment "trawa kępiasta" ma pierwszeństwo przed
                // poziomem modeli roślin (Ustawienia -> Modele).
                if (grassDetail !== null && (id === SHORT_GRASS_ID || id === TALL_GRASS_ID)) {
                    if (includePlants) bushyGrass.push(lx, y, lz, id);
                    continue;
                }

                if (renderData.riverPlant) {
                    if (includePlants) riverPlants.push(lx, y, lz, id);
                    // A waterlogged plant is still a full water cell. Drawing
                    // canonical water here also preserves flow UVs and hides
                    // faces against ordinary water and other aquatic species.
                    const liquid = getLiquidKindId(id);
                    if (terrain && liquid) liquids.push(lx, y, lz, liquid);
                    continue;
                }

                // Kratka i pnącza (1.30.0): kształt z prześwitami - z roślinami.

                if (renderData.cutout) {

                    if (includePlants) cutoutShapes.push(lx, y, lz, id);

                    continue;

                }

                if (renderData.cross) {

                    if (grassDetail !== null && (id === SHORT_GRASS_ID || id === TALL_GRASS_ID)) {
                        if (includePlants) bushyGrass.push(lx, y, lz, id);
                        continue;
                    }

                    if (includePlants) plants.push(lx, y, lz, id);

                    if (includePlants && renderData.cross.sprite) {
                        spriteReach = Math.max(spriteReach, renderData.cross.sprite.height, renderData.cross.sprite.width);
                    }

                    continue;

                }


                if (!terrain) continue;

                if (renderData.leaves) {

                    leaves.push(lx, y, lz, id);

                    continue;

                }


                if (renderData.flat) {

                    flats.push(lx, y, lz, id);

                    continue;

                }


                // Schody, półbloki, płoty, furtki, stół (0.90.0).

                if (renderData.shape) {

                    faceCount = addShape(id, renderData, lx, y, lz, faceCount, baseX, baseZ, world);

                    continue;

                }


                // Woda (ciecz) - na końcu, osobna grupa (przezroczystość).

                if (isLiquidId(id)) {

                    liquids.push(lx, y, lz, id);

                    continue;

                }


                // Wierzch trawy z dodatkiem (co dziewiąty blok) - sam obrazek,
                // bez dodatkowej geometrii (SurfaceTextureVariants.js).
                const textureVariant = id === GRASS_ID
                    ? grassTopVariant(baseX + lx, y, baseZ + lz)
                    : id === PINE_UPPER_ID
                        ? pineBarkTransitionStage(blocks, index, y, LAYER) : 0;
                faceCount = addCubeFaces(id, renderData, lx, y, lz, faceCount, baseX, baseZ, textureVariant);

            }

            // At most 32 cells, rather than the whole chunk, per scan unit.
            if ((lz & 1) === 1) yield;
        }

    }


    const cubeFaces = faceCount;

    for (let k = 0; k < plants.length; k += 4) {
        faceCount = addPlants(plants, faceCount, baseX, baseZ, k, k + 4, plantData);
        yield;
    }
    for (let k = 0; k < riverPlants.length; k += 4) {
        faceCount = addRiverPlants(riverPlants, faceCount, baseX, baseZ, null, overrides, animationRanges, k, k + 4, plantData);
        yield;
    }
    for (let k = 0; k < bushyGrass.length; k += 4) {
        faceCount = addRiverPlants(bushyGrass, faceCount, baseX, baseZ, grassDetail, null, null, k, k + 4);
        yield;
    }

    for (let k = 0; k < cutoutShapes.length; k += 4) {
        const id = cutoutShapes[k + 3];
        faceCount = addShape(id, blockRenderData[id], cutoutShapes[k], cutoutShapes[k + 1], cutoutShapes[k + 2], faceCount, baseX, baseZ, world);
        if ((k & 31) === 28) yield;
    }

    const plantFaces = faceCount - cubeFaces;

    for (let k = 0; k < leaves.length; k += 4) {

        const id = leaves[k + 3];

        faceCount = leafParts
            ? addLeafParts(id, blockRenderData[id], leaves[k], leaves[k + 1], leaves[k + 2], faceCount, baseX, baseZ, leafFaces)
            : addCubeFaces(id, blockRenderData[id], leaves[k], leaves[k + 1], leaves[k + 2], faceCount, baseX, baseZ);
        if ((k & 31) === 28) yield;

    }

    for (let k = 0; k < flats.length; k += 4) {
        faceCount = addFlats(flats, faceCount, baseX, baseZ, k, k + 4);
        if ((k & 63) === 60) yield;
    }

    const cutoutFaces = faceCount - cubeFaces - plantFaces;
    const surf = liquids.length ? buildSurfDistance(chunk, world) : null;

    for (let k = 0; k < liquids.length; k += 4) {

        const id = liquids[k + 3];

        faceCount = addCubeFaces(id, blockRenderData[id], liquids[k], liquids[k + 1], liquids[k + 2], faceCount, baseX, baseZ, 0, surf);
        if ((k & 63) === 60) yield;

    }

    const waterFaces = faceCount - cubeFaces - plantFaces - cutoutFaces;


    if (faceCount === 0) {
        return null;
    }


    // Indeksy: 2 trójkąty na ścianę. Do 65 536 wierzchołków
    // wystarczą 16-bitowe liczby (mniej pamięci).

    const vertexCount = faceCount * 4;

    const indices =
        vertexCount <= 65536
            ? new Uint16Array(faceCount * 6)
            : new Uint32Array(faceCount * 6);


    for (let f = 0; f < faceCount; f++) {

        const pattern =
            splitBuffer[f] === 1
                ? SPLIT_0_3
                : SPLIT_1_2;

        for (let i = 0; i < 6; i++) {
            indices[f * 6 + i] = f * 4 + pattern[i];
        }
        if ((f & 511) === 511) yield;

    }


    const geometry = new THREE.BufferGeometry();

    // Copy in bounded slices: committing all ten dense attributes in one
    // operation used to bypass the meshing deadline after the expensive scan.
    let published = false;
    try {
        const attributes = [
            ['position', positionBuffer, 3, false],
            ['normal', normalBuffer, 3, true],
            ['uv', uvBuffer, 2, false],
            ['color', colorBuffer, 4, true],
            ['atmosphereLight', atmosphereLightBuffer, 4, true],
            ['surfaceOcclusion', surfaceOcclusionBuffer, 1, true],
            ['surfaceEmission', surfaceEmissionBuffer, 1, true],
            ['surfaceProfile', surfaceProfileBuffer, 2, false],
            ['tint', tintBuffer, 4, true],
            ['plantMotion', plantMotionBuffer, 2, true]
        ];
        for (const [name, source, itemSize, normalized] of attributes) {
            // Keep the original normals in scratch for canopy sampling. WebGL
            // decodes signed normalized bytes for the terrain and shadow shaders.
            const packedNormal = name === 'normal';
            const target = packedNormal ? new Int8Array(vertexCount * itemSize) : new source.constructor(vertexCount * itemSize);
            for (let offset = 0; offset < target.length; offset += 32768) {
                const end = Math.min(offset + 32768, target.length);
                if (packedNormal) {
                    for (let i = offset; i < end; i++) target[i] = Math.round(source[i] * 127);
                } else {
                    target.set(source.subarray(offset, end), offset);
                }
                yield;
            }
            geometry.setAttribute(name, new THREE.BufferAttribute(target, itemSize, normalized));
        }

        // Color of diffuse sky transmitted through the actual overhead leaves.
        // Three bytes per vertex, only for geometry touching a canopy. Bounded
        // slices preserve the existing meshing deadline and job cancellation.
        const canopy = createCanopySampler(world, undefined, chunk);
        // Pudełko świata liczymy podczas istniejącej pętli po wierzchołkach,
        // także gdy zadanie jest wznawiane w kolejnych klatkach. Kula Three
        // pozostaje bez zmian, bo jej środek wyznacza kolejność rysowania wody.
        let minX = Infinity, minY = Infinity, minZ = Infinity;
        let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
        let canopyColors = null;
        for (let vertex = 0; vertex < vertexCount; vertex++) {
            const offset = vertex * 3;
            const x = baseX + positionBuffer[offset], y = positionBuffer[offset + 1], z = baseZ + positionBuffer[offset + 2];
            minX = Math.min(minX, x); maxX = Math.max(maxX, x);
            minY = Math.min(minY, y); maxY = Math.max(maxY, y);
            minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
            const color = canopy.sample(x + normalBuffer[offset] * .01, y + normalBuffer[offset + 1] * .01,
                z + normalBuffer[offset + 2] * .01);
            if (color[0] < .999 || color[1] < .999 || color[2] < .999) {
                canopyColors ??= new Uint8Array(vertexCount * 3).fill(255);
                for (let c = 0; c < 3; c++) canopyColors[offset + c] = Math.round(color[c] * 255);
            }
            if ((vertex & 511) === 511) yield;
        }
        if (canopyColors) geometry.setAttribute('canopyTint', new THREE.BufferAttribute(canopyColors, 3, true));
        // Zapas na ugięcie drzewa, wiatr w trawach, fale i drgania przy ścince.
        geometry.userData.terrainBounds = new THREE.Box3(
            new THREE.Vector3(minX, minY, minZ), new THREE.Vector3(maxX, maxY, maxZ)
        ).expandByScalar(2);

        geometry.setIndex(
            new THREE.BufferAttribute(indices, 1)
        );


        // Legacy synchronous fixtures retain the historic empty group slots.
        // Runtime geometries omit them, so Three never submits an empty draw.
        if (cubeFaces > 0 || legacyGroups) geometry.addGroup(0, cubeFaces * 6, 0);
        if (plantFaces > 0 || legacyGroups) geometry.addGroup(cubeFaces * 6, plantFaces * 6, 1);
        if (cutoutFaces > 0) geometry.addGroup((cubeFaces + plantFaces) * 6, cutoutFaces * 6, 3);
        if (waterFaces > 0) geometry.addGroup((cubeFaces + plantFaces + cutoutFaces) * 6, waterFaces * 6, 2);

        // Kula obejmująca chunk - potrzebna, żeby three.js pomijał
        // chunki poza kamerą. Liczymy ją od razu z wymiarów chunka.

        geometry.boundingSphere = new THREE.Sphere(
            new THREE.Vector3(S / 2, height / 2, S / 2),
            Math.sqrt((S / 2) * (S / 2) * 2 + (height / 2) * (height / 2))
                // Full-width grass cards can cross the chunk edge with placement
                // jitter (1/16) plus shared wind (up to .09/.055 on X/Z).
                + Math.max(riverPlants.length ? 1.2 : 0, spriteReach, bushyGrass.length ? .25 : 0)
        );

        geometry.userData.bushyGrassDetail = grassDetail;
        geometry.userData.bushyGrassCount = bushyGrass.length / 4;
        geometry.userData.leafDetail = leafDetail;
        geometry.userData.plantDetail = plantDetail;
        // Install bindings only when World publishes the finished geometry. A
        // canceled or superseded slice must never steal a live animation binding.
        if (animationRanges.length) geometry.userData.plantAnimationRanges = animationRanges;
        geometry.userData.meshPart = terrain ? (includePlants ? 'combined' : 'terrain') : 'plants';


        published = true;
        return geometry;
    } finally {
        if (!published) geometry.dispose();
    }
}
