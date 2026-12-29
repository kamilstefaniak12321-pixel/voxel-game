// node tools/sprawdz_wyglad_lodu.mjs
// Składamy materiały gry z szablonem Three. Tylko bitmapa atlasu wymaga DOM.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/rendering/TextureAtlas.js')) return {
            format: 'module', shortCircuit: true, source: `
                export const blockAtlasTexture = null, atlasAverageTexture = null;
                export const atlasReady = Promise.resolve({ tileSize: 16 }), atlasAveragesReady = Promise.resolve();
                export const getTileColors = () => [], getAtlasAverage = () => null;
                export const getAtlasUV = () => ({ uMin: 0, uMax: 1, vMin: 0, vMax: 1 });
                export const ATLAS_COLUMNS = 16, ATLAS_ROWS = 16, ATLAS_TILES = { water: { x: 0, y: 0 } };`
        };
        return next(url, url.endsWith('.js') && /\/(src|lib\/three|assets\/models)\//.test(url)
            ? { ...context, format: 'module' } : context);
    }
});

const THREE = await import('three');
const { WATER_SURFACE } = await import('../src/config.js');
const { ICE_HEIGHT, ICE_SOLID, ICE_SIZE, SurfaceIce } = await import('../src/world/SurfaceIce.js');
const { IceMap, iceUniforms } = await import('../src/rendering/IceMap.js');
const { ICE_FILM, ICE_WAVE_GLSL, ICE_SURFACE_GLSL } = await import('../src/rendering/IceSurface.js');
const { WATER_SOURCE_ID, AIR_ID } = await import('../src/blocks/BlockRegistry.js');
const { waterMaterial, blockMaterial } = await import('../src/rendering/BlockRenderData.js');
const { createFarTerrainMaterial } = await import('../src/world/FarTerrain.js');
const { WaterImpactRipples } = await import('../src/rendering/WaterImpactRipples.js');
const { WaterfallFoam } = await import('../src/rendering/WaterfallFoam.js');

function shader(material) {
    const result = { ...THREE.ShaderLib.lambert, uniforms: {} };
    material.onBeforeCompile(result, { capabilities: { isWebGL2: true } });
    return result;
}

const scene = new THREE.Scene();
const ice = new SurfaceIce({});
const y = 316;
const impacts = new WaterImpactRipples(scene, {
    ice, getChunk: () => ({}), getBlockId: (x, h) => h === y ? WATER_SOURCE_ID : AIR_ID
});
const rings = impacts.ripples;
const foam = new WaterfallFoam(scene, rings.surface);
const farMaterial = createFarTerrainMaterial(2);
const near = shader(waterMaterial), far = shader(farMaterial);
const ripple = shader(rings.material), bubbles = shader(foam.material);
for (const program of [near, far, ripple, bubbles]) {
    for (const [name, uniform] of Object.entries(iceUniforms)) assert.equal(program.uniforms[name], uniform);
    assert.equal(program.fragmentShader.match(/uniform sampler2D uIceMap;/g)?.length, 1);
    if (program !== far) {
        assert.ok(program.vertexShader.includes(ICE_WAVE_GLSL));
        assert.match(program.vertexShader, /iceWave\(\w+World,/);
    }
}
assert.equal(shader(blockMaterial).uniforms.uIceMap, undefined, 'Bloki nie zajmują jednostki tekstury lodu');
for (const { fragmentShader: glsl } of [near, far]) {
    assert.ok(glsl.includes(ICE_SURFACE_GLSL));
    assert.match(glsl, /float snowCoverAt\([\s\S]*vec3 iceAlbedo\(/);
    assert.match(glsl, /fresnel \*= iceReflection\(/);
    assert.match(glsl, /snowPixel\(world, cover\)/);
}
assert.match(near.fragmentShader, /vWaterFace > 0\.5 \? surfaceIceAt\(vWaterWorld\) : 0\.0/);
assert.match(far.fragmentShader, /farSurfaceWater > 0\.5 && uIceActive > 0\.0[\s\S]*farIce = surfaceIceAt\(surface\)/);
assert.match(ripple.fragmentShader, /iceFilm\(surfaceIceAt\(vRipplePosition\)\)/);
assert.match(bubbles.fragmentShader, /iceFilm\(surfaceIceAt\(vEffectWorld\)\)/);

// Liczymy rzeczywisty wzór tłumienia z GLSL na granicy czterech chunków.
// Podmieniamy wyłącznie składnię typów, dodawanie wektorów i odczyt mapy.
const scalar = ICE_WAVE_GLSL.slice(ICE_WAVE_GLSL.indexOf('float iceFilm('))
    .replace(/float (\w+)\(/g, 'function $1(')
    .replace(/float (\w+) =/g, 'const $1 =')
    .replace(/(?:float|vec3) (\w+)/g, '$1')
    .replaceAll('world + vec3(', 'add(world, ');
const wave = new Function('uIceActive', 'surfaceIceAt', 'world', 'wave', `
    const max = Math.max;
    const smoothstep = (a, b, x) => {
        const t = max(0, Math.min(1, (x - a) / (b - a)));
        return t * t * (3 - 2 * t);
    };
    const mix = (a, b, t) => a * (1 - t) + b * t;
    const add = ([x,y,z], dx,dy,dz) => [x+dx,y+dy,z+dz];
    ${scalar}
    return iceWave(world, wave);
`);
const map = new IceMap(ice);
const corner = [0, y + WATER_SURFACE, 0];
const sample = ([x, height, z]) => ice.cover(Math.floor(x), Math.floor(height), Math.floor(z));
assert.equal(wave(0, assert.fail, corner, -0.02), -0.02, 'W lecie nie czytamy mapy');
for (const x of [-1, 0]) for (const z of [-1, 0]) {
    ice.write(x, y, z, Math.ceil(ICE_SOLID * 255));
    map.update();
    assert.equal(near.uniforms.uIceActive.value, 1);
    assert.equal(far.uniforms.uIceMap.value.image.data, ice.pixels);
    const index = ((z + ICE_SIZE) % ICE_SIZE * ICE_SIZE + (x + ICE_SIZE) % ICE_SIZE) * 4;
    assert.equal(ice.pixels[index + 1] + ice.pixels[index + 2] * 256, y);
    assert.equal(wave(1, sample, corner, 0.045) + WATER_SURFACE, ICE_HEIGHT);
    assert.equal(wave(1, sample, corner, -0.045) + WATER_SURFACE, ICE_HEIGHT);
    assert.equal(wave(1, sample, [0, y - 1 + WATER_SURFACE, 0], 0.032), 0.032);
    const version = map.texture.version;
    map.update();
    assert.equal(map.texture.version, version, 'Bez zmian grubości nie wysyłamy mapy ponownie');
    ice.write(x, y, z, 32);
    const range = wave(1, sample, corner, 0.045) - wave(1, sample, corner, -0.045);
    assert.ok(range > 0 && range < 0.09, 'Cienka błona częściowo tłumi ruch');
    ice.write(x, y, z, 0);
    map.update();
    assert.equal(ripple.uniforms.uIceActive.value, 0, 'Po odwilży znów widać kręgi');
}
ice.write(0, y, 0, Math.ceil(ICE_FILM * 255));
for (const kind of ['rain', 'player', 'bird', 'frog']) {
    assert.equal(impacts.add(0.5, y, 0.5, kind), false);
}
assert.equal(impacts.records.length, 0, 'Lód nie zużywa puli impulsów');
assert.equal(impacts.add(1.5, y, 0.5, 'rain'), true, 'W sąsiedniej otwartej komórce zostają kręgi');
ice.write(0, y, 0, 0);
assert.equal(impacts.add(0.5, y, 0.5, 'rain'), true, 'Po odwilży krople znowu uderzają w wodę');
foam.dispose();
impacts.dispose();
farMaterial.dispose();
map.dispose();
assert.equal(near.uniforms.uIceMap.value, null);
console.log('OK: tafla lodu, fale na szwie chunków, daleka woda, śnieg, piana i kręgi po odwilży.');
