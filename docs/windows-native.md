# Various Roots na Windows x64

Rozpakuj cały ZIP do osobnego katalogu i otwórz **Various Roots.exe**.
Zachowaj obok foldery `game` i `runtime`. Gra ma własne okno, działa
bez instalacji Node.js, Electron, WebView i serwera HTTP. Wymaga
64-bitowego Windows i sterownika karty obsługującego OpenGL 4.2.
Internet jest potrzebny tylko do gry ze znajomymi.

## Pierwsze uruchomienie

- **Graj** otwiera listę światów albo formularz tworzenia pierwszego świata.
- **WASD** porusza postacią, mysz rozgląda się, **Spacja** skacze,
  **R** przyspiesza i **Shift** pozwala się skradać.
- **E** otwiera ekwipunek, **M** mapę, **C** status, **N** narzędzia,
  **L** księgę osiągnięć, a **T** czat. Polecenia zaczynają się od **/**.
- **F5** zmienia kamerę, **F11** przełącza pełny ekran, **F2** zapisuje PNG
  w `%LOCALAPPDATA%\Various Roots Native\Zrzuty`.
- **Esc** zamyka otwarty panel lub wstrzymuje rozgrywkę. Wyjście do menu
  i zamknięcie okna zapisują świat. Gospodarz podtrzymuje połączenie
  podczas pauzy. Udostępnianie wymaga wybrania opcji w menu pauzy.

## Zapisy i wygląd

Dane gry są w `%LOCALAPPDATA%\Various Roots Native`. Dotychczasowe
światy można skopiować przy pomocy `import.cmd`. Opis znajduje się w
[zapisy-windows.md](zapisy-windows.md). Do nowego folderu gry można
zawsze wrócić po aktualizacji, bo profile są oddzielone od plików EXE.

Przeciągnij na główne menu paczkę tekstur ZIP i uruchom ponownie grę.
Skórkę gracza wczytasz, upuszczając plik PNG o rozmiarze 64 × 64 lub
64 × 32 piksele. W razie problemu sprawdź `last-run.log` w katalogu danych.
Ta edycja jest przenośna. Aktualizację instaluje się przez rozpakowanie
nowej paczki do oddzielnego folderu.

## Budowanie ze źródeł

Użyj Node.js 24 x64 od wersji 24.4 oraz LLVM-MinGW z programami
`clang++.exe` i `windres.exe` na PATH albo ustaw zmienną `LLVM_MINGW`
na główny katalog tego zestawu. W katalogu repozytorium wykonaj

```powershell
npm.cmd ci --prefix native
npm.cmd start
npm.cmd run test:native
npm.cmd run dist:native
```

Skrypt buduje EXE z ikoną i numerem wersji, kopiuje zasoby i wymagane
biblioteki, przygotowuje atlas ikon, uruchamia test na kopii gry i pakuje
ją w `dist`. Licencję odpowiedniej wersji Node pobiera ze źródeł projektu.
W kompilacji offline można podać ścieżkę do pobranej licencji przez
`NODE_LICENSE`. Katalog wynikowy i plik ZIP są wypisywane po teście.

## Architektura

Kod świata, modele, shadery Three.js i mechanika są wspólne z poprzednią
wersją. Node.js uruchamia moduły gry i wątki generowania terenu. GLFW
obsługuje okno oraz wejście, a OpenGL rysuje scenę na GPU. Warstwa zgodności
adaptuje wywołania interfejsu WebGL używanego przez Three.js do OpenGL.
Skia rysuje menu i HUD. Dźwięk jest odtwarzany przez natywny moduł audio.
Połączenia z graczami korzystają z PeerJS i libdatachannel.

Starsze wydania i ścieżki kompilacji dla Androida i Electron pozostają
w repozytorium. Windowsowy ZIP nie zawiera środowiska Electron.
Opcjonalny import starszych światów korzysta z osobnej kopii starej gry.
