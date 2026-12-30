import { WATER_WAVE_HEIGHT } from '../config.js';
import { seaSurfaceUniform } from '../world/seaLevel.js';

// The colour pass and every shadow caster use the same deformation. Shadow
// passes own their time sample so a multi-frame map never mixes wind poses.
export const plantWindUniforms = {
    uTime: { value: 0 },
    uWaveHeight: { value: WATER_WAVE_HEIGHT },
    // Fale sztormowe na morzu (WaterWave.js - seaSwell): x wysokość
    // (bloki), yz kierunek wiatru, w zasięg od kamery. Ustawia Game.
    // (Zwykła tablica - ten plik nie zależy od three.js.)
    uSeaWave: { value: [0, 1, 0, 64] },
    // Wierzch tafli morza wczytanego świata (world/seaLevel.js).
    uSeaSurface: seaSurfaceUniform,
    // Kołysanie roślin na wietrze: 1 - wł., 0 - wył. (Ustawienia -> Modele).
    // Liście na wodzie dalej falują razem z wodą.
    uPlantSway: { value: 1 },
    // xy: kierunek podmuchu, z: siła, w: poprawka fazy przy skręcie.
    // W tle menu wieje łagodna bryza. Gra wstawia wiatr z Weather.
    uPlantFlow: { value: [.94, .341, .54, .5] },
    // Pole kontaktów wokół gracza (x, z, wysokość odniesienia, aktywność).
    uPlantBendInfo: { value: [0, 0, 0, 0] },
    uPlantBend: { value: null },
    // Kołysanie drzew (1.40.0, blocks/treeSway.js): xy - kierunek wiatru
    // (x, z świata), z - siła 0-1 (0 - wyłączone), w - poprawka fazy.
    uTreeWind: { value: [1, 0, 0.12, 0] }
};

// Wygięcie drzewa: wierzchołek pnia albo liści niesie w plantMotion.x
// wysokość nad ziemią × pierwiastek z giętkości gatunku (bajt, ćwierć
// bloku na krok). Przy ziemi zero, wyżej rośnie z kwadratem. Faza zależy
// tylko od miejsca w świecie (wolno zmienna), więc całe drzewo idzie razem.
// Stałe: blocks/treeSway.js (SWAY_STEPS, SWAY_BEND, SWAY_MAX).
export const TREE_SWAY_GLSL = /* glsl */ `
    uniform vec4 uTreeWind;
    vec3 treeSwayOffset(vec3 worldPosition, float code, float time) {
        if (code <= 0.0 || uTreeWind.z <= 0.0) return vec3(0.0);
        float height = code * 63.75;
        float bend = min(0.45, height * height * 0.0016) * uTreeWind.z;
        // Ten sam front co na łące, z lekkim opóźnieniem cięższej korony.
        float phase = time * 1.74532925 + uTreeWind.w - .43 * dot(worldPosition.xz, uTreeWind.xy);
        float gust = 0.5 + 0.34 * sin(phase - 1.2) + 0.16 * sin(.8 * time + dot(worldPosition.xz, vec2(.06,.045)));
        float side = .15 * sin(phase - 2.4);
        vec2 push = (uTreeWind.xy * gust + vec2(-uTreeWind.y, uTreeWind.x) * side) * bend;
        return vec3(push.x, 0.0, push.y);
    }
`;

export const plantShadowState = { natural: false };

// Zachowaj fazę nad graczem podczas obrotu wiatru. Bez tej poprawki
// drobny skręt w odległości 10 000 bloków przesuwałby falę o całe pola.
const WAVE_NUMBER = .43;
const TAU = Math.PI * 2;
export function updatePlantFlow(flow, wind, dt, x, z, enabled = true, initial = false) {
    const speed = Math.max(0, wind.speed);
    const response = initial ? 1 : -Math.expm1(-Math.max(0, dt) * 5);
    if (speed > .03 && (wind.x || wind.z)) {
        const turn = Math.atan2(flow[0] * wind.z - flow[1] * wind.x, flow[0] * wind.x + flow[1] * wind.z);
        const angle = Math.atan2(flow[1], flow[0]) + turn * response;
        const dx = Math.cos(angle), dz = Math.sin(angle);
        flow[3] = (flow[3] + ((dx - flow[0]) * x + (dz - flow[1]) * z) * WAVE_NUMBER) % TAU;
        flow[0] = dx;
        flow[1] = dz;
    }
    // Prędkość z Weather zawiera już lokalne porywy.
    const push = Math.min(1, speed * 1.32 / (speed + 4.2));
    flow[2] = enabled ? flow[2] + (push - flow[2]) * response : 0;
}

export const BEND_SIZE = 128;
export const BEND_SPAN = 32;
export const BEND_HEIGHT = 16;
export const BEND_SCALE = .46;

const FLOW_GLSL = /* glsl */ `
    uniform vec4 uPlantFlow;
    // Fala wędruje z wiatrem. Stałe zróżnicowanie fazy w świecie
    // przełamuje równoległe pasy i nie przeskakuje na granicy chunka.
    vec2 plantGust(vec2 p, float time) {
        vec2 axis = uPlantFlow.xy;
        float phase = time * 1.74532925 + uPlantFlow.w - ${WAVE_NUMBER} * dot(p, axis);
        float local = dot(p, vec2(.63, -.87));
        float front = phase + .34 * sin(local * .41);
        float swell = .57 + .30 * sin(front - .85) + .13 * sin(front * 2.0 + local);
        float flutter = .12 * sin(front * 2.0 - local) + .06 * sin(front * 3.0 + local * 2.2);
        return (axis * swell + vec2(-axis.y, axis.x) * flutter) * uPlantFlow.z;
    }
`;

export const PLANT_WIND_GLSL = /* glsl */ `
    ${FLOW_GLSL}
    uniform float uPlantSway;
    uniform vec4 uPlantBendInfo;
    uniform sampler2D uPlantBend;
    vec2 plantContact(vec3 p) {
        vec2 delta = abs(p.xz - uPlantBendInfo.xy);
        if (uPlantBendInfo.w == 0.0 || max(delta.x, delta.y) >= ${BEND_SPAN / 2 - .25}) return vec2(0.0);
        vec4 field = texture2D(uPlantBend, p.xz / ${BEND_SPAN}.0);
        if (field.a < .01) return vec2(0.0);
        // Alfa oddziela pusty brzeg od rzeczywistej wysokości podczas
        // interpolacji. Przejście pod gałęzią nie ugina roślin piętro wyżej.
        float y = uPlantBendInfo.z + (field.b / field.a - .5) * ${BEND_HEIGHT}.0;
        float h = p.y - y;
        float overlap = smoothstep(-.30, .12, h) * (1.0 - smoothstep(.96, 1.68, h));
        return (field.rg * 255.0 - 128.0) * (${BEND_SCALE} / 127.0) * overlap;
    }
    vec3 plantWindOffset(vec3 worldPosition, vec2 motion, float time, float waveHeight) {
        vec3 offset = vec3(0.0);
        if (motion.y > 0.75) {
            float wave = sin(worldPosition.x * 0.9 + time * 1.3) * 0.5
                + sin(worldPosition.z * 1.3 - time * 1.05) * 0.35
                + sin((worldPosition.x + worldPosition.z) * 0.45 + time * 0.7) * 0.15;
            offset.y = wave * waveHeight;
            return offset;
        }
        if (motion.x <= 0.0) return offset;
        float phase = worldPosition.x * 0.45 + worldPosition.z * 0.35;
        if (motion.y > 0.56) {
            // Stacked kelp and seagrass share a slow current. World height
            // gives a continuous phase even across the joints of long stems.
            float drift = time * 0.83 + phase - worldPosition.y * 0.64;
            offset.x = motion.x * (sin(drift) * 0.095 + sin(drift * 1.7) * 0.024);
            offset.z = motion.x * cos(time * 0.54 + phase + worldPosition.y * 0.45) * 0.063;
        } else if (motion.y > 0.25) {
            offset.x = motion.x * sin(time * 0.65 + phase) * 0.018;
            offset.z = motion.x * cos(time * 0.5 + phase) * 0.012;
        }
        if (motion.y > .25) {
            offset *= uPlantSway;
            offset.xz += plantContact(worldPosition) * motion.x * .58;
            return offset;
        }
        float flex = motion.x * (.62 + .38 * motion.x);
        if (uPlantSway > 0.0) offset.xz = plantGust(worldPosition.xz, time) * (.265 * flex);
        // Przy silnym kontakcie ruch ciała przejmuje źdźbło. Końcówka
        // zatacza łuk, zamiast rozciągać się w poziomie jak guma.
        vec2 touch = plantContact(worldPosition);
        offset.xz = offset.xz * (1.0 - min(.86, length(touch) * 2.0)) + touch * motion.x;
        offset.y = -min(.195, .85 * dot(offset.xz, offset.xz));
        return offset;
    }
`;
