import * as THREE from 'three';
import { CHUNK_SIZE, PLAYER_REACH } from '../config.js';
import { HEDGEHOG } from '../world/animals/Hedgehog.js';
import { SWIM_TICK } from '../world/animals/MarinePopulation.js';
import { buildWaterbird, poseWaterbird, JOINT_COUNT } from '../rendering/WaterbirdModels.js';
import { buildRiverMammal, poseRiverMammal } from '../rendering/RiverMammalModels.js';
import { buildFish } from '../rendering/FishModels.js';
import { buildOceanAnimal } from '../rendering/OceanModels.js';
import { buildPondAnimal } from '../rendering/PondModels.js';
import { animalSnowLift } from './AnimalSnow.js';

// Raz na gatunek łączymy małe kostki modelu w bryły poszczególnych
// części. Zostawiamy odrobinę luzu na falowanie płetw i drobne ruchy.
const shapes = new Map();
function shape(kind, build) {
    if (shapes.has(kind)) return shapes.get(kind);
    const parts = new Map(), p = new THREE.Vector3();
    function add(index, x, y, z, w, h, d) {
        if (build === buildRiverMammal && index === 18) return; // niesiony patyk
        if (!parts.has(index)) parts.set(index, new THREE.Box3());
        const box = parts.get(index);
        box.expandByPoint(p.set(x-w/2, y-h/2, z-d/2));
        box.expandByPoint(p.set(x+w/2, y+h/2, z+d/2));
    }
    if (build) build(kind, add);
    else {
        const model = kind === 'jelly' || kind === 'turtle' ? buildOceanAnimal
            : kind === 'frog' || kind === 'crayfish' ? buildPondAnimal : buildFish;
        model(kind, (x,y,z,w,h,d,color,part=0) => add(part,x,y,z,w,h,d));
    }
    const result = Array.from(parts, ([index, box]) => ({index, box:box.expandByScalar(build ? .045 : .065)}));
    shapes.set(kind, result);
    return result;
}

const mix = (prev, value = 0, t) => prev == null ? value : prev + (value-prev)*t;

export class AnimalTarget {
    constructor(game) {
        this.game = game;
        this.ray = new THREE.Ray();
        this.local = new THREE.Ray();
        this.point = new THREE.Vector3();
        this.box = new THREE.Box3();
        this.sphere = new THREE.Sphere();
        this.model = new THREE.Object3D();
        this.inverse = new THREE.Matrix4();
    }

    // Zwykły promień gry pomija wodę i zatrzymuje się na lądzie.
    hit(camera, terrainHit = this.game.raycast?.castFromCamera(camera)) {
        camera.getWorldPosition(this.ray.origin);
        camera.getWorldDirection(this.ray.direction);
        this.distance = terrainHit?.hit ? terrainHit.distance : Infinity;
        this.animal = null;
        const g = this.game;
        const raft = g.rafts?.hit?.(camera,terrainHit);
        if (raft) this.distance = Math.min(this.distance,raft.distance);
        this.hedgehogs(g.hedgehogs);
        this.scan(g.mammals, g.mammalRenderer, buildRiverMammal);
        this.scan(g.waterbirds, g.birdRenderer, buildWaterbird);
        this.scan(g.marine, g.marineRenderer);
        this.scan(g.freshwater, g.marineRenderer);
        this.scan(g.freshwater?.frogs, g.marineRenderer);
        return this.animal ? {animal:this.animal, distance:this.distance} : null;
    }

    candidate(a, radius) {
        if (a.age <= 0 || a.dead || a.visible === false || a.state === 'fly' || a.state === 'takeoff') return false;
        if (this.ray.origin.distanceToSquared(a) > (PLAYER_REACH+radius)**2 ||
            this.ray.distanceSqToPoint(a) > radius*radius) return false;
        const world = this.game.world;
        return !world?.getChunk || world.getChunk(Math.floor(a.x/CHUNK_SIZE), Math.floor(a.z/CHUNK_SIZE));
    }

    test(a, ray, box, scale) {
        if (!ray.intersectBox(box, this.point)) return;
        const distance = box.containsPoint(ray.origin) ? 0 : ray.origin.distanceTo(this.point)*scale;
        if (distance < this.distance && distance <= PLAYER_REACH) {
            this.animal = a;
            this.distance = distance;
        }
    }

    hedgehogs(group) {
        if (!group?.list?.length && !group?.kin?.length) return;
        // Taki sam obrys jak w Hedgehogs.hit, również dla zwiniętego jeża.
        const [w,h,l] = HEDGEHOG.size, half = Math.max(w,l)/2+.06;
        const views = group.renderer?.views;
        for (const a of group.kin?.length ? group.list.concat(group.kin) : group.list) {
            if (!this.candidate(a, 1) || (views && !views.get(a.id)?.root.visible)) continue;
            const scale=a.scale ?? 1, r=half*scale;
            const y=a.y+animalSnowLift(this.game.world?.snow,a);
            this.box.min.set(a.x-r,y,a.z-r);
            this.box.max.set(a.x+r,y+(h+.06)*scale,a.z+r);
            this.test(a, this.ray, this.box, 1);
        }
    }

    scan(population, renderer, build) {
        if (!population?.list?.length) return;
        for (const a of population.kin?.length ? population.list.concat(population.kin) : population.list) {
            const scale = a.scale ?? 1;
            const lift=(build || a.kind==='frog') ? animalSnowLift(this.game.world?.snow,a) : 0;
            if (!this.candidate(a, (build ? 2 : 1.4)*scale + lift)) continue;
            let model, joints;
            if (build && renderer) {
                // Zgięta szyja czapli i łabędzia może przenieść dziób aż pod wodę.
                const slot = renderer.slots.find(s => s.bird === a);
                if (!slot?.mesh.visible || !slot.lighting.uBirdPresence.value) continue;
                joints = slot.lighting.uBirdJoints.value;
                model = slot.mesh;
            } else {
                if (renderer) {
                    const mesh = renderer.batches.get(a.kind);
                    this.sphere.set(a, a.length);
                    this.sphere.center.y+=lift;
                    if (!mesh?.visible || !mesh.count || !renderer.frustum.intersectsSphere(this.sphere)) continue;
                }
                model = this.transform(a, population);
                model.position.y += lift;
                if (build) {
                    // Symulacja bez renderera (np. testy świata w Node).
                    joints = this.joints ??= Array.from({length:JOINT_COUNT}, () => new THREE.Matrix4());
                    const pose = build === buildWaterbird ? poseWaterbird : poseRiverMammal;
                    pose(a.kind, {time:population.time ?? 0, seed:0, phase:0, flight:0, look:0,
                        walk:0, glide:0, feed:0, swim:1, ...a}, joints);
                }
            }
            this.inverse.compose(model.position, model.quaternion, model.scale).invert();
            this.local.copy(this.ray).applyMatrix4(this.inverse);
            for (const {index, box} of shape(a.kind, build)) {
                const bounds = joints ? this.box.copy(box).applyMatrix4(joints[index]) : box;
                this.test(a, this.local, bounds, model.scale.x);
            }
        }
    }

    // MarineRenderer rysuje wiele zwierząt jedną siatką. Położenie instancji
    // odtwarzamy z tych samych dwóch kroków symulacji i oddechu żółwia.
    transform(a, population) {
        const t = (population.accumulator ?? SWIM_TICK)/SWIM_TICK;
        const breath = a.rest ? THREE.MathUtils.smoothstep(a.rest,0,.72) *
            (1 - THREE.MathUtils.smoothstep(a.rest,2.1,2.8)) : 0;
        const m = this.model;
        m.position.set(mix(a.lastX,a.x,t), mix(a.lastY,a.y,t), mix(a.lastZ,a.z,t));
        m.rotation.set(-mix(a.lastPitch,a.pitch,t)-.19*breath, mix(a.lastYaw,a.yaw,t), mix(a.lastRoll,a.roll,t),'YXZ');
        m.scale.setScalar(a.scale ?? 1);
        return m;
    }
}
