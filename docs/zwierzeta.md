# Zwierzęta

Od 1.18.0 w świecie żyją zwierzęta. Pierwszym jest **jeżyk** - model,
tekstura i animacje Kamila (`tools/wzorce/jezyk/`).

![Jeżyki: brązowy, albinos, piaskowy, śpiący w kulce, ciemny i brązowy w marszu](jezyk-1180.jpg)

## Zasada: zwierząt się nie krzywdzi

To założenie gry, nie przeoczenie:

- **zwierzęta nie mają zdrowia i nie giną** - uderzenie nic im nie robi
  (jeżyk zwija się w kulkę i czeka, aż dasz mu spokój),
- **w grze nie ma mięsa** i nie będzie: jedzenie to rośliny - a ma ich
  być tyle i tak różnych, żeby mięsa nikomu nie brakowało,
- zwierzęta są dodawane jako **towarzysze i życie świata** (jeżyk) albo
  dla **surowców, które daje się wziąć bez krzywdy**: mleko, wełna,
  pióra, jajka.

Nowe zwierzę = żadnego zdrowia, żadnych łupów z "pokonania", żadnego
osiągnięcia za krzywdę. Test `sprawdz_jezyka.mjs` pilnuje tego dla
jeżyka.

## Rodziny zwierząt (1.67.0)

Zatrzymaj się nad wodą i obserwuj z dystansu. Dorosłe zwierzęta tego
samego gatunku dobierają się w pary także bez karmienia. Gdy w sąsiedztwie
brakuje partnera, może się pojawić drugi dorosły osobnik. Zwierzęta
potrzebują spokojnego spotkania. Sprint i hałas mogą przerwać zaloty.
Pierwsze młode zwykle widać po mniej więcej minucie.

| Rodzina | Co można zaobserwować |
|---|---|
| Krzyżówki, łabędzie i czaple | Dorosłe prowadzą pisklęta, czekają na te, które zostały w tyle, i reagują na zagrożenie. Wraz ze wzrostem zmienia się upierzenie. |
| Bobry i wydry | Drugi bóbr zostaje z młodymi podczas budowy. Młode wydry z wiekiem nurkują głębiej. |
| Jeżyki | Po zmroku matka wyprowadza młode na żer. O świcie wracają do krzewu, zimą śpią. |
| Ryby i raki | Na dnie można znaleźć ikrę. Narybek trzyma się blisko dorosłych, małe raki podążają za samicą. |
| Żaby | Przy brzegu pojawia się skrzek. Kijankom wyrastają łapki, stopniowo zanika ogon. |
| Żółwie morskie i meduzy | Młode od początku poruszają się samodzielnie. Żółwie zaczynają przy powierzchni, małe meduzy dryfują. |

Wyceluj pustą ręką w młode. Procent obok nazwy pokazuje, jak blisko
jest dorosłości. W zwykłym tempie zajmuje to od dwóch do pięciu minut.
Czas płynie też podczas snu gracza i poza zasięgiem wzroku. Młode
można karmić i oswajać oddzielnie. Zaufanie zostaje po dorastaniu.

Gra zapisuje parę, etap życia i upływ czasu. Po powrocie do okolicy
odtwarza rodzinę, jeśli siedlisko nadal jest bezpieczne. Po usamodzielnieniu
dzikie młode rozpraszają się poza zasięgiem obserwacji, a rodzice mają
przerwę przed kolejnymi zalotami. Rodziny z karmionymi młodymi można
ponownie spotkać. W jednej rodzinie gra pokazuje od jednego do trzech
młodych. Liczba rodzin w okolicy jest ograniczona, szczególnie przy
obniżonych ustawieniach grafiki.

W grze ze znajomymi każdy gracz obserwuje własne zwierzęta. Gra zachowuje
do 96 zapisów rodzin gospodarza i do 32 na gościa. Zapis rodzin gości
wymaga wersji 1.67.0 lub nowszej po obu stronach.

## Karmienie i oswajanie (1.66.0)

Wyceluj pustą ręką z odległości do pięciu bloków. Podpowiedź pokaże
ulubiony przysmak i postęp tego osobnika. Wybierz przysmak na pasku,
zatrzymaj się i poczekaj. Gdy zwierzę podejdzie, kliknij prawym przyciskiem
myszy albo stuknij w nie na ekranie dotykowym. Każdą porcję podaj osobno,
kiedy zwierzę skończy jeść. W trybie przygodowym znika jedna sztuka
z wybranego stosu. Pomyłka lub zbyt szybkie kliknięcie nic nie kosztują.

| Zwierzę | Przysmak w grze |
|---|---|
| Jeżyk | Borówki, przyjmuje też pozostałe owoce z dotychczasowej listy |
| Krzyżówka | Groch lub strąk grochu |
| Łabędź | Pestki dyni |
| Czapla | Żurawina |
| Bóbr | Jabłko |
| Wydra | Maliny |
| Żaba | Poziomki |
| Rak | Kawałek dyni |
| Pstrąg | Jeżyny |
| Okoń | Czerwone porzeczki |
| Płoć | Strąk grochu |
| Szczupak | Agrest |
| Sardynka | Winogrona |
| Makrela | Czarne porzeczki |
| Błazenek | Truskawki |
| Pokolec | Strąk fasoli |
| Chetonik | Płatki dzikiej róży |
| Meduza | Kwiat bzu czarnego |
| Żółw morski | Cukinia |

Po trzeciej porcji zwierzę samo podchodzi lub podpływa, gdy Cię zauważy.
Może się spłoszyć, ale zaufania nie traci. Pozostaje w swoim środowisku,
więc odwiedzaj je w pobliżu miejsca spotkania. Jeżyk nadal śpi za dnia
i zimą, a bóbr po powitaniu wraca do pracy. Zmiana brzegu lub usunięcie
wody może uniemożliwić ponowne pojawienie się zwierzęcia.

W świecie zapisują się także pojedyncze karmienia. Gospodarz przechowuje
osobno do 256 ostatnich relacji każdego gościa. Ta funkcja wymaga gry
w wersji 1.66.0 lub nowszej po obu stronach.

## Obserwacja zwierząt (1.65.0)

Podejdź w kucki i zatrzymaj się, zanim zwierzę zacznie uciekać.
Obserwuj, czy odwraca głowę lub przerywa jedzenie. Po kilku sekundach
bez ruchu wiele zwierząt wraca do swoich zajęć. Bieg w ich kierunku,
uderzenia, twarde lądowanie i plusk przy wpadnięciu do wody zwiększają
dystans, z którego reagują. Pełne, nieprzezroczyste bloki zasłaniają gracza.

- Kaczki początkowo się odsuwają. Jeśli spokojnie stoisz z grochem
  lub strąkiem w ręku, mogą zawrócić i podpłynąć. Przedmiotu nie ubywa.
  Łabędź patrzy w Twoją stronę, czapla zastyga. Przy zagrożeniu
  odlatuje całe stado.
- Jedna z pary wydr może podpłynąć do spokojnego obserwatora. Bóbr
  zatrzymuje się z gałęzią, a przy alarmie daje plusk ogonem i odpływa.
  Po uspokojeniu wraca do tej samej dostawy.
- Żaba obserwuje gracza przed skokiem. Rak odskakuje w tył, po czym
  czeka z uniesionymi szczypcami. Ryby rozstępują się łagodnie lub
  rozpraszają, szczupak dłużej czeka w ukryciu. Żółw omija nurka
  szerokim łukiem, meduzy nadal dryfują.
- Jeżyk po chwili spokoju przestaje patrzeć na gracza i wraca do
  węszenia. Hałas może go spłoszyć. Zaufanie po karmieniu nadal działa.

Reakcje dotyczą lokalnego gracza. Chwilowe oswojenie z jego obecnością
znika po odejściu zwierzęcia z symulacji. Stan budowy bobra nadal
zapisuje się ze światem.

## Bobry i wydry (1.64.0)

Na naturalnej płyciźnie bóbr buduje od strony brzegu. Zaczyna od dna,
układa koronę tamy i wraca po kolejne gałęzie na żeremie. Nie ścina
drzew ani nie zabiera przedmiotów. Tama zajmuje cztery pola i zostawia
przejście na wodzie. Jej bloki oddziałują na lokalny nurt tak jak inne
przeszkody. Poziom całego jeziora pozostaje bez zmian.

Budowa trwa w pobliżu gracza. Zapis świata zachowuje bloki i etap pracy
(`beaverSites`). Bóbr wznawia ją, gdy wrócisz. Po rozebraniu części
budowli nie odtworzy jej sam. W grze sieciowej tylko gospodarz zmienia
bloki. Ruch zwierząt jest lokalny, podobnie jak u ptaków.

Wydry szukają brzegu z dostępem do głębszej wody. Pływają w parach,
nurkują, podpływają po oddech i zamieniają się rolami podczas gonitwy.
Na płyciźnie obracają się na grzbiet, a gdy podejdziesz blisko, odpływają.
W pobliżu jednocześnie może być jeden bóbr i dwie pary wydr
(jedna para przy ustawieniu słabszego sprzętu).

## Ptaki wodne (1.63.0)

Na brzegach rzek i jezior szukaj krzyżówek, łabędzi niemych i czapli
siwych. Kaczory mają zielone głowy i żółte dzioby, samice są brązowe.
Krzyżówki i łabędzie podpływają do żerowisk między szuwarami, trzymają
odstęp i korygują kierunek w nurcie. Czapla ostrożnie stąpa po brzegu,
zatrzymuje się i błyskawicznie zanurza dziób.

Ptaki reagują na widocznego gracza, a przy szybkim podejściu płoszą
się z większej odległości. W grupie kolejne ptaki startują z niewielkim
opóźnieniem. Po odlocie stanowisko na pewien czas pustoszeje.
Zwierzęta są lokalne dla gracza. Gra nie zapisuje ich położenia
ani nie synchronizuje lotu w trybie wieloosobowym.

## Rzeki i jeziora (1.62.0)

W bystrzach szukaj pstrągów, a w spokojnej wodzie okoni i płoci.
Szczupaki pływają pojedynczo, co jakiś czas nieruchomieją w zasadzce.
Ryby odczytują miejscowy nurt tak jak gracz. Znoszenie jest słabsze
przy dnie. Raki poruszają się po dnie i cofają się przed nurkiem.

Żaby wybierają brzeg, z którego mają wolną drogę do wody.
Przy podejściu na około 3–4 bloki żaba skacze, zostawia kręgi
i odpływa od brzegu. Zaczekaj w oddaleniu, żeby zobaczyć jej powrót.

Zwierzęta pojawiają się także w istniejących światach z biomami
rzeki i jeziora. Każda gra odtwarza siedliska lokalnie na podstawie
ziarna świata i wczytanych bloków. Ruchu i pozycji zwierząt nie
zapisujemy ani nie synchronizujemy między graczami.

## Życie w morzu (1.61.0)

Na płyciznach i rafach pływają błazenki, pokolce i chetoniki, a dalej
od brzegu większe ławice sardynek i makreli. Do ławicy najlepiej
podpływać powoli. Szybki ruch nurka rozprasza ją na chwilę. Ryby
reagują na sąsiadów i szukają przejścia wokół skał i korali.

Meduzy unoszą się małymi grupami. W czasie skurczu dzwonu nabierają
prędkości, a przy jego rozprężeniu łagodnie zwalniają. Żółwie pływają
pojedynczo, przeplatają ruchy płetw z szybowaniem i wypływają po oddech.

Tak jak jeżyki, zwierzęta morskie nie zajmują bloków i nie trafiają
do zapisu. Siedliska zależą od ziarna i wody w danym miejscu. Ruch
jest liczony lokalnie, więc w grze wieloosobowej gracze mogą widzieć
inne położenia zwierząt. Na niskich ustawieniach w trybie ziemniaka
jednocześnie widać mniej osobników.

## Jeżyk

| | |
|---|---|
| wielkość | korpus 5 x 5 x 8 pikseli, pyszczek, cztery łapki |
| warianty | brązowy (rysunek Kamila, 55%), ciemny (22%), piaskowy (20%), albinos z czerwonymi oczami (3%) |
| dom | dziki krzew jagodowy - mniej więcej co trzeci ma lokatora |
| pora | nocna: wychodzi o zmierzchu, wraca przed świtem |
| zima | przesypia ją w krzewie |

### Zachowanie

- **W dzień śpi** zwinięty w kulkę w liściach swojego krzewu (w dolnym
  bloku). Przez liście krzewów chodzi jak przez powietrze.
- **O zmierzchu wychodzi na żer**: drepcze w promieniu 9 bloków od
  domu, co chwilę przystaje i węszy. Każdy jeżyk ma trochę inną porę
  wstawania.
- **Przed świtem wraca** do swojego krzewu i zasypia.
- **Zimą śpi** bez przerwy (sen zimowy); budzi się wiosną.
- **Teren**: wchodzi na próg jednego bloku, schodzi do trzech bloków
  w dół, omija wodę i urwiska.

### Jeżyk i człowiek

- **Bieg płoszy**: gdy ktoś biegnie albo idzie zwykłym krokiem bliżej
  niż 3,4 bloku, jeżyk zwija się w kulkę i rozwija dopiero po chwili
  spokoju.
- **Skradanie nie płoszy**: do skradającego się jeżyk tylko odwraca
  pyszczek i patrzy. Dopiero na wyciągnięcie ręki (0,9 bloku) zwija
  się przy każdym ruchu.
- **LPM**: trącony zwija się na kilka sekund. Nic mu się nie dzieje.
- **Jagody w ręce**: jeżyk czuje je z 7 bloków, podchodzi i czeka przy
  ręce. **PPM** - zjada jedną (w przygodzie znika z ekwipunku). Je:
  jagody, truskawki, jeżyny, aronię, porzeczki, agrest, maliny, owoce
  dzikiej róży, bzu i rokitnika, jabłka, a od 1.19.0 żurawinę, brusznice
  i poziomki.
- **Zaufanie**: nakarmiony jeżyk przez dwie minuty nie boi się
  biegającego gracza. Trącenie kończy zaufanie.

### Dźwięki, osiągnięcia, komendy

Ciche węszenie, chrupanie i szelest zwijania (słychać z kilkunastu
bloków; `tools/dzwieki.py`, grupa `jez`).

Osiągnięcia: *Nocny sąsiad* (spotkaj jeżyka z bliska), *Z ręki* (nakarm
go), *Biały kruk wśród jeży* (spotkaj albinosa - rzadkie).

Komendy: `/jez` (ile jeżyków jest obok i co robią), `/jez dodaj
[brown|dark|sandy|albino]`, `/jez znajdz` (najbliższy zamieszkany
krzew).

## Liście krzewów jagodowych

Od 1.18.0 przez liście (i gałązki z kwiatami i owocami) krzewów
jagodowych **da się przejść** - gracz idzie w nich wolniej (do 40%
prędkości, gdy jest w nich cały; po pas - mniej więcej 67%). Pień bzu
i leszczyny zostaje twardy. Liście drzew są bez zmian.

Dla reszty gry liście krzewu dalej są blokiem: można na nich stawiać,
celować w nie, zbierać z nich owoce, zatrzymują światło jak dotąd.

## Jak to działa

- `src/world/animals/Hedgehog.js` - zachowanie (bez grafiki): stany
  `sleep`, `idle`, `walk`, `sniff`, `watch`, `curl`, `approach`, `beg`,
  `eat`, `home`.
- `src/game/Hedgehogs.js` - kto gdzie mieszka. Dom wynika z ziarna
  krzewu (`hedgehogHome`), więc ten sam krzew ma zawsze tego samego
  lokatora w tym samym kolorze. Jeżyki pojawiają się do 44 bloków od
  gracza, znikają dalej niż 60. Oprócz najwyżej 10 lokatorów w okolicy
  może pojawić się partner i młode.
- `src/rendering/HedgehogRenderer.js` + `HedgehogModelData.js` - model
  z sześciu części i pozy (chód, węszenie, jedzenie, oddech, kulka)
  według animacji z pliku Blockbencha. Dane modelu i tekstury wariantów
  robi `python3 tools/jezyk_model.py`.
- `passable: true` w definicji bloku (`BlockRegistry.isPassableId`) -
  blok bez kolizji dla gracza; `Player.updateBush` liczy, ile ciała
  jest w takich blokach.

## Czego nie ma (luki)

- Po wczytaniu świata jeżyk wraca do swojego krzewu. Gra zachowuje
  rodzinę i zaufanie, ale nie odtwarza ostatniego kroku zwierzęcia.
- **Gra wieloosobowa**: każdy gracz widzi własne jeżyki (te same domy
  i kolory, ale ruch nie jest uzgadniany); jeżyk reaguje tylko na
  gracza przy tym komputerze.
- **Jeżyk nie rzuca cienia** słońca.
- Mieszkają tylko w dzikich krzewach z generatora - w posadzonych przez
  gracza i w krzewach bez jagód (leszczyna też się liczy) nie ma reguł
  osiedlania się; jeżyk z `/jez dodaj` zamieszka w najbliższych liściach.
- Gdy gracz wytnie krzew pod nieobecność jeżyka, ten wraca na miejsce
  po domu i tam zasypia; po oddaleniu się gracza już się nie pojawi.
- Jeżyk nie je sam (nie zbiera owoców z krzewów ani owadów), nie pływa,
  nie ma młodych.
- Podnoszenie jeżyka (i kłucie) oraz kupki liści jako kryjówki -
  w planach.
- Tratwa i inne modele nie zatrzymują jeżyka; skrzydło drzwi liczy się
  tak, jak jego blok.
