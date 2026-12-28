import { DYE_ITEMS } from '../items/dyes.js';

// Kontur w dwóch tonach, cień, półcień, kolor lokalny, światło i błysk.
// Najciemniejsze tony skręcają ku chłodnemu fioletowi, światła ku kremowi.
function ramp(hex) {
    const color = [hex >> 16, hex >> 8 & 255, hex & 255];
    const mix = (to, t) => color.map((v, i) => Math.round(v + (to[i] - v) * t));
    const shadow = [18, 12, 31], light = [255, 249, 206];
    return [mix(shadow, .76), mix(shadow, .59), mix(shadow, .41), mix(shadow, .21),
        color, mix(light, .36), mix([255, 255, 241], .76)];
}

// Mapy czytamy od lewej góry. Cyfry to materiał, a–g druga paleta.
// Każda warstwa ma własny początek, więc np. ucho, brzeg i korpus kubka
// zostają w tych samych miejscach także po napełnieniu go ziołami.
function sprite() {
    const pixels = new Uint8ClampedArray(16 * 16 * 4);
    function stamp(x, y, rows, base, extra) {
        const colors = [...ramp(base), ...ramp(extra ?? base)];
        rows.forEach((row, j) => {
            for (let i = 0; i < row.length; i++) {
                if (row[i] === '.') continue;
                const color = colors['0123456abcdefg'.indexOf(row[i])];
                const offset = ((y + j) * 16 + x + i) * 4;
                pixels.set(color, offset);
                pixels[offset + 3] = 255;
            }
        });
    }
    return { stamp, pixels };
}

const clay = 0xb86f46;
const rawClay = 0x8c7668;

function pigment(color) {
    const art = sprite();
    art.stamp(1, 1, [
        '......bb',
        '....bbffb',
        '...bfgeefb',
        '..bfefeedcb',
        '.bffeddeedcb',
        '.beeeedcdcba',
        '1555544443330',
        '1544322332320',
        '.12211111100',
        '1545feeedc320',
        '1654eedddc320',
        '1544ddcdcb220',
        '.13443323220',
        '..100000000'
    ], 0xcaa776, color);
    return art.pixels;
}

// Połysk po lewej i zbierająca się przy brzegu kropla oznaczają
// wilgotną glinę również wtedy, gdy sama różnica barwy jest mało widoczna.
function moisture(art, x, y) {
    art.stamp(x, y, ['.1.', '151', '164', '.0.'], 0x5895ad);
}

function brick(color, wet) {
    const art = sprite();
    art.stamp(1, 2, [
        '........111',
        '......115451',
        '....115554440',
        '..115654444430',
        '11554444433120',
        '15444343312220',
        '14434431132220',
        '13443113322210',
        '1231133222100',
        '10133222100',
        '.02222100',
        '..0000'
    ], color);
    if (wet) moisture(art, 11, 9);
    return art.pixels;
}

function cup(color, liquid) {
    const art = sprite();
    art.stamp(1, 4, [
        '..11111111',
        '.15abbbbaa1',
        liquid ? '16adfeeddca0' : '16aabbccdca0',
        '15eeeeddccb0',
        '145555444335430',
        '154443333320.40',
        '165443433320.30',
        '15444333322320',
        '.14433322200',
        '.1233322210',
        '..00000000'
    ], color, liquid ?? 0x643621);
    return art;
}

function pot(color, water) {
    const art = sprite();
    art.stamp(0, 2, [
        '.....111111',
        '...115aaabb11',
        water ? '..15bgeedddca0' : '..15babbccdda0',
        '..154555444320',
        '11.1233333220.11',
        '1515544433332100',
        '10165444433220.0',
        '.01544443432200',
        '..144443333220',
        '..135544433220',
        '...1333332220',
        '....12221210',
        '.....000000'
    ], color, water ? 0x508dac : 0x613720);
    return art;
}

function bowl(color, filling) {
    const art = sprite();
    art.stamp(1, 5, [
        '...11111111',
        '.115abbbbbba10',
        '15abddddddccba',
        '16bdddeedddcca',
        '15eeeededdccc0',
        '14555544433320',
        '.154443333220',
        '..1443333220',
        '...12332220',
        '....000000'
    ], color, filling ?? 0x683722);
    return art;
}

function tableware(paint) {
    for (const [type, dry, wet] of [
        ['clay', clay, rawClay], ['red_clay', 0xc65737, 0x904133], ['white_clay', 0xe9d9ba, 0xaaa79c]
    ]) {
        paint(type + '_cup', cup(dry).pixels);
        const damp = cup(wet);
        moisture(damp, 8, 10);
        paint('wet_' + type + '_cup', damp.pixels);
        paint(type + '_brick', brick(dry, false));
        paint('wet_' + type + '_brick', brick(wet, true));
    }
    paint('clay_pot', pot(clay, false).pixels);
    paint('clay_pot_water', pot(clay, true).pixels);
    paint('clay_bowl', bowl(clay).pixels);
    const wetPot = pot(rawClay, false), wetBowl = bowl(rawClay);
    moisture(wetPot, 10, 9);
    moisture(wetBowl, 9, 10);
    paint('wet_clay_pot', wetPot.pixels);
    paint('wet_clay_bowl', wetBowl.pixels);

    // Składniki widoczne nad przednim brzegiem miski.
    for (const [dish, soup, main, accent, garnish] of [
        ['dish_vegetable_stew', 0xb9742c, 0xe8852a, 0x8bb448, ['...11..b', '.15441bfeb', '.14430cddab', '...00....ca']],
        ['dish_pumpkin_soup', 0xe08a1e, 0xffae33, 0xf6d888, ['...11441', '.15444554', '15ffe44443', '.44efffe3']],
        ['dish_zucchini_stew', 0x8fa24a, 0x568b3d, 0xc1cf68, ['....111', '.1111ef1', '1efe02d011', '1dd201.1ef1']],
        ['dish_nut_soup', 0xb29062, 0x84522f, 0xedcc87, ['..111', '..1541..11', 'b.3420.15f0', '.b.0.ef.00']],
        ['dish_compote', 0x9e3b57, 0xcd4d50, 0x64355f, ['....bb.11', '.11bfeb1540', '1640cca340', '.30.....dca']],
        ['dish_mixed_stew', 0x9a7a4e, 0xe3b965, 0x84934a, ['....bb', '.11bfeb.1', '1543ca.151', '.22.43.33']],
        ['compost_bowl', 0x59422e, 0x775434, 0x879442, ['...11.bb', '.1154befb', '143434ca310', '.323223322']]
    ]) {
        const dishArt = bowl(clay, soup);
        dishArt.stamp(3, 5, garnish, main, accent);
        paint(dish, dishArt.pixels);
    }
}

function drinks(paint) {
    // Przed zaparzeniem wystają zioła lub zwitki kory. Po zaparzeniu
    // wystarczy kolor płynu, pas na kubku i dwa skręty pary.
    for (const [type, color, blossom, herbs] of [
        ['calm', 0xb94777, 0xdd6292, ['.1.1...bb', '14541.bfeb', '154410beeb', '.2430..ba', '..1.beeb0', 'beeb.cab', '.ca.1b']],
        ['heal', 0xedb339, 0xf4edc5, ['..b....b', '.bgb..bgb', 'bg4gbbg4gb', '.bgb11bgb', '11b.14.b', '154102141', '..20.20']],
        ['vigor', 0x769935, 0x9bb648, ['.....11', '.11.1541.b', '15401440bf', '.142120be', 'b.20.1bc', 'beeb.10', '.cbba0']],
        ['willow', 0x9d542c, 0xe4b16c, ['....bb', '11.bfeb.11', '151bedb1540', '1431ca.140', '.1430.140', '..13bb10', '...1ee0']]
    ]) {
        const raw = cup(clay);
        raw.stamp(2, 1, herbs, type === 'willow' ? 0x96643b : 0x789040, blossom);
        const hot = cup(clay, color);
        hot.stamp(4, 0, ['.3..4', '5....6', '4...5', '.5..3'], 0xdedbc8);
        for (const art of [raw, hot]) art.stamp(2, 10, ['554444332'], color);
        paint('brew_' + type, raw.pixels);
        paint('tea_' + type, hot.pixels);
    }
    for (const [name, color] of [
        ['birch_sap', 0xd5e1b5], ['maple_sap', 0xe7aa4a], ['palm_sap', 0x89b074],
        ['baobab_water', 0x4caacf], ['maple_syrup', 0xac4c1b]
    ]) {
        const art = cup(clay, color);
        art.stamp(5, 0, ['..1', '.141', '.1541', '16430', '14320', '.000'], color);
        art.stamp(2, 10, ['544444332'], color);
        if (name === 'maple_syrup') art.stamp(8, 7, ['431', '.31', '.32', '.2'], color);
        paint(name, art.pixels);
    }
}

function textiles(paint) {
    // Ukośny snopek ze sznurem w poprzek źdźbeł.
    for (const [type, color] of [
        ['straw', 0xdcb056], ['flax_retted', 0xb69b60], ['nettle_retted', 0x7d8c57]
    ]) {
        const art = sprite();
        art.stamp(1, 1, [
            '.......1..1',
            '.....1.15141.1',
            '.....151514140',
            '...1.15454320',
            '...1543453200',
            '....15343200',
            '...bfda3200',
            '...1befba0',
            '..154abeb',
            '.154342aa',
            '15453220.0',
            '10323020',
            '.0100.0',
            '..0'
        ], color, 0x96603b);
        if (type !== 'straw') moisture(art, 10, 9);
        paint(type, art.pixels);
    }
    for (const [type, color] of [
        ['flax_fiber', 0xe9dbaa], ['nettle_fiber', 0xadb884], ['bast', 0xbe9055]
    ]) {
        const art = sprite();
        art.stamp(2, 1, [
            '.......111',
            '.....115541',
            '....15445430',
            '...154312420',
            '..15430.2420',
            '..1430.1430',
            '.1bfba14320',
            '.15bffb220',
            '1543bbeb0',
            '1430.220',
            '1442320',
            '.14420.1',
            '..000110',
            '.....0'
        ], color, 0x9a7043);
        paint(type, art.pixels);
    }
    for (const [type, color] of [
        ['linen_cloth', 0xdccfae], ['nettle_cloth', 0xa8ad8c], ['bast_weave', 0xb48b57]
    ]) {
        const art = sprite();
        art.stamp(1, 2, [
            '.....11111',
            '...11545451',
            '.11554545441',
            '1645454543431',
            '15454433432320',
            '1343333322100',
            '.122211004320',
            '145553343210',
            '123333211020',
            '.1001004420',
            '..15433210',
            '...10000'
        ], color);
        paint(type, art.pixels);
    }
    const rope = sprite();
    rope.stamp(1, 1, [
        '....111111',
        '..1153454511',
        '.154135112430',
        '15315545531220',
        '14153111133140',
        '151420..014130',
        '131530..014120',
        '14124100132130',
        '.1242434321230',
        '.142111121310',
        '..02143421040',
        '....00000.030',
        '.......11420',
        '......0000'
    ], 0xc4995b);
    paint('rope', rope.pixels);
}

function materials(paint) {
    // Każda bryłka ma inny przełom. Kęs metalu łapie zimny refleks,
    // a węgiel zachowuje podłużne pęknięcia zwęglonego drewna.
    function solid(name, color, x, y, rows) {
        const art = sprite();
        art.stamp(x, y, rows, color);
        paint(name, art.pixels);
    }
    solid('meteoric_iron', 0x919daa, 1, 2, [
        '.......111',
        '.....1156511',
        '...1156544431',
        '.1155544433321',
        '15644433335220',
        '14543334532210',
        '13555553222100',
        '1234443223100',
        '02233222100',
        '.01222100',
        '..0000'
    ]);
    solid('charcoal', 0x504d57, 1, 2, [
        '......1111',
        '....1154221',
        '...143343110',
        '..1451321010',
        '.145113110100',
        '15322310114510',
        '13213001432420',
        '03110143211310',
        '.010134111210',
        '..0131112100',
        '...011110',
        '....000'
    ]);
    solid('latex', 0xe4d8b8, 2, 2, [
        '....11111',
        '..11565551',
        '.1545544441',
        '154555443320',
        '154444333320',
        '144332223420',
        '133445543220',
        '14443333210',
        '.123322210',
        '..011110',
        '....00'
    ]);
    solid('kino', 0xa93e22, 1, 2, [
        '.......111',
        '......15410',
        '..11.154210',
        '.154014320',
        '145201420.11',
        '1432011011530',
        '1210111554210',
        '.00144223210',
        '..143321100',
        '...1100'
    ]);
    for (const [name, color] of [
        ['tree_gum', 0xe3aa4d], ['resin', 0xd5761e], ['dragon_blood', 0xc62d39]
    ]) {
        const art = sprite();
        art.stamp(name === 'tree_gum' ? 1 : 3, 1, [
            '.....1',
            '....141',
            '....141',
            '...15431',
            '...15431',
            '..1544431',
            '.165444330',
            '15644333220',
            '16443332220',
            '15433322320',
            '14332224520',
            '.132224320',
            '..1222220',
            '...00000'
        ], color);
        if (name === 'tree_gum') art.stamp(10, 7, ['..1', '.141', '.1541', '16430', '14320', '.120', '..0'], color);
        paint(name, art.pixels);
    }
    // Ziarna popiołu, resztki liści, włókna drewna i pojedyncze iskry.
    for (const [name, color, flecks] of [
        ['ash', 0xb4afa6, 0x5b5757], ['compost', 0x755038, 0x8c9f49],
        ['prochno', 0xa97c50, 0xd8bc80], ['prochno_zar', 0x754533, 0xff932d]
    ]) {
        const art = sprite();
        art.stamp(1, 4, [
            '......11',
            '....11f41',
            '...15ee431',
            '..155b344d10',
            '..143444ee30',
            '.15443432c210',
            '145fe344334320',
            '134c3342ed2220',
            '.122332222110',
            '..00000000'
        ], color, flecks);
        if (name === 'compost') art.stamp(3, 2, ['11....11', '1541.154', '.1431430', '...110'], flecks);
        if (name === 'prochno_zar') art.stamp(4, 1, ['....5', '.5..4', '.3....5', '...46', '...54'], flecks);
        paint(name, art.pixels);
    }
}

export function drawItemArt(paint) {
    for (const { icon, color } of Object.values(DYE_ITEMS)) {
        paint(icon, pigment(parseInt(color.slice(1), 16)));
    }
    tableware(paint);
    drinks(paint);
    textiles(paint);
    materials(paint);
}
