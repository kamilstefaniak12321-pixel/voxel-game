# Various Roots · wersja natywna 0.1.2

Gra voxelowa napisana w C++17. Działa lokalnie
na Windows x64 z OpenGL 3.3. Własny kod odpowiada za świat, geometrię,
oświetlenie, fizykę, ekwipunek, animacje i zapis. Biblioteka raylib
obsługuje okno, wejście, dźwięk i komunikację z GPU.

## Pierwsze uruchomienie

Rozpakuj całe archiwum i uruchom **VariousRoots.exe**. Trzymaj obok
niego katalogi `data`, `shaders`, `textures` i `sounds`. Aplikacja działa
offline. Nie wymaga instalowania Javy, Node.js ani przeglądarki.

Wybierz **Nowy świat**. Domyślne ziarno `lepidolit` prowadzi nad jezioro
u podnóża ośnieżonych grani. W trybie **Kreatywnym** wszystkie materiały
są dostępne od razu. W **Przygodzie** zacznij od zebrania drewna albo
granitu. Otwórz ekwipunek i kliknij dostępną recepturę.

| Sterowanie | Działanie |
| --- | --- |
| WASD, mysz | Ruch i rozglądanie się |
| R lub lewy Ctrl | Przytrzymaj, żeby biec |
| Spacja | Skok, wynurzanie lub lot w górę |
| Lewy Shift | Skradanie przy krawędzi, nurkowanie lub lot w dół |
| Lewy / prawy przycisk myszy | Zbierz / postaw blok. Przytrzymanie powtarza czynność |
| Środkowy przycisk myszy | Przypisz wskazany materiał do wybranego miejsca |
| 1–9 lub kółko | Wybierz miejsce na pasku |
| E lub Tab | Ekwipunek. Wybierz miejsce i kliknij materiał |
| F, T | W trybie kreatywnym przełącz lot lub przesuń porę dnia |
| Esc, F11 | Pauza / pełny ekran |

Doba trwa domyślnie 20 minut. Jeżyk chodzi za graczem na suchym lądzie
i zwija się w kulkę, gdy podejdziesz za blisko. Nie można go skrzywdzić.

### Zapisy

Na Windowsie otwórz w Eksploratorze `%LOCALAPPDATA%\VariousRootsNative\worlds`.
Osobny plik dla każdej pary **ziarno + tryb** zawiera zmiany bloków,
pozycję, godzinę, pasek oraz ekwipunek. Gra zapisuje przy pauzie, co 30 s
i na wyjściu. Ostatni poprawnie zastąpiony plik ma rozszerzenie `.bak`.
Aby wrócić do kopii, zamknij grę, zachowaj bieżący plik pod inną nazwą
i skopiuj plik kopii bez końcowego `.bak`.

**Kontynuuj** wczytuje ostatni świat. Przy co najmniej dwóch światach
pojawia się też lista **Zapisane światy**. Wpisanie w menu tworzenia
istniejącego ziarna w tym samym trybie wznawia zapis. Użyj innego
ziarna, aby zacząć od nowa.

Wersja natywna nie otwiera ani nie modyfikuje zapisów poprzedniej gry.
Ta wersja skupia się na rozgrywce jednoosobowej, eksploracji, zbieraniu,
prostym wytwarzaniu i budowaniu. Woda ma stały poziom. Na horyzoncie
widać uproszczony krajobraz, a postawione bloki i wykopy pojawiają się
w pobliżu gracza. Brakuje m.in. sieci, rozbudowanego przetrwania,
stacji rzemieślniczych, sezonów, pełnego katalogu przedmiotów i wersji
mobilnej.

### Grafika w wersji 0.1.2

Z bliska widać pojedyncze piksele tekstur 64 × 64 na blokach, liściach
i roślinach. Ikony korzystają z tych samych obrazów. Z daleka silnik
przechodzi między mniejszymi wersjami tekstur, żeby ograniczyć migotanie
w ruchu. Skały i zbocza na horyzoncie pokazują wzór danego materiału.
Odbicia na wodzie korzystają z pełnej rozdzielczości okna.

Góry, brzegi, zbocza i drzewa zachowują kształt bloków również w oddali.
Na granicy z terenem gracza każdy stopień odpowiada jednej kolumnie bloków.
Im dalej, tym więcej kolumn korzysta ze wspólnej próbki wysokości.
Zasięg widoku i format zapisów z wersji 0.1.0 pozostają bez zmian.

## Dodawanie zawartości

Edytuj kopię plików w katalogu `data` obok aplikacji i ponownie ją
uruchom. Pliki są w UTF-8. Ze źródeł edytuj `roots/data`, gdyż budowanie
ponownie kopiuje zasoby. Zmiany generatora lub modeli wpływają na bazowy
teren zapisanych światów. Przetestuj je na nowym ziarnie.

| Plik | Zakres |
| --- | --- |
| `materials.json` | Identyfikator, polska nazwa, trzy powierzchnie bloku, kolor dalekiego terenu, kolizje i dostępność w ekwipunku |
| `models.json` | Drzewa, zakres wysokości, promienie kolejnych pięter korony od czubka, rozstaw i warunki występowania kęp |
| `hedgehog.json` | Bryły tułowia, łapek i pyszczka, kolce, paleta, skala i odległość reakcji |
| `terrain.json` | Poziom morza, skala lądów i pasm, rzeźba grani, wysokość, doliny, rzeki, lasy, granice drzew i śniegu |
| `recipes.json` | Przepisy z jednym rodzajem surowca i jednym wynikiem |
| `player.json` | Prędkości, skok, grawitacja, zasięg i automatyczny krok |
| `world.json` | Ziarno, start, niebo, długość doby, widoczność, pasek, dźwięki |

Przykład dodania nowego bloku do ekwipunku i wytwarzania bez kompilacji

1. Umieść własną teksturę RGBA 64 × 64 w `textures/limestone.png`.
2. Dopisz poniższy obiekt na końcu tablicy w `materials.json`, po przecinku.

```json
{
  "id": "limestone", "name": "Wapień",
  "side": "limestone", "top": "limestone", "bottom": "limestone",
  "color": "#c0bba9", "solid": true, "placeable": true
}
```

3. Do tablicy w `recipes.json` dopisz po przecinku
   `{"input":"rock","cost":2,"output":"limestone","count":1}`.
4. Po uruchomieniu materiał będzie w ekwipunku. W Przygodzie można go
   uzyskać za dwa bloki granitu. Dźwięk domyślny to kamień.

Zachowuj identyfikatory zapisanych materiałów. Pierwszych 13 pozycji
ma ustalone znaczenie w generatorze i fizyce. Łącznie może być 256
materiałów, wliczając powietrze. Typ geometrii oraz reguły ruchu
i wytwarzania definiuje C++, a wygląd powierzchni także shadery GLSL.
W `world.json` pole `radius` przyjmuje 2 lub 3 chunki po każdej stronie,
`horizon` od 512 do 2048 bloków. Ustaw `daySeconds` na 0, żeby zatrzymać
czas o godzinie `startHour`.

W sekcji `view` pole `voxelDistances` ma domyślną wartość
`[128, 224, 432, 864]`. Są to odległości od środka bieżącego chunka,
w których rozstaw próbek w poziomie rośnie kolejno z 1 do 2, 4, 8
i 16 bloków. Wysokości pozostają całkowite. Większe progi pozwalają
zachować więcej szczegółów kosztem czasu generowania i pamięci.
Użyj czterech rosnących wielokrotności 16, zaczynając od co najmniej
128. Kolejne progi nie mogą przekroczyć odpowiednio 192, 384, 768 i 1536.

## Budowanie ze źródeł

Z katalogu głównego repozytorium, w terminalu z CMake 3.24+ i kompilatorem
C++17, np. Visual Studio 2022 z narzędziami programistycznymi dla C++.

```powershell
cmake -S roots -B roots/build -A x64
cmake --build roots/build --config Release --parallel
ctest --test-dir roots/build -C Release --output-on-failure
.\roots\build\game\Release\VariousRoots.exe
```

Dla generatora Ninja użyj `cmake -S roots -B roots/build -G Ninja`
z kompilatorem na PATH. Aplikacja powstaje w `roots/build/game`.
Pierwsza konfiguracja pobiera źródła raylib 5.5 i nlohmann/json 3.12.0
i sprawdza ich SHA-256. Dźwięki pochodzą z `assets/sounds/blocks`
w tym repozytorium. Do przenoszenia gry wystarczy kompletny katalog
z plikiem wykonywalnym, zasobami i licencjami.

Testy CTest sprawdzają teren, ruch i kolizje, wybór bloków, budowanie,
wytwarzanie, styki chunków, horyzont i zapisy na dysku. Dodaj
`-DROOTS_TEST_GRAPHICS=ON` do konfiguracji CMake, żeby włączyć też
test OpenGL. W ukrytym oknie sprawdza on zgodność kolorów po czterokrotnym
powiększeniu każdej tekstury bloku i ikony z pikselami źródłowego PNG.

`VariousRoots.exe --preview podglad` zapisuje obrazy z właściwego
renderera i sprawdza kopanie, stawianie bloku oraz przelot nad
granicą chunka. Wymaga kontekstu OpenGL. Nie korzysta z zapisów gracza.
Opcjonalne narzędzie autora tekstur `node roots/tools/textures.mjs --check`
sprawdza piksele oryginalnego zestawu. PNG są już w repozytorium.

Gra podlega dołączonej licencji PolyForm Noncommercial 1.0.0.
Licencje bibliotek w paczce to `LICENSE-raylib.txt` i `LICENSE-json.txt`.
