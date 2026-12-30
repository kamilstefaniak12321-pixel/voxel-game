import * as THREE from 'three';
import { MARINE_LIMIT, SWIM_TICK } from '../world/animals/MarinePopulation.js';
import { viewUniforms } from './viewUniforms.js';
import { animalSnowLift } from '../game/AnimalSnow.js';
import { buildFish, FISH_SWIM_GLSL } from './FishModels.js';
import { buildOceanAnimal, OCEAN_SWIM_GLSL } from './OceanModels.js';
import { buildPondAnimal, spawnCluster, tadpoleTail, POND_SWIM_GLSL } from './PondModels.js';

// Nawet przy pełnej ławicy mieszczą się dodatkowi partnerzy i narybek.
const CAPACITY = MARINE_LIMIT + 12;

// Jedna geometria i jedno wywołanie rysowania na widoczny gatunek.
// Punkty obrotu i części szkieletu są wspólne, faza ruchu jest osobna.
export function marineGeometry(kind) {
    const cube = new THREE.BoxGeometry();
    const points = [], normals = [], colors = [], parts = [], indices = [];
    const rgb = new THREE.Color();
    const box = (x,y,z,w,h,d,color,part = 0,px = 0,py = 0,pz = 0,alpha = 1) => {
        const first = points.length / 3;
        const p = cube.attributes.position;
        rgb.setHex(color);
        for (let i = 0; i < p.count; i++) {
            points.push(x + p.getX(i) * w, y + p.getY(i) * h, z + p.getZ(i) * d);
            colors.push(rgb.r, rgb.g, rgb.b, alpha);
            parts.push(px, py, pz, part);
        }
        normals.push(...cube.attributes.normal.array);
        for (const index of cube.index.array) indices.push(first + index);
    };
    if (kind === 'roe') spawnCluster(box);
    else if (kind === 'jelly' || kind === 'turtle') buildOceanAnimal(kind, box);
    else if (kind === 'frog' || kind === 'crayfish') buildPondAnimal(kind, box);
    else buildFish(kind, box);
    if (kind === 'frog') tadpoleTail(box);
    cube.dispose();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('pigment', new THREE.Float32BufferAttribute(colors, 4));
    geometry.setAttribute('joint', new THREE.Float32BufferAttribute(parts, 4));
    geometry.setIndex(indices);
    const motion = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4);
    geometry.setAttribute('motion', motion.setUsage(THREE.DynamicDrawUsage));
    const state = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4);
    geometry.setAttribute('swimState', state.setUsage(THREE.DynamicDrawUsage));
    return geometry;
}

const vertex = /* glsl */ `
    attribute vec4 joint;
    attribute vec4 pigment;
    attribute vec4 motion;
    attribute vec4 swimState; // wiek, oddech lub wyprost nóg, tafla, dojrzałość
    uniform float swimTime;
    uniform vec3 lightDir;
    uniform float daylight;
    varying vec4 shaded;
    varying float rangeToEye;
    varying float presence;
    #if defined(JELLY) || defined(TURTLE)
        ${OCEAN_SWIM_GLSL}
    #elif defined(FROG) || defined(CRAYFISH)
        ${POND_SWIM_GLSL}
    #else
        ${FISH_SWIM_GLSL}
    #endif
    void main() {
        vec3 p = position, n = normal;
        #ifdef JELLY
            swimJelly(p,n,joint.w,joint.xyz,motion,swimTime);
        #elif defined(TURTLE)
            swimTurtle(p,n,joint.w,joint.xyz,motion,swimTime,swimState.y);
        #elif defined(FROG)
            swimFrog(p,n,joint.w,joint.xyz,motion,swimTime);
        #elif defined(CRAYFISH)
            swimCrayfish(p,n,joint.w,joint.xyz,motion,swimTime);
        #elif !defined(ROE)
            swimFish(p,n,joint.w,joint.xyz,motion,swimTime);
        #endif
        vec4 world = instanceMatrix * vec4(p,1.0);
        n = normalize(mat3(instanceMatrix) * n);
        vec3 eye = cameraPosition - world.xyz;
        rangeToEye = length(eye);
        presence = smoothstep(0.0,0.65,swimState.x);
        float depth = max(0.0, swimState.z - world.y);
        float shade = 0.62 + 0.18 * n.y + 0.52 * max(0.0, dot(n,lightDir));
        float shimmer = sin(world.x * 2.45 + world.z * 1.22 + 1.48 * swimTime)
            + sin(world.z * 3.03 + world.x - 0.88 * swimTime);
        float sun = 1.0 - smoothstep(4.0, 27.0, depth);
        shade += smoothstep(0.0,0.24,depth) * sun * (0.32 * (1.0 - smoothstep(0.03,0.42,abs(shimmer))) + 0.065);
        vec3 light = mix(vec3(0.12,0.31,0.49), vec3(1.0,1.06,1.08), exp(-depth * 0.033));
        light *= (0.075 + daylight * 0.925) * shade;
        float edge = 1.0 - abs(dot(n,normalize(eye)));
        float glint = max(0.0,dot(n,normalize(normalize(eye)+lightDir)));
        vec3 albedo = pigment.rgb * (0.90 + 0.18 * motion.w);
        #ifdef FROG
            albedo *= mix(vec3(0.37,0.27,0.38),vec3(1.0),smoothstep(0.28,0.8,swimState.w));
        #endif
        vec3 rgb = albedo * light;
        #ifdef JELLY
            float pulse = 0.5 + 0.5 * sin(motion.x);
            rgb += albedo * (0.34 + 0.23 * pulse) + vec3(0.10,0.22,0.28) * edge * edge;
        #else
            rgb += (vec3(0.09,0.16,0.19) * pow(glint,19.0) + vec3(0.03,0.05,0.065) * edge * edge) * sun * daylight;
        #endif
        shaded = vec4(rgb, pigment.a);
        gl_Position = projectionMatrix * viewMatrix * world;
    }
`;

const fragment = /* glsl */ `
    uniform vec3 uUnderwaterColor;
    uniform float uUnderwaterDensity;
    uniform float uUnderwater;
    uniform float fadeRange;
    varying vec4 shaded;
    varying float rangeToEye;
    varying float presence;
    void main() {
        gl_FragColor = shaded;
        float visibility = presence * (1.0 - smoothstep(fadeRange * 0.75,fadeRange,rangeToEye));
        #ifdef JELLY
            gl_FragColor.a *= visibility;
        #else
            // Łagodne pojawianie się ławicy bez włączania przezroczystości
            // dla wszystkich wewnętrznych ścian modelu.
            if (visibility < 1.0 && visibility < fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(0.06711,0.00584))))) discard;
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        if (uUnderwater > 0.5) {
            float fog = 1.0 - exp(-rangeToEye * uUnderwaterDensity);
            fog = max(fog, smoothstep(0.65 * fadeRange, fadeRange, rangeToEye));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uUnderwaterColor,1.0)).rgb, fog);
        }
    }
`;

const mix = (a,b,t) => a + (b-a)*t;

export class MarineRenderer {
    constructor(scene) {
        this.scene = scene;
        this.batches = new Map();
        this.transform = new THREE.Object3D();
        this.frustum = new THREE.Frustum();
        this.matrix = new THREE.Matrix4();
        this.bounds = new THREE.Sphere();
        this.jellies = [];
        this.uniforms = {
            uUnderwater: viewUniforms.uUnderwater,
            uUnderwaterColor: viewUniforms.uUnderwaterColor,
            uUnderwaterDensity: viewUniforms.uUnderwaterDensity,
            swimTime: {value:0}, lightDir: {value:new THREE.Vector3()}, daylight: {value:1},
            fadeRange: {value:28}
        };
    }

    batch(kind) {
        if (this.batches.has(kind)) return this.batches.get(kind);
        const jelly = kind === 'jelly';
        const material = new THREE.ShaderMaterial({
            uniforms: this.uniforms, vertexShader: vertex, fragmentShader: fragment,
            defines: ['jelly','turtle','frog','crayfish','roe'].includes(kind) ? { [kind.toUpperCase()]:1 } : {},
            transparent: jelly, depthWrite: !jelly
        });
        const mesh = new THREE.InstancedMesh(marineGeometry(kind), material, CAPACITY);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.name = 'Marine/' + kind;
        mesh.count = 0;
        mesh.frustumCulled = false; // poniżej odrzucamy pojedyncze osobniki
        if (jelly) mesh.renderOrder = -1; // pod przezroczystą taflą
        this.scene.add(mesh);
        this.batches.set(kind,mesh);
        return mesh;
    }

    draw(a, t, lift = 0) {
        const mesh = this.batch(a.kind);
        const i = mesh.count++, model = this.transform;
        model.position.set(mix(a.lastX,a.x,t),mix(a.lastY,a.y,t)+lift,mix(a.lastZ,a.z,t));
        const breath = a.rest ? THREE.MathUtils.smoothstep(a.rest,0,0.72) *
            (1 - THREE.MathUtils.smoothstep(a.rest,2.1,2.8)) : 0;
        model.rotation.set(-mix(a.lastPitch,a.pitch,t) - 0.19 * breath,mix(a.lastYaw,a.yaw,t),mix(a.lastRoll,a.roll,t),'YXZ');
        model.scale.setScalar(a.scale);
        model.updateMatrix();
        mesh.setMatrixAt(i,model.matrix);
        mesh.geometry.attributes.motion.setXYZW(i,mix(a.lastPhase,a.phase,t),a.turn,a.activity,a.seed);
        mesh.geometry.attributes.swimState.setXYZW(i,a.age,a.stretch ?? breath,a.group?.surface ?? a.surface,
            a.tadpole ? a.family.growth : 1);
    }

    update(population, camera, sky, low, freshwater) {
        for (const batch of this.batches.values()) {
            batch.count = 0;
            batch.visible = false;
        }
        if (!population.list.length && !freshwater?.list.length && !freshwater?.frogs.list.length) return;
        const range = low ? 21 : 30;
        const u = this.uniforms;
        u.fadeRange.value = range;
        u.swimTime.value = population.time + population.accumulator;
        u.lightDir.value.copy(sky.celestial.sunDirection);
        u.daylight.value = sky.state.daylight;
        camera.updateMatrixWorld();
        this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        this.jellies.length = 0;
        this.collect(population, camera, range);
        if (freshwater) {
            this.collect(freshwater, camera, range);
            this.collect(freshwater.frogs, camera, range);
        }
        // Przezroczyste dzwony od najdalszego do najbliższego.
        this.jellies.sort((a,b) => b.distance2 - a.distance2);
        for (const a of this.jellies) this.draw(a,population.accumulator / SWIM_TICK);
        for (const mesh of this.batches.values()) {
            if (!mesh.count) continue;
            mesh.visible = true;
            mesh.instanceMatrix.needsUpdate = true;
            mesh.geometry.attributes.motion.needsUpdate = true;
            mesh.geometry.attributes.swimState.needsUpdate = true;
        }
    }

    collect(population, camera, range) {
        const t = population.accumulator / SWIM_TICK;
        const {list,kin} = population;
        for (let i=0;i<list.length+(kin?.length ?? 0);i++) {
            const a = i<list.length ? list[i] : kin[i-list.length];
            if (a.visible===false) continue;
            const f=a.family;
            if (f?.parent === a && f.roe && f.stage==='nest') {
                const eggs=this.batch('roe'), j=eggs.count++, m=this.transform;
                m.position.copy(f.roe);
                m.rotation.set(0,6.28*f.seed,0);
                m.scale.setScalar(a.kind==='frog' ? 1 : .83);
                m.updateMatrix();
                eggs.setMatrixAt(j,m.matrix);
                eggs.geometry.attributes.motion.setXYZW(j,0,0,0,f.seed);
                eggs.geometry.attributes.swimState.setXYZW(j,f.elapsed,0,a.group?.surface ?? a.surface,1);
            }
            const lift = a.kind==='frog' ? animalSnowLift(population.world?.snow, a) : 0;
            this.bounds.center.set(a.x,a.y+lift,a.z);
            this.bounds.radius = a.length;
            a.distance2 = this.bounds.center.distanceToSquared(camera.position);
            if (a.distance2 > range * range || !this.frustum.intersectsSphere(this.bounds)) continue;
            if (a.kind === 'jelly') this.jellies.push(a);
            else this.draw(a,t,lift);
        }
    }

    dispose() {
        for (const mesh of this.batches.values()) {
            this.scene.remove(mesh);
            mesh.geometry.dispose();
            mesh.material.dispose();
            mesh.dispose();
        }
        this.batches.clear();
        this.jellies.length = 0;
    }
}
