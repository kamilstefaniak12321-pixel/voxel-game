# Rzeki i jeziora

![Rzeka wpadająca do jeziora, jezioro przy końcu zasięgu widzenia, sieć rzek na mapie](rzeki.jpg)

Rzeki w terenie realistycznym: skąd się biorą, którędy płyną, jak
powstają jeziora i nurt. Kod: `src/world/terrain/Rivers.js`, liczby do
strojenia: `RIVERS` w `src/world/terrain/TerrainShape.js`. Plan całego
rozdziału o terenie: `docs/generator-terenu.md` (etap 3).

## Rzeki w nowych światach od 1.57.0

Teren `realistic-rivers` korzysta z gór profilu `alpine`, z morzem na
Y=96. Wcześniejsze światy zachowują wybrany generator, w tym przebieg
koryt w nieodwiedzonych miejscach. Poniższe historyczne ustawienia
dotyczą starszego terenu.

Parametry nowych koryt są w [RiverChannels.js](../src/world/terrain/RiverChannels.js).
Im dłuższa rzeka i im więcej źródeł ją zasila, tym szersze jest koryto.
Dolny bieg rozszerza się przy samym morzu. Spadek liczony na kilku
kratkach ogranicza meandry na stromych stokach. Zakola powstają przez
przesunięcie węzłów przed zaokrągleniem krzywej. Wszystkie dopływy
korzystają z tej samej pozycji połączenia. Kierunek skrętu wyznacza
stronę płycizny i podciętego brzegu.

W [Rivers.js](../src/world/terrain/Rivers.js) dopływy dostają najpierw
poziomy liczone od własnego ujścia. Na wspólnym odcinku wyższa woda
podnosi także niżej położone progi w górę biegu, aż do wyrównania.
Jeżeli drugi zbiornik zatopił pierwszą nieckę, rzeka wpływa do wspólnej
tafli. Płytkie zatoczki na niskich brzegach zależą od sąsiadujących
zalanych kratek, bez podnoszenia wody w jeziorze.

Do sprawdzenia w grze można użyć ziarna `42`. Źródło przy X=−168,
Z=−1304 zasila dwa jeziora, a potem morze w okolicy X=728, Z=312.
Test `node tools/sprawdz_splyw_rzek.mjs` sprawdza m.in. ciągłość wody
po sąsiednich blokach, przelewy i teleportację. Polecenie
`node tools/sprawdz_meandry.mjs` porównuje szerokość i krętość koryt
na łagodnych odcinkach z trzech ziaren.

## Co ustaliliśmy z Kamilem

- Rzeki **średniej wielkości** i w średniej liczbie. Później dojdą
  **rzeki główne** (dużo szersze) i **strumyki** (węższe).
- Rzeka płynie **zawsze w dół** (albo prawie poziomo, ale nigdy pod
  górę) - **wzdłuż spadku terenu**, dnem doliny, a nie w poprzek
  zbocza. Nie robi zalewisk ani wielkich ścian wody - poza
  **wodospadami** (od 0.73.0): gdzie teren opada o 5 bloków i więcej,
  rzeka schodzi piętrami (niżej, *Wodospady*).
- Kończy się w **morzu** albo w **jeziorze**. Morze ma zawsze jeden
  poziom (48), jeziora mogą być na różnych wysokościach - np. w górach
  między szczytami.
- **Meandry** (zakręty) - tylko na płaskim terenie.
- **Nurt** niesie gracza (i w przyszłości rzeczy). Rozlewanie się
  wody przy kopaniu - później, osobno.

## Jak to działa

Od 0.25.1 historia wyszukiwania przelewu i obszar wody jeziora są
rozdzielone: tafla zajmuje tylko połączone z dnem komórki poniżej jej
blokowego poziomu. Przez suche fragmenty drogi do przelewu płynie rzeka.
Zapobiega to powstawaniu oddzielnych prostokątnych basenów. Wygładzanie
brzegów zależy od faktycznej odległości od jeziora, a zanurzone dno morza
nie jest podnoszone przy ujściu rzeki.

```
makrorzeźba co 16 bloków ──► spływ: z każdej kratki do najbardziej
(teren bez wzgórz)             stromo w dół położonej sąsiedniej
                                     │
źródła (losowo, wyżej częściej) ─────┤
                                     ▼
                           bieg rzeki: w dół aż do morza;
                           zagłębienie po drodze ─► jezioro do poziomu
                           przelewu, rzeka wypływa przelewem
                                     │
                                     ▼
                           koryto: gładka krzywa przez środki kratek,
                           meandry na płaskim, poziom wody spada w dół
                           rzeki; doliny, brzegi, dno, nurt
```

1. **Makrorzeźba** - wysokość terenu tylko z dużych form (kontynent,
   wyżyny, góry, płaskowyże, depresje), bez wzgórz i pagórków
   (`RealisticGenerator.compute` z `DETAIL_MACRO`). Na niej woda nie
   utyka w każdym dołku między pagórkami - spływa dolinami.
2. **Spływ** - na siatce co `cell` (16) bloków woda z każdej kratki
   płynie do sąsiedniej (z 8), do której jest najbardziej stromo w dół.
   Dzięki temu rzeka zawsze idzie w dół zbocza, a nie w poprzek.
3. **Zagłębienia i jeziora** - kratka bez niższego sąsiada to dno
   zagłębienia. Woda wypełnia je od dna w górę (zawsze zalewa najniższą
   kratkę brzegu), aż trafi na **przelew** - kratkę niższą niż woda, z
   której woda spływa dalej (do morza albo do głębszego zagłębienia).
   Tafla jeziora jest płaska, na poziomie przelewu, a rzeka wypływa
   z jeziora przelewem. Dwa sąsiednie zagłębienia, które przelewałyby
   się jedno do drugiego, stają się jednym jeziorem. Rzeka wpływa do
   jeziora (i wypływa z niego) od miejsca, gdzie woda ma co najmniej
   2 bloki głębokości - nie urywa się na płyciźnie przed wodą.
   - płytsze niż `lakeMinDepth` (4 bloki) - bez jeziora: rzeka
     przecina zagłębienie i lekko wcina się w próg,
   - większe niż `lakeMaxCells` kratek (albo sięgające dalej niż
     1024 bloki od dna) - jezioro **bez odpływu**: rzeka tam się kończy.
4. **Źródła** - w każdym kwadracie `sourceSpacing` x `sourceSpacing`
   bloków najwyżej jedno, w losowym (ale zawsze tym samym dla seeda)
   miejscu; szansa rośnie z wysokością (`sourceChance`: od nizin do
   gór). Ze źródła liczony jest bieg rzeki aż do morza albo jeziora bez
   odpływu. Rzeki, które się spotkają, płyną dalej razem - im więcej
   źródeł powyżej, tym szersza rzeka. Źródło, z którego woda nie dociera
   do morza ani do (głębokiego) jeziora w promieniu `maxLength` bloków,
   jest pomijane.
5. **Koryto** - przez środki kratek prowadzimy gładką krzywą (zakręty
   zaokrąglone), a na płaskim terenie wyginamy ją w **meandry** (do
   `meander` bloków w bok; na spadku nie wcale). Poziom wody: kilka
   bloków poniżej makrorzeźby (`waterBelow`), nigdy wyżej niż w górze
   rzeki; do jeziora rzeka wpływa równo z taflą, do morza - na poziomie
   morza. Gdzie poziom zmienia się o blok, jest mały próg (woda spływa
   o blok niżej).
6. **Brzeg jeziora** - woda stoi w kratkach jeziora i do `LAKE_RIM`
   (6) bloków dalej, tam gdzie makrorzeźba jest poniżej tafli. Obok
   wody teren nigdy nie jest niżej niż tafla (inaczej woda stałaby
   ścianą), dalej najwyżej łagodnie opada - o blok co 2 bloki, po 8
   blokach o blok co blok. Przy przelewie to **próg**, przez który
   wypływa rzeka; dołki (dolinki, wąwozy) przy jeziorze nie schodzą
   poniżej tafli. Rzeka przy jeziorze, do którego wpływa albo z którego
   wypływa, ma poziom równy tafli i dopiero dalej opada (wznosi się) tak
   samo łagodnie - bez ściany wody na granicy jeziora. (Dwa jeziora tuż
   obok siebie na bardzo różnych wysokościach - w górach - łączy
   wodospad na rzece między nimi.)
7. **Teren przy wodzie**:
   - w pasie `bank` bloków od koryta (i nisko nad taflą jeziora)
     wzgórza i pagórki wygładzają się do makrorzeźby,
   - brzegi opadają do wody najwyżej `bankSlope` bloku na blok (niziny
     łagodnie, góry stromiej), dalej dolina rozchyla się coraz bardziej
     - na końcu nie ścina już terenu, więc nie ma progu,
   - tuż przy korycie brzeg jest **na poziomie wody** (od 0.47.1):
     blok brzegu obok bloku wody, tafla tuż pod jego wierzchem - na
     płaskim terenie płaski pas brzegu (do 2 bloków), dalej teren
     wznosi się łagodnie; w górach pas prawie znika (stromy brzeg).
     Brzeg nie jest niżej niż woda obok - o blok wyżej tylko przy
     progach na rzece (wyższa woda do 2.5 bloku w górę nurtu, także
     na innym odcinku obok) i przy wejściu rzeki do jeziora (poziom
     zmienia się tam kolumna po kolumnie) - woda nie wylewa się i nie
     stoi ścianą. (Do 0.47.0 brzeg był zawsze blok nad wodą, więc na
     płaskim terenie rzeki płynęły w "okopach" z ziemnymi wałami.)
   - koryto: najgłębsze na środku (`depth` + część szerokości), dno
     z piasku, w górach ze żwiru; brzegi to trawa (nie skała, choć
     obok jest stromo), drzewa nie rosną w wodzie ani na samym brzegu.
8. **Nurt** - kierunek: wzdłuż rzeki, siła: z jej spadku (`flow`:
   od 0,6 bloku/s na płaskim do 3,2 w górach). Chunk zapamiętuje nurt
   każdej kolumny (`chunk.flow`, w zapisie go nie ma - liczy go
   generator), gracz w wodzie płynie z nurtem (tym mocniej, im głębiej
   jest), a tekstura wody na rzece płynie w stronę nurtu.

**Wszystko zależy tylko od seeda i położenia**, więc chunki można
generować w dowolnej kolejności. Rzeki liczą się po kawałku, gdy są
potrzebne (obszary 256 x 256 bloków - przy pierwszym obszarze świata
trwa to ok. 0,3-0,6 s, potem po trochu), i zostają w pamięci. Żeby
chunk wiedział o każdej rzece, która przez niego płynie, przy
przygotowaniu obszaru liczymy wszystkie źródła bliżej niż
`maxLength` + zapas - dlatego rzeka nie może być dłuższa.

**Daleki teren** pokazuje rzeki i jeziora w kratkach do 32 bloków
(rzeka węższa niż kratka i tak ją zalewa - inaczej z daleka by znikała);
dalej - bez rzek. Wierzch dalekiej wody jest na wysokości powierzchni
bliskiej wody (trochę poniżej bloku), a bliska woda tuż przy końcu
prawdziwych chunków robi się nieprzezroczysta w kolorze dalekiej wody
(`waterMaterial` w `BlockRenderData.js`) - tam pod nią nie ma już
narysowanego dna, więc przez wodę widać by jasny pas nieba.

## Wodospady (0.73.0)

Poziom wody liczony jest dla kratek co 16 bloków. Gdy między sąsiednimi
kratkami spada o `waterfall` (5) bloków albo więcej, rzeka nie schodzi
po małych progach: w wyższej kratce woda stoi płasko aż do krawędzi
(połowa drogi między kratkami), w niższej zaczyna płasko od razu na
dole (`addCurve`). Krawędź trafia do listy wodospadów obszaru
(`zone.falls`: miejsce, kierunek nurtu, poziom wody nad i pod nim).
Kilka stromych kratek po kolei daje kilka pięter - wodospad pod
wodospadem.

- **Skała wodospadu** - brzeg tuż obok krawędzi (w zasięgu wody
  wyższego odcinka) jest o blok wyżej niż górna woda, więc woda nie
  wylewa się na boki, tylko spada korytem.
- **Sadzawka** (`pool`) - w dół nurtu od krawędzi misa szersza od
  koryta o `poolWiden` (1,5 bloku + 0,25 na blok spadku, najwyżej 4)
  i głębsza o `poolDepth` (1,5 + 0,3 na blok spadku, najwyżej 4), z wodą
  na poziomie dolnej rzeki; wokół niej brzeg nie niżej niż jej woda.
- Samą spadającą wodę robi symulacja wody (0.72.0): górne źródło przy
  krawędzi ma obok pustkę nad dolną wodą, więc woda wylewa się i spada.
  Spadająca woda liczy bloki spadku - szybsza tekstura i rozbryzg na
  dole (`docs/wodospady-0.73.0.md`).

`/rzeka wodospad [tp]` - najbliższy wodospad (do 1024 bloków).

## Liczby (RIVERS w TerrainShape.js)

| liczba | co robi |
|---|---|
| `cell` | siatka spływu (bloki) |
| `sourceSpacing`, `sourceChance` | ile źródeł (mniej odstępu, większa szansa = więcej rzek) |
| `maxLength` | najdłuższa rzeka (w linii prostej od źródła) |
| `minLength` | najkrótsza rzeka (kratki) - krótsze się nie tworzą |
| `lakeMinDepth`, `lakeMaxCells` | od jakiej głębokości zagłębienie jest jeziorem; największe jezioro |
| `LAKE_RIM`, `lakeRamp` (w `Rivers.js`) | jak daleko woda jeziora sięga w kratki brzegu; jak łagodnie opada teren za jego wodą |
| `halfWidth`, `widthPerSource` | szerokość koryta (połowa) przy źródle i największa; o ile szersza po połączeniu |
| `depth`, `waterBelow` | głębokość koryta; o ile woda jest poniżej terenu |
| `bankSlope`, `bank` | jak stromo opadają brzegi (niziny, góry); pas wygładzonych wzgórz |
| `meander`, `meanderScale`, `meanderSlope` | meandry: jak daleko w bok, co ile bloków zakręt, od jakiego spadku rzeka płynie prosto |
| `flow`, `flowSlope` | nurt: najwolniejszy i najszybszy, jak zależy od spadku |
| `waterfall` | od jakiego spadku poziomu wody między kratkami jest wodospad |
| `poolWiden`, `poolDepth` | sadzawka pod wodospadem: o ile szersza i głębsza (najmniej, na blok spadku, najwięcej) |

W `src/config.js`: `RIVER_PUSH` (jak mocno nurt niesie gracza),
`RIVER_TEXTURE` (jak szybko płynie tekstura), `WATER_FLOW_MAX`.

Najwygodniej stroić tak: zmienić liczbę, odświeżyć grę, `/mapa teren 16`
(rzeki jasnoniebieskie, jeziora niebieskie) i `/rzeka statystyki`.

## Komendy

| komenda | co robi |
|---|---|
| `/rzeka` | nurt tam, gdzie jesteś, i dokąd płynie stąd woda (do morza / jeziora, ile bloków, przez ile jezior); poza rzeką - najbliższa rzeka |
| `/rzeka znajdz [tp]` | najbliższa rzeka (z teleportem nad brzeg, twarzą do wody) |
| `/rzeka jezioro [tp]` | najbliższe jezioro, do którego wpływa rzeka |
| `/rzeka nurt <0-3>` | jak mocno nurt niesie gracza (0 - wcale) |
| `/rzeka statystyki` | ile rzek, źródeł, jezior policzono dotąd |
| `/teren znajdz rzeka tp`, `/teren znajdz jezioro tp` | to samo przez `/teren` |
| `/mapa teren 16`, `/mapa formy` | rzeki i jeziora na mapie (formy: *rzeka*, *jezioro*) |

Osiągnięcie *Spływ* - daj się ponieść nurtowi rzeki przez 100 bloków.

## Istniejące światy i poprawki generatora

Przyczyny napraw, porównanie obrazu i pomiary RTX 3050:
[sprawdzenie wersji 0.25.1](rzeki-0.25.1.md).

Poprawki koryt i ujść dotyczą terenu **Realistycznego**.
Po ponownym wejściu do świata nietknięte obszary powstają z bieżącego
generatora, także jeśli gracz już je wcześniej odwiedził. Samo oglądanie
terenu nie zapisuje jego bloków na stałe.

Chunk zmieniony przez gracza jest zapisany w całości: obejmuje budowle,
wykopy, wodę i dawne podłoże. Aktualizacja zachowuje wszystkie te bloki;
nie usuwa zapisów ani nie odtwarza takiego chunka od nowa. Dlatego stare
koryto może pozostać wewnątrz zmienionego chunka, a na jego granicy może
pojawić się uskok względem poprawionego terenu. Zapis nie rozróżnia
pojedynczych edycji od dawnego podłoża, więc nie da się automatycznie
wymienić samej rzeki z gwarancją zachowania budowli i wykopów.

Daleki widok również respektuje zapisane bloki. Nurt jest wyliczany
osobno z generatora; nie zmienia zapisanej geometrii. Typ klasyczny
pozostaje bez zmian. Regresję ochrony zapisów sprawdza
`node tools/sprawdz_rzeki_zapisy.mjs`.

## Czego jeszcze nie ma (dalej)

- **Roślinność rzeczna** — po sprawdzeniu napraw koryt, ujść i kwadratowych
  odcinków zaplanujemy trzy strefy: rośliny na brzegach, zanurzone w rzece
  oraz pływające na powierzchni. To kolejny etap, bez dodawania roślin
  przy okazji obecnej naprawy generatora.

- **Rzeki główne** (szerokie, z rozlewiskami przy ujściu) i **strumyki**
  (wąskie, od źródeł w górach) - kolejne warstwy z tymi samymi zasadami.
- **Rozlewanie się wody** - woda płynąca do wykopanych dołów, nurt
  z poziomów wody (dziś nurt jest z generatora, woda stoi).
- **Wodospady** na stromych progach, **ujścia** (estuaria, delty).
- Rzeki nie zmieniają się w chunkach zmienionych przez gracza - zostaje
  zapisany stan; nurt jest liczony z generatora.
- Rzeki w terenie klasycznym - nie będzie (klasyczny się nie zmienia).
