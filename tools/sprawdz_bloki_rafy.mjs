// Prawdziwe bloki, świat, zapis i interakcje. Bez wczytywania bitmap.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/rendering/TextureAtlas.js')) return {
            format: 'module', shortCircuit: true, source: `
                import { Color } from 'three';
                export const blockAtlasTexture=null,atlasAverageTexture=null;
                export const atlasReady=Promise.resolve({tileSize:16,mipmaps:false}),atlasAveragesReady=Promise.resolve();
                export const getTileColors=()=>[],getAtlasAverage=()=>new Color(.4,.5,.6);
                export const getAtlasUV=()=>({uMin:0,uMax:1,vMin:0,vMax:1});
                export const ATLAS_COLUMNS=16,ATLAS_ROWS=16,ATLAS_TILES={water:{x:0,y:0}};`
        };
        return next(url, url.endsWith('.js') && /\/(src|assets|lib)\//.test(url)
            ? { ...context, format: 'module' } : context);
    }
});

const { World } = await import('../src/world/World.js');
const { farSurfaceId } = await import('../src/world/SavedChunkSurface.js');
const { GameInteraction } = await import('../src/game/GameInteraction.js');
const { Inventory } = await import('../src/game/Inventory.js');
const { BlockBreaker } = await import('../src/interaction/BlockBreaker.js');
const { itemExists } = await import('../src/items/ItemRegistry.js');
const { getBlockId, getWaterLevel, getLiquidKindId, isSolidId, isOpaqueId, isLiquidId,
    isWaterloggedPlantId, getRiverPlant, canPlantStay, getDropType, CREATIVE_BLOCKS } =
    await import('../src/blocks/BlockRegistry.js');

function fixture(savedChunks = new Map()) {
    return Object.assign(Object.create(World.prototype), {
        chunks: new Map(), savedChunks, dirtyChunks: new Set(), unsavedChunks: new Set(), version: 0,
        generator: { generateChunk() {} },
        light: { initChunk() {}, blockChanged() {}, takeChangedChunks() {} }
    });
}

const marine = ['coral_branch', 'coral_fan', 'coral_table', 'coral_tube', 'kelp_stem', 'kelp_tip', 'sea_grass'];
assert.deepEqual(marine.map(getBlockId), [16315, 16316, 16317, 16318, 16319, 16320, 16321]);
const water = getBlockId('water');
const world = fixture();
const game = Object.assign(Object.create(GameInteraction.prototype), {
    inventory: Inventory.load({}, 'creative'), mode: 'creative'
});
const before = JSON.stringify(game.inventory.data);
for (const [x, type] of marine.entries()) {
    const id = getBlockId(type);
    assert.ok(isWaterloggedPlantId(id) && isLiquidId(id) && !isSolidId(id) && !isOpaqueId(id));
    assert.equal(getWaterLevel(id), 0);
    assert.equal(getLiquidKindId(id), water);
    assert.equal(farSurfaceId(id), water);
    assert.equal(getRiverPlant(id).kind, type);
    assert.equal(getDropType(type), null);
    assert.ok(!itemExists(type) && !CREATIVE_BLOCKS.includes(type));
    game.pickBlock(type);
    for (const floor of ['sand', 'gravel', 'stone', 'limestone', 'slate', 'granite', 'sandstone', 'basalt']) {
        assert.ok(canPlantStay(id, getBlockId(floor), water));
    }
    assert.ok(!canPlantStay(id, water, water));
    assert.equal(canPlantStay(id, getBlockId('kelp_stem'), water), type.startsWith('kelp_'));
    assert.ok(!canPlantStay(id, getBlockId('kelp_tip'), water));
    world.setBlock(x, 49, 0, 'limestone');
    world.setBlock(x, 50, 0, type);
    world.setBlock(x, 51, 0, 'water');
}
assert.equal(JSON.stringify(game.inventory.data), before);

const restored = fixture(new Map([['0,0', world.getChunk(0, 0).blocks.slice()]]));
restored.generateChunk(0, 0);
const breaker = new BlockBreaker(restored);
for (const [x, type] of marine.entries()) {
    assert.equal(restored.getBlock(x, 50, 0), type);
    assert.ok(breaker.breakBlock({ hit: true, block: { x, y: 50, z: 0, type } }));
    assert.equal(restored.getBlock(x, 50, 0), 'water');
    assert.equal(restored.getBlock(x, 51, 0), 'water');
    world.setBlock(x, 49, 0, null);
    assert.equal(world.getBlock(x, 50, 0), 'water');
}

// Po odcięciu środka znika tylko górna część. Po usunięciu dna cały pęd.
world.setBlock(-1, 49, -1, 'basalt');
for (let y = 50; y <= 60; y++) world.setBlock(-1, y, -1, y === 60 ? 'kelp_tip' : 'kelp_stem');
world.setBlock(-1, 54, -1, null);
for (let y = 54; y <= 60; y++) assert.equal(world.getBlock(-1, y, -1), 'water');
for (let y = 50; y < 54; y++) assert.equal(world.getBlock(-1, y, -1), 'kelp_stem');
world.setBlock(-1, 49, -1, null);
for (let y = 50; y < 54; y++) assert.equal(world.getBlock(-1, y, -1), 'water');
console.log('OK: 7 modeli dna, woda, zapis, podłoże i podparcie pięter listownicy.');
