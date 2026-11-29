// ------------------------------------------------------------
// TEREN 346 (1.45.0, etap 2 projektu "Teren 346" - docs/teren-346.md)
//
// - profile terenu (world/terrain/shapes.js): stary teren bez zmian,
//   teren 346 - morze 96, góry do ok. 320, przeliczenie wysokości na
//   skalę starego terenu (granice biomów, lasu, skał, śniegu),
// - typ terenu 'realistic-346' (od 1.47.0 domyślny dla nowych światów;
//   biomy 3 razy większe - tools/sprawdz_biomy_x3.mjs), chunki w osobnym
//   wątku jak w dawnym realistycznym,
// - kształt: głębokie oceany, góry ponad 280 bez ścinania granicą,
//   śnieg i goła skała wysoko w górach, drzewa nad dawną granicą 128,
//   gruba skała pod nizinami,
// - poziom morza świata dla shaderów i fal (world/seaLevel.js),
// - pogoda: temperatura z wysokością i chmury nad szczytami,
// - osiągnięcia Otchłań i Korona gór, komendy /teren profil i szczyt,
// - kamera świata sięga wierzchu wysokich gór i wież w bliskich chunkach.
//
// Stary teren blok w blok: tools/sprawdz_swiat_346.mjs.
// Uruchomienie: node tools/sprawdz_teren_346.mjs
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

const { CHUNK_SIZE, CHUNK_HEIGHT, SEA_LEVEL, WATER_SURFACE, LEGACY_TERRAIN_HEIGHT } = await import('../src/config.js');
const { TERRAIN_TYPES, createGenerator, generatesInWorker, terrainName } = await import('../src/world/terrain/generators.js');
const { TERRAIN_SHAPES, terrainShape } = await import('../src/world/terrain/shapes.js');
const LEGACY = await import('../src/world/terrain/TerrainShape.js');
const { Chunk } = await import('../src/world/Chunk.js');
const { ChunkGenerationData } = await import('../src/world/ChunkGenerationData.js');
const { getBlockId, getBlockTypeById } = await import('../src/blocks/BlockRegistry.js');
const { seaLevelUniform, seaSurfaceUniform, setWorldSeaLevel, worldSeaLevel } = await import('../src/world/seaLevel.js');
const { viewUniforms, VIEW_GLSL } = await import('../src/rendering/viewUniforms.js');
const { plantWindUniforms } = await import('../src/rendering/PlantWind.js');
const { seaWave, seaSwell, seaCrest, SEA_WAVE, WATER_WAVE_GLSL } = await import('../src/rendering/WaterWave.js');
const { cloudUniforms, CLOUD_LEVELS, CLOUD_LAYERS_GLSL } = await import('../src/weather/cloudShader.js');
const { Weather } = await import('../src/weather/Weather.js');
const { tempAtHeight, TEMP_LAPSE } = await import('../src/weather/WeatherField.js');
const { airAt } = await import('../src/game/Warmth.js');
const { skyfallSpeed } = await import('../src/player/Player.js');
const { ACHIEVEMENTS } = await import('../src/achievements/list.js');
const { TERRAIN_COMMANDS } = await import('../src/commands/terrainCommands.js');

let checks = 0;
const check = (condition, message) => { assert.ok(condition, message); checks++; };
const equal = (actual, expected, message) => { assert.deepEqual(actual, expected, message); checks++; };
const near = (actual, expected, tolerance, message) => {
    assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: ${actual} zamiast ${expected} (±${tolerance})`);
    checks++;
};

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const SEED = 4242;


// --- Profile terenu ---------------------------------------------

const legacy = TERRAIN_SHAPES.legacy;
const tall = TERRAIN_SHAPES.tall;

equal([legacy.SEA_LEVEL, legacy.TOP, legacy.ALTITUDE], [SEA_LEVEL, LEGACY_TERRAIN_HEIGHT, null], 'Stary teren: morze 48, granica 128, bez przeliczania wysokości');
check([-40, 0, 17.25, 46, 300].every((v) => legacy.toLegacy(v) === v && legacy.fromLegacy(v) === v), 'Stary teren: wysokości bez przeliczania');
check(Object.keys(LEGACY).every((key) => legacy[key] === LEGACY[key]), 'Stary teren: wszystkie liczby z TerrainShape.js bez zmian');
equal([tall.SEA_LEVEL, tall.TOP], [96, CHUNK_HEIGHT], 'Teren 346: morze 96, teren do samej góry świata');
check(tall.RIVERS === LEGACY.RIVERS && tall.PLANTS === LEGACY.PLANTS, 'Teren 346: rzeki i rośliny z tymi samymi liczbami');
check(tall.SCALES.ridges > LEGACY.SCALES.ridges && tall.SCALES.continent === LEGACY.SCALES.continent, 'Teren 346: szersze grzbiety gór, kontynenty tej samej wielkości');
check(Object.isFrozen(tall) && Object.isFrozen(tall.SCALES), 'Profile są zamrożone');
assert.throws(() => terrainShape('nie-ma'), /Nieznany profil/);
checks++;

{
    let monotonic = true, roundTrip = 0, last = -Infinity;
    for (let above = -90; above <= 260; above += 0.5) {
        const value = tall.toLegacy(above);
        if (value <= last) monotonic = false;
        last = value;
        roundTrip = Math.max(roundTrip, Math.abs(tall.fromLegacy(value) - above));
    }
    check(monotonic, 'Teren 346: przeliczenie wysokości rośnie');
    check(roundTrip < 1e-9, 'Teren 346: przeliczenie w obie strony daje to samo');
    near(tall.toLegacy(230), 86, 1e-9, 'Szczyty 230 nad morzem = 86 w starym terenie');
    const rock = tall.fromLegacy(LEGACY.ROCK_LINE), snow = tall.fromLegacy(LEGACY.BIOME_SHAPE.snowLine);
    check(rock > 95 && rock < 120 && snow > 130 && snow < 160, `Granica skał (${rock.toFixed(0)}) i śniegu (${snow.toFixed(0)}) nad morzem w terenie 346`);
}


// --- Typ terenu ---------------------------------------------------

const type = TERRAIN_TYPES['realistic-346'];
check(type && !type.developer && !type.hidden, 'Teren 346: typ terenu w każdym trybie gry (od 1.47.0)');
equal([terrainName('realistic-346'), terrainName('realistic')], ['Realistyczny', 'Realistyczny (dawny)'], 'Nazwy w menu');
check(generatesInWorker('realistic-346') && generatesInWorker('realistic') && !generatesInWorker('classic') && !generatesInWorker('flat'),
    'Chunki terenu 346 w osobnym wątku (jak realistyczny)');
check(read('src/ui/texts.js').includes("'realistic-346':"), 'Opis typu terenu w menu');

const generator = createGenerator('realistic-346', SEED);
equal([generator.type, generator.shapeName, generator.seaLevel, generator.top, generator.shape], ['realistic', 'tall', 96, CHUNK_HEIGHT, tall],
    'Generator terenu 346: realistyczny z profilem tall');
const old = createGenerator('realistic', SEED);
equal([old.shapeName, old.seaLevel, old.top], ['legacy', SEA_LEVEL, LEGACY_TERRAIN_HEIGHT], 'Generator realistyczny: stary profil');


// --- Kształt terenu -----------------------------------------------

let ocean = 0, deep = 0, total = 0, highest = { height: 0 }, deepest = { height: 999 };
const biomes = new Map();
for (let x = -3000; x <= 3000; x += 48) {
    for (let z = -3000; z <= 3000; z += 48) {
        const sample = generator.compute(x, z);
        const height = sample.height;
        total++;
        if (sample.ocean && height < 96) ocean++;
        if (sample.ocean && height < 96 - 50) deep++;
        if (height > highest.height) highest = { x, z, height };
        if (sample.ocean && height < deepest.height) deepest = { x, z, height };
        if ((x + z) % 192 === 0) {
            const biome = generator.biomeAt(x, z);
            biomes.set(biome, (biomes.get(biome) ?? 0) + 1);
        }
    }
}
check(ocean / total > 0.15 && ocean / total < 0.45, `Morze na ${(100 * ocean / total).toFixed(0)}% świata`);
check(deep / ocean > 0.3, `Głębokie oceany (ponad 50 bloków wody) - ${(100 * deep / ocean).toFixed(0)}% morza`);
check(deepest.height < 40, `Najgłębsze dno w okolicy na y ${deepest.height}`);
check(highest.height > 250 && highest.height < CHUNK_HEIGHT - 6, `Najwyższy szczyt w okolicy na y ${highest.height} (nie ścięty granicą)`);
for (const biome of ['sea', 'meadow', 'spruce', 'rocky', 'snowy', 'alpine', 'beach']) {
    check(biomes.has(biome), `Teren 346: jest biom ${biome}`);
}

// Szczyt: chunk z blokami ponad dawną granicą, śnieg na wierzchu.
{
    let peak = { ...highest };
    for (let dx = -40; dx <= 40; dx += 2) for (let dz = -40; dz <= 40; dz += 2) {
        const height = generator.getHeight(highest.x + dx, highest.z + dz);
        if (height > peak.height) peak = { x: highest.x + dx, z: highest.z + dz, height };
    }
    const chunk = new Chunk(Math.floor(peak.x / CHUNK_SIZE), Math.floor(peak.z / CHUNK_SIZE));
    generator.generateChunk(chunk);
    const lx = peak.x - chunk.cx * CHUNK_SIZE, lz = peak.z - chunk.cz * CHUNK_SIZE;
    check(chunk.maxY > LEGACY_TERRAIN_HEIGHT + 100, `Chunk szczytu sięga y ${chunk.maxY}`);
    const top = getBlockTypeById(chunk.getId(lx, peak.height, lz));
    check(['snow', 'snow_layer'].includes(top) || getBlockTypeById(chunk.getId(lx, peak.height + 1, lz)) === 'snow_layer',
        `Na szczycie (${peak.height}) leży śnieg (${top})`);
    check(generator.biomeAt(peak.x, peak.z) === 'snowy', 'Szczyt: biom ośnieżonych szczytów');
    const rockLine = generator.rockLine(peak.x, peak.z);
    check(rockLine > 180 && rockLine < 225, `Granica gołej skały na y ${rockLine.toFixed(0)}`);
}

// Ocean: woda do poziomu morza 96, głęboko pod nią dno.
{
    const chunk = new Chunk(Math.floor(deepest.x / CHUNK_SIZE), Math.floor(deepest.z / CHUNK_SIZE));
    generator.generateChunk(chunk);
    const lx = deepest.x - chunk.cx * CHUNK_SIZE, lz = deepest.z - chunk.cz * CHUNK_SIZE;
    const water = getBlockId('water');
    let surface = -1, floor = -1;
    for (let y = CHUNK_HEIGHT - 1; y >= 0; y--) {
        const id = chunk.getId(lx, y, lz);
        if (id === water && surface < 0) surface = y;
        if (surface >= 0 && id !== water && id !== 0) { floor = y; break; }
    }
    equal(surface, 96, 'Ocean: tafla na poziomie morza (y 96)');
    check(surface - floor > 50, `Ocean: ${surface - floor} bloków wody`);
    const rocks = new Set();
    for (let y = 0; y < floor - 3; y++) rocks.add(getBlockTypeById(chunk.getId(lx, y, lz)));
    check(rocks.has('basalt'), `Pod głębokim oceanem bazalt (${[...rocks].join(', ')})`);
}

// Nizina: gruba skała - granit kilkadziesiąt bloków pod ziemią.
{
    let spot = null;
    for (let r = 0; r < 3000 && !spot; r += 32) {
        for (let k = 0; k < 16 && !spot; k++) {
            const x = Math.round(Math.cos(k) * r), z = Math.round(Math.sin(k) * r);
            const d = generator.describe(x, z);
            if (d.relief === 'lowland' && !d.water && d.sample.mountains < 0.05 && d.sample.upland < 0.05) spot = { x, z, height: d.height };
        }
    }
    check(spot, 'Jest nizina');
    const { blocks, height } = generator.columnBlocks(spot.x, spot.z);
    let granite = -1;
    for (let y = height; y >= 0; y--) if (getBlockTypeById(blocks[y]) === 'granite') { granite = y; break; }
    check(granite > 0 && height - granite > 30 && height - granite < 90, `Nizina na y ${height}: granit ${height - granite} bloków pod ziemią`);
    check(getBlockTypeById(blocks[0]) === 'basalt', 'Na samym dole bazalt');
}

// Drzewa w górach ponad dawną granicą 128.
{
    let high = 0;
    for (let x = highest.x - 900; x <= highest.x + 900; x += 64) {
        for (let z = highest.z - 900; z <= highest.z + 900; z += 64) {
            generator.forests.forEachTree(x, z, x + 63, z + 63, (tree) => {
                if (tree.y > LEGACY_TERRAIN_HEIGHT + 20) high++;
            });
        }
    }
    check(high > 20, `Drzewa w górach wyżej niż y ${LEGACY_TERRAIN_HEIGHT + 20}: ${high}`);
}

// Ten sam chunk w osobnym wątku (ChunkGenerationData) i w grze.
{
    const data = new ChunkGenerationData('realistic-346', SEED).generate(3, -7);
    const chunk = new Chunk(3, -7);
    createGenerator('realistic-346', SEED).generateChunk(chunk);
    check(data.blocks.length === chunk.blocks.length && data.blocks.every((id, i) => id === chunk.blocks[i]),
        'Chunk z wątku generowania taki sam jak w grze');
}


// --- Poziom morza świata dla shaderów -------------------------------

equal([worldSeaLevel(), seaSurfaceUniform.value], [SEA_LEVEL, SEA_LEVEL + WATER_SURFACE], 'Na start: morze starego terenu');
check(viewUniforms.uSeaLevel === seaLevelUniform && cloudUniforms.uSeaLevel === seaLevelUniform && plantWindUniforms.uSeaSurface === seaSurfaceUniform,
    'Jeden wspólny uniform poziomu morza');
check(VIEW_GLSL.includes('uniform float uSeaLevel;') && VIEW_GLSL.includes('cameraPosition.y - (uSeaLevel + 40.0)'), 'Mgiełka z wysoka od poziomu morza świata');
check(WATER_WAVE_GLSL.includes('uniform float uSeaSurface;') && WATER_WAVE_GLSL.includes('abs(world.y - uSeaSurface)'), 'Fale sztormowe na tafli morza świata');
check(CLOUD_LAYERS_GLSL.includes('uniform float uSeaLevel;') && CLOUD_LAYERS_GLSL.includes('mix(uSeaLevel, top'), 'Ściana pyłu od poziomu morza świata');
check(!/SEA_LEVEL/.test(read('src/world/FarTerrain.js')) && read('src/world/FarTerrain.js').includes('(uSeaLevel + 1.0)'), 'Daleki teren: morze i krzywizna od poziomu morza świata');
check(read('src/world/World.js').includes('setWorldSeaLevel(this.generator.seaLevel)'), 'Świat ustawia poziom morza przy tworzeniu');

setWorldSeaLevel(96);
equal([viewUniforms.uSeaLevel.value, plantWindUniforms.uSeaSurface.value], [96, 96 + WATER_SURFACE], 'Świat 346: uniformy z morzem 96');
Object.assign(seaWave, { amp: 0.3, dx: 1, dz: 0, radius: 64, cx: 0, cz: 0 });
near(seaSwell(3, 96 + WATER_SURFACE, 4, 10), 0.3 * seaCrest(3, 4, 10, 1, 0), 1e-12, 'Świat 346: fale sztormowe na tafli y 96');
equal(seaSwell(3, SEA_LEVEL + WATER_SURFACE, 4, 10), 0, 'Świat 346: woda na wysokości dawnego morza bez fal');
check(skyfallSpeed(200) < skyfallSpeed(200 + 48), 'Spadanie z kosmosu liczone od poziomu morza świata');
setWorldSeaLevel(null);
equal(worldSeaLevel(), SEA_LEVEL, 'Generator bez morza: poziom 48 jak dawniej');
Object.assign(seaWave, { amp: 0 });


// --- Pogoda -------------------------------------------------------

{
    const weather = new Weather(SEED, { terrainTop: CHUNK_HEIGHT, seaLevel: 96, lapseScale: tall.TEMP_LAPSE_SCALE, cloudLift: tall.CLOUD_LIFT, cloudDrop: tall.CLOUD_DROP, cloudRise: tall.CLOUD_RISE });
    const legacyWeather = new Weather(SEED, {});
    near(weather.lapse, TEMP_LAPSE * 0.4, 1e-12, 'Teren 346: chłodniej o 0,4 starego na blok');
    equal(legacyWeather.lapse, TEMP_LAPSE, 'Stary teren: ochłodzenie jak dawniej');
    // Granica śniegu biomów: w terenie 346 ok. 143 nad morzem, w starym 58.
    const snowTall = tall.fromLegacy(LEGACY.BIOME_SHAPE.snowLine);
    near(tempAtHeight(10, 96 + snowTall, 96, weather.lapse), tempAtHeight(10, SEA_LEVEL + 58, SEA_LEVEL), 1.5,
        'Na granicy śniegu podobnie zimno w obu terenach');
    check(weather.base === CLOUD_LEVELS.low + tall.CLOUD_LIFT && weather.base < 320 && weather.base > 250, `Chmury zwykle na wysokości najwyższych szczytów (podstawa ${weather.base})`);
    check(airAt(weather.field, 0, 96, 0, 1, weather) === tempAtHeight(weather.field.sample(0, 0, 1).temp, 96, 96, weather.lapse), 'Odwilż: powietrze z poziomu morza świata');
    check(weather.dustTop > highest.height, `Ściana pyłu ponad szczytami (do ${weather.dustTop})`);
}


// --- Osiągnięcia i komendy ----------------------------------------

{
    const abyss = ACHIEVEMENTS.find((a) => a.id === 'abyss');
    const roof = ACHIEVEMENTS.find((a) => a.id === 'roof_of_world');
    check(abyss && roof, 'Osiągnięcia Otchłań i Korona gór');
    check(abyss.check({ water: { depth: 51 } }) && !abyss.check({ water: { depth: 30 } }), 'Otchłań: 50 bloków pod wodą');
    // Teren: szczyt 305 przy x < 0, nizina 110 dalej.
    const mountain = { getHeight: (x) => x < 0 ? 305 : 110 };
    const at = (x, y, z, onGround = true) => ({ player: { pos: { x, y, z }, onGround }, world: { generator: mountain } });
    check(roof.check(at(-5.5, 306, 3.5)), 'Korona gór: na naturalnym szczycie');
    check(!roof.check(at(-5.5, 306, 3.5, false)), 'Korona gór: nie w locie');
    check(!roof.check(at(5.5, 320, 3.5)), 'Korona gór: nie na wieży z bloków');
    check(!roof.check({ player: { pos: { x: -5.5, y: 306, z: 3.5 }, onGround: true }, world: { generator: { getHeight: () => 250 } } }), 'Korona gór: nie niżej niż 300');
}

{
    const command = TERRAIN_COMMANDS.find((c) => c.name === 'teren');
    const world = { generator, terrain: 'realistic-346', ensureColumnLoaded() {}, getSurfaceY: (x, z) => generator.getHeight(x, z) + 1 };
    const player = { pos: { x: highest.x, y: 100, z: highest.z, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }, vel: { set() {} }, updateCamera() {} };
    const weather = { base: 350 };
    const profile = command.run(['profil'], { world, player, game: { weather } });
    check(profile.includes('Poziom morza: 96') && profile.includes('Podstawa chmur niskich teraz: 350'), `/teren profil: ${profile.split('\n')[1]}`);
    check(/Goła skała od ok\. 2\d\d/.test(profile), '/teren profil: goła skała ponad y 200');
    const peak = command.run(['szczyt', '200'], { world, player, game: {} });
    check(/wysokość (\d+)/.test(peak) && Number(peak.match(/wysokość (\d+)/)[1]) >= highest.height, `/teren szczyt: ${peak.split(' (')[0]}`);
    const moved = command.run(['szczyt', '200', 'tp'], { world, player, game: {} });
    check(moved.startsWith('Przeniesiono na szczyt') && player.pos.y > 250, '/teren szczyt tp: na szczycie');
    check(command.complete(['']).includes('profil') && command.complete(['']).includes('szczyt'), 'Podpowiedzi /teren');
    const oldProfile = command.run(['profil'], { world: { generator: old, terrain: 'realistic' }, player, game: {} });
    check(oldProfile.includes('Poziom morza: 48'), '/teren profil w starym terenie');
}

check(read('docs/komendy.md').includes('/teren profil') && read('docs/komendy.md').includes('/teren szczyt'), 'Komendy w docs/komendy.md');


// --- Zasięg kamery: wierzch wysokich gór i wież nie znika -------------

{
    const { worldCameraFar } = await import('../src/world/cameraRange.js');
    const { World } = await import('../src/world/World.js');
    const base = 48 + 3 * CHUNK_SIZE + 64;

    // Stary teren: w dolinie jak dawniej, z wysoka jak dawniej.
    equal(worldCameraFar(base, 60, { reach: 104, top: 120 }, 0, 128), base, 'Stary teren, dolina: zasięg kamery bez zmian');
    equal(worldCameraFar(base, 600, { reach: 104, top: 120 }, 472, 128), base + Math.ceil(472 * 1.15 / 64) * 64, 'Stary teren, lot wysoko: zasięg kamery bez zmian');

    // Teren 346: z doliny widać szczyt 220 bloków wyżej, ze szczytu dolinę.
    const up = worldCameraFar(base, 100, { reach: 104, top: 320 }, 0, 346);
    const down = worldCameraFar(base, 320, { reach: 104, top: 320 }, 0, 346);
    check(up >= Math.hypot(104, 220) && up < 320, `Z doliny kamera sięga wierzchu góry w bliskich chunkach (${up})`);
    check(down >= Math.hypot(104, 320) && down < 420, `Ze szczytu kamera sięga dna doliny (${down})`);
    check(worldCameraFar(base, 50, { reach: 104, top: 345 }, 0, 128) >= Math.hypot(104, 295), 'Wieża do stropu świata widoczna z ziemi także w starym świecie');
    check(worldCameraFar(base, 100, { reach: 900, top: 320 }, 0, 346) < 400, 'Dalekie chunki poza zasięgiem widzenia nie wydłużają kamery');
    check(read('src/game/Game.js').includes('const far = worldCameraFar(base, eye.y, this.world.nearBounds(eye.x, eye.z), height, this.terrainTop());'), 'Gra liczy zasięg kamery z bliskich chunków');

    const entry = (cx, cz, maxY, mesh = true) => [`${cx},${cz}`, { cx, cz, maxY, mesh: mesh ? {} : null }];
    const bounds = World.prototype.nearBounds.call({ chunks: new Map([entry(0, 0, 120), entry(3, 0, 250), entry(9, 9, 340, false)]) }, 8, 8);
    near(bounds.reach, Math.hypot(4 * CHUNK_SIZE - 8, 8), 1e-9, 'Zasięg bliskiego świata: najdalszy róg chunka z meshem');
    equal(bounds.top, 250, 'Najwyższy blok bliskich chunków (bez chunków bez mesha)');
    equal(World.prototype.nearBounds.call({ chunks: new Map() }, 0, 0).reach, 0, 'Bez chunków zasięg 0');
}

console.log(`OK: teren 346 - ${checks} sprawdzeń (profile, typ terenu, oceany, szczyty ze śniegiem, gruba skała, drzewa w górach, poziom morza w shaderach, pogoda, osiągnięcia, komendy, zasięg kamery).`);
