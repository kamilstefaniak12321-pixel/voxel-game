import * as THREE from 'three';
import { WATER_SURFACE } from '../config.js';
import { ICE_SIZE } from '../world/SurfaceIce.js';

// Jeden texel na kolumnę. Mapa toroidalna podąża za wczytanymi chunkami,
// nie wymaga przesuwania danych przy każdym kroku gracza.
export const iceUniforms = {
    uIceMap: { value: null },
    uIceCenter: { value: new THREE.Vector2() },
    uIceActive: { value: 0 }
};

export const ICE_MAP_GLSL = `
    uniform sampler2D uIceMap;
    uniform vec2 uIceCenter;
    uniform float uIceActive;

    float surfaceIceAt(vec3 world) {
        vec2 column = floor(world.xz);
        vec2 d = abs(column + 0.5 - uIceCenter);
        if (uIceActive < 0.5 || max(d.x, d.y) >= ${ICE_SIZE / 2}.0) return 0.0;
        vec4 ice = texture2D(uIceMap, (column + 0.5) / ${ICE_SIZE}.0);
        float top = dot(ice.gb, vec2(255.0, 65280.0)) + ${WATER_SURFACE.toFixed(4)};
        return abs(world.y - top) <= 0.35 ? ice.r : 0.0;
    }`;

export class IceMap {
    constructor(ice) {
        this.ice = ice;
        const map = new THREE.DataTexture(ice.pixels, ICE_SIZE, ICE_SIZE);
        map.wrapS = map.wrapT = THREE.RepeatWrapping;
        map.magFilter = map.minFilter = THREE.NearestFilter;
        map.generateMipmaps = false;
        this.texture = map;
        this.version = -1;
        iceUniforms.uIceMap.value = map;
        iceUniforms.uIceActive.value = 0;
    }

    update() {
        const ice = this.ice;
        iceUniforms.uIceCenter.value.set(ice.centerX, ice.centerZ);
        iceUniforms.uIceActive.value = ice.count > 0 ? 1 : 0;
        if (ice.count && ice.version !== this.version) {
            this.texture.needsUpdate = true;
            this.version = ice.version;
        }
    }

    dispose() {
        if (iceUniforms.uIceMap.value === this.texture) {
            iceUniforms.uIceMap.value = null;
            iceUniforms.uIceActive.value = 0;
        }
        this.texture.dispose();
    }
}
