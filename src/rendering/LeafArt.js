import { LEAF_TYPES } from './LeafPatterns.js';

// Forma listków, kolor w półcieniu i liczba kryjących pikseli na kafelku.
// Prześwity między gałązkami sterują też cieniem i światłem pod koroną.
const speciesArt = {
    spruce: ['spray', 0x315942, 208], pine: ['needle', 0x406538, 202],
    beech: ['oval', 0x487735, 214], linden: ['heart', 0x537e32, 219],
    oak: ['lobed', 0x416731, 216], birch: ['small', 0x6c9342, 188],
    jablon: ['oval', 0x527a3a, 214], olcha: ['heart', 0x33572a, 212],
    wierzba: ['tassel', 0x6a8a5b, 183], acacia: ['pinna', 0x748e45, 184],
    bald_cypress: ['spray', 0x5a8245, 151], cherry: ['oval', 0x49713a, 171],
    maple: ['lobed', 0xbf4624, 201], mugo: ['needle', 0x2b5233, 154],
    olive: ['slender', 0x737e57, 187], rainbow_eucalyptus: ['tassel', 0x3d7755, 151],
    sequoia: ['spray', 0x54783f, 201], ginkgo: ['fan', 0xe7bd32, 216],
    jacaranda: ['pinna', 0x6e448f, 179], fir: ['spray', 0x345c36, 211],
    baobab: ['lobed', 0x597938, 174], coconut_palm: ['palm', 0x677c35, 155],
    larch: ['needle', 0x739547, 178], mangrove: ['oval', 0x506939, 201],
    kapok: ['fan', 0x496c36, 172], joshua_tree: ['sword', 0x648970, 155],
    aspen: ['small', 0x678e42, 158], araucaria: ['scale', 0x395523, 222],
    banyan: ['heart', 0x4a602e, 179], dragon_tree: ['sword', 0x515e40, 178],
    cedar: ['spray', 0x395e54, 194], bristlecone: ['needle', 0x314d39, 177]
};

// Miniatury pojedynczych liści i pędów. 1 to cień pod blaszką,
// 5 to krawędź łapiąca światło. Odbijamy w poziomie, nigdy do góry nogami.
const shapes = {
    oval: ['.54.', '4433', '2332', '.221', '...1'],
    heart: ['54.4.', '44433', '23332', '.232.', '..1..'],
    lobed: ['..5..', '453.4', '.4433', '4322.', '.3322', '..1..'],
    fan: ['455.4', '43443', '23332', '.232.', '..1..'],
    small: ['.5.', '443', '232', '.1.'],
    slender: ['...5', '..43', '.43.', '32..', '1...'],
    tassel: ['.4..', '.34.', '.23.', '3.2.', '3.3.', '2.2.', '..1.'],
    pinna: ['....5.', '..4.34', '5.343.', '.342.2', '.23.2.', '12.1..'],
    spray: ['.3.....', '523.4..', '.4323..', '4.343.5', '.32322.', '..2.31.', '....2.1'],
    needle: ['..5.4..', '4.4.3.5', '.333.4.', '5.323.4', '.32332.', '...212.', '....1..'],
    scale: ['.54..', '.343.', '4.232', '343.1', '.22..', '..1..'],
    palm: ['.....54.', '...54433', '..43.3.2', '.43.3.2.', '32.3.2..', '1.2.2...', '.2..1...'],
    sword: ['..5..4..', '4.4..3.5', '.3.43.4.', '..3433..', '43323234', '.32123..', '.2.1.2..'],
    blossom: ['.54.', '4543', '3433', '.32.']
};

const autumn = {
    bald_cypress: 0x9b522a, maple: 0xdf7720, ginkgo: 0xefdb64,
    aspen: 0xd5a237, larch: 0xc79031, mugo: 0x407446, jacaranda: 0x956fc1
};

function tones(rgb) {
    const ramp = [];
    for (let n = -3; n <= 3; n++) {
        const channel = (v, warm) => Math.min(255, Math.max(0,
            Math.round(v * (1 + n * .132) + n * warm + Math.max(0, n - 1) * 6)));
        ramp.push([channel(rgb >> 16, 5), channel(rgb >> 8 & 255, 2), channel(rgb & 255, n < 0 ? -1 : 1)]);
    }
    return ramp;
}

function cluster(species, variant, alternate) {
    const [shape, base, density] = speciesArt[species];
    const colors = tones(alternate && autumn[species] || base);
    let seed = 193 + variant * 1597;
    for (const char of species) seed = Math.imul(seed, 31) + char.charCodeAt(0) | 0;
    const random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
        return (seed >>> 0) / 4294967296;
    };
    const rgba = new Uint8ClampedArray(1024);
    let count = 0;
    function stamp(rows, x, y, ramp, light) {
        const sign = random() < .5 ? 1 : -1;
        for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) {
            const level = rows[j].charCodeAt(i) - 48;
            if (level < 0) continue;
            const p = (((y + j) & 15) * 16 + ((x + i * sign) & 15)) * 4;
            if (!rgba[p + 3]) count++;
            const color = ramp[Math.min(6, Math.max(0, light + level))];
            rgba[p] = color[0];
            rgba[p + 1] = color[1];
            rgba[p + 2] = color[2];
            rgba[p + 3] = 255;
        }
    }
    // Cieniste pędy pod spodem, na nich coraz jaśniejsze pary liści.
    const target = density + Math.floor(random() * 11) - 5;
    const startX = Math.floor(random() * 16), startY = Math.floor(random() * 16);
    for (let i = 0; i < 92 && count < target; i++) {
        // Pierwsze cztery osie pędów w różnych ćwiartkach, żeby nie
        // tworzyć długich szczelin między sąsiednimi blokami liści.
        const x = i < 4 ? startX + (i % 2) * 8 + Math.floor(random() * 3) : Math.floor(random() * 16);
        const y = i < 4 ? startY + (i >> 1) * 8 + Math.floor(random() * 3) : Math.floor(random() * 16);
        const light = (count < target * .55 ? -2 : -1) + Math.floor(random() * 3);
        stamp(shapes[shape], x, y, colors, light);
        if (i >= 3 && count < target && random() < .34) stamp(shapes[shape], x + 3, y - 2, colors, light + 1);
    }
    // Małe świeże listki na końcach ciemnych pędów.
    const tip = ['needle', 'spray', 'scale'].includes(shape) ? ['..5', '34.', '2..']
        : ['sword', 'tassel', 'palm'].includes(shape) ? ['.5', '.4', '3.', '2.'] : ['54.', '332', '.2.'];
    for (let i = 0; i < 4; i++) {
        const x = Math.floor(random() * 16), y = Math.floor(random() * 16);
        if (rgba[(y * 16 + x) * 4 + 3]) stamp(tip, x, y - 1, colors, i % 2);
    }
    if (species === 'cherry' || species === 'jacaranda') {
        const petals = tones(species === 'cherry' ? 0xf0a0b6 : alternate ? 0xad83dd : 0x8752b5);
        const amount = species === 'cherry' ? alternate ? 6 : 12 : alternate ? 9 : 5;
        for (let i = 0; i < amount; i++) {
            stamp(shapes.blossom, Math.floor(random() * 16), Math.floor(random() * 16), petals, i % 3 - 1);
        }
    }
    return rgba;
}

// W większości owocujących koron oryginał dodatkowo zawiera tylko owoce,
// kwiaty lub szyszki. Zachowujemy te piksele również przy zmianie pory roku.
function accents(species, ordinary, decorated, alternate) {
    const pixels = [];
    if (decorated && !alternate) {
        for (let i = 0; i < 1024; i += 4) {
            if (!decorated[i + 3]) continue;
            const changed = ordinary[i] !== decorated[i] || ordinary[i + 1] !== decorated[i + 1]
                || ordinary[i + 2] !== decorated[i + 2] || !ordinary[i + 3];
            if (species === 'sequoia' ? decorated[i] > decorated[i + 1] :
                species === 'coconut_palm' || changed) pixels.push(i);
        }
    }
    return pixels;
}

export function drawLeafArt(read, paint) {
    let source, previous;
    for (const { species, base, ordinary, keys } of LEAF_TYPES) {
        if (previous !== ordinary) {
            previous = ordinary;
            source = read(ordinary);
        }
        const decorated = base !== ordinary ? read(base) : null;
        const alternate = !!decorated && (species === 'cherry' || species in autumn)
            && base !== 'larch/leaves_cones.png';
        const details = accents(species, source, decorated, alternate);
        for (const [variant, key] of keys.entries()) {
            const rgba = cluster(species, variant, alternate);
            for (const p of details) rgba.set(decorated.subarray(p, p + 4), p);
            paint(key, rgba);
        }
    }
}
