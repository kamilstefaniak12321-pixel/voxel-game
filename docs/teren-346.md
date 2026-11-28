# Teren 346 - wyższy świat i większe biomy (projekt)

> **Stan: projekt uzgodniony z Kamilem 28.11.2026.** Etap 1 - wersja
> 1.44.0 (PR #198). Etapy 2 i 3 - kolejne wersje, każda w osobnym PR.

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

## Etap 2 - nowy teren dla nowych światów (plan)

- Nowa wersja terenu realistycznego wybierana przy tworzeniu świata;
  stare światy zostają na swoim generatorze (`generator.top = 128`,
  morze 48).
- Poziom morza zależny od świata (`generator.seaLevel` już istnieje):
  ok. 96 w nowych światach. Wszystko, co dziś czyta stałe `SEA_LEVEL`
  (pogoda, chmury, mgła, woda, biomy, rzeki), czyta poziom świata.
- Przeskalowany profil wysokości: głębokie morze, szelf, niziny, wyżyny,
  góry do ok. 320; granice skał, lasu i śniegu, warstwy skał (granit,
  bazalt, osady) do nowej głębokości.
- Chmury: dziś niskie chmury są na wysokości 210 - w nowych światach
  góry je przebiją. Do decyzji przy etapie 2: chmury wyżej albo szczyty
  w chmurach.
- Ściana pyłu (`DUST_TOP` 360) - dziś ponad dwa razy wyżej niż góry;
  przy górach do 320 trzeba ją podnieść albo zostawić szczyty nad pyłem.
- Rzeki i wodospady w wyższych górach.

## Etap 3 - biomy 3 razy większe (plan)

- Pola klimatu (temperatura, wilgotność), lasów, mokradeł i poszarpania
  granic biomów - skala ×3 w nowym generatorze.
- Mapa, `/biom znajdz`, osiągnięcia za biomy - sprawdzić zasięgi wyszukiwania.

## Luki i rzeczy do sprawdzenia

- Pamięć rośnie razem z wysokością: przy największym zasięgu pełnych
  chunków (192 bloki, ok. 600 chunków) tablice to ok. 210 MB zamiast
  ok. 140 MB. Gdyby to przeszkadzało (telefony) - podział chunków na
  sekcje 16 x 16 x 16 (puste powietrze i lita skała bez tablic).
- Pomiar wydajności był w Chrome bez karty graficznej (SwiftShader) -
  czas klatki bez zmian, ale nie na telefonie.
