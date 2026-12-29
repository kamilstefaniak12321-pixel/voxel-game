import { WATER_SHALLOW_RGB, WATER_DEEP_RGB, WATER_ABSORPTION, WATER_MAX_DEPTH, WATER_FRESNEL_GLSL } from './WaterOptics.js';

// Jedna krótka grzywa w komórce. Jej oś zależy od przepływu, ale pozycja
// nie zależy od kąta nurtu, więc zakręt nie obraca wzoru wokół początku mapy.
const RIVER_STREAK_GLSL = /* glsl */ `
    float riverStreak(vec2 p, vec2 dir, float footprint) {
        vec2 cell = p * 0.62;
        vec3 h = fract(floor(cell).xyx * vec3(0.1031, 0.1030, 0.0973));
        h += dot(h, h.yzx + 33.33);
        vec3 seed = fract((h.xxy + h.yzz) * h.zyx);
        vec2 offset = fract(cell) - 0.5 - (seed.xy - 0.5) * 0.32;
        float along = dot(offset, dir);
        float across = dot(offset, vec2(-dir.y, dir.x)) + along * along * (seed.y - 0.5);
        float taper = 1.0 - smoothstep(0.04, 0.18 + 0.14 * seed.x, abs(along));
        float w = 0.012 + 0.020 * seed.y;
        return taper * smoothstep(0.15, 0.8, seed.z)
            * (1.0 - smoothstep(w * 0.4, w + footprint, abs(across))) * w / (w + 0.4 * footprint);
    }

`;
export const WATER_REFLECTION_GLSL = /* glsl */ `
    #ifndef POTATO
        uniform sampler2D uWaterMirror;
        uniform mat4 uWaterMirrorVP;
        uniform vec2 uWaterMirrorPlane;
        vec3 waterReflection(vec3 sky, vec2 p, float y, vec2 ripple) {
            float weight = uWaterMirrorPlane.y * (1.0 - smoothstep(0.16, 0.65, abs(y - uWaterMirrorPlane.x)));
            if (weight < 0.001) return sky;
            vec4 pos = uWaterMirrorVP * vec4(p.x, uWaterMirrorPlane.x, p.y, 1.0);
            if (pos.w < 0.01) return sky;
            vec2 uv = pos.xy / pos.w * 0.5 + 0.5 + ripple * vec2(0.009, 0.023);
            vec2 edge = min(uv, 1.0 - uv);
            weight *= smoothstep(0.0, 0.045, min(edge.x, edge.y));
            vec4 reflected = texture2D(uWaterMirror, uv);
            // Przezroczyste tło uzupełniamy bieżącym kolorem nieba.
            return mix(sky, reflected.rgb + sky * (1.0 - reflected.a), weight);
        }
    #endif
`;

export const WATER_SURFACE_GLSL = WATER_REFLECTION_GLSL + RIVER_STREAK_GLSL;

export const WATER_TRANSMISSION_GLSL = /* glsl */ `
    float waterDepth = vSurfaceProfile.y * (${WATER_MAX_DEPTH.toFixed(1)} / 255.0);
    float waterDetail = 1.0 - smoothstep(23.0, 62.0, distance(cameraPosition, vWaterWorld));
    vec2 ripple = vec2(0.0);
    float waterStreak = 0.0;
    if (vWaterFace > 0.5 && frozen < 1.0) {
        float speed = length(riverFlow);
        float current = smoothstep(0.09, 0.55, speed);
        vec2 velocity = mix(vec2(0.065, 0.025), riverFlow, current);
        // Dwie fazy adwekcji wygaszane przed zawinięciem. Dzięki temu zmiana
        // prędkości między sąsiednimi wierzchołkami nie rozciąga smug z czasem.
        float phase = fract(uTime * 0.32);
        float other = fract(phase + 0.5);
        float blend = abs(phase * 2.0 - 1.0);
        vec2 p = waterPlane - velocity * ((phase - 0.5) / 0.32);
        vec2 q = waterPlane - velocity * ((other - 0.5) / 0.32) + 7.31;
        if (waterDetail > 0.0) {
            #ifndef POTATO
                vec2 a = texture2D(uCloudNoise, p / vec2(22.0, 11.0)).ar;
                vec2 b = texture2D(uCloudNoise, q.yx / vec2(15.0, 8.0)).ar;
                ripple = (mix(a, b, blend) - 0.5) * waterDetail;
            #endif
            if (current > 0.0) {
                vec2 dir = riverFlow / speed;
                float width = max(waterTexels.x, waterTexels.y) / uAtlasTile;
                waterStreak = mix(riverStreak(p, dir, width), riverStreak(q, dir, width), blend)
                    * current * waterDetail * (0.78 + 0.22 * smoothstep(0.55, 2.8, speed));
            }
        }
        float pattern = clamp(waterColor.g / max(0.015, uWaterAverage.g), 0.45, 1.7);
        vec3 tint = mix(vec3(${WATER_DEEP_RGB.join(', ')}), vec3(${WATER_SHALLOW_RGB.join(', ')}),
            exp(-waterDepth * ${WATER_ABSORPTION}));
        waterColor.rgb = tint * (1.0 + (pattern - 1.0) * 0.33 * waterDetail + ripple.y * 0.09);
        waterColor.rgb = mix(waterColor.rgb, vec3(0.75, 0.94, 0.93), waterStreak);
    }
`;

export const WATER_OPACITY_GLSL = /* glsl */ `
    if (vWaterFace > 0.5 && waterDepth > 0.0) {
        float path = waterDepth / (0.58 + 0.42 * waterFacing);
        float through = (1.0 - uWaterOpacity) * 1.73 * exp(-path * ${WATER_ABSORPTION});
        float opacity = 1.0 - min(through, 0.93);
        diffuseColor.a = mix(opacity, max(opacity, uWaterOpacityGrazing), pow(1.0 - waterFacing, 3.0));
        diffuseColor.a = mix(diffuseColor.a, 1.0, waterStreak);
    }
    if (frozen > 0.0) {
        float opacity = mix(0.39, 0.97, smoothstep(0.15, 0.72, iceThickness));
        diffuseColor.a = mix(diffuseColor.a, 1.0, max(iceSnow, frozen * opacity));
    }
`;

export const WATER_LIGHT_GLSL = /* glsl */ `
    if (vWaterFace > 0.5 && uUnderwater < 0.5 && blockSky > 0.02) {
        vec3 incident = normalize(vWaterWorld - cameraPosition);
        vec3 n = normalize(vec3(ripple.x * 0.11, 1.0, ripple.y * 0.13));
        vec3 reflectedDir = reflect(incident, n);
        float facing = clamp(dot(-incident, n), 0.0, 1.0);
        float fresnel = ${WATER_FRESNEL_GLSL};
        #ifdef POTATO
            vec3 radiance = mix(uSkyHorizon, uSkyZenith, sqrt(max(0.0, reflectedDir.y)));
        #else
            vec3 sky = skyColor(reflectedDir);
            float sun = max(0.0, dot(reflectedDir, uSunDirection));
            sky += uSunHalo * (2.5 * pow(sun, 620.0)) * smoothstep(0.0, 0.1, uSunDirection.y);
            vec3 radiance = waterReflection(sky, vWaterWorld.xz, vWaterWorld.y, ripple);
        #endif
        fresnel *= smoothstep(0.02, 0.65, blockSky) * (1.0 - waterFoam) * (1.0 - waterStreak) * uLightingMaterial.y;
        fresnel *= iceReflection(iceThickness, iceSnow);
        outgoingLight = mix(outgoingLight, radiance, fresnel);
    }
`;
