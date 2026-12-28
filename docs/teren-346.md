# Teren 346 - wyższy świat i większe biomy (projekt)

> **Stan: projekt uzgodniony z Kamilem 28.11.2026.** Etap 1 - wersja
> 1.44.0 (PR #198, wydana). Etap 2 - wersja 1.45.0 (PR #199, wydana):
> teren 346 jako próbny typ terenu. Chmury między górami - wersja 1.46.0
> (PR #200, wydana). Etap 3 - wersja 1.47.0 (PR #201): biomy 3 razy
> większe, teren 346 jest terenem nowych światów.

## Pasma górskie od 1.56.0

Nowy świat „Realistyczny” zapisuje identyfikator `realistic-alpine`.
Wcześniejszy `realistic-346` nadal korzysta z profilu `tall`, również
w nieodkrytych miejscach. Oba profile mają morze na Y=96 i pułap budowy
Y=345. Gość w nowym świecie potwierdza w HELLO obsługę jego generatora,
bo samodzielnie odtwarza teren z ziarna.

[TerrainShapeAlpine.js](../src/world/terrain/TerrainShapeAlpine.js)
dziedziczy klimat i poziomy wysokościowe z profilu 346. Większe skale
kontynentów i wypiętrzeń wydłużają przejścia między nizinami a górami.
Drugie pole grzbietów przebiega pod kątem do pierwszego i tworzy boczne
żebra. Ostatnie 34 bloki pod pułapem terenu łagodnie ograniczają przyrost
wysokości. Rzeki, mapa i daleki teren korzystają z tej samej rzeźby.
Nachylenie decydujące o zaleganiu śniegu jest interpolowane z siatki co
8 bloków, niezależnej od odległości od gracza.

Porównanie można powtórzyć poleceniem `node tools/sprawdz_rozleglosc_pasm.mjs`.
Test mierzy długość ciągłych odcinków od Y=168 na przekrojach wzdłuż
obu osi co 112 bloków dla ziaren 42, 13291 i 749. Pomija małe formy
terenu i wcięcia rzek. Testy `sprawdz_gory_spojnosc.mjs` i
`sprawdz_profil_gorski.mjs` sprawdzają rzeczywiste bloki, granice
chunków, daleki widok, zapis i tryb wieloosobowy.

## Co ustaliliśmy

| Pytanie | Decyzja Kamila |
|---|---|
| Wysokość świata | od 0 do 346 bloków (budować można do wysokości 345) |
| Stare światy | **zostają jak są** - stary teren; nowy limit budowania dostają wszystkie światy |
| Na co idzie nowa wysokość | **w górę i w dół**: w nowych światach morze wyżej (ok. 96) - głębokie oceany i gruba skała pod ziemią na przyszłe jaskinie i kopanie, góry do ok. 320 |
| Biomy | **3 razy większe** (las ok. 600 bloków zamiast ok. 200, klimat zmienia się co ok. 10 km) - w nowych światach |

## Etap 1 - świat 0-346 (1.44.0)

Silnik świata ma 346 bloków wysokości (`CHUNK_HEIGHT`). Teren się nie
zmienia - to fundament pod etap 2.

- **Stare światy blok w blok takie same.** Generatory realistyczny
  i klasyczny liczą góry, drzewa i krzewy z dawną granicą 128
  (`LEGACY_TERRAIN_HEIGHT`, `generator.top`). Test porównuje teren
  wygenerowany przy wysokości 346 z tym samym kodem przy wysokości 128
  (drugi proces) - także szczyty, które dawna granica ścinała.
- **Zapisy.** Stary zapis (128 warstw) wczytuje się z powietrzem powyżej
  (`Chunk.loadBlocks`, tak jak dawniej 64 → 128). Nowy zapis kończy się
  na najwyższej warstwie z jakimkolwiek blokiem (`storage/chunkLayers.js`)
  - zapisy nie rosną 2,7 raza.
- **Pamięć.** Komórka chunka bez lamp kosztuje 4 bajty zamiast 7:
  kolorowe światło lamp ma własne tablice tylko w chunkach, w których
  jakaś lampa świeci (`NO_COLOR` w `Chunk.js`). Przy domyślnym zasięgu
  (89 chunków) tablice chunków zajmują ok. 27 MB zamiast ok. 18 MB przy
  wysokości 128 (bez tej zmiany byłoby ok. 48 MB).
- **Wysokości w bajtach przeniesione na 16 bitów**: granice wody
  w kolumnie, granice nurtu rzeki, powierzchnia zapisanego chunka (daleki
  teren), dach deszczu.
- **Najwyższy teren zamiast wysokości świata** tam, gdzie chodzi
  o teren, nie o limit budowania: pogoda (zima nie dogania gracza wyżej,
  shader śniegu), wysoki widok i daleki teren z lotu.
- **Światło.** Wymiana światła nieba na styku chunków tylko do
  najwyższego bloku (wyżej jest zawsze 15); dwa chunki bez lamp nie
  wymieniają kolorowego światła.
- **Gra ze znajomymi**: protokół 2 - gra 1.43 i 1.44 nie zagrają razem.
- **Osiągnięcie** *Pod sam strop* - blok na wysokości 345.

## Etap 2 - teren 346 (1.45.0)

Nowy typ terenu `realistic-346` (`world/terrain/generators.js`).
W 1.45.0 i 1.46.0 był próbny - **„Realistyczny 346 (próbny)”**, tylko
w trybie programisty - bo w etapie 3 teren miał się jeszcze zmienić. Od
1.47.0 to zwykły **„Realistyczny”**: domyślny dla nowych światów,
w każdym trybie gry (etap 3 niżej).

- **Ten sam generator, inny profil.** Generator realistyczny czyta
  wszystkie liczby kształtu terenu z `generator.shape`
  (`world/terrain/shapes.js`): `legacy` - stary teren (TerrainShape.js,
  światy realistyczne bez zmian - test blok w blok), `tall` - teren 346
  (`TerrainShapeTall.js` - tylko liczby, które się różnią).
- **Morze na 96.** Pod nim głębokie oceany (dno do ok. y 22, ponad 50
  bloków wody na większości otwartego morza), szelf przy brzegu, niziny do
  ok. 110.
- **Góry do ok. 320.** Wyżyny wyżej (do ok. 145), pasma górskie ok. 2,6
  raza wyższe, grzbiety szersze (zbocza nie są samymi urwiskami), turnie
  i żleby głębsze. W okolicy startu najwyższe szczyty to ok. 290-320.
- **Granice biomów, lasu, skał, śniegu i klimatu zostają liczbami starego
  terenu** - wysokość nad morzem przelicza się na skalę starego terenu
  (`ALTITUDE` w `TerrainShapeTall.js`: niziny 0-14 → 0-11, wyżyny do 48 →
  28, podnóże gór 62 → 32, szczyty 230 → 86). Dzięki temu w wyższych
  górach śnieg, skały, hale i kosodrzewina leżą w tych samych częściach
  gór co dawniej: las do ok. y 190, goła skała od ok. y 200, śnieg od ok.
  y 240. Biomy, gatunki drzew i roślin, kolor trawy, rośliny nad rzekami,
  źródła rzek - bez zmian w swoich liczbach.
- **Gruba skała.** Granit ok. 50 bloków pod nizinami (dawniej ok. 35),
  bazalt na dole i pod głębokim oceanem, grubsze i mocniej pofałdowane
  warstwy osadów - pod przyszłe jaskinie i kopanie.
- **Poziom morza świata w grze** (`world/seaLevel.js`): World ustawia go
  przy tworzeniu - mgiełka z wysoka i perspektywa powietrzna, daleki teren
  (tafla morza, krzywizna z kosmosu), fale sztormowe i piana, ściana
  pyłu, kula Ziemi i jej mapa (wysokości do 346 zamiast 128), spadanie
  z kosmosu, piorun w morze.
- **Pogoda.** Temperatura spada z wysokością o 0,4 tego co w starym
  terenie na blok (`TEMP_LAPSE_SCALE`) - śnieg z pogody zaczyna się
  w podobnym miejscu gór co granica śniegu biomów. Odwilż, `/pogoda`,
  prognoza i mapa liczą temperaturę od poziomu morza świata.
- **Chmury** - w 1.45.0 zawsze nad szczytami (140 bloków wyżej niż
  w starym terenie); od 1.46.0 zachodzą na góry (niżej). Ściana pyłu do
  ok. 408.
- **Osiągnięcia** *Otchłań* (50 bloków pod wodą) i *Korona gór*
  (naturalny szczyt ponad 300).
- **Komendy** `/teren profil` (poziom morza, granice skał i śniegu,
  podstawa chmur) i `/teren szczyt [promien] [tp]` (najwyższy punkt
  w okolicy).
- Test: `tools/sprawdz_teren_346.mjs`.

## Chmury między górami (1.46.0)

Kamil: chmury jak w rzeczywistości - czasem zachodzą na góry, czasem
płyną nad nimi. Opis techniczny: `docs/pogoda.md` (Chmury).

![Pogodnie - szczyt widać z doliny; pochmurno - szczyt w chmurach; szczyt nad morzem chmur; przelotne chmury wokół góry](chmury-gory-1460.jpg)

- **Podstawa chmur zależy od pogody** (tylko teren 346): zwykle ok. 300
  (latem ok. 320, zimą ok. 275) - najwyższe szczyty sięgają chmur;
  w deszczu, mgle i przy pełnym zachmurzeniu chmury schodzą nawet do
  ok. 180 i leżą na górach; przy pogodnym niebie podnoszą się do ok. 340
  i płyną nad szczytami. W symulacji 120 dób gry przy jednym szczycie:
  ok. połowy czasu chmury nad szczytami, ok. 1/3 czasu szczyty 300+
  w chmurach, ok. 1/4 czasu chmury poniżej 250. Zmiana trwa ok. 3 godzin
  gry.
- **Chmury z głębią.** Szczyt przed chmurą ją zasłania, szczyt za chmurą
  albo w niej - ginie; z doliny widać zbocze wchodzące w chmury, ze
  szczytu - morze chmur, z którego wystają sąsiednie szczyty. Działa dla
  dalekiego terenu i bliskich chunków (także wież gracza).
- **W chmurze** bliski teren tonie we mgle, reszta w bieli; **ponad
  chmurami** świeci słońce, choć w dolinie jest pochmurno.
- Wszystkie piętra chmur są w terenie 346 o 90 bloków wyżej niż w starym
  (w 1.45.0: 140 - zawsze nad szczytami).
- Stary teren: obraz chmur bez zmian (sprawdzone zdjęciami przed i po),
  poza tym, że ponad chmurami jest teraz jasno.
- **Kamera świata sięga wierzchu gór** (poprawka w tej samej wersji). Zasięg kamery bliskiego świata
  liczył się z zasięgu widzenia w poziomie - przy terenie do 128 to
  wystarczało, ale wierzch góry albo wieży 250 bloków nad głową (albo
  dolina tyle pod szczytem) był dalej: bliskie chunki były tam ucinane
  (góry zastępował uproszczony daleki teren, a wieże gracza po prostu
  znikały - także w starych światach, luka z 1.44.0). Teraz kamera sięga
  do najdalszego rogu bliskich chunków na całej ich wysokości
  (`world/cameraRange.js`).
- Osiągnięcie *Nad morzem chmur*, komenda `/pogoda chmury [wysokość|auto]`.
- Testy: `tools/sprawdz_chmury_gory.mjs`, w prawdziwej grze
  `tools/sprawdz_chmury_gory_webgl.mjs` (wieża na placu testowym ginie
  w chmurze, wystaje nad morze chmur, mgła w chmurze).

## Etap 3 - biomy 3 razy większe (1.47.0)

Teren 346 dostał trzy razy większe biomy i stał się terenem nowych
światów. Liczby: `TerrainShapeTall.js`; test: `tools/sprawdz_biomy_x3.mjs`.

![Mapa biomów 12 × 12 km, ten sam seed: przed (1.46.0) i po (1.47.0)](biomy-x3-1470.jpg)

- **Skale pól razy trzy**: klimat (temperatura 3200 → 9600 bloków,
  wilgotność 1900 → 5700), plamy lasów i łąk (190 → 570), plamy rodzajów
  lasu (420 → 1260) i mokradeł (90 → 270). Progi zostają - lasu, łąk
  i każdego biomu jest w świecie tyle samo co przedtem (sprawdzone na
  sześciu seedach, 48 × 48 km: udziały różnią się o ułamki procenta),
  zmienia się tylko wielkość plam.
- **Co z tego wychodzi.** Typowy płat lasu jednego rodzaju ma ok.
  350-600 bloków (przedtem ok. 180-330), łąki ok. 1000 (przedtem ok.
  500-700). To ok. 2 razy w każdą stronę (4 razy większa powierzchnia),
  a nie 3: lasy i łąki dalej przecinają rzeki z mokradłami, jeziora, góry
  i brzegi morza, które zostały tej samej wielkości. Blisko połowa
  długości lasów leży teraz w odcinkach po 400 bloków i więcej (w dawnym
  terenie ok. 7%). Inny klimat jest daleko: półpustynia, sawanna i las
  deszczowy zwykle 3-7 km od startu, czasem ok. 10 km (przedtem 1-3 km);
  wszystkie biomy lądowe mieszczą się zwykle w promieniu 6-8 km od startu
  (przedtem ok. 2,5 km; 20 seedów). Góry ze śniegiem są zwykle ok.
  kilometra od startu.
- **Granice biomów** są przesuwane szumem trzy razy dalej (do 30 bloków)
  i trzy razy większymi falami; trzecia oktawa szumu (`edgeOctaves`)
  zostawia drobne strzępy przy samej granicy. Plamy kosodrzewiny - dwa
  razy większe.
- **Pasma gór i równiny** są o ponad połowę rozleglejsze (skala
  wypiętrzenia 1500 → 2400, erozji 650 → 1000): gór jest tyle samo
  (ok. 10-14% świata, szczyty dalej do ok. 320), ale w mniejszej liczbie
  większych pasm. Kontynenty, kotliny, płaskowyże, wzgórza, rzeki
  i jeziora - bez zmian.
- **Bez zmian zostają** plamy gatunków w lesie (w dużym lesie dalej
  przeplatają się dęby z lipami), kępy kwiatów, trawa, krzaki, wydmy.
- **Start w umiarkowanym klimacie** (`SPAWN_TEMPERATURE`): nowy świat
  zaczyna się tam, gdzie ciepło klimatu jest między -0,3 a 0,2 - nie
  w mrozie i nie na pustyni, bo przy tak dużych strefach szłoby się
  stamtąd kilka kilometrów. Na 300 seedach: start zwykle kilkadziesiąt
  bloków od środka świata (mediana 48), w co dziesiątym świecie dalej niż
  480, najdalej 1,5 km; przedtem 23% światów zaczynało poza tym
  przedziałem. Gdy takiego miejsca nie ma w promieniu 4 km - gdziekolwiek,
  jak dawniej.
- **Teren nowych światów.** `realistic-346` nazywa się teraz
  *Realistyczny* i jest domyślny w każdym trybie gry. Dawny teren
  (`realistic`) nazywa się *Realistyczny (dawny)* - światy sprzed 1.47.0
  zostają na nim blok w blok (test `tools/sprawdz_swiat_346.mjs`), nowy
  świat z nim da się założyć tylko w trybie programisty. Tło menu zostaje
  na dawnym terenie (ustawione widoki).
- **Komendy.** `/biom znajdz` szuka w terenie 346 trzy razy dalej
  (domyślnie 9000 bloków, najwyżej 24 000); krok szukania rośnie
  z odległością, więc trwa to sekundy. `/biom rozmiar` - jak daleko
  sięga biom, w którym stoisz. `/teren profil` mówi, jak duże są biomy.
  `/mapa ... 128` - mapa ok. 24 × 24 km, na której widać strefy klimatu.
- **Osiągnięcie** *Puszcza* - 400 bloków pieszo w głąb lasu.
- **Gra ze znajomymi**: protokół 3 - gra 1.46 i 1.47 nie zagrają razem
  (gość buduje teren u siebie z ziarna; w starszej grze teren 346 miałby
  inne biomy niż u gospodarza).
- **Rzeki w wysokich górach** (obejrzane): wodospady są 1,5-2 razy
  częstsze niż w dawnym terenie i wyższe - zwykle 7-8 bloków, co dziesiąty
  ponad 15, najwyższe ok. 40 (w dawnym: zwykle 7, najwyższe ok. 20). Na
  stromych zboczach rzeka schodzi kaskadą kilku wodospadów pod rząd.
  Zostaje tak.
- **Próbne światy z 1.45.0 i 1.46.0** (teren *Realistyczny 346 (próbny)*):
  numer terenu jest ten sam, więc nowe kawałki takiego świata mają już
  nowe biomy i pasma gór, a kawałki zmienione wcześniej przez gracza
  zostają - na ich brzegach będą uskoki. Menu to zapowiadało.

Od 1.47.0 teren 346 jest w zwykłych światach graczy. Zmiana jego liczb
zmienia niezapisane kawałki tych światów - większe zmiany kształtu terenu
powinny wchodzić jako nowy profil (`shapes.js`) i nowy typ terenu, tak jak
teraz dawny teren został przy swoim.

## Luki i rzeczy do sprawdzenia

- Chmury z głębią: na granicy bliskich chunków i dalekiego terenu chmura
  bliska nie zna głębi dalekiego terenu - w wąskim pasie (dziury między
  wczytanymi chunkami, pas przejścia przy zasięgu ponad 192) chmura może
  zasłonić daleki teren, który jest przed nią.
- Chmury z głębią: gdy kamera jest na wysokości warstwy chmur (ale poza
  chmurą), oba przebiegi liczą swoje odcinki - w Chrome bez karty
  graficznej klatka nad pełnym zachmurzeniem jest do ok. 1/3 droższa
  (z ziemi i głęboko w chmurze - bez zmian w granicach pomiaru). Nie
  mierzone na prawdziwej karcie ani telefonie.
- Podstawa chmur jest jedna dla całego nieba (z pogody przy graczu) -
  chmury na horyzoncie mają tę samą podstawę co nad głową.
- Mgła w chmurze dotyczy bloków, wody, roślin i modeli; cząsteczki
  (deszcz, śnieg, liście) rysują się po swojemu.

- Biomy 3 razy większe: skale pól są trzy razy większe, ale typowy płat
  lasu wyszedł ok. 2 razy szerszy (rzeki, jeziora, góry i brzegi tną
  płaty jak dawniej). Żeby było równo 3 razy, trzeba by powiększyć też
  kontynenty i sieć rzek - morza byłyby wtedy trzy razy szersze.
- Inny klimat jest daleko (zwykle 3-7 km, czasem ok. 10 km): osiągnięcia
  *Turysta*, *Drzewa świata* i *Smaki dalekich stron* wymagają w nowych
  światach dłuższych wypraw niż w dawnych.
- Start w umiarkowanym klimacie patrzy tylko na ciepło - świat może
  zacząć się na plaży albo na mokradłach, jak dawniej.
- `/biom znajdz` daleko (ponad 1600 bloków) szuka rzadziej - może podać
  miejsce trochę dalsze niż najbliższe i pominąć wąski biom (rzeka,
  plaża), jeśli w pobliżu go nie ma.
- Osiągnięcie *Puszcza* liczy odległość od miejsca wejścia do lasu -
  teleport w głąb lasu (`/tp`, `/biom znajdz ... tp`) też je zalicza.
- Teren 346: rzeki i jeziora mają te same liczby co w starym terenie
  (szerokość, głębokość koryta, próg wodospadu 5 bloków). Dwie rzeki
  obok siebie potrafią spadać z jednego zbocza równoległymi kaskadami.
- Etap 3 oglądany na mapach biomów, w liczbach i na zdjęciach z gry
  w Chrome bez karty graficznej; nie na telefonie.

- Pamięć rośnie razem z wysokością: przy największym zasięgu pełnych
  chunków (192 bloki, ok. 600 chunków) tablice to ok. 210 MB zamiast
  ok. 140 MB. Gdyby to przeszkadzało (telefony) - podział chunków na
  sekcje 16 x 16 x 16 (puste powietrze i lita skała bez tablic).
- Pomiar wydajności był w Chrome bez karty graficznej (SwiftShader) -
  czas klatki bez zmian, ale nie na telefonie.
