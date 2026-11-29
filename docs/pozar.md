# Pożar (1.43.0, 1.48.0)

Część E projektu drewna ([drewno.md](drewno.md), rozdział 7).
**1.43.0: płonące drzewa. 1.48.0: sucha trawa i odrastanie po pożarze.**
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
- Piorun, iskry z ogniska, meteoryt - następna wersja.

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

- **Co płonie**: bloki trawy i to, co na nich rośnie dziko - trawy,
  paprocie, kwiaty, wrzos, trzcina, suche gałęzie. **Zostają** sadzonki
  drzew, uprawy, zioła i krzaki z owocami - to, co ma plon albo rośnie
  dalej. Pole (rozgrzebana ziemia) się nie pali.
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

## Bezpieczniki

- **Budowle nie płoną.** Ogień bierze tylko żywe drzewa (pień z koroną,
  stojący na ziemi - to samo rozpoznanie, co przy ścinaniu) i dziką
  trawę. Ściana z pni, deski, płoty, leżące pnie, skrzynie, pola,
  sadzonki i uprawy - nic z tego.
- **Ustawienie świata**: `/pozar ustaw wylaczone | gracz | pelne`.
  Nowy świat ma „tylko od gracza". „Pełne" doda pożary z natury, gdy te
  wejdą do gry - na razie działa tak samo.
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
pogorzelisku) i dwa sekretne za trawę.

## Komenda

`/pozar` - ustawienie, ile drzew i płatów trawy płonie, co sprzyja
ogniowi, suchość trawy tam, gdzie stoisz, ile drzew czeka na liście
i ile sadzonek ma wzejść, co stałoby się z drzewem albo trawą pod
celownikiem; `/pozar podpal`, `/pozar zgas`, `/pozar odrosnij`,
`/pozar ustaw ...`, `/pozar daj`.

## Pliki

- `src/blocks/fireTraits.js` - zasady i liczby,
- `src/game/Wildfire.js` - stan pożaru (drzewa, płaty trawy, odrastanie),
- `src/rendering/WildfireRenderer.js` - cząsteczki,
- `src/blocks/burnt.js` - zwęglony pień, popiół, spalona ziemia,
- `src/game/PlantGrowth.js` - zarastanie spalonej ziemi (`grows.seasons`,
  `grows.sprout`),
- `tools/pozar_tekstury.py` - tekstury,
- `tools/sprawdz_pozaru.mjs`, `tools/sprawdz_pozaru_trawy.mjs` - testy.

## Luki

- **Źródła ognia z natury** (piorun, iskry z ogniska, meteoryt) -
  jeszcze nie ma. Ogień bierze się tylko od gracza.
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
- **Zioła z paczek roślin zostają na pogorzelisku** (nie płoną, bo dają
  plon) - na czarnej ziemi stoją nietknięte kwiaty.
- **Zarośnięta łąka jest rzadsza niż przed pożarem**: kępa wschodzi na 4
  z 10 bloków, kwiaty nie wracają same.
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
- **Płonący ogień nie jest w zapisie**: po wyjściu ze świata w trakcie
  pożaru drzewa i trawa zostają takie, jakie były (np. drzewo w połowie
  bez liści - takie liście już nie odrosną), a ogień jest zgaszony.
  Zapisuje się ustawienie i to, co ma odrosnąć.
- **Ustawienia świata nie ma w menu** tworzenia świata - tylko komenda.
- **Biom się nie liczy wprost**: „las deszczowy", „sawanna latem" to na
  razie tylko gatunki drzew, pora roku i mokra ziemia. Od 1.43.1
  deszcz i mokra ziemia są brane z miejsca drzewa (do 1.43.0 - z miejsca,
  gdzie stał gracz: deszcz nad graczem gasił wszystkie pożary naraz).
  Mokra ziemia pochodzi z mapy pogody o oczkach 128 bloków, więc jest
  zgrubna. Udział śniegu w opadzie liczy się jak przy graczu.
- **Daleko od gracza ogień czeka** (od 1.43.1): drzewo, którego teren nie
  jest wczytany, nie płonie dalej, nie przeskakuje i nie gaśnie, aż
  gracz wróci; sąsiad przy granicy wczytanego terenu (12 bloków) się
  nie zajmuje. Do 1.43.0 ogień płonął tam „na niby" i drzewo zostawało
  nietknięte. Płomienie takiego drzewa wiszą w miejscu bez zmian.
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
