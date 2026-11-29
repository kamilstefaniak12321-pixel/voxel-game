# Skrzynia

Po otwarciu skrzyni u góry widać jej **27 miejsc w trzech rzędach po dziewięć**.
Niżej znajdują się plecak i pasek szybkiego wyboru gracza. Każdy stos ma
własne pole i można go wyjąć od razu. Obramowanie okna ma ten sam rysunek
i kolor desek co drewno użyte do wykonania skrzyni.

![Okno skrzyni z miejscami na zapasy u góry i ekwipunkiem gracza poniżej](skrzynia.png)

[Widok ciemnej skrzyni na telefonie](skrzynia-telefon.png)

## Wykonanie i otwieranie

Ułóż **cztery deski jednego gatunku** w kwadrat 2 × 2. W grze są
33 odmiany skrzyń, między innymi dębowa, brzozowa, wiśniowa i sekwojowa.
Postawiona skrzynia jest zwrócona zamkiem w stronę gracza. Otwórz ją
prawym przyciskiem myszy lub stuknięciem. W świecie podniesie się wieko.
Kucnięcie z blokiem w dłoni pozwala postawić blok obok skrzyni.

![Przykładowe odmiany skrzyń z różnych desek](skrzynie-z-desek.jpg)

## Przenoszenie przedmiotów

| Czynność | Jak to zrobić |
| --- | --- |
| Przenieś stos na wybrane pole | Kliknij lub stuknij stos, potem pole docelowe w skrzyni, plecaku albo na pasku. |
| Podziel stos | Kliknij stos prawym przyciskiem myszy, żeby wziąć połowę. Trzymając stos, kliknij prawym przyciskiem na polu docelowym, żeby odłożyć jedną sztukę. |
| Szybko przenieś stos | Przytrzymaj Shift i kliknij stos. Ze skrzyni trafi do gracza, a z ekwipunku do skrzyni. |
| Szybko przenieś stos na ekranie dotykowym | Włącz **Przenoś stos** i stukaj stosy do przeniesienia. Ponowne stuknięcie przycisku przywraca ręczne układanie. |
| Zamknij skrzynię | Użyj przycisku zamknięcia. Na komputerze możesz też nacisnąć Esc. |

Jeśli po drugiej stronie jest za mało miejsca, przy szybkim przenoszeniu
pozostałe sztuki zostają na polu źródłowym. Żeby rozbić skrzynię,
najpierw wyjmij z niej wszystkie przedmioty.

## Starsze światy

Po wczytaniu starszego zapisu stosy z dawnego spodu i wierzchu trafiają
na oddzielne pola. Nawet w całkowicie zapełnionej dawnej skrzyni
mieszczą się wszystkie 24 stosy i zostają trzy wolne miejsca.
Zawartość skrzyń jest zapisywana razem ze światem.

## Pliki

| Plik | Co robi |
| --- | --- |
| `src/blocks/chest.js` | Rejestruje odmiany drewna, tekstury oraz cztery kierunki ustawienia skrzyni. |
| `src/game/ChestState.js` | Przechowuje stosy, obsługuje przenoszenie i odczytuje skrzynie ze starszych zapisów. |
| `src/game/Chests.js` | Otwiera skrzynię pod wskazaną pozycją, zapisuje zawartość i sprawdza, czy można ją rozbić. |
| `src/rendering/ChestGeometry.js` i `src/rendering/ChestRenderer.js` | Rysują model skrzyni w świecie i poruszają wiekiem. |
| `src/ui/InventoryScreen.js` | Wyświetla pola skrzyni i ekwipunku oraz obsługuje przenoszenie stosów. |
| `assets/textures/drzewa.png` | Zawiera tekstury modeli skrzyń, oznaczone w atlasie jako `chest` i `chest_<drewno>`. |

## Sprawdzanie

- `node tools/sprawdz_skrzynie.mjs` sprawdza zasady przechowywania,
  zapis, kierunki, przepisy i model skrzyni.
- `node tools/sprawdz_motyw_gui_webgl.mjs` sprawdza okno ekwipunku
  i skrzyni w przeglądarce.

## Dalej

- Wieka i zawartość innych pojemników (beczka, piec z ogniem w środku).
- Miejsca na ubrania, plecaki i paski obok postaci (plecak może dawać
  więcej miejsca).
