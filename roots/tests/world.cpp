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
    const Terrain& terrain;
    int cx, cz, radius, extent;
    int triangles = 0, trees = 0, land = 0, water = 0;
    // Bit 0 to powierzchnia lądu, bit 1 to tafla wody. Osobno zaznaczamy
    // pionowe ściany wymagane na styku z pełnymi blokami.
    std::vector<uint8_t> coverage, seam;
    std::vector<uint16_t> heights;
    std::vector<std::array<int,6>> walls;
    std::map<std::array<int,6>, int> pending;

    int height(int x, int z) const { return terrain.sample(cx+x,cz+z).height + 1; }

    int wallIndex(int side, int t, int y) const {
        return ((side*2+1)*radius + t)*Height + y;
    }

    Probe(const Terrain& world, int x, int z, int r, int e)
        : terrain(world), cx(x), cz(z), radius(r), extent(e),
          coverage(4*e*e), seam(8*r*Height), heights(4*e*e) {
        int higher = 0, lower = 0;
        for (int side = 0; side < 4; ++side) {
            const int outside = (side%2 == 0) ? -r-1 : r;
            const int inside = (side%2 == 0) ? -r : r-1;
            for (int t = -r; t < r; ++t) {
                const int a = side < 2 ? height(inside,t) : height(t,inside);
                const int b = side < 2 ? height(outside,t) : height(t,outside);
                higher += b > a;
                lower += b < a;
                // W przeciwnym kierunku ścianę rysuje już chunk gracza.
                for (int y = a; y < b; ++y) seam[wallIndex(side,t,y)] = 1;
            }
        }
        assert(higher > 0 && lower > 0);
    }

    void top(int x0, int z0, int x1, int z1, int y) {
        assert(x0 >= -extent && z0 >= -extent && x1 <= extent && z1 <= extent);
        assert(x1 <= -radius || x0 >= radius || z1 <= -radius || z0 >= radius);
        const uint8_t layer = y < 0 ? 2 : 1;
        (y < 0 ? water : land) += (x1-x0)*(z1-z0);
        for (int z = z0; z < z1; ++z) {
            for (int x = x0; x < x1; ++x) {
                const int idx=(z+extent)*2*extent+x+extent;
                auto& cell = coverage[idx];
                assert(!(cell & layer));
                cell |= layer;
                if(y>=0) heights[idx]=uint16_t(y);
                if (y >= 0 && x >= -radius-1 && x <= radius && z >= -radius-1 && z <= radius)
                    assert(y == height(x,z));
            }
        }
    }

    void tri(int id, Vector3 a, Vector3 b, Vector3 c, float sa, float sb, float sc) {
        ++triangles;
        assert(id >= 1 && id <= 12);
        for (float shade : {sa, sb, sc}) assert(std::isfinite(shade) && shade > 0);
        for (auto v : {a,b,c}) {
            assert(std::isfinite(v.x) && std::isfinite(v.y) && std::isfinite(v.z));
            if (id > 8) continue;
            assert(v.x == std::floor(v.x) && v.z == std::floor(v.z));
            if (id == 8) assert(std::fabs(v.y - terrain.sea - 0.87f) < 0.0001f);
            else assert(v.y == std::floor(v.y) && v.y >= 0 && v.y <= Height);
        }
        const float dx = b.x-a.x, dy = b.y-a.y, dz = b.z-a.z;
        const float ex = c.x-a.x, ey = c.y-a.y, ez = c.z-a.z;
        const int axes = (dy*ez != dz*ey) + (dz*ex != dx*ez) + (dx*ey != dy*ex);
        assert(axes == 1); // niezerowe pole, normalna wzdłuż dokładnie jednej osi
        if (id > 8) { ++trees; return; }

        const int x0 = int(std::min({a.x,b.x,c.x}))-cx, x1 = int(std::max({a.x,b.x,c.x}))-cx;
        const int z0 = int(std::min({a.z,b.z,c.z}))-cz, z1 = int(std::max({a.z,b.z,c.z}))-cz;
        const int y0 = id == 8 ? -1 : int(std::min({a.y,b.y,c.y}));
        const int y1 = id == 8 ? -1 : int(std::max({a.y,b.y,c.y}));
        const bool horizontal = y0 == y1;
        const bool alongZ = x0 == x1;
        const int edge = alongZ ? x0 : z0;

        // Para trójkątów ma wspólną przekątną. Brakujący narożnik drugiego
        // trójkąta musi leżeć naprzeciw pierwszego, niezależnie od kolejności.
        auto corner = [&](Vector3 v) {
            const int u = alongZ ? int(v.z)-cz-z0 : int(v.x)-cx-x0;
            const int w = horizontal ? int(v.z)-cz-z0 : int(v.y)-y0;
            assert(u == 0 || u == (alongZ ? z1-z0 : x1-x0));
            assert(w == 0 || w == (horizontal ? z1-z0 : y1-y0));
            return int(u != 0) + 2*int(w != 0);
        };
        const int missing = corner(a) ^ corner(b) ^ corner(c);
        const std::array<int,6> bounds{x0,y0,z0,x1,y1,z1};
        const auto [it, first] = pending.emplace(bounds, missing);
        if (first) return;
        assert((it->second ^ missing) == 3);
        pending.erase(it);
        if (horizontal) {
            top(x0,z0,x1,z1,y0);
            return;
        }
        walls.push_back(bounds);
        if(std::abs(edge)!=radius) return;
        const int side = (alongZ ? 0 : 2) + (edge > 0);
        const int start = std::max(-radius, alongZ ? z0 : x0);
        const int end = std::min(radius, alongZ ? z1 : x1);
        for (int t = start; t < end; ++t) for (int y = y0; y < y1; ++y) {
            auto& cell = seam[wallIndex(side,t,y)];
            assert(cell == 1);
            cell = 0;
        }
    }

    void verify() {
        const int area = 4*(extent*extent - radius*radius);
        assert(pending.empty());
        assert(land == area && water == area);
        assert(std::all_of(seam.begin(), seam.end(), [](uint8_t v){ return v == 0; }));
        // Na styku poziomów szczegółowości obie strony mają inną liczbę
        // kolumn. Każdy skok wysokości musi domykać dokładnie jedna ściana.
        const int stride=2*extent;
        for(auto [x0,y0,z0,x1,y1,z1]:walls) {
            const bool alongZ=x0==x1;
            const int len=alongZ?z1-z0:x1-x0;
            const int step=alongZ?stride:1, offset=alongZ?1:stride;
            const uint8_t flag=alongZ?4:8;
            for(int t=0;t<len;++t) {
                const int idx=(z0+extent)*stride+x0+extent+t*step;
                assert(idx>=offset && idx<int(coverage.size()));
                const int high=heights[idx],low=heights[idx-offset];
                if(!high || !low) continue; // styk z bliskim terenem sprawdzony osobno
                assert(y0==std::min(high,low) && y1==std::max(high,low));
                assert(!(coverage[idx]&flag));
                coverage[idx]|=flag;
            }
        }
        for(int i=0;i<int(heights.size());++i) if(heights[i]) {
            if(i%stride && heights[i-1])
                assert(bool(coverage[i]&4)==(heights[i]!=heights[i-1]));
            if(i>=stride && heights[i-stride])
                assert(bool(coverage[i]&8)==(heights[i]!=heights[i-stride]));
        }
        assert(trees > 0);
        assert(triangles<1500000);
        std::printf("horizon: radius %d, extent %d, %d triangles\n", radius, extent, triangles);
    }
};

static void distantTerrain(const Content& data) {
    World world(data, data.seed);
    const auto center = chunkOf(data.spawnX,data.spawnZ);
    for (int radius : {80,112}) for (int extent : {data.extent,513}) {
        Probe probe(world.terrain,center.first*Size+Size/2,center.second*Size+Size/2,radius,extent);
        horizon(probe,world.terrain,world.key,probe.cx,probe.cz,radius,extent,data);
        probe.verify();
    }
}

int main() {
    const Content data("data");
    generation(data);
    editing(data);
    distantTerrain(data);
    std::puts("world: OK");
}
