import * as THREE from 'three';

import {
    STAR_COUNT
} from '../../config.js';

// ------------------------------------------------------------
// WARSTWA: GWIAZDY
//
// Punkty rozsiane po kuli wokół kamery. Każda gwiazda ma własną
// jasność, kolor (od niebieskawych po pomarańczowe) i rytm
// migotania. Im jaśniejsze niebo (zmierzch, księżyc w pełni),
// tym więcej najsłabszych gwiazd znika (state.starLimit). Cała kula obraca się razem z niebem (Celestial.js),
// więc gwiazdy wschodzą i zachodzą jak słońce.
//
// Gwiazdy są zawsze te same (stały seed), niezależnie od świata.
// ------------------------------------------------------------

const DISTANCE = 96;

const STAR_SEED = 20261010;

// Kolory gwiazd i jak często występują.

const STAR_COLORS = [
    { color: new THREE.Color('#edf9ff'), weight: 5 },
    { color: new THREE.Color('#a7d6ff'), weight: 3 },
    { color: new THREE.Color('#ffe7af'), weight: 3 },
    { color: new THREE.Color('#ffba89'), weight: 1 }
];


// Prosty generator liczb losowych z seedem.

function createRandom(seed) {

    let state = seed >>> 0;

    return () => {

        state = (state + 0x6D2B79F5) >>> 0;

        let t = state;

        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;

    };

}


export class Stars {

    constructor() {

        const random = createRandom(STAR_SEED);

        const positions = new Float32Array(STAR_COUNT * 3);
        const colors = new Float32Array(STAR_COUNT * 3);
        const sizes = new Float32Array(STAR_COUNT);
        const phases = new Float32Array(STAR_COUNT);
        const ranks = new Float32Array(STAR_COUNT);

        const totalWeight = STAR_COLORS.reduce((sum, c) => sum + c.weight, 0);


        for (let i = 0; i < STAR_COUNT; i++) {

            // Równomiernie po kuli.

            const z = random() * 2 - 1;
            const angle = random() * Math.PI * 2;
            const r = Math.sqrt(1 - z * z);

            positions[i * 3] = r * Math.cos(angle) * DISTANCE;
            positions[i * 3 + 1] = r * Math.sin(angle) * DISTANCE;
            positions[i * 3 + 2] = z * DISTANCE;


            // Dużo słabych gwiazd, mało jasnych. rank: 0 = najsłabsza,
            // 1 = najjaśniejsza (słabe znikają pierwsze).

            const rank = random();

            const brightness = rank ** 4;

            ranks[i] = rank;

            // Kilka drogowskazów na niebie. Krzyżyk ma nieparzysty
            // rozmiar, żeby jego środek był pojedynczym pikselem.
            sizes[i] = rank > 0.995 ? 7 : rank > 0.98 ? 5 : rank > 0.88 ? 3 : rank > 0.65 ? 2 : 1;


            let pick = random() * totalWeight;

            let starColor = STAR_COLORS[0].color;

            for (const entry of STAR_COLORS) {

                pick -= entry.weight;

                if (pick <= 0) {
                    starColor = entry.color;
                    break;
                }

            }

            const light = (0.14 + 0.86 * brightness) * (sizes[i] === 2 ? 0.55 : 1);

            colors[i * 3] = starColor.r * light;
            colors[i * 3 + 1] = starColor.g * light;
            colors[i * 3 + 2] = starColor.b * light;


            phases[i] = random() * 10;

        }


        // Najjaśniejsze gwiazdy na początek - w trybie ziemniaka
        // rysujemy tylko początek listy (setLowDetail).

        const order = [...ranks.keys()].sort((a, b) => ranks[b] - ranks[a]);

        const sorted = (array, size) => {

            const result = new Float32Array(array.length);

            order.forEach((from, to) => {
                for (let k = 0; k < size; k++) {
                    result[to * size + k] = array[from * size + k];
                }
            });

            return result;

        };


        const geometry = new THREE.BufferGeometry();

        geometry.setAttribute('position', new THREE.BufferAttribute(sorted(positions, 3), 3));
        geometry.setAttribute('aColor', new THREE.BufferAttribute(sorted(colors, 3), 3));
        geometry.setAttribute('aSize', new THREE.BufferAttribute(sorted(sizes, 1), 1));
        geometry.setAttribute('aPhase', new THREE.BufferAttribute(sorted(phases, 1), 1));
        geometry.setAttribute('aRank', new THREE.BufferAttribute(sorted(ranks, 1), 1));


        this.material = new THREE.ShaderMaterial({

            uniforms: {
                uVisibility: { value: 0 },
                uLimit: { value: 0 },
                uSpace: { value: 0 },
                uTime: { value: 0 },
                uPixelRatio: { value: 1 }
            },

            vertexShader: /* glsl */ `
                attribute vec3 aColor;
                attribute float aSize;
                attribute float aPhase;
                attribute float aRank;

                uniform float uVisibility;
                uniform float uLimit;
                uniform float uSpace;
                uniform float uTime;
                uniform float uPixelRatio;

                varying vec3 vColor;
                varying float vSize;

                void main() {

                    vec4 world = modelMatrix * vec4(position, 1.0);

                    // Przy horyzoncie gwiazdy gasną (gruba warstwa powietrza).
                    // W kosmosie nie ma powietrza: widać je wszędzie
                    // i nie migoczą.

                    float height = normalize(world.xyz).y;

                    float aboveHorizon = mix(smoothstep(-0.02, 0.2, height), 1.0, uSpace);

                    float twinkle = 0.82 + 0.18 * sin(uTime * (0.9 + aPhase * 0.24) + aPhase * 40.0);

                    twinkle = mix(twinkle, 1.0, uSpace);

                    // Słabe gwiazdy znikają, gdy niebo jest jaśniejsze.

                    float shown = smoothstep(uLimit, uLimit + 0.06, aRank);

                    vColor = aColor * uVisibility * aboveHorizon * twinkle * shown;

                    vSize = aSize;
                    gl_PointSize = aSize * max(1.0, floor(uPixelRatio + 0.5));

                    gl_Position = projectionMatrix * viewMatrix * world;

                }
            `,

            fragmentShader: /* glsl */ `
                varying vec3 vColor;
                varying float vSize;

                void main() {

                    float shape = 1.0;
                    if (vSize >= 3.0) {
                        vec2 cell = abs(floor(gl_PointCoord * vSize) - floor(vSize * 0.5));
                        float arm = max(cell.x, cell.y);
                        shape = min(cell.x, cell.y) > 0.0 ? 0.0 : 1.0 / (1.0 + 2.8 * arm * arm);
                    }

                    gl_FragColor = vec4(vColor * shape, 1.0);

                    #include <colorspace_fragment>

                }
            `,

            blending: THREE.AdditiveBlending,
            depthWrite: false

        });


        this.object = new THREE.Points(geometry, this.material);

        this.object.renderOrder = 3;
        this.object.frustumCulled = false;

        this.time = 0;

    }


    // Tryb ziemniaka: tylko część najjaśniejszych gwiazd (share 0-1).

    setLowDetail(on, share) {

        this.object.geometry.setDrawRange(0, on ? Math.ceil(STAR_COUNT * share) : Infinity);

    }


    update(state, celestial, dt, pixelRatio) {

        this.time += dt;

        this.object.quaternion.copy(celestial.starRotation);


        const uniforms = this.material.uniforms;

        uniforms.uVisibility.value = state.starVisibility;
        uniforms.uLimit.value = state.starLimit;
        uniforms.uSpace.value = state.space;
        uniforms.uTime.value = this.time;
        uniforms.uPixelRatio.value = pixelRatio;


        this.object.visible = state.starVisibility > 0.001;

    }


    dispose() {

        this.object.geometry.dispose();
        this.material.dispose();

    }

}
