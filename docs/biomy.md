# Biomy

Biomy to krajobrazy terenu **realistycznego**: łąki, różne lasy, hale,
skaliste i ośnieżone szczyty, mokradła, plaże z wydmami. Każdy ma swój
wierzch ziemi, rośliny, krzaki owocowe i drzewa. Teren klasyczny biomów
nie ma (już się nie zmienia).

![Biomy](biomy.jpg)

## Lista

| biom | słowo w komendach | gdzie | co tam jest |
|---|---|---|---|
| **Łąka** | `laka` | niziny i wyżyny poza lasami | trawa (od rzadkiej do gęstej), kępy maków, chabrów, rumianku i mniszków, koniczyna, babka, dzikie truskawki, papryczki i jeżyny, pojedyncze dęby, lipy, brzozy, sosny i jabłonie |
| **Las liściasty** | `lisciasty` | ciepłe niziny | dęby i lipy, ściółka i opadłe liście, leszczyna i jeżyny, pokrzywy, paprocie, kępki mchu |
| **Buczyna** | `buczyna` | wyżyny i pogórza, wilgotniej | prawie same buki, gruba ściółka, pod koronami mało roślin |
| **Brzezina** | `brzezina` | nisko, chłodniej i wilgotno | brzozy, wysoka trawa, paprocie, mech, jeżyny i borówki |
| **Bór sosnowy** | `bor` | sucho, piaszczyste niziny | sosny, ściółka i mech, **wrzos**, **borówki** |
| **Świerczyna** | `swierczyna` | góry i chłód | gęste świerki, ściółka, **mech**, paprocie, borówki |
| **Hala** | `hala` | góry nad granicą lasu i polany w górach | krótka trawa, **krokusy**, rumianek, pojedyncze świerki |
| **Skaliste góry** | `skaly` | ponad granicą gołej skały | skała, piargi (żwir, ziemia kamienista), pod szczytami **płaty śniegu** |
| **Ośnieżone szczyty** | `snieg` | najwyżej (w cieplejszym klimacie granica śniegu wyżej) | **śnieg** |
| **Mokradła** | `mokradla` | przy rzekach i jeziorach na nizinach, w depresjach, w wilgotnych obniżeniach | **błoto** przy wodzie, mech, **trzcina**, wysoka trawa, pokrzywy, **olchy**, **wierzby** i brzozy, dno rzek z błota i gliny |
| **Klonowy las jesienny** (0.83.0) | `klonowy` | umiarkowanie, średnio wilgotno | **klony** w jesiennych kolorach, dywan opadłych liści, trochę buków, lip i dębów, leszczyna, jeżyny |
| **Las sekwojowy** (0.83.0) | `sekwojowy` | chłodno, bardzo wilgotno, nisko | olbrzymie **sekwoje** (do 72 bloków) nad świerkami i sosnami, mech, dużo paproci, borówki |
| **Las eukaliptusowy** (0.83.0) | `eukaliptusowy` | ciepło i wilgotno, nisko | wysokie **eukaliptusy tęczowe**, gęsta wysoka trawa, paprocie, papryczki, jeżyny |
| **Gaj oliwny** (0.83.0) | `gaj` | ciepło i sucho, nisko (zamiast części łąk i lasów) | rozrzucone **oliwki**, trochę sosen i akacji, ziemia kamienista, maki, rumianek, lawenda, szałwia |
| **Kosodrzewina** (0.83.0) | `kosodrzewina` | góry: pas tuż nad granicą lasu, w plamach (wilgotniej - szerszy) | gęste łany **kosodrzewiny**, krokusy, borówki, mech |
| **Sawanna** (1.8.0) | `sawanna` | gorąco i sucho, nisko, poza lasami | wysoka, żółknąca trawa, rozrzucone **akacje** i z rzadka olbrzymie **baobaby** |
| **Półpustynia** (1.8.0) | `pustynia` | bardzo gorąco i bardzo sucho, nisko (tu nie ma lasu) | piasek i ziemia kamienista, **drzewa Jozuego** (jukki) i **smocze drzewa** (draceny), kępki suchej trawy |
| **Las deszczowy** (1.8.0) | `deszczowy` | najgoręcej i najwilgotniej, nisko | sklepienie z **figowców** z korzeniami powietrznymi, ponad nim **puchowce** (do 58 bloków), paprocie, mech, wysoka trawa |
| **Namorzyny** (1.8.0) | `namorzyny` | mokradła w gorącym klimacie | błoto, trzcina, **namorzyny** na korzeniach podporowych - także w płytkiej wodzie przy brzegu |
| **Plaża i wydmy** | `plaza` | wybrzeża | piasek, na niektórych płaskich wybrzeżach **wydmy** porośnięte **piaskownicą**, za wydmami pojedyncze sosny; w ciepłym klimacie **palmy kokosowe** (1.8.0) |
| Morze, Jezioro, Rzeka | `morze`, `jezioro`, `rzeka` | woda | (biomy wodne) |

Pogrubione - nowe bloki (niżej).

![Nowe biomy 0.83.0: klonowy las jesienny, kosodrzewina, gaj oliwny, las eukaliptusowy, las sekwojowy](drzewa-biomy-083.jpg)

![Biomy 1.8.0: sawanna i półpustynia](biomy-180.jpg)

## Klimat widać i czuć (1.9.0)

- **Sucho i gorąco:** na sawannie trawa, kępki i mech są płowozłote, na
  półpustyni ciepło pomarańczowe; między zwykłą trawą rosną kępy suchej,
  płowej **piaskownicy**. Na półpustyni piasek zajmuje większość ziemi.
- **Mokro:** na mokradłach, w namorzynach i w lesie deszczowym trawa jest
  ciemna i nasycona; jest tam więcej **błota**, mchu, kęp mchu, paproci
  i trzciny.
- Zasada i liczby: [trawa.md](trawa.md#kolory-trawy-w-biomach).

## Jak powstają

Biom wynika z tego, co już jest w terenie (`src/world/terrain/Biomes.js`,
liczby: `BIOME_SHAPE` w `src/world/terrain/TerrainShape.js`). Sprawdzane
po kolei, pierwszy pasujący wygrywa:

1. **woda** - morze, jezioro, rzeka,
2. **plaża i wydmy** - pas piasku przy morzu i pas wydm,
3. **ośnieżone szczyty** - ponad granicą śniegu (ok. 58 bloków nad
   morzem, w cieple wyżej, pofalowana),
4. **skaliste góry** - ponad granicą gołej skały,
5. **góry** (od 30 bloków nad morzem): **hala** nad granicą lasu i na
   polanach, w plamach tuż nad granicą lasu **kosodrzewina**, niżej
   **świerczyna** (w ciepłym klimacie też buczyna),
6. **mokradła** - na nizinach blisko rzeki i jeziora (im wilgotniej, tym
   szerszy pas), w depresjach i w wilgotnych plamach; od 1.8.0 w gorącym
   klimacie (temperatura ponad `mangroveWarm`) to **namorzyny**,
   potem (1.8.0) **półpustynia** - bardzo gorąco i bardzo sucho, nisko;
   tam nie ma ani lasu, ani łąki,
7. **las** tam, gdzie pole lasów (plamy ~190 bloków, w terenie nowych
   światów ~570) jest wysokie - w
   wilgotnym klimacie las łatwiej; rodzaj lasu z klimatu: świerczyna
   (zimno, wysoko), bór (sucho), buczyna (wyżyny), brzezina (chłodno
   i wilgotno), las liściasty (ciepło), a od 0.83.0 klonowy las
   jesienny (umiarkowanie), las sekwojowy (chłodno, bardzo wilgotno,
   nisko), las eukaliptusowy (ciepło i wilgotno) i gaj oliwny (ciepło
   i sucho), od 1.8.0 **las deszczowy** (najgoręcej i najwilgotniej);
   rodzaje lasu przeplatają się w dużych plamach,
8. **łąka** - wszystko inne (na gorących, suchych równinach - od 1.8.0
   **sawanna**, na ciepłych, suchych łąkach - gaj oliwny).

Udział nowych biomów w świecie (trzy ziarna, 16 × 16 km): półpustynia
ok. 0,75%, namorzyny 0,67%, sawanna 0,55%, las deszczowy 0,51% - tyle co
inne rzadkie krainy (las sekwojowy 0,77%). Gaj oliwny (0,76%), las
eukaliptusowy (0,70%) i mokradła (1,69%) oddały im część najgorętszych
miejsc.

Klimat (temperatura - wyżej chłodniej - i wilgotność) zmienia się
wolno (plamy kilku tysięcy bloków), więc biomy to duże krainy.

**Wielkość biomów (od 1.47.0).** W terenie nowych światów (teren 346)
biomy są 3 razy większe: klimat, plamy lasów i łąk, rodzajów lasu
i mokradeł mają trzy razy większą skalę (`TerrainShapeTall.js`). Lasu,
łąk i każdego biomu jest tyle samo co w dawnym terenie - większe są
tylko plamy: płat lasu jednego rodzaju ma zwykle 350-600 bloków, łąki ok.
1000, a inny klimat (półpustynia, sawanna, las deszczowy) jest zwykle
3-7 km od startu. Liczby wyżej w tym pliku (skale, granica 10 bloków) to
dawny teren. Szczegóły i mapa: `docs/teren-346.md`; `/biom rozmiar`,
`/teren profil`.

**Granice:** miejsce sprawdzania klimatu i lasów jest lekko przesunięte
szumem (do 10 bloków, w terenie nowych światów do 30), więc granice są
poszarpane, a nie proste. Drzewa
na granicy biomów się przeplatają (każde drzewo sprawdza biom trochę
obok siebie), wierzch ziemi zmienia się plamami.

**Szybkość:** klimat i pola biomów liczą się dokładnie co 4 bloki
(i są pamiętane), a między nimi płynnie - chunk z biomami liczy się
niewiele dłużej niż przedtem (`/wydajnosc`).

## Wierzch ziemi i rośliny

Każdy biom w `BIOMES` (`Biomes.js`) ma:

- `ground` - wierzch ziemi zamiast trawy, w plamach: np. buczyna -
  ściółka na 3/4 powierzchni, bór - ściółka i mech, mokradła - mech
  i błoto (tuż przy wodzie zawsze błoto), skaliste góry - żwir i ziemia
  kamienista; w gęstym lesie ściółki jest więcej,
- `plants` - rośliny: ile trawy (i jaka część wysoka), jakie kwiaty
  w kępach, paprocie, zioła, rośliny w plamach (wrzos, krokusy, kępki
  mchu, trzcina) i krzaki owocowe (gatunki i gęstość zarośli),
- `trees` - gatunki drzew i ich udział (np. buczyna: buki 84%), `density`
  - mnożnik gęstości lasu, `lone` - najmniejsza gęstość (w lasach las
  jest gęsty w całym biomie, na łąkach - pojedyncze drzewa).

Do tego: **trzcina** przy samej wodzie (na mokradłach gęsto, na innych
nizinach rzadziej), **piaskownica** na wydmach, **płaty śniegu**
(warstwa śniegu) kilka bloków pod granicą śniegu, **śnieg** na szczytach
(na skale - 1-2 bloki).

## Kolor trawy

Trawa (blok trawy z wierzchu i z boku, krótka i wysoka trawa, paproć,
koniczyna, mech) lekko zmienia kolor z klimatem: w cieple i suchu jest
żółtsza, w chłodzie i wilgoci - chłodniejsza, sinawa, wysoko w górach
bledsza. Zmienia się płynnie (bez granic) - to ten sam klimat, który
decyduje o biomach.

- Generator liczy kolor w każdym rogu kolumny chunka (`chunk.tint`,
  17 x 17 rogów), także dla chunków wczytanych z zapisu.
- `ChunkMesher.js` daje go ścianom bloków z polem `tint: true`
  (`BlockRegistry.js`) w atrybucie `tint`.
- Shader (`BlockRenderData.js`) zmienia tylko **zielone piksele**
  tekstury - ziemia na boku trawy, kwiaty i paczki tekstur zostają
  bez zmian.
- Daleki teren ma trawę w czterech odcieniach (zwykła, ciepła, chłodna,
  górska) i biały śnieg na szczytach.
- Liczby: `GRASS_TINT` w `Biomes.js`.

## Nowe bloki

| blok | gdzie | uwagi |
|---|---|---|
| Śnieg (`snow`) | ośnieżone szczyty | materiał dźwięków **śnieg** (miękkie skrzypnięcie), łopata kopie szybciej |
| Warstwa śniegu (`snow_layer`) | płaty pod szczytami | płaska, jak opadłe liście; 1 śnieg = 4 warstwy (i z powrotem) |
| Mech (`moss`) | lasy, mokradła | ziemia - rosną na nim rośliny; kolor z klimatu |
| Kępki mchu (`moss_carpet`) | lasy, mokradła | płaskie, na ziemi; 1 mech = 4 kępki |
| Trzcina (`reed`) | przy wodzie | rośnie też na piasku |
| Wrzos (`heather`) | bór sosnowy | rośnie też na piasku; do fioletowej lampy |
| Krokus (`crocus`) | hala, skały | do fioletowej lampy |
| Piaskownica (`dune_grass`) | wydmy | trawa wydmowa, rośnie na piasku |
| Borówka (`blueberry_...`) | bory, świerczyny, brzeziny, hale | krzak owocowy (4 etapy jak truskawka), owoce **borówki** - do niebieskiej lampy, posadzone dają krzak |

Drzewa mokradeł należą do wspólnego katalogu `src/blocks/treeCatalog.js`:
**olcha czarna** (`olcha` - ciemna kora, rude drewno, okrągłe liście,
szyszeczki) i **wierzba biała** (`wierzba` - szeroka korona ze
zwisającymi liśćmi, srebrzyste liście, bazie). Rosną same tylko na
mokradłach, zgodnie z polem `climate.biomes` gatunku. Na niezalanej ziemi
mokradeł występuje także cypryśnik błotny. Jabłonie rosną na łąkach i w lasach
liściastych.

Tekstury terenu i drzew są odpowiednio w `assets/textures/teren.png`
i `assets/textures/drzewa.png`. Szablony warstw olchy i wierzby są
wspólnie z pozostałymi gatunkami w `treeCatalog.js`; proceduralne
sylwetki opisuje `TreeShapes.js`. [Edycja atlasów](tekstury-atlasy.md).

**Numery bloków:** 1-99 się skończyły - bloki gry mają teraz też numery
240-255, a starsze dodatkowe drzewa zachowują numery 100-239. Od 0.30.0 numery są 2-bajtowe
(`docs/numery-blokow.md`) - nowe bloki gry: 256-999.

## Komendy

| komenda | co robi |
|---|---|
| `/biom` | biom pod graczem: co tam jest, temperatura, wilgotność, ile biomów odwiedzone |
| `/biom lista` | wszystkie biomy (✔ - odwiedzone) i słowa do szukania |
| `/biom rozmiar` | jak daleko sięga biom, w którym stoisz (od 1.47.0) |
| `/biom znajdz <biom> [promien] [tp]` | najbliższy biom (kawałek w głąb, nie na granicy); `tp` - od razu teleport; w terenie nowych światów szuka do 24 000 bloków |
| `/mapa biomy` | mapa biomów z legendą (klawisz **M**, potem `/mapa biomy 16`) |
| `/teren` | też mówi, jaki to biom |

## Osiągnięcia

- **Borówkowy język** (zwykłe) - zbierz borówki z krzaka,
- **Turysta** (rzadkie) - odwiedź każdy z 16 biomów lądowych (postęp
  w księdze i w `/biom lista`),
- **Dach świata** (rzadkie) - stań na śniegu na ośnieżonym szczycie,
- **Puszcza** (rzadkie, od 1.47.0) - zajdź pieszo 400 bloków w głąb lasu
  (w linii prostej od miejsca wejścia, bez wychodzenia z lasu; rzeka
  i jezioro po drodze nie szkodzą),
- **Pełne kosze** - teraz pięć rodzajów owoców (z borówkami).

## Istniejące światy

Jak przy każdym etapie generatora: w światach realistycznych nietknięte
chunki dostaną nowy wygląd (biomy, nowe drzewa i rośliny), a chunki
zmienione przez gracza zostają, jakie były (na ich brzegach mogą być
uskoki).

## Do zrobienia później

- więcej biomów (np. sady, torfowiska, stepy), przejścia między
  biomami także w kolorze liści,
- śnieg na świerkach i pory roku,
- dno jezior na mokradłach z błota, lilie wodne.
