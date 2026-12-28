// node tools/sprawdz_lasy_zapisu.mjs — bez przeglądarki i bez zapisów gracza.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { memoryDatabase } from './fixtures/memory-database.mjs';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/player/skin.js')) return { format: 'module', shortCircuit: true,
            source: 'export const skinTexture = null, skinDataURL = () => null;' };
        if (url.endsWith('/src/rendering/TextureAtlas.js')) return { format: 'module', shortCircuit: true, source: `
            import { Color } from 'three';
            export const blockAtlasTexture=null, atlasAverageTexture=null;
            export const atlasReady=Promise.resolve({tileSize:16}), atlasAveragesReady=Promise.resolve();
            export const getTileColors=()=>[], getAtlasAverage=()=>new Color(), getTileMask=()=>null;
            export const getAtlasUV=()=>({uMin:0,uMax:1,vMin:0,vMax:1});
            export const ATLAS_COLUMNS=16, ATLAS_ROWS=16, ATLAS_TILE_SIZE=16, ATLAS_TILES={water:{x:0,y:0}};
        ` };
        return next(url, url.endsWith('.js') ? { ...context, format: 'module' } : context);
    }
});
const { Scene } = await import('three');
const { WorldStorage, createWorldInfo } = await import('../src/storage/WorldStorage.js');
const { World } = await import('../src/world/World.js');
const { ChunkGenerationData } = await import('../src/world/ChunkGenerationData.js');
const { FarTerrain } = await import('../src/world/FarTerrain.js');
const { createFarVegetationJob } = await import('../src/world/farVegetation.js');
const { buildTree } = await import('../src/world/trees/TreeShapes.js');
const { createTreeShowcasePlan } = await import('../src/world/trees/TreeShowcase.js');
const { plantTree } = await import('../src/world/trees/plantTree.js');
const { AIR_ID } = await import('../src/blocks/BlockRegistry.js');
const { NetClient } = await import('../src/net/NetClient.js');
const { NetHost } = await import('../src/net/NetHost.js');
const { MSG, PROTOCOL_VERSION, registryFingerprint } = await import('../src/net/protocol.js');

// Oba moduły workera działają bez oddzielnego wątku. Przekazujemy im oryginalne
// komunikaty z World i FarTerrain, również po restarcie streamingu.
async function workerPort(name) {
    const port = { postMessage: data => scope.onmessage({ data }), terminate() {} };
    const scope = globalThis.self = { postMessage: data => port.onmessage?.({ data }) };
    await import(`../src/world/${name}.js`);
    return { port, scope };
}
const near = await workerPort('ChunkGenerationWorker');
const far = await workerPort('FarTerrainWorker');
function compareWorkers(world, expected) {
    globalThis.self = near.scope;
    world.enableChunkStreaming({ workerFactory: () => near.port });
    assert.ok(world.generation.start());
    near.scope.postMessage({ type: 'ready' });
    assert.ok(world.generation.request(-3, -5));
    assert.deepEqual(world.generation.take(-3, -5).blocks, expected);

    globalThis.self = far.scope;
    let tile;
    far.port.onmessage = ({ data }) => { tile = data; };
    FarTerrain.prototype.onWorkerMessage.call({ world, sendPalette() {} }, { worker: far.port }, { type: 'ready' });
    const x0 = -48, z0 = -80, cells = 8, spacing = 2;
    far.port.postMessage({ type: 'tile', x0, z0, cells, spacing, vegetation: true, id: 1 });
    const foliage = createFarVegetationJob(world.generator, x0, z0, cells * spacing, spacing,
        tile.heights, tile.kinds, cells).step().data;
    assert.ok(foliage.length > 0);
    assert.deepEqual(tile.vegetation, foliage);
    return tile.vegetation;
}

function comparePeers(world, worldInfo) {
    const host = {
        game: { world, worldInfo, player: { getState: () => ({ x: 0 }) }, time: { getState: () => ({}) } },
        guestList: [], chestOwners: [], state: { systems: {}, snapshot: () => [] },
        players: { add() {} }, skin() {}, playerMessage() {}, raftList: () => [], modifiedKeys: () => [],
        reject: guest => guest.rejected = true
    };
    const hello = { protocol: PROTOCOL_VERSION, registry: registryFingerprint(), id: '0123456789abcdef' };
    for (const supports of [false, true]) {
        const guest = { connection: { send(message) { if (message.t === MSG.WELCOME) guest.welcome = message; } } };
        NetHost.prototype.hello.call(host, guest, supports ? { ...hello, supportsNaturalTrees: true } : hello);
        if (world.generator.naturalTrees && !supports) {
            assert.ok(guest.rejected && !guest.welcome);
        } else {
            const info = NetClient.prototype.worldInfo.call(guest);
            assert.equal(info.naturalTrees, world.generator.naturalTrees);
        }
    }
}

const seed = 2138286349;
for (const terrain of ['realistic', 'realistic-346']) {
    const storage = new WorldStorage(memoryDatabase());
    const current = createWorldInfo('Nowy', seed, terrain);
    const legacy = { ...current, id: 'dawny' };
    delete legacy.naturalTrees;
    await storage.saveWorldAndChunks(legacy, []);
    await storage.saveWorldAndChunks(current, []);
    const saved = await storage.listWorlds();
    const chunks = [], silhouettes = [];
    for (const original of [legacy, current]) {
        const info = saved.find(record => record.id === original.id);
        const natural = original === current;
        assert.equal(info.naturalTrees, natural ? true : undefined);
        assert.equal(info.terrain, terrain);
        const world = new World(new Scene(), info.seed, new Map(), info.terrain, { naturalTrees: info.naturalTrees });
        assert.equal(world.generator.naturalTrees, natural);
        // Ta sama pozycja i gatunek w obu wersjach lasu, inne gałęzie i liście.
        const forest = world.generator.forests;
        const tree = forest.treeAt(-9, -20);
        assert.equal(tree.naturalTrees, info.naturalTrees);
        assert.deepEqual(forest.descriptorAt(-9, -20), { ...tree, shape: null });
        assert.deepEqual(tree.shape, buildTree(tree.species, tree.seed, tree.size, natural));
        assert.deepEqual([tree.x, tree.z, tree.species], [-33, -79, terrain === 'realistic' ? 'pine' : 'linden']);
        // Namorzyn i palma przechodzą drugą ścieżką, przez openTree.
        const grid = terrain === 'realistic' ? [-4495, -7916] : [-6245, 7224];
        const open = forest.treeAt(...grid);
        assert.ok(Object.hasOwn(open, 'wade'));
        assert.equal(open.naturalTrees, info.naturalTrees);
        assert.deepEqual(forest.descriptorAt(...grid), { ...open, shape: null });
        assert.deepEqual(open.shape, buildTree(open.species, open.seed, open.size, natural));
        const cache = new ChunkGenerationData(terrain, seed, { zones: 0 }, info.naturalTrees);
        const { blocks } = cache.generate(-3, -5);
        assert.equal(cache.resets, 1);
        assert.equal(cache.generator.naturalTrees, natural);
        assert.deepEqual(cache.generator.forests.treeAt(-9, -20), tree);
        silhouettes.push(compareWorkers(world, blocks));
        comparePeers(world, info);
        chunks.push(blocks);
        world.dispose();
    }
    assert.notDeepEqual(chunks[0], chunks[1]);
    assert.notDeepEqual(silhouettes[0], silhouettes[1]);
}
delete globalThis.self;

// W dawnym świecie nowo posadzone drzewa i jawny pokaz korzystają z nowej bryły.
const plan = { mode: 'forest', species: 'oak', count: 1, seed };
const oldTree = createTreeShowcasePlan(plan).specimens[0];
const specimen = createTreeShowcasePlan({ ...plan, naturalTrees: true }).specimens[0];
assert.notDeepEqual(specimen.shape.blocks, oldTree.shape.blocks);
const empty = { getBlockId: () => AIR_ID, getBlock: () => 'air', setBlock() {} };
assert.deepEqual(plantTree(empty, 0, 64, 0, specimen.species, specimen.seed, specimen.size), specimen.shape);
console.log('OK: zapis lasu, dwa generatory, reset, bliskie i dalekie drzewa, goście, sadzonki i pokaz.');
