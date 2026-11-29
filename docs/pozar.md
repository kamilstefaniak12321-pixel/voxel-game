# Pożar (1.43.0, 1.48.0, 1.49.0)

Część E projektu drewna ([drewno.md](drewno.md), rozdział 7).
**1.43.0: płonące drzewa. 1.48.0: sucha trawa i odrastanie po pożarze.
1.49.0: płonie każda roślina na trawie, a ogień pali się też bez gracza.**
Ogień z natury (piorun, iskry z ogniska, meteoryt) - w następnej wersji.

![Pożar](pozar-1430.jpg)

## Zasada

Ogień **nie chodzi po pojedynczych blokach, tylko po drzewach**. Drzewo
się zajmuje, przez 20-60 sekund płonie mu korona (liście znikają od
dołu do góry), potem zostaje po nim jedno z trzech.

| Wynik | Kiedy | Drzewa |
|---|---|---|
| **Popiół** - drzewo znika, na ziemi zostaje warstwa popiołu | cienki pień, żywica; każde młode drzewko (do 5 kłód) | kosodrzewina, jukka, brzoza, osika, wierzba |
| **Zwęglony kikut** - liście spalone, stoi czarny pień | średnie drzewa | świerk, jodła, sosna oścista, buk, lipa, klon, jabłoń, wiśnia, olcha, jakaranda |
| **Przeżywa** - traci dolną trzecią część liści, pień cały | gruba kora; każde drzewo z pniem 2 × 2 i grubszym | sosna, modrzew, cedr, araukaria, eukaliptus, dąb, akacja, oliwka, palma, miłorząb, dracena, sekwoja, cypryśnik, namorzyn, puchowiec, banian |

**Baobab** jest nasiąknięty wodą - nie zapali się nigdy.

## Skąd ogień

- **Gracz**: starter ognia trzymany **5 sekund** (PPM) na pniu albo
  liściach żywego drzewa - albo **na trawie** (blok trawy albo roślina
  na nim; od 1.48.0). Gdy się nie da (deszcz, mokro, baobab, za mało
  trawy), gra mówi to od razu.
- Komenda `/pozar podpal` (drzewo albo trawa pod celownikiem).
- **Natura** (od 1.50.0, tylko przy pożarach „pełnych"): piorun, iskry
  z ogniska, meteoryt - rozdział *Ogień z natury* niżej.

## Jak się szerzy

Co sekundę płonące drzewo może zapalić sąsiada: pień do 5 bloków plus
promień płonącej korony (najwyżej 5), z wiatrem jeszcze 3 bloki dalej. Szansa zależy od:

- **gatunku sąsiada**: iglaste i eukaliptus łatwo (×1,2-1,8), zwykłe
  liściaste ×0,7-1, drzewa mokradeł i lasu deszczowego ×0,25-0,5,
- **pory roku**: lato ×1,3, jesień ×1, wiosna ×0,9, zima ×0,4,
- **wiatru**: z wiatrem do 2,5 raza łatwiej i dalej, pod mocny wiatr
  prawie wcale,
- **wody**: w deszczu nic się nie zajmuje, a **płonące drzewa gasną**
  (zostają takie, jakie były w tej chwili); na mokrej ziemi po deszczu
  ogień ledwo się trzyma,
- **odległości**: im dalej, tym trudniej. Pas bez drzew go zatrzymuje.

Liczby: `src/blocks/fireTraits.js`.

## Sucha trawa (1.48.0)

Poza drzewami ogień chodzi po **płatach trawy**: kwadratach 4 × 4 bloki.
Płat się zajmuje, przez **6-14 sekund** płonie niskim płomieniem,
a potem zostaje po nim **spalona ziemia**.

![Płonąca łąka i pogorzelisko po półtorej minuty](pozar-trawa-1480.jpg)

- **Co płonie**: bloki trawy i **każda roślina, która na nich stoi**
  (od 1.49.0, decyzja Kamila): trawy, paprocie, kwiaty, zioła z paczek
  roślin, sadzonki drzew, krzaki z owocami, suche gałęzie. W 1.48.0
  zostawało to, co daje plon albo rośnie dalej. Pole (rozgrzebana
  ziemia) się nie pali - uprawy na polu są bezpieczne.
- **Paliwo** płatu: ile z 16 pól to trawa i ile stoi na niej roślin (6
  i więcej to pełne paliwo). Sama murawa bez roślin pali się słabo.
- **Suchość trawy** = pora roku (jak przy drzewach: lato ×1,3, zima
  ×0,4) × deszcz i mokra ziemia × klimat miejsca × śnieg. Zwykła łąka ma
  klimat 0,6, sawanna i półpustynia ok. 0,9-1,1, wilgotne strony 0,3-0,5.
  Poniżej 0,2 trawa się nie zajmie. `/pozar` pokazuje suchość tam, gdzie
  stoisz.
- **Jak się szerzy**: co sekundę płonący płat może zapalić każdy z ośmiu
  sąsiednich (po przekątnej trudniej). Szansa = 0,05 × paliwo sąsiada ×
  suchość × wiatr (jak przy drzewach: z wiatrem do 2,5 raza łatwiej, pod
  wiatr prawie wcale). W gęstej trawie latem ogień idzie sam, w rzadkiej
  i zimą gaśnie po kilku płatach.
- **Trawa i drzewa**: płonący płat zapala drzewa, które w nim stoją
  (szansa 0,07 na sekundę × łatwość gatunku × pora roku × mokro),
  a płonące drzewo - trawę pod koroną.
- **Co zatrzymuje ogień**: woda, piasek, skała, goła ziemia, pole,
  ściółka w lesie (tam ogień idzie już po drzewach), śnieg, deszcz
  (gasi płat w tej chwili - zostaje wypalony w części), mokra ziemia.
- **Zasięg**: ogień w trawie niesie się najwyżej **16 płatów (64 bloki)
  od miejsca zapłonu** - także wtedy, gdy po drodze przeszedł przez
  drzewa. Jeden pożar nie wypali całej krainy: największa plama to kilka
  tysięcy bloków.

Na prawdziwym terenie (łąka przy środku świata, bez wiatru, gęsta trawa):
zimą pożar to 1-8 płatów; latem zwykle kilka-kilkanaście, ale co któryś
raz ogień rozlewa się po całej gęstej trawie w zasięgu (ok. 300 płatów,
ok. 5000 bloków, półtorej minuty).

## Ogień bez gracza (1.49.0)

Do 1.48.0 ogień, od którego gracz odszedł, **czekał w miejscu**, aż gracz
wróci. Teraz pali się dalej - w uproszczony sposób:

- Gra trzyma w pamięci tylko teren wokół gracza. Gdy płonące drzewo albo
  płat trawy z niego wypada - albo gdy ogień przeskakuje na sąsiada,
  którego teren nie jest wczytany - trafia na **listę ognia poza
  terenem** (`away`, najwyżej 400 wpisów).
- Gdy ten teren znów się wczyta (gracz wraca albo przechodzi obok), ogień
  z listy **dopala się szybko**: drzewo w 3 sekundy, płat trawy w 2.
  Dokąd poszedł dalej, rozstrzyga się od razu, z taką szansą, jakby płonął
  cały swój zwykły czas. Kolejne drzewa i płaty też dopalają się szybko,
  więc pożar w kilka-kilkanaście sekund dochodzi tam, dokąd doszedłby
  sam. Gracz zastaje pogorzelisko albo końcówkę pożaru.
- Bliżej niż 48 bloków od gracza ogień z listy płonie **zwyczajnie** -
  nic nie znika mu sprzed oczu.
- Jeśli w chwili powrotu pada tam deszcz, ogień z listy gaśnie.
- Zasięg ognia w trawie (64 bloki od zapłonu) liczy się dalej.
- **Lista jest w zapisie świata razem z tym, co płonie w chwili zapisu**:
  po wyjściu z gry w trakcie pożaru i powrocie ogień płonie dalej.
- `/pozar` pokazuje, ile ognia czeka poza terenem; `/pozar zgas` gasi
  także ten.

## Ogień z natury (1.50.0)

Działa tylko przy ustawieniu **pełne** - a to jest ustawienie nowych
światów (do wyboru przy tworzeniu świata). Światy założone przed 1.50.0
zostają przy „tylko od gracza", dopóki gracz sam tego nie zmieni
(`/pozar ustaw pelne`). U gościa w grze ze znajomymi ognia z natury nie
liczy się wcale - robi to gospodarz.

### Piorun

- Liczy się piorun, który uderza w ziemię (te same błyskawice, które
  widać i słychać - `game/Thunderstorm`).
- **6 na 10** takich piorunów próbuje coś zapalić: najwyższe drzewo
  w promieniu **5 bloków** od uderzenia (jego czubek), a gdy drzewa nie
  ma - trawę w miejscu uderzenia.
- **Drzewo trafione piorunem zajmuje się zawsze** (od 1.51.1) - także
  w deszczu i mokre; tylko baobab nie. W deszczu płonie **25 sekund**,
  potem deszcz je gasi; ogień w deszczu się nie szerzy. Trafione drzewo
  traci dół korony albo - cienkie - spala się, zależnie od tego, ile
  zdąży.
- **Trawa** słucha zwykłych zasad: w deszczu i na mokrym się nie zajmie.
  Prawdziwy pożar od pioruna zdarza się więc na skraju burzy.
- Piorun w teren niewczytany niczego nie zapala.
- **Jak często** (pomiar w grze, 1.51.1): w 160 minutach burzy nad
  graczem było 47 błyskawic, z tego 16 w ziemię, a 1 w teren wczytany
  (zasięg widzenia 96 bloków). Trafione drzewo to rzadki widok - raz na
  burzę albo rzadziej.

### Iskry z ogniska

- Iskrami sypie polano, które właśnie się pali, jeśli jego drewno
  strzela iskrami (`sparks` w `woodTraits`: modrzew 3, świerk
  i eukaliptus mniej, liściaste 0).
- Potrzeba **suszy** (suchość trawy przy ognisku co najmniej 0,45)
  i **wiatru** (co najmniej 2 m/s). W deszczu - nigdy.
- Szansa na sekundę: `0,004 × iskry × wiatr/8 × suchość` (wiatr liczony
  najwyżej do 8 m/s, suchość do 1,3). Modrzew w pełną suszę przy wietrze
  8 m/s: iskra średnio co ok. 80 s; sosna - trzy razy rzadziej.
- Iskra leci **z wiatrem 2-6 bloków** i spada na drzewo (liście albo
  pień w tej kolumnie) albo w trawę. Czy coś się zajmie, rozstrzygają
  zwykłe zasady zapłonu.
- **Bezpieczne ognisko**: stoi nie na ziemi (kamień, piasek, żwir...)
  albo ma wokół siebie **krąg z kamieni** - co najmniej 6 z 8 sąsiednich
  pól zajętych pełnym blokiem o dźwięku kamienia (kamień, granit,
  bruk...). Z takiego ogniska iskry nie lecą wcale.
- Gdy ognisko jest groźne, a gracz stoi obok, gra ostrzega - raz na
  ognisko. Gdy iskra coś zapali, a gracz jest bliżej niż 24 bloki - mówi
  to.

### Meteoryt

- Po uderzeniu: każde drzewo w promieniu **12 bloków** od krateru zajmuje
  się z szansą 6 na 10, a trawa - w 10 losowych miejscach wokół krateru
  (6-12 bloków od środka). Zwykłe zasady: w deszczu i na mokrym nic.
- Meteoryt przywołany komendą `/meteor` zapala tak samo.

## Bezpieczniki

- **Budowle nie płoną.** Ogień bierze tylko żywe drzewa (pień z koroną,
  stojący na ziemi - to samo rozpoznanie, co przy ścinaniu) i trawę
  z tym, co na niej rośnie. Ściana z pni, deski, płoty, leżące pnie,
  skrzynie, pola i uprawy na polach - nic z tego.
- **Ustawienie świata**: `/pozar ustaw wylaczone | gracz | pelne`.
  **Nowy świat ma „pełne"** (od 1.50.0; wybór przy tworzeniu świata -
  przycisk *Pożary*). Świat założony wcześniej zostaje przy „tylko od
  gracza". „Pełne" to ogień także z natury: pioruna, iskier z ogniska
  i meteorytu.
- **Najwyżej 40 płonących drzew i 48 płatów trawy naraz.**
- **Zasięg ognia w trawie: 64 bloki** od miejsca zapłonu.
- Spalone drzewo i wypalony płat nie zajmą się ponownie przez 3 doby
  (spalona ziemia i tak nie ma czego palić).
- Zwierzętom nic się nie dzieje. Graczowi też - przy ogniu jest tylko
  gorąco (grzeje jak ognisko).

## Po pożarze

- **Zwęglony pień** jest kruchy: wyłamuje się go ręką, daje **węgiel
  drzewny**. Węgiel → 2 × czarny barwnik (do czego jeszcze - część F).
- **Popiół** leży na ziemi płaską warstwą. Zebrany jest **nawozem jak
  kompost** (PPM na rozgrzebanej ziemi albo na ziemi i trawie).
- Nacięcia w pniu (dary pnia) znikają razem z drzewem; kubek spada.

### Odrastanie (1.48.0)

- **Spalona ziemia** to zwykła ziemia: da się na niej sadzić, kopać ją
  i rozgrzebać, a rośliny rosną na niej jak na czarnoziemie (× 1,3 -
  popiół nawozi). Sama **zarasta trawą** średnio po 2,5 doby gry,
  w dwóch krokach: najpierw między zwęgloną darnią pokazują się zielone
  źdźbła, potem jest znów blok trawy - a na 4 z 10 takich bloków od razu
  wschodzi kępa trawy. Wiosną zarasta 1,6 raza szybciej, jesienią
  wolniej (× 0,7), zimą wcale.
- **Drzewo, które przeżyło**, pamięta spalone liście i **wiosną je
  odzyskuje** - dokładnie te same, po kilkanaście na chwilę. Dotyczy to
  drzew z grubą korą (straciły dolną trzecią część korony) i każdego
  drzewa, które ugasił deszcz. Najwcześniej 3 doby po pożarze; drzewo
  ścięte przed wiosną nie odrasta.
- **Sosna, sekwoja i eukaliptus wysiewają się po pożarze**: 2-5 dób po
  tym, jak takie drzewo się paliło, 2-5 bloków od pnia wschodzi 1-2
  sadzonki (eukaliptus do 3) - na ziemi, popiele albo spalonej ziemi.
  Zimą czekają do wiosny. Sadzonka rośnie potem jak każda inna.
- To, co ma odrosnąć, jest w zapisie świata (najwyżej 80 drzew i 120
  sadzonek - starsze wpisy przepadają).
- `/pozar odrosnij` robi to wszystko od razu.

## Obraz i wydajność

- Płomienie, iskry i dym to **jedna siatka cząsteczek** na cały pożar
  (najwyżej 1400 sztuk) - bez świateł i bez przebudowy chunków poza
  znikającymi liśćmi. Im więcej drzew płonie i im dalej są, tym mniej
  cząsteczek na drzewo: koszt jest stały. Pożar widać do 160 bloków.
- Świat zmienia się po kawałku: **najwyżej 90 bloków na krok** (4 kroki
  na sekundę), razem dla wszystkich drzew.
- Drzewo rozpoznaje się raz, przy zapłonie; sąsiadów szuka się raz na
  drzewo.
- Gra ze znajomymi: pożarem rządzi gospodarz; goście dostają bloki
  zwykłą drogą i listę płomieni przez `StateSync`.

## Osiągnięcia

Czarne złoto (węgiel ze zwęglonego pnia), Z popiołów (popiół na polu),
Niebo posprzątało (deszcz gasi drzewo) i dwa sekretne. Od 1.48.0:
Zielone znowu (drzewo odzyskało liście), Las po lesie (sadzonka na
pogorzelisku) i dwa sekretne za trawę. Od 1.50.0: Jak grom z jasnego
nieba (pożar od pioruna do 150 bloków od gracza), Gwiazda, która parzy
(pożar od meteorytu) i sekretne za iskrę z ogniska.

## Komenda

`/pozar` - ustawienie, ile drzew i płatów trawy płonie, co sprzyja
ogniowi, suchość trawy tam, gdzie stoisz, ile drzew czeka na liście
i ile sadzonek ma wzejść, co stałoby się z drzewem albo trawą pod
celownikiem; `/pozar podpal`, `/pozar zgas`, `/pozar odrosnij`,
`/pozar ustaw ...`, `/pozar daj`. Od 1.50.0: `/pozar piorun [sila]`
(piorun w miejsce pod celownikiem - zwykłe zasady, z `sila` zapala
mimo deszczu), `/pozar iskra` (iskra z ogniska pod celownikiem - teraz),
`/pozar meteor` (ogień jak po meteorycie, bez krateru); `/pozar`
z ogniskiem pod celownikiem mówi, czy stoi bezpiecznie i jak często
leci z niego iskra. Trzy ostatnie działają przy każdym ustawieniu poza
„wyłączone".

## Pliki

- `src/blocks/fireTraits.js` - zasady i liczby,
- `src/game/Wildfire.js` - stan pożaru (drzewa, płaty trawy, odrastanie),
- `src/rendering/WildfireRenderer.js` - cząsteczki,
- `src/blocks/burnt.js` - zwęglony pień, popiół, spalona ziemia,
- `src/game/PlantGrowth.js` - zarastanie spalonej ziemi (`grows.seasons`,
  `grows.sprout`),
- `tools/pozar_tekstury.py` - tekstury,
- `tools/sprawdz_pozaru.mjs`, `tools/sprawdz_pozaru_trawy.mjs`,
  `tools/sprawdz_pozaru_natury.mjs` - testy.

## Luki

- **Pożar od pioruna jest rzadki**: mało piorunów bije w ziemię blisko
  gracza (liczby w rozdziale o piorunie), a w deszczu trafione drzewo
  płonie tylko chwilę i ogień się nie szerzy.
- **Pioruny biją tylko wokół gracza** (tam, gdzie widać błyskawice) -
  daleka burza niczego nie zapali.
- **Krąg z kamieni liczy się zgrubnie**: 6 z 8 pól wokół ogniska, pełne
  bloki o dźwięku kamienia. Leżące kamyki, schody i półbloki się nie
  liczą; każdy inny pełny blok z kamienia - tak.
- **Iskra to losowanie, nie lot**: nie widać jej drogi (ognisko sypie
  iskrami jak dawniej), ściana między ogniskiem a trawą jej nie zatrzyma.
- **Ogniska w terenie niewczytanym nie sypią iskrami** (nie są liczone).
- **Stare światy nie dostają pożarów pełnych same** - trzeba
  `/pozar ustaw pelne`. W ustawieniach świata (poza tworzeniem) przycisku
  nie ma.
- Ogień z natury sprawdzony w testach i w grze w przeglądarce komendami;
  nie w długiej rozgrywce, nie na telefonie, nie w grze ze znajomymi.
- **Gęsta trawa latem płonie zawsze do końca zasięgu.** Ogień albo gaśnie
  po kilku płatach (rzadka trawa, zima, po deszczu), albo rozlewa się po
  całej gęstej trawie w promieniu 64 bloków - pośrednich pożarów jest
  mało. To cecha takiego szerzenia się (próg), nie błąd, ale łąka pełna
  trawy to latem zawsze duży pożar.
- **Suchość trawy jest zgrubna**: śnieg bierze się z miejsca, gdzie stoi
  gracz, mokra ziemia z mapy pogody o oczkach 128 bloków, a klimat
  w starych światach klasycznych jest wszędzie taki sam (0,6).
- **Sawanna pali się słabiej niż gęsta łąka**: jest suchsza, ale trawa
  rośnie tam rzadziej, a liczy się jedno i drugie.
- **Wszystko, co rośnie na trawie, płonie** - także sadzonki i krzaki
  posadzone przez gracza na bloku trawy. Bezpieczne jest pole i to, co
  stoi na ziemi innej niż trawa. Krzewy jagodowe z pniem i liśćmi (te
  duże) nie są roślinami na trawie - zostają.
- **Zarośnięta łąka jest rzadsza niż przed pożarem**: kępa wschodzi na 4
  z 10 bloków; kwiaty i zioła nie wracają same.
- **Ogień bez gracza to uproszczenie**: poza wczytanym terenem czas dla
  ognia stoi, a wynik powstaje dopiero, gdy teren się wczyta - według
  pogody z tej chwili, nie z chwili pożaru. Spalona ziemia zaczyna
  zarastać dopiero wtedy. Jeśli gracz nigdy tam nie wróci, wpis czeka
  (najstarsze przepadają powyżej 400).
- W grze ze znajomymi „blisko gracza" liczy się od gospodarza - gość
  stojący przy ogniu z listy zobaczy szybkie dopalanie.
- Drzewo odesłane na listę w połowie pożaru po powrocie płonie od nowa
  (liście spalone wcześniej już nie odrosną wiosną).
- **Daleki teren nie wie o pożarze**: wypalona plama z daleka (poza
  wczytanymi chunkami) wygląda jak zwykła trawa.
- **Liście odrastają tylko, gdy gracz jest w pobliżu wiosną** (teren musi
  być wczytany); wpis czeka do następnej wiosny. Tak samo sadzonki.
- **Brak osmalonej kory** na drzewach, które przeżyły - widać po nich
  tylko brak dolnych liści (do wiosny).
- **Brak łuny i światła**: płomienie świecą same, ale nie oświetlają
  ziemi ani sąsiednich drzew. Nocą pożar widać, lecz otoczenie zostaje
  ciemne.
- **Brak dźwięku ognia** (jest tylko syk przy zapłonie i gaszeniu).
- **Ustawienia świata nie ma w menu** tworzenia świata - tylko komenda.
- **Biom się nie liczy wprost**: „las deszczowy", „sawanna latem" to na
  razie tylko gatunki drzew, pora roku i mokra ziemia. Od 1.43.1
  deszcz i mokra ziemia są brane z miejsca drzewa (do 1.43.0 - z miejsca,
  gdzie stał gracz: deszcz nad graczem gasił wszystkie pożary naraz).
  Mokra ziemia pochodzi z mapy pogody o oczkach 128 bloków, więc jest
  zgrubna. Udział śniegu w opadzie liczy się jak przy graczu.
- Do 1.43.0 ogień poza wczytanym terenem płonął „na niby" (drzewo
  zostawało nietknięte), od 1.43.1 do 1.48.0 czekał w miejscu; od 1.49.0
  - rozdział „Ogień bez gracza".
- **Zwęglonego pnia nie ścina się jak drzewa** - wyłamuje się go kłoda
  po kłodzie. Wysoki kikut zostaje w powietrzu, jeśli wyłamać dół.
- **Zwęglone gałęzie**: cały szkielet drzewa (także konary) zostaje
  czarny.
- **Liście między dwoma drzewami** (w równej odległości) płoną z tym,
  które zajęło się pierwsze - sąsiad może stracić skraj korony, choć
  sam się nie palił.
- Shader cząsteczek kompiluje się przy pierwszym pożarze (możliwe
  krótkie przycięcie raz na sesję).
- Nie sprawdzone na prawdziwym sprzęcie ani w prawdziwej grze dwóch osób.
