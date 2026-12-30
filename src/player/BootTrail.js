import { FOOT_WIDTH } from './PlayerDimensions.js';

// Pierwsze cztery centymetry puchu nie przeszkadzają. W zaspie
// sięgającej kolan krok skraca się o ćwierć.
export function snowEffort(depth) {
    const t = Math.min(1, Math.max(0, (depth - .04) / .48));
    return t * t * (3 - 2 * t);
}

export function snowStride(state, depth) {
    const length = state.crouching ? .62 : state.sprinting ? 1.53 : 1.18;
    return length * (1 - .25 * snowEffort(depth));
}

// Jedna faza dla nóg, odgłosu stóp i śladów. Każde pół obrotu daje
// jeden kontakt z gruntem. Prawa stopa opada przy π/2, lewa przy 3π/2.
export class BootTrail {
    constructor() {
        this.contacts = 0;
        this.stride = 1.18;
        this.reset();
    }

    reset() {
        this.active = false;
        this.phase = 0;
        this.next = .5;
        this.side = 1;
        this.idle = 0;
        this.bodyYaw = null;
        this.lastX = this.lastY = this.lastZ = null;
    }

    stamp(snow, x, y, z, yaw, side) {
        const dx = -Math.sin(yaw), dz = -Math.cos(yaw);
        const offset = side * FOOT_WIDTH * .5;
        snow.stamp(x - dz * offset, y, z + dx * offset, dx, dz, 'boot', side, 1);
    }

    update(snow, pos, state, depth, x, y, z, wasGround, walking, landed, dt = 1 / 60) {
        const dx = pos.x - x, dz = pos.z - z;
        const distance = Math.hypot(dx, dz);
        // Teleport bywa wykonany też między dwiema klatkami.
        if (distance > 2 || (this.lastX !== null && Math.hypot(x - this.lastX, y - this.lastY, z - this.lastZ) > 2)) {
            this.reset();
            return;
        }
        this.lastX = pos.x;
        this.lastY = pos.y;
        this.lastZ = pos.z;
        const supported = state.onGround && !state.flying && !state.swimming &&
            !state.lying && !state.sleeping && !state.frozen;
        const target = snowStride(state, depth);
        const yaw = this.bodyYaw ?? state.yaw;
        const print = depth > 0 && snow?.stamp;

        if (!supported || !wasGround) {
            this.active = false;
            this.stride = target;
            // Przy wybiciu zachowujemy fazę do wyboru nogi wiodącej.
            // Lądowanie obiema stopami ma własny dźwięk.
            if (supported) {
                this.reset();
                if (landed > 3 && print) {
                    this.stamp(snow, pos.x, pos.y, pos.z, yaw, 1);
                    this.stamp(snow, pos.x, pos.y, pos.z, yaw, -1);
                }
            }
            return;
        }
        if (!walking || distance < 1e-6) {
            this.active = false;
            this.idle += dt;
            // Krótka przerwa w ruchu nie zrywa rytmu. Przy ślizgu bez
            // pracy nóg i przy ścianie nie stawiamy dodatkowych kroków.
            if (this.idle > .38 && this.phase !== 0) this.reset();
            return;
        }

        // Po zmianie tempa płynnie zmieniamy liczbę kroków na metr.
        // Średnia z wykładniczej w obrębie klatki zachowuje tę samą
        // drogę także przy 30 Hz i podczas przejścia z biegu do kucania.
        const rate = 1 / target;
        const diff = this.phase === 0 && !this.active ? 0 : 1 / this.stride - rate;
        const blend = -Math.expm1(-12 * dt);
        const steps = distance * (rate + diff * (dt > 0 ? blend / (12 * dt) : 1));
        this.stride = 1 / (rate + diff * (1 - blend));
        this.active = true;
        this.idle = 0;
        while (this.next <= steps + 1e-9) {
            const t = Math.min(1, this.next / steps);
            if (print) this.stamp(snow, x + t * dx, y + t * (pos.y - y), z + t * dz, yaw, this.side);
            this.contacts++;
            this.side *= -1;
            this.next++;
        }
        this.next -= steps;
        this.phase = ((this.side > 0 ? 2.5 : 3.5) - this.next) % 2 * Math.PI;
    }
}
