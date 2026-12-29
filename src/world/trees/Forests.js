import { CHUNK_SIZE, CHUNK_HEIGHT, LEGACY_TERRAIN_HEIGHT, SEA_LEVEL } from '../../config.js';

import {
    AIR_ID,
    getBlockId,
    isLeavesId,
    isLiquidId,
    isPlantId,
    isReplaceableId,
    isSoilId,
    canPlantStay,
    getLiquidKindId,
    getAttach
} from '../../blocks/BlockRegistry.js';

import { TREE_NAMES, TREE_SPECIES } from '../../blocks/trees.js';

import { TREE_DEFINITIONS } from '../../blocks/treeCatalog.js';

import { Noise } from '../Noise.js';

import { FORESTS, SCALES, BIOME_SHAPE } from '../terrain/TerrainShape.js';

import { buildTree, TREE_REACH, treeShapeLimits } from './TreeShapes.js';

import { SPECIES_SHAPE_LIMITS } from '../../blocks/treeCatalog.js';

import { BIOMES, BIOME_KEYS } from '../terrain/Biomes.js';

import { FallenTrees } from './FallenTrees.js';

// ------------------------------------------------------------
// LASY - gdzie w terenie realistycznym rosną drzewa i jakie
//
// Drzewa stoją na siatce (FORESTS.grid bloków): w każdej kratce
// najwyżej jedno, w losowym miejscu kratki. Czy jest i jakiego
// gatunku - zależy tylko od seeda i pozycji kratki, więc każdy chunk
// wie, jakie drzewa rosną obok niego, i wstawia u siebie ich kawałki
// (korona drzewa z sąsiedniego chunka wchodzi do tego). Dlatego
// drzewo na granicy chunków zawsze pasuje po obu stronach.
//
// Gęstość lasu: pole lasów (łąki ↔ lasy), wilgotność (w suchym
// klimacie rzadziej), wysokość (granica lasu pod gołą skałą), tylko
// na trawie i niezbyt stromo - i biom (src/world/terrain/Biomes.js):
// mnożnik gęstości (density) i najmniejsza gęstość (lone, pojedyncze
// drzewa), np. bór rzadszy, na mokradłach i hali pojedyncze drzewa,
// w skałach i na śniegu żadnych. Liczby w FORESTS (TerrainShape.js),
// opis w docs/drzewa.md i docs/biomy.md.
//
// Gatunek: z gatunków biomu (trees w BIOMES - np. buczyna: prawie same
// buki, las liściasty: dęby i lipy) i plam gatunków (w lesie przeważa
// jeden, dwa). Biom sprawdzamy w miejscu drzewa trochę przesuniętym
// (TREE_BIOME_JITTER), więc na granicy biomów drzewa się przeplatają.
//
// Własne reguły gatunków ze wspólnego katalogu (climate): w kratce
// drzewa losujemy szansę zgodnie z biomem, klimatem i wysokością.
// Kolejność gatunków pozostaje stała, np. olcha i wierzba na mokradłach,
// jabłoń na łąkach.
// ------------------------------------------------------------

function clamp(value, min, max) {

    return value < min ? min : value > max ? max : value;

}


function smoothstep(edge0, edge1, value) {

    const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);

    return t * t * (3 - 2 * t);

}


function hash01(seed, x, z, salt) {

    let h = (seed ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1) ^ Math.imul(salt, 0x9e3779b1)) | 0;

    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;

    return h >>> 0;

}


function random01(seed, x, z, salt) {

    return hash01(seed, x, z, salt) / 4294967296;

}


// Liczba z nazwy (każda paczka losuje swoją szansę osobno, niezależnie
// od kolejności na liście).

function nameSalt(name) {

    let h = 0x811c9dc5;

    for (let i = 0; i < name.length; i++) {
        h = Math.imul(h ^ name.charCodeAt(i), 0x01000193);
    }

    return 1000 + ((h >>> 0) % 1000000);

}


// Gatunki katalogu, które mają własne reguły występowania w lesie.

const WILD_SPECIES = TREE_DEFINITIONS
    .filter((definition) => definition.climate?.chance > 0)
    .map((definition) => ({ id: definition.id, climate: definition.climate, salt: nameSalt(definition.id) }));


// 1.8.0: gatunki z własnym miejscem poza zwykłym lasem ("open" w katalogu):
// palma kokosowa na piasku plaży, sosna oścista na gołej skale, namorzyn
// w płytkiej wodzie i gęsto w swoim biomie. Każda reguła losuje szansę
// osobno i nie zależy od gęstości lasu; kratek spoza jej klimatu nie
// liczymy wcale (szybkie odrzucenie po samym klimacie, bez terenu).

const OPEN_RULES = TREE_DEFINITIONS.flatMap((definition) => (definition.open ?? []).map((rule, index) => ({
    id: definition.id, ...rule, salt: nameSalt(`${definition.id}:open:${index}`)
})));


// Najmniejsza gęstość (pojedyncze drzewa) w którymkolwiek biomie - do
// szybkiego odrzucania kratek bez drzewa: w lasach (FOREST_LONE) i poza
// nimi (OPEN_LONE). Biom lasu jest tylko tam, gdzie pole lasów jest
// wyższe niż FOREST_FIELD (z zapasem na poszarpane granice).

const FOREST_TYPES = ['deciduous', 'beech', 'birch', 'pine', 'spruce',
    'maple_forest', 'sequoia_forest', 'eucalyptus_forest', 'olive_grove', 'mugo_scrub', 'rainforest'];

const FOREST_LONE = Math.max(...FOREST_TYPES.map((key) => BIOMES[key].lone ?? 0));

const OPEN_LONE = Math.max(...BIOME_KEYS.filter((key) => !FOREST_TYPES.includes(key)).map((key) => BIOMES[key].lone ?? 0));

const FOREST_FIELD = Math.min(BIOME_SHAPE.forestFrom - BIOME_SHAPE.forestHumid, BIOME_SHAPE.alpineForest) - 0.2;

// O ile bloków (najwyżej) przesuwamy miejsce sprawdzania biomu drzewa.

const TREE_BIOME_JITTER = 6;

// Gatunki drzew biomów: [[numer w TREE_NAMES, udział], ...]. Sześć
// pierwszych to dawne gatunki podstawowe (te same numery co wcześniej,
// więc istniejące lasy się nie zmieniają); od 0.83.0 biom może też mieć
// gatunki z katalogu (klonowy las - klony, gaj oliwny - oliwki...).

const BIOME_TREES = Object.fromEntries(BIOME_KEYS.map((key) => [
    key,
    Object.entries(BIOMES[key].trees ?? {}).map(([species, share]) => [TREE_NAMES.indexOf(species), share])
]));


// Ile kratek (drzew) najwyżej pamiętamy - sąsiednie chunki pytają
// o te same drzewa, więc nie liczymy ich kilka razy.

const CACHE_SIZE = 8192;


export class Forests {

    constructor(generator, base) {

        this.generator = generator;

        // Górna granica drzew z generatora (stare światy: 128, generator.top).
        this.top = generator.top ?? LEGACY_TERRAIN_HEIGHT;

        // Liczby lasów i skale pól z profilu terenu generatora (shapes.js),
        // poziom morza i przeliczenie wysokości na skalę starego terenu
        // (toLegacy - w niej są granice wysokości gatunków i klimatu).
        const shape = generator.shape;
        this.F = shape?.FORESTS ?? FORESTS;
        this.scales = shape?.SCALES ?? SCALES;
        this.seaLevel = generator.seaLevel ?? SEA_LEVEL;
        this.toLegacy = shape?.toLegacy ?? ((above) => above);
        this.legacyHeights = !shape?.ALTITUDE;
        this.climateHeight = shape?.CLIMATE_HEIGHT ?? 60;

        this.seed = Math.imul(base ^ 0x5f3759df, 0x2c1b3c6d) >>> 0;

        // Odstęp siatki drzew (bloki).
        this.grid = this.F.grid;

        this.noise = {
            forest: new Noise((base + Math.imul(30, 0x9e3779b1)) >>> 0),
            species: new Noise((base + Math.imul(31, 0x9e3779b1)) >>> 0)
        };

        this.cache = new Map();
        this.descriptorCache = new Map();

        this.sample = {};

        this.neighbor = {};

        this.scores = new Float32Array(TREE_NAMES.length);

        this.ids = new Map();

        // Powalone pnie w lasach (1.37.0, FallenTrees.js).
        this.fallen = new FallenTrees(this);

    }


    idOf(type) {

        let id = this.ids.get(type);

        if (id === undefined) {

            id = getBlockId(type);

            this.ids.set(type, id);

        }

        return id;

    }

    // --------------------------------------------------------
    // POLA
    // --------------------------------------------------------

    // Pole lasów -1..1 (łąki ↔ lasy).

    forestField(x, z) {

        return this.generator.field(this.noise.forest, x, z, this.F.scale, 2);

    }


    // Klimat w kolumnie: { temperature, humidity, above }.

    climate(x, z, height) {

        const N = this.generator.noise;

        const above = this.toLegacy(height - this.seaLevel);

        return {
            temperature: this.generator.field(N.temperature, x, z, this.scales.temperature, 2) - Math.max(0, above) / this.climateHeight,
            humidity: this.generator.field(N.humidity, x, z, this.scales.humidity, 2),
            above
        };

    }


    // Gęstość lasu 0-1 (jaka część kratek ma drzewo) w kolumnie
    // o wysokości `height` i klimacie `climate`.

    density(x, z, height, climate, forest = this.forestField(x, z), biome = null) {

        let density =
            this.F.lone +
            (this.F.dense - this.F.lone) * smoothstep(this.F.from, this.F.full, forest);

        density *= this.F.dry + (this.F.wet - this.F.dry) * smoothstep(-0.7, 0.3, climate.humidity);


        // Granica lasu pod gołą skałą.

        // (Teren 346: granica w skali starego terenu - toLegacy.)

        let line = this.generator.rockLine(x, z) - this.F.treeLine;
        let level = height;

        if (!this.legacyHeights) {
            line = this.toLegacy(line + this.F.treeLine - this.seaLevel) - this.F.treeLine;
            level = this.toLegacy(height - this.seaLevel);
        }

        density *= 1 - smoothstep(line - this.F.treeLineFade, line, level);


        // Biom: mnożnik i pojedyncze drzewa (bez drzew - 0).

        if (biome) {

            const def = BIOMES[biome];

            density = !def.density ? 0 : Math.max(def.lone ?? 0, density * def.density);

        }

        return clamp(density, 0, 1);

    }


    // Gatunek drzewa w biomie: udziały gatunków biomu zmienione przez
    // plamy gatunków (w lesie przeważa jeden, dwa). pick - liczba 0-1
    // (losowanie drzewa) albo null: gatunek, który tu przeważa.

    biomeSpecies(x, z, biome, pick = null) {

        const trees = BIOME_TREES[biome];

        if (!trees || trees.length === 0) {
            return null;
        }

        const s = this.scores;

        let total = 0;
        let best = trees[0][0];
        let bestWeight = -1;

        for (const [index, share] of trees) {

            const patch = this.generator.field(this.noise.species, x + index * 1733, z - index * 911, this.F.speciesScale, 1);

            const weight = share * Math.max(0.05, 1 + this.F.patches * patch);

            s[index] = weight;

            total += weight;

            if (weight > bestWeight) {
                bestWeight = weight;
                best = index;
            }

        }

        if (pick === null) {
            return TREE_NAMES[best];
        }

        let left = pick * total;

        for (const [index] of trees) {

            left -= s[index];

            if (left < 0) {
                return TREE_NAMES[index];
            }

        }

        return TREE_NAMES[trees[trees.length - 1][0]];

    }


    // Gatunek z paczki w kratce (gx, gz) albo null. climate - klimat
    // w miejscu drzewa ({ temperature, humidity, above }).

    catalogSpecies(gx, gz, climate, biome = null) {

        for (const definition of WILD_SPECIES) {

            const { chance, temperature, humidity, height, biomes } = definition.climate;

            if (biomes && !biomes.has(biome)) {
                continue;
            }

            if (
                climate.temperature < temperature[0] || climate.temperature > temperature[1] ||
                climate.humidity < humidity[0] || climate.humidity > humidity[1] ||
                climate.above < height[0] || climate.above > height[1]
            ) {
                continue;
            }

            if (random01(this.seed, gx, gz, definition.salt) < chance) {
                return definition.id;
            }

        }

        return null;

    }


    // Las w kolumnie (mapa, opis miejsca, daleki teren):
    // { density, species } - species: gatunek, który tu przeważa.

    forestAt(x, z, sample) {

        const climate = this.climate(x, z, sample.height);

        const biome = this.generator.biomes.classify(x, z, sample);

        const density = this.density(x, z, sample.height, climate, this.forestField(x, z), biome);

        return {
            density,
            species: density > 0 ? this.biomeSpecies(x, z, biome) : null,
            biome
        };

    }

    // --------------------------------------------------------
    // DRZEWA
    // --------------------------------------------------------

    // Drzewo w kratce (gx, gz) siatki albo null:
    // { x, y, z, species, seed, size, shape } - (x, y, z) to podstawa
    // pnia (pierwszy blok nad ziemią).

    treeAt(gx, gz) {

        const key = (gx + 32768) * 65536 + (gz + 32768);

        if (this.cache.has(key)) {
            return this.cache.get(key);
        }

        const tree = this.findTree(gx, gz);

        if (this.cache.size >= CACHE_SIZE) {
            this.cache.clear();
        }

        this.cache.set(key, tree);

        return tree;

    }


    // Distant silhouettes share placement with actual trees without retaining
    // their thousands of voxel cells in every horizon worker.
    descriptorAt(gx, gz) {
        const key = `${gx},${gz}`;
        if (this.descriptorCache.has(key)) return this.descriptorCache.get(key);
        const tree = this.findTree(gx, gz, false);
        if (this.descriptorCache.size >= CACHE_SIZE) this.descriptorCache.clear();
        this.descriptorCache.set(key, tree);
        return tree;
    }

    findTree(gx, gz, withShape = true) {

        const G = this.F.grid;

        const seed = this.seed;

        const x = gx * G + Math.floor(random01(seed, gx, gz, 1) * G);
        const z = gz * G + Math.floor(random01(seed, gx, gz, 2) * G);

        const roll = random01(seed, gx, gz, 3);


        // Najpierw szybko: na łące (mała gęstość z samego pola lasów)
        // nie trzeba liczyć terenu.

        const forest = this.forestField(x, z);

        const upper = this.F.lone + (this.F.dense - this.F.lone) * smoothstep(this.F.from, this.F.full, forest);

        const usual = roll < Math.max(upper, forest > FOREST_FIELD ? FOREST_LONE : OPEN_LONE) * this.F.wet;

        const open = this.openRule(gx, gz, x, z);

        if (!usual && !open) {
            return null;
        }


        const generator = this.generator;

        const sample = generator.compute(x, z, 0, this.sample);

        const height = sample.height;

        if (open) {

            const tree = this.openTree(gx, gz, x, z, sample, open, withShape);

            if (tree || !usual) {
                return tree;
            }

        }

        // Nie w wodzie i nie na samym brzegu rzeki.

        if (sample.ocean || sample.water > height || sample.riverGap < 2 || height + 1 + 6 >= this.top) {
            return null;
        }

        const climate = this.climate(x, z, height);

        // Biom drzewa (miejsce trochę przesunięte - na granicy biomów
        // drzewa się przeplatają).

        const biome = generator.biomes.classify(
            x, z, sample,
            (random01(seed, gx, gz, 6) - 0.5) * 2 * TREE_BIOME_JITTER,
            (random01(seed, gx, gz, 7) - 0.5) * 2 * TREE_BIOME_JITTER
        );

        if (roll >= this.density(x, z, height, climate, forest, biome)) {
            return null;
        }


        // Nachylenie (z czterech sąsiednich kolumn) i rodzaj powierzchni -
        // drzewo tylko na trawie i niezbyt stromo.

        let slope = 0;

        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {

            slope = Math.max(slope, Math.abs(height - generator.compute(x + dx, z + dz, 0, this.neighbor).height));

            if (slope > this.F.maxSlope) {
                return null;
            }

        }

        if (generator.surfaceKind(x, z, sample, slope) !== 'grass') {
            return null;
        }


        let species = this.catalogSpecies(gx, gz, climate, biome) ?? this.biomeSpecies(x, z, biome, random01(seed, gx, gz, 10));

        // Olbrzymy (sekwoja, eukaliptus) tylko w co n-tej kratce - inaczej
        // grube pnie i szerokie korony wchodziłyby jedne w drugie. W
        // pozostałych kratkach rośnie podszyt gatunku (under) albo nic.

        // 1.8.0: podszyt też może mieć swój odstęp (figowce pod puchowcami)
        // i przesunięcie siatki (offset), żeby nie stał w kratkach olbrzyma.

        for (let step = 0; species && step < 3; step++) {

            const shape = TREE_SPECIES[species]?.shape;

            const spacing = shape?.spacing;

            if (!spacing) {
                break;
            }

            const offset = shape.offset ?? 0;

            if (!((((gx - offset) % spacing) + spacing) % spacing || (((gz - offset) % spacing) + spacing) % spacing)) {
                break;
            }

            species = shape.under ?? null;

        }

        if (!species) {
            return null;
        }

        const treeSeed = hash01(seed, gx, gz, 4);

        let size = 0.15 + 0.85 * random01(seed, gx, gz, 5);

        // Bardzo wysokie gatunki (0.83.0) pod limitem świata są niższe,
        // zamiast znikać: rozmiar przycięty tak, żeby czubek się zmieścił.

        const tall = TREE_SPECIES[species].shape;

        if (tall?.spacing && Object.hasOwn(SPECIES_SHAPE_LIMITS, tall.kind)) {

            const room = this.top - 3 - (height + 1) - tall.height[0];

            size = Math.min(size, Math.max(0, room / (tall.height[1] - tall.height[0])));

        }

        // Only trees near the world ceiling need their exact shape to retain
        // the original placement rejection. Everywhere else the known bound
        // proves that a descriptor and a real tree make the same decision.
        const shape = withShape || height + 1 + treeShapeLimits(species).maxHeight >= this.top
            ? buildTree(species, treeSeed, size, this.generator.naturalTrees === true) : null;

        if (shape && height + 1 + shape.top >= this.top) {
            return null;
        }

        const tree = { x, y: height + 1, z, species, seed: treeSeed, size, shape: withShape ? shape : null };
        if (this.generator.naturalTrees === true) tree.naturalTrees = true;
        return tree;

    }


    // Reguła "open" (OPEN_RULES), która może dać drzewo w kratce (gx, gz),
    // albo null. Tylko losowanie i klimat bez wysokości - teren liczymy
    // dopiero dla nielicznych kratek, które tu przejdą.

    openRule(gx, gz, x, z) {

        let temperature = null;
        let humidity = 0;

        for (const rule of OPEN_RULES) {

            if (random01(this.seed, gx, gz, rule.salt) >= rule.chance) {
                continue;
            }

            if (temperature === null) {

                const N = this.generator.noise;

                temperature = this.generator.field(N.temperature, x, z, this.scales.temperature, 2);
                humidity = this.generator.field(N.humidity, x, z, this.scales.humidity, 2);

            }

            // Wysokość tylko ochładza - poniżej dolnej granicy na pewno nic.

            if (temperature >= rule.temperature[0] && humidity >= rule.humidity[0] && humidity <= rule.humidity[1]) {
                return rule;
            }

        }

        return null;

    }


    // Drzewo z reguły "open" w kratce (gx, gz) albo null: sprawdza
    // powierzchnię (piasek, skała, płytka stojąca woda albo trawa w biomie
    // gatunku), nachylenie i pełny klimat.

    openTree(gx, gz, x, z, sample, rule, withShape) {

        const generator = this.generator;

        const seed = this.seed;

        const height = sample.height;

        if (height + 1 + 6 >= this.top) {
            return null;
        }

        const water = sample.water > height;

        // W strefie przyboju otwartego morza nie utrzyma się las
        // namorzynowy. Pozostaw mu osłonięte ujścia i dawne jeziora.
        // Palmy na piasku rosną dopiero w kępach ponad mokrą plażą.
        if (generator.coast) {
            if (sample.ocean && (sample.riverGap > 18 || sample.coastRock > 0.25)) return null;
            if (sample.coast === 'beach' && sample.coastDistance < 19 + 12 * (1 - sample.duneZone)) return null;
        }
        if (rule.surface === 'water') {

            // Tylko płytka, stojąca woda (morze i jeziora), nie rzeki.

            if (!water || sample.water - height > rule.depth || !(sample.ocean || sample.lake) || sample.riverGap < 2) {
                return null;
            }

        }
        else if (water || sample.riverGap < 2) {
            return null;
        }

        const climate = this.climate(x, z, height);

        if (
            climate.temperature < rule.temperature[0] || climate.temperature > rule.temperature[1] ||
            climate.humidity < rule.humidity[0] || climate.humidity > rule.humidity[1] ||
            climate.above < rule.height[0] || climate.above > rule.height[1]
        ) {
            return null;
        }

        let slope = 0;

        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {

            slope = Math.max(slope, Math.abs(height - generator.compute(x + dx, z + dz, 0, this.neighbor).height));

            if (slope > this.F.maxSlope) {
                return null;
            }

        }

        if (rule.surface !== 'water' && generator.surfaceKind(x, z, sample, slope) !== rule.surface) {
            return null;
        }

        if (rule.biome && generator.biomes.classify(x, z, sample) !== rule.biome) {
            return null;
        }

        const treeSeed = hash01(seed, gx, gz, 4);

        const size = 0.15 + 0.85 * random01(seed, gx, gz, 5);

        const shape = withShape ? buildTree(rule.id, treeSeed, size, this.generator.naturalTrees === true) : null;

        // wade - pień i korzenie stoją w wodzie (placeTree).

        const tree = { x, y: height + 1, z, species: rule.id, seed: treeSeed, size, shape, wade: rule.surface === 'water' };
        if (this.generator.naturalTrees === true) tree.naturalTrees = true;
        return tree;

    }


    // Wszystkie drzewa, których bloki mogą wejść do prostokąta
    // [x0, x1] x [z0, z1] (callback(tree) dla każdego, zawsze w tej
    // samej kolejności).

    forEachTree(x0, z0, x1, z1, callback) {

        const G = this.F.grid;

        const R = TREE_REACH;

        for (let gz = Math.floor((z0 - R) / G); gz <= Math.floor((z1 + R) / G); gz++) {

            for (let gx = Math.floor((x0 - R) / G); gx <= Math.floor((x1 + R) / G); gx++) {

                const tree = this.treeAt(gx, gz);

                if (!tree) {
                    continue;
                }

                const reach = treeShapeLimits(tree.species).reach;
                if (tree.x + reach < x0 || tree.x - reach > x1 || tree.z + reach < z0 || tree.z - reach > z1) {
                    continue;
                }

                callback(tree);

            }

        }

    }


    // Wstawia do świeżo wygenerowanego chunka jego kawałki wszystkich
    // drzew dookoła.

    placeTrees(chunk) {

        const baseX = chunk.cx * CHUNK_SIZE;
        const baseZ = chunk.cz * CHUNK_SIZE;

        this.forEachTree(baseX, baseZ, baseX + CHUNK_SIZE - 1, baseZ + CHUNK_SIZE - 1, (tree) => {
            placeTree(chunk, baseX, baseZ, tree, (type) => this.idOf(type));
        });

        // Powalone pnie - po drzewach (nie wchodzą w stojące pnie).

        this.fallen.place(chunk, (type) => this.idOf(type));

    }

}

// ------------------------------------------------------------
// Wstawianie drzewa do chunka (tylko bloki w tym chunku).
//
// Zasady (takie same w każdym chunku, więc kawałki do siebie pasują):
//   - pień wchodzi w powietrze, rośliny, liście (także innego drzewa)
//     i opadłe liście; terenu (ziemi, skały) nie przebija,
//   - liście tylko w powietrze i rośliny,
//   - pień przy ziemi schodzi w dół do gruntu (stok, nabiegi),
//   - opadłe liście kładą się na trawie (najbliższej ziemi pod tym
//     miejscem, do 4 bloków niżej albo 2 wyżej niż podstawa pnia).
// ------------------------------------------------------------

export function canReplace(id, log) {

    return !isLiquidId(id) && (
        id === AIR_ID ||
        isPlantId(id) ||
        isReplaceableId(id) ||
        getAttach(id) !== 0 ||
        (log && isLeavesId(id))
    );

}


// Generacja omija World.setBlock. Zachowujemy więc tę samą zasadę:
// liść/gałąź nad taflą usuwa zakrytą roślinę, ale zostawia jej wodę.
// Dotyczy też wysokich roślin lądowych potrzebujących miejsca nad sobą.
function setTreeBlock(chunk, lx, y, lz, id) {

    chunk.setId(lx, y, lz, id);
    if (y < 1) return;
    const below = chunk.getId(lx, y - 1, lz);
    if (isPlantId(below) && !canPlantStay(below, chunk.getId(lx, y - 2, lz), id)) {
        chunk.setId(lx, y - 1, lz, getLiquidKindId(below));
    }

}


export function placeTree(chunk, baseX, baseZ, tree, idOf) {

    const { shape } = tree;

    const S = CHUNK_SIZE;

    // Drzewo stojące w wodzie (namorzyn): pień i korzenie wypierają wodę.

    const wade = tree.wade === true;

    const wadeLog = wade ? idOf(`${tree.species}_log`) : AIR_ID;
    const wadeRoots = wade ? idOf(`${tree.species}_roots`) : AIR_ID;


    for (const [dx, dy, dz, type] of shape.blocks) {

        const lx = tree.x + dx - baseX;
        const lz = tree.z + dz - baseZ;

        if (lx < 0 || lx >= S || lz < 0 || lz >= S) {
            continue;
        }

        const y = tree.y + dy;

        if (y < 0 || y >= CHUNK_HEIGHT) {
            continue;
        }

        const id = idOf(type);

        const old = chunk.getId(lx, y, lz);

        if (wade && isLiquidId(old)) {

            // W wodzie zostaje tylko drewno: pień i korzenie podporowe
            // (jako pień - ażurowy blok zostawiłby w wodzie dziurę).

            if (!isLeavesId(id)) {
                chunk.setId(lx, y, lz, id);
            }
            else if (id === wadeRoots) {
                chunk.setId(lx, y, lz, wadeLog);
            }

            continue;

        }

        if (canReplace(old, !isLeavesId(id))) {
            setTreeBlock(chunk, lx, y, lz, id);
        }

    }


    // Pień schodzi do gruntu.

    for (const [dx, dz, type] of shape.roots) {

        const lx = tree.x + dx - baseX;
        const lz = tree.z + dz - baseZ;

        if (lx < 0 || lx >= S || lz < 0 || lz >= S) {
            continue;
        }

        const log = idOf(type);

        const base = chunk.getId(lx, tree.y, lz);

        if (base !== log && !(wade && base === wadeLog)) {
            continue;
        }

        for (let y = tree.y - 1, depth = 0; y >= 0 && depth < 4; y--, depth++) {

            const below = chunk.getId(lx, y, lz);

            if (wade && isLiquidId(below)) {
                chunk.setId(lx, y, lz, isLeavesId(log) ? wadeLog : log);
                continue;
            }

            if (!canReplace(below, true)) {
                break;
            }

            setTreeBlock(chunk, lx, y, lz, log);

        }

    }


    // Opadłe liście.

    const litter = shape.litter.length > 0 ? idOf(`${tree.species}_leaf_litter`) : AIR_ID;

    for (const [dx, dz] of shape.litter) {

        const lx = tree.x + dx - baseX;
        const lz = tree.z + dz - baseZ;

        if (lx < 0 || lx >= S || lz < 0 || lz >= S) {
            continue;
        }

        for (let y = tree.y + 2; y >= Math.max(1, tree.y - 4); y--) {

            const below = chunk.getId(lx, y - 1, lz);

            if (isLiquidId(below)) break;

            if (below === AIR_ID || isPlantId(below) || isLeavesId(below)) {
                continue;
            }

            const here = chunk.getId(lx, y, lz);

            if (isSoilId(below) && !isLiquidId(here) && (here === AIR_ID || isReplaceableId(here) || isPlantId(here))) {
                setTreeBlock(chunk, lx, y, lz, litter);
            }

            break;

        }

    }

}
