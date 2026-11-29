// ------------------------------------------------------------
// CHMURY MIĘDZY GÓRAMI (1.46.0, projekt "Teren 346" - docs/teren-346.md)
//
// - podstawa chmur niskich zależy od pogody (teren 346): w deszczu
//   i przy pełnym zachmurzeniu opada na góry, przy pogodnym niebie
//   podnosi się nad szczyty; stary teren - tylko pora roku, jak dawniej,
// - chmury rysują się po terenie, z głębią (cloudLayers, Clouds.renderLow,
//   sky/cloudPasses.js): dalekie po dalekim terenie, bliskie po bliskim
//   świecie - tylko gdy trzeba,
// - kolumna chmury przy graczu liczona tak jak w shaderze
//   (Weather.cloudColumnAt): mgła chmury wokół kamery, światło ponad
//   chmurami, osiągnięcie "Nad morzem chmur",
// - cień chmur zanika ponad podstawą chmur,
// - komenda /pogoda chmury.
//
// Uruchomienie: node tools/sprawdz_chmury_gory.mjs
// (obraz w prawdziwej grze: tools/sprawdz_chmury_gory_webgl.mjs)
// ------------------------------------------------------------

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/rendering/TextureAtlas.js')) {
            return { format: 'module', shortCircuit: true, source: `
                import { Color } from 'three';
                export const blockAtlasTexture = null, atlasAverageTexture = null, atlasImage = null;
                export const atlasReady = Promise.resolve({ tileSize: 16, mipmaps: false }), atlasAveragesReady = Promise.resolve();
                export const getTileColors = () => [], getAtlasAverage = () => new Color(.4, .5, .6), getTileMask = () => null, loadPackImage = async () => null;
                export const getAtlasUV = () => ({ uMin: 0, uMax: 1, vMin: 0, vMax: 1 });
                export const ATLAS_COLUMNS = 16, ATLAS_ROWS = 16, ATLAS_TILES = { water: { x: 0, y: 0 } }, ATLAS_TILE_SIZE = 16, atlasTileSize = 16, atlasUploadedAt = 0, ATLAS_UV_INSET = 0, PLANT_ATLAS_ROW = 0;` };
        }
        return next(url, url.endsWith('.js') && /\/(src|assets|lib)\//.test(url) ? { ...context, format: 'module' } : context);
    }
});
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

const { CHUNK_SIZE, CHUNK_HEIGHT } = await import('../src/config.js');
const { TERRAIN_SHAPES } = await import('../src/world/terrain/shapes.js');
const { Weather } = await import('../src/weather/Weather.js');
const { cloudUniforms, cloudThreshold, CLOUD_CELL, CLOUD_LEVELS, CLOUD_THICKNESS, CLOUD_FIELD_GLSL, CLOUD_SHADOW_GLSL, CLOUD_LAYERS_GLSL } =
    await import('../src/weather/cloudShader.js');
const { planCloudPasses, CLOUD_DEEP, CLOUD_NEAR_COVER } = await import('../src/sky/cloudPasses.js');
const { viewUniforms, VIEW_GLSL } = await import('../src/rendering/viewUniforms.js');
const { World } = await import('../src/world/World.js');
const { ACHIEVEMENTS } = await import('../src/achievements/list.js');
const { WEATHER_COMMANDS } = await import('../src/commands/weatherCommands.js');

let checks = 0;
const check = (condition, message) => { assert.ok(condition, message); checks++; };
const equal = (actual, expected, message) => { assert.deepEqual(actual, expected, message); checks++; };
const near = (actual, expected, tolerance, message) => {
    assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: ${actual} zamiast ${expected} (±${tolerance})`);
    checks++;
};
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const SEED = 4242;
const tall = TERRAIN_SHAPES.tall, legacy = TERRAIN_SHAPES.legacy;
const T = 20.4;   // pora gry (doby) - wiosna, dzień

const tallOptions = { terrainTop: CHUNK_HEIGHT, seaLevel: 96, lapseScale: tall.TEMP_LAPSE_SCALE,
    cloudLift: tall.CLOUD_LIFT, cloudDrop: tall.CLOUD_DROP, cloudRise: tall.CLOUD_RISE };

// Pogoda z wymuszonym układem nad (0, 0), policzona od nowa.
function forced(weather, type, y) {
    weather.field.clearForced();
    if (type) weather.field.force(type, 0, 0, T, { stay: true });
    weather.reset();
    weather.update(T, 0.016, 0, 0, y);
    weather.update(T, 0.016, 0, 0, y);
    return weather;
}


// --- Profile ---------------------------------------------------------

equal([legacy.CLOUD_LIFT, legacy.CLOUD_DROP, legacy.CLOUD_RISE], [0, 0, 0], 'Stary teren: chmury jak dawniej');
check(tall.CLOUD_DROP >= 80 && tall.CLOUD_RISE >= 20 && tall.CLOUD_LIFT > 0, 'Teren 346: podstawa chmur zależy od pogody');
check(CLOUD_LEVELS.low + tall.CLOUD_LIFT - tall.CLOUD_DROP < 230 && CLOUD_LEVELS.low + tall.CLOUD_LIFT + tall.CLOUD_RISE > 325,
    'Teren 346: od chmur w połowie gór do chmur nad szczytami (ok. 320)');
check(read('src/game/Game.js').includes('cloudDrop: this.world.generator?.shape?.CLOUD_DROP ?? 0') &&
    read('src/game/Game.js').includes('cloudRise: this.world.generator?.shape?.CLOUD_RISE ?? 0'), 'Gra podaje pogodzie profil chmur świata');


// --- Podstawa chmur z pogodą ------------------------------------------

{
    const old = new Weather(SEED, {});
    const bases = ['wyz', 'niz', 'burze', 'przelotne'].map((type) => forced(old, type).base);
    check(bases.every((base) => base === bases[0]), `Stary teren: podstawa chmur nie zależy od pogody (${bases[0].toFixed(1)})`);
    check(Math.abs(bases[0] - CLOUD_LEVELS.low) <= 24.001 && old.baseShift === 0, 'Stary teren: tylko pora roku');
    old.dispose();

    const weather = new Weather(SEED, tallOptions);
    const clear = forced(weather, 'wyz').base;
    const overcast = forced(weather, 'niz').base;
    const storm = forced(weather, 'burze').base;
    check(clear - overcast > 80, `Teren 346: w pochmurną pogodę chmury dużo niżej (${overcast.toFixed(0)}) niż w pogodną (${clear.toFixed(0)})`);
    check(clear > 320 && overcast < 260, 'Pogodnie - chmury nad szczytami, pochmurno - szczyty w chmurach');
    check(storm < clear - 40, `Burza: chmury nisko (${storm.toFixed(0)})`);
    near(weather.baseShift, weather.baseShiftTarget(), 1e-9, 'Po policzeniu pogody od nowa podstawa od razu na miejscu');

    // Zmiana pogody bez liczenia od nowa: chmury opadają powoli.
    forced(weather, 'wyz');
    const before = weather.base;
    weather.field.clearForced();
    weather.field.force('niz', 0, 0, T, { stay: true });
    for (let i = 0; i < 200; i++) weather.update(T, 0.05, 0, 0);          // 10 sekund
    const after10 = weather.base;
    check(before - after10 > 0.5 && before - after10 < 25, `Chmury schodzą powoli: ${(before - after10).toFixed(1)} bloków w 10 sekund`);
    for (let i = 0; i < 1200; i++) weather.update(T, 1, 0, 0);            // 20 minut
    check(Math.abs(weather.base - overcast) < 6, 'Po kilkunastu minutach podstawa tam, gdzie każe pogoda');

    // Komenda /pogoda chmury.
    const command = WEATHER_COMMANDS.find((c) => c.name === 'pogoda');
    const game = { weather, time: { days: T }, world: { generator: { top: CHUNK_HEIGHT } }, inCloud: false };
    const player = { pos: { x: 0, y: 100, z: 0 } };
    const run = (...args) => command.run(args, { game, player, world: game.world });
    check(run('chmury').startsWith('Podstawa chmur niskich: ') && run('chmury').includes('szczyty giną w chmurach'), '/pogoda chmury: gdzie jest podstawa');
    check(run('chmury', '250').includes('250'), '/pogoda chmury 250');
    weather.update(T, 0.016, 0, 0);
    equal([weather.base, cloudUniforms.uCloudLevels.value.x], [250, 250], 'Podstawa chmur z komendy - od razu, także w shaderze');
    check(run('chmury').includes('(z komendy)'), '/pogoda chmury: mówi, że z komendy');
    assert.throws(() => run('chmury', '5000'), /od 0 do 2000/);
    checks++;
    run('chmury', 'auto');
    weather.update(T, 0.016, 0, 0);
    check(weather.baseOverride === null && Math.abs(weather.base - overcast) < 6, '/pogoda chmury auto: znów z pogody');
    run('chmury', '300');
    run('auto');
    equal(weather.baseOverride, null, '/pogoda auto zdejmuje też podstawę chmur');
    check(command.complete(['']).includes('chmury') && command.complete(['chmury', '']).includes('auto') && command.usage.includes('chmury [wysokosc|auto]'), 'Podpowiedzi /pogoda chmury');
    equal(cloudUniforms.uCloudLevels.value.z - CLOUD_LEVELS.mid, tall.CLOUD_LIFT, 'Chmury średnie i wysokie razem z profilem');
    weather.dispose();
}


// --- Kolumna chmury jak w shaderze -------------------------------------

{
    check(CLOUD_FIELD_GLSL.includes('return 0.19 + 0.62 * cover') && CLOUD_FIELD_GLSL.includes('+ 0.2 * smoothstep(0.8, 1.0, cover)') &&
        CLOUD_FIELD_GLSL.includes('- 0.2 * (1.0 - smoothstep(0.0, 0.12, cover));'), 'Próg chmur w shaderze - ten sam wzór co w grze');
    near(cloudThreshold(0), -0.01, 1e-12, 'Próg: bez chmur');
    near(cloudThreshold(0.5), 0.5, 1e-12, 'Próg: połowa nieba');
    near(cloudThreshold(1), 1.01, 1e-12, 'Próg: pełne zachmurzenie');
    check(CLOUD_LAYERS_GLSL.includes('float full = mix(' + CLOUD_THICKNESS[0].toFixed(1) + ', ' + CLOUD_THICKNESS[1].toFixed(1) + ', weather.g);') &&
        CLOUD_LAYERS_GLSL.includes('float height = full * smoothstep(-0.02, 0.3, margin) * (0.8 + 0.4 * rough);') &&
        CLOUD_LAYERS_GLSL.includes('return max(CLOUD_CELL, mix(height, ceil(height / step2) * step2, snap));'), 'Wysokość kolumny w shaderze - ten sam wzór co w grze');

    const weather = new Weather(SEED, tallOptions);

    forced(weather, 'niz');
    let filled = 0, tallest = 0, steps = true;
    for (let i = 0; i < 400; i++) {
        const column = weather.cloudColumnAt((i % 20) * 37 - 370, Math.floor(i / 20) * 41 - 410);
        if (column > 0) filled++;
        tallest = Math.max(tallest, column);
        if (column % (CLOUD_CELL * 2) !== 0 && column !== CLOUD_CELL) steps = false;
    }
    check(filled > 380, `Niż: chmura prawie wszędzie (${filled} z 400 miejsc)`);
    check(steps && tallest >= CLOUD_CELL * 2 && tallest <= CLOUD_THICKNESS[1] * 1.3, `Kolumny w stopniach po ${CLOUD_CELL * 2} bloków, najwyższa ${tallest}`);
    const here = weather.cloudColumnAt(5, 5);
    equal(weather.cloudColumnAt(5.5 + 0, 5.2), here, 'Ta sama kolumna w całym oczku chmury');
    check(weather.lowCoverNear(0, 0, 90) > 0.9, 'Niż: w pobliżu są chmury');

    forced(weather, 'wyz');
    let empty = 0;
    for (let i = 0; i < 400; i++) if (weather.cloudColumnAt((i % 20) * 37 - 370, Math.floor(i / 20) * 41 - 410) === 0) empty++;
    check(empty > 380 && weather.lowCoverNear(0, 0, 90) < 0.2, `Wyż: prawie bez chmur niskich (${empty} z 400 miejsc pustych)`);

    // Światło ponad chmurami: pod niżem pochmurno, nad nim słońce.
    forced(weather, 'niz', 100);
    const under = weather.overcast, underDepth = weather.depth;
    const top = weather.base + weather.cloudColumnAt(0, 0);
    forced(weather, 'niz', top + 40);
    check(under > 0.8 && weather.overcast < under - 0.4, `Ponad chmurami niskimi jest jaśniej (${under.toFixed(2)} -> ${weather.overcast.toFixed(2)})`);
    check(weather.depth === 0 && underDepth >= 0, 'Ponad chmurami bez ciemności grubych chmur');
    forced(weather, 'niz', weather.base - 20);
    near(weather.overcast, under, 1e-9, 'Pod chmurami światło jak dotąd');
    weather.dispose();
}


// --- Przebiegi chmur ---------------------------------------------------

{
    const plan = (state) => planCloudPasses({ cameraY: 100, base: 300, nearTop: 150, nearReach: 90, coverNear: 0.8, cloudDepth: 0, ...state });

    equal(plan({}), { near: 0, far: 0 }, 'Kamera i bliski teren pod chmurami: jeden przebieg (jak przed 1.46.0)');
    equal(plan({ nearTop: 310 }), { near: 90, far: 90 }, 'Bliski teren sięga chmur: chmury bliskie do zasięgu chunków, dalekie od niego');
    equal(plan({ cameraY: 340 }), { near: 90, far: 90 }, 'Kamera nad podstawą chmur: oba przebiegi');
    equal(plan({ cameraY: 340, coverNear: CLOUD_NEAR_COVER / 2 }), { near: 0, far: 0 }, 'Bez chmur w pobliżu przebieg bliski zbędny');
    equal(plan({ cameraY: 340, nearReach: 0 }), { near: 0, far: 0 }, 'Bez bliskich chunków - jeden przebieg');
    equal(plan({ cameraY: 340, cloudDepth: CLOUD_DEEP + 1 }), { far: null, near: 1e9 }, 'Kamera głęboko w chmurze: tylko przebieg bliski');
    equal(plan({ cameraY: 340, cloudDepth: CLOUD_DEEP / 2 }), { near: 90, far: 90 }, 'Przy brzegu chmury oba przebiegi (bez przeskoku)');

    const game = read('src/game/Game.js');
    const far = game.indexOf('this.renderLowClouds(renderer, camera, true);');
    const nearPass = game.indexOf('this.renderLowClouds(renderer, camera, false);');
    check(game.indexOf('this.farTerrain.render(renderer, camera);') < far && far < game.indexOf("this.lightning?.renderFar(renderer, camera, this.farTerrain);") &&
        far < game.indexOf('renderer.clearDepth();', far), 'Chmury dalekie: po dalekim terenie, przed wyczyszczeniem jego głębi');
    check(game.indexOf('renderer.render(this.scene, camera);') < nearPass && nearPass < game.indexOf('this.sky.renderCloudsBelow?.(renderer, camera);'), 'Chmury bliskie: po bliskim świecie');
    check(game.includes('const farCamera = this.farTerrain.active && this.farTerrain.shown.size > 0 ? this.farTerrain.camera : camera;'), 'Głębia chmur dalekich z kamery dalekiego terenu');

    // Zasięg bliskiego świata.
    const chunk = (cx, cz, maxY, mesh = true) => [`${cx},${cz}`, { cx, cz, maxY, mesh: mesh ? {} : null }];
    const world = { chunks: new Map([chunk(0, 0, 120), chunk(3, 0, 250), chunk(-2, -2, 180), chunk(9, 9, 340, false)]) };
    const bounds = World.prototype.nearBounds.call(world, 8, 8);
    near(bounds.reach, Math.hypot(4 * CHUNK_SIZE - 8, CHUNK_SIZE - 8 > 8 ? CHUNK_SIZE - 8 : 8), 1e-9, 'Zasięg: najdalszy róg chunka z meshem');
    equal(bounds.top, 250, 'Najwyższy blok bliskich chunków (bez chunków bez mesha)');
    equal(World.prototype.nearBounds.call({ chunks: new Map() }, 0, 0).reach, 0, 'Bez chunków zasięg 0');
}


// --- Shadery -----------------------------------------------------------

{
    const clouds = read('src/sky/layers/Clouds.js');
    check(CLOUD_LAYERS_GLSL.includes('uniform vec4 uCloudSegment;') && CLOUD_LAYERS_GLSL.includes('float segNear = uCloudSegment.x / max(flat2, 1e-4);') &&
        CLOUD_LAYERS_GLSL.includes('if (t > segFar) break;') && CLOUD_LAYERS_GLSL.includes('if (t < segNear) {'), 'Chmury niskie: odcinek promienia, kroki szukania wspólne dla obu przebiegów');
    check(CLOUD_LAYERS_GLSL.includes('vec4 lowClouds(vec3 ro, vec3 rd, out float hitT)') && CLOUD_LAYERS_GLSL.includes('hitT = t;') &&
        CLOUD_LAYERS_GLSL.includes('cloudHitT = t;'), 'Shader zna odległość trafienia chmury');
    check(clouds.includes('gl_FragDepth = uCloudSegment.z > 0.5 ? depth : gl_FragCoord.z;') && clouds.includes('vec4 clip = uCloudDepthMatrix * vec4(uCloudCamera + direction * cloudHitT, 1.0);') &&
        clouds.includes('this.material.depthTest = mode > 0;') && clouds.includes('depthWrite: false'), 'Chmura zapisuje głębię trafienia i przechodzi tylko przed terenem');
    check(clouds.includes('this.uniforms.uCloudDepthMatrix.value.multiplyMatrices(depthCamera.projectionMatrix, depthCamera.matrixWorldInverse);'), 'Głębia w układzie kamery, z którą narysowano teren');
    check(CLOUD_LAYERS_GLSL.includes('rd.y = rd.y < 0.0 ? -1e-4 : 1e-4;'), 'Bez pustej kreski na wysokości oczu');
    check(CLOUD_LAYERS_GLSL.includes('bool cloudSkyReady;') && CLOUD_LAYERS_GLSL.includes('color = mix(color, cloudSky(rd), cloudHaze(range));'), 'Kolor nieba liczony tylko dla pikseli z chmurą');
    check(CLOUD_SHADOW_GLSL.includes('* (1.0 - smoothstep(uCloudLevels.x, uCloudLevels.x + 40.0, worldPosition.y));'), 'Cień chmur zanika ponad podstawą chmur');
    check(VIEW_GLSL.includes('uniform vec4 uCloudFog;') && viewUniforms.uCloudFog.value.w === 0, 'Mgła chmury: uniform, domyślnie wyłączona');
    for (const file of ['src/rendering/BlockRenderData.js', 'src/rendering/ModelMaterial.js']) {
        const text = read(file);
        check(text.includes('if (uCloudFog.w > 0.0) {') && text.includes('float cloudFog = 1.0 - exp(-length(vSkyDirection) * uCloudFog.w);'), `Mgła chmury w ${file}`);
    }
    check(read('src/game/Game.js').indexOf('viewUniforms.uCloudFog.value.w = 0;') > read('src/game/Game.js').indexOf('this.weather.dispose();'), 'Mgła chmury nie zostaje po wyjściu ze świata (tło menu)');
    check(read('src/game/Game.js').includes('this.updateCloudFog(camera);') && read('src/game/Game.js').includes('const inside = weather.cloudColumnAt(p.x, p.z) - above;'), 'Gra liczy, czy kamera jest w chmurze');
}


// --- Osiągnięcie -------------------------------------------------------

{
    const sea = ACHIEVEMENTS.find((a) => a.id === 'sea_of_clouds');
    check(sea && sea.title === 'Nad morzem chmur', 'Osiągnięcie Nad morzem chmur');
    const game = (y, column, onGround = true) => ({ weather: { base: 200, cloudColumnAt: () => column }, player: { pos: { x: 0, y, z: 0 }, onGround } });
    check(sea.check(game(260, 40)), 'Na szczycie ponad chmurą');
    check(!sea.check(game(230, 40)), 'W chmurze - jeszcze nie');
    check(!sea.check(game(260, 0)), 'Bez chmury pod sobą - nie');
    check(!sea.check(game(260, 40, false)), 'W locie - nie');
    check(!sea.check(game(150, 40)), 'Pod chmurami - nie');
    check(ACHIEVEMENTS.find((a) => a.id === 'head_in_clouds').task.includes('chmury zejdą na góry'), 'Głowa w chmurach: opis mówi o chmurach schodzących na góry');
    equal(new Set(ACHIEVEMENTS.map((a) => a.title)).size, ACHIEVEMENTS.length, 'Tytuły osiągnięć bez powtórek');
}

check(read('docs/komendy.md').includes('/pogoda chmury'), 'Komenda w docs/komendy.md');

console.log(`OK: chmury między górami - ${checks} sprawdzeń (podstawa chmur z pogodą, kolumna chmury, przebiegi z głębią, shadery, mgła chmury, osiągnięcie, komenda).`);
