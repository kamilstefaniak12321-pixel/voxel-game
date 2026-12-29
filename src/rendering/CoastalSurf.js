import { COAST_SURF_RANGE } from '../config.js';

// Odległość rośnie od linii wody w głąb morza. Dodatnia faza czasu
// przesuwa więc grzbiet ku lądowi także na zakrętach i wyspach.
export const SURF_WAVE_GLSL = /* glsl */ `
    const float surfRange = ${COAST_SURF_RANGE.toFixed(1)};
    const float surfFrequency = 0.94;

    float surfPhase(vec2 p, float time) {
        return time * 1.91 + 0.72 * sin(p.x * 0.17 + p.y * 0.13 + time * 0.47)
            + 0.38 * sin(p.y * 0.29 - p.x * 0.21 - time * 0.69);
    }

    float surfLift(vec2 p, vec2 coast, float time) {
        float d = (1.0 - coast.x) * surfRange;
        float phase = surfPhase(p, time) + d * surfFrequency;
        float crest = 0.5 + 0.5 * cos(phase);
        float height = (0.30 + 0.11 * coast.y) * (crest * crest * crest - 0.22);
        // Wspólna krawędź z lądem nie podnosi się. W dali tafla wraca
        // do poziomu uproszczonego morza tak samo jak przy sztormie.
        float nearView = 1.0 - smoothstep(uSeaWave.w * 0.6, uSeaWave.w * 0.92, distance(p, cameraPosition.xz));
        return height * nearView * smoothstep(0.0, 1.35, d) * smoothstep(0.0, 0.36, coast.x);
    }
`;

// x — pokrycie pianą, y — podświetlenie wody w grzbiecie. Przybój ma
// ten sam kształt i rytm co fala pod nim, także w trybie ziemniaka.
export const SURF_FOAM_GLSL = /* glsl */ `
    vec2 surfFoam(sampler2D noiseMap, vec2 p, vec3 coast, float time, float storm, float width) {
        // Przy ujściu rzeki neutralny wierzchołek zmniejsza udział morza.
        // Bez podzielenia przez tę wagę całe 12 bloków fal zmieściłoby
        // się w ostatnim bloku przed rzeką.
        float weight = max(coast.z, 0.0001);
        float proximity = coast.x / weight;
        float cliff = coast.y / weight;
        float d = (1.0 - proximity) * surfRange;
        float impact = surfPhase(p, time);
        float phase = impact + d * surfFrequency;
        float breaker = smoothstep(0.19, 0.75, proximity + 0.08 * storm);

        // Szerokie plamy rozrywają grzywę. Drobiny wirują, gdy grzbiet
        // przechodzi pod nimi. Z bliska ich brzegi trzymają siatkę 16×16.
        vec4 cells = textureLod(noiseMap, (p + vec2(0.34, -0.21) * time) / 39.0, log2(max(1.0, width * 6.5)));
        float grain = cells.a;
        #ifndef POTATO
            vec2 pixel = mix((floor(p * 16.0) + 0.5) / 16.0, p, smoothstep(0.035, 0.09, width));
            vec2 curl = vec2(sin(phase + cells.g), cos(phase + cells.r)) * 0.18;
            grain = textureLod(noiseMap, (pixel + curl) / 8.0, log2(max(1.0, width * 32.0))).a;
        #endif
        float froth = cells.a * 0.42 + cells.r * 0.24 + grain * 0.34;
        float tip = cos(phase + (cells.a - 0.5) * 0.86 + (grain - 0.5) * 0.31);
        float crest = smoothstep(0.58, 0.99, tip);
        float patches = smoothstep(0.20, 0.70, cells.g + 0.24 * cliff + 0.14 * storm);
        float foam = crest * patches * breaker * smoothstep(0.22, 0.49, froth);

        // Po uderzeniu piana na chwilę rozszerza się w morze. Pod klifem
        // zostaje szerszy pas wzburzonej wody niż na łagodnej plaży.
        float pulse = 0.5 + 0.5 * cos(impact - 0.84);
        float reach = 0.22 + 1.14 * pulse + 0.64 * cliff + 0.32 * storm + (cells.a - 0.5) * 0.65;
        float wash = 1.0 - smoothstep(reach - 0.38, reach + 0.36, d);
        float spray = smoothstep(0.41, 0.67, froth + 0.14 * pulse + 0.11 * cliff);
        foam = max(foam, wash * (0.14 + 0.86 * spray));
        return vec2(foam * coast.z, max(wash, breaker * smoothstep(-0.15, 0.94, tip)) * coast.z);
    }
`;
