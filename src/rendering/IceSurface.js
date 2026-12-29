import { WATER_SURFACE } from '../config.js';
import { ICE_HEIGHT, ICE_SOLID } from '../world/SurfaceIce.js';
import { ICE_MAP_GLSL } from './IceMap.js';

// Pierwsza cienka błona zatrzymuje zmarszczki zanim wytrzyma ciężar gracza.
// Ten sam współczynnik wygasza nurt, pianę i kręgi po kroplach deszczu.
export const ICE_FILM = 0.26;
export const ICE_MASK_GLSL = /* glsl */ `
    ${ICE_MAP_GLSL}
    float iceFilm(float thickness) {
        return smoothstep(0.0, ${ICE_FILM}, thickness);
    }
`;

// Podnosimy wspólny róg czterech komórek również po stronie otwartej
// wody. Dzięki temu na brzegu lodu i na szwie chunków nie ma szczelin.
export const ICE_WAVE_GLSL = /* glsl */ `
    ${ICE_MASK_GLSL}
    float iceWave(vec3 world, float wave) {
        if (uIceActive <= 0.0) return wave;
        float edge = max(
            max(surfaceIceAt(world + vec3(-0.5, 0.0, -0.5)), surfaceIceAt(world + vec3(0.5, 0.0, -0.5))),
            max(surfaceIceAt(world + vec3(-0.5, 0.0,  0.5)), surfaceIceAt(world + vec3(0.5, 0.0,  0.5))));
        float lift = ${(ICE_HEIGHT - WATER_SURFACE).toFixed(4)} * smoothstep(0.0, ${ICE_SOLID}, edge);
        return mix(wave, lift, iceFilm(edge));
    }
`;

// Barwa w świetle liniowym. Lód cienki jest ciemny i szklisty, przy
// grubości pozwalającej wejść na taflę staje się mlecznobłękitny.
export const ICE_SURFACE_GLSL = /* glsl */ `
    ${ICE_MASK_GLSL}
    float iceReflection(float thickness, float snow) {
        return (1.0 - 0.62 * smoothstep(0.22, 0.85, thickness)) * (1.0 - 0.96 * snow);
    }

    vec3 iceAlbedo(vec3 world, float thickness, float footprint, out float snow) {
        vec2 p = (floor(world.xz * 16.0) + 0.5) / 16.0;
        float detail = 1.0 - smoothstep(0.055, 0.23, footprint);
        vec4 veil = textureLod(uCloudNoise, p / 27.0, log2(max(1.0, footprint * 9.5)));
        float cloudy = 0.72 * smoothstep(${ICE_SOLID} - 0.18, ${ICE_SOLID} + 0.08, thickness)
            + 0.28 * thickness;
        vec3 ice = mix(vec3(0.058, 0.195, 0.29), vec3(0.36, 0.62, 0.79), cloudy);
        ice *= 0.86 + 0.21 * veil.r + 0.07 * veil.a;

        // Dwie rodziny załamanych rys. Uskoki i uwięzione pęcherzyki
        // leżą na siatce pikseli świata. W oddali zostaje tylko zmętnienie.
        if (detail > 0.0) {
            vec2 along = vec2(p.x + p.y * 0.61, p.y - p.x * 0.37);
            vec2 cut = abs(fract(along * vec2(0.29, 0.44) + veil.rg * 0.49 + veil.a * 0.036) - 0.5);
            float line = min(cut.x * 3.45, cut.y * 2.27 + step(0.46, veil.g));
            float vein = (1.0 - smoothstep(0.014, 0.05, line)) * smoothstep(0.16, 0.58, veil.b);
            float bubble = step(0.984, textureLod(uCloudNoise, p / 3.7, 0.0).a);
            ice = mix(ice, vec3(0.80, 0.95, 1.0), detail * max(0.58 * vein, 0.43 * bubble));
        }

        snow = 0.0;
        if (uSnow.x > 0.0 && thickness > ${ICE_SOLID}) {
            float cover = snowCoverAt(world) * smoothstep(${ICE_SOLID}, 0.93, thickness);
            // Wiatr odsłania około jednej trzeciej tafli nawet w środku
            // zimy. Duże płaty (G) przecinają wydłużone smugi (B).
            cover *= 0.27 + 0.46 * veil.g + 0.20 * veil.b;
            snow = smoothstep(0.16, 0.84, cover);
            if (detail > 0.0) snow = mix(snow, snowPixel(world, cover), detail);
            ice = mix(ice, uSnowColor * (0.91 + 0.07 * veil.a), snow * 0.92);
        }
        return ice;
    }
`;
