// node tools/sprawdz_animacje_kart.mjs
// Dwie kępy turzycy w tym samym buforze ograniczają miejsce na animację.
// Przekroczenie zakresu przy bindGeometry psuło sąsiada już w pierwszej klatce.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Bez DOM. Różne kafelki dla etapów wzrostu ujawnią pozostawienie
// poprzedniego obrazka mimo prawidłowej liczby i wielkości kart.
registerHooks({
    resolve(name, context, next) {
        return next(name === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : name, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/rendering/TextureAtlas.js')) return {
            format: 'module', shortCircuit: true, source: `
                import { WORLD_ATLAS_TILES } from './TextureSheetData.js';
                import { EXTRA_TILES } from './SurfacePatterns.js';
                import { LEAF_TILES } from './LeafPatterns.js';
                export const ATLAS_TILES = {...WORLD_ATLAS_TILES, ...EXTRA_TILES, ...LEAF_TILES};
                export const blockAtlasTexture = null, atlasAverageTexture = null;
                export const atlasReady = Promise.resolve({tileSize:16, mipmaps:false}), atlasAveragesReady = Promise.resolve();
                export const getAtlasAverage = () => null, getTileColors = () => [];
                export const ATLAS_COLUMNS = Math.max(...Object.values(ATLAS_TILES).map(t => t.x+(t.w??1)));
                export const ATLAS_ROWS = Math.max(...Object.values(ATLAS_TILES).map(t => t.y+(t.h??1)));
                export function getAtlasUV(name) {
                    const {x, y, w=1, h=1} = ATLAS_TILES[name];
                    return {uMin:x/ATLAS_COLUMNS, uMax:(x+w)/ATLAS_COLUMNS,
                        vMin:1-(y+h)/ATLAS_ROWS, vMax:1-y/ATLAS_ROWS};
                }`
        };
        return next(url, url.endsWith('.js') ? { ...context, format: 'module' } : context);
    }
});

const { createChunkGeometryJob } = await import('../src/rendering/ChunkMesher.js');
const { PlantAnimations } = await import('../src/rendering/PlantAnimations.js');
const { applyPlantModelLevel } = await import('../src/rendering/PlantModelLevels.js');
const { Chunk } = await import('../src/world/Chunk.js');
const { getBlockId, bushStages } = await import('../src/blocks/BlockRegistry.js');

// Po zbiorze karty zapadnięte w środek owocu mogą pozostać w buforze
// do następnej przebudowy. Porównujemy wszystkie widoczne karty.
function visible(geometry) {
    const { position, uv, normal, plantMotion } = geometry.attributes;
    const cards = [];
    for (let i=0; i<position.count; i+=4) {
        const xyz = position.array.subarray(i*3, (i+4)*3);
        if (xyz.every((value, j) => value === xyz[j%3])) continue;
        cards.push(...xyz, ...uv.array.subarray(i*2, (i+4)*2),
            ...normal.array.subarray(i*3, (i+4)*3), ...plantMotion.array.subarray(i*2, (i+4)*2));
    }
    return cards;
}

function simulate(level, species) {
    const chunk = new Chunk(0,0);
    chunk.skyLight.fill(15);
    const index = chunk.index(7, 5, 6);
    chunk.setId(1, 5, 6, getBlockId('river_sedge'));
    chunk.setId(13, 5, 6, getBlockId('river_sedge'));
    let dirty = false;
    const world = {
        getChunk: (cx,cz) => cx === 0 && cz === 0 ? chunk : null,
        markPlantsDirty: () => { dirty = true; }
    };
    const clips = new PlantAnimations(world, { position:{x:7, y:6, z:6} });
    const bake = () => createChunkGeometryJob(chunk, world, {terrain:false, plants:true}).step().geometry;
    chunk.plantMesh = { geometry:bake() };
    let label, checkNeighbors;
    function publish() {
        dirty = false;
        chunk.plantMesh.geometry.dispose();
        const geometry = chunk.plantMesh.geometry = bake();
        const ranges = geometry.userData.plantAnimationRanges ?? [];
        const { position } = geometry.attributes;
        const x = Array.from({length:position.count}, (_, i) => position.getX(i));
        const first = x.findIndex(n => n > 4);
        const end = x.findIndex(n => n > 10);
        assert.ok(first > 0 && end >= first && end < x.length, label);
        const buffers = Object.entries(geometry.attributes).map(([name, attr]) => {
            const lo = first*attr.itemSize, hi = end*attr.itemSize;
            return {name, attr, lo, hi, left:attr.array.slice(0,lo), right:attr.array.slice(hi)};
        });
        checkNeighbors = () => {
            for (const {name, attr, lo, hi, left, right} of buffers) {
                assert.deepEqual(attr.array.subarray(0,lo), left, label+' lewa turzyca '+name);
                assert.deepEqual(attr.array.subarray(hi), right, label+' prawa turzyca '+name);
                for (const r of attr.updateRanges) {
                    assert.ok(r.start >= lo && r.start+r.count <= hi, label+' zakres '+name);
                }
            }
        };
        if (clips.active.size) {
            assert.equal(ranges.length, 1, label);
            assert.equal(ranges[0].start*4, first, label);
            clips.bindGeometry(geometry, ranges);
        }
        checkNeighbors();
    }

    function change(next, kind) {
        label = level+' '+species+' '+kind+' → '+next;
        const before = chunk.blocks[index], after = next ? getBlockId(next) : 0;
        chunk.setId(7, 5, 6, after);
        clips.blockChanged(chunk, index, before, after);
        const event = clips.overridesFor(chunk)?.get(index);
        assert.equal(event?.kind, kind, label);
        assert.ok(dirty, label);
        publish();
        const positions = () => chunk.plantMesh.geometry.attributes.position.array;
        const start = positions().slice();
        let moved = false;
        for (let i=0; i<25 && clips.active.size; i++) {
            clips.update(event.duration/24);
            checkNeighbors();
            if (dirty) publish();
            const p = positions();
            assert.ok(p.every(Number.isFinite), label);
            if (clips.active.size && p.length === start.length && p.some((v,k) => Math.abs(v-start[k]) > 1e-5)) moved = true;
        }
        assert.equal(clips.active.size, 0, label);
        assert.ok(moved, label+' nieruchoma animacja');
        assert.equal(chunk.blocks[index], after, label);
        const reference = bake();
        const actual = visible(chunk.plantMesh.geometry), expected = visible(reference);
        assert.equal(actual.length, expected.length, label+' liczba widocznych kart');
        const diff = actual.findIndex((value, i) => Math.abs(value-expected[i]) > 1e-6);
        assert.equal(diff, -1, label+' pozycja, UV, normalna lub wiatr '+diff+' '+actual[diff]+' / '+expected[diff]);
        reference.dispose();
    }
    const [young, empty, few, full] = bushStages(species);
    change(young, 'place');
    change(empty, 'grow');
    change(few, 'grow');
    change(full, 'grow');
    change(empty, 'harvest');
    change(null, 'break');
    clips.dispose();
    chunk.plantMesh.geometry.dispose();
}

for (const level of ['semi','simple']) {
    applyPlantModelLevel(level);
    for (const species of ['blueberry','blackberry','strawberry','chili','hazel']) simulate(level,species);
}
console.log('OK: 5 krzaków, 2 poziomy kart, wzrost i zbiór, pozycje, UV, wiatr i zakresy sąsiadów.');
