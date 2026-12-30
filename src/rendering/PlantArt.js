import { drawPlantSprites, isPlantSprite } from './PlantSprites.js';
import { paintUndergrowth } from './UndergrowthArt.js';

// Obszary PLANE_REGIONS w arkuszu 16 × 16. Na liściu 1 to chłodny
// cień, 5 to krawędź łapiąca światło. Ogonek przechodzi przez środek
// dolnej krawędzi. W szuwarach linia zgięcia biegnie między wierszami 4 i 5.
const shapes = {
    // Kilka źdźbeł na karcie. Światło biegnie wzdłuż pojedynczego
    // źdźbła, przerwy między końcówkami przepuszczają kolor otoczenia.
    blades: ['..5.....', '..44..5.', '5..4.44.', '44.3.4..', '.443.3.5', '..332344', '...223..', '...12...'],
    meadow: ['.....5..', '.5..44..', '.44.4.5.', '..4.344.', '5.3433..', '442323.4', '..332234', '...212..'],
    tuft: ['....5...', '.5..4...', '.4..4..5', '.33.4.44', '5.3.334.', '442332.4', '..323234', '...212..'],
    dry: ['5.......', '54...5..', '.44..4.5', '..4.4444', '.54434..', '..4233.5', '...32344', '...212..'],
    reed: ['...5....', '...54...', '...43...', '...43.5.', '...32.4.', '..4323..', '..3323..', '...21...'],
    rush: ['.....5..', '....54..', '.5..43..', '.4.43...', '..443.5.', '..3324..', '...323..', '...211..'],
    sedge: ['....5...', '....4...', '.5..4...', '.4..3..5', '.4433.44', '..32344.', '..2323..', '...21...'],
    blade: ['....5...', '...54...', '...43...', '..443...', '..343...', '..332...', '...32...', '...21...'],
    crocusLeaf: ['...5....', '...53.5.', '...43.4.', '.5.43.4.', '..4533..', '..3432..', '..2422..', '...32...'],
    // Nerw widoczny między lekko nierównymi połówkami blaszki.
    spear: ['.....5..', '....54..', '...543..', '..4433..', '..3422..', '..2322..', '...32...', '...21...'],
    lilac: ['...54...', '..55433.', '..44332.', '.443323.', '.334432.', '..3432..', '..232...', '...21...'],
    plantain: ['...54...', '..4543..', '.454343.', '.344242.', '.342332.', '..3232..', '...22...', '...12...'],
    round: ['..555...', '.544454.', '44334343', '33434232', '.334322.', '..3422..', '...32...', '...21...'],
    heart: ['....5...', '...543..', '..44334.', '.5443234', '44334332', '33234222', '.2232.1.', '...21...'],
    serrated: ['....5...', '..5.43..', '.444334.', '..34332.', '.4423234', '..33222.', '..2.21..', '...11...'],
    rosetteLeaf: ['...55...', '...443..', '.54432..', '..34334.', '.543223.', '..3332..', '.32.223.', '...21...'],
    thistle: ['...5....', '.5.4..5.', '..5434..', '.43323.5', '5.34334.', '.33222..', '..32.23.', '...21...'],
    feather: ['....5...', '..5.4.4.', '...443..', '.54.4.54', '..34333.', '54.43.43', '.32332..', '...21...'],
    fern: ['....5...', '..5.44..', '..443.54', '54.4333.', '.3443.54', '...3333.', '.43223..', '...21...'],
    clover: ['...54...', '..4553..', '..3232..', '.54.1.54', '45433453', '33223332', '...22...', '...11...'],
    branch: ['...54...', '54.443..', '44333254', '.2323433', '...4322.', '.543234.', '.33133..', '...21...'],
    pepper: ['....5...', '5..54...', '44.43..5', '.4323.44', '..32343.', '54.322..', '.3212...', '...11...'],
    berry: ['...5.4..', '..5433..', '5.4432.4', '44.33243', '33423232', '.323322.', '...22...', '...11...'],
    heather: ['...5....', '.5.43.5.', '..4334..', '.5.32..4', '..43233.', '4..332..', '.3332.3.', '...212..'],
    // Sadzonki. Na każdej karcie mieści się mały pęd lub wachlarz.
    spruce: ['....5...', '..5.44..', '5..434.4', '.443233.', '...32..4', '.543233.', '43.2123.', '...21..2'],
    pine: ['..5.5...', '5.4.4..5', '.4433.4.', '.33323.4', '4.32333.', '.33222..', '..222.3.', '...112..'],
    split: ['..54....', '.5433.54', '.4323343', '...4322.', '54.32.54', '44332343', '.332122.', '...21...'],
    palm: ['.....5..', '..55.43.', '...4432.', '.54.4343', '...33223', '.44332.2', '43.22...', '...21...'],
    fan: ['.55..55.', '55434454', '44534343', '34343323', '.332322.', '..2232..', '...22...', '...11...'],
    lobed: ['....5...', '..5444..', '..3432..', '54334334', '.334322.', '..34323.', '..2322..', '...21...'],
    maple: ['....5...', '.5.543..', '.444334.', '5.34333.', '44334234', '.332222.', '.22.21..', '...21...'],
    needles: ['...5.5..', '5..4.4..', '.4.443.5', '.3.3334.', '5.4323..', '.433232.', '..32322.', '...21...'],
    // Połyski na górnych płatkach. Odcienie 6 i 7 to pylniki i serce.
    ray: ['..5.5...', '5.454.5.', '.45434.4', '5437634.', '.4376434', '4.34343.', '..43.3.4', '.3.3.3..'],
    star: ['....5...', '.5.54.5.', '..4344..', '54376345', '3436623.', '..3234..', '.4.33.4.', '...3....'],
    flax: ['...55...', '.5.443..', '5443345.', '.4376434', '..36633.', '.433323.', '.33..32.', '........'],
    rosette: ['..54.5..', '.544543.', '54332344', '.4276343', '4347622.', '34322334', '.234333.', '...32...'],
    anemone: ['...55...', '.554445.', '54433344', '.437634.', '.4366334', '44322333', '.323.23.', '...32...'],
    tuftTop: ['..55.5..', '.545434.', '53453543', '.4376344', '45366323', '.434323.', '..23232.', '...22...'],
    eye: ['...33...', '..4324..', '.432123.', '.327723.', '..26623.', '..3212..', '...22...', '........'],
    disk: ['........', '...55...', '..5764..', '45766644', '.443334.', '..2322..', '...21...', '...1....'],
    crown: ['..5..5..', '5.4544.5', '.443234.', '54343434', '.342332.', '..2322..', '...21...', '...1....'],
    globe: ['...55...', '.545454.', '45434433', '34344342', '.324323.', '..2322..', '...21...', '...1....'],
    bell: ['...11...', '..2332..', '..4543..', '..5432..', '.454332.', '.443432.', '43.67.32', '...6....'],
    violet: ['...11...', '.5432...', '5453345.', '.344343.', '..476343', '.443333.', '..3322..', '...2....'],
    // Karta 6 × 8. Płatki i wiechy są zaczepione u dołu,
    // a zwisające owoce mają szypułkę od góry.
    poppy: ['..55.4', '.54443', '543334', '443234', '.3323.', '.3232.', '..12..', '..11..'],
    crocus: ['...5..', '..54..', '.5443.', '.5432.', '.4432.', '.3422.', '..32..', '..11..'],
    iris: ['.55...', '.5443.', '..434.', '.5432.', '442332', '.4263.', '..32..', '..11..'],
    ear: ['...5..', '..43..', '.5345.', '..434.', '.543..', '..434.', '.433..', '..21..'],
    panicle: ['..5...', '5.4..5', '.4344.', '5.34.4', '.4334.', '..32..', '.433..', '..21..'],
    plume: ['...5..', '.5.45.', '..5434', '.4343.', '.534.4', '..433.', '..32..', '..21..'],
    spike: ['..5...', '..43..', '..54..', '..43..', '..34..', '..33..', '..32..', '..21..'],
    cattail: ['...5..', '..54..', '.543..', '.443..', '.432..', '.332..', '..22..', '..11..'],
    whorl: ['..5...', '..43..', '.5443.', '..323.', '.5434.', '..322.', '.4233.', '..11..'],
    foxglove: ['...5..', '..43..', '.543..', '..23..', '..454.', '.534..', '.2234.', '..11..'],
    grape: ['..11..', '..64..', '.5433.', '543245', '.32543', '34333.', '.2323.', '..21..'],
    strawberry: ['..11..', '.7667.', '754336', '543433', '343233', '.3322.', '..32..', '..1...'],
    blueberry: ['..11..', '..67..', '.5443.', '543333', '433262', '.3222.', '..11..', '......'],
    chili: ['..11..', '..67..', '.7436.', '.5432.', '..432.', '..32..', '.32...', '1.....'],
    nut: ['..11..', '.6767.', '674346', '.5432.', '.5432.', '.4322.', '..32..', '..2...'],
    stem: ['43','32','32','43','32','42','32','21'],
    trunk: ['43','42','32','32','43','32','31','21'],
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
    meadow: [0x345731, 0x517735, 0x74983f, 0x9ab753, 0xc3cf7a],
    moss: [0x264838, 0x3e6736, 0x58893d, 0x81a950, 0xb5ca75],
    fern: [0x1e4636, 0x316340, 0x49864b, 0x75a653, 0xa2c561],
    sage: [0x305447, 0x476d52, 0x708e60, 0x96af74, 0xbccc91],
    reed: [0x304f30, 0x537338, 0x799643, 0x9eb760, 0xc5d784],
    marsh: [0x214835, 0x38683c, 0x578943, 0x7ba553, 0xafc271],
    straw: [0x655836, 0x917d45, 0xafa055, 0xd1bb70, 0xeddba0],
    sand: [0x596036, 0x7b8548, 0xa0a364, 0xc9be7f, 0xe7d59b],
    silver: [0x32484a, 0x496967, 0x738e83, 0x96ae9e, 0xbfcfbb],
    grain: [0x48532d, 0x687b31, 0x94a74c, 0xb5c562, 0xd1db87]
};

// Liść i barwy. Obie wysokości traw dzielą siedlisko, np. „lesna”
// występuje jako wariant krótkiej i wysokiej trawy.
const leaves = [
    ['blades', 'meadow', 'krotka-trawa stokrotki jaskry'],
    ['tuft', 'meadow', 'dzwonki klosy'],
    ['meadow', 'meadow', 'wysoka-trawa margerytki'],
    ['blade', 'meadow', 'szczaw len'],
    ['blades', 'marsh', 'niezapominajki'],
    ['sedge', 'marsh', 'sitowie turzyca'],
    ['reed', 'marsh', 'szuwar palka palki kosacce'],
    ['rush', 'reed', 'trzcina trzcinnik wiechy'],
    ['rush', 'moss', 'borowa'],
    ['tuft', 'sage', 'murawa kosmatka welnianka szarotka'],
    ['dry', 'sand', 'trawa-wydmowa ostnica piorka'],
    ['dry', 'straw', 'sucha-kepka klosy-zlote'],
    ['fern', 'fern', 'paproc orlica paprotka'],
    ['spear', 'fern', 'lesna'],
    ['serrated', 'moss', 'pokrzywa gorczyca'],
    ['rosetteLeaf', 'meadow', 'mniszek nagietek'],
    ['thistle', 'sage', 'oset'],
    ['thistle', 'silver', 'mikolajek'],
    ['feather', 'sage', 'mak'],
    ['lilac', 'sage', 'szalwia naparstnica'],
    ['spear', 'sage', 'lawenda chaber kocanka'],
    ['spear', 'moss', 'dzwonek goryczka'],
    ['spear', 'marsh', 'krwawnica'],
    ['plantain', 'moss', 'babka'],
    ['crocusLeaf', 'moss', 'krokus'],
    ['pepper', 'moss', 'chili'],
    ['feather', 'moss', 'rumianek marzanna'],
    ['clover', 'moss', 'koniczyna koniczynka'],
    ['round', 'marsh', 'kaczence'],
    ['heart', 'moss', 'fiolki leszczyna'],
    ['round', 'meadow', 'cynia'],
    ['heart', 'grain', 'amarantus'],
    ['berry', 'fern', 'jezyna piwonia zawilec zawilce'],
    ['berry', 'moss', 'truskawka'],
    ['branch', 'fern', 'borowka indygowiec'],
    ['branch', 'sage', 'macierzanka'],
    ['heather', 'moss', 'wrzos wrzosiec']
];

// Igły, dłoniaste liście klonu, klapowane dębu i wachlarz miłorzębu
// zachowują barwy dorosłego drzewa z własnego arkusza sadzonki.
const shoots = {
    spruce: 'swierk jodla sekwoja araukaria',
    pine: 'sosna kosodrzewina oscista cedr',
    needles: 'modrzew jukka dracena',
    feather: 'cyprysnik jakaranda akacja',
    fan: 'milorzab',
    palm: 'palma',
    maple: 'klon krzew-currant krzew-gooseberry',
    lobed: 'dab',
    spear: 'wierzba oliwka eukaliptus krzew-sea-buckthorn',
    heart: 'lipa brzoza krzew-hazel',
    round: 'olcha osika banian',
    lilac: 'buk namorzyn',
    split: 'baobab puchowiec krzew-elderberry',
    branch: 'jablon wisnia krzew-aronia krzew-highbush-blueberry',
    berry: 'krzew-raspberry krzew-dog-rose krzew-bramble'
};

const blooms = [
    ['crown', 'star', 'chaber', [0x33396d, 0x33479a, 0x4966c9, 0x688ee1, 0xa3c9f8, 0x402a4b, 0xa57dc1]],
    ['crown', 'rosette', 'mniszek', [0x865124, 0xc07b21, 0xefac24, 0xffd544, 0xffef92, 0xe18c1f, 0xffc635]],
    ['disk', 'ray', 'rumianek stokrotki margerytki', [0x58613a, 0xa4a69e, 0xd5d4ce, 0xf6f1db, 0xfffdf0, 0xd18c27, 0xffce46]],
    ['disk', 'anemone', 'jaskry kaczence gorczyca', [0x85602b, 0xd38c19, 0xf5c11b, 0xffe252, 0xffef97, 0xdf7d22, 0xffac20]],
    ['disk', 'star', 'niezapominajki', [0x44567e, 0x4969bc, 0x6a93da, 0x99bdeb, 0xc4e4ff, 0xf9d54a, 0xfffaeb]],
    ['disk', 'tuftTop', 'macierzanka', [0x633147, 0x8c4971, 0xac5f96, 0xd99abb, 0xf5bfdd, 0xb17b9f, 0xf9b788]],
    ['disk', 'ray', 'nagietek', [0x704526, 0xb64c21, 0xe67727, 0xfb9d43, 0xffcf6e, 0x85352a, 0xd45828]],
    ['globe', 'rosette', 'piwonia', [0x793f52, 0xa9536c, 0xd77686, 0xf2a4ac, 0xffd0c0, 0xd16272, 0xf58f81]],
    ['globe', 'rosette', 'cynia', [0x702c37, 0xc03c35, 0xe45b53, 0xfc8668, 0xffb49c, 0xe18034, 0xffc863]],
    ['globe', 'tuftTop', 'koniczyna koniczynka', [0x76405d, 0xa45b79, 0xd588ac, 0xf1adc0, 0xffdbdd, 0xcb7496, 0xf6b4c0]],
    ['globe', 'tuftTop', 'kocanka', [0x8a6028, 0xb4823d, 0xe0ae47, 0xf0cd67, 0xffeb9b, 0xd79532, 0xffbe41]],
    ['globe', 'tuftTop', 'welnianka', [0x6a624d, 0xa09d93, 0xccc8bb, 0xece7db, 0xfffcf8, 0xeee9d6, 0xfff2d8]],
    ['crown', 'star', 'mikolajek', [0x30434e, 0x46628a, 0x6786b8, 0x9eb5d4, 0xced8e2, 0x485b7b, 0x8292ab]],
    ['crown', 'star', 'szarotka', [0x6c6949, 0x9e9a80, 0xcbc8b3, 0xebe6d3, 0xfdf9e7, 0xa98b46, 0xdec983]],
    ['crown', 'star', 'oset', [0x4f4139, 0x73456b, 0xa3588d, 0xca81aa, 0xefa3c9, 0x924477, 0xe4a3c4]],
    ['crown', 'flax', 'len', [0x485489, 0x54609c, 0x7384c5, 0x99b3ea, 0xc1dbff, 0xf1ba44, 0xfff1bc]],
    ['disk', 'anemone', 'zawilec', [0x874c24, 0xd16742, 0xf8895d, 0xffac72, 0xffd29f, 0xc28b20, 0xfdd74d]],
    ['disk', 'anemone', 'zawilce', [0x62545b, 0xad9ea0, 0xd5d0ca, 0xeeeae4, 0xfffbf3, 0xe5a237, 0xfee866]],
    ['disk', 'flax', 'marzanna', [0x79594b, 0xaf937d, 0xdcbf9e, 0xf5e6c4, 0xffefdc, 0x9a4531, 0xd36749]],
    ['bell', 'star', 'dzwonek dzwonki', [0x405336, 0x554b89, 0x7e72b8, 0xa591d5, 0xcab4ef, 0xffce65, 0xffefb5]],
    ['bell', 'flax', 'goryczka', [0x335050, 0x283e8f, 0x395cba, 0x628ae0, 0xa2c3ff, 0xe7ce73, 0xffedb5]],
    ['violet', 'star', 'fiolki', [0x455b36, 0x5d4188, 0x8660ac, 0xab86d0, 0xd7b6e9, 0xebaf25, 0xfce07b]],
    ['crown', 'eye', 'mak', [0x351e2c, 0x6b2227, 0xba392b, 0xe95945, 0xff8465, 0x201c2b, 0x665848]],
    ['crown', 'eye', 'krokus', [0x593274, 0x70448f, 0x955ab3, 0xc892ea, 0xe5c1f8, 0xf79528, 0xffcc43]],
    ['crown', 'eye', 'kosacce', [0xab731e, 0xc6941a, 0xf3b12c, 0xffcf44, 0xffe595, 0xa36028, 0xf9ae23]]
];

const buds = [
    ['poppy', 'mak', [0x471f29, 0x9e2734, 0xd43632, 0xe9523d, 0xff8862]],
    ['crocus', 'krokus', [0x553272, 0x79469d, 0x9861bc, 0xb78ddc, 0xddb9f1]],
    ['iris', 'kosacce', [0x89551e, 0xca9223, 0xe3aa12, 0xffd647, 0xfff39c, 0xfff0cc]],
    ['ear', 'klosy', [0x74623d, 0x9c854d, 0xb5a468, 0xdcc988, 0xf7e5b3]],
    ['ear', 'klosy-zlote', [0x735833, 0x9d7033, 0xc99c49, 0xe4c177, 0xf7dea0]],
    ['panicle', 'wiechy', [0x74623d, 0x9c854d, 0xb5a468, 0xdcc988, 0xf7e5b3]],
    ['panicle', 'trzcina', [0x544032, 0x765540, 0x916f53, 0xb59677, 0xd3c3a0]],
    ['plume', 'piorka', [0x817558, 0xaca17a, 0xd1caab, 0xeae3c9, 0xfff4da]],
    ['spike', 'turzyca', [0x594229, 0x7e5834, 0xa2824e, 0xc7a45d, 0xd8bc80]],
    ['spike', 'babka', [0x514229, 0x81633a, 0x957649, 0xb99d69, 0xe1c48b]],
    ['cattail', 'palka palki', [0x555f32, 0x4a2d21, 0x70412b, 0x946043, 0xc09061]],
    ['whorl', 'lawenda', [0x3c5a45, 0x594070, 0x76569b, 0x9c7bc8, 0xcab0e6]],
    ['whorl', 'szalwia', [0x476042, 0x655184, 0x8d71b0, 0xb396d5, 0xdfc1ef]],
    ['whorl', 'krwawnica', [0x71304c, 0x873a6c, 0xae5488, 0xd071a8, 0xf19ecc]],
    ['whorl', 'indygowiec', [0x364728, 0x29215f, 0x3b3593, 0x6a5acc, 0xa696e9]],
    ['foxglove', 'naparstnica', [0x733957, 0x9d4f77, 0xc46994, 0xe79ebb, 0xffcee0]],
    ['plume', 'pokrzywa', [0x394b25, 0x5b723d, 0x8ca669, 0xbacc8d, 0xdde8a8]],
    ['plume', 'szczaw', [0x5f3225, 0x7c342d, 0x9e4936, 0xb56343, 0xda8b63]],
    ['ear', 'gorczyca', [0x504729, 0x7f6230, 0x9e7a36, 0xc79a37, 0xe6ba57]],
    ['plume', 'amarantus', [0x4e1b30, 0x74213a, 0x99233f, 0xbf3e5a, 0xe4767d]],
    ['grape', 'jezyna', [0x35312e, 0x241e36, 0x453359, 0x695078, 0x9e86a0, 0x456234]],
    ['whorl', 'wrzos wrzosiec', [0x53472a, 0x7f3b56, 0xb75f8e, 0xde8bb1, 0xfbbbd0]],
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

// Sadzonki dziedziczą kolory konkretnego gatunku, w tym srebrzyste
// igły cedru, karmin klonu i jasną korę brzozy. Barwa pnia występuje
// też u nasady liścia. Pomijamy ją, szukając odcieni samej blaszki.
function mix(a, b, t) {
    const channel = (shift) => Math.round((a >> shift & 255) * (1 - t) + (b >> shift & 255) * t);
    return channel(16) << 16 | channel(8) << 8 | channel(0);
}

function rgb(tile, x, y) {
    const p = (y * 16 + x) * 4;
    return tile[p] << 16 | tile[p + 1] << 8 | tile[p + 2];
}

const brightness = c => (c >> 16) * 3 + (c >> 8 & 255) * 6 + (c & 255);
function saplingLeaf(tile, shape, wood) {
    const colors = new Set();
    for (let y = 8; y < 16; y++) for (let x = 0; x < 8; x++) {
        const c = rgb(tile, x, y);
        if (c !== wood && tile[(y * 16 + x) * 4 + 3]) colors.add(c);
    }
    const ramp = [...colors].sort((a, b) => brightness(a) - brightness(b));
    if (ramp.length < 2) return;
    const dark = ramp[0], light = ramp.at(-1);
    const mid = ramp.length > 2 ? ramp[1] : mix(dark, light, .5);
    stamp(tile, 0, 8, shape, [
        mix(dark, 0x182b33, .3), mix(dark, mid, .45), mid,
        mix(mid, light, .7), mix(light, 0xffe6a3, .24)
    ]);
}

const saplings = new Map();
for (const [shape, names] of Object.entries(shoots)) {
    for (const name of names.split(' ')) saplings.set('sadzonka-' + name, shape);
}

function paintModel(tile, id) {
    const shoot = saplings.get(id);
    const regions = parts.get(id);
    if (!shoot && !regions) return;
    // Lewy górny piksel pasa 2 × 8 to bazowa barwa łodygi z arkusza.
    const stem = rgb(tile, 8, 8);
    if (shoot) saplingLeaf(tile, shoot, stem);
    if (regions) for (const { x, y, shape, palette } of regions) stamp(tile, x, y, shape, palette);
    stamp(tile, 8, 8, shoot ? 'trunk' : 'stem', [
        mix(stem, 0x182537, .51), mix(stem, 0x24352a, .26), stem, mix(stem, 0xf0dc94, .23)
    ]);
}

const sprites = new Set([
    'moss_carpet', 'reindeer_lichen', 'models/blueberry/atlas', 'models/bushy-grass/texture'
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
        if (isPlantSprite(key)) continue;
        const tile = read(key);
        if (!paintUndergrowth(tile, key, w * 16)) foliage(tile, w * 16);
        const part = /^models\/rosliny\/([^/]+)\/(?:polrealistyczny|wariant-(.+))$/.exec(key);
        if (part && !part[2]?.endsWith('-prosty')) {
            const id = part[2] ?? part[1];
            paintModel(tile, id);
        }
        paint(key, tile);
    }
    drawPlantSprites(read, paint, tiles);
}
