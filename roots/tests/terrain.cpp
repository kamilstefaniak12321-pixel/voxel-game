#include "../engine/terrain.hpp"

#include <cstdio>
#include <cstdlib>

namespace {

void check(bool valid, const char* message) {
    if (!valid) {
        std::fprintf(stderr, "terrain: %s\n", message);
        std::exit(1);
    }
}

bool same(roots::Column a, roots::Column b) {
    return a.height == b.height && a.surface == b.surface
        && a.forest == b.forest && a.moisture == b.moisture;
}

} // namespace

int main() {
    roots::Terrain terrain;
    constexpr uint32_t seed = 579772069u;
    terrain.seed(seed);
    const auto start = terrain.sample(-1144, 2999);
    check(start.height == 74 && start.surface == 1, "spawn changed");
    check(terrain.sample(-1144, 2949).height < terrain.sea, "missing lake");
    const auto summit = terrain.sample(-1144, 2286);
    check(summit.height > 300 && summit.surface == 5, "missing snow on peak");

    int materials[8]{};
    int high = 0, low = 512, wet = 0, count = 0;
    for (int x = -6000; x < 6000; x += 37) {
        for (int z = -6000; z < 6000; z += 37) {
            const auto c = terrain.sample(x, z);
            check(c.height > 0 && c.height < 496, "height out of range");
            check(c.surface >= 1 && c.surface <= 7, "unknown surface");
            check(c.forest >= 0 && c.forest <= 1, "invalid canopy");
            check(c.moisture >= 0 && c.moisture <= 1, "invalid moisture");
            if (c.height < terrain.sea || c.surface == 5)
                check(c.forest == 0, "trees under water or on snow");
            ++materials[c.surface];
            if (c.height > high) high = c.height;
            if (c.height < low) low = c.height;
            if (c.height < terrain.sea) ++wet;
            ++count;
        }
    }
    check(high > 390 && low < 40, "relief too flat");
    check(wet > count / 10 && wet < count / 2, "unexpected water coverage");
    for (int i = 1; i <= 7; ++i) check(materials[i] > 0, "missing surface");
    check(same(start, terrain.sample(-1144, 2999)), "order-dependent sampling");
    terrain.seed(0);
    check(!same(start, terrain.sample(-1144, 2999)), "ignored seed");
    terrain.seed(seed);
    check(same(start, terrain.sample(-1144, 2999)), "seed did not reproduce");

    float params[] = {84, 3700, 2700, 840, 365, 1360, 42, 690, 101, 175};
    terrain.configure(params);
    check(terrain.sea == 84 && terrain.sample(-1144, 2999).height == start.height + 20,
          "sea level offset");
    params[4] = 0;
    terrain.configure(params);
    check(terrain.sample(-1144, 2286).height < 150, "ignored peak height");
    std::printf("terrain: %d samples, y=%d..%d, %d below sea level\n", count, low, high, wet);
}
