# Światy w wersji Windows od 1.75.0

Nowa gra przechowuje dane w `%LOCALAPPDATA%\Various Roots Native`. Światy,
stan postaci i zmienione bloki są w `worlds.sqlite`. Ustawienia, skórka
i osiągnięcia trafiają do `preferences.sqlite`. Własna paczka tekstur
i przeskalowane obrazy trafiają do `textures.sqlite`. Aby zrobić kopię zapasową,
zamknij grę i skopiuj cały katalog, także ewentualne pliki `-wal` i `-shm`.

## Przeniesienie światów ze starszego EXE

1. Zachowaj poprzedni folder gry z plikiem `Various Roots.exe`, np. z wersji
   1.74.0. Zamknij obie wersje i rozpakuj nową do osobnego katalogu.
2. Obok nowego `Various Roots.exe` uruchom **import.cmd**. Jeśli narzędzie
   nie znajdzie starej gry w sąsiednim katalogu `Various Roots`, wklej pełną
   ścieżkę do starego pliku EXE. Wskaż tylko własny, zaufany egzemplarz gry.
3. Sprawdź pokazane ścieżki i wpisz **TAK**. Inna odpowiedź anuluje operację.
   Poczekaj na podsumowanie, zamknij okno i uruchom nową wersję.

Narzędzie tworzy tymczasową kopię danych z `%APPDATA%\Voxel Game`. Tylko przy
imporcie używa kopii starego środowiska Electron do odczytu IndexedDB.
Potrzebne jest dodatkowe miejsce na kopię profilu, środowiska i przenoszone
światy. Gra uruchamia się niezależnie od tego narzędzia.

Import zachowuje identyfikatory światów. Każdy świat trafia do bazy
w osobnej transakcji razem z blokami. Istniejące identyfikatory są pomijane,
więc można powtórzyć niedokończone kopiowanie. Ustawienia, skórka, osiągnięcia
i stan książki przepisów są przenoszone tylko wtedy, gdy danej pozycji
brakuje. Aby zachować dawne ustawienia, najlepiej wykonać import przed
pierwszym uruchomieniem nowej gry. Późniejsze zmiany w obu wersjach pozostają
oddzielne. Import pomija pobierane paczki tekstur, pamięci podręczne i logi.
Dotyczy profilu gry na Windows, bez zapisów z telefonu i zewnętrznych przeglądarek.
Własne tekstury możesz wczytać ponownie. Przeciągnij jeden plik ZIP
na menu główne, poczekaj na potwierdzenie i uruchom grę ponownie.
Maksymalny rozmiar paczki przed rozpakowaniem i po nim to 512 MiB.
Pojedynczy obraz PNG może mieć do 16 777 216 pikseli, np. 4096 × 4096.
Opis formatu znajduje się w [instrukcji paczek tekstur](paczki-tekstur.md).

## Wersja źródłowa

W katalogu repozytorium można też uruchomić narzędzie bezpośrednio
w PowerShell, korzystając z Node.js 24.22.0.

```powershell
node tools/importuj_swiaty.mjs "$env:APPDATA\Voxel Game" "$env:LOCALAPPDATA\Various Roots Native" "..\Various Roots\Various Roots.exe" --ask
```

Testy korzystają wyłącznie z tymczasowych, sztucznych profili. Drugi test
wymaga poprzedniej wersji EXE lub instalacji zależności deweloperskich
Electron w głównym katalogu. Ścieżkę do starego EXE można podać jako argument.

```powershell
node tools/sprawdz_natywny_zapis.mjs
node tools/sprawdz_import_swiatow.mjs "..\Various Roots\Various Roots.exe"
```
