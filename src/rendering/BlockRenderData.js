import { leafSeasonUniforms, leafCode, LEAF_VERTEX_PARS_GLSL, LEAF_VERTEX_GLSL, LEAF_FRAGMENT_PARS_GLSL, LEAF_FRAGMENT_GLSL } from './LeafSeasons.js';
import { plantSeasonInfo } from '../blocks/plantSeasons.js';
import { BARK_SHEETS, BARK_GRID, barkLookup } from './BarkSheets.js';
import { LYING_TURNS } from '../blocks/lyingLogs.js';
import { setPlantDrawData } from './PlantDrawData.js';
import * as THREE from 'three';
import { campfireLightUniforms, CAMPFIRE_LIGHT_GLSL } from './CampfireLight.js';
import { SURFACE_LIGHTING_GLSL } from './SurfaceLighting.js';
import { installLightingDiagnostics } from './LightingDiagnostics.js';
import { plantWindUniforms, PLANT_WIND_GLSL, TREE_SWAY_GLSL } from './PlantWind.js';
import { swayScale } from '../blocks/treeSway.js';
import { treeShakeUniforms, TREE_SHAKE_GLSL } from './TreeShake.js';
import { WATER_WAVE_GLSL, SEA_FOAM_GLSL } from './WaterWave.js';
import { iceUniforms } from './IceMap.js';
import { ICE_WAVE_GLSL, ICE_SURFACE_GLSL } from './IceSurface.js';
import { SURF_WAVE_GLSL, SURF_FOAM_GLSL } from './CoastalSurf.js';
import { WATER_SHALLOW_RGB } from './WaterOptics.js';
import { waterReflectionUniforms } from './WaterReflections.js';
import { WATER_SURFACE_GLSL, WATER_TRANSMISSION_GLSL, WATER_OPACITY_GLSL, WATER_LIGHT_GLSL } from './WaterSurface.js';
import { getSurfaceFaceTexture } from './SurfaceMaterials.js';
import { blockSurfaceProfile } from './SurfaceProfiles.js';
import { installSurfaceProfiles } from './LeafLighting.js';
import { CANOPY_LIGHTING_GLSL } from './CanopyLighting.js';
import { shapeInfo } from '../blocks/woodShapes.js';
import { WATERFALL_PIXEL_GLSL, WATERFALL_AVERAGE_GLSL, waterfallColorUniforms } from './WaterfallPixels.js';
import { PINE_TRANSITION_TEXTURES, MOSS_CARPET_TEXTURES, GRASS_TOP_TEXTURES } from './SurfaceTextureVariants.js';
import { PATTERN_NAMES } from './SurfacePatterns.js';
import { LEAF_PATTERNS } from './LeafPatterns.js';


import {
    BLOCK_TYPES,
    MAX_BLOCK_ID,
    ATTACH_DOWN,
    ATTACH_NORTH,
    ATTACH_SOUTH,
    ATTACH_EAST,
    ATTACH_WEST,
    getAttach
} from '../blocks/BlockRegistry.js';


import {
    blockAtlasTexture,
    atlasReady,
    getAtlasUV,
    ATLAS_TILES,
    ATLAS_COLUMNS,
    ATLAS_ROWS,
    atlasAveragesReady,
    getAtlasAverage
} from './TextureAtlas.js';


import {
    RIVER_TEXTURE,
    WATER_OPACITY,
    WATER_OPACITY_GRAZING
} from '../config.js';


import {
    skyUniforms,
    SKY_COLOR_GLSL,
    AERIAL_SKY_GLSL
} from '../sky/skyShader.js';


import {
    dynamicLightUniforms
} from '../world/DynamicLight.js';


import {
    viewUniforms,
    VIEW_GLSL,
    CHUNK_MASK_GLSL,
    chunkMaskUniforms
} from './viewUniforms.js';


import {
    meteorLightUniforms,
    METEOR_LIGHT_GLSL
} from './meteorLight.js';


import {
    shadowUniforms,
    SHADOW_GLSL,
    shadowLightsChunk,
    setShadowFastLeaves
} from './Shadows.js';
import { cloudUniforms, CLOUD_SHADOW_GLSL } from '../weather/cloudShader.js';


import {
    bounceUniforms,
    BOUNCE_GLSL
} from '../world/BounceLight.js';

// Zestawy UV bloku trawy: jeden na każdy wierzch z GRASS_TOP_TEXTURES.
// Boki i spód liczone raz i wspólne dla wszystkich zestawów.
// Bok pnia z arkuszem kory (BarkSheets.js): UV każdego z 64 kafelków
// arkusza i tabela losowania. Wierzch i spód pnia zostają bez zmian.
function barkSheet(name) {
    const sheet = BARK_SHEETS[name];
    if (!sheet) return null;
    // Cały arkusz bez odsunięcia i z nim - z różnicy wychodzi odsunięcie
    // od krawędzi jednego kafelka.
    const full = getAtlasUV(sheet.texture, 0), inner = getAtlasUV(sheet.texture);
    const insetU = inner.uMin - full.uMin, insetV = inner.vMin - full.vMin;
    const du = (full.uMax - full.uMin) / BARK_GRID, dv = (full.vMax - full.vMin) / BARK_GRID;
    const uv = sheet.tiles.map((_, tile) => {
        const column = tile % BARK_GRID, row = Math.floor(tile / BARK_GRID);
        return rotatedUVs(full.uMin + column * du + insetU, full.uMin + (column + 1) * du - insetU,
            full.vMax - (row + 1) * dv + insetV, full.vMax - row * dv - insetV);
    });
    return { uv, lookup: barkLookup(BARK_SHEETS[sheet.like ?? name].tiles) };
}

function grassTopVariants(definition) {
    const shared = FACE_NAMES.map(faceName => createRotatedUVs(getFaceTexture(definition.textures, faceName)));
    return GRASS_TOP_TEXTURES.map(texture => FACE_NAMES.map((faceName, index) =>
        faceName === 'top' ? createRotatedUVs(texture) : shared[index]));
}

// Całe zestawy UV są współdzielone przez wszystkie bloki z tą samą
// powierzchnią. Przy budowaniu siatki zostaje tylko wybór rysunku.
const patterns = new Map();
const patternNames = new Map([...PATTERN_NAMES, ...LEAF_PATTERNS]);
function materialUVs(textures) {
    const faces = FACE_NAMES.map(face => getFaceTexture(textures, face));
    if (!faces.some(name => patternNames.has(name))) return null;
    return faces.map(name => {
        if (!patternNames.has(name)) return null;
        if (!patterns.has(name)) patterns.set(name, patternNames.get(name).map(createRotatedUVs));
        return patterns.get(name);
    });
}


// ------------------------------------------------------------
// Jeden wspólny materiał dla wszystkich bloków (atlas tekstur).
//
// vertexColors: każdy róg ściany ma "kolor" z poziomem światła
// (liczy go ChunkMesher.js):
//   r, g, b - światło lamp (w kolorze lamp),
//   a       - światło nieba.
// Światło nieba przechodzi przez zwykłe oświetlenie sceny
// (słońce + otoczenie), a światło lamp świeci niezależnie od
// słońca. Liczy się jaśniejsze z nich - jak w Minecrafcie, w dzień
// pod gołym niebem lampa niczego nie rozjaśnia.
// ------------------------------------------------------------

export const blockMaterial =
    new THREE.MeshLambertMaterial({

        map: blockAtlasTexture,

        vertexColors: true

    });

// ------------------------------------------------------------
// Poprawka na kolorowe kreski i kropki w oddali.
//
// Przy włączonym wygładzaniu krawędzi (antialias) karta graficzna
// na samym brzegu ściany potrafi policzyć pozycję w teksturze
// odrobinę POZA tą ścianą. W atlasie oznacza to trafienie w
// sąsiedni kafelek, czyli np. brązowe kropki na trawie.
//
// Słowo "centroid" każe liczyć tę pozycję zawsze wewnątrz ściany.
// Wymaga WebGL 2, jak cała gra (main.js).
// ------------------------------------------------------------

blockMaterial.defaultAttributeValues = { ...blockMaterial.defaultAttributeValues, surfaceProfile: [0, 0], canopyTint: [1, 1, 1], plantMotion: [0, 0] };
blockMaterial.onBeforeCompile = (shader, renderer, nested = false) => {
    installSurfaceProfiles(shader);
    // Only terrain materials use this path. Hands and inventory have their
    // own ModelMaterial, so global view distance never fades held objects.
    Object.assign(shader.uniforms, chunkMaskUniforms);
    shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${CHUNK_MASK_GLSL}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
            if (uDistanceLodEnabled > 0.5 &&
                distanceLodNoise() >= effectiveNearLodWeight(vSkyDirection.xz + cameraPosition.xz)) discard;`);

    // Światło w rogach to jasność "na oko" (0.5 = wygląda na w pół
    // ciemniej), a karta liczy światło liniowo - stąd pow(..., 2.2).
    // Bez tego półcień wyglądałby prawie jak pełne światło.

    // Światło nieba: przyciemnia teksturę przed oświetleniem sceny.

    // Z dalekiego terenem: im bliżej końca zasięgu widzenia, tym
    // bardziej tekstura zlewa się w swój średni kolor - na końcu
    // zasięgu bloki wyglądają tak jak daleki teren za nimi.

    shader.fragmentShader =
        shader.fragmentShader.replace(
            '#include <color_fragment>',
            `#ifndef WATER_SURFACE_RENDER
            if (uFarEnabled > 0.5 && uFarTextureBlend > 0.0) {
                float farBlur = smoothstep(uFarInner * 0.65, uFarInner, length(vSkyDirection.xz)) * uFarTextureBlend;
                diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uAtlasAverage, vMapUv).rgb, farBlur);
            }
            #endif
            // Kolor trawy z klimatu (ChunkMesher - atrybut tint): tylko
            // zielone piksele (źdźbła), ziemia i kwiaty bez zmian.

            float tintMask = smoothstep(0.01, 0.07, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
            diffuseColor.rgb *= mix(vec3(1.0), vTint.rgb, mix(tintMask, 1.0, vTint.a));
            // Tą samą miarą otwartego nieba osłaniamy gałęzie i podłoże.
            float blockSky = surfaceDecodeLight(vColor.a);
            // Liście: kolor pory roku i zimowy śnieg (LeafSeasons.js).
            ${LEAF_FRAGMENT_GLSL}

            vec3 blockTexel = diffuseColor.rgb;
            float blockAmbient = blockSky;
            vec3 blockBounce = vec3(0.0);
            #ifdef USE_SUN_SHADOWS

                // Z cieniami słońca (Shadows.js) światło nieba przyciemnia
                // tylko światło otoczenia, a światło słońca zależy od tego,
                // czy jego promień tu dochodzi (lights_fragment_begin niżej).

                blockAmbient = pow(vColor.a, 2.2 + uSunShadowAmbient);
                float blockSun = sunShadowLight(vWorldPosition, vWorldNormal, blockSky);

            #elif defined( USE_COLOR_ALPHA )
                diffuseColor.rgb *= mix(blockSky, 1.0, uAtmosphericLight);
            #endif
            blockAmbient = mix(blockAmbient, blockSky * surfaceDecodeLight(vSurfaceOcclusion), uAtmosphericLight);
            // Cień chmur (weather/cloudShader.js): przyciemnia światło
            // słońca; gdy jest wyłączony, funkcja od razu zwraca 1.
            float blockCloud = cloudShadowAt(vWorldPosition);

            // Mokra ziemia (1.12.0): pod gołym niebem bloki ciemnieją
            // w deszczu i powoli schną; na płaskich wierzchach zbierają się
            // kałuże, w których widać kolor nieba. Rośliny, liście i woda
            // mają NO_WET_GROUND.
            #ifndef NO_WET_GROUND

                // Śnieg (1.14.0): biała pokrywa na płaskich wierzchach pod
                // gołym niebem - płatami, które rosną, gdy pada, i kurczą
                // się, gdy topnieje. Pod dachem i w gęstym lesie nie leży.
                float blockSnow = 0.0;

                if (uSnow.x > 0.0 && vWorldNormal.y > 0.9) {

                    float snowCover = snowCoverAt(vWorldPosition) * smoothstep(0.45, 0.9, blockSky);

                    if (snowCover > 0.02 && snowPixel(vWorldPosition, snowCover) > 0.5) {

                        // Każdy piksel śniegu odrobinę inny - jak w teksturze.
                        vec2 snowTexel = floor(vWorldPosition.xz * 16.0);
                        float snowGrain = fract(sin(dot(mod(snowTexel, 499.0), vec2(41.3, 289.1))) * 9631.7);

                        blockSnow = 1.0;
                        diffuseColor.rgb = uSnowColor * (0.93 + 0.07 * snowGrain);
                        blockTexel = diffuseColor.rgb;

                    }

                }

                // Boki bloków trawy: zielony pasek źdźbeł pod wierzchem bieleje
                // razem z nim - tym samym płatem śniegu, który leży tuż nad
                // paskiem (uwaga Kamila: biały wierzch i zielone boki).
                // Tylko bloki, których zieleń barwi klimat (trawa) - nie każdy
                // zielony blok postawiony przez gracza.
                float grassFace = step(0.002, abs(vTint.r - 1.0) + abs(vTint.g - 1.0) + abs(vTint.b - 1.0))
                    * step(abs(vWorldNormal.y), 0.5) * step(0.5, tintMask) * step(0.4, fract(vWorldPosition.y - 0.001));

                if (uSnow.x > 0.0 && grassFace > 0.5) {

                    vec3 snowEdge = vec3(vWorldPosition.x - vWorldNormal.x * 0.03, ceil(vWorldPosition.y - 0.001), vWorldPosition.z - vWorldNormal.z * 0.03);
                    float sideCover = snowCoverAt(snowEdge) * smoothstep(0.45, 0.9, blockSky);

                    if (sideCover > 0.02 && snowPixel(snowEdge, sideCover) > 0.5) {

                        blockSnow = 1.0;
                        diffuseColor.rgb = uSnowColor * 0.95;
                        blockTexel = diffuseColor.rgb;

                    }

                }

                // Szron: mroźnym, pogodnym rankiem wierzchy bieleją lekko,
                // z gęstszymi białymi ziarnami.
                if (blockSnow < 0.5 && uFrost > -1.5 && vWorldNormal.y > 0.9) {

                    float frost = frostAt(vWorldPosition) * smoothstep(0.45, 0.9, blockSky);

                    if (frost > 0.02) {

                        vec2 frostTexel = floor(vWorldPosition.xz * 16.0);
                        float frostGrain = fract(sin(dot(mod(frostTexel, 487.0), vec2(127.1, 311.7))) * 43758.5453);

                        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.9, 0.97), frost * (0.2 + 0.6 * step(frostGrain, 0.3 * frost)));
                        blockTexel = diffuseColor.rgb;

                    }

                }

                // (Szron siada też na zielonym pasku trawy na bokach bloków.)
                if (blockSnow < 0.5 && uFrost > -1.5 && grassFace > 0.5) {

                    float sideFrost = frostAt(vWorldPosition) * smoothstep(0.45, 0.9, blockSky);

                    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.9, 0.97), 0.5 * sideFrost);
                    blockTexel = diffuseColor.rgb;

                }

                // (Śnieg zakrywa mokrą ziemię i kałuże.)
                float blockWet = (1.0 - blockSnow) * groundWetness(vWorldPosition) * smoothstep(0.45, 0.95, blockSky);

                if (blockWet > 0.004) {

                    diffuseColor.rgb *= 1.0 - 0.32 * blockWet;

                    if (vWorldNormal.y > 0.9 && puddleAt(vWorldPosition, blockWet) > 0.5) {
                        diffuseColor.rgb = diffuseColor.rgb * 0.5 + mix(uSkyHorizon, uSkyZenith, 0.45) * 0.3;
                    }

                    blockTexel = diffuseColor.rgb;

                }

                // Grad (1.13.0): białe ziarna na płaskich wierzchach pod
                // gołym niebem, tam gdzie przed chwilą spadł.
                if (vWorldNormal.y > 0.9 && blockSky > 0.6 && hailAt(vWorldPosition) > 0.5) {
                    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.94, 1.0), 0.86);
                    blockTexel = diffuseColor.rgb;
                }
            #endif

            // Rośliny (trawy, kwiaty, krzewy): pod śniegiem i szronem część
            // pikseli bieleje - źdźbła wystają spod śniegu.
            #ifdef SNOW_ON_PLANT
                if (uSnow.x > 0.0 || uFrost > -1.5) {

                    float plantOpen = smoothstep(0.45, 0.9, blockSky);
                    float plantSnow = snowCoverAt(vWorldPosition) * plantOpen;
                    float plantFrost = frostAt(vWorldPosition) * plantOpen * (1.0 - plantSnow);

                    if (plantSnow + plantFrost > 0.02) {

                        vec3 plantTexel = floor(vWorldPosition * 16.0 + 0.01);
                        float plantGrain = fract(sin(dot(mod(plantTexel, 311.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);

                        diffuseColor.rgb = mix(diffuseColor.rgb, uSnowColor,
                            0.82 * step(plantGrain, 0.62 * plantSnow + 0.3 * plantFrost) + 0.14 * plantFrost);
                        blockTexel = diffuseColor.rgb;

                    }

                }
            #endif`
        );


    // Światło lamp: na końcu, jaśniejsze z dwóch świateł,
    // potem dynamiczne światło (lampa w ręce...) i suwak jasności.

    shader.fragmentShader =
        shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `#ifdef USE_DYNAMIC_LIGHT

                // The bounce solver has its own source visibility; disabling
                // directional shadow maps must not disable terrain bounce.

                blockBounce = bounceLight(vWorldPosition, vWorldNormal, blockSky);
                blockBounce *= mix(1.0, surfaceDecodeLight(vSurfaceOcclusion), uAtmosphericLight);

            #endif

            vec3 blockLocal = vec3(0.0);
            #ifdef USE_COLOR_ALPHA

                // Nocą to, co oświetla niebo, traci kolory (srebrna,
                // księżycowa noc). Światło lamp dochodzi dopiero potem,
                // więc zostaje kolorowe.

                blockLocal = surfaceDecodeLight(vColor.rgb);

            #endif

            #ifdef USE_DYNAMIC_LIGHT

                // Dynamiczne światło (lampa w ręce, meteoryt...): kolor
                // z tekstury 3D wokół gracza, w komórce przed ścianą.
                // Ściany cieniujemy tak jak przy zwykłych lampach.

                if (uDynamicEnabled > 0.5) {

                    vec3 cell = (vWorldPosition + vWorldNormal * 0.5 - uDynamicOrigin) / uDynamicSize;

                    if (all(greaterThanEqual(cell, vec3(0.0))) && all(lessThanEqual(cell, vec3(1.0)))) {

                        // W teksturze kolejne osie to x, z, y (tak są
                        // ułożone dane w DynamicLight.js).

                        vec3 dynamicLight = texture(uDynamicLight, cell.xzy).rgb * surfaceFaceShade(vWorldNormal);
                        dynamicLight *= mix(1.0, vSurfaceOcclusion, uAtmosphericLight);
                        blockLocal = max(blockLocal, surfaceDecodeLight(dynamicLight));

                    }

                }

            #endif

            outgoingLight = surfaceRadiance(blockTexel, outgoingLight, blockLocal, blockBounce,
                vec3(vSurfaceEmission * uAtmosphericLight), uNightDesaturation, uNightTint, uAtmosphericLight);

            #ifdef USE_DYNAMIC_LIGHT
                outgoingLight += surfaceLocalRadiance(blockTexel, meteorLight(vWorldPosition, vWorldNormal) * meteorSky(blockSky) + campfireLight(vWorldPosition, vWorldNormal));
            #endif

            // Ustawienie "Jasność" (viewUniforms.js).

            if (uOceanLight.x > 0.0 && vWorldPosition.y < uOceanLight.x) {
                float depth = uOceanLight.x - vWorldPosition.y;
                float shallows = 1.0 - smoothstep(4.0, 26.0, depth);
                float sun = uOceanLight.y * shallows * smoothstep(0.005, 0.24, blockSky);
                // Światło rozproszone od piasku dociera także pod gałęzie korali.
                outgoingLight += blockTexel * vec3(0.105, 0.175, 0.17) * sun;
                #ifndef POTATO
                    if (sun > 0.01) {
                        vec2 p = (vWorldPosition.xz + depth * vec2(0.32, 0.18)) * 3.2;
                        float t = uOceanLight.z;
                        p += 0.78 * sin(p.yx * 0.8 + vec2(0.53, -0.46) * t)
                            + 0.39 * cos(p * 1.71 + t * 0.7);
                        vec3 rays = sin(vec3(p, dot(p, vec2(0.73, -0.91))) + vec3(0.6, -0.48, 0.37) * t);
                        float focus = 1.0 - smoothstep(0.01, 0.25, abs(rays.x + rays.y + 0.68 * rays.z));
                        outgoingLight *= 1.0 + vec3(0.35, 0.59, 0.52) * sun * focus *
                            (0.25 + 0.75 * max(0.0, vWorldNormal.y));
                    }
                #endif
                outgoingLight *= mix(vec3(1.0), vec3(0.24, 0.51, 0.75), smoothstep(15.0, 78.0, depth));
            }
            outgoingLight = applyBrightness(outgoingLight, blockTexel);

            #include <opaque_fragment>`
        );


    // Mgła w kolorze nieba w kierunku, w którym patrzymy na blok
    // (ta sama funkcja co kopuła nieba), więc daleki teren znika
    // dokładnie w kolorze nieba za nim. W tunelu mgła ciemnieje
    // (uFogBrightness).

    Object.assign(shader.uniforms, skyUniforms, viewUniforms, leafSeasonUniforms);

    // W trybie ziemniaka (define POTATO) kolor nieba dla mgły liczy
    // się tylko w rogach ścian, a nie w każdym pikselu.

    shader.vertexShader =
        shader.vertexShader
            .replace(
                '#include <common>',
                `#include <common>
                varying vec3 vSkyDirection;
                attribute vec4 tint;
                attribute vec4 atmosphereLight;
                attribute vec3 canopyTint;
                varying vec3 vCanopyTint;
                attribute float surfaceOcclusion;
                attribute float surfaceEmission;
                uniform float uAtmosphericLight;
                varying vec4 vTint;
                varying float vSurfaceOcclusion;
                varying float vSurfaceEmission;
                ${LEAF_VERTEX_PARS_GLSL}

                #ifdef POTATO
                    varying vec3 vFogSky;
                    uniform float uFogBrightness;
                    uniform float uAerialPerspective;
                    ${SKY_COLOR_GLSL}
                    ${AERIAL_SKY_GLSL}
                #endif`
            )
            .replace(
                '#include <color_vertex>',
                `#include <color_vertex>
                #ifdef USE_COLOR_ALPHA
                    vColor = mix(vColor, atmosphereLight, uAtmosphericLight);
                #endif
                vSurfaceOcclusion = surfaceOcclusion;
                vCanopyTint = canopyTint;
                vSurfaceEmission = surfaceEmission;`
            )
            .replace(
                '#include <fog_vertex>',
                `#include <fog_vertex>
                vSkyDirection = (modelMatrix * vec4(transformed, 1.0)).xyz - cameraPosition;

                // tint.a w bajtach: 0–127 klimat, 128–191 kolor modelu,
                // od 192 sama tekstura. W każdym zakresie także kod pory.
                // 4.0 = 255 / GRASS_TINT_UNIT (config.js).
                vTint = tint.a < 0.5 ? vec4(tint.rgb * 4.0, 0.0)
                    : tint.a < 0.75 ? vec4(tint.rgb, 1.0) : vec4(1.0, 1.0, 1.0, 0.0);
                ${LEAF_VERTEX_GLSL}

                #ifdef POTATO
                    vFogSky = atmosphereFogColor(vSkyDirection, uAerialPerspective, uFogBrightness);
                #endif`
            );

    shader.fragmentShader =
        shader.fragmentShader
            .replace(
                '#include <common>',
                `#include <common>
                varying vec3 vSkyDirection;
                varying vec4 vTint;
                varying vec3 vCanopyTint;
                varying float vSurfaceOcclusion;
                varying float vSurfaceEmission;
                ${LEAF_FRAGMENT_PARS_GLSL}
                uniform float uFogBrightness;
                uniform float uNightDesaturation;
                uniform vec3 uNightTint;
                uniform sampler2D uAtlasAverage;
                uniform vec3 uOceanLight;
                ${SKY_COLOR_GLSL}
                ${AERIAL_SKY_GLSL}
                ${VIEW_GLSL}
                ${SURFACE_LIGHTING_GLSL}
                ${CANOPY_LIGHTING_GLSL}

                #ifdef POTATO
                    varying vec3 vFogSky;
                    #define FOG_SKY vFogSky
                #else
                    #define FOG_SKY atmosphereFogColor(vSkyDirection, uAerialPerspective, uFogBrightness)
                #endif`
            )
            .replace(
                '#include <fog_fragment>',
                `#ifdef USE_FOG
                    if (uUnderwater > 0.5) {

                        // Pod wodą: gęsta, niebieska mgła (Game.updateWater).

                        float waterFog = 1.0 - exp(-length(vSkyDirection) * uUnderwaterDensity);
                        gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uUnderwaterColor, 1.0)).rgb, waterFog);

                    }
                    else {

                        // Jeden wspólny callsite atmosfery także w dużym
                        // shaderze wody. ANGLE rozwija te funkcje inline.
                        float legacyFog = uFarEnabled > 0.5 ? farHaze(vSkyDirection)
                            : smoothstep(fogNear, fogFar, vFogDepth);
                        float fogFactor = atmosphereHaze(vSkyDirection, blockSky, legacyFog);
                        if (fogFactor > 0.0) {
                            vec3 fogSky = FOG_SKY;
                            gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(fogSky, 1.0)).rgb, fogFactor);
                        }

                    }

                    // Mgła chmury (od 1.46.0): kamera w niskiej chmurze -
                    // bliski teren tonie w bieli (Game.updateCloudFog).
                    if (uCloudFog.w > 0.0) {
                        float cloudFog = 1.0 - exp(-length(vSkyDirection) * uCloudFog.w);
                        gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uCloudFog.rgb, 1.0)).rgb, cloudFog);
                    }
                #endif`
            );


    // Only diffuse skylight receives the overhead foliage filter. Sun/moon
    // shadow visibility, local colored lamps and emission retain their colors.
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `
        #if defined(RE_IndirectDiffuse)
            irradiance *= canopySkyTint(vCanopyTint);
        #endif
        #include <lights_fragment_end>`);

    // Dynamiczne światło korzysta z tekstur 3D, cienie słońca - z tekstur
    // głębi (gra wymaga WebGL 2 - main.js).

    Object.assign(shader.uniforms, dynamicLightUniforms, meteorLightUniforms, shadowUniforms, bounceUniforms, campfireLightUniforms, cloudUniforms);

    shader.vertexShader =
        shader.vertexShader
            .replace(
                '#include <common>',
                `#include <common>
                varying vec3 vWorldPosition;
                varying vec3 vWorldNormal;`
            )
            .replace(
                '#include <fog_vertex>',
                `#include <fog_vertex>
                vWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
                vWorldNormal = objectNormal;`
            );

    shader.fragmentShader =
        shader.fragmentShader.replace(
            '#include <common>',
            `#define USE_DYNAMIC_LIGHT
            #include <common>
            varying vec3 vWorldPosition;
            varying vec3 vWorldNormal;
            uniform highp sampler3D uDynamicLight;
            uniform vec3 uDynamicOrigin;
            uniform float uDynamicSize;
            uniform float uDynamicEnabled;
            ${METEOR_LIGHT_GLSL}
            ${CAMPFIRE_LIGHT_GLSL}
            ${SHADOW_GLSL}
            ${CLOUD_SHADOW_GLSL}

            #ifndef USE_SUN_SHADOWS
                uniform int uSunShadowLight;
            #endif

            ${BOUNCE_GLSL}`
        );


    // Cienie słońca: światło, które rzuca cienie, dochodzi tylko tam,
    // gdzie nic go nie zasłania (blockSun), reszta - jak dotąd.

    shader.fragmentShader =
        shader.fragmentShader.replace(
            '#include <lights_fragment_begin>',
            `#ifdef USE_SUN_SHADOWS
                ${shadowLightsChunk('blockSun', 'blockSky', 'blockAmbient', null, 'blockCloud')}
            #else
                ${shadowLightsChunk('blockSky', 'blockSky', 'blockAmbient', 'uAtmosphericLight > 0.5', 'blockCloud')}
            #endif`
        );


    const before = 'varying vec2 vMapUv;';
    const after = 'centroid varying vec2 vMapUv;';


    shader.vertexShader =
        shader.vertexShader.replace(
            '#include <uv_pars_vertex>',
            THREE.ShaderChunk.uv_pars_vertex.replace(before, after)
        );

    shader.fragmentShader =
        shader.fragmentShader.replace(
            '#include <uv_pars_fragment>',
            THREE.ShaderChunk.uv_pars_fragment.replace(before, after)
        );

    installLightingDiagnostics(shader, { albedo: 'blockTexel', normal: 'vWorldNormal', sky: 'blockSky',
        ao: 'surfaceDecodeLight(vSurfaceOcclusion)', visibility: '\n#ifdef USE_SUN_SHADOWS\nblockSun\n#else\nblockSky\n#endif\n' });

    // Kołysanie drzew (1.40.0): pień wygina się razem z koroną. Tylko
    // zwykły materiał terenu - rośliny, liście i woda (nested) używają
    // plantMotion po swojemu i same decydują o ruchu.

    if (!nested) {

        shader.uniforms.uTime = plantWindUniforms.uTime;
        shader.uniforms.uTreeWind = plantWindUniforms.uTreeWind;
        Object.assign(shader.uniforms, treeShakeUniforms);

        shader.vertexShader = shader.vertexShader
            .replace(
                '#include <common>',
                `#include <common>
                uniform float uTime;
                attribute vec2 plantMotion;
                ${TREE_SWAY_GLSL}
                ${TREE_SHAKE_GLSL}`
            )
            .replace(
                '#include <project_vertex>',
                `transformed += treeSwayOffset((modelMatrix * vec4(transformed, 1.0)).xyz, plantMotion.x, uTime);
                transformed += treeShakeOffset((modelMatrix * vec4(position, 1.0)).xyz, plantMotion.x, false);
                #include <project_vertex>`
            );

    }

};

// ------------------------------------------------------------
// MATERIAŁ ROŚLIN
//
// Ten sam shader co bloki, a do tego:
//   - przezroczyste piksele tekstury są pomijane (alphaTest),
//   - góra rośliny kołysze się na wietrze (uTime z viewUniforms).
// Rośliny są w osobnej grupie geometrii chunka (ChunkMesher.js),
// więc zwykłe bloki nie płacą za przezroczystość.
// ------------------------------------------------------------

export const plantMaterial =
    new THREE.MeshLambertMaterial({

        map: blockAtlasTexture,

        vertexColors: true,

        alphaTest: 0.5

    });


// Held items or small previews without animation data remain stationary.
plantMaterial.defaultAttributeValues = { color: [1, 1, 1], uv: [0, 0], uv1: [0, 0], plantMotion: [0, 0], surfaceProfile: [0, 0], canopyTint: [1, 1, 1] };

plantMaterial.onBeforeCompile = (shader, renderer) => {

    blockMaterial.onBeforeCompile(shader, renderer, true);
    Object.assign(shader.uniforms, plantWindUniforms);

    // Bez mokrej ziemi i kałuż (to nie są płaskie wierzchy bloków);
    // śnieg i szron bielą część pikseli rośliny.
    shader.fragmentShader = `#define NO_WET_GROUND\n#define SNOW_ON_PLANT\n${shader.fragmentShader}`;

    // Roślina kołysze się, a mapa cieni nie - większy zapas, żeby
    // źdźbła nie cieniowały same siebie w paski (Shadows.js).

    shader.fragmentShader = `#define SUN_SHADOW_RECEIVER_BIAS (uPlantShadowInfo.w > 0.5 ? 0.03 : 0.3)\n${shader.fragmentShader}`;


    // Explicit motion weights keep roots anchored and let underwater plants
    // move gently. Floating leaves follow the same waves as the water surface.

    shader.vertexShader = shader.vertexShader
        .replace(
            '#include <common>',
            `#include <common>
            uniform float uTime;
            uniform float uWaveHeight;
            attribute vec2 plantMotion;
            ${PLANT_WIND_GLSL}`
        )
        .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>

            vec3 plantWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
            transformed += plantWindOffset(plantWorld, plantMotion, uTime, uWaveHeight);`
        );

};

// ------------------------------------------------------------
// MATERIAŁ LIŚCI (i płaskich dekoracji - opadłe liście, wieniec)
//
// Ten sam shader co bloki, a przezroczyste piksele tekstury są
// pomijane (prześwity w liściach). Zwykłe liście (sześciany) stoją -
// kołysząc się rozjechałyby się na szwach; liście z 8 części kołyszą się
// każda część osobno (niżej). Osobna grupa geometrii
// chunka (ChunkMesher.js), żeby zwykłe bloki nie płaciły za
// przezroczystość.
// ------------------------------------------------------------

export const leafMaterial =
    new THREE.MeshLambertMaterial({

        map: blockAtlasTexture,

        vertexColors: true,

        alphaTest: 0.5

    });


leafMaterial.defaultAttributeValues = { ...leafMaterial.defaultAttributeValues, surfaceProfile: [0, 0], plantMotion: [0, 0], canopyTint: [1, 1, 1] };
leafMaterial.onBeforeCompile = (shader, renderer) => {

    // Szybkie liście (define FAST_LEAVES, bez alphaTest): prześwity
    // zamalowane ciemnym kolorem liści - jak cień w głębi korony.

    shader.fragmentShader =
        shader.fragmentShader.replace(
            '#include <color_fragment>',
            `#ifdef FAST_LEAVES
                if (diffuseColor.a < 0.5) {
                    diffuseColor.rgb = texture2D(uAtlasAverage, vMapUv).rgb * 0.38;
                }
                diffuseColor.a = 1.0;
            #else
                // vLeaf.x koduje 1 + zimę gatunku i opcjonalnie 4 za teksturę jesieni.
                if (uCrownLoss > 0.0 && vLeaf.x > 0.5 && vLeaf.w < 0.5 && mod(vLeaf.x, 4.0) > 1.9
                    && shedLeaf(vMapUv, diffuseColor.rgb)) diffuseColor.a = 0.0;
            #endif
            #include <color_fragment>`
        );

    blockMaterial.onBeforeCompile(shader, renderer, true);

    // Liście bez kałuż i mokrych plam (mają własne cieniowanie).
    shader.fragmentShader = `#define NO_WET_GROUND\n${shader.fragmentShader}`;

    // Liście z 8 części (ChunkMesher.addLeafParts): każda część kołysze
    // się lekko w całości - plantMotion.x - siła, y - faza (zwykłe liście:
    // 0, stoją). Kołysanie na wietrze wył. (uPlantSway) - stoją wszystkie.

    // Od 1.40.0: plantMotion.x to wysokość dla kołysania całego drzewa
    // (treeSwayOffset), a y - faza drżenia części (0 - część nie drży);
    // siła drżenia wynika z fazy.

    shader.uniforms.uTime = plantWindUniforms.uTime;
    shader.uniforms.uPlantSway = plantWindUniforms.uPlantSway;
    shader.uniforms.uTreeWind = plantWindUniforms.uTreeWind;
    Object.assign(shader.uniforms, treeShakeUniforms);

    shader.vertexShader = shader.vertexShader
        .replace(
            '#include <common>',
            `#include <common>
            uniform float uTime;
            uniform float uPlantSway;
            attribute vec2 plantMotion;
            ${TREE_SWAY_GLSL}
            ${TREE_SHAKE_GLSL}`
        )
        .replace(
            '#include <project_vertex>',
            `if (plantMotion.y > 0.0) {
                float leafPhase = plantMotion.y * 6.2831853;
                vec2 leafWorld = (modelMatrix * vec4(position, 1.0)).xz;
                float leafGust = .68 + .32 * sin(uTime * 1.74532925 + uTreeWind.w - .43 * dot(leafWorld, uTreeWind.xy) - 1.0);
                float leafAmount = 0.6 + 0.4 * fract(plantMotion.y * 7.31);
                vec2 leafFlutter = uTreeWind.xy * (.42 + .58 * sin(uTime * 2.4 + leafPhase))
                    + vec2(-uTreeWind.y, uTreeWind.x) * .44 * cos(uTime * 1.55 + leafPhase * 1.3);
                transformed += vec3(leafFlutter.x, .38 * sin(uTime * 1.9 + leafPhase * 1.7), leafFlutter.y)
                    * leafAmount * leafGust * .023 * uPlantSway;
            }
            transformed += treeSwayOffset((modelMatrix * vec4(transformed, 1.0)).xyz, plantMotion.x, uTime);
            transformed += treeShakeOffset((modelMatrix * vec4(position, 1.0)).xyz, plantMotion.x, true);
            #include <project_vertex>`
        );

};


// Przełącza szybkie liście w materiale (ChunkMesher.setFastLeaves -
// osobno, w meshach).

export function setLeafMaterialFast(on) {

    leafMaterial.defines = leafMaterial.defines ?? {};

    if (('FAST_LEAVES' in leafMaterial.defines) === on) {
        return;
    }

    if (on) {
        leafMaterial.defines.FAST_LEAVES = '';
    }
    else {
        delete leafMaterial.defines.FAST_LEAVES;
    }

    leafMaterial.alphaTest = on ? 0 : 0.5;

    leafMaterial.needsUpdate = true;

    // Mapa cieni: szybkie liście rzucają pełny cień.

    setShadowFastLeaves(on);

}

// ------------------------------------------------------------
// MATERIAŁ WODY
//
// Ten sam shader co bloki, a do tego:
//   - woda jest półprzezroczysta - patrząc z góry widać dno, z boku
//     (pod małym kątem) jest gęstsza, jak prawdziwa woda,
//   - tekstura wody powoli płynie: dwie warstwy w różne strony,
//     piksele zostają ostre,
//   - powierzchnia faluje również na pochyłych, płytkich strumieniach,
//   - widać ją z obu stron (spod wody też).
// Woda jest w osobnej grupie geometrii chunka (ChunkMesher.js),
// rysowanej po wszystkim, co nieprzezroczyste.
// Liczby: WATER_... w config.js.
// ------------------------------------------------------------

const waterTile = ATLAS_TILES.water;

// Nurt rzeki w UV ściany wody (ChunkMesher.js): środek kafelka wody
// przesunięty o nurt / 3.97 bloku/s razy WATER_FLOW_UV rozmiaru kafelka.
export const WATER_FLOW_UV = 0.35;

// Bok spadającej wody (0.73.0): zamiast nurtu UV niesie spadek (u: 1/16
// na blok spadku) i znacznik WATER_FALL_MARK (v poza kafelkiem). Od 0.87.0
// shader rysuje z tego pikselowe smugi i pianę (WaterfallPixels.js).
export const WATER_FALL_MARK = 2;

// Woda z bliska jest półprzezroczysta (widać przez nią ciemne dno), więc
// wydaje się trochę jaśniejsza i mniej niebieska niż sama tekstura -
// daleka (nieprzezroczysta) woda dostaje taki odcień: mnożnik koloru
// tekstury, bez szwu na granicy zasięgu widzenia. Tak samo bliska woda
// tam, gdzie pod nią nie ma już narysowanego dna (waterMaterial).
export const FAR_WATER_TINT_RGB = [2.2, 1.13, 0.75];

export const waterUniforms = {
    ...waterReflectionUniforms,

    // Jak wysoko faluje powierzchnia (bloki; 0 = płaska) - /woda fale.
    uWaveHeight: plantWindUniforms.uWaveHeight,

    // Sztorm na morzu (od 1.15.0): fale z wiatrem (WaterWave.js) i ile
    // jest piany na grzbietach (0-1). Ustawia Game.
    uSeaWave: plantWindUniforms.uSeaWave,
    uSeaSurface: plantWindUniforms.uSeaSurface,
    uSeaFoam: { value: 0 },

    uWaterOpacity: { value: WATER_OPACITY },
    uWaterOpacityGrazing: { value: WATER_OPACITY_GRAZING },

    // Kafelek wody w atlasie: róg (u, v) i rozmiar.
    uWaterTile: {
        value: new THREE.Vector4(
            waterTile.x / ATLAS_COLUMNS,
            1 - (waterTile.y + 1) / ATLAS_ROWS,
            1 / ATLAS_COLUMNS,
            1 / ATLAS_ROWS
        )
    },

    // Pikseli na kafelek w atlasie (16; z paczką tekstur więcej) i czy
    // atlas ma mipmapy (TextureAtlas.js) - woda sama wybiera kopię
    // atlasu (textureLod), bo jej współrzędne skaczą co piksel.
    uAtlasTile: { value: 16 },
    uAtlasMipmaps: { value: 0 },

    // Średni kolor tekstury wody (liniowy) - z niego kolory wodospadów.
    uWaterAverage: waterfallColorUniforms.uWaterAverage

};

atlasAveragesReady.then(() => {

    const average = getAtlasAverage('water');
    if (average) waterUniforms.uWaterAverage.value.copy(average);

}, () => {});

atlasReady.then((atlas) => {

    waterUniforms.uAtlasTile.value = atlas.tileSize;
    waterUniforms.uAtlasMipmaps.value = atlas.mipmaps ? 1 : 0;

}, () => {});


export const waterMaterial =
    new THREE.MeshLambertMaterial({

        map: blockAtlasTexture,

        vertexColors: true,

        transparent: true,

        side: THREE.DoubleSide

    });

// The existing chunk attribute doubles as water wave/face metadata. Defaults
// also allow the empty prewarm geometry to compile this exact shader variant.
waterMaterial.defaultAttributeValues = {
    ...waterMaterial.defaultAttributeValues, plantMotion: [0, 1], surfaceProfile: [0, 0], canopyTint: [1, 1, 1], tint: [0, 0, 0, 1]
};

waterMaterial.onBeforeCompile = (shader, renderer) => {

    blockMaterial.onBeforeCompile(shader, renderer, true);

    Object.assign(shader.uniforms, waterUniforms, chunkMaskUniforms, iceUniforms);

    // Woda nie moknie.
    // UV wody koduje nurt. Średnia z atlasu usunęłaby kolor głębi przy granicy chunków.
    shader.fragmentShader = `#define WATER_SURFACE_RENDER\n#define NO_WET_GROUND\n${shader.fragmentShader}`;


    shader.vertexShader = shader.vertexShader
        .replace(
            '#include <common>',
            `#include <common>
            uniform float uTime;
            uniform float uWaveHeight;
            attribute vec2 plantMotion;
            #ifdef POTATO
                attribute vec2 surfaceProfile;
                varying vec2 vSurfaceProfile;
            #endif
            varying vec3 vWaterWorld;
            varying vec3 vWaterNormal;
            varying float vWaterFace;
            varying vec3 vSurf;
            ${WATER_WAVE_GLSL}
            ${ICE_WAVE_GLSL}
            ${SURF_WAVE_GLSL}`
        )
        .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>

            vec3 waterWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
            // Woda ma tint.a = 1. Surowe RG przechowują bliskość brzegu i wysokość klifu.
            vSurf = vec3(tint.rg, sign(tint.r));

            // Wierzchołki powierzchni falują: kilka fal
            // w różnych kierunkach. Zależy tylko od miejsca w świecie,
            // więc sąsiednie bloki (i chunki) falują razem, bez szpar.

            if (plantMotion.x > 0.0) {

                // (W sztormie po tafli morza idą jeszcze długie fale
                // z wiatrem - WaterWave.js.)
                float wave = waterWave(waterWorld.xz, uTime) * uWaveHeight + seaSwell(waterWorld, uTime);
                if (vSurf.x > 0.0) {
                    wave += surfLift(waterWorld.xz, vSurf.xy, uTime);
                }

                wave = iceWave(waterWorld, wave);
                transformed.y += wave * plantMotion.x;
                waterWorld.y += wave * plantMotion.x;

            }

            vWaterWorld = waterWorld;
            #ifdef POTATO
                vSurfaceProfile = surfaceProfile;
            #endif
            vWaterNormal = normalize(mat3(modelMatrix) * objectNormal);
            vWaterFace = plantMotion.y * 2.0 - 1.0;`
        );


    shader.fragmentShader = shader.fragmentShader
        .replace(
            '#include <common>',
            `#include <common>
            uniform float uTime;
            uniform vec4 uWaterTile;
            uniform float uAtlasTile;
            uniform float uAtlasMipmaps;
            uniform float uWaterOpacity;
            uniform float uWaterOpacityGrazing;
            uniform vec3 uWaterAverage;
            uniform float uSeaFoam;
            #ifdef POTATO
                varying vec2 vSurfaceProfile;
            #endif
            varying vec3 vWaterWorld;
            varying vec3 vWaterNormal;
            varying float vWaterFace;
            varying vec3 vSurf;
            ${WATER_WAVE_GLSL}
            ${SURF_WAVE_GLSL}
            ${CHUNK_MASK_GLSL}`
        )
        .replace(
            '#include <map_pars_fragment>',
            `#include <map_pars_fragment>

            // Piksel tekstury wody w miejscu p (powtarza się co blok),
            // z kopii atlasu lod (mipmapy - z daleka mniejsza).

            vec4 waterTexel(vec2 p, float lod) {

                vec2 cell = (floor(fract(p) * uAtlasTile) + 0.5) / uAtlasTile;

                return textureLod(map, uWaterTile.xy + cell * uWaterTile.zw, lod);

            }

            ${SEA_FOAM_GLSL}
            ${SURF_FOAM_GLSL}

            ${WATERFALL_PIXEL_GLSL}
            ${WATER_SURFACE_GLSL}
            ${ICE_SURFACE_GLSL}
            ${WATERFALL_AVERAGE_GLSL}`
        )
        .replace(
            '#include <map_fragment>',
            `vec3 waterNormal = normalize(vWaterNormal);

            // Płaszczyzna tekstury: góra / dół - x, z; boki - poziomo i y.

            vec2 waterPlane = abs(vWaterFace) > 0.5
                ? vWaterWorld.xz
                : (abs(waterNormal.x) > 0.5 ? vWaterWorld.zy : vWaterWorld.xy);

            // Dwie warstwy płyną w różne strony (na bokach - w dół).

            vec2 flowA = abs(vWaterFace) > 0.5 ? vec2(0.06, 0.025) : vec2(0.0, 0.35);
            vec2 flowB = abs(vWaterFace) > 0.5 ? vec2(-0.035, 0.05) : vec2(0.02, 0.22);

            // Rzeka: nurt zapisany w UV (środek kafelka przesunięty o nurt) -
            // na wierzchu obie warstwy płyną z nurtem (trochę inaczej, żeby
            // było widać ruch wody, a nie przesuwany obrazek).

            vec2 riverFlow = ((vMapUv - uWaterTile.xy) / uWaterTile.zw - 0.5) / ${WATER_FLOW_UV.toFixed(3)} * ${(127 / 32).toFixed(4)};

            if (abs(vWaterFace) > 0.5 && dot(riverFlow, riverFlow) > 0.01) {

                vec2 across = vec2(-riverFlow.y, riverFlow.x);

                flowA = -riverFlow * ${RIVER_TEXTURE.toFixed(3)};
                flowB = -riverFlow * ${(RIVER_TEXTURE * 0.7).toFixed(3)} + across * 0.04;

            }

            // Kopia atlasu: ile pikseli tekstury przypada na piksel ekranu.

            vec2 waterTexels = vec2(length(dFdx(waterPlane)), length(dFdy(waterPlane))) * uAtlasTile;

            float waterLod = uAtlasMipmaps > 0.5 ? max(0.0, log2(max(waterTexels.x, waterTexels.y))) : 0.0;

            // O pokryciu decyduje kolumna pod pikselem, niezależnie od
            // tłumienia fal na wspólnych rogach sąsiednich bloków.
            float iceThickness = vWaterFace > 0.5 ? surfaceIceAt(vWaterWorld) : 0.0;
            float frozen = iceFilm(iceThickness);
            float iceSnow = 0.0;
            vec4 waterColor = frozen >= 1.0 ? vec4(1.0) : mix(
                waterTexel(waterPlane + flowA * uTime, waterLod),
                waterTexel(waterPlane + flowB * uTime + 0.37, waterLod),
                0.5
            );

            float waterFoam = 0.0;
            ${WATER_TRANSMISSION_GLSL}

            // Ostatni fragment tafli rozwijamy na tę samą płaszczyznę
            // co pionowy bok. Przy krawędzi obie strony mają identyczne
            // położenie, spadek i czas, także gdy fala podnosi próg.
            bool fallSide = abs(vWaterFace) <= 0.5 && riverFlow.y > ${(WATER_FALL_MARK * 127 / 32 * 0.6).toFixed(3)};
            bool fallTop = vWaterFace > 0.5 && vSurfaceProfile.x >= 15.5;
            if (fallSide || (fallTop && frozen < 1.0)) {
                vec2 sheet = waterPlane;
                float lead = 0.0;
                float fall = 0.0;
                if (fallTop) {
                    vec2 approach = waterfallApproach(waterPlane, int(vSurfaceProfile.x / 16.0 + 0.5));
                    lead = approach.y;
                    sheet = vec2(approach.x, vWaterWorld.y + lead);
                } else {
                    fall = floor(riverFlow.x * ${(32 / 127 * 16).toFixed(4)} + 0.5);
                }
                float depth = fall - fract(vWaterWorld.y) - lead;

                vec3 fallColor = mix(vec3(${WATER_SHALLOW_RGB.join(', ')}), uWaterAverage, 0.18);
                vec4 fallPixel = waterfallPixel(uCloudNoise, sheet, depth, uTime, fallColor);

                float fallFar = smoothstep(0.6, 1.8, max(waterLod, log2(max(waterTexels.x, waterTexels.y) * 16.0 / uAtlasTile)));
                vec3 striations = mix(fallPixel.rgb, waterfallAverage(depth, fallColor), fallFar);
                float cover = 1.0 - smoothstep(0.02, 0.94, lead);
                waterColor.rgb = mix(waterColor.rgb, striations, cover);
                // Gęsta kurtyna zasłania spód górnej tafli widziany od dołu.
                waterFoam = (0.69 + 0.02 * fallPixel.a) * cover;
            }

            // Sztorm: piana pojawia się w krótkich odcinkach na grzbietach.

            float seaWhite = 0.0;

            if (uSeaFoam > 0.01 && vWaterFace > 0.5 && abs(vWaterWorld.y - uSeaSurface) < 1.0 && frozen < 1.0) {

                float seaLift = seaCrest(vWaterWorld.xz, uTime, uSeaWave.yz);

                // Grzbiety trochę jaśniejsze, doliny ciemniejsze - fale widać
                // także tam, gdzie tafla jest już płaska (daleko od kamery).
                waterColor.rgb *= 1.0 + 0.16 * uSeaFoam * seaLift;

                seaWhite = seaFoamAt(uCloudNoise, vWaterWorld.xz, uSeaWave.yz, uTime, uSeaFoam, seaLift,
                    distance(vWaterWorld.xz, cameraPosition.xz));
                waterFoam = max(waterFoam, seaWhite * 0.55);

            }

            // Przybój nie potrzebuje wiatru. Pochylenie fal porusza odbiciem.
            #ifndef POTATO
                vec3 surfNormal = cross(dFdx(vWaterWorld), dFdy(vWaterWorld));
            #endif
            if (vSurf.x > 0.0 && vWaterFace > 0.5 && !fallTop && uUnderwater < 0.5 && frozen < 1.0) {
                vec2 surf = surfFoam(uCloudNoise, waterPlane, vSurf, uTime, uSeaFoam,
                    max(waterTexels.x, waterTexels.y) / uAtlasTile);
                seaWhite = max(seaWhite, surf.x);
                waterFoam = max(waterFoam, surf.x * 0.71);
                waterColor.rgb = mix(waterColor.rgb, vec3(0.13, 0.58, 0.56), surf.y * 0.32);
                #ifndef POTATO
                    ripple += surfNormal.xz * sign(surfNormal.y) / max(length(surfNormal), 1e-8)
                        * (2.9 * waterDetail * smoothstep(0.0, 0.3, vSurf.x));
                #endif
            }

            if (frozen > 0.0) {
                float footprint = max(waterTexels.x, waterTexels.y) / uAtlasTile;
                vec3 ice = iceAlbedo(vWaterWorld, iceThickness, footprint, iceSnow);
                waterColor.rgb = mix(waterColor.rgb, ice, frozen);
                ripple *= 1.0 - frozen;
                waterStreak *= 1.0 - frozen;
                waterFoam *= 1.0 - frozen;
                seaWhite *= 1.0 - frozen;
            }

            diffuseColor *= waterColor;`
        )
        .replace(
            '#include <alphamap_fragment>',
            `#include <alphamap_fragment>

            // Z góry widać dno, z boku woda jest gęstsza.

            float waterFacing = abs(dot(normalize(cameraPosition - vWaterWorld), waterNormal));

            diffuseColor.a = mix(uWaterOpacityGrazing, uWaterOpacity, pow(waterFacing, 0.6));
            ${WATER_OPACITY_GLSL}

            // Spieniona spadająca woda prawie nie prześwituje.

            diffuseColor.a = max(diffuseColor.a, waterFoam * 1.4);

            // Przy granicy prawdziwych chunków (z dalekim terenem za nimi):
            // promień przez wodę schodzi pod powierzchnię i wychodzi poza
            // narysowane chunki, zanim trafi w dno - tam pod wodą nie ma
            // nic (daleki teren ma wierzch na poziomie wody), więc przez
            // wodę widać by jasne niebo (pas wzdłuż granicy). Sprawdzamy
            // kilka głębokości: im płycej promień już jest poza chunkami,
            // tym bardziej woda jest nieprzezroczysta, w kolorze dalekiej
            // wody.

            if (uFarEnabled > 0.5 && vWaterFace > 0.5) {

                vec3 waterRay = vWaterWorld - cameraPosition;

                if (waterRay.y < -0.001) {

                    vec2 waterRun = waterRay.xz / -waterRay.y;

                    float waterEdge = 0.0;

                    for (int i = 0; i < 4; i++) {

                        float depth = 1.5 * exp2(float(i));

                        vec2 offset = waterRun * depth;

                        float run = length(offset);

                        if (run > 48.0) {
                            offset *= 48.0 / run;
                        }

                        if (!chunkMeshed(vWaterWorld.xz + offset)) {
                            waterEdge = max(waterEdge, 1.0 - float(i) * 0.1);
                        }

                    }

                    diffuseColor.a = mix(diffuseColor.a, 1.0, waterEdge);

                }

            }

            // Piana sztormu i przyboju ma własną biel - nie barwi jej kolor wody ani
            // zabarwienie przy granicy dalekiego terenu.
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.94, 0.97), seaWhite * 0.9);`
        )
        .replace(
            '#include <opaque_fragment>',
            `${WATER_LIGHT_GLSL}
            #include <opaque_fragment>`
        );

};

// ------------------------------------------------------------
// TRYB ZIEMNIAKA
//
// Włącza albo wyłącza prostszą wersję shadera (define POTATO) w podanych
// materiałach. Zmiana defines = nowy shader, więc tylko gdy się zmienia.
// ------------------------------------------------------------

export function setPotatoDefine(materials, on) {

    for (const material of materials) {

        material.defines = material.defines ?? {};

        if (('POTATO' in material.defines) === on) {
            continue;
        }

        if (on) {
            material.defines.POTATO = '';
        }
        else {
            delete material.defines.POTATO;
        }

        material.needsUpdate = true;

    }

}

// ------------------------------------------------------------

// Nazwa kafelka atlasu dla danej ściany bloku
// (np. 'grass_side' dla boku trawy).

export function getFaceTexture(
    textures,
    faceName
) {
    return getSurfaceFaceTexture(textures, faceName);
}

// ------------------------------------------------------------

export const FACE_NAMES = [

    'right',   // +X
    'left',    // -X

    'top',     // +Y
    'bottom',  // -Y

    'front',   // +Z
    'back'     // -Z

];

// ------------------------------------------------------------
// SZABLON ŚCIAN BLOKU
//
// Dla każdej z 6 ścian: kierunek (normalna), 4 rogi i 6 indeksów
// (dwa trójkąty). Dane są wyciągnięte z BoxGeometry, więc układ
// wierzchołków i tekstur jest dokładnie taki sam jak wtedy,
// gdy każdy blok był osobnym sześcianem.
//
// Rogi są w współrzędnych 0..1 (róg bloku w 0,0,0).
// Kolejność rogów na ścianie:
//   0 - lewy górny     1 - prawy górny
//   2 - lewy dolny     3 - prawy dolny
// ------------------------------------------------------------

function createBlockFaces() {

    const box =
        new THREE.BoxGeometry(1, 1, 1);

    const position = box.getAttribute('position');
    const normal = box.getAttribute('normal');
    const index = box.getIndex();

    const faces = [];


    for (
        let faceIndex = 0;
        faceIndex < FACE_NAMES.length;
        faceIndex++
    ) {

        const firstVertex = faceIndex * 4;

        const corners = [];


        for (let i = 0; i < 4; i++) {

            const vertex = firstVertex + i;

            // BoxGeometry ma środek w 0,0,0 - przesuwamy o 0.5.

            corners.push([
                Math.round(position.getX(vertex) + 0.5),
                Math.round(position.getY(vertex) + 0.5),
                Math.round(position.getZ(vertex) + 0.5)
            ]);

        }


        const indices = [];

        for (let i = 0; i < 6; i++) {

            indices.push(
                index.getX(faceIndex * 6 + i) - firstVertex
            );

        }


        faces.push({

            name: FACE_NAMES[faceIndex],

            normal: [
                Math.round(normal.getX(firstVertex)),
                Math.round(normal.getY(firstVertex)),
                Math.round(normal.getZ(firstVertex))
            ],

            corners,
            indices

        });

    }


    box.dispose();

    return faces;

}


export const BLOCK_FACES = createBlockFaces();

// ------------------------------------------------------------
// UV ŚCIAN
//
// Dla jednego kafelka atlasu zwraca 4 wersje UV: obrócone
// o 0, 90, 180 i 270 stopni. Każda wersja to 8 liczb:
// u,v dla rogów 0, 1, 2, 3 (w kolejności z szablonu ścian).
// ------------------------------------------------------------

// Rogi ściany wymienione "po okręgu":
// lewy górny -> prawy górny -> prawy dolny -> lewy dolny.

const CORNER_CYCLE = [0, 1, 3, 2];


function createRotatedUVs(textureName) {

    const {
        uMin,
        uMax,
        vMin,
        vMax
    } = getAtlasUV(
        textureName
    );

    return rotatedUVs(uMin, uMax, vMin, vMax);

}

// Miejsce tekstury kształtu może wskazywać kafelek lub cały układ ścian
// bloku, np. przekroje i kierunek kory leżącego pnia w tamie bobrów.
function shapeUVs(texture) {
    if (typeof texture === 'string') return FACE_NAMES.map(() => createRotatedUVs(texture));
    const block = BLOCK_TYPES[texture.block];
    return FACE_NAMES.map((face, index) => {
        const uv = createRotatedUVs(getFaceTexture(block.textures, face));
        if (block.lying && LYING_TURNS[block.lying][index]) uv.push(uv.shift());
        return uv;
    });
}

// Cztery obroty prostokąta UV (kafelek albo jego część).
function rotatedUVs(uMin, uMax, vMin, vMax) {


    // Rogi kafelka w tej samej kolejności "po okręgu".

    const tileCycle = [
        [uMin, vMax],
        [uMax, vMax],
        [uMax, vMin],
        [uMin, vMin]
    ];


    const rotations = [];


    for (let rotation = 0; rotation < 4; rotation++) {

        const uv = new Float32Array(8);


        for (let i = 0; i < 4; i++) {

            const corner = CORNER_CYCLE[i];

            const tileCorner =
                tileCycle[(i + rotation) % 4];

            uv[corner * 2] = tileCorner[0];
            uv[corner * 2 + 1] = tileCorner[1];

        }


        rotations.push(uv);

    }


    return rotations;

}

// ------------------------------------------------------------
// DANE RENDEROWANIA BLOKÓW
//
// blockRenderData[id] = {
//     uv:     [ściana][obrót] -> Float32Array(8)
//     rotate: [ściana]        -> czy losowo obracać teksturę
//     cross:  roślina (płaszczyzny) albo null
//     leaves: liście (sześcian z prześwitami)
//     flat:   płaska dekoracja { face, axis, far } albo null - która
//             ściana sześcianu, wzdłuż której osi ją przesunąć i czy pod
//             dalszą ścianę komórki (1) zamiast bliższej (0)
// }
// ------------------------------------------------------------

// Model 'flat': przyleganie -> ściana (indeks w FACE_NAMES) zwrócona
// od sąsiada, oś i strona komórki.

const FLAT_FACES = {
    [ATTACH_DOWN]: { face: 2, axis: 1, far: false },    // leży: wierzch
    [ATTACH_NORTH]: { face: 4, axis: 2, far: false },   // sąsiad -Z: przód (+Z)
    [ATTACH_SOUTH]: { face: 5, axis: 2, far: true },    // sąsiad +Z: tył (-Z)
    [ATTACH_EAST]: { face: 1, axis: 0, far: true },     // sąsiad +X: lewa (-X)
    [ATTACH_WEST]: { face: 0, axis: 0, far: false }     // sąsiad -X: prawa (+X)
};

// Obrót ścian bloku bez leżenia i ściany z korą stojącego pnia (boki).
const NO_TURN = [0, 0, 0, 0, 0, 0];
const SIDE_FACES = [true, true, false, false, true, true];
const LYING_END_FACES = { x: [0, 1], z: [4, 5] };

// Dolne trzy bity określają siłę zmiany zieleni, wyższe wskazują
// termin kwitnienia w uFlowerFade. Tylko kwiaty bez etapów dostają
// taki termin. Paczki z etapami mają własny kalendarz w plantSeasons.
const BLOOM = { crocus: 1, dandelion: 2, poppy: 3, cornflower: 3, chamomile: 3, heather: 4 };

function groundSeasonCode(name, block) {
    // Rośliny wynurzone płowieją, podwodne pozostają zielone.
    const bank = block.riverPlant?.kind;
    if (bank === 'cattail' || bank === 'sedge') return 7;
    if (bank === 'loosestrife') return 3 * 8 + 7;
    if (bank === 'lily') return 3 * 8 + 4;
    if (bank === 'duckweed') return 3;
    if (name === 'moss' || name === 'moss_carpet') return 3;
    if (block.tint) return 7;
    if (block.bush || block.vine || block.lowPlant) return 4;
    if (block.plantPack) {
        if (block.riverPlant?.tuft?.bracket || block.riverPlant?.tuft?.coating) return 0;
        return plantSeasonInfo(block.id)?.seasons?.includes(3) ? 2 : 5;
    }
    if (block.model === 'cross' && block.cut) return (BLOOM[name] ?? 0) * 8 + 6;
    return 0;
}

export const blockRenderData =
    new Array(MAX_BLOCK_ID + 1).fill(null);
setPlantDrawData(blockRenderData);


for (
    const [name, definition]
    of Object.entries(
        BLOCK_TYPES
    )
) {

    // Ognisko, pochodnie i skrzynie rysują własne modele.
    if (definition.model === 'structure' || definition.model === 'chest' || definition.model === 'door') continue;

    const rotatedFaces =
        definition.randomRotation ?? [];


    for (const faceName of rotatedFaces) {

        if (!FACE_NAMES.includes(faceName)) {

            throw new Error(
                `Blok "${name}": nieznana ściana ` +
                `w randomRotation: ${faceName}`
            );

        }

    }


    blockRenderData[definition.id] = {
        surfaceProfiles: FACE_NAMES.map(faceName => blockSurfaceProfile(definition, faceName)),

        // Composed once while loading the atlas; variants reuse the same
        // opaque/cutout face and material instead of adding overlay geometry.
        // Pień z arkuszem kory: boki losowane z 64 kafelków.
        // (Leżący pień - 1.36.0 - ma arkusz stojącego pnia swojego gatunku.)
        bark: barkSheet(definition.barkOf ?? name),

        worldTextureVariants: name === 'pine_log_upper'
            ? [definition.textures.side, ...PINE_TRANSITION_TEXTURES].map(texture => FACE_NAMES.map(faceName =>
                createRotatedUVs(['top', 'bottom'].includes(faceName)
                    ? getFaceTexture(definition.textures, faceName) : texture)))
            : name === 'moss_carpet'
                ? MOSS_CARPET_TEXTURES.map(texture => FACE_NAMES.map(() => createRotatedUVs(texture)))
                // Blok trawy: warianty różnią się tylko wierzchem (kwiatki,
                // koniczyna...); boki i spód są wspólne.
                : name === 'grass'
                    ? grassTopVariants(definition)
                    : null,

        // Roślina: płaszczyzny z jedną teksturą (ChunkMesher.addPlants).

        cross: definition.model === 'cross'
            ? {
                texture: getFaceTexture(definition.textures, 'front'),
                uv: getAtlasUV(getFaceTexture(definition.textures, 'front')),
                planes: definition.plant?.planes ?? 2,
                height: definition.plant?.height ?? 1,
                width: definition.plant?.width ?? 0.45,
                // Roślina z paczki: płaszczyzny tak duże jak obrazek
                // (w blokach), bez losowej wysokości - 16 pikseli na blok.
                sprite: definition.plant?.sprite ?? null
            }
            : null,

        riverPlant: definition.model === 'riverPlant'
            ? { ...definition.riverPlant, uv: getAtlasUV(definition.riverPlant.texture ?? 'snow') }
            : null,

        leaves: definition.model === 'leaves',

        // Kołysanie drzewa (1.40.0, blocks/treeSway.js): mnożnik wysokości
        // nad ziemią dla pnia i liści (0 - olbrzym, stoi); null - blok nie
        // jest częścią żywego drzewa. swayTree - gatunek (pień kołysze
        // się tylko pod własną koroną).
        sway: definition.tree && (definition.part === 'log' || definition.part === 'leaves') ? swayScale(definition.tree) : null,
        swayTree: definition.tree ?? null,
        swayLog: definition.part === 'log',

        // Liście i opadłe liście drzew: kod palety pór roku (LeafSeasons.js); 0 - nie liść.
        // (Liście krzewów jagodowych - pole leafSeason, paleta w LeafSeasons.js.)
        leafCode: definition.tree && (definition.part === 'leaves' || definition.part === 'litter')
            ? leafCode(definition.tree, definition.part === 'litter', definition.autumnLeaves === true)
            : definition.leafSeason ? leafCode(definition.leafSeason) : 0,

        // Schody, półbloki, płoty, furtki, stół stolarski (0.90.0):
        // pudełka z ShapeBoxes.js (ChunkMesher.addShape).
        // sprite - obrazek większy niż blok rozciągnięty na pudełka (wigwam - 1.31.0).
        shape: definition.model === 'shape' ? { kind: shapeInfo(definition.id)?.kind, topTurn: shapeInfo(definition.id)?.topTurn ?? 0, sprite: shapeInfo(definition.id)?.sprite ?? null } : null,

        // Kształt z prześwitami (kratka, pnącza - 1.30.0): rysowany
        // z roślinami (materiał z alphaTest), nie z sześcianami.
        cutout: definition.model === 'shape' && definition.cutout === true,

        // Dodatkowe tekstury pudełek kształtu (np. pościel na łóżku):
        // pudełko z numerem tekstury n bierze shapeUv[n - 1].
        shapeUv: (definition.shapeTextures ?? []).map(shapeUVs),

        flat: definition.model === 'flat'
            ? FLAT_FACES[getAttach(definition.id)]
            : null,

        // Niska płyta (rośliny niskie, 1.19.0): wysokość w blokach;
        // 0 - zwykła płaska dekoracja.
        plate: definition.model === 'flat' ? definition.flat?.height ?? 0 : 0,

        // Kolor trawy zależny od klimatu (chunk.tint - ChunkMesher.js):
        // tylko zielone piksele tekstury (shader niżej).

        tint: definition.tint === true,
        groundCode: groundSeasonCode(name, definition),
        patterns: materialUVs(definition.textures),

        uv: FACE_NAMES.map(
            faceName => createRotatedUVs(
                getFaceTexture(
                    definition.textures,
                    faceName
                )
            )
        ),

        rotate: FACE_NAMES.map(
            faceName => rotatedFaces.includes(faceName)
        ),

        // Leżący pień (1.36.0): stały obrót kory na ścianach (słoje wzdłuż
        // pnia) i ściany, na które idzie arkusz kory (bez czół).
        turn: definition.lying ? LYING_TURNS[definition.lying] : NO_TURN,
        barkFaces: definition.lying
            ? LYING_TURNS[definition.lying].map((_, face) => !LYING_END_FACES[definition.lying].includes(face))
            : SIDE_FACES

    };

}

// ------------------------------------------------------------


// ------------------------------------------------------------
// CIENIE SŁOŃCA
//
// Włącza albo wyłącza cienie (define USE_SUN_SHADOWS) i daleką mapę
// cieni (USE_FAR_SHADOWS) w podanych materiałach. Zmiana defines = nowy shader, więc tylko gdy
// się zmienia.
// ------------------------------------------------------------

export function setShadowDefine(materials, on, far = false) {

    for (const material of materials) {

        setDefine(material, 'USE_SUN_SHADOWS', on);

        setDefine(material, 'USE_FAR_SHADOWS', on && far);

    }

}


export function setDefine(material, name, on) {

    material.defines = material.defines ?? {};

    if ((name in material.defines) === on) {
        return;
    }

    if (on) {
        material.defines[name] = '';
    }
    else {
        delete material.defines[name];
    }

    material.needsUpdate = true;

}
