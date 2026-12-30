// node tools/sprawdz_runo.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readTextureRegion } from './texture_regions.mjs';

registerHooks({
    load(url, context, next) {
        return next(url, url.endsWith('.js') && url.includes('/src/') ? { ...context, format: 'module' } : context);
    }
});

const { PLANT_MODELS } = await import('../src/blocks/plantModels.js');
const { makePlaneModel } = await import('../src/rendering/PlaneModelGeometry.js');
const { drawPlantArt } = await import('../src/rendering/PlantArt.js');
const { WORLD_ATLAS_TILES } = await import('../src/rendering/TextureSheetData.js');

const read = key => new Uint8ClampedArray(readTextureRegion(WORLD_ATLAS_TILES[key].region).rgba);
const painted = new Map();
drawPlantArt(read, (key, rgba) => painted.set(key, rgba), WORLD_ATLAS_TILES);
let touched = 0;
for (const [key, tile] of painted) {
    if (!/^(?:low_|vine_|shrub_|sphagnum_|moss_carpet|bean_wigwam|reindeer_)/.test(key)) continue;
    const original = read(key);
    assert.equal(tile.length,original.length,key);
    let changed = 0;
    for (let p = 0; p < tile.length; p += 4) {
        assert.equal(tile[p+3],original[p+3],key+' zmieniona maska');
        if (!tile[p+3]) continue;
        assert.ok(tile[p]+tile[p+1]+tile[p+2]>0,key+' piksel poza paletą');
        if (tile[p] !== original[p] || tile[p+1] !== original[p+1] || tile[p+2] !== original[p+2]) {
            changed++;
            if (key.includes('fruit') && !key.startsWith('low_cranberry_')) {
                assert.ok(original[p+1]>original[p] && original[p+1]>original[p+2],key+' zmiana dojrzałych owoców');
            }
        }
    }
    if (changed) touched++;
}
assert.ok(touched>90);
for (const key of ['sphagnum_red_top','sphagnum_green_top','low_wild_strawberry_fruit_top',
    'shrub_currant_fruit','moss_carpet','bean_wigwam_leaves','vine_grape_leaves']) {
    const tile = painted.get(key);
    const colors = new Set(new Uint32Array(tile.buffer,tile.byteOffset,tile.length/4));
    assert.ok(colors.size>10,key+' płaska paleta');
    assert.notDeepEqual(tile,read(key));
}

// Skręcony liść musi mieć tę samą geometrię, wagi i UV z obu stron.
let cards = 0, tapered = 0;
for (const model of PLANT_MODELS) for (const stage of [...model.stages,...(model.variants ?? [])]) {
    if (!stage.semi) continue;
    const { spec, texture } = stage.semi;
    for (let v=0;v<8;v++) {
        const faces = makePlaneModel(spec, texture, v, 12);
        for(let i=0;i<faces.length;i+=2) {
            const a = faces[i], b = faces[i+1];
            cards++;
            const [p,q,r,s] = a.vertices;
            const width = (x,y) => Math.hypot(...x.map((n,k)=>n-y[k]));
            if(Math.abs(width(p,q)-width(r,s))>1e-5) tapered++;
            assert.ok(width(p,q)>.0001 && width(r,s)>.0001);
            assert.ok(a.normal.every(Number.isFinite));
            for(const [j,k] of [0,2,1,3].entries()) {
                assert.deepEqual(a.vertices[j],b.vertices[k],texture);
                assert.deepEqual(a.uv[j],b.uv[k],texture);
                assert.equal(a.weights[j],b.weights[k],texture);
            }
        }
    }
}
assert.ok(tapered > .35 * cards);
console.log('OK: runo, mchy i pnącza,',touched,'kafelków,',cards,'kart, w tym',tapered,'ze zmienną szerokością.');
