// Struga zawija się na progu. Ostatni fragment tafli i pionowy bok
// korzystają ze wspólnej współrzędnej odległości wzdłuż wody i zegara.
// Rozmiar szczegółów odpowiada teksturom 16×16 na blok. Z daleka
// drobne smugi zanikają na rzecz wspólnej barwy z FarTerrain.

import * as THREE from 'three';

export const waterfallColorUniforms = {
    uWaterAverage: { value: new THREE.Color(0.06, 0.2, 0.62) }
};

// Prędkość po rozpędzeniu w pikselach tekstury na sekundę.
export const WATERFALL_PIXEL_SPEED = 76;
export const WATERFALL_FOAM_START = 0.35;
export const WATERFALL_FOAM_FULL = 4.8;

// Stopnie koloru: mnożniki średniego koloru wody i domieszka bieli.
export const WATERFALL_SHADES = Object.freeze({
    deep: [0.55, 0.0],
    dark: [0.78, 0.02],
    mid: [1.0, 0.08],
    bright: [1.3, 0.2],
    light: [1.3, 0.5],
    pale: [1.0, 0.74],
    white: [1.0, 0.95]
});

const shade = ([scale, white]) => `mix(base * ${scale.toFixed(3)}, vec3(1.0), ${white.toFixed(3)})`;

export const WATERFALL_PIXEL_GLSL = /* glsl */ `
    // x = położenie w poprzek strugi, y = ile zostało do krawędzi.
    // Gdy odsłoniętych jest kilka ścian, wybieramy najbliższą.
    vec2 waterfallApproach(vec2 p, int edges) {
        vec2 cell = fract(p);
        float dx = min((edges & 1) != 0 ? cell.x : 2.0, (edges & 2) != 0 ? 1.0 - cell.x : 2.0);
        float dz = min((edges & 4) != 0 ? cell.y : 2.0, (edges & 8) != 0 ? 1.0 - cell.y : 2.0);
        return dx < dz ? vec2(p.y, dx) : vec2(p.x, dz);
    }

    vec4 waterfallPixel(sampler2D noiseMap, vec2 plane, float depth, float time, vec3 base) {
        // Całka odwrotności prędkości. Smugi płyną wolniej przy krawędzi,
        // wydłużają się w locie i osiągają prędkość końcową po 4 blokach.
        // Dalej faza zależy wyłącznie od wysokości w świecie, więc nie
        // resetuje się nawet tam, gdzie licznik spadku kończy się na 16.
        float remaining = max(4.0 - depth, 0.0);
        float track = plane.y + 0.135 * remaining * remaining;
        float offset = time * ${(WATERFALL_PIXEL_SPEED / 16).toFixed(2)};
        float across = (floor(plane.x * 16.0) + 0.5) / 16.0;
        float run = floor((track + offset) * 16.0) / 16.0;

        // Współbieżne pasma różnej szerokości. Cienkie włókna i pęcherzyki
        // odrywają się od szerszego języka wody zamiast pulsować w miejscu.
        vec2 ribbon = textureLod(noiseMap, vec2(across / 20.0, run / 62.0), 0.0).ar;
        float bend = (ribbon.x - 0.5) * 0.13;
        float jet = textureLod(noiseMap, vec2((across + bend) / 5.2, (run + offset * 0.045) / 24.0), 0.0).a;
        float fleck = textureLod(noiseMap, vec2((across - bend) / 2.4, (run - offset * 0.07) / 8.5), 0.0).a;
        float intensity = 0.48 * ribbon.x + 0.34 * jet + 0.18 * fleck;
        float gloss = smoothstep(0.62, 0.88, 0.45 * jet + 0.55 * fleck);
        vec3 stream = mix(${shade(WATERFALL_SHADES.deep)}, ${shade(WATERFALL_SHADES.bright)}, intensity);
        stream = mix(stream, ${shade(WATERFALL_SHADES.pale)}, gloss * (0.32 + 0.45 * ribbon.x));

        // Języki spieniają się na różnych wysokościach. Nawet przy dużym
        // spadku między białymi warkoczami zostają prześwity na głębszą wodę.
        float air = smoothstep(${WATERFALL_FOAM_START.toFixed(2)}, ${WATERFALL_FOAM_FULL.toFixed(2)},
            depth + 1.8 * (ribbon.x - 0.5) + 1.1 * (jet - 0.5));
        float lace = smoothstep(0.25, 0.58, intensity + 0.11 * (ribbon.y - 0.5));
        float foam = air * (0.15 + 0.85 * lace);
        vec3 white = mix(${shade(WATERFALL_SHADES.pale)}, ${shade(WATERFALL_SHADES.white)}, smoothstep(0.1, 0.85, fleck));
        return vec4(mix(stream, white, foam), foam);
    }
`;

// Średni kolor (jak z daleka) - żeby drobne piksele nie migotały.
export const WATERFALL_AVERAGE_GLSL = /* glsl */ `
    vec3 waterfallAverage(float depth, vec3 base) {
        float amount = smoothstep(${WATERFALL_FOAM_START.toFixed(2)}, ${WATERFALL_FOAM_FULL.toFixed(2)}, depth);
        vec3 water = ${shade(WATERFALL_SHADES.dark)};
        vec3 foam = mix(${shade(WATERFALL_SHADES.white)}, ${shade(WATERFALL_SHADES.mid)}, 0.35);
        return mix(water, foam, amount);
    }
`;

// Piana zaczyna się przy linii uderzenia. Wiry zawijają kolejne
// grzbiety, a między nimi widać wodę i pojedyncze pęcherzyki.
export const WATERFALL_POOL_FOAM_GLSL = /* glsl */ `
    vec4 waterfallPoolFoam(vec2 pixel, vec2 spill, vec2 flow, vec2 size, vec3 base) {
        float distanceFromFall = length(spill);
        vec2 outward = spill / max(distanceFromFall, 0.25);
        float speed = length(flow);
        float downstream = dot(outward, flow) / max(speed, 1.0);
        float strength = size.y;
        float reach = max(0.0, distanceFromFall - 0.44) / max(0.5, size.x - 0.44);

        // Ten sam ruch na całej szerokości wodospadu. Fazy świata są
        // okresowe, dzięki czemu nie zależą od wyboru aktywnych źródeł.
        vec2 uv = mod(pixel, 64.0) * 0.25;
        vec2 velocity = flow * 0.18 + vec2(0.037, -0.052);
        vec2 eddy = texture2D(uFoamPattern, uv - fract(velocity * uFoamTime)).rg - 0.5;
        float along = dot(eddy, outward);
        vec2 curl = vec2(eddy.y, -eddy.x);
        float turn = distanceFromFall + 0.85 * along + 0.35 * dot(curl, outward);
        float pulse = sin(6.7 * turn - uFoamTime * (4.8 + min(3.0, speed) * 2.4));
        float comb = smoothstep(-0.2, 0.95, pulse);
        vec2 relief = 0.34 * eddy + 0.16 * curl * pulse;
        vec4 lace = texture2D(uFoamPattern, uv + relief - fract(flow * (0.24 * uFoamTime)));
        vec4 bubbles = texture2D(uFoamPattern, uv * 2.0 + relief * 0.66
            - fract((flow * 0.42 + vec2(0.09, 0.13)) * uFoamTime));

        // Pod strugą jest gruba, ciągle wzburzona warstwa. Im dalej,
        // tym wyraźniej pęka, pozostawiając tylko cienkie nitki i oczka.
        float edge = reach + 0.31 * along + 0.16 * (lace.r - 0.5) - 0.09 * downstream;
        float core = 1.0 - smoothstep(0.04, 0.26 + 0.26 * strength, edge);
        float spread = 1.0 - smoothstep(0.28, 0.75 + 0.16 * downstream, edge);
        float wall = max(lace.b, 0.82 * bubbles.b);
        float holes = max(lace.a, 0.77 * bubbles.a);
        float spray = smoothstep(0.45, 0.88, 0.52 * comb + 0.35 * bubbles.g + 0.68 * wall);
        float opacity = mix(spread * spray, 0.98, core);
        opacity *= (0.68 + 0.5 * strength) * (1.0 - holes * mix(0.91, 0.22, core));
        float air = clamp(0.28 + 0.38 * core + 0.31 * comb + 0.45 * wall - 0.4 * holes, 0.0, 1.0);
        return vec4(mix(mix(base, vec3(0.55, 0.89, 0.91), 0.57), vec3(1.0), air), opacity);
    }
`;
