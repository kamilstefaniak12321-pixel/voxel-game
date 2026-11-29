# Metal meteorytowy: mielerz, dymarka, narzędzia, olbrzymy

Od wersji 1.51.0 - część F projektu drewna ([drewno.md](drewno.md),
rozdział 5). Droga do metalu prowadzi przez drewno:

1. **węgiel drzewny** - z mielerza albo ze zwęglonych pni po pożarze,
2. **dymarka** z gliny - tylko węgiel drzewny daje 1200°,
3. meteoryt → **kęs metalu** → siekiera, kilof, łopata albo nóż.

Jeden meteoryt to jedno narzędzie.

![Płonąca dymarka nocą, obok odkryty mielerz z węglem drzewnym](metal-1510.jpg)

## Mielerz - węgiel drzewny

Mielerz to zwykły **stos drewna** ([drewutnia](drewno.md), 1.34.0),
okryty i podpalony.

1. Ułóż stos **co najmniej 8 polan** (najwięcej 16): kucnij i PPM polanem
   w ziemię, potem dokładaj.
2. **Okryj go**: blok na stosie i bloki przy **trzech bokach**. Nadaje się
   każdy pełny, nieprzezroczysty blok, który nie jest z drewna - ziemia,
   piasek, glina, kamień (posłanie, liście i inne niepełne bloki nie
   okrywają - od 1.51.2). Takim blokiem w ręce PPM na stosie stawia blok (od 1.51.1 bez
   kucania); inne rzeczy pokazują opis stosu.
3. Przez czwarty bok **podpal** stos starterem ognia: trzymaj PPM
   **3 sekundy**. Gdy czegoś brakuje, gra mówi czego.
4. Zasyp czwarty bok (nie trzeba, ale tak jest pewniej) i czekaj
   **4 minuty**. Nad mielerzem unosi się dym.
5. Odkryj stos i wybierz węgiel **pustą ręką** (kucając - cały naraz).

Zasady:

- **Ile węgla**: z jednego suchego polana `0,35 + 0,045 × twardość
  drewna` kawałka - lipa ok. 0,44, brzoza i świerk ok. 0,5, dąb ok. 0,67,
  akacja i oliwka ok. 0,7-0,75. **Namorzyn** dostaje jeszcze +0,15 (razem ok.
  0,86 - najlepszy na węgiel). Pełny stos 16 polan dębu daje 11 kawałków.
- **Mokre drewno** daje mniej: przy pełnej wilgotności połowę.
- **Odkryty mielerz** (brak bloku na górze albo mniej niż trzy boki) pali
  się jak ognisko: sypie iskrami, a węgla ubywa tyle, ile czasu stał
  odkryty. Odkryty przez ponad połowę czasu - spala się na nic.
- Tlącego się stosu nie da się rozebrać z polan ani niczego do niego
  dołożyć. Rozbity blok stosu oddaje polana (albo gotowy węgiel).
- Mielerz tli się także, gdy gracz śpi. W terenie niewczytanym czeka.

Węgiel drzewny dają też **zwęglone pnie** po pożarze
([pozar.md](pozar.md)) - po jednym kawałku z bloku.

## Dymarka

- **Przepis**: 2 gliny i 2 suche cegły z tej samej gliny → dymarka (blok).
- **Wsad**: PPM **meteorytem** (jeden) i PPM **węglem drzewnym**
  (8 kawałków; kucając - ile trzeba naraz). Pustą ręką wsad da się wyjąć.
- Drewno do dymarki nie wejdzie - gra mówi, że nie da 1200°.
- **Rozpalenie**: starter ognia, PPM trzymany **3 sekundy**.
- **Wytop trwa 3 minuty.** Dymarka świeci, dymi i sypie iskrami; nie da
  się z niej nic wyjąć.
- Potem PPM pustą ręką wyjmuje **kęs metalu meteorytowego**.
- Rozbita dymarka oddaje siebie i to, co w niej było (z płonącej - sam
  meteoryt, węgiel już się pali).
- Dymarka płonie także, gdy gracz śpi; w terenie niewczytanym czeka.
  Deszcz jej nie gasi.

## Narzędzia z metalu

Kęs i patyki w siatce wytwarzania:

| Narzędzie | Układ |
|---|---|
| Siekiera meteorytowa | kęs i patyk obok, pod patykiem drugi patyk |
| Kilof meteorytowy | kęs w rogu i trzy patyki |
| Łopata meteorytowa | kęs nad patykiem |
| Nóż meteorytowy | kęs i patyk po skosie |

- **Twardość 20** (granit 7): siekiera bierze każde drewno.
- **Nie zużywają się** - na żadnym drewnie.
- **Siekiera tnie trzy razy szybciej**: każdy cios w żywe drzewo liczy
  się za trzy.
- **Kilof, łopata i siekiera kopią swoje bloki dwa razy szybciej** niż
  kamienne *(dodatek - w ustaleniach była tylko siekiera)*.
- Nóż robi to samo, co kamienny.

## Olbrzymy

Drzewo o pniu **3 × 3 i grubszym** (stara sekwoja, puchowiec) ścina
**tylko siekiera z metalu**. Kamienną gra odsyła z podpowiedzią. Młode
drzewa tych gatunków (pień cieńszy niż 3 × 3) i konary bierze każda
siekiera, jak dotąd. Baobabu nie da się ściąć wcale.

To zmiana dla starych światów: do 1.50.0 sekwoję i puchowiec brała każda
siekiera.

## Osiągnięcia

Węglarz (węgiel z mielerza), Żelazo z nieba (kęs z dymarki), Koniec
epoki kamienia (narzędzie z metalu), Olbrzym padł (ścięte drzewo o pniu
3 × 3) i jedno sekretne.

## Komenda

`/metal` - zasady i to, co pod celownikiem: stos drewna (okrycie, ile
wyszłoby węgla, czego brakuje) albo dymarka (wsad, postęp).
`/metal daj` - meteoryt, 8 węgla, dymarka i starter ognia;
`/metal kes` - kęs metalu i patyki; `/metal narzedzia` - cztery
narzędzia; `/metal mielerz` - stos pod celownikiem wypala się od razu
(bez okrywania); `/metal wytop` - dymarka pod celownikiem kończy wytop
od razu.

## Gra ze znajomymi

Czas tlenia mielerza i wytopu liczy gospodarz (jak schnięcie stosów);
gość widzi dym i - od 1.51.2 - postęp co dziesiątą część. Podpalić
mielerz i rozpalić dymarkę może tylko gospodarz; wkładać wsad i wyjmować
kęs może każdy.

Od 1.51.2 **wkład do dymarki, odbiór z niej i odbiór węgla z mielerza
u gościa załatwia gospodarz**: gość wysyła prośbę, gospodarz zmienia
stan i odpowiada, ile weszło albo co wyjęto. Dzięki temu z jednego
wytopu jest jeden kęs, a z dwóch wkładów dwa kawałki węgla - także gdy
dwóch graczy klika w tej samej chwili (w 1.51.1 każdy odbierał swój kęs,
a jeden z dwóch wkładów ginął). Protokół gry ze znajomymi 4: gra 1.51.2
nie połączy się ze starszą.

Polana w zwykłym stosie drewna (dokładanie, zdejmowanie) działają jak
dotąd, bez pośrednictwa gospodarza - patrz *Luki*.

## Pliki

- `src/items/metal.js` - zasady i liczby, przedmioty, bloki dymarki,
- `src/game/Woodpiles.js`, `src/game/WoodpileState.js` - mielerz (pola
  `kiln` i `coal` stosu),
- `src/game/Bloomeries.js`, `src/game/BloomeryState.js` - dymarka,
- `src/items/toolWear.js`, `src/game/ToolWear.js`, `src/game/Felling.js`
  - twardość metalu, olbrzymy, potrójny cios,
- `tools/metal_tekstury.py` - tekstury,
- `tools/sprawdz_metalu.mjs` - test.

## Luki

- **Polana w stosie drewna i wsad ogniska przy dwóch graczach naraz**
  dalej wygrywa ostatnia zmiana (jak od 1.34.0): dwóch graczy zdejmujących
  w tej samej chwili to samo polano może je podwoić. Przez gospodarza
  idą tylko dymarka i węgiel z mielerza.
- **Mielerz na granicy wczytanego terenu czeka** (od 1.51.2), gdy bok
  jego okrycia jest w niewczytanym kawałku świata - nie spala się i nie
  wypala, aż teren wróci.
- **Mielerz i dymarka nie mają własnego obrazu ognia**: mielerz to stos
  polan (ciemniejszy, gdy się tli) z dymem ogniska, dymarka to blok
  z dwiema teksturami (zimna i płonąca). Wypalony węgiel leży w stosie
  jak czarne polana.
- **Okrycie mielerza liczy się zgrubnie**: blok nad stosem i trzy
  z czterech boków. Każdy pełny blok nie z drewna się nadaje - także
  kamień i cegła.
- **Dymarki nie trzeba suszyć ani wypalać** - gotowa od razu po ulepieniu
  (suche są tylko cegły w przepisie).
- **Jeden meteoryt zostawia w kraterze 1-4 bloki**, więc jedno uderzenie
  to czasem kilka narzędzi.
- **Ogień z mielerza i dymarki nie zapala okolicy** (iskry są tylko
  obrazem). Płonąca dymarka grzeje gracza z bliska (od 1.51.1, do +12°),
  mielerz - nie.
- **Dym mielerza jest w dzień słabo widoczny** (to dym ogniska; od 1.51.1
  gęstszy).
- **Olbrzym pada po kilku ciosach**: sekwoja ma miękkie drewno, więc pień
  4 × 4 to 15 ciosów, a siekierą z metalu 7. Trudny jest metal, nie
  samo ścinanie.
- **W trybie twórczym** olbrzymy rozbiera się blok po bloku jak dotąd -
  ścinanie siekierą to tryb przygody.
- Sprawdzone w grze w przeglądarce (1.51.1): mielerz i dymarka myszą od
  początku do końca, olbrzym 4 × 4 (granit odmawia, metal ścina), ikony.
  Nie sprawdzone na telefonie ani w grze ze znajomymi.
