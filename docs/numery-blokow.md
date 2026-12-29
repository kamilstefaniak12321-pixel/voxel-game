# Numery bloków (2 bajty, od 0.30.0)

Każdy blok ma numer, który zapisuje się w chunku (i w zapisie świata).
Do 0.29.0 numer zajmował **1 bajt** - najwyżej 255 bloków, a zostało ich
kilkadziesiąt wolnych. Od 0.30.0 chunk trzyma numery w `Uint16Array`
(**2 bajty**): bloki mogą mieć numery **1-65279**, czyli kilkaset razy
więcej niż dotąd - bez kolejnej zmiany zapisu.

## Zakresy

| numery | dla czego |
|---|---|
| 1-99, 240-255 | bloki gry (dotychczasowe) |
| 256-999 | nowe bloki gry: rozgrzebana ziemia 256 (0.95.0), wianek z kwiatów 257-260 (0.98.1, cztery strony ściany - `src/blocks/decorations.js`) |
| 100-239 | dawny wspólny zakres: jabłoń, olcha i wierzba od dołu (100, 110...), rośliny od góry (amarantus 237-239) |
| 1000-4999 | dodatkowe drzewa w `treeCatalog.js`, po 10 zarezerwowanych numerów; akacja 1000-1009, cypryśnik 1010-1019, wiśnia 1020-1029, klon 1030-1039, kosodrzewina 1040-1049, oliwka 1050-1059, eukaliptus tęczowy 1060-1069, sekwoja 1070-1079, miłorząb 1080-1089, jakaranda 1090-1099; 1.8.0: jodła 1100-1109, baobab 1110-1119, palma kokosowa 1120-1129, modrzew 1130-1139, namorzyn 1140-1149, puchowiec 1150-1159, jukka 1160-1169, osika 1170-1179, araukaria 1180-1189, figowiec 1190-1199, dracena 1200-1209, cedr 1210-1219, sosna oścista 1220-1229 (w dziesiątce: +5 opadłe liście, +6/+7 odmiana liści i ta sama po zbiorze, +8 druga kora pnia albo - od 1.10.0 - druga odmiana liści modrzewia i baobabu (+9 po zbiorze) albo wodna sadzonka namorzynu 1148, +9 korzenie) |
| 5000-9999 | paczki roślin (etapy po kolei, `docs/rosliny.md`; kocanka 5000-5002, lawenda 5003-5005, piwonia 5006-5008, zawilec 5009-5011, dzwonek 5012-5014, szałwia 5015-5017, nagietek 5018-5020, cynia 5021-5023, mikołajek 5024-5026, barwinek 5027-5029, len 5030-5032, gorczyca 5033-5035, porosty 5036-5044, huba 5045-5047) |
| 10000-10099 | konstrukcje: ognisko 10000, stos drewna 10001 (1.34.0), budowle bobrów 10002-10008 (podstawa tamy 10002-10003 i korona 10004-10005 kolejno X i Z, żeremie 10006, zbocze 10007 i sklepienie 10008), pochodnie 10010-10094 (17 kolorów × 5 ustawień), skrzynia 10095-10098 (4 kierunki, 0.81.0) |
| 10100-10107 | woda płynąca (poziomy rozlewania) i pierwszy blok spadającej wody (10107) |
| 10108-10122 | spadająca woda, która spada już 2-16 bloków (0.73.0, `src/blocks/water.js`) |
| 10123-10127 | czerwona i biała glina, cegły z trzech glin (1.1.0, `src/items/clay.js`) |
| 10128-10199 | wolne |
| 10200-10299 | skrzynie z desek (0.89.0, po 4 na drewno) |
| 10300-10859 | wyroby stolarskie: schody, półbloki, płoty, furtki, stoły (0.90.0, po 28 na drewno) - pierwsze 20 rodzajów drewna, zakres pełny |
| 10860-11819 | drzwi i klapy (0.91.0, po 48 na drewno) |
| 11820-12459 | łóżka (0.98.0, po 32 na drewno: kierunek × część × pościel) |
| 12460-12491 | posłania na ziemi (0.98.0, po 8 na pościel; słomiane 12460-12467, lniane 12468-12475) |
| 12492-12543 | wolne |
| 12544-14207 | wyroby z trzynastu rodzajów drewna z 1.8.0 (1.9.0): po 128 numerów na drewno, w kolejności `WOODS` od jodły - 0-27 schody, półbloki, płot, furtka, stół; 28-75 drzwi i klapy; 76-107 łóżka; 108-111 skrzynia; 112-127 wolne. Kolejne nowe rodzaje drewna dostają następne bloki po 128 |
| 14208-14299 | wolne |
| 14300-14999 | krzewy jagodowe (1.17.0, `src/blocks/shrubs.js`): po 16 numerów na gatunek - liście, pęd / pień, potem po 5 na odmianę (sadzonka, owoce, po zbiorze, kwiaty, niedojrzałe); aronia 14300, porzeczka 14316, agrest 14332, malina 14348, dzika róża 14364, bez czarny 14380, rokitnik 14396, borówka wysoka 14412, zarośla jeżyn 14428, krzew leszczyny 14444 |
| 15000-15199 | rośliny niskie (1.19.0, `src/blocks/lowPlants.js`): po 8 numerów na roślinę - sadzonka, roślina, kwitnie, niedojrzałe, owoce, pnącze po owocowaniu; żurawina 15000, brusznica 15008, truskawki 15016, poziomka 15024, pnącze dyni 15032, cukinia 15040; od 15048: torfowiec zielony, zielony (kępa), czerwony, czerwony (kępa), chrobotek, dynia, młoda dynia |
| 15200-15399 | opadłe owoce (1.22.0, `src/blocks/fallenFruit.js`): 15200+ krzaki z 0.50.0 (kolejność `FRUIT_BUSHES`), 15216 + 4 × gatunek + odmiana - krzewy jagodowe, 15300+ rośliny niskie, 15320 jabłoń, 15321 oliwka |
| 15400-15499 | pola z nawozem i z innej ziemi (1.24.0, 1.25.0 - `src/blocks/fertilizers.js`) |
| 15500-15599 | stanowiska pracy (1.27.0: stół krawiecki 15500-15507 - `src/blocks/sewingTable.js`; 1.38.0: kozioł 15510 z belką wzdłuż X i 15511 wzdłuż Z - `src/blocks/sawhorse.js`) |
| 15600-15999 | pnącza (1.30.0, `src/blocks/vines.js`): podpory 15600-15603 (kratka wzdłuż x i z, tyczka, pergola) i od 1.31.0 15604-15607 (siatka na groch wzdłuż x i z, chrust, wigwam z tyczek); od 15616 po 64 numery na gatunek (winorośl, chmiel, kiwi, marakuja, fasola od 15872, groch od 15936): 8 × etap (łodyga, liście, kwiaty, zielone owoce, dojrzałe, od 1.31.0 suche strąki) + mocowanie (płaskie na 4 strony muru, kratka x, kratka z, tyczka, pergola; fasola: ziemia, tyczka, kratka x, kratka z, wigwam; groch: ziemia, siatka x, siatka z, chrust, kratka x, kratka z) |
| 16000-16089 | etapy wypalania pochodni (1.35.0, `src/blocks/torches.js`): 16000-16084 przygasające pochodnie (17 odmian × 5 mocowań, kolejność jak 10010-10094), 16085-16089 ogarki (5 mocowań) |
| 16090-16099 | wolne |
| 16100-16299 | leżące pnie ściętych drzew (1.36.0, `src/blocks/lyingLogs.js`): 16100 + 2 × miejsce gatunku na liście `LYING_WOODS` (świerk 16100, sosna 16102, buk 16104, lipa 16106, dąb 16108, brzoza 16110... sosna oścista 16162), +0 wzdłuż X, +1 wzdłuż Z; zajęte 16100-16163, reszta dla kolejnych gatunków |
| 16300-16302 | powalone drzewa (1.37.0, `src/blocks/lyingLogs.js`): spróchniały pień 16300 (wzdłuż X) i 16301 (wzdłuż Z), sucha gałąź 16302 |
| 16303-16306 | po pożarze (`src/blocks/burnt.js`): zwęglony pień 16303, popiół 16304 (1.43.0); spalona ziemia 16305 i spalona ziemia, która zarasta 16306 (1.48.0) |
| 16307-16308 | dymarka 16307 i płonąca dymarka 16308 (1.51.0, `src/items/metal.js`) |
| 16309-16314 | luźne kamienie (1.53.0, `src/blocks/looseRocks.js`): kamień, granit, wapień, piaskowiec, łupek i bazalt |
| 16315-16399 | wolne |
| 16400-16599 | okorowane leżące pnie (1.37.0): 16400 + 2 × miejsce gatunku na liście `LYING_WOODS`, +0 wzdłuż X, +1 wzdłuż Z (jak 16100-16299); zajęte 16400-16463 |
| 16600-65279 | wolne na przyszłość |
| 65280-65535 | zarezerwowane dla gry, nigdy w zapisie (np. odcienie trawy dalekiego terenu) |

Stałe: `MAX_BLOCK_ID` w `src/blocks/BlockRegistry.js` (tam też ta lista),
`TREE_ID_RANGES` w `src/blocks/blockIdRanges.js`, `PLANT_ID_RANGES`
w `src/blocks/plantPacks.js`. **Raz nadanego numeru nie wolno zmieniać.**

## Zapis świata

- W grze chunk ma zawsze `Uint16Array` (2 bajty na blok - chunk w pamięci
  jest o 32 KB większy).
- Do bazy (`WorldStorage.packChunkBlocks`) chunk trafia jako **1 bajt na
  blok**, gdy wszystkie numery są do 255 (jak dotąd - zapis nie rośnie),
  a jako 2 bajty, gdy jest w nim blok o większym numerze.
- Wczytanie przyjmuje oba (`Chunk.loadBlocks`), więc **stare światy
  działają bez żadnej zmiany**. Wersja formatu świata: 2.
- Starsza wersja gry (sprzed 0.30.0) nie wczyta poprawnie chunka z blokiem
  o numerze ponad 255 - dotyczy tylko powrotu do starej wersji.

## Błąd 0.31.0-0.40.0 i naprawa (0.40.1)

Generator terenu realistycznego budował chunk w kolumnie z 1-bajtowymi
numerami (`columnBuffer`), więc rośliny z paczek (5000+) trafiały do
świata z obciętym numerem (5000 -> 136, 5003 -> 139...) - jako nieznane,
niewidoczne bloki. Od 0.40.1 kolumna ma 2 bajty, a zapisany chunk
z takimi numerami jest naprawiany przy wczytaniu: nieznany numer 0-255,
który pasuje do dokładnie jednej rośliny z paczki (`numer & 255`), wraca
do niej (`BlockRegistry.TRUNCATED_PLANT_IDS`, `Chunk.loadBlocks`). Teren
klasyczny i laboratorium światła nie miały tego błędu.

## Sprawdzenie

`node tools/sprawdz_numery_blokow.mjs` (część `npm test`): numer 60000
w chunku, zapis 1 / 2 bajty, stary i nowy zapis, prawdziwe `WorldStorage`
z bazą w pamięci, nieznane numery, zakresy paczek, materiały dalekiego
terenu (Uint16 bez zawijania), kolumny generatorów, prawdziwy chunk terenu
realistycznego z rośliną z paczki (pełny numer) i naprawa obciętych
numerów ze starego zapisu.
