// Rysunki odpowiadają obszarom PLANE_REGIONS. Na liściu 1 to cień
// tuż przy pędzie, 5 to krawędź łapiąca światło. Ostatni wiersz
// dochodzi do osi karty, żeby ogonek nie wisiał obok łodygi.
const shapes = {
    blades: ['..5.....', '..4..5..', '..4..4..', '5..3.4..', '.4.423.4', '.3.3243.', '..32232.', '..2121..'],
    meadow: ['....5...', '.5..4...', '.4..4.5.', '..4.3.4.', '..3.34..', '.43233.4', '..31323.', '...212..'],
    rush: ['.....5..', '.....4..', '..5.43..', '..4.43.5', '..3.32.4', '..34323.', '...3223.', '...211..'],
    spear: ['....5...', '...54...', '...43...', '..4433..', '..3422..', '..2322..', '...32...', '...21...'],
    fern: ['....5...', '..5.4.4.', '...443..', '.54.4.54', '..34332.', '54.43.43', '.32332..', '...21...'],
    nettle: ['....5...', '..5.43..', '.444334.', '..34332.', '.4423234', '..33222.', '..2.21..', '...11...'],
    sage: ['....54..', '..55433.', '..44433.', '.443323.', '.332432.', '..3432..', '..232...', '...21...'],
    clover: ['...54...', '..4433..', '..3232..', '.54.1.54', '44343433', '.323232.', '...22...', '...11...'],
    round: ['...55...', '.544433.', '.444332.', '44334232', '33243222', '.343221.', '..3221..', '...21...'],
    branch: ['...54...', '54.443..', '44333254', '.2323433', '...4322.', '.543234.', '.33133..', '...1....'],
    pepper: ['....5...', '5..54...', '44.43..5', '.4323.44', '..32343.', '54.322..', '.3212...', '...11...'],
    berry: ['...5.4..', '..5433..', '5.4432.4', '44.33243', '33423232', '.323322.', '...22...', '...11...'],
    // Środek kwiatu ma dwa odcienie (6, 7).
    ray: ['..5.5...', '5.454.5.', '.45434.4', '5437634.', '.4376434', '4.34343.', '..43.3.4', '.3.3.3..'],
    star: ['....5...', '.5.54.5.', '..4344..', '54376345', '3436623.', '..3234..', '.4.33.4.', '...3....'],
    rosette: ['..54.5..', '.544543.', '54332344', '.4276343', '4347622.', '34322334', '.234333.', '...32...'],
    disk: ['........', '...55...', '..5764..', '45766644', '.443334.', '..2322..', '...21...', '...1....'],
    crown: ['..5..5..', '5.4544.5', '.443234.', '54343434', '.342332.', '..2322..', '...61...', '...1....'],
    bell: ['...11...', '..2332..', '..4543..', '..5432..', '.454332.', '.443432.', '43.67.32', '...6....'],
    poppy: ['..55.4', '.54443', '543334', '443234', '.3323.', '.3232.', '..12..', '..11..'],
    crocus: ['...5..', '..54..', '.5443.', '.5432.', '.4432.', '.3422.', '..32..', '..11..'],
    ear: ['...5..', '..43..', '.5345.', '..434.', '.543..', '..434.', '.433..', '..21..'],
    grape: ['..11..', '..64..', '.5433.', '543245', '.32543', '34333.', '.2323.', '..21..'],
    strawberry: ['..11..', '.7667.', '754336', '543433', '343233', '.3322.', '..32..', '..1...'],
    blueberry: ['..11..', '..67..', '.5443.', '543333', '433262', '.3222.', '..11..', '......'],
    chili: ['..11..', '..67..', '.7436.', '.5432.', '..432.', '..32..', '.32...', '1.....'],
    nut: ['..11..', '.6767.', '674346', '.5432.', '.5432.', '.4322.', '..32..', '..2...'],
    // Żebra dyni schodzą od szypułki do tych samych bruzd na bokach.
    squashTop: [
        '1345244313453241', '2135454213543312', '3313554323543123', '3442355424431244',
        '3444234434323443', '3555432332245443', '2345542777244332', '1223347987232211',
        '1122337887234321', '2344432777345433', '3454322223245543', '3443243324323443',
        '3431334314532344', '3313544314543233', '2135443213445312', '1345244313453241'
    ],
    squashSide: [
        '1345244313453241', '2445344324454342', '2456255424564342', '3556255424654353',
        '3556255434654253', '3455235434554253', '3455245434554253', '3455345434554253',
        '3455245424544253', '3445245424544243', '3445244324554243', '2444244324543242',
        '2444234323443242', '2343234323443232', '1333123213432121', '1222122112321121'
    ]
};

const greens = {
    meadow: [0x345731, 0x527a36, 0x739f40, 0x94bb51, 0xb9ce70],
    moss: [0x214734, 0x365e32, 0x548335, 0x7ca647, 0xadc35f],
    fern: [0x1e4636, 0x30603f, 0x47834a, 0x71a44a, 0xa2c561],
    sage: [0x2d5146, 0x446952, 0x648859, 0x90ae72, 0xb7c990],
    straw: [0x605534, 0x88743d, 0xada054, 0xd1bb70, 0xecd999]
};

// Pokrój liścia i siedlisko. Warianty obu wysokości traw o tej samej
// nazwie należą do jednego siedliska, więc korzystają z tych samych barw.
const leaves = [
    ['blades', 'meadow', 'krotka-trawa stokrotki jaskry niezapominajki klosy'],
    ['meadow', 'meadow', 'wysoka-trawa margerytki dzwonki szczaw'],
    ['rush', 'moss', 'szuwar sitowie turzyca palki krwawnica kosacce trzcinnik wiechy borowa'],
    ['blades', 'sage', 'murawa kosmatka welnianka szarotka'],
    ['rush', 'straw', 'trawa-wydmowa sucha-kepka ostnica piorka klosy-zlote'],
    ['fern', 'fern', 'paproc orlica paprotka lesna'],
    ['nettle', 'moss', 'pokrzywa mniszek oset nagietek'],
    ['nettle', 'sage', 'mikolajek mak'],
    ['sage', 'sage', 'szalwia kocanka naparstnica'],
    ['spear', 'sage', 'lawenda chaber len'],
    ['spear', 'moss', 'dzwonek krokus goryczka babka'],
    ['pepper', 'moss', 'chili'],
    ['fern', 'moss', 'rumianek marzanna'],
    ['clover', 'moss', 'koniczyna koniczynka'],
    ['round', 'meadow', 'kaczence cynia amarantus gorczyca'],
    ['round', 'moss', 'fiolki leszczyna'],
    ['berry', 'fern', 'jezyna piwonia zawilec zawilce'],
    ['berry', 'moss', 'truskawka'],
    ['branch', 'fern', 'borowka indygowiec'],
    ['branch', 'moss', 'wrzos wrzosiec macierzanka']
];

const blooms = [
    ['crown', 'star', 'chaber', [0x253567, 0x304485, 0x405eb7, 0x5987dc, 0x91bcfc, 0x402a4b, 0xa57dc1]],
    ['crown', 'rosette', 'mniszek', [0x865124, 0xc07b21, 0xefac24, 0xffd544, 0xffef92, 0xe18c1f, 0xffc635]],
    ['disk', 'ray', 'rumianek stokrotki margerytki', [0x58613a, 0x9ca892, 0xd2d5c2, 0xf6f1db, 0xfffdf0, 0xd18c27, 0xffce46]],
    ['disk', 'ray', 'nagietek', [0x704526, 0xb64c21, 0xe67727, 0xfb9d43, 0xffcf6e, 0x85352a, 0xd45828]],
    ['crown', 'rosette', 'piwonia', [0x793f52, 0xa9536c, 0xd77686, 0xf2a4ac, 0xffd0c0, 0xd16272, 0xf58f81]],
    ['crown', 'star', 'len', [0x39584e, 0x54609c, 0x7384c5, 0x99b3ea, 0xc1dbff, 0xf1ba44, 0xfff1bc]],
    ['bell', 'star', 'dzwonek dzwonki fiolki', [0x455b36, 0x52477e, 0x7e68af, 0xa590d2, 0xcab4ef, 0xffdb70, 0xffefb5]]
];
const buds = [
    ['poppy', 'mak', [0x471f29, 0x9e2734, 0xd43632, 0xe9523d, 0xff8862]],
    ['crocus', 'krokus', [0x553272, 0x79469d, 0x9861bc, 0xb78ddc, 0xddb9f1]],
    ['ear', 'klosy klosy-zlote wiechy piorka', [0x735833, 0x9d7033, 0xc99c49, 0xe4c177, 0xf7dea0]],
    ['ear', 'lawenda szalwia', [0x3c5a45, 0x594070, 0x76569b, 0x9c7bc8, 0xcab0e6]],
    ['grape', 'jezyna', [0x35312e, 0x241e36, 0x453359, 0x695078, 0x9e86a0, 0x456234]],
    ['grape', 'wrzos wrzosiec', [0x53472a, 0x7f3b56, 0xb75f8e, 0xde8bb1, 0xfbbbd0, 0x687a42]],
    ['strawberry', 'truskawka', [0x702d2a, 0x9e2433, 0xc83832, 0xffaf63, 0xfb7661, 0x34542b, 0x6a913b]],
    ['blueberry', 'borowka', [0x28253c, 0x333666, 0x49548d, 0x6982b6, 0x94afdf, 0x25213d, 0x4b703f]],
    ['chili', 'chili', [0x6f2522, 0xae2925, 0xd74521, 0xf46135, 0xffad5c, 0x3e6228, 0x749437]],
    ['nut', 'leszczyna', [0x583524, 0x80472b, 0xa96a3d, 0xce9253, 0xeabe74, 0x57632e, 0x8e9143]]
];

function stamp(tile, x, y, shape, palette) {
    for (const [j, row] of shapes[shape].entries()) {
        for (let i = 0; i < row.length; i++) {
            const p = ((y + j) * 16 + x + i) * 4;
            const c = palette[Number(row[i]) - 1];
            tile[p] = c >> 16;
            tile[p + 1] = c >> 8 & 255;
            tile[p + 2] = c & 255;
            tile[p + 3] = c === undefined ? 0 : 255;
        }
    }
}

// W oryginalnych sylwetkach, runie i uprawach zachowujemy maskę,
// przebarwienia, kwiaty i stopień dojrzałości. Zieleń rozdzielamy na
// chłodniejsze cienie i ciepłe brzegi. Nie modyfikujemy paczek gracza.
function foliage(tile, width) {
    for (let p = 0; p < tile.length; p += 4) {
        const r = tile[p], g = tile[p + 1], b = tile[p + 2];
        if (!tile[p + 3] || g <= r + 5 || g <= b + 5) continue;
        const light = p < width * 4 || !tile[p - width * 4 + 3] ? 11 : 0;
        tile[p] = r + .22 * (g - r) + light;
        tile[p + 1] = g * .96 + light * .68;
        tile[p + 2] = b + .2 * (g - b) + Math.max(0, 115 - g) * .16;
    }
}

const parts = new Map();
function region(names, x, y, shape, palette) {
    for (const id of names.split(' ')) {
        if (!parts.has(id)) parts.set(id, []);
        parts.get(id).push({ x, y, shape, palette });
    }
}
for (const [shape, palette, names] of leaves) region(names, 0, 8, shape, greens[palette]);
for (const [side, top, names, palette] of blooms) {
    region(names, 0, 0, side, palette);
    region(names, 8, 0, top, palette);
}
for (const [shape, names, palette] of buds) region(names, 10, 8, shape, palette);

const sprites = new Set([
    'short_grass', 'tall_grass', 'fern', 'clover', 'nettle', 'plantain',
    'poppy', 'cornflower', 'chamomile', 'dandelion', 'heather', 'crocus',
    'dune_grass', 'moss_carpet', 'models/blueberry/atlas', 'models/bushy-grass/texture'
]);
const garden = /^(?:rosliny\/amarantus\/etap|(?:shrub|low|vine|bean_wigwam|moss_carpet|sphagnum|bush)_|[a-z]+_bush)/;
const sapling = /(?:_sapling|\/(?:sapling|sadzonka)\.png)$/;
const squash = {
    pumpkin: [0x843d25, 0xa75129, 0xc36a2e, 0xde873a, 0xf2a851, 0xffc778, 0x59462b, 0x7d7c3d, 0xaba35b],
    pumpkin_young: [0x314331, 0x425c34, 0x5a723b, 0x738a4c, 0x92a95f, 0xb9c885, 0x36472a, 0x697b3c, 0x8c9b4e]
};

export function drawPlantArt(read, paint, tiles) {
    for (const [name, palette] of Object.entries(squash)) {
        for (const face of ['top', 'side']) {
            const tile = new Uint8ClampedArray(16 * 16 * 4);
            stamp(tile, 0, 0, face === 'top' ? 'squashTop' : 'squashSide', palette);
            paint(name + '_' + face, tile);
        }
    }
    for (const [key, { w = 1 }] of Object.entries(tiles)) {
        if (!key.startsWith('models/rosliny/') && !sprites.has(key) && !garden.test(key) && !sapling.test(key)) continue;
        const tile = read(key);
        foliage(tile, w * 16);
        const part = /^models\/rosliny\/([^/]+)\/(?:polrealistyczny|wariant-(.+))$/.exec(key);
        if (part && !part[2]?.endsWith('-prosty')) {
            const id = part[2] ?? part[1];
            for (const { x, y, shape, palette } of parts.get(id) ?? []) stamp(tile, x, y, shape, palette);
        }
        paint(key, tile);
    }
}
