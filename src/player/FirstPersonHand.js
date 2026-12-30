import * as THREE from 'three';

import { getBlockDefinition } from '../blocks/BlockRegistry.js';
import { isItemType } from '../items/ItemRegistry.js';
import { getItemModel as getFruitItemModel } from '../rendering/ItemGeometry.js';
import { blockAtlasTexture } from '../rendering/TextureAtlas.js';
import { createModelMaterial } from '../rendering/ModelMaterial.js';
import { setPotatoDefine } from '../rendering/BlockRenderData.js';
import { PlayerAnimator } from './PlayerAnimator.js';
import { skinTexture } from './skin.js';
import { buildArmGeometry, buildBlockGeometry, itemGrip } from './PlayerModel.js';
import { getTorchInfo } from '../blocks/torches.js';
import { createTorchModel, disposeTorchModel } from '../rendering/TorchMaterial.js';

// ------------------------------------------------------------
// RĘKA W WIDOKU Z OCZU
//
// Prawa ręka pochodzi ze skórki gracza, razem z rękawem. Dłoń
// trzyma narzędzie w tym samym punkcie trzonka co model postaci.
//
// Ręka ma własną scenę i kamerę, rysowaną na samym końcu, na wyczyszczonej
// głębi - nigdy nie wchodzi w ścianę. Kamera ręki stoi tam, gdzie kamera
// świata (ten sam obrót), a ręka jest przed nią: oświetla się więc jak
// model gracza (ModelMaterial.js - światło w miejscu gracza, słońce,
// lampa w ręce, meteoryt).
//
// PlayerAnimator liczy jedną fazę ruchu dla modelu, dłoni i kamery.
// Tutaj zmienia się wyłącznie perspektywa i opóźnienie za spojrzeniem.
// ------------------------------------------------------------

// Pole widzenia kamery ręki (stałe - nie zależy od ustawień i biegu).
const HAND_FOV = 70;

const EQUIP_SECONDS = 0.22;
const UP = new THREE.Vector3(0, 1, 0);


// Ułożenie (w układzie kamery: +X w prawo, +Y w górę, -Z do przodu).
// Dobrane dla ekranu 16:9 - na węższym ręka przesuwa się bliżej środka
// (aspectScale), żeby nie uciekła za prawą krawędź.

export const POSES = {

    // Pusta ręka: pięść z prawej, trochę poniżej środka; ręka idzie
    // w dół, w prawo i do tyłu (bark poza ekranem), obrócona tak, że
    // widać wierzch i bok (twist). Machnięcie (swing): cios do przodu.
    arm: {
        position: [0.39, -0.24, -0.73], twist: -0.9, scale: 0.89,
        swing: { move: [-0.26, 0.06, -0.33], turn: [0.22, 0.3, -0.1] }
    },

    // Blok: sześcian obrócony tak, że widać dwa boki i wierzch.
    block: { position: [0.51, -0.26, -0.9], rotation: [0.3, 0.35, 0], scale: 0.3, grip: [0.05, -0.45, 0.38] },

    // Przedmiot (płaski obrazek): obrazek idzie w głąb ekranu, więc
    // trzonek jest w prawym dolnym rogu, a głowica wyżej, bliżej środka.
    item: { position: [0.44, -0.16, -0.84], rotation: [0, 2.07, 0.4], scale: 0.5 },

    // Osobny model 3D przedmiotu, np. polano lub krzesiwo.
    fruit: { position: [0.46, -0.25, -0.82], rotation: [0.2, -0.45, 0.12], scale: 0.38, grip: [0.08, -0.2, 0.12] },

    // Roślina: dwie skrzyżowane płaszczyzny.
    plant: { position: [0.49, -0.25, -0.86], rotation: [0.08, -0.4, 0.12], scale: 0.4, grip: [0, -0.3, 0] },

    // Chwyt za dolną część trzonka; płomień pozostaje nad dłonią.
    torch: { position: [0.43, -0.43, -0.8], rotation: [-0.12, -0.25, -0.12], scale: 0.75, grip: [0, 0.16, 0] }

};

// Machnięcie blokiem i przedmiotem: szeroki łuk - w górę i do środka
// ekranu (tam, gdzie celujesz), w dół na cel i z powrotem, z obrotem
// "na cios" (narzędzie uderza głowicą).
const SWING = { move: [-0.28, 0.085, -0.17], turn: [-0.97, 0.37, -0.26] };

// Podczas jedzenia dłoń zbliża się do ust poniżej celownika.
const EAT = { move: [-0.33, -0.04, 0.12], turn: [0.35, 0.5, 0.2], chew: 0.022 };

const WIDE_ASPECT = 16 / 9;


function smooth(t) {

    return t * t * (3 - 2 * t);

}


export class FirstPersonHand {

    constructor(sky) {

        this.scene = new THREE.Scene();

        this.camera = new THREE.PerspectiveCamera(HAND_FOV, 1, 0.01, 10);

        this.scene.add(this.camera);

        sky.attachLights(this.scene);


        // Wspólny punkt odniesienia dla przedmiotu i ręki.

        this.root = new THREE.Group();

        this.camera.add(this.root);


        this.armMaterials = [
            createModelMaterial({ map: skinTexture }),
            createModelMaterial({ map: skinTexture, alphaTest: 0.5 })
        ];

        this.arm = new THREE.Mesh(buildArmGeometry(), this.armMaterials);
        this.grip = new THREE.Vector3();
        this.axis = new THREE.Vector3();
        this.inverse = new THREE.Quaternion();
        this.twist = new THREE.Quaternion();

        this.root.add(this.arm);


        this.heldMaterial = createModelMaterial({ map: blockAtlasTexture });
        this.heldCutoutMaterial = createModelMaterial({ map: blockAtlasTexture, alphaTest: 0.5, vertexColors: true });

        this.held = new THREE.Mesh(new THREE.BufferGeometry(), this.heldMaterial);

        this.root.add(this.held);
        this.torch = null;
        this.lowDetail = false;


        this.type = undefined;

        this.shown = null;          // co teraz widać (zmienia się w połowie wyjęcia)

        this.pose = POSES.arm;


        this.equip = 1;             // 0 = schowana, 1 = wyjęta

        this.equipping = false;

        this.lagYaw = null;
        this.lagPitch = 0;
        this.lag = { yaw: 0, pitch: 0 };

        this.aspectScale = 1;


        // Zachowane dla podglądów korzystających z dawnego hand.bob.

        this.bob = { phase: 0, amount: 0 };

        this.setHeld(null);

        this.place();

    }


    // Blok albo przedmiot w ręce (nazwa) albo null - pusta ręka.

    setHeld(type) {

        if (type === this.type) {
            return;
        }

        const first = this.type === undefined;

        this.type = type;

        if (first) {

            this.show(type);

            return;

        }

        // Zmiana: ręka chowa się i wraca z nowym przedmiotem.

        this.equipping = type !== this.shown;

    }


    show(type) {

        this.shown = type;

        this.held.geometry.dispose();

        if (this.torch) {
            disposeTorchModel(this.torch);
            this.torch = null;
        }

        const block = type && !isItemType(type) ? getBlockDefinition(type) : null;

        const model = block?.model ?? 'cube';

        if (!type) {

            this.held.geometry = new THREE.BufferGeometry();

            this.held.visible = false;

            this.pose = POSES.arm;
            this.grip.set(0, 0, 0);

            return;

        }

        const torch = getTorchInfo(type);
        if (torch) {
            this.held.geometry = new THREE.BufferGeometry();
            this.held.visible = false;
            this.torch = createTorchModel(torch.colorKey, 'down');
            this.root.add(this.torch);
            this.pose = POSES.torch;
            this.setGrip(this.torch);
            this.setLowDetail(this.lowDetail);
            return;
        }

        this.held.geometry = buildBlockGeometry(type);

        // Płaski obrazek: przodem do kamery (w modelu gracza stoi ukośnie),
        // a jego tył - jak tył prawdziwej kartki: odbity w poziomie (w modelu
        // gracza obie strony są czytelne). Tak ułożony przedmiot (POSES.item)
        // trzymasz jak w Minecrafcie: głowica / ostrze idzie w głąb ekranu
        // i do środka, trzonek - do prawego dolnego rogu.

        const fruit = Boolean(getFruitItemModel(type));
        const flat = (isItemType(type) && !fruit) || model === 'flat';

        // Gruby przedmiot (0.84.0) jest już w płaszczyźnie obrazka, a jego
        // tył - odbity jak prawdziwy przedmiot; dawny płaski - obracamy.

        if (flat && !this.held.geometry.userData.extruded) {
            const geometry = this.held.geometry;
            geometry.rotateY(-Math.PI / 4);

            const uv = geometry.attributes.uv;

            let uMin = Infinity;
            let uMax = -Infinity;

            for (let i = 4; i < 8; i++) {
                uMin = Math.min(uMin, uv.getX(i));
                uMax = Math.max(uMax, uv.getX(i));
            }

            for (let i = 4; i < 8; i++) {
                uv.setX(i, uMin + uMax - uv.getX(i));
            }

        }

        this.held.visible = true;

        this.pose =
            fruit ? POSES.fruit : flat ? POSES.item :
            model === 'cross' || model === 'riverPlant' ? POSES.plant :
            POSES.block;
        this.setGrip(this.held);

        this.held.material = block && (model === 'cube')
            ? this.heldMaterial
            : this.heldCutoutMaterial;

        this.heldMaterial.userData.uniforms.uModelGlow.value = (block?.light ?? 0) / 15;

    }


    // Położenie uchwytu względem przedmiotu jest stałe aż do zmiany ekwipunku.
    setGrip(object) {
        const { pose, grip } = this;
        object.rotation.set(...pose.rotation);
        object.scale.setScalar(pose.scale);
        if (pose.grip) grip.fromArray(pose.grip);
        else {
            const [u, v] = itemGrip(this.shown);
            grip.set(u, v, 0);
        }
        grip.multiplyScalar(pose.scale).applyQuaternion(object.quaternion);
    }

    get displayedType() {
        return this.shown;
    }

    // Gra wywołuje tę funkcję przed obliczeniem pozy. Ten sam przedmiot
    // zmienia się w obu widokach i w cieniu dokładnie w połowie ruchu.
    advanceEquip(dt) {
        let travel = dt * 2 / EQUIP_SECONDS;
        if (this.equipping) {
            if (travel + 1e-8 < this.equip) {
                this.equip -= travel;
                return;
            }
            travel = Math.max(0, travel - this.equip);
            this.equip = 0;
            this.show(this.type);
            this.equipping = false;
        }
        this.equip = Math.min(1, this.equip + travel);
    }

    setEating(on) {
        this.eating = Boolean(on);
    }

    // Również w samodzielnym podglądzie dłoni używamy animacji gracza.
    swing(seconds) {
        (this.preview ??= new PlayerAnimator()).swing(seconds);
    }

    update(dt, player, motion) {
        if (!motion) {
            this.advanceEquip(dt);
            const animator = this.preview ??= new PlayerAnimator();
            animator.update(dt, {
                vx: player.vel.x, vy: player.vel.y ?? 0, vz: player.vel.z,
                onGround: player.onGround, flying: player.flying, swimming: player.swimming,
                sprinting: player.sprinting, crouching: player.crouching,
                yaw: player.yaw, pitch: player.pitch, landed: player.landed ?? 0,
                eating: this.eating, held: Boolean(this.shown), equip: this.equip
            });
            motion = animator.motion;
        }
        if (motion.frozen) return;
        this.bob.phase = motion.phase;
        this.bob.amount = motion.bob;

        // Tylko spóźnienie nadgarstka za spojrzeniem jest lokalne.
        // Najkrótszy łuk zapobiega szarpnięciu przy przekroczeniu ±π.
        const yaw = player.yaw - (this.lagYaw ?? player.yaw);
        const pitch = this.lagYaw === null ? 0 : player.pitch - this.lagPitch;
        const drag = Math.exp(-17 * dt);
        this.lag.yaw = THREE.MathUtils.clamp(Math.atan2(Math.sin(yaw), Math.cos(yaw)) * drag, -0.36, 0.36);
        this.lag.pitch = THREE.MathUtils.clamp(pitch * drag, -0.3, 0.3);
        this.lagYaw = player.yaw - this.lag.yaw;
        this.lagPitch = player.pitch - this.lag.pitch;
        this.place(motion);
    }

    // Ruch w perspektywie kamery. Faza kontaktu stopy, ruch barku,
    // ugięcie po lądowaniu i zamach pochodzą z bieżącej pozy modelu.
    place(motion) {
        const { pose, root, grip } = this;
        let [x, y, z] = pose.position;
        let rx = 0, ry = 0, rz = 0;
        const equip = motion?.equip ?? this.equip;
        const raised = smooth(equip);
        y -= (1 - raised) * 1.1;
        root.visible = equip > 0.01;

        if (motion) {
            const m = motion;
            const contact = m.step * m.step * m.bob;
            const free = 1 - Math.max(m.swing, m.strike, m.eat);
            const arm = Math.sin(m.armSwing) * free;
            const bend = Math.sin(m.armBend) * free;
            const stroke = Math.sin(m.swimPhase) * m.swim * free;
            const turn = this.lag;
            x += -0.023 * m.weight - 0.018 * arm + 0.047 * stroke - turn.yaw * 0.1;
            y += 0.006 * m.breath - 0.025 * contact + 0.025 * bend + 0.016 * arm
                - 0.025 * m.crouch - 0.06 * m.land + 0.018 * m.air
                + 0.022 * m.brake - 0.017 * m.accel + 0.04 * stroke + turn.pitch * 0.09;
            z += -0.058 * arm + 0.026 * m.crouch - 0.085 * stroke
                - 0.03 * m.fly + 0.036 * m.accel - 0.04 * m.brake;
            rx += 0.09 * arm - 0.11 * m.land + 0.07 * m.air + 0.06 * m.brake - turn.pitch * 0.24;
            ry += 0.04 * m.weight + 0.1 * stroke + turn.yaw * 0.26;
            rz += -0.04 * m.weight - 0.055 * m.crouch - 0.06 * m.air + 0.18 * stroke;

            // Zamach poprzedza wyprost łokcia. Oba szczyty wypadają
            // w tych samych klatkach co w sylwetce za plecami.
            const { move, turn: arc } = pose.swing ?? SWING;
            x += move[0] * (0.34 * m.swing + 0.66 * m.strike);
            y += move[1] * (pose === POSES.arm ? .4 * m.swing + 1.45 * m.strike : m.swing - 1.33 * m.strike);
            z += move[2] * m.strike;
            rx += arc[0] * (m.strike - 0.23 * m.swing);
            ry += arc[1] * m.swing;
            rz += arc[2] * m.swing;

            x += EAT.move[0] * m.eat;
            y += (EAT.move[1] + EAT.chew * m.chew) * m.eat;
            z += EAT.move[2] * m.eat;
            rx += EAT.turn[0] * m.eat;
            ry += EAT.turn[1] * m.eat;
            rz += (EAT.turn[2] + 0.05 * m.chew) * m.eat;
        }

        root.position.set(x * this.aspectScale, y, z);
        root.rotation.set(rx, ry, rz, 'YXZ');

        // Nadgarstek pozostaje na uchwycie przy każdym kącie przedmiotu.
        // Przedramię biegnie od niego do łokcia poza kadrem, zamiast
        // obracać się razem z głowicą narzędzia podczas uderzenia.
        const axis = this.axis.copy(grip).applyQuaternion(root.quaternion).add(root.position);
        axis.set(0.64 * this.aspectScale - axis.x, -1.08 - axis.y, -0.16 - axis.z).normalize();
        // Obrót liczony w układzie kamery. W układzie narzędzia oś
        // przechodziłaby przez -Y i odwracałaby rękaw w trakcie ciosu.
        const inverse = this.inverse.copy(root.quaternion).invert();
        this.arm.quaternion.setFromUnitVectors(UP, axis)
            .multiply(this.twist.setFromAxisAngle(UP, POSES.arm.twist + rz * 0.5))
            .premultiply(inverse);
        const scale = this.shown ? 0.77 : POSES.arm.scale;
        this.arm.scale.setScalar(scale);
        this.arm.position.copy(grip).addScaledVector(axis.applyQuaternion(inverse), this.shown ? -0.095 * scale : 0);
    }


    // Rysuje rękę na wierzchu obrazu (po świecie): kamera ręki tam, gdzie
    // kamera świata (z kołysaniem i wstrząsem).

    render(renderer, worldCamera) {

        this.camera.position.copy(worldCamera.position);

        this.camera.quaternion.copy(worldCamera.quaternion);

        this.camera.updateMatrixWorld();

        renderer.clearDepth();

        renderer.render(this.scene, this.camera);

    }


    resize(aspect) {

        this.camera.aspect = aspect;

        this.aspectScale = Math.min(1, aspect / WIDE_ASPECT);

        this.camera.updateProjectionMatrix();

    }


    // Rękaw (wierzchnia warstwa skórki) - jak ustawienie "warstwa skórki".

    setOverlay(on) {

        this.armMaterials[1].visible = on;

    }


    setLowDetail(on) {

        this.lowDetail = Boolean(on);
        const materials = [...this.armMaterials, this.heldMaterial, this.heldCutoutMaterial];
        this.torch?.traverse(object => {
            if (object.isMesh) materials.push(...(Array.isArray(object.material) ? object.material : [object.material]));
        });
        setPotatoDefine(materials, this.lowDetail);

    }


    dispose() {

        if (this.torch) {
            disposeTorchModel(this.torch);
            this.torch = null;
        }

        this.arm.geometry.dispose();

        this.held.geometry.dispose();

        for (const material of [...this.armMaterials, this.heldMaterial, this.heldCutoutMaterial]) {
            material.dispose();
        }

    }

}
