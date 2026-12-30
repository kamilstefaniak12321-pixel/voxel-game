// Każda roślina zachowuje maskę atlasu, z której korzysta celownik.
// 0–5 to liście od głębokiego cienia po światło na brzegu, a–g to
// dodatkowe barwy gatunku. Pierwsze puste wiersze pomijamy.
const meadow = [0x29482c, 0x3c652f, 0x548134, 0x759d42, 0x93b655, 0xb9ce74];
const forest = [0x1d4031, 0x2d5a39, 0x3d7642, 0x588f46, 0x7aaa50, 0xa2c666];
const marsh = [0x213f30, 0x365931, 0x527539, 0x718f41, 0x92ad5b, 0xb5c876];
const sage = [0x2a4d42, 0x446450, 0x5e825b, 0x7d9e68, 0x9eb780, 0xc3cf9d];
const sand = [0x594a32, 0x766636, 0x988b45, 0xb5a657, 0xcebd76, 0xe7d79b];
const pine = [0x2c4530, 0x435f32, 0x5c7738, 0x78914b, 0x9bac5c, 0xbbc784];

// Na trawach światło biegnie wzdłuż pojedynczych źdźbeł. U nasady
// zachodzą one na siebie, odróżniając się od rozświetlonej darni.
const paintings = {
    short_grass: [meadow, [], [
        '4.............5.',
        '3.....4.5.4...4.',
        '2..54..4..3...3.',
        '.3.43..3..2..4..',
        '.22.3..345.4335.',
        '.123222323.3223.',
        '.012312211221223',
        '.001201100121011'
    ]],
    tall_grass: [meadow, [], [
        '....54....4.....',
        '..4.43....4.....',
        '...3.44...34..5.',
        '...3.43...34..4.',
        '...2.33....3.4..',
        '..52432....3.4..',
        '..41332....2.3..',
        '..313324...23..4',
        '..323234..4213.3',
        '.4.232334.3.12.3',
        '.33222123.3422.3',
        '.231213122231123',
        '.112322112231321',
        '.101221232012211',
        '.100120111011201'
    ]],
    fern: [forest, [], [
        '......5.........',
        '......34........',
        '.....5244.......',
        '......23........',
        '.....4.344......',
        '.....53422......',
        '.....223.44.....',
        '....5.2442245...',
        '.45423.341.2334.',
        '4.32312.323444..',
        '.....1324342.2..',
        '..5.43522.343345',
        '..3432.111.2.2.3'
    ]],
    clover: [forest, [0x934063, 0xc25c83, 0xe38fa5, 0xf2bdca, 0xffe6dc], [
        '.........d......',
        '........edc.....',
        '........dcc.....',
        '........bab.....',
        '.........3......',
        '.........3.54...',
        '...54....2.32...',
        '...32....253.54.',
        '..54.4543232332.',
        '..32321121..2...',
        '....2.53.45.2...',
        '....2.32232.1...',
        '....1...22..1...',
        '....1...11..0...'
    ]],
    nettle: [forest, [], [
        '........4.......',
        '........3.......',
        '........3.......',
        '.....5.434.4....',
        '......3.2.3.....',
        '......14332.....',
        '.......122......',
        '....5.4.3.5.4...',
        '.....43.3.34....',
        '.....2243331....',
        '...5...122...4..',
        '....3...2...3...',
        '....244.2.332...',
        '.....1232321....',
        '.......121......',
        '........1.......'
    ]],
    plantain: [pine, [0x695335, 0x967243, 0xbca068, 0xe1cc8b, 0xf7e9c3], [
        '......e.........',
        '.....ed.........',
        '......cb..e.....',
        '......a..ed.....',
        '......3...cb....',
        '......3...a.....',
        '......3...3.....',
        '......2...3.....',
        '......2...2.....',
        '.54...2...2..45.',
        '..342......324..',
        '...1433..2341...',
        '.....212211.....'
    ]],
    poppy: [meadow, [0x421f2a, 0x942334, 0xc32a31, 0xe74136, 0xfa5940, 0xff906a, 0xffc64a], [
        '.......fef......',
        '......fedde.....',
        '......dcagc.....',
        '......edbcd.....',
        '.......bcb......',
        '........3.......',
        '......5.3.......',
        '.......42.......',
        '........3.4.....',
        '........23......',
        '........2.......',
        '........2.......',
        '........1.......'
    ]],
    cornflower: [sage, [0x382652, 0x304186, 0x3657ae, 0x4f77d4, 0x729de6, 0x9bc4ff, 0xb385c5], [
        '........e.......',
        '.......fdf......',
        '......edcde.....',
        '.....fdeaged....',
        '......dcbdc.....',
        '.......bcb......',
        '........3.......',
        '......5.3.......',
        '.......42.......',
        '........3.4.....',
        '........23......',
        '........2.......',
        '........2.......',
        '........1.......',
        '........1.......'
    ]],
    chamomile: [meadow, [0xb76920, 0xe49d26, 0xffca34, 0xbac7b7, 0xdfe4d2, 0xf6f1dc, 0xfffef3], [
        '..........g.....',
        '.........fcf....',
        '.....g....d.....',
        '....gce...4.....',
        '.....e....4.....',
        '.....4..g.3.....',
        '.....3.fbf3.....',
        '.....3..d.2.....',
        '.....3..3.2.....',
        '.....2..3.2.....',
        '.....2..2.2.....',
        '.....2..2.1.....',
        '.....1..1.1.....'
    ]],
    dandelion: [meadow, [0x8c4f23, 0xb5711c, 0xe38c1b, 0xf4b629, 0xffd73e, 0xffe963, 0xfff4a1], [
        '.......fgf......',
        '......geedf.....',
        '......edcde.....',
        '......dcecd.....',
        '.......bab......',
        '........4.......',
        '........3.......',
        '........3.......',
        '....5.4.3.4.4...',
        '...43232223343..',
        '...2.1.121.2.1..'
    ]],
    heather: [pine, [0x643557, 0x933f72, 0xb75588, 0xd279a1, 0xf3aec4, 0x634737], [
        '........e.......',
        '.........c......',
        '.....e..b.d.....',
        '....3.c.2c2d....',
        '...e.edea1bcb...',
        '..4.b1c2cd.a2e..',
        '.32bdcae1bc1c2..',
        '.23.c2..22.32a1.',
        '.34121223122211.',
        '.11231321..2.10.',
        '..11f.1f1f10f00.'
    ]],
    crocus: [sage, [0x53336e, 0x744a98, 0x9567b8, 0xab86d3, 0xd0aff2, 0xfac23b, 0xe68b30], [
        '.......e.d......',
        '.......dfc......',
        '...e.d.cgc......',
        '...dfc.bcb.e.d..',
        '...cgc..a..dfc..',
        '...bcb..4..cgc..',
        '....a4..34.bcb..',
        '...435..35.4a...',
        '...324..24.32...',
        '...234..24.42...',
        '...242..23.32...',
        '...141..13.21...',
        '...131..31.13...',
        '...020..20.02...'
    ]],
    dune_grass: [sand, [0x80683c, 0xb38c4d, 0xd7b366, 0xf1d690], [
        '.......d........',
        '.......c5.......',
        '.....4.b4d4.....',
        '...4.4c33c4.5...',
        '..53d.234b..44..',
        '..4.c.2342c4.3..',
        '...4b.3243.344..',
        '.4.c3.3232.23.4.',
        '..4.33323234.4..',
        '...3432131234...',
        '....33.32.23....',
        '....23223123....',
        '.....232312.....',
        '.....132112.....',
        '......1211......',
        '......0101......'
    ]],
    reed: [marsh, [0x705238, 0x926939, 0xb78e54, 0xd2ac6c, 0xe8c988], [
        '......e.........',
        '......dc...e....',
        '....e..dc..dc...',
        '....dc.a..cb....',
        '...cb..4..a45...',
        '...a44.4...34...',
        '....3.43...3454.',
        '....3..3.45.4...',
        '...3...34.433..4',
        '.4.3...2..3.344.',
        '4.32...23.2..3..',
        '...2.334.32..2..',
        '...23.32..23.2..',
        '...2...2..2.42..',
        '...1...2..2..1..',
        '...1...1..1..1..'
    ]]
};

// Starsze krzewy mają wspólne maski aż do owocowania. Gałązki
// i drobne listki tworzą jeden rysunek, owoce dodajemy do niego.
// a, b to drewno, c–g to przejście od skórki w cieniu do połysku.
const twigs = [0x554330, 0x806444];
const young = [
    '......5.........',
    '...4..43..5.4...',
    '....2..b34.32...',
    '...4432.1321....',
    '..4.23b254b134..',
    '...32144323b1.4.',
    '..3421b1254212..',
    '...3.321b11.2...',
    '....10ba2131....',
    '................'
];
const bush = [
    '......4..5......',
    '....5.32.443....',
    '...4.34b3.2.....',
    '.45132b4531..43.',
    '..3234b2312.43..',
    '...1b211454.21..',
    '..453143321b324.',
    '...32432b254.23.',
    '...21b21432132..',
    '..341432a21.....',
    '..2.321b434.....',
    '....1b221314423.',
    '...34.31b23121..',
    '...2.131b21.23..',
    '....21a.a2.1....',
    '......a.a..a....'
];
const laden = [
    '......54.4......',
    '...45.32b443....',
    '...323.b3121....',
    '.4332b45323.454.',
    '.324321b1323213.',
    '...2b154421b34..',
    '.453312321b421..',
    '.3234b245432.435',
    '..132314b3213223',
    '.453b212a14432b.',
    '321.3243b232b2..',
    '.1.4321b.1b34.43',
    '..341b1322143221',
    '.....321b21.23..',
    '....21a.a2.1....',
    '......a.a..a....'
];
// W borówce owoce wyrastają również poza obrys listowia. Kanał alfa
// danego stadium decyduje, które punkty są widoczne na krzaku.
const bilberry = [
    '.....4354.......',
    '....432132......',
    '....23b423.54b..',
    '..342.314b3321..',
    '..23412.b131..4.',
    '...b322.2.b4..3.',
    '...2431b2.321b..',
    '..4312b13.b423..',
    '..21431.2b31232.',
    '...b..12a12.b21.',
    '...a..a.a.a.a1..'
];
paintings.bush_sapling = [forest, twigs, young];
paintings.bush_leaves = [forest, twigs, bush];
paintings.blueberry_bush = [forest, twigs, bilberry];

function fruiting(name, greens, colors, shapes, few, full) {
    for (const [phase, fruit] of [['few', few], ['full', full]]) {
        const leaves = name === 'blueberry' ? bilberry : phase === 'few' ? bush : laden;
        const rows = leaves.map(row => [...row]);
        for (const [x, y, shape] of fruit) {
            for (const [j, strip] of shapes[shape].entries()) {
                for (let i = 0; i < strip.length; i++) {
                    if (strip[i] !== '.') rows[y + j + rows.length - 16][x + i] = strip[i];
                }
            }
        }
        paintings[name + '_bush_' + phase] = [greens, twigs.concat(colors), rows.map(row => row.join(''))];
    }
}

// Matowy nalot borówek i ciemny kielich na końcu. Jeżyna zwisa
// niżej, pojedyncze pestkowce łapią światło w różnych miejscach.
fruiting('blueberry', forest, [0x28253c, 0x343867, 0x46528c, 0x647fb2, 0x8ca1c8],
    [['3e','fc'], ['f2','cd'], ['4c','de'], ['eb','cd']],
    [[9,8,1], [4,10,0], [11,11,2]],
    [[5,5,0], [8,6,3], [12,7,1], [3,8,2], [10,9,0], [6,11,1], [2,12,3], [12,12,0]]);
fruiting('blackberry', forest, [0x261e32, 0x3b2c4e, 0x574367, 0x78577e, 0x9d8096],
    [['3e','gd','c.'], ['4f','ed','.c'], ['3d','fc'], ['e']],
    [[6,2,3], [3,4,0], [10,6,3], [5,9,1], [10,12,3]],
    [[9,3,1], [5,4,0], [2,6,1], [10,6,0], [5,9,1], [7,12,2], [12,12,2]]);
fruiting('strawberry', marsh, [0x772930, 0xa82b32, 0xd04334, 0xe86648, 0xffb772],
    [['343','ged','.d.'], ['434','fed','.c.'], ['e']],
    [[6,2,2], [3,4,0], [10,6,2], [5,9,1], [10,12,2]],
    [[3,2,0], [12,3,1], [7,4,1], [1,6,0], [9,9,0], [4,11,1]]);
fruiting('chili', forest, [0x722629, 0xa42e26, 0xce4429, 0xf06a3f, 0xf79655],
    [['31','fe','.d','.c'], ['43','ef','d.','c.'], ['f','d'], ['.4','ef','d.','c.']],
    [[6,1,0], [5,6,1], [10,6,2], [10,12,2]],
    [[9,1,1], [3,3,0], [10,6,1], [1,8,3], [5,10,0], [11,10,0]]);
fruiting('hazel', pine, [0x603e2a, 0x83512c, 0xa5693d, 0xc98d53, 0xe8b776],
    [['43','fd'], ['34','ge'], ['d']],
    [[6,2,2], [3,4,0], [10,6,2], [5,9,1], [10,12,2]],
    [[7,2,0], [2,3,1], [11,5,0], [4,7,0], [10,10,1], [5,12,1]]);

// Proste odmiany i etapy wzrostu są widokami konkretnych modeli.
// Odczytujemy ich własne pąki, kwiaty i nasiona, m.in. niebieskie
// kwiaty lnu i złote torebki w kolejnym stadium.
const habitat = new Map();
for (const [colors, names] of [
    [meadow, 'stokrotki jaskry klosy kaczence szczaw dzwonki margerytki cynia gorczyca'],
    [forest, 'lesna paprotka orlica zawilce fiolki koniczynka piwonia zawilec indygowiec marzanna'],
    [marsh, 'sitowie turzyca palka palki krwawnica szuwar kosacce niezapominajki trzcinnik wiechy borowa dzwonek'],
    [sage, 'lawenda kocanka szalwia mikolajek len naparstnica murawa kosmatka welnianka szarotka goryczka'],
    [pine, 'wrzos wrzosiec macierzanka oset nagietek'],
    [sand, 'sucha-kepka ostnica piorka klosy-zlote']
]) {
    for (const id of names.split(' ')) habitat.set(id, colors);
}

function paletteFor(key) {
    const variant = /^models\/rosliny\/(?:krotka|wysoka)-trawa\/wariant-([a-z-]+)-prosty$/.exec(key);
    const stage = variant ?? /^models\/rosliny\/([a-z-]+)\/prosty-[123]$/.exec(key);
    return stage && habitat.get(stage[1]);
}

export function isPlantSprite(key) {
    return Object.hasOwn(paintings, key) || Boolean(paletteFor(key));
}

function paintSpecies(tile, [leaves, flowers, rows]) {
    const colors = leaves.concat(flowers);
    for (const [j, row] of rows.entries()) {
        for (let x = 0; x < row.length; x++) {
            const p = ((16 - rows.length + j) * 16 + x) * 4;
            if (row[x] === '.' || !tile[p + 3]) continue;
            const color = colors['012345abcdefg'.indexOf(row[x])];
            tile[p] = color >> 16;
            tile[p + 1] = color >> 8 & 255;
            tile[p + 2] = color & 255;
        }
    }
}

// Jasny brzeg z lewej góry i cień na zakładkach. Długie, lekko
// nachylone pasma wyodrębniają źdźbła nawet w gęstych szuwarach.
function paintGrowth(tile, palette) {
    for (let p = 0; p < tile.length; p += 4) {
        if (!tile[p + 3]) continue;
        const x = p / 4 % 16, y = Math.floor(p / 64);
        const top = !y || !tile[p - 64 + 3];
        const left = !x || !tile[p - 4 + 3];
        const right = x === 15 || !tile[p + 4 + 3];
        const r = tile[p], g = tile[p + 1], b = tile[p + 2];
        if (g > r + 4 && g > b + 4) {
            const fold = (x + Math.floor((x < 8 ? 15 - y : y) / 5)) % 3;
            const edge = top ? 1 : left && !right ? .5 : right && !left ? -.5 : 0;
            const value = (g - 65) / 46 + (15 - y) / 9 + edge + (1 - fold) * .55;
            const c = palette[Math.max(0, Math.min(5, Math.round(value)))];
            tile[p] = (c >> 16) * .78 + r * .22;
            tile[p + 1] = (c >> 8 & 255) * .78 + g * .22;
            tile[p + 2] = (c & 255) * .78 + b * .22;
        } else {
            // Zachowaj również białe płatki, fioletowe nerwy i żółty pyłek.
            const light = top ? 1 : left && !right ? .5 : right ? -.65 : -.25;
            tile[p] = r + light * 21;
            tile[p + 1] = g + light * 17;
            tile[p + 2] = b + light * 7 + 4;
        }
    }
}

export function drawPlantSprites(read, paint, tiles) {
    for (const key of Object.keys(tiles)) {
        const species = Object.hasOwn(paintings, key) && paintings[key];
        const palette = paletteFor(key);
        if (!species && !palette) continue;
        const tile = read(key);
        if (species) paintSpecies(tile, species);
        else paintGrowth(tile, palette);
        paint(key, tile);
    }
}
