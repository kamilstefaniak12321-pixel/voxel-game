// ------------------------------------------------------------
// BIOMY 3 RAZY WIĘKSZE (1.47.0, etap 3 projektu "Teren 346" -
// docs/teren-346.md)
//
// - liczby profilu terenu 346: klimat, lasy, rodzaje lasu, mokradła
//   i poszarpanie granic w trzy razy większej skali; kontynenty, rzeki,
//   rośliny i progi biomów bez zmian; stary teren bez zmian,
// - pola naprawdę zmieniają się wolniej, a lasy są rozleglejsze niż
//   w dawnym terenie (liczone na prawdziwym generatorze),
// - nowe światy mają profil górski z szerokimi rzekami, wcześniejsze pozostają
//   dostępne przy tworzeniu świata w trybie programisty,
// - start nowego świata w umiarkowanym klimacie,
// - /biom znajdz szuka trzy razy dalej (krok rośnie z odległością),
//   /biom rozmiar, /teren profil, mapa w skali 128,
// - osiągnięcie Puszcza.
//
// Stary teren blok w blok: tools/sprawdz_swiat_346.mjs.
// Uruchomienie: node tools/sprawdz_biomy_x3.mjs
// ------------------------------------------------------------

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/rendering/TextureAtlas.js')) {
            return { format: 'module', shortCircuit: true, source: `
                import { Color } from 'three';
                export const blockAtlasTexture = null, atlasAverageTexture = null, atlasImage = null;
                export const atlasReady = Promise.resolve({ tileSize: 16, mipmaps: false }), atlasAveragesReady = Promise.resolve();
                export const getTileColors = () => [], getAtlasAverage = () => new Color(.4, .5, .6), getTileMask = () => null, loadPackImage = async () => null;
                export const getAtlasUV = () => ({ uMin: 0, uMax: 1, vMin: 0, vMax: 1 });
                export const ATLAS_COLUMNS = 16, ATLAS_ROWS = 16, ATLAS_TILES = { water: { x: 0, y: 0 } }, ATLAS_TILE_SIZE = 16, atlasTileSize = 16, atlasUploadedAt = 0, ATLAS_UV_INSET = 0, PLANT_ATLAS_ROW = 0;` };
        }
        return next(url, url.endsWith('.js') && /\/(src|assets|lib)\//.test(url) ? { ...context, format: 'module' } : context);
    }
});
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

const { DEFAULT_TERRAIN } = await import('../src/config.js');
const { TERRAIN_TYPES, createGenerator, terrainName } = await import('../src/world/terrain/generators.js');
const { TERRAIN_SHAPES } = await import('../src/world/terrain/shapes.js');
const LEGACY = await import('../src/world/terrain/TerrainShape.js');
const { BIOMES, LAND_BIOMES } = await import('../src/world/terrain/Biomes.js');
const { createWorldInfo } = await import('../src/storage/WorldStorage.js');
const { TEXTS } = await import('../src/ui/texts.js');
const { MAP_SCALES } = await import('../src/ui/TerrainMap.js');
const { ACHIEVEMENTS, FOREST_BIOMES, DEEP_FOREST, forestWalk } = await import('../src/achievements/list.js');
const { TERRAIN_COMMANDS, findBiome, biomeExtent } = await import('../src/commands/terrainCommands.js');

let checks = 0;
const check = (condition, message) => { assert.ok(condition, message); checks++; };
const equal = (actual, expected, message) => { assert.deepEqual(actual, expected, message); checks++; };

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const SEED = 4242;


// --- Liczby profilu -------------------------------------------------

const legacy = TERRAIN_SHAPES.legacy;
const tall = TERRAIN_SHAPES.tall;

equal([tall.SCALES.temperature, tall.SCALES.humidity], [3 * LEGACY.SCALES.temperature, 3 * LEGACY.SCALES.humidity], 'Klimat: trzy razy większa skala');
equal(tall.FORESTS.scale, 3 * LEGACY.FORESTS.scale, 'Plamy lasów i łąk: trzy razy większe');
equal([tall.BIOME_SHAPE.forestScale, tall.BIOME_SHAPE.wetlandScale], [3 * LEGACY.BIOME_SHAPE.forestScale, 3 * LEGACY.BIOME_SHAPE.wetlandScale],
    'Plamy rodzajów lasu i mokradeł: trzy razy większe');
equal([tall.BIOME_SHAPE.edge, tall.BIOME_SHAPE.edgeScale, tall.BIOME_SHAPE.edgeOctaves], [3 * LEGACY.BIOME_SHAPE.edge, 3 * LEGACY.BIOME_SHAPE.edgeScale, 3],
    'Poszarpanie granic: trzy razy dalej i większymi falami, z trzecią oktawą na drobne strzępy');
equal(tall.BIOME_SHAPE.mugoScale, 2 * LEGACY.BIOME_SHAPE.mugoScale, 'Plamy kosodrzewiny: dwa razy większe');
check(tall.SCALES.relief > LEGACY.SCALES.relief && tall.SCALES.erosion > LEGACY.SCALES.erosion, 'Pasma gór i równiny rozleglejsze');
equal([tall.SCALES.continent, tall.SCALES.basins, tall.SCALES.plateaus, tall.SCALES.hills, tall.SCALES.warp],
    [LEGACY.SCALES.continent, LEGACY.SCALES.basins, LEGACY.SCALES.plateaus, LEGACY.SCALES.hills, LEGACY.SCALES.warp],
    'Kontynenty, kotliny, płaskowyże i wzgórza - bez zmian');
check(tall.RIVERS === LEGACY.RIVERS && tall.PLANTS === LEGACY.PLANTS && tall.DUNES === LEGACY.DUNES, 'Rzeki, rośliny i wydmy - te same liczby');
equal([tall.FORESTS.speciesScale, tall.FORESTS.grid, tall.FORESTS.from, tall.FORESTS.full],
    [LEGACY.FORESTS.speciesScale, LEGACY.FORESTS.grid, LEGACY.FORESTS.from, LEGACY.FORESTS.full], 'Gatunki w lesie i gęstość lasu - bez zmian');

// Progi biomów (gdzie który biom, ile lasu) zostają - zmienia się tylko
// wielkość plam.
{
    const changed = Object.keys(LEGACY.BIOME_SHAPE).filter((key) => JSON.stringify(tall.BIOME_SHAPE[key]) !== JSON.stringify(LEGACY.BIOME_SHAPE[key]));
    equal(changed.sort(), ['edge', 'edgeOctaves', 'edgeScale', 'forestScale', 'mugoScale', 'wetlandScale'], 'W BIOME_SHAPE zmieniają się tylko skale');
}

equal([tall.BIOME_SIZE, legacy.BIOME_SIZE], [3, 1], 'Wielkość biomów: 3 w terenie 346, 1 w dawnym');
equal([legacy.BIOME_SHAPE.edgeOctaves, legacy.SPAWN_TEMPERATURE, legacy.SCALES.temperature, legacy.FORESTS.scale], [2, null, 3200, 190],
    'Dawny teren: liczby jak były');
check(Array.isArray(tall.SPAWN_TEMPERATURE) && tall.SPAWN_TEMPERATURE[0] < 0 && tall.SPAWN_TEMPERATURE[1] > 0 && tall.SPAWN_TEMPERATURE[1] <= 0.2,
    'Teren 346: start w umiarkowanym klimacie (poniżej progu półpustyni)');


// --- Pola zmieniają się wolniej --------------------------------------

const generator = createGenerator('realistic-346', SEED);
const old = createGenerator('realistic', SEED);

// Średnia różnica pola między punktami odległymi o `distance` bloków.
function change(field, distance) {
    let sum = 0, count = 0;
    for (let x = -20000; x <= 20000; x += 1000) {
        for (let z = -20000; z <= 20000; z += 1000) {
            sum += Math.abs(field(x + distance, z) - field(x, z)) + Math.abs(field(x, z + distance) - field(x, z));
            count += 2;
        }
    }
    return sum / count;
}

{
    const warm = change((x, z) => generator.temperatureAt(x, z), 1500);
    const warmOld = change((x, z) => old.temperatureAt(x, z), 1500);
    check(warm < 0.5 * warmOld, `Ciepło klimatu 1500 bloków dalej zmienia się ponad dwa razy mniej (${warm.toFixed(3)} / ${warmOld.toFixed(3)})`);

    const humid = change((x, z) => generator.humidityAt(x, z), 900);
    const humidOld = change((x, z) => old.humidityAt(x, z), 900);
    check(humid < 0.5 * humidOld, `Wilgotność 900 bloków dalej zmienia się ponad dwa razy mniej (${humid.toFixed(3)} / ${humidOld.toFixed(3)})`);

    const forest = change((x, z) => generator.forests.forestField(x, z), 90);
    const forestOld = change((x, z) => old.forests.forestField(x, z), 90);
    check(forest < 0.5 * forestOld, `Pole lasów 90 bloków dalej zmienia się ponad dwa razy mniej (${forest.toFixed(3)} / ${forestOld.toFixed(3)})`);

    // To samo pole w trzy razy większej skali: 270 bloków w terenie 346
    // to tyle, co 90 w dawnym.
    const same = change((x, z) => generator.forests.forestField(x, z), 270);
    check(Math.abs(same - forestOld) < 0.25 * forestOld, `Pole lasów: 270 bloków w terenie 346 jak 90 w dawnym (${same.toFixed(3)} / ${forestOld.toFixed(3)})`);
}


// --- Lasy są rozleglejsze ---------------------------------------------

// Odcinki lasu (dowolnego rodzaju) wzdłuż prostych wschód-zachód: jaka
// część długości lasu leży w odcinkach co najmniej `min` bloków. Rzeka
// i jezioro w lesie nie przerywają odcinka.
function forestRuns(terrain, min) {
    const sample = {};
    let inLong = 0, total = 0, land = 0, forest = 0;
    const biomes = new Set();
    for (let z = -3000; z <= 3000; z += 120) {
        let run = 0;
        const end = () => { total += run; if (run >= min) inLong += run; run = 0; };
        for (let x = -3000; x <= 3000; x += 8) {
            const key = terrain.biomes.classify(x, z, terrain.compute(x, z, 0, sample));
            biomes.add(key);
            if (key !== 'sea') land++;
            if (FOREST_BIOMES.has(key)) { run += 8; forest++; }
            else if ((key === 'river' || key === 'lake') && run > 0) run += 8;
            else end();
        }
        end();
    }
    return { share: inLong / total, forest: forest / land, biomes };
}

{
    const now = forestRuns(generator, DEEP_FOREST);
    const before = forestRuns(old, DEEP_FOREST);
    check(now.share > 0.3 && before.share < 0.15,
        `Lasy na ${DEEP_FOREST} bloków i więcej: ${(100 * now.share).toFixed(0)}% długości lasów w terenie 346, ${(100 * before.share).toFixed(0)}% w dawnym`);
    check(now.forest > 0.2 && now.forest < 0.5, `Lasu jest dalej podobnie dużo (${(100 * now.forest).toFixed(0)}% lądu; w dawnym ${(100 * before.forest).toFixed(0)}%)`);
    for (const key of ['meadow', 'deciduous', 'spruce', 'beech', 'wetland', 'beach', 'rocky', 'snowy', 'alpine', 'lake', 'river']) {
        check(now.biomes.has(key), `W promieniu 3 km od środka świata jest biom: ${BIOMES[key].name}`);
    }
}

// Rzadkie biomy (inny klimat) są dalej, ale są: w zasięgu szukania.
{
    for (const key of ['desert', 'savanna', 'rainforest', 'sequoia_forest', 'eucalyptus_forest', 'olive_grove', 'mangrove', 'mugo_scrub']) {
        const found = findBiome(generator, 0, 0, key, 8000 * tall.BIOME_SIZE);
        check(found && generator.biomes.classify(found.x, found.z, generator.compute(found.x, found.z, 0, {})) === key,
            `Jest biom ${BIOMES[key].name} w zasięgu szukania`);
    }
}


// --- Typ terenu nowych światów ---------------------------------------

equal(DEFAULT_TERRAIN, 'realistic-coast', 'Nowy świat z rozległymi plażami i klifami');
check(TERRAIN_TYPES['realistic-shores'].developer === true && !TERRAIN_TYPES['realistic-shores'].hidden, 'Teren 1.59 w trybie programisty');
check(TERRAIN_TYPES['realistic-rivers'].developer === true && !TERRAIN_TYPES['realistic-rivers'].hidden, 'Teren 1.57 w trybie programisty');
equal(createWorldInfo('Nowy', 1).terrain, DEFAULT_TERRAIN, 'Dane nowego świata z naturalnymi wybrzeżami');
check(TERRAIN_TYPES['realistic-alpine'].developer === true && !TERRAIN_TYPES['realistic-alpine'].hidden, 'Teren 1.56 w trybie programisty');
check(TERRAIN_TYPES['realistic-346'].developer === true && !TERRAIN_TYPES['realistic-346'].hidden, 'Teren 346 w trybie programisty');
check(TERRAIN_TYPES.realistic.developer === true && !TERRAIN_TYPES.realistic.hidden, 'Dawny realistyczny: nowy świat tylko w trybie programisty');
equal(Object.keys(TERRAIN_TYPES).filter((type) => !TERRAIN_TYPES[type].hidden && !TERRAIN_TYPES[type].developer), ['realistic-coast', 'classic'],
    'Tereny przy tworzeniu świata (przygoda, kreatywny)');
equal([terrainName(DEFAULT_TERRAIN), terrainName('realistic-shores'), terrainName('realistic-alpine'), terrainName('realistic-346'), terrainName('realistic')],
    ['Realistyczny', 'Realistyczny (1.59)', 'Realistyczny (1.56)', 'Realistyczny (346)', 'Realistyczny (dawny)'], 'Nazwy terenów');
check(createGenerator('realistic', SEED).shapeName === 'legacy' && createGenerator('realistic-346', SEED).shapeName === 'tall', 'Numery terenów znaczą to samo co dotąd');
check(['rzeki', 'plaż', 'klif', 'rafy koralowe', 'wodorostów', 'rowy oceaniczne'].every(
    word => TEXTS.terrainNotes[DEFAULT_TERRAIN]?.includes(word)) &&
    TEXTS.terrainNotes['realistic-shores'].includes('rzeki') && TEXTS.terrainNotes['realistic-alpine'].includes('górskie') &&
    TEXTS.terrainNotes['realistic-346'].includes('346') &&
    !/prób/i.test(TEXTS.terrainNotes['realistic-346']) && TEXTS.terrainNotes.realistic.includes('Dawny'),
    'Opisy terenów w menu');
check(read('src/ui/Menu.js').includes('terrainTypes().includes(DEFAULT_TERRAIN) ? DEFAULT_TERRAIN : terrainTypes()[0]'), 'Menu zaczyna od domyślnego terenu');
check(read('src/menu/menuScene.js').includes("terrain: 'realistic'"), 'Tło menu zostaje na dawnym terenie (ustawione widoki)');


// --- Start nowego świata ------------------------------------------------

{
    // Dawny teren: miejsca startu jak przed zmianą (spisane z 1.46.0).
    const spawns = { 3: [-5, 23], 99: [85, -85], 12345: [34, 90], 555: [-22, 10] };
    for (const [seed, [x, z]] of Object.entries(spawns)) {
        const spawn = createGenerator('realistic', Number(seed)).findSpawn(0, 0);
        equal([spawn.x, spawn.z], [x, z], `Dawny teren, seed ${seed}: start tam, gdzie był`);
    }

    // Teren 346: zawsze w umiarkowanym klimacie; seed 555 ma na środku
    // świata za ciepło (0,23) - start przesuwa się do chłodniejszych stron.
    const [cold, warm] = tall.SPAWN_TEMPERATURE;
    for (const seed of [1, 2, 3, 555, 777, 12345]) {
        const terrain = createGenerator('realistic-346', seed);
        const spawn = terrain.findSpawn(0, 0);
        const warmth = terrain.temperatureAt(spawn.x, spawn.z);
        check(warmth >= cold && warmth <= warm, `Teren 346, seed ${seed}: start w umiarkowanym klimacie (${warmth.toFixed(2)})`);
        const sample = terrain.compute(spawn.x, spawn.z);
        check(!sample.ocean && sample.water <= 0 && sample.height > terrain.seaLevel, `Teren 346, seed ${seed}: start na suchym lądzie`);
    }
    const hot = createGenerator('realistic-346', 555);
    check(hot.temperatureAt(0, 0) > warm && Math.hypot(hot.findSpawn(0, 0).x, hot.findSpawn(0, 0).z) > 100, 'Seed 555: start odsunięty od za ciepłego środka świata');

    // Gdy umiarkowanego klimatu nie ma w zasięgu - gdziekolwiek, jak dawniej.
    const nowhere = createGenerator('realistic-346', 1);
    nowhere.temperatureAt = () => 0.9;
    const anywhere = nowhere.findSpawn(0, 0);
    check(Number.isFinite(anywhere.x) && nowhere.compute(anywhere.x, anywhere.z).height > nowhere.seaLevel, 'Bez umiarkowanego klimatu w zasięgu: start na zwykłym suchym lądzie');
}


// --- Komendy ------------------------------------------------------------

{
    const biom = TERRAIN_COMMANDS.find((c) => c.name === 'biom');
    const teren = TERRAIN_COMMANDS.find((c) => c.name === 'teren');
    const mapa = TERRAIN_COMMANDS.find((c) => c.name === 'mapa');

    const context = (terrain, id, x = 0, z = 0) => ({
        world: { generator: terrain, terrain: id, ensureColumnLoaded() {}, getSurfaceY: (px, pz) => terrain.getHeight(px, pz) + 1 },
        player: { pos: { x, y: 120, z, set(px, py, pz) { this.x = px; this.y = py; this.z = pz; } }, vel: { set() {} }, updateCamera() {} },
        game: {}
    });

    // Szukanie biomu: trzy razy dalej w terenie 346.
    assert.throws(() => biom.run(['znajdz', 'pustynia', '24001'], context(generator, 'realistic-346')), /od 16 do 24000/);
    assert.throws(() => biom.run(['znajdz', 'pustynia', '8001'], context(old, 'realistic')), /od 16 do 8000/);
    checks += 2;

    // Bez podanego promienia: 9000 bloków w terenie 346, 3000 w dawnym
    // (świat z samą łąką - szukanie kończy się na promieniu).
    {
        const plain = (shape) => ({ shape, biomes: { classify: () => 'meadow' }, compute: () => ({}) });
        assert.throws(() => biom.run(['znajdz', 'pustynia'], context(plain(tall), 'realistic-346')), /w promieniu 9000 bloków/);
        assert.throws(() => biom.run(['znajdz', 'pustynia'], context(plain(legacy), 'realistic')), /w promieniu 3000 bloków/);
        checks += 2;
    }

    const far = context(generator, 'realistic-346');
    check(biom.run(['znajdz', 'pustynia', '24000'], far).startsWith('Najbliżej: Półpustynia'), '/biom znajdz z promieniem do 24000 bloków');
    const moved = biom.run(['znajdz', 'pustynia', '24000', 'tp'], far);
    check(moved.startsWith('Przeniesiono: Półpustynia') && generator.biomeAt(Math.floor(far.player.pos.x), Math.floor(far.player.pos.z)) === 'desert',
        '/biom znajdz ... tp przenosi do znalezionego biomu');

    // Krok szukania rośnie z odległością: blisko dokładnie, daleko szybko.
    {
        let calls = 0;
        const counted = { biomes: { classify: () => { calls++; return 'meadow'; } }, compute: () => ({}) };
        equal(findBiome(counted, 0, 0, 'desert', 24000), null, 'Szukanie bez wyniku zwraca null');
        check(calls > 20000 && calls < 400000, `Szukanie do 24 km: ${calls} próbek (co 16 bloków byłoby ok. 7 milionów)`);
        calls = 0;
        findBiome(counted, 0, 0, 'desert', 1600);
        const exact = Math.round(Math.PI * 1600 * 1600 / 256);
        check(Math.abs(calls - exact) < 0.1 * exact, `Do 1600 bloków szukanie co 16 bloków, jak dawniej (${calls} próbek)`);
    }

    // Rozmiar biomu wokół gracza.
    {
        const spot = findBiome(generator, 0, 0, 'deciduous', 3000);
        const extent = biomeExtent(generator, spot.x, spot.z);
        equal(extent.biome, 'deciduous', 'Rozmiar biomu: biom w miejscu gracza');
        check(extent.reach.length === 8 && extent.reach.every((d) => d >= 0 && d % 4 === 0 && d <= extent.limit), 'Rozmiar biomu: zasięg w ośmiu kierunkach');
        check(extent.reach.filter((d) => d >= 8).length >= 6, `Miejsce znalezione przez /biom znajdz leży w głębi biomu (${extent.reach.join(', ')})`);
        // Na końcu zasięgu biom się kończy (dalej, po przerwie, jest inny).
        const east = extent.reach[0];
        if (east < extent.limit) {
            check([4, 8, 12, 16].every((d) => generator.biomeAt(spot.x + east + d, spot.z) !== 'deciduous'), 'Rozmiar biomu: za granicą na wschód jest już inny biom');
        }
        const text = biom.run(['rozmiar'], context(generator, 'realistic-346', spot.x, spot.z));
        check(text.startsWith('Biom: Las liściasty') && /Ze wschodu na zachód (ok\.|ponad) \d+ bloków, z północy na południe (ok\.|ponad) \d+\./.test(text) &&
            /Do granicy najbliżej \d+ bloków na /.test(text), `/biom rozmiar: ${text}`);
        check(biom.complete(['']).includes('rozmiar') && biom.usage.includes('/biom rozmiar'), 'Podpowiedzi i opis /biom');
    }

    // Profil terenu mówi, jak duże są biomy.
    const profile = teren.run(['profil'], context(generator, 'realistic-346'));
    check(profile.includes('Teren: Realistyczny (346) |') && profile.includes('plamach ok. 600 bloków') && profile.includes('co ok. 10 km') && profile.includes('3 razy większe'),
        `/teren profil w terenie 346: ${profile.split('\n').at(-1)}`);
    const oldProfile = teren.run(['profil'], context(old, 'realistic'));
    check(oldProfile.includes('Teren: Realistyczny (dawny) |') && oldProfile.includes('plamach ok. 200 bloków') && oldProfile.includes('co ok. 3 km') && !oldProfile.includes('razy większe'),
        '/teren profil w dawnym terenie');

    // Mapa: skala 128 (ok. 24 km) - widać strefy klimatu.
    check(MAP_SCALES.includes(128) && mapa.usage.includes('128') && mapa.complete(['']).includes('128'), 'Mapa w skali 128 bloków na punkt');
    {
        let opened = null;
        const map = { layer: 'biomy', scale: 8, isOpen: false, open: (...args) => { opened = args; }, close() {} };
        const text = mapa.run(['128'], { game: { world: { generator } }, player: { pos: { x: 0, z: 0 }, yaw: 0 }, map });
        check(opened[4] === 128 && text.includes('1 punkt = 128 bl.'), '/mapa 128 otwiera mapę w skali 128');
        const info = generator.describe(640, -1280, null, 128);
        check(Number.isFinite(info.height) && typeof info.biome === 'string', 'Opis miejsca dla mapy w skali 128');
    }
}


// --- Osiągnięcie Puszcza -----------------------------------------------

{
    const puszcza = ACHIEVEMENTS.find((a) => a.id === 'deep_forest');
    check(puszcza && puszcza.title === 'Puszcza' && puszcza.task.includes(String(DEEP_FOREST)), 'Osiągnięcie Puszcza');
    equal(ACHIEVEMENTS.filter((a) => a.title === 'Puszcza').length, 1, 'Tytuł Puszcza jest jeden');
    check([...FOREST_BIOMES].every((key) => LAND_BIOMES.includes(key)) && !FOREST_BIOMES.has('meadow') && !FOREST_BIOMES.has('alpine') && !FOREST_BIOMES.has('olive_grove'),
        'Biomy leśne: same lasy');

    // Świat: las dla x od 0 do 1000, rzeka w pasie 200-208, łąka dla x < 0.
    const biomeAt = (x) => x < 0 ? 'meadow' : x >= 200 && x < 208 ? 'river' : x <= 1000 ? 'deciduous' : 'sea';
    const game = { world: { generator: { biomeAt: () => 'x' }, biomeAt }, player: { pos: { x: -20, y: 80, z: 0 }, flying: false } };
    const walk = (x, z = 0) => { game.player.pos.x = x; game.player.pos.z = z; game.achievementBiome = null; return puszcza.check(game); };

    check(!walk(-20) && game.achievementForest == null, 'Na łące: bez liczenia');
    check(!walk(4) && game.achievementForest.x === 4, 'Wejście do lasu zapamiętane');
    check(!walk(199) && !walk(200) && !walk(204) && game.achievementForest.x === 4 && game.achievementForest.water.x === 200, 'Rzeka w lesie nie przerywa - pamięta, gdzie gracz wszedł do wody');
    // Droga w wodzie się nie liczy (1.51.2): 8 bloków rzeki trzeba dołożyć.
    check(!walk(207) && !walk(208) && game.achievementForest.x === 12 && !game.achievementForest.water, 'Po wyjściu z rzeki początek przesuwa się o jej szerokość');
    check(!walk(4 + DEEP_FOREST) && !walk(12 + DEEP_FOREST - 1), 'Tuż przed celem - jeszcze nie (rzeka się nie liczy)');
    check(walk(12 + DEEP_FOREST), `${DEEP_FOREST} bloków w głąb lasu - Puszcza`);
    {
        // Długie jezioro: 410 bloków wody między dwoma brzegami lasu nie zalicza.
        const lakeAt = (x) => x < 0 ? 'meadow' : x >= 1 && x < 411 ? 'lake' : 'deciduous';
        const lake = { world: { generator: { biomeAt: () => 'x' }, biomeAt: lakeAt }, player: { pos: { x: 0, y: 80, z: 0 }, flying: false } };
        let done = false;
        for (let x = 0; x <= 412; x++) { lake.player.pos.x = x; lake.achievementBiome = null; done ||= puszcza.check(lake) === true; }
        check(!done && lake.achievementForest.x > 400, 'Przepłynięcie jeziora nie zalicza Puszczy');
    }
    check(!walk(-5) && game.achievementForest === null, 'Wyjście na łąkę zeruje');
    check(!walk(10) && !walk(10, 399) && walk(10, DEEP_FOREST + 1), 'Liczy się odległość w linii prostej, w każdą stronę');
    walk(-5);
    walk(10);
    game.player.flying = true;
    check(!walk(600) && game.achievementForest === null, 'W locie się nie liczy');
    game.player.flying = false;
    check(!walk(600) && !walk(700) && walk(600 + DEEP_FOREST), 'Po wylądowaniu liczenie od nowa');
    walk(1200);
    check(game.achievementForest === null, 'Morze zeruje');

    // Chunk bez danych o biomach: czekamy, nie zerujemy.
    walk(10);
    game.world.biomeAt = () => null;
    check(!walk(300) && game.achievementForest.x === 10, 'Chunk bez biomów nie zeruje liczenia');
    equal(forestWalk({ world: { generator: {} }, player: { pos: { x: 0, z: 0 } } }), 0, 'Teren bez biomów: zero');
}


// --- Gra ze znajomymi -----------------------------------------------------

// Gość buduje teren u siebie z ziarna: starsza gra miałaby w terenie 346
// inne biomy niż gospodarz, więc protokół się zmienia.
{
    const { PROTOCOL_VERSION } = await import('../src/net/protocol.js');
    equal(PROTOCOL_VERSION >= 5, true, 'Protokół uwzględnia nowe elementy terenu i zbiór u gospodarza');
}


// --- Opisy --------------------------------------------------------------

check(read('docs/komendy.md').includes('/biom rozmiar'), 'Komenda /biom rozmiar w docs/komendy.md');
check(read('docs/teren-346.md').includes('1.47.0') && read('CHANGELOG.md').includes('## 1.47.0'), 'Etap 3 opisany w docs/teren-346.md i CHANGELOG.md');

console.log(`OK: biomy 3 razy większe - ${checks} sprawdzeń (liczby profilu, wolniej zmienne pola, rozleglejsze lasy, rzadkie biomy w zasięgu, teren domyślny, start w umiarkowanym klimacie, komendy, mapa, osiągnięcie Puszcza).`);
