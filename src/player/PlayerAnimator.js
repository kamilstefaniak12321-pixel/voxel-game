import { MOVE_SPEED, JUMP_SPEED, GRAVITY, CROUCH_SPEED_FACTOR, SPRINT_SPEED_FACTOR } from '../config.js';
import { ANIMATIONS as A, createPose } from './animations.js';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const follow = (x, target, rate, dt) => mix(x, target, -Math.expm1(-rate * dt));

function pulse(t, peak, end) {
    const x = clamp(t < peak ? t / peak : (end - t) / (end - peak));
    return x * x * (3 - 2 * x);
}

// Jeden przebieg na klatkę. Kości, widok z oczu i kamera czytają tę samą
// próbkę ruchu, także przy zmianie kamery w środku zamachu.
export class PlayerAnimator {
    constructor() {
        this.pose = createPose();
        this.motion = { frozen: false, swing: 0, strike: 0, eat: 0, equip: 1, held: 0 };
        this.bodyYaw = this.time = this.phase = this.swimPhase = 0;
        this.move = this.run = this.crouch = this.air = this.fly = this.swim = 0;
        this.pace = this.inertia = this.shoulders = this.upperRun = this.upperCrouch = 0;
        this.forward = this.airSide = 1;
        this.side = 0;
        this.landTime = this.swingTime = Infinity;
        this.landStrength = this.fromSwing = this.fromStrike = 0;
        this.swingSeconds = A.swing.duration;
        this.timeScale = 1;
        this.preview = null;
        this.previewLift = 0;
    }

    swing(seconds = A.swing.duration) {
        this.swingSeconds = seconds > 0 && Number.isFinite(seconds) ? seconds : A.swing.duration;
        this.swingTime = 0;
        this.fromSwing = this.motion.swing;
        this.fromStrike = this.motion.strike;
    }

    face(state, vx, vz, speed, dt) {
        const yaw = state.yaw ?? 0;
        let target = yaw;
        const neck = A.turn.headMax * DEG;
        if (speed > .15 && !state.flying) {
            const limit = A.turn.strafeMax * DEG;
            // Przejście przez ruch dokładnie w bok nie może przestawiać
            // barków z +42° na -42° po minimalnej zmianie kierunku.
            const turn = Math.atan2(-vx, -vz) - yaw;
            target += limit * Math.sin(2 * turn);
        } else if (Math.abs(wrap(yaw - this.bodyYaw)) < neck) {
            target = this.bodyYaw;
        }
        this.bodyYaw = wrap(this.bodyYaw + follow(0, wrap(target - this.bodyYaw), A.turn.follow, dt));
        if (speed > .15) {
            const c = Math.cos(this.bodyYaw), s = Math.sin(this.bodyYaw);
            this.forward = follow(this.forward, (-vx * s - vz * c) / speed, 18, dt);
            this.side = follow(this.side, (vx * c - vz * s) / speed, 18, dt);
        }
    }

    update(dt, input) {
        const m = this.motion;
        m.frozen = Boolean(input.frozen);
        if (m.frozen) return this.pose;
        dt *= this.timeScale;
        if (this.time === 0) this.bodyYaw = input.yaw ?? 0;
        this.time += dt;
        this.previewLift = 0;
        const state = this.preview ? this.previewState(dt, input) : input;
        const vx = state.vx ?? 0, vz = state.vz ?? 0;
        const speed = Math.hypot(vx, vz);
        this.face(state, vx, vz, speed, dt);

        const B = A.blend;
        const ground = state.onGround && !state.flying && !state.swimming;
        const moving = ground && state.walking === false ? 0 : clamp(speed / 1.15);
        const air = !state.onGround && !state.flying && !state.swimming;
        if (!this.airborne && air) this.airSide = Math.sin(this.phase) >= 0 ? 1 : -1;
        this.airborne = air;
        m.time = this.time;
        m.move = this.move = follow(this.move, moving, B.move, dt);
        m.run = this.run = follow(this.run, state.sprinting && moving ? 1 : 0, B.run, dt);
        m.crouch = this.crouch = follow(this.crouch, state.crouching && ground ? 1 : 0, B.crouch, dt);
        m.air = this.air = follow(this.air, air ? 1 : 0, B.air, dt);
        m.fly = this.fly = follow(this.fly, state.flying ? 1 : 0, B.air, dt);
        m.swim = this.swim = follow(this.swim, state.swimming ? 1 : 0, B.swim, dt);

        // Różnica dwóch czasów reakcji tworzy krótkie wychylenie przy
        // ruszaniu i hamowaniu, niezależnie od liczby klatek na sekundę.
        const pace = moving * clamp(speed / (MOVE_SPEED * SPRINT_SPEED_FACTOR));
        this.pace = follow(this.pace, pace, 22, dt);
        this.inertia = follow(this.inertia, pace, B.follow, dt);
        m.accel = clamp(2 * (this.pace - this.inertia));
        m.brake = clamp(2 * (this.inertia - this.pace));
        this.shoulders = follow(this.shoulders, moving, B.shoulders, dt);
        this.upperRun = follow(this.upperRun, this.run, B.shoulders, dt);
        this.upperCrouch = follow(this.upperCrouch, this.crouch, B.shoulders, dt);

        if (Number.isFinite(state.stepPhase) && this.timeScale === 1) {
            this.phase = state.stepPhase;
        } else if (ground && moving) {
            // Podgląd w miejscu albo /model tempo.
            const stride = mix(mix(A.walk.stride, A.run.stride, m.run), A.crouch.stride, m.crouch);
            this.phase = (this.phase + dt * TAU * speed / stride) % TAU;
        }
        m.phase = this.phase;
        m.step = Math.sin(m.phase);
        this.swimPhase = (this.swimPhase + dt * TAU * Math.max(1 / A.swim.period, speed / A.swim.stride) * m.swim) % TAU;
        m.swimPhase = this.swimPhase;
        m.ground = (1 - m.air) * (1 - m.fly) * (1 - m.swim);
        m.bob = m.move * m.ground * (1 + .26 * m.run - .44 * m.crouch);
        m.weight = Math.sin(m.phase - .55) * m.move * m.ground;
        m.breath = Math.sin(TAU * m.time / A.idle.breathPeriod);
        if (state.landed > A.land.minSpeed) {
            this.landTime = 0;
            this.landStrength = clamp((state.landed - A.land.minSpeed) / (A.land.fullSpeed - A.land.minSpeed));
        }
        this.landTime += dt;
        m.land = this.landStrength * pulse(this.landTime, A.land.rise, A.land.duration);
        this.swingTime += dt;
        const t = m.swingProgress = clamp(this.swingTime / this.swingSeconds);
        const lift = pulse(t, A.swing.lift, 1);
        m.swing = t < A.swing.lift ? mix(this.fromSwing, 1, lift) : lift;
        m.strike = pulse(t - .22, A.swing.strike - .22, .78) + this.fromStrike * clamp(1 - t / .22);
        m.equip = input.equip ?? 1;
        m.held = follow(m.held, input.held ? 1 : 0, 20, dt);
        m.eat = follow(m.eat, state.eating ? 1 : 0, 12, dt);
        m.chew = Math.sin(m.time * A.eat.chewSpeed);
        this.buildPose(state);
        m.armSwing = this.pose.armR.swing;
        m.armBend = this.pose.armR.bend;
        return this.pose;
    }

    buildPose(state) {
        const p = this.pose, m = this.motion;
        const walk = m.ground * m.move, idle = m.ground * (1 - m.move);
        // Wolne, niezależne zmiany postawy. Nie przesuwają chwili kontaktu stóp.
        const rest = Math.sin(.73 * m.time) * idle;
        const drive = Math.sin(1.07 * m.time + .6) * m.run * walk;
        const low = Math.sin(.85 * m.time - .4) * m.crouch;
        const gait = key => mix(mix(A.walk[key], A.run[key], m.run), A.crouch[key], m.crouch);
        const upper = key => mix(mix(A.walk[key], A.run[key], this.upperRun), A.crouch[key], this.upperCrouch);
        const stride = m.step * walk;
        const stroke = Math.sin(m.swimPhase) * m.swim;
        const lean = upper('lean') * Math.max(this.shoulders, this.upperCrouch) * m.ground
            + 5 * m.accel + 6 * m.brake + 12 * m.land + 2.5 * drive + 3 * low
            + 7 * m.air + (12 + (A.swim.lean - 12) * m.move) * m.swim + 9 * m.fly * m.move;
        p.grounded = m.ground;
        p.drop = 3.5 * m.crouch + 1.7 * m.land;
        p.pelvis.lean = .32 * lean * DEG;
        p.pelvis.twist = (gait('twist') * stride * this.forward + 2 * rest) * DEG;
        p.pelvis.sway = (gait('sway') * m.weight + 1.3 * rest + low) * DEG;
        p.pelvis.x = .33 * m.weight + .29 * rest + .16 * low;
        p.pelvis.z = .78 * m.crouch + .43 * m.brake - .25 * m.accel;
        p.waist.lean = (.68 * lean + .68 * m.breath + 4 * m.strike) * DEG;
        p.waist.twist = -1.85 * p.pelvis.twist + (A.swing.twist * (1.55 * m.strike - .65 * m.swing) + 10 * stroke) * DEG;
        p.waist.sway = -.54 * p.pelvis.sway + DEG * (1.5 * drive - 2 * m.swing + 4 * stroke);
        const limit = A.turn.headMax * DEG;
        p.head.yaw = clamp(wrap((state.yaw ?? 0) - this.bodyYaw) - p.pelvis.twist - p.waist.twist, -limit, limit);
        p.head.pitch = clamp((state.pitch ?? 0) + p.pelvis.lean + p.waist.lean, -1.35, 1.35);
        p.head.roll = .7 * (p.pelvis.sway + p.waist.sway);

        // Głębokość przysiadu wynika z długości i ugięcia nóg. Po
        // ustawieniu podeszew na ziemi oczy pozostają na wysokości kamery.
        const base = mix(A.idle.knee + 6 * walk + 5 * m.run, A.crouch.bend + walk, m.crouch);
        const landing = mix(84, 11, m.crouch) * m.land * (2 - m.land);
        const bend = base + landing + 8 * m.brake;
        for (const side of [1, -1]) {
            const leg = side > 0 ? p.legR : p.legL;
            const arm = side > 0 ? p.armR : p.armL;
            const lift = Math.max(0, side * Math.cos(m.phase)) ** 2 * walk;
            const leading = side === this.airSide;
            leg.bend = Math.min(139, bend + gait('knee') * lift + (leading ? A.jump.knee : 24) * m.air
                + 12 * m.fly + (24 - 12 * side * Math.cos(m.swimPhase)) * m.swim) * DEG;
            leg.swing = p.pelvis.lean + leg.bend / 2 + DEG * (
                side * stride * (gait('leg') + 2 * drive) * this.forward
                + (leading ? A.jump.lift : -14) * m.air + side * (A.swim.kick * stroke + 7 * m.fly)
                - (A.swim.trail * m.swim + 8 * m.fly) * m.move);
            leg.spread = (1 + m.crouch * 3 + Math.max(0, stride * this.side) * 21 + 4 * m.fly) * DEG;

            const arc = -side * Math.sin(m.phase - .13) * this.shoulders * m.ground;
            arm.bend = (mix(A.idle.elbow, upper('elbow'), Math.max(this.shoulders, this.upperCrouch))
                + 6 * m.air + 22 * m.swim + 4 * drive + side * (2 * rest + 4 * low)) * DEG;
            arm.swing = p.pelvis.lean + p.waist.lean - arm.bend * .53 + DEG * (
                arc * (upper('arm') + 5 * drive + 3 * low) * this.forward + 4 * rest * side
                + 9 * m.brake + (leading ? -15 : 21) * m.air + 8 * m.fly + A.swim.arm * stroke * side);
            arm.spread = (A.idle.armSpread + 4 * m.run + 5 * m.crouch + 4 * m.land + 2 * low
                + mix(A.jump.spread, A.jump.fallSpread, clamp(.5 - (state.vy ?? 0) / 8)) * m.air
                + 26 * m.fly + 31 * m.swim) * DEG;
            arm.lift = .16 * arc + .09 * m.breath + .12 * m.land;
            arm.reach = .25 * arc;
        }

        const arm = p.armR, action = Math.max(m.swing, m.strike);
        p.wrist = -(.26 * m.swing + 1.06 * m.strike) * (1 - m.eat);
        arm.swing = mix(arm.swing, -.22, 1 - m.equip) + DEG * 12 * m.held * m.equip;
        arm.bend += DEG * 18 * m.held * m.equip;
        arm.swing = mix(arm.swing, DEG * (A.swing.arm + 25 * (m.swing - m.strike)) + .66 * p.head.pitch, action);
        arm.bend = mix(arm.bend, DEG * (A.swing.elbow * (1 - m.strike) + 6), action);
        arm.spread = mix(arm.spread, -.1, action);
        arm.lift = mix(arm.lift, .41, m.swing);
        arm.reach = mix(arm.reach, .5, m.strike);
        arm.swing = mix(arm.swing, DEG * (A.eat.arm + A.eat.chew * m.chew) + .4 * p.head.pitch, m.eat);
        arm.spread = mix(arm.spread, DEG * A.eat.spread, m.eat);
        arm.bend = mix(arm.bend, DEG * A.eat.elbow, m.eat);
    }

    previewState(dt, real) {
        const preview = this.preview;
        preview.time += dt;
        const t = preview.time;

        const state = {
            vx: 0, vy: 0, vz: 0,
            onGround: true,
            crouching: false,
            sprinting: false,
            flying: false,
            yaw: real.yaw,
            pitch: real.pitch,
            landed: 0
        };

        const walkAt = (speed) => {
            state.vx = -Math.sin(this.bodyYaw) * speed;
            state.vz = -Math.cos(this.bodyYaw) * speed;
            // Głowa patrzy przed siebie (razem z ciałem).
            state.yaw = this.bodyYaw;
            state.pitch = 0;
        };

        switch (preview.mode) {
            case 'walk':
                walkAt(MOVE_SPEED);
                break;
            case 'run':
                state.sprinting = true;
                walkAt(MOVE_SPEED * SPRINT_SPEED_FACTOR);
                break;
            case 'crouch':
                state.crouching = true;
                state.yaw = this.bodyYaw;
                state.pitch = 0;
                break;
            case 'sneak':
                state.crouching = true;
                walkAt(MOVE_SPEED * CROUCH_SPEED_FACTOR);
                break;
            case 'jump': {
                // Skok co 1,4 s: lot jak w grze (prędkość skoku i grawitacja).
                const period = 1.4;
                const flight = 2 * JUMP_SPEED / -GRAVITY;
                const local = t % period;
                const previous = (t - dt) % period;
                state.yaw = this.bodyYaw;
                state.pitch = 0;
                if (local < flight) {
                    state.onGround = false;
                    state.vy = JUMP_SPEED + GRAVITY * local;
                    // Model leci w górę i w dół jak przy prawdziwym skoku.
                    this.previewLift = JUMP_SPEED * local + GRAVITY * local * local / 2;
                }
                else if (previous < flight) {
                    state.landed = JUMP_SPEED;
                }
                break;
            }
            case 'swing':
                state.yaw = this.bodyYaw;
                state.pitch = 0;
                if (Math.floor(t / 0.7) !== Math.floor((t - dt) / 0.7)) {
                    this.swing();
                }
                break;
            case 'fly':
                state.flying = true;
                break;
            // Pływanie: płynąc do przodu i w miejscu.
            case 'swim':
                state.onGround = false;
                state.swimming = true;
                walkAt(MOVE_SPEED * 0.5);
                break;
            case 'tread':
                state.onGround = false;
                state.swimming = true;
                state.yaw = this.bodyYaw;
                state.pitch = 0;
                break;
            default:
                state.yaw = this.bodyYaw;
                state.pitch = 0;
                break;
        }
        return state;
    }
}
