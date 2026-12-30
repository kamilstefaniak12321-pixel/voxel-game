# Pogoda

Pogoda w Various Roots nie jest włącznikiem dla całego świata. To mapa,
która płynie nad krajobrazem: front widać z daleka, da się przed nim
uciec albo pójść mu naprzeciw. Liczy się wyłącznie z **ziarna świata
i czasu gry** - nic nie trafia do zapisu, a w grze ze znajomymi wszyscy
widzą ten sam front w tym samym miejscu (czas świata jest wspólny).

Kod: `src/weather/`, chmury na niebie: `src/sky/layers/Clouds.js`.

![Pogoda w 1.11.0: chmury kłębiaste, komórka burzowa, front chłodny, pierzaste o zachodzie, cień chmury i mapa pogody](pogoda-1110.jpg)

![Burze w 1.13.0: piorun nocą, daleka burza, front z ciemną podstawą, grad, piorun widziany z domu, wyładowania na mapie pogody](pogoda-1130.jpg)

![Zima w 1.14.0: pokrywa śnieżna, padający śnieg, śnieżyca z zamiecią, topniejące płaty, zima z lotu ptaka, mapa pogody z pokrywą i opadem śniegu](pogoda-1140.jpg)

## Plan aktualizacji pogodowej

Całość jest za duża na jedno wydanie, więc idzie w sześciu częściach.
Każda jest grywalna sama w sobie.

| nr | część | stan |
|---|---|---|
| 1 | **Niebo i fronty** - pole pogody, fronty, lokalny wiatr, chmury na trzech piętrach, cienie chmur, mapa pogody, `/pogoda` | **1.11.0** |
| 2 | **Deszcz** - od mżawki po ulewę, skośne krople, odległe kurtyny deszczu, mokry świat i kałuże, schronienie pod dachem, dźwięk deszczu i wiatru, mgła, tęcza i halo | **1.12.0** |
| 3 | **Burze** - letnie komórki i ciemne fronty, wyładowania w chmurach i w ziemię oświetlające krajobraz, grzmot spóźniony o odległość, grad | **1.13.0** |
| 4 | **Zima** - temperatura, rodzaje śniegu (od krup po mokre płaty), śnieżyca, zamieć przy ziemi, pokrywa śnieżna (wizualna) i topnienie, szron | **1.14.0** |
| 5 | **Pustynia i morze** - pyłowa mgiełka, burza piaskowa, haboob, wiry pyłowe, sztorm ze spienionymi falami | **1.15.0** |
| 6 | **Wpływ na rozgrywkę** - deszcz gasi ognisko, rośliny rosną po deszczu, zimno | plan |

Od 1.70.0 pogoda decyduje też o tym, kiedy można przejść po lodzie
na drugi brzeg rzeki lub jeziora. Od 1.71.0 głęboki śnieg utrudnia
marsz i zachowuje odciski stóp. Piorun daje tylko światło i dźwięk.

## Jak powstaje pogoda (`WeatherField.js`)

1. **Przepływ.** Każdy świat ma stały kierunek, z którego nadciąga pogoda
   (przeważnie z zachodu, w każdym świecie trochę inaczej) i prędkość 5,5
   bloku na sekundę. Doba gry to 20 minut, więc front przechodzi nad
   graczem przez kilka-kilkanaście minut.
2. **Układy.** Na dwóch siatkach płynących z przepływem żyją układy
   pogodowe. Każdy rośnie, trwa około dwóch dób gry i zanika; w jego
   oczku rodzi się następny.

   | układ | co niesie | kiedy częściej |
   |---|---|---|
   | wyż | czyste niebo, słaby wiatr | lato |
   | front ciepły | najpierw chmury pierzaste, potem średnie, potem niskie z jednostajnym deszczem; za nim przejaśnienia | jesień, zima |
   | front chłodny | wąska ściana piętrzących się chmur z ulewą (latem z burzą), tuż za nią przejaśnienie, potem przelotne deszcze; silny, porywisty wiatr, który skręca | cały rok |
   | niż | niebo zamknięte cienką, szarą warstwą, miejscami mżawka | jesień, zima |
   | burze | kilka komórek burzowych, które rosną i zamierają, z kowadłem wysokich chmur; żyją z popołudniowego słońca | lato |
   | przelotne deszcze | wypiętrzone kłęby, z których tu i tam przez chwilę pada | wiosna |
   | chmury pierzaste | samo pole wysokich chmur | cały rok |

3. **Tło.** Chmury kłębiaste dobrej pogody: rosną od południa, najwięcej
   ich po południu, nocą znikają. Latem jest ich więcej.
4. **Klimat.** W suchych stronach świata (pustynia, sawanna - pole
   wilgotności generatora terenu) chmur z przerwami i deszczu jest mniej;
   zamknięte niebo frontu zostaje zamknięte.

Front ma **przekrój jak prawdziwy**, więc pogodę da się czytać z nieba:
pierzaste smugi na czystym niebie znaczą, że za kilka minut przyjdzie
front ciepły; ciemna ściana na horyzoncie i rosnący wiatr - front chłodny.

Próbka pola (`field.sample(x, z, doby)`) podaje: pokrycie chmurami
niskimi, ich piętrzenie, chmury średnie i wysokie, opad, burzę, wpływ
wyżu oraz wiatr (kierunek, prędkość, porywistość).

## Wiatr

Do 1.10.3 wiatr był jeden dla całego świata (0,6-2,4 bloku/s). Teraz
wieje stamtąd, skąd nadciąga pogoda, a układy go wzmacniają i skręcają:
w wyżu prawie cisza, przed frontem chłodnym i przy burzy nawet 8-10
bloków/s w porywach. Wiatr w miejscu gracza (`weather.wind`) niesie
spadające liście i smugi wiatru, a rośliny kołyszą się tym mocniej, im
silniej wieje (`weather.sway`, od 0,55 do 3 razy zwykłego kołysania).

Wiatr w menu głównym zostaje po staremu (`world/AmbientWind.js`).

## Chmury (`sky/layers/Clouds.js`, `weather/cloudShader.js`)

Trzy piętra, każde płynie z inną prędkością i w trochę innym kierunku:

| piętro | wysokość (y) | wygląd | prędkość |
|---|---|---|---|
| niskie | podstawa ok. 210 (latem wyżej, zimą niżej; teren 346 - niżej) | kłębiaste i warstwowe; zbudowane z kolumn-klocków o boku 8 bloków, z płaską podstawą, tarasami i wierzchem - z bliska jak chmury z klocków, mają boki i widać je także z góry | jak przepływ |
| średnie | 470 | drobne kłębki albo szara zasłona | 1,25 × |
| wysokie | 760 | grupy pierzastych włókien ułożonych z wiatrem, z prześwitami błękitu | 1,9 × |

W starym terenie (do wysokości 128) chmury zawsze są nad nim. W terenie
346 (góry do ok. 320, `docs/teren-346.md`) wszystkie piętra są 90 bloków
wyżej, a **podstawa chmur niskich zależy od pogody** (od 1.46.0,
`Weather.baseShiftTarget`): zwykle ok. 300 - najwyższe szczyty sięgają
chmur; w deszczu, mgle i przy pełnym zachmurzeniu opada nawet o 120
(chmury leżą na górach), przy pogodnym niebie podnosi się o 40 (chmury
płyną nad szczytami). Zmienia się powoli (ok. 3 godzin gry), po śnie
albo `/pogoda ustaw` - od razu. `/pogoda chmury` pokazuje podstawę,
`/pogoda chmury <wysokość>` ustawia ją do odwołania.

![Chmury między górami w 1.46.0: pogodnie - szczyt widać z doliny; pochmurno - szczyt w chmurach; szczyt nad morzem chmur; przelotne chmury wokół góry](chmury-gory-1460.jpg)

**Chmury i teren (od 1.46.0).** Chmury rysują się po terenie i sprawdzają
jego głębię: chmura zasłania teren, który jest za nią, a teren przed nią
zasłania ją - szczyt może wejść w chmurę albo wystawać nad morze chmur.
Daleki teren i bliski świat mają osobne kamery, więc są dwa przebiegi
(`sky/cloudPasses.js`, `Clouds.renderLow`): po dalekim terenie - chmury
dalej niż bliskie chunki (razem z pyłem, tęczą, deszczem pod chmurami,
chmurami średnimi i wysokimi), po bliskim świecie - chmury niskie przy
kamerze. Drugi przebieg jest tylko wtedy, gdy trzeba (kamera nad podstawą
chmur albo bliski teren do niej sięga, i w pobliżu są chmury) - w starym
terenie z ziemi jest jeden przebieg, jak dawniej. Oba przebiegi szukają
chmur w tych samych krokach, więc razem dają ten sam obraz co jeden.
Chmury średnie i wysokie pod kamerą (lot bardzo wysoko) rysują się po
terenie bez głębi - są zawsze nad nim.

**W chmurze.** Gdy kamera jest w niskiej chmurze (szczyt, na który zeszły
chmury, albo lot), bliski teren tonie we mgle w kolorze chmury
(`viewUniforms.uCloudFog`, gęstość rośnie z głębokością w chmurze), a niebo
i daleki teren zasłania biel. Gra liczy kolumnę chmury przy graczu tak
samo jak shader (`Weather.cloudColumnAt`). **Ponad chmurami** niskimi
niebo i światło nie są już pochmurne - nad morzem chmur świeci słońce.
Cień chmur na terenie zanika ponad podstawą chmur.

- **Gdzie są chmury**, mówi mapa pogody: tekstura 128 × 128 punktów,
  punkt co 128 bloków (ponad 16 km), odświeżana po jednym wierszu na
  klatkę. **Kształt** daje mała tekstura szumu (`CloudNoise.js`),
  wyrównana tak, żeby „pokrycie 40%" znaczyło 40% nieba w chmurach.
- **Kolor** bierze się z nieba: w dzień białe z szarym spodem (gruba
  chmura ma spód ciemny), o wschodzie i zachodzie pomarańczowe
  i podświetlone od dołu - wysokie świecą najdłużej, bo słońce jeszcze je
  widzi - nocą ciemne, rozjaśnione księżycem. Z odległością chmury
  toną w kolorze nieba.
- **Z góry.** Gdy leci się ponad chmurami, rysują się drugi raz, po
  terenie, i zasłaniają go. W środku chmury robi się biało.
- **Kosmos.** Wysoko nad ziemią chmury gasną - tam ma je kula Ziemi.

## Światło i cienie chmur

- **Zachmurzenie zmienia światło całego świata.** Zamknięte niebo nad
  graczem przechodzi w profil światła pochmurnego (ten sam, który dotąd
  włączało tylko `/swiatlo chmury`): słońce słabnie, niebo szarzeje,
  cienie miękną. Pod grubą chmurą deszczową albo burzową jest jeszcze
  ciemniej (`Sky.cloudDepth`).
- **Cienie chmur suną po krajobrazie** - po blokach, roślinach, liściach,
  wodzie i dalekim terenie. Cień leży pod tą samą chmurą, którą widać na
  niebie, i przesuwa się z niskim słońcem. Pod zamkniętym niebem cienie
  znikają (światło i tak jest rozproszone).

## Deszcz (1.12.0)

![Deszcz w 1.12.0: ulewa, schronienie pod dachem, kałuże, kurtyna deszczu, tęcza i mgła](pogoda-1120.jpg)

Pada tam, gdzie mówi pole pogody (`sample.rain`). Deszcz ma kilka warstw,
każda z innego miejsca w kodzie:

- **Krople wokół gracza** (`rendering/RainStreaks.js`) liczy karta
  graficzna: do 6000 kropel w pudełku 36 × 26 × 36 bloków wokół kamery
  (tryb ziemniaka: 1600). Każda ma stałe miejsce i spada z prędkością
  deszczu - w dół i z wiatrem, stąd **ukos**. Procesor przesuwa tylko jedno
  wspólne przesunięcie, więc deszcz nic go nie kosztuje.
  - *Mżawka* (słaby opad z niskiej, cienkiej chmury): drobne krople,
    5 bloków/s, gęsto. Wiatr pochyla ją najmocniej.
  - *Deszcz* i *ulewa*: smugi do około bloku długości, 11-21 bloków/s, im
    mocniej pada, tym gęściej. Najbliższe krople mają krótszy, delikatniejszy
    ślad. Podczas wznoszenia opad wokół gracza stopniowo zanika w dolnej
    części chmury. Z góry nadal widać kurtyny deszczu padającego na teren.
- **Rozpryski** na ziemi (do 700) i **kręgi na wodzie** (dawny
  `RainEffects.js` - jego kreski są teraz ukryte, zostało szukanie, gdzie
  kropla trafia w wodę).
- **Schronienie** (`RainShelter`): mapa 64 × 64 kolumn wokół gracza
  z wysokością pierwszego od góry bloku, który zatrzymuje deszcz (pełny
  blok, liście, woda). Kropla poniżej tej wysokości znika - pod dachem,
  w jaskini i pod koroną drzewa nie pada, a przez okno widać deszcz na
  zewnątrz. Mapa odświeża się w pół sekundy (dwa wiersze na klatkę),
  więc postawiony dach od razu chroni.
- **Kurtyny deszczu** (`cloudShader.js`, `rainVeil`): szara, smugowata
  zasłona między ziemią a podstawą chmur tam, gdzie pada. Na niebie rysuje
  ją shader chmur (czternaście odczytów mapy pogody wzdłuż promienia),
  na dalekim terenie - jego własny shader tym samym kolorem, więc kurtyna
  sięga od chmury do ziemi. Smugi pochylają się z wiatrem. Liczy się
  tylko wtedy, gdy gdzieś w zasięgu mapy pada.
- **Mokra ziemia.** Druga tekstura mapy pogody (R opad, G burza, B mokra
  ziemia, A mgła) pamięta deszcz w każdym punkcie: ziemia moknie w około
  25 sekund i schnie około 6 minut. Bloki pod gołym niebem ciemnieją
  (pod dachem i w głębi lasu zostają suche - decyduje światło nieba),
  a na płaskich wierzchach zbierają się **kałuże** z pikseli wielkości
  pikseli tekstur, w których widać kolor nieba. Daleki teren też
  ciemnieje - widać, którędy przeszedł deszcz.
- **Powietrze.** Deszcz zagęszcza mgiełkę (ulewa około 3,5 raza), więc
  w ulewie daleki krajobraz znika w szarości.

## Burze (1.13.0)

Burza była już w polu pogody (letnie komórki burzowe, burzowa linia
frontu chłodnego) - od 1.13.0 błyska, grzmi i sypie gradem.

- **Gdzie i kiedy błyska** (`weather/Thunderstorm.js`). Jak cała pogoda -
  tylko z ziarna świata i czasu gry. Świat jest podzielony na kratki po
  256 bloków, czas na sekundy; w każdej kratce i sekundzie rzuca się
  „kostką", a szansa rośnie z siłą burzy w tym miejscu (`sample.storm`,
  od 0,12; najwięcej od 0,72). W środku komórki burzowej wypada błysk co
  kilka sekund, w całej burzy - co dwie-trzy. Około jedna trzecia
  wyładowań bije w ziemię, reszta zostaje w chmurze. W grze ze znajomymi
  wszyscy widzą ten sam piorun w tym samym miejscu i chwili.
  - *Letnie komórki* (układ „burze") żyją ze słońca: błyska od południa
    do wieczora, nocą zamierają.
  - *Fronty chłodne* niosą burzę o każdej porze doby - stąd nocne
    burze. Jesienią i zimą błyska kilka razy rzadziej.
- **Błysk.** Jedno wyładowanie to jeden do trzech błysków w ułamku
  sekundy (nie częściej niż co 0,11 s): piorun do ziemi - ostre i krótkie,
  w chmurze - miękkie i dłuższe.
  - **Chmury** świecą wokół wyładowania (`cloudShader.js`, do trzech
    błysków naraz) - podstawa najmocniej, boki, chmury średnie i wysokie
    (kowadło) słabiej, zasłona deszczu też. Z daleka burzę widać nocą
    jako rozbłyskujący pas nad horyzontem.
  - **Krajobraz.** Najsilniejszy błysk jest jednym światłem w miejscu
    wyładowania (dla pioruna - w połowie kanału, dla błysku w chmurze -
    w chmurze). Oświetla bloki, rośliny, daleki teren, modele i cząstki:
    w nocy na chwilę robi się jasno jak w dzień, z kolorami. To to samo
    światło w shaderach, którym świeci kula ognia meteorytu
    (`rendering/meteorLight.js`) - nic nie kosztuje, gdy nie błyska;
    meteoryt ma pierwszeństwo. Błysk świeci **tylko tam, dokąd dochodzi
    światło nieba**: w jaskini i w zamkniętym domu zostaje ciemno, przez
    drzwi i okno wpada.
  - **Niebo i mgiełka** jaśnieją razem z błyskiem (`uStormFlash`).
- **Kanał pioruna** (`rendering/LightningBolts.js`): kanciasta łamana od
  podstawy chmury do ziemi (do 18 odcinków - prosto w dół albo skosem)
  z dwiema-czterema odnogami, które gasną w powietrzu. Bije w najwyższy
  blok kolumny (także w koronę drzewa), nie niżej niż poziom morza.
  Szerokość jest stała na ekranie, więc piorun widać z kilku kilometrów,
  a z bliska nie jest grubą rurą. Rysuje się dwoma poleceniami tylko na
  czas błysku: daleka część po dalekim terenie (góry zasłaniają piorun
  za nimi), bliska w świecie. Do czterech piorunów naraz.
- **Grzmot** (`audio/ThunderAudio.js`) - bez nagrań, z szumu deszczu:
  - **spóźniony o odległość** - dźwięk leci 343 bloki na sekundę (blok
    to metr): trzy sekundy od błysku to kilometr. Słychać go do 5200
    bloków;
  - z bliska ostry **trzask** i krótki huk, z daleka sam niski, długi
    **pomruk**, który się przetacza (wysokie tony giną po drodze);
  - w schronieniu przytłumiony; do ośmiu grzmotów naraz.
- **Ciemne chmury burzowe.** Chmura ciemnieje i sinieje tam, gdzie pole
  pogody ma burzę (kanał G drugiej mapy pogody), a grube chmury mają
  ciemniejszą podstawę - front chłodny nadciąga z ciemną ławą u dołu.
- **Grad** (`rendering/Hail.js`): pada krótko, w samym środku
  najsilniejszych burz (`sample.hail`, burza powyżej 0,86). Białe kulki
  lecą szybciej i bardziej pionowo niż deszcz, odbijają się od ziemi
  i dachów (pod dachem ich nie ma - ta sama mapa schronienia co deszcz),
  **stukoczą** (osobny dźwięk; pod dachem głuchszy) i zostawiają na
  płaskich wierzchach **biały nalot**, który rośnie kilkanaście sekund
  i topnieje ponad minutę. Nalot leży tam, gdzie spadł (do 150 bloków
  od tego miejsca).
- **Znaki przed burzą:** wiatr rośnie i robi się porywisty, na horyzoncie
  widać ciemną ławę chmur i kurtynę deszczu, nocą błyski, a grzmoty są
  coraz krócej po błyskach.

### Błyski a wygoda

Ustawienie **Błyski burzy** (Ustawienia → Gra, `/ustaw blyski`):

- *Pełne* - ostre błyski (do trzech w wyładowaniu),
- *Łagodne* - jedno powolne rozjaśnienie o połowę słabsze, bez migotania,
- *Wył.* - teren i niebo nie błyskają wcale; zostaje piorun, łagodna
  poświata w chmurze i grzmot.

## Zima (1.14.0)

### Temperatura

Pole pogody ma teraz **temperaturę powietrza** (`sample.temp`, stopnie
Celsjusza, na poziomie morza). Składa się z:

- **pory roku:** średnio 9° wiosną, 20° latem, 8° jesienią i -5° zimą
  (`SEASON_TEMP`), z płynnym przejściem między porami;
- **klimatu:** pole temperatury generatora terenu przesuwa ją o do 18°
  w górę (gorące strony świata, `CLIMATE_HEAT` - na pustyni zimą śnieg
  nie leży, latem jest ponad 30°) albo o do 11° w dół (zimne,
  `CLIMATE_TEMP`). Do 1.14.0 włącznie klimat nie docierał do pogody
  w grze (błąd podłączenia) - temperatura zależała tylko od pory roku;
  poprawione w 1.14.1;
- **pory doby:** najcieplej po południu, najzimniej przed świtem - przy
  czystym niebie różnica to około 11°, pod zamkniętym niebem 4°;
- **układów:** za frontem chłodnym o kilka stopni zimniej, w wycinku
  ciepłym frontu ciepłego cieplej, pod burzą chłodny podmuch; wyż latem
  grzeje, a zimą mrozi (mroźne, pogodne noce); niż zimą jest łagodny;
- **opadu**, który chłodzi;
- **wysokości:** 0,08° chłodniej na każdy blok ponad poziom morza
  (`TEMP_LAPSE`) - na szczytach jest o ponad 6° zimniej niż nad morzem.

Pora roku i klimat określają temperaturę bazową (`sample.tempSlow`).
O tym, ile śniegu leży w okolicy, decyduje przebieg pogody. Temperaturę
sprawdzisz w `/pogoda`, w prognozie i na ekranie F3.

### Deszcz czy śnieg

O rodzaju opadu decyduje temperatura **tam, gdzie stoi gracz** (na jego
wysokości): powyżej 2° deszcz, poniżej zera śnieg, pomiędzy - deszcz ze
śniegiem (krople i płatki naraz). Dlatego w górach może padać śnieg, gdy
w dolinie leje.

- **Płatki** (`rendering/SnowFall.js`) liczy karta graficzna jak krople
  deszczu: do 5200 kwadratowych płatków w pudełku wokół kamery (tryb
  ziemniaka: 1400), każdy opada powoli, płynie z wiatrem i kołysze się
  na boki. Rodzaj zależy od temperatury:
  - *około zera* - duże, mokre płaty, cięższe, lecą prawie prosto,
  - *kilka stopni mrozu* - zwykły śnieg,
  - *duży mróz* - drobny, suchy puch, który wiatr niesie w całości.
- **Śnieżyca:** w silnym wietrze płatki lecą prawie poziomo i rozciągają
  się w smugi, a widoczność spada (śnieg zagęszcza powietrze ponad dwa
  razy mocniej niż deszcz).
- **Zamieć przy ziemi:** gdy leży śnieg i wieje od 4,5 bloku/s, wiatr
  porywa go z ziemi - nisko nad nią suną białe smugi (do 1500), także
  wtedy, gdy z nieba nic nie pada.
  (W 1.14.0 smugi były przez błąd shadera niewidoczne - krycie liczone
  w wierzchołkach zerowało się na obu końcach smugi; od 1.14.1 końce
  gasną w shaderze pikseli.)
- **Krupa śnieżna:** z wypiętrzonych chmur przelotnych opadów przy
  temperaturze około zera lecą drobne, białe kulki - mniejszy i wolniejszy
  grad (`Hail.js`), z cichym stukotem.
- Pod dachem, w jaskini i pod gęstą koroną śnieg nie pada (ta sama mapa
  schronienia co deszcz). Zasłona opadu na horyzoncie jest wtedy jasna.
- Śnieg nie moczy ziemi i nie szumi - słychać wiatr, a od 6,5 bloku/s
  **wycie wichury** (wysoki ton, który faluje z porywami; `WeatherAudio`).

### Śnieg na ziemi i drzewach (1.70.0)

**Śniegu przybywa, gdy pada.** Po suchej, mroźnej nocy na trawie może
osiąść szron, a ziemia wciąż będzie zielona. Podczas śnieżycy pojedyncze
białe plamy łączą się w coraz większe płaty. Zasypują wierzch i krawędzie
bloków, spod śniegu wystają źdźbła traw. Przy chodzeniu śnieg skrzypi.

- **Korony drzew** bieleją szybciej niż ziemia. Wiatr strąca śnieg
  z gałęzi, a gdy nadchodzi odwilż, na drzewach szybciej widać prześwity.
- **W górach** śnieg może się już utrzymywać, gdy w dolinie wciąż pada
  deszcz. Gra śledzi pokrywę na ziemi i na drzewach osobno na trzech
  wysokościach. Pomiędzy nimi zmienia się ona płynnie. Ośnieżone stoki
  widać też na horyzoncie i na mapie pogody.
- **Podczas odwilży** płaty kurczą się stopniowo. Im cieplej, tym
  szybciej topnieją. Ciepły deszcz dodatkowo przyspiesza roztopy.

### Głębokość śniegu i tropy (1.71.0)

Na początku opadu ziemia tylko bieleje. Potem na odsłoniętym terenie
rosną zaspy sięgające mniej więcej połowy bloku. Pod osłoną gałęzi
śnieg jest płytszy. Na zamarzniętej wodzie między nawianymi płatami
prześwituje lód.

- Pierwsze cztery centymetry puchu nie zmieniają tempa marszu. Im głębiej
  zapadają się nogi, tym krótszy krok i wolniejszy chód oraz bieg.
  W najgłębszym śniegu prędkość spada o 48%. Łatwiej wrócić po swoich
  śladach, szczególnie po kilkukrotnym przejściu tą samą trasą.
- Od 1.72.0 stopa gracza zostawia prosty kwadrat o boku 22,5 cm,
  zgodny z przekrojem nogi modelu. Po lądowaniu widać oba odciski.
  Przy rzece można znaleźć trójpalczaste tropy czapli i odciski płetw
  zimujących kaczek. Jeże i żaby zostawiają drobniejsze ślady, jeśli
  trafią na śnieg w okresie swojej aktywności. Młode mają mniejsze stopy.
- Świeży opad wypełnia zagłębienia. Ciepło i silny wiatr przyspieszają
  zacieranie tropów. Gdy stopnieje pokrywa albo puści lód, ślady znikają.
  Zapis przechowuje do 256 odcisków, w tym miejsce na 96 śladów butów.
  Do obejrzenia tropów z bliska wystarczy ustawić `/pogoda pokrywa 100`
  i przejść po otwartym terenie. `/pogoda auto` przywraca pogodę świata.

### Zamarzanie rzek i jezior (1.70.0)

Woda stygnie i ogrzewa się wolniej niż powietrze. Gra uśrednia
temperaturę z ostatnich godzin ze stałą czasową równą połowie doby gry. Dlatego
krótki przymrozek może wystarczyć do pojawienia się szronu, a rzeka
wciąż płynie.

- Najpierw zamarzają płytkie zatoczki i spokojne odcinki przy brzegu.
  Dalej od lądu, na głębokiej wodzie i w silnym nurcie potrzeba
  mocniejszego mrozu. Środek wartkiej rzeki może pozostać otwarty.
  Morze i wodospady nie zamarzają.
- **Cienki, przejrzysty lód nie utrzyma gracza.** Po grubszej tafli
  można chodzić. Na lodzie łatwo się ślizgać, więc przed krawędzią
  kucnij, żeby szybciej wyhamować. Tratwa zatrzyma się na grubej tafli.
  Wodę do garnka nabierzesz z otwartej wody.
- Wiosną, gdy woda się ogrzewa, najpierw otwierają się miejsca,
  w których lód był najcieńszy. Przy brzegu mogą jeszcze zostać płaty
  lodu. Pokrywa leży na powierzchni, więc pod nią nadal płyną ryby,
  a po roztopach rzeka ma to samo koryto, źródła i nurt.

**Po wczytaniu świata** gra przywraca śnieg na ziemi i drzewach oraz
temperaturę potrzebną do odtworzenia lodu w okolicy gracza (około
4 × 4 km). Poza zapisanym obszarem, w starszych światach i po dużym
skoku czasu szacuje stan na podstawie pogody z maksymalnie półtorej
doby gry.

### Szron

W mroźną (poniżej 1,5°), pogodną i cichą noc na wierzchach bloków,
pasku trawy i roślinach osiada **szron**: lekkie zbielenie z gęstszymi
białymi ziarnami. Pojawia się wieczorem, najmocniejszy jest o świcie,
znika przed południem; pod chmurami i w suchym klimacie jest słabszy,
w wietrze i opadzie nie ma go wcale. Tam, gdzie leży śnieg, szronu nie
widać.

## Pustynia i morze (1.15.0)

### Sucha ziemia i pył

Pył jest tylko tam, gdzie ziemia jest **sucha i goła**: na pustyni
i - słabiej - na sawannie. O suchości miejsca (`aridity`, 0-1) decydują
te same pola klimatu co o biomach: wilgotność i ciepło generatora terenu
(pustynia 1, sawanna 0,4). Tam, gdzie pada, i tam, gdzie ziemia jest
jeszcze mokra po deszczu, pyłu nie ma.

Próbka pola podaje `dust` (ile pyłu wisi w powietrzu, 0-1), `wall` (ile
z niego niesie ściana pyłu) i `arid` (suchość miejsca). Pył bierze się
z trzech rzeczy:

- **pyłowa mgiełka** (do 0,16): w upalne popołudnia (od 18°, pełna od
  30°) powietrze nad pustynią jest lekko zapylone nawet bez wiatru -
  horyzont żółknie, nocą pył opada;
- **wiatr:** od 4,2 bloku/s podnosi pył z ziemi, przy 9,5 jest burza
  piaskowa;
- **ściana pyłu (haboob):** przed frontem chłodnym (czoło ponad kilometr
  przed linią deszczu) i wokół komórki burzowej idzie ostra ściana pyłu.
  W suchym powietrzu deszcz paruje, zanim spadnie, więc podmuch jest dużo
  silniejszy: **w ścianie pyłu wieje o 6,5 bloku/s mocniej** niż w tym
  samym miejscu frontu nad wilgotną ziemią. Za ścianą przychodzi deszcz
  i zmywa pył.

| pył | nazwa w `/pogoda` | co widać |
|---|---|---|
| od 0,08 | pyłowa mgiełka | żółtawy horyzont |
| od 0,28 | pył w powietrzu | niebo płowieje, widać na około dwieście bloków, przy ziemi suną strugi piasku, w powietrzu lecą ziarna |
| od 0,6 | burza piaskowa | całe niebo w kolorze piasku, słońce przygasa o ponad połowę, widać na kilkadziesiąt bloków |
| od 0,6, w ścianie | ściana pyłu (haboob) | to samo, ale przychodzi nagle - czoło widać z kilku kilometrów |

Pył i stan morza podają `/pogoda`, prognoza („za 4 min: ściana pyłu
(haboob)"), mapa pogody i ekran F3.

### Jak to wygląda

- **Niebo i światło** (`sky/Sky.js` - `dust`): pył ma barwę piasku
  w świetle tej pory dnia (jedna dla nieba, mgiełki, ściany, ziaren
  i wirów). Lekki pył żółci tylko horyzont, burza piaskowa zamyka całe
  niebo; światło słońca słabnie do 38% i żółknie, rozproszone światło
  nieba ociepla się.
- **Powietrze:** pył zagęszcza je jak mgła, tylko mocniej (burza piaskowa:
  31 razy gęstsze niż zwykle - teren znika po kilkudziesięciu blokach)
  i sięga wysoko.
- **Ściana pyłu na niebie** (`cloudShader.js` - `dustWall`): shader nieba
  idzie promieniem przez pył z mapy pogody (12 próbek, gęściej przy
  kamerze) do wysokości 360 bloków. Lekki pył jest rzadki i niski; od
  około jednej trzeciej gęstnieje szybko - stąd **ostre czoło**
  i kłębiasty wierzch. U góry kłęby łapią światło, u podstawy ściana jest
  ciemna. Pył rysuje się przed tęczą, halo, deszczem i chmurami.
- **Daleki teren** tonie w pyle tak samo (pył tam, gdzie leży teren,
  i w połowie drogi do niego).
- **Piasek niesiony wiatrem** (`rendering/SandStorm.js`): do 4200 ziaren
  w powietrzu (od pyłu 0,24) i do 1800 strug przy samej ziemi (już przy
  lekkim pyle, gdy wieje). Pod dachem i w jaskini piasek nie leci; strugi
  suną po lądzie, nie po wodzie.
- **Dźwięk:** suchy syk piasku, który faluje z porywami (pod dachem
  prawie go nie słychać); wicher wyje jak w śnieżycy.

### Wiry pyłowe

W upalne (od 22°, najlepiej od 30°), słoneczne i prawie bezwietrzne
popołudnia nad suchą ziemią wstają **wiry pyłowe**: wąskie, kręcące się
słupy pyłu wysokie na 9-26 bloków. Każdy żyje 26-58 sekund, wędruje
z wiatrem i znika. Nocą, pod chmurami, w deszczu, w ścianie pyłu i przy
silnym wietrze ich nie ma; na sawannie są rzadsze.

Jak wyładowania burzy wiry **losują się z czasu gry i ziarna świata**
(`weather/DustDevils.js`: oczko 176 bloków, odcinek 48 s), więc wszyscy
gracze widzą te same wiry, a gra niczego nie zapisuje. Rysuje się
najwyżej trzy najbliższe (do 230 bloków) - po 520 drobin, wszystkie
jednym poleceniem rysowania (`rendering/DustDevilRenderer.js`).

### Sztorm

**Stan morza** (0-1) to wiatr nad otwartym morzem: do 2,5 bloku/s morze
jest spokojne, front ciepły daje lekką falę, front chłodny wzburza je,
a burza i najsilniejsze fronty dają sztorm (pełny od 7,5 bloku/s).
Jezior i rzek to nie dotyczy - generator terenu mówi pogodzie, gdzie jest
otwarte morze (`seaAt`).

- **Fale:** po tafli morza idą z wiatrem długie fale (15 i 7 bloków, do
  0,3 bloku wysokości) - dochodzą do zwykłego falowania wody. Tylko woda
  na poziomie morza i tylko w zasięgu prawdziwych chunków (dalej tafla
  jest płaska, jak woda dalekiego terenu).
- **Piana** płynie z grzbietami fal. Z bliska wiatr rozrywa białe krawędzie
  na krótkie smugi. Z oddaleniem drobne przerwy stopniowo się zlewają,
  a te same skupiska piany widać też na uproszczonej tafli morza.
- **Bryzgi:** nisko nad wodą lecą białe smugi (do 900).
- **Tratwa i liście na wodzie** unoszą się na fali - gra liczy ten sam
  rachunek co shader (`rendering/WaterWave.js`).
- **Dźwięk:** niski huk fal, tym niższy, im większe fale.

## Dźwięk (1.12.0)

`audio/WeatherAudio.js` - bez nagrań, z jednego bufora szumu i filtrów:

- **deszcz:** syk kropel, głośniejszy i niższy przy mocnym opadzie
  (mżawka cicha i wysoka) i niski pomruk ulewy;
- **wiatr:** słychać go od około 1,6 bloku/s, najgłośniejszy przy 9;
  faluje z porywami;
- **schronienie:** `RainShelter.cover()` mówi, jaka część kolumn wokół
  głowy gracza ma dach - pod dachem deszcz cichnie o ponad połowę i traci
  wysokie tony (zostaje bębnienie), wiatr też cichnie. W drzwiach jest
  pośrodku.

Dźwięk idzie przez suwak *Otoczenie*, milknie w pauzie i jest przytłumiony
pod wodą razem z resztą.

## Mgła, tęcza i halo (1.12.0)

- **Mgła poranna** (`sample.fog`): zbiera się między 2 a 9 rano przy
  czystym niebie i wietrze poniżej 3 bloków/s. Nie każdego ranka i nie
  wszędzie - plamy po kilka kilometrów, co rano inne; jesienią mniej
  więcej co trzeci ranek, wiosną i latem co piąty, zimą co dziesiąty
  (niebo jest wtedy częściej zamknięte), na pustyni prawie nigdy. Gęsta
  mgła zdarza się kilka razy rzadziej. Mgła
  zagęszcza powietrze kilkanaście razy i **leży nisko** (wysokość warstwy
  spada z 250 do 48 bloków): doliny toną, szczyty wystają. Niebo szarzeje.
- **Mgiełka po deszczu:** gdy przestaje padać, nad mokrą ziemią przez
  kilka minut unosi się lekka mgła.
- **Tęcza:** łuk 42° naprzeciw słońca z siedmiu pasów. Pojawia się, gdy
  słońce jest nisko (do około 40° nad horyzontem), świeci na gracza, a po
  przeciwnej stronie nieba pada (z mapy pogody, do 3000 bloków) albo pada
  tuż przy nim. Przy zachodzie łuk przygasa wraz ze słońcem. Komenda
  podglądu pozwala zobaczyć go bez deszczu i także wymaga słońca nad horyzontem.
- **Halo:** pierścień 22° wokół słońca albo księżyca, gdy niebo zasnuwa
  cienka warstwa chmur wysokich bez niższych chmur - tak wygląda niebo
  kilka minut przed frontem ciepłym.

## Komendy i mapa

| komenda | działanie |
|---|---|
| `/pogoda` | niebo nad tobą, piętra chmur, wiatr; najbliższy front albo burza i za ile minut tu będzie |
| `/pogoda prognoza` | zmiany nieba w tym miejscu na najbliższe półtorej doby gry |
| `/pogoda znajdz <rodzaj> [tp]` | najbliższy układ danego rodzaju; `tp` przenosi tuż przed niego |
| `/pogoda ustaw <rodzaj>` | ustawia pogodę nad tobą (stoi w miejscu) |
| `/pogoda ustaw <rodzaj> nadciaga` | układ zaczyna kilka tysięcy bloków pod wiatr i nadciąga jak prawdziwy |
| `/pogoda auto` | powrót do pogody liczonej samodzielnie |
| `/pogoda deszcz [0-100]`, `/pogoda sucho` | sam deszcz, do odwołania (do 20% - mżawka) |
| `/pogoda mgla [0-100]` | mgła nad tobą, do odwołania |
| `/pogoda tecza [wl\|wyl]` | tęcza, do odwołania (widać ją tyłem do niskiego słońca) |
| `/pogoda piorun [odległość] [chmura]` | wyładowanie przed tobą (domyślnie piorun w ziemię 150 bloków dalej; `chmura` - błysk w chmurze); komenda podaje, po ilu sekundach dojdzie grzmot |
| `/pogoda grad [0-100]` | grad nad tobą, do odwołania |
| `/pogoda temperatura <stopnie>` | ustawia temperaturę na poziomie morza do odwołania. W górach jest chłodniej. Sam mróz bez opadu nie zasypie ziemi |
| `/pogoda snieg [0-100]` | opad śniegu nad tobą (domyślnie 60%); gdy jest za ciepło, ustawia też -3° - ziemia bieleje, póki pada |
| `/pogoda pokrywa [0-100]` | pokazuje wybraną pokrywę śnieżną na ziemi i drzewach do odwołania. Nie przyspiesza zamarzania wody |
| `/pogoda szron [0-100]` | szron, do odwołania |
| `/pogoda pyl [0-100]` | pył w powietrzu wokół ciebie, do odwołania: 15 - pyłowa mgiełka, 40 - pył, od 60 burza piaskowa (bez ściany na horyzoncie) |
| `/pogoda haboob [teraz]` | ściana pyłu: front chłodny nadciąga nad „suchą" ziemię (także poza pustynią) - czoło dochodzi po około czterech minutach, za nim deszcz; `teraz` - od razu jesteś w ścianie |
| `/pogoda wir [0-100]` | wir pyłowy 14 bloków przed tobą (liczba - wielkość), na niecałą minutę |
| `/pogoda sztorm [0-100]` | stan morza do odwołania: same fale, piana i bryzgi na wodzie na poziomie morza (wiatr i niebo zostają). Prawdziwy sztorm: `/pogoda ustaw burza` albo `front-chlodny` nad morzem |
| `/mapa pogoda [skala]` | **mapa pogody na żywo**: chmury (im ciemniejsze, tym bardziej się piętrzą), deszcz (niebieski), śnieg (jasnoniebieski), zimowa pokrywa śnieżna (teren bieleje), burza (fioletowy), pył i burza piaskowa (płowy - ścianę pyłu widać jako ostry brzeg), wyładowania z ostatniej minuty (żółte: krzyżyk - piorun w ziemię, kropka - błysk w chmurze), linie frontów (czerwona - ciepły, niebieska - chłodny) i strzałki wiatru. Domyślnie 64 bloki na punkt (ponad 12 km). Przy otwartym czacie mysz pokazuje pogodę wskazanego miejsca |

**Jak obejrzeć zimę nad rzeką lub jeziorem**

1. Wpisz `/pogoda snieg 70`, a potem `/pogoda temperatura -12`.
   Obserwuj gałęzie i ziemię. Daj wodzie czas na ostygnięcie.
2. Wpisz `/pogoda sucho`, żeby zatrzymać opad. Gdy lód sięga już
   w głąb akwenu, wpisz `/pogoda temperatura 8` i obserwuj odwilż.
3. Przywróć naturalną pogodę komendą `/pogoda auto`. Polecenia pogodowe
   działają lokalnie, także podczas gry ze znajomymi.

Rodzaje: `pogodnie`, `pochmurno`, `front-cieply`, `front-chlodny`,
`burza`, `przelotne`, `pierzaste`.

Pogoda ustawiona komendą jest tylko u tego gracza i nie daje osiągnięć.
`/pogoda ustaw burza` stawia główną komórkę burzy nad tobą: pada, wieje
i błyska, ale nie sypie gradem bez przerwy (do gradu jest `/pogoda grad`).

## Ustawienia

- **Chmury** (Ustawienia → Obraz → zaawansowane, `/ustaw chmury`):
  *Pełne* (z bokami i wierzchem), *Płaskie* (sama podstawa - dużo
  tańsze), *Wył.* Jakość grafiki *Niska* i *Średnia* oraz telefon
  zaczynają z płaskimi, *Wysoka* i *Najwyższa* z pełnymi; tryb ziemniaka
  zawsze używa płaskich. Stary zapis ustawień zachowuje swoją jakość.
- **Cienie chmur** (`/ustaw cienie-chmur`): wł. / wył. W trybie ziemniaka
  wyłączone.
- **Mokra ziemia i kałuże** (`/ustaw mokra-ziemia`, od 1.12.0): wł. / wył.
  W trybie ziemniaka wyłączone; kropel jest wtedy 1600 zamiast 6000.
- **Pokrywa śnieżna i szron** (`/ustaw snieg`, od 1.14.0): wł. / wył.
  Wyłączenie pokrywy wyłącza też lokalnie opór śniegu i nowe ślady.
  Działa także w trybie ziemniaka (płatków jest wtedy 1400 zamiast 5200,
  smug zamieci 400 zamiast 1500).
- **Fale i piana sztormu** (`/ustaw fale-sztormu`, od 1.15.0): wł. / wył.
  Wyłącza fale sztormowe, pianę, bryzgi i huk fal (stan morza w `/pogoda`
  zostaje). W trybie ziemniaka bryzgów jest 250 zamiast 900, ziaren
  piasku 1100 zamiast 4200, strug 500 zamiast 1800, a drobin wiru 170
  zamiast 520. Pył, piasek i wiry nie mają osobnego ustawienia: znikają
  razem z chmurami (*Chmury: Wył.*).
- **Błyski burzy** (Ustawienia → Gra, `/ustaw blyski`, od 1.13.0):
  *Pełne* / *Łagodne* / *Wył.* - opis wyżej. W trybie ziemniaka gradu
  jest 400 kulek zamiast 1400 i nie ma białego nalotu.

## Wydajność

- **Procesor:** pogoda ma własny etap w `/wydajnosc` („Pogoda (mapa
  chmur, wiatr)"). Na maszynie testowej 0,33 ms na klatkę średnio.
  Przy wejściu do świata i po dalekim teleporcie mapa liczy się raz
  w całości (ok. 0,1 s).
- **Karta graficzna:** chmury liczą się dla pikseli nieba; czyste niebo
  kończy się po czterech odczytach mapy. Cień chmur to trzy odczyty
  tekstury na piksel terenu. **Kosztu na prawdziwej karcie nie zmierzono**
  - tutaj gra działa tylko na programowym rysowaniu. Do sprawdzenia
  u Kamila: `/wydajnosc test` z chmurami pełnymi, płaskimi i wyłączonymi.

- **Deszcz (1.12.0):** krople i rozpryski to dwa polecenia rysowania
  i żadnej pracy procesora na kroplę; mapa schronienia to około 130
  kolumn na klatkę. Mokra ziemia to jeden odczyt tekstury więcej na piksel
  terenu, kałuże dwa (tylko na mokrych wierzchach). Kurtyny deszczu liczą
  się tylko, gdy w zasięgu mapy pada. Kosztu na prawdziwej karcie także
  tu nie zmierzono.

- **Burze (1.13.0):** losowanie wyładowań to jeden przebieg na sekundę
  gry (2600 kratek, około 0,8 ms) i tylko wtedy, gdy mapa pogody ma
  w zasięgu burzę. Błysk na terenie korzysta z istniejącego światła
  meteorytu w shaderach (bez nowej pracy na piksel; doszło jedno
  mnożenie przez światło nieba). Poświata w chmurach, ciemnienie chmur
  burzowych i nalot gradu liczą się w shaderach tylko wtedy, gdy coś
  błyska, jest burza albo leży grad. Piorun to dwa polecenia rysowania
  na czas błysku, grad - dwa, gdy pada. Kosztu na prawdziwej karcie
  także tu nie zmierzono.

- **Zima.** Płatki i zamieć wymagają po jednym poleceniu rysowania.
  Gra aktualizuje pokrywę na ziemi i na koronach drzew wierszami
  mapy pogody. Zmiany pokrywy nie wymagają przebudowy terenu.
  `SurfaceIce.js` wyznacza warunki zamarzania dla wczytanych odcinków
  rzek i jezior. Widok tafli i ruch gracza korzystają z tej samej mapy
  lodu.

W 1.71.0 doszły testy grubości i geometrii śniegu, zapisu odcisków,
tempa marszu i tropów zwierząt (`sprawdz_zaspy`, `sprawdz_odciski`,
`sprawdz_marsz_w_sniegu` i `sprawdz_tropy_zwierzat` w katalogu `tools`).

W 1.70.0 doszły testy przyrostu i topnienia śniegu oraz zapisu pogody
(`tools/sprawdz_pokrywe_sniegu.mjs`), zamarzania rzek i jezior
(`tools/sprawdz_zamarzanie.mjs`), wyglądu tafli
(`tools/sprawdz_wyglad_lodu.mjs`) i ruchu gracza oraz tratwy
(`tools/sprawdz_chodzenie_po_lodzie.mjs`).

- **Pustynia i morze (1.15.0):** pył to kilkanaście działań więcej
  w próbce pola pogody i jeden kanał istniejącej tekstury mapy (bez nowej
  tekstury i bez nowego odczytu w shaderze bloków). Ściana pyłu na niebie
  to 12 próbek po dwa odczyty na piksel nieba - **tylko gdy w zasięgu
  mapy pogody jest pył**; na dalekim terenie dwa odczyty. Piasek, strugi
  i bryzgi to po jednym poleceniu rysowania, wiry - jedno na wszystkie.
  Losowanie wirów zajmuje setne części milisekundy na klatkę (pogoda
  oczek jest zapamiętywana). Fale sztormu to kilka sinusów na wierzchołek
  wody. Od 1.15.1 daleka piana korzysta z jednej próbki tekstury szumu,
  a bliskie grzbiety dostają dodatkową próbkę do rysowania drobnych przerw.
  [Porównanie pogody na RTX 3050 Laptop w 1080p](pomiary/pogoda-1.15.1/README.md)

## Osiągnięcia

*Pierwsze krople* (deszcz, który przyniosła pogoda), *Wiatr we włosach*
(wiatr od 6 bloków/s), *Ani jednej chmurki* (środek wyżu w dzień),
*Głowa w chmurach* (wlot w niską chmurę). Od 1.12.0: *Niech sobie pada*
(deszcz przeczekany pod dachem), *Siedem kolorów* (tęcza), *Mleko*
(gęsta poranna mgła). Od 1.13.0: *Raz, dwa, trzy...* (piorun w ziemię
nie dalej niż kilometr), *O włos* (piorun bliżej niż 50 bloków),
*Kulki lodu* (grad pod gołym niebem). Od 1.14.0: *Pierwszy śnieg*
(opad śniegu), *Zadymka* (śnieżyca: gęsty śnieg i silny wiatr), *Biało,
bielutko* (pełna pokrywa śnieżna pod gołym niebem), *Srebrny poranek*
(szron). Od 1.15.0: *Piasek w zębach* (burza piaskowa pod gołym niebem),
*Ściana* (ściana pyłu, która przyszła sama), *Diabełek* (wejście w wir
pyłowy), *Wilk morski* (sztorm na otwartym morzu - na tratwie albo
wpław).

## Sprawdzenia

`tools/sprawdz_pogode.mjs` (ponad 5000 sprawdzeń): powtarzalność
i zakresy pola, gładkość w czasie i przestrzeni, ruch układów, przekroje
frontów, pory roku i klimat, mapa pogody w teksturze (także po
przesunięciu okna), światło, cienie i wiatr, szum chmur i próg pokrycia,
kolory chmur o różnych porach, opisy słowne, prognoza, komenda, mapa,
ustawienia, osiągnięcia i wpięcie w grę.

`tools/sprawdz_deszcz.mjs` (ponad 3800 sprawdzeń, 1.12.0): mgła poranna
(pora, niebo, wiatr, pory roku, klimat), druga mapa pogody i pamięć
mokrej ziemi, tęcza i halo, mapa schronienia na prawdziwych chunkach
(dach, liście, woda, postawiony dach, okno za graczem), krople (mżawka,
ulewa, ukos, zawijanie, tryb ziemniaka), głośności i filtry dźwięku oraz
łańcuch Web Audio na atrapie, gęstość powietrza, shadery, komenda,
ustawienia, osiągnięcia.

`tools/sprawdz_burze.mjs` (ponad 400 tysięcy sprawdzeń, 1.13.0):
losowanie wyładowań (tylko w burzy, to samo z każdego miejsca, pory
roku), grad w polu pogody, błysk (liczba i odstępy impulsów, tryb
łagodny bez migotania), burza w grze klatka po klatce (każde wyładowanie
raz, światło, poświata w chmurach, przeskok czasu, komenda), kanał
pioruna (ciągłość, odnogi, bufor, dwa przebiegi), grzmot (opóźnienie,
trzask, pomruk, schronienie, kolejka głosów na atrapie Web Audio), grad
(kulki, tryb ziemniaka, stukot, nalot), shadery, komendy, ustawienie,
osiągnięcia.

`tools/sprawdz_zime.mjs` (ponad 16 tysięcy sprawdzeń, 1.14.0):
temperatura (pory roku, klimat, pora doby pod czystym i zamkniętym
niebem, układy, wysokość, zakres i gładkość), deszcz czy śnieg, szron,
trzecia mapa pogody (temperatury w bajtach, świeży opad przybywa, leży
na mrozie i topnieje w cieple, śnieg nie moczy ziemi), pokrywa śnieżna
(ten sam rachunek w grze i w shaderze, góry i doliny, ustawienie,
komendy), płatki, śnieżyca, zamieć przy ziemi i krupa, opisy słowne,
komendy, wycie wiatru, shadery (także boki bloków trawy), osiągnięcia,
mapa.

`tools/sprawdz_pustynie.mjs` (prawie 8 tysięcy sprawdzeń, 1.15.0):
suchość z klimatu, pył w polu pogody (mgiełka, wiatr, ściana przed
frontem i wokół burzy, ostre czoło, podmuch, deszcz zmywa pył, poza
suchą ziemią zero), kanał pyłu na mapie i pył nad graczem (mokra ziemia,
komendy), niebo i światło w pyle (także powrót do czystego nieba),
gęstość powietrza, shadery ściany pyłu i dalekiego terenu, piasek,
strugi i bryzgi (także to, że krycie smugi nie zależy od rogu kwadratu -
błąd zamieci z 1.14.0), wiry pyłowe (warunki, te same u wszystkich
graczy, ruch, koszt, rysowanie), fale sztormu (gra i shader liczą to
samo), opisy słowne i prognoza, komendy, dźwięk, osiągnięcia, ustawienie.

Testy przeglądarkowe, które oglądają drzewa, tekstury i wodospady, mają
stałe progi kolorów i nie dotyczą pogody, więc ją wyłączają
(`tools/fixtures/calm-weather.js`: bez chmur, cieni chmur, mokrej ziemi,
deszczu, mgły, gradu, burzy i pokrywy śnieżnej; bez chmur nie ma też pyłu, piasku, wirów ani sztormu) - świat testów o ziarnie 42 zaczyna się w deszczu
frontowym, a chmury i deszcz liczone programowo wydłużały te testy
o jedną czwartą. `tools/fixtures/waterfall-ripple-benchmark.js` włącza
deszcz tak jak komenda (`game.rainOverride`). Testy materiałów
(`tools/*_render_checks.js`) wyłączają pogodę w shaderach na swój czas
(`tools/render_check_weather.js`), bo porównują teren z modelami,
a modele nie mokną, nie dostają cienia chmur i mają inne światło nieba
niż ściana obok (błysk burzy). Shadery pogody kompilują
się i rysują w testach prawdziwej gry z domyślnymi ustawieniami (światło,
paczka, gra wieloosobowa, logi). Do powtarzalnych porównań światła w grze
służy `/pogoda ustaw pogodnie`.

## Braki (stan na 1.15.0)

- **Pył i sztorm to tylko obraz i dźwięk:** burza piaskowa nie zasypuje
  niczego piaskiem, nie rani i nie spowalnia; wir pyłowy nie porywa
  przedmiotów ani gracza; sztorm nie spycha tratwy i nie utrudnia
  pływania (część 6).
- **Pył w zamkniętym pomieszczeniu:** piasek pod dach nie wlatuje
  i daleki widok gaśnie tylko pod gołym niebem, ale barwa nieba za oknem
  i przygaszone słońce są takie same w środku i na zewnątrz.
- **Modele nie toną w ścianie pyłu z daleka** inaczej niż teren: skrzynia
  czy gracz 300 bloków dalej dostają tylko pył z miejsca kamery.
- **Fale sztormu nie znają brzegu:** przy plaży tafla podnosi się
  i opada o tyle samo co na pełnym morzu (nie ma przyboju ani fal
  załamujących się na płyciźnie); woda w jaskini na poziomie morza też
  faluje. Jeziora leżące dokładnie na poziomie morza falują, gdy gracz
  jest w sztormie na morzu obok.
- **Fale są tylko w zasięgu prawdziwych chunków** - dalekie morze jest
  płaskie i ma samą pianę.
- **Gracz nie kołysze się na fali** (tratwa i liście tak).
- **Wiry pyłowe stoją na najwyższym bloku** - także na koronie drzewa;
  nie omijają przeszkód i nie mają własnego dźwięku.
- **Suchość to pole klimatu, nie bloki:** pył podnosi się też z plaży,
  trawy czy skały, jeśli leżą w suchym klimacie, a na piasku poza nim -
  nie.
- **Ściana pyłu jest wyższa niż podstawa chmur niskich** i rysuje się
  przed nimi także wtedy, gdy chmura jest bliżej niż ściana.
- `/pogoda pyl`, `haboob`, `wir` i `sztorm` działają tylko u gracza,
  który je wpisał (jak reszta pogody z komendy).

Z wcześniejszych części:

- **Puch nie jest blokiem budowlanym.** Nie można go zebrać. Stopy
  opierają się o grunt lub mocny lód. Z bliska gra pokazuje wgłębienia
  w śniegu, w oddali tylko białą pokrywę. Pod wąskim okapem mogą
  pojawić się pojedyncze płaty.
- **Zamieć nie usypuje zasp** i nie zna przeszkód - smugi suną po ziemi
  także za ścianą, jeśli nie ma nad nimi dachu.
- **Szron i śnieg są jedne dla wszystkich bloków** - piasek, kamień
  i deski bieleją tak samo jak trawa; szron nie rysuje się na szybach.
- W trybie szybkich liści korony zachowują pełny kształt także zimą
  (zobacz [Pory roku](pory-roku.md)).
- **Tęcza zimą** nie odróżnia śniegu od deszczu, a mgła nie zamarza
  w szadź.
- **`/pogoda temperatura`, `snieg`, `pokrywa` i `szron` działają tylko
  u gracza, który je wpisał.**

- **Piorun to tylko światło i dźwięk** (ustalenie z Kamilem): nie
  podpala, nie rani i nie zostawia śladu w miejscu uderzenia.
- **Błysk nie rzuca cieni** - światło przechodzi przez góry i drzewa;
  o tym, co ciemne, decyduje tylko światło nieba na ścianie. Świeci
  jedno, najsilniejsze wyładowanie naraz, a gdy leci meteoryt - żadne.
- **Daleki piorun jest nisko nad horyzontem.** Podstawa chmur leży około
  140 bloków nad graczem, więc z dwóch kilometrów kanał ma na ekranie
  kilka stopni wysokości i w lesie chowa się za drzewami - z daleka
  burzę widać głównie po rozbłyskach chmur.
- **Wyładowanie w chmurze nie ma kształtu** - to okrągła poświata, bez
  rozgałęzionych błyskawic pełznących po spodzie chmury.
- **Grzmot nie zna gór ani wody:** nie ma echa w dolinach, pod wodą
  słychać go jak resztę świata. Głośności i barwy nie dało się tu
  odsłuchać (do oceny u Kamila).
- **Grad jest wszędzie taki sam** (jedna wielkość kulek) i nie robi
  nic poza obrazem i dźwiękiem; biały nalot jest tylko na blokach
  w okolicy miejsca, w którym gracz stał pod gradem (nie na dalekim
  terenie, liściach i roślinach).
- **Zimą też bywa burza** - od 1.14.0 ze śniegiem i krupą zamiast
  deszczu, gdy jest mróz; błyska i grzmi tak samo.
- **Krople deszczu i woda nie błyskają** razem z piorunem; kałuże go nie
  odbijają.
- **Burza idzie z czasem gry:** gdy czas stoi (`/czas predkosc 0`), nie
  błyska (także `/pogoda piorun` czeka na ruszenie czasu); przy mocno
  przyspieszonym czasie błyski są krótsze, niż da się zobaczyć.
- **`/pogoda piorun` i `grad` działają tylko u gracza, który je wpisał.**
- **Kurtyna deszczu z daleka jest niska.** Podstawa chmur leży około 140
  bloków nad graczem, więc z 2000 bloków zasłona ma na ekranie tylko
  kilka stopni wysokości - wyraźna robi się poniżej kilometra.
- **Mgła jest jedna dla całego widoku** (liczona nad graczem): z góry nie
  widać osobnej ławicy mgły w dolinie, a stojąc poza mgłą nie widać jej
  z daleka.
- **Mokra ziemia nie zna dachów dalej niż światło nieba:** o tym, co
  suche, decyduje światło nieba na ścianie, więc pod wąskim okapem ściana
  też ciemnieje. Kałuże nie znikają na stokach (są tylko na płaskich
  wierzchach bloków, ale także na szczycie wzgórza) i nie mają kręgów
  od kropel.
- **Liście zatrzymują cały deszcz** - pod koroną jest sucho, nic z niej
  nie kapie.
- **Dźwięk deszczu jest jeden:** nie różni się o liście, wodę i dach
  (poza przytłumieniem w schronieniu); pojedynczych kropel o dach nie
  słychać.
- **Kropli nie zatrzymują modele** (skrzynia, ognisko, tratwa) ani
  rośliny; deszcz nie gasi jeszcze ogniska (część 6).
- **Tęcza i halo są tylko na niebie** - nie rysują się na tle terenu
  (podstawa łuku znika za horyzontem).
- **Daleka ściana chmur jest mało wyrazista** - z kilku kilometrów
  piętrzące się chmury zlewają się w jasny pas z ciemną podstawą.
- **Cienia chmur nie dostają** modele (gracz, przedmioty na ziemi,
  skrzynie, ogniska) ani rozbryzgi wodospadów; promienie światła
  w powietrzu też o nim nie wiedzą.
- **Woda nie odbija chmur** (odbija sam kolor nieba).
- **Paleta światła „Poprzednia"** (`/swiatlo paleta poprzednia`) nie
  ciemnieje pod zachmurzeniem i nie gęstnieje we mgle.
- **Rośliny przechylają się zawsze w tę samą stronę** - zmienia się siła
  kołysania, nie kierunek.
- **Tło menu nie ma chmur ani deszczu**, a chmury na kuli Ziemi (widok
  z kosmosu) nie są tymi z pola pogody.
- **Przeskok czasu** (sen, `/czas`) przeskakuje też pogodę; mokra ziemia
  po cofnięciu czasu liczy się od nowa.
- **`/pogoda ustaw`, `mgla` i `tecza` nie są wysyłane innym graczom.**
