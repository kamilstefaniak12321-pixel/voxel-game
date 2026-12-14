#pragma once

#include <cmath>

namespace roots {

struct Hit {
    int x = 0, y = 0, z = 0, id = 0;
    int nx = 0, ny = 0, nz = 0;
    float distance = 0;
};

struct Player {
    enum Key {
        Forward = 1, Back = 2, Left = 4, Right = 8,
        Jump = 16, Down = 32, Sprint = 64, Fly = 128
    };

    // Pozycja stóp. Kąty w radianach, przy yaw = 0 patrzymy w stronę -Z.
    float x = 0, y = 0, z = 0, yaw = 0, pitch = 0;
    bool creative = false, grounded = false, swimming = false, flying = false;
    int counts[256]{};

    void configure(const float* params) {
        walkSpeed = limit(params[0], 0.1f, 20);
        sprintMultiplier = limit(params[1], 1, 2.5f);
        jumpSpeed = limit(params[2], 0, 25);
        gravity = limit(params[3], 1, 100);
        swimSpeed = limit(params[4], 0.1f, 15);
        flightSpeed = limit(params[5], 0.1f, 24);
        reach = limit(params[6], 1, 32);
        autoStep = params[7] > 0;
    }

    void spawn(float px, float py, float pz, float heading, float tilt) {
        x = px; y = py; z = pz;
        yaw = heading; pitch = tilt;
        grounded = swimming = flying = false;
        velocityY = jumpBuffer = grace = cameraDrop = 0;
        previousKeys = 0;
    }

    float eye() const { return y + 1.6f - cameraDrop; }

    template<class World>
    void tick(World& world, float dt, int keys) {
        const int pressed = keys & ~previousKeys;
        previousKeys = keys;
        if (!creative) flying = false;
        if (creative && (pressed & Fly)) {
            flying = !flying;
            velocityY = 0;
        }
        if (pressed & Jump) jumpBuffer = 0.12f;

        const int forward = int(bool(keys & Forward)) - int(bool(keys & Back));
        const int side = int(bool(keys & Right)) - int(bool(keys & Left));
        const float scale = (forward && side) ? 0.70710678f : 1.0f;
        const float s = std::sin(yaw), c = std::cos(yaw);
        const float dx = (s * forward + c * side) * scale;
        const float dz = (-c * forward + s * side) * scale;

        // Nawet przy maksymalnej prędkości każda oś pokonuje do pół bloku.
        // Długa przerwa w renderowaniu nie przeniesie gracza przez ścianę.
        dt = limit(dt, 0, 0.25f);
        const int steps = int(std::ceil(dt * 120));
        for (int i = 0; i < steps; ++i)
            move(world, dt / steps, keys, dx, dz);
    }

    template<class World>
    Hit aim(World& world) const {
        // DDA odwiedza komórki po kolei, bez próbkowania promienia co stały
        // odcinek. Normalna trafionej ściany wskazuje miejsce nowego bloku.
        const float cp = std::cos(pitch);
        const float dir[] = {std::sin(yaw) * cp, std::sin(pitch), -std::cos(yaw) * cp};
        const float pos[] = {x, eye(), z};
        int block[3], sign[3];
        float delta[3], next[3];
        for (int axis = 0; axis < 3; ++axis) {
            block[axis] = cell(pos[axis]);
            sign[axis] = dir[axis] > 0 ? 1 : -1;
            if (std::abs(dir[axis]) < 1e-7f) {
                next[axis] = delta[axis] = reach + 1;
            } else {
                delta[axis] = std::abs(1 / dir[axis]);
                const int face = block[axis] + (sign[axis] > 0);
                next[axis] = (face - pos[axis]) / dir[axis];
            }
        }
        for (;;) {
            int axis = next[0] < next[1] ? 0 : 1;
            if (next[2] < next[axis]) axis = 2;
            if (next[axis] > reach) return {};
            block[axis] += sign[axis];
            const int id = world.get(block[0], block[1], block[2]);
            if (world.solid(id)) {
                int normal[3]{};
                normal[axis] = -sign[axis];
                return {block[0], block[1], block[2], id,
                        normal[0], normal[1], normal[2], next[axis]};
            }
            next[axis] += delta[axis];
        }
    }

    template<class World>
    bool interact(World& world, int action, int id) {
        const Hit hit = aim(world);
        if (!valid(hit.id)) return false;
        if (action == 0) {
            const bool collect = !creative && world.placeable(hit.id);
            if (collect && counts[hit.id] >= maxCount) return false;
            if (!world.set(hit.x, hit.y, hit.z, 0)) return false;
            if (collect) ++counts[hit.id];
            return true;
        }
        if (action != 1 || !valid(id) || !world.placeable(id)) return false;
        if (!creative && counts[id] <= 0) return false;
        const int bx = hit.x + hit.nx, by = hit.y + hit.ny, bz = hit.z + hit.nz;
        if (world.solid(world.get(bx, by, bz))) return false;
        if (x + radius > bx + eps && x - radius < bx + 1 - eps &&
            y + height > by + eps && y < by + 1 - eps &&
            z + radius > bz + eps && z - radius < bz + 1 - eps) return false;
        if (!world.set(bx, by, bz, id)) return false;
        if (!creative) --counts[id];
        return true;
    }

    bool craft(int input, int cost, int output, int count) {
        if (creative || !valid(input) || !valid(output) || input == output ||
            cost <= 0 || count <= 0 || counts[input] < cost ||
            counts[output] > maxCount - count) return false;
        counts[input] -= cost;
        counts[output] += count;
        return true;
    }

private:
    static constexpr int maxCount = 999999, water = 8;
    static constexpr float radius = 0.3f, height = 1.8f, eps = 0.0001f;
    float walkSpeed = 5, sprintMultiplier = 1.3f, jumpSpeed = 9, gravity = 30;
    float swimSpeed = 2.5f, flightSpeed = 11, reach = 5;
    bool autoStep = true;
    int previousKeys = 0;
    float velocityY = 0, jumpBuffer = 0, grace = 0, cameraDrop = 0;

    static bool valid(int id) { return id > 0 && id < 256; }
    static int cell(float pos) { return int(std::floor(pos)); }
    static float limit(float v, float low, float high) {
        return v >= low ? (v <= high ? v : high) : low;
    }

    template<class World>
    static bool blocked(World& w, float px, float py, float pz) {
        for (int by = cell(py + eps); by <= cell(py + height - eps); ++by)
            for (int bz = cell(pz - radius + eps); bz <= cell(pz + radius - eps); ++bz)
                for (int bx = cell(px - radius + eps); bx <= cell(px + radius - eps); ++bx)
                    if (w.solid(w.get(bx, by, bz))) return true;
        return false;
    }

    template<class World>
    void horizontal(World& w, bool alongX, float amount, bool step, bool sneak) {
        if (amount == 0) return;
        float& pos = alongX ? x : z;
        const float tx = alongX ? x + amount : x, tz = alongX ? z : z + amount;
        if (!blocked(w, tx, y, tz)) {
            if (!sneak || blocked(w, tx, y - 0.01f, tz)) pos += amount;
            return;
        }
        // Sprawdzamy miejsce nad głową przed przesunięciem i po nim, dzięki
        // czemu gracz nie przeniknie przez niski okap. Kamera dogania stopy.
        if (step) {
            // Próg na brzegu bywa o blok powyżej lustra wody. Przy wybiciu
            // z wody stopy są jeszcze niecałe pół bloku poniżej tafli.
            const float allowed = swimming ? 1.4f : 1.0f;
            for (float top = float(cell(y + 1 + eps)); top <= y + allowed + eps; ++top) {
                if (blocked(w, x, top, z) || blocked(w, tx, top, tz)) continue;
                cameraDrop = limit(cameraDrop + top - y, 0, 1);
                y = top;
                pos += amount;
                velocityY = 0;
                return;
            }
        }
        pos = amount > 0 ? cell(pos + amount + radius - eps) - radius
                         : cell(pos + amount - radius + eps) + 1 + radius;
    }

    template<class World>
    void move(World& w, float dt, int keys, float dx, float dz) {
        const int bx = cell(x), bz = cell(z), feet = cell(y + 0.12f);
        swimming = !flying && w.get(bx, feet, bz) == water;
        grounded = !flying && velocityY <= 0 && blocked(w, x, y - 0.002f, z);
        const bool sneak = (keys & Down) && !swimming && !flying;
        const int vertical = int(bool(keys & Jump)) - int(bool(keys & Down));
        float speed = flying ? flightSpeed : swimming ? swimSpeed : walkSpeed;
        if (sneak) speed *= 0.3f;
        else if (keys & Sprint) speed *= sprintMultiplier;

        if (swimming || flying) {
            grace = jumpBuffer = 0;
            if (flying) {
                velocityY = vertical * speed;
            } else {
                // Na głębokiej wodzie wyporność przywraca oczy nad taflę.
                int level = feet;
                while (level < feet + 2 && w.get(bx, level + 1, bz) == water) ++level;
                const float buoyancy = limit((level - 0.45f - y) * 4, -swimSpeed, swimSpeed);
                const float target = vertical ? vertical * swimSpeed : buoyancy;
                velocityY += (target - velocityY) * (12 * dt);
            }
        } else {
            grace = grounded ? 0.10f : grace - dt;
            if (jumpBuffer > 0 && grace > 0) {
                velocityY = jumpSpeed;
                grounded = false;
                jumpBuffer = grace = 0;
            }
            jumpBuffer -= dt;
            velocityY = limit(velocityY - gravity * dt, -50, 25);
        }

        const bool step = (grounded && autoStep && !sneak) || (swimming && vertical > 0);
        horizontal(w, true, dx * speed * dt, step, sneak && grounded);
        horizontal(w, false, dz * speed * dt, step, sneak && grounded);
        const float ty = y + velocityY * dt;
        if (!blocked(w, x, ty, z)) {
            y = ty;
        } else {
            grounded = velocityY < 0 && !flying;
            y = velocityY < 0 ? cell(ty + eps) + 1 : cell(ty + height - eps) - height;
            velocityY = 0;
        }
        cameraDrop += ((sneak ? 0.33f : 0.0f) - cameraDrop) * (14 * dt);
    }
};

} // namespace roots
