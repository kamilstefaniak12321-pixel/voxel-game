import { PATTERN_NAMES } from './SurfacePatterns.js';

// Materiały powstają raz przy układaniu atlasu. Wszystkie próbki są
// okresowe w obu osiach. Ziarno zależy od rysunku, nigdy od czasu gry.
function hash(x, y, seed) {
    let n = Math.imul(x, 0x7feb352d) ^ Math.imul(y, 0x846ca68b) ^ Math.imul(seed, 0x165667b1);
    n = Math.imul(n ^ n >>> 16, 0x27d4eb2d);
    return ((n ^ n >>> 15) >>> 0) / 4294967296;
}

const mix = (a, b, t) => a + (b - a) * t;
const fade = t => t * t * (3 - 2 * t);
const mod = (a, n) => ((a % n) + n) % n;

function field(x, y, seed, cols, rows = cols) {
    x *= cols / 16;
    y *= rows / 16;
    const i = Math.floor(x), j = Math.floor(y);
    const at = (u, v) => hash(mod(u, cols), mod(v, rows), seed);
    const u = fade(x - i);
    return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), fade(y - j)) - .5;
}

// Jaśniejsze płaszczyzny są odrobinę cieplejsze. Barwy zaokrąglamy
// do stopni, żeby rysunek pozostał czytelny na siatce 16 × 16.
function shade(base, light) {
    const t = Math.round(light / 4) * 4;
    const byte = v => Math.min(255, Math.max(0, Math.round(v)));
    return byte((base >> 16) + t * 1.08) << 16 |
        byte((base >> 8 & 255) + t) << 8 | byte((base & 255) + t * .83);
}

function tile(sample) {
    const rgba = new Uint8ClampedArray(1024);
    for (let y = 0, i = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const color = sample(x, y);
        rgba[i++] = color >> 16;
        rgba[i++] = color >> 8 & 255;
        rgba[i++] = color & 255;
        rgba[i++] = 255;
    }
    return rgba;
}

const soil = {
    dirt: 0x845431, humus: 0x483326, coarse_dirt: 0x805939, mud: 0x58463a,
    tilled_dirt: 0x71472a, tilled_humus: 0x433322, tilled_compost: 0x503825, tilled_coarse: 0x765034
};

function earth(kind, x, y, s) {
    const r = hash(x, y, s), fleck = hash(x, y, s + 1);
    const clods = field(x, y, s, 5, 6);
    let value = clods * 43 + (r - .5) * 14;
    if (kind.startsWith('tilled_')) {
        const furrow = mod(y + Math.round(field(x, 1, s, 3) * 1.4), 4);
        value += [-23, 5, 14, 3][furrow];
    }
    if (kind === 'mud') {
        return shade(soil.mud, value * .6 + (field(x, y, s + 19, 3, 5) > .25 ? (r > .7 ? 27 : 8) : 0));
    }
    const coarse = kind.includes('coarse');
    if (fleck < (coarse ? .14 : .035)) return shade(coarse ? 0x928171 : 0xa5815d, value);
    return shade(soil[kind], value);
}

function groundCover(kind, x, y, s) {
    const moss = kind.startsWith('moss'), forest = kind.startsWith('forest');
    const side = kind.endsWith('_side');
    const edge = (moss ? 6 : forest ? 3 : 4) + Math.round(field(x, 0, s, 6) * 5 + hash(x, 5, s) * 1.6);
    const r = hash(x, y, s);
    if (side && y >= edge) {
        const under = earth('dirt', x, y, s);
        if (y === edge) return shade(under, -24);
        if (y - edge <= 3 && hash(x, 0, s + 17) < .14) return shade(0xb2894f, r * 25);
        return under;
    }
    const light = side ? (y === 0 ? 8 : -3 * y) : 0;
    const tuft = field(x, y, s, 5, 5) * 37 + field(x, y, s + 5, 3) * 15;
    if (forest) {
        // Igły w parach, kawałki liści, próchnica pomiędzy nimi.
        if (r > .91 || hash((x + 15) % 16, (y + 1) % 16, s) > .91) {
            return shade(r > .91 ? 0xad7736 : 0x996135, tuft + light);
        }
        return shade(tuft > 7 ? 0x797532 : 0x67452b, tuft + light + 18 * (r - .5));
    }
    const blade = hash(x, (y + 1) % 16, s);
    const base = moss ? 0x65893b : 0x74af39;
    return shade(base, light + tuft + (r > .86 ? -14 : blade > .86 ? 14 : 9 * (r - .5)));
}

// Całe, nieregularne kamyki z jaśniejszymi krawędziami od lewej.
function gravel(x, y, s) {
    const i = Math.floor(x / 4), j = Math.floor(y / 4);
    let near = Infinity, next = Infinity, stone, side;
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
        const u = mod(a, 4), v = mod(b, 4);
        const dx = x - a * 4 - .6 - 2.8 * hash(u, v, s);
        const dy = y - b * 4 - .6 - 2.8 * hash(u, v, s + 3);
        const d = dx * dx + dy * dy;
        if (d < near) {
            next = near; near = d; side = dx + dy;
            stone = [0x72685d, 0x817462, 0x978575, 0x757378, 0x655f59][Math.floor(hash(u, v, s + 7) * 5)];
        } else next = Math.min(next, d);
    }
    return next - near < 2.2 ? 0x524c45 : shade(stone, -side * 7 + hash(x, y, s) * 7);
}

const rocks = {
    stone: 0x91857a, granite: 0xa88a82, limestone: 0xcac1aa, slate_top: 0x616877,
    slate_side: 0x555e6d, basalt_top: 0x4c494c, basalt_side: 0x403f45,
    sandstone_side: 0xc59668, sandstone_top: 0xd3ae79, lepidolite: 0x9480b5, meteorite: 0x463535
};

function rock(name, x, y, s) {
    const r = hash(x, y, s), base = rocks[name];
    const bed = field(x, y, s + 7, 3);
    const breakup = field(x, y, s + 19, 7);
    const rough = 30 * bed + 21 * breakup + (r - .5) * 12;
    if (name === 'granite') {
        const crystal = field(x, y, s, 9);
        return shade(crystal > .22 ? 0xd3baab : crystal < -.24 ? 0x675860 : base, rough);
    }
    if (name === 'lepidolite' || name === 'meteorite') {
        const mica = name === 'lepidolite';
        const facets = field(x, y, s, 6) + .4 * breakup;
        if (facets < (mica ? -.14 : -.24)) {
            const glint = field(x - 1, y - 1, s, 6) > -.11;
            return shade(mica ? (glint ? 0xeee2ff : 0xbba0de) : (glint ? 0xffb05c : 0xba5624), rough);
        }
        return shade(base, rough + facets * -49);
    }
    if (name === 'basalt_side') {
        const split = field(x + bed, y, s, 6, 2);
        return shade(base, rough * .45 + (split < -.24 ? -15 : 23 * split));
    }
    if (name.endsWith('_side')) {
        const layer = field(x, y + bed * 1.6, s + 2, 2, 10);
        return shade(base, rough * .48 + layer * 43 + (layer < -.26 ? -9 : 0));
    }
    const crack = Math.abs(bed + .28 * breakup);
    const inner = bed > 0 ? 5 : -5;
    const ridge = crack < .034 && breakup < .08 ? -17 : crack < .08 && bed > 0 ? 10 : 0;
    return shade(base, rough * .68 + inner + ridge);
}

const mortar = {
    clay_bricks: [0xad805a, 0x72583e], red_clay_bricks: [0xb96042, 0x773f32],
    white_clay_bricks: [0xdbcab2, 0x988675]
};
const fines = {
    sand: 0xe2cb93, snow: 0xecf3fb, clay: 0xa38266, red_clay: 0xad5637, white_clay: 0xd4c9b9,
    lime_plaster: 0xdedacc, ochre_plaster: 0xc99253, terracotta: 0xbc6844, polished_stone: 0x948d85
};

function surface(name, variant) {
    let s = 613 + variant * 47;
    for (const letter of name) s = (Math.imul(s, 31) + letter.charCodeAt(0)) | 0;
    return tile((x, y) => {
        if (soil[name]) return earth(name, x, y, s);
        if (rocks[name]) return rock(name, x, y, s);
        if (name === 'gravel') return gravel(x, y, s);
        const r = hash(x, y, s);
        if (mortar[name]) {
            const row = y >> 2, u = (x + (row & 1) * 4) % 16, v = y % 4;
            const c = mortar[name], heat = hash(u >> 3, row, s) * 23 - 11;
            const chip = v === 2 && u % 8 === 6 && r < .23;
            if (v === 3 || u % 8 === 7 || chip) return shade(c[1], r * 12);
            return shade(c[0], heat + (r - .5) * 16 + (v === 0 ? 9 : v === 2 ? -7 : 0));
        }
        if (fines[name]) {
            const clay = name.includes('clay') || name === 'terracotta';
            const a = field(x, y, s, 3, clay ? 6 : 3);
            const b = field(x, y, s + 1, 7);
            const sand = name === 'sand';
            const light = 24 * a + 12 * b + (r - .5) * 8 + (sand && r < .05 ? -13 : 0);
            if (name === 'polished_stone') {
                const edge = Math.min(x, y, 15 - x, 15 - y);
                return shade(fines[name], edge ? light + (Math.abs(a + .1 * b) < .035 ? 11 : 0)
                    : x === 0 || y === 0 ? 12 : -22);
            }
            return shade(fines[name], light * (name === 'snow' ? .64 : 1));
        }
        if (name === 'bedding_straw') {
            const stalk = field(x + (y >> 2), y, s, 4, 14);
            return shade(0xc69a4c, 62 * stalk + (r - .5) * 22);
        }
        if (name === 'bedding_linen') {
            return shade(y === 2 || y === 13 ? 0x997552 : 0xd5c39c, 17 * (r - .5) + ((x + y) % 2 ? 6 : -6));
        }
        return groundCover(name, x, y, s);
    });
}

// Mosiężna oprawa, mleczne szkło i szlif wokół rombu.
const glass = {
    lamp: [0xe89c43, 0xffdf8d], lamp_red: [0xd85343, 0xff9682],
    lamp_green: [0x52ae71, 0x9de886], lamp_blue: [0x4786c9, 0x8ddafd],
    lamp_purple: [0x9554bf, 0xe1a7ff]
};
function lantern([rim, center]) {
    return tile((x, y) => {
        const a = Math.min(x, 15 - x), b = Math.min(y, 15 - y);
        const light = x + y < 15 ? 12 : -10;
        if (a === 0 || b === 0) return shade(0x513625, light);
        if (a === 2 && b === 2) return 0xffda88;
        if (a + b <= 5 || a === 1 || b === 1) return shade(0x9a6636, light * 2);
        const d = a + b;
        if (d === 8) return shade(rim, light);
        if (d === 9 && x + y < 15) return 0xffedc4;
        if (d >= 13) return 0xfff8d7;
        return shade(d < 8 ? rim : center, light + hash(x, y, 77) * 12);
    });
}

export function drawSurfaceArt(paint) {
    for (const [name, keys] of PATTERN_NAMES) {
        keys.forEach((key, index) => paint(key, surface(name, index)));
    }
    for (const [name, palette] of Object.entries(glass)) paint(name, lantern(palette));
}

// Oryginalne łąki mają przesunięte i obrócone tło z tej samej palety.
// Podmieniamy wyłącznie kolory tła, zachowując piksele każdej rośliny.
export function drawMeadowArt(read, paint, names) {
    const pixels = data => new Uint32Array(data.buffer, data.byteOffset, 256);
    const grass = new Set(pixels(read('grass_top')));
    const backgrounds = [0, 1, 2, 3].map(i => pixels(surface('grass_top', i)));
    for (const [index, name] of names.entries()) {
        const data = read(name);
        const result = pixels(data), bg = backgrounds[index % backgrounds.length];
        for (let i = 0; i < result.length; i++) if (grass.has(result[i])) result[i] = bg[i];
        paint(name, data);
    }
}
