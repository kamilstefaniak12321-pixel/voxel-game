// Rzeczywiste komponenty GUI w Chrome: motyw, zapis, A/B, układ i interakcje.
// Bez zależności npm. Node >= 22.15; CHROME_BIN lub google-chrome w PATH.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, mkdtemp, rm, writeFile, readdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

async function setupUi(iconNames) {
    const errors = [];
    addEventListener('error', e => errors.push(e.message));
    addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
    const check = (ok, message) => { if (!ok) throw new Error(message); };
    const { Settings } = await import('/src/settings/Settings.js');
    const { UI_THEMES } = await import('/src/config.js');
    const { Menu } = await import('/src/ui/Menu.js');
    const { InventoryScreen } = await import('/src/ui/InventoryScreen.js');
    const { Inventory } = await import('/src/game/Inventory.js');
    const { Hotbar } = await import('/src/ui/Hotbar.js');
    const { Chat } = await import('/src/ui/Chat.js');
    const { PlayerModel } = await import('/src/player/PlayerModel.js');
    const { atlasReady } = await import('/src/rendering/TextureAtlas.js');
    await atlasReady;
    const { loadTextureRegionURL } = await import('/src/rendering/TextureSheets.js');
    const greyTextures = Object.fromEntries(await Promise.all(['planks', 'board', 'frame'].map(async name =>
        [name, await loadTextureRegionURL(`assets/ui/themes/grey-wood/${name}.png`)])));
    const { skinReady } = await import('/src/player/skin.js');
    check(await skinReady !== 'error', 'Nie wczytano skórki gracza');
    const settings = window.settings = new Settings();
    settings.onChange(key => {
        if (key === 'theme') window.themeReady = loadTheme(settings.get('theme'));
        if (key === 'inventoryStyle') document.documentElement.dataset.invStyle = settings.get(key);
    });
    document.documentElement.dataset.invStyle = settings.get('inventoryStyle');
    const icons = new Map(iconNames.map(name => [name, `/docs/wiki/ikony/${name}.png`]));
    const game = { mode: 'adventure', inventory: Inventory.load({}, 'adventure'), model: new PlayerModel(), touchMode: false, settings };
    for (const [index, type, count] of [[0,'pickaxe',1],[1,'axe',1],[2,'shovel',1],[9,'stone',32],[10,'oak_planks',16],[11,'blueberry',8],[18,'grass',24],[19,'stick',12]]) game.inventory.slots[index] = { type, count };
    const screen = new InventoryScreen(icons, { close() { screen.close(); } });
    const hotbar = new Hotbar(document.querySelector('#hotbar'), icons);
    // Tak jak w grze: konstruktor chowa wiersz zamkniętego czatu.
    const chat = new Chat(document.querySelector('#chat'), { submit() {}, cancel() {} });
    chat.close();
    const menu = new Menu(document.querySelector('#menu'), 'Various Roots', { openWorldList() {} }, settings, UI_THEMES);
    const tick = async () => {
        await new Promise(r => requestAnimationFrame(r)); screen.update(); await document.fonts.ready;
        await Promise.all([...document.images].filter(img => img.getAttribute('src')).map(img => img.decode()));
        // Uchwyć gotowy panel po zakończeniu animacji wejścia.
        // Animacje ciągłe, np. migający kursor, nie zatrzymują sprawdzenia.
        const finite = document.getAnimations().filter(animation => animation.playState === 'running'
            && Number.isFinite(animation.effect?.getComputedTiming().endTime));
        await Promise.all(finite.map(animation => animation.finished.catch(() => {})));
        await new Promise(r => requestAnimationFrame(r)); screen.update();
    };
    const theme = async name => { settings.set('theme', name); await window.themeReady; await tick(); };
    const click = element => {
        check(element, 'Brak elementu interakcji');
        element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
    };
    const signature = () => {
        const panel = getComputedStyle(document.querySelector('.inv-panel'));
        const slot = getComputedStyle(document.querySelector('.inv-slot'));
        const hud = getComputedStyle(document.querySelector('.hotbar-slot'));
        return [panel.backgroundImage, panel.borderImageSource, slot.backgroundColor, slot.boxShadow, hud.backgroundColor, hud.boxShadow].join('|');
    };
    const inventory = async (mode = 'adventure', book = false) => {
        screen.close(); menu.hide(); game.mode = mode; screen.tab = mode === 'creative' ? 'blocks' : 'inventory'; screen.book.open = book;
        screen.open(game); hotbar.update(game.inventory.slots.slice(0, 9), 0); await tick();
    };
    const layout = () => {
        const panel = document.querySelector('.inv-panel');
        const rect = panel.getBoundingClientRect();
        check(rect.left >= -1 && rect.right <= innerWidth + 1, `Okno wychodzi poza ekran ${innerWidth}: ${rect.left}..${rect.right}`);
        check(document.documentElement.scrollWidth <= innerWidth + 1, 'Cała strona przewija się poziomo');
        const outset = settings.get('theme') === 'default' && settings.get('inventoryStyle') === 'wood' && innerWidth > 540 && innerHeight > 520 ? 36 : 0;
        check(parseFloat(getComputedStyle(panel).borderImageOutset) === outset, 'Nieprawidłowy zasięg ramy');
        const slots = [...document.querySelectorAll('.inv-hotbar .inv-slot')];
        check(slots.length === 9, 'Nie ma dziewięciu miejsc paska');
        const frame = document.querySelector('.inv-window').getBoundingClientRect();
        check(frame.top >= -1 && frame.bottom <= innerHeight + 1, 'Całe okno z nagłówkiem mieści się na wysokość');
        if (innerWidth < 480) {
            const scroll = document.querySelector('.inv-storage-scroll'), before = scroll.scrollLeft;
            scroll.scrollLeft = scroll.scrollWidth;
            const last = slots.at(-1).getBoundingClientRect(), area = scroll.getBoundingClientRect();
            check(last.right <= area.right + 1 && last.left >= area.left - 1, 'Ostatnia kolumna jest dostępna po przewinięciu telefonu');
            scroll.scrollLeft = before;
        }
        return { width: innerWidth, height: innerHeight, panel: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }, slots: slots.length };
    };
    const titlePresentation = () => {
        const title = getComputedStyle(document.querySelector('#menu .menu-title'));
        const panel = getComputedStyle(document.querySelector('#menu .menu-scene-panel'));
        const play = getComputedStyle(document.querySelector('#menu .screen-title .menu-buttons .menu-button:first-child'));
        check(title.color === 'rgb(238, 232, 220)', 'Tytuł menu zachował stary kolor');
        check(panel.backgroundImage.includes(greyTextures.planks), 'Panel menu nie ma szarych desek');
        check(panel.borderImageSource.includes(greyTextures.frame), 'Panel menu nie ma drewnianej ramy');
        check(panel.opacity === '1', 'Animacja wejścia menu jeszcze trwa');
        check(play.backgroundImage.includes(greyTextures.board), 'Przycisk Gra zachował stare tło');
        check(play.color === 'rgb(38, 36, 32)', 'Przycisk Gra zachował stary kolor tekstu');
        return { title: title.color, panel: 'grey-wood/planks', frame: 'grey-wood/frame',
            opacity: panel.opacity, play: 'grey-wood/board', playText: play.color };
    };
    const tests = [];
    window.uiQA = {
        errors, tests, settings, game, screen, menu,
        async verify() {
            for (const name of ['dolina', 'szlak', 'znaki']) {
                const image = new Image();
                image.src = '/assets/ui/' + name + '.svg';
                await image.decode();
                check(image.naturalWidth > 0, 'Nie wczytano grafiki menu ' + name);
            }
            menu.showTitle();
            await tick();
            const title = document.querySelector('.screen-title .menu-title');
            check(title.offsetHeight < 1.5 * parseFloat(getComputedStyle(title).fontSize),
                'Tytuł łamie się na dwie linie na ekranie komputera');
            const icons = Array.from(document.querySelectorAll('.screen-title .menu-buttons button'),
                el => getComputedStyle(el, '::before'));
            check(icons.length >= 3 && icons.every(s => s.backgroundImage.includes('znaki.svg')) &&
                new Set(icons.map(s => s.backgroundPositionX)).size === icons.length,
                'Każda akcja menu ma własny znak niezależnie od dostępności gry sieciowej');
            menu.showLoading('Przygotowywanie świata…');
            check(document.querySelector('.screen-loading[role="status"] .menu-crest'), 'Brak ekranu wczytywania');
            menu.showTutorialOffer();
            check(document.querySelectorAll('.camp-menu .menu-scene-panel button').length === 3 &&
                !document.querySelector('.scene-menu'), 'Samouczek wstrzymuje grę bez włączania panoramy');
            menu.hide();
            tests.push('Grafika menu, przyciski, wczytywanie i samouczek');
            for (const name of ['planks', 'board', 'frame']) {
                const texture = new Image(); texture.src = greyTextures[name];
                await texture.decode(); check(texture.naturalWidth > 0, `Brak tekstury ${name}`);
            }
            tests.push('Trzy tekstury poprawnie zdekodowane');
            for (const style of ['wood', 'light']) {
                settings.set('inventoryStyle', style); await theme('default'); await inventory(); const before = signature();
                await theme('grey-wood'); const after = signature();
                check(after !== before && after.includes(greyTextures.planks) && after.includes(greyTextures.frame), `Motyw nie objął ekwipunku ${style}`);
                check(getComputedStyle(document.querySelector('.inv-slot')).backgroundColor === 'rgb(53, 51, 48)', `Stary kolor przegródek ${style}`);
                check(getComputedStyle(document.querySelector('.hotbar-slot')).backgroundColor === 'rgb(53, 51, 48)', 'Motyw nie objął HUD');
                check(settings.get('inventoryStyle') === style, 'Motyw nadpisał preferencję ekwipunku');
                const saved = new Settings(); check(saved.get('theme') === 'grey-wood' && saved.get('inventoryStyle') === style, 'Zapis ustawień nie zachował motywu');
                await theme('default'); check(signature() === before, `Powrót do domyślnego nie odtworzył ${style}`);
                tests.push(`A/B i zapis: ${style}`);
            }
            settings.set('inventoryStyle', 'wood'); await theme('grey-wood'); await inventory();
            const item = game.inventory.slots[9];
            click(document.querySelector('[data-kind="slot"][data-index="9"]'));
            check(screen.cursor?.type === item.type && !game.inventory.slots[9], 'Podniesienie stosu nie działa');
            click(document.querySelector('[data-kind="slot"][data-index="12"]'));
            check(game.inventory.slots[12]?.count === item.count && !screen.cursor, 'Odłożenie stosu nie działa');
            const stoneSlot = document.querySelector('[data-kind="slot"][data-index="12"]');
            stoneSlot.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: innerWidth - 10, clientY: innerHeight - 10 }));
            check(!screen.tooltip.hidden && screen.tooltip.textContent.includes('stone'), 'Opis przedmiotu nie działa');
            check(getComputedStyle(screen.tooltip).backgroundColor === 'rgb(48, 46, 42)', 'Opis używa starego motywu');
            const tooltipRect = screen.tooltip.getBoundingClientRect();
            check(tooltipRect.right <= innerWidth && tooltipRect.bottom <= innerHeight, 'Opis wychodzi poza ekran');
            game.inventory.craft[0] = { type: 'oak_log', count: 2 }; screen.refresh();
            check(document.querySelector('.inv-result.ready'), 'Gotowy wynik wytwarzania nie jest wyróżniony');
            click(document.querySelector('.inv-result'));
            check(screen.cursor?.type === 'oak_planks', 'Wytwarzanie nie działa'); screen.returnCursor();
            // Układ 0.77.0: pasek nad ramą, postać | miejsca na ubrania | strefa rzemieślnicza, 4 x 9.
            // 1.27.0: 4 miejsca na ubrania (głowa, tułów, nogi, stopy) i 2 "wkrótce" (plecak, pas), w dwóch kolumnach.
            const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
            check(rect('.inv-bar').bottom <= rect('.inv-panel').top + 1, 'Pasek nie jest nad ramą');
            check(document.querySelectorAll('.inv-equipment .inv-slot[data-kind="equip"]').length === 4 &&
                document.querySelectorAll('.inv-equipment .inv-slot[data-kind="soon"]').length === 2, 'Brak 4 miejsc na ubrania i 2 na później');
            check(document.querySelector('.inv-zone .inv-craft-grid') && document.querySelector('.inv-zone .inv-result'), 'Wytwarzanie nie jest w strefie rzemieślniczej');
            const character = rect('.inv-character'), equipment = rect('.inv-equipment'), zone = rect('.inv-zone'), items = rect('.inv-items');
            check(character.right <= equipment.left && equipment.right <= zone.left, 'Zła kolejność: postać, ubrania, strefa');
            check(Math.abs(zone.height - character.height) < 2 && Math.abs(equipment.height - character.height) < 2, 'Górny rząd ma różne wysokości');
            check(Math.abs(rect('.inv-equipment .inv-slot').left - rect('[data-kind="slot"][data-index="11"]').left) < 1, 'Miejsca na ubrania nie są w trzeciej kolumnie');
            check(zone.right <= items.right + 1 && zone.left >= items.left, 'Strefa wychodzi poza siatkę');
            check(document.querySelectorAll('.inv-items .inv-slot').length === 27 && document.querySelectorAll('.inv-hotbar .inv-slot').length === 9, 'Siatka nie ma 4 x 9');
            const equipSlot = document.querySelector('.inv-slot[data-kind="equip"]'); const kept = game.inventory.slots[12];
            click(document.querySelector('[data-kind="slot"][data-index="12"]')); click(equipSlot);
            check(screen.cursor?.type === kept.type && !game.inventory.equip[0], 'Miejsce na ubranie przyjęło nie-ubranie');
            click(document.querySelector('[data-kind="slot"][data-index="12"]'));
            // 1.27.0: koszula wchodzi na tułów (drugie miejsce), Shift + klik zdejmuje.
            game.inventory.set(13, { type: 'shirt_linen', count: 1 }); screen.refresh();
            click(document.querySelector('[data-kind="slot"][data-index="13"]')); click(document.querySelectorAll('.inv-slot[data-kind="equip"]')[1]);
            check(!screen.cursor && game.inventory.equip[1]?.type === 'shirt_linen', 'Koszula nie weszła na tułów');
            game.inventory.equip[1] = null; screen.refresh();
            click(document.querySelector('.inv-book-toggle')); check(screen.book.open && document.querySelector('.inv-book'), 'Nie otworzono księgi');
            tests.push('Przeniesienie stosu, opis przedmiotu, wytwarzanie, księga, nowy układ ekwipunku');
            await inventory('creative');
            const tabs = [...document.querySelectorAll('.inv-cat-tab')];
            check(tabs.length === 9 && rect('.inv-bar').bottom <= rect('.inv-panel').top + 1, 'Kreatywny: brak 9 zakładek albo paska nad ramą');
            check(Math.abs(tabs[0].getBoundingClientRect().left - rect('.inv-hotbar .inv-slot').left) < 1, 'Zakładki nie stoją nad kolumnami');
            const scrollBox = rect('.inv-creative-scroll'), slotBox = rect('.inv-hotbar .inv-slot');
            check(scrollBox.height > slotBox.height * 5 && scrollBox.height < slotBox.height * 6, 'Kreatywny: nie 5 rzędów bloków');
            const all = document.querySelectorAll('.inv-creative-grid .inv-slot').length;
            click(tabs[2]); const wood = document.querySelectorAll('.inv-creative-grid .inv-slot').length;
            check(screen.category === 'drewno' && wood > 0 && wood < all && tabs[2].classList.contains('selected'), 'Zakładka kategorii nie działa');
            click(document.querySelectorAll('.inv-cat-tab')[2]); check(screen.category === null && document.querySelectorAll('.inv-creative-grid .inv-slot').length === all, 'Ponowny klik nie pokazuje wszystkiego');
            check(document.querySelector('.inv-bar .inv-trash') && document.querySelector('.inv-bar .inv-tab[data-tab="inventory"]'), 'Brak kosza albo przejścia do ekwipunku w pasku');
            tests.push('Kreatywny: 9 zakładek, 5 rzędów, pasek nad ramą');
            const search = document.querySelector('.inv-search'); search.value = 'kamie'; search.dispatchEvent(new Event('input', { bubbles: true }));
            check(document.querySelectorAll('.inv-creative-grid .inv-slot').length > 0, 'Wyszukiwanie kreatywne puste');
            await theme('lepidolit'); check(!getComputedStyle(document.querySelector('.inv-panel')).backgroundImage.includes(greyTextures.planks), 'Pozostała tekstura szarego drewna');
            await theme('grey-wood'); tests.push('Wyszukiwanie kreatywne i przejście przez Lepidolit');
            const { newChest } = await import('/src/game/ChestState.js');
            const chest = newChest(0, 0, 0);
            chest.slots[0] = { type: 'stone', count: 12 };
            chest.slots[26] = { type: 'oak_planks', count: 3 };
            screen.close(); game.mode = 'adventure'; screen.open(game, chest); await tick();
            const slots = document.querySelectorAll('.inv-chest-grid [data-kind="chest"]');
            check(slots.length === 27 && !document.querySelector('.inv-craft-grid'), 'Okno skrzyni zawiera 27 miejsc');
            const chestClick = (index, shiftKey = false) => {
                document.querySelector(`[data-kind="chest"][data-index="${index}"]`)
                    .dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, shiftKey }));
            };
            chestClick(26);
            check(screen.cursor?.type === 'oak_planks' && chest.slots[0]?.count === 12 && !chest.slots[26], 'Ostatnie miejsce jest niezależne od pierwszego');
            chestClick(26); check(!screen.cursor && chest.slots[26]?.count === 3, 'Stos wraca na swoje miejsce');
            const sticks = game.inventory.slots[19]; check(sticks?.type === 'stick', 'Brak patyków w ekwipunku testu');
            click(document.querySelector('[data-kind="slot"][data-index="19"]')); chestClick(7);
            check(chest.slots[7]?.type === 'stick' && !screen.cursor, 'Pusta przegródka nie przyjęła stosu');
            chestClick(7, true); check(!chest.slots[7] && game.inventory.slots.some(item => item?.type === 'stick'), 'Shift + klik nie przeniósł do ekwipunku');
            screen.close(); check(!screen.chest, 'Zamknięcie nie zamknęło skrzyni');
            tests.push('Skrzynia: 27 niezależnych miejsc, ekwipunek i Shift + klik');
            screen.close(); menu.showTitle(); await tick(); titlePresentation();
            tests.push('Menu główne: jasny tytuł, deski, rama i przycisk Gra po zakończeniu animacji');
            screen.close(); menu.showSettings('title', 'look'); await tick();
            const button = [...document.querySelectorAll('button')].find(e => e.textContent.includes('Motyw:'));
            check(button?.textContent.includes('Szare drewno'), 'Motyw nie jest widoczny w ustawieniach');
            check(getComputedStyle(document.querySelector('.inventory-theme-note')).display !== 'none', 'Brak informacji o wyglądzie ekwipunku');
            check(getComputedStyle(document.querySelector('.settings-inventory-style > button')).display === 'none', 'Nieaktywny wybór wyglądu jest widoczny');
            button.click(); await window.themeReady; check(settings.get('theme') !== 'grey-wood', 'Przycisk nie zmienił motywu');
            check(getComputedStyle(document.querySelector('.inventory-theme-note')).display === 'none', 'Informacja pozostała po zmianie motywu');
            check(getComputedStyle(document.querySelector('.settings-inventory-style > button')).display !== 'none', 'Wybór dawnego wyglądu nie wrócił');
            await theme('grey-wood'); tests.push('Wybór motywu w menu');
            check(errors.length === 0, errors.join('\n')); return tests;
        },
        async verifyScale() {
            const dimensions = () => {
                const frame = screen.root.querySelector('.inv-window').getBoundingClientRect();
                const slot = screen.root.querySelector('.inv-hotbar .inv-slot').getBoundingClientRect();
                const close = screen.root.querySelector('.inv-close').getBoundingClientRect();
                check(frame.left >= 0 && frame.right <= innerWidth && frame.top >= 0 && frame.bottom <= innerHeight,
                    'Całe powiększone okno mieści się na ekranie');
                check(Math.abs(slot.width - slot.height) < 1, 'Powiększone sloty nadal są kwadratowe');
                check(document.elementFromPoint(close.x + close.width / 2, close.y + close.height / 2)?.closest('.inv-close'),
                    'Powiększone zamknięcie jest widoczne i trafialne');
                return { width: frame.width, height: frame.height, slot: slot.width };
            };
            const actualClick = element => {
                const r = element.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
                const hit = document.elementFromPoint(x, y);
                check(hit === element || element.contains(hit), 'Współrzędne ekranowe trafiają w widoczny slot');
                hit.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x, clientY: y }));
                hit.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, clientX: x, clientY: y }));
                return { x, y };
            };
            const measurements = [];
            await theme('default');
            for (const style of ['light', 'wood']) {
                settings.set('inventoryStyle', style); settings.set('inventoryScale', 100); await inventory();
                const base = dimensions(), hud = document.querySelector('.hotbar-slot').getBoundingClientRect().width;
                settings.set('inventoryScale', 175); await tick(); const large = dimensions();
                // 1.27.0: okno jest wyższe (miejsca na ubrania w dwóch kolumnach), więc przy 175% pierwsza kończy się wysokość.
                check(large.width > base.width * 1.35 && large.height > innerHeight * .78, `Domyślne okno jest wyraźnie większe na1080p (${Math.round(base.width)}x${Math.round(base.height)} -> ${Math.round(large.width)}x${Math.round(large.height)}, ekran ${innerHeight})`);
                check(large.height <= innerHeight * .89, 'Domyślne okno zachowuje margines ekranu');
                check(document.querySelector('.hotbar-slot').getBoundingClientRect().width === hud, 'Rozmiar ekwipunku nie powiększa HUD');
                game.inventory.set(18, { type: 'stone', count: 13 }); game.inventory.set(20, null); screen.refresh();
                actualClick(screen.root.querySelector('[data-kind="slot"][data-index="18"]'));
                check(screen.cursor?.count === 13 && !game.inventory.get(18), 'Powiększony slot oddaje prawidłowy stos');
                check(Math.abs(screen.cursorElement.getBoundingClientRect().width - large.slot) < 1, 'Przedmiot pod kursorem odpowiada powiększonemu slotowi');
                actualClick(screen.root.querySelector('[data-kind="slot"][data-index="20"]'));
                check(!screen.cursor && game.inventory.get(20)?.count === 13, 'Kliknięcie ekranowe odkłada stos po powiększeniu');
                settings.set('inventoryScale', 75); await tick(); const small = dimensions();
                check(small.width < base.width * .8 && small.width < large.width * .6, 'Suwak realnie zmniejsza okno');
                settings.set('inventoryScale', 200); await tick(); dimensions();
                measurements.push({ style, base, large, small });
            }
            settings.set('inventoryStyle', 'light');
            await this.show('chest');
            const chest = screen.chest;
            for (const slot of document.querySelectorAll('[data-kind="chest"]')) {
                const r = slot.getBoundingClientRect();
                const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
                check(slot.contains(hit), 'Duża skala: trafienie w miejsce ' + slot.dataset.index);
            }
            click(document.querySelector('[data-kind="chest"][data-index="26"]'));
            check(screen.cursor?.type === 'oak_planks' && !chest.slots[26], 'Powiększona skrzynia oddaje stos');
            click(document.querySelector('[data-kind="chest"][data-index="26"]'));
            check(!screen.cursor && chest.slots[26]?.count === 16, 'Powiększona skrzynia przyjmuje stos z powrotem');
            screen.close(); menu.showSettings('title','look'); await tick();
            const range = document.querySelector('.settings-inventory-scale input[type="range"]');
            check(range && range.min === '75' && range.max === '200', 'Osobny suwak skali dostępny w Wyglądzie');
            range.value = '125'; range.dispatchEvent(new Event('input', {bubbles:true}));
            check(new Settings().get('inventoryScale') === 125, 'Zmiana suwakiem przechodzi trwały zapis');
            settings.set('inventoryScale',175); settings.set('inventoryStyle','light'); await inventory();
            tests.push('Rozmiar ekwipunku:175% domyślnie,75–200%, trwały suwak, dopasowanie, rzeczywiste trafienia slotów i 27 miejsc skrzyni, niezależnyHUD');
            return measurements;
        },
        async prepareHud() {
            const { QuickTools } = await import('/src/ui/QuickTools.js');
            const { TutorialPanel } = await import('/src/ui/TutorialPanel.js');
            const { Tutorial } = await import('/src/game/Tutorial.js');
            const { StatusPanel } = await import('/src/ui/StatusPanel.js');
            const { Wellbeing } = await import('/src/game/Wellbeing.js');
            const { TouchControls } = await import('/src/input/TouchControls.js');
            const { TEXTS } = await import('/src/ui/texts.js');
            settings.set('inventoryStyle', 'wood');
            await theme('default');
            game.inventory.set(5, { type: 'blueberry', count: 16, fresh: 0.6 });
            game.inventory.set(6, { type: 'stone', count: 3 });
            game.touchMode = true;
            await inventory();
            const rect = selector => document.querySelector(selector).getBoundingClientRect();
            const hit = selector => {
                const r = rect(selector);
                return document.querySelector(selector).contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
            };
            const last = rect('.inv-hotbar .inv-slot:last-child');
            check(last.right <= rect('.inv-storage-scroll').right + 1, 'Dziewięć pól mieści się na ekranie');
            check(getComputedStyle(hotbar.root).visibility === 'hidden', 'Dwa paski przedmiotów w oknie ekwipunku');
            const status = new StatusPanel();
            const tutorial = new TutorialPanel();
            const quick = new QuickTools(hotbar.root, icons, {open: () => quick.open(game), close: () => quick.close()});
            game.tutorial = new Tutorial(game, { step: 3 });
            game.wellbeing = Wellbeing.load(null);
            game.inventory.selected = 5;
            let touch;
            this.checkHud = async (mobile, tools = false) => {
                screen.close();
                game.touchMode = mobile;
                if (mobile && !touch) {
                    touch = new TouchControls({ keys: {}, keyPressed: new Set(), mouseDown: new Set(), mousePressed: new Set() }, { fullscreen() {} }, hotbar.root);
                    touch.setState('playing');
                }
                if (mobile) status.close(); else status.open();
                status.update(1, game);
                quick.nextCheck = 0;
                quick.update(game, true, mobile, performance.now());
                hotbar.update(game.inventory.slots.slice(0, 9), 5, true);
                tutorial.update(game);
                chat.clear();
                if (mobile) chat.print(TEXTS.touchHint, 'hint');
                await tick();
                check(document.querySelectorAll('.tutorial-bar .finished').length === 3, 'Postęp samouczka nie odpowiada krokowi');
                check(document.querySelector('.hotbar-slot.selected .hotbar-fresh:not([hidden])'), 'Brak świeżości w wybranym polu');
                check(hit('#quick-tools-button'), 'Przycisk narzędzi zasłonięty');
                if (mobile) {
                    check(hit('.touch-book') && hit('#wellbeing') && hit('.tutorial-buttons button')
                        && hit('.tutorial-buttons button:last-child'), 'Zasłonięte sterowanie u góry');
                    check(rect('#tutorial').left > innerWidth / 2 + 8 || rect('#tutorial').bottom <= innerHeight / 2 - 8,
                        'Samouczek zasłania celownik');
                    check(rect('#chat').right < rect('#tutorial').left || rect('#chat').top > rect('#tutorial').bottom,
                        'Samouczek zasłania podpowiedź sterowania');
                    check(hit('.hotbar-slot:last-child') && (rect('.hotbar-slots').right <= rect('.touch-break').left + 1
                        || rect('.hotbar-slots').top >= rect('.touch-break').bottom), 'Pasek zasłania kopanie');
                    check(rect('#quick-tools-button').right <= rect('.touch-break').left + 1
                        || rect('#quick-tools-button').top >= rect('.touch-break').bottom, 'Przycisk kopania zasłania narzędzia');
                    const input = touch.input;
                    document.querySelector('.hotbar-slot:last-child').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
                    check(input.keyPressed.delete('Digit9'), 'Stuknięcie nie wybiera dziewiątego pola');
                }
                if (tools) {
                    quick.launcher.click(); await tick();
                    check(hit('#quick-tools-panel [data-tool=axe]') && hit('#quick-tools-panel .inv-close'), 'Okno narzędzi niedostępne');
                }
                tests.push(`Pasek, samouczek i narzędzia ${innerWidth}×${innerHeight}`);
            };
        },
        async show(view) {
            if (view === 'menu') { screen.close(); menu.showTitle(); }
            else if (view === 'settings') { screen.close(); menu.showSettings('title', 'look'); }
            else if (view === 'hud') { screen.close(); menu.hide(); hotbar.update(game.inventory.slots.slice(0,9),0); }
            else if (view === 'chest') {
                await inventory();
                const { newChest } = await import('/src/game/ChestState.js');
                const chest = newChest(0, 0, 0);
                [['stone', 12], ['oak_planks', 3], null, ['stick', 7], ['blueberry', 5], null, ['grass', 24], null, null, ['pickaxe', 1], null, ['oak_log', 6]]
                    .forEach((item, cell) => { if (item) chest.slots[cell] = { type: item[0], count: item[1] }; });
                chest.slots[26] = { type: 'oak_planks', count: 16 }; chest.slots[15] = { type: 'stick', count: 2 };
                screen.close(); screen.open(game, chest);
            }
            else { await inventory(view === 'creative' ? 'creative' : 'adventure', view === 'book'); }
            if (view === 'tooltip') {
                const slot = document.querySelector('[data-kind="slot"][data-index="0"]');
                const rect = slot.getBoundingClientRect();
                slot.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: rect.right, clientY: rect.top }));
            }
            await tick();
            if (view === 'menu') return { view, ...titlePresentation() };
            return view === 'settings' || view === 'hud' ? { view } : layout();
        }
    };
    await theme('grey-wood'); await inventory();
}

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(process.env.VOXEL_UI_TEST_OUTPUT ?? 'test-results/grey-wood');
await mkdir(output, { recursive: true });
const profile = await mkdtemp(resolve(tmpdir(), 'voxel-gui-'));
// Używamy dokładnie funkcji ładowania motywu z main.js, bez drugiej implementacji.
const main = await readFile(resolve(root, 'src/main.js'), 'utf8');
const loadTheme = main.match(/function loadTheme\(name\) \{[\s\S]*?\n\}/)?.[0];
assert.ok(loadTheme, 'Brak funkcji loadTheme w main.js');
const iconNames = (await readdir(resolve(root, 'docs/wiki/ikony'))).filter(x => x.endsWith('.png')).map(x => x.slice(0,-4));
const index = await readFile(resolve(root, 'index.html'), 'utf8');
const html = index.replace('<script type="module" src="./src/bootstrap.js"></script>', `<script type="module">import { installUiTextureSheets } from "/src/ui/UiTextureSheets.js"; await installUiTextureSheets(); ${loadTheme}\n(${setupUi.toString()})(${JSON.stringify(iconNames)}).then(()=>document.body.dataset.qa='ready').catch(e=>{document.body.dataset.qa='failed';document.body.dataset.error=e.stack;console.error(e)})</script>`);
const mime = { '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.jpg':'image/jpeg', '.svg':'image/svg+xml', '.woff2':'font/woff2', '.ogg':'audio/ogg' };
const server = createServer(async(req,res) => {
    try {
        const path = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
        if(path === '/__ui_test__') { res.setHeader('Content-Type','text/html');res.end(html);return; }
        const file = resolve(root, '.'+path);
        if(!file.startsWith(root.endsWith(sep)?root:root+sep)) {res.writeHead(403).end();return;}
        res.setHeader('Content-Type',mime[extname(file)]??'application/octet-stream');res.end(await readFile(file));
    } catch {res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let chrome,socket,logs='';
try {
    chrome = spawn(process.env.CHROME_BIN ?? 'google-chrome', ['--headless','--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking','--hide-scrollbars','--window-size=1100,900','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{stdio:['ignore','pipe','pipe']});
    let startupError;chrome.on('error',e=>startupError=e);chrome.stdout.on('data',d=>logs+=d);chrome.stderr.on('data',d=>logs+=d);
    const pause=ms=>new Promise(r=>setTimeout(r,ms));let port;const deadline=Date.now()+20000;
    while(!(port=logs.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)?.[1])) {if(startupError)throw startupError;if(chrome.exitCode!==null||chrome.signalCode||Date.now()>deadline)throw Error('Chrome: '+logs);await pause(100);}
    const pages=await fetch(`http://127.0.0.1:${port}/json/list`).then(r=>r.json());socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await once(socket,'open');
    let sequence=0;const pending=new Map();socket.addEventListener('message',e=>{const m=JSON.parse(e.data);const p=pending.get(m.id);if(p){clearTimeout(p.timer);pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}else if(m.method==='Runtime.exceptionThrown')logs+='\n'+JSON.stringify(m.params);});
    const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;const timer=setTimeout(()=>{pending.delete(id);reject(Error('Timeout '+method))},30000);pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}));});
    const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??JSON.stringify(r.exceptionDetails));return r.result?.value;};
    await call('Runtime.enable');await call('Page.enable');
    await call('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/__ui_test__`});
    let ready;const until=Date.now()+30000;
    while(Date.now()<until){ready=await evaluate('({qa:document.body?.dataset.qa,error:document.body?.dataset.error})');if(ready?.qa==='failed')throw Error(ready.error);if(ready?.qa==='ready')break;await pause(100);}
    assert.equal(ready?.qa,'ready','Nie uruchomiono komponentów GUI');
    await evaluate('uiQA.verify()');const layouts=[];
    await call('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    const scaleMeasurements = await evaluate('uiQA.verifyScale()');
    for(const [name,width,height,view] of [['duzy-1080p',1920,1080,'inventory'],['duzy-ksiega-1080p',1920,1080,'book'],['laptop-1366',1366,768,'inventory'],['menu',1100,800,'menu'],['ekwipunek',1100,900,'inventory'],['opis-przedmiotu',1100,900,'tooltip'],['ksiega',1366,900,'book'],['kreatywny',1100,900,'creative'],['skrzynia',1100,900,'chest'],['telefon',390,844,'inventory'],['telefon-ksiega',390,844,'book'],['telefon-kreatywny',390,844,'creative'],['niski-ekran',844,390,'book'],['ustawienia',1100,900,'settings'],['pasek',390,844,'hud']]){
        if(name==='menu') await evaluate("uiQA.settings.set('theme','grey-wood');window.themeReady");
        await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
        layouts.push({name,...await evaluate(`uiQA.show(${JSON.stringify(view)})`)});
        const shot=await call('Page.captureScreenshot',{format:'png'});await writeFile(resolve(output,`${name}.png`),Buffer.from(shot.data,'base64'));
        if(process.env.UI_SCREENSHOTS_IN_LOG==='1'&&['menu','ekwipunek'].includes(name)){
            let preview=shot;
            for(const [previewWidth,previewHeight] of [[960,760],[800,680],[720,600]]){
                if(Buffer.byteLength(preview.data,'base64')<=100*1024)break;
                await call('Emulation.setDeviceMetricsOverride',{width:previewWidth,height:previewHeight,deviceScaleFactor:1,mobile:false});
                await evaluate(`uiQA.show(${JSON.stringify(view)})`);
                preview=await call('Page.captureScreenshot',{format:'png'});
            }
            console.log(`UI_SCREENSHOT_${name}=${preview.data}`);
        }
    }
    await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
    await evaluate('uiQA.prepareHud()');
    for (const [name,width,height] of [['drewno-telefon',390,844],['drewno',1280,800],['hud',1280,800],['hud-pion',390,844],['hud-poziom',740,400],['hud-narzedzia',664,360]]) {
        await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
        if (name.startsWith('hud')) await evaluate(`uiQA.checkHud(${width < 800}, ${name === 'hud-narzedzia'})`);
        else await evaluate(`uiQA.game.touchMode = ${width < 800}; uiQA.show('inventory')`);
        const shot = await call('Page.captureScreenshot',{format:'png'});
        await writeFile(resolve(output,`${name}.png`),Buffer.from(shot.data,'base64'));
    }
    const errors=await evaluate('uiQA.errors');assert.deepEqual(errors,[]);
    const tests=await evaluate('uiQA.tests');
    const result={status:'passed',tests,layouts,scaleMeasurements};await writeFile(resolve(output,'result.json'),JSON.stringify(result,null,2));console.log('OK: motyw GUI i regulacja rozmiaru, rzeczywiste trafienia pól i skrzyni, zapis, HUD, 21 ujęć desktop/telefon.');console.log(JSON.stringify(result));
} finally {
    await writeFile(resolve(output,'chrome.log'),logs);socket?.close();
    if(chrome?.pid&&chrome.exitCode===null&&!chrome.signalCode){const ended=once(chrome,'exit');chrome.kill('SIGKILL');await ended;}
    server.closeAllConnections();await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});
}
