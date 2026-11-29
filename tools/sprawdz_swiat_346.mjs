// ------------------------------------------------------------
// ŚWIAT 0-346 (1.44.0, etap 1 projektu "Teren 346" - docs/teren-346.md)
//
// - świat ma 346 bloków wysokości (limit budowania),
// - stare światy się nie zmieniają: generatory realistyczny i klasyczny
//   liczą teren z dawną granicą 128 (generator.top) - teren wygenerowany
//   przy wysokości 346 jest blok w blok taki jak przy dawnej 128 (drugi
//   proces z config.js przepisanym na 128),
// - stary zapis (128 warstw, 1 i 2 bajty na blok) wczytuje się z powietrzem
//   powyżej; nowy zapis sięga tylko do najwyższej warstwy z blokiem,
// - wysokości w bajtach przeniesione na 16 bitów (granice wody, nurtu,
//   powierzchnia zapisanego chunka) i na float (tekstura dachu deszczu),
// - kolorowe światło lamp ma własne tablice tylko w chunkach z lampą
//   (wspólne zera NO_COLOR) - pamięć chunka bez lamp: 4 bajty na komórkę,
// - pogoda i wysoki widok liczą się od najwyższego terenu (generator.top),
// - gra 1.43 i 1.44 nie zagrają razem (PROTOCOL_VERSION).
//
// Uruchomienie: node tools/sprawdz_swiat_346.mjs
// ------------------------------------------------------------

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Tryb "dawna wysokość": ten sam kod, config.js z CHUNK_HEIGHT = 128.
const LEGACY_RUN = process.argv[2] === '--wysokosc-128';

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
        if (LEGACY_RUN && url.endsWith('/src/config.js')) {
            const source = readFileSync(fileURLToPath(url), 'utf8');
            assert.match(source, /export const CHUNK_HEIGHT = 346;/);
            return { format: 'module', shortCircuit: true, source: source.replace('export const CHUNK_HEIGHT = 346;', 'export const CHUNK_HEIGHT = 128;') };
        }
        return next(url, url.endsWith('.js') && /\/(src|assets|lib)\//.test(url) ? { ...context, format: 'module' } : context);
    }
});
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

const { CHUNK_SIZE, CHUNK_HEIGHT, LEGACY_TERRAIN_HEIGHT } = await import('../src/config.js');
const { createGenerator } = await import('../src/world/terrain/generators.js');
const { Chunk, NO_COLOR } = await import('../src/world/Chunk.js');

const LAYER = CHUNK_SIZE * CHUNK_SIZE;
const hash = (array, from = 0, to = array.length) => {
    let h = 0x811c9dc5;
    for (let i = from; i < to; i++) { h ^= array[i]; h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16);
};

// Odcisk terenu: warstwy 0-127 i metadane z generatora, dla chunków
// rozrzuconych po nizinach, wybrzeżu i górach oraz na szczytach
// ściętych dawną granicą.
function terrainPrint() {
    const coords = [];
    for (let i = 0; i < 48; i++) coords.push([((i * 37) % 23) * 7 - 80, ((i * 53) % 19) * 9 - 85]);
    // Szczyty ucięte dawną granicą (wysokość 122 = 128 - 6): przy złej
    // granicy urosłyby tu ponad dawny teren.
    const peaks = { 4242: [[-355, 345], [-356, 345], [-355, 344]], 99: [[-365, 153], [-366, 153], [-365, 152]] };
    const print = {};
    for (const terrain of ['realistic', 'classic']) {
        for (const seed of [4242, 99]) {
            const generator = createGenerator(terrain, seed);
            let above = 0, maxY = 0;
            const parts = [];
            for (const [cx, cz] of [...coords, ...peaks[seed]]) {
                const chunk = new Chunk(cx, cz);
                generator.generateChunk(chunk);
                for (let i = LEGACY_TERRAIN_HEIGHT * LAYER; i < chunk.blocks.length; i++) if (chunk.blocks[i]) above++;
                maxY = Math.max(maxY, chunk.maxY);
                parts.push([hash(chunk.blocks, 0, LEGACY_TERRAIN_HEIGHT * LAYER), chunk.biomes ? hash(chunk.biomes) : '-',
                    chunk.tint ? hash(chunk.tint) : '-', chunk.flow ? hash(chunk.flow) : '-'].join(':'));
            }
            print[`${terrain}-${seed}`] = { above, maxY, hash: hash(new TextEncoder().encode(parts.join('|'))), top: generator.top };
        }
    }
    return print;
}

if (LEGACY_RUN) {
    console.log(JSON.stringify(terrainPrint()));
    process.exit(0);
}

let checks = 0;
const check = (condition, message) => { assert.ok(condition, message); checks++; };
const equal = (actual, expected, message) => { assert.deepEqual(actual, expected, message); checks++; };
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

equal([CHUNK_HEIGHT, LEGACY_TERRAIN_HEIGHT], [346, 128], 'Świat 0-346, dawny teren do 128');

// --- Stare światy: ten sam teren ----------------------------------------------------

{
    const now = terrainPrint();
    const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--wysokosc-128'], { encoding: 'utf8' });
    assert.equal(child.status, 0, child.stderr);
    const before = JSON.parse(child.stdout.trim().split('\n').at(-1));
    for (const key of Object.keys(now)) {
        equal(now[key].hash, before[key].hash, `${key}: teren blok w blok jak przy wysokości 128`);
        equal(now[key].above, 0, `${key}: nic ponad dawną granicą 128`);
        equal(now[key].top, LEGACY_TERRAIN_HEIGHT, `${key}: generator.top = 128`);
    }
    check(now['realistic-4242'].maxY >= 122 && now['realistic-99'].maxY >= 122, `Próbka zawiera szczyty przy dawnej granicy (${now['realistic-4242'].maxY}, ${now['realistic-99'].maxY})`);
}

// --- Zapis ---------------------------------------------------------------------------

{
    const { packChunkBlocks } = await import('../src/storage/WorldStorage.js');
    const { usedLayers } = await import('../src/storage/chunkLayers.js');
    const stone = 1, plank = 300;
    // Stary zapis: 128 warstw, 1 i 2 bajty na blok.
    for (const Type of [Uint8Array, Uint16Array]) {
        const old = new Type(LEGACY_TERRAIN_HEIGHT * LAYER);
        old.fill(stone, 0, 60 * LAYER);
        old[127 * LAYER + 5] = Type === Uint8Array ? 2 : plank;
        const chunk = new Chunk(0, 0);
        check(chunk.loadBlocks(old), `Stary zapis (${Type.name}, 128 warstw) się wczytuje`);
        check(chunk.blocks.length === CHUNK_HEIGHT * LAYER && chunk.getId(5, 127, 0) !== 0 && chunk.getId(5, 128, 0) === 0 && chunk.getId(0, 345, 0) === 0,
            `${Type.name}: bloki na miejscu, powyżej 128 powietrze`);
    }
    // Nowy zapis: tylko do najwyższej warstwy z blokiem.
    const chunk = new Chunk(0, 0);
    for (let y = 0; y < 70; y++) for (let i = 0; i < LAYER; i++) chunk.blocks[y * LAYER + i] = stone;
    equal(packChunkBlocks(chunk.blocks).length, 70 * LAYER, 'Zapis kończy się na najwyższej warstwie z blokiem (70 z 346)');
    chunk.blocks[300 * LAYER + 17] = plank;
    const packed = packChunkBlocks(chunk.blocks);
    check(packed instanceof Uint16Array && packed.length === 301 * LAYER, 'Wieża do 300: zapis do 301 warstw');
    const back = new Chunk(0, 0);
    check(back.loadBlocks(packed) && hash(back.blocks) === hash(chunk.blocks), 'Zapis i odczyt: te same bloki');
    chunk.blocks[345 * LAYER] = plank;
    equal(usedLayers(chunk.blocks), CHUNK_HEIGHT, 'Blok na samej górze (345) jest w zapisie');
    equal(usedLayers(new Uint16Array(CHUNK_HEIGHT * LAYER)), 1, 'Pusty chunk: jedna warstwa');
    const worker = read('src/storage/StorageWorker.js');
    check(/trimmedBlocks\(chunk\.blocks\)\.slice\(\)/.test(worker), 'Zapis w tle też bez powietrza');
}

// --- Wysokości w 16 bitach ------------------------------------------------------------

{
    const { summarizeSavedChunk } = await import('../src/world/SavedChunkSurface.js');
    const { getBlockId } = await import('../src/blocks/BlockRegistry.js');
    const chunk = new Chunk(0, 0);
    chunk.setId(3, 300, 4, getBlockId('water'));
    check(chunk.waterBounds instanceof Uint16Array && chunk.waterBounds[LAYER + 4 * CHUNK_SIZE + 3] === 301, 'Granice wody: woda na 300 bez przepełnienia');
    chunk.setId(1, 340, 1, getBlockId('stone'));
    equal(summarizeSavedChunk(chunk.blocks).heights[CHUNK_SIZE + 1], 341, 'Powierzchnia zapisanego chunka: 341 bez przepełnienia');
    const short = new Uint16Array(128 * LAYER); short[100 * LAYER] = getBlockId('stone');
    equal(summarizeSavedChunk(short).heights[0], 101, 'Powierzchnia ze starego, krótszego zapisu');
    check(/flowBounds \?\?= new Uint16Array/.test(read('src/world/terrain/RealisticGenerator.js')), 'Granice nurtu rzeki w 16 bitach');
    const rain = read('src/rendering/RainStreaks.js');
    check(/this\.data = new Float32Array\(N \* N \* 2\)/.test(rain) && rain.includes('THREE.RGFormat, THREE.FloatType') && /\.rg;\n/.test(rain) && !rain.includes('.rg * 255.0'),
        'Dach deszczu: tekstura RG32F z wysokością wprost (bajt nie mieści 346)');
}

// --- Światło lamp tylko tam, gdzie lampy ---------------------------------------------

{
    const chunk = new Chunk(0, 0);
    check(!chunk.hasColor() && chunk.lightChannels[1] === NO_COLOR && chunk.lightChannels[3] === NO_COLOR, 'Nowy chunk bez własnych tablic koloru');
    const own = [chunk.blocks, chunk.skyLight, chunk.skySources].reduce((sum, array) => sum + array.byteLength, 0);
    equal(own / (CHUNK_HEIGHT * LAYER), 4, 'Chunk bez lamp: 4 bajty na komórkę (było 7)');
    chunk.lightR[10] = 200;
    check(chunk.hasColor() && chunk.lightChannels[1] !== NO_COLOR && chunk.lightChannels[1][10] === 200 && chunk.lightChannels[2] === NO_COLOR, 'Zapis przez lightR - własna tablica tylko tego kanału');
    check(NO_COLOR.every((value) => value === 0), 'Wspólne zera nietknięte');
    const mesher = read('src/rendering/ChunkMesher.js'), light = read('src/world/Light.js');
    check(!/source\.light[RGB]\[/.test(mesher) && /source\.lightChannels\[1\]\[i\]/.test(mesher), 'Mesher czyta lightChannels (bez tworzenia tablic)');
    check(/if \(aLight === NO_COLOR && bLight === NO_COLOR\) return;/.test(light) && /chunk\.colorChannel\(channel\)\[index\] = level/.test(light), 'LightEngine: wymiana i zapis bez zbędnych tablic');
    check(/channel === SKY \? Math\.min\(H, Math\.max\(a\.maxY, b\.maxY\) \+ 1\) : H/.test(light), 'Wymiana nieba na styku tylko do najwyższego bloku');
}

// --- Najwyższy teren zamiast wysokości świata ----------------------------------------

{
    const { Weather } = await import('../src/weather/Weather.js');
    equal(new Weather(7).terrainTop, LEGACY_TERRAIN_HEIGHT, 'Pogoda: domyślnie dawny najwyższy teren');
    equal(new Weather(7, { terrainTop: 300 }).terrainTop, 300, 'Pogoda: najwyższy teren z generatora');
    const game = read('src/game/Game.js'), far = read('src/world/FarTerrain.js');
    check(/terrainTop: this\.world\.generator\?\.top \?\? CHUNK_HEIGHT/.test(game) && (game.match(/this\.terrainTop\(\)/g) ?? []).length >= 2, 'Wysoki widok i pogoda od najwyższego terenu');
    check((far.match(/this\.generator\.top \?\? CHUNK_HEIGHT/g) ?? []).length === 2, 'Daleki teren: wysokość kamery nad najwyższym terenem');
}

// --- Gra ze znajomymi -----------------------------------------------------------------

{
    const { PROTOCOL_VERSION, encodeBlocks, decodeBlocks } = await import('../src/net/protocol.js');
    check(PROTOCOL_VERSION >= 2, 'Protokół co najmniej 2: 1.43 i 1.44 nie grają razem');
    const blocks = new Uint16Array(CHUNK_HEIGHT * LAYER); blocks.fill(1, 0, 90 * LAYER); blocks[345 * LAYER + 3] = 7;
    const data = encodeBlocks(blocks);
    check(hash(decodeBlocks(data)) === hash(blocks) && data.d.length < 2000, `Chunk 346 przez sieć: RLE (${data.d.length} znaków)`);
}

// --- Osiągnięcie: blok na samej górze ------------------------------------------------

{
    const { ACHIEVEMENTS } = await import('../src/achievements/list.js');
    const top = ACHIEVEMENTS.find((entry) => entry.id === 'world_ceiling');
    check(top && top.on === 'blockPlaced' && top.when({ y: CHUNK_HEIGHT - 1 }) && !top.when({ y: CHUNK_HEIGHT - 2 }) && !top.when({}), 'Osiągnięcie "Pod sam strop": blok na wysokości 345');
    check(/this\.achieve\('blockPlaced', \{ type: block, placed, y: target\?\.y \}\)/.test(read('src/game/GameInteraction.js')), 'Stawianie bloku podaje wysokość');
}

console.log(`OK: świat 0-346 - ${checks} sprawdzeń (stary teren blok w blok, stare i nowe zapisy, 16-bitowe wysokości, światło lamp, najwyższy teren, protokół).`);
