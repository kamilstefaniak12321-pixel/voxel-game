# Generator terenu - plan rozdziału

Drugi duży rozdział gry, po świetle. Cel: teren **w miarę realistyczny**:
niziny, wyżyny i góry z płynnymi przejściami, szczegółowe formy terenu,
morza, rzeki, które naturalnie spływają z gór do innych rzek albo do
morza, a na tym wszystkim w przyszłości biomy (łąki, lasy...).

Ten plik to mapa drogi: co już jest, jak działa i co robimy dalej,
etap po etapie.

## Gdzie jesteśmy

**Ustalenie z 29 października 2026:** teraz poprawiamy generację rzek:
usuwamy dawne suche koryta, naprawiamy piaszczyste przedłużenia ujść
i kwadratowe odcinki wody. Po sprawdzeniu efektu zaplanujemy roślinność
w trzech strefach: na brzegach, pod wodą i na powierzchni rzeki.
Do dalszego dopracowania światła wrócimy osobno; pozostaje cel 60 FPS
na RTX 3050 Laptop na zasilaczu oraz spójny daleki widok.

**Etap 0 - fundamenty (zrobione):**

- **Wyższy świat** - `CHUNK_HEIGHT` 128 zamiast 64 (miejsce na morze,
  niziny, wyżyny i góry). Stare zapisy są automatycznie powiększane.
- **Typy terenu** - każdy świat pamięta swój typ (`worldInfo.terrain`):
  *Realistyczny* albo *Klasyczny* (dawny generator, który
  już się nie zmieni). Wybiera się go przy tworzeniu świata. Światy
  sprzed tej zmiany są klasyczne.
- **Wspólny interfejs generatorów** (`src/world/terrain/generators.js`)
  - z niego korzystają chunki, daleki teren, mapa i komendy.
- **Prototyp generatora realistycznego** (`src/world/terrain/`) -
  pola, makroformy, formy szczegółowe, powierzchnia, morze.
- **Woda wstępna i piasek** - morze do poziomu `SEA_LEVEL` (48), plaże
  i piaszczyste dno. Woda jest już półprzezroczysta, z pływaniem
  (pierwsza część etapu 2 - niżej).
- **Narzędzia**: mapa terenu (`/mapa`, klawisz **M**), opis miejsca
  (`/teren`), szukanie form (`/teren znajdz turnia`).
- **Szybkość przy wyższym świecie** - mesher pomija lity kamień pod
  terenem (`Chunk.solidBelow`), więc budowa meshy jest nawet szybsza
  niż przy świecie 64.

**Etap 1 - w toku:**

- **Budowa geologiczna** (zrobione) - zamiast samego kamienia:
  granit, wapień, piaskowiec, łupek, bazalt i kamień, każdy w swoim
  miejscu; lepidolit tylko jako rzadkie żyły w granicie. Opis niżej.
- **Pierwsze rośliny** (zrobione, przed biomami) - na trawie rośnie
  trawa (od rzadkiej do gęstych łąk - pole `meadows`), kępy kwiatów
  zwykle jednego gatunku (pola `flowers` i `flowerSpecies`), paprocie
  tam, gdzie wilgotno (pole wilgotności klimatu) i na wyżynach,
  a pojedynczo koniczyna, babka, pokrzywa i mniszek. Roślina jest
  częścią `fillColumn`, więc kolumna z `columnBlocks` zgadza się
  z chunkiem. Liczby: `PLANTS` w `TerrainShape.js`. Nowe ziemie
  (czarnoziem, ściółka, błoto, glina, ziemia kamienista, żwir) są na
  razie tylko w trybie kreatywnym - trafią do generatora z biomami.
- **Krzaki owocowe** (zrobione) - rzadkie zarośla truskawek, jeżyn,
  papryczek chili i leszczyny (pole `bushes` > `bushThreshold`; gatunek
  z pola `bushSpecies`, zmienia się co ~140 bloków), w różnych etapach
  wzrostu - najczęściej z owocami. Około pół procent kolumn z trawą.
  Dzikie krzaki rosną dalej dopiero w chunku zmienionym przez gracza
  (`src/game/PlantGrowth.js`). Liczby: `bush...`
  w `PLANTS` (`TerrainShape.js`).
- **Drzewa i lasy** (zrobione, pierwszy kawałek etapu 4 - przed biomami) -
  sześć gatunków (świerk, sosna, buk, lipa, dąb, brzoza), każdy z własnym
  kształtem. Drzewa stoją na siatce co 4 bloki, gęstość z pola lasów
  (`forest`, łąki ↔ lasy), wilgotności i wysokości (granica lasu pod
  gołą skałą), gatunek z klimatu i plam gatunków. Każdy chunk wstawia
  kawałki drzew z okolicy (zasięg korony do 7 bloków), więc drzewa
  pasują na granicach chunków. Daleki teren pokazuje korony lasów.
  Opis: `docs/drzewa.md`, liczby: `FORESTS` (`TerrainShape.js`), kod:
  `src/world/trees/`. `columnBlocks` (przekrój, `/skaly`) drzew nie
  zawiera - to sama kolumna terenu.
- **Biomy** (zrobione - etap 4) - 11 biomów lądowych, od 0.83.0 - 16 (łąka, las
  liściasty, buczyna, brzezina, bór sosnowy, świerczyna, hala, skaliste
  góry, ośnieżone szczyty, mokradła, plaża i wydmy) z wysokości,
  klimatu, wody w pobliżu i pola lasów; każdy z własnym wierzchem
  ziemi, roślinami, krzakami i drzewami; wydmy na niektórych
  wybrzeżach; kolor trawy z klimatu. Opis: `docs/biomy.md`, liczby:
  `BIOME_SHAPE`, `DUNES` (`TerrainShape.js`), kod:
  `src/world/terrain/Biomes.js`.

## Jak działa generator realistyczny

```
seed ──► POLA (gładkie mapy szumu)                       TerrainShape.js: SCALES
           kontynent, wypiętrzenie, erozja, grzbiety,
           kotliny, płaskowyże, żleby, turnie,
           depresje, klimat (temperatura, wilgotność)
            │
            ▼
         MAKROFORMY                                       CONTINENT_PROFILE, UPLAND_..., MOUNTAIN_...
           morze → wybrzeże → niziny → wyżyny → góry
           (wszystkie przejścia płynne: pogórza, krawędzie)
            │
            ▼
         FORMY SZCZEGÓŁOWE                                HILLS, CRAG_..., GULLY_..., BASIN_...
           wzgórza, pagórki, grzbiety, turnie,
           doliny, kotliny, żleby, depresje,
           równiny, równie, płaskowyże
            │
            ▼
         POWIERZCHNIA I WODA                              ROCK_LINE, ROCK_SLOPE, BEACH_HEIGHT
           trawa / ziemia, skała (strome zbocza, szczyty),
           piasek (plaże, dno), woda do poziomu morza
            │
            ▼
         SKAŁY POD ZIEMIĄ                                 Geology.js; GRANITE_..., STRATA, LEPIDOLITE
           bazalt, granit, kamień, warstwy osadowe,
           żyły lepidolitu
```

Każda kolumna (x, z) jest liczona niezależnie - tylko z seeda
i pozycji (`RealisticGenerator.compute`). Dzięki temu chunki można
generować w dowolnej kolejności i zawsze do siebie pasują, a daleki
teren i mapa liczą ten sam teren (z mniejszą dokładnością).

**Pola** to szum o różnych skalach. Kontynent i wypiętrzenie są
dodatkowo "wykrzywiane" (domain warping), żeby brzegi i pasma gór nie
były okrągłymi plamami. Pola klimatu na razie widać tylko na mapie
(`/mapa temperatura`, `/mapa wilgotnosc`) - przydadzą się przy biomach.

**Wszystkie liczby** do strojenia są w `src/world/terrain/TerrainShape.js`,
z opisami. Najwygodniej stroić tak: zmienić liczbę, odświeżyć grę,
`/mapa formy 16` - i widać efekt na kilku kilometrach terenu.

## Budowa geologiczna

Każda kolumna ma pod glebą (trawa + 3 ziemi) albo piaskiem (3 bloki)
kilka pięter skał (`src/world/terrain/Geology.js`):

```
 y 127  ┌──────────────────────────────────────────────┐
        │  gleba / piasek                              │
        │  WARSTWY OSADOWE  (pasy po 4 bloki, lekko     │  sięgają ~22 bloki
        │  pofalowane; w górach mocno pofałdowane)      │  pod powierzchnię
        │  KAMIEŃ                                       │
        │  GRANIT   (pod nizinami od y ~16, pod wyżynami │
        │           ~24, pod górami tuż pod powierzchnią│
        │           albo na wierzchu) + żyły lepidolitu │
 y 0    │  BAZALT   (najgłębsze 2-6 bloków)              │
        └──────────────────────────────────────────────┘
```

Z jakich skał są warstwy, zależy od krajobrazu (`STRATA`
w `TerrainShape.js`). Każda warstwa ciągnie się daleko w bok, a na
granicy krajobrazów zmienia skałę - jak prawdziwe skały osadowe.

| skała | gdzie | na powierzchni |
|---|---|---|
| **granit** | podłoże pod całym lądem; pod górami tuż pod powierzchnią | granitowe szczyty i turnie |
| **łupek** | warstwy w górach (na przemian z kamieniem, pofałdowane) | zbocza gór |
| **wapień** | warstwy na wyżynach (~65%) i płaskowyżach | białe urwiska wyżyn, krawędzie wąwozów |
| **piaskowiec** | warstwy na nizinach, wybrzeżach (pod plażą) i płaskowyżach | klify, krawędzie płaskowyżów (pasy z wapieniem) |
| **kamień** | między granitem a warstwami; część warstw na nizinach i w górach | wszędzie po trochu |
| **bazalt** | dno świata; pod głębokim morzem zamiast granitu (skorupa oceaniczna) | dno głębokiego morza (pod piaskiem) |
| **lepidolit** | cienkie, powyginane żyły tylko w granicie, w rzadkich skupiskach | rzadko - tylko gdzie granit jest na wierzchu |

Lepidolit (~0,3% skał, dawniej ~2,6%): pod nizinami jest głęboko
(y ~5-15, w granicie), pod górami płycej. Na powierzchnię wychodzi
w nielicznych miejscach (`LEPIDOLITE.OUTCROP`).

Sprawdzanie: `/skaly` (kolumna pod graczem), `/skaly statystyki`,
`/skaly znajdz granit tp`, `/skaly zyla tp`, `/mapa skaly`,
`/mapa przekroj` (przekrój pionowy), `/demo skaly` (odkrywka w świecie).

Klasyczny teren zostaje bez zmian (sam kamień i lepidolit jak dawniej).

## Formy terenu

Klucz w nawiasie to nazwa w kodzie (`landforms.js`), na mapie i w
`/teren znajdz` (bez polskich znaków).

### Formy wypukłe

| forma | jak powstaje teraz | dalej |
|---|---|---|
| **góry** (`mountains`, `gory`) | duże wypiętrzenie: podnóże + grzbiety; przy dużej erozji niższe i łagodniejsze | różne typy gór (alpejskie, łagodne, stołowe), pogórza z dolinami rzek |
| **wzgórza** (`hill`, `wzgorze`) | falowanie terenu, silniejsze na wyżynach i w górach | wzgórza morenowe, ostańce |
| **pagórki** (`hillock`, `pagorek`) | drobne garby, głównie na nizinach | pola wydm przy morzu |
| **grzbiety** (`ridge`, `grzbiet`) | linie pola grzbietów (szum "ridged") | grzbiety boczne odchodzące od głównych |
| **turnie** (`crag`, `turnia`) | skalne iglice na najwyższych graniach | pojedyncze skałki na wyżynach |

### Formy wklęsłe

| forma | jak powstaje teraz | dalej |
|---|---|---|
| **doliny** (`valley`, `dolina`) | między grzbietami gór i w obniżeniach falistego terenu | doliny rzeczne (etap 3): V w górach, płaskie dno na nizinach |
| **kotliny** (`basin`, `kotlina`) | pole kotlin obniża góry i wyżyny - płaskie dno otoczone górami | jeziora w kotlinach, rzeki z nich wypływające |
| **żleby** (`gully`, `zleb`) | rynny na zboczach gór (nie na grani, nie w dolinie) | żleby skierowane w dół stoku, z piargami u wylotu |
| **depresje** (`depression`, `depresja`) | suche obniżenia poniżej poziomu morza na nizinach, z dala od brzegu | wały / mierzeje oddzielające je od morza |

### Formy płaskie

| forma | jak powstaje teraz | dalej |
|---|---|---|
| **równiny** (`plain`, `rownina`) | duża erozja wygładza niziny | równiny zalewowe rzek |
| **równie** (`flat`, `rownia`) | płaskie miejsca wśród gór (półki, szerokie dna) | hale i polany (biomy) |
| **płaskowyże** (`plateau`, `plaskowyz`) | wyżyna ułożona w stopnie: płaskie wierzchy, strome krawędzie | krawędzie z urwiskami, wodospady |

Do tego pasy wysokości jak na mapie fizycznej: **nizina** (do 14 bloków
nad morzem), **wyżyna** (15-31), **góry** (32 i więcej), **depresja**
(ląd poniżej morza) i **morze**.

## Plan - etapy

### Etap 1 - rzeźba terenu (dopracowanie)

Co: dopracować kształty z prototypu, aż teren będzie wyglądał
naturalnie z bliska i z daleka.

- ~~rodzaje skał i budowa geologiczna~~ (zrobione - opis wyżej);
  dalej: żwir i glina, ostańce wapienne, kolor skał na dalekich
  górach zależny od skały,
- przejścia: pogórza między nizinami a górami, krawędzie wyżyn,
  wybrzeża (klify przy górach, płaskie plaże przy nizinach),
- góry: mniej "płaskowyżu z graniami", więcej zboczy; grzbiety boczne;
  różne typy gór zależnie od erozji,
- płaskowyże ze ścianami skalnymi, ostańce,
- żleby skierowane w dół stoku (kierunek z nachylenia terenu),
- strojenie częstości form (cel: niziny ~45%, wyżyny ~20%, góry ~15%,
  morze ~20%),
- szybkość: generowanie chunka < 2 ms.

Sprawdzanie: `/mapa formy`, `/mapa pasy`, `/teren znajdz <forma> tp`,
porównanie kilku seedów.

### Etap 2 - woda

Co: prawdziwa woda zamiast wstępnej.

- (zrobione) przezroczysta woda (osobna, półprzezroczysta grupa meshu
  chunka rysowana po zwykłych blokach), lekko obniżona i falująca
  powierzchnia, płynąca tekstura,
- (zrobione) pływanie, wolniejszy ruch w wodzie, mgła i barwa pod wodą,
  dno ciemniejące z głębokością (światło nieba w meshu, nie w silniku
  światła), dźwięki,
- jeziora: zagłębienia terenu wypełnione wodą do poziomu przelewu,
- wybrzeża: plaże, żwir, klify; fale (animacja tekstury),
- woda w dalekim terenie z odbiciem nieba,
- stawianie i niszczenie wody (wiadro) - prosto, bez płynięcia;
  płynięcie wody jako osobny, późniejszy krok.

### Etap 3 - rzeki (pierwsza część zrobiona)

Zrobione (opis: `docs/rzeki.md`): rzeki średniej wielkości ze źródeł
(wyżej - częściej), spływające po makrorzeźbie zawsze w dół zbocza,
łączące się w większe i uchodzące do morza albo do jezior; jeziora
w zagłębieniach (także w górach) z płaską taflą na poziomie przelewu;
meandry na płaskim; doliny i brzegi bez ścian wody; nurt, który niesie
gracza; `/rzeka`, rzeki na mapie i w dalekim terenie.

Dalej: rzeki główne (szerokie, ujścia) i strumyki, wodospady,
rozlewanie się wody.

Pierwotny pomysł (hydrologia na zgrubnej siatce) - zrobione inaczej:
rzeki liczone ze źródeł (bieg każdego źródła w dół), a nie z przepływu
w regionach - dzięki temu nie ma granic regionów:

1. **Zgrubna mapa wysokości** - teren z generatora co ~16-32 bloki,
   w regionach (np. 1024 x 1024 bloki) z zapasem na brzegach.
2. **Kierunek spływu** - z każdej kratki woda płynie do najniższej
   sąsiedniej. Zagłębienia bez odpływu są "wypełniane" (algorytm
   priority-flood) - tak powstają jeziora i przelewy.
3. **Przepływ** - ile kratek spływa przez daną kratkę. Gdzie przepływ
   przekracza próg - jest rzeka; im większy, tym szersza i głębsza
   (szerokość ~ pierwiastek z przepływu). Dopływy łączą się same,
   bo woda zawsze płynie w dół.
4. **Koryto i dolina** - wzdłuż rzeki teren jest obniżany: w górach
   wąska dolina w kształcie V, na nizinach szerokie, płaskie dno.
   Poziom wody opada wzdłuż rzeki, więc nigdy nie płynie pod górę.
5. **Ujście** - przy morzu rzeka się poszerza (estuarium, czasem delta).

Trudność: świat nie ma końca, a rzeka przechodzi przez wiele regionów.
Plan: regiony liczone niezależnie z dużą zakładką (wynik dla tego
samego miejsca zawsze ten sam), główne dorzecza na jeszcze rzadszej
siatce, a szczegóły rzeki dopiero w chunku. Liczenie regionu może
trwać dłużej - wtedy w osobnym wątku (Web Worker), z wyprzedzeniem.

Sprawdzanie: warstwa `/mapa rzeki`, `/teren znajdz rzeka`,
`/rzeka` (skąd płynie i dokąd).

### Etap 4 - biomy (zrobione - `docs/biomy.md`)

Co: łąki, lasy i inne krajobrazy na podstawie rzeźby i klimatu.

- klimat: temperatura (spada z wysokością - już jest), wilgotność
  (więcej przy morzu i rzekach), odległość od morza,
- biomy: łąka, las liściasty, las iglasty, bór, mokradła (przy rzekach
  i w depresjach), plaża i wydmy, hale (równie w górach), skaliste
  góry, ośnieżone szczyty,
- płynne granice biomów (mieszanie kolorów trawy, przenikanie roślin),
- nowe bloki: śnieg (drewno i liście sześciu gatunków drzew, żwir, glina,
  czarnoziem, ściółka, błoto, trawy, paproć, zioła i kwiaty już są - do
  rozmieszczenia w biomach),
- drzewa i rośliny: rozmieszczane z seeda tak, żeby drzewo na granicy
  chunków pasowało po obu stronach (drzewa - zrobione, `docs/drzewa.md`;
  w biomach dojdzie np. ściółka pod lasem, rzadsze drzewa na halach),
- daleki teren i mapa w kolorach biomów (`/mapa biomy`).

### Później

Jaskinie, rudy i warstwy skał, wodospady, klify nadmorskie, pory roku.

## Zasady techniczne

- **Deterministycznie**: teren zależy tylko od seeda i pozycji -
  żadnego `Math.random()` w generatorze.
- **Chunk po chunku**: każdy chunk da się wygenerować sam; rzeczy
  większe niż chunk (rzeki, drzewa) liczymy tak, żeby każdy chunk
  dostał ten sam wynik dla wspólnych miejsc.
- **Typy terenu**: generator klasyczny już się nie zmienia. Realistyczny
  zmieniał się z każdym etapem - w istniejących światach realistycznych
  niezmienione chunki dostawały nowy kształt, a zmienione przez gracza
  zostawały (na ich brzegach mogą być uskoki). Od 1.45.0 większa zmiana
  kształtu to nowy profil liczb i nowy typ terenu (`shapes.js`): dawny
  teren realistyczny (morze 48, góry do 128) został przy swoich liczbach,
  a nowe światy dostają teren 346 (`docs/teren-346.md`).
- **Wydajność**: realistyczny liczy ~3 µs na kolumnę, wygenerowanie
  chunka to ~1 ms razem ze skałami (klasyczny ~0,5 ms), w lesie z
  drzewami ~2 ms (drzewa z okolicy są pamiętane - sąsiednie chunki
  nie liczą ich od nowa), mesh ~0,2 ms.
  Szum żył lepidolitu jest liczony w punktach co 2-4 bloki i tylko
  do wysokości granitu. Każdy kolejny
  etap (rzeki, biomy, drzewa) ma się zmieścić tak, żeby cały chunk
  był gotowy w kilku ms (`/wydajnosc`, `/wydajnosc test`).
- **Profile terenu** (od 1.45.0, `src/world/terrain/shapes.js`):
  generator realistyczny ma dwa zestawy liczb - `legacy` (ten plik,
  `TerrainShape.js`: morze 48, teren do 128 - typ *Realistyczny
  (dawny)*, światy sprzed 1.47.0) i `tall` (`TerrainShapeTall.js`: morze
  96, góry do ok. 320, biomy 3 razy większe - typ *Realistyczny*, od
  1.47.0 domyślny dla nowych światów). Geology, Biomes, Rivers
  i Forests czytają liczby z `generator.shape` i poziom morza
  z `generator.seaLevel`; granice biomów, lasu, skał, śniegu i klimatu
  porównują wysokość przeliczoną na skalę starego terenu
  (`shape.toLegacy`). Nowa liczba kształtu = wpis w `TerrainShape.js`
  (stary teren) i, jeśli teren 346 ma ją inną, w `TerrainShapeTall.js`.
  Opis: `docs/teren-346.md`.
- **Wysokość świata** (do 1.43; od 1.44.0 świat ma 346 bloków, a teren
  starego profilu dalej kończy się na 128 - `docs/teren-346.md`): 128
  bloków (morze na 48). Same tablice bloków
  (`Uint16Array`) i czterech kanałów światła (`Uint8Array`) zajmują
  192 KiB na chunk 16 × 128 × 16. Przy zasięgu widzenia 384 bloków
  promień wczytywania wynosi 26 chunków: pełne koło zawiera 2121 chunków,
  czyli około 397,7 MiB tych tablic. Dla limitu suwaka 800 bloków promień
  wynosi 52 chunki: 8497 chunków i około 1593,2 MiB (1,56 GiB) tablic.
  To około cztery razy więcej, jeszcze przed siatkami, pamięcią GPU
  i pozostałymi danymi; dodatkowy pas zatrzymanych chunków także zwiększa
  rzeczywiste zużycie pamięci.
  Domyślny zasięg pozostaje bez zmian, a dalsze chunki dogrywają się
  stopniowo w budżecie klatki. Gdyby góry miały być dużo wyższe albo pamięć
  zaczęła przeszkadzać - podział chunków na sekcje 16 x 16 x 16
  (puste powietrze i lita skała bez tablic).

## Narzędzia

| narzędzie | do czego |
|---|---|
| `/mapa [warstwa] [skala]`, klawisz **M** | mapa z góry: `teren` (wysokość), `formy`, `pasy`, pola (`kontynent`, `wypietrzenie`, `erozja`, `grzbiety`, `gory`, `wyzyny`, `temperatura`, `wilgotnosc`); skala 1-32 bloki na punkt |
| `/teren [x z]` | wysokość, pas wysokości, forma, powierzchnia i wartości pól w miejscu |
| `/teren znajdz <forma> [promień] [tp]` | najbliższe miejsce z formą (np. `turnia`, `kotlina`, `zleb`, `morze`) |
| `/skaly`, `/skaly statystyki [promień]` | skały w kolumnie pod graczem; udział skał w okolicy |
| `/skaly znajdz <skała> [promień] [tp]`, `/skaly zyla [tp]` | najbliższa odsłonięta skała; najbliższa żyła lepidolitu |
| `/mapa skaly`, `/mapa przekroj` | mapa skał (pod glebą); przekrój pionowy w kierunku patrzenia |
| `/demo skaly` | odkrywka - wykop do dna świata, na ścianach widać warstwy |
| `/horyzont lod`, `/wydajnosc` | daleki teren i szybkość |
| `/mapa lasy`, `/drzewa`, `/drzewa znajdz <gatunek> [tp]` | lasy: gatunek i gęstość na mapie, drzewa w okolicy, najbliższe drzewo gatunku |

## Ustalone z Kamilem

- Góry do ~70 bloków nad morzem - na razie wystarczą (świat 128).
- Morza i lądy - zostają takie jak teraz.
- Nowe światy są domyślnie realistyczne.

- Biomy na start: łąka, las liściasty, buczyna, brzezina, bór, świerczyna,
  hala, skaliste góry, ośnieżone szczyty, mokradła, plaża i wydmy - z nowymi
  blokami (śnieg, mech, trzcina, wrzos, krokus, piaskownica, borówka,
  olcha i wierzba).
