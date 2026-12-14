#pragma once

#include "content.hpp"
#include "terrain.hpp"
#include <raylib.h>
#include <algorithm>
#include <vector>

namespace roots {
namespace distance {

struct Vertex {
    Vector3 pos, normal{};
    Column column;
    float light = 1;
    float neighbors = 0;
    int count = 0;
};

struct Face {
    int a, b, c;
    float area;
};

// Każdy pierścień ma własny krok. Te same wierzchołki na granicy
// dwóch poziomów szczegółowości zapobiegają szczelinom pod ostrym kątem.
struct Ring {
    int begin, count, radius, step;
    int at(int side, int i) const {
        return begin + (side * count + i) % (4 * count);
    }
    int offset(int i) const { return std::min(i * step - radius, radius); }
};

struct Surface {
    std::vector<Vertex> vertices;
    std::vector<Face> faces;

    Ring ring(const Terrain& terrain, int x0, int z0, int r, int step) {
        Ring row{int(vertices.size()), (2*r + step - 1) / step, r, step};
        for (int side = 0; side < 4; ++side) {
            for (int i = 0; i < row.count; ++i) {
                const int t = row.offset(i);
                const int x = x0 + (side == 0 ? t : side == 1 ? r : side == 2 ? -t : -r);
                const int z = z0 + (side == 0 ? -r : side == 1 ? t : side == 2 ? r : -t);
                // Na samym brzegu odpowiada nam blok wewnątrz kwadratu.
                const int sx = x - (step == 1 && x == x0 + r);
                const int sz = z - (step == 1 && z == z0 + r);
                const auto c = terrain.sample(sx, sz);
                vertices.push_back({{float(x), float(c.height + 1), float(z)}, {}, c});
            }
        }
        return row;
    }

    void face(int i, int j, int k) {
        auto& a = vertices[i];
        auto& b = vertices[j];
        auto& c = vertices[k];
        const float sum = a.pos.y + b.pos.y + c.pos.y;
        for (auto v : {&a, &b, &c}) {
            v->neighbors += sum - v->pos.y;
            v->count += 2;
        }
        faces.push_back({i, j, k, 0});
    }

    void accumulateNormal(Face& face) {
        auto& a = vertices[face.a];
        auto& b = vertices[face.b];
        auto& c = vertices[face.c];
        const float dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, dy = b.pos.y - a.pos.y;
        const float ex = c.pos.x - a.pos.x, ez = c.pos.z - a.pos.z, ey = c.pos.y - a.pos.y;
        const Vector3 n{dz*ey - dy*ez, dx*ez - dz*ex, dy*ex - dx*ey};
        for (auto v : {&a, &b, &c}) {
            v->normal.x += n.x;
            v->normal.y += n.y;
            v->normal.z += n.z;
        }
        face.area = n.y * 0.5f;
    }

    void join(Ring inner, Ring outer) {
        for (int side = 0; side < 4; ++side) {
            int i = 0, j = 0;
            while (i < inner.count || j < outer.count) {
                const int a = inner.at(side, i), b = outer.at(side, j);
                const int midIn = inner.offset(i) + inner.offset(i + 1);
                const int midOut = outer.offset(j) + outer.offset(j + 1);
                if (i == inner.count || (j < outer.count && midOut <= midIn))
                    face(a, b, outer.at(side, ++j));
                else
                    face(a, b, inner.at(side, ++i));
            }
        }
    }

    void shade(const std::array<float,3>& light, int seam, int sea) {
        // Wygładź ząbki rzadszej siatki w górach. Nie ruszaj ani brzegu
        // jeziora, ani wierzchołków łączących góry z terenem blokowym.
        for (size_t i = seam; i < vertices.size(); ++i) {
            auto& v = vertices[i];
            const float blend = std::clamp((v.pos.y - sea - 6) / 80, 0.f, .36f);
            v.pos.y += blend * (v.neighbors/v.count - v.pos.y);
        }
        for (auto& f : faces) accumulateNormal(f);
        const float strength = std::sqrt(light[0]*light[0] + light[1]*light[1] + light[2]*light[2]);
        for (auto& v : vertices) {
            const auto n = v.normal;
            const float length = std::sqrt(n.x*n.x + n.y*n.y + n.z*n.z);
            const float sun = (light[0]*n.x + light[1]*n.y + light[2]*n.z)
                            / (length * std::max(strength, 0.0001f));
            // Strome urwiska są odsłonięte nawet tuż pod śniegiem.
            if (n.y / length < (v.column.surface == 5 ? 0.29f : 0.59f)) {
                v.column.surface = 3;
                v.column.forest = 0;
            } else if (v.column.surface == 1 && v.column.forest > 0.42f) {
                v.column.surface = 7;
            }
            // Pojedyncze odsłonięcia ziemi widziane z daleka mieszają się
            // optycznie z trawą. Zachowujemy ciemniejszy odcień gleby.
            const bool soil = v.column.surface == 2;
            if (soil) v.column.surface = 1;
            v.light = std::clamp(0.57f + 0.61f * std::max(sun, 0.f)
                               - 0.31f * v.column.forest - (soil ? 0.14f : 0.f), 0.55f, 1.18f);
        }
    }
};

struct Random {
    uint32_t state;
    float next() {
        state += 0x9e3779b9u;
        auto n = state;
        n = (n ^ (n >> 16)) * 0x7feb352du;
        n = (n ^ (n >> 15)) * 0x846ca68bu;
        return float(n >> 8) * (1.f / 16777216);
    }
};

// Stożki świerka układamy piętrami. Każde piętro ma inny kąt, nieregularny
// promień i opadające końce gałęzi. Korona brzozy składa się z kilku kęp.
template<class Mesh>
int crown(Mesh& mesh, Random& rng, const TreeModel& model, Vector3 p,
          bool close, const std::array<float,3>& sun) {
    const auto widest = std::max_element(model.crown.begin(), model.crown.end());
    const bool round = (widest - model.crown.begin()) * 4 < int(model.crown.size()) * 3;
    const float h = model.low + rng.next() * (model.high - model.low);
    const float radius = *widest * (1 + model.rough * (0.4f * rng.next() - 0.2f));
    const float light = 0.75f + 0.16f * rng.next();
    int triangles = 0;
    if (close) {
        const float top = p.y + h * 0.65f;
        mesh.tri(model.trunk, {p.x-.46f,p.y-1,p.z}, {p.x+.46f,p.y-1,p.z},
                 {p.x,top,p.z}, .55f,.72f,.59f);
        mesh.tri(model.trunk, {p.x,p.y-1,p.z-.46f}, {p.x,p.y-1,p.z+.46f},
                 {p.x,top,p.z}, .55f,.72f,.59f);
        triangles += 2;
    }

    auto cluster = [&](float dx, float dz, float base, float top, float width,
                       float bottom, int sides) {
        const float angle = rng.next() * 6.2831853f;
        const float cx = p.x + radius*dx, cz = p.z + radius*dz;
        const float drift = radius * 0.16f;
        const Vector3 apex{cx + (rng.next()-.5f)*drift, p.y + h*top, cz + (rng.next()-.5f)*drift};
        Vector3 rim[8];
        float shades[8];
        for (int j = 0; j < sides; ++j) {
            const float a = angle + j * 6.2831853f/sides;
            const float u = std::cos(a), v = std::sin(a);
            const float length = width * radius * (1 + model.rough * (rng.next()-.5f)*.58f);
            const float drop = (j%2 ? -.082f : .03f) * model.rough;
            rim[j] = {cx + u*length, p.y + h*(base + drop), cz + v*length};
            const float direct = u*sun[0] + v*sun[2];
            shades[j] = std::clamp(light - .16f + .18f*base + .17f*direct
                                   + (rng.next() - .5f)*.11f, .55f, 1.12f);
        }
        for (int j = 0; j < sides; ++j) {
            const int k = (j+1) % sides;
            mesh.tri(model.leaves, rim[j], rim[k], apex,
                     shades[j], shades[k], light + .19f*top);
            ++triangles;
            if (bottom >= 0) {
                mesh.tri(model.leaves, rim[j], rim[k], {cx,p.y+h*bottom,cz},
                         shades[j], shades[k], .55f);
                ++triangles;
            }
        }
    };
    if (round) {
        if (close) {
            // Większa kępa szczytowa i dwie przesunięte odnogi.
            const float angle = rng.next() * 6.2831853f;
            const float u = std::cos(angle)*.52f, v = std::sin(angle)*.52f;
            cluster(.08f, -.06f, .76f, 1.f, .84f, .39f, 6);
            cluster(u, v, .54f, .85f, .72f, .23f, 4);
            cluster(-u, -v, .49f, .74f, .67f, .20f, 4);
        } else {
            cluster(0,0,.54f,1.f,1.f,0.f,5);
        }
    } else if (close) {
        cluster(0,0,.16f,.48f,1.f,-1.f,8);
        cluster(-.05f,.06f,.33f,.65f,.91f,-1.f,7);
        cluster(.05f,-.04f,.51f,.82f,.72f,-1.f,6);
        cluster(0,0,.64f,1.f,.46f,-1.f,5);
    } else {
        cluster(0,0,.04f,.72f,1.f,-1.f,5);
        cluster(0,0,.43f,1.f,.64f,-1.f,4);
    }
    return triangles;
}

// Podstawa drzewa leży na trójkącie horyzontu. Dodatkowy wierzchołek
// w miejscu osadzenia najbliższych pni przyciemnia podłoże pod koroną.
template<class Mesh>
bool grove(Mesh& mesh, const Vertex& a, const Vertex& b, const Vertex& c,
           float area, float distance, uint32_t seed, int& budget, const Content& data) {
    if (distance > 860 || budget < 32 || data.trees.empty()) return false;
    const float woods = (a.column.forest + b.column.forest + c.column.forest) / 3;
    const float spacing = std::max(float(data.spacing), distance * 0.020f);
    const float count = area * (0.046f + 0.94f * woods) / (spacing * spacing);
    Random rng{seed ^ uint32_t(int(a.pos.x + b.pos.x + c.pos.x)) * 0xa2c2a1c5u
                    ^ uint32_t(int(a.pos.z + b.pos.z + c.pos.z)) * 0x85ebca77u};
    const bool close = distance < 330;
    bool shadow = false;
    for (float i = rng.next(); i < count && budget >= 32; ++i) {
        const float u = std::sqrt(rng.next()), v = rng.next();
        // Dodatnie wagi o mianowniku 32 utrzymują pień wewnątrz ściany.
        const float wb = (1 + int(29 * u * (1 - v))) / 32.f;
        const float wc = (1 + int(29 * u * v)) / 32.f;
        const auto interpolate = [=](float x, float y, float z) {
            return x + (wb*(y-x) + wc*(z-x));
        };
        const Vector3 p{interpolate(a.pos.x,b.pos.x,c.pos.x),
                        interpolate(a.pos.y,b.pos.y,c.pos.y),
                        interpolate(a.pos.z,b.pos.z,c.pos.z)};
        int choice = int(rng.next() * data.weights);
        size_t tree = 0;
        while (tree + 1 < data.trees.size() && choice >= data.trees[tree].weight)
            choice -= data.trees[tree++].weight;
        budget -= crown(mesh, rng, data.trees[tree], p, close, data.sun);
        if (close && !shadow) {
            auto split = [&](const Vertex& s, const Vertex& t) {
                mesh.land(s.column.surface, t.column.surface, 7,
                          s.pos, t.pos, p, s.light, t.light, .55f);
            };
            split(a,b);
            split(b,c);
            split(c,a);
            shadow = true;
            budget -= 2;
        }
    }
    return shadow;
}

} // namespace distance

template<class Mesh>
void horizon(Mesh& mesh, const Terrain& terrain, uint32_t seed,
             int x0, int z0, int radius, int extent, const Content& data) {
    if (radius < 1 || extent <= radius) return;
    distance::Surface surface;
    surface.vertices.reserve(96000);
    surface.faces.reserve(192000);
    auto inner = surface.ring(terrain, x0, z0, radius, 1);
    const int seam = 4 * inner.count;
    for (int r = radius; r < extent;) {
        const int step = r < 128 ? 2 : r < 272 ? 4 : r < 656 ? 8 :
                         r < 1016 ? 12 : r < 1400 ? 16 : 24;
        r = std::min(extent, r + step);
        const auto outer = surface.ring(terrain, x0, z0, r, step);
        surface.join(inner, outer);
        inner = outer;
    }
    surface.shade(data.sun, seam, terrain.sea);
    int budget = std::max(0, 315000 - int(surface.faces.size()) - 2*seam);
    for (const auto& face : surface.faces) {
        const auto& a = surface.vertices[face.a];
        const auto& b = surface.vertices[face.b];
        const auto& c = surface.vertices[face.c];
        const int id = b.column.surface == c.column.surface ? b.column.surface : a.column.surface;
        if ((id == 1 || id == 7) && std::min({a.pos.y, b.pos.y, c.pos.y}) > terrain.sea + 1 &&
            distance::grove(mesh, a, b, c, face.area,
                std::max(std::fabs(a.pos.x-x0), std::fabs(a.pos.z-z0)), seed, budget, data))
            continue;
        mesh.land(a.column.surface, b.column.surface, c.column.surface,
                  a.pos, b.pos, c.pos, a.light, b.light, c.light);
    }

    // Po stronie gracza powierzchnia jest schodkowa. Każdy odcinek
    // łączymy dokładnie z górną krawędzią przyległego bloku.
    for (int i = 0; i < seam; ++i) {
        const auto& a = surface.vertices[i];
        const auto& b = surface.vertices[(i+1) % seam];
        if (a.pos.y == b.pos.y) continue;
        const auto& block = i < seam / 2 ? a : b;
        const auto& next = i < seam / 2 ? b : a;
        const Vector3 edge{next.pos.x,block.pos.y,next.pos.z};
        mesh.land(a.column.surface, b.column.surface, block.column.surface,
                  a.pos, b.pos, edge, .82f, .82f, .61f);
    }
    const float y = terrain.sea + 0.87f;
    auto water = [&](int xa, int za, int xb, int zb) {
        for (int x = xa; x < xb; x += 128) {
            for (int z = za; z < zb; z += 128) {
                const float left = float(x0 + x), right = float(x0 + std::min(x+128, xb));
                const float nearZ = float(z0 + z), farZ = float(z0 + std::min(z+128, zb));
                const Vector3 a{left,y,nearZ}, b{right,y,nearZ}, c{right,y,farZ}, d{left,y,farZ};
                mesh.tri(8, a,b,c, 1,1,1);
                mesh.tri(8, a,c,d, 1,1,1);
            }
        }
    };
    water(-extent,-extent,extent,-radius);
    water(-extent,radius,extent,extent);
    water(-extent,-radius,-radius,radius);
    water(radius,-radius,extent,radius);
}

} // namespace roots
