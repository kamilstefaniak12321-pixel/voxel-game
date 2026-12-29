import { FAR_FLORA_PARS_GLSL, LEAF_PALETTE_LIMIT, leafSeasonUniforms, setLeafSeason, seasonLeafColor } from '../rendering/LeafSeasons.js';
import * as THREE from 'three';
import { modifiedChunksInBounds } from './ModifiedChunks.js';
import { TERRAIN_UNDERLAY_BLEND } from './DistanceLod.js';

import {
    CHUNK_SIZE,
    CHUNK_HEIGHT,
    WORLD_BORDER,
    WATER_SURFACE,
    WATER_WAVE_HEIGHT
} from '../config.js';

import { getBlockDefinition } from '../blocks/BlockRegistry.js';
import { meshFarSources, modifiedSurfaceAt, farMeshBounds } from './FarTileOverlay.js';
import { renderFarTiles } from '../rendering/FarTileVisibility.js';
import { summarizeSavedChunk } from './SavedChunkSurface.js';

import {
    skyUniforms,
    SKY_COLOR_GLSL,
    AERIAL_SKY_GLSL
} from '../sky/skyShader.js';

import {
    viewUniforms,
    VIEW_GLSL,
    GLOBE_LIGHT_GLSL,
    CHUNK_MASK_SIZE,
    CHUNK_MASK_GLSL,
    chunkMaskData,
    chunkMaskUniforms
} from '../rendering/viewUniforms.js';

import {
    meteorLightUniforms,
    METEOR_LIGHT_GLSL
} from '../rendering/meteorLight.js';

import {
    atlasAveragesReady,
    getAtlasAverage
} from '../rendering/TextureAtlas.js';

import { setPotatoDefine, setDefine, FAR_WATER_TINT_RGB } from '../rendering/BlockRenderData.js';

import {
    shadowUniforms,
    FAR_TERRAIN_SHADOW_GLSL
} from '../rendering/Shadows.js';
import { cloudUniforms, CLOUD_SHADOW_GLSL } from '../weather/cloudShader.js';
import { SEA_CREST_GLSL, SEA_FOAM_GLSL } from '../rendering/WaterWave.js';
import { WATER_FRESNEL_GLSL, WATER_SHALLOW_RGB } from '../rendering/WaterOptics.js';
import { WATER_REFLECTION_GLSL } from '../rendering/WaterSurface.js';
import { iceUniforms } from '../rendering/IceMap.js';
import { ICE_SURFACE_GLSL } from '../rendering/IceSurface.js';
import { waterReflectionUniforms } from '../rendering/WaterReflections.js';
import { WATERFALL_AVERAGE_GLSL } from '../rendering/WaterfallPixels.js';

import { grassTint } from './terrain/Biomes.js';
import { SURFACE_FACE_NAMES, SURFACE_MATERIAL_COUNT, getSurfaceFaceTexture, surfaceMaterialId, surfaceMaterialType } from '../rendering/SurfaceMaterials.js';
import { SURFACE_LIGHTING_GLSL } from '../rendering/SurfaceLighting.js';
import { CANOPY_LIGHTING_GLSL } from '../rendering/CanopyLighting.js';
import { OPEN_CANOPY_PACKED } from './FarCanopy.js';
import { installLightingDiagnostics } from '../rendering/LightingDiagnostics.js';
import { warmupObject } from '../rendering/ShaderWarmup.js';
import { createFarVegetationJob, FAR_TREE_PADDING, FAR_VEGETATION_MAX_SPACING } from './farVegetation.js';

import {
    KINDS,
    ROCK_KINDS,
    LEAF_KINDS,
    FAR_GRASS, FAR_LEAF, FAR_CURTAIN_LEAF, farSeasonFlags,
    GRASS_KINDS,
    sampleFarTile,
    createMeshScratch
} from './farSamples.js';

// ------------------------------------------------------------
// DALEKI TEREN (HORYZONT)
//
// Za zasięgiem widzenia (gdzie kończą się prawdziwe chunki) widać
// uproszczony teren aż do odległości z ustawień "Daleki teren" (do
// kilkunastu tysięcy bloków). Jest zbudowany z KRATEK - kanciastych
// słupków jak wielkie bloki: każda kratka ma płaski wierzch w kolorze
// swojej powierzchni (trawa, skała, piasek, woda, korony drzew)
// i pionowe ścianki tam, gdzie sąsiad jest niżej. Blisko gracza
// kratka ma 1 blok (prawie jak prawdziwe chunki), dalej 2, 4, 8...
// aż do 128 bloków - im dalej, tym mniejsza rozdzielczość, ale
// teren zostaje kanciasty, nie rozmyty. Wysokości z tego samego
// generatora co chunki (TerrainGenerator), oświetlenie tym samym
// światłem nieba co bloki, mgiełka gęstnieje z odległością.
//
// BUDOWA: teren jest podzielony na kafelki (drzewo czwórkowe). Każdy
// kafelek ma 32 x 32 kratki (DETAIL niżej) i leży zawsze w tym samym
// miejscu świata, więc przy chodzeniu przebudowuje się tylko kilka
// z nich. Wysokości kratek liczy osobny wątek przeglądarki
// (FarTerrainWorker.js), więc nie zabierają czasu klatkom; z nich
// gra składa siatkę: wierzchy kratek o tej samej wysokości i rodzaju
// łączą się w większe prostokąty, ścianki wzdłuż brzegu też.
// Szczeliny między kafelkami różnej dokładności zasłaniają
// "fartuchy" - ścianki na brzegu kafelka opuszczone w dół.
//
// Chunki zmienione przez gracza (np. krater po meteorycie, budowle)
// daleki teren też pokazuje - z ich zapisanych bloków.
//
// RYSOWANIE: osobna scena rysowana po niebie, a przed światem
// (Game.render). Bliskie chunki są rysowane na wierzchu, a daleki
// teren w ich zasięgu jest wycięty (shader), więc nie przebija przez
// wykopane dziury ani nie wystaje spomiędzy prawdziwych drzew.
// ------------------------------------------------------------

// Dokładność kafelków:
//   cells       - kratek na brzegu kafelka,
//   minSpacing  - najmniejsza kratka (w blokach) - blisko gracza,
//   rootSpacing - największa kratka (kafelki "korzenie" drzewa),
//   lodDistance - kafelek dzielimy na 4 mniejsze, gdy gracz jest
//                 bliżej niż (rozmiar kafelka x lodDistance).
// Kratka ma mniej więcej (odległość / (cells x lodDistance)) bloków -
// przy 32 x 2: w odległości 256 bloków 4 bloki, 1000 bloków - 8-16.
// Więcej = drobniejsze kratki, ale więcej trójkątów (lodDistance x 2 =
// ~4x więcej). Ustawienie "Szczegóły dalekiego terenu" (farDetail)
// wybiera jeden z DETAILS; tryb ziemniaka - POTATO_DETAIL (~8x mniej
// trójkątów niż średnie).
const GAME_TIERS = [{ distance: 256, spacing: 1 }, { distance: 448, spacing: 2 }, { distance: 800, spacing: 4 }];
const DETAILS = Object.fromEntries([1, 2, 3].map(level => [level, {
    cells: 32, minSpacing: 1, rootSpacing: 256, lodDistance: level,
    targetSpacing: 4, targetTiers: GAME_TIERS, refineRidges: level >= 2
}]));

// Ten sam szczegółowy teren jest widoczny i rzuca cienie. To siatka LOD,
// nie zwiększenie liczby pełnych chunków; dalszy horyzont pozostaje bez zmian.
export const TARGET_DETAIL_DISTANCE = 800;
const LOD_HYSTERESIS = 0.12;

const DETAIL = DETAILS[2];

// Stała scenografia menu: małe kratki zamiast zwiększania liczby pełnych
// chunków wokół gracza. Profil nie zmienia ustawień ani detalu rozgrywki.
const MENU_DETAIL = {
    ...DETAIL,
    refineRidges: false,
    maxDistance: 1024,
    targetTiers: [
        { distance: 512, spacing: 1 },
        { distance: 800, spacing: 2 },
        { distance: 1024, spacing: 4 }
    ]
};

const POTATO_DETAIL = {
    cells: 16,
    minSpacing: 2,
    rootSpacing: 256,
    lodDistance: 1.5
};

// Kratki od 1 do 256 bloków - poziomy dokładności 0..8.
const LEVELS = 9;

// Ile milisekund na klatkę może zająć składanie siatek kafelków (i,
// bez osobnego wątku, liczenie wysokości).
const BUILD_BUDGET_MS = 2;

// Wątków liczących kafelki: tyle, ile rdzeni procesora minus dwa
// (gra i przeglądarka), od 1 do MAX_WORKERS. Każdy liczy naraz
// najwyżej WORKER_REQUESTS kafelków (najbliższe najpierw - po przejściu
// kawałka nowe, bliższe kafelki nie czekają na stare).
const MAX_WORKERS = 3;
const WORKER_REQUESTS = 3;

// Dopóki wątek nie wystartuje (najwyżej tyle milisekund) - czekamy na
// niego; dłużej - liczymy w grze (a gdy wątek jednak ruszy - dalej on).
const WORKER_START_MS = 15000;

// Po przejściu tylu bloków od ostatniego środka wybieramy kafelki
// od nowa.
const RECENTER_DISTANCE = 16;

// Ścianka kratki jest u dołu ciemniejsza (jak cień w kącie przy
// prawdziwych blokach) - kolor dołu = kolor x SIDE_SHADE. Ścianka
// trawy u góry przechodzi w kolor wierzchu (jak zielony brzeg na boku
// bloku trawy) - GRASS_SIDE_FRINGE: ile koloru wierzchu.
const SIDE_SHADE = 0.72;
const GRASS_SIDE_FRINGE = 0.45;

// Kratki różnią się trochę jasnością (jak piksele tekstury z daleka):
// +-CELL_VARIATION.
const CELL_VARIATION = 0.07;

// Daleka woda: odcień FAR_WATER_TINT_RGB (BlockRenderData.js).
const FAR_WATER_TINT = new THREE.Color(...FAR_WATER_TINT_RGB);

// Kolory, gdyby nie dało się policzyć średnich kolorów tekstur.
const FALLBACK_COLORS = {
    grass_top: new THREE.Color(0.10, 0.22, 0.05),
    grass_side: new THREE.Color(0.16, 0.12, 0.06),
    snow: new THREE.Color(0.78, 0.84, 0.92),
    stone: new THREE.Color(0.22, 0.22, 0.22),
    sand: new THREE.Color(0.62, 0.55, 0.33),
    gravel: new THREE.Color(0.27, 0.24, 0.21),
    mud: new THREE.Color(0.12, 0.074, 0.044),
    water: new THREE.Color(0.03, 0.11, 0.42)
};

// Kolor trawy na dalekim terenie (rodzaje GRASS_KINDS - farSamples.js):
// typowy kolor trawy z Biomes.js (grassTint) w ciepłym, chłodnym
// i górskim klimacie.
const FAR_GRASS_TINTS = {
    grass_warm: grassTint(0.45, -0.35, 8, [1, 1, 1]),
    grass_cool: grassTint(-0.65, 0.5, 8, [1, 1, 1]),
    grass_high: grassTint(-0.9, 0, 45, [1, 1, 1]),
    // 1.9.0: suche i mokre biomy (dry / wet w BIOMES).
    grass_arid: grassTint(0.5, -0.4, 8, [1, 1, 1], null, 0.75, 0),
    grass_lush: grassTint(0.3, 0.4, 8, [1, 1, 1], null, 0, 0.9)
};

// Korony z daleka są trochę ciemniejsze niż sama tekstura liści
// (cienie między liśćmi i drzewami), a ich boki jeszcze trochę.
const FAR_LEAVES_SHADE = 0.78;
const FAR_LEAVES_SIDE_SHADE = 0.85;


// ------------------------------------------------------------
// MATERIAŁ - zwykły materiał z oświetleniem (jak bloki), z kolorem
// w wierzchołkach i z dopiskami w shaderze:
//   - środek (tam są prawdziwe chunki) i to, co za końcem dalekiego
//     terenu, jest wycięte,
//   - każda kratka ma trochę inną jasność (stały wzór w świecie),
//   - wysoko nad ziemią (kosmos, viewUniforms.uCurvature) teren
//     wygina się w kulę: punkt w odległości d od gracza trafia na
//     kulę w odległość łuku d (razem z kierunkiem "w górę" do
//     oświetlenia), a brzeg nie znika w niebie, tylko - postrzępiony -
//     przechodzi w kulę Ziemi (src/space/Globe.js),
//   - nocne odbarwienie i suwak jasności - tak jak na blokach,
//   - mgiełka w kolorze nieba zamiast zwykłej mgły.
// ------------------------------------------------------------

// Kolorowanie kafelków według dokładności (komenda /horyzont lod):
// jeden kolor na wielkość kratki (1, 2, 4... 256 bloków). Każda
// dokładność ma własny materiał (ten sam shader, inna wielkość
// kratki), bo wspólny materiał dostaje wartości tylko raz na klatkę.

const LOD_COLORS = [
    ['#ff4040', 'czerwone'],
    ['#ff9a30', 'pomarańczowe'],
    ['#ffe040', 'żółte'],
    ['#40ff60', 'zielone'],
    ['#40e0ff', 'błękitne'],
    ['#4060ff', 'niebieskie'],
    ['#d060ff', 'fioletowe'],
    ['#ff60c0', 'różowe'],
    ['#ffffff', 'białe']
];

// Opis kolorów do /horyzont lod.

function blocksWord(n) {

    if (n === 1) {
        return 'blok';
    }

    return n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'bloki' : 'bloków';

}

export const LOD_LEGEND = LOD_COLORS
    .map(([, name], level) => `${name} - ${2 ** level} ${blocksWord(2 ** level)}`)
    .join(', ');

const lodDebug = { value: 0 };


// Kąt jednego piksela ekranu (radiany) - rogi kratek odsuwają się
// o pół piksela (FarTerrain.render liczy go z pola widzenia).
const pixelAngle = { value: 0.0015 };


export function createFarTerrainMaterial(level = 0, tileFade = { value: new THREE.Vector2(1, 0) }) {

    // Tylko przednie strony trójkątów - tylne (ścianki od drugiej
    // strony, spody) karta graficzna od razu pomija.

    const material = new THREE.MeshLambertMaterial({
        vertexColors: true
    });
    material.defaultAttributeValues = { ...material.defaultAttributeValues, canopyLow: [127] };

    const lodColor = new THREE.Color(LOD_COLORS[level][0]);

    const cellSize = 2 ** level;


    material.onBeforeCompile = (shader) => {

        Object.assign(shader.uniforms, skyUniforms, viewUniforms, leafSeasonUniforms, meteorLightUniforms, shadowUniforms, chunkMaskUniforms, cloudUniforms, waterReflectionUniforms, iceUniforms, {
            uLodTint: { value: lodColor },
            uLodDebug: lodDebug,
            uCellSize: { value: cellSize },
            uPixelAngle: pixelAngle,
            uFarTileFade: tileFade
        });


        shader.vertexShader = shader.vertexShader
            .replace(
                '#include <common>',
                `#include <common>
                varying vec3 vFarWorld;
                varying float vFarTree;
                varying vec2 vFarFlatXZ;
                varying vec2 vFarMaskXZ;
                varying vec2 vFarSide;
                varying float vFarCurtain;
                varying float vFarSeaSurface;
                varying vec3 vFarCell;
                varying float vFarSunHeight;
                attribute vec4 surfaceAlbedo;
                ${FAR_FLORA_PARS_GLSL}
                attribute float canopyLow;
                varying vec3 vFarCanopy;
                uniform float uAtmosphericLight;
                uniform float uCurvature;
                uniform float uCellSize;
                uniform float uPixelAngle;
                uniform float uSeaLevel;

                #ifndef POTATO
                    uniform vec3 uSunDirection;
                #endif

                // Tryb ziemniaka: kolor mgiełki liczony w wierzchołkach.

                #ifdef POTATO
                    varying vec3 vHazeSky;
                    uniform float uFogBrightness;
                    uniform float uAerialPerspective;
                    ${SKY_COLOR_GLSL}
                    ${AERIAL_SKY_GLSL}
                #endif`
            )
            .replace(
                '#include <color_vertex>',
                `#include <color_vertex>

                // Kolor zapisany jako pierwiastek (więcej odcieni
                // w ciemnych kolorach przy 8 bitach).

                vColor.rgb = mix(vColor.rgb * vColor.rgb,
                    surfaceAlbedo.rgb * surfaceAlbedo.rgb, uAtmosphericLight);
                float canopyPacked = surfaceAlbedo.a > 0.5 ? ${OPEN_CANOPY_PACKED.toFixed(1)}
                    : floor(surfaceAlbedo.a * 255.0 + 0.5) * 256.0 + canopyLow + 128.0;
                vFarCanopy = vec3(floor(canopyPacked / 1024.0),
                    mod(floor(canopyPacked / 32.0), 32.0), mod(canopyPacked, 32.0)) / 31.0;`
            )
            .replace(
                '#include <beginnormal_vertex>',
                `#include <beginnormal_vertex>

                // Normalna z siatki: 127 na osi ściany, +-1 na pozostałych -
                // w którą stronę od środka ściany leży róg (farSamples.js).

                vec3 farPacked = floor(objectNormal * 127.0 + 0.5);

                vec3 farAxis = step(vec3(64.0), abs(farPacked)) * sign(farPacked);

                vec3 farSpread = farPacked - farAxis * 127.0;

                objectNormal = farAxis;

                // Ścianka zwrócona w bok: w którą stronę (do maski chunków).

                vFarSide = farAxis.xz;

                // Odległość od gracza w poziomie (na płaskim świecie)
                // i zgięcie w kulę: kierunek i kąt od miejsca pod kamerą.

                vec3 farFlatWorld = (modelMatrix * vec4(position, 1.0)).xyz;

                // Znacznik rogu (farSamples.js, czwarta liczba koloru):
                // wierzch wody - na wysokości powierzchni bliskiej wody,
                // trochę niżej niż jej najniższa fala (na granicy chunków
                // z wodą daleka woda nie wystaje nad bliską); kurtyna.

                float farFlag = floor(color.a * 255.0 + 0.5);
                vFarTree = 0.0;
                if (uLeafSeason > 0.0 && farFlag < 255.0) {
                    if (farFlag > ${FAR_GRASS}.0 && farFlag <= ${FAR_GRASS + 7}.0) {
                        vColor.rgb = grassAtSeason(vColor.rgb, (farFlag - ${FAR_GRASS}.0) / 7.0);
                    }
                    else {
                        int palette = int(farFlag) - (farFlag >= ${FAR_LEAF}.0 ? ${FAR_LEAF} : ${FAR_CURTAIN_LEAF});
                        if (palette >= 0 && palette < ${LEAF_PALETTE_LIMIT}) {
                            vFarTree = 1.0;
                            vec4 leaf, tone;
                            leafData(palette, farFlatWorld.xz, leaf, tone);
                            vColor.rgb = leafAtSeason(vColor.rgb, vec3(1.0), leaf, tone, 1.0, true);
                        }
                    }
                }
                // 1: morze z pianą na grzbietach, -1: jezioro lub rzeka.
                // Boki i kurtyny nie odbijają nieba nawet na linii wody.
                vFarSeaSurface = farFlag < 1.0 && farAxis.y > 0.5
                    ? (abs(farFlatWorld.y - (uSeaLevel + 1.0)) < 0.6 ? 1.0 : -1.0) : 0.0;
                // Wodospad koduje odległość od progu w wolnym zakresie.
                if (abs(farFlag - 10.0) < 0.5 || abs(farFlag - 230.0) < 0.5)
                    vFarSeaSurface = -2.0 - color.r * 255.0;

                float farWaterDrop = farFlag < 75.0 ? ${(1 - WATER_SURFACE + WATER_WAVE_HEIGHT + 0.02).toFixed(4)} : 0.0;

                vFarCurtain = farFlag > 25.0 && farFlag < 175.0 ? 1.0 : 0.0;

                farFlatWorld.y -= farWaterDrop;

                // Kratka, do której należy ta ściana (trochę w głąb
                // słupka) - do różnej jasności kratek.

                vFarCell = (farFlatWorld - objectNormal * 0.05) / uCellSize;

                vec2 farOffset = farFlatWorld.xz - cameraPosition.xz;

                float farFlat = length(farOffset);

                vec2 farBendDir = farFlat > 0.001 ? farOffset / farFlat : vec2(1.0, 0.0);

                float farBendAngle = min(farFlat * uCurvature, 3.0);

                // Kierunek ściany obraca się razem z kulą.

                if (uCurvature > 0.0) {

                    float along = dot(objectNormal.xz, farBendDir);

                    float along2 = along * cos(farBendAngle) + objectNormal.y * sin(farBendAngle);

                    objectNormal = vec3(
                        objectNormal.x + farBendDir.x * (along2 - along),
                        -along * sin(farBendAngle) + objectNormal.y * cos(farBendAngle),
                        objectNormal.z + farBendDir.y * (along2 - along)
                    );

                }`
            )
            .replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>

                // Róg o pół piksela na zewnątrz ściany - bez prześwitów
                // między połączonymi ścianami.

                vec3 farGrow = farSpread * (0.5 * uPixelAngle * length(farFlatWorld - cameraPosition));

                // Do maski chunków - położenie bez odsunięcia: przy granicy
                // z chunkami odsunięty róg wycinałby piksele po tej stronie.

                vFarMaskXZ = farFlatWorld.xz;

                transformed.y -= farWaterDrop;

                transformed += farGrow;

                farFlatWorld += farGrow;

                vFarFlatXZ = farFlatWorld.xz;

                // Jak wysoko stoi słońce w tym miejscu kuli.

                vFarSunHeight = dot(vec3(farBendDir.x * sin(farBendAngle), cos(farBendAngle), farBendDir.y * sin(farBendAngle)), uSunDirection);

                // Kula: punkt na wysokości h nad morzem, kąt a od miejsca
                // pod kamerą (licząc tak, żeby przy ogromnej kuli nie
                // gubić dokładności).

                if (uCurvature > 0.0) {

                    float worldY = farFlatWorld.y;

                    float h = worldY - (uSeaLevel + 1.0);

                    float s = sin(farBendAngle);

                    float halfSin = sin(farBendAngle * 0.5);

                    float horizontal = s / uCurvature + h * s;

                    float bentY = (uSeaLevel + 1.0) + h * cos(farBendAngle) - 2.0 * halfSin * halfSin / uCurvature;

                    vec2 bentXZ = cameraPosition.xz + farBendDir * horizontal;

                    transformed.xz += bentXZ - farFlatWorld.xz;

                    transformed.y += bentY - worldY;

                }`
            )
            .replace(
                '#include <project_vertex>',
                `#include <project_vertex>
                vFarWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;

                #ifdef POTATO
                    vHazeSky = atmosphereFogColor(vFarWorld - cameraPosition, uAerialPerspective, uFogBrightness);
                #endif`
            );


        shader.fragmentShader = shader.fragmentShader
            .replace(
                '#include <common>',
                `#include <common>
                varying vec3 vFarWorld;
                varying float vFarTree;
                varying vec3 vFarCanopy;
                varying vec2 vFarFlatXZ;
                varying vec2 vFarMaskXZ;
                varying vec2 vFarSide;
                varying float vFarCurtain;
                varying float vFarSeaSurface;
                varying vec3 vFarCell;
                varying float vFarSunHeight;
                uniform float uFogBrightness;
                uniform float uTime;
                uniform float uPixelAngle;
                uniform float uCellSize;
                uniform float uNightDesaturation;
                uniform vec3 uNightTint;
                uniform vec3 uLodTint;
                uniform float uLodDebug;
                uniform vec2 uFarTileFade;
                ${CHUNK_MASK_GLSL}
                ${WATER_REFLECTION_GLSL}
                ${WATERFALL_AVERAGE_GLSL}
                ${SKY_COLOR_GLSL}
                ${AERIAL_SKY_GLSL}
                ${VIEW_GLSL}
                ${GLOBE_LIGHT_GLSL}
                ${METEOR_LIGHT_GLSL}
                ${FAR_TERRAIN_SHADOW_GLSL}
                ${CLOUD_SHADOW_GLSL}
                ${ICE_SURFACE_GLSL}
                ${SEA_CREST_GLSL}
                ${SEA_FOAM_GLSL}

                #ifndef USE_FAR_SHADOWS
                    uniform int uSunShadowLight;
                #endif
                ${SURFACE_LIGHTING_GLSL}
                ${CANOPY_LIGHTING_GLSL}

                #ifdef POTATO
                    varying vec3 vHazeSky;
                    #define HAZE_SKY vHazeSky
                #else
                    #define HAZE_SKY atmosphereFogColor(vFarWorld - cameraPosition, uAerialPerspective, uFogBrightness)
                #endif`
            )
            .replace(
                '#include <clipping_planes_fragment>',
                `#include <clipping_planes_fragment>

                // Tam, gdzie są prawdziwe chunki (z meshem), nic - one rysują
                // się na wierzchu; daleki teren nie wystaje spomiędzy nich.
                // Ścianka na granicy chunka liczy się po stronie słupka,
                // do którego należy: ścianka słupka w chunku bez meshu
                // zwrócona do prawdziwych chunków zostaje - patrząc z nich
                // (np. z góry między drzewami) widać ją, a nie niebo.

                float farFlat = length(vFarFlatXZ - cameraPosition.xz);

                vec2 farOwnershipXZ = vFarMaskXZ - vFarSide * 0.5;
                float farNoise = distanceLodNoise();
                if (chunkMeshed(farOwnershipXZ) && farNoise < effectiveFarLodHideWeight(farOwnershipXZ)) {
                    discard;
                }
                if ((uFarTileFade.y > 0.5 && farNoise >= uFarTileFade.x) ||
                    (uFarTileFade.y < -0.5 && farNoise < uFarTileFade.x)) discard;

                // Kurtyna (farSamples.js) - tylko zwrócona do prawdziwych
                // chunków.

                if (vFarCurtain > 0.5 && !chunkMeshed(vFarMaskXZ + vFarSide * 0.5)) {
                    discard;
                }

                // Za końcem dalekiego terenu - niebo (okrągły horyzont).
                // Z kulą Ziemi za nim: brzeg postrzępiony (stały wzór
                // w świecie), za nim widać kulę.

                float farEnd = uFarOuter;

                if (uGlobe > 0.0) {

                    vec2 cell = floor(vFarFlatXZ / 12.0);

                    float jag = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);

                    farEnd *= 1.0 - uGlobe * (0.03 + 0.2 * jag);

                }

                if (farFlat > farEnd) {
                    discard;
                }`
            )
            .replace(
                '#include <color_fragment>',
                `#include <color_fragment>

                // Mokra ziemia (weather/cloudShader.js): tam, gdzie pada
                // albo niedawno padało, teren ciemnieje - z daleka widać,
                // którędy przeszedł deszcz.
                float farSurfaceWater = vFarSeaSurface < -1.5 ? 0.0 : abs(vFarSeaSurface);
                diffuseColor.rgb *= 1.0 - 0.3 * groundWetness(vFarWorld) * (1.0 - farSurfaceWater);

                // Śnieg (1.14.0): ta sama pokrywa co na bliskich blokach -
                // z daleka widać białe góry nad zielonymi dolinami i to,
                // dokąd doszła zima. Płaty z grubego szumu; strome ściany
                // bieleją tylko trochę, woda wcale.
                if (uSnow.x > 0.0 && farSurfaceWater < 0.5 && vFarSeaSurface > -1.5) {

                    // Wysokość sprzed zgięcia horyzontu w kulę.
                    vec3 snowPoint = vec3(vFarMaskXZ.x, vFarCell.y * uCellSize, vFarMaskXZ.y);
                    float farSnow = vFarTree > 0.5 ? treeSnowAt(snowPoint) : snowCoverAt(snowPoint);

                    if (farSnow > 0.01) {

                        float farPatch = textureLod(uCloudNoise, vFarWorld.xz / 173.0, 0.0).a;
                        float farUp = smoothstep(0.35, 0.75, inverseTransformDirection(normalize(vNormal), viewMatrix).y);
                        float farWater = step(diffuseColor.r * 2.2 + 0.02, diffuseColor.b);

                        // (Ściany stopni bieleją w jednej czwartej - tyle, ile
                        // z bliska zajmuje ośnieżony pasek trawy na boku bloku.)
                        farSnow = smoothstep(farPatch * 0.85, farPatch * 0.85 + 0.2, farSnow * 1.08) * (1.0 - farWater);
                        float snowLight = mix(mix(0.25, 0.94, farUp), mix(0.43, 0.8, farUp), vFarTree);
                        diffuseColor.rgb = mix(diffuseColor.rgb, uSnowColor, farSnow * snowLight);

                    }

                }

                // Te same progi pienienia co na bliskich wodospadach.
                if (vFarSeaSurface < -1.5) {
                    float fall = -vFarSeaSurface - 2.0;
                    vec3 cascade = waterfallAverage(fall, vec3(${WATER_SHALLOW_RGB.join(', ')}));
                    #ifndef POTATO
                        float along = dot(vFarMaskXZ, abs(vFarSide.yx));
                        vec2 stream = vec2(along, vFarWorld.y + uTime * 2.3) / vec2(14.0, 68.0);
                        float lod = log2(max(1.0, 12.0 * uPixelAngle * distance(vFarWorld, cameraPosition)));
                        float streak = textureLod(uCloudNoise, stream, lod).a;
                        cascade *= 0.74 + 0.52 * streak;
                    #endif
                    diffuseColor.rgb = cascade;
                }

                // To samo pole piany w płaskich współrzędnych oceanu,
                // także tam, gdzie daleki teren zakrzywia się w kulę.
                float farFoam = 0.0;
                if (uSea.x > 0.01 && vFarSeaSurface > 0.5) {
                    float range = distance(vFarMaskXZ, cameraPosition.xz);
                    float crest = range < 220.0 ? seaCrest(vFarMaskXZ, uTime, uSea.yz) : 0.0;
                    farFoam = seaFoamAt(uCloudNoise, vFarMaskXZ, uSea.yz, uTime, uSea.x, crest, range);
                    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.94, 0.97), farFoam * 0.9);
                }

                // Kolumna i poziom wody sprzed wygięcia terenu w kulę.
                // Również duża, scalona ściana odczytuje lód co blok.
                float farIce = 0.0;
                float farIceSnow = 0.0;
                if (farSurfaceWater > 0.5 && uIceActive > 0.0) {
                    float y = floor(vFarCell.y * uCellSize) + ${WATER_SURFACE.toFixed(4)};
                    vec3 surface = vec3(vFarMaskXZ.x, y, vFarMaskXZ.y);
                    farIce = surfaceIceAt(surface);
                    if (farIce > 0.0) {
                        vec3 ray = surface - cameraPosition;
                        float footprint = uPixelAngle * dot(ray, ray) / max(abs(ray.y), 0.01);
                        vec3 ice = iceAlbedo(surface, farIce, footprint, farIceSnow);
                        diffuseColor.rgb = mix(diffuseColor.rgb, ice, iceFilm(farIce));
                        farFoam *= 1.0 - iceFilm(farIce);
                    }
                }

                // Klasyczny widok: każda kratka trochę jaśniejsza albo
                // ciemniejsza. Atmosfera używa czystego albedo tekstur.

                vec3 farCellIndex = mod(floor(vFarCell), 509.0);

                float farCellNoise = fract(sin(dot(farCellIndex, vec3(12.9898, 78.233, 37.719))) * 43758.5453);

                float farVariation = ${(1 - CELL_VARIATION).toFixed(3)} + ${(2 * CELL_VARIATION).toFixed(3)} * farCellNoise;

                diffuseColor.rgb *= mix(farVariation, 1.0, max(uAtmosphericLight, farSurfaceWater));

                diffuseColor.rgb *= mix(vec3(1.0), uLodTint, uLodDebug);`
            )
            .replace(
                '#include <lights_fragment_begin>',
                `// Cień chmur (weather/cloudShader.js) sunie po dalekim terenie
                // tak samo jak po bliskim.

                float farSun = cloudShadowAt(vFarWorld);

                #ifdef USE_FAR_SHADOWS

                    // Daleka mapa cieni (src/rendering/Shadows.js): góry
                    // rzucają cień na doliny - słońce świeci tylko tam,
                    // dokąd dochodzą jego promienie.

                    farSun *= farTerrainSun(vFarWorld, inverseTransformDirection(normal, viewMatrix));

                #endif

                ${THREE.ShaderChunk.lights_fragment_begin.replace(
                    'getDirectionalLightInfo( directionalLight, directLight );',
                    `getDirectionalLightInfo( directionalLight, directLight );
                    directLight.color *= ( UNROLLED_LOOP_INDEX == uSunShadowLight ) ? farSun : 1.0;`
                )}`
            )
            .replace(
                '#include <lights_fragment_end>',
                `#if defined(RE_IndirectDiffuse)
                    float canopyEnergy = max(vFarCanopy.r, max(vFarCanopy.g, vFarCanopy.b));
                    vec3 canopyHue = vFarCanopy / max(canopyEnergy, 0.0001);
                    irradiance *= mix(1.0, canopyEnergy, uAtmosphericLight) * canopySkyTint(canopyHue);
                #endif
                #include <lights_fragment_end>`
            )
            .replace(
                '#include <opaque_fragment>',
                `float nightDesaturation = uNightDesaturation;

                // Wygięty w kulę (kosmos): tam, gdzie jest inna pora dnia
                // niż u gracza, jaśniej albo ciemniej (jak na kuli Ziemi).

                if (uCurvature > 0.0) {

                    float hereSun = vFarSunHeight;
                    float playerSun = uSunDirection.y;

                    vec3 farNormal = inverseTransformDirection(normal, viewMatrix);

                    float extraSky = daylightAmbient(hereSun) - daylightAmbient(playerSun);
                    float extraSun = (daylightSun(hereSun) - daylightSun(playerSun)) * max(dot(farNormal, uSunDirection), 0.0);
                    if (uLightingNatural > 0.5) {
                        diagnosticSky = max(diagnosticSky + diffuseColor.rgb * extraSky * RECIPROCAL_PI * uLightingComponents.z, vec3(0.0));
                        diagnosticSun = max(diagnosticSun + diffuseColor.rgb * extraSun * RECIPROCAL_PI * uLightingComponents.x, vec3(0.0));
                        outgoingLight = diagnosticSky + diagnosticSun + diagnosticMoon;
                    } else {
                        outgoingLight = max(outgoingLight + diffuseColor.rgb * (extraSky + extraSun) * RECIPROCAL_PI, vec3(0.0));
                    }

                    if (uLightingNatural < 0.5) nightDesaturation = clamp(nightDesaturation + daylightNight(hereSun) - daylightNight(playerSun), 0.0, 1.0);

                }

                // Siatka wysokości nie przenosi lokalnych źródeł,
                // światła rozproszonego od sąsiadów ani emisji.
                outgoingLight = surfaceRadiance(diffuseColor.rgb, outgoingLight,
                    vec3(0.0), vec3(0.0), vec3(0.0),
                    nightDesaturation, uNightTint, uAtmosphericLight);

                // Kula ognia meteorytu oświetla też daleki teren.

                outgoingLight += surfaceLocalRadiance(diffuseColor.rgb, meteorLight(vFarWorld, inverseTransformDirection(normal, viewMatrix)));

                outgoingLight = applyBrightness(outgoingLight, diffuseColor.rgb);

                if (farSurfaceWater > 0.5 && uUnderwater < 0.5 && uLodDebug < 0.5) {
                    vec3 offset = vFarWorld - cameraPosition;
                    float range = max(length(offset), 0.001);
                    vec3 ray = offset / range;
                    vec3 waterNormal = inverseTransformDirection(normal, viewMatrix);
                    #ifndef POTATO
                        // Zmarszczki przesuwają się po tafli. Wielkość
                        // piksela na wodzie rośnie przy horyzoncie.
                        float footprint = uPixelAngle * range / max(dot(-ray, waterNormal), 0.01);
                        float lod = log2(max(1.0, footprint * 4.0));
                        vec2 uv = (vFarMaskXZ - vec2(0.17, 0.12) * uTime) / vec2(91.0, 39.0);
                        vec2 ripple = textureLod(uCloudNoise, uv, lod).ar - 0.5;
                        ripple *= 0.36 * (1.0 - smoothstep(1.0, 3.5, footprint)) * (1.0 - iceFilm(farIce));
                        waterNormal = normalize(waterNormal + vec3(ripple.x * 0.11, 0.0, ripple.y * 0.13));
                    #endif
                    float facing = clamp(dot(-ray, waterNormal), 0.0, 1.0);
                    vec3 reflected = reflect(ray, waterNormal);
                    #ifdef POTATO
                        vec3 waterSky = mix(uSkyHorizon, uSkyZenith, sqrt(max(reflected.y, 0.0)));
                    #else
                        vec3 waterSky = skyColor(reflected);
                        float sun = max(dot(reflected, uSunDirection), 0.0);
                        waterSky += uSunHalo * (2.5 * pow(sun, 620.0)) * smoothstep(0.0, 0.1, uSunDirection.y) * farSun;
                    #endif
                    if (uCurvature > 0.0) waterSky *= hazeScale(vFarSunHeight);
                    #ifndef POTATO
                        waterSky = waterReflection(waterSky, vFarWorld.xz, vFarWorld.y, ripple);
                    #endif
                    // Składową odbitą dokłada installLightingDiagnostics
                    // także w widoku izolującym odblaski materiału.
                    float fresnel = ${WATER_FRESNEL_GLSL};
                    fresnel *= (1.0 - farFoam) * uLightingMaterial.y;
                    fresnel *= iceReflection(farIce, farIceSnow);
                    outgoingLight *= 1.0 - fresnel;
                    diagnosticSpecular += waterSky * fresnel;
                }

                #include <opaque_fragment>`
            )
            .replace(
                '#include <fog_fragment>',
                `vec3 farDirection = vFarWorld - cameraPosition;

                vec3 hazeSky = HAZE_SKY;

                // Na kuli (kosmos): mgiełka ciemnieje tam, gdzie jest noc.

                if (uCurvature > 0.0) {
                    hazeSky *= hazeScale(vFarSunHeight);
                }

                float haze = atmosphereHaze(farDirection, 1.0, farHaze(farDirection));

                // Deszcz nad dalekim terenem zasnuwa go szarą zasłoną -
                // z daleka widać, gdzie pada (weather/cloudShader.js).
                // Ten sam szary kolor co zasłona pod chmurą na niebie, więc
                // kurtyna deszczu sięga od chmury do samej ziemi.
                float farRain = rainAt(vFarWorld) * smoothstep(250.0, 1300.0, length(farDirection.xz));

                hazeSky = mix(hazeSky, uRainVeilColor, min(1.0, farRain * 1.6));
                haze = mix(haze, 1.0, 0.78 * farRain);

                // Pył nad dalekim terenem (od 1.15.0): burza piaskowa
                // i ściana pyłu zasłaniają go płową zasłoną - dołem ciemną,
                // jak ściana na niebie nad nim. Liczy się pył tam, gdzie
                // jest teren, i w połowie drogi do niego.
                if (uDust.x > 0.5) {

                    float farDust = max(dustAt(vFarWorld), dustAt(vec3(cameraPosition.xz + farDirection.xz * 0.5, 0.0).xzy));

                    farDust = dustDensity(farDust) * smoothstep(120.0, 900.0, length(farDirection.xz));
                    hazeSky = mix(hazeSky, mix(uDustShade, uDustColor, 0.3), min(1.0, farDust * 1.5));
                    haze = mix(haze, 1.0, 0.92 * min(1.0, farDust * 1.4));

                }

                // Daleki teren i jego woda używają tej samej absorpcji
                // pod wodą co bliskie powierzchnie. Baza A/B bez zmian.
                if (uUnderwater > 0.5 && aerialPerspectiveEnabled()) {
                    float waterFog = 1.0 - exp(-length(farDirection) * uUnderwaterDensity);
                    haze = mix(haze, waterFog, clamp(uAerialPerspective, 0.0, 1.0));
                    hazeSky = mix(hazeSky, uUnderwaterColor, clamp(uAerialPerspective, 0.0, 1.0));
                }

                gl_FragColor.rgb = mix(
                    gl_FragColor.rgb,
                    linearToOutputTexel(vec4(hazeSky, 1.0)).rgb,
                    haze
                );`
            );

        installLightingDiagnostics(shader, { visibility: '\n#ifdef USE_FAR_SHADOWS\nfarSun\n#else\n1.0\n#endif\n' });

    };


    return material;

}


// Materiał dla każdej dokładności (indeks = poziom: 0 - kratka 1 blok).

const farMaterials = Array.from({ length: LEVELS }, (_, level) => createFarTerrainMaterial(level));
const tileMaterials = new Set();
const steadyFade = { value: new THREE.Vector2(1, 0) };

// Każda zmiana zasięgu używa jednego zegara i dwóch przeciwnych masek.
// Wystarczą trzy materiały na poziom szczegółowości, niezależnie od
// liczby kafelków. Three może posortować je razem i wysłać wspólne
// parametry oświetlenia tylko raz, także przy rysowaniu odbicia.
function setTilePhase(terrain, tile, direction) {
    if (!tile.fade) return;
    if (!direction) {
        tile.fade = steadyFade;
        if (tile.material) tile.mesh.material = tile.material;
        return;
    }
    const fades = terrain.tileFades ??= {
        entering: { value: new THREE.Vector2(0, 1) },
        leaving: { value: new THREE.Vector2(0, -1) }
    };
    tile.fade = direction > 0 ? fades.entering : fades.leaving;
    tile.fade.value.x = 0;
    if (!tile.material) return;
    const level = levelOf(tile.spacing);
    const cache = terrain.transitionMaterials ??= new Map();
    const key = direction * (level+1);
    let material = cache.get(key);
    if (!material) {
        material = createFarTerrainMaterial(level, tile.fade);
        material.defines = { ...tile.material.defines };
        tileMaterials.add(material);
        cache.set(key, material);
    }
    tile.mesh.material = material;
}


function levelOf(spacing) {

    return Math.max(0, Math.min(LEVELS - 1, Math.round(Math.log2(spacing))));

}

// Quadtree leaves never overlap. Sum their intersections instead of building
// a full-world coverage grid: incoming rectangles may extend into a previously
// omitted inner ring or beyond the old horizon. Those pixels have no outgoing
// owner, so fading the whole new tile from zero would reveal holes.
function tileFullyCovered(tile, previous) {
    let covered = 0;
    for (const old of previous) {
        const width = Math.min(tile.x0 + tile.size, old.x0 + old.size) - Math.max(tile.x0, old.x0);
        const depth = Math.min(tile.z0 + tile.size, old.z0 + old.size) - Math.max(tile.z0, old.z0);
        if (width > 0 && depth > 0) covered += width * depth;
    }
    return covered >= tile.size * tile.size;
}


// Kolor (liniowy, 0-1) jako pierwiastek w bajcie (shader podnosi do
// kwadratu - więcej odcieni w ciemnych kolorach).

function colorByte(value) {

    return Math.round(Math.sqrt(Math.min(1, Math.max(0, value))) * 255);

}


// Aktywny snapshot cieni ma wyłączny dostęp do maski i materiału z puli.
// Nie czyta zmieniającej się maski widocznej sceny podczas budowy mapy.
function createFarShadowMaterial(mask, origin, center, outer) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uChunkMask: { value: mask },
            uChunkMaskOrigin: { value: origin },
            uFarCenter: { value: center },
            uFarOuter: { value: outer },
            uDistanceLodEnabled: { value: viewUniforms.uDistanceLodEnabled.value },
            uDistanceLodStart: { value: viewUniforms.uDistanceLodStart.value },
            uDistanceLodEnd: { value: viewUniforms.uDistanceLodEnd.value },
            uDistanceLodCenter: { value: viewUniforms.uDistanceLodCenter.value.clone() }
        },
        vertexShader: `
            attribute vec4 shadowPosition;
            varying vec2 vFarMaskXZ;
            varying vec2 vFarSide;
            void main() {
                // W jest prawdziwym dołem ściany: fartuch zasłaniający
                // szczeliny LOD nie może przedłużać cienia w dół.
                vec3 p = shadowPosition.xyz;
                p.y = max(p.y, shadowPosition.w);
                vec3 packed = floor(normal * 127.0 + 0.5);
                vFarSide = (step(vec3(64.0), abs(packed)) * sign(packed)).xz;
                vFarMaskXZ = (modelMatrix * vec4(p, 1.0)).xz;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            }
        `,
        fragmentShader: `
            ${CHUNK_MASK_GLSL}
            uniform vec2 uFarCenter;
            uniform float uFarOuter;
            varying vec2 vFarMaskXZ;
            varying vec2 vFarSide;
            void main() {
                vec2 ownership = vFarMaskXZ - vFarSide * 0.5;
                if ((chunkMeshed(ownership) && distanceLodNoise() < effectiveFarLodHideWeight(ownership)) ||
                    length(vFarMaskXZ - uFarCenter) > uFarOuter) discard;
            }
        `,
        colorWrite: false
    });
}

function acquireFarShadowResources(pool, origin, center, outer) {
    let resources = pool.find(entry => !entry.busy);
    if (!resources) {
        const mask = new THREE.DataTexture(chunkMaskData.slice(), CHUNK_MASK_SIZE, CHUNK_MASK_SIZE,
            THREE.RedFormat, THREE.UnsignedByteType);
        mask.magFilter = mask.minFilter = THREE.NearestFilter;
        mask.needsUpdate = true;
        resources = {
            busy: false,
            mask,
            material: createFarShadowMaterial(mask, origin.clone(), center.clone(), outer)
        };
        pool.push(resources);
    } else {
        // Ta sama tekstura nie wymaga kolejnej alokacji ani wysłania do GPU,
        // jeśli między snapshotami zmieniła się wyłącznie kamera światła.
        const data = resources.mask.image.data;
        for (let i = 0; i < data.length; i++) {
            if (data[i] === chunkMaskData[i]) continue;
            data.set(chunkMaskData);
            resources.mask.needsUpdate = true;
            break;
        }
        const uniforms = resources.material.uniforms;
        uniforms.uChunkMaskOrigin.value.copy(origin);
        uniforms.uFarCenter.value.copy(center);
        uniforms.uFarOuter.value = outer;
        for (const key of ['uDistanceLodEnabled', 'uDistanceLodStart', 'uDistanceLodEnd']) {
            uniforms[key].value = viewUniforms[key].value;
        }
        uniforms.uDistanceLodCenter.value.copy(viewUniforms.uDistanceLodCenter.value);
    }
    resources.busy = true;
    return resources;
}

function disposeFarGeometry(bundle) {
    bundle.geometry.dispose();
    bundle.shadowGeometry.dispose();
}

function retireFarGeometry(bundle) {
    if (!bundle) return;
    bundle.retired = true;
    if (bundle.references === 0) disposeFarGeometry(bundle);
}


// Bufory do składania siatki kafelka w grze (wspólne - kafelki
// powstają po kolei).

let scratch = createMeshScratch(DETAIL.cells);

// ------------------------------------------------------------

// Również w kolejce z setkami kafli nie tworzymy dla każdego osobnej tablicy.
function availableWorker(workers) {
    let best;
    if (workers) for (const worker of workers) {
        if (worker.ready && (!best || worker.busy < best.busy)) best = worker;
    }
    return best;
}

export class FarTerrain {

    // world - świat (generator terenu, chunki zmienione przez gracza)

    constructor(world, days = null) {

        this.world = world;
        this.pixelAngle = pixelAngle;
        this.viewUniforms = viewUniforms;
        this.meshBufferBytes = 0;

        this.generator = world.generator;


        this.scene = new THREE.Scene();
        // Korzeń zostaje w (0,0,0). Three nadal odświeża nowe kafle i światła,
        // ale nie wymusza mnożenia macierzy wszystkich stałych kafli co przebieg.
        this.scene.matrixAutoUpdate = false;

        this.camera = new THREE.PerspectiveCamera();


        // Promień prawdziwych chunków i koniec dalekiego terenu (bloki).

        this.inner = 48;
        this.outer = 0;


        // Kafelki: klucz "kratki:kratka:x:z" -> kafelek
        // { key, cells, spacing, x0, z0, size, distance, raw, pending,
        //   mesh, stale, usedAt }
        // raw - wysokości i rodzaje kratek z generatora (z wątku).

        this.tiles = new Map();

        // Kafelki, które powinny być widoczne (najbliższe najpierw)
        // i te, które naprawdę są w scenie.

        this.wanted = [];
        this.shown = new Set();
        this.retiring = new Set();
        this.coverageVersion = 0;
        this.shadowRevision = 0;
        this.shadowSnapshots = new Set();
        this.shadowResourcePool = [];
        this.shadowCenter = new THREE.Vector2();
        this.lodSplits = new Set();

        // Czy pokazany jest już pełny zestaw (do tego czasu kafelki
        // pojawiają się po kolei, najbliższe najpierw).

        this.complete = false;

        this.center = null;

        this.frame = 0;

        // Kolorowanie kafelków według dokładności (/horyzont lod).

        this.debugLod = false;

        // Jak dokładne są kafelki (tryb ziemniaka - mniej kratek).

        this.detail = DETAIL;


        // Wątki liczące kafelki (bez nich - po kawałku w grze):
        // [{ worker, ready, busy }], zlecenia: numer -> { tile, entry }.

        this.workers = [];

        this.requests = new Map();

        this.nextRequest = 1;

        this.startWorkers();


        // Kolory czekają na policzenie średnich kolorów tekstur.

        this.colorsReady = false;

        // Shadery gry i menu mają wspólne uniformy. Pierwsza klatka
        // uwzględnia dzień z zapisu, a wejście do menu wyłącza pory.
        setLeafSeason(days);

        atlasAveragesReady.then(() => this.prepareColors());


        // Chunk zmieniony przez gracza znika z pamięci - kafelki nad
        // nim trzeba przebudować, żeby pokazały jego nowy kształt.

        this.changedChunks = new Map();
        world.onFarChunkChanged = (cx, cz, modified = true) => {
            const key = world.chunkKey(cx, cz);
            if (!this.changedChunks.get(key)?.[2]) this.changedChunks.set(key, [cx, cz, modified]);
        };

    }


    // Osobne wątki, każdy z własnym generatorem (ten sam typ terenu
    // i seed). Gdy przeglądarka ich nie uruchomi - liczymy w grze.

    startWorkers() {

        const cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 2;

        const count = Math.max(1, Math.min(MAX_WORKERS, cores - 2));

        this.workersStarted = performance.now();

        for (let n = 0; n < count; n++) {

            try {

                const worker = new Worker(new URL('./FarTerrainWorker.js', import.meta.url), { type: 'module' });

                const entry = { worker, ready: false, busy: 0 };

                worker.onmessage = (event) => this.onWorkerMessage(entry, event.data);

                worker.onerror = (event) => this.stopWorker(entry, event);

                this.workers.push(entry);

            }
            catch (error) {

                console.warn('Daleki teren liczy się bez osobnego wątku:', error?.message ?? error);

                break;

            }

        }

    }


    // Wątek nie działa - jego kafelki policzy inny albo gra.

    stopWorker(entry, reason) {

        console.warn('Wątek dalekiego terenu zatrzymany:', reason?.message ?? reason);

        entry.worker.terminate();

        this.workers = this.workers.filter((other) => other !== entry);

        for (const [id, request] of this.requests) {

            if (request.entry === entry) {

                if (request.overlay) request.tile.overlayPending = 0;
                else request.tile.pending = 0;

                this.requests.delete(id);

            }

        }

    }


    onWorkerMessage(entry, message) {

        // Wątek wczytany - dopiero teraz można mu coś zlecić.

        if (message.type === 'ready') {

            entry.worker.postMessage({
                type: 'init', terrain: this.world.terrain, seed: this.world.seed, naturalTrees: this.world.naturalTrees
            });

            entry.ready = true;

            this.sendPalette(entry);

            return;

        }

        if (message.type !== 'tile' && message.type !== 'overlay') {
            return;
        }

        const request = this.requests.get(message.id);

        this.requests.delete(message.id);

        entry.busy = Math.max(0, entry.busy - 1);

        const tile = request?.tile;
        if (message.type === 'overlay') {
            if (tile && tile.overlayPending === message.id) {
                tile.overlayPending = 0;
                if (request.version === (tile.sourceVersion ?? 0)) {
                    tile.workerMesh = message.mesh;
                    tile.workerVersion = request.version;
                }
            }
            return;
        }

        if (!tile || tile.pending !== message.id) {
            return;
        }

        tile.pending = 0;

        tile.raw = { heights: message.heights, kinds: message.kinds, materialIds: message.materialIds,
            waterDepths: message.waterDepths, vegetation: message.vegetation };

        tile.workerMesh = request.version === (tile.sourceVersion ?? 0) ? message.mesh : null;
        tile.workerVersion = request.version;

        tile.stale = true;

    }


    // Kolory kratek dla wątków (siatki składają wtedy one).

    sendPalette(only = null) {

        if (!this.kindColors) {
            return;
        }

        for (const entry of only ? [only] : this.workers) {

            if (entry.ready) {
                entry.worker.postMessage({ type: 'palette', colors: this.kindColors, albedo: this.surfaceAlbedoPalette });
            }

        }

    }


    // Kolory kratek: wierzch i boki dla każdego rodzaju powierzchni
    // (średnie kolory tekstur), w bajtach dla siatki.

    prepareColors() {

        const colors = {};

        for (const name of Object.keys(FALLBACK_COLORS)) {
            colors[name] = getAtlasAverage(name) ?? FALLBACK_COLORS[name];
        }

        colors.water = colors.water.clone().multiply(FAR_WATER_TINT);


        const top = new Map();
        const side = new Map();

        top.set('grass', colors.grass_top);
        side.set('grass', colors.grass_side);

        top.set('rock', colors.stone);
        side.set('rock', colors.stone);

        top.set('sand', colors.sand);
        side.set('sand', colors.sand);
        for (const name of ['gravel', 'mud']) {
            top.set(name, colors[name]);
            side.set(name, colors[name]);
        }

        top.set('water', colors.water);
        side.set('water', colors.water);

        top.set('snow', colors.snow);
        side.set('snow', colors.snow);


        // Trawa w kolorze klimatu (tylko zielony wierzch - jak shader
        // bloków; bok trawy to głównie ziemia).

        for (const [kind, tint] of Object.entries(FAR_GRASS_TINTS)) {

            colors[kind] = colors.grass_top.clone().multiply(new THREE.Color(...tint));

            top.set(kind, colors[kind]);
            side.set(kind, colors.grass_side);

        }


        // Skały: średni kolor tekstury wierzchu i boku bloku.

        for (const rock of ROCK_KINDS) {

            const textures = getBlockDefinition(rock)?.textures ?? {};

            colors[rock] = getAtlasAverage(textures.top ?? textures.all) ?? colors.stone;

            top.set(rock, colors[rock]);
            side.set(rock, getAtlasAverage(textures.side ?? textures.all) ?? colors[rock]);

        }


        // Korony drzew: średni kolor liści gatunku, trochę ciemniej.

        // Siatki przechowują kolor bazowy. Pora zmienia go w shaderze.
        for (const leaves of LEAF_KINDS) {

            colors[leaves] = (getAtlasAverage(leaves) ?? FALLBACK_COLORS.grass_top).clone().multiplyScalar(FAR_LEAVES_SHADE);

            top.set(leaves, colors[leaves]);
            side.set(leaves, colors[leaves].clone().multiplyScalar(FAR_LEAVES_SIDE_SHADE));

        }


        // Bajty: [wierzch r g b, góra boku r g b, dół boku r g b] na rodzaj.

        this.kindColors = new Uint8Array(KINDS.length * 9);

        KINDS.forEach((kind, index) => {

            const t = top.get(kind) ?? colors.stone;
            const s = side.get(kind) ?? t;

            const u = kind === 'grass' || GRASS_KINDS.includes(kind) ? s.clone().lerp(t, GRASS_SIDE_FRINGE) : s;

            const bytes = [
                t.r, t.g, t.b,
                u.r, u.g, u.b,
                s.r * SIDE_SHADE, s.g * SIDE_SHADE, s.b * SIDE_SHADE
            ];

            bytes.forEach((value, c) => {
                this.kindColors[index * 9 + c] = colorByte(value);
            });

        });

        // Atmosfera: te same tekstury ścian i liniowe średnie co bliskie
        // bloki. Cień boku/korony i wariacja LOD nie są częścią albedo.
        // Osobna paleta zachowuje dawny wygląd modelu klasycznego.
        this.surfaceAlbedoPalette = new Uint8Array(SURFACE_MATERIAL_COUNT * 18);
        for (let id = 0; id < SURFACE_MATERIAL_COUNT; id++) {
            const type = surfaceMaterialType(id);
            const tint = FAR_GRASS_TINTS[type];
            const definition = getBlockDefinition(tint ? 'grass' : type);
            for (let face = 0; face < SURFACE_FACE_NAMES.length; face++) {
                const name = SURFACE_FACE_NAMES[face];
                const texture = definition ? getSurfaceFaceTexture(definition.textures, name) : 'stone';
                const average = (getAtlasAverage(texture) ?? colors.stone).clone();
                if (tint && name === 'top') average.multiply(new THREE.Color(...tint));
                for (const [channel, value] of average.toArray().entries()) {
                    this.surfaceAlbedoPalette[id * 18 + face * 3 + channel] = colorByte(value);
                }
            }
        }


        // Kolory po nazwie (kula Ziemi z kosmosu - GlobeMap.js).

        this.baseColors = colors;
        this.globeColors = { ...colors };
        for (const kind of ['grass_top', ...GRASS_KINDS, ...LEAF_KINDS]) this.globeColors[kind] = colors[kind].clone();
        this.globePhase = null;

        this.colorsReady = true;

        this.sendPalette();

        this.rebuildAll(false);

    }


    // Mapa z kosmosu używa palety CPU. Liczymy ją dopiero przy odczycie,
    // bez wpływu na bufory i kolejkę kafli horyzontu.
    get colors() {
        if (!this.colorsReady || !leafSeasonUniforms.uLeafSeason.value) return this.baseColors;
        const phase = leafSeasonUniforms.uLeafPhase.value;
        if (phase !== this.globePhase) {
            const tone = leafSeasonUniforms.uGrassTone.value;
            for (const kind of ['grass_top', ...GRASS_KINDS]) {
                const strength = kind === 'grass_top' ? 1 : (farSeasonFlags[surfaceMaterialId(kind)] - FAR_GRASS) / 7;
                const c = this.baseColors[kind];
                const light = (0.3 * c.r + 0.59 * c.g + 0.11 * c.b) * strength;
                const base = 1 - strength * tone.w;
                this.globeColors[kind].setRGB(base * c.r + tone.x * light, base * c.g + tone.y * light, base * c.b + tone.z * light);
            }
            for (const kind of LEAF_KINDS) {
                seasonLeafColor(this.baseColors[kind], kind.replace(/_leaves$/, ''), phase, this.globeColors[kind], false, true);
            }
            this.globePhase = phase;
        }
        return this.globeColors;
    }


    // Daleki teren jest rysowany, gdy sięga wyraźnie dalej niż
    // prawdziwe chunki.

    get active() {

        return this.outer > this.inner + 32;

    }


    setRange(inner, outer) {

        outer = Math.min(outer, this.detail?.maxDistance ?? Infinity);

        if (inner === this.inner && outer === this.outer) {
            return;
        }

        this.inner = inner;
        this.outer = outer;
        if (this.world) this.world.farLayerTracking = this.active && this.layerSpacing() > 0;
        this.shadowRevision++;

        // Inne kafelki będą potrzebne - wybieramy je od nowa.

        this.center = null;

        if (!this.active) {
            this.hideAll();
        }

    }

    // --------------------------------------------------------
    // CO KLATKĘ: wybór kafelków i budowanie brakujących
    // --------------------------------------------------------

    update(cameraPosition, nearDeadline = Infinity, mirrorDue = false) {

        this.frame++;
        if (this.changedChunks?.size) {
            for (const [cx, cz, modified] of this.changedChunks.values()) this.invalidateChunk(cx, cz, modified);
            this.changedChunks.clear();
        }
        this.updateTileFade();
        this.shadowCenter.set(cameraPosition.x, cameraPosition.z);

        if (!this.active || !this.colorsReady) {
            return;
        }

        this.updateMask(cameraPosition);


        // Wysokość kamery nad terenem (z wysoka bliskie kafelki są
        // daleko, więc mogą być mniej dokładne).

        // (Nad najwyższym terenem świata - generator.top; od 1.44.0 świat ma
        // 346 bloków, a teren starych światów kończy się na 128.)
        const height = Math.max(0, cameraPosition.y - (this.generator.top ?? CHUNK_HEIGHT));

        if (
            !this.center ||
            Math.hypot(cameraPosition.x - this.center.x, cameraPosition.z - this.center.z) > RECENTER_DISTANCE ||
            Math.abs(height - this.center.height) > Math.max(32, this.center.height * 0.25)
        ) {

            this.center = { x: cameraPosition.x, z: cameraPosition.z, height };

            const previous = this.wanted;
            this.wanted = this.selectTiles(this.center);
            for (const tile of previous) {
                if (tile.sourceJob && !this.wanted.includes(tile)) tile.sourceJob = null;
            }

        }


        // Brakujące i nieaktualne kafelki, najbliższe najpierw: najpierw
        // wysokości kratek (wątek albo po kawałku tutaj), potem siatka.

        // Nie kumuluj nadmiarowej pracy przy scalaniu, odbiciach i dostarczaniu
        // danych do GPU. Zachowaj postęp przy ruchu i normalny budżet co 4 kroki.
        const now = performance.now();
        const allowance = mirrorDue ? BUILD_BUDGET_MS * .5 : BUILD_BUDGET_MS;
        const deadline = (this.frame & 3) === 0 ? now + BUILD_BUDGET_MS
            : Math.max(now + .6, Math.min(now, nearDeadline) + allowance);

        let missing = 0;

        for (const tile of this.wanted) {

            tile.usedAt = this.frame;

            if (tile.mesh && !tile.stale) {
                continue;
            }

            if (!tile.raw) {

                this.requestSamples(tile, deadline);

                if (!tile.raw) {

                    if (!tile.mesh) {
                        missing++;
                    }

                    continue;

                }

            }

            if (performance.now() >= deadline) {

                if (!tile.mesh) {
                    missing++;
                }

                continue;

            }

            this.buildMesh(tile, deadline);
            if (!tile.mesh) missing++;

        }


        // Nowy zestaw kafelków pokazujemy dopiero, gdy jest gotowy cały
        // (do tego czasu zostaje stary - kafelki leżą zawsze w tych samych
        // miejscach świata, więc stary zestaw nadal pasuje). Na początku
        // (nic jeszcze nie widać) - po kolei, co już jest.

        if (missing === 0) {

            this.showWanted();

            this.complete = true;

        }
        else if (!this.complete) {

            this.showReady();

        }

    }


    // Maska chunków z meshem wokół gracza (viewUniforms.js)
    // - od nowa, gdy zmienił się zestaw meshy albo gracz przeszedł dalej.

    updateMask(cameraPosition) {

        const world = this.world;

        const ox = Math.floor(cameraPosition.x / CHUNK_SIZE) - (CHUNK_MASK_SIZE >> 1);
        const oz = Math.floor(cameraPosition.z / CHUNK_SIZE) - (CHUNK_MASK_SIZE >> 1);

        const origin = chunkMaskUniforms.uChunkMaskOrigin.value;
        const originChanged = origin.x !== ox || origin.y !== oz;

        const version = world.meshVersion ?? 0;

        if (!originChanged && version === this.maskVersion &&
            this.maskCoverageVersion === this.coverageVersion) {
            return;
        }

        this.maskVersion = version;
        this.maskCoverageVersion = this.coverageVersion;

        origin.set(ox, oz);

        // Only a fully built, shown far tile may replace detailed fragments.
        // Its coverage is independent of new near meshes. Reuse these 16 KiB
        // while chunks stream in, instead of walking all far rectangles again
        // for every meshVersion. Keep the exact same full-cell edge rule.
        const coverage = this.coverageMask ??= new Uint8Array(chunkMaskData.length);
        if (this.coverageMaskX !== ox || this.coverageMaskZ !== oz ||
            this.coverageMaskVersion !== this.coverageVersion) {
            coverage.fill(0);
            for (const tile of this.shown) {
                if (!tile.mesh) continue;
                const x0 = Math.max(0, Math.ceil(tile.x0 / CHUNK_SIZE) - ox);
                const z0 = Math.max(0, Math.ceil(tile.z0 / CHUNK_SIZE) - oz);
                const x1 = Math.min(CHUNK_MASK_SIZE, Math.floor((tile.x0 + tile.size) / CHUNK_SIZE) - ox);
                const z1 = Math.min(CHUNK_MASK_SIZE, Math.floor((tile.z0 + tile.size) / CHUNK_SIZE) - oz);
                if (x0 >= x1 || z0 >= z1) continue;
                for (let z = z0; z < z1; z++) coverage.fill(1, z * CHUNK_MASK_SIZE + x0, z * CHUNK_MASK_SIZE + x1);
            }
            this.coverageMaskX = ox;
            this.coverageMaskZ = oz;
            this.coverageMaskVersion = this.coverageVersion;
        }

        const nextMask = this.nextMask ??= new Uint8Array(chunkMaskData.length);
        nextMask.fill(0);
        for (const chunk of world.chunks.values()) {
            const i = chunk.cx - ox;
            const j = chunk.cz - oz;
            if (chunk.mesh && i >= 0 && j >= 0 && i < CHUNK_MASK_SIZE && j < CHUNK_MASK_SIZE) {
                const at = j * CHUNK_MASK_SIZE + i;
                nextMask[at] = coverage[at] ? 255 : 128;
            }
        }

        // Replacing a mesh (light, foliage detail or editing) often preserves
        // its coverage. Keep the uploaded mask and far shadow revision intact
        // in that case; World.onMeshChanged separately tracks real geometry.
        let changed = originChanged;
        if (!changed) for (let i = 0; i < nextMask.length; i++) {
            if (nextMask[i] !== chunkMaskData[i]) { changed = true; break; }
        }
        if (!changed) return;
        chunkMaskData.set(nextMask);
        chunkMaskUniforms.uChunkMask.value.needsUpdate = true;
        this.shadowRevision++;

    }


    // Wysokości kratek kafelka: zlecenie dla wątku albo (bez wątku)
    // liczenie tutaj - rząd po rzędzie, do końca czasu klatki.

    requestSamples(tile, deadline = Infinity) {

        if (tile.pending || performance.now() >= deadline) return;

        const entry = availableWorker(this.workers);

        const waiting = !entry && this.workers.length > 0 &&
            performance.now() - this.workersStarted < WORKER_START_MS;

        if (waiting) {
            return;
        }

        if (entry && !tile.job) {

            if (entry.busy >= WORKER_REQUESTS) {
                return;
            }

            const sources = this.sourcesFor(tile, deadline, true);
            if (sources === undefined) return;
            const id = this.nextRequest++;

            tile.pending = id;

            entry.busy++;

            this.requests.set(id, { tile, entry, version: tile.sourceVersion ?? 0 });

            entry.worker.postMessage({
                type: 'tile',
                id,
                x0: tile.x0,
                z0: tile.z0,
                spacing: tile.spacing,
                cells: tile.cells,
                vegetation: tile.vegetation,
                refineRidges: tile.refineRidges,
                sources
            });

            return;

        }


        const W = tile.cells + 2;

        const job = tile.job ??= {
            heights: new Int16Array(W * W),
            kinds: new Uint8Array(W * W),
            materialIds: new Uint16Array(W * W),
            row: 0
        };

        while (job.row < W && performance.now() < deadline) {

            job.waterDepths = sampleFarTile(this.generator, tile.x0, tile.z0, tile.spacing, tile.cells,
                job.heights, job.kinds, job.row, job.row + 1, job.materialIds, tile.vegetation, tile.refineRidges, job.waterDepths);

            job.row++;

        }

        if (job.row === W) {

            if (tile.vegetation) {
                job.vegetationJob ??= createFarVegetationJob(this.generator, tile.x0, tile.z0, tile.size,
                    tile.spacing, job.heights, job.kinds, tile.cells);
                const result = job.vegetationJob.step(deadline);
                if (!result.done) return;
                job.vegetation = result.data;
            }
            tile.raw = { heights: job.heights, kinds: job.kinds, materialIds: job.materialIds,
                waterDepths: job.waterDepths, vegetation: job.vegetation };

            tile.job = null;

            tile.stale = true;

        }

    }


    // Drzewo czwórkowe: od kafelków-korzeni w dół, aż kafelek jest
    // wystarczająco dokładny jak na swoją odległość od gracza.

    selectTiles(center) {

        const result = [];
        const splits = new Set();

        const { rootSpacing, cells } = this.detail;

        const rootSize = rootSpacing * cells;

        const minX = Math.floor((center.x - this.outer) / rootSize);
        const maxX = Math.floor((center.x + this.outer) / rootSize);
        const minZ = Math.floor((center.z - this.outer) / rootSize);
        const maxZ = Math.floor((center.z + this.outer) / rootSize);


        for (let rz = minZ; rz <= maxZ; rz++) {

            for (let rx = minX; rx <= maxX; rx++) {

                this.visit(rootSpacing, rx * rootSize, rz * rootSize, center, result, splits);

            }

        }


        result.sort((a, b) => a.distance - b.distance);
        this.lodSplits = splits;

        return result;

    }


    visit(spacing, x0, z0, center, result, splits) {

        const { cells, minSpacing, lodDistance } = this.detail;

        const size = spacing * cells;


        // Za granicą świata nie ma terenu.

        if (
            x0 >= WORLD_BORDER || x0 + size <= -WORLD_BORDER ||
            z0 >= WORLD_BORDER || z0 + size <= -WORLD_BORDER
        ) {
            return;
        }


        // Najbliższy i najdalszy punkt kafelka od gracza (w poziomie).

        const dx = Math.max(x0 - center.x, 0, center.x - (x0 + size));
        const dz = Math.max(z0 - center.z, 0, center.z - (z0 + size));

        const near = Math.hypot(dx, dz, center.height);

        const fx = Math.max(Math.abs(center.x - x0), Math.abs(center.x - (x0 + size)));
        const fz = Math.max(Math.abs(center.z - z0), Math.abs(center.z - (z0 + size)));

        const far = Math.hypot(fx, fz);


        // Za końcem dalekiego terenu albo w całości w zasięgu
        // prawdziwych chunków - nie jest potrzebny.

        const overlapInner = viewUniforms.uDistanceLodEnabled.value > 0.5
            ? Math.min(this.inner, Math.max(0, viewUniforms.uDistanceLodStart.value - TERRAIN_UNDERLAY_BLEND)) : this.inner;
        if (Math.hypot(dx, dz) > this.outer || far < overlapInner - 8) {
            return;
        }


        const vegetation = this.detail !== MENU_DETAIL && this.detail !== POTATO_DETAIL && spacing <= FAR_VEGETATION_MAX_SPACING;
        const refineRidges = Boolean(this.detail.refineRidges && spacing <= 64 && this.generator?.hasFarRidge);
        const splitKey = `${cells}:${spacing}:${x0}:${z0}`;
        const key = `${splitKey}${vegetation ? ':v' : ''}${refineRidges ? ':r' : ''}`;
        const wasSplit = this.lodSplits?.has(splitKey) ?? false;
        const margin = wasSplit ? 1 + LOD_HYSTERESIS : 1;
        const detailed = this.detail.targetTiers
            ? this.detail.targetTiers.some(tier => spacing > tier.spacing && near <= tier.distance * margin)
            : this.detail.targetSpacing && spacing > this.detail.targetSpacing &&
                near <= TARGET_DETAIL_DISTANCE * margin;

        const distanceSplit = near < size * lodDistance * margin || detailed;
        // Jeden drobniejszy poziom na grani tuż poza zwykłą granicą LOD.
        // Pas ma skończoną szerokość, a profil niski i menu zachowują swój budżet.
        const ridgeSplit = !distanceSplit && refineRidges && spacing >= 8 &&
            near < Math.max(size * lodDistance, TARGET_DETAIL_DISTANCE) * 1.4 * margin &&
            this.generator.hasFarRidge(x0, z0, size);
        if (spacing > minSpacing && (distanceSplit || ridgeSplit)) {

            splits.add(splitKey);

            const half = size / 2;

            this.visit(spacing / 2, x0, z0, center, result, splits);
            this.visit(spacing / 2, x0 + half, z0, center, result, splits);
            this.visit(spacing / 2, x0, z0 + half, center, result, splits);
            this.visit(spacing / 2, x0 + half, z0 + half, center, result, splits);

            return;

        }


        let tile = this.tiles.get(key);

        if (!tile) {

            tile = {
                key,
                cells,
                spacing,
                x0,
                z0,
                size,
                vegetation,
                refineRidges,
                raw: null,
                workerMesh: null,
                job: null,
                pending: 0,
                mesh: null,
                stale: false,
                usedAt: 0
            };

            this.tiles.set(key, tile);

        }

        tile.distance = near;

        result.push(tile);

    }


    showWanted() {

        // selectTiles returns unique tiles. A completed set is tested each
        // frame; avoid allocating a Set and an array until it really changes.
        const changed = this.wanted.length !== this.shown.size || this.wanted.some(tile => !this.shown.has(tile));
        if (!changed) return;
        const wanted = new Set(this.wanted);
        this.finishTileFade();
        const animate = this.complete && this.shown.size > 0;
        const previous = [...this.shown];
        this.retiring ??= new Set();


        for (const tile of this.shown) {

            if (!wanted.has(tile)) {
                if (animate && tile.fade) {
                    setTilePhase(this, tile, -1);
                    this.retiring.add(tile);
                } else this.scene.remove(tile.mesh);
            }

        }

        for (const tile of wanted) {

            if (!this.shown.has(tile)) {
                const fadeIn = animate && tileFullyCovered(tile, previous);
                setTilePhase(this, tile, fadeIn ? 1 : 0);
                this.scene.add(tile.mesh);
            }

        }

        this.shown = wanted;
        this.shadowRevision++;
        this.coverageVersion = (this.coverageVersion ?? 0) + 1;
        this.fadeStarted = animate ? performance.now() : null;


        // Zapomniane kafelki (dawno niepotrzebne) zwalniają pamięć - zostaje
        // zapas na powrót w to samo miejsce (pół widocznego zestawu).

        const keep = this.wanted.length + Math.max(64, this.wanted.length >> 1);

        if (this.tiles.size > keep + 32) {

            const old = [...this.tiles.values()]
                .filter((tile) => !this.shown.has(tile) && !this.retiring.has(tile))
                .sort((a, b) => a.usedAt - b.usedAt);

            for (const tile of old.slice(0, this.tiles.size - keep)) {
                this.disposeTile(tile);
            }

        }

    }

    finishTileFade() {
        for (const tile of this.retiring ?? []) {
            this.scene.remove(tile.mesh);
            setTilePhase(this, tile, 0);
        }
        this.retiring?.clear();
        for (const tile of this.shown) setTilePhase(this, tile, 0);
        this.fadeStarted = null;
    }

    updateTileFade() {
        if (this.fadeStarted == null) return;
        const t = Math.min(1, (performance.now() - this.fadeStarted) / 550);
        if (t >= 1) { this.finishTileFade(); return; }
        const weight = t * t * (3 - 2 * t);
        if (this.tileFades) {
            this.tileFades.entering.value.x = weight;
            this.tileFades.leaving.value.x = weight;
        }
    }


    // Na początku: gotowe kafelki od razu do sceny (nie zachodzą na
    // siebie - to liście jednego drzewa czwórkowego).

    showReady() {

        for (const tile of this.wanted) {

            if (tile.mesh && !this.shown.has(tile)) {

                this.scene.add(tile.mesh);

                this.shown.add(tile);
                this.shadowRevision++;
                this.coverageVersion = (this.coverageVersion ?? 0) + 1;

            }

        }

    }


    hideAll() {

        this.finishTileFade();
        this.coverageVersion = (this.coverageVersion ?? 0) + 1;
        if (this.shown.size > 0) this.shadowRevision++;

        for (const tile of this.shown) {
            this.scene.remove(tile.mesh);
        }

        this.shown = new Set();

        for (const tile of this.wanted) tile.sourceJob = null;
        this.wanted = [];

        this.complete = false;

    }

    // --------------------------------------------------------
    // WYSOKOŚĆ TERENU W ZMIENIONYCH CHUNKACH
    // --------------------------------------------------------

    // Chunki zmienione przez gracza, które leżą w prostokącie
    // (bloki z pamięci albo z zapisu): Map "cx,cz" -> bloki.

    modifiedChunksIn(x0, z0, size) {
        return modifiedChunksInBounds(this.world,
            Math.floor(x0 / CHUNK_SIZE), Math.floor(z0 / CHUNK_SIZE),
            Math.floor((x0 + size) / CHUNK_SIZE), Math.floor((z0 + size) / CHUNK_SIZE));
    }


    // Wierzch kolumny (x, z): { top, kind, material } albo
    // null, gdy chunk nie był zmieniany.

    modifiedSurface(x, z, modified) {

        return modifiedSurfaceAt(x, z, modified);
    }

    layerSpacing(detail = this.detail) {
        if (detail === MENU_DETAIL || detail === POTATO_DETAIL) return 0;
        return detail === DETAILS[1] ? 1 : 2;
    }

    // Bliskie pasy korzystają z rzeczywistych kolumn, o ile ten teren
    // był już wczytany. Szukanie danych nie prosi o wygenerowanie chunka.
    sourcesFor(tile, deadline = Infinity, forWorker = false) {
        if (performance.now() >= deadline) return undefined;
        const version = tile.sourceVersion ?? 0;
        let job = tile.sourceJob;
        if (!job || job.version !== version || job.forWorker !== forWorker) {
            job = tile.sourceJob = { version, forWorker, steps: this.collectSources(tile, forWorker) };
        }
        do {
            const result = job.steps.next();
            if (result.done) {
                tile.sourceJob = null;
                return result.value;
            }
        } while (deadline === Infinity || performance.now() < deadline);
        // null oznacza zakończone wyszukiwanie bez danych.
        return undefined;
    }

    *collectSources(tile, forWorker) {
        const pad = Math.max(tile.spacing, tile.vegetation ? FAR_TREE_PADDING : 0);
        const modified = this.modifiedChunksIn(tile.x0 - pad, tile.z0 - pad, tile.size + 2 * pad - 1);
        const layers = new Map();
        yield;
        if (tile.spacing <= this.layerSpacing() && this.world?.getFarLayerSource) {
            const minX = Math.floor((tile.x0 - pad) / CHUNK_SIZE);
            const minZ = Math.floor((tile.z0 - pad) / CHUNK_SIZE);
            const maxX = Math.floor((tile.x0 + tile.size + pad - 1) / CHUNK_SIZE);
            const maxZ = Math.floor((tile.z0 + tile.size + pad - 1) / CHUNK_SIZE);
            for (let cz = minZ; cz <= maxZ; cz++) for (let cx = minX; cx <= maxX; cx++) {
                const source = this.world.getFarLayerSource(cx, cz);
                if (source) layers.set(`${cx},${cz}`, source);
                // Odtworzenie jednego zimnego chunka może wymagać odczytu całego zapisu.
                yield;
            }
        }
        if (forWorker) {
            // Ta mapa należy do kafla. Do workera kopiujemy tylko opisy, także
            // gdy gość sieciowy ma zamiast indeksu tablice bloków od gospodarza.
            for (const [key, value] of modified) {
                const summary = layers.get(key) ?? (value?.heights ? value : summarizeSavedChunk(value));
                if (summary) modified.set(key, summary);
                else modified.delete(key);
                yield;
            }
        }
        return modified.size || layers.size ? { modified, layers } : null;
    }


    // --------------------------------------------------------
    // SIATKA KAFELKA
    // --------------------------------------------------------

    // Siatka kafelka z wysokości kratek (meshFarTile w farSamples.js).
    // Zwykle gotowa z wątku; w zmienionych chunkach (ich wierzch zamiast
    // generatora) i bez wątku - składana tutaj.

    buildMesh(tile, deadline = Infinity) {

        const { spacing: s, x0, z0, cells } = tile;

        if (tile.overlayPending || performance.now() >= deadline) return;
        let mesh = tile.workerMesh;
        const version = tile.sourceVersion ?? 0;
        const current = mesh && (tile.workerVersion ?? 0) === version;
        tile.workerMesh = null;
        tile.workerVersion = undefined;

        if (!current) {
            const entry = availableWorker(this.workers);
            if (entry) {
                if (entry.busy >= WORKER_REQUESTS) return;
                const sources = this.sourcesFor(tile, deadline, true);
                if (sources === undefined) return;
                const id = this.nextRequest++;
                tile.overlayPending = id;
                entry.busy++;
                this.requests.set(id, { tile, entry, version, overlay: true });
                entry.worker.postMessage({ type: 'overlay', id, x0, z0, spacing: s, cells,
                    raw: tile.raw, sources });
                return;
            }
            const sources = this.sourcesFor(tile, deadline);
            if (sources === undefined) return;
            if (scratch.cells < cells) scratch = createMeshScratch(cells);
            mesh = meshFarSources(tile.raw, tile, this.kindColors, this.surfaceAlbedoPalette, scratch, sources);
        }

        const geometry = new THREE.BufferGeometry();

        geometry.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 4));
        if (mesh.canopyPacked) {
            const normalData = new THREE.InterleavedBuffer(mesh.normals, 4);
            geometry.setAttribute('normal', new THREE.InterleavedBufferAttribute(normalData, 3, 0, true));
            geometry.setAttribute('canopyLow', new THREE.InterleavedBufferAttribute(normalData, 1, 3));
        } else geometry.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 4, true));
        geometry.setAttribute('color', new THREE.BufferAttribute(mesh.colors, 4, true));
        geometry.setAttribute('surfaceAlbedo', new THREE.BufferAttribute(mesh.surfaceAlbedo, 4, true));
        geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1));

        const b = mesh.bounds ?? farMeshBounds(mesh);
        geometry.boundingBox = new THREE.Box3(
            new THREE.Vector3(b.minX, b.minY, b.minZ), new THREE.Vector3(b.maxX, b.maxY, b.maxZ)
        );
        geometry.boundingSphere = new THREE.Sphere(geometry.boundingBox.getCenter(new THREE.Vector3()), b.radius);
        geometry.userData.dryMaxY = b.dryMaxY;
        this.meshBufferBytes = (this.meshBufferBytes ?? 0) + mesh.positions.byteLength + mesh.normals.byteLength
            + mesh.colors.byteLength + mesh.surfaceAlbedo.byteLength + mesh.indices.byteLength + mesh.shadowIndices.byteLength;

        // Pozycje i normalne są niezmienne. Dodatkowy depth pass współdzieli
        // te bufory, ma tylko mniejszy indeks bez wody oraz kurtyn.
        const shadowGeometry = new THREE.BufferGeometry();
        shadowGeometry.setAttribute('position', geometry.getAttribute('position'));
        shadowGeometry.setAttribute('shadowPosition', geometry.getAttribute('position'));
        shadowGeometry.setAttribute('normal', geometry.getAttribute('normal'));
        shadowGeometry.setIndex(new THREE.BufferAttribute(mesh.shadowIndices, 1));
        shadowGeometry.boundingSphere = geometry.boundingSphere.clone();
        const bundle = { geometry, shadowGeometry, references: 0, retired: false };


        if (tile.mesh) {

            retireFarGeometry(tile.geometryBundle);

            tile.mesh.geometry = geometry;

        }
        else {

            tile.fade = steadyFade;
            tile.material = farMaterials[levelOf(s)];
            const object = new THREE.Mesh(geometry, tile.material);

            object.position.set(x0, 0, z0);
            object.updateMatrix();
            object.matrixAutoUpdate = false;

            tile.mesh = object;

        }

        tile.geometryBundle = bundle;
        tile.vegetationStats = mesh.vegetationStats;
        if (this.shown.has(tile)) this.shadowRevision++;

        tile.stale = false;

    }


    // Chunk zmieniony przez gracza - kafelki nad nim przebudujemy
    // (do tego czasu widać stary kształt).

    invalidateChunk(cx, cz, modified = true) {

        const x = cx * CHUNK_SIZE;
        const z = cz * CHUNK_SIZE;

        for (const tile of this.tiles.values()) {

            if (!modified && tile.spacing > this.layerSpacing()) continue;
            const pad = Math.max(tile.spacing, tile.vegetation ? FAR_TREE_PADDING : 0);
            if (x + CHUNK_SIZE > tile.x0 - pad && x < tile.x0 + tile.size + pad &&
                z + CHUNK_SIZE > tile.z0 - pad && z < tile.z0 + tile.size + pad) {
                tile.sourceJob = null;
                tile.sourceVersion = (tile.sourceVersion ?? 0) + 1;
                tile.workerMesh = null;
                tile.stale = true;
            }

        }

    }


    // Szczegóły (ustawienie farDetail: 1 - niskie, 2 - średnie,
    // 3 - wysokie); tryb ziemniaka: mniej kratek i mgiełka liczona
    // w wierzchołkach. Scenery wybiera osobny profil menu, niezależnie od
    // ustawienia użytkownika; tryb ziemniaka nadal ma pierwszeństwo.

    setDetail(level, potato = false, scenery = false) {

        setPotatoDefine([...farMaterials, ...tileMaterials], potato);

        const detail = potato ? POTATO_DETAIL : scenery ? MENU_DETAIL : DETAILS[level] ?? DETAIL;

        if (detail === this.detail) {
            return;
        }

        const before = this.layerSpacing();
        const after = this.layerSpacing(detail);
        this.detail = detail;
        if (this.world) this.world.farLayerTracking = this.active && after > 0;
        if (before !== after) {
            for (const tile of this.tiles.values()) {
                if ((tile.spacing <= before) === (tile.spacing <= after)) continue;
                tile.sourceJob = null;
                tile.sourceVersion = (tile.sourceVersion ?? 0) + 1;
                tile.workerMesh = null;
                tile.stale = true;
            }
        }
        this.lodSplits.clear();

        // Inne kafelki będą potrzebne - wybieramy je od nowa.

        this.center = null;

    }


    // Kolorowanie kafelków według dokładności (/horyzont lod).

    setDebugLod(on) {

        this.debugLod = on;

        lodDebug.value = on ? 1 : 0;

    }


    // Wszystko od nowa (komenda /horyzont odswiez): także wysokości
    // (samples = false - tylko siatki, np. po nowych kolorach).

    rebuildAll(samples = true) {

        for (const tile of this.tiles.values()) {

            tile.sourceJob = null;
            tile.sourceVersion = (tile.sourceVersion ?? 0) + 1;
            tile.stale = true;

            tile.workerMesh = null;

            if (samples) {
                tile.raw = null;
                tile.job = null;
                tile.pending = 0;
                tile.overlayPending = 0;
            }

        }

        if (samples) {
            this.requests.clear();
        }

    }

    // --------------------------------------------------------
    // RYSOWANIE
    // --------------------------------------------------------

    // Niezmienny zestaw dla budowanej po kawałku mapy cieni. Shadows może
    // dodać proxy do własnej sceny i dzielić ich rysowanie na paczki.
    // Zawsze zwalnia snapshot przez dispose(), również po anulowaniu mapy.
    collectShadowCasters(frustum) {
        const casters = [];
        const retained = [];
        const sphere = new THREE.Sphere();
        let triangleCount = 0;
        const resources = acquireFarShadowResources(this.shadowResourcePool,
            chunkMaskUniforms.uChunkMaskOrigin.value, this.shadowCenter, this.outer);
        let disposed = false;
        const snapshot = {
            revision: this.shadowRevision,
            casters,
            lodUniforms: resources.material.uniforms,
            triangleCount: 0,
            dispose: () => {
                if (disposed) return;
                disposed = true;
                for (const caster of casters) caster.removeFromParent();
                for (const bundle of retained) {
                    bundle.references--;
                    if (bundle.references === 0 && bundle.retired) disposeFarGeometry(bundle);
                }
                // Zachowaj program shadera i teksturę do następnej mapy.
                // Kolejny snapshot nie może ich zmienić przed tym release.
                if (resources) resources.busy = false;
                this.shadowSnapshots.delete(snapshot);
            }
        };
        this.shadowSnapshots.add(snapshot);
        if (!this.active) return snapshot;

        for (const tile of this.shown) {
            const bundle = tile.geometryBundle;
            if (!bundle || bundle.shadowGeometry.index.count === 0) continue;
            // Kafelki są bez obrotu, a scena far ma macierz jednostkową.
            // Używamy macierzy lokalnej już ustawionej przez buildMesh;
            // pierwszy cień może powstać przed pierwszym renderem koloru.
            sphere.copy(bundle.geometry.boundingSphere).applyMatrix4(tile.mesh.matrix);
            if (frustum && !frustum.intersectsSphere(sphere)) continue;

            const caster = new THREE.Mesh(bundle.shadowGeometry, resources.material);
            caster.matrixAutoUpdate = false;
            caster.matrix.copy(tile.mesh.matrix);
            caster.matrixWorld.copy(tile.mesh.matrix);
            caster.frustumCulled = false; // już ograniczony do konkretnej kaskady
            caster.userData.shadowTriangles = bundle.shadowGeometry.index.count / 3;
            triangleCount += caster.userData.shadowTriangles;
            bundle.references++;
            retained.push(bundle);
            casters.push(caster);
        }
        snapshot.triangleCount = triangleCount;
        return snapshot;
    }

    // Rysuje daleki teren widziany z kamery gracza.

    render(renderer, camera) {

        if (!this.active || this.shown.size === 0) {
            return;
        }


        const farCamera = this.camera;

        camera.getWorldPosition(farCamera.position);
        camera.getWorldQuaternion(farCamera.quaternion);

        farCamera.fov = camera.fov;
        farCamera.aspect = camera.aspect;

        // Kąt jednego piksela (do odsuwania rogów kratek).

        const pixels = Math.max(1, renderer.domElement.height);

        pixelAngle.value = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / pixels;

        // Bliżej niż ułamek zasięgu widzenia nic nie widać (wycięte),
        // a daleko trzeba sięgnąć aż do rogów ekranu.

        // Z wysoka (kosmos) teren jest dalej - i niżej, bo wygina się w kulę.

        farCamera.near = Math.max(1, this.inner * 0.2, (farCamera.position.y - (this.generator.top ?? CHUNK_HEIGHT)) * 0.2);
        farCamera.far = this.outer * 1.6 + 200 + Math.max(0, farCamera.position.y) * 1.5;

        farCamera.updateProjectionMatrix();


        renderFarTiles(renderer, this, farCamera);

    }


    // Liczby do /horyzont i /wydajnosc.

    stats() {

        let triangles = 0;
        const lodWithinTarget = {};
        const vegetationBySpacing = {};
        const detailTiers = this.detail.targetTiers ?? (this.detail.targetSpacing
            ? [{ distance: TARGET_DETAIL_DISTANCE, spacing: this.detail.targetSpacing }] : []);
        const detailDistance = detailTiers.at(-1)?.distance ?? 0;

        for (const tile of this.shown) {
            triangles += tile.mesh.geometry.index.count / 3;
            if (tile.vegetationStats) {
                const group = vegetationBySpacing[tile.spacing] ??= { trees: 0, plants: 0, boxes: 0, triangles: 0 };
                for (const key of Object.keys(group)) group[key] += tile.vegetationStats[key];
            }
            const dx = Math.max(tile.x0 - this.shadowCenter.x, 0, this.shadowCenter.x - (tile.x0 + tile.size));
            const dz = Math.max(tile.z0 - this.shadowCenter.y, 0, this.shadowCenter.y - (tile.z0 + tile.size));
            if (Math.hypot(dx, dz) <= detailDistance) {
                lodWithinTarget[tile.spacing] = (lodWithinTarget[tile.spacing] ?? 0) + 1;
            }
        }

        return {
            active: this.active,
            shown: this.shown.size,
            wanted: this.wanted.length,
            missing: this.wanted.filter((tile) => !tile.mesh || tile.stale).length,
            cached: this.tiles.size,
            triangles,
            vegetationBySpacing,
            transitioningTiles: this.retiring?.size ?? 0,
            shadowRevision: this.shadowRevision,
            profile: this.detail === MENU_DETAIL ? 'scenery' : this.detail === POTATO_DETAIL ? 'potato' : 'game',
            detailDistance,
            detailTiers: detailTiers.map(tier => ({ ...tier })),
            maxDistance: this.detail.maxDistance ?? null,
            targetSpacing: this.detail.targetSpacing ?? null,
            lodWithinTarget,
            workers: this.workers.filter((entry) => entry.ready).length
        };

    }


    disposeTile(tile) {
        tile.sourceJob = null;

        if (tile.mesh) {

            this.scene.remove(tile.mesh);

            if (this.shown.delete(tile)) this.shadowRevision++;
            this.retiring?.delete(tile);
            this.coverageVersion = (this.coverageVersion ?? 0) + 1;
            retireFarGeometry(tile.geometryBundle);
            tile.geometryBundle = null;

            tile.mesh = null;
            tile.material = null;

        }

        if (tile.pending) {
            this.requests.delete(tile.pending);
        }
        if (tile.overlayPending) this.requests.delete(tile.overlayPending);

        this.tiles.delete(tile.key);

    }


    // Wzory dla programów cieniujących (rendering/ShaderWarmup.js): po
    // jednym na poziom szczegółów. Kafelki dalekiego terenu powstają dopiero
    // w trakcie gry - bez wzoru pierwszy z nich kompilowałby program.
    shaderPrototypes() {
        this.prototypes ??= farMaterials.map((material) => warmupObject(material,
            { position: 4, normal: [3, true], canopyLow: 1, color: [4, true], surfaceAlbedo: [4, true] }));
        return this.prototypes;
    }

    dispose() {
        for (const object of this.prototypes ?? []) object.geometry.dispose();
        this.prototypes = null;

        for (const snapshot of [...this.shadowSnapshots]) snapshot.dispose();
        for (const resources of this.shadowResourcePool) {
            resources.material.dispose();
            resources.mask.dispose();
        }
        this.shadowResourcePool.length = 0;

        for (const tile of [...this.tiles.values()]) {
            this.disposeTile(tile);
        }
        for (const material of this.transitionMaterials?.values() ?? []) {
            tileMaterials.delete(material);
            material.dispose();
        }
        this.transitionMaterials?.clear();

        this.shown = new Set();
        this.wanted = [];

        for (const entry of this.workers) {
            entry.worker.terminate();
        }

        this.workers = [];

        this.world.onFarChunkChanged = null;
        this.world.farLayerTracking = false;

    }

}


// Daleka mapa cieni (jakość cieni "Dalekie") na dalekim terenie.

export function setFarTerrainShadows(on) {

    for (const material of [...farMaterials, ...tileMaterials]) {
        setDefine(material, 'USE_FAR_SHADOWS', on);
    }

}
