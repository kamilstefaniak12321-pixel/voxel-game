// node tools/sprawdz_bobrowe_bloki.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        return next(url, url.endsWith('.js') && /\/(src|assets|lib)\//.test(url)
            ? { ...context, format: 'module' } : context);
    }
});

// Używamy prawdziwych współrzędnych atlasu. Pomijamy odczyt bitmap i GPU.
globalThis.Image = class {};
globalThis.document = { createElement: () => ({ getContext: () => ({}) }) };
const R = await import('../src/blocks/BlockRegistry.js');
const { itemExists } = await import('../src/items/ItemRegistry.js');
const { World } = await import('../src/world/World.js');
const { shapeVariant, shapeBoxes, rotateBox, boundsOf } = await import('../src/world/ShapeBoxes.js');
const { BlockCracks } = await import('../src/interaction/BlockCracks.js');
const { BlockBreaker } = await import('../src/interaction/BlockBreaker.js');
const { objectSelectionBoxes } = await import('../src/interaction/ObjectSelection.js');
const { buildChunkGeometry } = await import('../src/rendering/ChunkMesher.js');
const { blockRenderData } = await import('../src/rendering/BlockRenderData.js');
const { CHUNK_SIZE } = await import('../src/config.js');

const parts = ['beaver_dam_x', 'beaver_dam_z', 'beaver_crest_x', 'beaver_crest_z',
    'beaver_lodge', 'beaver_slope', 'beaver_roof'];
assert.deepEqual(parts.map(R.getBlockId), [10002, 10003, 10004, 10005, 10006, 10007, 10008]);

function checkBoxes(boxes, type) {
    // Żadna gałąź nie wisi w powietrzu ani nie ma wspólnej ściany
    // z inną bryłą skierowanej w tę samą stronę (migotanie).
    const anchored = new Set(boxes.filter(box => box[1] === 0));
    const contacts = [];
    for (const [i, a] of boxes.entries()) {
        for (let k = 0; k < 3; k++) assert.ok(a[k] >= 0 && a[k] < a[k + 3] && a[k + 3] <= 1, type);
        for (const b of boxes.slice(0, i)) {
            const overlap = [0, 1, 2].map(k => Math.min(a[k + 3], b[k + 3]) - Math.max(a[k], b[k]));
            if (overlap.every(n => n >= 0) && overlap.filter(n => n > 0).length >= 2) contacts.push([a, b]);
            for (let k = 0; k < 6; k++) {
                if (overlap[(k + 1) % 3] > 0 && overlap[(k + 2) % 3] > 0) assert.notEqual(a[k], b[k], type);
            }
        }
    }
    for (let i = 0; i < boxes.length; i++) for (const [a, b] of contacts) {
        if (anchored.has(a) || anchored.has(b)) anchored.add(a).add(b);
    }
    assert.equal(anchored.size, boxes.length, type);
}

for (const type of parts) {
    const id = R.getBlockId(type), def = R.getBlockDefinition(type), data = blockRenderData[id];
    assert.equal(R.getBlockTypeById(id), type);
    assert.ok(R.isSolidId(id) && !R.isOpaqueId(id) && !R.isPassableId(id) && !R.isReplaceableId(id));
    assert.ok(!R.getAttach(id) && !itemExists(type) && !R.CREATIVE_BLOCKS.includes(type));
    assert.ok(itemExists(def.pick) && R.getBreakTime(type) > 0);
    assert.equal(R.getDropType(type), null);
    assert.deepEqual(R.getLoot(type), []);

    // Kora i przekroje muszą być skierowane tak jak w oryginalnym pniu.
    for (const [slot, texture] of def.shapeTextures.entries()) if (texture.block) {
        const log = blockRenderData[R.getBlockId(texture.block)];
        log.uv.forEach((face, i) => assert.deepEqual(data.shapeUv[slot][i][0], face[log.turn[i]]));
    }
    const variants = new Set();
    const collision = shapeBoxes(id, 'collision');
    assert.ok(collision.length >= 1 && collision.length <= 3);
    for (let mask = 0; mask < 8; mask++) {
        const boxes = shapeBoxes(id, 'render', mask);
        assert.ok(boxes.length <= 14 && new Set(boxes.map(box => box[6])).size >= 4);
        variants.add(JSON.stringify(boxes));
        checkBoxes(boxes, type);
        assert.ok(Math.abs(boundsOf(boxes)[4] - boundsOf(collision)[4]) <= 2 / 16);
        if (type.endsWith('_z')) {
            const alongX = shapeBoxes(id - 1, 'render', mask);
            assert.deepEqual(boxes.map(b => b.slice(0, 6)), alongX.map(b => rotateBox(b.slice(0, 6), 'east')));
        }
    }
    assert.ok(variants.size >= 4);

    // Rzeczywisty chunk w ujemnych współrzędnych. Porównujemy każdą
    // bryłę w siatce z pudełkiem używanym przez celownik.
    const world = Object.assign(Object.create(World.prototype), {
        chunks: new Map(), savedChunks: new Map(), dirtyChunks: new Set(), unsavedChunks: new Set(), version: 0,
        experiments: {}, getGrassDetail: () => 0, generator: { generateChunk() {} },
        light: { initChunk() {}, blockChanged() {}, takeChangedChunks() {} }
    });
    const x = -CHUNK_SIZE + parts.indexOf(type), y = 50, z = -1;
    const block = { x, y, z, type };
    assert.ok(world.setBlock(x, y, z, type));
    const mask = shapeVariant(data.shape.kind, x, y, z, world);
    assert.deepEqual(world.collisionBoxes(x, y, z), shapeBoxes(id, 'collision', mask));
    const boxes = shapeBoxes(id, 'render', mask);
    assert.deepEqual(objectSelectionBoxes(world, id, x, y, z), boxes.map(box => box.slice(0, 6)));
    const cracks = new BlockCracks({ add() {} }, { world });
    assert.equal(cracks.describe(block).key, `shape:${id}:${mask}`);
    const mesh = buildChunkGeometry(world.getChunk(-1, -1), world, { terrain: true, plants: false });
    const { position, uv } = mesh.attributes;
    assert.equal(position.count, 24 * boxes.length);
    assert.ok(uv.array.every(v => Number.isFinite(v) && v > 0 && v < 1));
    const origin = [x + CHUNK_SIZE, y, z + CHUNK_SIZE];
    boxes.forEach((box, i) => {
        for (let k = 0; k < 3; k++) {
            const coords = Array.from({ length: 24 }, (_, v) => position.array[72 * i + v * 3 + k] - origin[k]);
            assert.equal(Math.min(...coords), box[k]);
            assert.equal(Math.max(...coords), box[k + 3]);
        }
    });
    mesh.dispose();
    if (type === 'beaver_slope') {
        for (const [turn, [dx, dz]] of [[0, -1], [1, 0], [0, 1], [-1, 0]].entries()) {
            world.setBlock(x + dx, y, z + dz, 'beaver_lodge');
            assert.equal(shapeVariant(data.shape.kind, x, y, z, world) & 3, turn);
            assert.deepEqual(world.collisionBoxes(x, y, z), shapeBoxes(id, 'collision', turn));
            world.setBlock(x + dx, y, z + dz, null);
        }
    }
    assert.ok(new BlockBreaker(world).breakBlock({ hit: true, block }));
    assert.equal(world.getBlock(x, y, z), null);
}
console.log('OK — 7 części tam i żeremi, warianty, słoje, siatka, celownik, kolizje i rozbieranie.');
