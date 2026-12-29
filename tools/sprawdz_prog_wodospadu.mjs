// node tools/sprawdz_prog_wodospadu.mjs
// Test rzeczywistej siatki na styku tafli i spadającej wody.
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
        return next(url, url.endsWith('.js') && /\/(src|assets|lib)\//.test(url)
            ? { ...context, format: 'module' } : context);
    }
});

const THREE = await import('three');
const { Chunk } = await import('../src/world/Chunk.js');
const { World } = await import('../src/world/World.js');
const { CHUNK_SIZE: S } = await import('../src/config.js');
const { WATER_SOURCE_ID: source, WATER_FALL_MAX, waterIdForLevel, fallingWaterId, getBlockId } =
    await import('../src/blocks/BlockRegistry.js');
const { buildChunkGeometry } = await import('../src/rendering/ChunkMesher.js');
const { WATER_FALL_MARK, WATER_FLOW_UV, waterMaterial } = await import('../src/rendering/BlockRenderData.js');

function faces(chunk, world) {
    const mesh = buildChunkGeometry(chunk, world, { terrain: true, plants: false });
    const { surfaceProfile, uv, position, normal, plantMotion } = mesh.attributes;
    const quads = [];
    for (const group of mesh.groups) {
        if (group.materialIndex !== 2) continue;
        for (let k = group.start; k < group.start + group.count; k += 6) {
            const i = mesh.index.getX(k) & ~3;
            const vertices = [i, i + 1, i + 2, i + 3];
            const xs = vertices.map(v => position.getX(v));
            const zs = vertices.map(v => position.getZ(v));
            const ys = vertices.map(v => position.getY(v));
            const profile = surfaceProfile.getX(i);
            assert(vertices.every(v => surfaceProfile.getX(v) === profile));
            const top = plantMotion.getY(i) === 1;
            const x = Math.floor((Math.min(...xs) + Math.max(...xs) - (top ? 0 : normal.getX(i))) / 2);
            const z = Math.floor((Math.min(...zs) + Math.max(...zs) - (top ? 0 : normal.getZ(i))) / 2);
            const marked = Math.abs((uv.getY(i) - 0.5) / WATER_FLOW_UV - WATER_FALL_MARK) < 1e-4;
            quads.push({ x, z, y: Math.floor(Math.min(...ys)), top, profile, depth: surfaceProfile.getY(i),
                dx: normal.getX(i), dz: normal.getZ(i),
                fall: marked ? Math.round((uv.getX(i) - 0.5) / WATER_FLOW_UV * WATER_FALL_MAX) : null });
        }
    }
    mesh.dispose();
    return quads;
}

// Strumień położony przez gracza. Nad spadkiem może być zarówno
// źródło, jak i dowolna wysokość płynącej wody. Pełny blok za
// granicą sąsiedniego chunka zamyka dokładnie jeden bok.
for (const [dx, dz, bit] of [[-1, 0, 1], [1, 0, 2], [0, -1, 4], [0, 1, 8]]) {
    const x = dx < 0 ? 0 : S - 1, z = dz < 0 ? 0 : S - 1;
    const chunk = new Chunk(0, 0), neighbor = new Chunk(dx, dz);
    const world = { getChunk: (cx, cz) => cx === dx && cz === dz ? neighbor : null };
    neighbor.setId(x + dx - dx * S, 8, z + dz - dz * S, getBlockId('stone'));
    chunk.setId(x, 7, z, fallingWaterId(1));
    for (let level = 0; level <= 7; level++) {
        chunk.setId(x, 8, z, waterIdForLevel(level));
        const water = faces(chunk, world);
        const top = water.find(q => q.top && q.y === 8);
        assert.equal(top.profile, (15 ^ bit) << 4);
        assert(top.depth > 0 && top.fall === null, 'Zachowano głębokość i UV nurtu na tafli');
        assert.equal(water.filter(q => q.y === 8 && q.fall === 0).length, 3);
        assert.equal(water.filter(q => q.y === 7 && q.fall === 1).length, 4);
    }
    // Po zasypaniu odpływu nie może zostać smuga. Także pełna kolumna
    // zwykłej wody nie jest spadkiem.
    for (const id of [source, getBlockId('stone')]) {
        chunk.setId(x, 7, z, id);
        assert(faces(chunk, world).every(q => q.profile === 0 && q.fall === null));
    }
}

// Dekoracyjna ściana ze źródeł nie spada, chociaż ma pełną widoczną
// ścianę i dotyka sąsiedniej kaskady.
{
    const chunk = new Chunk(0, 0);
    for (let y = 5; y <= 10; y++) {
        chunk.setId(8, y, 8, source);
        chunk.setId(9, y, 8, y === 10 ? source : fallingWaterId(10 - y));
    }
    const water = faces(chunk, { getChunk: () => null });
    const wall = water.filter(q => q.x === 8);
    assert(wall.length > 0 && wall.every(q => q.profile === 0 && q.fall === null));
    assert(water.some(q => q.x === 9 && q.top && q.profile === 14 << 4));
}

// Próg naturalnej rzeki z 1.58.0 na granicy dwóch chunków.
const world = new World(new THREE.Scene(), 42, new Map(), 'realistic-rivers', { naturalTrees: true });
world.fluids.now = () => 0;
try {
    for (let cz = -76; cz <= -74; cz++) for (let cx = 136; cx <= 138; cx++) world.generateChunk(cx, cz);
    for (let i = 0; i < 250; i++) {
        world.fluids.update(0.1, 1);
        const stats = world.fluids.stats();
        if (!stats.scans && !stats.pending) break;
    }
    const chunk = world.getChunk(137, -75);
    const waterfall = faces(chunk, world);
    const z = -1192 - chunk.cz * S;
    const rim = waterfall.find(q => q.x === 0 && q.z === z && q.top && q.y === 130);
    assert.equal(rim.profile, 2 << 4, 'Woda przelewa się tylko w kierunku +X');
    assert.equal(world.getBlockId(2192, 130, -1192), waterIdForLevel(1));
    for (let n = 0; n < 10; n++) {
        const side = waterfall.find(q => q.x === 0 && q.z === z && q.dx === 1 && q.y === 130 - n);
        assert.equal(side.fall, n, 'Ciągły spadek od progu do sadzawki');
    }
} finally {
    world.dispose();
}

const shader = { ...THREE.ShaderLib.lambert, uniforms: {} };
waterMaterial.onBeforeCompile(shader, { capabilities: { isWebGL2: true } });
assert.match(shader.fragmentShader, /if \(fallSide \|\| \(fallTop && frozen < 1\.0\)\)/,
    'Spadek płynie bez przerwy, na progu nie rysujemy smug przez lód');
assert.match(shader.fragmentShader, /waterfallPixel\(uCloudNoise, sheet, depth, uTime, fallColor\)/);
console.log('OK: ciągłość wodospadu od progu, cztery kierunki, osiem poziomów, granice chunków i naturalny spadek.');
