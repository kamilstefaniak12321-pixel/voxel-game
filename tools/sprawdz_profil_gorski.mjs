// node tools/sprawdz_profil_gorski.mjs — zapis, połączenie gościa i obydwa workery.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { registerHooks } from 'node:module';
import { Worker } from 'node:worker_threads';
import { memoryDatabase } from './fixtures/memory-database.mjs';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        const stub = source => ({ format: 'module', shortCircuit: true, source });
        if (url.endsWith('/net/PeerTransport.js')) return stub(`
            export const openHost = null, describeError = String;
            export const connection = { close() {} }, connectTo = () => connection;
        `);
        if (url.endsWith('/net/RemotePlayers.js')) return stub('export class RemotePlayers {}');
        if (url.endsWith('/player/skin.js')) return stub('export const skinDataURL = () => null;');
        if (url.endsWith('/rendering/TextureAtlas.js')) return stub(`
            export const blockAtlasTexture=null, atlasAverageTexture=null;
            export const atlasReady=Promise.resolve({tileSize:16}), atlasAveragesReady=Promise.resolve();
            export const getTileColors=()=>[], getAtlasAverage=()=>null, getTileMask=()=>null;
            export const getAtlasUV=()=>({uMin:0,uMax:1,vMin:0,vMax:1});
            export const ATLAS_COLUMNS=16, ATLAS_ROWS=16, ATLAS_TILE_SIZE=16, ATLAS_TILES={water:{x:0,y:0}};
        `);
        return next(url, url.endsWith('.js') ? { ...context, format: 'module' } : context);
    }
});
const { WorldStorage, createWorldInfo } = await import('../src/storage/WorldStorage.js');
const { createGenerator, generatesInWorker } = await import('../src/world/terrain/generators.js');
const { TerrainGenerationCache } = await import('../src/world/terrain/GenerationCache.js');
const { CHUNK_SIZE } = await import('../src/config.js');
const { Chunk } = await import('../src/world/Chunk.js');
const { ChunkGenerationData } = await import('../src/world/ChunkGenerationData.js');
const { getBlockId } = await import('../src/blocks/BlockRegistry.js');
const { sampleFarTile } = await import('../src/world/farSamples.js');
const { NetClient } = await import('../src/net/NetClient.js');
const { NetHost } = await import('../src/net/NetHost.js');
const { connection } = await import('../src/net/PeerTransport.js');

const seed = 4242;
async function reload(world, expected, wideRivers) {
    const storage = new WorldStorage(memoryDatabase());
    await storage.saveWorldAndChunks(world, []);
    const [saved] = await storage.listWorlds();
    assert.equal(saved.terrain, expected);
    assert.equal(saved.naturalTrees, true);
    assert.ok(generatesInWorker(saved.terrain));
    const cache = new TerrainGenerationCache(saved.terrain, seed, { zones: 0 }, saved.naturalTrees);
    const generator = cache.prepare();
    assert.equal(cache.resets, 1);
    assert.equal(generator.shapeName, 'alpine');
    assert.equal(generator.wideRivers, wideRivers);
    assert.equal(generator.naturalTrees, true);
    return { saved, generator, storage };
}
const alpine = await reload(createWorldInfo('Tatry', seed, 'realistic-alpine'), 'realistic-alpine', false);
const rivers = await reload(createWorldInfo('Dolina', seed, 'realistic-rivers'), 'realistic-rivers', true);
const banks = await reload(createWorldInfo('Szuwary', seed, 'realistic-shores'), 'realistic-shores', true);
const coast = await reload(createWorldInfo('Wybrzeże', seed), 'realistic-coast', true);
assert.equal(rivers.generator.shoreline, null);
assert.ok(banks.generator.shoreline && !banks.generator.coast);
assert.ok(coast.generator.shoreline && coast.generator.coast);
const previous = createGenerator('realistic-346', seed, true);
assert.equal(previous.shapeName, 'tall');
assert.equal(createGenerator('realistic', seed).shapeName, 'legacy');
assert.equal(createGenerator(undefined, seed).type, 'classic');

// Prawdziwe HELLO i WELCOME przez połączenie w pamięci. Stary klient
// obsługujący już nowe drzewa nie może przypadkiem odtworzyć terenu klasycznego.
const host = {
    game: { world: { generator: alpine.generator }, worldInfo: alpine.saved, player: { getState: () => ({ x: 0 }) }, time: { getState: () => ({}) } },
    guestList: [], chestOwners: [], state: { systems: {}, snapshot: () => [] },
    players: { add() {} }, skin() {}, playerMessage() {}, raftList: () => [], modifiedKeys: () => [],
    reject: NetHost.prototype.reject
};
const join = () => NetClient.connect('TEST', { name: 'Gość', id: '0123456789abcdef', timeout: 1000 });
const forward = hello => NetHost.prototype.hello.call(host,
    { connection: { send: reply => connection.onMessage(reply), close() {} } }, hello);
connection.send = ({ terrains, ...legacy }) => forward(legacy);
await assert.rejects(join(), /Inna wersja gry/);
connection.send = hello => forward({ ...hello, terrains: ['realistic-346', 'classic'] });
await assert.rejects(join(), /Inna wersja gry/);
// Gość z 1.56 odtwarza dawne koryta. Przy nowym profilu musi zaktualizować grę.
connection.send = hello => forward({ ...hello, terrains: hello.terrains.filter(type => type !== 'realistic-rivers') });
const legacyRemote = (await join()).worldInfo();
assert.equal(legacyRemote.terrain, alpine.saved.terrain);
host.game.world.generator = rivers.generator;
host.game.worldInfo = rivers.saved;
await assert.rejects(join(), /Inna wersja gry/);
connection.send = forward;
const remote = (await join()).worldInfo();
assert.deepEqual([remote.terrain, remote.naturalTrees, remote.seed], [rivers.saved.terrain, true, seed]);
host.game.world.generator = banks.generator;
host.game.worldInfo = banks.saved;
connection.send = hello => forward({ ...hello, terrains: hello.terrains.filter(type => type !== 'realistic-shores') });
await assert.rejects(join(), /Inna wersja gry/);
connection.send = forward;
const shoreRemote = (await join()).worldInfo();
assert.deepEqual([shoreRemote.terrain, shoreRemote.naturalTrees, shoreRemote.seed], [banks.saved.terrain, true, seed]);
host.game.world.generator = coast.generator;
host.game.worldInfo = coast.saved;
connection.send = hello => forward({ ...hello, terrains: hello.terrains.filter(type => type !== 'realistic-coast') });
await assert.rejects(join(), /Inna wersja gry/);
connection.send = forward;
const coastRemote = (await join()).worldInfo();
assert.deepEqual([coastRemote.terrain, coastRemote.naturalTrees, coastRemote.seed], [coast.saved.terrain, true, seed]);

async function generate({ terrain, seed, naturalTrees }, module, request) {
    const worker = new Worker(new URL('./fixtures/chunk-generation-worker.mjs', import.meta.url), { workerData: { module } });
    const receive = async () => (await once(worker, 'message', { signal: AbortSignal.timeout(30000) }))[0];
    try {
        assert.equal((await receive()).type, 'ready');
        worker.postMessage({ type: 'init', terrain, seed, naturalTrees });
        worker.postMessage({ id: 1, ...request });
        const result = await receive();
        assert.equal(result.type, request.type, result.message);
        return result;
    } finally {
        await worker.terminate();
    }
}

async function checkWorkers(generator, guest, cx, cz, spacing) {
    const chunk = new Chunk(cx, cz);
    generator.generateChunk(chunk);
    const near = await generate(guest, 'ChunkGenerationWorker', { type: 'chunk', cx, cz });
    assert.deepEqual(near.data.blocks, chunk.blocks);
    assert.deepEqual(near.data.flow, chunk.flow);
    assert.deepEqual(near.data.waterBounds, chunk.waterBounds);

    const cells = 8;
    const start = index => (Math.floor((index + 0.5) * CHUNK_SIZE / spacing) - cells / 2) * spacing;
    const x0 = start(cx), z0 = start(cz);
    const far = await generate(guest, 'FarTerrainWorker', { type: 'tile', x0, z0, spacing, cells, refineRidges: true });
    const heights = new Int16Array((cells + 2) ** 2), kinds = new Uint8Array(heights.length);
    sampleFarTile(generator, x0, z0, spacing, cells, heights, kinds, 0, cells + 2, null, false, true);
    assert.deepEqual(far.heights, heights);
    assert.deepEqual(far.kinds, kinds);
    return chunk;
}

// Profil górski ma tu pasmo, wcześniejszy profil 346 miał niziny.
const chunk = await checkWorkers(alpine.generator, legacyRemote, 160, 392, 32);
const oldChunk = new Chunk(chunk.cx, chunk.cz);
previous.generateChunk(oldChunk);
assert.notDeepEqual(chunk.blocks, oldChunk.blocks);

// Przekrój rzeczywistej rzeki z 1.56. Koryto musi być identyczne po
// wczytaniu starego świata, nawet jeśli gracz dotrze tu pierwszy raz.
const section = [];
for (let x = 192; x < 208; x++) {
    const { height, water } = alpine.generator.compute(x, -71);
    if (water > height) section.push([x, height, water]);
}
assert.deepEqual(section, [[199, 101, 102], [200, 100, 102], [201, 100, 102], [202, 100, 102], [203, 101, 102]]);
const original = await checkWorkers(alpine.generator, legacyRemote, 12, -5, 2);
const changed = await checkWorkers(rivers.generator, remote, 12, -5, 2);
assert.notDeepEqual(original.blocks, changed.blocks);
const shore = await checkWorkers(banks.generator, shoreRemote, 12, -5, 2);
assert.deepEqual(shore.flow, changed.flow);
for (const river of [original, changed, shore]) {
    assert.ok(river.flow?.some(value => value !== 0), 'Wybrany chunk musi zawierać nurt');
}

// Profil wybrzeża zachowuje koryto w głębi lądu. Przy morzu oba wątki
// muszą z kolei użyć profilu gospodarza nawet po ponownym wczytaniu świata.
const inland = new Chunk(shore.cx, shore.cz);
coast.generator.generateChunk(inland);
assert.deepEqual(inland.flow, shore.flow);
assert.deepEqual(inland.blocks, shore.blocks);
const sea = await checkWorkers(coast.generator, coastRemote, -36, 6, 2);
assert.ok(sea.waterBounds?.some(value => value !== 0), 'Wybrany chunk musi obejmować morze');

// Zapis utrwala bloki, a po odczycie generator sam odtwarza m.in. nurt.
// Marker nad wodą sprawdza, że gra nie zastąpiła zapisu świeżym terenem.
for (const [{ saved, storage }, sample] of [[alpine, original], [rivers, changed], [banks, shore], [coast, sea]]) {
    const { cx, cz } = sample;
    sample.setId(9, 140, 9, getBlockId('terracotta'));
    await storage.saveWorldAndChunks(saved, [sample]);
    const [info] = await storage.listWorlds();
    const blocks = (await storage.loadChunks(info.id)).get(`${cx},${cz}`);
    const cache = new ChunkGenerationData(info.terrain, info.seed, undefined, info.naturalTrees);
    const restored = cache.generate(cx, cz, blocks);
    assert.ok(restored.modified && !restored.invalidSaved);
    for (const field of ['blocks', 'flow', 'flowBounds', 'waterBounds', 'biomes', 'habitats', 'tint']) {
        assert.deepEqual(restored[field], sample[field], `${info.terrain}: wczytanie zmieniło ${field}`);
    }
}
console.log('OK: profile górskie i wybrzeża, koryto z 1.56, zapis, reset generatora, zgodność gości i oba wątki.');
