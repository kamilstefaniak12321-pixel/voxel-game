import { LOOSE_ROCK_BLOCKS } from '../../blocks/looseRocks.js';
import {
    CHUNK_SIZE,
    CHUNK_HEIGHT,
    TERRAIN_DIRT_DEPTH,
    WORLD_BORDER
} from '../../config.js';

import { getBlockId, getBlockTypeById, canGrowOn, FRUIT_BUSHES, bushStages, BLOCK_TYPES, blockExists } from '../../blocks/BlockRegistry.js';
import { LOW_PLANTS, LOW_PLANT_NAMES, LOW_COVER_HABITAT, lowPlantType } from '../../blocks/lowPlants.js';
import { VINES, VINE_NAMES, vineId } from '../../blocks/vines.js';
import { isSoilId } from '../../blocks/soil.js';

import { PLANT_PACKS, plantStageType } from '../../blocks/plantPacks.js';

import { Noise, seedToNumber } from '../Noise.js';

import * as SHAPE from './TerrainShape.js';
import { terrainShape } from './shapes.js';


import { Geology } from './Geology.js';

import { Forests } from '../trees/Forests.js';
import { Shrubs } from '../shrubs/Shrubs.js';

import { TREE_SPECIES } from '../../blocks/trees.js';

import { Rivers } from './Rivers.js';

import { RiverVegetation } from './RiverVegetation.js';
import { Shoreline } from './Shoreline.js';
import { Seabed } from './Seabed.js';
import { Coast } from './Coast.js';

import { Biomes, BIOMES, BIOME_KEYS, BIOME_INDEX, grassTint, biomeDryness, biomeWetness } from './Biomes.js';
import { plantHabitat } from '../../blocks/plantHabitats.js';
import { PlantExcess } from './PlantExcess.js';

// ------------------------------------------------------------
// GENERATOR TERENU "REALISTYCZNY"
//
// Każda kolumna (x, z) dostaje wysokość z kilku warstw:
//
//   1. KONTYNENT    - morze, szelf, wybrzeże i niziny (profil
//                     CONTINENT_PROFILE w TerrainShape.js),
//   2. WYŻYNY       - podniesienie terenu tam, gdzie pole
//                     wypiętrzenia jest średnie; płaskowyże mają
//                     płaski wierzch i strome krawędzie,
//   3. GÓRY         - tam, gdzie wypiętrzenie jest duże: podnóże
//                     i grzbiety z pola grzbietów (doliny między
//                     nimi wychodzą same); kotliny obniżają góry,
//   4. WZGÓRZA i PAGÓRKI - falowanie, słabsze przy dużej erozji
//                     (równiny),
//   5. FORMY SZCZEGÓŁOWE - depresje, żleby, turnie.
//
// Wszystkie przejścia są płynne (smoothstep), więc między nizinami,
// wyżynami i górami są pogórza i krawędzie, a nie schodki.
// Wynik zależy tylko od seeda i pozycji - każdy chunk można
// wygenerować osobno i zawsze pasuje do sąsiadów.
//
// Pod powierzchnią - skały według budowy geologicznej (Geology.js):
// granit, kamień, wapień, piaskowiec, łupek, bazalt, żyły lepidolitu.
//
// Na trawie rosną rośliny: trawa (rzadka albo gęste łąki), kępy
// kwiatów, paprocie w wilgotnych miejscach, pojedyncze zioła
// (PLANTS w TerrainShape.js), i drzewa - lasy sześciu gatunków
// (src/world/trees/Forests.js, FORESTS w TerrainShape.js).
//
// Rzeki i jeziora powstają z sieci spływu w Rivers.js. Dawna warstwa
// suchych szczelin nie wycina już niezależnych koryt w wyżynach.
// ------------------------------------------------------------

// Wartości szumu z kilku oktaw mieszczą się w wąskim zakresie -
// mnożymy je, żeby pola miały mniej więcej zakres -1..1.

const GAINS = [0, 1.6, 2.0, 2.3, 2.5];
const RIDGE_CHILDREN = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
const RIDGE_SAMPLES = [[0, 0], ...RIDGE_CHILDREN];


function clamp(value, min, max) {

    return value < min ? min : value > max ? max : value;

}


// Liczba 0-1 "losowa", ale zawsze taka sama dla tego miejsca
// (seed, x, z, salt) - rośliny wychodzą identycznie przy każdym
// generowaniu chunka.

function hash01(seed, x, z, salt) {

    let h = (seed ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1) ^ Math.imul(salt, 0x9e3779b1)) | 0;

    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;

    return (h >>> 0) / 4294967296;

}


function smoothstep(edge0, edge1, value) {

    const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);

    return t * t * (3 - 2 * t);

}


// Stopnie (tarasy): płaskie półki o wysokości `step` i strome,
// krótkie przejścia między nimi.

function terrace(height, step) {

    const level = Math.floor(height / step);

    const t = height / step - level;

    return (level + smoothstep(0.75, 1, t)) * step;

}


// Wartość z tabeli [[x, y], ...] - liniowo między wierszami.

function profile(table, x) {

    if (x <= table[0][0]) {
        return table[0][1];
    }

    for (let i = 1; i < table.length; i++) {

        if (x <= table[i][0]) {

            const [x0, y0] = table[i - 1];
            const [x1, y1] = table[i];

            return y0 + (y1 - y0) * (x - x0) / (x1 - x0);

        }

    }

    return table[table.length - 1][1];

}


// Nurt rzeki z kolumny (compute: flowX, flowZ) do chunk.flow (bloki/s
// razy 32; tablica powstaje dopiero, gdy chunk ma rzekę).

function setFlow(chunk, lx, lz, sample) {

    if (sample.flowX === 0 && sample.flowZ === 0) {
        return;
    }

    chunk.flow ??= new Int8Array(CHUNK_SIZE * CHUNK_SIZE * 2);

    const n = (lz * CHUNK_SIZE + lx) * 2;

    chunk.flow[n] = clamp(Math.round(sample.flowX * 32), -127, 127);
    chunk.flow[n + 1] = clamp(Math.round(sample.flowZ * 32), -127, 127);

    // Capture the natural channel in the existing generation/restoration pass.
    // A save may contain a different pool above or below this column; its water
    // must not inherit the procedural current merely by sharing x/z.
    const bounds = chunk.flowBounds ??= new Uint16Array(CHUNK_SIZE * CHUNK_SIZE * 2);
    const column = lz * CHUNK_SIZE + lx;
    if (sample.water > sample.height) {
        bounds[column] = Math.max(0, sample.height + 1) + 1;
        bounds[CHUNK_SIZE * CHUNK_SIZE + column] = Math.min(CHUNK_HEIGHT - 1, sample.water) + 1;
    }

}


// Daleki teren: od jakiej gęstości lasu widać korony drzew i jak
// wysoko są (bloki nad ziemią - średnio dla gatunku).

const FAR_FOREST_DENSITY = 0.16;

const FAR_CANOPY = { spruce: 13, pine: 15, beech: 10, linden: 10, oak: 8, birch: 10 };

// Pozostałe gatunki (0.83.0: klon, sekwoja...): średnia wysokość dojrzałego
// drzewa z katalogu, bez małych krzewów kosodrzewiny ponad ziemię.

function farCanopy(species) {
    const shape = TREE_SPECIES[species]?.shape;
    return FAR_CANOPY[species] ?? (shape?.height ? Math.round((shape.height[0] + shape.height[1]) / 2 * 0.85) : 10);
}


// Biomy leśne (w gęstym lesie więcej ściółki).

// Glina na powierzchni (clayAt): w którym biomie jaka i jak często.
// bank - próg szumu przy wodzie (do CLAY_BANK_BLOCKS bloków od brzegu),
// open - próg z dala od wody (bez pola - tylko przy wodzie). Niższy
// próg = więcej gliny (szum ma zakres -1..1).
const CLAY_BANK_BLOCKS = 5;
const LOWLAND_CLAY = { id: 'clay', bank: -0.1 };
const CLAY_GROUND = {
    meadow: LOWLAND_CLAY, deciduous: LOWLAND_CLAY, beech: LOWLAND_CLAY, birch: LOWLAND_CLAY,
    pine: LOWLAND_CLAY, spruce: LOWLAND_CLAY, maple_forest: LOWLAND_CLAY, sequoia_forest: LOWLAND_CLAY,
    wetland: { id: 'clay', bank: -0.15, open: 0.42 },
    olive_grove: { id: 'redClay', bank: 0, open: 0.4 },
    eucalyptus_forest: { id: 'redClay', bank: 0, open: 0.45 },
    rocky: { id: 'whiteClay', bank: 0, open: 0.42 },
    alpine: { id: 'whiteClay', bank: 0, open: 0.48 },
    mugo_scrub: { id: 'whiteClay', bank: 0, open: 0.45 },
    // 1.8.0
    savanna: { id: 'redClay', bank: 0, open: 0.62 },
    desert: { id: 'redClay', bank: 0, open: 0.62 },
    rainforest: { id: 'redClay', bank: 0, open: 0.62 },
    mangrove: { id: 'clay', bank: -0.15, open: 0.42 }
};

const FOREST_BIOMES = new Set(['deciduous', 'beech', 'birch', 'pine', 'spruce', 'maple_forest', 'sequoia_forest', 'eucalyptus_forest', 'rainforest']);


// Dokładność liczenia: pełna (chunki), średnia i zgrubna (daleki teren -
// bez szczegółów mniejszych niż odstęp próbek).

export const DETAIL_FULL = 0;
export const DETAIL_MEDIUM = 1;
export const DETAIL_COARSE = 2;

// Sama "makrorzeźba" (kontynent, wyżyny, góry, płaskowyże, depresje -
// bez wzgórz, pagórków i drobnych form, bez rzek): gładka wysokość,
// po której spływają rzeki (Rivers.js). Pola jak przy DETAIL_FULL.
export const DETAIL_MACRO = 3;


// Opis biomu (Biomes.js) -> to samo po numerach bloków, do szybkiego
// generowania. Progi plam (cover -> próg pola) - PATCH_LEVELS.

function resolveBiome(biome, key) {

    const plants = biome.plants;

    // Rośliny z paczek roślin (gdzieRosnie w roslina.json): plamy jak
    // "patches", w plamie losowy etap wzrostu (ids, wagi narastająco).
    // Waga biomu (główny 1, poboczny mniej) - mniej plam. Pole plam
    // i losowanie z numeru paczki (salt), nie z miejsca na liście - nowa
    // roślina nie przesuwa plam innych.

    const packPatches = PLANT_PACKS
        .filter((pack) => pack.where?.biomes.includes(key))
        .map((pack) => {
            let sum = 0;
            return {
                id: 0,
                ids: pack.stages.map((_, stage) => getBlockId(plantStageType(pack, stage))),
                weights: pack.where.stages.map((weight) => (sum += weight)),
                density: pack.where.density,
                level: patchLevel(pack.where.cover * (pack.where.weights?.[key] ?? 1)),
                salt: pack.firstId,
                // Duża roślina (wystaje poza blok - indygowiec): nie dwie
                // obok siebie (patchPlantAt).
                spaced: pack.stages.some((stage) => stage.tuft?.wide),
                // Na czym rośnie: "ziemia" (trawa), "piasek" (z "podloze":
                // ["sand"] - kocanka, mikołajek, nagietek - plaże, wydmy),
                // "kamien" (wierzch skał - porosty); "pnie" - osobno,
                // decorateTrunks.
                surfaces: new Set([
                    ...pack.where.on,
                    ...(pack.where.on.includes('ziemia') && (pack.ground ?? []).includes('sand') ? ['piasek'] : [])
                ])
            };
        });

    // Rośliny niskie (1.19.0, blocks/lowPlants.js): plamy w swoich
    // biomach, w plamie losowy etap (u dyni także gotowe owoce między
    // pnączami). Na końcu listy i z własnym numerem losowania - plamy
    // dotychczasowych roślin zostają tam, gdzie były.

    const lowPatches = [
        ...LOW_PLANT_NAMES.filter((species) => LOW_PLANTS[species].habitat?.[key]).map((species) => {
            const plant = LOW_PLANTS[species];
            const [density, cover] = plant.habitat[key];
            const stages = Object.entries(plant.wild);
            let sum = 0;
            return {
                id: 0,
                ids: stages.map(([part]) => getBlockId(blockExists(lowPlantType(species, part)) ? lowPlantType(species, part) : part)),
                weights: stages.map(([, weight]) => (sum += weight)),
                density,
                level: patchLevel(cover),
                salt: plant.firstId
            };
        }),
        ...Object.entries(LOW_COVER_HABITAT).filter(([, habitat]) => habitat[key]).map(([type, habitat]) => ({
            id: getBlockId(type),
            density: habitat[key][0],
            level: patchLevel(habitat[key][1]),
            salt: getBlockId(type)
        })),
        // Dzika fasola i groch (1.31.0, blocks/vines.js): płożą się po
        // ziemi - plamy jak u roślin niskich, na końcu listy.
        ...VINE_NAMES.filter((species) => VINES[species].habitat?.[key]).map((species) => {
            const vine = VINES[species];
            const [density, cover] = vine.habitat[key];
            const stages = Object.entries(vine.wild);
            let sum = 0;
            return {
                id: 0,
                ids: stages.map(([stage]) => vineId(species, stage, 'ground')),
                weights: stages.map(([, weight]) => (sum += weight)),
                density,
                level: patchLevel(cover),
                salt: vineId(species, 'young', 'ground')
            };
        })
    ];

    return {
        key: biome,
        ground: (biome.ground ?? []).map(([type, cover]) => ({ id: getBlockId(type), level: patchLevel(cover) })),
        plants: plants ? {
            grass: plants.grass,
            tall: plants.tall,
            flowers: plants.flowers ? plants.flowers.map(getBlockId) : null,
            flowerDensity: plants.flowerDensity ?? SHAPE.PLANTS.flowerDensity,
            fern: plants.fern,
            herbs: plants.herbs.map(([type, chance]) => [chance, getBlockId(type)]),
            patches: [
                ...(plants.patches ?? []).map(([type, density, cover]) => ({ id: getBlockId(type), density, level: patchLevel(cover) })),
                ...packPatches,
                ...lowPatches
            ],
            bushes: plants.bushes ? {
                stages: plants.bushes.species.map((species) => bushStages(species).map(getBlockId)),
                density: plants.bushes.density,
                threshold: plants.bushes.threshold ?? SHAPE.PLANTS.bushThreshold
            } : null
        } : null
    };

}


// Pole plam (szum 2 oktawy, -1..1) nie ma równego rozkładu - próg, nad
// którym jest mniej więcej `cover` części powierzchni, z tabeli
// (zmierzone na dużym obszarze).

const PATCH_LEVELS = [
    [0, 1], [0.05, 0.65], [0.1, 0.51], [0.15, 0.41], [0.2, 0.34], [0.25, 0.27], [0.3, 0.21],
    [0.35, 0.16], [0.4, 0.1], [0.45, 0.05], [0.5, 0], [0.6, -0.1], [0.7, -0.21],
    [0.8, -0.34], [0.9, -0.51], [1, -1.01]
];

// Pnie drzew (do porostów i hub - decorateTrunks) i paczki roślin, które
// na nich rosną.

const LOG_IDS = new Uint8Array(65536);

for (const [type, definition] of Object.entries(BLOCK_TYPES)) {
    if (definition.part === 'log' || /_log($|_)/.test(type)) {
        LOG_IDS[definition.id] = 1;
    }
}

const TRUNK_PACKS = PLANT_PACKS.filter((pack) => pack.where?.on.includes('pnie'));

// Gdzie dziko rosną pnącza (1.30.0): gatunek -> biom -> część
// powierzchni pod plamami.
const WILD_VINES = {
    hop: { deciduous: 0.12, beech: 0.1, birch: 0.08, maple_forest: 0.08 },
    grape: { olive_grove: 0.25, savanna: 0.04 },
    kiwi: { rainforest: 0.12, eucalyptus_forest: 0.08 },
    passion_fruit: { rainforest: 0.1, mangrove: 0.12 }
};

function patchLevel(cover) {

    return profile(PATCH_LEVELS, cover);

}

// ------------------------------------------------------------

export class RealisticGenerator {

    // shape - profil terenu (shapes.js): 'legacy' - teren sprzed 1.45.0
    // (morze 48, góry do 128), 'tall' - teren 346, 'alpine' - rozległe pasma.

    constructor(seed, { shape = 'legacy', naturalTrees = false, wideRivers = false, naturalBanks = false, naturalCoast = false } = {}) {

        // Wspólne pola wszystkich generatorów (patrz generators.js).

        this.type = 'realistic';
        this.naturalTrees = naturalTrees === true;
        this.wideRivers = wideRivers === true;

        // Profil rzeźby terenu czytają też Geology, Biomes, Rivers i Forests.
        this.shape = terrainShape(shape);
        this.alpine = this.shape.ALPINE === true;
        this.shapeName = shape;

        this.seaLevel = this.shape.SEA_LEVEL;
        this.baseHeight = this.seaLevel + 4;

        // Górna granica terenu (góry, drzewa, krzewy). Stary teren: jak
        // przed 1.44.0, żeby stare światy się nie zmieniły (config.js -
        // LEGACY_TERRAIN_HEIGHT); teren 346 - cały świat.
        this.top = this.shape.TOP;


        // Osobny szum dla każdego pola (inny seed), żeby np. góry
        // nie pokrywały się z kotlinami.

        const base = seedToNumber(seed);

        const noise = (k) => new Noise((base + Math.imul(k, 0x9e3779b1)) >>> 0);

        this.noise = {
            warpX: noise(1),
            warpZ: noise(2),
            continent: noise(3),
            relief: noise(4),
            erosion: noise(5),
            ridges: noise(6),
            peaks: noise(7),
            hills: noise(8),
            bumps: noise(9),
            basins: noise(10),
            plateaus: noise(11),
            gullies: noise(13),
            crags: noise(14),
            depressions: noise(15),
            temperature: noise(16),
            humidity: noise(17),
            rockLine: noise(18),
            meadows: noise(19),
            flowers: noise(20),
            flowerSpecies: noise(21),
            bushes: noise(22),
            bushSpecies: noise(23),
            dunes: noise(24),
            dunePatch: noise(25),
            ground: noise(26),
            groundB: noise(27),
            patches: noise(28),
            clay: noise(29)
        };
        if (this.alpine) {
            this.noise.spurs = noise(107);
            this.snowSlopes = new Map();
            this.snowSample = {};
        }

        // Pod kamykiem zachowujemy rodzaj skały z już wyliczonej kolumny.
        this.looseStoneIds = new Map(Object.entries(LOOSE_ROCK_BLOCKS).map(([type, block]) =>
            [getBlockId(block.looseRock), block.id]));
        this.plantSeed = Math.imul(base, 0x2545f491) >>> 0;

        this.riverVegetation = new RiverVegetation(this.plantSeed, this);
        this.shoreline = naturalBanks ? new Shoreline(this) : null;
        this.coast = naturalCoast ? new Coast(this, noise, DETAIL_MACRO) : null;

        // Tryb przesady: rzadkie miejsca opanowane przez jedną roślinę.
        this.excess = new PlantExcess(this.plantSeed, (x, z) => this.biomeAt(x, z),
            (x, z) => this.field(this.noise.patches, x + 4111, z - 2777, 22, 2));


        this.ids = {
            stone: getBlockId('stone'),
            dirt: getBlockId('dirt'),
            grass: getBlockId('grass'),
            sand: getBlockId('sand'),
            gravel: getBlockId('gravel'),
            water: getBlockId('water'),
            granite: getBlockId('granite'),
            lepidolite: getBlockId('lepidolite'),
            shortGrass: getBlockId('short_grass'),
            tallGrass: getBlockId('tall_grass'),
            fern: getBlockId('fern'),
            clover: getBlockId('clover'),
            plantain: getBlockId('plantain'),
            nettle: getBlockId('nettle'),
            dandelion: getBlockId('dandelion'),
            snow: getBlockId('snow'),
            snowLayer: getBlockId('snow_layer'),
            mud: getBlockId('mud'),
            clay: getBlockId('clay'),
            redClay: getBlockId('red_clay'),
            whiteClay: getBlockId('white_clay'),
            reed: getBlockId('reed'),
            duneGrass: getBlockId('dune_grass')
        };

        // Kwiaty w kępach (kolejność = plamy pola gatunków).

        this.flowerIds = ['poppy', 'cornflower', 'chamomile', 'dandelion'].map(getBlockId);

        // Krzaki owocowe: [gatunek][etap] -> ID (etapy: sadzonka, krzak,
        // kilka owoców, pełen owoców).

        this.bushIds = Object.keys(FRUIT_BUSHES).map((species) => bushStages(species).map(getBlockId));


        // Biomy: wierzch ziemi i rośliny każdego biomu po numerach bloków
        // (Biomes.js - BIOMES), w kolejności BIOME_KEYS.

        this.biomeData = BIOME_KEYS.map((key) => resolveBiome(BIOMES[key], key));


        // Skały pod ziemią (granit, wapień, piaskowiec...).

        this.geology = new Geology(this, base);
        this.seabed = naturalCoast ? new Seabed(this, noise) : null;


        // Lasy i drzewa.

        this.forests = new Forests(this, base);
        this.shrubs = new Shrubs(this, base);


        // Rzeki i jeziora (spływają po makrorzeźbie).

        this.rivers = new Rivers(this, base);


        // Biomy (łąki, lasy, góry, mokradła...).

        this.biomes = new Biomes(this, base);


        // Kolumny chunka (granice skał) - używane ponownie.

        this.chunkColumns = Array.from(
            { length: CHUNK_SIZE * CHUNK_SIZE },
            () => this.geology.createColumn()
        );

        // 2 bajty na blok - numery do 65279 (rośliny z paczek 5000+).
        this.columnBuffer = new Uint16Array(CHUNK_HEIGHT);


        // Wynik ostatniego compute() (używany ponownie, bez tworzenia
        // nowych obiektów dla każdej kolumny).

        this.sample = {};
        this.farRidgeSample = {};
        this.farRidgeTiles = new Map();

        this.farTint = new Float32Array(3);

    }

    // --------------------------------------------------------
    // POLA
    // --------------------------------------------------------

    // Pole szumu: -1..1.

    field(noise, x, z, scale, octaves) {

        return clamp(noise.fractal2D(x / scale, z / scale, octaves) * GAINS[octaves], -1, 1);

    }


    // Wilgotność klimatu w miejscu (x, z), -1..1 - samo pole, bez
    // liczenia terenu (pogoda: w suchych stronach mniej chmur i deszczu).

    humidityAt(x, z) {

        return this.field(this.noise.humidity, x, z, this.shape.SCALES.humidity, 2);

    }


    // Ciepło klimatu w miejscu (x, z), -1..1 - samo pole, bez wysokości
    // terenu (pogoda: temperatura powietrza, deszcz czy śnieg).

    temperatureAt(x, z) {

        return this.field(this.noise.temperature, x, z, this.shape.SCALES.temperature, 2);

    }


    // Otwarte morze w miejscu (x, z): 0 - ląd, 1 - woda głęboka na kilka
    // bloków. Sama makrorzeźba, bez jezior i rzek (pogoda: sztorm).

    seaAt(x, z) {

        const sample = this.compute(x, z, DETAIL_MACRO, this.seaSample ??= {});

        return sample.ocean ? clamp((this.seaLevel - sample.macro) / 6, 0, 1) : 0;

    }


    // Śnieg na zboczu zależy od nachylenia całej ściany, a nie od
    // pojedynczego schodka. Próba rzeźby co 8 bloków jest wspólna dla
    // chunków, mapy i horyzontu. DETAIL_MACRO nie wchodzi w rzeki ani biomy.
    snowSlopeNode(x, z) {
        const key = x * (2 * WORLD_BORDER + 32) + z;
        const cached = this.snowSlopes.get(key);
        if (cached !== undefined) return cached;
        const s = this.snowSample;
        const dx = this.compute(x + 8, z, DETAIL_MACRO, s).macro - this.compute(x - 8, z, DETAIL_MACRO, s).macro;
        const dz = this.compute(x, z + 8, DETAIL_MACRO, s).macro - this.compute(x, z - 8, DETAIL_MACRO, s).macro;
        const slope = Math.hypot(dx, dz) / 16;
        if (this.snowSlopes.size >= 4096) this.snowSlopes.clear();
        this.snowSlopes.set(key, slope);
        return slope;
    }

    snowSlope(x, z) {
        const x0 = Math.floor(x / 8) * 8, z0 = Math.floor(z / 8) * 8;
        const u = (x - x0) / 8, v = (z - z0) / 8;
        const north = this.snowSlopeNode(x0, z0) * (1 - u) + this.snowSlopeNode(x0 + 8, z0) * u;
        const south = this.snowSlopeNode(x0, z0 + 8) * (1 - u) + this.snowSlopeNode(x0 + 8, z0 + 8) * u;
        return north * (1 - v) + south * v;
    }

    // Pole "grzbietów": 1 na linii grzbietu, w dół po obu stronach.

    ridged(noise, x, z, scale, octaves) {

        return 1 - Math.abs(this.field(noise, x, z, scale, octaves));

    }


    // Liczy wszystkie pola i wysokość w kolumnie (x, z).
    // detail  - DETAIL_FULL / MEDIUM / COARSE (daleki teren) / MACRO
    //           (tylko makrorzeźba - out.macro, out.ocean),
    // spacing - odstęp próbek dalekiego terenu (rzeki węższe niż kratka
    //           i tak mają ją zalać - inaczej by z daleka znikały).
    // Wynik w `out` (domyślnie wspólny obiekt this.sample):
    //   height  - y najwyższego bloku terenu (bez wody)
    //   ocean   - czy to morze (tu woda sięga do poziomu morza - seaLevel)
    //   water   - y najwyższego bloku wody (morze, rzeka, jezioro) albo 0
    //   macro   - wysokość makrorzeźby (y, z ułamkiem)
    //   river   - 0 nic, 1 koryto rzeki, 2 brzeg; lake - jezioro;
    //   flowX, flowZ - nurt rzeki (bloki na sekundę)
    //   oraz wartości pól (do opisu, mapy i powierzchni).

    compute(x, z, detail = DETAIL_FULL, out = this.sample, spacing = 1) {

        const N = this.noise;
        const SH = this.shape;
        const S = SH.SCALES;
        const SEA = this.seaLevel;


        // Wykrzywienie: brzegi i pasma gór mają nieregularne kształty.

        const warpX = x + this.field(N.warpX, x, z, S.warp, 2) * SH.WARP_STRENGTH;
        const warpZ = z + this.field(N.warpZ, x, z, S.warp, 2) * SH.WARP_STRENGTH;


        // 1. Kontynent: morze ↔ ląd.

        const continent = this.field(N.continent, warpX, warpZ, S.continent, !this.alpine && detail === DETAIL_COARSE ? 3 : 4);

        const base = profile(SH.CONTINENT_PROFILE, continent);

        const land = smoothstep(-0.30, -0.18, continent);
        const inland = smoothstep(-0.15, 0.55, continent);


        // 2-3. Wypiętrzenie: niziny, wyżyny, góry. Erozja: jak gładko.

        const uplift = this.field(N.relief, warpX, warpZ, S.relief, 3) + 0.25 * inland;

        const erosion = this.field(N.erosion, x, z, S.erosion, 2);

        const flatness = smoothstep(SH.PLAIN_FROM, SH.PLAIN_FULL, erosion);

        let upland = smoothstep(SH.UPLAND_FROM, SH.UPLAND_FULL, uplift) * land;
        let mountains = smoothstep(SH.MOUNTAINS_FROM, SH.MOUNTAINS_FULL, uplift) * land;

        const mountainsBeforeBasins = mountains;


        // Kotliny: obniżone, płaskie dna wśród gór i wyżyn.

        const basin =
            smoothstep(SH.BASIN_FROM, SH.BASIN_FULL, this.field(N.basins, x, z, S.basins, 2)) *
            smoothstep(0.15, 0.5, mountains + upland * 0.5);

        mountains *= 1 - basin;
        upland *= 1 - 0.5 * basin;


        // Płaskowyże: wyżyna z płaskim wierzchem i stromą krawędzią.

        const plateau =
            smoothstep(SH.PLATEAU_FROM, SH.PLATEAU_FULL, this.field(N.plateaus, x, z, S.plateaus, 2)) *
            (1 - mountains);

        const steepUpland = smoothstep(0.35, 0.65, upland);

        const uplandLift = SH.UPLAND_HEIGHT * (upland + (steepUpland - upland) * plateau);


        // Góry: grzbiety (r = 1 na grani), wysokość szczytów się zmienia,
        // przy dużej erozji góry są niższe i łagodniejsze.

        let ridge, massif;
        if (this.alpine) {
            ridge = this.ridged(N.ridges, warpX, warpZ, S.ridges, 3);
            massif = SH.alpineMassif(this, warpX, warpZ, ridge, mountains, flatness);
        } else {
            ridge = this.ridged(N.ridges, warpX, warpZ, S.ridges, detail === DETAIL_COARSE ? 2 : 3);
            const peaks = 0.7 + 0.3 * this.field(N.peaks, x, z, S.peaks, 1);
            const ridgeShape = Math.pow(ridge, 1.2 + 0.8 * (1 - flatness));
            massif = mountains *
                (SH.MOUNTAIN_BASE + SH.MOUNTAIN_RIDGE * ridgeShape * peaks * (1 - 0.3 * flatness));
        }


        // 4. Wzgórza i pagórki.

        const hillAmplitude =
            (SH.HILLS.lowland +
                (SH.HILLS.upland - SH.HILLS.lowland) * upland +
                SH.HILLS.mountains * mountains) *
            (1 - 0.85 * flatness) *
            (1 - 0.8 * plateau) *
            land;

        const macroOnly = detail === DETAIL_MACRO;

        const hills = macroOnly ? 0 :
            this.field(N.hills, x, z, S.hills, detail === DETAIL_FULL ? 3 : detail === DETAIL_MEDIUM ? 2 : 1) *
            hillAmplitude;

        const hillocks = detail === DETAIL_COARSE || macroOnly
            ? 0
            : this.field(N.bumps, x, z, S.bumps, 2) *
              SH.HILLOCK_HEIGHT * (1 - 0.7 * flatness) * (1 - mountains) * land;


        let height = base + uplandLift + massif + hills + hillocks;

        // Makrorzeźba: to samo bez wzgórz, pagórków i drobnych form.

        let macro = base + uplandLift + massif;


        // Płaskowyże: teren w stopniach - płaskie wierzchy, strome krawędzie.

        if (plateau > 0 && height > 2) {
            height += (terrace(height, SH.PLATEAU_STEP) - height) * plateau;
        }

        if (plateau > 0 && macro > 2) {
            macro += (terrace(macro, SH.PLATEAU_STEP) - macro) * plateau;
        }


        // 5. Depresje: suche obniżenia na nizinach blisko (ale nie tuż
        // przy) morzu.

        const depression =
            smoothstep(SH.DEPRESSION_FROM, SH.DEPRESSION_FULL, this.field(N.depressions, x, z, S.depressions, 2)) *
            (1 - upland) * (1 - mountains) *
            smoothstep(-0.10, 0.0, continent) * (1 - smoothstep(0.15, 0.40, continent));

        height += (-SH.DEPRESSION_DEPTH + hillocks * 0.3 - height) * depression;

        macro += (-SH.DEPRESSION_DEPTH - macro) * depression;


        // Morze tam, gdzie profil kontynentu schodzi pod wodę. Na lądzie
        // teren nie schodzi poniżej morza (poza depresjami) - inaczej przy
        // brzegu woda stałaby "ścianą" obok suchego dołka.

        // Przybrzeżne podgórze może wynieść dno ponad morze. Na takim
        // brzegu rzeka nadal płynie do ujścia. Decyzja wspólna dla LOD i rzek.
        const ocean = base < 0 && (!this.alpine || macro < 0);

        if (!ocean && depression < 0.05) {
            macro = Math.max(macro, 0);
        }

        if (this.alpine) macro = SH.roundSummit(macro, this.top - 6 - SEA);
        if (macroOnly) {

            out.macro = SEA + macro;
            out.ocean = ocean;
            out.mountains = mountains;
            out.height = clamp(SEA + Math.floor(macro), 2, this.top - 6);

            return out;

        }


        // Wydmy: piaszczyste pagórki na płaskich wybrzeżach (nie
        // wszędzie - w plamach pola dunePatch). duneZone - jak bardzo
        // to pas wydm (0-1, biom plaży), dune - wysokość wydmy.

        let duneZone = 0;
        let dune = 0;

        const D = SH.DUNES;

        if (base > D.zone[0] && base < D.zone[1] && !ocean) {

            duneZone =
                smoothstep(D.zone[0], D.zone[0] + 0.6, base) *
                (1 - smoothstep(D.zone[1] - 1.4, D.zone[1], base)) *
                smoothstep(D.patch, D.patch + 0.25, this.field(N.dunePatch, x, z, D.patchScale, 2)) *
                (1 - upland) * (1 - mountains) * (1 - smoothstep(0, 0.05, depression));

            if (duneZone > 0.02 && detail !== DETAIL_COARSE) {

                const crest = this.ridged(N.dunes, warpX, warpZ, D.scale, 2);

                dune = D.height * smoothstep(0.1, 0.6, duneZone) * smoothstep(0.3, 0.95, crest);

                height += dune;

            }

        }

        out.dune = dune;
        out.duneZone = duneZone;


        // Żleby: rynny na zboczach (nie na grani i nie na dnie doliny).

        let gully = 0;

        if (detail === DETAIL_FULL && mountains > 0.2) {

            const cut = this.ridged(N.gullies, x, z, S.gullies, 1);

            if (cut > SH.GULLY_EDGE) {

                gully =
                    SH.GULLY_DEPTH * (cut - SH.GULLY_EDGE) / (1 - SH.GULLY_EDGE) *
                    mountains * 4 * ridge * (1 - ridge);

            }

        }


        // Turnie: skalne iglice na najwyższych graniach.

        let crag = 0;

        if (detail === DETAIL_FULL && mountains > 0.3 && ridge > 0.7) {

            crag =
                SH.CRAG_HEIGHT *
                smoothstep(0.3, 0.7, this.field(N.crags, x, z, S.crags, 2)) *
                mountains * smoothstep(0.7, 0.9, ridge) * (1 - flatness);

        }


        height += crag - gully;
        if (this.alpine) height = SH.roundSummit(height, this.top - 6 - SEA);


        if (!ocean && depression < 0.05) {
            height = Math.max(height, 0);
        }


        // Rzeki i jeziora: koryta, doliny, brzegi i woda (Rivers.js) -
        // zmieniają wysokość tylko w pobliżu wody.

        out.ocean = ocean;
        out.mountains = mountains;
        out.macro = SEA + macro;
        out.water = ocean ? SEA : 0;

        const surface = this.rivers.shape(x, z, SEA + macro, SEA + height, out, spacing);


        out.height = clamp(Math.floor(surface), 2, this.top - 6);

        out.continent = continent;
        out.uplift = uplift;
        out.erosion = erosion;
        out.ridge = ridge;
        out.mountains = mountains;
        out.mountainsBeforeBasins = mountainsBeforeBasins;
        out.upland = upland;
        out.flatness = flatness;
        out.basin = basin;
        out.plateau = plateau;
        out.depression = depression;
        out.gully = gully;
        out.crag = crag;
        out.hills = hills;
        out.hillocks = hillocks;
        out.hillAmplitude = hillAmplitude;
        out.base = base;
        this.coast?.shape(x, z, out, spacing);
        this.seabed?.shape(x, z, out);

        return out;

    }


    getHeight(x, z) {

        return this.compute(x, z).height;

    }


    // Wysokość, powyżej której jest goła skała (lekko pofalowana).

    rockLine(x, z) {

        const wobble = this.field(this.noise.rockLine, x, z, 40, 1) * 4;

        // Teren 346: granica w skali starego terenu, przeliczona na
        // wysokość tego terenu (shapes.js - fromLegacy).
        if (this.shape.ALTITUDE) {
            return this.seaLevel + this.shape.fromLegacy(this.shape.ROCK_LINE + wobble);
        }

        return this.seaLevel + this.shape.ROCK_LINE + wobble;

    }


    // Rodzaj powierzchni: 'seabed' (dno morza), 'riverbed' (dno rzeki
    // i jeziora - piasek, w górach żwir), 'sand', 'rock', 'grass'.
    // slope - największa różnica wysokości do sąsiedniej kolumny.

    surfaceKind(x, z, sample, slope) {

        const height = sample.height;

        if (sample.ocean && height < this.seaLevel) {
            return 'seabed';
        }

        if (sample.water > height) {
            return 'riverbed';
        }

        if (sample.coast === 'cliff') return 'rock';
        if (sample.coast === 'shingle') return 'gravel';
        if (sample.coast === 'beach') return 'sand';
        if (!sample.coast && height <= this.seaLevel + this.shape.BEACH_HEIGHT && sample.base < 1 && sample.depression < 0.05) {
            return 'sand';
        }

        // Wydmy (biom plaży) - piasek także między nimi.

        if (!sample.coast && sample.duneZone > this.shape.BIOME_SHAPE.duneBiome) {
            return 'sand';
        }

        // Brzeg rzeki (stromy tylko przez koryto obok) - trawa, nie skała.

        const steep = slope >= this.shape.ROCK_SLOPE && !(sample.river > 0);

        if (sample.crag > 1.5 || steep || height > this.rockLine(x, z)) {
            return 'rock';
        }

        return 'grass';

    }

    // --------------------------------------------------------
    // CHUNK
    // --------------------------------------------------------

    generateChunk(chunk) {

        const size = CHUNK_SIZE;
        chunk.biomes = new Uint8Array(size * size);
        // Siedliska roślin (wygląd trawy - src/blocks/plantHabitats.js).
        chunk.habitats = new Uint8Array(size * size);
        const baseX = chunk.cx * size;
        const baseZ = chunk.cz * size;


        // Wysokości z ramką jednej kolumny (do nachylenia zboczy).

        const W = size + 2;

        const heights = new Int16Array(W * W);

        // Numery biomów z tą samą ramką (kolor trawy w rogach kolumn zależy
        // od biomu czterech kolumn wokół - także tych z sąsiedniego chunka).

        const frameBiomes = new Uint8Array(W * W);

        const samples = [];

        for (let j = 0; j < W; j++) {

            for (let i = 0; i < W; i++) {

                const inside = i > 0 && j > 0 && i <= size && j <= size;

                const sample = this.compute(baseX + i - 1, baseZ + j - 1, DETAIL_FULL, inside ? {} : this.sample);
                this.shoreline?.remember(baseX + i - 1, baseZ + j - 1, sample);

                heights[j * W + i] = sample.height;

                if (inside) {
                    samples.push(sample);
                }
                else {
                    frameBiomes[j * W + i] = BIOME_INDEX[this.biomes.classify(baseX + i - 1, baseZ + j - 1, sample)];
                }

            }

        }


        // Skały każdej kolumny i najwyższy granit w chunku (do tej
        // wysokości liczymy szum żył lepidolitu).

        let graniteTop = 0;

        for (let k = 0; k < samples.length; k++) {

            const lx = k % size;
            const lz = Math.floor(k / size);

            const col = this.geology.column(baseX + lx, baseZ + lz, samples[k], this.chunkColumns[k]);

            graniteTop = Math.max(graniteTop, Math.min(col.graniteTop, col.height + 1));

        }

        if (graniteTop > 0) {
            this.geology.prepareChunk(baseX, baseZ, graniteTop);
        }


        const buffer = this.columnBuffer;

        for (let lz = 0; lz < size; lz++) {

            for (let lx = 0; lx < size; lx++) {

                const k = lz * size + lx;

                const x = baseX + lx;
                const z = baseZ + lz;

                const h = (lz + 1) * W + (lx + 1);

                const height = heights[h];

                const slope = Math.max(
                    Math.abs(height - heights[h - 1]),
                    Math.abs(height - heights[h + 1]),
                    Math.abs(height - heights[h - W]),
                    Math.abs(height - heights[h + W])
                );

                const sample = samples[k];

                const kind = this.surfaceKind(x, z, sample, slope);

                const biomeKey = this.biomes.classify(x, z, sample);
                const biome = BIOME_INDEX[biomeKey];
                chunk.biomes[k] = biome;
                frameBiomes[h] = biome;
                chunk.habitats[k] = plantHabitat(biomeKey, Math.min(sample.riverGap ?? Infinity, sample.lakeGap ?? Infinity), x, z);

                const top = this.fillColumn(x, z, sample, kind, this.chunkColumns[k], buffer, lx, lz, biome);

                for (let y = 0; y <= top; y++) {
                    chunk.setId(lx, y, lz, buffer[y]);
                }

                setFlow(chunk, lx, lz, sample);

            }

        }


        // Drzewa - także te z sąsiednich chunków, których korony
        // tu sięgają.

        this.forests.placeTrees(chunk);


        // Krzewy jagodowe (1.17.0) - po drzewach: liście krzewu nie
        // wchodzą w pnie ani korony.

        this.shrubs.placeShrubs(chunk);


        // Porosty i huby na pniach (rośliny z "na": ["pnie"]).

        this.decorateTrunks(chunk, baseX, baseZ, heights, samples, W);


        // Dzikie pnącza na pniach (1.30.0, blocks/vines.js).

        this.decorateVines(chunk, baseX, baseZ, heights, samples, W);


        // Kolor trawy w rogach kolumn (ChunkMesher.js) - wysokość rogu
        // to średnia czterech kolumn wokół niego.

        chunk.tint = this.biomes.tintGrid(baseX, baseZ, (i, j) =>
            (heights[j * W + i] + heights[j * W + i + 1] + heights[(j + 1) * W + i] + heights[(j + 1) * W + i + 1]) / 4,
        (i, j) => frameBiomes[j * W + i]);

    }


    // Porosty i huby na bokach pni (paczki roślin z "na": ["pnie"]): od
    // ziemi do 6 bloków w górę, w powietrzu obok pnia (w tym chunku),
    // z szansą gestosc x waga biomu (plamy - ten sam szum co na ziemi,
    // więc porośnięte są całe kępy drzew). Jedna roślina na komórkę.

    decorateTrunks(chunk, baseX, baseZ, heights, samples, W) {

        const packs = TRUNK_PACKS;

        if (packs.length === 0) {
            return;
        }

        const size = CHUNK_SIZE;
        const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]];

        for (let lz = 0; lz < size; lz++) {

            for (let lx = 0; lx < size; lx++) {

                const x = baseX + lx;
                const z = baseZ + lz;
                const ground = heights[(lz + 1) * W + (lx + 1)];
                const key = BIOME_KEYS[BIOME_INDEX[this.biomes.classify(x, z, samples[lz * size + lx])]];

                for (let y = ground + 1; y <= ground + 6 && y < this.top; y++) {

                    if (!LOG_IDS[chunk.getId(lx, y, lz)]) {
                        continue;
                    }

                    for (const [dx, dz] of steps) {

                        const ax = lx + dx;
                        const az = lz + dz;

                        if (ax < 0 || az < 0 || ax >= size || az >= size || chunk.getId(ax, y, az) !== 0) {
                            continue;
                        }

                        for (const pack of packs) {

                            const weight = pack.where.weights[key];

                            if (!weight) continue;

                            const salt = pack.firstId;
                            const wx = x + dx, wz = z + dz;

                            if (
                                this.field(this.noise.patches, wx + salt * 977, wz - salt * 613, 18, 2) > patchLevel(pack.where.cover * weight) &&
                                hash01(this.plantSeed, wx * 7 + y, wz, 60 + salt) < pack.where.density
                            ) {
                                const stage = hash01(this.plantSeed, wx, wz * 3 + y, 80 + salt);
                                let sum = 0, index = pack.where.stages.length - 1;
                                for (let s = 0; s < pack.where.stages.length; s++) {
                                    sum += pack.where.stages[s];
                                    if (stage < sum) { index = s; break; }
                                }
                                chunk.setId(ax, y, az, getBlockId(plantStageType(pack, index)));
                                break;
                            }

                        }

                    }

                }

            }

        }

    }


    // Dzikie pnącza (1.30.0): przy pniu, który wyrasta z ziemi, czasem
    // pnie się po nim winorośl, chmiel, kiwi albo marakuja - kolumna
    // płaskich kawałków od ziemi w górę (najwyżej wysokość gatunku i pnia).
    // Plamy z szumu (jak porosty), więc pnącza trafiają się kępami drzew.

    decorateVines(chunk, baseX, baseZ, heights, samples, W) {

        const size = CHUNK_SIZE;
        // Strona pnia -> mocowanie płaskiego pnącza obok niego.
        const sides = [[1, 0, 'west'], [-1, 0, 'east'], [0, 1, 'north'], [0, -1, 'south']];

        for (let lz = 0; lz < size; lz++) {

            for (let lx = 0; lx < size; lx++) {

                const x = baseX + lx;
                const z = baseZ + lz;
                const ground = heights[(lz + 1) * W + (lx + 1)];
                const base = ground + 1;

                if (base >= this.top - 8 || !LOG_IDS[chunk.getId(lx, base, lz)]) continue;

                const key = BIOME_KEYS[BIOME_INDEX[this.biomes.classify(x, z, samples[lz * size + lx])]];
                const options = VINE_NAMES.filter((name) => WILD_VINES[name]?.[key]);

                if (options.length === 0) continue;

                const species = options[Math.floor(hash01(this.plantSeed, x, z, 4099) * options.length)];

                const salt = 4100 + VINES[species].index * 37;

                if (this.field(this.noise.patches, x + salt * 977, z - salt * 613, 24, 2) <= patchLevel(WILD_VINES[species][key]) ||
                    hash01(this.plantSeed, x, z, salt) > 0.35) continue;

                // Jedna strona pnia (losowa), wolna i nad ziemią.
                const first = Math.floor(hash01(this.plantSeed, x, z, salt + 1) * 4);

                for (let k = 0; k < 4; k++) {

                    const [dx, dz, mount] = sides[(first + k) % 4];
                    const ax = lx + dx, az = lz + dz;

                    if (ax < 0 || az < 0 || ax >= size || az >= size || chunk.getId(ax, base, az) !== 0 || !isSoilId(chunk.getId(ax, ground, az))) continue;

                    const roll = hash01(this.plantSeed, x, z, salt + 2);
                    const stage = roll < 0.45 ? 'leaves' : roll < 0.75 ? 'ripe' : VINES[species].stages[VINES[species].stages.length - 2];
                    const tall = 2 + Math.floor(hash01(this.plantSeed, x, z, salt + 3) * (VINES[species].height - 1));

                    for (let y = base; y < base + tall; y++) {
                        if (!LOG_IDS[chunk.getId(lx, y, lz)] || chunk.getId(ax, y, az) !== 0) break;
                        chunk.setId(ax, y, az, vineId(species, y === base + tall - 1 ? 'young' : stage, mount));
                    }

                    break;

                }

            }

        }

    }


    // Nurt rzek, kolor trawy i siedliska roślin w chunku wczytanym
    // z zapisu (zapis ma tylko bloki).

    fillFlow(chunk) {

        const sample = {};
        chunk.biomes = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
        chunk.habitats = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);

        const W = CHUNK_SIZE + 2;

        const heights = new Int16Array(W * W);
        const frameBiomes = new Uint8Array(W * W);

        const baseX = chunk.cx * CHUNK_SIZE;
        const baseZ = chunk.cz * CHUNK_SIZE;

        for (let j = 0; j < W; j++) {

            for (let i = 0; i < W; i++) {

                this.compute(baseX + i - 1, baseZ + j - 1, DETAIL_FULL, sample);

                heights[j * W + i] = sample.height;

                const biomeKey = this.biomes.classify(baseX + i - 1, baseZ + j - 1, sample);

                frameBiomes[j * W + i] = BIOME_INDEX[biomeKey];

                if (i > 0 && j > 0 && i <= CHUNK_SIZE && j <= CHUNK_SIZE) {
                    setFlow(chunk, i - 1, j - 1, sample);
                    const k = (j - 1) * CHUNK_SIZE + i - 1;
                    chunk.biomes[k] = BIOME_INDEX[biomeKey];
                    chunk.habitats[k] = plantHabitat(biomeKey, Math.min(sample.riverGap ?? Infinity, sample.lakeGap ?? Infinity), baseX + i - 1, baseZ + j - 1);
                }

            }

        }

        chunk.tint = this.biomes.tintGrid(baseX, baseZ, (i, j) =>
            (heights[j * W + i] + heights[j * W + i + 1] + heights[(j + 1) * W + i] + heights[(j + 1) * W + i + 1]) / 4,
        (i, j) => frameBiomes[j * W + i]);

    }


    // Biom w kolumnie (x, z) - klucz z BIOMES (/biom, osiągnięcia).

    biomeAt(x, z) {

        return this.biomes.classify(x, z, this.compute(x, z, DETAIL_FULL, {}));

    }


    // Biom w kolumnie (numer z BIOME_INDEX); szczegóły (klimat, granica
    // śniegu...) zostają w this.biomes.info.

    biomeIndexAt(x, z, sample) {

        return BIOME_INDEX[this.biomes.classify(x, z, sample)];

    }


    bankMaterial(edge) {
        return edge?.gravel ? this.ids.gravel : edge?.sand ? this.ids.sand : edge?.mud ? this.ids.mud : 0;
    }

    // Bloki jednej kolumny do `out` (od y = 0). Zwraca y najwyższego
    // bloku (terenu albo wody). lx, lz - pozycja w chunku (szum żył
    // z prepareChunk) albo -1 dla pojedynczej kolumny. biome - numer
    // biomu (this.biomes.info musi być policzone dla tej kolumny - robi
    // to biomeIndexAt).

    fillColumn(x, z, sample, kind, col, out, lx = -1, lz = -1, biome = this.biomeIndexAt(x, z, sample)) {

        const ids = this.ids;
        const geology = this.geology;

        const height = sample.height;

        const key = BIOME_KEYS[biome];

        // Wierzch ziemi (trawa, ściółka, mech, błoto, śnieg...).

        const edge = this.shoreline?.at(x, z, sample);
        const sediment = key === 'snowy' ? 0 : this.bankMaterial(edge);
        const ground = sediment || (kind === 'grass' ? this.groundAt(x, z, sample, biome) : ids.grass);


        for (let y = 0; y <= height; y++) {

            const depth = height - y;

            let id;

            if (sample.bottom && depth < sample.bedThickness) {
                id = sample.bottom;
            }
            else if (sediment && depth === 0) {
                id = sediment;
            }
            else if (kind === 'grass' && depth <= TERRAIN_DIRT_DEPTH) {
                // (Błoto i glina mają dwa bloki grubości.)
                id = depth === 0 ? ground
                    : depth === 1 && (ground === ids.mud || ground === ids.clay || ground === ids.redClay || ground === ids.whiteClay) ? ground
                    : ids.dirt;
            }
            else if (kind === 'gravel' && depth <= 1) {
                id = ids.gravel;
            }
            else if ((kind === 'sand' || kind === 'seabed') && depth <= 2) {
                id = ids.sand;
            }
            else if (kind === 'riverbed' && depth <= 1) {

                // Dno rzeki i jeziora: w górach żwir, na mokradłach błoto
                // (pod nim glina), niżej piasek.

                id = sample.mountains > 0.4 && !sample.lake ? ids.gravel :
                    key === 'wetland' ? (depth === 0 ? ids.mud : ids.clay) :
                    ids.sand;

            }
            else {

                id = geology.rockAt(col, y);

                if (id === ids.granite && geology.isLepidolite(x, y, z, depth, lx, lz)) {
                    id = ids.lepidolite;
                }

            }

            out[y] = id;

        }


        // Ośnieżone szczyty: skała pod śniegiem (wyżej - grubszym).

        if (key === 'snowy' && kind === 'rock') {

            out[height] = ids.snow;

            if (height > 0 && this.biomes.info.above >= this.biomes.info.snowLine + 3) {
                out[height - 1] = ids.snow;
            }

        }


        let top = height;


        // Na wierzchu: płaty śniegu pod szczytami, roślina na ziemi,
        // piaskownica na wydmach.

        if (height + 1 < this.top && !(sample.water > height)) {

            const loose = edge?.stone && out[height] !== ids.snow;
            let decoration = loose || (edge && out[height] === ids.gravel) ? 0
                : this.decorationAt(x, z, sample, kind, biome, edge ? out[height] : ground, edge);
            if (!decoration && this.shape.ALTITUDE && out[height] !== ids.snow) {
                const shore = key === 'beach' || sample.riverGap < 4 || sample.lakeGap < 4;
                const chance = sample.coast === 'beach' ? 0.007 : sample.coast === 'shingle' ? 0.13 :
                    kind === 'rock' || out[height] === ids.gravel ? 0.035 : shore ? 0.025 : 0.002;
                if (loose || hash01(this.plantSeed, x, z, 6751) < chance) {
                    // Podłoże i warstwy geologiczne są już w buforze. Nie
                    // powtarzamy kosztownych obliczeń biomu, żył ani brzegów.
                    for (let depth = 0; depth <= TERRAIN_DIRT_DEPTH + 2 && depth <= height; depth++) {
                        decoration = this.looseStoneIds.get(out[height - depth]) ?? 0;
                        if (decoration) break;
                    }
                }
            }

            if (decoration !== 0) {

                out[height + 1] = decoration;

                top = height + 1;

            }

        }

        // Woda: morze do poziomu morza, rzeka i jezioro do swojego.

        if (sample.water > height) {

            for (let y = height + 1; y <= sample.water; y++) {
                out[y] = ids.water;
            }

            // Rośliny wodne zachowują wodę w swojej komórce. Nie
            // zmieniają poziomu tafli, dna ani wyliczonego nurtu.
            this.riverVegetation.fillWater(x, z, sample, key, out, edge);
            if (sample.bottom) this.seabed.fillWater(x, z, sample, out);

            top = Math.max(top, sample.water);

        }

        out.fill(0, top + 1);

        return top;

    }


    // Wierzch ziemi w biomie: trawa albo plamy innej ziemi (ściółka,
    // mech, błoto, żwir... - ground w BIOMES), śnieg na szczytach,
    // błoto tuż przy wodzie na mokradłach.

    // GLINA NA POWIERZCHNI (1.1.0, items/clay.js). Płaty gliny tam, gdzie
    // leży w naturze - zwraca numer bloku albo 0:
    //   zwykła  - osad przy wodzie: brzegi rzek i jezior na nizinach,
    //             a na mokradłach także dalej od wody,
    //   czerwona - zwietrzałe, bogate w żelazo gleby ciepłych, suchych
    //             biomów (gaj oliwny, las eukaliptusowy), wszędzie,
    //   biała   - kaolin ze zwietrzałego granitu: skaliste góry, hale
    //             i kosodrzewina, wszędzie.
    // Płaty wyznacza osobny szum (ok. 10 bloków), więc glina leży
    // kawałkami, a nie pasem wzdłuż całego brzegu.

    clayAt(x, z, sample, key) {

        const rule = CLAY_GROUND[key];

        if (!rule) {
            return 0;
        }

        const gap = Math.min(sample.riverGap ?? Infinity, sample.lakeGap ?? Infinity);

        const level = gap < CLAY_BANK_BLOCKS ? rule.bank : rule.open;

        if (level === undefined || this.field(this.noise.clay, x, z, 10, 2) <= level) {
            return 0;
        }

        return this.ids[rule.id];

    }


    groundAt(x, z, sample, biome) {

        const ids = this.ids;

        const key = BIOME_KEYS[biome];

        if (key === 'snowy') {
            return ids.snow;
        }

        if (key === 'wetland' && Math.min(sample.riverGap ?? Infinity, sample.lakeGap ?? Infinity) < 2) {
            return ids.mud;
        }

        const clay = this.clayAt(x, z, sample, key);

        if (clay) {
            return clay;
        }

        const ground = this.biomeData[biome].ground;

        // W gęstym lesie więcej ściółki (pierwsza ziemia lasów).

        const forest = FOREST_BIOMES.has(key) ? clamp(this.biomes.info.forest, -0.5, 0.8) * 0.35 : 0;

        for (let i = 0; i < ground.length; i++) {

            const level = ground[i].level - (i === 0 ? forest : 0);

            if (this.field(i === 0 ? this.noise.ground : this.noise.groundB, x, z, 14, 2) > level) {
                return ground[i].id;
            }

        }

        return ids.grass;

    }


    // Co stoi na wierzchu kolumny (ID bloku albo 0): płaty śniegu pod
    // granicą śniegu, roślina na ziemi (plantAt), piaskownica na
    // wydmach.

    decorationAt(x, z, sample, kind, biome, ground, edge) {

        const key = BIOME_KEYS[biome];

        const info = this.biomes.info;


        // Płaty śniegu (warstwa śniegu) - coraz więcej pod samą granicą.

        if ((key === 'rocky' || key === 'alpine') && (kind === 'rock' || kind === 'grass')) {

            const cover = smoothstep(info.snowLine - this.shape.BIOME_SHAPE.snowCover, info.snowLine, info.above);

            if (cover > 0 && hash01(this.plantSeed, x, z, 7) < cover * 0.85) {
                return this.ids.snowLayer;
            }

        }

        if (sample.coast === 'beach' && sample.coastDistance < 11) return 0;
        const riverPlant = this.shoreline
            ? this.riverVegetation.bankPlant(x, z, sample, key, edge)
            : this.riverVegetation.shoreAt(x, z, sample, key, kind);
        if (riverPlant && ground !== this.ids.snow && (!edge || canGrowOn(riverPlant, ground))) return riverPlant;
        if (edge && (ground === this.ids.sand || kind === 'rock')) return 0;

        if (kind === 'grass') {
            return ground === this.ids.snow ? 0 : this.plantAt(x, z, sample, biome);
        }

        // Rośliny z paczek, które rosną na piasku (plamy jak na trawie).

        if (kind === 'sand' && ground !== this.ids.snow) {
            const plant = this.patchPlantAt(x, z, biome, 'piasek');
            if (plant) return plant;
        }

        // Porosty na wierzchu skał.

        if (kind === 'rock' && ground !== this.ids.snow) {
            const plant = this.patchPlantAt(x, z, biome, 'kamien');
            if (plant) return plant;
        }

        // Piaskownica na wydmach (i rzadko na plaży).

        if (kind === 'sand' && key === 'beach') {

            const chance = 0.03 + 0.25 * smoothstep(0.3, 0.7, sample.duneZone ?? 0);

            return hash01(this.plantSeed, x, z, 8) < chance ? this.ids.duneGrass : 0;

        }

        return 0;

    }


    // Roślina z plam biomu (patches i paczki roślin) w kolumnie (x, z)
    // albo 0. surface - "ziemia", "piasek" albo "kamien".

    patchPlantAt(x, z, biome, surface) {

        const data = this.biomeData[biome].plants;

        if (!data) {
            return 0;
        }

        for (let i = 0; i < data.patches.length; i++) {

            const patch = data.patches[i];
            const salt = patch.salt ?? i;

            // Plamy biomu (bez surfaces) - tylko na ziemi.
            if (patch.surfaces ? !patch.surfaces.has(surface) : surface !== 'ziemia') {
                continue;
            }

            const roll = hash01(this.plantSeed, x, z, 20 + salt);

            if (
                this.field(this.noise.patches, x + salt * 977, z - salt * 613, 18, 2) > patch.level &&
                roll < patch.density &&
                (!patch.spaced || this.spacedPlant(x, z, salt, roll, patch.density))
            ) {

                if (!patch.ids) {
                    return patch.id;
                }

                const stage = hash01(this.plantSeed, x, z, 40 + salt);

                const index = patch.weights.findIndex((limit) => stage < limit);

                return patch.ids[index < 0 ? patch.ids.length - 1 : index];

            }

        }

        return 0;

    }


    // Duże rośliny (wystają poza blok) nie rosną tuż obok siebie: z kilku
    // wylosowanych w kwadracie 3 x 3 zostaje ta z najmniejszym losem
    // (zawsze ta sama - świat jest powtarzalny).

    spacedPlant(x, z, salt, roll, density) {

        for (let dz = -1; dz <= 1; dz++) {
            for (let dx = -1; dx <= 1; dx++) {
                if (dx === 0 && dz === 0) continue;
                const other = hash01(this.plantSeed, x + dx, z + dz, 20 + salt);
                if (other < density && other < roll) {
                    return false;
                }
            }
        }

        return true;

    }


    // Roślina na ziemi w kolumnie (x, z): ID bloku albo 0 (nic nie
    // rośnie). Co i jak gęsto - rośliny biomu (plants w BIOMES), liczby
    // wspólne: PLANTS w TerrainShape.js.

    plantAt(x, z, sample, biome = this.biomeIndexAt(x, z, sample)) {

        const data = this.biomeData[biome].plants;

        if (!data) {
            return 0;
        }

        // Tryb przesady: w rzadkich miejscach jedna roślina zajmuje ok. 80%
        // trawy (PlantExcess.js); na reszcie rośnie to, co zwykle.

        const excess = this.excess.plantAt(x, z, BIOME_KEYS[biome]);

        if (excess) {
            return excess;
        }

        const P = this.shape.PLANTS;
        const ids = this.ids;

        const roll = hash01(this.plantSeed, x, z, 1);


        // Krzaki owocowe: rzadkie zarośla tam, gdzie pole krzaków
        // > bushThreshold. Gatunek (z gatunków biomu) zmienia się wolno
        // (plamy bushSpeciesScale), więc w zaroślach rośnie zwykle jeden.

        if (data.bushes) {

            const bushes = this.field(this.noise.bushes, x, z, P.bushScale, 2);

            const threshold = data.bushes.threshold;

            if (bushes > threshold) {

                const chance = (bushes - threshold) / (1 - threshold) * P.bushDensity * data.bushes.density;

                if (hash01(this.plantSeed, x, z, 5) < chance) {

                    const list = data.bushes.stages;

                    const species = this.field(this.noise.bushSpecies, x, z, P.bushSpeciesScale, 1);

                    const stages = list[clamp(Math.floor((species * 0.5 + 0.5) * list.length), 0, list.length - 1)];

                    // Etap: najczęściej z owocami, czasem bez albo sadzonka.

                    const stage = hash01(this.plantSeed, x, z, 6);

                    let index = 0;

                    while (index < 3 && stage >= P.bushStages[index]) {
                        index++;
                    }

                    return stages[index];

                }

            }

        }


        // Kępy kwiatów (gatunki biomu).

        if (data.flowers) {

            const flowers = this.field(this.noise.flowers, x, z, P.flowerScale, 2);

            if (flowers > P.flowerThreshold) {

                const chance = (flowers - P.flowerThreshold) / (1 - P.flowerThreshold) * data.flowerDensity;

                if (roll < chance) {

                    const list = data.flowers;

                    const species = this.field(this.noise.flowerSpecies, x, z, P.flowerSpeciesScale, 1);

                    let index = Math.floor((species * 0.5 + 0.5) * list.length);

                    // Trochę innych kwiatów w kępie.

                    if (list.length > 1 && hash01(this.plantSeed, x, z, 2) < P.flowerMix) {
                        index += 1 + Math.floor(hash01(this.plantSeed, x, z, 3) * (list.length - 1));
                    }

                    return list[clamp(index, 0, list.length * 2) % list.length];

                }

            }

        }


        // Rośliny w plamach (wrzos, krokusy, kępki mchu, trzcina...).

        const patched = this.patchPlantAt(x, z, biome, 'ziemia');

        if (patched) {
            return patched;
        }


        // Paprocie (wilgotno, wyżej więcej) i zioła.

        const humidity = this.biomes.info.humidity;

        const uplands = smoothstep(this.shape.RELIEF_UPLAND * 0.5, this.shape.RELIEF_UPLAND * 1.5, this.shape.toLegacy(sample.height - this.seaLevel));

        let edge = data.fern * smoothstep(P.fernHumidity, P.fernHumidity + 0.5, humidity) * (0.6 + 0.6 * uplands);

        if (roll < edge) {
            return ids.fern;
        }

        for (const [chance, id] of data.herbs) {

            edge += id === ids.nettle ? chance * (humidity > 0 ? 1.5 : 0.5) : chance;

            if (roll < edge) {
                return id;
            }

        }


        // Trawa: od rzadkiej do gęstej łąki.

        const meadow = smoothstep(-0.5, 0.5, this.field(this.noise.meadows, x, z, P.meadowScale, 2));

        edge += data.grass[0] + (data.grass[1] - data.grass[0]) * meadow;

        if (roll < edge) {

            const tall = data.tall[0] + (data.tall[1] - data.tall[0]) * meadow;

            return hash01(this.plantSeed, x, z, 4) < tall ? ids.tallGrass : ids.shortGrass;

        }

        return 0;

    }


    // Cała kolumna (x, z) dokładnie tak, jak w chunku - bez
    // generowania chunka (mapa przekroju, komenda /skaly).
    // Zwraca { height, kind, top, blocks } (blocks - ID od y = 0).

    columnBlocks(x, z, blocks = new Uint16Array(CHUNK_HEIGHT)) {

        const sample = this.compute(x, z, DETAIL_FULL, {});

        const height = sample.height;

        let slope = 0;

        for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            slope = Math.max(slope, Math.abs(height - this.compute(x + dx, z + dz).height));
        }

        const kind = this.surfaceKind(x, z, sample, slope);

        const col = this.geology.column(x, z, sample, this.geology.createColumn());

        const top = this.fillColumn(x, z, sample, kind, col, blocks);

        return { height, kind, top, blocks, column: col };

    }


    // Blok na samym wierzchu kolumny (bez wody) - nazwa, dokładnie
    // jak w chunku (szukanie skał: /skaly znajdz).

    surfaceBlock(x, z) {

        const sample = this.compute(x, z, DETAIL_FULL, {});

        const height = sample.height;

        let slope = 0;

        for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            slope = Math.max(slope, Math.abs(height - this.compute(x + dx, z + dz).height));
        }

        const kind = this.surfaceKind(x, z, sample, slope);

        const biome = this.biomeIndexAt(x, z, sample);

        if (sample.bottom) return getBlockTypeById(sample.bottom);
        if (this.shoreline && BIOME_KEYS[biome] !== 'snowy') {
            const material = this.bankMaterial(this.shoreline.at(x, z, sample));
            if (material) return getBlockTypeById(material);
        }
        if (kind === 'grass') {
            return getBlockTypeById(this.groundAt(x, z, sample, biome));
        }

        if (kind === 'gravel') return 'gravel';
        if (kind !== 'rock') {
            return 'sand';
        }

        if (BIOME_KEYS[biome] === 'snowy') {
            return 'snow';
        }

        const col = this.geology.column(x, z, sample, this.geology.createColumn());

        let id = this.geology.rockAt(col, height);

        if (id === this.ids.granite && this.geology.isLepidolite(x, height, z, 0)) {
            id = this.ids.lepidolite;
        }

        return getBlockTypeById(id);

    }


    // Skała, która jest na wierzchu (kind 'rock') albo tuż pod glebą
    // i piaskiem - nazwa bloku (mapa skał, daleki teren).

    surfaceRock(x, z, sample, kind) {

        const col = this.geology.column(x, z, sample, this.geology.createColumn());

        const y =
            kind === 'grass' ? sample.height - TERRAIN_DIRT_DEPTH - 1 :
            sample.bottom ? sample.height - sample.bedThickness :
            kind === 'gravel' ? sample.height - 2 :
            kind === 'sand' || kind === 'seabed' ? sample.height - 3 :
            sample.height;

        return getBlockTypeById(this.geology.rockAt(col, Math.max(0, y)));

    }

    // --------------------------------------------------------
    // Wspólny interfejs generatorów (generators.js)
    // --------------------------------------------------------

    // Powierzchnia dla dalekiego terenu (spacing = odstęp próbek).

    // Decyzja o podziale kafla zapada przed uruchomieniem workera. Pięć
    // próbek makrorzeźby wystarcza do wykrycia górskiego terenu o dużych
    // różnicach wysokości, bez uruchamiania generatora rzek ani chunków.
    hasFarRidge(x0, z0, size) {
        const key = `${x0},${z0},${size}`;
        const known = this.farRidgeTiles.get(key);
        if (known !== undefined) return known;

        const centerX = x0 + size / 2, centerZ = z0 + size / 2;
        let lowest = Infinity, highest = -Infinity, mountainStrength = 0;
        const quarter = size / 4;
        for (const [dx, dz] of RIDGE_SAMPLES) {
            const x = clamp(centerX + dx * quarter, -WORLD_BORDER, WORLD_BORDER - 1);
            const z = clamp(centerZ + dz * quarter, -WORLD_BORDER, WORLD_BORDER - 1);
            const sample = this.compute(x, z, DETAIL_MACRO, this.farRidgeSample);
            lowest = Math.min(lowest, sample.height);
            highest = Math.max(highest, sample.height);
            mountainStrength = Math.max(mountainStrength, sample.mountains);
        }
        const rough = mountainStrength > 0.5 && highest - lowest > this.shape.MOUNTAIN_RIDGE / (this.alpine ? 6 : 4);
        if (this.farRidgeTiles.size >= 512) this.farRidgeTiles.delete(this.farRidgeTiles.keys().next().value);
        this.farRidgeTiles.set(key, rough);
        return rough;
    }

    // W suchej części masywu drobne kratki odwzorowują tę samą turnię
    // lub żleb co pełny chunk. W większej kratce cztery środki ćwiartek
    // pozwalają zachować grzbiet wypadający z boku próbki centralnej.
    farRidgeHeight(x, z, spacing, center) {
        if (spacing > 64 || center.mountains <= 0.3 || center.ridge <= 0.3 ||
            center.coast || center.ocean || center.water || center.river || center.lake) return center.height;
        if (spacing <= 4) {
            const fine = this.compute(x, z, DETAIL_FULL, this.farRidgeSample, spacing);
            return fine.water || fine.river || fine.lake ? center.height : fine.height;
        }
        const quarter = spacing / 4;
        let sum = center.height, highest = center.height;
        for (const [dx, dz] of RIDGE_CHILDREN) {
            const childX = clamp(x + dx * quarter, -WORLD_BORDER, WORLD_BORDER - 1);
            const childZ = clamp(z + dz * quarter, -WORLD_BORDER, WORLD_BORDER - 1);
            const child = this.compute(childX, childZ, DETAIL_FULL, this.farRidgeSample, spacing / 2);
            if (child.water || child.river || child.lake) return center.height;
            sum += child.height;
            highest = Math.max(highest, child.height);
        }
        const mean = sum / 5;
        return Math.round(mean + (highest - mean) * center.ridge * center.mountains);
    }

    farSurface(x, z, spacing, groundOnly = false, refineRidges = false) {

        const sample = this.compute(x, z, spacing <= 8 ? DETAIL_MEDIUM : DETAIL_COARSE, this.sample, spacing);

        // Woda (morze, rzeka, jezioro): floor - wierzch dna (kula Ziemi
        // z kosmosu - głębia).

        if (sample.water > sample.height) {
            return { top: sample.water + 1, kind: 'water', floor: sample.height + 1 };
        }

        const top = (refineRidges ? this.farRidgeHeight(x, z, spacing, sample) : sample.height) + 1;
        // Po doprecyzowaniu grani wyznacz śnieg i skały na tej samej wysokości co siatka.
        if (this.alpine && refineRidges) sample.height = top - 1;
        const kind = this.surfaceKind(x, z, sample, 0);

        const biome = this.biomes.classify(x, z, sample, 0, 0, spacing >= 8);
        if (this.shoreline && spacing <= 2 && biome !== 'snowy') {
            const material = this.bankMaterial(this.shoreline.at(x, z, sample));
            if (material) return { top, kind: getBlockTypeById(material) };
        }

        // Ośnieżone szczyty - biało.

        if (biome === 'snowy' && (kind === 'rock' || kind === 'grass')) {
            return { top, kind: 'snow' };
        }

        // Goła skała - w kolorze swojego rodzaju (granit, wapień...).

        if (kind === 'rock') {
            return { top, kind: this.surfaceRock(x, z, sample, kind) };
        }


        // Las: korony drzew w kolorze liści gatunku, który tu przeważa,
        // teren podniesiony do wysokości koron - na skraju lasu nisko,
        // w gęstym lesie wyżej, i trochę nierówno (pojedyncze korony).

        if (kind === 'grass' && !groundOnly) {

            const forest = this.forests.forestAt(x, z, sample);

            if (forest.density >= FAR_FOREST_DENSITY) {

                const cover = smoothstep(FAR_FOREST_DENSITY, this.shape.FORESTS.dense, forest.density);

                const bump = 0.75 + 0.5 * hash01(this.plantSeed, x, z, 9);

                return {
                    top: top + Math.round(farCanopy(forest.species) * cover * bump),
                    kind: `${forest.species}_leaves`
                };

            }

        }

        // Trawa w kolorze klimatu (cieplejsza, chłodniejsza, górska).

        if (kind === 'grass') {
            return { top, kind: this.farGrassKind() };
        }

        return { top, kind };

    }


    // Rodzaj trawy na dalekim terenie (farSamples.js - GRASS_KINDS) z kolorem
    // trawy w miejscu ostatniego classify (this.biomes.info).

    farGrassKind() {

        const info = this.biomes.info;

        const tint = grassTint(info.temperature, info.humidity, info.above, this.farTint);

        if (info.above >= 34) {
            return 'grass_high';
        }

        // 1.9.0: suche i mokre biomy mają własny kolor trawy (jak z bliska).

        if (biomeDryness(info.biome) >= 0.5) {
            return 'grass_arid';
        }

        if (biomeWetness(info.biome) >= 0.5) {
            return 'grass_lush';
        }

        // Progi w tych samych miejscach klimatu co przed 1.2.0 (kolor
        // trawy jest od tej wersji ok. 2,2 razy mocniejszy - Biomes.js).
        if (tint[0] - tint[2] > 0.22) {
            return 'grass_warm';
        }

        if (tint[2] - tint[0] > 0.15) {
            return 'grass_cool';
        }

        return 'grass';

    }


    // Opis miejsca: wysokość, pas wysokości, forma terenu, pola
    // (komenda /teren, mapa terenu /mapa).
    // slopeHint - nachylenie policzone wcześniej (mapa liczy je sama
    // z siatki wysokości); bez niego liczymy je z sąsiednich kolumn.

    describe(x, z, slopeHint = null, spacing = 1) {

        const sample = this.compute(x, z, DETAIL_FULL, {}, spacing);

        const height = sample.height;


        // Nachylenie (różnica wysokości na blok) z sąsiadów co 2 bloki.

        let slope = slopeHint;

        if (slope === null) {

            const around = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(
                ([dx, dz]) => this.compute(x + dx, z + dz).height
            );

            slope = Math.max(...around.map((h) => Math.abs(h - height))) / 2;

        }


        // (Wysokość w skali starego terenu - shapes.js, toLegacy.)
        const above = this.shape.toLegacy(height - this.seaLevel);

        const relief =
            sample.ocean && height < this.seaLevel ? 'sea' :
            height < this.seaLevel ? 'depression' :
            above < this.shape.RELIEF_UPLAND ? 'lowland' :
            above < this.shape.RELIEF_MOUNTAINS ? 'upland' :
            'mountains';


        // Klimat (pod przyszłe biomy): wyżej jest chłodniej.

        const temperature =
            this.field(this.noise.temperature, x, z, this.shape.SCALES.temperature, 2) -
            Math.max(0, above) / this.shape.CLIMATE_HEIGHT;

        const humidity = this.field(this.noise.humidity, x, z, this.shape.SCALES.humidity, 2);


        const surface = this.surfaceKind(x, z, sample, Math.round(slope * 2));

        // Las: gęstość (część kratek z drzewem) i gatunek, który przeważa.

        const forest = sample.ocean && height < this.seaLevel
            ? { density: 0, species: null }
            : this.forests.forestAt(x, z, sample);

        const biome = this.biomes.classify(x, z, sample);


        return {
            height,
            relief,
            // woda: 'river', 'lake', 'sea' albo null
            water: sample.water > height
                ? (sample.ocean ? 'sea' : sample.lake ? 'lake' : 'river')
                : null,
            landform: this.classify(sample, slope),
            surface,
            forest,
            // biom (klucz z BIOMES w Biomes.js)
            biome,
            // skała na wierzchu albo pod glebą (mapa skał)
            rock: this.surfaceRock(x, z, sample, surface),
            slope,
            fields: {
                kontynent: sample.continent,
                wypietrzenie: sample.uplift,
                erozja: sample.erosion,
                grzbiety: sample.ridge,
                gory: sample.mountains,
                wyzyny: sample.upland,
                kotlina: sample.basin,
                plaskowyz: sample.plateau,
                depresja: sample.depression,
                temperatura: temperature,
                wilgotnosc: humidity
            },
            sample
        };

    }


    // Forma terenu (klucz z landforms.js) z pól i nachylenia.

    classify(sample, slope) {

        const above = sample.height - this.seaLevel;

        if (sample.ocean && sample.height < this.seaLevel) return 'sea';

        if (sample.lake) return 'lake';

        if (sample.river === 1 && sample.water > sample.height) return 'river';
        if (sample.coast) return 'coast';

        if (sample.base < 1 && above <= this.shape.BEACH_HEIGHT && sample.depression < 0.05) return 'coast';

        if (sample.height < this.seaLevel) return 'depression';

        if (sample.crag > 2.5) return 'crag';
        if (sample.gully > 1.2) return 'gully';

        if (sample.mountains > 0.35) {

            if (sample.ridge > 0.9) return 'ridge';
            if (sample.ridge < 0.25) return 'valley';
            if (slope < 0.6) return 'flat';

            return 'mountains';

        }

        if (sample.basin > 0.5 && sample.mountainsBeforeBasins > 0.3) return 'basin';

        if (sample.plateau * sample.upland > 0.45 && slope < 1) return 'plateau';

        if (sample.hillAmplitude > 3 && sample.hills > sample.hillAmplitude * 0.45) return 'hill';

        if (sample.hillocks > 0.9) return 'hillock';

        if (sample.flatness > 0.5 && slope < 0.75 && sample.upland < 0.5) return 'plain';

        if (sample.hillAmplitude > 3 && sample.hills < -sample.hillAmplitude * 0.45) return 'valley';

        return sample.upland > 0.5 ? 'upland' : 'lowland';

    }


    // Czy pień jakiegoś drzewa stoi najwyżej `distance` bloków od (x, z).

    treeNear(x, z, distance) {

        let found = false;

        this.forests.forEachTree(x - distance, z - distance, x + distance, z + distance, (tree) => {

            // Duży dąb ma pień 2 x 2 (x..x+1, z..z+1).

            if (tree.x - 1 - distance <= x && x <= tree.x + 1 + distance && tree.z - 1 - distance <= z && z <= tree.z + 1 + distance) {
                found = true;
            }

        });

        return found;

    }


    // Miejsce startu nowego świata: najbliższy suchy, niezbyt stromy
    // ląd na nizinie, nie przy pniu drzewa (szukamy coraz dalej od
    // podanego punktu).
    //
    // Teren 346 (shape.SPAWN_TEMPERATURE): najpierw tylko w umiarkowanym
    // klimacie - nie w mrozie i nie na pustyni; dopiero gdy takiego
    // miejsca nie ma w zasięgu, gdziekolwiek.

    findSpawn(x0, z0) {

        const climate = this.shape.SPAWN_TEMPERATURE;

        return (climate && this.searchSpawn(x0, z0, climate)) ??
            this.searchSpawn(x0, z0, null) ??
            { x: x0, z: z0 };

    }


    searchSpawn(x0, z0, climate) {

        for (let radius = 0; radius <= 4096; radius += 24) {

            const steps = radius === 0 ? 1 : Math.ceil(2 * Math.PI * radius / 24);

            for (let i = 0; i < steps; i++) {

                const angle = 2 * Math.PI * i / steps;

                const x = Math.round(x0 + Math.cos(angle) * radius);
                const z = Math.round(z0 + Math.sin(angle) * radius);

                // Klimat jest tani (samo pole) - sprawdzamy go przed terenem.

                if (climate) {

                    const warmth = this.temperatureAt(x, z);

                    if (warmth < climate[0] || warmth > climate[1]) {
                        continue;
                    }

                }

                const sample = this.compute(x, z);

                const above = this.shape.toLegacy(sample.height - this.seaLevel);

                if (sample.ocean || sample.water > 0 || sample.river > 0 || above < 2 || above > this.shape.RELIEF_UPLAND) {
                    continue;
                }

                // compute() zwraca wciąż ten sam obiekt (this.sample) - wysokość
                // środka trzeba zapamiętać przed pytaniem o sąsiadów. (Do 1.10.1
                // sąsiad był porównywany sam ze sobą i każde miejsce było "płaskie".)
                const height = sample.height;

                const flat = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(
                    ([dx, dz]) => Math.abs(this.compute(x + dx, z + dz).height - height) <= 1
                );

                if (flat && !this.treeNear(x, z, 2)) {
                    return { x, z };
                }

            }

        }

        return null;

    }

}
