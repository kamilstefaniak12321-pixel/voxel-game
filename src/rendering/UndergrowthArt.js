// Wierzch runa w skali atlasu (16 × 16). Cyfry prowadzą światło od
// nasady liścia po jego krawędź. Powtórzenie przy brzegu zamyka kępę
// również wtedy, gdy sąsiad ma tę samą fazę wzrostu.
const rosettes = [
    '3244321232344212',
    '2435321345432123',
    '1345421242321324',
    '2132321233112432',
    '4321122223453213',
    '5432343112432324',
    '2235453221323212',
    '3113454231134112',
    '4532323232232345',
    '3432111234543243',
    '2421243213432212',
    '3113543212421123',
    '4322432113112434',
    '5432242323345432',
    '2323113453243321',
    '2132212422131212'
];

// Trójlistki poziomek, niższe rozety pod warstwą główną.
const leaflets = [
    '3243411122432223',
    '2412223323221234',
    '2134353432123442',
    '1245424232114323',
    '2133423341123232',
    '2342322222332112',
    '5454421134243213',
    '3432321345342324',
    '2322212334323212',
    '3211132312221133',
    '1124334113254322',
    '2345432132424331',
    '1343421343212321',
    '2123232232311123',
    '4321112122322345',
    '3212343211134343'
];

// Na torfowcu główki mają jasny środek i otaczające go krótkie pędy.
const cushions = [
    '2243221232123432',
    '1454323254312521',
    '2332212132432323',
    '3211234221321212',
    '2234253212143223',
    '3432232143354212',
    '2521122354322313',
    '3322343222211224',
    '2113454313423343',
    '2332223122522212',
    '2454321123432113',
    '1232324321134242',
    '2122135422145432',
    '2343223313223212',
    '3152122325421123',
    '2332214233213432'
];

const forest = [0x183428, 0x254930, 0x406538, 0x668843, 0x94ac5a];
const garden = [0x223a27, 0x345431, 0x507a3d, 0x79a052, 0xa0bc67];
const wet = [0x2d3e2a, 0x465831, 0x62743b, 0x8c9848, 0xbac36b];
const berry = [0x41232a, 0x622d30, 0x853b39, 0xad5945, 0xd27e56];
const moss = [0x274133, 0x38582c, 0x517634, 0x769749, 0x98b658];
const lichen = [0x494938, 0x646e55, 0x919579, 0xb8bea0, 0xe2dfb9];

function blend(tile, p, color, t) {
    tile[p]     += ((color >> 16) - tile[p]) * t;
    tile[p + 1] += ((color >> 8 & 255) - tile[p + 1]) * t;
    tile[p + 2] += ((color & 255) - tile[p + 2]) * t;
}

// U podstawy torfowca blisko siebie rosną ochrowe i zielone pędy.
// Na boku widać tylko dolne 3 lub 6 wierszy tekstury.
function bogShade(x, y, side, tall) {
    if (!side) return Number(cushions[(y + (tall ? 6 : 0)) % 16][x]) - 1;
    const tips = '3242334233442324';
    const depth = Math.max(0, y - (tall ? 10 : 13));
    return Math.max(0, Number(tips[x]) - Math.floor((depth + x % 2) * .68));
}

export function paintUndergrowth(tile, key, width) {
    const bog = key.startsWith('sphagnum_');
    const cranberry = key.startsWith('low_cranberry_');
    const carpet = key.startsWith('moss_carpet');
    const antler = key === 'reindeer_lichen';
    const low = key.startsWith('low_');
    const climbing = /^(vine_|bean_wigwam)/.test(key);
    const shrub = /^(shrub_|bush_|[a-z]+_bush)/.test(key);
    const seedling = /(_sapling|\/(sadzonka|sapling)\.png)$/.test(key);
    if (!bog && !carpet && !antler && !low && !climbing && !shrub && !seedling) return false;
    const side = key.endsWith('_side');
    const tall = key.endsWith('_tall_side') || key.endsWith('_tall_top');
    const triple = key.includes('strawberry') || key.includes('raspberry');
    const palette = carpet ? moss : low || climbing ? garden : forest;
    const pattern = carpet ? cushions : triple ? leaflets : rosettes;
    for (let p = 0; p < tile.length; p += 4) {
        if (!tile[p+3]) continue;
        const x = p / 4 % 16, y = Math.floor(p / (width * 4)) % 16;
        const r = tile[p], g = tile[p+1], b = tile[p+2];
        // Miedziane płaty pod żurawiną są tym samym torfowcem co obok.
        // Zachowaj oryginalną barwę jagód i jeszcze niedojrzałych kwiatów.
        if (bog || (cranberry && r > g && b < g && r < 170)) {
            const colors = r > g ? berry : wet;
            blend(tile, p, colors[bogShade(x,y,side,tall)], .78);
        } else if (antler) {
            const light = Number(rosettes[y][x]);
            blend(tile, p, lichen[Math.max(0, Math.min(4, Math.floor((r + g) / 140) + light - 2))], .54);
        } else if (g > r + 4 && g > b + 4) {
            const lit = p < width * 4 || !tile[p - width * 4 + 3];
            const shade = Math.min(4, Number(pattern[y][x]) - 1 + (lit && !key.endsWith('_top') ? 1 : 0));
            const t = seedling ? .29 : carpet ? .64 : low ? .54 : .4;
            blend(tile, p, palette[shade], t);
        }
    }
    return true;
}
