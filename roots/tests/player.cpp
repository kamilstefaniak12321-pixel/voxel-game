#ifdef NDEBUG
#undef NDEBUG
#endif
#include "../engine/player.hpp"
#include <cassert>
#include <cstdio>

using roots::Player;

struct TestWorld {
    unsigned char blocks[24][16][24]{};
    bool readOnly = false;
    int get(int x, int y, int z) const {
        if (y < 0) return 3;
        if (x < -12 || x >= 12 || y >= 16 || z < -12 || z >= 12) return 0;
        return blocks[x + 12][y][z + 12];
    }
    bool set(int x, int y, int z, int id) {
        if (readOnly || y < 0) return false;
        assert(x >= -12 && x < 12 && y < 16 && z >= -12 && z < 12);
        blocks[x + 12][y][z + 12] = static_cast<unsigned char>(id);
        return true;
    }
    bool solid(int id) const { return id > 0 && id < 15 && id != 8; }
    bool placeable(int id) const { return solid(id); }
};

static void run(Player& p, TestWorld& w, int frames, int keys = 0) {
    for (int i = 0; i < frames; ++i) p.tick(w, 1.f / 60, keys);
}

static bool near(float a, float b) { return std::abs(a - b) < 0.001f; }

static void movement() {
    TestWorld w;
    Player p;
    p.spawn(0.5f, 0, 0.5f, 0, 0);
    run(p, w, 60, Player::Forward);
    assert(near(p.z, -4.5f) && near(p.y, 0) && p.grounded);
    p.spawn(0, 0, 0, 0, 0);
    run(p, w, 60, Player::Forward | Player::Right | Player::Sprint);
    assert(near(p.x, -p.z) && near(p.x * std::sqrt(2.f), 6.5f));
    p.spawn(0, 0, 0, 1.57079633f, 0);
    run(p, w, 15, Player::Forward | Player::Jump);
    assert(near(p.x, 1.25f) && p.y > 1 && p.y < 1.4f);
    run(p, w, 45, Player::Jump);
    assert(near(p.y, 0) && p.grounded);
    // Nawet po dłuższej przerwie nie przenikamy przez pojedynczą platformę.
    w.set(0, 2, 0, 3);
    p.spawn(0.5f, 50, 0.5f, 0, 0);
    for (int i = 0; i < 10; ++i) p.tick(w, 0.25f, 0);
    assert(near(p.y, 3));
    p.spawn(0.5f, 0, 0.5f, 0, 0);
    run(p, w, 2, Player::Jump);
    assert(p.y <= 0.201f && p.y > 0);
}

static void climbing() {
    TestWorld w;
    Player p;
    w.set(0, 0, -1, 3);
    w.set(0, 0, -2, 3);
    w.set(0, 1, -2, 3);
    w.set(0, 2, -2, 3);
    p.spawn(0.5f, 0, 0.5f, 0, 0);
    run(p, w, 6, Player::Forward);
    assert(near(p.y, 1) && p.eye() > 1.6f && p.eye() < 2.6f);
    run(p, w, 30, Player::Forward);
    assert(near(p.y, 1) && near(p.z, -0.7f));
    run(p, w, 60, Player::Back | Player::Down);
    assert(near(p.y, 1) && p.z <= 0.301f && p.z >= 0);
    // Niski strop uniemożliwia wejście na stopień.
    w.set(0, 2, 0, 3);
    p.spawn(0.5f, 0, 0.5f, 0, 0);
    run(p, w, 45, Player::Forward);
    assert(near(p.y, 0) && near(p.z, 0.3f));
    w.set(0, 2, 0, 0);
    const float options[] = {4, 1.3f, 9, 30, 2.5f, 11, 5, 0};
    p.configure(options);
    run(p, w, 30, Player::Forward);
    assert(near(p.y, 0) && near(p.z, 0.3f));
    run(p, w, 30, Player::Back);
    assert(near(p.z, 2.3f));
}

static void swimmingAndFlight() {
    TestWorld w;
    Player p;
    for (int y = 0; y < 5; ++y) w.set(0, y, 0, 8);
    for (int y = 0; y < 6; ++y) w.set(0, y, -1, 3);
    p.spawn(0.5f, 1, 0.5f, 0, 0);
    run(p, w, 120);
    assert(p.swimming && p.eye() > 5 && p.eye() < 5.3f);
    run(p, w, 30, Player::Down);
    assert(p.y < 3);
    run(p, w, 75, Player::Jump | Player::Forward);
    assert(p.y >= 6 && p.z < 0);
    p.spawn(2, 0, 2, 0, 0);
    run(p, w, 4, Player::Fly);
    assert(!p.flying);
    p.creative = true;
    run(p, w, 1);
    run(p, w, 30, Player::Fly | Player::Jump);
    assert(p.flying && near(p.y, 5.5f));
    run(p, w, 2);
    run(p, w, 15, Player::Down);
    assert(near(p.y, 2.75f));
    run(p, w, 60, Player::Fly);
    assert(!p.flying && p.grounded && near(p.y, 0));
}

static void targeting() {
    TestWorld w;
    Player p;
    p.spawn(-0.5f, 0, 0.5f, 0, 0);
    w.set(-1, 1, -1, 15);
    w.set(-1, 1, -2, 8);
    w.set(-1, 1, -6, 3);
    assert(!p.aim(w).id);
    w.set(-1, 1, -3, 9);
    const auto hit = p.aim(w);
    assert(hit.id == 9 && hit.x == -1 && hit.y == 1 && hit.z == -3);
    assert(hit.nx == 0 && hit.ny == 0 && hit.nz == 1 && near(hit.distance, 2.5f));
    p.pitch = -1.57079633f;
    assert(p.aim(w).ny == 1 && near(p.aim(w).distance, 1.6f));
    p.pitch = 0;
    p.yaw = 1.57079633f;
    w.set(3, 1, 0, 9);
    assert(p.aim(w).nx == -1 && near(p.aim(w).distance, 3.5f));
}

static void inventory() {
    TestWorld w;
    Player p;
    p.spawn(0.5f, 0, 0.5f, 0, 0);
    w.set(0, 1, -2, 9);
    w.set(0, 1, -3, 3);
    assert(!p.interact(w, 1, 9));
    w.readOnly = true;
    assert(!p.interact(w, 0, 0) && p.counts[9] == 0);
    w.readOnly = false;
    assert(p.interact(w, 0, 0) && p.counts[9] == 1);
    assert(!p.craft(9, 2, 13, 4) && !p.craft(9, 0, 13, 4));
    assert(!p.craft(9, 1, 256, 4) && !p.craft(-1, 1, 13, 4));
    assert(p.craft(9, 1, 13, 4) && p.counts[9] == 0 && p.counts[13] == 4);
    w.readOnly = true;
    assert(!p.interact(w, 1, 13) && p.counts[13] == 4);
    w.readOnly = false;
    assert(p.interact(w, 1, 13) && w.get(0, 1, -2) == 13 && p.counts[13] == 3);
    assert(p.interact(w, 1, 13) && p.counts[13] == 2);
    assert(!p.interact(w, 1, 13) && p.counts[13] == 2); // komórka gracza
    p.creative = true;
    assert(p.interact(w, 0, 0) && p.counts[13] == 2);
    assert(!p.interact(w, 1, 8) && !p.interact(w, 1, 256));
    assert(p.interact(w, 1, 9) && p.counts[9] == 0 && w.get(0, 1, -1) == 9);
}

int main() {
    movement();
    climbing();
    swimmingAndFlight();
    targeting();
    inventory();
    std::puts("Player OK");
}
