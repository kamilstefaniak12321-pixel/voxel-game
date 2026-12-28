// Geometria modeli bez GPU. Atlas zastępujemy pojedynczym kafelkiem UV 0..1.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/rendering/TextureAtlas.js')) return {
            format: 'module', shortCircuit: true, source: `
                export const blockAtlasTexture=null,atlasAverageTexture=null,getTileMask=()=>null;
                export const atlasReady=Promise.resolve({tileSize:16,mipmaps:false}),atlasAveragesReady=Promise.resolve();
                export const getTileColors=()=>[],getAtlasAverage=()=>null;
                export const getAtlasUV=()=>({uMin:0,uMax:1,vMin:0,vMax:1});
                export const ATLAS_COLUMNS=16,ATLAS_ROWS=16,ATLAS_TILES={water:{x:0,y:0}};`
        };
        return next(url, url.endsWith('.js') ? { ...context, format: 'module' } : context);
    }
});

const { Vector3 } = await import('three');
const { CarpenterTableRenderer } = await import('../src/rendering/CarpenterTableRenderer.js');
const { SewingTableRenderer } = await import('../src/rendering/SewingTableRenderer.js');
const { pileGeometry } = await import('../src/rendering/WoodpileRenderer.js');
const { CHEST_PART_BOXES, CHEST_FACES } = await import('../src/rendering/ChestGeometry.js');
const { RAFT_MODEL } = await import('../src/rendering/RaftModel.js');
const { buildFacesGeometry } = await import('../src/rendering/ShapeGeometry.js');

function verify(g) {
    const {position, normal, uv} = g.attributes;
    const size = g.index?.count ?? position.count;
    assert.ok(size > 0 && uv.array.every(n => n >= 0 && n <= 1));
    for (let i = 0; i < size; i += 3) {
        const indices = [i, i + 1, i + 2].map(n => g.index ? g.index.getX(n) : n);
        const triangle = attr => indices.map(n => new Vector3().fromBufferAttribute(attr, n));
        const [a, b, c] = triangle(position);
        const outward = b.sub(a).cross(c.sub(a)).normalize();
        for (const n of triangle(normal)) assert.ok(outward.dot(n) > .999, 'Normalna zgodna z trójkątem');
        const [u, v, w] = indices.map(n => [uv.getX(n), uv.getY(n)]);
        assert.ok(Math.abs((v[0]-u[0])*(w[1]-u[1]) - (v[1]-u[1])*(w[0]-u[0])) > 1e-8, 'Niezerowe pole UV');
    }
    g.computeBoundingBox();
    return g.boundingBox;
}

for (const faces of [RAFT_MODEL.faces, CHEST_FACES]) verify(buildFacesGeometry(faces));
assert.equal(CHEST_PART_BOXES.length, 7, 'Detale wieka nie dodają pól wyboru');
const lock = CHEST_FACES.filter(f => f.vertices.some(p => p[2] === -.5));
assert.equal(lock.length, 5);
assert.ok(lock.every(f => f.uv.every(([u,v]) => u > 16/32 && u < 20/32 && v > 20/32 && v < 24/32)));
const carpenter = new CarpenterTableRenderer({}, null);
const sewing = new SewingTableRenderer({}, null);
for (let count = 1; count <= 24; count++) {
    const bounds = verify(carpenter.pileGeometry('oak_planks', count));
    assert.equal(bounds.max.y, Math.ceil(count / 3) / 16);
    if (count <= 8) assert.equal(verify(sewing.pileGeometry(count)).max.y, count / 16);
    if (count <= 16) for (const axis of ['x', 'z']) {
        const logs = Array.from({length: count}, () => ({wood: 'oak'}));
        assert.equal(verify(pileGeometry({axis, logs})).max.y, Math.ceil(count / 4) / 4);
    }
}
console.log('OK: geometria wyposażenia — normalne, UV zamka i desek, wysokość warstw i obie osie polan.');
