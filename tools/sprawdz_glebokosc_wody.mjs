// Water depth as delivered to the real chunk and region meshes, without a GPU.
// node tools/sprawdz_glebokosc_wody.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/rendering/TextureAtlas.js')) return {
            format: 'module', shortCircuit: true, source: `
                export const blockAtlasTexture=null,atlasAverageTexture=null;
                export const atlasReady=Promise.resolve({tileSize:16,mipmaps:false}),atlasAveragesReady=Promise.resolve();
                export const getTileColors=()=>[],getAtlasAverage=()=>null;
                export const getAtlasUV=()=>({uMin:0,uMax:1,vMin:0,vMax:1});
                export const ATLAS_COLUMNS=16,ATLAS_ROWS=16,ATLAS_TILES={water:{x:0,y:0}};`
        };
        return next(url, url.endsWith('.js') && /\/(src|lib\/three|assets\/models)\//.test(url)
            ? { ...context, format: 'module' } : context);
    }
});

const THREE = await import('three');
const { Chunk } = await import('../src/world/Chunk.js');
const { CHUNK_SIZE: S, WATER_SURFACE } = await import('../src/config.js');
const { WATER_SOURCE_ID: water, getBlockId, waterIdForLevel } = await import('../src/blocks/BlockRegistry.js');
const { buildChunkGeometry } = await import('../src/rendering/ChunkMesher.js');
const { waterMaterial } = await import('../src/rendering/BlockRenderData.js');
const { RegionBatches } = await import('../src/rendering/RegionBatches.js');

const chunks = new Map();
const world = { getChunk: (cx, cz) => chunks.get(`${cx},${cz}`), experiments: { bushyGrass: false } };
const mesh = chunk => buildChunkGeometry(chunk, world, { terrain: true, plants: false });
const encode = depth => Math.round(Math.min(16, depth) * 255 / 16);
const stone = getBlockId('stone');
const y = 24;

// Read by material index and vertex coordinates so the same checks apply to
// merged regions. Count each vertex once, even on a shared triangle diagonal.
function depthsAt(geometry, x, z, minY) {
    const { surfaceProfile, plantMotion, position } = geometry.attributes;
    assert.equal(surfaceProfile.normalized, false);
    assert.ok(surfaceProfile.array instanceof Uint8Array);
    const indices = new Set();
    for (const group of geometry.groups) {
        if (group.materialIndex !== 2) continue;
        for (let i = group.start; i < group.start + group.count; i++) indices.add(geometry.index.getX(i));
    }
    const depths = [];
    for (const i of indices) {
        assert.equal(surfaceProfile.getX(i), 0);
        if (plantMotion.getY(i) !== 1) {
            assert.equal(surfaceProfile.getY(i), 0, 'Sides and bottoms keep the default value');
        } else if (position.getX(i) === x && position.getZ(i) === z && position.getY(i) >= minY) {
            depths.push(surfaceProfile.getY(i));
        }
    }
    return depths;
}

const column = new Chunk(0, 0);
chunks.set('0,0', column);
function checkColumn(top, expected) {
    const geometry = mesh(column);
    assert.deepEqual(depthsAt(geometry, 4, 4, top), [encode(expected)]);
    geometry.dispose();
}

column.setId(4, 0, 4, waterIdForLevel(7));
checkColumn(0, WATER_SURFACE / 8);
for (let h = 0; h <= y; h++) column.setId(4, h, 4, water);
checkColumn(y, 16);
column.setId(4, y - 5, 4, stone);
column.setId(4, y - 1, 4, getBlockId('water_milfoil'));
column.setId(4, y, 4, getBlockId('water_lily'));
checkColumn(y, 4 + WATER_SURFACE);
column.setId(4, y - 1, 4, 0);
checkColumn(y, WATER_SURFACE);
column.setId(4, y, 4, waterIdForLevel(3));
checkColumn(y, WATER_SURFACE * 5 / 8);

// Two flat pools at the same XZ, only the lower one is in the river.
column.setId(4, y, 4, water);
column.setId(4, y + 6, 4, water);
column.flow = new Int8Array(S * S * 2);
column.flowBounds = new Uint16Array(S * S * 2);
const cell = 4 * S + 4;
column.flow[cell * 2] = 32;
column.flowBounds[cell] = column.flowBounds[cell + S * S] = y + 1;
const pools = mesh(column);
const { uv, position, plantMotion } = pools.attributes;
for (const h of [y, y + 6]) {
    const at = Array.from({ length: uv.count }, (_, i) => i)
        .filter(i => position.getY(i) === h + WATER_SURFACE && plantMotion.getY(i) === 1);
    assert.equal(at.length, 4);
    for (const i of at) assert.equal(uv.getX(i) > 0.51, h === y);
}
pools.dispose();

// Give the diagonal chunk a deeper bed than the hidden-layer cutoff of the
// opposite chunk. All four vertices must still meet at exactly the same depth.
for (let cz = -1; cz <= 2; cz++) for (let cx = -1; cx <= 2; cx++) {
    const chunk = new Chunk(cx, cz);
    chunk.blocks.fill(stone, 0, y * S * S);
    chunk.blockCount = y * S * S;
    chunk.maxY = y;
    chunk.updateSolidBelow();
    chunks.set(`${cx},${cz}`, chunk);
}
const members = [];
for (const [cx, cz, below] of [[0, 0, 0], [1, 0, 1], [0, 1, 1], [1, 1, 12]]) {
    const chunk = world.getChunk(cx, cz);
    for (let h = y - below; h <= y; h++) chunk.setId(cx ? 0 : S - 1, h, cz ? 0 : S - 1, water);
    members.push(chunk);
}
const expected = encode(WATER_SURFACE + (0 + 1 + 1 + 12) / 4);
const batches = new RegionBatches(new THREE.Scene(), [null, null, waterMaterial]);
for (const chunk of members) {
    chunk.mesh = new THREE.Mesh(mesh(chunk), batches.materials);
    assert.deepEqual(depthsAt(chunk.mesh.geometry, (1 - chunk.cx) * S, (1 - chunk.cz) * S, y), [expected]);
    batches.changed(chunk);
}
const region = batches.regionOf(members[0]);
batches.fold(region);
assert.deepEqual(depthsAt(region.mesh.geometry, S, S, y), Array(4).fill(expected));
batches.dispose();
for (const chunk of members) chunk.mesh.geometry.dispose();

const shader = { ...THREE.ShaderLib.lambert, uniforms: {} };
waterMaterial.onBeforeCompile(shader, { capabilities: { isWebGL2: true } });
assert.match(shader.vertexShader, /vSurfaceProfile\s*=\s*surfaceProfile\s*;/);
assert.match(shader.fragmentShader, /varying vec2 vSurfaceProfile;/);
assert.deepEqual(waterMaterial.defaultAttributeValues.surfaceProfile, [0, 0]);
console.log('OK: głębokość wody — poziomy, dno, rośliny, edycje, szwy, regiony i atrybut shadera.');
