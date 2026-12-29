// Klatki tego samego nieba co w grze, bez budowania terenu. Osobno
// sprawdzamy głębię przy górach w tools/sprawdz_chmury_gory_webgl.mjs.
import * as THREE from 'three';
import { Sky } from '../../src/sky/Sky.js';
import { Weather } from '../../src/weather/Weather.js';
import { WorldOutput } from '../../src/rendering/WorldOutput.js';
import { RainStreaks } from '../../src/rendering/RainStreaks.js';
import { SnowFall } from '../../src/rendering/SnowFall.js';
import { lightingUniforms } from '../../src/rendering/LightingDiagnostics.js';
import { loadTextureRegion } from '../../src/rendering/TextureSheets.js';

const WIDTH = 640, HEIGHT = 360;

export async function run() {
    const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
    const errors = [];
    renderer.debug.onShaderError = (gl, program, vert, frag) => {
        errors.push(gl.getProgramInfoLog(program), gl.getShaderInfoLog(vert), gl.getShaderInfoLog(frag));
    };
    renderer.setSize(WIDTH, HEIGHT);
    const output = new WorldOutput(renderer);
    const scene = new THREE.Scene();
    const sky = new Sky(scene);
    await loadTextureRegion('assets/textures/sky/moon.png');
    const camera = new THREE.PerspectiveCamera(65, WIDTH / HEIGHT, 0.1, 12000);
    const weather = new Weather(4242);
    const rain = new RainStreaks(scene, { getChunk: () => null });
    const snow = new SnowFall(scene, rain);
    sky.lightingLook = 'natural';
    lightingUniforms.uLightingNatural.value = 1;
    sky.clouds.weather = weather;
    const shots = {}, luma = {}, changedPixels = {};
    const gl = renderer.getContext();
    const pixels = new Uint8Array(WIDTH * HEIGHT * 4);

    function render(particles) {
        output.begin(true);
        sky.render(renderer, camera);
        renderer.clearDepth();
        sky.renderLowClouds(renderer, camera, camera, true, 0, 7600);
        if (particles) renderer.render(scene, camera);
        output.end();
        if (errors.length) throw Error(errors.join('\n'));
        gl.readPixels(0, 0, WIDTH, HEIGHT, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    }

    function frame(name, days, kind, direction, { rainfall = 0, snowfall = 0, flat = false } = {}) {
        camera.position.set(0, 100, 0);
        weather.field.clearForced();
        weather.field.force(kind, 0, 0, days, { stay: true });
        weather.reset();
        weather.update(days, 0.016, 0, 0, 100);
        weather.map.uploadRows(renderer);
        sky.clouds.quality = flat ? 'plaskie' : 'pelne';
        sky.cloudCover = weather.overcast;
        sky.cloudDepth = weather.depth;
        sky.update(days, 0.016);
        if (direction === 'moon') camera.lookAt(camera.position.clone().add(sky.celestial.moonDirection));
        else camera.lookAt(direction, 100.47, 0);
        const wind = { x: 2, z: 3 };
        rain.update(0.016, camera, rainfall, 0, wind, sky.state);
        snow.update(0.016, snowfall, 0.85, wind, 0, sky.state);

        // A/B w tej samej chwili, nad identyczną mapą chmur.
        render(false);
        if (rainfall || snowfall) {
            const reference = pixels.slice();
            render(true);
            let changed = 0;
            for (let i = 1; i < pixels.length; i += 4) {
                if (Math.abs(reference[i] - pixels[i]) > 10) changed++;
            }
            if (changed < 100) throw Error('Niewidoczny opad ' + name);
            changedPixels[name] = changed;
        }
        shots[name] = renderer.domElement.toDataURL().split(',')[1];
        let total = 0;
        for (let i = 0; i < pixels.length; i += 4) {
            total += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
        }
        luma[name] = Math.round(total / (WIDTH * HEIGHT));
        if (gl.getError() !== gl.NO_ERROR) throw Error('Błąd WebGL w ' + name);
    }

    frame('swit', 20.265, 'pierzaste', 1);
    frame('dzien', 20.4, 'przelotne', 1);
    frame('zachod', 23.736, 'przelotne', -1);
    frame('noc', 20, 'wyz', 1);
    frame('pelnia', 16, 'wyz', 'moon');
    const center = 4 * ((HEIGHT / 2) * WIDTH + WIDTH / 2);
    if (pixels[center + 2] < 100) throw Error('Brak tarczy księżyca w pełni');
    frame('deszcz', 20.4, 'niz', 1, { rainfall: 1 });
    frame('snieg', 20.4, 'niz', 1, { snowfall: 1, flat: true });
    if (!(luma.dzien > luma.zachod && luma.zachod > luma.noc && luma.noc > 0)) {
        throw Error('Niespodziewana jasność nieba ' + JSON.stringify(luma));
    }
    snow.dispose();
    rain.dispose();
    weather.dispose();
    sky.dispose();
    output.dispose();
    renderer.dispose();
    return { shots, luma, changedPixels };
}
