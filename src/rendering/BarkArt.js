import { treeBlocks } from '../blocks/trees.js';
import { BARK_SHEETS, BARK_GRID } from './BarkSheets.js';
import { PINE_BARK_TEXTURES } from './WoodAtlasTextures.js';

// Rysunek powstaje raz na oryginalnym tle gatunku. Przekroje, okorowane
// drewno, deski i przedmioty z kory pozostają osobnymi teksturami.
// Pionowe bruzdy lub poziome przetchlinki, liczba pasm, głębokość reliefu.
const profiles = {
    oak: ['furrows', 3, 21], spruce: ['plates', 4, 19], pine: ['plates', 3, 23],
    beech: ['smooth', 4, 12], linden: ['furrows', 4, 19], birch: ['birch', 5, 23],
    jablon: ['plates', 4, 18], olcha: ['plates', 3, 16], wierzba: ['fibers', 4, 23],
    acacia: ['furrows', 3, 17], bald_cypress: ['fibers', 3, 19], cherry: ['paper', 5, 20],
    maple: ['furrows', 4, 16], mugo: ['plates', 4, 18], olive: ['twist', 3, 20],
    rainbow_eucalyptus: ['peel', 4, 17], sequoia: ['fibers', 4, 24],
    ginkgo: ['furrows', 3, 21], jacaranda: ['plates', 5, 16],
    fir: ['plates', 4, 17], baobab: ['smooth', 3, 15], coconut_palm: ['rings', 3, 21],
    larch: ['plates', 3, 20], mangrove: ['furrows', 4, 14], kapok: ['smooth', 4, 15],
    joshua_tree: ['fibers', 4, 21], aspen: ['aspen', 3, 24], araucaria: ['plates', 3, 19],
    banyan: ['fibers', 3, 15], dragon_tree: ['smooth', 5, 14], cedar: ['furrows', 4, 19],
    bristlecone: ['twist', 3, 23],
    // Inne części tego samego pnia.
    pine_log_upper: ['peel', 3, 21], joshua_tree_log_shaggy: ['fibers', 5, 23],
    aspen_log_base: ['plates', 4, 19], bristlecone_log_dead: ['twist', 4, 18]
};

function random(seed) {
    return n => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return Math.floor(seed * n / 4294967296);
    };
}

// Długie, rozszczepione włókna lub krótsze, nachodzące na siebie łuski.
// Z jednej strony szczeliny widać jasną krawędź, z drugiej półcień.
function ridges(field, rand, style, count) {
    const plates = style === 'plates', fibers = style === 'fibers';
    const drift = style === 'twist' ? (rand(2) ? 1 : -1) : 0;
    for (let band = 0; band < count; band++) {
        const anchor = Math.floor((band + .5) * 15 / count);
        const bend = rand(3) - 1;
        let x = anchor, end = 2 + rand(5);
        for (let y = 1; y < 15; y++) {
            const curve = drift * (y < 8 ? y : 15 - y) * .46;
            const jitter = rand(9) === 0 ? rand(3) - 1 : 0;
            const target = anchor + Math.round(curve) + (y > 3 && y < 12 ? bend : 0) + jitter;
            x = Math.max(1, Math.min(14, x + Math.sign(target - x)));
            const i = y * 16 + x;
            const strength = y === end ? 1 : plates ? 2 : 3;
            field[i] -= strength;
            field[i + 1] += strength - 1;
            if (!plates) field[i - 1] -= 1;
            if (fibers && x < 13) field[i + 2] += y < end ? -1 : 1;
            if (y !== end) continue;

            if (plates) {
                // Poprzeczny uskok kończy płytkę. Krótsze nacięcia dają rysy.
                const length = Math.min(14 - x, 2 + rand(3));
                for (let dx = 1; dx <= length; dx++) {
                    const k = i + dx - (dx === length ? 16 : 0);
                    field[k] -= 2;
                    field[k + 16] += dx === 1 ? 1 : 2;
                }
            } else if (x > 2 && y < 12) {
                field[i + 15] -= 2;
                field[i + 30] -= 2;
                field[i + 31] += 1;
            }
            end += (plates ? 3 : 5) + rand(4);
        }
    }
}

// Cienkie skrawki korka na brzozie i wiśni, płytkie poziome ryski na
// gładkiej korze oraz dłuższe, lekko łukowate ślady liści na palmie.
function strata(field, rand, style, count) {
    for (let band = 0; band < count; band++) {
        const y = Math.floor(2 + (band + rand(3) * .35) * 11 / count);
        const ring = style === 'rings';
        const length = ring ? 14 : 2 + rand(style === 'paper' ? 6 : 4);
        const left = 1 + rand(15 - length);
        const slope = rand(3) - 1;
        for (let j = 0; j < length; j++) {
            const dy = ring ? (j < 3 || j > 10 ? -1 : 0) : (j >= length * .7 ? slope : 0);
            const k = (y + dy) * 16 + left + j;
            const tip = !j || j === length - 1;
            field[k] -= tip ? 1 : 3;
            field[k + 16] += tip ? 0 : 2;
            if (style === 'paper' && !tip && rand(5) === 0) field[k - 16] -= 1;
        }
    }
}

// Krótkie pasma ciepłego światła na wypukłościach. Zmienna długość
// i przesunięcie nie pozwalają im utworzyć regularnego grzebienia.
function grain(field, rand, horizontal) {
    const step = horizontal ? 1 : 16;
    for (let i = 0; i < 17; i++) {
        const length = 2 + rand(5);
        const x = rand(horizontal ? 17 - length : 16);
        const y = rand(horizontal ? 16 : 17 - length);
        const tone = rand(2) ? 1 : -1;
        for (let k = 0; k < length; k++) field[16*y + x + step*k] += tone;
    }
}

// Na białej korze najbardziej rzucają się w oczy ciemne znaki. W źródle
// powtarzają się niemal na tej samej wysokości w każdym wariancie arkusza.
// Zachowaj jasne płaty i dokończ znaki wchodzące z boków. W środku kafelka
// każdy płat korka ma własną szerokość, postrzępiony brzeg i krótką rysę.
function paleBark(pixels, width, offset, colors, rand, birch) {
    const palette = [...colors.keys()].sort((a, b) => a - b);
    const pixel = (x, y) => offset + 4 * (y * width + x);
    function put(x, y, tone) {
        const i = pixel(x, y), c = palette[tone];
        pixels[i] = c >> 16;
        pixels[i+1] = c >> 8 & 255;
        pixels[i+2] = c & 255;
    }

    let edge = false;
    for (let y = 1; y < 15; y++) {
        if (pixels[pixel(0, y)] < 110 || pixels[pixel(15, y)] < 110) edge = true;
        const left = pixels[pixel(0, y)] < 160 ? 1 + rand(3) : 0;
        const right = pixels[pixel(15, y)] < 160 ? 1 + rand(3) : 0;
        for (let x = 1; x < 15; x++) {
            if (x <= left || x >= 15 - right) put(x, y, birch ? 0 : 1);
            else if (pixels[pixel(x, y)] < 160) put(x, y, birch ? (x < 8 ? 6 : 5) : 3);
        }
    }

    const patches = birch ? 1 + rand(2) : edge ? rand(2) : 1;
    for (let n = 0; n < patches; n++) {
        const w = 3 + rand(birch ? 5 : 3), h = 2 + rand(birch ? 3 : 2);
        const left = 2 + rand(13 - w);
        const top = patches === 1 ? 2 + rand(13 - h) : 2 + n * 6 + rand(6 - h);
        const slope = rand(2) ? 1 : -1;
        for (let j = 0; j < h; j++) {
            const x = left + (j > 1 ? slope : 0);
            const start = j === 0 ? 1 : 0, end = w - (j === h - 1 ? 1 : 0);
            for (let i = start; i < end; i++) {
                const lip = i === start || i === end - 1;
                put(x + i, top + j, lip ? (birch ? 2 : 1) : rand(2));
            }
        }
    }

    const strokes = birch ? 3 + rand(4) : 2 + rand(3);
    for (let j = 0; j < strokes; j++) {
        const w = 2 + rand(birch ? 4 : 2), x = 1 + rand(15 - w);
        const y = 1 + Math.floor((j + rand(4) / 4) * 14 / strokes);
        for (let i = 0; i < w; i++) put(x + i, y, birch ? 0 : 2);
    }
}

// Duże łuski mogą być szersze lub wyższe po jednej stronie pnia.
// Przesuń środek układu, wygaszając przesunięcie ku wszystkim czterem
// brzegom. Każdy punkt pobiera jedną oryginalną barwę, bez rozmywania.
const largeScales = new Set([
    'ginkgo', 'araucaria', 'bristlecone', 'cedar', 'acacia', 'cherry',
    'fir', 'kapok', 'dragon_tree', 'coconut_palm'
]);

function varyScales(pixels, width, offset, rand) {
    const dx = rand(7) - 3, dy = rand(7) - 3;
    const stride = 4 * width;
    const source = new Uint8ClampedArray(16 * 16 * 4);
    for (let y = 0; y < 16; y++) {
        const p = offset + y * stride;
        source.set(pixels.subarray(p, p + 64), y * 64);
    }
    for (let y = 1; y < 15; y++) for (let x = 1; x < 15; x++) {
        const weight = Math.min(x, y, 15 - x, 15 - y) / 7;
        const u = x + Math.round(weight * dx), v = y + Math.round(weight * dy);
        const i = (v * 16 + u) * 4, p = offset + y * stride + x * 4;
        pixels[p] = source[i];
        pixels[p + 1] = source[i + 1];
        pixels[p + 2] = source[i + 2];
    }
}

// Dla każdej barwy źródłowej przygotuj krótki szereg tonów.
// Wielobarwny eukaliptus zachowuje wszystkie smugi, a jasne gatunki
// zachowują ciemne znaki na korze. Do 40 odcieni na zwykłych kafelkach.
function palette(source, depth, oak) {
    const colors = new Map();
    for (let p = 0; p < source.length; p += 4) {
        const key = source[p] << 16 | source[p + 1] << 8 | source[p + 2];
        colors.set(key, null);
    }
    const steps = Math.max(1, Math.min(3, Math.floor((40 / colors.size - 1) / 2)));
    for (const key of colors.keys()) {
        const r = key >> 16, g = key >> 8 & 255, b = key & 255;
        const tones = new Uint8ClampedArray(7 * 3);
        for (let i = -3; i <= 3; i++) {
            let shift = Math.round(i * steps / 3) * depth / steps;
            // W dębie ton dna bruzdy wyznaczają także niezmienione szwy.
            if (oak) shift = Math.max(shift, 64 - r, 47 - g, 35 - b);
            // Delikatniejszy rysunek w głębi szczelin i na ciemnych plamach.
            else if (r + g + b < 190) shift *= .6;
            const p = (i + 3) * 3;
            tones[p] = r + shift * 1.09;
            tones[p + 1] = g + shift;
            tones[p + 2] = b + shift * .82;
        }
        colors.set(key, tones);
    }
    return colors;
}

function detail(pixels, width, offset, seed, profile, colors, scales) {
    const rand = random(seed), field = new Int8Array(256);
    const [style, count] = profile;
    const white = style === 'birch' || style === 'aspen';
    const horizontal = white || style === 'paper' || style === 'rings';
    if (white) paleBark(pixels, width, offset, colors, rand, style === 'birch');
    if (scales) varyScales(pixels, width, offset, rand);
    grain(field, rand, horizontal);
    if (horizontal || style === 'smooth') strata(field, rand, white ? 'paper' : style, count);
    else if (style !== 'peel') ridges(field, rand, style, count);
    else {
        // Pionowe płaty odchodzącej kory z krótką jasną krawędzią.
        for (let i = 0; i < count; i++) {
            const left = 1 + rand(13), bottom = 5 + rand(9);
            for (let y = bottom - rand(5) - 1; y <= bottom; y++) {
                const j = y * 16 + left + (y === bottom ? 1 : 0);
                field[j] -= 2;
                field[j + 1] += 2;
            }
        }
    }

    // Zostaw wszystkie cztery krawędzie. To zachowuje styki z arkusza,
    // w tym stałe położenie bruzd dębu w kolumnach 2, 7 i 12.
    for (let y = 1; y < 15; y++) for (let x = 1; x < 15; x++) {
        const shift = field[y * 16 + x];
        if (!shift) continue;
        const p = offset + 4 * (y * width + x);
        const tones = colors.get(pixels[p] << 16 | pixels[p + 1] << 8 | pixels[p + 2]);
        if (!tones) continue;
        const t = 3 * Math.max(0, Math.min(6, shift + 3));
        pixels[p] = tones[t];
        pixels[p + 1] = tones[t + 1];
        pixels[p + 2] = tones[t + 2];
    }
}

export function drawBarkArt(read, paint) {
    const blocks = treeBlocks();
    let pine, upper, original;
    for (const [name, sheet] of Object.entries(BARK_SHEETS)) {
        if (sheet.like) continue; // arkusz okorowanego drewna
        const { textures, tree, id } = blocks[name];
        const side = textures.side ?? textures.all;
        const profile = profiles[name] ?? profiles[tree];
        if (!profile) continue;
        const single = read(side);
        const colors = palette(single, profile[2], sheet.edges === 'furrows');
        const seed = Math.imul(id, 0x9e3779b1);
        const scales = largeScales.has(tree) && !profiles[name];
        if (name === 'pine_log') original = single.slice();
        detail(single, 16, 0, seed, profile, colors, scales);
        if (name === 'pine_log') pine = single;
        if (name === 'pine_log_upper') upper = single;
        paint(side, single);

        const pixels = read(sheet.texture), width = BARK_GRID * 16;
        sheet.tiles.forEach((kind, index) => {
            // Porosty, blizny, sęki i dziuple pasują do drewna pod korą.
            if (kind !== 'zwykla') return;
            const offset = (index % BARK_GRID + width * Math.floor(index / BARK_GRID)) * 16 * 4;
            detail(pixels, width, offset, seed + Math.imul(index + 1, 0x85ebca77), profile, colors, scales);
        });
        paint(sheet.texture, pixels);
    }

    // Zachowaj każdy piksel zacieku i trzy autorskie nakładki sosny.
    const resin = read('pine_log_resin_side');
    for (let i = 0; i < resin.length; i += 4) {
        if (resin[i] === original[i] && resin[i+1] === original[i+1] && resin[i+2] === original[i+2]) {
            resin.set(pine.subarray(i, i + 4), i);
        }
    }
    paint('pine_log_resin_side', resin);
    for (const { name, overlay } of PINE_BARK_TEXTURES) {
        const layer = read(overlay);
        for (let i = 0; i < layer.length; i += 4) {
            if (!layer[i+3]) layer.set(upper.subarray(i, i + 4), i);
        }
        paint(name, layer);
    }
}
