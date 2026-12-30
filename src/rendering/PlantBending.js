import * as THREE from 'three';
import { visitPlantBodies } from './PlantContactSources.js';
import { plantWindUniforms, BEND_SIZE, BEND_SPAN, BEND_HEIGHT, BEND_SCALE } from './PlantWind.js';

// Cztery próbki na blok. Współrzędne świata zawijają się na brzegach
// tekstury, więc nawet podczas biegu nie trzeba jej przewijać. Liczymy
// tylko pola pod ciałami oraz krótki, zanikający ślad za każdym z nich.
const SCALE = BEND_SIZE / BEND_SPAN;
const MASK = BEND_SIZE - 1;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const byte = (value) => 128 + clamp(Math.round(value * (127 / BEND_SCALE)), -127, 127);

export class PlantBending {
    constructor() {
        this.pixels = new Uint8Array(BEND_SIZE * BEND_SIZE * 4);
        for (let i = 0; i < this.pixels.length; i += 4) {
            this.pixels[i] = this.pixels[i + 1] = 128;
        }
        const texture = new THREE.DataTexture(this.pixels, BEND_SIZE, BEND_SIZE);
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.magFilter = texture.minFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        this.texture = texture;
        this.active = new Map();
        this.pool = [];
        this.paths = new WeakMap();
        this.visit = this.contact.bind(this);
        this.frame = 0;
        this.elapsed = 0;
        this.info = [0, 0, 0, 0];
    }

    contact(body, x, y, z, radius, height, strength) {
        const [cx, cz, cy] = this.info;
        if (Math.abs(y - cy) > BEND_HEIGHT / 2 - 1 || !(strength > 0)) return;
        let old = this.paths.get(body);
        if (!old) {
            old = { x, y, z, frame: -1 };
            this.paths.set(body, old);
        }
        // Po teleportacji lub powrocie z daleka nie przecinaj całego pola.
        let dx = x - old.x, dz = z - old.z, dy = y - old.y;
        let distance = Math.hypot(dx, dz);
        if (old.frame !== this.frame - 1 || distance > .55 + 14 * this.dt || Math.abs(dy) > 1.65) {
            dx = dz = dy = distance = 0;
        }
        old.x = x; old.y = y; old.z = z; old.frame = this.frame;
        const pace = Math.min(1, distance / (this.dt * 5.3));
        const forward = .82 * pace / Math.max(distance, .0001);
        const load = strength * (.39 + .61 * Math.sqrt(pace));
        const reach = radius + .37 + .22 * strength;
        const x0 = Math.floor((Math.min(x, x - dx) - reach) * SCALE);
        const z0 = Math.floor((Math.min(z, z - dz) - reach) * SCALE);
        const x1 = Math.floor((Math.max(x, x - dx) + reach) * SCALE);
        const z1 = Math.floor((Math.max(z, z - dz) + reach) * SCALE);
        const length2 = Math.max(.000001, distance * distance);
        for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
            const px = (i + .5) / SCALE, pz = (j + .5) / SCALE;
            const edge = Math.max(Math.abs(px - cx), Math.abs(pz - cz));
            if (edge >= BEND_SPAN / 2 - .25) continue;
            // Punkt najbliższy na odcinku ostatniego kroku. Przód kępy
            // kładzie się za ciałem, obie strony rozchylają się na boki.
            const t = clamp(((x - px) * dx + (z - pz) * dz) / length2, 0, 1);
            const sx = px - x + dx * t, sz = pz - z + dz * t;
            const d2 = sx * sx + sz * sz;
            if (d2 >= reach * reach) continue;
            const d = Math.sqrt(d2);
            const u = clamp((reach - d) / (reach - radius * .55), 0, 1);
            const pressure = load * u * u * (3 - 2 * u) * Math.min(1, (BEND_SPAN / 2 - .25 - edge) * 2);
            const side = (.91 - .21 * pace) / Math.max(d, radius * .48);
            const ax = sx * side + dx * forward, az = sz * side + dz * forward;
            const factor = pressure * .43 / Math.max(1, Math.hypot(ax, az));
            const fx = factor * ax, fz = factor * az;
            const power = fx * fx + fz * fz;
            if (power < .000003) continue;
            const key = (i & MASK) + (j & MASK) * BEND_SIZE;
            const h = y - dy * t + Math.min(.25, height * .15);
            let cell = this.active.get(key);
            if (!cell) {
                cell = this.pool.pop() ?? {};
                this.active.set(key, cell);
                cell.x = NaN;
            }
            // Jeden ślad na próbkę. Nie pozwól, aby np. ptak przelatujący
            // nad graczem kasował silniejszy nacisk pod jego stopami.
            if (cell.x === i && cell.z === j && power <= cell.power) continue;
            if (cell.x !== i || cell.z !== j || Math.abs(h - cell.h) > 1.3) {
                cell.x = i; cell.z = j;
                cell.vx = cell.vz = cell.xBend = cell.zBend = 0;
            }
            cell.power = power;
            cell.h = h;
            cell.tx = fx; cell.tz = fz;
        }
    }

    update(dt, game) {
        this.elapsed += dt;
        if (this.elapsed < 1 / 30 - 1e-6) return;
        this.dt = Math.min(.12, this.elapsed);
        this.elapsed = 0;
        this.frame++;
        const p = game.player.pos;
        const info = this.info;
        info[0] = p.x;
        info[1] = p.z;
        info[2] = Math.round(p.y);
        visitPlantBodies(game, this.visit);
        let dirty = false;
        const texels = this.pixels;
        // Sprężyna tłumiona, z krokiem niejawnym stabilnym także przy
        // niskiej liczbie klatek. Szybki nacisk, wolniejszy powrót.
        const dtStep = this.dt;
        for (const [key, c] of this.active) {
            const touching = c.power > 0;
            const stiffness = touching ? 1700 : 151;
            const damping = touching ? 75 : 12;
            const inv = 1 / (1 + damping * dtStep + stiffness * dtStep * dtStep);
            c.vx = (c.vx + (c.tx - c.xBend) * stiffness * dtStep) * inv;
            c.vz = (c.vz + (c.tz - c.zBend) * stiffness * dtStep) * inv;
            c.xBend += c.vx * dtStep;
            c.zBend += c.vz * dtStep;
            c.tx = c.tz = c.power = 0;
            const height = (c.h - info[2]) / BEND_HEIGHT + .5;
            const far = Math.max(Math.abs((c.x + .5) / SCALE - p.x), Math.abs((c.z + .5) / SCALE - p.z));
            const done = !touching && Math.abs(c.xBend) + Math.abs(c.zBend) +
                .08 * (Math.abs(c.vx) + Math.abs(c.vz)) < .0018;
            const drop = done || far >= BEND_SPAN / 2 - .25 || height <= 0 || height >= 1;
            const k = key * 4;
            const r = drop ? 128 : byte(c.xBend), g = drop ? 128 : byte(c.zBend);
            const b = drop ? 0 : Math.round(255 * height);
            if (texels[k] !== r || texels[k + 1] !== g || texels[k + 2] !== b) {
                texels[k] = r; texels[k + 1] = g; texels[k + 2] = b;
                texels[k + 3] = drop ? 0 : 255;
                dirty = true;
            }
            if (drop) {
                this.active.delete(key);
                this.pool.push(c);
            }
        }
        if (dirty) this.texture.needsUpdate = true;
        // 0 – brak kontaktu, ½ – stały nacisk, 1 – ruch (częstszy cień).
        info[3] = !this.active.size ? 0 : dirty ? 1 : .5;
        plantWindUniforms.uPlantBendInfo.value = info;
        plantWindUniforms.uPlantBend.value = this.texture;
    }

    clear() {
        this.frame++;
        this.elapsed = 0;
        for (const [key, cell] of this.active) {
            const k = key * 4;
            this.pixels[k] = this.pixels[k + 1] = 128;
            this.pixels[k + 2] = this.pixels[k + 3] = 0;
            this.pool.push(cell);
        }
        if (this.active.size) this.texture.needsUpdate = true;
        this.active.clear();
        this.info[3] = 0;
    }

    dispose() {
        this.clear();
        if (plantWindUniforms.uPlantBend.value === this.texture) plantWindUniforms.uPlantBend.value = null;
        this.texture.dispose();
    }
}
