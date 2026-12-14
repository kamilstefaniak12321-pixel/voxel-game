#pragma once

#include <cmath>
#include <cstdint>

namespace roots {

struct Column {
    int height;  // Y najwyższego pełnego bloku, bez wody i roślin
    int surface;
    float forest;
    float moisture;
};

struct Terrain {
    int sea = 64;

    // Kolejność pól definiuje adapter wczytujący terrain.json.
    void configure(const float* params) {
        sea = static_cast<int>(limit(params[0], 16, 180));
        continentScale = limit(params[1], 300, 60000);
        rangeScale = limit(params[2], 300, 60000);
        ridgeScale = limit(params[3], 100, 16000);
        peakHeight = limit(params[4], 0, 460);
        valleyScale = limit(params[5], 150, 20000);
        riverWidth = limit(params[6], 1, valleyScale * 0.18f);
        forestScale = limit(params[7], 32, 8000);
        treeLine = limit(params[8], 1, 512);
        snowLine = limit(params[9], 1, 512);
    }

    void seed(uint32_t s) { world = s; }

    Column sample(int x, int z) const {
        const float u = 0.8f * x - 0.6f * z;
        const float v = 0.6f * x + 0.8f * z;
        const float detail = noise(x, z, 42, 1);
        const float grit = noise(x, z, 13, 2);
        const float hills = noise(x, z, 208, 3);

        // Dwie skale zakrzywienia. Duża prowadzi pasmo i doliny, mała
        // rozbija linię brzegową oraz nadaje żlebom nierówne krawędzie.
        const float a = u + 108 * noise(u, v, 720, 4) + 18 * hills;
        const float b = v + 108 * noise(u, v, 720, 5) + 18 * noise(u, v, 165, 6);
        const float land = noise(a, b, continentScale, 7);
        const float coast = ramp(-0.63f, -0.18f, land);
        const float range = noise(a, b, rangeScale, 8);
        const float fault = noise(a, b, valleyScale, 9);
        const float width = riverWidth / valleyScale;
        const float shore = std::fabs(fault + 0.008f * detail) - 1.5f * width;
        const float bank = ramp(-width, 0.09f, shore);
        const float plain = 8 + 5 * hills + 1.8f * detail + 0.55f * grit;
        float rise = -44 * (1 - coast) + coast * (plain * bank - 6 * (1 - bank));

        // Woda żłobi szerokie U. Nawet w środku pasma dno nie przecina
        // gór pionową ścianą. Na wybrzeżu powstają fiordy.
        const float mass = coast * ramp(-0.28f, 0.43f, range);
        const float alpine = mass * ramp(0.055f, 0.70f, shore);
        rise += 23 * mass * ramp(0, 0.42f, shore);
        float exposure = 0;
        if (alpine > 0) {
            const float p = a + 5 * detail;
            const float q = b + 3 * grit;
            const float crest = ridge(p, q * 0.62f, ridgeScale, 10);
            const float spur = ridge(q, p, ridgeScale * 0.42f, 11);
            const float crag = ridge(p, q, ridgeScale * 0.16f, 12);
            const float ledge = ridge(q, p, ridgeScale * 0.065f, 13);
            const float relief = 0.11f + 0.53f * crest + 0.22f * spur
                               + 0.10f * crag + 0.04f * ledge;
            rise += alpine * peakHeight * relief;
            exposure = alpine * (spur - crag + 0.6f * (ledge - 0.5f));
        }

        const int h = static_cast<int>(limit(sea + rise + 0.5f, 2, 495));
        const float wet = limit(0.5f + 0.45f * noise(a, b, 1450, 14)
                              + 0.25f * (1 - bank) + 0.09f * hills, 0, 1);
        const float elevation = rise + 12 * detail + 8 * grit - 16 * hills;
        int surface = 1;
        float woods = 0;
        if (h <= sea + 1 + detail) {
            surface = hills + 0.4f * detail > 0.05f ? 4 : 6;
        } else if (elevation > snowLine + 48 * exposure) {
            surface = 5;
        } else if (elevation > treeLine + 25 - 25 * exposure) {
            surface = 3;
        } else {
            const float climate = noise(a, b, forestScale, 15);
            woods = ramp(-0.36f, 0.48f, climate + wet - 0.5f + 0.32f * detail)
                  * (1 - ramp(treeLine * 0.68f, treeLine, elevation));
            if (wet + 0.12f * detail > 0.74f && woods > 0.4f) surface = 7;
            else if (wet + 0.18f * grit < 0.18f) surface = 2;
        }
        return {h, surface, woods, wet};
    }

private:
    uint32_t world = 579772069u;  // seedToNumber("lepidolit")
    float continentScale = 3700, rangeScale = 2700, ridgeScale = 840;
    float peakHeight = 365, valleyScale = 1360, riverWidth = 42;
    float forestScale = 690, treeLine = 101, snowLine = 175;

    static float limit(float n, float lo, float hi) {
        return n > lo ? (n < hi ? n : hi) : lo;
    }

    static float ramp(float lo, float hi, float n) {
        const float t = limit((n - lo) / (hi - lo), 0, 1);
        return t * t * (3 - 2 * t);
    }

    // Szum gradientowy na siatce trójkątnej. Współrzędne całkowite
    // haszujemy bez tablicy permutacji i bez okresu o długości 256 pól.
    static float corner(float x, float z, uint32_t key) {
        const float t = 0.5f - x * x - z * z;
        if (t <= 0) return 0;
        key ^= key >> 16;
        key *= 0x7feb352du;
        key ^= key >> 15;
        key *= 0x846ca68bu;
        const float gx = key & 0x80000000u ? -x : x;
        const float gz = key & 0x40000000u ? -z : z;
        const float g = key & 0x20000000u ? (gx + gz) * 0.70710678f
                                         : (key & 0x10000000u ? gx : gz);
        const float t2 = t * t;
        return t2 * t2 * g;
    }

    float noise(float x, float z, float scale, uint32_t layer) const {
        constexpr float skew = 0.3660254f, unskew = 0.21132487f;
        constexpr uint32_t dx = 0x9e3779b1u, dz = 0x85ebca77u;
        x = x / scale + 1.325f * layer;
        z = z / scale - 0.737f * layer;
        const float s = (x + z) * skew;
        const int i = static_cast<int>(std::floor(x + s));
        const int j = static_cast<int>(std::floor(z + s));
        const float t = (i + j) * unskew;
        x = x - i + t;
        z = z - j + t;
        const bool right = x > z;
        const uint32_t key = i * dx + j * dz + (world ^ (layer * 0xc2b2ae3du));
        return 95 * (corner(x, z, key)
                   + corner(x - right + unskew, z - !right + unskew, key + (right ? dx : dz))
                   + corner(x - 1 + 2 * unskew, z - 1 + 2 * unskew, key + dx + dz));
    }

    float ridge(float x, float z, float scale, uint32_t layer) const {
        const float r = 1 - std::fabs(noise(x, z, scale, layer));
        return r * r;
    }
};

} // namespace roots
