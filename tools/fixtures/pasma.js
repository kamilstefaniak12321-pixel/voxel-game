// Ujęcia porównawcze w istniejącym Game. Bez budowania testowej sceny,
// podmiany materiałów, wstawiania bloków lub modyfikacji generatora.
import { CALM_WEATHER, calmWeather } from './calm-weather.js';

const width = 1280, height = 800;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

export function flight({ eye: [x, y, z], target: [tx, ty, tz] }, eyeHeight = 1.6) {
    return {
        x, y: y - eyeHeight, z, flying: true,
        yaw: Math.atan2(x - tx, z - tz),
        pitch: Math.atan2(ty - y, Math.hypot(tx - x, tz - z))
    };
}

export function ready({ world, farTerrain: far }) {
    // Najdalszy pierścień danych nie ma jeszcze wszystkich sąsiadów,
    // więc nie wymagamy mesha od każdego chunka w pamięci.
    return world.getChunk(world.centerCx, world.centerCz)?.terrainReady &&
        world.loadQueue.length === 0 && !world.dirtyChunks.size && !world.dirtyPlants.size &&
        !world.meshJobs.terrain && !world.meshJobs.plants &&
        far.complete && !far.retiring.size && far.fadeStarted == null &&
        far.wanted.length > 0 && far.wanted.length === far.shown.size &&
        far.wanted.every(tile => tile.mesh && !tile.stale && far.shown.has(tile));
}

async function settle(game, name, errors) {
    const { world, farTerrain, shadows } = game;
    const end = performance.now() + 180000;
    let stable = 0;
    while (stable < 3) {
        if (errors.length) throw Error(errors.join(' | '));
        if (performance.now() > end) throw Error(name + ' — teren niegotowy ' + JSON.stringify({
            chunks: world.loadQueue.length, terrain: world.dirtyChunks.size,
            plants: world.dirtyPlants.size, far: farTerrain.stats()
        }));
        game.update(1 / 30);
        stable = ready(game) ? stable + 1 : 0;
        await pause(5);
    }

    // Mapy cieni powstają w wielu klatkach. Dokończ je na gotowym terenie
    // bez wielokrotnego rysowania całego świata podczas pracy wątków.
    if (shadows.light !== 'sun' || shadows.strength <= 0) throw Error(name + ' — brak słońca');
    do {
        if (performance.now() > end) throw Error(name + ' — przekroczono czas budowania map cieni');
        shadows.update(1 / 30, game.sky, game.camera.position);
        shadows.render(world, game.camera.position, game.model, game.scene, game.viewDistance, farTerrain);
        await pause(0);
    } while (shadows.cascades.some(c => !c.valid || c.build || c.terrainRevision !== farTerrain.shadowRevision));
}

export async function start({ terrain, seed, cameras }) {
    const errors = [];
    addEventListener('error', event => errors.push(event.message));
    addEventListener('unhandledrejection', event => errors.push(String(event.reason)));
    const originalError = console.error;
    console.error = (...args) => { errors.push(args.join(' ')); originalError(...args); };

    const THREE = await import('three');
    const { atlasReady } = await import('/src/rendering/TextureAtlas.js');
    await atlasReady;
    const { TERRAIN_TYPES } = await import('/src/world/terrain/generators.js');
    if (!Object.hasOwn(TERRAIN_TYPES, terrain)) throw Error('Brak generatora ' + terrain);
    const { Game } = await import('/src/game/Game.js');
    const { Settings } = await import('/src/settings/Settings.js');
    const { createWorldInfo } = await import('/src/storage/WorldStorage.js');
    const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
    renderer.info.autoReset = false;
    renderer.setSize(width, height);
    document.body.append(renderer.domElement);
    const settings = new Settings();
    (await import('/src/rendering/PlantModelLevels.js')).applyPlantModelLevel(settings.get('plantModels'));
    const options = {
        ...CALM_WEATHER, viewDistance: 64, farTerrain: 2048, farDetail: 2, loadBudget: 12,
        cloudCover: 0, lightingLook: 'natural', atmosphereLook: 'natural', shadows: 3,
        plantWind: false, windStreaks: false, fallingLeaves: false, meteorites: false,
        showHand: false, viewBobbing: false, volumeMaster: 0, renderScale: 100
    };
    for (const [key, value] of Object.entries(options)) settings.set(key, value);
    const input = new Proxy({}, { get: (_, key) => key === 'consumeMouseDelta' ? () => ({ x: 0, y: 0 }) : () => 0 });
    const info = createWorldInfo('Pasmo górskie', seed, terrain, 'creative', 'off');
    info.player = flight(cameras[0]);
    info.time = 10 / 24;
    const game = await Game.start(renderer, input, null, info, settings);
    game.time.speed = 0;
    calmWeather(game);
    game.resize(width, height);
    const { world, player, camera } = game;
    const gl = renderer.getContext();
    return {
        async capture(index) {
            const view = cameras[index], { name, eye, target, fov } = view;
            const begin = performance.now();
            settings.set('fov', fov);
            camera.fov = fov;
            camera.updateProjectionMatrix();
            const pose = flight(view, player.eyeHeight);
            player.pos.set(pose.x, pose.y, pose.z);
            player.vel.set(0, 0, 0);
            player.flying = true;
            player.yaw = pose.yaw;
            player.pitch = pose.pitch;
            player.updateCamera();
            await settle(game, name, errors);
            camera.position.set(...eye);
            camera.lookAt(...target);
            game.render();
            const png = renderer.domElement.toDataURL('image/png').split(',')[1];
            if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error(name + ' — błąd WebGL');
            if (errors.length) throw Error(errors.join(' | '));
            const ground = ([x, , z]) => world.generator.getHeight(Math.floor(x), Math.floor(z));
            return { png, eyeGround: ground(eye), targetGround: ground(target), chunks: world.chunks.size,
                far: game.farTerrain.stats(), shadows: game.shadows.cascades.map(c => c.valid),
                time: game.time.formatClock(), milliseconds: Math.round(performance.now() - begin) };
        },
        async stop() { await game.stop({ save: false }); renderer.dispose(); }
    };
}
