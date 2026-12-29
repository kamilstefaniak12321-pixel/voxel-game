// Rzeczywiste siatki wysoko nad zerem, po ujemnej stronie mapy.
// Kamera tafli wody i kamera główna mają niezależne wyniki widoczności.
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
const { buildChunkGeometry } = await import('../src/rendering/ChunkMesher.js');
const { RegionBatches, FOLD_DELAY } = await import('../src/rendering/RegionBatches.js');
const { TerrainSectors } = await import('../src/rendering/TerrainSectors.js');
const { Chunk } = await import('../src/world/Chunk.js');
const { CHUNK_SIZE } = await import('../src/config.js');
const { getBlockId } = await import('../src/blocks/BlockRegistry.js');

const scene = new THREE.Scene(), sectors = new TerrainSectors(scene);
const batches = new RegionBatches(scene, [], sectors);
const a = new Chunk(-2, 0), b = new Chunk(-1, 0);
const world = { getChunk: (cx, cz) => [a, b].find(c => c.cx === cx && c.cz === cz) };
const bounds = mesh => mesh.geometry.userData.terrainBounds;
for (const chunk of [a, b]) {
    chunk.setId(6, 185, 7, getBlockId('dirt'));
    chunk.setId(6, 186, 7, getBlockId('tall_grass'));
    chunk.setId(7, 185, 7, getBlockId('water'));
    chunk.setId(7, 187, 7, getBlockId('oak_leaves'));
}
for (const chunk of [a, b]) {
    for (const plants of [false, true]) {
        const geometry = buildChunkGeometry(chunk, world, { terrain: !plants, plants });
        const mesh = new THREE.Mesh(geometry);
        mesh.position.set(chunk.cx * CHUNK_SIZE, 0, 0);
        sectors.add(mesh, chunk.cx, chunk.cz);
        const box = new THREE.Box3().setFromBufferAttribute(geometry.attributes.position);
        box.translate(mesh.position).expandByScalar(2);
        assert.ok(bounds(mesh).equals(box), 'Dokładna obwiednia wraz z zapasem na animacje');
        chunk[plants ? 'plantMesh' : 'mesh'] = mesh;
    }
    batches.changed(chunk);
}

const camera = new THREE.PerspectiveCamera(35, 1, .1, 1000);
camera.position.set(0, 186, 20);
const other = camera.clone();
other.position.x = -26;
const sphere = a.mesh.geometry.boundingSphere.clone();
const visible = mesh => mesh.parent.visible && mesh.visible && mesh.layers.test(camera.layers);
sectors.cull(camera);
const frustum = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
assert.ok(a.mesh.parent.visible && frustum.intersectsObject(a.mesh), 'Sam test sektora i kuli przepuściłby obiekt');
assert.ok(!visible(a.mesh) && !visible(a.plantMesh));
assert.ok(a.mesh.visible && a.plantMesh.visible, 'Obwiednie nie sterują zasięgiem roślin ani sklejaniem');
sectors.cull(other);
assert.ok(visible(a.mesh) && visible(a.plantMesh) && !visible(b.mesh));
assert.ok(sphere.equals(a.mesh.geometry.boundingSphere), 'Stały środek sortowania wody');
sectors.cull(camera);
a.plantMesh.geometry.attributes.position.needsUpdate = true;
sectors.cull(camera);
assert.ok(visible(a.plantMesh), 'Zmiana pozycji przez animację przywraca test kuli');
a.plantMesh.visible = false;
sectors.showAll();
assert.ok(!a.plantMesh.visible && visible(a.mesh) && visible(b.mesh));

// Po upływie budżetu przenosimy sklejenie regionu na spokojniejszą
// klatkę. Przy ciągłym obciążeniu kolejka nadal robi postęp.
batches.update(FOLD_DELAY + .1, 0, 0, -Infinity);
const region = batches.regionOf(a);
assert.ok(!region.mesh && visible(a.mesh) && visible(b.mesh));
for (let i = 0; i < 10 && !region.mesh; i++) batches.update(.016, 0, 0, -Infinity);
assert.ok(region.mesh && batches.stats.delayedFrames > 0);
assert.ok(bounds(region.mesh).equals(bounds(a.mesh).clone().union(bounds(b.mesh))));
assert.ok(!a.mesh.visible && !b.mesh.visible);
const geo = region.mesh.geometry;
const attributes = [...Object.values(geo.attributes), geo.index];
const bytes = attributes.reduce((sum, attr) => sum + attr.array.byteLength, 0);
assert.equal(batches.stats.generatedBytes, bytes);
assert.equal(batches.stats.lastFoldBytes, bytes);
for (const attr of attributes) attr.onUploadCallback();
assert.equal(geo.attributes.position.array, null);
sectors.cull(camera);
assert.ok(!visible(region.mesh), 'Sklejony region wypada z kadru także po zwolnieniu buforów');
sectors.cull(other);
assert.ok(visible(region.mesh) && !a.mesh.visible && !b.mesh.visible);
sectors.cull(camera);
const old = region.mesh;
batches.setEnabled(false);
assert.ok(!old.parent && old.layers.test(camera.layers), 'Odłączany mesh odzyskuje swoją warstwę');
sectors.cull(other);
assert.ok(visible(a.mesh) && !visible(b.mesh));
sectors.dispose();
assert.ok(b.mesh.layers.test(camera.layers));
console.log('OK: granice terenu, roślin i regionów, kamery, animacja, budżet i liczba bajtów.');
