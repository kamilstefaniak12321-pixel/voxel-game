// Checks real water vertices, including sides and four chunks sharing a corner.
// node tools/sprawdz_odleglosc_od_morza.mjs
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
const { Chunk } = await import('../src/world/Chunk.js');
const { BIOME_INDEX } = await import('../src/world/terrain/Biomes.js');
const { CHUNK_SIZE: S, WATER_SURFACE, COAST_SURF_RANGE: range } = await import('../src/config.js');
const { getBlockId, WATER_SOURCE_ID: water, waterIdForLevel } = await import('../src/blocks/BlockRegistry.js');
const { buildChunkGeometry } = await import('../src/rendering/ChunkMesher.js');
const { buildSurfDistance } = await import('../src/rendering/SurfDistance.js');

const level = 24, stone = getBlockId('stone');
const world = Object.assign(Object.create(World.prototype), {
    chunks: new Map(), generator: { seaLevel: level }, experiments: { bushyGrass: false },
    generateChunk: World.prototype.getChunk, light: { blockChanged() {} }, applyLightChanges() {},
    markPlantsDirty() {}, dirtyChunks: new Set(), unsavedChunks: new Set(), fluidDirty: new Map(), version: 0
});

// The headland's nearest point to the origin is (-3, -4), five blocks away.
for (const cz of [-1, 0]) for (const cx of [-1, 0]) {
    const chunk = new Chunk(cx, cz);
    world.chunks.set(world.chunkKey(cx, cz), chunk);
    chunk.biomes = new Uint8Array(S * S);
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
        const land = cx * S + x < -3 && cz * S + z < -4;
        chunk.biomes[z * S + x] = land ? BIOME_INDEX.beach : BIOME_INDEX.sea;
        if (land) chunk.setId(x, level - 1, z, stone);
        chunk.setId(x, level, z, land ? stone : water);
    }
}
const offshore = world.getChunk(0, 0);
offshore.setId(5, level, 4, stone); // An unsupported block must not generate surf.
const encode = distance => Math.round(255 * Math.max(0, 1 - distance / range));
function checkMeshes(impact) {
    let origin = 0, sides = 0, contact = 0;
    for (const chunk of world.chunks.values()) {
        const mesh = buildChunkGeometry(chunk, world, { terrain: true, plants: false });
        const { position, tint, plantMotion } = mesh.attributes;
        assert.ok(tint.normalized && tint.array instanceof Uint8Array);
        const waterGroup = mesh.groups.find(g => g.materialIndex === 2);
        const vertices = new Set(mesh.index.array.slice(waterGroup.start, waterGroup.start + waterGroup.count));
        for (const i of vertices) {
            const x = position.getX(i) + S * chunk.cx, z = position.getZ(i) + S * chunk.cz;
            const top = position.getY(i) === level + WATER_SURFACE;
            const d = Math.hypot(Math.max(0, x + 3), Math.max(0, z + 4));
            const r = top ? encode(d) : 0;
            assert.deepEqual([...tint.array.subarray(i * 4, i * 4 + 4)], [r, r ? impact : 0, 0, 255],
                'Unexpected surf at ' + [x, position.getY(i), z]);
            if (top && !x && !z) origin++;
            if (r && plantMotion.getY(i) < 1) sides++;
            if (r === 255) contact++;
        }
        mesh.dispose();
    }
    assert.equal(origin, 4);
    assert.ok(sides && contact);
}
checkMeshes(0);

// Raise the beach to a cliff and verify invalidation reaches diagonally
// across chunks, even when the edited column is not on their shared edge.
for (let h = 1; h <= 4; h++) {
    world.dirtyChunks.clear();
    assert.ok(world.setBlock(-4, level + h, -5, 'stone'));
    assert.equal(world.dirtyChunks.size, 4);
    assert.equal(buildSurfDistance(offshore, world).impact[0], Math.round(255 * h / 4));
}
world.dirtyChunks.clear();
world.setBlock(-4, level + 5, -5, 'stone');
assert.equal(world.dirtyChunks.size, 1);
const coast = world.getChunk(-1, -1);
for (let z = 0; z < S - 4; z++) for (let x = 0; x < S - 3; x++) {
    for (let h = 1; h <= 4; h++) coast.setId(x, level + h, z, stone);
}
checkMeshes(255);

world.dirtyChunks.clear();
world.setFluidBlock(4, level, 4, waterIdForLevel(1));
world.flushFluidChanges();
assert.deepEqual([...world.dirtyChunks], [offshore], 'Changing flow level does not redraw the coast');

for (const biome of [BIOME_INDEX.lake, BIOME_INDEX.river]) {
    offshore.biomes[0] = biome;
    assert.equal(buildSurfDistance(offshore, world).proximity[0], 0);
    assert.equal(buildSurfDistance(coast, world).proximity[(S + 1) ** 2 - 1], 0);
    offshore.biomes.fill(biome);
    assert.equal(buildSurfDistance(offshore, world), null);
    offshore.biomes.fill(BIOME_INDEX.sea);
}
assert.equal(buildSurfDistance(offshore, { ...world, generator: null }), null);
world.generator.seaLevel++;
assert.equal(buildSurfDistance(offshore, world), null);
console.log('OK: odległość od brzegu, klify, edycje, szwy, wody śródlądowe i ściany boczne.');
