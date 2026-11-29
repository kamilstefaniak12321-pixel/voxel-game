// Chmury z głębią w prawdziwej grze (tools/sprawdz_chmury_gory_webgl.mjs):
// na placu testowym stoi wysoka wieża z ciemnego bazaltu - "szczyt". Przy niskiej
// podstawie chmur jej wierzch ginie w chmurze, przy wysokiej widać go na
// tle chmur; z góry wieża wystaje nad morze chmur, a w chmurze bliski
// teren tonie we mgle.
import * as THREE from 'three';
import { startHost } from './multiplayer.js';

const TOP = 300;          // wierzch wieży (y)
const TOWER = { x: 40, z: 32, size: 5 };

export async function run() {

    const checks = [];
    const failures = [];
    const check = (condition, message) => { if (!condition) failures.push(message); checks.push(message); };

    const h = await startHost({ terrain: 'flat', seed: 7, mode: 'creative' });
    const game = h.game, world = game.world, weather = game.weather;

    // (Z dalekim terenem bliskie chunki nie giną we mgle - wieżę widać z daleka.)
    for (const [key, value] of Object.entries({ clouds: 'pelne', farTerrain: 1024, viewDistance: 48 })) game.settings.set(key, value);
    game.applySettings();

    game.player.pos.set(8, 18, 32);
    await h.run(3);

    // Wieża 5 x 5 od ziemi do TOP.
    const floor = world.generator.getHeight(TOWER.x, TOWER.z);

    for (let y = floor + 1; y <= TOP; y++) {
        for (let dx = 0; dx < TOWER.size; dx++) {
            for (let dz = 0; dz < TOWER.size; dz++) world.setBlock(TOWER.x + dx, y, TOWER.z + dz, 'basalt');
        }
    }

    // Pełne zachmurzenie nad placem, stojące w miejscu.
    weather.field.clearForced();
    weather.field.force('niz', 8, 32, game.time.days, { stay: true });
    weather.reset();
    weather.baseOverride = 200;

    await h.run(6);

    check(h.errors.length === 0, `Błędy w konsoli: ${h.errors.join(' | ')}`);
    check(weather.local.low > 0.9, `Nad placem pełne zachmurzenie (${weather.local.low.toFixed(2)})`);

    const renderer = game.renderer ?? null;
    const canvas = document.querySelector('canvas');
    const gl = canvas.getContext('webgl2');
    const centre = [TOWER.x + TOWER.size / 2, TOWER.z + TOWER.size / 2];

    // Jasność (0-255) piksela, w którym widać punkt świata, po narysowaniu
    // klatki z kamery eye patrzącej na target.
    const shots = {};
    const look = (name, eye, target, points) => {
        game.player.pos.set(eye[0], eye[1] - 1.6, eye[2]);
        const url = h.frame(eye, target);
        shots[name] = url.split(',')[1];
        const pixel = new Uint8Array(4);
        const out = {};
        for (const [key, point] of Object.entries(points)) {
            const v = new THREE.Vector3(...point).project(game.camera);
            const px = Math.round((v.x * 0.5 + 0.5) * canvas.width), py = Math.round((v.y * 0.5 + 0.5) * canvas.height);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
            out[key] = { luma: Math.round(0.2126 * pixel[0] + 0.7152 * pixel[1] + 0.0722 * pixel[2]), px, py, onScreen: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1 };
        }
        return out;
    };
    const settle = async (seconds = 1.5) => { await h.run(seconds); };

    // --- A. Z ziemi: wierzch wieży w chmurze albo na tle chmur -------------
    const groundEye = [TOWER.x - 60, floor + 3, centre[1]];
    const groundTarget = [centre[0], 190, centre[1]];
    const faceX = TOWER.x - 0.02;      // ściana wieży od strony kamery
    const groundPoints = { top: [faceX, 280, centre[1]], low: [faceX, 120, centre[1]], sky: [faceX, 280, centre[1] + 40] };

    weather.baseOverride = 200;
    await settle();
    const hidden = look('a-wieza-w-chmurze', groundEye, groundTarget, groundPoints);
    const passesHidden = { ...game.cloudPasses };

    weather.baseOverride = 330;
    await settle();
    const shown = look('a-wieza-pod-chmurami', groundEye, groundTarget, groundPoints);
    const passesShown = { ...game.cloudPasses };

    check(hidden.top.onScreen && hidden.low.onScreen && hidden.sky.onScreen, 'Punkty wieży są w kadrze');
    check(passesHidden.near > 30 && passesHidden.far === passesHidden.near, `Wieża sięga chmur: przebieg bliski do ${passesHidden.near.toFixed(0)} bloków`);
    check(passesShown.near === 0 && passesShown.far === 0, 'Chmury nad wieżą: jeden przebieg');
    check(shown.sky.luma - shown.top.luma > 25, `Chmury nad wieżą: wierzch wieży ciemny na tle chmur (${shown.top.luma} przy ${shown.sky.luma})`);
    check(hidden.top.luma - shown.top.luma > 25, `Podstawa chmur niżej: wierzch wieży ginie w chmurze (${hidden.top.luma} zamiast ${shown.top.luma})`);
    check(Math.abs(hidden.top.luma - hidden.sky.luma) < 30, `Wieża w chmurze nie różni się od chmury obok (${hidden.top.luma} i ${hidden.sky.luma})`);
    check(Math.abs(hidden.low.luma - shown.low.luma) < 30 && hidden.sky.luma - hidden.low.luma > 25,
        `Wieża pod chmurami widoczna w obu przypadkach (${hidden.low.luma}, ${shown.low.luma})`);

    // --- B. Z góry: wieża wystaje nad morze chmur ----------------------------
    // (Niż ma grube chmury - podstawa nisko, żeby ich wierzch był pod wierzchem wieży.)
    weather.baseOverride = 40;
    await settle();
    let cloudTop = 0;
    for (let d = 0; d <= 44; d += 4) cloudTop = Math.max(cloudTop, 40 + weather.cloudColumnAt(TOWER.x - d, centre[1]));
    check(cloudTop < TOP - 30, `Wierzch chmur (${cloudTop}) wyraźnie pod wierzchem wieży`);
    const highEye = [TOWER.x - 45, TOP + 8, centre[1]];
    const above = look('b-nad-morzem-chmur', highEye, [centre[0], TOP - 30, centre[1]],
        { top: [faceX, TOP - 6, centre[1]], sunk: [faceX, cloudTop - 24, centre[1]], sea: [faceX, TOP - 6, centre[1] + 40] });
    check(above.top.onScreen && above.sunk.onScreen, 'Wierzch i dół wieży w kadrze');
    check(game.cloudPasses.near > 30, 'Kamera nad chmurami: przebieg bliski');
    check(above.sunk.luma - above.top.luma > 25, `Wierzch wieży wystaje nad chmury, dół zasłaniają (${above.top.luma} i ${above.sunk.luma})`);

    // --- C. W chmurze: mgła ---------------------------------------------------
    weather.baseOverride = 200;
    await settle();
    const column = weather.cloudColumnAt(TOWER.x - 10, centre[1]);
    check(column >= 16, `Nad placem gruba chmura (${column})`);
    const insideY = 200 + Math.min(column / 2, 60);
    const inside = look('c-w-chmurze', [TOWER.x - 10, insideY, centre[1]], [centre[0], insideY, centre[1]],
        { tower: [faceX, insideY, centre[1]] });
    check(game.inCloud && game.cloudDepth > 1.5, `Kamera w chmurze (${game.cloudDepth?.toFixed(1)} bloków pod jej wierzchem)`);
    check(game.cloudPasses.far === null && game.cloudPasses.near > 1e8, 'Głęboko w chmurze: tylko przebieg bliski');
    check(inside.tower.luma > shown.top.luma + 15, `Wieża 10 bloków dalej tonie we mgle chmury (${inside.tower.luma}, bez mgły ${shown.top.luma})`);

    weather.baseOverride = 330;
    await settle(0.5);
    look('d-pod-chmurami', groundEye, groundTarget, {});
    check(!game.inCloud && game.cloudDepth === 0, 'Poza chmurą bez mgły');

    check(gl.getError() === 0, 'Bez błędów WebGL');
    check(h.errors.length === 0, `Błędy w konsoli: ${h.errors.join(' | ')}`);

    if (failures.length && !new URLSearchParams(location.search).has('debug')) throw Error(failures.join(' || '));
    return { checks, shots, failures, values: { hidden, shown, above, inside, passesHidden, passesShown, cloudTop, column } };

}
