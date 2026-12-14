#ifdef NDEBUG
#undef NDEBUG
#endif
#include "../engine/world.hpp"
#include "../engine/horizon.hpp"
#include <cassert>
#include <cstdio>

using namespace roots;

static void generation(const Content& data) {
    assert(floorDiv(-33) == -2 && floorDiv(-32) == -1 && floorDiv(-1) == -1);
    assert(floorDiv(0) == 0 && floorDiv(31) == 0 && floorDiv(32) == 1);
    World world(data, data.seed);
    assert(world.key == 579772069u);
    Player player;
    world.start(player);
    const int x = data.spawnX, z = data.spawnZ, y = int(player.y);
    assert(player.x == x + .5f && player.z == z + .5f && y == 75);
    assert(y > world.terrain.sea && world.get(x, y-1, z) == data.index("grass"));
    assert(!world.solid(world.get(x,y,z)) && !world.solid(world.get(x,y+1,z)));
    assert(std::fabs(player.pitch - 0.06981317f) < 0.00001f);

    const int lake = 2949;
    const auto bed = world.terrain.sample(x, lake);
    assert(bed.height < world.terrain.sea);
    assert(world.get(x, bed.height, lake) == bed.surface);
    for (int h = bed.height + 1; h <= world.terrain.sea; ++h)
        assert(world.get(x,h,lake) == data.index("water"));
    assert(world.get(x,world.terrain.sea+1,lake) == 0);

    // Najpierw wczytujemy las od zachodu, potem od wschodu. Porównujemy
    // całe kolumny, także korony przechodzące na drugą stronę szwu.
    World reverse(data, data.seed);
    int crowns = 0;
    for (int seam : {-1248, -1184, -1120}) {
        for (int t = 2990; t < 3090; ++t) {
            const auto& left = world.stack(seam-1, t);
            const auto& right = world.stack(seam, t);
            const auto& otherRight = reverse.stack(seam, t);
            const auto& otherLeft = reverse.stack(seam-1, t);
            assert(left.ground == world.terrain.sample(seam-1,t).height);
            assert(right.ground == world.terrain.sample(seam,t).height);
            for (int h = 0; h < Height; ++h) {
                assert(left.cells[h] == otherLeft.cells[h]);
                assert(right.cells[h] == otherRight.cells[h]);
                if (data.materials[left.cells[h]].leaf && data.materials[right.cells[h]].leaf)
                    ++crowns;
            }
        }
    }
    assert(crowns > 0);
    assert(world.dirty.empty() && world.edits.empty());
}

static void editing(const Content& data) {
    World world(data, data.seed);
    const int x = -Size, z = -Size, y = Height-3;
    const int stone = data.index("rock"), flower = data.index("wildflowers");
    assert(world.get(x,-1,z) == stone && world.get(x,Height,z) == 0);
    assert(!world.set(x,0,z,0) && !world.set(x,Height,z,stone));
    assert(!world.set(x,y,z,-1) && !world.set(x,y,z,int(data.materials.size())));
    assert(world.edits.empty() && world.dirty.empty());
    assert(world.set(x,y,z,stone));
    assert(!world.set(x,y,z,stone));
    const std::set<Key> affected{{-2,-2}, {-1,-2}, {-2,-1}, {-1,-1}};
    assert(world.dirty == affected);
    assert(world.set(x,y+1,z,flower));
    assert(world.set(x,y,z,0) && world.get(x,y+1,z) == 0);
    assert(world.set(x-1,y,z,stone));
    assert(world.set(x,y+2,z-1,stone));
    world.trim({20,20}, 2);
    assert(world.get(x,y,z) == 0 && world.get(x,y+1,z) == 0);
    assert(world.get(x-1,y,z) == stone && world.get(x,y+2,z-1) == stone);
    assert(world.get(x-1,y+2,z) == 0 && world.get(x,y,z-1) == 0);
}

struct Probe {
    int cx, cz, radius, extent, sea;
    int triangles = 0, trees = 0, transitions = 0, shadows = 0;
    double landArea = 0, waterArea = 0;

    void land(int ia, int ib, int ic, Vector3 a, Vector3 b, Vector3 c, float sa, float sb, float sc) {
        for (int id : {ia,ib,ic}) assert(id >= 1 && id <= 7);
        if (ia != ib || ib != ic) ++transitions;
        if (ic == 7 && sc == .55f && (c.x != std::floor(c.x) || c.z != std::floor(c.z)))
            ++shadows;
        tri(ia,a,b,c,sa,sb,sc);
    }

    void tri(int id, Vector3 a, Vector3 b, Vector3 c, float sa, float sb, float sc) {
        ++triangles;
        for (float shade : {sa, sb, sc}) assert(shade >= 0.55f && shade <= 1.18f);
        for (auto v : {a,b,c}) {
            assert(std::isfinite(v.x) && std::isfinite(v.y) && std::isfinite(v.z));
            if (id > 8) continue;
            const float edge = std::max(std::fabs(v.x-cx), std::fabs(v.z-cz));
            assert(edge >= radius && edge <= extent);
            if (id == 8) assert(std::fabs(v.y - sea - 0.87f) < 0.0001f);
        }
        if (id > 8) { ++trees; return; }
        const double area = ((b.x-a.x)*(c.z-a.z) - (b.z-a.z)*(c.x-a.x)) * .5;
        assert(area >= 0);
        if (id == 8) waterArea += area;
        else landArea += area;
    }
};

static void distantTerrain(const Content& data) {
    World world(data, data.seed);
    const auto center = chunkOf(data.spawnX,data.spawnZ);
    for (int radius : {80,112}) {
        Probe probe{center.first*Size+Size/2, center.second*Size+Size/2,
                    radius, data.extent, world.terrain.sea};
        horizon(probe,world.terrain,world.key,probe.cx,probe.cz,radius,data.extent,data);
        const double area = 4.0 * (data.extent*data.extent - radius*radius);
        assert(probe.landArea == area && probe.waterArea == area);
        assert(probe.transitions > 100 && probe.trees > 0 && probe.triangles < 320000);
        assert(probe.shadows > 0 && probe.shadows % 3 == 0);
        std::printf("horizon: radius %d, %d triangles\n", radius, probe.triangles);
    }
}

int main() {
    const Content data("data");
    generation(data);
    editing(data);
    distantTerrain(data);
    std::puts("world: OK");
}
