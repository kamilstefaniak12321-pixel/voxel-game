import { treeSway } from '../blocks/treeSway.js';

// A guest can see a second player strike another tree during the same short
// clip. Two bounded impulses share the existing chunk materials on all LODs
// of the near mesh, without changing any vertex buffers or collision boxes.
const SLOTS = 2;
const CROWN_DELAY = 0.055;
const SWING_TIME = 0.48;
const active = [];

export const treeShakeUniforms = {
    uTreeShakeCount: { value: 0 },
    // World-space foot of the tree and inverse height.
    uTreeShakeRoot: { value: new Float32Array(SLOTS * 4) },
    // Directions scaled by peak deflection, then trunk and canopy radius.
    uTreeShakeExtent: { value: new Float32Array(SLOTS * 4) },
    // Current displacement factors for wood and leaves.
    uTreeShakeWave: { value: new Float32Array(SLOTS * 2) }
};

function wave(age) {
    if (age <= 0 || age >= SWING_TIME) return 0;
    const t = age / SWING_TIME;
    // The first swing peaks at a quarter-cycle. The return swing is softer
    // and settles with zero velocity at the end of the clip.
    const tail = Math.max(0, (t - 0.25) / 0.75);
    const fade = tail * tail * (3 - 2 * tail);
    return Math.sin(t * Math.PI * 2) * (1 - fade);
}

function publish() {
    treeShakeUniforms.uTreeShakeCount.value = active.length;
    for (let i = 0; i < active.length; i++) {
        const p = active[i];
        treeShakeUniforms.uTreeShakeRoot.value.set(p.root, i * 4);
        treeShakeUniforms.uTreeShakeExtent.value.set(p.extent, i * 4);
        treeShakeUniforms.uTreeShakeWave.value[2 * i] = wave(p.age);
        treeShakeUniforms.uTreeShakeWave.value[2 * i + 1] = wave(p.age - CROWN_DELAY);
    }
}

export function playTreeShake({ x, y, z, height, width = 1, species, dx, dz, radius }) {
    if (![x, y, z, dx, dz, width, height].every(Number.isFinite) || height <= 0) return;
    const length = Math.hypot(dx, dz);
    if (length < 0.001) return;
    const previous = active.findIndex(p => p.root[0] === x && p.root[1] === y && p.root[2] === z);
    if (previous >= 0) {
        if (active[previous].age < SWING_TIME / 2) return;
        active.splice(previous, 1);
    }
    if (active.length >= SLOTS) active.shift();
    const thickness = Math.max(1, width);
    const flex = Math.max(0.08, treeSway(species)) / thickness;
    const amplitude = Math.min(0.24, 0.005 * height * flex);
    const trunk = thickness * Math.SQRT1_2 + 0.12;
    const crown = Math.max(trunk, Number.isFinite(radius) ? radius : height * 0.35);
    active.push({ age: 0, root: [x, y, z, 1 / height],
        extent: [dx / length * amplitude, dz / length * amplitude, trunk, crown] });
    publish();
}

export function updateTreeShake(dt) {
    if (!active.length) return;
    for (let i = active.length - 1; i >= 0; i--) {
        active[i].age += dt;
        if (active[i].age >= SWING_TIME + CROWN_DELAY) active.splice(i, 1);
    }
    publish();
}

export function clearTreeShake() {
    active.length = 0;
    treeShakeUniforms.uTreeShakeCount.value = 0;
}

export const TREE_SHAKE_GLSL = /* glsl */ `
    uniform int uTreeShakeCount;
    uniform vec4 uTreeShakeRoot[${SLOTS}];
    uniform vec4 uTreeShakeExtent[${SLOTS}];
    uniform vec2 uTreeShakeWave[${SLOTS}];

    vec3 treeShakeOffset(vec3 pos, float treeCode, bool leaf) {
        if (uTreeShakeCount == 0 || (!leaf && treeCode <= 0.0)) return vec3(0.0);
        vec2 push = vec2(0.0);
        for (int i = 0; i < ${SLOTS}; ++i) {
            if (i >= uTreeShakeCount) break;
            vec4 root = uTreeShakeRoot[i];
            float h = (pos.y - root.y) * root.w;
            if (h <= 0.0 || h > 1.02) continue;
            vec4 extent = uTreeShakeExtent[i];
            // Keep nearby trunks and masonry still. The soft edge applies to
            // protruding branches and overlapping canopies near this crown.
            float radius = leaf ? extent.w : extent.z;
            vec2 delta = pos.xz - root.xz;
            float distance2 = dot(delta, delta);
            float outer = radius + 0.7;
            if (distance2 >= outer * outer) continue;
            float coverage = 1.0 - smoothstep(radius * radius, outer * outer, distance2);
            float wave = leaf ? uTreeShakeWave[i].y : uTreeShakeWave[i].x;
            vec2 offset = extent.xy * (min(1.0, h * h) * coverage * wave);
            if (dot(offset,offset) > dot(push,push)) push = offset;
        }
        return vec3(push.x, 0.0, push.y);
    }
`;
