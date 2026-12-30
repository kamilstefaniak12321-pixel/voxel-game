# Historia zmian

Wszystko, co trafiło do gry - od pierwszego chunka po wytwarzanie.
Najnowsze na górze. Numer wersji to `"version"` w `package.json`
(nowa wersja = nowe wydanie aplikacji na Windows i Androida); zmiany
sprzed 0.1.0 są na dole, w części *Początki*. Przy każdej wersji jest
numer pull requesta (#), w którym weszła.

Pełny opis gry - bloki, przedmioty, przepisy, osiągnięcia - jest
w wiki: [`docs/wiki/`](docs/wiki/README.md).

---

## 1.75.0 - Samodzielna gra na Windows

Wersja robocza względem 1.74.0. Obejmuje także wcześniejsze zmiany od
publicznego wydania 1.54.2 opisane poniżej.

- Nowe okno Windows z OpenGL, własnym dźwiękiem i obsługą myszy oraz
  klawiatury. Wersja przenośna działa bez przeglądarki i bez Electron.
- Wspólny świat, modele i zasady gry. Menu, ekwipunek, wytwarzanie,
  mapa, czat i HUD są rysowane bezpośrednio w oknie gry.
- Zapis do SQLite w osobnym profilu. Osobne narzędzie `import.cmd`
  pozwala przenieść dotychczasowe światy.
- **F2** zapisuje zrzut ekranu, a **F11** przełącza pełny ekran.
  Paczkę tekstur ZIP lub skórkę PNG można upuścić na menu główne.

## 1.74.0 - Wiatr na łące

Wersja robocza. Zmiany względem 1.73.0.

- Podmuchy wędrują po łące zgodnie z kierunkiem i prędkością wiatru.
  Źdźbła i kwiaty uginają się przed cięższymi koronami drzew.
- Rośliny rozchylają się pod graczem, gośćmi i zwierzętami. Po przejściu
  wracają sprężyście do pionu. Bieg mocniej odgina źdźbła niż wolny krok.
- Cienie słoneczne i cienie przy ognisku uwzględniają ugięcie. Huby,
  porosty i zwisające brzegi barwinka pozostają przytwierdzone.
- W ustawieniach modeli osobno wyłączysz kołysanie na wietrze i reakcje
  na przejście. Ugięcie jest częścią ustawienia „Animacje roślin”.

## 1.73.0 - Roślinność i runo

Wersja robocza. Zmiany względem 1.72.0.

- Źdźbła, liście i płatki mają bardziej zróżnicowane kształty. Kępy traw
  rozchylają się ku światłu, a dłuższe liście opadają na końcach.
- Nowe rysunki roślin podkreślają unerwienie liści, różnice między gatunkami
  i barwy kwiatów. Własne paczki tekstur nadal mają pierwszeństwo.
- Sadzonki iglaków mają piętra gałęzi, a kwiaty i trzciny lekko pochylone
  główki. Krzewy zachowują układ pędów po zerwaniu owoców.
- Na torfowcach, mchach, porostach i poziomkach widać drobne skupiska
  listków. Z daleka poszczególne gatunki łatwiej rozpoznać po sylwetce.
- Celownik uwzględnia zwężenia, skręt i prześwity liści z obu stron.
- Poprawka animacji sadzenia i zbioru. W trybie prostym i półrealistycznym
  krzewy owocowe mogły się zniekształcać i rozciągać sąsiednie rośliny.

## 1.72.0 - Ruch postaci

Wersja robocza. Zmiany względem 1.71.0.

- Kroki, ruch ręki, kołysanie widoku i cień postaci mają wspólny rytm.
  Cień pokazuje ruch kończyn i kształt trzymanego przedmiotu.
- Bieg, postój i skradanie mają subtelne warianty. Przy hamowaniu
  postać przenosi ciężar, a ramiona jeszcze przez chwilę nadążają za ruchem.
- W śniegu zostają proste kwadratowe ślady odpowiadające stopom postaci.
  Tropy zwierząt zachowują własne kształty.
- Przy zmianie kamery dłoń zachowuje moment zamachu i wymiany przedmiotu.
  W grze ze znajomymi widać też różnicę między krótkim i długim zamachem.

## 1.71.0 - Tropy na śniegu

Wersja robocza. Zmiany względem 1.70.0.

- Śnieg tworzy warstwę o zmiennej grubości. Na otwartym terenie
  miejscami sięga do kolan, na lodzie jest cieńszy.
- W puchu zostają odciski butów, łap i ptasich stóp. Świeży opad
  zasypuje ślady, a podczas odwilży znikają razem z pokrywą.
- Im głębszy śnieg, tym bardziej zapadają się w nim nogi i tym wolniej
  można iść lub biec. Wydeptanym szlakiem idzie się łatwiej.

## 1.70.0 - Zamarznięte rozlewiska

Wersja robocza. Zmiany względem 1.69.0.

- Śnieg przybywa w czasie opadu, a podczas odwilży znika stopniowo.
  Na drzewach osiada szybciej niż na ziemi. Wiatr strąca go z gałęzi.
  Gra pamięta opady i temperaturę okolicy również po ponownym wczytaniu.
- Zatoki, płycizny i spokojne brzegi rzek i jezior zamarzają pierwsze.
  Na głębokiej wodzie i w szybkim nurcie potrzeba dłuższego mrozu.
  Morza i wodospady pozostają otwarte. Wiosną lód cofa się stopniowo.
- Cienki lód jest przejrzysty. Na grubszej tafli widać jasne rysy
  i płaty nawianego śniegu. Po takiej tafli można chodzić i ślizgać się.
  Tratwy zatrzymują się na krawędzi. Wodę do garnka nabierzesz tam,
  gdzie tafla się jeszcze nie zamknęła. Ryby nadal pływają pod lodem.

## 1.69.0 - Rytm pór roku

Wersja robocza. Zmiany względem 1.68.0.

- Pierwsze oznaki kolejnej pory pojawiają się już kilka dni przed nowiem.
  Rok nadal trwa 32 doby. Można grać dalej w dotychczasowym świecie.
- Trawy i korony drzew zmieniają barwy również na horyzoncie. Wiosną
  kwitną wiśnie, później jakarandy. Na wysoko położonych łąkach kwiaty
  rozwijają się później. Tempo wzrostu zmienia się także w czasie snu.
  Płynnie zmieniają się też wypływ soków i żywicy oraz podatność na ogień.
  Zimą przerzedzone korony przepuszczają więcej słońca.
- Wiosną częściej pada przelotny deszcz, latem rosną chmury burzowe.
  Jesienią dłużej utrzymuje się poranna mgła, przybywa mżawki i porywów
  wiatru. Zimą śnieg i szron zależą od lokalnej temperatury.
- Część dzikich ptaków odlatuje jesienią, bobry znoszą zapasy, wydry
  zmieniają rytm zabawy, a rodziny jeży szykują się do snu. W wodzie
  zmieniają się głębokość pływania, tempo i odstępy w ławicach.
- Gatunki mają różne okresy zalotów. Trwające zaloty i opieka nad
  młodymi mogą być kontynuowane po zmianie pory.
- Komenda `/pora ustaw` zachowuje godzinę i trafia w wybrany dzień.
  Błędny numer dnia nie przesuwa już zegara.

## 1.68.0 - Leśne szlaki

Wersja robocza. Zmiany względem 1.67.1.

- Nowe menu otwiera widok na zakole rzeki. Nad lasem płyną chmury, a przy wyborze świata kamera zbliża się do kaskad. Podczas wczytywania widać pikselową panoramę gór.
- Menu, pauza, samouczek, pasek przedmiotów, ekwipunek, skrzynie i sterowanie dotykowe mają wspólną oprawę. Domyślny motyw łączy ciemną zieleń z miodowymi podświetleniami. Nadal można wybrać Lepidolit i Szare drewno.
- Nowe rysunki traw, liści, kwiatów, krzewów i upraw są widoczne w świecie i na ikonach. Po zbiorze owoce znikają, a pędy zostają na swoich miejscach.
- Chmury mają wyraźniej oświetlone krawędzie i chłodniejsze spody. Zmieniają barwy o świcie i zmierzchu. Odświeżyliśmy też słońce, księżyc, nocne niebo, deszcz i śnieg.
- Zachowane zostały dotychczasowe światy, reguły pogody, pory wzrostu roślin i pierwszeństwo własnych paczek tekstur.

## 1.67.1 - Płynniejsze wczytywanie i rysowanie świata

Wersja robocza. Zmiany względem 1.67.0.

- Podczas ładowania przygotowujemy pogodę, barwy roślin dla aktualnej
  pory roku i wątek doczytujący teren po rozpoczęciu wędrówki.
- Gra pomija więcej niewidocznych fragmentów krajobrazu w widoku gracza
  i odbiciach wody. Zasięg widzenia i rozdzielczość pozostają takie same.
- Budowa i łączenie siatek terenu lepiej dzielą czas między klatkami.
  Wątki robocze zużywają mniej pamięci. Przyspieszono obliczanie
  światła pod koronami drzew i szukanie siedlisk ryb.
- Test wydajności pokazuje osobno koszt rysowania odbić.

## 1.67.0 - Rodziny zwierząt

Wersja robocza. Zmiany względem 1.66.0.

- Dzikie i oswojone zwierzęta same dobierają się w pary. Nad wodą
  spotkasz rodziny z młodymi, a po zmroku także małe jeżyki.
- Kaczątka trzymają się kaczki, młode wydry uczą się nurkować,
  a kijankom wyrastają łapki. Dorastające zwierzęta stopniowo
  stają się samodzielne.
- Wyceluj pustą ręką, żeby sprawdzić, jak rośnie młode. Po powrocie
  do świata gra pamięta rodziny i zaufanie każdego osobnika.

## 1.66.0 - Karmienie i oswajanie zwierząt

Wersja robocza. Zmiany względem 1.65.0.

- Każdy gatunek ma ulubiony przysmak. Wyceluj pustą ręką, żeby poznać
  jego nazwę i sprawdzić, ile zaufania udało Ci się zdobyć.
- Trzy posiłki wystarczą, by zwierzę Ci zaufało. Gdy wrócisz w pobliże,
  podejdzie lub podpłynie do Ciebie nawet bez jedzenia.
- Świat pamięta karmienia każdego osobnika osobno, również w ławicy.
  Goście mają własny postęp oswajania.

## 1.65.0 - Jak zwierzęta reagują na gracza

Wersja robocza. Zmiany względem 1.64.0.

- Podejdź w kucki i zatrzymaj się na kilka sekund. Zwierzęta mogą
  popatrzeć na Ciebie i wrócić do swoich zajęć. Bieg, uderzenia
  i głośne wejście do wody płoszą je z większej odległości.
- Zaciekawiona wydra podpływa bliżej. Kaczki możesz zwabić, trzymając
  groch lub strąk grochu. Łabędzie obracają się ku Tobie, a czaple
  przerywają polowanie. Jeśli podejdziesz za blisko, ptaki odlatują.
- Bóbr przerywa pracę, uderza ogonem o wodę i szuka schronienia.
  Po uspokojeniu wraca do przerwanej budowy. Żaby zastygają przed
  skokiem, raki odskakują w tył, a spłoszone ławice się rozpraszają.

## 1.64.0 - Bobry i wydry

Wersja robocza. Zmiany względem 1.63.0.

- Przy rzekach i jeziorach można spotkać bobry. Zbierają gałęzie,
  przenoszą je w pysku i stopniowo budują krótką tamę oraz żeremie.
  Konstrukcje zostają w świecie po zapisie i można je rozebrać.
- Wydry pływają parami, schodzą pod wodę, wracają po oddech i gonią
  się na płyciznach. Przy brzegu obracają się na grzbiet i bawią łapkami.

## 1.63.0 - Ptaki wodne

Wersja robocza. Zmiany względem 1.62.0.

- Nad rzekami i jeziorami spotkasz krzyżówki, łabędzie nieme i czaple
  siwe. Kaczki zanurzają głowę i unoszą ogon, łabędzie sięgają szyją
  pod wodę, a czaple z brzegu wypatrują ruchu i szybko zanurzają dziób.
- Kiedy podejdziesz za blisko, ptaki odlatują. Kaczki szybko podrywają
  się z wody, łabędzie rozpędzają się po tafli, a czaple wyciągają nogi
  i składają szyję w locie.
- Po ruchach łap i dziobów rozchodzą się kręgi. Ptaki można obserwować
  również w zapisanych światach, na brzegach z dostępem do otwartej wody.

## 1.62.0 - Życie w rzekach i jeziorach

Wersja robocza. Zmiany względem 1.61.0.

- Pstrągi, okonie i płocie pływają w ławicach. Szczupaki samotnie
  czatują w wodzie. W nurcie ryby ustawiają się pod prąd i pracują
  ogonem nawet wtedy, gdy utrzymują się w miejscu.
- Raki przeszukują dno, szukają osłony przy skałach i uciekają tyłem.
- Kiedy podejdziesz do żaby, skoczy z brzegu do wody. Po Twoim
  odejściu może z powrotem wskoczyć na brzeg.
- Gra wykonuje mniej pracy przy rysowaniu horyzontu i rozkłada
  wczytywanie terenu na więcej klatek podczas odświeżania odbić.

## 1.61.0 - Życie pod wodą

Wersja robocza. Zmiany względem 1.60.0.

- Nad rafami pływają błazenki, pokolce i chetoniki. W otwartej
  wodzie spotkasz większe ławice sardynek i makreli.
- Ryby pilnują odstępu, omijają skały i zakręcają razem. Kiedy nurek
  szybko się zbliży, rozpraszają się i po chwili wracają do grupy.
- Meduzy unoszą się w toni, kurczą dzwony i ciągną za sobą falujące
  nici. Żółwie morskie pracują przednimi płetwami, szybują i wracają
  pod powierzchnię, żeby zaczerpnąć powietrza.
- Morskie zwierzęta można obserwować również w zapisanych światach
  z biomem morza. Nie trzeba tworzyć nowego świata.

## 1.60.0 - Rafy, rowy oceaniczne i morskie wybrzeża

Wersja robocza. Zmiany względem 1.59.0.

- W nowych światach „Realistycznych” na ciepłych płyciznach można
  znaleźć rafy z koralami rozgałęzionymi, wachlarzowatymi, stołowymi
  i rurkowymi. Między skałami rosną trawy morskie i wysokie listownice.
- Piaszczyste ławice przechodzą w żwirowiska i skaliste grzbiety.
  Na otwartym morzu dno przecinają głębokie, kręte rowy oceaniczne.
- Wzdłuż brzegu ciągną się szerokie plaże z wydmami, kamieniste zatoki
  i skaliste klify. Fale załamują się przy brzegu i zostawiają pasy
  piany, także przy spokojnej pogodzie.
- Starsze światy zachowują swój generator terenu i zyskują animację
  przyboju na morskich brzegach.

## 1.59.0 - Naturalne brzegi i wodospady

Wersja robocza. Zmiany względem 1.58.0.

- W nowych światach „Realistycznych” nad rzekami i jeziorami powstają
  żwirowe łachy, piaszczyste przejścia i wilgotne zatoczki. Luźne kamienie
  mają różne kształty i można je zbierać. W górach i na bystrzach jest ich więcej.
- W płytkiej, spokojnej wodzie rosną pałki, grzybienie i rzęsa. Nad brzegiem
  trzcina przeplata się z turzycami, krwawnicą, paprociami i kwiatami.
- Woda na progu wodospadu płynnie zawija się w dół od pierwszego bloku.
  Strugi przyspieszają, a u ich podnóża piana rozchodzi się w wirach
  i rozpada na mniejsze pęcherzyki.
- Starsze światy zachowują swój generator. Odświeżone modele roślin
  i kamieni oraz animacje wodospadów są w nich widoczne od razu.

## 1.58.0 - Żywa woda

Wersja robocza. Zmiany względem 1.57.0.

- W tafli odbijają się niebo, słońce, drzewa i zbocza. Na najniższym
  ustawieniu grafiki zostaje tańsze odbicie nieba.
- Przy brzegu widać dno. Im głębsza woda i niższy kąt patrzenia,
  tym mniej przez nią widać. Głębia ma ciemniejszy, niebieskozielony kolor.
- Smugi na rzekach płyną z nurtem. U podnóża wodospadów powstają
  nieregularne pasma piany, które prąd odrywa od miejsca uderzenia.
- Zmiany widać też we wcześniej zapisanych światach. Zasady pływania
  i symulacja wody pozostają bez zmian.

## 1.57.0 - Rzeki od źródeł do morza

Wersja robocza. Zmiany względem 1.56.0.

- W nowych światach „Realistycznych” potoki spływają z gór wąskimi
  korytami. Rzeki poszerzają się z biegiem i po połączeniu z dopływami.
  Na równinach tworzą szerokie zakola, a przy morzu rozchodzą się
  w szersze ujścia.
- Na zakolach przy wewnętrznym brzegu powstają płycizny, a przy
  zewnętrznym woda jest głębsza. Niskie brzegi jezior mają płytkie zatoki.
- Gdy jedno jezioro zalewa kilka niecek, dopływy łączą się z jego
  wspólną taflą. Poziom wody i nurt na przelewach są spójne także
  po teleportacji. Polecenie `/rzeka` uwzględnia zakola.
- Wcześniejsze zapisy zachowują swoje koryta, jeziora i teren.

## 1.56.0 - Rozległe pasma górskie

Wersja robocza. Zmiany względem 1.55.0.

- Nowe światy z terenem „Realistyczny” mają dłuższe pasma, boczne
  grzbiety, szersze doliny i łagodniejsze przejścia od nizin do podgórza.
  Najwyższe szczyty sięgają powyżej Y=330.
- Strome ściany odsłaniają warstwy skał. Śnieg utrzymuje się na
  łagodniejszych stokach i w zagłębieniach grani. Granica śniegu
  jest też dokładniejsza przy oglądaniu gór z daleka.
- Rzeki przy górzystym wybrzeżu docierają do linii morza.
  Wcześniejsze światy zachowują swój teren również przy dalszej eksploracji.

## 1.55.0 - Różnorodne korony i kora drzew

Wersja robocza. Zmiany względem 1.54.3.

- W nowych światach gałęzie rozchodzą się na różnych wysokościach,
  a korony rozwijają się nierównomiernie. Świerki i jodły mają różne
  układy pięter, dęby rozgałęziają się szerzej, a brzozy mają lżejsze korony.
  Łatwiej odróżnić nawet drzewa tego samego gatunku i rozmiaru.
- Wszystkie 32 gatunki dostały nowe wzory liści lub igieł i kory.
  Na brzozach i osikach ciemne znaki zmieniają położenie wzdłuż pnia.
  Na korze pozostają dziuple, sęki, porosty i żywica.
- W starszych światach istniejące lasy zachowują swój kształt i zyskują
  nowe tekstury. Nowo sadzone drzewa i pokazy drzew używają nowych kształtów.
- Do gry ze znajomymi w nowym świecie z tym generatorem wszyscy gracze
  potrzebują wersji obsługującej nowe drzewa.

## 1.54.3 - Bardziej urozmaicone podłoże, rośliny i wyposażenie

Wersja robocza. Zmiany względem 1.54.2.

- Trawa, kamień, ziemia, glina, cegły i inne powierzchnie mają po
  cztery wzory. Ich układ zostaje taki sam po powrocie do świata.
  Kwiaty i kępki na łąkach wtapiają się w otaczającą trawę.
- Pięć kolorów lamp zyskało mosiężne oprawy i szlifowane szkło.
  74 ikony przedmiotów mają nowe rysunki, m.in. naczynia, potrawy,
  barwniki, włókna i żywice. Krawędzie ikon bloków zachowują własne kolory.
- Liście paproci wyginają się, rośliny wodne rosną w kilku układach,
  a owoce na krzewach mają więcej miejsca.
- Skrzynie mają listwy na wieku, polana różnią się długością, a deski
  tratwy zwężają się przy końcach. Poprawiliśmy słoje na stole stolarskim
  i układ tkaniny przy szyciu.

## 1.54.2 - Celowanie i kolizje zgodne z kształtem bloków

PR #212. Zmiany względem 1.54.1.

- Można wykopać blok za kępką trawy, celując obok źdźbeł, albo zebrać
  samą kępkę. Celownik uwzględnia też prześwity w pnączach i dekoracjach,
  przerwy między żerdziami furtki oraz wolne miejsce pod blatem stołu.
- Biała ramka pokazuje części modelu, w które można trafić. Zmienia
  kształt m.in. przy otwieraniu skrzyni i dokładaniu polan do stosu.
- Pełne bloki zatrzymują gracza całą bryłą. Na pierwszej warstwie
  polan można stanąć na wysokości ćwierci bloku. Upuszczone przedmioty
  opierają się na rzeczywistej wysokości półek i półbloków.

## 1.54.1 - Mniej danych przy rysowaniu świata

PR #211. Zmiany względem 1.54.0.

- Mapy chmur, opadu i pokrywy śnieżnej przesyłają do karty graficznej
  zmienione wiersze. Po ruchu lub zmianie pogody uzupełniają też nowe
  fragmenty mapy.
- Teren, rośliny i efekty na powierzchni wody zapisują kierunek
  oświetlanej powierzchni w trzech bajtach na wierzchołek. Pozwala to
  zachować skosy wody i liści przy mniejszych siatkach.
- Podczas budowania zmienione chunki widać od razu. Sąsiednie fragmenty
  regionu mogą dalej korzystać z gotowej siatki. Po odejściu od miejsca
  budowy gra może połączyć wiele zmian w jedno scalenie.

## 1.54.0 - Drewniane okno skrzyni

PR #210. Zmiany względem 1.53.0.

- Po otwarciu skrzyni widać 27 pól w trzech rzędach po dziewięć. Poniżej
  znajdują się ekwipunek i pasek gracza. Każdy stos można wyjąć od razu.
- Panel ma usłojenie desek użytych do wykonania skrzyni. Dotyczy to wszystkich
  33 rodzajów drewna i każdego kierunku ustawienia skrzyni.
- Przy wczytywaniu starego świata obie dawne warstwy trafiają do osobnych pól.
  Przedmioty zachowują liczebność i właściwości.
- We wspólnej grze jedną skrzynię obsługuje w danej chwili jeden gracz.
  Gospodarz koordynuje dostęp, także gdy ktoś się rozłączy. Do wspólnej
  gry potrzebne są zgodne wersje protokołu 6.

## 1.53.0 - Pierwszy patyk i kamień

PR #209. Zmiany względem 1.52.0.

- W trybie przygody uderzenie pustą ręką w żywe drzewo wprawia pień i koronę
  w krótki ruch. Z korony może spaść patyk lub rosnący na niej dojrzały owoc.
  Zebrane luźne gałązki wyczerpują się, także po zapisaniu świata.
- Na ziemi można znaleźć luźne kamienie sześciu rodzajów. Przy starcie nowego
  świata leżą materiały na pierwszą siekierę. Sucha gałąź przy powalonym
  pniu nadal jest drugim sposobem zdobycia patyków.
- Patyk i kamień odblokowują przy pasku przycisk **Zrób narzędzie**.
  Na komputerze panel otwiera też klawisz **N**. Na nóż lub łopatę potrzeba
  jednego kamienia, na kilof dwóch, a na siekierę trzech. Każde ma jeden
  trzonek. Szybki wybór i siatka w ekwipunku korzystają z tych samych receptur.
- Samouczek prowadzi od pustej ręki do siekiery. We wspólnej grze o zebraniu
  kamienia, potrząśnięciu drzewem i podniesieniu strąconego przedmiotu
  rozstrzyga gospodarz. Do wspólnej gry potrzebna jest zgodna wersja protokołu 5.

## 1.52.0 - Warstwowy horyzont

PR #208. Zmiany względem 1.51.2.

- Na średnich i wysokich szczegółach dalekie grzbiety gór zachowują więcej
  kształtu. Gra dobiera dodatkowe próbki w skalistym terenie i zagęszcza
  siatkę w pobliżu granicy poziomów szczegółowości.
- W najbliższej części horyzontu odwiedzone i zapisane chunki zachowują
  prześwity pod mostami, nawisy, filary i widoczne od zewnątrz otwory jaskiń.
  Woda w prześwicie nadal jest widoczna. Jej powierzchnia nie rzuca cienia.
- Korona na granicy chunków zachowuje ciągłość po edycji terenu obok drzewa.
  Daleki widok uwzględnia ścinkę, ponowne wczytanie zapisu i zmiany od gospodarza.
- Gra przechowuje do sześciu pionowych odcinków na kolumnę i do 256
  podsumowań pobliskich chunków. Jeśli dostępny jest worker, składa również
  poprawki siatki po edycji. Tryb ziemniaka i panorama menu zachowują lekki horyzont.

## 1.51.2 - Poprawki po audycie 1.51.1

PR #207. Audyt Kamila z 29.11.2026 (25 ustaleń) - poprawione 23,
jedno to opisane ograniczenie, jedno czeka (niżej).

### Wspólna gra
- **Jeden wytop to jeden kęs, jedna partia węgla to jedna partia.**
  Wkład do dymarki, odbiór z niej i odbiór węgla z mielerza u gościa
  załatwia gospodarz. Dwóch graczy naraz nie podwoi już metalu ani
  węgla, a z dwóch wkładów wchodzą dwa. Protokół 4: gra 1.51.2 nie
  połączy się ze starszą.
- **Pożar trawy widać u wszystkich tak samo** - płomień i jego ciepło
  znikają u gości razem z ogniem.
- Gość widzi **postęp dymarki i mielerza** (co dziesiątą część).
- Gość podnosi leżące jedzenie z **prawdziwą świeżością**.

### Mielerz i narzędzia
- **Dobrze okryty mielerz nie traci wsadu**, gdy część okrycia leży
  w niewczytanym kawałku świata - czeka, aż teren wróci.
- Mielerz okrywa tylko **pełny, nieprzezroczysty blok** - nie posłanie
  ani liście krzaków.
- Tlący się stos da się **zasypać, celując w niego** blokiem okrycia.
- Osiągnięcie *Węglarz* wpada także, gdy gracz odszedł od mielerza.
- **Siekiera z metalu rozłupuje** kłody na polana i polana na łuczywo.

### Pożar i drzewa
- **Piorun zapala każde żywe drzewo**, w które trafi - także dąb, buk,
  klon i oliwkę (trafiał w konar i odpuszczał). To samo naprawia
  podpalanie starterem przez liście przy konarze.
- **Nad pniakiem nie odrasta korona**: ścięte drzewo traci zapis
  spalonych liści.
- **Drugi pożar nie kasuje** liści utraconych w pierwszym.
- Drzewo trafione piorunem w deszczu płonie dalej **po zapisie
  i wczytaniu** przez resztę swoich 25 sekund.
- Pożar nie grzeje już 120 bloków pod drzewem.
- **Baobab** ma jeden limit nacięć (6) na całe drzewo, nie na blok.

### Jedzenie, ekwipunek, obraz
- **Zdjęcie garnka nie odświeża jedzenia**: składniki wracają takie,
  jakie wpadły.
- Otwarty plecak pokazuje kompost, gdy jedzenie się zepsuje.
- Ikonka siekiery **z piaskowca** też pokazuje zużycie; pasek szybkiego
  dostępu zmienia ikonkę dokładnie na progu.
- Puste pola „wkrótce" nie mają zielonych pasków.
- **Bryzgi nad morzem nie przeskakują** co pół minuty.
- Omdlenie w zbiorniku powyżej 255: gracz wynurza się.
- *Puszcza* nie zalicza drogi przepłyniętej jeziorem.

### Luki
- **Częściowy odrost po przerwie** (ustalenie 15): gdy płonące drzewo
  zostanie zapisane albo teren zniknie z pamięci, liście spalone przed
  przerwą nie odrastają wiosną. Opisane w `docs/pozar.md`, nie zmienione.
- **Polana w zwykłym stosie drewna** przy dwóch graczach naraz dalej
  idą po staremu (ostatnia zmiana wygrywa) - przez gospodarza przechodzi
  tylko dymarka i węgiel z mielerza.
- Składniki w garnku nie psują się, dopóki w nim leżą.
- Poprawki sprawdzone testami i w grze w przeglądarce (dwóch graczy
  w jednej karcie); nie na telefonie i nie przez prawdziwą sieć.

## 1.51.1 - Szlify po metalu i pożarach

PR #206. Poprawki i sprawdzenie od nowa wszystkiego z 1.50.0 i 1.51.0.

### Dla gracza
- **Piorun zapala trafione drzewo także w deszczu.** Płonie 25 sekund,
  potem deszcz je gasi; ogień w deszczu się nie szerzy. Do tej pory
  w deszczu piorun nie robił nic, a burza to prawie zawsze deszcz - pożar
  od pioruna w praktyce się nie zdarzał (pomiar: `docs/pozar.md`).
- **Mielerz okrywa się bez kucania**: z ziemią, piaskiem albo kamieniem
  w ręce PPM na stosie stawia blok. W 1.51.0 trzeba było kucać, a gra
  tego nie mówiła.
- **Zużyta siekiera wygląda na zużytą**: ikonka wyszczerbionej nie ma
  kilku pikseli ostrza, pęknięta ma rysę przez głowicę.
- **Płonąca dymarka grzeje** z bliska (do +12°).
- Dym nad mielerzem jest gęstszy.

### Sprawdzone w grze (Chrome)
- Mielerz i dymarka prawdziwą pętlą gry z myszą: odmowa bez okrycia,
  okrycie, podpalanie starterem, węgiel, wsad, rozpalanie, kęs.
- Olbrzym: sekwoja 4 × 4 - siekiera z granitu odmawia, z metalu ścina
  w 7 ciosów (zwykle 15).
- Ikony narzędzi z metalu, kęsa, dymarki i zużytych siekier.
- Iskry z ogniska: w suszę i przy wietrze 8 m/s iskra z modrzewia leci
  co ok. 100 s; co najmniej co czwarta coś zapala.
- Pioruny: 160 minut burzy - 47 błyskawic, 16 w ziemię, 1 w teren
  wczytany.

### Luki
- Zużytą siekierę widać tylko na ikonce - w dłoni i w skrzyni nie.
- Pożar od pioruna dalej jest rzadki: mało piorunów bije blisko gracza.
- Nie sprawdzone na telefonie ani w grze ze znajomymi.

## 1.51.0 - Metal meteorytowy

PR #205. Część F projektu drewna (`docs/metal.md`, `docs/drewno.md`).

### Dla gracza
- **Mielerz**: stos co najmniej 8 polan, okryty blokiem z góry i z trzech
  boków, podpalony starterem ognia (PPM 3 s) tli się 4 minuty i zostawia
  **węgiel drzewny**. Twarde, suche drewno daje więcej (najwięcej
  namorzyn). Odkryty mielerz spala się jak ognisko.
- **Dymarka** (2 gliny i 2 suche cegły): meteoryt i 8 kawałków węgla
  drzewnego, rozpalona starterem ognia po 3 minutach daje **kęs metalu
  meteorytowego**. Drewno do niej nie wejdzie.
- **Narzędzia z metalu**: siekiera, kilof, łopata i nóż - z jednego kęsa
  jedno. Nie zużywają się; siekiera tnie każde drewno trzy razy szybciej,
  kilof i łopata kopią dwa razy szybciej niż kamienne.
- **Olbrzymy**: drzewo o pniu 3 × 3 i grubszym (stara sekwoja, puchowiec)
  ścina tylko siekiera z metalu. Do 1.50.0 brała je każda.
- Osiągnięcia: *Węglarz*, *Żelazo z nieba*, *Koniec epoki kamienia*,
  *Olbrzym padł* i jedno sekretne. Nowy rozdział poradnika.
- Komenda `/metal` (`daj`, `kes`, `narzedzia`, `mielerz`, `wytop`).

### Technicznie
- `items/metal.js` (zasady), `game/Bloomeries.js`, `BloomeryState.js`;
  mielerz w `Woodpiles.js` (pola `kiln`, `coal`).
- Bloki 16307 (dymarka) i 16308 (płonąca dymarka).
- Dymarki w zapisie świata i w `StateSync`.
- Test `tools/sprawdz_metalu.mjs`, tekstury `tools/metal_tekstury.py`.

### Luki
- Mielerz i dymarka nie mają własnego obrazu ognia (dym ogniska, dwie
  tekstury bloku); nie grzeją i nie zapalają okolicy.
- Okrycie mielerza liczone zgrubnie; dymarki nie trzeba suszyć.
- Jedno uderzenie meteorytu zostawia 1-4 bloki - czasem kilka narzędzi.
- Nie sprawdzone na telefonie ani w grze ze znajomymi.

## 1.50.0 - Pożar: ogień z natury

PR #204. Etap E2b projektu drewna (`docs/pozar.md`, `docs/drewno.md`).

### Dla gracza
- **Nowe światy mają pożary pełne** - ogień bierze się także z natury.
  Przy tworzeniu świata jest przycisk *Pożary*: pełne, tylko od gracza,
  wyłączone. **Światy założone wcześniej zostają, jak były** („tylko od
  gracza"); zmienia to `/pozar ustaw pelne`.
- **Piorun** może zapalić najwyższe drzewo w pobliżu uderzenia albo
  trawę. W deszczu nic się nie zajmie, więc dzieje się to na skraju
  burzy - rzadko.
- **Iskry z ogniska**: w suszę i przy wietrze polano, które strzela
  iskrami (modrzew najbardziej, świerk i eukaliptus mniej, liściaste
  wcale), może zapalić trawę albo drzewo 2-6 bloków z wiatrem.
  **Bezpieczne ognisko** stoi na kamieniu, piasku albo żwirze - albo
  w kręgu z kamieni (6 z 8 pól wokół). Gra ostrzega, gdy ognisko jest
  groźne.
- **Meteoryt** zapala drzewa i trawę do 12 bloków od krateru.
- Osiągnięcia: *Jak grom z jasnego nieba*, *Gwiazda, która parzy*
  i jedno sekretne.
- Komendy: `/pozar piorun [sila]`, `/pozar iskra`, `/pozar meteor`;
  `/pozar` z ogniskiem pod celownikiem mówi, czy stoi bezpiecznie.

### Technicznie
- `Wildfire`: `lightning`, `campfireSafe`, `sparkRisk`, `campfireSparks`,
  `meteor`; liczby w `fireTraits.js` (`sparkChance`, `LIGHTNING_*`,
  `SPARK_*`, `STONE_RING`, `METEOR_*`, `NEW_WORLD_FIRE_MODE`).
- `createWorldInfo` zapisuje `wildfire.mode` nowego świata; zapis bez
  tej wartości czyta się dalej jako „tylko od gracza".
- Test `tools/sprawdz_pozaru_natury.mjs`.

### Luki
- Pożar od pioruna jest rzadki (burza i deszcz chodzą razem) - częstość
  w długiej grze nie zmierzona. Pioruny biją tylko wokół gracza.
- Krąg z kamieni liczony zgrubnie; iskra to losowanie, nie lot - ściana
  jej nie zatrzyma. Ogniska w terenie niewczytanym nie sypią iskrami.
- Nie sprawdzone na telefonie ani w grze ze znajomymi.

## 1.49.0 - Pożar: każda roślina i ogień bez gracza

PR #203. Dwie zmiany na prośbę Kamila po 1.48.0 (`docs/pozar.md`).

### Dla gracza
- **Z trawą płonie każda roślina, która na niej stoi** - także zioła
  z paczek roślin, sadzonki drzew i krzaki z owocami. W 1.48.0 zostawało
  to, co daje plon albo rośnie dalej. Uprawy na polu (rozgrzebanej ziemi)
  są dalej bezpieczne.
- **Ogień pali się też bez gracza.** Do 1.48.0 pożar, od którego gracz
  odszedł, czekał w miejscu. Teraz, gdy teren się znów wczyta, ogień
  dopala się tam w kilka sekund i od razu idzie tam, dokąd doszedłby sam
  - gracz zastaje pogorzelisko albo końcówkę pożaru. Bliżej niż 48 bloków
  od gracza płonie zwyczajnie.
- **Pożar jest w zapisie**: po wyjściu z gry w trakcie pożaru i powrocie
  ogień płonie dalej.
- `/pozar` pokazuje, ile ognia czeka poza wczytanym terenem; `/pozar
  zgas` gasi także ten.

### Pod spodem
- `game/Wildfire.js`: lista `away` (drzewo, płat trawy, front spalonego
  drzewa), `sendAway`, `resumeAway`, szybkie dopalanie (`boost`),
  `LIVE_RANGE`; `burnsWithGrass` - każda roślina.
- Testy: `tools/sprawdz_pozaru_trawy.mjs`, `tools/sprawdz_pozaru.mjs`.

### Luki
- To uproszczenie: poza wczytanym terenem czas dla ognia stoi, a wynik
  powstaje, gdy teren się wczyta - według pogody z tej chwili. Jeśli
  gracz tam nie wróci, wpis czeka (najwyżej 400).
- Płoną też sadzonki i krzaki posadzone przez gracza na bloku trawy.
- W grze ze znajomymi „blisko gracza" liczy się od gospodarza.
- Sprawdzone w testach i w grze w Chrome bez karty graficznej; nie na
  telefonie i nie w grze dwóch osób.

## 1.48.0 - Pożar: sucha trawa i odrastanie

PR #202. Część E2a projektu drewna (`docs/drewno.md`, `docs/pozar.md`).

### Dla gracza
- **Sucha trawa płonie.** Starter ognia trzymany 5 sekund na trawie
  podpala ją. Ogień idzie po płatach trawy (4 × 4 bloki): rośliny
  znikają, zostaje czarna **spalona ziemia**. Im gęstsza trawa i im
  suszej, tym dalej - latem na gęstej łące ogień idzie sam, zimą, po
  deszczu i w rzadkiej trawie gaśnie po kilku krokach. Idzie z wiatrem.
- **Trawa i drzewa zapalają się nawzajem**: płonąca trawa zapala drzewa,
  które w niej stoją, a płonące drzewo - trawę pod sobą.
- **Co zatrzymuje ogień w trawie**: woda, piasek, skała, goła ziemia,
  pole, ściółka w lesie, śnieg i deszcz. Ogień niesie się najwyżej 64
  bloki od miejsca zapłonu.
- **Zostaje to, co gracz posadził**: sadzonki, uprawy, zioła i krzaki
  z owocami nie płoną; pola też nie. Budowle jak dotąd.
- **Po pożarze przyroda wraca:**
  - spalona ziemia po kilku dniach **zarasta trawą** (najpierw pierwsze
    źdźbła, potem trawa z kępami; wiosną szybciej, zimą wcale) i jest
    żyzna jak czarnoziem,
  - drzewo, które przeżyło pożar albo które ugasił deszcz, **wiosną
    odzyskuje spalone liście**,
  - przy spalonej **sośnie, sekwoi i eukaliptusie wschodzą sadzonki**.
- Cztery nowe osiągnięcia (dwa sekretne), nowe wiersze w poradniku.
- Komenda `/pozar`: trawa pod celownikiem, suchość trawy, `/pozar podpal`
  na trawie, `/pozar odrosnij`.

### Pod spodem
- `blocks/fireTraits.js`: paliwo płatu, suchość trawy (pora roku, deszcz,
  mokra ziemia, klimat miejsca, śnieg), szansa przeskoku, zasięg, limity;
  liczby odrastania.
- `game/Wildfire.js`: płaty trawy (`igniteGrass`, `stepGrass`), drzewa
  czekające na liście (`scars`) i sadzonki (`seedlings`) - oba w zapisie
  świata; `regrowNow`.
- `blocks/burnt.js`: spalona ziemia (16305) i spalona ziemia, która
  zarasta (16306). `game/PlantGrowth.js`: `grows.seasons` i `grows.sprout`.
- `rendering/WildfireRenderer.js`: niższe, drobniejsze płomienie trawy.
- Test `tools/sprawdz_pozaru_trawy.mjs`.

### Luki
- Ogień dalej bierze się tylko od gracza - piorun, iskry z ogniska
  i meteoryt w następnej wersji.
- Gęsta trawa latem płonie zawsze do końca zasięgu (plama do ok. 5000
  bloków); pośrednich pożarów jest mało.
- Zioła z paczek roślin zostają nietknięte na pogorzelisku; zarośnięta
  łąka jest rzadsza niż przed pożarem, kwiaty nie wracają same.
- Liście i sadzonki wracają tylko, gdy gracz jest w pobliżu (wczytany
  teren); drzewo ugaszone wyjściem ze świata w trakcie pożaru liści nie
  odzyska.
- Wypalona plama z daleka (poza wczytanymi chunkami) wygląda jak trawa.
- Sprawdzone w testach i na zdjęciach z gry w Chrome bez karty
  graficznej; nie na telefonie i nie w grze dwóch osób.

## 1.47.0 - Biomy 3 razy większe

PR #201. Etap 3 projektu „Teren 346” (`docs/teren-346.md`): większe
biomy, a teren 346 staje się terenem nowych światów.

### Dla gracza
- **Nowe światy mają teren 346.** Typ terenu *Realistyczny* to od teraz
  świat w pełnej wysokości: morze na 96, głębokie oceany, gruba skała,
  góry do ok. 320 - w każdym trybie gry (w 1.45.0 i 1.46.0 był próbny,
  tylko w trybie programisty).
- **Biomy są 3 razy większe** w nowych światach: klimat, plamy lasów
  i łąk, rodzajów lasu i mokradeł mają trzy razy większą skalę. Las
  jednego rodzaju ma zwykle 350-600 bloków (dawniej ok. 180-330), łąki
  ok. 1000. Lasu, łąk i każdego biomu jest tyle samo co dawniej - większe
  są tylko plamy.
- **Inny klimat jest dalej**: półpustynia, sawanna i las deszczowy zwykle
  3-7 km od startu, czasem ok. 10 km (dawniej 1-3 km). Góry ze śniegiem
  są zwykle ok. kilometra od startu.
- **Pasma gór i równiny są rozleglejsze** - gór jest tyle samo, ale
  w mniejszej liczbie większych pasm.
- **Start w umiarkowanym klimacie** - nowy świat nie zaczyna się w mrozie
  ani na pustyni.
- **Stare światy zostają jak są**: światy realistyczne sprzed tej wersji
  mają teren *Realistyczny (dawny)* - blok w blok ten sam. Nowy świat
  z dawnym terenem da się założyć w trybie programisty.
- Nowe osiągnięcie **Puszcza** - zajdź pieszo 400 bloków w głąb lasu.
- Komendy: `/biom rozmiar` (jak daleko sięga biom, w którym stoisz),
  `/biom znajdz` szuka w nowych światach do 24 000 bloków (domyślnie
  9000) i dużo szybciej daleko, `/teren profil` mówi, jak duże są biomy,
  `/mapa ... 128` - mapa ok. 24 × 24 km ze strefami klimatu.
- Zadania osiągnięć *Otchłań*, *Korona gór*, *Nad morzem chmur* i *Głowa
  w chmurach* nie mówią już o „terenie 346” - mówią, że w światach sprzed
  1.47.0 się ich nie zdobędzie (albo jest trudniej).
- **Gra ze znajomymi: gra 1.47 nie połączy się z 1.46** (protokół 3).
  Gość buduje teren u siebie z ziarna, więc w starszej grze widziałby
  w nowym terenie inny świat niż gospodarz. Zaktualizujcie obaj grę.

### Pod spodem
- `TerrainShapeTall.js`: skale klimatu (9600 i 5700), lasów (570),
  rodzajów lasu (1260), mokradeł (270), poszarpania granic (30 bloków,
  fale 120, trzecia oktawa - `edgeOctaves`), kosodrzewiny (140),
  wypiętrzenia (2400) i erozji (1000); `BIOME_SIZE`, `SPAWN_TEMPERATURE`.
  Progi biomów bez zmian.
- `generators.js`: `realistic-346` - *Realistyczny*, bez `developer`;
  `realistic` - *Realistyczny (dawny)*, `developer`. `DEFAULT_TERRAIN`
  to `realistic-346`. Numery terenów bez zmian.
- `RealisticGenerator.findSpawn`: najpierw miejsce w umiarkowanym
  klimacie, potem gdziekolwiek (dawny teren - jak dotąd, te same miejsca).
- `findBiome`: krok szukania rośnie z odległością (do 1600 bloków co 16,
  dalej co setną część odległości).
- `PROTOCOL_VERSION` 3 (`net/protocol.js`).
- Test `tools/sprawdz_biomy_x3.mjs`.

### Luki
- Skale są 3 razy większe, ale typowy płat lasu wyszedł ok. 2 razy
  szerszy (4 razy większa powierzchnia): rzeki, jeziora, góry i brzegi
  morza tną płaty jak dawniej.
- Osiągnięcia wymagające dalekich biomów (*Turysta*, *Drzewa świata*,
  *Smaki dalekich stron*) to w nowych światach dłuższe wyprawy.
- Próbne światy z 1.45.0-1.46.0 (*Realistyczny 346 (próbny)*): nowe
  kawałki mają już nowe biomy i pasma gór - na brzegach kawałków
  zmienionych przez gracza będą uskoki (menu to zapowiadało).
- Oglądane na mapach biomów, w liczbach i na zdjęciach z gry w Chrome bez
  karty graficznej; nie na telefonie.

## 1.46.0 - Chmury między górami

PR #200. Chmury jak w górach naprawdę (`docs/teren-346.md`,
`docs/pogoda.md`): raz zachodzą na szczyty, raz płyną nad nimi.

### Dla gracza
- **Chmury i góry zasłaniają się nawzajem.** Szczyt przed chmurą ją
  zasłania, szczyt w chmurze albo za nią - ginie. Z doliny widać zbocze
  wchodzące w chmury, ze szczytu - **morze chmur**, z którego wystają
  sąsiednie szczyty. Działa dla dalekich gór i dla tego, co blisko (także
  wysokich budowli).
- **Podstawa chmur zależy od pogody** (teren 346): zwykle ok. 300 -
  najwyższe szczyty sięgają chmur; w deszczu, mgle i przy pełnym
  zachmurzeniu chmury schodzą na góry (nawet do ok. 180); przy pogodnym
  niebie podnoszą się nad szczyty (ok. 340). Zmienia się powoli.
- **W chmurze jest mgła** - bliski teren tonie w bieli, reszty nie widać.
- **Ponad chmurami świeci słońce** - na szczycie nad morzem chmur (i w
  locie nad chmurami, także w starych światach) niebo i światło nie są
  już pochmurne.
- **Wysokie wieże tuż obok nie znikają już u góry** - kamera sięga do
  wierzchu bliskich chunków na całej wysokości świata (z ziemi w górę
  i ze szczytu w dół). Od 1.44.0 wierzch wieży wyższej niż ok. 150
  bloków nad głową znikał, oglądany z bliska; bliskie szczyty w terenie
  346 rysują się teraz pełnymi blokami, a nie uproszczonym dalekim
  terenem.
- Nowe osiągnięcie **Nad morzem chmur** - stań na ziemi ponad chmurami.
- Nowa komenda `/pogoda chmury` (gdzie jest podstawa chmur)
  i `/pogoda chmury <wysokość|auto>` (ustawia ją do odwołania).
- Stare światy: chmury wyglądają jak dotąd (są wysoko nad terenem).

### Pod spodem
- Chmury rysują się po terenie, z głębią: trafiona chmura zapisuje
  głębię miejsca trafienia (`gl_FragDepth`) w układzie kamery, z którą
  narysowano teren. Dwa przebiegi (`sky/cloudPasses.js`,
  `Clouds.renderLow`): po dalekim terenie i - tylko gdy trzeba - po
  bliskim świecie; chmury niskie liczą odcinek promienia
  (`uCloudSegment`), kroki szukania są wspólne.
- `Weather`: podstawa chmur z pogodą (`cloudDrop`, `cloudRise` z profilu
  terenu, `baseShiftTarget`), kolumna chmury przy graczu jak w shaderze
  (`cloudColumnAt`), światło ponad chmurami.
- Mgła chmury w shaderach bloków i modeli (`uCloudFog`); cień chmur
  zanika ponad podstawą chmur; bez pustej kreski na wysokości oczu
  w chmurze.
- Zasięg kamery świata z bliskich chunków (`world/cameraRange.js`,
  `World.nearBounds`): do najdalszego rogu chunka z meshem na całej
  wysokości; w dolinach starego terenu bez zmian.
- Testy: `tools/sprawdz_chmury_gory.mjs` i w prawdziwej grze
  `tools/sprawdz_chmury_gory_webgl.mjs` (dopisany do CI).

## 1.45.0 - Teren 346: morze na 96, góry do 320 (etap 2 projektu „Teren 346”, próbny)

PR #199. Drugi etap przebudowy terenu (`docs/teren-346.md`): nowy teren
dla świata 0-346. Na razie **próbny** - do wybrania tylko w trybie
programisty, bo w następnym etapie (biomy 3 razy większe) jeszcze się
zmieni. Stare światy i nowe światy „Realistyczny” - bez zmian.

### Dla gracza
- **Nowy typ terenu „Realistyczny 346 (próbny)”** (nowy świat → tryb
  *Programista* → typ terenu): morze na wysokości 96, pod nim **głębokie
  oceany** (ponad 50 bloków wody, dno z bazaltu) i **gruba skała** pod
  nizinami; **góry do ok. 320** - szerokie pasma, skaliste granie,
  ośnieżone szczyty.
- W wyższych górach wszystko jest na swoim miejscu: las do ok. 190, goła
  skała od ok. 200, śnieg od ok. 240; hale, kosodrzewina, gatunki drzew
  i roślin, kolor trawy - jak w zwykłym terenie realistycznym.
- Pogoda w terenie 346: w górach chłodniej z wysokością tak, że śnieg
  z pogody leży mniej więcej tam, gdzie śnieg na szczytach; chmury na
  razie płyną nad najwyższymi szczytami (podstawa ok. 350). Chmury
  zachodzące na góry - w następnej wersji.
- Nowe osiągnięcia: **Otchłań** (zanurkuj 50 bloków pod wodę) i **Korona
  gór** (stań na naturalnym szczycie wyżej niż 300).
- Nowe komendy: `/teren profil` (poziom morza, granice skał i śniegu,
  podstawa chmur) i `/teren szczyt [promien] [tp]` (najwyższy szczyt
  w okolicy). `/biom` pokazuje prawdziwą wysokość nad morzem.

### Pod spodem
- Generator realistyczny czyta liczby kształtu terenu z profilu
  (`world/terrain/shapes.js`: `legacy` - stary teren, `tall` - teren
  346, `TerrainShapeTall.js`); Geology, Biomes, Rivers, Forests
  i roślinność nad rzekami - z profilu i poziomu morza generatora.
  Granice biomów, lasu, skał, śniegu i klimatu przeliczają wysokość na
  skalę starego terenu (`toLegacy`).
- Poziom morza świata w shaderach i grze (`world/seaLevel.js`, uniformy
  `uSeaLevel`, `uSeaSurface`): mgiełka i perspektywa powietrzna, daleki
  teren, fale sztormowe i piana, ściana pyłu, kula Ziemi (mapa wysokości
  do 346), spadanie z kosmosu, piorun.
- Pogoda: poziom morza, ochłodzenie na blok i wysokość chmur z profilu
  (`Weather` - `seaLevel`, `lapseScale`, `cloudLift`).
- Chunki terenu 346 liczy osobny wątek, jak terenu realistycznego
  (`generatesInWorker`).
- Stary teren blok w blok taki sam (sprawdzone odciskiem terenu przed
  i po zmianie; test `tools/sprawdz_swiat_346.mjs`); nowy test
  `tools/sprawdz_teren_346.mjs`.

## 1.44.0 - Świat 0-346: wyższy świat (etap 1 projektu „Teren 346”)

PR #198. Pierwszy etap przebudowy terenu (`docs/teren-346.md`): świat ma
346 bloków wysokości zamiast 128. Teren jeszcze się nie zmienia - nowe
góry, głębsze morza i większe biomy przyjdą w kolejnych wersjach (tylko
w nowych światach).

### Dla gracza
- **Budować można do wysokości 345** - także w starych światach.
- **Stare światy wyglądają dokładnie tak samo** - ich teren (góry,
  drzewa, krzewy) liczy się z dawną granicą 128; zapisy wczytują się bez
  zmian.
- Nowe osiągnięcie **Pod sam strop** - postaw blok na samej górze świata.
- Gra ze znajomymi: gra 1.44 nie połączy się z 1.43 - obaj gracze muszą
  mieć tę samą wersję.

### Pod spodem
- Zapis chunka kończy się na najwyższej warstwie z blokiem (bez
  powietrza ponad terenem).
- Kolorowe światło lamp zajmuje pamięć tylko w chunkach z lampami -
  chunk bez lamp kosztuje 4 bajty na komórkę zamiast 7.
- Wysokości zapisane w bajtach (granice wody i nurtu, powierzchnia
  zapisanego chunka, dach deszczu) przeniesione na 16 bitów.
- Pogoda, wysoki widok i daleki teren liczą się od najwyższego terenu
  świata, nie od limitu budowania.

## 1.43.1 - Poprawki: maliny, gra ze znajomymi, pożar i deszcz pod dachem

PR #197. Pięć błędów znalezionych przy spisywaniu, jak działają
systemy gry.

### Poprawki
- **Maliny zostają malinami.** Po wczytaniu świata maliny z krzewów
  (w ekwipunku, w skrzyniach i na ziemi) zamieniały się w truskawki -
  winna była tabela starych nazw z wersji 0.4.0, gdy truskawki
  nazywały się malinami. Stara nazwa, która wróciła do gry jako coś
  nowego, nie jest już zamieniana.
- **Garnek na ognisku w grze ze znajomymi.** Postawiony garnek,
  wrzucony składnik i nabrana porcja nie były wysyłane innym graczom,
  a co 10 sekund stan gospodarza je nadpisywał - składnik gościa
  znikał, porcja mogła się podwoić. Teraz garnek jest częścią stanu
  ogniska (postęp gotowania każdy dalej liczy u siebie).
- **Nowy gość widzi od razu cały stan świata.** Zaraz po wejściu
  dostaje drewutnie, paliwo pochodni, nacięcia w pniach i płomienie
  trwającego pożaru - wcześniej dopiero przy pierwszej zmianie
  (pochodnie z pełnym paliwem, puste nacięcia).
- **Pożar daleko od gracza.** Drzewo poza wczytanym terenem czeka, aż
  gracz wróci - wcześniej płonęło "na niby": bloki się nie zmieniały,
  a po powrocie drzewo stało nietknięte. Ogień nie przeskakuje na
  drzewo przy granicy wczytanego terenu.
- **Deszcz pada tam, gdzie pada.** Ognisko, pochodnia, polana i drewutnia
  mokną od deszczu w swoim miejscu, a nie tam, gdzie stoi gracz;
  pożar gaśnie tylko tam, gdzie pada (wcześniej deszcz nad graczem
  gasił wszystkie pożary naraz).
- **Jedna reguła dachu.** Pod dachem nie pada: dach to pierwszy blok
  nad głową, który zatrzymuje deszcz (pełny blok, liście, woda) - ta
  sama reguła co dla kropel na ekranie. Wcześniej ognisko i pochodnia
  liczyły jasność nieba, więc pod wąskim daszkiem albo przy krawędzi
  dachu gasły w deszczu.

### Komendy
- `/pogoda dach` - czy deszcz pada na blok, na który patrzysz (albo
  tam, gdzie stoisz), i jaki blok jest dachem.

## 1.43.0 - Pożar: płonące drzewa

PR #196. Pierwsza wersja części E projektu drewna (`docs/pozar.md`).

- **Drzewa płoną**: starter ognia trzymany 5 sekund na pniu albo
  liściach żywego drzewa podpala je. Korona płonie 20-60 sekund -
  płomienie, iskry, dym; liście znikają od dołu.
- **Co zostaje, zależy od drzewa**: cienkie i młode idą na popiół,
  średnie zostawiają zwęglony kikut, grube i te z grubą korą
  przeżywają (tracą dolne liście). Baobab nie zapali się nigdy.
- **Ogień przeskakuje z drzewa na drzewo**: łatwo na iglaste
  i eukaliptus, trudno na drzewa mokradeł; z wiatrem, latem najłatwiej.
  Deszcz gasi płonące drzewa, mokra ziemia hamuje ogień, pas bez drzew
  go zatrzymuje.
- **Budowle nie płoną** - ogień bierze tylko żywe drzewa.
- **Węgiel drzewny** ze zwęglonego pnia (czarny barwnik), **popiół**
  z ziemi - nawóz jak kompost.
- Przy płonącym drzewie jest gorąco (grzeje jak ognisko).
- Ustawienie świata: `/pozar ustaw wylaczone | gracz | pelne`.
- 5 osiągnięć (2 sekretne), rozdział w poradniku, komenda `/pozar`.

## 1.42.0 - Dary pnia: klej, lateks i barwniki

PR #195. Druga wersja części D projektu drewna (`docs/dary-pnia.md`).

- **Guma drzewna** z nacięcia wiśni i akacji (latem) - jadalna.
- **Lateks** z banianu (cały rok): kapie do kubka i ścina się w bryłkę;
  przy zbiorze kubek wraca do ręki.
- **Smocza krew** z draceny daje czerwony barwnik, **czerwona żywica**
  eukaliptusa (latem) - brązowy.
- **Smoła klejąca** (guma albo lateks + żywica) **naprawia siekierę**:
  +40% stanu, najwyżej do 80%.
- **Lateks na ubranie** (stół krawiecki): natarte ubranie mokre grzeje
  jak suche.
- Guma i lateks **zastępują żywicę** w przepisach (pochodnia, lampa).
- **Garbnik**: kora dębu, namorzynu albo sekwoi wymoczona w wodzie;
  daje czarny barwnik.
- **Napar z kory wierzbowej**: lekko goi, uspokaja i grzeje.
- 5 nowych osiągnięć, poradnik uzupełniony.
- Poprawka: osiągnięcie „Zielarz" liczy tylko napary z ziół (w 1.41.0
  liczyły się też soki z pnia).
- Poprawka: przepis wybrany z księgi przepisów (i komenda `/wytworz`)
  gubił stan składników - zużyta siekiera wracała z siatki jak nowa,
  a jedzenie jak świeże. Teraz stan zostaje.

## 1.41.0 - Dary pnia: żywica i soki

PR #194. Pierwsza wersja części D projektu drewna (`docs/drewno.md`,
opis: `docs/dary-pnia.md`).

- **Nacinanie pni**: PPM nożem w bok pnia żywego drzewa robi nacięcie.
  Widać je na korze.
- **Żywica** z ośmiu drzew iglastych zastyga pod nacięciem (zaciek
  i kropla) - zbiera się ją PPM. Latem płynie najszybciej, zimą ledwo.
- **Soki do kubka**: sok brzozowy (wiosną), klonowy (od połowy zimy do
  końca wiosny), palmowy i woda z baobabu (cały rok) kapią - trzeba
  powiesić pod nacięciem gliniany kubek. Widać kubek i spadające krople.
- **Soki płyną głównie za dnia**, gruby pień daje więcej, a kilka
  nacięć w jednym drzewie dzieli sok między siebie.
- **Nacięcie się zabliźnia** po kilku dobach - nóż otwiera je na nowo.
- **Napoje**: sok brzozowy i palmowy krzepią, woda z baobabu orzeźwia
  (nowe działanie). **Syrop klonowy**: sok klonowy odparowany nad
  ogniskiem - bardzo sycący.
- Ścięte drzewo niczego już nie daje: kubek i żywica spadają na ziemię.
- 7 osiągnięć (2 sekretne), rozdział w poradniku, komenda `/naciecie`.

## 1.40.0 - Kołysanie drzew

PR #193. Druga wersja części C projektu drewna - część C jest w grze
cała (`docs/drewno.md`, opis: `docs/kolysanie.md`).

- **Drzewa kołyszą się na wietrze**: pień z koroną wygina się - przy
  ziemi wcale, im wyżej, tym bardziej.
- **Zależy od gatunku**: mocno - palma, brzoza, osika, eukaliptus,
  świerk, jodła, modrzew; średnio - sosna, lipa, wierzba, klon...;
  ledwo - dąb, buk, oliwka, akacja, cedr; baobab, sekwoja, puchowiec
  i banian stoją (ruszają się tylko liście).
- **Zależy od pogody**: w ciszy drzewa ledwo oddychają, w wichurze
  wyginają się w stronę, w którą wieje.
- To sam wygląd - kolizje i celowanie bez zmian. Pień postawiony ręką
  (bez korony nad sobą) stoi.
- Liczy to karta graficzna; wyłącza się razem z kołysaniem roślin
  (Ustawienia → Modele).
- Komenda `/kolysanie`.
- Luki (cienie, dalekie drzewa) - `docs/kolysanie.md`.

## 1.39.0 - Twardość siekier

PR #192. Pierwsza wersja części C projektu drewna (`docs/drewno.md`,
opis: `docs/narzedzia.md`).

- **Skała siekiery ma znaczenie.** Twardość: piaskowiec 2, wapień 3,
  łupek 4, kamień 5, bazalt 6, granit 7.
- Siekiera **tnie drewno najwyżej półtora raza twardsze** od siebie:
  piaskowcowa tylko miękkie (świerk, sosna, lipa), kamienna wszystko
  oprócz akacji, namorzynu i oliwki, bazaltowa i granitowa - wszystko.
  Za miękką nie zetniesz drzewa; gra mówi, jakiej skały trzeba.
- **Siekiera się zużywa** - tym szybciej, im twardsze drewno. Kamienna
  wystarcza na dwa dęby albo sześć brzóz.
- Drewno **dwa razy miększe od skały nie zużywa jej wcale** (kamienna
  na świerku, granitowa na sośnie).
- Stan widać na **pasku pod ikonką** (szary, pomarańczowy, czerwony)
  i w opisie; gra mówi, gdy siekiera się wyszczerbi i gdy pęka.
  **Pęknięta zostawia patyk.**
- Leżący pień cięty **bez kozłów zużywa siekierę dwa razy szybciej**.
- Siekiery ze starych zapisów są jak nowe.
- Komenda `/siekiera`, osiągnięcia „Do ostatniego ciosu" i „Twarda
  sztuka", dwie nowe linie w poradniku, podpowiedź w samouczku.
- Luki (trzy wyglądy siekiery, kilof i łopata, metal) -
  `docs/narzedzia.md`.

## 1.38.0 - Kozły

PR #191. Trzecia wersja części B projektu drewna - część B jest w grze
cała (`docs/drewno.md`, opis: `docs/kozly.md`). Pomysł Kamila.

- **Kozioł** (3 konary w siatce wytwarzania): postaw po jednym **na obu
  końcach leżącego pnia** - belka ustawia się sama w poprzek pnia.
- Pień **na kozłach** tnie się siekierą w zwykłym tempie. **Bez kozłów
  3 razy wolniej** niż dotąd (siekiera bije w ziemię) - gra to podpowie.
- **Kucając, łupiesz pień na kozłach od razu na opał**: metr pnia to
  4 polana.
- Kozłów nie trzeba przestawiać, gdy pień się skraca; rozbity kozioł
  wraca do ekwipunku. Gruby pień potrzebuje jednego kozła na koniec.
- Komenda `/kozly`, osiągnięcia „Na kozłach" i „Od razu na opał",
  dwie nowe linie w poradniku.
- Luki (zużycie siekiery, piła) - `docs/kozly.md`.

## 1.37.0 - Powalone drzewa

PR #190. Druga wersja części B projektu drewna (`docs/drewno.md`,
opis: `docs/powalone-drzewa.md`). Pomysł Kamila.

- **Gołą ręką żywego drzewa już się nie zetnie** - potrzeba siekiery.
  Pierwsze drewno bierze się ze **starego, powalonego pnia**.
- **Powalone pnie leżą w lasach** co jakiś czas (w nowo odkrytym
  terenie), a **przy miejscu startu nowego świata zawsze jeden** -
  kilka kroków przed graczem.
- Z takiego pnia **gołą ręką**: patyki z suchych gałęzi obok, **kora**
  (PPM w pień pustą ręką - podpałka) i **spróchniałe drewno**
  z ciemnych, dziurawych kawałków. **Siekierą**: zdrowe pnie z reszty.
- **Spróchniałe drewno** to polano na start: zajmuje się od byle czego
  (200°), ale grzeje słabo, pali się pół minuty i kopci. Położone na
  wierzchu stosu rozpala resztę.
- **Próchno** (spróchniałe drewno w siatce wytwarzania): podpałka, która
  długo się tli, i nawóz jak kompost.
- **Próchno niesie ogień**: PPM próchnem na płonącym ognisku albo żarze
  daje tlące się próchno. Tli się 4 minuty; położone na ułożonym stosie
  rozpala go samo, bez startera ognia.
- **Leżący pień da się okorować** (siekierą albo pustą ręką).
- **Nowy samouczek**: powalony pień → kora i próchno → siekiera →
  pocięcie pnia → ścięcie drzewa → deski.
- Komenda `/powalone`, osiągnięcia „Stare, ale jare" i „Niosący ogień",
  nowy rozdział poradnika.
- Bez zmian: pień postawiony ręką, pniak, kosodrzewina i baobab kopią
  się ręką; tryb twórczy.
- Luki (kozły, pusta kłoda, wichura, stare światy) -
  `docs/powalone-drzewa.md`.

## 1.36.0 - Ścinanie drzew

PR #189. Pierwsza wersja części B projektu drewna (`docs/drewno.md`,
opis: `docs/scinanie.md`).

- **Drzewo jest jednym bytem.** Siekierą w pień żywego drzewa (tryb
  przygody) zadajesz **ciosy** - zamach trwa 0,6 s i kosztuje trochę
  energii. To już nie kopanie bloku.
- W pniu rośnie **karb** - po tej stronie, w którą bijesz.
- **Ile ciosów**, zależy od twardości drewna i grubości pnia: świerk 3,
  sosna 5, brzoza 8, dąb 11, dąb 2 × 2 - 21.
- **Gruby pień tnie się z dwóch stron** (karb z jednej dochodzi do
  połowy), najgrubsze - z czterech.
- Po ostatnim ciosie drzewo **trzeszczy, przechyla się i pada w całości
  - od ciebie**, tam, gdzie patrzysz. Na końcu huk, wstrząs obrazu
  i chmura liści.
- Zostaje **pniak**, **leżący pień** (nowe bloki: kora wzdłuż pnia,
  słoje na końcach; wykopane dają zwykłe pnie) oraz **konary**, patyki,
  sadzonki i owoce z korony - jako przedmioty na ziemi.
- Pień **układa się na terenie**; na skale, budowli albo urwisku pęka,
  a kawałki, które się nie mieszczą, leżą jako pnie. Budowli nie niszczy.
- **Konar** (nowy przedmiot) w siatce wytwarzania to 3 patyki. Cios
  w konar na drzewie odcina sam konar.
- **Pod padającym pniem** tracisz przytomność: widok nagle skupia się na
  drzewie i od razu ciemność - budzisz się obok, wyczerpany.
- Kosodrzewina i baobab nie padają; pień postawiony ręką kopie się jak
  dotąd. W trybie twórczym bez zmian.
- Komenda `/scinanie` (opis drzewa, `zetnij`, `cios`, `siekiera`),
  osiągnięcia „Drzewooo!", „Z dwóch stron", „Zna las od pnia" i jedno ukryte,
  nowy rozdział poradnika.
- Luki (kozły, powalone drzewa na start, twardość siekier, gra ze
  znajomymi) - `docs/scinanie.md`.

## 1.35.0 - Pochodnie i deszcz

PR #188. Ostatni kawałek części A projektu drewna (`docs/drewno.md`).

- **Pochodnie się wypalają.** Postawiona pali się godzinę (trzy doby
  gry); przez ostatnie 12 minut przygasa - mniejszy płomień, słabsze
  światło - a potem zostaje **ogarek**.
- **Dolewanie paliwa**: PPM żywicą albo oliwkami na pochodni albo ogarku
  i znów płonie godzinę, w dawnym kolorze. Ogarek z żywicą w siatce
  wytwarzania też daje pochodnię.
- Pochodnia zdjęta ze ściany **wraca z resztą paliwa** (pomarańczowy
  pasek na ikonce) - nowa i nadpalona leżą osobno. Pusta ręka na
  pochodni mówi, na ile starczy.
- **Lampy nie gasną.**
- **Deszcz gasi pochodnie** pod gołym niebem; rozpala się je starterem
  ognia. Pod dachem płoną dalej.
- **Łuczywo**: żywiczne polano i siekiera dają 4 szczapy - najlepsza
  podpałka (350°, zapala dąb bez patyków) i pochodnia na 6 minut.
- **Deszcz a ognisko**: pod gołym niebem deszcz chłodzi ogień, a słabe
  ognisko gasi. Ulewę przetrwa dąb, buk czy oliwka; świerk, sosna
  i brzoza zgasną. Dach załatwia sprawę.
- Osiągnięcia *Drugie życie ogarka* i *Pogoda wygrała*; komenda
  `/pochodnia`. Opis: `docs/pochodnie.md`, `docs/ogniska.md`.
- Pochodnie w dawnych światach dostają pełne paliwo przy pierwszym
  wczytaniu.

## 1.34.0 - Drewutnia

PR #187. Dalszy ciąg projektu drewna (`docs/drewno.md`).

- **Stos drewna**: kucnij i kliknij ziemię polanem - powstaje stos, do
  którego dokładasz kolejne (z kucnięciem wszystkie naraz). Mieści 16
  polan różnych gatunków.
- Polana na stosie **schną jak na powietrzu** - ponad trzy razy szybciej
  niż w plecaku - i **nie zajmują ekwipunku**. Przy ognisku i w słońcu
  jeszcze szybciej.
- **Pod dachem stos nie moknie.** Pod gołym niebem deszcz go moczy.
- Pusta ręka zdejmuje polano z wierzchu (z kucnięciem - wszystkie tego
  gatunku), rozbity stos oddaje wszystko.
- **Mokre polana na stosie są ciemniejsze**; kliknięcie czymkolwiek
  innym pokazuje, ile jest polan i ile jeszcze schnie. Gdy stos obok
  ciebie wyschnie, gra o tym pisze.
- Opis mokrych polan w ekwipunku podpowiada, jak je suszyć.
- Osiągnięcie *Zapas na zimę*; komenda `/drewno stos`. Opis:
  `docs/ogniska.md`.

## 1.33.0 - Wilgotność drewna

PR #186. Druga część projektu Kamila „drewno, ogień i ścinanie drzew"
(`docs/drewno.md`).

- **Polana prosto spod siekiery są mokre** - tym bardziej, im więcej
  soku ma gatunek: brzoza i olcha bardzo, dąb i buk mocno, sosna trochę,
  a oliwka i akacja palą się od razu. Mokry stos ma **niebieski pasek**
  na ikonce i opis po najechaniu.
- **Mokre drewno trudniej zapalić i słabiej grzeje**: zapłon do 100°
  wyższy, żar do 30% niższy. Świeży dąb potrzebuje kory i dwóch patyków
  (albo suchego polana na wierzchu). Gra mówi, czego brakuje.
- **W ogniu drewno schnie**: mokre polano najpierw syczy i dymi na
  biało, potem pali się normalnie; polana pod nim schną od ciepła.
- **Schnięcie**: w plecaku i skrzyni powoli (dąb ok. 4 doby gry), na
  ziemi szybciej, w słońcu jeszcze szybciej, **przy płonącym ognisku
  w kilka minut**. Na mrozie prawie wcale. Gdy drewno wyschnie, gra
  o tym pisze.
- **Deszcz moczy** polana leżące pod gołym niebem i zimne stosy ognisk;
  plecak, skrzynia i dach chronią.
- Suche i mokre polana leżą w osobnych stosach; złożone ręcznie mieszają
  się. Pnie wilgotności nie mają - drewno schnie dopiero porąbane.
- Osiągnięcia *Sezonowane* i *Syczy, ale płonie*; komendy
  `/drewno swieze`, `/drewno mokre`, `/drewno schniecie`,
  `/drewno tempo`. Opis: `docs/ogniska.md`.
- W dokumentacji: decyzja Kamila o **spróchniałym drewnie** z powalonych
  drzew (wejdzie ze ścinaniem).

## 1.32.0 - Charakter drewna

PR #185. Pierwsza część projektu Kamila „drewno, ogień i ścinanie
drzew" (`docs/drewno.md`).

- **Każde drewno pali się inaczej.** Każdy z 32 gatunków ma zapłon, żar
  i czas palenia polana - widać je po najechaniu na polano w ekwipunku.
  Pełny stos świerka pali się 5,5 minuty, brzozy 10, dębu 15, oliwki
  16,5 (dotąd każdy 8 minut).
- **Ognisko ma temperaturę.** Zaczyna od temperatury podpałki i dochodzi
  do żaru polana, które właśnie się pali. PPM pustą ręką pokazuje, ile
  ma stopni.
- **Rozpalanie etapami.** Podpałka daje 260-330° (trawa najmniej, kora
  brzozowa najwięcej), a polano z wierzchu zajmie się tylko od
  gorętszej niż jego zapłon. Samego dębu trawą się nie rozpali.
- **Rozpałka z patyków**: patyk dołożony do stosu (PPM) dodaje podpałce
  60°, mieszczą się dwa. Druga droga to łatwe drewno na wierzchu - od
  świerka zajmie się dąb pod spodem. Gra od razu mówi, czego brakuje.
- **Ciepło zależy od drewna**: przy ognisku z lipy jest o ok. 14°C
  cieplej, z sosny o 18, z brzozy o 22 (tyle było dotąd zawsze), z dębu
  o 25. Nad gorętszym ogniem szybciej się też gotuje i piecze.
- **Żar**: po świerku trzyma minutę, po dębie 7,5 minuty. Polano
  dołożone na gorący żar **zajmuje się samo**, a nad żarem da się piec.
- **Dym i iskry** zależą od drewna: modrzew sypie iskrami, olcha kopci,
  sosna daje ciemny dym, buk i osika palą się prawie bez dymu.
- Osiągnięcia *Od patyka do polana*, *Jeszcze się tli*, *Gorąco jak
  w kuźni*; komenda `/drewno`. Opis: `docs/ogniska.md`.
- Drewno jest na razie zawsze suche - wilgotność, suszenie, wypalające
  się pochodnie i deszcz gaszący ognisko to następne wersje.

## 1.31.0 - Fasola i groch

PR #184.

- **Fasola i groch** z paczki Kamila - rośliny **jednoroczne**: zimą
  giną i zostaje sama podpora, na wiosnę sieje się je od nowa.
- **Groch** sieje się grochem (wyłuskanym ze strąka) w **siatkę**,
  **chrust** albo kratkę; kwitnie i owocuje wiosną i latem.
- **Fasola** sieje się suchą fasolą w tyczkę, kratkę albo **wigwam
  z tyczek** (3 tyczki i sznur) - wigwam daje najwięcej strąków; kwitnie
  i owocuje latem i jesienią. Strąki zostawione na pędach **wysychają**
  i dają suchą fasolę - nasiona na następny rok.
- Bez podpory obie sieje się na polu: płożą się po ziemi i dają mało.
  Tak rosną też dziko: groch na łąkach i w gajach oliwnych, fasola na
  sawannie i w lesie deszczowym.
- Strąki i nasiona to warzywa do garnka; sucha fasola i groch nie psują
  się.
- Ikonki w stylu z 1.28.0. Osiągnięcia *Wigwam*, *Zielony groszek*,
  *Na przyszły rok*; komenda `/pnacza grzadka`. Opis: `docs/pnacza.md`.
- W dokumentacji: uzgodniony z Kamilem projekt **drewna, ognia
  i ścinania drzew** (`docs/drewno.md`) - sam opis, w grze jeszcze nic.

## 1.30.0 - Pnącza

PR #183.

- **Winorośl, chmiel, kiwi i marakuja** z paczki Kamila - pnącza, które
  **rosną po podporze** (decyzja Kamila): owoc sadzi się PPM w kratkę
  albo tyczkę na ziemi, w bok muru albo w ziemię przy murze, a dalej
  pnącze samo pnie się w górę i na boki po tej podporze (winorośl do 5
  bloków, chmiel do 6, kiwi i marakuja do 4).
- **Nowe podpory**: **kratka** (3 patyki + sznur), **tyczka** (3 patyki,
  chmielnik) i **pergola** (daszek z listew na tyczkach - kiwi
  i marakuja wiszą pod liśćmi).
- Owocują latem i jesienią; zbiór PPM, zostają liście. Winogrona, kiwi
  i marakuja to jedzenie, **szyszki chmielu** - zioło do naparu na sen.
- Dzikie pnącza na pniach: chmiel w lasach liściastych, winorośl
  w gajach oliwnych, kiwi i marakuja w lesie deszczowym.
- Ikonki owoców w stylu z 1.28.0. Osiągnięcia *Na podporze*,
  *Winobranie*, *Chmielnik*, *Pod pergolą*; komenda `/pnacza` (galeria,
  daj, znajdz). Opis: `docs/pnacza.md`.

## 1.29.0 - Wygoda

PR #182.

- **Pasek świeżości** na ikonce stosu: w ekwipunku, w skrzyni, na pasku
  bloków i na stosie trzymanym kursorem - pełny zielony, coraz krótszy,
  żółty, na końcu czerwony. Jedzenie prosto z krzaka paska nie ma;
  w trybie twórczym nie ma pasków. Dwa stosy malin o różnej świeżości
  widać od razu.
- **Opis stosu na telefonie**: przytrzymanie palca na miejscu
  w ekwipunku pokazuje opis (świeżość, ciepło ubrania...), stos zostaje
  na miejscu.
- **Ziemia pod celownikiem**: mały napis „Wzrost: pole z kompostem ×1,5
  · woda ×1,25 = ×1,88" - na polu, na rosnącej roślinie (ziemia pod
  nią) i na zwykłej ziemi, gdy w ręce jest coś do sadzenia, łopata albo
  kompost. Zielony na żyznej ziemi, pomarańczowy na jałowej.
- **Wyraźniejsze kamyki** na rozgrzebanej ziemi kamienistej (większe,
  z cieniem) - łatwo ją odróżnić od zwykłego pola.
- Osiągnięcie *Najlepsza grządka* (wyceluj w pole z kompostem przy
  wodzie). Komenda `/psucie paski` - pięć stosów malin o różnej
  świeżości.

## 1.28.0 - Nowe ikonki owoców

PR #181.

- **Nowe ikonki wszystkich owoców i orzechów** (29: truskawki, poziomki,
  maliny i żółte maliny, jeżyny, borówki, brusznice, żurawina, porzeczki
  czerwone i czarne, agrest i czerwony agrest, aronia, czarny bez,
  rokitnik, dzika róża, jabłko, figa, oliwki, kokos, owoc baobabu,
  jagody draceny, chili, orzech laskowy, orzeszki bukowe, żołądź,
  orzeszki araukarii, kawałek dyni, cukinia) - prośba Kamila, w czterech
  krokach z jego poradnika: kształt, ciemniejszy kontur, cieniowanie
  (ciemne nasycone i chłodne, jasne mniej nasycone i ciepłe, połysk)
  i „brud" na granicach odcieni. Pieczona dynia i cukinia - z nowych
  ikonek.
- **Owoce krzaków w ręce i w ekwipunku** (truskawka, jeżyna, borówka,
  chili, orzech laskowy) mają teraz płaską ikonkę jak inne owoce, a nie
  model z krzaka - decyzja Kamila. Na krzaku owoce wyglądają jak dotąd.
- Ikonki rysuje `tools/owoce_ikony.py` (`podglad` - obecne obok nowych,
  `kroki` - cztery kroki); styl opisany w `docs/styl-tekstur.md`, zasada
  w `AGENTS.md`.

## 1.27.0 - Włókna i ubrania

PR #180.

- **Moczenie**: wiązka lnu, pokrzywa albo kora lipowa wrzucona do wody
  po półtorej minuty zamienia się w moczony len, moczoną pokrzywę albo
  łyko. Z nich włókno, z trzech włókien sznur.
- **Stół krawiecki** (dwie deski na dwóch sznurach) - na dwa bloki, jak
  stolarski; wszystko dzieje się na blacie, w świecie.
  - Na lewą część kładzie się włókno, płótno albo ubranie (PPM, z
    kucaniem - cały stos); pusta ręka zabiera.
  - **Tkanie**: na włóknie PPM w prawą część daje płótno z dwóch
    włókien - lniane, pokrzywowe (grzeje lepiej) albo plecionkę z łyka.
  - **Szycie**: na płótnie po prawej leżą cztery wykroje - głowa,
    tułów, nogi, stopy. PPM w wykrój szyje, z kucaniem zmienia krój
    (czapka, chusta, opaska, koszula, kamizelka, tunika, spodnie,
    krótkie spodnie, buty, łapcie).
  - **Barwienie i wzory**: barwnik na płótno - kolor, z kucaniem -
    kolor wzoru; kucanie pustą ręką zmienia wzór (gładki, paski, krata,
    haft). Wykroje od razu mają kolory. Gotowe ubranie barwi się tak
    samo, położone na stole.
- **Ubrania na sobie**: cztery miejsca obok postaci (głowa, tułów, nogi,
  stopy). Ubrania widać na postaci i u innych graczy, barwione mają
  ikonki w swoich kolorach.
- **Ubrania grzeją** (zimno z 1.26.0): ich ciepło dodaje się do
  odczuwalnej temperatury - cały strój z pokrzywy to ok. +10,6°C, z lnu
  ok. +7,6°C; w wodzie mokre grzeją słabo. `/zimno` pokazuje część
  „ubrania".
- **Stare krzaki** truskawki, jeżyny, leszczyny i borówki nie rosną już
  w nowym terenie (ich owoce dają nowe krzewy i rośliny niskie; borówka
  wysoka rośnie teraz także w lesie świerkowym). Chili zostaje.
- Komenda `/ubrania`, osiągnięcia *Moczenie lnu*, *Tkacz*, *Krawiec*,
  *Kolorowo*, *Od stóp do głów*, rozdział „Włókna i ubrania" w poradniku.

Znane braki: barwione ubranie na ziemi i w skrzyni ma naturalną ikonkę;
nie ma wełny ani płaszczy; ubrania się nie zużywają. Reszta
w `docs/ubrania.md`.

## 1.26.0 - Zimno i zamarzanie

PR #179.

- **Zimno**: zimą, jesienią i w górach liczy się odczuwalna temperatura
  - powietrze, wiatr na otwartym terenie, woda, dach nad głową. Poniżej
  5°C gracz się wychładza.
- **Co grzeje**: płonące ognisko (mocno, do 7 bloków), pochodnie
  i lampy (trochę), dach nad głową, a od środka ciepła potrawa
  z garnka, napar i chili.
- **Trzy stopnie**: chłodno (dreszcze, płatek śniegu przy sercu),
  zmarznięty (coraz wolniejszy chód, szron na brzegach obrazu), a na
  końcu…
- **Zamarznięcie na kość**: postać zamienia się w bryłę lodu, a czas
  przyspiesza do odwilży - jesienną nocą do rana, zimą czasem aż do
  wiosny. Po odwilży jesteś wyczerpany, głodny i zziębnięty.
- **Gra ze znajomymi**: zamarznięty czeka w lodzie, aż ktoś rozpali
  obok ognisko albo postawi pochodnię. Inni widzą bryłę lodu. Gdy
  zamarzną wszyscy - czas przyspiesza.
- **Sen na mrozie**: łóżko i posłanie grzeją; na gołej ziemi w mróz
  budzisz się zmarznięty.
- Nowe dźwięki (zamarzanie, pękający lód, dreszcze), komenda `/zimno`,
  osiągnięcia *Sopel lodu*, *Grzanie rąk* i *Ratownik*, rozdział
  „Zimno" w poradniku. Plan kolejnych wersji: `docs/plan.md`.
- Tylko tryb przygody.

Znane braki: nie ma jeszcze ubrań (przyjdą z włóknami); ciepło ogniska
przechodzi przez ściany; gry ze znajomymi nie próbowałem w dwóch
kartach. Reszta w `docs/zimno.md`.

## 1.25.0 - Ziemia i owoce z charakterem

PR #178.

- **Ziemia ma znaczenie**: na czarnoziemie rośliny rosną 1,3 raza
  szybciej, na ziemi kamienistej wolniej (× 0,7). Pole z kompostem
  dalej jest najlepsze (× 1,5).
- **Czarnoziem i ziemię kamienistą da się rozgrzebać łopatą** - powstaje
  pole z tej ziemi. Puste zarasta z powrotem w swoją ziemię, więc
  czarnoziem się nie marnuje.
- **Woda w pobliżu**: rośliny do 3 bloków od wody rosną o jedną czwartą
  szybciej. Grządka przy stawie albo rowie z wodą się opłaca.
- **Owoce z charakterem**: dzika róża, żurawina i brusznica lekko goją
  stłuczoną nogę; aronia, rokitnik, czarna porzeczka i czarny bez
  krzepią (energii ubywa wolniej); chili rozgrzewa (praca idzie
  raźniej). Słabiej i krócej niż napary.
- **Nowe zioła**: płatki róży do naparu na sen, kwiat czarnego bzu do
  naparu leczniczego.
- Kompost da się sypać też na rozgrzebaną ziemię kamienistą.
- Komenda `/ziemia`, osiągnięcia *Czarna bruzda* i *Owoc z charakterem*,
  nowe punkty w poradniku.

Znane braki: mnożnika nie widać na polu (tylko komendą); owoce w koronach
drzew i wysokich krzewach dojrzewają zwykłym tempem. Reszta
w `docs/ziemia.md`.

## 1.24.0 - Świeżość stosów, kompost w misce i pole z kompostem

PR #177.

Poprawki psucia się jedzenia z 1.23.0, według pomysłów Kamila.

- **Każdy stos ma swoją świeżość** i widać ją w opisie: po najechaniu
  myszą w ekwipunku i skrzyni („Świeże - zepsuje się za ok. 3 dni")
  oraz w oknie statusu. Stos psuje się cały naraz (dotąd sztuki psuły
  się losowo, po jednej).
- **Nowe czasy**: w plecaku miękkie owoce leżą 5 dób, jabłka i warzywa
  12, pieczone 6, potrawy z garnka 3 (przy 15°C; ciepło, mróz, skrzynia
  i piwniczka działają jak dotąd).
- **Łączenie stosów**: zbierane i podnoszone jedzenie dokłada się samo
  tylko do stosu o takiej samej świeżości - inne trafia na puste
  miejsce. Stos położony ręcznie na stos łączy się zawsze, a świeżość
  wychodzi ze średniej.
- **Nic nie ginie**: zepsuty stos zamienia się w kompost w tym samym
  miejscu - także w skrzyni i przy pełnym plecaku.
- **Kompost w misce**: zepsuta potrawa zamienia się w kompost w misce.
  PPM wysypuje kompost i oddaje miskę.
- **Pole z kompostem**: kompostem da się posypać rozgrzebaną ziemię
  (także pod rosnącą rośliną). Rośliny rosną na takim polu półtora raza
  szybciej, a po zimie chętniej dają większy plon. Gra jest gotowa na
  kolejne rodzaje kompostu.
- Jedzenie leżące na ziemi też się psuje.
- Komenda `/psucie swiezosc`, osiągnięcie *Posypane z wierzchu*, nowe
  punkty w poradniku.
- Stare zapisy: jedzenie, które już jest w plecaku i skrzyniach, liczy
  się jako świeże.

Znane braki: świeżości nie widać na samej ikonce stosu, a na telefonie
tylko w oknie statusu; zepsute jedzenie nie szkodzi. Reszta
w `docs/psucie.md`.

## 1.23.0 - Psucie się jedzenia

PR #176.

- **Świeże jedzenie się psuje** - tym szybciej, im cieplej. Z miękkich
  owoców w plecaku połowa zostaje po 3 dobach, z jabłek i warzyw po 7,
  z potraw z garnka po 2. Na mrozie prawie nic się nie psuje.
- **Skrzynia i piwniczka**: w skrzyni jedzenie psuje się 2 razy wolniej,
  a w piwniczce (skrzynia pod dachem albo pod ziemią) 4 razy wolniej
  i latem trzyma chłód.
- **Nie psują się**: suszone owoce, orzechy, żołędzie, pestki, prażone
  orzechy i cała dynia - z nich robi się zapasy na zimę.
- **Kompost**: zepsute jedzenie zamienia się w kompost. Kompostem
  kliknięta ziemia albo trawa staje się czarnoziemem.
- W oknie statusu przy jedzeniu w ręce widać, jak szybko się psuje.
  Komenda `/psucie`, osiągnięcie *Nic się nie marnuje*, nowe punkty
  w poradniku.
- Tylko tryb przygody.

Znane braki: nie widać, ile czasu ma jeszcze konkretny stos; zepsute
jedzenie nie szkodzi. Reszta w `docs/psucie.md`.

## 1.22.0 - Sad: opadłe owoce i zimowy rozwój

PR #175.

Pomysł Kamila: zima rozstrzyga o następnym roku.

- **Niezebrane owoce opadają**: po swojej porze spadają na ziemię pod
  krzew i drzewo albo obok rośliny. Opadłe owoce można podnieść.
- **Wiosną gniją z pożytkiem**: ziemia pod nimi ma szansę zamienić się
  w czarnoziem, a z części wyrasta sadzonka tej samej rośliny.
- **Rośliny dojrzewają**: po zimie roślina może dawać o jeden owoc
  więcej przy każdym zbiorze (najwyżej o 3). Pomaga jej to, że w zeszłym
  roku zbierano z niej owoce, i czarnoziem pod spodem.
- **Rośliny niskie się rozrastają**: żurawina, brusznica, truskawki
  i poziomki po zimie zajmują wolne miejsce obok.
- Dotyczy roślin w terenie zmienionym przez gracza - posadzonych
  i tych, z których zbierał.
- Dwa osiągnięcia (*Dobrze przezimowały*, *Samosiejka*), komenda `/sad`,
  nowe punkty w poradniku.

Znane braki: w grze ze znajomymi pamięć sadu ma tylko gospodarz; premii
nie widać na roślinie. Reszta w `docs/sad.md`.

## 1.21.0 - Owocowanie w porach roku

PR #174.

Druga część „kuchni i spiżarni".

- **Każda roślina owocuje w swojej porze**: wiosną truskawki i poziomki,
  latem maliny, porzeczki, agrest, borówki i jabłka, jesienią aronia,
  rokitnik, leszczyna, żurawina i oliwki. Poza porą roślina wygląda jak
  bez owoców - także dzika.
- **Zimą nie rośnie nic**: ani krzaki, ani sadzonki drzew, ani dynie.
  Na zimę zostają tylko owoce dzikiej róży, rokitnika i żurawiny.
- **Suszenie owoców**: wyrzucone w dzień na słońce, po 2 minutach cały
  stos to suszone owoce - syte, jeden stos zamiast dziesięciu, dobre do
  garnka także zimą.
- Palma kokosowa, baobab i figowiec owocują cały rok.
- Komenda `/kalendarz`, rozdział „Pory roku i zapasy" w poradniku,
  osiągnięcie *Na czarną godzinę*.

Znane braki: pierwsza wiosna nowego świata jest chuda w owoce; nic się
nie psuje. Reszta w `docs/pory-owocowania.md`.

## 1.20.0 - Gotowanie w garnku

PR #173.

Pierwsza część „kuchni i spiżarni".

- **Gliniany garnek nad ogniskiem**: z gliny lepi się garnek i miski
  (schną na słońcu jak kubki). Garnkiem nabiera się wody z rzeki albo
  jeziora, stawia go na ognisku i wrzuca 2-3 surowe składniki.
- **Sześć potraw**, zależnie od składników: gulasz warzywny, zupa
  dyniowa, duszona cukinia, polewka orzechowa, kompot owocowy i polewka
  z czegokolwiek. Gotują się 45 sekund nad płonącym ogniem - bez
  trzymania przycisku.
- **Najlepsze jedzenie w grze**: porcja daje 26-38 energii (pieczone
  jabłko 22). Porcji jest tyle, ile składników; nabiera się je glinianą
  miską, a miska po zjedzeniu zostaje.
- Garnek widać na ognisku: woda, potem kolor potrawy, para i bulgotanie.
- Woda ma wreszcie zastosowanie, a glina - trzy nowe wyroby.
- Dwa osiągnięcia (*Coś na ciepło*, *Kuchmistrz*), rozdział w poradniku,
  komenda `/garnek`.

Znane braki: jeden kolor garnka, przyprawy nie zmieniają potrawy,
z garnkiem na ogniu nie da się piec. Reszta w `docs/gotowanie.md`.

## 1.19.0 - Rośliny niskie

PR #172.

Druga część roślin jadalnych z paczki Kamila (`food_pack_all`).

- **Sześć roślin przy samej ziemi**: żurawina, borówka brusznica,
  truskawki, poziomka, pnącze dyni i cukinia. To niskie płyty z rysunkiem
  na wierzchu i bokach, jak na podglądach z paczki - chodzi się po nich.
- **Rosną dziko w swoich biomach**: żurawina na mokradłach między
  torfowcem, brusznica dywanami w borach i świerczynach, poziomki
  w lasach liściastych, dynie na łąkach i sawannie, cukinia w gajach
  oliwnych. W starych światach - w nowo odkrywanym terenie.
- **Zbiór PPM**: roślina po zbiorze kwitnie i owocuje od nowa.
  Zniszczona daje sadzonkę do przesadzenia.
- **Dynia rośnie obok pnącza**: kwitnące pnącze zawiązuje młodą dynię
  w wolnym miejscu obok, ta dorasta do dyni. Dynię można postawić albo
  pokroić: 4 kawałki, a z kawałka 2 pestki do posadzenia.
- **Osiem nowych przedmiotów** do jedzenia: żurawina, brusznice,
  poziomki, kawałek dyni, pestki dyni, cukinia oraz pieczona dynia
  i pieczona cukinia (nad ogniskiem - porządny posiłek).
- **Torfowiec** (zielony i czerwony) i **chrobotek** - nowe ozdobne
  rośliny bagien i borów.
- Jeżyk je też żurawinę, brusznice i poziomki.
- Trzy osiągnięcia (*Runo leśne*, *Grządka*, *Dyniowe żniwa*) i komenda
  `/niskie`.

Znane braki: stary krzak truskawki i nowe truskawki rosną obok siebie;
płyty nie kołyszą się i nie zmieniają z porami roku. Reszta
w `docs/rosliny-niskie.md`.

## 1.18.0 - Jeżyk

PR #171.

Pierwsze zwierzę w grze - z modelu, tekstury i animacji Kamila.

- **Jeżyk** mieszka w dzikich krzewach jagodowych (mniej więcej w co
  trzecim). W dzień śpi zwinięty w liściach, o zmierzchu wychodzi na
  żer: drepcze w pobliżu, przystaje i węszy. Przed świtem wraca do
  swojego krzewu. Zimę przesypia.
- **Cztery kolory**: brązowy (rysunek Kamila), ciemny, piaskowy
  i rzadki albinos z czerwonymi oczami. Ten sam krzew ma zawsze tego
  samego lokatora.
- **Boi się biegających**: gdy ktoś podbiegnie, zwija się w kulkę.
  Do skradającego się tylko odwraca pyszczek.
- **Je z ręki**: z jagodami, malinami, porzeczkami i innymi owocami
  w dłoni jeżyk sam podejdzie; PPM - zjada jedną i przez chwilę ufa.
- **Zwierząt się nie krzywdzi**: uderzony jeżyk zwija się w kulkę i nic
  mu nie jest. W grze nie ma mięsa - jedzenie jest roślinne.
- **Przez liście krzewów jagodowych da się przejść** - wolniej, im
  głębiej w krzewie. Pień bzu i leszczyny zostaje twardy.
- Trzy osiągnięcia (*Nocny sąsiad*, *Z ręki*, *Biały kruk wśród jeży*), ciche
  dźwięki węszenia, chrupania i zwijania, komenda `/jez`.

Znane braki: jeżyki nie są zapisywane ani uzgadniane w grze
wieloosobowej, nie rzucają cienia. Reszta w `docs/zwierzeta.md`.

## 1.17.0 - Krzewy jagodowe

PR #170.

Pierwsza część roślin jadalnych z paczki Kamila (`food_pack_all`).

- **Dziesięć krzewów z bloków liści**, jak na podglądach z paczki: aronia,
  porzeczka (czerwona i czarna), agrest (zielony i czerwony), malina
  (czerwona i żółta), dzika róża, bez czarny, rokitnik, borówka wysoka,
  zarośla jeżyn i krzew leszczyny. Każdy w czterech rozmiarach - od
  jednego bloku po starą kępę; bez i leszczyna dorastają do 6 bloków.
- **Rosną dziko w swoich biomach**, kępami: maliny w borach
  i świerczynach, rokitnik na plażach, aronia na mokradłach, dzika róża
  na łąkach. W starych światach pojawią się w nowo odkrywanym terenie.
- **Zbiór PPM**: gałązka po zbiorze kwitnie i owocuje od nowa. Z kwiatów
  dzikiej róży i bzu można zerwać płatki i kwiaty (zamiast owoców).
- **Dwanaście nowych przedmiotów** do jedzenia: aronia, porzeczki, agrest,
  maliny, owoce dzikiej róży, bzu i rokitnika, płatki róży, kwiat bzu.
- **Sadzenie**: owoc na rozgrzebanej ziemi daje sadzonkę swojej odmiany,
  a ta wyrasta w cały krzew.
- Jesienią liście krzewów zmieniają kolor, zimą leży na nich śnieg.
- Komenda `/krzewy` (lista, galeria, jeden krzew, najbliższy dziki)
  i cztery osiągnięcia.
- Opis i lista tego, czego jeszcze nie ma: `docs/krzewy.md`.

---

## 1.16.0 - Drzwi i klapy: nowy wygląd, animacja, światło i dźwięk

PR #169.

- **Klapy otwierają się z animacją** z nowego modelu Kamila
  (`drzwi i zapadnia.bbmodel`): 90° w ćwierć sekundy, lekkie odbicie
  i spokój - dolna klapa wstaje, górna opada. Płyta klapy ma teraz 2 px
  grubości (było 3). Kolizja zmienia się od razu po kliknięciu, animacja
  jest tylko obrazem.
- **Nowy wygląd drzwi i klap** wszystkich 33 rodzajów drewna: poziome
  deski z ciemną klamką według rysunku Kamila (wzorzec na deskach wiśni),
  przeniesionego na kolory desek każdego gatunku. Drzwi mają osobny przód
  i tył oraz własne krawędzie.
- **Nowe pęknięcia kopanych bloków** (rysunek Kamila, 8 etapów): szare,
  półprzezroczyste rysy przyciemniają teksturę bloku zamiast malować
  czarne piksele; na bardzo ciemnych blokach rozjaśniają, żeby było je
  widać. Pękają teraz także drzwi (osobny rysunek na dwa bloki), klapy,
  schody, półbloki, płoty, furtki i stół stolarski.
- **Drzwi i klapy zasłaniają światło swoją płytą.** Światło słońca i lamp
  nie przechodzi przez tę ścianę bloku, przy której płyta naprawdę stoi -
  niezależnie od tego, czy stan nazywa się „otwarte”, czy „zamknięte”.
  Zamknięte drzwi zaciemniają pokój, klapa w dachu zasłania niebo. Płyta
  rzuca też cień słońca, który porusza się razem z animacją.
- **Każde drewno ma własny dźwięk drzwi**: skrzypnięcie i stuk przy
  otwieraniu, trzaśnięcie przy zamykaniu; im cięższe drewno w naturze
  (oliwka, namorzyn, dąb), tym niższy i głośniejszy dźwięk, a lekkie
  (baobab, puchowiec, wierzba) grają wyżej. Klapa ma własną wersję.
- Paczki tekstur: nowy plik `pekniecia_wysokie.png` (pęknięcia drzwi);
  stary `pekniecia.png` z 10 etapami w pasku nadal działa.
- Opis i lista tego, czego jeszcze nie ma: `docs/stolarstwo.md`.

---

## 1.15.1 - Bezpieczny zapis, wspólne kopanie i poprawki pogody

PR #168.

- Gra informuje o błędzie zapisu przed przeładowaniem świata, zamknięciem
  aplikacji lub ponownym uruchomieniem plików gry przy aktualizacji. Można
  zachować sesję i ponowić zapis.
- Bloki wykopane przez gościa daleko od gospodarza znikają również ze
  świata gospodarza, nawet gdy akurat nie ma on wczytanego tego obszaru.
- Opad wokół gracza wygasa przy przelocie nad chmurą. Najbliższe smugi
  ulewy są krótsze i delikatniejsze.
- W wysokich chmurach pierzastych otwierają się większe prześwity,
  a piana sztormowa rozpada się na mniejsze fragmenty grzbietów fal.
- Słoneczna tęcza przygasa o zachodzie, także przy przyspieszonym czasie
  i po użyciu komendy podglądu. Nocne halo nadal otacza księżyc.

---

## 1.15.0 - Pogoda, część 5: pustynia i morze

PR #167. Opis: [`docs/pogoda.md`](docs/pogoda.md).

- **Pył.** Na pustyni i (słabiej) na sawannie powietrze bywa zapylone:
  w upalne popołudnia horyzont żółknie od lekkiej mgiełki, a gdy mocno
  wieje, wiatr podnosi pył z suchej ziemi. Niebo płowieje, słońce
  przygasa, widać coraz bliżej. Po deszczu, na mokrej ziemi, pyłu nie ma.
- **Burza piaskowa.** W silnym wietrze pył zamyka całe niebo: widać na
  kilkadziesiąt bloków, w powietrzu lecą ziarna piasku, przy ziemi suną
  strugi, piasek syczy, wicher wyje. Pod dachem piasek nie leci.
- **Ściana pyłu (haboob).** Przed frontem chłodnym i wokół burzy idzie
  przez pustynię ostra, kłębiasta ściana pyłu wysoka na kilkaset bloków.
  Widać ją z kilku kilometrów, zanim nadejdzie; w środku wieje dużo
  mocniej niż zwykle, a za nią przychodzi deszcz i zmywa pył.
- **Wiry pyłowe.** W upalne, słoneczne i prawie bezwietrzne popołudnia
  nad pustynią wstają kręcące się słupy pyłu - żyją niecałą minutę,
  wędrują z wiatrem i znikają. Wszyscy gracze widzą te same.
- **Sztorm.** Morze ma stan zależny od wiatru: przy froncie chłodnym jest
  wzburzone, w burzy przychodzi sztorm. Po tafli idą z wiatrem długie
  fale, na grzbietach bieleje piana, nisko nad wodą lecą bryzgi, fale
  huczą. Tratwa i liście na wodzie unoszą się na fali. Jeziora i rzeki
  zostają spokojne.
- **Opisy i mapa.** `/pogoda` i prognoza znają pyłową mgiełkę, pył, burzę
  piaskową i ścianę pyłu, a nad morzem podają jego stan; mapa pogody
  pokazuje pył.
- **Komendy:** `/pogoda pyl [0-100]`, `/pogoda haboob [teraz]`,
  `/pogoda wir [0-100]`, `/pogoda sztorm [0-100]`.
- **Ustawienie** *Fale i piana sztormu* (`/ustaw fale-sztormu`).
- **Osiągnięcia:** *Piasek w zębach*, *Ściana*, *Diabełek*, *Wilk morski*.
- Test „Logi, raport i obsługa błędów" nie zawodzi już losowo: sztuczne
  przycięcie jest wstrzykiwane do skutku (dotąd raz - i bywało, że nie
  trafiało do trzech najdłuższych klatek swojej sekundy).

---

## 1.14.1 - Poprawki zimy: klimat i zamieć

PR #166.

- **Naprawione: klimat wpływa na temperaturę.** W 1.14.0 ciepło klimatu
  (gorące i zimne strony świata) nie docierało w grze do pogody, więc
  temperatura zależała tylko od pory roku - zimą śnieg leżał tak samo na
  pustyni jak w tajdze. Teraz w zimnych stronach jest do 11° chłodniej
  (śnieg leży tam dłużej, a w górach bywa i poza zimą), a w gorących do
  18° cieplej: na pustyni i sawannie zimowa pokrywa nie leży, a latem
  jest tam upał.
- **Naprawione: zamieć przy ziemi jest widoczna.** W 1.14.0 białe smugi
  śniegu porywanego wiatrem z ziemi były przez błąd w shaderze całkiem
  przezroczyste - gra je liczyła, ale nic nie rysowała. Teraz, gdy leży
  śnieg i mocno wieje, nisko nad ziemią suną smugi (także bez opadu).

---

## 1.14.0 - Pogoda, część 4: zima

PR #165. Opis: [`docs/pogoda.md`](docs/pogoda.md).

- **Temperatura.** Pogoda ma temperaturę powietrza: zależy od pory roku
  (zimą mróz, latem ciepło), klimatu (gorące i zimne strony świata), pory
  doby (najzimniej przed świtem), frontów i wysokości (w górach chłodniej).
  Widać ją w `/pogoda`, w prognozie i na ekranie F3.
- **Śnieg.** Gdy jest dość zimno, zamiast deszczu pada śnieg - około zera
  duże, mokre płaty, na mrozie drobny puch, pomiędzy deszcz ze śniegiem.
  W górach może padać śnieg, gdy w dolinie leje. Pod dachem nie pada.
- **Śnieżyca i zamieć.** W silnym wietrze płatki lecą prawie poziomo
  i ograniczają widoczność, a gdy leży śnieg, wiatr porywa go z ziemi -
  nisko suną białe smugi. Wichura wyje.
- **Pokrywa śnieżna.** Zimą ziemia jest biała - w umiarkowanych
  i chłodnych stronach świata, w górach wcześniej i dłużej. Śnieg kładzie
  się płatami, gdy pada, i tak samo znika, gdy przyjdzie odwilż. Leży na
  wierzchach bloków, bieli pasek trawy na ich bokach, rośliny i liście
  drzew; widać go też na dalekim terenie. Pod dachem i w gęstym lesie go
  nie ma. To pokrywa wizualna - świat się nie zmienia i nic się nie
  zapisuje.
- **Szron.** W mroźne, pogodne i ciche noce trawa i wierzchy bloków
  srebrzeją; rano szron znika.
- **Krupa śnieżna** - drobne białe kulki z przelotnych opadów przy
  temperaturze około zera. **Kroki po śniegu skrzypią.**
- **Śnieg na liściach** leży teraz wtedy, gdy leży na ziemi (dawniej
  przez całą zimę).
- **Komendy:** `/pogoda temperatura <stopnie>`, `/pogoda snieg [0-100]`,
  `/pogoda pokrywa [0-100]`, `/pogoda szron [0-100]`. Mapa pogody
  (`/mapa pogoda`) pokazuje zimową pokrywę i opad śniegu.
- **Ustawienie** *Pokrywa śnieżna i szron* (`/ustaw snieg`).
- **Osiągnięcia:** *Pierwszy śnieg*, *Zadymka*, *Biało, bielutko*,
  *Srebrny poranek*.
- **Wydajność:** gdy w okolicy nigdzie nie może leżeć śnieg (lato, ciepłe
  strony), shadery nie liczą go wcale; płatki i zamieć to po jednym
  poleceniu rysowania.
- **Testy:** nowy `tools/sprawdz_zime.mjs` (ponad 16 tysięcy sprawdzeń).

## 1.13.0 - Pogoda, część 3: burze

PR #164. Opis: [`docs/pogoda.md`](docs/pogoda.md).

- **Burze błyskają.** W komórkach burzowych i na frontach chłodnych co
  kilka sekund jest wyładowanie: większość rozświetla chmurę od środka,
  co trzecie bije w ziemię. Gdzie i kiedy - wynika z ziarna świata
  i czasu gry, więc w grze ze znajomymi wszyscy widzą ten sam piorun.
  Letnie burze żyją od południa do wieczora, fronty błyskają także nocą.
- **Pioruny.** Kanciasta łamana od chmury do ziemi z odnogami; bije
  w najwyższy blok (także w drzewo). Widać ją z kilku kilometrów.
- **Błysk oświetla krajobraz.** W nocy na ułamek sekundy robi się jasno:
  teren, rośliny, daleki teren i postacie dostają światło z miejsca
  wyładowania, chmury świecą wokół niego, niebo i deszcz jaśnieją.
  W jaskini i w zamkniętym domu zostaje ciemno - błysk wpada tylko
  przez drzwi i okna.
- **Grzmot spóźniony o odległość.** Dźwięk leci 343 bloki na sekundę:
  trzy sekundy od błysku to kilometr. Z bliska ostry trzask i huk,
  z daleka niski, przetaczający się pomruk; w schronieniu przytłumiony.
- **Ciemne chmury burzowe.** Chmura ciemnieje i sinieje tam, gdzie jest
  burza; front chłodny nadciąga z ciemną ławą u dołu.
- **Grad.** W samym środku najsilniejszych burz przez chwilę lecą białe
  kulki: odbijają się od ziemi i dachów, stukoczą i zostawiają biały
  nalot, który topnieje ponad minutę. Pod dachem ich nie ma.
- **Ustawienie „Błyski burzy"** (Ustawienia → Gra, `/ustaw blyski`):
  *Pełne*, *Łagodne* (jedno powolne rozjaśnienie, bez migotania) albo
  *Wył.* (teren i niebo nie błyskają; piorun i grzmot zostają).
- **Komendy:** `/pogoda piorun [odległość] [chmura]` - wyładowanie na
  zawołanie, `/pogoda grad [0-100]`. `/pogoda ustaw burza` stawia teraz
  główną komórkę burzy nad graczem. Na mapie pogody (`/mapa pogoda`)
  żółte znaczki pokazują wyładowania z ostatniej minuty; `/pogoda`
  i prognoza mówią „burza z gradem".
- **Osiągnięcia:** *Raz, dwa, trzy...*, *O włos*, *Kulki lodu*.
- **Poprawka:** zasłona deszczu nie kończy się już ostrym kręgiem nad
  głową (zanika łagodnie).
- **Wydajność:** błysk na terenie korzysta z istniejącego światła
  meteorytu w shaderach - bez burzy nie kosztuje nic; poświata w chmurach
  i nalot gradu liczą się tylko wtedy, gdy są. Piorun i grad to po dwa
  polecenia rysowania na czas zjawiska.
- **Testy:** nowy `tools/sprawdz_burze.mjs` (ponad 400 tysięcy
  sprawdzeń). Testy drzew, tekstur i wodospadów wyłączają także burzę
  (`tools/fixtures/calm-weather.js`).

## 1.12.0 - Pogoda, część 2: deszcz

PR #163. Opis: [`docs/pogoda.md`](docs/pogoda.md).

- **Prawdziwy deszcz.** Tysiące kropel wokół gracza zamiast kilkudziesięciu
  kresek: od mżawki (drobne, wolne, gęste krople) po ulewę (długie,
  szybkie smugi). Krople lecą **ukośnie z wiatrem** - im silniej wieje,
  tym bardziej. Na ziemi zostawiają rozpryski, na wodzie kręgi.
- **Schronienie.** Pod dachem, w jaskini i pod koroną drzewa nie pada,
  a przez okno widać deszcz na zewnątrz. Mapa dachów odświeża się
  w pół sekundy, więc postawiony właśnie dach od razu chroni.
- **Kurtyny deszczu na horyzoncie.** Pod chmurą, z której pada, wisi
  szara, smugowata zasłona - z daleka widać, gdzie pada i dokąd zmierza
  deszcz. Daleki teren pod deszczem tonie w tej zasłonie.
- **Mokry świat.** Bloki pod gołym niebem ciemnieją w deszczu (w pół
  minuty) i schną kilka minut po nim. Na płaskich wierzchach zbierają
  się kałuże, w których widać kolor nieba. Z daleka widać ciemniejszy
  pas tam, gdzie przeszedł deszcz.
- **Dźwięk deszczu i wiatru.** Szum deszczu rośnie z natężeniem (mżawka
  cicha i wysoka, ulewa z niskim pomrukiem), wiatr szumi i faluje
  z porywami. Pod dachem i w jaskini oba są przytłumione.
- **Mgła.** Poranna mgła zbiera się przed świtem przy czystym niebie
  i słabym wietrze - najczęściej jesienią, na pustyni prawie nigdy.
  Leży nisko: doliny toną, szczyty wystają. Po deszczu nad mokrą ziemią
  unosi się lekka mgiełka, a sam deszcz zasnuwa krajobraz.
- **Tęcza i halo.** Tęcza pojawia się, gdy słońce jest nisko za plecami,
  a przed tobą pada. Halo - pierścień wokół słońca albo księżyca - gdy
  niebo zasnuwa cienka warstwa chmur wysokich (zapowiedź frontu).
- **`/pogoda mgla [0-100]`** i **`/pogoda tecza [wl|wyl]`** do sprawdzania;
  mapa pogody (`/mapa pogoda`) pokazuje mgłę.
- **Ustawienie** *Mokra ziemia i kałuże* (Obraz → Zaawansowane). Tryb
  ziemniaka: mniej kropel, bez mokrej ziemi.
- **Osiągnięcia:** *Niech sobie pada*, *Siedem kolorów*, *Mleko*.

## 1.11.0 - Pogoda, część 1: niebo i fronty

PR #162. Opis i plan całej aktualizacji pogodowej: [`docs/pogoda.md`](docs/pogoda.md).

- **Pogoda płynie nad krajobrazem.** Nie włącza się na całym świecie:
  fronty, wyże, niże i burze suną po mapie z prędkością 5,5 bloku na
  sekundę, przeważnie z zachodu. Liczą się z czasu gry i ziarna świata -
  nic nie trafia do zapisu, a w grze ze znajomymi wszyscy widzą ten sam
  front w tym samym miejscu.
- **Fronty jak prawdziwe.** Przed frontem ciepłym najpierw przychodzą
  chmury pierzaste, potem średnie, potem niskie z jednostajnym deszczem.
  Front chłodny to wąska ściana piętrzących się chmur z ulewą, tuż za nią
  przejaśnienie i porywisty wiatr z innej strony. Pogodę da się czytać
  z nieba, zanim przyjdzie.
- **Chmury na trzech piętrach.** Niskie - kłębiaste i warstwowe, ułożone
  z klocków, z płaską podstawą, bokami i wierzchem (widać je też z góry,
  a w środku robi się biało); średnie - kłębki albo szara zasłona;
  wysokie - falujące pierzaste smugi. Każde piętro płynie z inną
  prędkością. W dzień białe z szarym spodem, o wschodzie i zachodzie
  pomarańczowe (wysokie świecą najdłużej), nocą rozjaśnia je księżyc.
- **Cienie chmur suną po ziemi** - po blokach, roślinach, wodzie i dalekim
  terenie, dokładnie pod chmurami z nieba.
- **Pod chmurami robi się szaro.** Zamknięte niebo zmienia światło całego
  świata, a pod chmurą deszczową i burzową jest jeszcze ciemniej.
- **Wiatr jest lokalny.** W wyżu prawie cisza, przed frontem chłodnym
  i przy burzy nawet 8-10 bloków na sekundę w porywach. Rośliny kołyszą
  się mocniej, liście lecą dalej.
- **Pory roku:** latem wyże i popołudniowe burze, jesienią i zimą fronty
  ciepłe i niskie chmury; chmury kłębiaste rosną po południu i znikają
  nocą. **Klimat:** na pustyni i sawannie chmur i deszczu jest mniej.
- **Deszcz pada tam, gdzie mówi pogoda** (na razie dawny, skromny deszcz -
  jego kolej w części 2).
- **`/pogoda`**: stan nieba i wiatru, `prognoza` na półtorej doby gry,
  `znajdz <rodzaj> [tp]`, `ustaw <rodzaj> [nadciaga]` do sprawdzania,
  `auto`. **`/mapa pogoda`**: mapa pogody na żywo (chmury, opady, burze,
  linie frontów, wiatr), nowa skala mapy 64 bloki na punkt.
- **Ustawienia** (Obraz → Zaawansowane): *Chmury* - pełne, płaskie
  (tańsze) albo wyłączone; *Cienie chmur*. Jakość niska i średnia oraz
  telefon: chmury płaskie; tryb ziemniaka dodatkowo bez cieni chmur.
- **Osiągnięcia:** *Pierwsze krople*, *Wiatr we włosach*, *Ani jednej
  chmurki*, *Głowa w chmurach*.
- Test wydajności (`/wydajnosc`) pokazuje pogodę jako osobny etap.
- **Sprostowanie do 1.10.3:** zdanie o „ponad 17 tysiącach obiektów terenu
  przy zasięgu 800" było nietrafione - tyle zakładał test, w grze jest ich
  wtedy około 1200 (resztę rysuje daleki teren). Opis poprawiony
  w [`docs/aktualizacja-wydajnosci.md`](docs/aktualizacja-wydajnosci.md#przeglądanie-sceny-1103).

## 1.10.3 - Mniej pracy procesora przy dużym zasięgu widzenia

PR #161. Opis: [`docs/aktualizacja-wydajnosci.md`](docs/aktualizacja-wydajnosci.md#przeglądanie-sceny-1103).

- **Szybsze rysowanie świata przy dużym zasięgu.** Pomiar Kamila
  (zasięg 800) pokazał, że procesor traci czas nie na logikę gry, tylko
  na przygotowanie rysowania. Przy takim zasięgu w scenie jest ponad 17
  tysięcy obiektów terenu i silnik co klatkę przeliczał położenie każdego
  i sprawdzał każdy, choć teren stoi w miejscu. Teraz teren jest
  podzielony na sektory 64 × 64 bloki: położenie liczy się raz, a sektory
  poza kadrem są pomijane w całości. Sam koszt przeglądania sceny spada
  około pięciokrotnie (w teście: 2-4 ms → 0,4-0,8 ms na klatkę). Obraz
  się nie zmienia.
- **`/wydajnosc test` i `lot` mówią więcej:** ile poleceń rysowania
  przypada na świat, daleki teren i cienie, ile obiektów terenu jest
  w scenie i ile sektorów w kadrze; daleki teren jest mierzony osobno od
  nieba.

## 1.10.2 - Pauza na telefonie i siedem innych poprawek

PR #160. Osiem błędów z przeglądu kodu; sprawdzenie: `tools/sprawdz_poprawki_1102.mjs`.

- **Telefon: menu pauzy znów działa.** W aplikacji na Androida (gdzie nie
  ma gry ze znajomymi) ekran pauzy zostawał pusty - samo przyciemnienie,
  bez przycisków, więc nie dało się wejść w ustawienia ani zapisać
  i wyjść do menu.
- **Gra ze znajomymi: zmiany nie giną.** Skrzynia, stół stolarski,
  ognisko albo wyrzucony przedmiot zmieniony lub zabrany w ciągu około
  sekundy po zmianie drugiego gracza nie docierał do pozostałych. Teraz
  taka zmiana czeka i jest wysyłana chwilę później.
- **Stolarstwo nie zjada desek.** Gdy w ekwipunku było miejsce tylko na
  jeden półblok, stół zużywał deskę na dwa i jeden przepadał. Teraz
  robi całą partię albo nic („Ekwipunek pełny").
- **Mapa lasów (`/mapa lasy`)** ma kolory wszystkich gatunków: klonu,
  sekwoi, eukaliptusa tęczowego, oliwki, kosodrzewiny i drzew z 1.8.0.
  Dotąd w ich lasach mapa kończyła się błędem.
- **Miejsce startu jest naprawdę płaskie.** Sprawdzenie sąsiednich
  kolumn porównywało wysokość samą ze sobą i nie odrzucało stromych
  miejsc. W części światów punkt startu (i odrodzenia bez łóżka)
  przesunie się o kilkadziesiąt bloków na równiejszy teren.
- **`/ustaw`**: podpowiedzi nie wywracają się przy `imie`, `serwer`
  i `klawisze`; komenda przyjmuje wszystkie słowne wartości (np.
  `/ustaw atmosfera baseline`, `/ustaw model-swiatla classic`).
- **Osiągnięcie „Komplet narzędzi"** wymaga siekiery, kilofa i łopaty,
  jak w opisie (zaliczał je też nóż). Niedokończony postęp liczy się
  od nowa.

## 1.10.1 - Test wydajności z rankingiem etapów, gra wymaga WebGL 2

PR #159. Opis: [`docs/logi.md`](docs/logi.md#test-wydajności-od-1101).

- **`/wydajnosc test` pokazuje, na co idzie czas klatki:** ile zajmuje
  procesor na tle budżetu klatki, pięć najdroższych etapów (siatki,
  generowanie, daleki teren, światło, wysyłanie świata do karty...),
  czas karty graficznej i jedno zdanie, co ogranicza płynność.
- **Nowy test `/wydajnosc lot [sekundy]`:** przelot prosto przed siebie
  nad terenem - mierzy wczytywanie świata, czego test z obrotem kamery
  nie pokazywał. Po teście wracasz na miejsce startu.
- Wynik testu trafia też do raportu diagnostycznego (`/logi`), więc da
  się go zapisać i porównać przed zmianą i po niej.
- **Gra wymaga WebGL 2.** Mają go wszystkie przeglądarki od kilku lat
  i obie aplikacje. Usunięta została dawna, okrojona ścieżka WebGL 1
  (bez cieni, dynamicznego światła i pór roku liści); urządzenie bez
  WebGL 2 dostaje na starcie czytelny komunikat. Dla graczy z WebGL 2
  nic się nie zmienia.

## 1.10.0 - Liście w porach roku, owoce i szyszki, figowiec-namiot

PR #158. Opis: [`docs/pory-roku.md`](docs/pory-roku.md#liście-drzew-w-porach-roku-1100),
[`docs/drzewa.md`](docs/drzewa.md#owoce-szyszki-opadłe-liście-namorzyn-w-wodzie-figowiec-namiot--1100).

- **Liście zmieniają kolor z porą roku.** Jesienią z dnia na dzień coraz
  mocniej: klony czerwienieją, brzozy, lipy i osiki żółkną, modrzewie
  złocą się, buki miedzieją, dęby brązowieją. Zimą liście są szarawe,
  a w chłodnych stronach bieli je cienka warstwa śniegu (przygotowanie
  pod pogodę). Na przedwiośniu wraca zieleń. Iglaki i drzewa tropików
  zostają zielone. Las nie zmienia się cały naraz - każde miejsce ma
  trochę inny termin. Klon i miłorząb (dotąd czerwony i złoty cały rok)
  są teraz wiosną i latem zielone, a swoje barwy pokazują jesienią; tak
  samo złote odmiany modrzewia i osiki. Daleki las zmienia kolor razem
  z bliskim.
- To samo dotyczy **liści spadających z drzew** (jesienią spada ich
  wyraźnie więcej) i **opadłych liści** - od teraz każde opadłe liście
  mają kolor pory roku swojego gatunku.
- **Kolor liści zależy od biomu:** na sawannie i półpustyni korony
  płowieją, w mokrych biomach ciemnieją (łagodniej niż trawa).
- **Owoce i szyszki drzew z 1.8.0** (PPM na liściach z plonem, plon
  odrasta): figa, owoc baobabu, jagody draceny, kwiaty jukki i orzeszki
  araukarii są jadalne; szyszki jodły, modrzewia, cedru i sosny ościstej
  oraz puch puchowca to podpałka (puch - najlepsza); z szyszek, orzeszków,
  fig, jagód, owocu baobabu i siewki namorzynu rosną drzewa. Dojrzałe
  figi, owoce baobabu, jagody, orzeszki, siewki i szyszki sosny ościstej
  spadają z koron jak jabłka. Modrzew i baobab dostały liście z szyszkami
  i z owocami.
- **Opadłe liście** osiki, baobabu, figowca, puchowca i modrzewia.
- **Namorzyn rośnie w wodzie:** sadzonkę albo siewkę da się posadzić
  w dnie płytkiej wody, a drzewo wyrasta z wody na korzeniach podporowych.
- **Figowiec to teraz ogromny namiot:** korona szeroka na 22-32 bloki,
  pusta w środku, z brzegiem opadającym prawie do ziemi, zasłoną korzeni
  powietrznych i bramami - schronienie pod jednym drzewem. Rzadki samotny
  figowiec rośnie też na sawannie.
- **Nowa jukka** (drzewo Jozuego): kanciaste ramiona i osobne kule liści.
- Komenda `/pora ustaw <pora> [dzień]` przenosi na wybrany dzień pory
  (np. `/pora ustaw jesien 5`). Osiągnięcia: *Złota jesień*, *Pierwszy
  szron*, *Smaki dalekich stron*, *Ogrodnik przypływów*.
- Zapisane światy: numery bloków bez zmian, nowe bloki w wolnych numerach
  swoich gatunków. Kolory liści działają od razu wszędzie (nic nie jest
  zapisywane); nowy kształt figowca i jukki oraz opadłe liście - tylko
  w nowym terenie i z nowych sadzonek. W lesie deszczowym figowce stoją
  rzadziej (co 24 bloki).
- Pogoda (deszcz, śnieg na ziemi) - w następnej aktualizacji.

## 1.9.0 - Wyroby z nowego drewna, sucho i mokro w biomach

PR #157. Opis: [`docs/stolarstwo.md`](docs/stolarstwo.md),
[`docs/trawa.md`](docs/trawa.md#kolory-trawy-w-biomach), [`docs/biomy.md`](docs/biomy.md).

- **Wyroby z desek trzynastu drzew z 1.8.0:** schody, półbloki, płoty,
  furtki, stoły stolarskie, drzwi, klapy, łóżka i skrzynie - z jodły,
  baobabu, palmy, modrzewia, namorzynu, puchowca, jukki, osiki,
  araukarii, figowca, draceny, cedru i sosny ościstej. Razem 33 rodzaje
  drewna.
- **Sawanna i półpustynia są gorące z wyglądu:** trawa, kępki i mech są
  tam wypalone słońcem - płowozłote na sawannie, ciepło pomarańczowe na
  półpustyni; między trawą rosną kępy suchej piaskownicy, a półpustynię
  w większości pokrywa piasek.
- **Mokre biomy są mokre:** na mokradłach, w namorzynach i w lesie
  deszczowym trawa jest ciemna i nasycona, jest więcej błota, mchu,
  paproci i trzciny.
- Ten sam kolor trawy widać z daleka (daleki teren).
- Kokos da się zjeść. Sadzonki palmy kokosowej, jukki i draceny rosną
  także na piasku.
- Zapisane światy: dawne numery bloków bez zmian; nowe wyroby mają własny
  zakres numerów (12544-14207). Kolor trawy zmienia się także w już
  odwiedzonych miejscach, rośliny i ziemia - tylko w nowym terenie.

## 1.8.0 - Trzynaście nowych drzew i cztery biomy

PR #156. Opis: [`docs/drzewa.md`](docs/drzewa.md#trzynaście-drzew-z-paczki-drzewa-od-jodły-i-cztery-biomy--180),
[`docs/biomy.md`](docs/biomy.md), [`docs/kora.md`](docs/kora.md).

- **Trzynaście drzew z paczki Kamila** w skali 1 blok ≈ 1 m, z sylwetkami
  jak w naturze: jodła (28–44 bloki), baobab (pień 5–7 bloków średnicy),
  palma kokosowa, modrzew, namorzyn, puchowiec/kapok (do 58 bloków,
  przypory korzeni), jukka - drzewo Jozuego, osika, araukaria, figowiec -
  banian (słupy korzeni, korona do 26 bloków), dracena - smocze drzewo,
  cedr libański i sosna oścista. Każde ma pień, okorowany pień, deski,
  liście z odmianą, sadzonkę, korę i opał.
- **Cztery nowe biomy:** sawanna (akacje i baobaby), półpustynia (jukki
  i draceny na piasku), las deszczowy (sklepienie z figowców, ponad nim
  puchowce) i namorzyny (gorące mokradła). `/biom znajdz sawanna`,
  `pustynia`, `deszczowy`, `namorzyny`.
- **Drzewa poza zwykłym lasem:** palmy kokosowe na piasku ciepłych plaż,
  namorzyny w płytkiej wodzie przy brzegu (pień i korzenie stoją w wodzie),
  sosny ościste na gołej skale wysoko w górach. Jodła, modrzew, osika,
  araukaria i cedr rosną w dotychczasowych biomach (góry, brzeziny, łąki).
- **Nowe bloki:** ażurowe korzenie namorzynu i figowca, kosmata kora
  jukki, ciemna kora osiki przy ziemi, martwe drewno sosny ościstej,
  liście palmy z kokosami (PPM zbiera kokosy, odrastają; z kokosa
  wyrasta palma).
- **Arkusze kory i okorowanego pnia** (jak w 1.7.x) dla wszystkich
  trzynastu drzew i ich drugiej kory - arkusze mają teraz 32 drzewa.
- Osiągnięcie **Drzewa świata** (epickie): zetnij pień każdego
  z trzynastu nowych drzew.
- Nowe drzewa i biomy pojawiają się w terenie generowanym od tej wersji;
  zapisane chunki zostają bez zmian. Gaje oliwne, lasy eukaliptusowe
  i mokradła w najgorętszym klimacie częściowo ustępują nowym biomom.
- Atlas tekstur urósł do 1024 × 1536 pikseli. Paczki tekstur w wysokiej
  rozdzielczości: największy rozmiar kafelka na danej karcie graficznej
  jest o połowę mniejszy niż dotąd (np. 32 zamiast 64 przy limicie 4096).
- Wyroby stolarskie (schody, płoty, drzwi, łóżka, skrzynie) z desek
  nowych drzew - w kolejnej wersji; same deski, patyki i wspólne
  przepisy z desek już działają.

## 1.7.2 - Arkusze kory: wszystkie drzewa

Seria 1.7.x — PR #155 (po 1.7.1). Opis: [`docs/kora.md`](docs/kora.md).

- **Wszystkie 19 drzew ma arkusze kory i okorowanego pnia.** Doszły:
  jabłoń, olcha, wierzba, akacja, cyprysik, wiśnia, klon, kosodrzewina,
  oliwka, eukaliptus tęczowy, sekwoja, miłorząb i jakaranda oraz górna,
  pomarańczowa kora sosny.
- Arkusze powstały z dotychczasowych obrazków tych drzew (ten sam
  charakter i kolory), z tymi samymi rzadkimi dodatkami; po okorowaniu
  dodatek zostaje na miejscu.
- Sosna: bloki płynnego przejścia między ciemną a pomarańczową korą
  i pień z żywicą zostają przy swoich obrazkach.
- Mały, ciemny sęczek z obrazków okorowanych pni z paczek jest teraz na
  co czwartym kafelku zamiast na każdym bloku.
- Atlas tekstur bez zmian w rozmiarze (miejsce przygotowane w 1.7.1).

## 1.7.1 - Arkusze kory: świerk, sosna, buk, lipa, brzoza

Seria 1.7.x — PR #154 (po 1.7.0). Opis: [`docs/kora.md`](docs/kora.md).

- **Pięć kolejnych drzew ma arkusze kory i okorowanego pnia** (po 64
  kafelki, losowane dla każdego boku): świerk, sosna (dolna, ciemna
  kora), buk, lipa i brzoza. Razem z dębem to wszystkie sześć
  podstawowych drzew.
- Arkusze powstały z dotychczasowych obrazków tych drzew - ten sam
  charakter i kolory kory, tylko bez powtarzania jednego kafelka.
- Te same rzadkie dodatki co u dębu (porosty, pęknięcia, guzki, sęki,
  okorowany płat, dziupla), w kolorach każdego drzewa; po okorowaniu
  dodatek zostaje na miejscu.
- Atlas tekstur rośnie teraz wszerz (arkusze leżą obok zwykłych
  kafelków) i ma już miejsce na wszystkie 19 drzew.
- Górna, pomarańczowa kora sosny i drzewa z paczek - w kolejnych
  wersjach serii.

## 1.7.0 - Dąb: kora i okorowany pień z arkuszy

Pomysł Kamila — PR #153 (po 1.6.0). Pierwsza wersja serii 1.7.x, która
da takie arkusze wszystkim drzewom. Opis: [`docs/kora.md`](docs/kora.md).

- **Pień dębu nie powtarza jednego obrazka.** Kora ma arkusz 128 × 128
  pikseli (64 kafelki); gra wybiera kafelek osobno dla każdej z czterech
  stron każdego bloku pnia - losowo, z wagami. Kafelki pasują do siebie
  (bruzdy kory schodzą się na krawędziach).
- **Rzadkie dodatki na korze:** porosty, pęknięcia i guzki, sęki po
  dawnych gałęziach, zabliźniona rana, okorowany płat z jasnym drewnem
  i dziupla. Zwykła kora to ok. 94% boków.
- **Okorowany pień dębu też ma arkusz** - drewno kafelek po kafelku pod
  korą. Po okorowaniu dodatek zostaje na miejscu: pod sękiem jest sęk
  w drewnie, pod dziuplą dziupla, pod pęknięciem kory pęknięcie drewna,
  a pod okorowanym płatem chodniki korników.
- To dalej te same bloki (przedmiot, zapis, zasady); kłoda postawiona
  przez gracza też dostaje kafelek ze swojego miejsca. Ikonki i kłoda
  w dłoni bez zmian.
- **Płynność:** bez zmian w rysowaniu; wybór kafelka to ok. 10 ns na bok
  pnia przy budowaniu chunka.

## 1.6.0 - Tryb przesady

Pomysł Kamila — PR #152 (po 1.5.0). Opis: [`docs/przesada.md`](docs/przesada.md).

- **Miejsca opanowane przez jedną roślinę.** Rzadko (mniej więcej w co
  dziesiątym kwadracie 320 × 320 bloków) trafia się koło o promieniu
  36-84 bloków, w którym jedna roślina zajmuje ok. 80% trawy: dywan
  barwinka pod lasem, łan lawendy, polana zawilców. Przy brzegu rzednie.
- Roślina pasuje do biomu i rośnie tylko tam, gdzie zwykle; drzewa
  i pozostałe 20% podłoża bez zmian. Biorą udział: barwinek, zawilec,
  lawenda, dzwonek, len, gorczyca, nagietek, szałwia, piwonia, cynia.
- Działają pory roku: łan kwitnie w swojej porze.
- `/przesada` i `/przesada tp` - najbliższe takie miejsce. Osiągnięcie
  *Morze kwiatów*.
- W istniejących światach miejsca pojawią się w chunkach niezmienionych
  przez gracza.

## 1.5.0 - Nagietek śpi w nocy, mikołajek kłuje

Pomysł Kamila — PR #151 (po 1.4.0). Opis: [`docs/pory-roku.md`](docs/pory-roku.md).

- **Nagietek zamyka koronę na noc.** O zmierzchu (18:00-19:00) kwitnące
  nagietki po kolei wracają do pąków, o świcie (5:30-6:30) znów się
  otwierają. Zamkniętego kwiatu nie da się ściąć - nagietki zbiera się
  za dnia.
- **Mikołajek kłuje.** Wejście w mikołajka z pąkami albo kwiatami daje
  lekkie ukłucie: przez 2,5 sekundy idziesz i biegniesz wolniej. Młody
  mikołajek i mikołajek poza swoją porą nie kłują. Nie w trybie
  kreatywnym.
- Osiągnięcie *Nie dotykać*; `/roslina` podaje, czy roślina zamyka się
  na noc i czy kłuje.
- Nowe pola paczek roślin: `"zamykaNaNoc"` i `"kluje"`.

## 1.4.0 - Pory roku i kwiaty

Pomysł Kamila — PR #150 (po 1.3.0). Opis i zasady: [`docs/pory-roku.md`](docs/pory-roku.md).

- **Pory roku.** Rok to wiosna, lato, jesień i zima. Pora trwa jeden cykl
  księżyca (8 dób): zaczyna się w nowiu, pełnia wypada w środku. Nowy
  świat zaczyna się w środku wiosny. Istniejące światy mają porę od razu
  (liczy się z czasu gry).
- **Kwiaty kwitną w swojej porze.** Rosną cały rok, ale pąki i kwiaty
  widać tylko w ich porze - poza nią stoją same liście. Wiosna: zawilec,
  barwinek, piwonia, gorczyca. Lato: gorczyca, dzwonek, len, lawenda,
  szałwia, mikołajek, indygowiec, marzanna, nagietek, cynia. Jesień:
  nagietek, cynia, amarantus, kocanka. Zima: kocanka.
- Kwiaty nie zmieniają się wszystkie naraz - każda roślina budzi się
  i zasypia we własnym terminie.
- **Wzrost:** w porze rośliny rosną 3 × szybciej (zawilec 4 ×), poza porą
  odpoczywają. Kwiat da się ściąć tylko wtedy, gdy go widać.
- Komunikat przy zmianie pory, pora na ekranie F3, komendy `/pora`,
  `/pora ustaw <pora>`, `/pora kwiaty`; `/roslina` podaje porę rośliny.
- Osiągnięcia: *Coś wisi w powietrzu* i *Cztery pory roku*.
- **Płynność:** zmiana pory nie przebudowuje świata naraz - chunk
  przebudowuje rośliny dopiero w chwili, gdy zmienia się jego kwiat.

## 1.3.0 - Kępki trawy zależne od miejsca

Pomysł Kamila — PR #149 (po 1.2.0). Opis: [`docs/trawa.md`](docs/trawa.md).

- **Krótka i wysoka trawa wyglądają inaczej zależnie od miejsca.**
  Sześć siedlisk, każde z własnym zestawem kępek: łąka (stokrotki,
  jaskry, koniczyna, kłosy, margerytki, dzwonki, szczaw), brzeg wody
  i mokradła (sitowie, szuwar, brązowe kłosy, kaczeńce, niezapominajki,
  kosaciec, krwawnica), las liściasty (szerokie liście, paprotki,
  zawilce, fiołki, naparstnica), bór (wąska, przeschnięta trawa, wrzos,
  wiechy), suche miejsca (słomiane końce, złote kłosy, ostnica,
  macierzanka, oset) i góry (niska murawa, szarotka, goryczka,
  wełnianka). Razem 41 nowych wyglądów.
- **Brzeg ma postrzępioną granicę:** do 3 bloków od rzeki albo jeziora
  rośnie trawa nadbrzeżna, dalej (do 7 bloków) coraz rzadziej.
- To dalej te same bloki - ten sam przedmiot, zbiór i zapis. Działa
  w istniejących światach. Klimat barwi zieleń, kwiaty i kłosy zostają
  w swoim kolorze.
- `/biom` pokazuje też siedlisko trawy pod graczem.
- Poziomy modeli roślin: warianty w *Prostych* i *Półrealistycznych*;
  *Szczegółowe* rysują zwykłą trawę.
- **Płynność:** ani jednego polecenia rysowania więcej. Kępki
  z kwiatami mają łodygi i główki, więc sama trawa ma więcej trójkątów
  (na łące o ok. 22%); budowanie roślin chunka pełnego trawy trwa
  ok. 1,3-1,5 ms zamiast 1,1 ms (raz, przy budowaniu chunka). Pamięć podręczna modeli roślin urosła do
  2048 wpisów, żeby siedliska nie wypychały się nawzajem.

## 1.2.0 - Trawa z kwiatkami i wyraźne kolory biomów

Pomysł Kamila — PR #148 (po 1.1.5). Opis: [`docs/trawa.md`](docs/trawa.md).

- **Wierzch bloku trawy z dodatkami.** Co dziewiąty blok trawy ma na
  wierzchu płaski dodatek: kępki, koniczynę, rozety liści, mech,
  stokrotki, mlecze, maki, chabry, fiołki, niezapominajki, krokusy...
  42 warianty, losowo. To dalej zwykły blok trawy - zmienia się tylko
  obrazek.
- **Kolor klimatu nie zmienia płatków** - barwią się tylko zielone
  części (trawa, liście, mech).
- **Trawa wyraźnie różni się między biomami:** żółtozielona w cieple
  i suchu, sinawa w chłodzie i wilgoci, ciemna w lesie, jasna na łące,
  blada w górach. Widać to też w istniejących światach.
- **Bez kosztu dla płynności:** te same trójkąty i polecenia rysowania;
  wybór wariantu to ok. 30 ns na blok trawy przy budowaniu chunka.

## 1.1.5 - Płynność, krok 6 (część 1): łączenie terenu

Na prośbę Kamila — PR #147 (po 1.1.4). Na podstawie jego raportu
diagnostycznego i pomiarów: [`docs/plynnosc.md`](docs/plynnosc.md).

- **Mniej poleceń rysowania.** Pomiar na laptopie Kamila pokazał, że
  klatki ogranicza procesor wysyłający około 1000 poleceń rysowania,
  a karta graficzna ma zapas. Sąsiednie chunki (2 x 2) są teraz
  sklejane: bloki, liście i woda czterech chunków to 3 polecenia
  zamiast 12. W tym samym kadrze: 322 → 139 poleceń dla terenu.
- **Nic się nie opóźnia.** Chunk, który właśnie powstał albo się
  zmienił (kopanie, stawianie), rysuje się od razu sam, jak dawniej;
  okolica skleja się w tle, gdy jest spokojna.
- Obraz świata bez zmian (pięć kadrów porównanych piksel w piksel).
- Do porównań: `/ustaw laczenie-terenu wyl` i `wl`; stan łączenia
  w `/wydajnosc`.
- Plan płynności: kroki 6 i 7 przed 4 i 5 (doczytywanie terenu nie
  jest wąskim gardłem).

## 1.1.4 - Płynność, krok 3: pamięć startu

Na prośbę Kamila — PR #146 (po 1.1.3). Trzeci krok planu płynności:
[`docs/plynnosc.md`](docs/plynnosc.md).

- **Gra startuje wyraźnie szybciej od drugiego uruchomienia.** Ikonki
  bloków i przedmiotów (około 600 obrazków) rysowały się przy każdym
  starcie od zera. Teraz pierwsze uruchomienie po aktualizacji je
  zapisuje, a następne biorą gotowe. W prawdziwej aplikacji na komputer:
  3,92 s → 2,32 s do menu (od 1.1.2 łącznie o połowę krócej).
- **Opisy roślin i modeli w jednym pliku** zamiast 76 osobnych - także
  dla wątków w tle.
- Zapamiętane ikonki są identyczne z rysowanymi; aktualizacja gry,
  zmiana tekstur albo uszkodzony wpis = rysowanie od nowa. Z paczką
  tekstur gracza ikonki rysują się zawsze.
- Dla gracza nic poza czasem startu się nie zmienia.

## 1.1.3 - Płynność, krok 2: paczka plików gry

Na prośbę Kamila — PR #145 (po 1.1.2). Drugi krok planu płynności:
[`docs/plynnosc.md`](docs/plynnosc.md).

- **Szybszy start aplikacji.** Pliki gry (274 pliki kodu i biblioteka
  grafiki) są przy budowaniu łączone w paczkę 14 plików. Aplikacja na
  komputer i na telefon otwiera przy starcie 13 plików kodu zamiast 278;
  w prawdziwej aplikacji na komputer menu pojawia się około 0,6 s
  (14%) wcześniej.
- **Szybciej ruszają wątki w tle** (teren, daleki teren, zapis) - każdy
  otwierał wcześniej swoje pliki od nowa.
- **Zapas:** zwykłe pliki zostają w aplikacji. Gdyby paczka się nie
  wczytała, gra rusza z nich.
- Dla gracza nic poza czasem startu się nie zmienia.

## 1.1.2 - Płynność, krok 1: programy cieniujące przed grą

Na prośbę Kamila — PR #144 (po 1.1.1). Pierwszy z ośmiu kroków planu
płynności: [`docs/plynnosc.md`](docs/plynnosc.md).

- **Mniej przycięć w grze.** Programy cieniujące powstają teraz pod
  ekranem wczytywania świata, a nie przy pierwszym użyciu rzeczy.
  Wcześniej gra stawała na chwilę przy pierwszej pochodni, pierwszym
  ognisku, pierwszym wyrzuconym przedmiocie, pierwszym deszczu,
  meteorycie czy przejściu na widok zza pleców.
- **Przycięcie nie wraca.** Gra kasowała program, gdy znikała ostatnia
  pochodnia albo ostatni leżący przedmiot, i kompilowała go od nowa
  przy następnym. Teraz programy zostają do końca gry.
- **Pierwsza klatka świata** nie kompiluje już niczego (było 25
  programów naraz).
- W tym samym scenariuszu gry: 18 programów kompilowanych w trakcie
  gry → 2 (małe programy cieni).
- `/wydajnosc` pokazuje, ile programów skompilowało się w trakcie gry.

## 1.1.1 - Celowanie w bloki, szybszy start

Na prośbę Kamila — PR #143 (po 1.1.0). Opis i pomiary:
[`docs/celowanie-i-ladowanie.md`](docs/celowanie-i-ladowanie.md).

- **Celownik trafia w blok tylko tam, gdzie go widać.** Płaski mech,
  śnieg, opadłe liście i wieńce nie zasłaniają już bloków za sobą;
  kępki trawy, kwiaty i sadzonki mają kształt kępki, a nie całej kratki;
  skrzynia ma swój rozmiar. Biała ramka pokazuje dokładnie to, w co
  celownik trafia (wspólny kształt: `src/interaction/BlockBounds.js`).
- **Szybszy start gry:** ikonki odmian jednego bloku (obrócone schody,
  otwarte drzwi, pochodnie na ścianach, skrzynie) rysują się raz
  zamiast ok. 2100 razy - rysowanie ikonek trwa trzy razy krócej,
  a wszystkie ikonki są takie same jak wcześniej.
- Przegląd ładowania terenu, dźwięków, programów cieniujących i zapisu:
  bez zbędnej pracy (wyniki w opisie).

## 1.1.0 - Glina na powierzchni, suszenie, cegły

Na prośbę Kamila — PR #142 (po 1.0.0). Opis:
[`docs/glina.md`](docs/glina.md).

- **Glina leży na powierzchni** tam, gdzie w naturze: płatami na
  brzegach rzek i jezior na nizinach (do 5 bloków od wody) i na
  mokradłach. Dotąd była tylko na dnie rzek i pod błotem - praktycznie
  nie do znalezienia.
- **Dwie nowe gliny:** czerwona (gaje oliwne, lasy eukaliptusowe)
  i biała (skaliste góry, hale, kosodrzewina). Każda ma swój blok,
  kolor na mapie terenu i swoje wyroby.
- **Suszenie na słońcu:** z gliny powstają teraz *mokre* kubki
  (2 gliny → 2) i *mokre* cegły (1 glina → 2). Wyrzucone (Q) w dzień
  pod gołym niebem schną 2 minuty i zamieniają się w suche. W nocy,
  pod dachem i w wodzie nie schną.
- **Kubki w trzech kolorach** - w każdym suchym da się zaparzyć napar.
- **Cegły:** 4 suche cegły → blok cegieł; trzy kolory (cegły, czerwone
  cegły, białe cegły).
- Poradnik ma rozdział *Glina i cegły*.
- Uwaga: przepis „2 gliny → 2 gotowe kubki" zniknął - kubek trzeba
  teraz wysuszyć. Kubki zrobione wcześniej zostają.
- Znane ograniczenie: po wypiciu naparu wraca zwykły gliniany kubek,
  także gdy napar był w czerwonym albo białym.

## 1.0.0 - Various Roots

Na prośbę Kamila — PR #141 (po 0.100.0). Gra dostaje swoją nazwę
i wychodzi z wersji roboczych.

- **Gra nazywa się Various Roots** (dotąd robocze „Voxel Game"): tytuł
  w menu i na karcie przeglądarki, okno i skrót na komputerze, ikonka
  i ekran startowy na telefonie, raport diagnostyczny, wiki.
- Pliki do pobrania nazywają się teraz `Various-Roots-<wersja>-...`
  (instalator, aplikacja na telefon, szablon paczki tekstur).
- **Światy, ustawienia, osiągnięcia i skórka zostają.** Wewnętrzny
  identyfikator aplikacji i miejsce zapisów się nie zmieniły, więc
  zainstalowana gra aktualizuje się jak zawsze (na Windowsie folder
  zapisów dalej nazywa się `%APPDATA%\Voxel Game`).
- Zasady gry bez zmian względem 0.100.0.

## 0.100.0 - Wyrzucanie, nóż, kora, ognisko etapami, jedzenie

Na prośbę Kamila — PR #140 (po 0.99.0). Sześć rzeczy zauważonych
w trakcie gry, ostatnie zmiany zasad przed 1.0
([opis](docs/przedmioty-i-noz.md)):

- **Wyrzucanie przedmiotów.** Q wyrzuca jedną sztukę z ręki (z kucaniem
  - cały stos); w ekwipunku Q nad miejscem albo klik obok okna.
  Przedmiot leży w świecie jako pomniejszony model, nie znika
  i zapisuje się ze światem. Podnosi się go, wchodząc na niego. Widzą go
  wszyscy gracze. Klawisz można zmienić.
- **Nóż** - czwarte narzędzie, z każdej z sześciu skał (skała i patyk na
  ukos). Trawę, kwiaty i zioła ścina się nożem: zerwane gołą ręką nic
  nie dają. PPM nożem na kwitnącej roślinie zabiera same kwiaty -
  łodyga zostaje i kwitnie od nowa.
- **Kora każdego drzewa** z okorowania siekierą (19 rodzajów). Każda
  jest podpałką; brzozowa rozpala 1,5 raza szybciej, a sosny, świerka,
  kosodrzewiny i eukaliptusa - 1,25 raza.
- **Ognisko przygasa etapami.** Polana spalają się po kolei, płomień
  i światło maleją z opałem. Do płonącego ogniska można dokładać polana.
  Pełny stos pali się 8 minut jak dotąd.
- **Jedzenie trwa** (1,4-2,2 s) i ma animację: ręka podnosi jedzenie do
  ust, słychać kęsy. Kopanie albo zmiana miejsca na pasku je przerywa.
- **Sen i utrata przytomności przesuwają cały świat:** ogniska się
  dopalają, rośliny rosną, pola zarastają.
- Samouczek uczy rozpalać ognisko korą (trawa wymaga teraz noża);
  poradnik i podpowiedzi uzupełnione.
- 14 osiągnięć za zbiór kwiatów i ziół mówi teraz „zetnij nożem".
- Pomysły na później (pory roku kwiatów, kłujące rośliny, dywany
  kwiatów w generatorze) zapisane w opisie.

## 0.99.0 - Pierwsze dziesięć minut: samouczek, poradnik, strojenie liczb

Na prośbę Kamila — PR #139 (po 0.98.1). Ostatnia wersja z nowościami
przed 1.0 ([opis](docs/samouczek.md)):

- **Samouczek** w pierwszych minutach nowego świata (tryb przygody).
  Dziesięć kroków na karcie w rogu ekranu: rozejrzyj się, zdobądź drewno,
  zrób deski, patyki i siekierę, zjedz coś, sprawdź samopoczucie, ułóż
  i rozpal ognisko, prześpij noc. Gra się normalnie - **krok sam się
  odhacza**, gdy gracz zrobi to, o co prosi; rzeczy zrobione wcześniej
  zaliczają się od razu.
- **Można go pominąć:** świat zaczyna się pytaniem (*Zacznij
  z samouczkiem* / *Pomiń - znam grę* / *Nie pytaj w nowych światach*),
  a w pauzie są przyciski *pomiń krok* i *wyłącz*.
- **Można go powtórzyć:** *Ustawienia → Poradnik → Powtórz samouczek* -
  także w starym świecie.
- **Poradnik** - nowa zakładka w ustawieniach: ściąga w dziesięciu
  rozdziałach (sterowanie, pierwszy dzień, wytwarzanie, jedzenie,
  ognisko, sen, napary, uprawa, upadki i woda, reszta).
- Na telefonie samouczek i poradnik mówią o dotyku zamiast o klawiszach,
  a karta ma przyciski wprost na sobie.
- **Strojenie liczb** - zamiast „na oko" symulacja trzech typów graczy
  i zapisane cele (`tools/sprawdz_balans.mjs`). Zmieniły się cztery
  liczby:
  - skok kosztuje połowę tego, co dotąd (chodzenie po pagórkach zjadało
    prawie połowę energii),
  - na start jest 80 energii zamiast 75 - bez jedzenia burczy w brzuchu
    po ok. 9 minutach, a pierwsza kara przychodzi po 13 (było 9),
  - noc na gołej ziemi daje trochę więcej wyspania - „niewyspany" robi
    się dopiero po zmroku następnego dnia, nie przed nim,
  - pierwsza doba w nowym świecie nie obniża kondycji za mało posiłków.
- Nowe osiągnięcie *Już wiem, co i jak* za ukończenie samouczka (razem
  67).
- Ustawienie: `/ustaw samouczek wl | wyl`.
- **Klawisze do ustawienia** ([opis](docs/klawisze.md)): *Ustawienia →
  Gracz → Klawisze*. Każdą czynność (ruch, kopanie, stawianie, jedzenie,
  okna, miejsca na pasku - razem 28) można przypisać do innego klawisza
  albo przycisku myszy, także bocznego. Zajęty klawisz zamienia się
  miejscami z poprzednią czynnością; ↺ przywraca jeden klawisz,
  *Domyślne klawisze* - wszystkie. Samouczek, poradnik, okno statusu
  i podpowiedzi pokazują klawisze gracza.
- **Napisy debugowania (F3) są na początku wyłączone** - także u tych,
  którzy grali wcześniej (raz, przy aktualizacji; F3 włącza je
  z powrotem). Godzinę i numer dnia pokazuje teraz okno statusu (C),
  a samouczek mówi, ile zostało do wieczora.
- Poradnik w menu głównym jest czytelny (na jasnym panelu miał szare tło
  z ciemnym tekstem).

## 0.98.1 - Porządki: zastosowania plonów, napary, kategorie

Wersja poprawkowa na prośbę Kamila — PR #138 (po 0.98.0). Porządkuje to,
co po przeglądzie gry było niespójne ([opis](docs/ziola.md)):

- **Każdy plon do czegoś służy.** Do tej pory 15 z 19 plonów roślin
  (kwiaty, liście, porosty, huba) oraz kwiat lipy leżały w ekwipunku bez
  użytku. Teraz:
  - **barwniki** z każdego kwiatu - nowe źródła żółtego, zielonego,
    niebieskiego, fioletowego i brązowego, a pomarańczowy i różowy także
    prosto z kwiatów,
  - **podpałka:** huba, porost iglasty, kora brzozowa i słoma rozpalają
    ognisko szybciej niż trawa (huba dwa razy),
  - **wianek z kwiatów** - nowa ozdoba na ścianę z czterech dowolnych
    kwiatów,
  - **oliwki** zamiast żywicy w pochodniach i lampach, **grudka ochry**
    zamiast gliny w żółtym tynku, każda szyszka do wieńca, słoma także
    z trawy wydmowej i trzciny.
- **Napary (nowość):** gliniany kubek + dwa zioła, podgrzane nad płonącym
  ogniskiem. Trzy rodzaje: **na sen** (lipa, lawenda - głębszy najbliższy
  sen), **leczniczy** (rumianek, babka, szałwia, nagietek - stłuczona
  noga goi się 3 razy szybciej), **wzmacniający** (pokrzywa, gorczyca -
  wolniej ubywa energii). Kubek wraca po wypiciu, działający napar widać
  w oknie statusu. Dzięki temu działają wreszcie „efekty jedzenia", które
  od 0.94.0 były pustym polem.
- **Kategorie z jedną zasadą.** Zakładek dalej jest dziewięć, ale: schody,
  półbloki, płoty, furtki, drzwi i klapy są w *Budulcu* (nie w *Drewnie*
  z pniami); skrzynie, stoły stolarskie, łóżka i pościel w *Meblach
  i ozdobach*; wszystkie plony roślin w *Narzędziach i surowcach* (były
  rozrzucone po dwóch zakładkach); *Owoce i nasiona* nazywają się
  *Jedzenie i nasiona*.
- **Rośliny bez podziału** na „zwykłe" i „z paczek": w komendach
  i opisach to po prostu kwiaty, zioła, porosty i huby, a `/rosliny
  <roślina>` pokazuje, do czego służy plon.
- **11 nowych osiągnięć** za mechaniki z ostatnich wersji: posiłek, trzy
  posiłki dziennie, pole, pieczenie, stłuczona noga, utonięcie (sekretne),
  pościelone łóżko, noc w łóżku, noc pod gołym niebem, pierwszy napar,
  wszystkie napary. Razem jest ich 66.
- Generator *Realistyczny* nie ma już dopisku „w budowie" (jest domyślny
  od dawna).
- **Test-strażnik** `tools/sprawdz_zastosowania.mjs`: nowy przedmiot bez
  zastosowania albo rzecz w złej kategorii zatrzymuje testy.
- Komenda do testów: `/energia efekt <calm | heal | vigor | brak>`.

## 0.98.0 - Noc i sen: łóżka, pościel, wyspanie

Pomysł Kamila — PR #137 (po 0.97.0). Trzecia część systemu z 0.94.0
([opis](docs/sen.md)):

- **Wyspanie:** ubywa, gdy gracz nie śpi (nocą szybciej). Senny gracz
  biega i kopie trochę wolniej, niewyspany - dużo wolniej i ciemnieją
  mu brzegi obrazu. Przy sercu pojawia się wtedy mały księżyc, a okno
  statusu ma wiersz *Sen*.
- **Sen nocą (19:00-5:00):** obraz gaśnie, a noc przeskakuje do 6:00.
  Ruch albo kliknięcie budzi wcześniej. Trzy sposoby, coraz lepsze:
  - **goła ziemia** (kucnięcie + PPM pustą ręką) - słabe wyspanie,
  - **posłanie** z pościeli położonej na ziemi - dobre,
  - **pościelone łóżko** - pełne, z premią za wygodę na następny dzień
    (szybsza praca, wolniej ubywa energii; lniana pościel daje więcej
    niż słomiana).
- **Łóżko z dwóch części:** drewniany **stelaż** (wezgłowie z płyciną,
  niższy szczyt w nogach - według wzoru od Kamila, w kolorze desek,
  20 rodzajów) i osobno **pościel** - materac z poduszką pojawia się
  w stelażu dopiero po kliknięciu PPM pościelą. Rozbite łóżko oddaje
  obie części osobno.
- **Potrójny warsztat:** trzy stoły stolarskie w rzędzie - na trzecim
  leży stelaż łóżka w prawdziwym rozmiarze (8 desek).
- **Nowe przedmioty i przepisy:** słoma (2 trawy), słomiana pościel
  (4 wiązki słomy), lniana pościel (4 wiązki lnu - len wreszcie się do
  czegoś przydaje).
- **Gra ze znajomymi:** noc przeskakuje, gdy śpią wszyscy; śpiącego
  widać, jak leży w łóżku.
- Kładąc się, gracz widzi świat z poduszki, zanim obraz zgaśnie.
- Komenda do testów: `/energia sen <0-100>`.
- W trybie kreatywnym wyspania nie ma, ale łóżko przesuwa noc do rana.

## 0.97.0 - Skutki zamiast śmierci: upadek, tonięcie, pieczenie

Pomysł Kamila — PR #136 (po 0.96.0). Druga część systemu z 0.94.0
([opis](docs/skutki.md)):

- **Upadek z wysokości:** od około 7 bloków tłucze nogę. Gracz utyka -
  chodzi wolniej i nie biega - od 45 sekund do 5 minut, zależnie od
  wysokości. Odpoczynek i pełny żołądek przyspieszają gojenie. Serce
  jest wtedy przechylone, a okno statusu pokazuje stan nogi.
- **Tonięcie:** pod wodą ubywa oddechu (25 sekund, bąbelki pod sercem).
  Gdy się skończy, obraz gaśnie, a gracz budzi się na brzegu kawałek
  dalej - wyczerpany, ale z całym ekwipunkiem.
- **Pieczenie nad ogniskiem:** trzymany PPM z jabłkiem, orzechami
  laskowymi, orzeszkami bukowymi albo żołędziem na płonącym ognisku
  piecze je w 4 sekundy. Pieczone to pierwszy porządny posiłek: jedna
  sztuka daje ok. 20 energii i zalicza posiłek.
- Cztery nowe przedmioty (pieczone jabłko, prażone orzechy, orzeszki
  i żołądź), dźwięki uderzenia i skwierczenia.
- Komendy do testów: `/energia noga <sekundy>`, `/energia utoniecie`.
- W trybie kreatywnym utykania i tonięcia nie ma.

## 0.96.0 - Porządki w kodzie

PR #135 (po 0.95.0). Dla gracza nic się nie zmienia - gra działa tak
samo. Zmiany są w układzie kodu, żeby łatwiej było dodawać kolejne
rzeczy (zwierzęta, noc, narzędzia):

- **Komendy** (dotąd jeden plik, 6426 linii) leżą w ośmiu plikach
  według tematu w `src/commands/` (niebo, gracz, świat, światło, teren,
  ustawienia, osiągnięcia, ogólne) plus wspólne czytanie argumentów
  (`commandHelpers.js`). `gameCommands.js` tylko składa listę.
- **Celowanie i kliknięcia** (kopanie, stawianie, zbiór, jedzenie,
  rozgrzebywanie, „weź blok") wyszły z `Game.js` (3207 → 2363 linie)
  do `src/game/GameInteraction.js`.
- **Czat i klawisze** wyszły z `main.js` (1959 → 1778 linii) do
  `src/app/ChatControl.js` i `src/app/keys.js`.
- **README** jest krótkim wstępem (1457 → 253 linie): uruchamianie,
  sterowanie, spis części gry z linkami, struktura projektu. Cały
  dotychczasowy opis gry jest bez skrótów w `docs/opis-gry.md`.
- Usunięte nieużywane importy i martwy kod (pięć miejsc), testy komend
  korzystają ze wspólnych atrap (`tools/fixtures/command-stubs.mjs`).

## 0.95.0 - Rozgrzebana ziemia i serce

Pomysły Kamila — PR #134 (po 0.94.0):

- **Owoce są do jedzenia.** PPM z owocem w ręce zjada go (jak klawisz F)
  i nie sadzi już krzaka gdziekolwiek.
- **Rozgrzebana ziemia** ([opis](docs/uprawa.md)): łopata + PPM na ziemi
  albo trawie robi prymitywne pole z bruzdami. Owoce, orzechy, szyszki,
  żołędzie, bazie i kwiat lipy sadzi się tylko na nim. Puste pole po
  jakimś czasie zarasta, wykopane daje zwykłą ziemię. Gotowe sadzonki
  stawia się jak dotąd.
- **Serce zamiast napisu:** pixel-artowe serce w lewym górnym rogu
  pokazuje samopoczucie kolorem (turkusowe, czerwone, żółte,
  pomarańczowe, szare i pęknięte). Przy zmianie migocze - na lepsze
  z błyskiem i iskierkami, na gorsze z drżeniem. Reaguje na zaliczony
  posiłek i burczenie w brzuchu, spokojnie bije.
- Okno statusu (klawisz C) ma to samo serce. Na telefonie serce stoi
  w rzędzie górnych przycisków i otwiera okno po stuknięciu.
- Nowy blok: rozgrzebana ziemia (numer 256).

## 0.94.0 - Energia i samopoczucie

Pomysł Kamila — PR #133 (po 0.93.0). Pierwsza część systemu „skutki
zamiast śmierci" ([opis](docs/energia.md)):

- **Energia** (tryb przygody): ubywa cały czas, szybciej przy biegu,
  pływaniu, kopaniu i skokach. Wraca tylko z jedzenia. Gracz zaczyna
  z zapasem.
- **Jedzenie:** klawisz **F** zjada to, co gracz trzyma - truskawki,
  jeżyny, borówki, jabłka, oliwki, orzechy laskowe, orzeszki bukowe,
  żołędzie, papryczki chili. PPM dalej je sadzi. Każde jedzenie ma swoją
  energię, sytość i miejsce na przyszłe efekty.
- **Kondycja:** ile energii się mieści. Trzy posiłki dziennie
  w odstępach - rośnie; za mało jedzenia - powoli spada. Objadanie się
  daje energię, ale nie kondycję.
- **Stany słowami**, bez pasków: świetnie (szybszy bieg i praca),
  dobrze, głodny (**burczy w brzuchu**), zmęczony (wolniejszy bieg
  i kopanie), wyczerpany (tylko chód, ciemnieją brzegi obrazu). Z głodu
  nie da się umrzeć ani zemdleć.
- **Okno statusu** (klawisz **C**, na telefonie przycisk z sercem
  i przycisk *Zjedz*): samopoczucie, energia, kondycja, posiłki.
  U góry ekranu mała etykieta ze stanem.
- W trybie kreatywnym i programisty energia jest wyłączona.
- Gra ze znajomymi: każdy ma własną energię, stan gościa zapisuje się
  u gospodarza.
- Komenda `/energia` (podgląd i ustawianie do testów), dwa nowe dźwięki
  (burczenie, jedzenie - syntetyczne, do podmiany).
- Na później: upadki, tonięcie, cechy rosnące od używania, pieczenie
  na ognisku.

## 0.93.0 - Podwójny warsztat tylko na drzwi i klapy

Prośba Kamila — PR #132 (po 0.92.0):

- **Podwójny warsztat** (dwa stoły stolarskie obok siebie) pokazuje już
  tylko drzwi i klapę, bez schodów, półbloków, płotów i furtek:
  - **drzwi** leżą w prawdziwym rozmiarze na dwóch blokach blatu,
  - **klapa** w prawdziwym rozmiarze zajmuje jeden blok, obok desek,
  - czwarty blok zostaje na **deski**,
  - drzwi i klapa są lekko przekręcone i uniesione z jednej strony,
    żeby nie zlewały się z blatem.
- **Deski na stół po jednej:** PPM deskami kładzie jedną deskę,
  z kucaniem cały stos z ręki (na każdym stole stolarskim).
- Gdy deski leżą na obu stołach naraz, każdy działa osobno jak zwykły
  stół.

## 0.92.0 - Gra ze znajomymi

Prośba Kamila — PR #131 (po 0.91.0):

- **Gra wieloosobowa przez internet**, na komputerze:
  - Gospodarz w pauzie wpisuje imię i klika **Otwórz dla znajomych**.
    Dostaje kod zaproszenia (np. `VOXEL-K7M2-9QXA`, przycisk **Kopiuj
    kod**).
  - Gość w menu głównym: **Gra ze znajomymi**, imię i kod.
  - W jednym świecie może grać do 8 osób. Nie trzeba kont ani własnego
    serwera.
- **Wspólne:**
  - bloki (z dźwiękiem i odłamkami), także drzwi, klapy i furtki,
  - skrzynie, deski na stołach stolarskich, ogniska,
  - tratwy (płynie ten, kto siedzi na tratwie), meteoryty, pora dnia
    i czat (`<Imię> tekst`).
  - Rośliny rosną u gracza, który jest najbliżej. Woda płynie u każdego
    sama, z tych samych bloków.
- **Inni gracze w świecie:** model ze skórką, imię nad głową, animacje
  ruchu, machnięcia i przedmiot w ręce.
- **Zapis u gospodarza:**
  - Świat i ekwipunek oraz miejsce każdego gościa
    (`worldInfo.guests`). Gość po powrocie ma swoje rzeczy.
  - W pauzie gospodarza świat żyje dalej.
- **Połączenie:**
  - WebRTC przez bibliotekę PeerJS 1.5.5 (`lib/peerjs/`, MIT) i jej
    publiczny serwer połączeń.
  - Własny serwer: `/ustaw serwer <adres>`. Imię: `/ustaw imie`.
  - Gospodarz nie wpuści gościa z inną wersją gry i pokaże powód.
- Na razie bez przycisków w aplikacji na telefon.
- Testy: `sprawdz_multiplayer.mjs` (78 sprawdzeń) i
  `sprawdz_multiplayer_webgl.mjs` (prawdziwa gra w dwóch kartach Chrome,
  także w CI). Opis: `docs/multiplayer.md`.

## 0.91.0 - Drzwi, klapy i podwójny warsztat

Prośba Kamila — PR #130 (po 0.90.0):

- **Podwójny warsztat:** dwa stoły stolarskie jeden za drugim (blaty
  2 × 2 bloki, 4 × 4 miejsca). Gdy na jednym leżą deski, na drugim
  (pustym) pojawiają się dodatkowe wyroby z tych desek: **drzwi** (6 desek
  → 3) i **klapa** (3 → 1). PPM w wyrób - partia, Shift - ile się da.
- **Drzwi z każdego z 20 rodzajów desek:**
  - Model i animacja z pliku Kamila (`drzwi.bbmodel`): płyta 16 × 32 × 2 px
    na zawiasie, otwieranie 90° z lekkim odbiciem do 95°.
  - Tekstura z desek danego drewna: rama, pionowe deski, płyciny, żelazna
    klamka.
  - Dwa bloki wysokości, zawias po lewej; drugie drzwi obok - zawias po
    prawej (dwuskrzydłowe, klamki na środku).
  - PPM otwiera i zamyka obie części; zamknięte zatrzymują, przez
    otwarte się przechodzi. Rozbicie jednej części zabiera całe drzwi.
- **Klapy** z każdego rodzaju desek: na ścianie zawias przy ścianie, na
  podłodze od strony gracza, u góry albo na dole bloku; PPM otwiera.
- Ikonki i model w dłoni pokazują drzwi i klapy.

## 0.90.0 - Stół stolarski: schody, półbloki, płoty i furtki

Prośba Kamila — PR #129 (po 0.89.0):

- **Stół stolarski:**
  - Z każdego z 20 rodzajów desek (2 deski nad 2 patykami), długi na dwa
    bloki.
  - Praca na blacie, w świecie: PPM deskami w lewą część kładzie deski
    na stół (do 64, jeden rodzaj naraz). Na prawej części pojawiają się
    małe modele wyrobów z tego drewna, a PPM w wyrób daje partię
    (Shift - ile się da).
  - Proporcje: schody 3 deski → 2, półblok 1 → 2, płot 3 → 2, furtka
    4 → 1.
  - Deski wraca się PPM pustą ręką. Stołu z deskami na blacie nie da się
    rozbić, a deski zapisują się ze światem.
- **Schody:** kierunek od gracza, do góry nogami po kliknięciu w spód
  albo górną połowę ściany.
- **Półbloki:** dolne i górne, dwa w jeden pełny blok (daje 2 półbloki).
- **Płoty i furtki:** płoty łączą się z płotami, blokami i furtkami.
  Przez płot (kolizja 1,5 bloku) nie da się przeskoczyć. Furtka otwiera
  się PPM od gracza, a przez otwartą się przechodzi.
- **Nowe kształty w silniku:**
  - Bloki z pudełek: rysowanie, kolizje gracza, celownik i obrys.
  - Na schody i półbloki **wchodzi się bez skakania** (stopień do pół
    bloku).
  - Ikonki i model w dłoni pokazują prawdziwy kształt.
- **Osiągnięcie** *Stolarz*.
- **Zakres numerów:** 10300-10859 (po 28 na drewno, `woodShapes.js`).
- **Testy:** `tools/sprawdz_stolarstwo.mjs` (373 sprawdzenia). Opis:
  `docs/stolarstwo.md`.

## 0.89.0 - Skrzynie z każdego rodzaju desek

Prośba Kamila — PR #128 (po 0.88.0):

- **20 skrzyń:** 4 deski jednego drzewa (siatka 2 × 2) dają skrzynię
  z tego drewna: dębową, świerkową, sosnową, bukową, lipową, brzozową,
  ciemną, jabłoniową, olchową, wierzbową, z akacji, z cypryśnika,
  wiśniową, klonową, z kosodrzewiny, oliwkową, eukaliptusową, sekwojową,
  miłorzębową i jakarandową.
- **Wspólne:** model, wieko, przegródki 4 × 3 × 2, zapis i zasady.
- **Tekstury:** deski i rama w kolorach danego drewna (tekstury 32 × 32
  z desek gatunku), ten sam żelazny zamek. Ikonki, model w świecie, okno
  skrzyni w ekwipunku i dźwięk otwierania pasują do drewna.
- **Dawna skrzynia to teraz „Skrzynia dębowa”** - te same numery bloków,
  więc stare światy i ich zawartość zostają.
- **Zmiana przepisu:** z mieszanych desek nie ma już skrzyni (wcześniej
  dowolne deski dawały dębową).
- **Atlas:** 7 nowych wierszy na dole (kafelki 2 × 2), dawne kafelki bez
  zmian.
- **Testy:** `tools/sprawdz_skrzynie.mjs` sprawdza teraz 240 rzeczy
  (numery, kierunki, przepisy i tekstury każdej skrzyni).

## 0.88.0 - Liście na wodzie

Prośba Kamila — PR #127 (po 0.87.0):

- **Liść, który spadnie na wodę, pływa:** zamiast tonąć na dno kładzie
  się płasko na tafli i kołysze z jej falami. Zostaje tak 10–18 s,
  a potem nasiąka i powoli znika pod wodą.
- **Z nurtem rzeki:** na rzece liść płynie z nurtem (ok. 85% jego
  prędkości, ten sam nurt co niesie gracza). Na stawie tylko powoli krąży
  i lekko płynie z wiatrem, a przy brzegu się zatrzymuje.
- **Przez wodospad:** liść z górnej rzeki spada z krawędzi razem z wodą,
  woda wypycha go spod kolumny i liść dalej pływa w sadzawce.
- **Test:** `tools/sprawdz_liscie_na_wodzie.mjs` (21 sprawdzeń: staw, fale,
  rzeka, brzeg, wodospad, czas, płytka woda) w `npm test`.

## 0.87.0 - Pikselowe wodospady

Koncept Kamila — PR #126 (po 0.86.0):

- **Wodospady jak animacja pikselowa:** bok spadającej wody nie jest już
  ciemną, prawie przezroczystą płachtą z przewijaną teksturą. U krawędzi
  płyną ciemne smugi z jasnymi kreskami, niżej coraz więcej białej piany
  z niebieskimi kreskami, a po kilku blokach spadku - prawie sama piana.
  Ostre minipiksele (16 na blok) przesuwają się w dół o cały piksel.
  Kolory pochodzą ze średniej tekstury wody (paczki tekstur też działają),
  światło i noc jak dotąd. Z daleka - spokojny średni kolor bez migotania.
- **Biała plama piany na tafli** pod każdym wodospadem: biel z kropkami
  odpływającymi od środka, z postrzępionym brzegiem; większa przy
  wyższym spadku. Kręgi, krople, mgiełka i wyspy piany niesione nurtem
  zostają. Bez nowych tekstur i rysowań.
- **Test:** `tools/sprawdz_wodospady_pikselowe_webgl.mjs` w CI (21 sprawdzeń
  z ekranu prawdziwej gry). Opis: `docs/wodospady-0.87.0.md`.

## 0.86.0 - Światło lasu, nowe żywe menu i większy ekwipunek

Cztery poprawki według zrzutów Kamila — PR #125.

- Światło nieba przechodzi przez korony z tłumieniem zależnym od liczby
  warstw liści. Powietrze między wysoką koroną a ziemią nie wygasza go
  dodatkowo. Las pozostaje zacieniony, ale jego wnętrze jest czytelniejsze;
  nieprzezroczyste dachy, jaskinie i noc zachowują ciemność.
- Rozproszone światło pod koroną dostaje delikatny kolor rzeczywistych
  tekstur liści. Zieleń, złoto miłorzębu i ciepły klon tworzą różny klimat.
  Filtr działa w naturalnym oświetleniu z włączonym przenikaniem liści,
  nie zmienia koloru lamp. Daleka roślinność używa oszczędnego przybliżenia
  tej samej zasady, bez powiększania jej buforów geometrii.
- Uproszczony teren pojawia się pod szczegółowym przed jego wygaszeniem.
  Ten zapas ogranicza białe prześwity widoczne wysoko nad koronami przy
  przejściu między poziomami szczegółów. Płynne upraszczanie pozostaje.
- Menu pokazuje naturalne lasy seedu 86: ciepłe klony i miłorzęby,
  zielony las oraz rzadszy brzeg z dwiema kaskadami. Przejazdy kamery
  omijają pnie i liście; w tle działają wiatr, spadające liście,
  animacja wody, piana i mokre skały.
- Ekwipunek ma domyślnie skalę 175%, osobny suwak 75–200% w ustawieniach
  wyglądu oraz automatyczne dopasowanie do ekranu. Powiększają się też
  przepisy, podgląd postaci i napisy. Skala HUD-u pozostaje osobna.
- Sprawdzenia obejmują edycję liści i dachów, granice chunków, noc,
  przejścia LOD, kamery menu, skrzynię oraz klikanie i przewijanie
  większego ekwipunku. Wyniki i kadry: `docs/pomiary/las-0.86.0/`,
  `docs/pomiary/menu-0.86.0/` i `docs/pomiary/ekwipunek-0.86.0/`.

## 0.85.0 - Miłorząb, jakaranda i bezpieczne przenoszenie ze skrzyni

Dwa drzewa z paczek Kamila oraz poprawki po przeglądzie 0.84.0 — PR #124.

- Miłorząb dwuklapowy ma 18–26 bloków wysokości i złotą koronę na
  nieregularnych piętrach gałęzi. Jakaranda mimozolistna ma 8–14 bloków,
  niskie rozwidlenie i szerokie fioletowe sklepienie. Skala około 1 m
  na blok odpowiada graczowi o wysokości 1,8 bloku i wymiarom z paczek.
- Katalog obejmuje 19 gatunków. Nowe drzewa mają sadzonki w trzech
  jakościach, liście i odmianę, okorowane drewno, deski oraz własny opał.
  Działają w lasach i galeriach `/drzewa`; miłorząb występuje w
  umiarkowanych lasach, jakaranda na ciepłych łąkach i w lasach.
  Dalekie sylwetki zachowują skalę i kolory. Spadające liście miłorzębu
  mają kształt wachlarza, jakaranda gubi drobne płatki i wąskie liście.
- Oryginalne tekstury obu paczek są zachowane w `drzewa.png`.
  Wspólny atlas GPU zyskał jeden wiersz (256×576, dodatkowe 16 KiB RGBA),
  bez przesuwania starych kafelków i naruszania odstępów przy ikonach.
- Shift + klik w skrzyni przy pełnym ekwipunku niczego nie usuwa.
  Przy częściowo wolnym ekwipunku pobierana jest wyłącznie liczba,
  która faktycznie się zmieściła; obie warstwy zachowują zawartość.
- Pochodnia w dłoni postaci ma stały chwyt, również po siekierze
  lub patyku. Jej pozycja w F5 i ekwipunku nie zależy od poprzedniego
  przedmiotu.
- Testy obejmują utratę przedmiotów, zmianę chwytu, zachowanie starych
  gatunków i tekstur, nowe wymiary, wzrost, wyroby, granice chunków
  i naturalne występowanie. Kadry oraz próby gry:
  `docs/pomiary/drzewa-0.85.0/`.

## 0.84.0 - Liście z minipikseli, grube przedmioty w dłoni

Prośba Kamila — PR #123 (po 0.83.0):

- **Spadające liście jak prawdziwe liście:** zamiast kwadratowych płatków
  z koron lecą małe obrazki 6 × 6 „minipikseli” w kształcie liścia
  gatunku - **igły i gałązki** z iglaków (świerk, sosna, cyprys błotny,
  kosodrzewina, sekwoja), **liście klonu** z wcięciami, **płatki wiśni**,
  wąskie liście oliwki, wierzby, akacji i eukaliptusa, okrągłe brzozy
  i lipy, owalne reszty drzew. Kolory jak dotąd z liści gatunku, ostre
  piksele, ten sam spokojny lot z wiatrem; wielkość jak dawne płatki.
  Wszystko w jednym rysowaniu (kształt na instancję).
- **Grube przedmioty w dłoni:** narzędzia, patyk, owoce, szyszki i inne
  przedmioty (z oczu i u postaci) mają grubość jednego piksela tekstury,
  a boki każdego widocznego piksela są w jego kolorze - jak w Minecrafcie,
  zamiast kartki grubości 0,1 mm.
- **Siekiera (i inne narzędzia) w dobrą stronę:** postać trzyma narzędzie
  za koniec trzonka, głowicą do przodu i w górę, ostrzem w dół (wcześniej
  trzymała je za środek, odwrócone). Barwniki i tratwa - za środek.
- **Postać w ekwipunku patrzy za myszką** (wcześniej odwracała głowę
  w przeciwną stronę).
- **Testy:** nowy `tools/sprawdz_modele_przedmiotow.mjs` (grubość, ścianki
  na brzegach pikseli, chwyt, kierunek siekiery), kształty liści
  w `tools/sprawdz_czasteczki_drzew.mjs`.

## 0.83.0 - Pięć nowych drzew i ich biomy leśne

Paczki drzew Kamila — PR #122 (po 0.82.2):

- **Pięć nowych gatunków** (razem 17): **klon cukrowy** w jesiennych
  kolorach (14–22 bloków), **kosodrzewina** - niska, pokładająca się
  (3–5), **oliwka** z sękatym pniem i płaską koroną (5–8), **eukaliptus
  tęczowy** z kolorowym pniem i parasolem liści (32–50) i **sekwoja
  olbrzymia** z grubym pniem 3 x 3 / 4 x 4 i schodkową podstawą
  (46–72 bloków). Wysokości i korony jak w `render_info.json` paczek.
- **Wyroby każdego:** pień, okorowany pień (siekiera), deski (też
  w skrzyni, tratwie i innych przepisach z dowolnych desek), liście
  i ich odmiana, sadzonka (z modelem 3D w trzech jakościach) i własny
  **opał do ogniska** z własnym drewnem. Do tego: **opadłe liście klonu**,
  **oliwki** (PPM na liściach z oliwkami, odrastają; posadzone dają
  sadzonkę), **szyszki sekwoi** (z igliwia z szyszkami) i **szyszki
  kosodrzewiny**.
- **Cząsteczki:** liście spadają z koron w swoich kolorach (jesienny
  klon), oliwki i szyszki sekwoi czasem spadają jak jabłka.
- **Pięć nowych biomów** terenu realistycznego (razem 16 lądowych):
  **klonowy las jesienny** (umiarkowanie), **las sekwojowy** (chłodno,
  bardzo wilgotno, nisko - sekwoje nad świerkami i sosnami), **las
  eukaliptusowy** (ciepło i wilgotno), **gaj oliwny** (ciepło i sucho,
  z akacjami, lawendą i szałwią) i **kosodrzewina** (pas tuż nad granicą
  lasu w górach). Własne rośliny, krzaki, ziemia i kolory na mapie;
  `/biom znajdz klonowy|sekwojowy|eukaliptusowy|gaj|kosodrzewina`.
  W próbce trzech światów: ok. 3% świata to lasy klonowe, po ok. 1%
  pozostałe nowe biomy.
- Olbrzymy nie wchodzą na siebie (sekwoja w co trzeciej kratce siatki
  drzew, eukaliptus w co drugiej); pod limitem wysokości świata sekwoja
  jest niższa, zamiast znikać. Dawne gatunki i lasy bez zmian (6000
  drzew wzorcowych z 0.79.0 identycznych); w starych zapisach nowe
  drzewa i biomy pojawiają się na nowo generowanym terenie.
- Testy: `tools/sprawdz_drzewa_083.mjs` (5238 sprawdzeń: numery, wyroby,
  oryginalne piksele paczek, kształty, biomy w świecie, czas chunków)
  i `tools/sprawdz_drzewa_083_webgl.mjs` w prawdziwej grze (11 widoków).

## 0.82.2 - Czytelniejsza skrzynia i opis komend pod kontrolą

Poprawki z przeglądu repozytorium — PR #121 (po 0.82.1):

- **Skrzynia w ekwipunku bliżej:** kamera w strefie rzemieślniczej
  patrzy z bliższa, więc dno z przegródkami zajmuje większą część okna,
  przedmioty są trochę większe (karta 0,175 zamiast 0,16 bloku), a liczby
  sztuk - większe (16 px) i z obrysem, czytelne na jasnym drewnie.
- **Drewniany ekwipunek:** liście i mech wystające z ramy nie zasłaniają
  już napisu „Ekwipunek” ani przycisku zamknięcia (odstęp pod paskiem;
  na małych ekranach, gdzie liście nie wystają, bez zmian).
- **Nowy test `tools/sprawdz_komendy_opis.mjs`** (w `npm test`):
  każda komenda i podkomenda, każda nazwa ustawienia z `/ustaw` i każda
  scena testowa muszą być opisane w `docs/komendy.md`
  i `docs/tryb-programisty.md`. Od razu znalazł brakujące opisy
  `/swiatlo paleta | widok | zrodlo | chmury | reset`
  i `daleki-teren-szczegoly` — dopisane.
- Zrzuty ekwipunku i skrzyni w dokumentacji i wiki - po zmianach.

## 0.82.1 - Przegląd dokumentacji po 0.73.0-0.82.0

Porządki po serii zmian (woda, ekwipunek, arkusze tekstur, skrzynia,
cząsteczki) — PR #120 (po 0.82.0). W samej grze nic się nie zmienia,
poprawione są opisy i zrzuty ekranu:

- `docs/komendy.md`: brakujące `/logi` (raport błędów, F8)
  i `/rzeka wodospad [tp]`, pełna lista scen w `/scena`, wszystkie
  nazwy ustawień w `/ustaw` (m.in. `spadajace-liscie`, `smugi-wiatru`,
  `model-lisci`, `modele-roslin`, `wiatr`, `szczegoly-terenu`,
  ustawienia światła).
- `docs/tryb-programisty.md`: sceny `wodospady` i `modele` w tabeli.
- `docs/numery-blokow.md`: zakresy 10000+ — ognisko, pochodnie,
  skrzynia, płynąca i spadająca woda (wcześniej „wolne”).
- README: ścieżki tekstur jako regiony arkuszy (ekwipunek, skórka,
  księżyc), opis `npm test` (90 sprawdzeń) i testów w prawdziwej grze,
  pliki wody i wodospadów, nowe foldery w strukturze projektu
  (`dev/`, `diagnostics/`, `menu/`), dodawanie przedmiotu przez
  `atlas.json` + `tools/atlasy.py sync`, skrzynia w strefie
  rzemieślniczej. `docs/niebo-i-swiatlo.md`: księżyc w `niebo.png`.
- Nowe zrzuty w układzie 0.77.0+: drewniany ekwipunek z księgą
  (`docs/ekwipunek-drewniany.png`, `docs/wiki/wytwarzanie.jpg`)
  i otwarta skrzynia (`docs/skrzynia.png`).
- Wiki odświeżone dla 0.82.1.

## 0.82.0 - Spadające liście, owoce i smugi wiatru

Cząsteczki drzew i wiatru według pomysłu Kamila — PR #119 (po 0.81.0,
PR #118).

- Z dolnych bloków koron powoli spadają płatki liści w kolorach gatunku.
  Kołyszą się na boki, płyną z wiatrem i chwilę leżą na ziemi.
- Z liści z owocami (jabłoń) czasem spada owoc w kolorach swojej ikonki
  i zostaje na trawie. To tylko obraz: owoce do zbioru zostają.
- Jeden łagodny wiatr dla świata (`AmbientWind.js`), kręcący się wokół
  wschodu, z porywami. Na otwartym powietrzu płyną z nim delikatne,
  półprzezroczyste smugi (nie w lesie, w jaskini ani pod wodą).
- **Ustawienia → Modele:** *Spadające liście i owoce*, *Smugi wiatru*
  (`/ustaw spadajace-liscie`, `/ustaw smugi-wiatru`). W trybie ziemniaka
  liści jest mniej, a smug nie ma.
- `CubeParticles`: płaskie płatki, kołysanie i niesienie przez wiatr.
- Test `tools/sprawdz_czasteczki_drzew.mjs`. [Opis](docs/czasteczki-drzew.md).
## 0.81.0 - Skrzynia

Skrzynia według pomysłu Kamila — PR #118. Ta sama zmiana co w PR #114:
#114 był ułożony na #113 i po jego scaleniu trafił do gałęzi
`feat/nowy-uklad-ekwipunku` zamiast do `main`, więc nie było go w grze.

- Nowy blok **Skrzynia** (4 deski → skrzynia), stawiany przodem do gracza.
- PPM na skrzyni otwiera ekwipunek. W strefie rzemieślniczej widać
  wnętrze skrzyni: wieko się otwiera (także w świecie), a przedmioty leżą
  w środku.
- 4 × 3 przegródki, każda z dwiema warstwami. Inny przedmiot kładzie się
  na wierzch tego, co leży na spodzie, a żeby wyjąć coś ze spodu, trzeba
  najpierw zdjąć wierzch. Podpowiedź mówi, co leży pod spodem. Działa
  Shift + klik w obie strony.
- Pełnej skrzyni nie da się rozbić, dopóki się jej nie opróżni (nic nie
  ginie). Zawartość zapisuje się ze światem.
- Tekstura w nowych arkuszach: obszar `chest` w `drzewa.png`
  (`tools/skrzynia_tekstura.py`, `tools/atlasy.py`).
- Testy: `tools/sprawdz_skrzynie.mjs`; test GUI sprawdza okno skrzyni.
  [Opis](docs/skrzynia.md).

## 0.80.0 - Wspólne arkusze tekstur i prostszy katalog drzew

Porządek w zasobach bez zmiany wyglądu świata — PR #117.

- 243 osobne PNG zastępuje dziewięć arkuszy w `assets/textures/`:
  drzewa, teren, rośliny, przedmioty, efekty, niebo, gracz, interfejs
  i podglądy. Kora, słoje, deski, liście, sadzonki i opał wszystkich
  gatunków są razem w `drzewa.png`.
- Usunięty osobny system paczek drzew. Wszystkie 12 gatunków opisuje
  teraz jeden katalog, z zachowaniem numerów bloków, modeli, wzrostu,
  owoców, receptur, naturalnej generacji i komend pokazów.
- Nazwy i UV tekstur, zapisane światy, własne paczki gracza oraz skórki
  pozostają zgodne. Pełne animacje pochodni zachowują półprzezroczystość;
  ikonka i płomień korzystają z tej samej pierwszej klatki.
- Narzędzie `tools/atlasy.py` wypisuje, wycina, podmienia i sprawdza
  regiony. Generatory, importery modeli, wiki i eksport paczek korzystają
  ze wspólnych arkuszy. Instrukcja: `docs/tekstury-atlasy.md`.
- Porównanie z 0.79.0 potwierdza identyczne 363 kafelki GPU i 6000
  wygenerowanych drzew. Próby gry na RTX 3050 i w Chrome zachowują
  tekstury modeli, animacje i ikony. W kontrolowanej scenie liczba
  żądań PNG spadła ze 142–143 do 7; atlas GPU nadal ma 256×560 pikseli.

## 0.79.0 - Akacja, cypryśnik i wiśnia w skali gracza

Trzy nowe drzewa z paczek Kamila — PR #116.

- Akacja parasolowata ma 8–12 bloków wysokości i szeroką koronę,
  cypryśnik błotny 24–36 bloków, masywną podstawę i korzenie kolankowe,
  a wiśnia japońska 6–10 bloków i rozłożyste różowe kwiaty. Skala około
  1 metra na blok pozwala odczuć rozmiar drzewa przy postaci 1,8 bloku.
- Zachowane oryginalne tekstury; własne sadzonki w trzech poziomach
  szczegółowości, liście i ich odmiany, pnie, okorowane drewno, deski
  oraz opał pasujący do ogniska.
- Naturalne występowanie odpowiednio na ciepłych suchych łąkach,
  mokradłach oraz umiarkowanych łąkach i w lasach liściastych.
  Nowe drzewa pojawiają się na nowo generowanym terenie.
- Katalog, lasy i galerie obsługują 12 gatunków. Nazwy do komend:
  `akacja`, `cyprysnik`, `wisnia`. Odstępy pokazów i wczytywanie chunków
  uwzględniają szerokie korony, a dalekie sylwetki zachowują rozmiar
  i kolor nowych gatunków. Dotychczasowe drzewa zachowują geometrię.
- Testy naturalnej generacji, wzrostu, granic chunków, zapisu i komend;
  próby w grze na RTX 3050 z porównaniem do postaci oraz kontrolą
  kosztu lasu 36 dużych drzew. Kadry i zakres pomiarów:
  `docs/pomiary/drzewa-0.79.0/`.

## 0.78.0 - Losowe lasy i przegląd wariantów drzew

Komendy do oglądania i porównywania drzew — PR #115.

- `/drzewa lista`: pełny katalog dziewięciu gatunków, także jabłoni,
  olchy i wierzby z paczek.
- `/drzewa las <gatunek> [liczba 1-36] [seed]`: losowy rozstaw, rozmiary
  i kształty jednego gatunku; ten sam seed odtwarza zestaw.
- `/drzewa warianty <gatunek> [seed]`: pięć rozmiarów proceduralnych
  lub wszystkie szablony paczki, z osobnymi rzędami stanów specjalnych
  (żywica sosny, kwitnienie lipy, owoce jabłoni i liście po zbiorze).
- `/drzewa porownanie [seed]`: wszystkie gatunki obok siebie;
  `/drzewa ostatnie` przypomina nazwy i współrzędne okazów.
- Pokazy powstają partiami na wolnej ziemi przed graczem. Galeria
  sprawdza miejsce na cały zestaw, a las omija przeszkody. Cofnięcie
  ostatniego pokazu (`/drzewa cofnij`, w bieżącej sesji) zachowuje
  późniejsze zmiany gracza, także po oddaleniu się i wczytaniu terenu.
- Naprawiona żywica na naturalnych sosnach: losowanie wcześniej
  nie zmieniało już postawionej kory. Kształty drzew pozostają takie same.
- Testy komend i cofania oraz cztery widoki w prawdziwej grze, sprawdzone
  również na RTX 3050 Laptop GPU. Dowody: `docs/pomiary/drzewa-0.78.0/`.

## 0.77.0 - Nowy układ ekwipunku

Układ okna ekwipunku według projektu Kamila — PR #113.

- Nad ramą mały pasek: tytuł albo wyszukiwanie, *Bloki* / *Ekwipunek*
  (kreatywny), *Przepisy*, kosz (kreatywny) i zamknięcie; krótka pomoc
  pod ramą.
- Ekwipunek: u góry postać gracza, obok trzy miejsca na przyszłe
  ubrania, plecaki i paski na narzędzia (na razie puste, z opisem)
  i strefa rzemieślnicza z wytwarzaniem - w tym oknie będzie później
  widać otwartą skrzynię. Pod spodem 4 rzędy po 9 (przedmioty i pasek)
  bez przerwy. Księga przepisów jak dotąd z lewej.
- Kreatywny: 9 łukowatych zakładek kategorii nad siatką (ponowne
  kliknięcie - wszystkie bloki), 5 przewijanych rzędów i pasek pod nimi;
  wyszukiwanie szuka we wszystkich kategoriach.
- Wszystkie wyglądy (drewniany, jasny, szare drewno, Lepidolit) - ten
  sam układ; tło i ramki zostają z motywu.
- Test GUI (`tools/sprawdz_motyw_gui_webgl.mjs`) sprawdza nowy układ.

## 0.76.0 - Tratwa na rzeki i wodospady

Przygotowanie kolejnego wydania po 0.75.0 — [PR #112](https://github.com/kamilstefaniak12321-pixel/voxel-game/pull/112).

- Dwie dowolne deski obok siebie dają tratwę: płaski pokład 2×1
  z istniejącą teksturą desek, także jako model w dłoni i ekwipunku.
- PPM stawia tratwę na wodzie i pozwala wsiąść. WASD / joystick steruje,
  Shift / ▼ wysiada, LPM / Kop zabiera pusty pokład. Nurt niesie tratwę;
  spadanie z wodospadów kończy się odzyskaniem wyporności na dolnej tafli.
- Kolizje obracanego pokładu, pasażera i bezpieczne wysiadanie, zapis
  pozycji i zajętej tratwy razem ze światem. Nieudane postawienie ani
  pełny ekwipunek przy zbieraniu nie zabierają przedmiotu.
- Maksymalnie 8 aktywnych tratw i 32 zapisane w świecie, wspólna
  geometria 20 trójkątów, ograniczone kroki fizyki i brak ładowania
  chunków przez pojazd. Testy wodospadów 1–32 bloki, 30/60/120 Hz,
  rzeczywistej rzeki, zapisu i integracji w WebGL2. [Opis](docs/tratwa.md).

## 0.75.0 - Wyporność, ciągły nurt i żywa woda

Przygotowanie kolejnego wydania po 0.74.0 — [PR #111](https://github.com/kamilstefaniak12321-pixel/voxel-game/pull/111).

- Gracz automatycznie utrzymuje się przy tafli z oczami nad wodą.
  Shift pozwala świadomie nurkować, Spacja unosi wyżej i nadal służy
  do wychodzenia na brzeg. Pionowa struga nie działa jak automatyczna winda.
- Naprawiona blokada na spadkach rzek: lokalny gradient nie odwraca
  proceduralnego nurtu. Kierunek i prędkość są spójne w naturalnym
  korycie, a baseny nad rzeką nie dziedziczą jej ruchu.
- Płaska, nieregularna piana niesiona nurtem i miękka mgiełka zastępują
  sześcienne odpowiedniki; krople rozbryzgu pozostają.
- Odsłonięte skały przy uderzeniu są ciemniejsze i delikatnie połyskują.
  Szum wodospadu zależy od spadku, przeszkód i zanurzenia słuchacza.
- Krótkie kręgi po ruchu i wejściu gracza do wody oraz po kroplach
  deszczu. Pierwszy prosty opad: `/pogoda deszcz [0-100]` i `/pogoda sucho`.
  Dachy zatrzymują krople przed taflą; pogoda dotyczy bieżącej sesji.
- Limity pracy, siatek, kropli i głosów, współdzielony budżet odkrywania
  kręgów oraz obsługa zmian i wyładowania chunków. Testy fizyki 30/60/120 Hz,
  naturalnej rzeki, pięciu efektów, ciemności, nagrań i zwalniania zasobów.
  [Opis, pomysły i pomiary](docs/woda-0.75.0.md).

## 0.74.0 - Kręgi na tafli pod wodospadami

Przygotowanie kolejnego wydania po 0.73.0 — PR #110.

- Płaskie, zapętlone kręgi rozchodzą się od uderzenia wodospadu po
  połączonej tafli wody. Zasięg i wyrazistość rosną z liczbą spadku
  1–16, a siła słabnie z odległością. Animacja przechodzi przez granice
  bloków i chunków, omija ląd, wyspy i przykryte powierzchnie.
- Kręgi dopasowują się do pochyłych strumieni, zwykłych fal, światła
  i cieni. Niski detal ogranicza liczbę aktywnych miejsc uderzenia.
- Jedno dodatkowe rysowanie; wspólna tekstura profilu 128 × 1 pikseli.
  Wyszukiwanie tafli działa porcjami, a spokojna animacja nie skanuje
  bloków ani nie przebudowuje geometrii.
- Poprawione wodospady 0.73: brak dodatkowej warstwy wody nad sadzawką,
  brak ciągłego wzajemnego budzenia ustabilizowanych strumieni i poprawne
  efekty na granicy wczytanego terenu. Zachowana zgodność zapisów.
- Testy obejmują rzeczywiste wodospady 3, 8 i 16 bloków, połączone
  powierzchnie, usuwanie dopływu, wyładowanie chunków, cienie,
  zapętlenie obrazu i koszt CPU. [Opis i dalsze efekty](docs/fale-wodospadow-0.74.0.md).

## 0.73.0 - Wodospady

Licznik spadku wody, rozbryzg i rzeki piętrami — PR #109.

- Spadająca woda liczy, ile bloków już spada (1-16): każdy blok bierze
  liczbę z bloku nad sobą i dodaje 1. Stare zapisy bez zmian (pierwszy
  blok spadku ma dawny numer), nowe stany to ID 10108-10122.
- Im dłużej woda spada, tym szybciej płynie jej tekstura, w dłuższych,
  bielszych smugach piany - płynnie, bez szwów między blokami.
- Pod wodospadem krople, piana niesiona nurtem (przy wyższym spadku
  więcej i dalej w dół rzeki) i mgiełka od 6 bloków
  (`WaterfallEffects.js`; tryb ziemniaka - mniej).
- Rzeki w terenie realistycznym schodzą piętrami: gdzie poziom wody
  spada o 5 bloków i więcej, rzeka płynie płasko do krawędzi, spada
  wodospadem do sadzawki (szerszej i głębszej niż koryto) i płynie
  dalej niżej. Brzeg przy krawędzi trzyma wodę w korycie.
- `/rzeka wodospad [tp]`, scena `/scena wodospady` (3, 8 i 16 bloków),
  test `tools/sprawdz_wodospady.mjs`. [Opis](docs/wodospady-0.73.0.md).
- W nowych chunkach rzek na stromych zboczach teren może wyglądać
  inaczej niż wcześniej (budowle zostają).

## 0.72.0 - Rozlewanie wody i pochyła powierzchnia

Przygotowanie wydania w PR #108 do `main`; publikacja Windows/Android po scaleniu.

- Źródła zalewają otwarte komórki: najpierw w dół, potem do siedmiu
  poziomów w bok. Odcięty strumień stopniowo zanika. Dwa źródła poziomo
  odnawiają źródło między nimi przy podparciu blokiem lub źródłem od dołu.
- Sąsiednie poziomy tworzą pochyłą taflę ze wspólnymi narożnikami także
  między chunkami. Zachowane fale, tekstura nurtu rzek i rośliny wodne.
- Pływanie, zanurzenie, dźwięki i wskazywanie wody uwzględniają jej
  rzeczywistą wysokość. Sadzenie roślin wodnych wymaga źródła.
- Symulacja pracuje tylko na wczytanym terenie, z limitem czasu oraz
  liczby zmian; po ustabilizowaniu nie przegląda rzek i jezior co klatkę.
  Mokre kolumny mają mały indeks do wznowienia przepływu po wczytaniu.
- Aktualizacje wody współdzielą budżet streamingu, nie przeliczają
  niezmienionego światła i łączą przebudowy siatek. Stare źródła i format
  zapisu pozostają zgodne; nowe poziomy zapisują się jako ID 16-bitowe.
- Testy obejmują granice chunków, źródła, wodospady, cofanie strumienia,
  zapis i restart, pochyłe siatki oraz pomiar intensywnego zalewania.
  [Zasady i sprawdzanie](docs/woda-0.72.0.md).

## 0.71.0 - Mniejsza pamięć zapisów i tańsze doczytywanie

Przygotowanie wydania w PR #107 do `main`; publikacja Windows/Android po scaleniu.

- Zapisane zmiany świata zajmują w RAM bezstratnie spakowane migawki.
  Pełne tablice bloków są odtwarzane na żądanie; ich cache ma limit
  8 MiB i 128 wpisów. Istniejące zapisy zachowują format i zawartość.
- Daleki teren korzysta z indeksu zmienionych obszarów i dokładnych
  podsumowań powierzchni, bez skanowania i rozpakowywania całego zapisu.
- Pokrycie dalekiego terenu jest współdzielone między przebudowami
  bliskich chunków. Identyczna maska nie wywołuje ponownego przesłania
  tekstury ani dodatkowego odświeżania dalekich cieni.
- Odwiedzanie niezmienionych budowli nie pakuje ich ponownie przy
  oddalaniu, a autozapis nie dekoduje niepotrzebnych starych migawek.
- Testy obejmują błędy zapisu, starsze ID, cache, wyniki workera,
  identyczne powierzchnie i maski oraz porównanie A/B w Chromium.
  [Wyniki i ograniczenia](docs/pomiary/pamiec-streaming-0.71.0/WYNIKI.md).

## 0.70.0 - Autorskie tekstury drewna i kamienne narzędzia

Nowy atlas Kamila i warianty materiałów — PR #106, bezpośrednio do `main`.

- Deski sześciu gatunków i ciemne deski, słoje pni, narzędzia oraz patyk
  korzystają z nowych autorskich tekstur. Schemat desek jest wzorcem
  dla generatora kolejnych gatunków.
- Trzy nakładki kory tworzą przejście z dolnego brązowego do górnego
  pomarańczowego pnia sosny, bez dodawania bloków i dodatkowych ścian.
- Mech dywanowy miesza trzy stabilne warianty zależne od pozycji.
- Siekiery, kilofy i łopaty mają wyglądy odpowiadające użytej skale:
  kamieniowi, granitowi, wapieniowi, piaskowcowi, łupkowi i bazaltowi.
  Trzonki i zasady działania pozostają wspólne. Wszystkie siekiery
  pozostają po przygotowaniu opału.
- Szablon paczki tekstur zawiera nowe wzory i złożone warianty.

## 0.69.0 - Stopniowa szczegółowość dalekiego świata

Kolejny etap optymalizacji — PR #105, przywracający na `main` sprawdzone
zmiany z PR #103. Oparty na wydanej wersji 0.68.0 z PR #102.

- Bliskie liście i rośliny zachowują wybraną jakość, a dalej przechodzą
  przez prostsze modele. Powrót gracza przywraca pełną szczegółowość.
- Pełne bloki są wczytywane w ograniczonej strefie. Dalszy widok zachowuje
  ukształtowanie terenu, uproszczone drzewa i przybliżoną roślinność.
- Strefy nakładają się, a gotowe modele przejmują obraz stopniowo.
- Promienie światła ponownie wykorzystują głębię głównego obrazu.
  Stałe parametry cieni są obliczane przy aktualizacji mapy.

## 0.68.0 - Sprawniejsze wczytywanie terenu i roślin

Optymalizacja dużego zasięgu widzenia i zmiany jakości modeli roślin — PR #102.

- Gotowy teren jest odbierany z wątku generatora także podczas dużej
  przebudowy modeli. Kolejka nie jest ponownie sortowana w każdej klatce.
- Budowa geometrii jest rozłożona na krótkie porcje. Poprzedni model
  pozostaje widoczny do ukończenia nowego; zmiana bloku, światła lub
  ustawień unieważnia nieaktualne zadanie.
- Szczegółowe rośliny mają osobne bufory, przygotowywane przed zbliżeniem
  gracza i zwalniane po oddaleniu. Zmiana ich jakości przebudowuje tylko
  pobliskie rośliny, zachowując geometrię ziemi.
- Niewidoczne rośliny i puste grupy materiałów nie wysyłają pustych
  poleceń rysowania. Widoczny zasięg roślin, modele i oświetlenie zostają.
- Daleki teren czeka na gotowość bliskiej siatki, zapobiegając dziurom
  podczas szybszego odbioru danych. Logi pokazują osobno kolejkę roślin.

## 0.67.0 - Logi błędów i wydajności

Lokalna diagnostyka przebiegu gry — PR #101.

- **Pauza → Diagnostyka i logi** oraz **Ustawienia → Gra** pokazują błędy,
  ostatnie spadki FPS i najdroższe zmierzone etapy pracy. **F8** lub
  `/logi problem` zaznacza moment problemu; `/logi` otwiera panel.
- Błędy zawierają czas, stos wywołań i kontekst: wersję gry, ustawienia,
  GPU, seed i pozycję w świecie. Zapis obejmuje także błędy startu,
  utratę WebGL i awarię procesu w aplikacji Windows.
- Podsumowania wydajności rozdzielają pracę CPU, wysyłanie poleceń
  renderowania i niezależnie próbkowany czas GPU. Wolne klatki zachowują
  koszt budowania terenu, siatek, światła, cieni, roślin i interfejsu.
  Raport wskazuje dowody oraz podejrzenia; nie zgaduje niezmierzonej przyczyny.
- Logi na komputerze mają ograniczony rozmiar i zachowują poprzednią
  sesję po awarii. Panel eksportuje JSON z czytelnym podsumowaniem lub TXT;
  w przeglądarce dostępne są pobranie i kopiowanie raportu.
- Dane pozostają na urządzeniu. Raport nie zawiera zawartości świata,
  czatu ani ekwipunku. **Logi wydajności** można wyłączyć niezależnie
  od rejestrowania błędów. Pauza, ukryte okno i wybrany limit FPS są
  uwzględniane w ocenie płynności.
- Poprawiono przypisanie czasu pracy CPU do właściwego odstępu między
  klatkami także w dotychczasowym monitorze `/wydajnosc`.

## 0.66.0 - Liście z 8 części

Bardziej realistyczne liście według konceptu Kamila — PR #100.

- **Ustawienia → Modele → Model liści**: *Z 8 części* (domyślne na
  komputerze) albo *Bloki* (domyślne na telefonie; *potato* - zawsze
  bloki). Z czatu: `/ustaw model-lisci czesci | bloki`.
- Blok liści składa się z ośmiu sześcianów 8 × 8 × 8 pikseli ułożonych
  jak w modelu z Blockbencha (`assets/models/leaves/`, importer
  `tools/import_liscie.mjs`) - korony mają nierówny, „pierzasty” brzeg.
  Każdy gatunek drzewa zostaje przy swojej teksturze i barwach biomu.
- Każda część kołysze się osobno, lekko i z własną fazą (shader liści);
  wyłącza je *Kołysanie na wietrze*.
- Ściany zakryte inną częścią, przy pełnym sąsiedzie i w głębi korony nie
  są rysowane; światło narożników jak przy zwykłych liściach. Korona ma
  ok. 5 razy więcej ścian niż z blokami.
- Test `tools/sprawdz_liscie_czesci.mjs` (w `npm test`).

## 0.65.0 - Trzy wersje wszystkich roślin

Modele proste, półrealistyczne i szczegółowe dla reszty roślin — PR #99.

- **Ustawienia → Modele → Modele roślin** zmienia teraz wygląd wszystkich
  roślin: trawy, paproci, koniczyny, pokrzywy, babki, trzciny, wrzosu,
  krokusa i trawy wydmowej, 9 sadzonek drzew, 5 krzaków owocowych (we
  wszystkich etapach, z owocami), turzycy, pałki i krwawnicy oraz 13 roślin
  z paczek — razem 45 gatunków i 89 etapów.
- Nowe modele szczegółowe (z pikseli) dla roślin, które miały tylko
  obrazek; nowe obrazki 16 × 16 dla roślin, które miały tylko model.
  Każda roślina dostała arkusz części do modelu z płaskich kart.
- Model z kart umie teraz kępkę źdźbeł (trawy, trzcina), kopułkę liści
  z owocami (krzaki, wrzos, sadzonki, indygowiec) i zwisające dzwonki.
- Trawa w modelach dalej zmienia kolor z klimatem, a pałka w wodzie
  zostaje w wodzie. Eksperyment *Trawa kępiasta* ma pierwszeństwo.
- Rośliny leżące jedną warstwą (lilia wodna, rzęsa, wywłócznik, porosty,
  huby, barwinek) wyglądają tak samo w każdej wersji.
- Scena *Modele roślin* pokazuje wszystkie rośliny i etapy w siatce.
  Obrazki proste z modeli rysuje `tools/modele_roslin_proste.mjs`.

Wersja przygotowana do wydania na Windows i Android po scaleniu PR.

## 0.64.0 - Modele roślin do wyboru

Trzy wersje wyglądu roślin i przełączniki ruchu — PR #98.

- Nowa zakładka **Ustawienia → Modele**: wygląd roślin wybierany na trzech
  obrazkach — *Proste* (obrazek 16 × 16 na skrzyżowanych płaszczyznach),
  *Półrealistyczne* (liście, płatki i kwiaty z małych płaskich kart pod
  różnymi kątami — domyślne) i *Szczegółowe* (model z pikseli).
- Każda wersja ma własną teksturę w siatce 16 × 16 z namalowanym
  cieniowaniem. Na początek pełny komplet mają **mak, chaber, mniszek,
  rumianek i lawenda** (szczegółowe modele maku, chabra, mniszka
  i rumianku są nowe, lawenda dostała prosty obrazek i model z kart).
  Pozostałe rośliny wyglądają jak dotąd.
- **Kołysanie na wietrze** i **animacje roślin** (stawianie, wzrost, zbiór,
  zniszczenie) można osobno wyłączyć; liście na wodzie dalej falują.
- Zmiana działa od razu, bez ponownego uruchomienia — chunki przebudowują
  się stopniowo. Bloki, zapisy światów, ikonki i przedmioty bez zmian.
- Scena testowa *Modele roślin* (tryb programisty, `/scena modele`) i
  komendy `/ustaw modele-roslin`, `/ustaw wiatr`, `/ustaw animacje-roslin`.
- Nowy test `tools/sprawdz_modele_roslin.mjs`; tekstury rysuje
  `tools/modele_roslin.py`, opis: `docs/modele-roslin.md`.

Wersja przygotowana do wydania na Windows i Android po scaleniu PR.

## 0.63.0 - Atmosfera bliskiego i dalekiego świata

Kolejny pakiet planu światła: perspektywa atmosferyczna E08 — PR #97.

- Mgła uwzględnia wysokość obu końców widoku, odległość, porę doby i
  zachmurzenie. Bliskie powierzchnie zachowują kontrast, a daleki teren
  przechodzi ku barwie tego samego nieba, które widać nad nim.
- Zamknięte wnętrza nie dostają zewnętrznej poświaty mgły. Widok na
  otwartą przestrzeń przez okno nie ciemnieje od samej pozycji kamery.
- Bloki, rośliny, modele i daleki teren korzystają ze wspólnych zasad;
  pod wodą pozostaje osobna mgła wodna. Żywe menu używa tego samego stanu.
- **Obraz → Zaawansowane → Atmosfera** pozwala porównać nowy wygląd
  z poprzednią mgłą 0.62.0 przy zachowaniu palety i materiałów.
- Aktualizacja nie dodaje przebiegów renderowania ani nowych map cieni.
  Zmiana atmosfery nie wymaga przebudowy chunków.

Wersja przygotowana do wydania na Windows i Android po scaleniu PR.

## 0.62.0 - Gęsta trawa według autorskiego modelu

Nowy wygląd eksperymentalnej trawy — PR #96.

- **Ustawienia → Eksperymenty → Trawa kępiasta** korzysta z modelu
  Kamila: osiem krzyżujących się warstw i oryginalna tekstura 16 × 16.
- Niska i wysoka trawa zachowują różne wysokości, losowy obrót i
  przesunięcie. Delikatny wiatr porusza górą kępek, pozostawiając korzenie
  przy ziemi; cienie korzystają z tego samego ruchu i prześwitów.
- Dalsze kępki używają czterech, a potem dwóch warstw tej samej tekstury.
  Wspólna geometria chunków nie wymaga osobnego rysowania każdej kępki.
- Opcja pozostaje domyślnie wyłączona. Podmiana nie zmienia terenu,
  roślinnych bloków ani zapisów świata; wyłączenie przywraca zwykłą trawę.

Wersja przygotowana do wydania na Windows i Android po scaleniu PR.

## 0.61.0 - Animowane pochodnie i barwniki

Pochodnia Reactive Torch i roślinne pigmenty — PR #95.

- Podstawowa pochodnia przeniesiona z Reactive Torch: oryginalne tekstury
  20 klatek, płynne przejścia i dwusekundowa pętla, także w dłoni.
- 16 barwników z kwiatów, owoców, zielonych roślin i mieszania pigmentów.
  Barwnikiem można kliknąć postawioną pochodnię albo zabarwić ją w siatce
  wytwarzania; końcówki płomienia, iskry i światło zmieniają kolor.
- Patyk i żywica dają 4 pochodnie. Można je postawić na podłożu lub
  czterech ścianach; kolor i mocowanie pozostają w zapisie świata.
- Małe iskry i dym, osobna animacja GPU oraz indeks pochodni w chunkach:
  klatki płomienia nie przebudowują terenu ani oświetlenia.

Wersja przygotowana do wydania na Windows i Android po scaleniu PR.
[Przepisy i opis działania](docs/pochodnie.md).

## 0.60.0 - Płynniejsza eksploracja i roślinność

Aktualizacja wydajności przy zachowaniu wyglądu świata — PR #94.

- Generowanie realistycznego terenu, rzek i nurtu podczas eksploracji działa
  w tle. Szybkie przeniesienie gracza czeka na prawdziwy teren, zachowując
  działanie obrazu, patrzenia i zapisu.
- Szybsza przebudowa rozbudowanych roślin dzięki wspólnym wzorcom geometrii
  i stopniowemu przygotowaniu nowych modeli. Zachowane kształty, tekstury,
  światło, wiatr oraz animacje wzrostu i zbioru.
- Ograniczone pamięci podręczne modeli i generatorów terenu w workerach.
  Rozpoznawanie biomu korzysta z gotowych danych chunka.
- Partie cieni współdzielą gotową obwiednię geometrii zamiast wielokrotnie
  przeliczać wszystkie wierzchołki gęstej roślinności.
- Pakowanie i transakcje dużych autozapisów wykonują się w tle; zamykanie
  gry nadal uruchamia natychmiastowy, atomowy zapis ostatnich zmian.
- Odczyt zapisanego świata nie tworzy dodatkowej tablicy wszystkich
  rekordów. Zmienione chunki nadal pozostają w pamięci, aby komendy,
  odradzanie i daleki widok zachowały zgodność z zapisami.

Opis i ograniczenia: `docs/aktualizacja-wydajnosci.md`.
Porównanie 0.59.0 i 0.60.0 na RTX 3050: `docs/pomiary/wydajnosc-0.60.0/`.
Wydanie Windows/Android przygotowywane do publikacji po scaleniu PR.
Dalszy etap atmosfery i oświetlenia pozostaje osobną aktualizacją.

## 0.59.0 - Motyw Szare drewno

Nowy motyw GUI na podstawie koncepcji szarych desek — PR #93.

- Nowy motyw w **Ustawienia → Wygląd → Motyw: Szare drewno**: poszarzałe
  deski, drobne sęki i gwoździe, ciemne wnęki oraz jasne zaznaczenie.
- Wspólny wygląd menu, ekwipunku, księgi przepisów, podpowiedzi i paska
  przedmiotów. Po powrocie do wcześniejszego motywu wraca wybrany wcześniej
  wygląd ekwipunku (drewniany albo jasny).
- Małe, powtarzalne tekstury GUI; zachowany układ kontrolek i obsługa
  przedmiotów oraz dopasowanie do małych ekranów.

Wydanie Windows/Android przygotowane do publikacji po scaleniu PR.

## 0.58.0 - Odbicia otoczenia i światło materiałów

Drugi pakiet planu światła: E05, E06 i dostrojenie materiałów E07 — PR #92.

- Jedno lokalne odbicie światła od kolorów materiałów i biomu. Piasek, ziemia, śnieg czy drewno delikatnie wpływają na otoczenie, a odbite światło nie zasila kolejnych odbić.
- Osobna energia słońca, księżyca i nieba; ściany blokują transport, a zmiany bloków oraz wczytanie świata odtwarzają aktualne odbicia.
- Liście przeświecają pod światło zależnie od cienkości, dostępności źródła i położenia w krzewie. Gałęzie, kora, drewno i kamień pozostają matowe; owoce mają niewielki, szeroki refleks.
- **Obraz → Zaawansowane** udostępnia profil światła materiałów, odbicia otoczenia i przeświecanie liści. Profil podstawowy oraz tryb ziemniaka wyłączają nowe dodatki. Telefon domyślnie korzysta z profilu podstawowego.
- Wspólne zasady dla rozgrywki, menu i modeli przedmiotów; bez dodatkowych grup rysowania ani map cieni. Obliczenia odbić są porcjowane, a daleki teren zachowuje światło podstawy 0.57.0.
- Scena `/scena materialy`, podglądy transmisji i refleksów oraz testy prawdziwych pikseli WebGL, szczelności pomieszczeń i zapisu po edycji.

Opis i pomiary: `docs/odbicia-i-materialy.md`, `docs/pomiary/materialy-0.58.0/`.
To przybliżenie jednego odbicia w pobliżu gracza, bez odbijania światła lamp i ogniska. Rozbudowana atmosfera E08 pozostaje osobnym etapem.
Wydanie Windows/Android przygotowywane do publikacji po scaleniu PR; odbiór sprzętowy dotyczy PC, bez fizycznego telefonu.

## 0.57.0 - Podstawa naturalnego oświetlenia

Pierwszy pakiet planu światła: E00–E04 i podstawowe presety E07 — PR #91.

- Wspólne liniowe składanie światła słońca, księżyca, nieba, lamp i emisji. Świat ma jeden końcowy etap tonowania i konwersji koloru, z zachowanym wygładzaniem krawędzi; interfejs i ikony pozostają poza nim.
- Sześć profili: południe, złota godzina, zachód, zachmurzenie, błękitna godzina i noc. Kolory i moce przechodzą płynnie, a ciepłe źródła lokalne zachowują własną barwę. Profil chmur służy na razie próbom oświetlenia, bez nowego systemu pogody.
- Dostęp do światła nieba, bezpośrednie cienie i AO są rozdzielone. Popiół oraz podpałka ogniska uwzględniają osłonięcie; emisja żaru i płomienia nie zależy od AO.
- Bliskie cienie traw i krzewów podążają za wiatrem dzięki osobnej, budżetowanej mapie. Duży teren i korony drzew nadal korzystają z dalekich kaskad cieni.
- **Obraz → Zaawansowane → Paleta światła** pozwala wrócić do wyglądu 0.56.1. Tryb programisty ma scenę `/scena paleta`, podglądy składników i szarości oraz przełączniki źródeł.
- Testy obejmują prawdziwe shadery WebGL, brak nieba w zamkniętej komorze, niezależność emisji, zgodność wiatru z cieniem i zapis/wczytanie po edycji dachu oraz usunięciu lampy.

Opis, sposób porównania i pomiary: `docs/podstawa-oswietlenia.md`, `docs/pomiary/swiatlo-0.57.0/`.
Odbicia otoczenia, transmisja liści i rozbudowana atmosfera pozostają kolejnymi etapami po ocenie podstawy.
Wydanie Windows/Android przygotowywane do publikacji po scaleniu PR; fizycznego telefonu nie używano w tym odbiorze.

## 0.56.1 - Szczegółowe menu i zasięg do 800 bloków

Poprawki scenerii menu i większy zakres ustawień obrazu — PR #90.

- **Zasięg widzenia** można zwiększyć do 800 bloków. Suwak, komenda i zapis ustawień obsługują nowy limit; dotychczasowe wartości domyślne pozostają bez zmian.
- Menu przygotowuje stały obszar dla wszystkich czterech kamer przed odsłonięciem krajobrazu. Przejścia między zakładkami nie dogrywają kolejnych pasów terenu, a przyciski działają również podczas ładowania.
- Pełny teren menu sięga 256 bloków na komputerze i 128 na telefonie, z zapasem na przejazdy. Odległe tekstury pełnych bloków zachowują szczegóły; dalszy horyzont ma drobniejszą geometrię: co 1 blok do 512, co 2 do 800 i co 4 do 1024.
- Dokładniejsze odrzucanie fragmentów poza kadrem ogranicza koszt rysowania. Tryb ziemniaka nadal korzysta z tańszej scenerii.
- Pełne testy gry, 199 sprawdzeń menu i regresje prawdziwych shaderów WebGL2. Próba na RTX 3050 Laptop GPU: 59–60 FPS w czterech kadrach menu po przygotowaniu; nie jest to pomiar rozgrywki przy zasięgu 800.

Opis i pomiary: `docs/zywe-menu.md`, `docs/pomiary/szczegoly-menu-0.56.1/`.
Wydanie Windows/Android przygotowane do publikacji po scaleniu PR.

## 0.56.0 - Żywe menu główne

Prawdziwy krajobraz gry i płynne przejazdy między zakładkami — PR #89.

- Menu pokazuje dolinę z lasem, rzeką i górami, korzystając z aktualnego generatora, modeli roślin, animowanej wody, oświetlenia i cieni gry.
- **Graj** przenosi kamerę nad rzekę, **Ustawienia** do lasku, a **Osiągnięcia** w stronę gór. Powrót przywraca główny kadr; szybka zmiana zakładki płynnie przekierowuje kamerę.
- Jasny panel po lewej pozostawia krajobraz widoczny. Przyciski działają również podczas przygotowywania sceny i w razie jej błędu.
- W **Ustawienia → Wygląd** pojawia się **Ruch menu: System / Płynny / Wył.**. Domyślnie respektowane jest systemowe ograniczenie animacji.
- Osobna scena nie zapisuje świata gracza, zwalnia zasoby przed rozpoczęciem rozgrywki i zatrzymuje renderowanie po ukryciu okna. Menu ma limit 60 FPS oraz ograniczony koszt dalszego terenu.
- Sceneria jest wydzielona do przyszłych większych aktualizacji; biomy, pogoda i pory roku mogą pokazywać wtedy aktualne możliwości gry.
- Pełne testy gry, 138 sprawdzeń kamery i cyklu życia oraz próba 1292 zmian zakładek bez kolizji. Weryfikacja w aplikacji na RTX 3050 Laptop GPU: około 60 FPS w menu.

Opis i pomiary: `docs/zywe-menu.md`, `docs/pomiary/zywe-menu-0.56.0/`.
Wydanie Windows/Android przygotowane do publikacji po scaleniu PR.

## 0.55.0 - Porządek w ustawieniach i tryb programisty

Przejrzystsze ustawienia, zakładka eksperymentów i nowy tryb do testów — PR #88.

- **Ustawienia**: sześć zakładek - *Obraz, Dźwięk, Gracz, Wygląd, Gra, Eksperymenty* (Sterowanie połączone z Graczem, Tekstury i motyw - w Wyglądzie, dawne „Inne” to Gra).
- **Jakość grafiki** (*Niska / Średnia / Wysoka / Najwyższa*) - jedno kliknięcie ustawia cienie słońca, cienie w kątach, promienie, liście i tryb ziemniaka; ręczna zmiana któregoś z nich = *Własna*. Na wierzchu zakładki Obraz zostało 6 pozycji, reszta pod zwiniętym *Zaawansowane*. Komenda: `/ustaw jakosc wysoka`.
- Z menu znikają *Wczytywanie (ms/klatkę)* i *Debug (F3)* - zostają w `/ustaw` i pod klawiszem F3. Krótsze napisy, które nie mieściły się na przyciskach.
- **Eksperymenty** - nowa zakładka na funkcje, których nie jesteśmy pewni, każda z opisem: trawa kępiasta, światło odbite i model światła (*atmosferyczne* - domyślne, albo *klasyczne*). Trawa kępiasta działa teraz dla wszystkich światów naraz - zniknęły przełącznik przy tworzeniu świata i *Dodatki świata* w pauzie.
- **Tryb programisty** - trzeci tryb gry: jak kreatywny, plus **sceny testowe** w pauzie i `/scena` (światło i materiały, kolorowe lampy, słońce przez okno, budulec i światło odbite, woda, rośliny, krzaki, drzewa, warstwy skał), pora dnia jednym kliknięciem i zatrzymanie czasu. Nowy teren **Plac testowy**, na którym każda scena staje zawsze w tym samym miejscu.
- **Laboratorium światła usunięte** - jego stanowiska stawia scena *Światło i materiały*; stare światy z laboratorium dostają plac testowy. Workflow testów nazywa się teraz *Testy gry* (`testy.yml`) i sprawdza prawdziwą grę w trybie programisty.
- Nowy test `tools/sprawdz_sceny.mjs` (264 sprawdzenia): każde ustawienie na zakładce, jakości grafiki, eksperymenty, tryb programisty, sceny w prawdziwym świecie. Opis: `docs/tryb-programisty.md`.

Wydanie Windows/Android przygotowane do publikacji po scaleniu PR.

## 0.54.0 - Nagrane efekty dźwiękowe

Wszystkie dźwięki gry wymienione na nagrania — PR #87.

- 159 plików z ElevenLabs Sound Effects (od Kamila) zamiast dźwięków syntetycznych: kroki (6 wersji na każdy z 10 materiałów), stawianie i niszczenie bloków, zbieranie owoców, woda (plusk, pływanie, brodzenie, wyjście, pod wodą, strumień, fale), meteoryt i ogień, kosmos i spadanie, menu, ekwipunek, wytwarzanie i melodyjki osiągnięć.
- Obróbka do gry: mono 44,1 kHz `.ogg`, przycięta cisza (dźwięk odpowiada od razu, krok to jeden krok), głośność jak dawnych dźwięków (głośności w `src/audio/sounds.js` bez zmian), szczyt najwyżej -1 dBFS, pętle bez szwu i bez „pulsowania”.
- Nowy skrypt `tools/nagrania.py` do kolejnych nagrań; `tools/dzwieki.py` nie nadpisuje plików z `assets/sounds/nagrania.json` (syntetyczne wersje: `--syntetyczne`).
- Nowy test `tools/sprawdz_dzwieki.mjs` — 1022 sprawdzenia: wszystkie pliki są i są używane, mono 44,1 kHz, bez przesteru, bez ciszy na początku, krótkie kroki, pętle bez trzasku.
- Źródło i podpis: `docs/licencja.md` („Efekty dźwiękowe: ElevenLabs (elevenlabs.io)”).

Wydanie Windows/Android przygotowane do publikacji po scaleniu PR.

## 0.53.0 - Pierwsza muzyka w menu i świecie

Pięć pierwszych utworów muzycznych — PR #86.

- „Świat czeka”, „First Light Meadow”, „Pierwszy dom”, „Za następnym wzgórzem” i „Ostatnie światło” grają w losowanej kolejności, bez natychmiastowych powtórek.
- Muzyka pojawia się od czasu do czasu: po utworze 45–90 sekund ciszy w menu albo 2,5–5 minut w świecie. Łagodne narastanie i wygaszanie dźwięku.
- Osobny suwak „Muzyka”; menu pauzy przycisza utwór, a wyciszenie i przejście aplikacji do tła zatrzymują go z zachowaniem pozycji. Przejście między menu, światem i ekwipunkiem nie restartuje nagrania.
- Jeden strumień MP3 zamiast wczytywania całej kolekcji do pamięci. Naprawiona obsługa długości i zakresów MP3 w aplikacji komputerowej.
- 119 sprawdzeń zachowania muzyki, 126 obsługi plików oraz 20 prób w grze, z odtwarzaniem wszystkich pięciu utworów.

Opis: `docs/muzyka.md`. Wydanie Windows/Android przygotowane do publikacji po scaleniu PR.

## 0.52.0 - Naturalne krawędzie cieni

Zmiana wyglądu cieni słońca i księżyca — PR #85.

- Cienie podążają za powierzchnią i kształtem przeszkody, bez przyciągania do siatki pikseli tekstury bloku.
- Delikatnie wygładzone krawędzie cieni terenu, roślin i gracza; wspólne filtrowanie także na dalekim terenie.
- Zachowany zasięg dalekich cieni około 800 bloków, rozdzielczości map i budżety ich aktualizacji.
- Regresja WebGL sprawdza płynną krawędź wewnątrz pojedynczego piksela tekstury, a także dalekie przeszkody i bardzo niskie słońce.

Wydanie Windows/Android przygotowane do publikacji po scaleniu PR.

## 0.51.1 - Animowana tekstura ognia i kwadratowy popiół

Korekta wyglądu ognisk po 0.51.0 — PR #84.

- Płomień animowany 16 klatkami tekstury przy 12 klatkach/s, z falowaniem modelu zmniejszonym o połowę.
- Wypalone ognisko ma bardziej kwadratowy, pikselowy obrys popiołu i prostokątny układ węgli.

## 0.51.0 - Ogniska budowane z opału

Nowa mechanika ognisk — PR #83.

- Dziewięć gatunków opału z zatwierdzonych modeli; można je mieszać w jednym ognisku. Pień i siekiera dają 4 opały, a siekiera zostaje.
- Budowanie w świecie: 6 polan, trawa na podpałkę i starter z dwóch patyków. Przytrzymanie PPM przez 5 sekund stopniowo rozpala ogień. Ognisko nie jest przedmiotem ekwipunku.
- Około 8 minut spalania, płynne zwęglanie i żarzące szczeliny. Wypalone polana osiadają w popiół z powoli gasnącymi węglami. Ponowne rozpalenie wymaga 6 świeżych opałów i nowej podpałki.
- Animowany ogień, delikatny dym, rzadkie iskry i ciepłe migoczące światło z cieniami terenu oraz roślin. Koszt efektów ograniczają wspólna pula drobin i przechowywane mapy cieni.
- Zapis stanu ogniska; odzyskiwanie świeżego opału przy rozbiórce, także przez usunięcie podłoża. Pełny ekwipunek blokuje rozbiórkę zamiast gubić opał.
- Opały i starter mają modele 3D w ekwipunku oraz dłoni. Dotykowy przycisk „Postaw” obsługuje przytrzymanie do rozpalania.

Instrukcja i limity: `docs/ogniska.md`. Wydanie Windows/Android przygotowane do publikacji po scaleniu PR.

## 0.50.1 - Licencja PolyForm Noncommercial (przed upublicznieniem kodu)

Licencja gry - PR #82. Dla gracza w samej grze bez zmian względem 0.50.0.

- **Licencja: PolyForm Noncommercial 1.0.0** (`LICENSE.md` - oficjalny
  tekst bez zmian i linia `Required Notice:` z autorem). Grę można
  oglądać, zmieniać (mody, paczki tekstur, roślin i drzew) i udostępniać
  za darmo - niekomercyjnie, z informacją o autorze; sprzedaż i
  zarabianie na grze - tylko za zgodą autora. Streszczenie po polsku
  i lista części na innych licencjach (three.js - MIT, Pixelify Sans -
  OFL, Gradle Wrapper - Apache 2.0): `docs/licencja.md`, sekcja
  *Licencja* w README.
- `LICENSE.md` jedzie z grą: w instalatorze (electron-builder) i w
  aplikacji na Androida (`tools/android-www.mjs`, paczka aktualizacji).
- `package.json`: `"license": "PolyForm-Noncommercial-1.0.0"`.
- `AGENTS.md`: zasady publicznego repozytorium (żadnych sekretów ani
  danych osobowych, cudze pliki tylko na zgodnych licencjach).
- `docs/aplikacja.md`: limity Actions dla repozytorium prywatnego
  i publicznego.
- Historia repozytorium sprawdzona przed upublicznieniem: brak tokenów,
  kluczy i haseł poza celowo publicznym kluczem testowym Androida.

## 0.50.0 - Puszyste krzaki i wspólne owoce 3D

Nowy wygląd istniejących krzaków i ich owoców — PR #81.
Zmiany względem opublikowanej wersji 0.49.0.

- Truskawka, jeżyna, chili i leszczyna mają modele w stylu borówki:
  puszyste liście, różne wysokości, odcienie i zagęszczenie korony.
  Owoce mają osobne bryły: truskawki z szypułką i pestkami, ziarniste
  jeżyny, zagięte papryczki oraz orzechy w zielonych okrywach.
- Zebrany owoc ma ten sam model 3D co owoc na krzaku — w ekwipunku
  i w dłoni, również dla borówki. Ikony są zapamiętywanymi podglądami
  modeli, bez ciągłego renderowania osobnej sceny dla każdej kratki.
- Cztery krzaki otrzymują płynny wzrost, odrastanie owoców i krótkie
  reakcje na posadzenie, zbiór, brak miejsca oraz zniszczenie.
  Wspólny limit 12 aktywnych animacji obejmuje też borówkę i kępki.
- Istniejące światy automatycznie pokazują nowe modele. ID, plony,
  czas wzrostu i zapis pozostają zgodne z 0.49.0. Wszystkie krzaki
  znajdują się w kategorii „Rośliny”; dorosła leszczyna mieści się
  w jednym bloku i nie przebija sufitu.
- Sprawdzenia oraz pomiary: [krzaki-owocowe-0.50.0.md](docs/krzaki-owocowe-0.50.0.md).

## 0.49.0 - Indygowiec i marzanna: duże rośliny barwierskie, animacje roślin

Rośliny większe niż blok i animacje wszystkich roślin z paczek — PR #80
(zawiera #79 - 0.48.1, #78 - 0.48.0 i #77 - 0.47.1).

- **Indygowiec** (brzeziny, skraje łąk, buczyny) - pierwszy **duży
  krzew**: u dołu obszerna kępa liści, z niej wachlarzem zdrewniałe pędy
  z owalnymi liśćmi i ziarniste, fioletowo-granatowe grona kwiatów.
  Kwitnący krzew ma ok. 1.4 bloku wysokości i wystaje na boki poza swój
  blok. Trzy etapy: młody, krzew z pąkami, kwitnący. Zbiór z kwitnącego:
  **liście indygowca** (2-4, grupa "coś niebieskiego" - przyszły
  niebieski barwnik), krzew wraca do etapu z pąkami. Osiągnięcie
  *Błękit z zieleni*.
- **Marzanna barwierska** (mokradła, lasy): wysoka, rozgałęziona łodyga
  z długimi, łukowatymi liśćmi parami na krzyż - dolne opadają aż do
  ziemi i sięgają poza blok; czerwone pąki, potem kopułki kremowych
  kwiatków z czerwonym środkiem; przy ziemi wystają czerwone korzenie.
  Zbiór z kwitnącej: **korzeń marzanny** (1-3, grupa "coś czerwonego" -
  przyszły czerwony barwnik), roślina wraca do młodej. Osiągnięcie
  *Czerwień spod ziemi*.
- **Rośliny większe niż blok**: model z pikseli może wystawać w bok
  i w górę (do 2 bloków). Część, która weszłaby w lity blok obok (ściana,
  pagórek, blok nad rośliną, także po skosie), jest ucinana - roślina nie
  przebija bloków. Celownik bierze komórkę rośliny (bloki obok dalej da
  się trafić). W świecie duże rośliny nie wyrastają tuż obok siebie.
- **Animacje wszystkich roślin z paczek** (kępki i krzewy - od kocanki
  po indygowiec), w kierunku borówki: posadzenie - roślina wyrasta
  z lekkim przeskokiem i kołysaniem; wzrost - nowy etap rośnie płynnie od
  wysokości poprzedniego; zbiór - kwiaty maleją wokół własnych środków,
  potem płynnie etap po zbiorze; pełny ekwipunek - ugięcie i kołysanie
  (kwiaty zostają); zniszczenie - szybki zanik. Tylko warstwa wizualna
  (blok i zapis zmieniają się od razu), ten sam limit 12 roślin w pobliżu.
  Dywany, porosty i huby jeszcze bez animacji.
- Paczki roślin: nowe części modelu `kepka` - układ liści `krzew`,
  łukowate liście łodyg (`"luk": true`), łodyga rozgałęziona
  (`"rozgalezione": true`), kwiaty `grono` i `kwiatki`, korzenie przy
  ziemi (`korzenie`, kolory `korzen` i `korzenJasny`) - opis w
  `docs/rosliny.md`, animacje w `docs/animacje-roslin.md`.
- Szybsze budowanie modeli z pikseli (klucze liczbowe zamiast tekstu) -
  kępki i rośliny nad rzeką ok. 2 razy szybciej, modele identyczne co do
  bajtu. Animacja kępki nie przelicza kolorów co klatkę: 12 kwitnących
  indygowców naraz to ok. 3 ms na klatkę (zwykle animuje się 1-2 rośliny).
- Sprawdzenie `tools/sprawdz_animacje_kepek.mjs` (526 sprawdzeń: wymiary,
  ucinanie przy ścianach, przejścia, neutralny początek i koniec, model
  po animacji jak bez niej). Wiki i szablon paczki tekstur odświeżone.

## 0.48.1 - Oszczędniejsze kompilacje w GitHub Actions

Próbne kompilacje tylko dla gotowych PR-ów — PR #79 (zawiera #78 - 0.48.0
i #77 - 0.47.1).

- **Dla gracza bez zmian** w samej grze - wydanie zawiera zmiany z 0.47.1
  (płaskie brzegi rzek) i 0.48.0 (szum wody bez pisków, strumień).
- **Próbne kompilacje Windowsa i Androida oraz Laboratorium światła
  w pull requeście ruszają dopiero z etykietą `kompilacja`** - dodawaną,
  gdy PR jest gotowy. Wcześniej budowały się przy każdym pushu (ok. 14
  minut limitu Actions za każdym razem; w październiku ok. 1 450 minut,
  po czym 31.10 GitHub zatrzymał Actions). PR bez etykiety pokazuje
  przebieg jako pominięty i nie zużywa minut.
- Nowszy push do PR-a przerywa starszą, jeszcze trwającą próbę. Wydania
  na `main` czekają w kolejce (nie są przerywane); z kilku czekających
  zostaje najnowsze.
- Android: zapisany Gradle między przebiegami (`cache: gradle`).
- Opis w `docs/aplikacja.md` (*Próbne kompilacje w pull requeście*),
  zasada w `AGENTS.md` i w szablonie PR.

## 0.48.0 - Szum wody bez pisków, strumień przy rzekach

Szum wody: naprawa pisku i nowy dźwięk strumienia — PR #78 (zawiera #77 - 0.47.1).

- **Naprawa pisku i jęku zamiast szumu fal**: szum wody brzmiał z jednego
  punktu - środka wody wokół gracza - a nad rzeką ten punkt leżał prawie
  pod głową. Przestrzenny filtr HRTF przeglądarki (Chromium, Electron)
  nakładał wtedy na szum przesuwające się wycięcia częstotliwości (jak
  flanger) - przy rozglądaniu się albo przeskoku punktu słychać było pisk
  i jęk. Teraz pętle (szum wody) grają zwykłym stereo, punkt dźwięku jest
  zawsze co najmniej 4 bloki od gracza na wysokości uszu (gdy woda jest
  dookoła - przed graczem, równo z obu stron) i przesuwa się płynnie.
  Krótkie dźwięki zjawisk (meteoryt) zostają przestrzenne (HRTF).
- **Nowy dźwięk: szemranie strumienia** przy rzekach - płynąca woda
  (kolumny z nurtem) brzmi jak strumień: szum przepływu i setki
  pęcherzyków w skupiskach (model fizyczny, 24 s pętla bez rytmu).
  Fale zostają dla stojącej wody (jeziora, morze); oba szumy mieszają się
  według tego, ile jakiej wody jest dookoła. `/woda` pokazuje, ile wody
  płynie.
- Strumień można podmienić nagraniem (`assets/sounds/water/water_stream.ogg`).
- Nowe sprawdzenie `tools/sprawdz_szum_wody.mjs` (w `npm test`).
- Wersja 0.48.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu
  (najpierw #77).

## 0.47.1 - Płaskie brzegi rzek

Rzeki bez okopów na płaskim terenie — PR #77.

- **Brzegi rzek na poziomie wody**: dotąd brzeg tuż przy korycie był
  zawsze blok nad wodą, więc na płaskim terenie rzeki płynęły w "okopach"
  - między ziemnymi ścianami albo wałami. Teraz przy samej wodzie jest
  płaski pas brzegu na poziomie wody (tafla tuż pod jego wierzchem), na
  nizinach do 2 bloków szeroki, a dalej teren wznosi się łagodnie.
  W górach brzegi zostają strome.
- Brzeg jest o blok wyżej tylko tam, gdzie trzyma wyższą wodę: przy
  progach na rzece (także na zakrętach i dopływach) i przy wejściu rzeki
  do jeziora - woda nigdzie nie stoi ścianą (sprawdzone na 5 seedach).
- Dotyczy nowo generowanego terenu; zapisane już kawałki świata
  (odwiedzone wcześniej) zostają jak były.
- `tools/sprawdz_teren_rzek.mjs`: na płaskim brzeg zwykle na poziomie
  wody (ok. 90%), żadnej ściany wody.
- Wersja 0.47.1 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu.

## 0.47.0 - Porosty i huby

Rośliny na skałach i pniach — PR #76 (zawiera #73-#75).

- Trzy **porosty** z paczek roślin: **porost oliwkowy** (zachodzące,
  oliwkowe płatki z wypukłymi środkami), **porost iglasty**
  (rozgałęzione, ciemnozielone gałązki) i **żółta ochra** (złote grudki
  skorupy). Porost **porasta każdą ścianę, przy której rośnie** - wierzch
  kamienia, bok skały, korę pnia, nawet sufit. Trzy etapy (coraz większa
  plama), PPM na dużym - plecha / gałązki / grudka (obrazki z atlasów).
- **Huba** (grzyb półkowy): półki ze słojami (jasny brzeg, brązowe pasy,
  kremowy spód) wyrastające z boku pnia; trzy etapy - jedna mała półka,
  potem piętrowa kępa. PPM na starej - **huba**.
- Porosty i huby **nie potrzebują ziemi**: stawia się je przy bloku,
  znikają, gdy nie mają już żadnej ściany.
- W świecie: porosty na skałach gór i wybrzeży oraz na pniach (lasy,
  bory, świerczyny), huby na pniach w lasach liściastych i buczynach.
  `gdzieRosnie.na`: `ziemia`, `kamien`, `pnie`.
- Model "kepka": liście `nalot` (wzory `listki`, `galazki`, `kropki`)
  i `huba` - `docs/rosliny.md`. Osiągnięcia *Cierpliwość kamienia*
  i *Półka na pniu*.
- Nowe sprawdzenie `tools/sprawdz_porosty.mjs` (w `npm test`).
- Numery bloków: porosty 5036-5044, huba 5045-5047.
- Wersja 0.47.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu
  (najpierw #73-#75).

## 0.46.0 - Gorczyca

Gorczyca - grona kwiatów i strąki — PR #75 (zawiera #73 i #74).

- Nowa roślina z paczki roślin: **gorczyca** - rozeta szerokich liści,
  rozgałęzione łodygi z **gronami żółtych kwiatów**, potem przekwita
  w **złote strąki** sterczące ukosem z łodyg (żółknące liście). Trzy
  etapy: młoda, kwitnąca, strąki. PPM na strąkach - **nasiona
  gorczycy** (obrazek z atlasu), gorczyca wraca do młodej. Rośnie
  w **brzezinach**, rzadziej na łąkach. Osiągnięcie *Ziarnko gorczycy*.
- Model "kepka": kwiaty `straczki` (strąki) - `docs/rosliny.md`.
- Numery bloków gorczycy: 5033-5035.
- Wersja 0.46.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu
  (najpierw #73 i #74).

## 0.45.0 - Len

Len - kwitnie i przekwita — PR #74 (zawiera #73 - 0.44.0).

- Nowa roślina z paczki roślin: **len** - smukłe łodygi z wąskimi
  listkami i **błękitnymi kwiatami**, potem **przekwita**: łodygi schną
  na złoto, a na szczytach rosną kuliste torebki nasion. Trzy etapy:
  młody, kwitnący, dojrzały (suchy). PPM na suchym - **wiązka lnu**
  (obrazek z atlasu), len wraca do młodego (jak po wyrwaniu). Rośnie na
  **halach** i rzadziej na łąkach. Osiągnięcie *Lniana robota*.
- Model "kepka": kwiaty `torebka` (kulista torebka nasion); etap
  z własnymi kolorami jako "przekwitła" roślina - `docs/rosliny.md`.
- Numery bloków lnu: 5030-5032.
- Wersja 0.45.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu
  (najpierw #73).

## 0.44.0 - Barwinek opada z terenem

Barwinek spływa po stopniach terenu — PR #73.

- **Barwinek opada z terenem**: tam, gdzie teren schodzi o blok, dywan
  spływa zasłoną liści, pędów i kwiatów po boku bloku pod sobą - krótko,
  z postrzępionym dołem. Gdy niżej też rośnie barwinek, zasłona schodzi
  aż do niego, a dolny dywan łączy się z nią - **dywan idzie po schodkach
  jednym kawałkiem**. Pęd z kobierca biegnie dalej w dół zasłony.
- Działa sam, bez nowych bloków: ChunkMesher patrzy na stopień terenu
  obok (także przez granicę chunka); posadzenie, zniszczenie albo
  wykopanie bloku obok od razu zmienia zasłonę.
- `tools/sprawdz_dywan.mjs`: zasłony tuż przed ścianą, krótka i do dywanu
  niżej, schodki w prawdziwym ChunkMesher (108 sprawdzeń).
- Wersja 0.44.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu.

## 0.43.0 - Animacje borówki i płynny wzrost

Animacje interakcji i wzrostu borówki — PR #72.

- Stawianie, zbieranie, krótsze niszczenie oraz delikatna reakcja przy
  pełnym ekwipunku, na podstawie animacji Kamila z Blockbencha.
- Borówki rosną i maleją wokół własnych środków. Krzak płynnie zmienia
  rozmiar, a nowe owoce pojawiają się stopniowo.
- Przerywanie wzrostu zbiorem lub zniszczeniem zachowuje bieżącą pozę.
  Zapis, ilość plonu i tempo wzrostu pozostają zgodne z 0.42.0.
- Ograniczona liczba aktywnych animacji; wspólny materiał, światło, wiatr
  i geometria terenu. Zasady zapisane dla kolejnych gatunków roślin.
- Wersja 0.43.0 przygotowana do wydania po scaleniu PR; pobieralna baza 0.42.0.

## 0.42.0 - Nowy model borówki

Podmiana borówki na modele z paczki „Borowka-cztery-etapy-v1.2” — PR #71.

- Cztery przestrzenne modele: młody krzak, dorosły z kilkoma owocami,
  pełny i dorosły po zbiorze. Liście mają prześwity, a owoce są
  kostkami o krawędzi 1/16 bloku. Dorosły krzak ma 0,75 bloku wysokości.
- Młody krzak dorasta do pierwszych owoców; po zbiorze zostaje dorosły
  krzak, na którym odrastają owoce. Średni czas pierwszego pełnego plonu oraz
  ilość zbieranych borówek pozostają zgodne z dotychczasową grą.
- Nowe modele w świecie i w ręce, ikony ekwipunku oraz wiki, ramka
  celowania dopasowana do kształtu i wysokości krzaka.
- Zachowane numery wszystkich czterech bloków: istniejące światy
  dostają nowy wygląd bez regeneracji terenu. Borówki nadal rosną
  w dotychczasowych biomach, służą do sadzenia i niebieskich przepisów.
- Modele korzystają ze wspólnego atlasu i rysowania roślin, wiatru
  oraz oświetlenia gry. Pełny ekwipunek nie zabiera owoców z krzaka.
- Wersja 0.42.0 dla Windowsa i Androida, przygotowana do publikacji
  po scaleniu PR; wydanie 0.41.0 pozostaje ostatnią pobieralną bazą.

## 0.41.0 - Barwinek (dywan kwiatów)

Barwinek - płożący się dywan kwiatów — PR #70 (zawiera #64-#69).

- Nowa roślina z paczki roślin: **barwinek** - płoży się po ziemi:
  płaski kobierzec ciemnozielonych liści z brązowymi pędami
  i **liliowoniebieskimi kwiatami-gwiazdkami** z jasnym środkiem.
  Trzy etapy: młody (mała kępka), pąki, kwitnący.
- **Barwinki obok siebie łączą się w jeden dywan**: w stronę sąsiada
  (dowolny etap) kobierzec sięga do samej krawędzi, a pęd przechodzi przez
  nią w stałym miejscu - u sąsiada w tym samym; działa też między
  chunkami. Samotny barwinek to okrągła kępka z postrzępionym brzegiem,
  w połączonym dywanie jest więcej kwiatów. Posadzenie albo zniszczenie
  barwinka od razu zmienia sąsiadów.
- W świecie rośnie **gęstymi plamami - dywany** w lasach liściastych
  (często), buczynach i na łąkach. PPM na kwitnącym - **kwiat
  barwinka** (obrazek z atlasu). Osiągnięcie *Dywan z kwiatów*.
- Model "kepka": liście `dywan`, kwiaty `gwiazdka` (płaskie, leżące na
  liściach), `kwiaty.ile`; płaszczyzny jednostronne (od spodu niewidoczne -
  mniej ścian) - `docs/rosliny.md`. Wcześniejsze rośliny bez zmian.
- Nowe sprawdzenie `tools/sprawdz_dywan.mjs` (w `npm test`): krawędzie
  i pędy sąsiadów, maski sąsiadów w prawdziwym ChunkMesher (także przez
  granicę chunka), łączenie etapów.
- Numery bloków barwinka: 5027-5029.
- Wersja 0.41.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu
  (najpierw #64-#69).

## 0.40.1 - Naprawa: rośliny z paczek w terenie realistycznym

Naprawa numerów roślin w generatorze — PR #69 (zawiera #64-#68).

- **Rośliny z paczek nie pojawiały się w terenie realistycznym**
  (kocanka, lawenda, piwonia, zawilec, dzwonek - od 0.31.0): generator
  budował chunk w kolumnie z 1-bajtowymi numerami bloków, więc rośliny
  z numerami 5000+ trafiały do świata z obciętym numerem jako
  niewidoczne, nieznane bloki. Teraz kolumna ma 2 bajty - rośliny rosną
  tam, gdzie powinny.
- **Zapisane światy są naprawiane przy wczytaniu**: obcięty numer
  rośliny wraca do właściwej rośliny (w miejscach, gdzie była
  niewidoczna, pojawi się).
- Rośliny z `"podloze": ["sand"]` rosną też na piasku (plaże, wydmy,
  piaszczyste brzegi): kocanka, a od teraz także **mikołajek i nagietek**
  - dotąd na plaży rosły tylko na rzadkich kawałkach trawy.
- Te same 2 bajty w komendach czytających kolumny terenu
  (`/skaly statystyki`, `/skaly zyla`).
- Nowe sprawdzenia: prawdziwy chunk terenu realistycznego ma roślinę
  z pełnym numerem, stary zapis z obciętym numerem jest naprawiany,
  każda roślina naprawdę stoi w kolumnach terenu.
- Wersja 0.40.1 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu
  (najpierw #64-#68).

## 0.40.0 - Rośliny w swoich biomach

Wagi biomów roślin — PR #68 (zawiera #64-#67).

- Każda roślina z paczki ma teraz **swój biom**, gdzie rośnie
  najczęściej, i czasem poboczny, gdzie jest rzadsza - łąka nie jest
  zatłoczona (ok. połowa dawnej liczby roślin z paczek), a każdy
  krajobraz ma swoje kwiaty: hala - lawenda i dzwonek, skały - szałwia,
  plaże - kocanka i mikołajek, las liściasty - piwonia, buczyna -
  zawilec, brzezina - cynia, łąka - amarantus i nagietek (tabela
  w `docs/rosliny.md`).
- `roslina.json`: `"biomy": { "hala": 1, "laka": 0.3 }` - waga biomu
  (lista bez wag działa jak dotąd). `/rosliny <roslina>` pokazuje biomy,
  poboczne z dopiskiem "rzadziej".
- Plamy roślin z paczek są przypisane do numeru paczki, nie do miejsca
  na liście - kolejne rośliny nie przesuwają plam innych (rośliny
  z paczek w nowo wygenerowanym terenie są jednorazowo w innych
  miejscach niż w 0.39.0; zapisany teren bez zmian).
- Wersja 0.40.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu
  (najpierw #64-#67).

## 0.39.0 - Mikołajek

Mikołajek - kolczaste, niebieskie główki — PR #67 (zawiera #64-#66).

- Nowa roślina z paczki roślin: **mikołajek** - kolczasta,
  stalowoniebieska roślina: kępa liści o srebrnych końcach, na łodygach
  **jajowate, niebieskie główki w kratkę na gwiazdach kolczastych
  przysadek**. Trzy etapy: młody, pąki (małe główki), kwitnący. Rośnie
  na **plażach i w skalistych górach**. PPM na kwitnącym - **kwiat
  mikołajka** (obrazek z atlasu), wraca do etapu z pąkami. Osiągnięcie
  *Kłujący błękit*.
- Model "kepka" umie więcej (bez kodu): kwiaty `oset` (główka w kratkę
  z gwiazdą przysadek) - `docs/rosliny.md`. Wcześniejsze rośliny bez
  zmian.
- Numery bloków mikołajka: 5024-5026.
- Wersja 0.39.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu
  (najpierw #64-#66).

## 0.38.0 - Cynia

Cynia - kwiaty z pięter płatków — PR #66 (zawiera #64 i #65).

- Nowa roślina z paczki roślin: **cynia** - proste łodygi z **parami
  liści na krzyż**, na szczycie pełny, **koralowy kwiat z pięter
  płatków** (szeroki ciemny spód, jaśniejsze piętra, żółty środek).
  Trzy etapy: młoda (łodyżki z liśćmi), okrągłe pąki, kwitnąca. Rośnie
  w **brzezinach i na łąkach**. PPM na kwitnącej - **kwiat cynii**
  (obrazek z atlasu), wraca do etapu z pąkami. Osiągnięcie *Piętrowy
  kwiat*.
- Model "kepka" umie więcej (bez kodu): kwiaty `warstwy` (piętra
  płatków), liście naprzeciwległe (`"naprzeciw": true`) -
  `docs/rosliny.md`. Wcześniejsze rośliny bez zmian.
- Numery bloków cynii: 5021-5023.
- Wersja 0.38.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu
  (najpierw #64 i #65).

## 0.37.0 - Nagietek

Nagietek - pomarańczowe koszyczki — PR #65 (zawiera #64 - 0.36.0).

- Nowa roślina z paczki roślin: **nagietek** - kępa szerokich,
  jasnozielonych liści, na łodygach **pomarańczowe koszyczki
  z brązowym środkiem** (otwarte, przechylone na zewnątrz kępy). Trzy
  etapy: młody, okrągłe pąki, kwitnący. Rośnie na **łąkach i plażach**.
  PPM na kwitnącym - **kwiat nagietka** (obrazek z atlasu), wraca do
  etapu z pąkami. Osiągnięcie *Słoneczko*.
- Bez nowego kodu - sam `roslina.json` z gotowych części modelu "kepka".
- Numery bloków nagietka: 5018-5020.
- Wersja 0.37.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu
  (najpierw #64).

## 0.36.0 - Szałwia

Szałwia - zioło z kłosami w okółkach — PR #64.

- Nowa roślina z paczki roślin: **szałwia** - szarozielona kopułka
  miękkich liści (dłuższe liście z boków), nad nią łodygi z **kłosami
  w okółkach** - piętra fioletowych kwiatów dookoła łodygi, rozdzielone
  kawałkiem łodygi. Trzy etapy: młoda, pąki, kwitnąca. Rośnie na
  **łąkach i w skalistych górach**. PPM na kwitnącej - **liście
  szałwii** (obrazek z atlasu), wraca do etapu z pąkami. Osiągnięcie
  *Ogródek zielarza*.
- Model "kepka": kłos w okółkach (`"okolki": true`), długość liści
  z boków krzaka (`liscie.brzeg`) - `docs/rosliny.md`. Wcześniejsze
  rośliny bez zmian.
- Numery bloków szałwii: 5015-5017.
- Wersja 0.36.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu.

## 0.35.0 - Dzwonek gołębi

Dzwonek gołębi - zwisające dzwonki z pikseli — PR #63 (zawiera #60-#62).

- Nowa roślina z paczki roślin: **dzwonek gołębi** - kępa wąskich
  liści, nad nią łodygi z **zwisającymi, liliowymi dzwonkami** na
  zagiętych szypułkach (zielony kielich, wąska szyjka, szeroki jaśniejszy
  brzeg, kremowe pręciki od spodu). Trzy etapy: młody (kępa liści),
  pąki (małe, ciemniejsze dzwonki), kwitnący. Rośnie na **halach
  i w skalistych górach**. PPM na kwitnącym - **kwiat dzwonka** (obrazek
  z atlasu), wraca do etapu z pąkami. Osiągnięcie *Kto dzwoni?*.
- Model "kepka" umie więcej (bez kodu): kwiaty `dzwonek` (zwisające
  z szypułek) - `docs/rosliny.md`.
- Numery bloków dzwonka: 5012-5014.
- Wersja 0.35.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu
  (najpierw #60-#62).

## 0.34.0 - Zawilec

Zawilec - otwarte kwiaty z pikseli — PR #62 (zawiera #60 i #61).

- Nowa roślina z paczki roślin: **zawilec** - niska kępka wcinanych
  liści, na łodygach okółek trzech liści i **otwarte, brzoskwiniowe
  kwiaty** z żółtym środkiem: miseczki przechylone na zewnątrz kępy
  (widać je z góry i z boku). Trzy etapy: młody (liście na niskich
  łodyżkach), pąki, kwitnący. Rośnie w **buczynach i lasach
  liściastych**. PPM na kwitnącym - **kwiat zawilca** (obrazek
  z atlasu), wraca do etapu z pąkami. Osiągnięcie *Pierwszy zwiastun*.
- Model "kepka" umie więcej (bez kodu): kwiaty `talerz` (otwarta
  miseczka, przechylona), okółek liści na łodydze (`okolek`) -
  `docs/rosliny.md`.
- Numery bloków zawilca: 5009-5011.
- Wersja 0.34.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu
  (najpierw #60 i #61).

## 0.33.0 - Piwonia

Piwonia - krzak z pikseli z kulistymi kwiatami — PR #61 (zawiera #60 - 0.32.0).

- Nowa roślina z paczki roślin: **piwonia** - obszerny krzak z pikseli na
  cały blok: wysoka kopułka liści z kostek z postrzępionym brzegiem
  (wystające liście), łodygi z płaskimi liśćmi i **kuliste, pudrowo
  różowe kwiaty** dwóch wielkości (3 x 3 i 5 x 5 pikseli) z żółtym
  środkiem. Trzy etapy: młoda, okrągłe pąki, kwitnąca. Rośnie na
  skrajach **lasów liściastych i w brzezinach**. PPM na kwitnącej -
  **kwiat piwonii** (obrazek z atlasu), piwonia wraca do etapu z pąkami.
  Osiągnięcie *Róża bez kolców*.
- Model "kepka" umie więcej (bez kodu): liście w układzie `krzak`
  (kopułka liści z liściastym brzegiem) i `brak`, płaskie liście na
  łodygach (`lodygi.liscie`), kwiaty `pompon`, okrągłe pąki (`pak`
  rozmiar 2), `rozmiar` jako zakres (każda łodyga losuje), kolor
  `srodek` - `docs/rosliny.md`. Kocanka i lawenda wyglądają tak samo
  jak dotąd.
- Numery bloków piwonii: 5006-5008.
- Wersja 0.33.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu
  (najpierw #60).

## 0.32.0 - Lawenda

Lawenda - krzaczek z pikseli z kłosami — PR #60.

- Nowa roślina z paczki roślin: **lawenda** - krzaczek z pikseli (do 15
  pikseli wysokości, prawie blok): gęsta kępa wąskich liści wokół niskiej
  kopułki z kostek, z niej wachlarz rozchylonych łodyg z **fioletowymi
  kłosami**. Trzy etapy: młoda kępa, pąki (ciemny fiolet), kwitnąca.
  Rośnie plamami na **łąkach i halach**. PPM na kwitnącej - **bukiet
  lawendy** (obrazek z atlasu), lawenda wraca do etapu z pąkami.
  Osiągnięcie *Zapach lata*.
- Model "kepka" umie więcej (bez kodu, w `roslina.json`): liście
  w układzie `kepa` (krzaczek z kopułką i wachlarzami liści), łodygi
  `rozchylone`, kwiaty `klos` (kłos z kwiatkami z boku), etap może mieć
  własne kolory (np. ciemniejsze pąki) - `docs/rosliny.md`.
- Numery bloków lawendy: 5003-5005.
- Wersja 0.32.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu.

## 0.31.0 - Kocanka piaskowa

Kocanka piaskowa - mała roślina z pikseli — PR #59 (zawiera #58 - 0.30.0).

- Nowa roślina z paczki roślin: **kocanka piaskowa** - niska,
  srebrzystozielona kępka z baldachami złotych koszyczków. Rośnie
  plamami **na piasku w borach i na plażach**, trzy etapy: młoda rozeta
  (8 x 4 piksele), pąki (10 x 6) i kwitnąca (10 x 10 pikseli, ok. 0.6
  bloku). Sadzi się na piasku i na ziemi.
- **Nowy model małych roślin "kepka"**: zamiast pomniejszonego obrazka
  (przy kilku pikselach - plama) prawdziwy model z pikseli 1/16 bloku -
  rozeta liści przy ziemi, łodygi 1 x 1 piksel z listkami, baldachy
  z kostek albo pąki. 8 odmian, kołysze się na wietrze, miękkie światło
  jak zwykłe rośliny, ikonka w ekwipunku - ten sam model z ukosa.
  Kształt i kolory opisuje `roslina.json` (bez kodu) - `docs/rosliny.md`.
- PPM na kwitnącej kocance - **bukiet kocanki** (obrazek z atlasu Kamila),
  kocanka wraca do etapu z pąkami. Osiągnięcie *Nieśmiertelnik*.
- Pierwsza roślina z numerami bloków 5000+ (2-bajtowe numery z 0.30.0).
- `/rosliny kocanka` pokazuje, które etapy są kępkami z pikseli.
- Wersja 0.31.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu
  (najpierw #58).

## 0.30.0 - Numery bloków do 65279

Numery bloków 2-bajtowe — PR #58.

- Chunk trzyma numery bloków w 2 bajtach zamiast 1: bloki mogą mieć numery
  **1-65279** (dotąd najwyżej 255, a wolnych zostało kilkadziesiąt). Miejsce
  na tysiące nowych bloków, roślin i drzew bez kolejnej zmiany zapisu.
- Zakresy: nowe bloki gry 256-999, paczki drzew 1000-4999 (oprócz dawnych
  100-239), paczki roślin 5000-9999 - `docs/numery-blokow.md`.
  `tools/drzewa.mjs` i `tools/nowe_drzewo.py` nadają numery z obu zakresów.
- **Stare światy działają bez zmian.** Chunk bez bloków o numerze ponad 255
  zapisuje się jak dotąd, po 1 bajcie (zapis nie rośnie); 2 bajty tylko
  przy nowych blokach.
- `/wydajnosc` liczy pamięć chunków z 2-bajtowymi numerami.
- Nowe sprawdzenie `tools/sprawdz_numery_blokow.mjs` w `npm test`.
- Wersja 0.30.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu.

## 0.29.0 - Eksperymentalna trawa kępiasta

Opcjonalny dodatek świata — PR #57.

- Krótka i wysoka trawa mogą przyjąć postać przestrzennych kępek:
  kilka warstw schodkowych liści, różne wysokości i pojedyncze kłosy.
  Modele zachowują siatkę pikseli 1/16 bloku i kolory lokalnego biomu.
- Opcja **Trawa kępiasta** jest domyślnie wyłączona. Można ją wybrać
  przy tworzeniu świata lub w **Pauza → Dodatki świata**. Wybór jest
  zapisywany osobno dla każdego świata, także już istniejącego.
- Wyłączenie przywraca zwykłą trawę; bloki, teren, zbieranie i inne
  rośliny zachowują dotychczasowe działanie.
- Dalsze kępki mają stopniowo mniej geometrii. Rośliny korzystają
  ze wspólnego rysowania chunka i dotychczasowego zasięgu roślin.
- Wersja 0.29.0 dla Windowsa i Androida, przygotowana do wydania po
  scaleniu PR. Zawiera też scalony już PR #56 (0.28.0): paczki
  roślin i amarantus, opisane poniżej.

## 0.28.0 - Duże rośliny: amarantus

Paczki roślin i pierwsza duża roślina — PR #56.

- **Amarantus** - nowa roślina w trzech etapach wzrostu: młody (1.3 bloku),
  z wiechami (1.7) i dojrzały, **2 bloki wysokości** - wyższy od gracza,
  z długimi, zwisającymi, bordowymi wiechami. Rośnie kępami na łąkach
  (teren realistyczny). PPM na dojrzałym daje **wiechy amarantusa**
  (1-3), a roślina wraca do etapu z wiechami. Zniszczona roślina daje
  młody amarantus do posadzenia.
- Wiecha jest "czymś czerwonym" - czerwona lampa: lampa + wiecha.
- Osiągnięcie **Wyższy od ciebie** - zbierz wiechy z dojrzałego amarantusa.
- **Rośliny większe niż blok**: tekstura w skali bloków (16 pikseli na blok),
  roślina wystaje nad swoją komórkę, kołysze się na wietrze, celownik
  i ramka obejmują ją całą. Wyższy etap rośnie tylko z wolnym miejscem
  nad rośliną.
- **Paczki roślin** (`assets/rosliny/`): nowa roślina to folder
  z obrazkami etapów i `roslina.json` - bez kodu (jak paczki drzew).
  Błędy paczek na czacie i w `/rosliny bledy`.
- `tools/rosliny_z_atlasu.py` robi tekstury z dużych atlasów "pixel art"
  (np. 1254 x 1254): odczytuje siatkę pikseli rysunku, zmniejsza do skali
  gry bez mieszania kolorów, wszystkie etapy w tej samej skali.
- Komendy: `/rosliny`, `/rosliny <roslina>`, `/rosliny ogrod`,
  `/rosliny znajdz <roslina>`, `/rosliny bledy`.
- Plan rozmiarów i modeli dla wszystkich 28 roślin z atlasów:
  `docs/rosliny.md`.
- Wersja 0.28.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu.

## 0.27.1 - Pikselowe modele roślin rzecznych

Pikselowy styl roślin — PR #55.

- Sześć roślin rzecznych ma kształty oparte na pikselach wielkości
  1/16 bloku: schodkowe liście i pędy oraz kwiaty i kolby z małych bryłek.
- Cienkie liście są płaskie i widoczne z obu stron. Obrót i przesunięcie
  roślin zachowują siatkę pikseli; ikony również mają ostre krawędzie.
- Sąsiednie powierzchnie o tym samym kolorze są łączone, a wnętrza
  bryłek pomijane. Rośliny nadal korzystają ze wspólnego rysowania chunka.
- Nowy wygląd obejmuje rośliny już zapisane w świecie i przedmioty
  trzymane w ręce, zachowując siedliska, ruch, zbieranie i wodę.
- Wersja 0.27.1 dla Windowsa i Androida; publikacja po scaleniu PR.

## 0.27.0 - Drewniany ekwipunek

Nowy wygląd okna ekwipunku — PR #54.

- **Drewniany ekwipunek** (domyślny): okno z poziomych desek ze słojami
  i sękami, z mchem na górnej krawędzi, kępami liści w rogach i pnączami
  po bokach. Miejsca na przedmioty to ciemne przegródki z jaśniejszą
  listwą u dołu, w drewnianych ramkach ze złotym brzegiem; wybrane
  miejsce i gotowy wynik wytwarzania świecą na złoto.
- Przyciski to jasne deseczki, pola wyszukiwania i podgląd postaci to
  ciemne wnęki, podpowiedzi przedmiotów są ciemne z drewnianym brzegiem.
  Dotyczy wszystkich części okna: ekwipunku, wytwarzania, księgi
  przepisów i zakładek trybu kreatywnego.
- Nowe ustawienie *Ustawienia → Inne → Ekwipunek*: **Drewniany**
  albo **Jasny** (dotychczasowy). Komenda `/ekwipunek wyglad [drewniany |
  jasny]`.
- Okno mieści się w całości od 1366 x 768 (na niższym ekranie księga
  i lista bloków przewijają się w środku). Na telefonie liście nie
  wystają za okno.
- Tekstury rysuje `tools/ekwipunek_drewno.py`
  (`assets/ui/inventory/wood/`).
- Wersja 0.27.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu.

## 0.26.0 - Żywe brzegi i roślinność wodna

Roślinność rzeczna — PR #53.

- Turzyce, pałki wodne i fioletowa krwawnica tworzą nieregularne kępy
  przy brzegach, uzupełniając dotychczasową trzcinę.
- W płytkiej wodzie rośnie wywłócznik, a spokojną taflę zdobią
  grzybienie z okazjonalnymi kwiatami i małe skupiska rzęsy.
- Sześć nowych modeli ma różne kształty, warianty i subtelny ruch:
  łodygi kołyszą się, podwodne pędy falują, a liście podążają za taflą.
  Siedliska uwzględniają brzeg, głębokość i nurt, pozostawiając przerwy.
- Nowe rośliny można zbierać i sadzić. Wodne formy zachowują wodę
  oraz możliwość pływania; pałka dobiera postać do lądu lub płycizny.
- Drzewa i ściółka nie zastępują wody zajętej przez rośliny. Celownik
  rozpoznaje także górną część wysokich pędów.
- Roślinność pojawia się w nowych i nietkniętych fragmentach światów
  realistycznych. Zapisane fragmenty zmienione przez gracza nie są
  regenerowane; rośliny można tam dosadzić ręcznie.
- Wersja 0.26.0 wspólna dla Windowsa i Androida. Przygotowana w PR;
  publikacja w `voxel-game-wydania` następuje przez workflow po scaleniu.

## 0.25.1 - Naturalne koryta i ujścia rzek

Naprawy generacji terenu — PR #52.

- Usunięte dawne suche szczeliny przypominające opuszczone koryta.
  Doliny i górskie żleby pozostają.
- Ujścia nie usypują piaszczystych wałów w morzu. Rzeka łączy się
  z istniejącą taflą wody.
- Jezioro zalewa tylko połączony obszar od swojego dna. Suche przejścia
  do odpływu nie stają się już łańcuchem prostokątnych basenów;
  prowadzi przez nie ciągłe koryto rzeczne.
- Wpływ jeziora na pobliskie wzgórza wygasa według odległości od brzegu,
  bez prostokątnych spłaszczeń otaczającego terenu.
- Gracz wczytany wewnątrz podniesionego terenu trafia do najbliższego
  wolnego miejsca nad nim. Budowle, wykopy i wolne pozycje w jaskiniach
  pozostają bez zmian.
- Poprawki dotyczą nowych i nietkniętych obszarów istniejących światów.
  Zapisane fragmenty zmienione przez gracza nie są regenerowane.
- Wersja 0.25.1 wspólna dla Windowsa i Androida. Po scaleniu PR workflow
  „Aplikacje (komputer i telefon)” przygotuje wydanie w `voxel-game-wydania`.
  Sam PR nie publikuje aktualizacji.

---

## 0.25.0 - Spójne cienie i teren do 800 kratek

Drugi etap oświetlenia — PR #51.

- Trzy skale cieni: szczegółowe przy graczu, pośrednie i dalekie.
  Zasięg obejmuje około 800 kratek z zapasem na płynne wygaszenie.
- Dalekie góry zasłaniają słońce również blisko gracza, na postaci,
  przedmiocie w ręce i w smugach światła. Niskie słońce nie obcina już
  pionowego obszaru dalekiej mapy.
- Gęstszy uproszczony teren do około 800 kratek w średniej i wysokiej
  jakości; dalszy horyzont pozostaje dostępny do 8192 kratek domyślnie.
  Pełne, interaktywne bloki zachowują osobny zasięg z ustawień.
- Dalekie mapy powstają stopniowo, w ograniczonych porcjach, i trafiają
  do obrazu dopiero po zakończeniu. Woda i sztuczne łączenia kafelków
  nie rzucają już fałszywych cieni.
- Przygotowanie materiału wody podczas ładowania świata ogranicza
  przycięcie przy pierwszym dotarciu nad jezioro lub rzekę.
- Panel diagnostyczny F3 odświeża się pięć razy na sekundę, ograniczając
  obciążenie interfejsu także przy włączonych narzędziach dostępności.
- Wersja 0.25.0 wspólna dla Windowsa i Androida. Po scaleniu PR workflow
  „Aplikacje (komputer i telefon)” opublikuje `v0.25.0` w
  `voxel-game-wydania` z plikami automatycznej aktualizacji.
  Przygotowanie PR nie publikuje jeszcze aktualizacji.

---

## 0.24.0 - Wspólne światło i materiały

Pierwszy etap spójnego oświetlenia bliskiego i dalekiego terenu — PR #50.

### Zmiany

- Atmosferyczne oświetlenie jest domyślne we wszystkich światach. Opcja
  „Klasyczny” zachowuje wcześniejsze zasady i pozostaje dostępna do porównania.
- Bloki, modele, odłamki i daleki teren korzystają ze wspólnych zasad
  liniowego koloru. Światło otoczenia, lamp i emisja dodają się do siebie.
- Przyciemnienie zakamarków jest oddzielone od dostępu do nieba i emisji;
  nie nakłada drugiego cienia na bezpośrednie światło słoneczne.
- Daleki teren korzysta z kolorów właściwych tekstur powierzchni, także
  budowli i paczek bloków. Materiał nie zawiera już dodatkowego,
  wypalonego przyciemnienia boków w trybie atmosferycznym.
- Odłamki zachowują kolor lamp i brak światła w ciemnym pomieszczeniu.
- Zasięg widoku i cieni pozostaje bez zmian. Dalekie lampy, rozszerzenie
  światła odbitego i nowe właściwości wody/liści należą do następnych etapów.

### Wydanie

- Wersja 0.24.0 wspólna dla Windowsa i Androida; kod Androida: 2400.
- Po scaleniu PR workflow „Aplikacje (komputer i telefon)” przygotuje
  `v0.24.0` w `voxel-game-wydania` z instalatorem, APK i plikami aktualizacji.
  Przygotowanie PR nie publikuje jeszcze aktualizacji.

---

## 0.23.1 - Poprawki światła i cieni

Przygotowane do wydania: poprawki z PR #47 i #48,
które nie weszły do pobieralnej wersji 0.23.0.

### Poprawki

- Usunięto nakładanie klasycznego zmierzchu na nową atmosferę. Księżyc
  i słabe tło nocne są osobnymi składowymi.
- Widoczny fragment tarczy Słońca dostarcza światło aż do pełnego zachodu.
  Wiązka i cienie korzystają ze wspólnego kierunku tego fragmentu.
- W modelu atmosferycznym zamknięte pomieszczenie bez źródeł może być
  całkowicie ciemne; lampy zachowują światło i kolory. Przełączanie modeli
  nie przebudowuje chunków, klasyczne minimum jasności pozostaje dostępne.

- Usunięto podwójne wygaszanie słonecznych cieni przy horyzoncie w modelu
  atmosferycznym. Słabnie sama wiązka światła; blok nadal ją przesłania.
  Klasyczny model, Księżyc i płynne przyciemnienie wnętrz zachowują swoje
  dotychczasowe działanie.

### Wydanie

- Wersja 0.23.1 wspólna dla Windowsa i Androida; kod wersji Androida: 2301.
- Po scaleniu PR workflow „Aplikacje (komputer i telefon)” buduje
  i publikuje `v0.23.1` w `voxel-game-wydania`: instalator Windows,
  APK, paczkę aktualizacji Androida i pliki automatycznych aktualizacji.

---

## 0.23.0 - Laboratorium światła (2026-10-28)

Eksperyment z PR #45, wydany jako aktualizacja Windows i Androida.

### Zmiany

- Eksperymentalne światło atmosferyczne: tłumienie wiązki RGB, cieplejsze
  Słońce przy horyzoncie, rozproszone światło zmierzchu i półkule nieba/gruntu.
- Osobny generator „Laboratorium światła” z powtarzalnymi stanowiskami,
  przełączanie A/B w ustawieniach i przez `/swiatlo model`.
- Domyślnie eksperyment działa tylko w laboratorium; stare światy zachowują
  klasyczne oświetlenie. Testy modelu, generatora i integracji WebGL2.

### Jak wypróbować
- Utwórz świat typu „Laboratorium światła”, najlepiej w trybie kreatywnym.
- Porównuj modele w Ustawienia → Obraz → Model światła lub komendami
  `/swiatlo model atmosfera` i `/swiatlo model klasyczne`.
- Instrukcja i ograniczenia pierwszej wersji: [eksperyment światła](docs/eksperyment-swiatla.md).

---

## 0.22.0 - Wspólny panel ekwipunku (2026-10-27)

### Zmiany
- Biały i jasnoszary ekwipunek z jedną wspólną ramką dla zapasów,
  postaci, wytwarzania i księgi przepisów.
- Pasek dziewięciu przedmiotów wyrównany z kolumnami zapasów; postać
  i siatka wytwarzania znajdują się nad przedmiotami.
- Układ dostosowany do szerokości i wysokości okna, z przewijaniem
  zamiast zmniejszania miejsc do nieczytelnych rozmiarów.
- Osobna paleta kolorów ekwipunku i podpowiedzi, którą przyszłe motywy
  mogą nadpisywać bez zmiany układu ani zasad przenoszenia przedmiotów.

---

## 0.21.1 - Poprawki ekwipunku i lotu (2026-10-27)

Poprawki z pull requesta #42 oraz wcześniejsze poprawki zbioru owoców
i księgi przepisów.

### Poprawki
- Owoce zostają na roślinie, gdy w ekwipunku brakuje na nie miejsca.
- Lista „Tylko możliwe” w księdze przepisów odświeża się po zmianach
  zawartości ekwipunku i siatki wytwarzania.
- Przedmioty trzymane na kursorze nie znikają po zapisaniu i wczytaniu
  świata, również przy pełnym ekwipunku.
- Zniszczenie podpory oddaje także przedmioty z odpadających dekoracji.
  Brak miejsca na wszystkie łupy blokuje niszczenie bez utraty bloków.
- Zapis świata zachowuje włączony lot, także w trybie Przygoda po
  użyciu `/latanie`.

---

## 0.21.0 - Biomy (2026-10-26)

Pull request #41.

### Nowe
- **Biomy** w terenie realistycznym (`docs/biomy.md`): **łąka**, **las
  liściasty**, **buczyna**, **brzezina**, **bór sosnowy**,
  **świerczyna**, **hala**, **skaliste góry**, **ośnieżone szczyty**,
  **mokradła**, **plaża i wydmy**. Biom wynika z wysokości, klimatu,
  wody w pobliżu i pola lasów; każdy ma swój wierzch ziemi (ściółka,
  mech, błoto, żwir, śnieg), rośliny, krzaki owocowe i drzewa.
  - Granice biomów są poszarpane, drzewa na granicach się przeplatają.
  - **Wydmy** na niektórych płaskich wybrzeżach.
  - **Kolor trawy** zmienia się z klimatem (cieplej - żółciej,
    chłodniej i wilgotniej - sinawo, w górach bledziej) - tylko zielone
    piksele, także na dalekim terenie.
  - Daleki teren: ośnieżone szczyty, trawa w kolorze klimatu, korony
    drzew biomu.
- **Nowe bloki:** śnieg i warstwa śniegu (nowy dźwięk - skrzypiący
  śnieg), mech i kępki mchu, trzcina, wrzos, krokus, piaskownica
  (trawa wydmowa), **borówka** (krzak owocowy, owoce: borówki).
- **Nowe drzewa** (paczki drzew): **olcha czarna** i **wierzba biała**
  na mokradłach, z przedmiotami (szyszeczki olchy, bazie). Paczki drzew
  mogą rosnąć w wybranych biomach (`"biomy"` w `gdzieRosnie`); jabłonie
  rosną teraz na łąkach i w lasach liściastych.
- Trzcina, wrzos i piaskownica rosną też na piasku.
- Przepisy: śnieg ↔ warstwy śniegu, mech ↔ kępki mchu, niebieska lampa
  także z borówek, fioletowa - z wrzosu i krokusów.
- `/biom` (biom pod graczem), `/biom lista`, `/biom znajdz <biom> [tp]`,
  `/mapa biomy`; `/teren` pokazuje biom.
- Osiągnięcia: *Borówkowy język*, *Turysta* (wszystkie biomy), *Dach
  świata* (ośnieżony szczyt); *Pełne kosze* - z borówkami.

### Zmiany
- Numery bloków: bloki gry mają też numery 240-255, paczki drzew
  100-239.
- W istniejących światach realistycznych nietknięte chunki dostają
  biomy (zmienione przez gracza zostają).

---

## 0.20.0 - Paczki tekstur w dowolnej rozdzielczości (2026-10-26)

Pull request #40.

### Nowe
- **Paczki tekstur** - zakładka **Ustawienia → Tekstury**: wczytanie
  własnej paczki (plik `.zip`; na telefonie - systemowe okno wyboru
  pliku), rozdzielczość w grze, powrót do oryginalnych tekstur, szablon.
  - Tekstury w paczce mogą mieć **dowolną rozdzielczość** (np. 1254 x
    1254) - gra skaluje je do rozdzielczości w grze: automatycznie (jak
    paczka) albo wybranej (16-512); najwyżej 512 x 512 na komputerze
    i 256 x 256 na telefonie (pamięć karty graficznej).
  - Duże tekstury mają **mipmapy** (pomniejszone kopie dla dalekich
    bloków, każdy kafelek osobno) - nie migoczą z daleka.
  - Bloki, rośliny, przedmioty, drzewa z paczek drzew, pęknięcia
    i księżyc; czego paczka nie ma - zostaje oryginalne. Ikonki
    i kolory dalekiego terenu liczą się z paczki.
  - Paczka zapisuje się w grze (przeskalowane tekstury też - start
    jest szybki); zmiana działa po ponownym uruchomieniu gry (świat
    zapisuje się przedtem).
- **Szablon paczki** z oryginalnymi teksturami (każda w osobnym pliku,
  opis: który plik to który blok): folder `paczka-tekstur-szablon/`
  i `Voxel-Game-paczka-tekstur.zip` w każdym wydaniu; tworzy go
  `tools/paczka_tekstur.py`.
- `/tekstury [wczytaj | rozdzielczosc | oryginalne | szablon | lista]`.
- Osiągnięcie *Nowe szaty* - zagraj z własną paczką tekstur.
- **Aktualizacje automatyczne** - ustawienie (Ustawienia → Inne,
  w aplikacji na komputer i na telefon): wyłączone - gra tylko pokazuje
  nową wersję z przyciskiem *Pobierz* (`/aktualizacja pobierz`).

---

## 0.19.0 - Aplikacja na telefon aktualizuje się sama (2026-10-26)

Pull request #39.

### Nowe
- **Aktualizacje na telefonie** - jak w aplikacji na komputer: przy
  uruchomieniu (i co 3 godziny) gra sprawdza wydania na GitHubie i sama
  pobiera nową wersję w tle. Stan widać na ekranie tytułowym (lewy dolny
  róg), a gotową aktualizację - także na czacie w trakcie gry.
  - **Nowa wersja gry** (pliki gry, ok. 2 MB) pobiera się sama
    i włącza przy następnym uruchomieniu albo od razu (*Uruchom ponownie
    teraz* - świat zapisuje się przedtem). Bez instalowania.
  - **Nowa aplikacja** (gdy zmieni się część na telefon) - przez Wi-Fi
    pobiera się sama, na danych komórkowych po stuknięciu *Pobierz*;
    *Zainstaluj* - Android zapyta o zgodę (za pierwszym razem trzeba
    zezwolić grze na instalowanie aplikacji).
  - Zepsuta wersja nie blokuje gry: po dwóch nieudanych uruchomieniach
    aplikacja wraca do wersji wbudowanej.
- `/aktualizacja` - wersja i stan; `sprawdz`, `pobierz`, `instaluj`,
  `wroc` (na komputerze - stan i `instaluj`).
- W wydaniach obok `.apk`: paczka z plikami gry
  (`Voxel-Game-<wersja>-android-www.zip`) i `android-latest.json`.

### Uwaga
- Wersję 0.19.0 trzeba na telefonie zainstalować jeszcze ręcznie (nowy
  `.apk` z wydań na starym) - kolejne przyjdą same.

---

## 0.18.0 - Rzeki, jeziora i nurt (2026-10-26)

Pull request #38.

### Nowe
- **Rzeki** (teren realistyczny). Zaczynają się w źródłach - częściej
  w górach i na wyżynach - i spływają zawsze w dół, dnem dolin (wzdłuż
  spadku terenu, nie w poprzek zbocza), aż do morza albo do jeziora.
  Rzeki, które się spotkają, płyną dalej razem i są coraz szersze
  (od ~3 do ~9 bloków). Na płaskim terenie meandrują, na spadkach płyną
  prosto. Poziom wody nigdy nie rośnie w dół rzeki - tam, gdzie spada
  o blok, jest mały próg.
- **Jeziora** - w zagłębieniach terenu (także w górach, między
  szczytami), z płaską taflą na poziomie przelewu. Rzeka wpływa do
  jeziora równo z taflą i wypływa z niego przelewem; zagłębienie, które
  nie ma odpływu, jest jeziorem, w którym rzeka się kończy. Morze ma
  zawsze jeden poziom.
- **Bez zalewisk i ścian wody**: przy rzece wzgórza się wygładzają,
  brzegi opadają łagodnie (w górach stromiej), tuż przy korycie brzeg
  jest blok nad wodą. Przy jeziorze teren obok wody nie schodzi poniżej
  tafli (przy przelewie jest próg), a rzeka dochodzi do jeziora równo
  z taflą i dopiero dalej łagodnie opada. Dno z piasku (w górach ze
  żwiru), brzegi z trawy, drzewa nie rosną w wodzie ani na samym
  brzegu.
- **Nurt**: woda w rzece płynie w dół rzeki - wolno na płaskim, szybko
  w górach. Nurt niesie gracza (tym mocniej, im głębiej jest w wodzie),
  a tekstura wody płynie w jego stronę.
- `/rzeka` (nurt i dokąd płynie stąd woda), `/rzeka znajdz tp`,
  `/rzeka jezioro tp`, `/rzeka nurt 0-3`, `/rzeka statystyki`,
  `/teren znajdz rzeka | jezioro`; rzeki i jeziora na mapie (`/mapa`)
  i w dalekim terenie.
- Osiągnięcie *Spływ* - daj się ponieść nurtowi rzeki przez 100 bloków.

### Poprawki
- Woda przy granicy zasięgu widzenia: bez jasnego pasa wzdłuż końca
  prawdziwych chunków (przez wodę było tam widać niebo - pod nią nie
  ma już dna), bez szczeliny między bliską a daleką wodą (daleka woda
  jest na wysokości powierzchni bliskiej), a daleki teren jest
  wycinany dokładnie tam, gdzie są narysowane prawdziwe chunki (co do
  chunka).
- Z góry, na końcu zasięgu widzenia, między drzewami nie widać już
  dziur z niebem - daleki teren ma tam ścianki koron (i wody) zwrócone
  do prawdziwych chunków.

---

## 0.17.0 - Kanciasty daleki teren do 16 384 bloków (2026-10-25)

Pull request #37.

### Nowe
- **Daleki teren jest kanciasty, jak bloki.** Zamiast gładkiej,
  rozmytej siatki - kratki (słupki) z płaskim wierzchem w kolorze
  trawy, skały, piasku, wody albo koron drzew i z pionowymi ściankami
  tam, gdzie teren schodzi niżej. Tuż za zasięgiem widzenia kratka ma
  1 blok, dalej 2, 4, 8... aż do 128 bloków - rozdzielczość maleje
  z odległością, ale teren zostaje kanciasty. Każda kratka ma trochę
  inną jasność (jak tekstura z daleka), ścianki są u dołu ciemniejsze,
  a ścianki trawy u góry zielonkawe.
- **Daleki teren sięga do 16 384 bloków** (było 4096), domyślnie 8192
  (na telefonie 1024). Dwa razy dalszy horyzont to tylko jeden poziom
  kratek więcej, więc 16 384 bloków kosztuje niewiele więcej niż 4096.
- **Daleki teren liczą osobne wątki przeglądarki** (1-3, zależnie od
  procesora) - wysokości i siatki kratek powstają obok gry, więc
  nie zabierają czasu klatkom. `/horyzont` pokazuje, ile wątków liczy.
- Ustawienie **Szczegóły dalekiego terenu**: *niskie* (większe kratki,
  ~2x mniej trójkątów - na telefonie domyślnie), *średnie*, *wysokie*
  (drobniejsze kratki); `/horyzont szczegoly niskie | srednie | wysokie`.
- `/horyzont lod` koloruje kafelki według wielkości kratki (od 1 do 256
  bloków).

### Zmiany
- **Światło odbite jest eksperymentalne i domyślnie wyłączone** - na
  dworze dawało świecący krąg wokół gracza. Można je włączyć
  w ustawieniach albo `/swiatlo odbite wl`; poprawka - później.
- Przy pierwszym uruchomieniu nowej wersji ustawienia *Światło odbite*
  i *Daleki teren* wracają do nowych wartości domyślnych (raz - potem
  zostaje to, co ustawisz).
- W zasięgu prawdziwych chunków daleki teren jest wycięty, a nie
  zapadnięty pod ziemię - nigdzie nie wystaje spomiędzy prawdziwych
  drzew ani przez wykopane dziury (to samo w dalekiej mapie cieni).

---

## 0.16.0 - Światło odbite, budulec i dalekie cienie (2026-10-25)

Pull request #36.

### Nowe
- **Światło odbite - światło „wlewa się” do pokoju.** Słońce, które
  wpadnie przez okno, nie zostaje na podłodze: oświetlona podłoga
  i ściany świecą dalej w kolorze swojej tekstury i rozjaśniają cały
  pokój, słabnąc z odległością. Jasne ściany oddają dużo światła
  (i odbijają je dalej), ciemne - mało, więc to, z czego zbudujesz dom,
  zmienia jego wnętrze. Liczone w tle, po kawałku (nie przycina gry);
  model gracza i ręka też je dostają. Ustawienie *Światło odbite*.
- **Budulec, który inaczej odbija światło** (kategoria *Budulec*):
  tynk wapienny (biały - jasny pokój), tynk ochrowy (ciepły), terakota
  (czerwonawe światło), polerowany kamień (gładki, odbija najwięcej)
  i ciemne deski (pochłaniają światło - pokój jest mroczny). Przepisy:
  wapień + piasek, tynk + glina, 4 x glina, 4 x kamień, deski + bazalt.
  Nowe pole bloku `reflect` - jak mocno odbija światło.
- **Dalekie cienie** (jakość cieni *Dalekie*, domyślna na komputerze):
  druga mapa cieni na 512 bloków wokół gracza, razem z dalekim terenem -
  o wschodzie i zachodzie góry rzucają długie cienie na doliny, a słońce
  chowa się za grzbietem. Rysowana rzadko i po kawałku, do drugiej
  tekstury - nie przycina gry. Promienie światła sięgają z nią dalej.
- **Trawa i kwiaty rzucają cienie** - drobne, pikselowe.
- `/demo dom` - cztery pokoje z różnego budulca obok siebie, każdy
  z oknem od strony słońca. `/swiatlo odbite wl | wyl`, `/swiatlo`
  pokazuje światło odbite przy głowie; `/cienie dalekie`; w `/ustaw`:
  `swiatlo-odbite`.
- Osiągnięcie *Projektant wnętrz* - postaw każdy z pięciu budulców.

### Zmiany
- W pomieszczeniach światło nieba wpadające przez otwory jest słabsze
  (wnętrze oświetla głównie światło odbite).
- Promienie światła są wyraźniejsze.

---

## 0.15.0 - Cienie słońca i promienie światła (2026-10-24)

Pull request #35.

### Nowe
- **Pikselowe cienie słońca i księżyca** (jak „Vibrant Visuals”
  w Minecrafcie). Drzewa, budowle i gracz rzucają cienie, które idą za
  słońcem: rano i pod wieczór długie, w południe krótkie, w jasną noc
  cienie rzuca księżyc. Brzeg cienia idzie po pikselach tekstury bloku
  (16 na blok), a pod drzewem z ładnymi liśćmi leżą plamki słońca.
  Cienie są do 64 bloków od gracza (ustawienie *Dokładne*) albo do 32
  (*Zwykłe*).
- **Słońce wpada przez okna**: światło słońca dochodzi tylko tam, dokąd
  sięgają jego promienie, więc przez okno do ciemnego pokoju wpada jasna
  plama słońca, a w środku jest ciemniej niż na dworze. Z cieniami
  słońce świeci mocniej, a cienie i wnętrza są wyraźniej ciemniejsze.
- **Promienie światła w powietrzu**: widoczne snopy światła przez okna
  i między drzewami, mocniejsze o wschodzie i zachodzie, blask wokół
  słońca, gdy patrzy się pod słońce; nocą słabe, w kolorze księżyca.
  W ciemnym pomieszczeniu są wyraźniejsze (oczy przyzwyczajone do
  ciemności).
- **Cień gracza** - także w widoku z oczu (widać go, patrząc pod nogi),
  a model i ręka ciemnieją, gdy gracz wejdzie w cień.
- Ustawienia *Cienie słońca* (wyłączone / zwykłe / dokładne) i *Promienie
  światła* w zakładce *Obraz*; na telefonie i w trybie ziemniaka
  domyślnie wyłączone.
- Komendy `/cienie` (stan, `/cienie dokladne | zwykle | wyl`,
  `/cienie promienie wl | wyl`) i `/demo okno` (ciemny pokój z oknami od
  strony słońca); w `/ustaw`: `cienie-slonca`, `promienie`. Stan cieni
  w debugu (F3).
- Osiągnięcia *Złota godzina* (popatrz na zachodzące słońce) i *Promyk
  słońca* (stań w plamie słońca pod dachem).

### Zmiany
- Animacja kopania w widoku z oczu: ręka (i narzędzie) macha szerokim
  łukiem w górę i do środka ekranu, a przy trzymanym przycisku robi
  jedno machnięcie na każde uderzenie (bez przerw).
- Poprawka: po wyjściu ze świata w pamięci karty graficznej zostawała
  mała tekstura z kośćmi modelu gracza.

---

## 0.14.0 - Paczki drzew i jabłoń (2026-10-23)

Pull requesty #33 i #34.

### Nowe
- **Paczki drzew - nowe gatunki bez programowania.** Folder
  w `assets/drzewa/` to jeden gatunek: tekstury PNG 16 x 16, opis
  `drzewo.json` i kształt drzewa narysowany literkami (warstwy od dołu
  do góry w pliku `.txt`) albo jeden z gotowych kształtów (kula,
  stożek, parasol, kolumna). Gra przy starcie sama robi z paczki bloki
  (pień, okorowany pień, deski, liście, sadzonka, opadłe liście i do
  dwóch odmian liści), przedmioty (np. owoce, które posadzone dają
  sadzonkę), ikonki, przepisy (deski, opadłe liście i własne
  z `drzewo.json`), drzewa z sadzonek i w lesie - tam, gdzie pasuje
  im klimat. Tekstury trafiają do atlasu same (bez wklejania do
  `terrain.png`). Paczka z błędem jest pomijana, a gra mówi na czacie,
  co poprawić. Instrukcja krok po kroku: `docs/drzewa-paczki.md`.
- **Odmiany liści z owocami**: PPM zbiera owoce, a po zbiorze owoce
  **odrastają** (liście "po zbiorze" po pewnym czasie znów są z owocami).
- **Jabłoń domowa** (`assets/drzewa/jablon/`) - przykładowa paczka:
  krótki pień, konary i szeroka korona w trzech rozmiarach, liście
  z jabłkami (jabłka odrastają po ok. 10 minutach), jabłko do
  posadzenia, deski jabłoniowe, opadłe liście; rośnie w ciepłych lasach
  na nizinach. Jabłko z lampą daje czerwoną lampę.
- `python tools/nowe_drzewo.py <nazwa>` - zakłada paczkę z teksturami
  zastępczymi w stylu gry, szablonami kształtu i wolnymi numerami
  bloków; `node tools/drzewa.mjs` - dopisuje paczki do listy, nadaje
  numery i sprawdza je jak gra (`pokaz <drzewo>` - warstwy drzewa
  w konsoli).
- Akcja **Drzewa (paczki)** na GitHubie: folder drzewa wgrany do
  repozytorium (także przeciągnięty na stronie GitHuba) sam trafia na
  listę, dostaje numery bloków, jest sprawdzany, a wiki się odświeża.
- Komenda `/drzewa paczki` (wczytane paczki i ich błędy); `/drzewa
  posadz`, `aleja`, `znajdz` znają drzewa z paczek.
- Osiągnięcie *Sadownik* - zbierz owoce z drzewa owocowego.

### Zmiany
- Atlas tekstur składa się w grze z `terrain.png` i tekstur paczek
  (przy wielu paczkach ma 32 wiersze zamiast 16); ikonki bloków rysują
  się z tego samego obrazka.
- Wiki: bloki i przedmioty z paczek (z ikonkami i folderem paczki).
- Aplikacje: próbny instalator i `.apk` z pull requestów leżą w Actions
  2 dni zamiast 14 (darmowe 0,5 GB miejsca na miesiąc), a brak miejsca
  na nie nie zatrzymuje już publikacji wydania.

---

## 0.13.0 - Wytwarzanie, narzędzia i porządki (2026-10-19)

Pull request #32.

### Nowe
- **Wytwarzanie (crafting) w ekwipunku** - siatka 2 x 2 obok miejsc
  ekwipunku i wynik ze strzałką. Składniki układa się jak w Minecrafcie:
  przepisy z kształtem (można je przesuwać po siatce i odbijać
  w poziomie) i bez kształtu (obojętne, gdzie leżą). Klik na wyniku -
  wyrób pod kursor (kolejny klik dokłada), **Shift + klik** - wytwarza,
  ile się da, prosto do ekwipunku. Składniki z siatki wracają do
  ekwipunku po zamknięciu okna.
- **Księga przepisów** (przycisk 📖 *Przepisy*) - wszystkie przepisy
  z kategoriami, wyszukiwaniem i filtrem *Tylko możliwe*. Klik układa
  składniki w siatce (kolejny klik - jeszcze jeden komplet, Shift - ile
  się da). Gdy brakuje składników, w siatce widać półprzezroczysty
  przepis, a podpowiedź pokazuje, czego brakuje (✔ / ✖). Na telefonie
  księga otwiera się w miejscu ekwipunku, a stuknięcie w wynik wkłada
  wyrób prosto do ekwipunku.
- **22 przepisy**: deski z pni (6 gatunków, także z okorowanych),
  patyki, siekiera, kilof, łopata, lampa (lepidolit + żywica + kora
  brzozowa), cztery kolorowe lampy (lampa + mak / truskawki / chili,
  koniczyna / pokrzywa / paproć, chaber, jeżyny), wieniec świerkowy,
  opadłe liście buka i dębu, piaskowiec z piasku, ziemia kamienista,
  czarnoziem i ściółka leśna.
- **Nowe przedmioty**: patyk, **kilof** (skały 3 razy szybciej)
  i **łopata** (ziemia, piasek, żwir, błoto 3 razy szybciej). Siekiera
  dalej przyspiesza drewno i okorowuje pnie.
- **Kategorie** bloków i przedmiotów: Ziemia, Skały, Drewno, Rośliny,
  Owoce i nasiona, Światło, Ozdoby, Narzędzia i surowce - w zakładce
  *Wszystkie bloki* (przyciski z ikonkami), w księdze przepisów i w wiki.
  Lista bloków w trybie kreatywnym jest ułożona według kategorii.
- Komendy **`/przepisy`** (jak zrobić rzecz i do czego się przydaje,
  `lista`, `moge`) i **`/wytworz <przepis> [ile]`** (wytwarzanie
  z ekwipunku na skróty).
- Osiągnięcia: *Złota rączka* (pierwsze wytworzenie), *Kolorowe
  światła* (kolorowa lampa), *Komplet narzędzi* (siekiera, kilof
  i łopata).
- Dźwięk wytworzenia (dwa stuknięcia i dzwoneczek).
- **Wiki gry** (`docs/wiki/`) i ta historia zmian. Strony z blokami,
  przedmiotami, przepisami i osiągnięciami generuje
  `python tools/wiki.py` prosto z kodu gry (z ikonkami).

### Zmiany
- `/kopanie` pokazuje czas kopania każdym pasującym narzędziem
  (kilofem, łopatą, siekierą).
- Porządki w kodzie: usunięte nieużywane powtarzanie przycisków
  dotykowych (kopanie działa teraz przez trzymany przycisk).

### Poprawki
- Kopanie przy pełnym ekwipunku: napis *Ekwipunek pełny* pojawiał się
  w każdej klatce trzymanego LPM - teraz raz na sekundę.

### Dla twórców
- Przepisy: `src/crafting/recipes.js` (opis pól na początku pliku),
  logika: `src/crafting/Crafting.js`. Literówka w przepisie = błąd od
  razu przy starcie gry.
- Narzędzia: `TOOL_MATERIALS` i `TOOL_SPEED` w `src/config.js`
  (zamiast `AXE_SPEED`), `getBestTool()` w `BlockRegistry.js`.
- Kategorie: `src/items/categories.js` (dobierają się same, blok
  albo przedmiot może podać własną: pole `category`).
- Ikonki narzędzi: `tools/tekstury_narzedzi.py` (wiersz 9 atlasu).

---

## 0.12.0 - Widok z oczu (2026-10-18)

Pull request #31.

### Nowe
- **Ręka i przedmiot w ręce** z oczu gracza: pusta ręka ze skórki
  (z rękawem), blok obrócony jak w Minecrafcie, przedmiot głowicą
  w głąb ekranu, roślina. Machnięcie, wyjęcie przy zmianie przedmiotu,
  kołysanie przy chodzeniu, oddech, spóźnianie się za obrotem kamery.
  Ręka nigdy nie wchodzi w ścianę i jest oświetlona jak świat.
- **Kołysanie widoku** przy chodzeniu (przy biegu mocniej) i ugięcie
  kamery po upadku z wysoka.
- **Kopanie w trybie przygody**: trzymany LPM, uderzenia co 0,25 s,
  blok pęka w 10 etapach i znika po czasie kopania (ziemia ~0,6 s,
  drewno 2 s, kamień 2,2 s, granit i bazalt 2,8 s, meteoryt 4,5 s,
  rośliny od razu; siekierą drewno 3 razy szybciej). Puszczony LPM
  albo inny blok - od nowa.
- **Odłamki** w kolorach tekstury bloku przy uderzeniach i rozbiciu.
- W trybie kreatywnym trzymany LPM niszczy blok za blokiem.
- Ustawienia *Ręka w widoku z oczu* i *Kołysanie przy chodzeniu*,
  komenda `/kopanie`, osiągnięcia *Ostrze w ruch* i *Prawie robi
  różnicę* (sekret).

---

## 0.11.0 - Drzewa i lasy (2026-10-18)

Pull request #30.

### Nowe
- **Sześć gatunków drzew**: świerk pospolity, sosna zwyczajna, buk
  zwyczajny, lipa drobnolistna, dąb szypułkowy, brzoza brodawkowata.
  Każdy ma pień, okorowany pień, deski, liście (igliwie) i sadzonkę.
- **Dodatki**: szyszki świerka i sosny, żywica (PPM na pniu sosny
  z żywicą), górny pień sosny, orzeszki bukowe, opadłe liście buka
  i dębu, kwitnące liście lipy (PPM - kwiat lipy), żołędzie, kora
  brzozowa, wieniec świerkowy (wisi na boku bloku).
- **Siekiera** - PPM na pniu okorowuje go (z brzozy spada kora).
- **Lasy w terenie realistycznym** - gatunek z klimatu (świerk
  w górach i na zimno, sosna na sucho, buk na wyżynach, lipa i dąb na
  ciepłych nizinach, brzoza nisko i wilgotno), ok. 1/3 lądu. Korony
  widać też w dalekim terenie i na kuli Ziemi z kosmosu, `/mapa lasy`.
- Liście z prześwitami, światło słabnie pod koroną; ustawienie *Liście
  drzew: ładne / szybkie*.
- **Sadzenie i wzrost**: sadzonki, szyszki, orzeszki, żołędzie i kwiat
  lipy wyrastają w drzewo średnio po 5 minutach.
- Dźwięk drewna, komenda `/drzewa`, osiągnięcia *Drwal*, *Brzozowy
  papirus*, *Leśniczy*, *Z małego ziarenka*.

---

## 0.10.0 - Nowe tekstury i miękkie dźwięki (2026-10-18)

Pull request #29.

### Zmiany
- **Tekstury wygładzone i wycieniowane** - 26 bloków (ziemie, skały,
  piasek, żwir, lepidolit, meteoryt, lampy) narysowanych od nowa
  w jednym stylu: faktura ze światłem z lewej góry, bez przypadkowego
  szumu, bez szwów między blokami (`tools/tekstury.py`).
- **Miękkie, ciche dźwięki bloków** - bez syczących wysokich tonów,
  6 wersji kroków.

---

## 0.9.1 - Telefon: dotyk zawsze działa (2026-10-17)

Pull request #28.

### Poprawki
- W aplikacji na Androida (i na części telefonów) gra próbowała
  przechwycić mysz i stawała na pauzie. Teraz w aplikacji dotyk jest
  zawsze, a w przeglądarce włącza go pierwsze dotknięcie ekranu.
- Testowa aplikacja podpisana stałym kluczem - kolejne wersje
  instalują się na poprzednich.

---

## 0.9.0 - Aplikacja na Androida (2026-10-17)

Pull request #27.

### Nowe
- **Gra jako aplikacja na Androida** (`.apk` w wydaniach): ikonka,
  pełny ekran, zawsze poziomo, ekran nie gaśnie, „wstecz” = pauza,
  działa bez internetu.
- Osiągnięcie *Lokator z ikonką*.

---

## 0.8.0 - Telefon: sterowanie dotykowe (2026-10-17)

Pull request #26.

### Nowe
- **Sterowanie dotykowe**: joystick pod lewym kciukiem (do brzegu -
  bieg), rozglądanie palcem, stuknięcie - postaw, przytrzymanie - kop,
  przyciski skoku, kucania, kopania i stawiania, u góry pauza,
  ekwipunek, czat, osiągnięcia, widok, mapa i pełny ekran.
- Lżejsze ustawienia na telefonie, komenda `/dotyk`, osiągnięcie
  *Kopalnia w kieszeni*.

---

## 0.7.0 - Osiągnięcia (2026-10-17)

Pull request #25.

### Nowe
- **Księga osiągnięć** (klawisz **L**) z czterema rangami (zwykłe,
  rzadkie, bardzo rzadkie, legendarne), punktami, postępem i sekretami.
- Powiadomienia z melodyjką zależną od rangi i żartobliwym komentarzem.
- 17 pierwszych osiągnięć, komenda `/osiagniecia`.

---

## 0.6.0 - Kosmos (sekret) (2026-10-17)

Pull request #24.

### Nowe
- Lot w górę przyspiesza z wysokością - aż do **kosmosu**: świat
  zagina się w kulę Ziemi z prawdziwymi kontynentami, czarne niebo,
  planety, Droga Mleczna w dzień.
- **Powrót jak meteoryt** - powłoka ognia, wstrząs, krater albo
  wielki plusk do wody. Ukryta komenda `/kosmos`.

---

## 0.5.0 - Woda (2026-10-16)

Pull requesty #22 i #23.

### Nowe
- **Przezroczysta woda** z falami i płynącą teksturą, **pływanie**
  (Spacja w górę, Shift - nurkowanie, wyjście na brzeg), mgła i dźwięki
  pod wodą, plusk, fale przy brzegu, animacja żabki.
- Maliny zostały **truskawkami**, a porzeczki - **papryczkami chili**
  (stare nazwy w ekwipunku same się zamieniają).

### Poprawki
- Instalator `.exe` nie trafiał do wydań - teraz wydanie jest
  kompletne (instalator, `latest.yml`), a aktualizacje działają.

---

## 0.4.0 - Krzaki owocowe i dźwięki menu (2026-10-12)

Pull request #21.

### Nowe
- **Krzaki owocowe i leszczyna** - rosną w czterech etapach, PPM
  zbiera owoce, owoc posadzony na ziemi daje sadzonkę, dzikie zarośla
  w terenie.
- Pierwsze **przedmioty** (owoce, orzech laskowy).
- **Dźwięki menu i ekwipunku**, suwak *Menu i ekwipunek*.

---

## 0.3.0 - Dźwięki (2026-10-12)

Pull request #20.

### Nowe
- Kroki, stawianie i niszczenie bloków w ośmiu materiałach (dźwięk
  przestrzenny), lądowanie po skoku, dźwięki meteorytu (huk przelotu,
  uderzenie słychać po błysku, żar).
- Zakładka ustawień *Dźwięk*, komenda `/dzwiek`.

---

## 0.2.0 - Meteoryt jako widowisko (2026-10-12)

Pull request #19.

### Nowe
- Przelot kuli ognia z warkoczem i kanciastymi cząsteczkami, światło
  na terenie, błysk, wstrząs, fala uderzeniowa, deszcz odłamków, krater
  z wałem i osmaloną ziemią, dym i żar po uderzeniu.
- `/meteor pokaz`, `/meteor tempo`.

---

## 0.1.0 - Aplikacja na komputer (2026-10-11)

Pull request #18.

### Nowe
- **Gra jako program na Windowsa** - instalator po polsku, skrót na
  pulpicie, działa bez internetu, **automatyczne aktualizacje**
  z wydań.

### Poprawki
- Klawisz **E** otwierał ekwipunek i od razu go zamykał.

---

## Początki (przed 0.1.0)

Pierwsze dwa dni pracy nad grą - zanim gra dostała numery wersji.

### Ekwipunek, tryby gry i rośliny (#17, 2026-10-11)
- Tryby **przygoda** i **kreatywny**, ekwipunek na 36 miejsc (E),
  zakładka *Wszystkie bloki* z wyszukiwaniem, kosz.
- Nowe ziemie (czarnoziem, ziemia kamienista, ściółka leśna, błoto,
  glina, żwir) i **rośliny** (trawy, paproć, koniczyna, pokrzywa,
  babka, mak, chaber, rumianek, mniszek) kołyszące się na wietrze.

### Gracz (#16, 2026-10-11)
- **Model gracza z 11 stawami**, skórka 64 x 64 (domyślna
  „Wędrowiec”), animacje (chód, bieg, kucanie, skok, lądowanie...),
  **kucanie** (Shift), **bieg** (2 x W albo R), widok z trzeciej
  osoby (**F5**).

### Skały i lepidolit (#15, 2026-10-11)
- Granit, wapień, piaskowiec, łupek i bazalt w warstwach geologicznych,
  **lepidolit** jako rzadki surowiec w żyłach w granicie, `/skaly`,
  przekrój terenu.

### Generator terenu (#14, 2026-10-11)
- Świat wysoki na 128 bloków, typy terenu *Realistyczny* i *Klasyczny*,
  formy terenu (góry, turnie, doliny, płaskowyże...), morze, piasek,
  **mapa terenu** (M), podpowiedzi komend w czacie.

### Tryb ziemniaka (#13, 2026-10-11)
- Prostsza i dużo szybsza grafika dla słabych komputerów.

### Horyzont i zaćmienia (#12, 2026-10-11)
- **Daleki teren** aż po horyzont, **zaćmienia słońca**, zakładki
  ustawień (Obraz, Sterowanie, Inne), `/wydajnosc`.

### Noc, Droga Mleczna i dynamiczne światło (#11, 2026-10-10)
- Noc zależna od fazy księżyca, Droga Mleczna i galaktyki, spadające
  gwiazdy, **meteoryty spadające na ziemię**, światło lampy w ręce.

### Kolorowe światło i czat (#10, 2026-10-10)
- Kolorowe lampy (czerwona, zielona, niebieska, fioletowa), barwa
  światła z nieba, **czat z komendami** (T, /).

### Dzień i noc (#9, 2026-10-10)
- Słońce, **księżyc z fazami**, gwiazdy, doba 20 minut.

### Oświetlenie (#7, #8, 2026-10-10)
- Światło nieba, lampy, cienie w kątach; bezpieczne wyjście ze świata
  z zapisem.

### Pasek bloków i poprawki (#5, #6, 2026-10-10)
- **Pasek bloków** (1-9, kółko, środkowy przycisk - weź blok);
  klikanie nie zatrzymuje już chodzenia.

### Nieskończony świat (#4, 2026-10-10)
- Teren generuje się wokół gracza, granica świata 30 000 bloków.

### Menu, ustawienia i zapis (#1-#3, 2026-10-10)
- **Zapis światów** w przeglądarce, ekran tytułowy, lista światów,
  motywy, pauza, ustawienia (czułość, pole widzenia, zasięg, F3).

### Pierwsza wersja (2026-10-10)
- Świat z chunków, teren, trawa, ziemia, kamień, lampa i lepidolit,
  chodzenie, skakanie, stawianie i niszczenie bloków.
