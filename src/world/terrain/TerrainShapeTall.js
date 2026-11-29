// ------------------------------------------------------------
// KSZTAŁT TERENU 346 (od 1.45.0, docs/teren-346.md)
//
// Teren realistyczny w świecie 0-346: morze wyżej (96), pod nim głębokie
// oceany i gruba skała, góry do około 320. Tu są tylko liczby, które
// różnią się od starego terenu (TerrainShape.js) - reszta zostaje stamtąd
// (shapes.js składa oba zestawy; obiekty jak SCALES - pole po polu).
//
// Wysokości jak w TerrainShape.js: względem poziomu morza, chyba że opis
// mówi "y świata" (budowa geologiczna).
//
// Granice biomów, lasu, skał, śniegu i klimatu zostają liczbami starego
// terenu - wysokość przelicza się przez ALTITUDE (niżej), więc w górach
// do 320 śnieg, skały i hale leżą w tych samych częściach gór co dawniej.
// ------------------------------------------------------------

import { CHUNK_HEIGHT } from '../../config.js';

// Poziom morza (y świata) i górna granica terenu (cały świat).
export const SEA_LEVEL = 96;
export const TOP = CHUNK_HEIGHT;


// Skale pól (bloki). Góry są prawie trzy razy wyższe - grzbiety, szczyty
// i żleby są szersze, żeby zbocza nie były samymi urwiskami.
//
// Od 1.47.0 (biomy 3 razy większe): klimat zmienia się trzy razy wolniej
// (inny klimat co ok. 10 km zamiast co ok. 3 km), a pasma gór i równiny
// są o ponad połowę rozleglejsze (relief, erosion) - gór jest tyle samo,
// ale w mniejszej liczbie większych pasm. Kontynenty, kotliny, płaskowyże
// i wzgórza zostają jak były.
export const SCALES = {
    ridges: 520,
    peaks: 1400,
    gullies: 48,
    crags: 12,
    temperature: 9600,
    humidity: 5700,
    relief: 2400,
    erosion: 1000
};


// Biomy 3 razy większe (od 1.47.0): plamy lasów i łąk (FORESTS.scale),
// rodzajów lasu (forestScale) i mokradeł (wetlandScale) mają trzy razy
// większą skalę. Granica biomu jest przesuwana szumem trzy razy dalej
// i trzy razy większymi falami (edge, edgeScale), a trzecia oktawa
// (edgeOctaves) zostawia drobne poszarpanie przy samej granicy. Plamy
// kosodrzewiny - dwa razy większe (pas nad granicą lasu jest w tych
// górach szerszy mniej więcej tyle).
//
// Bez zmian zostają: progi (ile jest lasu, gdzie który biom), plamy
// gatunków w lesie (FORESTS.speciesScale - w dużym lesie dalej przeplatają
// się gatunki), plamy kwiatów, trawy i krzaków (PLANTS), pola wydm.
export const BIOME_SHAPE = {
    edge: 30,
    edgeScale: 120,
    edgeOctaves: 3,
    wetlandScale: 270,
    forestScale: 1260,
    mugoScale: 140
};

export const FORESTS = {
    scale: 570
};

export const BIOME_SIZE = 3;

// Start w umiarkowanym klimacie: przy trzy razy większych strefach
// klimatu z mrozu albo z pustyni szłoby się do łagodniejszych stron
// kilka kilometrów.
export const SPAWN_TEMPERATURE = [-0.3, 0.2];


// Profil kontynentu: głębokie morze do ok. 74 bloków pod powierzchnią
// (dno ok. y 22-32), szeroki szelf przy brzegu, niziny do 14 nad morzem.
export const CONTINENT_PROFILE = [
    [-1.00, -74],
    [-0.60, -64],   // głębokie morze
    [-0.42, -34],   // stok kontynentalny
    [-0.32, -7],    // szelf
    [-0.26, -1],
    [-0.22, 1],     // wybrzeże
    [-0.10, 3],
    [0.20, 7],      // niziny
    [0.60, 11],
    [1.00, 14]      // niziny w głębi lądu
];

// Wyżyny i góry. Najwyższe szczyty: ok. 14 + 34 + 30 + 130 + wzgórza
// i turnie - ok. 230 nad morzem (y ok. 320).
export const UPLAND_HEIGHT = 34;
export const MOUNTAIN_BASE = 30;
export const MOUNTAIN_RIDGE = 130;

export const HILLS = { lowland: 4, upland: 10, mountains: 22 };

export const CRAG_HEIGHT = 14;
export const GULLY_DEPTH = 6;
export const PLATEAU_STEP = 12;


// Przeliczenie wysokości nad morzem na skalę starego terenu (pary
// [teren 346, stary teren]): niziny 0-14 -> 0-11, wyżyny do 48 -> 28,
// podnóże gór 62 -> 32, szczyty 230 -> 86. Poniżej 0 i powyżej ostatniej
// pary - dalej tą samą prostą. Granica gołej skały wychodzi ok. 106 nad
// morzem (y ok. 200), śniegu ok. 143 (y ok. 240).
export const ALTITUDE = [
    [-100, -100],
    [0, 0],
    [14, 11],
    [48, 28],
    [62, 32],
    [230, 86]
];

// Pogoda: chłodniej o 0,4 tego, co w starym terenie na blok (śnieg
// z pogody zaczyna się w podobnym miejscu gór co granica śniegu biomów).
export const TEMP_LAPSE_SCALE = 0.4;

// Chmury jak w górach naprawdę (od 1.46.0): podstawa chmur niskich
// zwykle ok. 300 (latem wyżej, zimą niżej) - najwyższe szczyty sięgają
// chmur; w deszczu, mgle i przy pełnym zachmurzeniu opada nawet o 120
// (ok. 180 - w chmurach są całe góry), przy pogodnym niebie podnosi się
// o 40 (ok. 340 - chmury płyną nad szczytami).
export const CLOUD_LIFT = 90;
export const CLOUD_DROP = 120;
export const CLOUD_RISE = 40;

// Głębokie morze (bazalt na dnie) - głębiej niż w starym terenie.
export const DEEP_SEA = [-12, -40];


// Budowa geologiczna (y świata): gruba skała pod nizinami - granit
// ok. 50 bloków pod ziemią, bazalt na samym dole, grubsze warstwy osadów.
export const BASALT_TOP = 10;
export const GRANITE_LOW = 52;
export const GRANITE_UPLAND = 84;
export const GRANITE_VARIATION = 10;
export const GRANITE_MOUNTAIN_VARIATION = 12;
export const COVER_DEPTH = 34;
export const COVER_VARIATION = 12;
export const STRATA_THICKNESS = 5;
export const STRATA_WARP = 10;
export const STRATA_FOLDS = 60;
