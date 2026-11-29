# Teren 346 - wyższy świat i większe biomy (projekt)

> **Stan: projekt uzgodniony z Kamilem 28.11.2026.** Etap 1 - wersja
> 1.44.0 (PR #198, wydana). Etap 2 - wersja 1.45.0 (PR #199): teren 346
> jako próbny typ terenu. Chmury między górami - wersja 1.46.0. Dalej:
> etap 3 (biomy 3 razy większe) - w osobnym PR.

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

Nowy typ terenu **„Realistyczny 346 (próbny)”** (`realistic-346`,
`world/terrain/generators.js`). Na razie tylko w trybie programisty
(Menu → nowy świat → tryb *Programista* → typ terenu), bo w etapie 3
(biomy 3 razy większe) teren jeszcze się zmieni - nowe kawałki próbnego
świata nie pasowałyby wtedy do starych. W etapie 3 teren 346 stanie się
domyślny dla nowych światów, dostępny w każdym trybie.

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

## Etap 3 - biomy 3 razy większe (plan)

- Pola klimatu (temperatura, wilgotność), lasów, mokradeł i poszarpania
  granic biomów - skala ×3 w nowym generatorze.
- Mapa, `/biom znajdz`, osiągnięcia za biomy - sprawdzić zasięgi wyszukiwania.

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

- Teren 346: rzeki i jeziora mają te same liczby co w starym terenie
  (szerokość, głębokość koryta, próg wodospadu 5 bloków) - w wyższych
  górach jest więcej wodospadów. Do obejrzenia przy etapie 3.
- Teren 346: przy skali ×3 biomów w etapie 3 może się zmienić też
  szerokość pasm górskich (dziś kontynenty i wypiętrzenie mają skale
  starego terenu).

- Pamięć rośnie razem z wysokością: przy największym zasięgu pełnych
  chunków (192 bloki, ok. 600 chunków) tablice to ok. 210 MB zamiast
  ok. 140 MB. Gdyby to przeszkadzało (telefony) - podział chunków na
  sekcje 16 x 16 x 16 (puste powietrze i lita skała bez tablic).
- Pomiar wydajności był w Chrome bez karty graficznej (SwiftShader) -
  czas klatki bez zmian, ale nie na telefonie.
