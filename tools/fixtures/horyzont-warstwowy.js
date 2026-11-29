// Ta sama konstrukcja oglądana w pełnych chunkach i dalekich kaflach.
// Jasna ściana za ciemnym mostem pokazuje, czy pomost ma rzeczywisty prześwit.
import * as THREE from 'three';
import { startHost } from './multiplayer.js';
import { TOUCH_SETTINGS } from '../../src/config.js';
import { TEST_SITE_FLOOR } from '../../src/world/terrain/TestSiteGenerator.js';

const base = TEST_SITE_FLOOR + 1;
const targetY = base + 6;
const pause = () => new Promise(resolve => setTimeout(resolve, 8));

function buildScene(world) {
    for (const [minX, solid] of [[-14, false], [2, true]]) {
        for (let x = minX; x < minX + 12; x++) {
            for (let y = 0; y < 12; y++) {
                world.setBlock(x, base + y, -6, 'lime_plaster');
                if (solid || y === 11 || x === minX || x === minX + 11) {
                    for (let z = 0; z < 3; z++) world.setBlock(x, base + y, z, 'basalt');
                }
            }
        }
    }
}

function samplePixel(game, gl, x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(game.camera);
    const px = Math.floor((v.x + 1) * gl.drawingBufferWidth / 2);
    const py = Math.floor((v.y + 1) * gl.drawingBufferHeight / 2);
    const rgba = new Uint8Array(4);
    gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    return Math.round(0.2126 * rgba[0] + 0.7152 * rgba[1] + 0.0722 * rgba[2]);
}

function frameSeries(game, gl) {
    const submit = [], sync = [];
    const pixel = new Uint8Array(4);
    const originalX = game.player.pos.x;
    for (let i = 0; i < 20; i++) {
        game.player.pos.x = originalX + Math.sin(i * Math.PI / 10) * 0.4;
        const start = performance.now();
        game.update(1 / 30);
        game.render();
        const submitted = performance.now();
        // Odczyt wymusza ukończenie obrazu. Pierwsze cztery klatki rozgrzewają renderer.
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        if (i >= 4) {
            submit.push(submitted - start);
            sync.push(performance.now() - start);
        }
    }
    game.player.pos.x = originalX;
    game.player.updateCamera();
    const distribution = values => {
        values.sort((a, b) => a - b);
        const percentile = q => Math.round(10 * values[Math.ceil(q * values.length) - 1]) / 10;
        return {p50: percentile(0.5), p95: percentile(0.95)};
    };
    return {frames: submit.length, updateAndSubmitMs: distribution(submit), includingReadbackMs: distribution(sync)};
}

async function settle(game, distance) {
    const player = game.player;
    player.flying = true;
    player.yaw = 0;
    player.pitch = 0;
    player.pos.set(0, targetY - 1.6, distance);
    player.vel.set(0, 0, 0);
    const end = performance.now() + 45000;
    let ready = 0;
    while (performance.now() < end) {
        game.update(1 / 30);
        const far = game.farTerrain;
        const here = game.world.getChunk(0, Math.floor(distance / 16));
        const available = here?.mesh && far.complete && !far.retiring.size
            && far.wanted.every(tile => tile.mesh && !tile.stale);
        ready = available ? ready + 1 : 0;
        if (ready >= 5) return;
        await pause();
    }
    throw Error('Nie wczytano sceny przy Z=' + distance + ': ' + JSON.stringify(game.farTerrain.stats()));
}

export async function run() {
    const {game, errors} = await startHost({terrain: 'flat'});
    const checks = [], failures = [], values = {}, shots = {};
    const check = (ok, label) => { checks.push(label); if (!ok) failures.push(label); };
    const {renderer, world} = game;
    const gl = renderer.getContext();
    renderer.info.autoReset = false; // tak samo jak w src/main.js
    buildScene(world);
    const profiles = [
        {name: 'desktop', width: 720, height: 450, settings: {viewDistance: 48, farDetail: 2, farTerrain: 256}},
        {name: 'compact', width: 520, height: 320, settings: TOUCH_SETTINGS}
    ];
    for (const profile of profiles) {
        game.touchMode = profile.settings === TOUCH_SETTINGS;
        for (const [key, value] of Object.entries(profile.settings)) game.settings.set(key, value);
        game.applySettings();
        renderer.setSize(profile.width, profile.height);
        game.camera.aspect = profile.width / profile.height;
        game.camera.updateProjectionMatrix();
        for (const [name, distance] of [['near', 28], ['boundary', profile.settings.viewDistance + 8], ['far', 132], ['return', 28]]) {
            await settle(game, distance);
            const frames = name === 'far' ? frameSeries(game, gl) : undefined;
            game.render();
            const open = samplePixel(game, gl, -8, targetY, 2.5);
            const wall = samplePixel(game, gl, 8, targetY, 2.5);
            const far = game.farTerrain.stats();
            const key = profile.name + '-' + name;
            const sourceChunks = [world.getChunk(-1, 0), world.getChunk(0, 0)];
            values[key] = {
                open, wall, contrast: open - wall, frames,
                farTriangles: far.triangles, farTiles: far.shown,
                drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
                memoryGeometries: renderer.info.memory.geometries, memoryTextures: renderer.info.memory.textures,
                sourceChunks: sourceChunks.filter(Boolean).length
            };
            shots[key] = renderer.domElement.toDataURL('image/png').split(',')[1];
            check(open > wall + 12, key + ': światło widoczne przez przęsło (' + open + ' wobec ' + wall + ')');
            if (name === 'far') {
                check(far.shown > 0 && sourceChunks.every(chunk => !chunk), key + ': obie budowle poza wczytanym terenem');
            }
            if (name === 'near' || name === 'return') {
                check(sourceChunks.every(chunk => chunk?.mesh), key + ': obie budowle w pełnych chunkach');
            }
        }
    }
    check(gl.getError() === gl.NO_ERROR && !errors.length, 'Brak błędów WebGL i skryptów gry' + (errors.length ? ': ' + errors.join(' | ') : ''));
    return {checks, failures, values, shots};
}
