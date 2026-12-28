# Arkusze tekstur — od 0.80.0

Wszystkie źródłowe grafiki PNG gry leżą w **`assets/textures/`**.
Zamiast 243 rozproszonych plików jest dziewięć arkuszy tematycznych.
Przeniesienie w 0.80.0 zachowało piksele i układ 363 tekstur świata
z 0.79.0. Kolejne wersje dopisują nowe regiony. Grafiki w dokumentacji i eksportowane
paczki dla graczy są wynikami pracy narzędzi, a nie drugim źródłem tekstur.

Od 0.85.0 atlas GPU ma 256 × 576 pikseli (36 wierszy). Dodatkowy
wiersz mieści nowe drzewa bez naruszania kafelków ani ochronnych
odstępów wcześniejszych modeli. To 16 KiB więcej pamięci RGBA;
znormalizowane UV obliczane są z aktualnych wymiarów atlasu.

Od 1.8.0 atlas GPU ma 1024 × 1536 pikseli (64 × 96 kratek): kafelki
trzynastu nowych drzew leżą w wierszach 56-63 (kolumny 16-63), a ich
arkusze kory pod wierszem 64 ([kora.md](kora.md)).

| Plik | Zawartość |
|---|---|
| `drzewa.png` | Wszystkie gatunki: kora, słoje, deski, liście, sadzonki i ich modele, owoce/dodatki drzew, opał |
| `teren.png` | Ziemia, skały, piasek, woda, budulec i powierzchnie bloków |
| `rosliny.png` | Trawy, kwiaty, roślinność rzeczna, krzaki i elementy modeli roślin |
| `przedmioty.png` | Narzędzia, przedmioty i barwniki |
| `efekty.png` | Pełne animacje pochodni, tekstura płomieni ogniska i pęknięcia bloków |
| `niebo.png` | Księżyc |
| `gracz.png` | Domyślna skórka i szablon postaci |
| `interfejs.png` | Tła, deski i ramy wszystkich motywów GUI |
| `podglady.png` | Duże ikonki modeli borówki oraz podglądy ustawień roślin |

`atlas.json` opisuje nazwę, arkusz, położenie i rozmiar każdego regionu.
Współrzędne są w pikselach, od lewego górnego rogu. Nazwy tekstur pozostają
stałe, także starsze nazwy w paczkach użytkowników. Zmiana organizacji
plików nie zmienia numerów bloków, zapisów ani własnych skórek gracza.

## Edycja

Można otworzyć odpowiedni PNG bezpośrednio w edytorze pikselowym i zmienić
wybrany region. Nie przesuwaj innych regionów ani nie zmieniaj rozmiaru
arkusza bez aktualizacji `atlas.json`. Zachowaj przezroczystość i siatkę
16 pikseli na blok; klatki animacji pozostają w swoim dotychczasowym układzie.

Pomocnicze polecenia (Python z Pillow):

```text
python tools/atlasy.py list drzewa
python tools/atlasy.py export oak_planks podglad-desek.png
python tools/atlasy.py replace oak_planks poprawione-deski.png
python tools/atlasy.py check
```

`export` tworzy roboczy wycinek, a `replace` wkleja poprawiony obrazek
do jego istniejącego miejsca. Wymiary muszą się zgadzać. Po samej edycji
PNG wystarczy ponownie uruchomić grę. Po zmianie układu manifestu wykonaj
`python tools/atlasy.py sync`, aby odświeżyć dane w kodzie.

## Drzewa

Osobny mechanizm paczek drzew został usunięty. Wszystkie gatunki
opisuje jeden katalog `src/blocks/treeCatalog.js`: nazwy, tekstury,
numery bloków, wzrost, owoce, występowanie i szablony sylwetek.
Modele proceduralne korzystają z `TreeShapes.js`. Drzewa, komendy lasów
i galerii, sadzonki, przepisy oraz odrastanie owoców działają jak wcześniej.
Dodawanie gatunku wymaga świadomego wpisu w katalogu i wolnych numerów
bloków; przypadkowy folder nie jest już automatycznie ładowany jako drzewo.

## Wczytywanie i sprawdzenie

Gra wczytuje potrzebny arkusz raz. Tekstury świata składa do tego samego
wspólnego atlasu GPU; nie dochodzą nowe materiały ani wywołania rysowania.
Animacje, skórka i powtarzane ramy GUI otrzymują wycinki o poprzednich
rozmiarach, dzięki czemu nie pobierają pikseli sąsiedniej grafiki.

`node tools/sprawdz_atlasy_tekstur.mjs` porównuje każdy kafelek z wzorcem
0.79.0 oraz sprawdza granice regionów. Gdy później celowo zmienisz wygląd,
zaktualizuj odpowiedni wzorzec po sprawdzeniu efektu w grze. Test ma wykrywać
niezamierzone podmiany, a nie blokować świadomą zmianę grafiki.

## Rysunki nakładane w grze od 1.54.3

Po złożeniu arkuszy `TextureAtlas.js` nanosi rysunki 16 × 16 z plików
`SurfaceArt.js` (materiały i lampy) oraz `ItemPixelArt.js` (przedmioty).
W 42 wariantach łąk najpierw zastępuje piksele należące do oryginalnej
palety tła trawy, zachowując kwiaty i pozostałe dodatki.

`SurfacePatterns.js` rezerwuje dla 40 materiałów po trzy dodatkowe
kafelki, obecnie w kolumnach 12–51 i wierszach 99–101 (od zera).
Przy dodawaniu arkuszy do `TextureSheetData.js` pozostaw to miejsce wolne.
Wzór wybiera mesher według współrzędnych świata i kierunku ściany.

Paczki gracza są nakładane na końcu. Własny `stone.png` zastępuje
również dodatkowe rysunki kamienia. Osobne `stone_pattern_1.png`,
`stone_pattern_2.png` i `stone_pattern_3.png` pozwalają je zróżnicować.
Skrypty `tools/paczka_tekstur.py` i `tools/wiki.py` czytają źródłowe PNG
bez warstwy naniesionej przez grę.

`node tools/sprawdz_rysunki.mjs` sprawdza zajętość atlasu, piksele
łąk i powtarzalność rysunków. `node tools/sprawdz_atlasy_webgl.mjs`
porównuje wynik w grze z oczekiwanymi pikselami i zapisuje też ujęcie
ogrodu oraz plansze przedmiotów i powierzchni.
