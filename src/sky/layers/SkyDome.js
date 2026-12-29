import * as THREE from 'three';
import { lightingUniforms } from '../../rendering/LightingDiagnostics.js';

import {
    skyUniforms,
    SKY_COLOR_GLSL
} from '../skyShader.js';

// ------------------------------------------------------------
// WARSTWA: KOPUŁA NIEBA
//
// Wielka kula dookoła kamery, od środka pomalowana kolorem nieba
// (gradient, zachody - patrz skyShader.js). Rysowana jako pierwsza,
// wszystko inne jest na niej.
//
// Wysoko nad ziemią (kosmos, uSpace) kopuła czernieje - najpierw
// w zenicie, na końcu przy horyzoncie. Z wysoka gradient zaczyna się
// od widocznego horyzontu (uHorizonDip), a nie od linii poziomu.
// ------------------------------------------------------------

export const DOME_RADIUS = 100;

// Kolor nieba w kosmosie (sRGB).

const SPACE_COLOR = new THREE.Color('#010208');


export class SkyDome {

    constructor() {

        this.material = new THREE.ShaderMaterial({

            uniforms: {
                ...skyUniforms,
                uLightingNatural: lightingUniforms.uLightingNatural,
                uMoonDirection: { value: new THREE.Vector3() },
                uMoonGlow: { value: new THREE.Color(0, 0, 0) }
            },

            vertexShader: /* glsl */ `
                varying vec3 vDirection;

                void main() {
                    vDirection = position;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,

            fragmentShader: /* glsl */ `
                varying vec3 vDirection;

                uniform float uSpace;
                uniform float uHorizonDip;
                uniform float uLightingNatural;
                uniform vec3 uMoonDirection;
                uniform vec3 uMoonGlow;

                ${SKY_COLOR_GLSL}

                void main() {

                    vec3 direction = normalize(vDirection);

                    // Z wysoka horyzont jest niżej niż linia poziomu -
                    // gradient nieba zaczyna się od niego.

                    vec3 skyDirection = direction;

                    skyDirection.y = (direction.y - uHorizonDip) / (1.0 - uHorizonDip);

                    vec3 color = skyColor(normalize(skyDirection));

                    // Lokalna poświata pełni, przed zasłonięciem przez
                    // chmury. Gaśnie przy linii, w której niebo łączy się
                    // z mgłą. Środek podąża za tarczą także ponad górami.
                    float separation = max(0.0, 1.0 - dot(direction, uMoonDirection));
                    float halo = 1.0 / (1.0 + 180.0 * separation);
                    color += uMoonGlow * halo * halo * smoothstep(0.0, 0.18, skyDirection.y);

                    // Kosmos: czernieje od zenitu w dół.

                    float space = clamp(uSpace * 1.5 - (1.0 - direction.y) * 0.25, 0.0, 1.0);

                    color = mix(color, vec3(${SPACE_COLOR.r.toFixed(5)}, ${SPACE_COLOR.g.toFixed(5)}, ${SPACE_COLOR.b.toFixed(5)}), space);

                    gl_FragColor = vec4(color, 1.0);

                    #include <colorspace_fragment>

                    // Odrobina szumu, żeby w ciemnym gradiencie nie było
                    // widać "schodków" między odcieniami.

                    float noise = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);

                    gl_FragColor.rgb += (noise - 0.5) / 255.0 * (1.0 - uLightingNatural);

                }
            `,

            side: THREE.BackSide,
            depthTest: false,
            depthWrite: false

        });


        this.object = new THREE.Mesh(
            new THREE.SphereGeometry(DOME_RADIUS, 48, 24),
            this.material
        );

        this.object.renderOrder = 0;
        this.object.frustumCulled = false;

    }


    update(state, celestial) {

        const uniforms = this.material.uniforms;
        uniforms.uMoonDirection.value.copy(celestial.moonDirection);
        uniforms.uMoonGlow.value.copy(state.moonLightColor).multiplyScalar(state.moonLightIntensity);

    }


    dispose() {

        this.object.geometry.dispose();
        this.material.dispose();

    }

}
