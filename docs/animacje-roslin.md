# Animacje krzaków i roślinności

Kierunek zatwierdzony przez Kamila 31 października 2026, na podstawie
jego modelu Blockbench „krzaczek borówki”. Pierwsze wdrożenie: borówka,
wersja 0.43.0. Stosować przy opracowywaniu kolejnych gatunków.

## Wygląd i zachowanie

- Pikselowe modele zachowują charakter bryłek 1/16 bloku i płaskich liści.
  Ruch może być płynny; nie musi przeskakiwać co piksel.
- Stawianie: krótki wzrost modelu i delikatne, wygasające odbicie liści.
  Podstawa pozostaje w ziemi; rdzeń krzaka nie podskakuje.
- Zbiór: owoce maleją wokół własnych środków. Nie wciągamy całej grupy
  do podstawy krzaka. Liście reagują niewielkim kołysaniem.
- Pełny ekwipunek: reakcja na dotyk i komunikat, owoce pozostają.
- Niszczenie: krótki zanik części, bez długiej pustej końcówki.
- Wzrost krzaka: płynna zmiana rozmiaru wokół podstawy, bez zmiany pozycji
  i losowego obrotu. Owoce pojawiają się łagodnie po rozwinięciu liści.
- Odrastanie: nowe owoce powiększają się w małych, przesuniętych w czasie
  grupach. Istniejące owoce nie znikają i nie zaczynają od zera.
- Neutralny początek i koniec, wygaszanie ruchu. Przy kolejnej akcji
  przejście zaczyna się od aktualnej pozy, zamiast przeskakiwać do początku.
- Spokojny wiatr działa niezależnie od krótkich reakcji na gracza.

## Reguły gry i wydajność

Stan świata zmienia się od razu po udanej akcji; animacja tylko przedstawia
wynik. Nie zmienia ilości plonu, czasu losowania wzrostu, kolizji ani
przedmiotów w ekwipunku. Zapis w trakcie animacji zawiera końcowy etap;
ponowne wczytanie pokazuje stabilną roślinę. Szybkie klikanie nie może
powielać plonu ani resetować reakcji na pełny ekwipunek w nieskończoność.

Nie twórz stale aktualizowanych obiektów/animatorów dla każdej dzikiej
rośliny. W borówce maksymalnie 12 pobliskich roślin (48 bloków) ma
tymczasowy stan animacji. Pozostałe od razu otrzymują prawidłowy etap.
Rośliny za limitem nadal rosną i dają plon; ograniczenie dotyczy tylko
przejścia, nie zasięgu widzenia roślinności.

Borówka pozostaje we wspólnej geometrii i materiale chunka. Zwykła przebudowa
po zmianie bloku przygotowuje model; potem zmieniają się tylko zakresy
wierzchołków aktywnych krzaków. Po zakończeniu zostaje końcowa poza,
bez dodatkowej przebudowy całego terenu. Złożone do zerowej powierzchni
ściany owoców usuwa następna zwykła przebudowa; nie ma już aktywnego
animatora ani pracy CPU dla tej rośliny. Te same pozycje obsługują
bliskie cienie. Zwykłe światło, mgła i wiatr pozostają wspólne ze światem.
Nie ma dodatkowego rysowania każdego krzaka. Wygenerowanie lub wczytanie
świata nie odtwarza zbiorowo animacji stawiania.

## Borówka 0.43.0

- Stawianie 0,60 s, odbicie zewnętrznych liści maksymalnie 1/16 bloku.
- Zbiór 0,64 s, owoce znikają w pierwszych 0,275 s.
- Brak miejsca 0,66 s; kolejne kliknięcia podczas reakcji jej nie restartują.
- Usunięcie 0,42 s (zamiast 1,125 s w dostarczonym pliku).
- Wzrost 1,80 s; krzak dorasta przez 1,15 s, nowe owoce narastają stopniowo.
- Identyfikatory 94–97, tempo biologicznego wzrostu, ilość owoców i zapisy
  są zgodne z wersją 0.42.0. Rośliny innych gatunków pozostają bez zmian.

Kod: `src/rendering/BlueberryAnimation.js` (krzywe i pozy),
`PlantAnimations.js` (przejścia), `ChunkMesher.js` (wspólna geometria).
Sprawdzenie: `node tools/sprawdz_animacje_roslin.mjs` oraz próba w grze.

## Rośliny z paczek (kępki i krzewy) 0.49.0

Ten sam kierunek dla wszystkich roślin z modelem z pikseli (`kepka` -
od kocanki po indygowiec i marzannę). Każdy etap ma inny model (inne
kostki), więc animacja rysuje model jednego etapu i zmienia go wokół
podstawy - roślina stoi zakorzeniona, a ugięcie rośnie z kwadratem
wysokości (pędy giną się, podstawa nie):

- Posadzenie 0,60 s: wyrasta z ok. 1/3 rozmiaru z lekkim przeskokiem
  (do ok. 106%) i wygasającym kołysaniem.
- Wzrost 1,20 s: nowy etap rośnie płynnie od wysokości poprzedniego
  (bez skoku), lekkie kołysanie.
- Zbiór 0,70 s: najpierw kwiaty (części w kolorach kwiatów, pąków
  i środka) maleją wokół własnych środków (0,24 s), potem widać etap po
  zbiorze - płynnie od wysokości poprzedniego, z lekkim ugięciem
  i kołysaniem. Zmiana modelu w połowie to jedna zwykła przebudowa
  chunka (jak przy zmianie bloku).
- Pełny ekwipunek 0,66 s: ugięcie i kołysanie, kwiaty zostają; kolejne
  kliknięcia nie restartują reakcji.
- Usunięcie 0,42 s: szybki zanik do podstawy (od obecnego rozmiaru, gdy
  roślina akurat rosła).
- Początek i koniec neutralne; koniec = model jak bez animacji.

Ten sam limit co borówka (12 roślin, 48 bloków, wspólny dla obu rodzin),
ta sama wspólna geometria chunka - bez dodatkowych obiektów i rysowania.
Kępka zmienia tylko położenie wierzchołków, normalne i wagi wiatru -
światło i cień zostają jak w modelu bez animacji (duży krzew ma kilka
tysięcy wierzchołków). 12 kwitnących indygowców naraz: ok. 3 ms na
klatkę na procesorze, zwykle animują się 1-2 rośliny.
Dywany (barwinek), porosty i huby zależą od sąsiadów - bez animacji.

Kod: `src/rendering/TuftAnimation.js` (przejścia i pozy),
`PlantAnimations.js` (rodziny: borówka i paczki). Sprawdzenie:
`node tools/sprawdz_animacje_kepek.mjs`.

## Krzaki owocowe 0.50.0

Truskawka, jeżyna, chili i leszczyna stosują te same krótkie reakcje
co borówka. Dorosłe etapy mają wspólne liście; owoce narastają osobno,
a sadzonka płynnie dorasta wokół podstawy. Wszystkie części jednego
owocu (np. zagięta papryczka wraz z ogonkiem) mają wspólny środek
skalowania i przesunięcie od wiatru. Krzak nie rozrywa owocu na kostki.

Owoc na krzaku korzysta z jednej geometrii i tych samych kolorów/UV we
wszystkich etapach (dotyczy to również borówki - jej owoc to oryginalna
kostka 1/16 bloku). Do 1.27.0 ten sam model był też ikoną w ekwipunku
i przedmiotem w dłoni; od 1.28.0 (decyzja Kamila) w ekwipunku i w dłoni
jest płaska ikonka jak u innych owoców (`tools/owoce_ikony.py`,
[styl-tekstur.md](styl-tekstur.md)).

Limit 12 aktywnych przejść jest wspólny dla borówki, pozostałych krzaków
owocowych i roślin z paczek. ID 34–49 i 94–97, plony, etapy biologicznego
wzrostu oraz zapisy pozostają bez zmian. Krzaki istniejące w zapisach
automatycznie otrzymują nowy wygląd, bez regenerowania świata.

Kod: `FruitBushGeometry.js`, `FruitBushAnimation.js`, `ModelIcon.js`.
Sprawdzenie: `node tools/sprawdz_krzaki_owocowe.mjs`.

## Krzewy w trybie prostym i półrealistycznym (1.73.0)

W trybie półrealistycznym obie strony owocu mają ten sam środek.
Owoce na wyżej położonych pędach dojrzewają pierwsze i zostają na
swoim miejscu, gdy pojawiają się kolejne. Podczas zbioru zmniejszają
się do punktu. W trybie prostym owoce są częścią rysunku krzewu,
więc przy zbiorze roślina się ugina i zmienia rysunek.

`ChunkMesher.js` przekazuje dokładne ściany aktywnego modelu do
`PlantAnimations.js`. Rodzina `CARD_BUSH` porusza wierzchołkami
tych ścian. Zmiana modelu podczas reakcji unieważnia stary zakres.
Test `node tools/sprawdz_animacje_kart.mjs` sprawdza położenie, UV,
normalne i wiatr po zakończeniu animacji, a w trakcie również
niezmienność obu sąsiednich roślin.

## Podmuchy i przechodzenie przez rośliny (1.74.0)

W **Ustawieniach → Modele** można niezależnie wyłączyć „Kołysanie na
wietrze” i „Animacje roślin”. Pierwszy przełącznik odpowiada za wiatr,
drugi za dotyk, sadzenie, wzrost i zbiór. Przy wyłączonym wietrze
przejście przez trawę wciąż odgina źdźbła. Pływające liście podążają
za falami. Huby i porosty pozostają przytwierdzone do podłoża.

- `PlantWind.js` pobiera wiatr z pogody nad graczem. Prędkość zawiera
  miejscowe porywy. Zmiana kierunku jest płynna, a przesunięcie fazy
  utrzymuje ciągłość podmuchu także daleko od początku świata.
  Cięższe korony reagują z opóźnieniem.
- `PlantContactSources.js` odczytuje pozycje gracza, gości i zwierząt
  w promieniu 15 bloków. `PlantBending.js` uwzględnia odcinek przebytej
  drogi, rozmiar i tempo ruchu. Podczas skoku lub lotu znaczenie ma
  wysokość. Po ustąpieniu nacisku pędy wracają jak tłumiona sprężyna.
- Pole obejmuje 32 × 32 bloki. Jedna próbka tekstury przechowuje ugięcie
  w dwóch osiach, wysokość i maskę kontaktu. Przy nakładających się
  śladach na jednej wysokości wygrywa silniejszy nacisk. Symulacja
  aktualizuje tylko aktywne próbki, do 30 razy na sekundę. Nie przebudowuje
  chunków, nie dopisuje danych do zapisu i nie przesuwa pól zbioru.
- Widok i cień używają tej samej funkcji wierzchołków. Podczas budowania
  mapy cieni przez kilka klatek słońce zachowuje jedną próbkę czasu,
  kierunku i kontaktów. Ognisko pobiera bieżącą próbkę dla sześciu ścian.

Testy Node obejmują kotwice, źródła kontaktu, odpowiedź na zmianę
kierunku i cienie. Próba WebGL w `tools/plant_shadow_render_checks.js`
porównuje obrys i cień w ciszy, na wietrze, przy przejściu postaci
i jeża oraz przy ruchu ponad rośliną.
