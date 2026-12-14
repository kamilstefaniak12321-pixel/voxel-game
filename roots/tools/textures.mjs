// node roots/tools/textures.mjs [--check]   (Node >= 22.15)
// Oryginalne materiały bazowe. Generator nie dotyka tekstur dodanych przez gracza.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync, inflateSync } from 'node:zlib';
import assert from 'node:assert/strict';

const N = 64;
const out = new URL('../textures/', import.meta.url);
const check = process.argv.includes('--check');
if (!check) mkdirSync(out, { recursive: true });

function chunk(name, data) {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length);
    b.write(name, 4);
    data.copy(b, 8);
    b.writeUInt32BE(crc32(b.subarray(4, -4)), b.length - 4);
    return b;
}

function save(name, tile) {
    const stride = 4 * N;
    const raw = Buffer.alloc((stride + 1) * N);
    for (let y = 0; y < N; y++) tile.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
    const header = Buffer.concat([
        Buffer.from('89504e470d0a1a0a', 'hex'),
        chunk('IHDR', Buffer.from([0, 0, 0, N, 0, 0, 0, N, 8, 6, 0, 0, 0]))
    ]);
    const file = new URL(name + '.png', out);
    if (check) {
        // Porównuj piksele, bo różne wersje zlib mogą kodować je inaczej.
        const png = readFileSync(file);
        assert(png.subarray(0, header.length).equals(header), name);
        const end = header.length + 8 + png.readUInt32BE(header.length);
        const data = png.subarray(header.length + 8, end);
        assert(inflateSync(data).equals(raw), name);
        assert(png.subarray(header.length).equals(Buffer.concat([chunk('IDAT', data), chunk('IEND', Buffer.alloc(0))])), name);
    } else {
        writeFileSync(file, Buffer.concat([header, chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
    }
}

const clamp = t => Math.max(0, Math.min(1, t));
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], clamp(t)));
const shade = ([r, g, b], v) => [r + v, g + v * 0.94, b + v * 0.78];
const smooth = t => t * t * (3 - 2 * t);
const mod = (x, m) => ((x % m) + m) % m;
function hash(x, y, seed) {
    let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77) ^ Math.imul(seed, 0xc2b2ae3d);
    h = Math.imul(h ^ h >>> 16, 0x7feb352d);
    h = Math.imul(h ^ h >>> 15, 0x846ca68b);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
}
function random(seed) {
    let i = 0;
    return () => hash(i++, seed, 5);
}

// Szum okresowy o niezależnej skali w każdej osi. Także stemple przechodzą
// przez krawędzie kafla. Wyjątkiem są pojedyncze sylwetki na przezroczystym tle.
function noise(x, y, seed, nx, ny = nx) {
    x *= nx / N;
    y *= ny / N;
    const i = Math.floor(x), j = Math.floor(y);
    const value = (a, b) => hash(mod(a, nx), mod(b, ny), seed) * 2 - 1;
    const u = smooth(x - i);
    return lerp(lerp(value(i, j), value(i + 1, j), u),
        lerp(value(i, j + 1), value(i + 1, j + 1), u), smooth(y - j));
}
function pixel(tile, x, y, rgb, wrap = true) {
    x = Math.round(x);
    y = Math.round(y);
    if (!wrap && (x < 0 || y < 0 || x >= N || y >= N)) return;
    const i = (mod(x, N) + N * mod(y, N)) * 4;
    for (let k = 0; k < 3; k++) tile[i + k] = Math.round(255 * clamp(rgb[k] / 255));
    tile[i + 3] = 255;
}
function field(paint) {
    const tile = Buffer.alloc(N * N * 4);
    if (paint) {
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) pixel(tile, x, y, paint(x, y));
    }
    return tile;
}
function line(tile, x, y, dx, dy, a, b = a, wrap = true) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 1.5));
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        pixel(tile, x + t * dx, y + t * dy, mix(a, b, t), wrap);
    }
}

// Rumosz granitowy. Dwie najbliższe komórki dają wzór szczelin,
// zmienny rozkład ścian i drobny refleks na górnej krawędzi okruchu.
function stone(x, y, cells, seed) {
    x *= cells / N;
    y *= cells / N;
    let d1 = Infinity, d2 = Infinity, grain, edge;
    for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++) {
        for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++) {
            const r = n => hash(mod(i, cells), mod(j, cells), seed + n);
            const dx = x - i - 0.08 - 0.84 * r(0), dy = y - j - 0.08 - 0.84 * r(1);
            const d = dx * dx + dy * dy;
            if (d < d1) {
                d2 = d1;
                d1 = d;
                grain = r(2);
                edge = -dx * 0.6 - dy;
            } else if (d < d2) d2 = d;
        }
    }
    return { gap: d2 - d1, grain, edge };
}
function granite(x, y) {
    const warp = noise(x, y, 6, 6) * 3.3 + noise(x, y, 4, 17) * 0.9;
    const { gap, grain, edge } = stone(x + warp, y + warp * 1.5, 4, 7);
    const seam = clamp(1 - gap * 23);
    const relief = (grain - 0.5) * 24 - seam * 27 + edge * 19 * clamp(1 - gap * 7);
    const stratum = noise(x, y + warp - x * 0.25, 45, 4, 12);
    const speckle = noise(x, y, 40, 64);
    const base = mix([117, 122, 129], [156, 147, 131], 0.5 + stratum * 0.7);
    return shade(base, relief + 11 * noise(x, y, 8, 23) + 17 * speckle ** 3 + stratum * 10);
}
function gravel(x, y) {
    const { gap, grain, edge } = stone(x, y, 14, 14);
    const stoneColor = mix([118, 120, 124], [184, 164, 135], grain);
    const shadow = clamp(1 - gap * 7) * 36;
    return shade(stoneColor, 42 * edge - shadow + noise(x, y, 11, 64) * 11);
}
function dirt(x, y) {
    const n = noise(x, y, 1, 7, 9);
    const { gap, grain, edge } = stone(x, y, 20, 6);
    const clay = mix([88, 65, 50], [143, 101, 69], grain);
    const grit = noise(x, y, 3, 64) * 17 + noise(x, y, 1, 22) * 11;
    const soil = shade(clay, edge * 14 + n * 16 + grit - 15 * clamp(1 - gap * 8));
    return mix(soil, gravel(x, y), clamp(noise(x, y, 9, 15) * 3.5 - 2) * 0.8);
}
function grass() {
    const rng = random(9);
    const color = (x, y) => mix([80, 111, 58], [170, 179, 84],
        0.48 + 0.4 * noise(x, y, 9, 6) + 0.33 * noise(x, y, 12, 14));
    const turf = field((x, y) => shade(color(x, y), noise(x, y, 7, 64) * 23 - 5));
    for (let i = 0; i < 1450; i++) {
        const x = rng() * N, y = rng() * N;
        const angle = 3.6 * noise(x, y, 5, 5) + rng() * 4;
        const c = shade(color(x, y), rng() * 49 - 25);
        line(turf, x, y, Math.cos(angle) * 3, Math.sin(angle) * 3, shade(c, -14), shade(c, 21));
    }
    return turf;
}
const turf = grass();
save('air', field());
save('grass', turf);
save('grassSide', field((x, y) => {
    const depth = 11 + 5 * noise(x, 0, 32, 6) + 3 * noise(x, 0, 31, 25) + 5 * hash(x, 1, 7) ** 4;
    const i = (x + y * N) * 4;
    const grassColor = Array.from(turf.subarray(i, i + 3));
    return y <= depth ? shade(grassColor, -35 * (y / depth) ** 2) : shade(dirt(x, y), -24 * clamp(1 - (y - depth) / 6));
}));
save('dirt', field(dirt));
save('rock', field(granite));
save('gravel', field(gravel));
save('sand', field((x, y) => {
    const drift = noise(x, y + noise(x, y, 2, 4) * 3, 3, 3, 11);
    const grain = noise(x, y, 6, 64);
    return shade([212, 189, 147], drift * 10 + grain * 14 - 24 * Math.max(0, -grain) ** 15);
}));
save('snow', field((x, y) => {
    const n = noise(x, y, 7, 7) * 0.5 + 0.5;
    return shade(mix([216, 229, 244], [248, 249, 246], n), noise(x, y, 3, 64) * 5 + noise(x, y, 6, 20) * 5);
}));
save('moss', field((x, y) => {
    const cushion = noise(x, y, 61, 8) * 0.5 + noise(x, y, 11, 21) * 0.45;
    const moss = mix([53, 78, 40], [146, 155, 67], 0.5 + cushion);
    return mix(shade(moss, 21 * noise(x, y, 9, 64)), granite(x, y), -cushion * 4 - 1.25);
}));
save('water', field((x, y) => {
    const wave = noise(x, y + noise(x, y, 81, 5) * 1.4, 82, 5, 19);
    const light = noise(x, y, 8, 4) * 6 + wave * 13 + 36 * clamp(wave - 0.3) ** 2;
    return shade([57, 142, 145], light);
}));

function spruce(x, y) {
    const u = x + noise(x, y, 72, 5) * 1.6 + noise(x, y, 57, 22) * 0.5;
    const flake = noise(u, y, 37, 13, 4);
    const fissure = noise(u, y, 17, 26, 6);
    const grain = noise(x, y, 2, 64);
    const bark = mix([72, 54, 46], [140, 108, 81], 0.5 + flake * 0.7);
    return shade(bark, grain * 15 + fissure * 21 - 20 * clamp(-fissure * 4 - 1.3));
}
function birch(x, y) {
    const v = y + noise(x, y, 13, 6) * 0.75;
    const rift = noise(x, v, 90, 8, 28) + 0.18 * noise(x, y, 9, 64);
    const bark = shade([218, 210, 192], noise(x, y, 25, 4, 6) * 24 + rift * 15 + noise(x, y, 80, 64) * 8);
    return mix(bark, [57, 52, 48], clamp(-rift * 6 - 3.35));
}
function endGrain(x, y, wood, bark) {
    const dx = x - 31.5, dy = y - 31.5;
    const r = Math.hypot(dx - 1, dy + 3) + noise(x, y, 43, 4) * 1.25;
    const rings = Math.cos(1.86 * r + 0.33 * Math.sin(3 * r));
    const heart = shade(wood, rings * 13 + 0.8 * r - 15 + noise(x, y, 71, 64) * 9);
    const edge = Math.max(Math.abs(dx), Math.abs(dy)) + 1.5 * noise(x, y, 64, 6);
    return mix(heart, bark(x, y), edge - 27);
}
save('spruceLog', field(spruce));
save('birchLog', field(birch));
save('spruceEnd', field((x, y) => endGrain(x, y, [190, 149, 98], spruce)));
save('birchEnd', field((x, y) => endGrain(x, y, [219, 188, 135], birch)));
save('planks', field((x, y) => {
    // Cztery pasy z przesuniętymi łączeniami jak w atlasie Various Roots.
    const row = y >> 4, v = y % 16;
    const u = (x + [23, 55, 10, 42][row]) % N;
    const fiber = noise(x, y + noise(x, y, 6, 4) * 1.8, 17, 3, 32);
    const grain = fiber * 14 + noise(x, y, 65, 64) * 7 + noise(x, y, 51, 6, 16) * 7;
    const bevel = v === 15 || u === 0 ? -47 : v === 0 || u === 1 ? 18 : v === 14 ? -10 : 0;
    return shade([193, 149, 98], [0, -6, 8, 0][row] + grain + bevel);
}));
save('stoneBricks', field((x, y) => {
    const row = y >> 4, v = y % 16;
    const u = (x + row * 16) % N;
    const dx = Math.min(u % 32, 31 - u % 32), dy = Math.min(v, 15 - v);
    const relief = Math.min(dx, dy) + 0.8 * noise(x, y, 8, 23);
    if (relief < 0.3 || dx + dy < 2) return shade([85, 81, 75], noise(x, y, 81, 64) * 13);
    const bevel = relief < 1.65 ? (v <= 1 || u % 32 <= 1 ? 20 : -19) : 0;
    const tint = hash(u >> 5, row, 12) * 34;
    return shade(granite(x, y), bevel + tint - 7);
}));

function needles() {
    const rng = random(31), tile = field();
    for (let i = 0; i < 61; i++) {
        const x = rng() * N, y = rng() * N;
        const side = rng() < 0.5 ? -1 : 1;
        const dx = side * (7 + rng() * 9), dy = rng() * 14 - 3;
        const c = mix([27, 55, 48], [56, 95, 68], i / 60);
        line(tile, x, y, dx, dy, [66, 54, 39], c);
        for (let j = 0; j < 19; j++) {
            const t = j / 19;
            const length = 2 + rng() * 5 * (1 - 0.7 * t);
            const tip = shade(c, 9 + rng() * 25);
            line(tile, x + dx * t, y + dy * t, length * side, length * (j % 2 ? 1 : -0.8), shade(c, -12), tip);
        }
    }
    return tile;
}
function leaves() {
    const rng = random(99), tile = field();
    for (let i = 0; i < 200; i++) {
        const x = rng() * N, y = rng() * N;
        const angle = rng() * Math.PI * 2, length = 6 + rng() * 4;
        const dx = Math.cos(angle), dy = Math.sin(angle);
        const c = mix([49, 80, 43], [143, 171, 71], i / 200 * 0.7 + rng() * 0.3);
        for (let j = 0; j <= length; j++) {
            const r = 2.7 * Math.sin(Math.PI * (j / length) ** 0.7);
            const u = x + j * dx, v = y + j * dy;
            line(tile, u, v, -r * dy, r * dx, shade(c, 15), shade(c, -19));
            line(tile, u, v, r * dy, -r * dx, shade(c, 26), shade(c, 3));
        }
    }
    return tile;
}
save('spruceNeedles', needles());
save('birchLeaves', leaves());

// Zakorzenione źdźbła i liście. Kolor przechodzi od ocienionej nasady
// do jaśniejszego wierzchołka. Łodyg nie zawijamy na przeciwną stronę.
function blades(tile, rng, count, height, spread, reed = false) {
    for (let i = 0; i < count; i++) {
        const base = (rng() - 0.5) * spread;
        const lean = 0.42 * base + (rng() - 0.5) * 21;
        const h = height * (0.25 + 0.75 * rng()) * (1 - 0.5 * Math.abs(lean) / 22);
        const width = 0.8 + rng() * (reed ? 2 : 1);
        const start = mix([42, 64, 34], [83, 106, 44], rng());
        const tip = mix([99, 145, 62], [210, 192, 93], rng());
        for (let j = 0; j <= h; j++) {
            const t = j / h;
            const x = 31 + base + lean * t * t;
            const c = mix(start, tip, t ** 0.64);
            line(tile, x, 63 - j, (1 - t) * width, 0, c, shade(c, -14), false);
        }
    }
}
function meadow() {
    const tile = field(), rng = random(7);
    for (const [x, y, lean] of [[11, 18, -5], [26, 13, -2], [40, 10, 4], [47, 21, 6]]) {
        line(tile, x - lean, 63, lean, y - 63, [62, 86, 36], [170, 164, 71], false);
        for (let j = 0; j < 11; j++) {
            const t = j / 11;
            line(tile, x + lean * t, y - j, (j % 2 ? 1 : -1) * (1 - t) * 2, -2,
                [146, 144, 69], [227, 206, 132], false);
        }
    }
    blades(tile, rng, 65, 53, 38);
    return tile;
}
function wildflowers() {
    const tile = field(), rng = random(100);
    blades(tile, rng, 35, 29, 35);
    for (const [x, y, r] of [[11, 23, 5], [37, 10, 6], [54, 29, 5], [25, 32, 6], [40, 39, 5]]) {
        const dx = (x - 32) * 0.55;
        line(tile, x - dx, 63, dx, y - 63, [63, 90, 43], [141, 156, 61], false);
        for (let i = 0; i < 6; i++) {
            const t = 0.22 + rng() * 0.69;
            const dir = i % 2 ? 1 : -1;
            const u = x - dx * t, v = lerp(y, 63, t);
            for (let j = 0; j < 3; j++) {
                line(tile, u, v, dir * (8 - j), -4 - j, [55, 85, 32], [115, 145, 45], false);
            }
        }
        for (let j = 0; j < 9; j++) {
            const angle = j * Math.PI * 2 / 9;
            const l = r + rng() * 1.6;
            const u = l * Math.cos(angle), v = l * 0.74 * Math.sin(angle);
            const petals = shade([246, 245, 231], Math.min(7, -v * 5));
            line(tile, x, y, u, v, [180, 161, 133], petals, false);
            line(tile, x, y + 1, u, v, [203, 186, 151], petals, false);
        }
        for (let j = -1; j <= 1; j++) {
            const width = j ? 1 : 2;
            line(tile, x - width, y + j, width * 2, 0, shade([237, 167, 33], -j * 33), undefined, false);
        }
    }
    blades(tile, rng, 22, 23, 37);
    return tile;
}
function fern() {
    const tile = field(), rng = random(20);
    for (const [dx, dy] of [[-16, 45], [26, 35], [6, 59], [-29, 29], [16, 44], [-8, 39], [28, 19], [-20, 17]]) {
        const green = mix([45, 90, 45], [104, 143, 54], rng());
        const angle = Math.atan2(-dy, dx);
        for (let i = 0; i <= dy; i++) {
            const t = i / dy, x = 32 + dx * t ** 1.55, y = 63 - i;
            const c = shade(green, 47 * t - 20);
            pixel(tile, x, y, shade(c, 33), false);
            if (i % 3 || t < 0.23) continue;
            for (const side of [-1, 1]) {
                const a = angle + side * 0.91;
                const length = Math.sin(t * Math.PI) * (7 + rng() * 3);
                for (let k = 0; k < 2; k++) {
                    line(tile, x, y - k, length * Math.cos(a), length * Math.sin(a),
                        shade(c, -15 * k), shade(c, 22 - k * 12), false);
                }
            }
        }
    }
    return tile;
}
function reeds() {
    const tile = field(), rng = random(10);
    blades(tile, rng, 19, 62, 33, true);
    for (const [x, y] of [[15, 14], [27, 24], [37, 16], [49, 26]]) {
        line(tile, 32 + (x - 32) * 0.69, 63, (x - 32) * 0.31, y - 63, [77, 99, 46], [160, 162, 68], false);
        line(tile, x, y, 0, -13, [119, 89, 46], [205, 179, 108], false);
        for (let j = 0; j < 10; j++) {
            const w = j === 0 || j === 9 ? 1 : 2;
            line(tile, x - w, y - j, 2 * w, 0, shade([149, 95, 55], rng() * 20), [69, 45, 32], false);
        }
    }
    blades(tile, rng, 21, 49, 37, true);
    return tile;
}
save('meadow', meadow());
save('wildflowers', wildflowers());
save('fern', fern());
save('reeds', reeds());
