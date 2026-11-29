import * as THREE from 'three';

import { InputManager } from './input/InputManager.js';
import { TouchControls } from './input/TouchControls.js';
import { Game } from './game/Game.js';
import { waitForTreeShowcase } from './world/trees/TreeShowcase.js';
import { AchievementBook } from './achievements/AchievementBook.js';
import { Menu } from './ui/Menu.js';
import { MenuBackdrop } from './menu/MenuBackdrop.js';
import { TEXTS } from './ui/texts.js';
import { Settings } from './settings/Settings.js';
import { Hotbar } from './ui/Hotbar.js';
import { QuickTools } from './ui/QuickTools.js';
import { SoilHint } from './ui/SoilHint.js';
import { createBlockIcons } from './ui/BlockIcons.js';
import { installUiTextureSheets } from './ui/UiTextureSheets.js';
import { createChatControl } from './app/ChatControl.js';
import { installGameKeys } from './app/keys.js';
import { bindings, formatKeys, plainKeys } from './input/bindings.js';
import { GAME_COMMANDS, setSceneTime } from './commands/gameCommands.js';
import { PLANT_PACK_ERRORS } from './blocks/plantPacks.js';
import { PerfMonitor } from './game/PerfMonitor.js';
import { diagnostics } from './diagnostics/Diagnostics.js';
import { PerfDiagnostics } from './diagnostics/PerfDiagnostics.js';
import { StatusPanel } from './ui/StatusPanel.js';
import { TutorialPanel } from './ui/TutorialPanel.js';
import { TerrainMap } from './ui/TerrainMap.js';
import { InventoryScreen } from './ui/InventoryScreen.js';
import { NetHost } from './net/NetHost.js';
import { NetClient } from './net/NetClient.js';
import { normalizeInviteCode, newPlayerId, cleanName } from './net/protocol.js';
import { skinDataURL, setWornClothes } from './player/skin.js';
import { SoundManager } from './audio/SoundManager.js';
import { MusicManager } from './audio/MusicManager.js';
import { setUiSounds, playUi } from './audio/ui.js';
import { AndroidUpdates } from './app/AndroidUpdates.js';
import { atlasReady, blockAtlasTexture, atlasUploadedAt } from './rendering/TextureAtlas.js';
import { markTextureFailure } from './rendering/TexturePacks.js';
import { applyPlantModelLevel } from './rendering/PlantModelLevels.js';
import { setLeafParts } from './rendering/ChunkMesher.js';
import { plantWindUniforms } from './rendering/PlantWind.js';
import {
    WorldStorage,
    createWorldInfo,
    seedFromText
} from './storage/WorldStorage.js';

import {
    GAME_TITLE,
    UI_THEMES,
    POTATO_RENDER_SCALE,
    HOTBAR_SIZE,
    TOUCH_SETTINGS,
    TOUCH_MAX_PIXEL_RATIO,
    START_LOAD_RADIUS
} from './config.js';

// ------------------------------------------------------------
// START APLIKACJI
//
// Tu powstaje to, co jest wspólne dla całej aplikacji: renderer
// (rysowanie), klawiatura i mysz, baza z zapisami i menu.
// Sama gra (świat, gracz...) jest w game/Game.js.
//
// Stany aplikacji:
//   'menu'    - ekrany menu, żaden świat nie jest uruchomiony
//   'loading' - świat się wczytuje albo zapisuje
//   'playing' - gra działa, mysz jest przechwycona (na telefonie:
//               widać przyciski dotykowe)
//   'chat'    - otwarty czat (gra działa dalej, mysz jest wolna)
//   'inventory' - otwarty ekwipunek (E; gra działa dalej, mysz wolna)
//   'paused'  - menu pauzy na tle zatrzymanej gry
// ------------------------------------------------------------

document.title = GAME_TITLE;


// Aplikacja na telefon (Android - folder android/, Capacitor): gra
// działa w niej jak strona, a Capacitor dokłada obiekt
// window.Capacitor. null = przeglądarka albo aplikacja na komputer.

const nativeApp = window.Capacitor?.isNativePlatform?.()
    ? window.Capacitor.getPlatform()
    : null;


// Aktualizacje aplikacji (komputer albo telefon) dla komendy
// /aktualizacja: { platform: 'desktop' | 'android', version, status(),
// install() (komputer) / updater (telefon - AndroidUpdates) } albo null
// (przeglądarka). Ustawiane na końcu pliku (APLIKACJE).

let appUpdates = null;


// STEROWANIE DOTYKOWE (telefon, tablet - src/input/TouchControls.js).
// Włącza się samo:
//   - w aplikacji na telefon - zawsze,
//   - w przeglądarce, gdy głównym "wskaźnikiem" jest palec (telefon,
//     tablet), także gdy telefon zgłasza rysik albo myszkę,
//   - przy pierwszym dotknięciu ekranu palcem, jeśli przeglądarka źle
//     zgłosiła ekran (enableTouchMode niżej).
// Adresem gry można je wymusić: ...index.html?dotyk (np. do testów na
// komputerze - wtedy "dotyka" się myszą), a wyłączyć: ?dotyk=0.

const touchParameter = new URLSearchParams(location.search).get('dotyk');

const touchDetected = Boolean(
    nativeApp ||
    window.matchMedia?.('(pointer: coarse)').matches ||
    (navigator.maxTouchPoints > 0 && window.matchMedia?.('(hover: none)').matches)
);

let touchMode = touchParameter !== null
    ? !['0', 'nie', 'wyl', 'false'].includes(touchParameter)
    : touchDetected;


// Ustawienia gracza (czułość myszy, pole widzenia, motyw...). Na
// telefonie inne wartości na start (TOUCH_SETTINGS w config.js).

const settings = new Settings(touchMode ? TOUCH_SETTINGS : {});

// Klawisze przypisane przez gracza (Ustawienia → Gracz → Klawisze).

bindings.load(settings.get('keys'));


// Tryb ziemniaka można włączyć też adresem gry: ...index.html?ziemniak
// (a wyłączyć: ?ziemniak=0). Zostaje zapamiętany jak zwykłe ustawienie.

const potatoParameter = new URLSearchParams(location.search).get('ziemniak');

if (potatoParameter !== null) {
    settings.set('potato', !['0', 'nie', 'wyl', 'false'].includes(potatoParameter));
}


// Wygładzanie krawędzi (antialiasing) da się wybrać tylko przy
// tworzeniu renderera - w trybie ziemniaka jest wyłączone.

const renderer = new THREE.WebGLRenderer({
    antialias: !settings.get('potato')
});

// Od 1.10.1 gra wymaga WebGL 2 (mają go wszystkie przeglądarki od kilku
// lat i obie aplikacje). Dawna ścieżka WebGL 1 - bez cieni, dynamicznego
// światła, HDR i pór roku liści - została usunięta; start.js pokazuje
// wtedy czytelny komunikat zamiast okrojonej gry.

if (!renderer.capabilities.isWebGL2) {
    renderer.dispose();
    throw Object.assign(new Error('WebGL 2 jest niedostępne'), {
        userMessage: 'To urządzenie albo przeglądarka nie obsługuje WebGL 2, którego gra wymaga. ' +
            'Zaktualizuj przeglądarkę lub sterowniki karty graficznej albo włącz akcelerację sprzętową.'
    });
}

renderer.setSize(window.innerWidth, window.innerHeight);

document.body.appendChild(renderer.domElement);


// Atlas tekstur na kartę graficzną od razu po wczytaniu (nie dopiero przy
// pierwszym świecie) - z dużą paczką tekstur od razu wiadomo, czy karta
// go udźwignie (TexturePacks.js - bezpieczny start).

atlasReady.then(() => renderer.initTexture(blockAtlasTexture), () => {});


// Utrata obrazu (karta graficzna zgubiła kontekst WebGL) z paczką tekstur:
// duże kopie atlasu są już zwolnione z pamięci, więc atlas trzeba
// zbudować od nowa - zapis świata i ponowne uruchomienie gry. Tuż po
// starcie (TEXTURE_FAIL_WINDOW_MS) to znak, że atlas jest za duży dla tej
// karty - następny start z rozdzielczością o połowę mniejszą.

const TEXTURE_FAIL_WINDOW_MS = 30000;

renderer.domElement.addEventListener('webglcontextlost', () => {

    diagnostics.record('error', 'gpu.context-lost', 'Utracono kontekst graficzny WebGL.');
    void diagnostics.flush();

    atlasReady.then(async (atlas) => {

        if (!atlas.pack) {
            return;
        }

        if (atlasUploadedAt === null || performance.now() - atlasUploadedAt < TEXTURE_FAIL_WINDOW_MS) {
            markTextureFailure(atlas.tileSize);
        }

        await reloadGame();

    }, () => {});

});

// Gra rysuje kilka razy na klatkę (niebo, daleki teren, świat) -
// statystyki rysowania (/wydajnosc) zerujemy sami raz na klatkę.

renderer.info.autoReset = false;


const input = new InputManager(renderer.domElement);

// Na telefonie nie ma czego przechwytywać - "mysz" to palec.
input.pointerLock = !touchMode;

const infoElement = document.getElementById('info');

const fpsElement = document.getElementById('fps');

// Celownik (z kamery z przodu nie ma sensu - wtedy znika).
const crosshairElement = document.getElementById('crosshair');


// Pomiar czasu klatek (licznik FPS, /wydajnosc).

const perf = new PerfMonitor();
const frameDiagnostics = new PerfDiagnostics({
    onSummary: summary => diagnostics.recordPerformance(summary),
    onIncident: incident => diagnostics.record('warn', 'performance.drop', incident.message, incident)
});
frameDiagnostics.setEnabled(settings.get('performanceLogs'));
renderer.domElement.addEventListener('webglcontextrestored', () => {
    frameDiagnostics.reset('context-restored');
    diagnostics.breadcrumb('gpu.context-restored', 'Przywrócono kontekst WebGL.');
});


// Mapa terenu z góry (/mapa, klawisz M).

const terrainMap = new TerrainMap();

// Okno statusu (samopoczucie) - klawisz C.
const statusPanel = new StatusPanel({ onEat: () => game?.eat(), onOpen: () => game?.tutorial.event('statusOpened') });

// Karta samouczka w rogu ekranu (kroki: src/game/Tutorial.js).
const tutorialPanel = new TutorialPanel({
    onSkipStep: () => game?.tutorial.skipStep(),
    onStop: () => game?.tutorial.stop()
});


// Dźwięk (kroki, bloki, meteoryty, menu). Przeglądarka pozwala go
// włączyć dopiero po kliknięciu albo klawiszu - stąd unlock przy
// pierwszym takim zdarzeniu (i przy każdym następnym, gdyby się
// wstrzymał). Menu i ekwipunek grają przez src/audio/ui.js.

const sounds = new SoundManager(settings);
const music = new MusicManager(sounds, settings);
music.setForeground(!document.hidden && document.hasFocus());

setUiSounds(sounds);

for (const type of ['pointerdown', 'keydown']) {
    window.addEventListener(type, () => {
        sounds.unlock();
        music.setForeground(!document.hidden);
        music.unlock();
    }, { capture: true });
}

// Ukryta karta lub aplikacja nie odtwarza muzyki. Powrót zachowuje
// miejsce utworu i czas ciszy, także po zdarzeniu Androida „apppause”.
window.addEventListener('blur', () => music.setForeground(false));
window.addEventListener('focus', () => music.setForeground(!document.hidden));
window.addEventListener('apppause', () => music.setForeground(false));
window.addEventListener('pagehide', () => music.setForeground(false));
window.addEventListener('pageshow', () => music.setForeground(!document.hidden && document.hasFocus()));
document.addEventListener('visibilitychange', () => music.setForeground(!document.hidden && document.hasFocus()));


// Księga osiągnięć - jedna na gracza, wspólna dla wszystkich światów
// (src/achievements/). Powiadomienia trafiają do <div id="achievements">.

const achievements = new AchievementBook(document.getElementById('achievements'));


let state = 'menu';

let game = null;

const gl = renderer.getContext();
const debugGpu = gl.getExtension('WEBGL_debug_renderer_info');
const diagnosticHardware = {
    gpu: debugGpu ? gl.getParameter(debugGpu.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    webgl: 2,
    logicalProcessors: navigator.hardwareConcurrency ?? null,
    memoryGiB: navigator.deviceMemory ?? null,
    platform: nativeApp ?? (window.desktop ? 'desktop' : 'browser')
};
diagnostics.setContextProvider(() => ({
    state,
    hardware: diagnosticHardware,
    viewport: { width: renderer.domElement.width, height: renderer.domElement.height, dpr: window.devicePixelRatio },
    world: game ? { seed: game.worldInfo.seed, terrain: game.worldInfo.terrain, mode: game.mode,
        position: { x: Math.round(game.player.pos.x), y: Math.round(game.player.pos.y), z: Math.round(game.player.pos.z) } } : null,
    settings: Object.fromEntries(Object.entries(settings.values).filter(([key]) => !['skin', 'texturePack'].includes(key))),
    save: game ? { active: Boolean(game.saver.saving), queued: Boolean(game.saver.queued), lastWallMs: game.saver.lastWriteMs ?? null,
        worker: game.saver.storage?.background?.stats ?? null } : null
}));
diagnostics.breadcrumb('app.ready', 'Uruchomiono renderer i ustawienia gry.');

function markProblem() {
    diagnostics.record('warn', 'user.problem', 'Gracz zaznaczył moment problemu.', { summary: frameDiagnostics.snapshot() });
    void diagnostics.flush();
    hotbar?.showName('Zaznaczono problem — Pauza → Diagnostyka i logi');
}
const menuBackdrop = new MenuBackdrop(renderer, settings, { mobile: touchMode });

// ------------------------------------------------------------
// MOTYW MENU
// ------------------------------------------------------------

// Wczytuje theme.css wybranego motywu. Jeśli takiego motywu nie
// ma, wraca do domyślnego.

function loadTheme(name) {

    const link = document.getElementById('theme-css');

    return installUiTextureSheets().then(() => new Promise((resolve) => {

        link.onload = () => resolve(name);

        link.onerror = () => {

            if (name === 'default') {
                resolve(null);
                return;
            }

            console.warn(`Nie ma motywu "${name}" - używam domyślnego.`);

            loadTheme('default').then(resolve);

        };

        link.href = `./assets/ui/themes/${name}/theme.css`;

    }));

}

// ------------------------------------------------------------
// BAZA Z ZAPISAMI
// ------------------------------------------------------------

// null = zapis niedostępny, gra działa bez niego.

let storage = null;

try {

    storage = await WorldStorage.open();

}

catch (error) {

    console.warn(
        'Zapis świata niedostępny - gra działa bez zapisu.',
        error
    );

}

// ------------------------------------------------------------
// CO ROBIĄ PRZYCISKI MENU
// ------------------------------------------------------------

const menu = new Menu(
    document.getElementById('menu'),
    GAME_TITLE,
    {
        openWorldList,
        playWorld,
        createWorld,
        deleteWorld,
        resume,
        quitToMenu,
        quitWithoutSaving,
        reloadGame,
        // Gra ze znajomymi (0.92.0) - na razie tylko na komputerze.
        joinGame: nativeApp === 'android' ? null : joinGame,
        openToFriends: nativeApp === 'android' ? null : openToFriends,
        closeToFriends,
        netState,
        copyText,
        diagnostics,
        markProblem,
        onSceneView: (view) => {
            if (game || state !== 'menu') return;
            menuBackdrop.setView(view);
            void menuBackdrop.start();
        },
        // Samouczek (0.99.0): stan dla pauzy i ustawień, odpowiedź na
        // pytanie z początku świata (Menu.showTutorialOffer).
        tutorial: () => game?.tutorial ?? null,
        touchMode: () => touchMode,
        tutorialChoice: (choice) => {
            if (!game) return;
            if (choice === 'start') game.tutorial.start();
            else game.tutorial.stop();
            if (choice === 'never') settings.set('tutorial', false);
            resume();
        },
        // Tryb programisty: sceny testowe i pora dnia (Menu.showScenes).
        gameMode: () => game?.mode ?? null,
        buildScene: (id) => {
            if (!game) return;
            const result = commands.execute(`scena ${id}`, commandContext());
            if (result.text) chat.print(result.text, result.ok ? 'success' : 'error');
            if (!result.ok) playUi('ui_error');
            resume();
        },
        setSceneTime: (name) => {
            if (game) setSceneTime(game.time, name);
        },
        timeFrozen: () => game?.time.speed === 0,
        toggleTimeFreeze: () => {
            if (!game) return false;
            game.time.speed = game.time.speed === 0 ? 1 : 0;
            return game.time.speed === 0;
        }
    },
    settings,
    UI_THEMES
);

menu.achievements = achievements;


// Ustawienia, które dotyczą całej aplikacji (nie tylko świata):
// rozdzielczość rysowania, rozmiar interfejsu, licznik FPS.

function applyAppSettings() {

    // Rozdzielczość: część pikseli ekranu (mniej = szybciej, ale
    // mniej ostro - piksele zostają ostre, nie rozmyte). Tryb ziemniaka
    // obniża ją do POTATO_RENDER_SCALE.

    const scale = (
        settings.get('potato')
            ? Math.min(settings.get('renderScale'), POTATO_RENDER_SCALE)
            : settings.get('renderScale')
    ) / 100;

    const maxPixelRatio = touchMode ? TOUCH_MAX_PIXEL_RATIO : 2;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxPixelRatio) * scale);

    renderer.setSize(window.innerWidth, window.innerHeight);

    renderer.domElement.style.imageRendering = scale < 1 ? 'pixelated' : '';


    document.documentElement.style.setProperty(
        '--hud-scale',
        settings.get('hudScale') / 100
    );

    // Wygląd ekwipunku (src/ui/inventory-wood.css): drewniany albo jasny.

    document.documentElement.dataset.invStyle = settings.get('inventoryStyle');


    fpsElement.hidden = !settings.get('showFps');

}

applyAppSettings();


// Modele roślin i kołysanie na wietrze (Ustawienia -> Modele) - wspólne
// dla gry i tła menu (dane rysowania bloków są jedne). Zmiana poziomu
// modeli przebudowuje tylko rośliny w pobliżu; liście należą do terenu.

function applyPlantSettings() {

    plantWindUniforms.uPlantSway.value = settings.get('plantWind') ? 1 : 0;

    const leafParts = setLeafParts(settings.get('leafModel') === 'parts' && !settings.get('potato'));

    const plantsChanged = applyPlantModelLevel(settings.get('plantModels')) > 0;
    if (leafParts) {
        game?.world.remeshAll();
        menuBackdrop.world?.world?.remeshAll();
    } else if (plantsChanged) {
        game?.world.remeshPlants();
        menuBackdrop.world?.world?.remeshPlants();
    }

}

applyPlantSettings();


// Zmiana w ustawieniach działa od razu: nowy motyw menu,
// a w uruchomionej grze nowe pole widzenia, zasięg, jasność...

settings.onChange((key) => {

    if (key === 'keys' || key === null) bindings.load(settings.get('keys'));

    if (key === 'performanceLogs') frameDiagnostics.setEnabled(settings.get('performanceLogs'));
    if (key !== 'skin' && key !== 'texturePack') diagnostics.breadcrumb('settings.changed', 'Zmieniono ustawienie gry.', { key, value: settings.get(key) });

    if (key === 'theme') {
        loadTheme(settings.get('theme'));
    }

    if (['renderScale', 'hudScale', 'showFps', 'potato', 'inventoryStyle'].includes(key)) {
        applyAppSettings();
    }

    if (key === null || ['plantModels', 'plantWind', 'leafModel', 'potato'].includes(key)) {
        applyPlantSettings();
    }

    game?.applySettings(key);
    menuBackdrop.applySettings();

});


async function openWorldList() {

    const worlds = storage ? await storage.listWorlds() : [];

    menu.showWorlds(worlds, !storage);

}


async function createWorld(name, seedText, terrain, gameMode, fireMode) {

    const worldInfo = createWorldInfo(name, seedFromText(seedText), terrain, gameMode, fireMode);

    if (storage) {
        await storage.saveWorld(worldInfo);
    }

    await playWorld(worldInfo);

}


async function deleteWorld(worldInfo) {

    if (storage) {
        await storage.deleteWorld(worldInfo.id);
    }

    await openWorldList();

}


async function playWorld(worldInfo, { client = null } = {}) {

    if (state !== 'menu') {
        return;
    }


    state = 'loading';
    diagnostics.breadcrumb('world.loading', 'Rozpoczęto wczytywanie świata.', { seed: worldInfo.seed, terrain: worldInfo.terrain });

    // Świat, w którym gracz jeszcze nie był (pytanie o samouczek).
    const newWorld = !worldInfo.player && !client;

    menu.showLoading(TEXTS.loadingWorld);
    menuBackdrop.stop();


    try {

        // Gość w grze wieloosobowej: świat od gospodarza, bez zapisu u siebie.
        game = client
            ? await Game.start(renderer, input, null, worldInfo, settings, { savedChunks: client.store })
            : await Game.start(renderer, input, storage, worldInfo, settings);
        if (client) {
            client.attach(game);
            wireNet(client);
        }
        game.perfDiagnostics = frameDiagnostics;
        game.world.perfDiagnostics = frameDiagnostics;
        game.saver.onDiagnostic = (level, kind, message, data) => diagnostics.record(level, kind, message, data);
        diagnostics.breadcrumb('world.ready', 'Świat gotowy do gry.');

        game.sounds = sounds;

        // Telefon / tablet (sterowanie dotykowe) - np. dla osiągnięć.

        game.touchMode = touchMode;

        // Aplikacja na telefon ('android') albo null (osiągnięcia).

        game.nativeApp = nativeApp;

        // Osiągnięcia: gra zgłasza zdarzenia, księga zapisuje, w którym świecie.

        game.achievements = achievements;

        achievements.attach(game, worldInfo);

        // /osiagniecia ksiega - otwiera księgę (jak klawisz L).

        game.onOpenAchievements = () => {

            if (state === 'chat') {
                closeChat(false);
            }

            if (state === 'paused') {
                menu.showAchievements('pause');
            }

        };

        // Komunikaty gry (np. gdzie spadł meteoryt) trafiają na czat.

        game.onMessage = (text) => chat.print(plainKeys(text), 'hint');
        // Wynik testu wydajności także do raportu diagnostycznego (/logi).
        game.onBenchmark = (result) => diagnostics.record('info', 'performance.benchmark',
            `Test wydajności: ${result.fps.toFixed(0)} FPS (${result.mode}, ${result.seconds} s).`, result);

        // Krótkie komunikaty (np. "Ekwipunek pełny") - nad paskiem bloków.

        // (Napisy gry mówią "LPM" / "PPM" - po zmianie klawiszy wstawiamy
        // te, które gracz przypisał: input/bindings.js.)
        game.onNotice = (text) => hotbar.showName(plainKeys(text));

        // Serce (samopoczucie) reaguje na burczenie, posiłki i nową dobę.
        game.onWellbeing = (event) => statusPanel.signal(event);
        game.onOpenChest = (chest) => openInventory(chest);

        // Ubrania na skórce gracza (1.27.0).
        game.onClothes = (equip) => setWornClothes(equip);
        game.clothesChanged();

        // Pomiar wydajności (komenda /wydajnosc).

        game.perf = perf;

        perf.reset();

    }

    catch (error) {

        diagnostics.error('world.load.failed', error, { seed: worldInfo.seed, terrain: worldInfo.terrain });

        client?.leave();
        game = null;
        state = 'menu';

        menu.showError(TEXTS.worldLoadError);

        return;

    }


    // Świat gotowy - przechwytujemy mysz i gramy. Nowy świat w trybie
    // przygody zaczyna się pytaniem o samouczek (odpowiedź wznawia grę).

    state = 'paused';

    if (game.tutorial.shouldOffer(settings.get('tutorial'), newWorld)) {
        menu.showTutorialOffer();
    }
    else {
        resume();
    }

    chat.print(touchMode ? TEXTS.touchHint : formatKeys(TEXTS.chatHint), 'hint');

    if (game.mode === 'developer') {
        chat.print(TEXTS.developerHint, 'hint');
    }

    showPlantPackErrors();

    // Świat z paczką tekstur - osiągnięcie "Nowe szaty".

    atlasReady.then((atlas) => {
        if (atlas.pack) {
            game?.achieve('texturePack', { size: atlas.tileSize, name: atlas.pack.name });
        }
    }, () => {});

}


// Błędy opcjonalnych paczek roślin są pokazywane na czacie.

function showPlantPackErrors() {

    // Paczki roślin (assets/rosliny/) - tak samo.

    if (PLANT_PACK_ERRORS.length > 0) {

        const plants = PLANT_PACK_ERRORS.slice(0, 4);

        chat.print(
            `Pliki roślin (assets/rosliny) - błędy do poprawienia (roślinę z błędem gra pomija):\n${plants.map((error) => `- ${error}`).join('\n')}` +
            (PLANT_PACK_ERRORS.length > plants.length ? `\n... i ${PLANT_PACK_ERRORS.length - plants.length} więcej` : '') +
            '\nWszystkie: /rosliny bledy, instrukcja: docs/rosliny.md',
            'error'
        );

    }


}

// ------------------------------------------------------------
// PAUZA
//
// Gra działa tylko wtedy, gdy mysz jest przechwycona. ESC
// (albo przełączenie okna) zwalnia mysz - wtedy pojawia się
// menu pauzy, a świat się zapisuje.
// ------------------------------------------------------------

function resume() {

    if (!game) {
        return;
    }


    input.reset();


    // Telefon: bez przechwytywania myszy - od razu gramy.

    if (touchMode) {

        state = 'playing';

        menu.hide();

        guardBackButton();

        return;

    }


    // Starsze przeglądarki nie zwracają Promise - stąd "?.".

    try {

        renderer.domElement
            .requestPointerLock()
            ?.catch?.(pointerLockFailed);

    }

    catch (error) {

        pointerLockFailed();

    }


    // Zabezpieczenie: jeśli po sekundzie mysz nadal nie jest
    // przechwycona, pokazujemy menu pauzy z przyciskiem "Wróć do gry".

    setTimeout(() => {

        if (game && state === 'paused' && !document.pointerLockElement) {
            menu.showPause();
        }

    }, 1000);

}


// Przeglądarka nie pozwoliła przechwycić myszy
// (np. ESC było wciśnięte przed chwilą) - zostajemy w pauzie.

function pointerLockFailed() {

    if (game && state === 'paused') {
        menu.showPause(TEXTS.pointerLockFailed);
    }

}

document.addEventListener('pointerlockerror', pointerLockFailed);


// Pauza bez myszy (telefon: przycisk pauzy, przełączenie aplikacji,
// przycisk "wstecz"). Z myszą pauzę robi pointerlockchange niżej.

function pauseGame() {

    if (!game || state !== 'playing') {
        return;
    }

    state = 'paused';

    input.reset();

    menu.showPause();

    game.saver.save();

}


// Telefon: wyjście do innej aplikacji / zgaszenie ekranu = pauza
// i zapis (strona może zostać zamknięta przez system bez pytania).
// Aplikacja na Androida zgłasza to sama zdarzeniem "apppause"
// (android/.../MainActivity.java).

function pauseOnLeave() {

    if (!game) {
        return;
    }

    if (state === 'playing') {
        pauseGame();
    }
    else {
        game.saver.save();
    }

}

document.addEventListener('visibilitychange', () => {

    if (touchMode && document.hidden) {
        pauseOnLeave();
    }

});

window.addEventListener('apppause', pauseOnLeave);


// Przycisk "wstecz" w telefonie (Android) wyszedłby ze strony, a więc
// i z gry. W trakcie gry dokładamy więc wpis w historii przeglądarki -
// "wstecz" zabiera tylko ten wpis, a gra robi pauzę (albo zamyka czat
// / ekwipunek) i dokłada wpis z powrotem. Na ekranie tytułowym
// "wstecz" działa normalnie.

function guardBackButton() {

    if (touchMode && history.state?.voxelGame !== true) {
        history.pushState({ voxelGame: true }, '');
    }

}

window.addEventListener('popstate', () => {

    if (!touchMode || !game) {
        return;
    }

    if (state === 'chat') {
        closeChat(false);
    }
    else if (state === 'inventory') {
        closeInventory(false);
    }
    else if (state === 'playing') {
        pauseGame();
    }

    guardBackButton();

});


document.addEventListener('pointerlockchange', () => {

    if (!game || state === 'loading') {
        return;
    }


    const locked =
        document.pointerLockElement === renderer.domElement;


    // Wejście do gry z pauzy (albo po wczytaniu świata). Gdy gra
    // już trwa, nic nie robimy - inaczej kasowalibyśmy klawisze,
    // które gracz właśnie trzyma.

    if (locked) {

        if (state !== 'playing') {

            // Kliknięcie w grę przy otwartym czacie też do niej wraca.

            if (state === 'chat') {
                chat.close();
            }

            if (state === 'inventory') {
                inventoryScreen.close();
                quickTools.close();
                input.enabled = true;
            }

            state = 'playing';

            input.reset();

            menu.hide();

        }

    }

    // Przy otwartym czacie mysz jest wolna celowo - bez pauzy.

    else if (state === 'playing') {

        state = 'paused';

        menu.showPause();

        game.saver.save();

    }

});


// "Zapisz i wyjdź do menu". Świat zamykamy dopiero wtedy, gdy
// zapis naprawdę się udał - inaczej zostajemy w pauzie z ekranem
// błędu (spróbuj ponownie / wyjdź bez zapisywania).

// ------------------------------------------------------------
// CZAT I KOMENDY
//
// T albo / otwiera czat. Tekst zaczynający się od / to komenda
// (src/commands/). Na czas pisania mysz jest zwolniona, a po
// wysłaniu (Enter) gra wraca do przechwyconej myszy.
// ------------------------------------------------------------

// Czat, rejestr komend i przejścia gra <-> czat: src/app/ChatControl.js.

const { chat, commands, openChat, closeChat } = createChatControl({
    element: document.getElementById('chat'),
    gameCommands: GAME_COMMANDS,
    input,
    getGame: () => game,
    getState: () => state,
    setState: (next) => { state = next; },
    context: commandContext,
    resume: () => resume(),
    showPause: () => menu.showPause(),
    playError: () => playUi('ui_error')
});


// To, czym mogą sterować komendy.

function commandContext() {

    return {
        game,
        world: game.world,
        player: game.player,
        sky: game.sky,
        time: game.time,
        chat,
        commands,
        diagnostics,
        openDiagnostics: () => {
            closeChat(false);
            pauseGame();
            menu.showDiagnostics('pause');
        },
        markProblem,
        map: terrainMap,

        // Aktualizacje aplikacji (/aktualizacja) - null w przeglądarce.
        updates: appUpdates,

        // Ponowne uruchomienie gry z zapisem świata (/tekstury).
        reload: reloadGame,

        // Sterowanie dotykowe (/dotyk).
        touch: {
            enabled: touchMode,
            detected: touchDetected,
            forced: touchParameter !== null,
            app: nativeApp,
            reload: reloadWithTouch
        }
    };

}


// ------------------------------------------------------------
// EKWIPUNEK (E)
//
// Jak czat: mysz jest wolna, gra działa dalej, ale klawisze ruchu
// nie działają. E wraca do gry, ESC - do menu pauzy.
// ------------------------------------------------------------

// Księga osiągnięć w trakcie gry (L): pauza z otwartą księgą.

function openAchievements() {

    if (!game || state !== 'playing') {
        return;
    }

    state = 'paused';

    document.exitPointerLock();

    menu.showAchievements('pause');

    game.saver.save();

}


// chest - skrzynia otwarta PPM (ChestState.js) albo nic (klawisz E).

function openInventory(chest = null, toolsOnly = false) {

    if (!game || state !== 'playing' || !inventoryScreen) {
        return;
    }

    if (toolsOnly && !quickTools.available(game)) return;
    state = 'inventory';

    input.reset();

    input.enabled = false;

    if (toolsOnly) quickTools.open(game);
    else inventoryScreen.open(game, Array.isArray(chest?.slots) ? chest : null);

    document.exitPointerLock();

}


function closeInventory(relock = true) {

    if (state !== 'inventory') {
        return;
    }

    inventoryScreen.close();
    quickTools.close();

    input.enabled = true;

    state = 'paused';

    if (relock) {
        resume();
    }
    else {
        menu.showPause();
    }

}


// Klawisze w grze (E, L, C, M, T, /, F3, F5, F8): src/app/keys.js.
// Musi być przed ekranem ekwipunku - on też nasłuchuje klawisza E.

installGameKeys({
    getState: () => state,
    getGame: () => game,
    isTouch: () => touchMode,
    input,
    actions: {
        inventory: () => openInventory(),
        quicktools: () => openInventory(null, true),
        achievements: () => openAchievements(),
        status: () => statusPanel.toggle(),
        map: () => toggleMap(),
        pause: () => pauseGame(),
        chat: (prefix) => openChat(prefix),
        markProblem: () => markProblem()
    }
});

// ------------------------------------------------------------


function toggleMap() {

    if (!game) {
        return;
    }

    if (terrainMap.isOpen) {
        terrainMap.close();
    }
    else {
        terrainMap.open(
            game.world.generator,
            game.player.pos.x,
            game.player.pos.z,
            undefined,
            undefined,
            game.player.yaw
        );
    }

}


// /dotyk wl | wyl: zapis świata i strona od nowa z ?dotyk=1 albo
// ?dotyk=0 w adresie (pozostałe dopiski, np. ?ziemniak, zostają).

// Ponowne uruchomienie gry (np. nowa paczka tekstur - atlas liczy się
// przy starcie): zapis świata i wczytanie strony od nowa.

async function saveBeforeLeaving(retry) {
    if (!game) return true;
    if (state === 'loading') return false;

    const previous = state;
    state = 'loading';
    try {
        await waitForTreeShowcase(game.world);
        if (await (game.net?.isClient ? game.net.saveBeforeExit() : game.saver.flush())) return true;
    } catch (error) {
        diagnostics.record('error', 'world.save.failed', 'Błąd zapisu przed wyjściem.', { error });
    } finally {
        state = previous;
    }
    if (retry) {
        if (previous === 'inventory') {
            inventoryScreen?.close();
            quickTools.close();
            input.enabled = true;
        }
        state = 'paused';
        input.reset();
        chat.close();
        if (terrainMap.isOpen) terrainMap.close();
        if (document.pointerLockElement) document.exitPointerLock();
        menu.showSaveError(retry);
    }
    return false;
}

async function reloadGame() {
    diagnostics.breadcrumb('app.reload', 'Ponowne uruchomienie gry.');
    await diagnostics.flush();
    if (await saveBeforeLeaving(reloadGame)) location.reload();

}


async function reloadWithTouch(on) {

    const params = new URLSearchParams(location.search);

    params.set('dotyk', on ? '1' : '0');

    diagnostics.breadcrumb('app.reload', 'Ponowne uruchomienie ze zmianą sterowania.');
    await diagnostics.flush();
    if (await saveBeforeLeaving(() => reloadWithTouch(on))) location.search = params.toString();

}


// Pełny ekran (przycisk na telefonie) - i od razu obrót na poziomo,
// jeśli telefon na to pozwala.

function toggleFullscreen() {

    if (document.fullscreenElement) {

        document.exitFullscreen?.().catch(() => {});

        return;

    }

    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })
        .then(() => screen.orientation?.lock?.('landscape'))
        .catch(() => {});

}


async function quitToMenu() {

    if (!game || state === 'loading') {
        return;
    }


    state = 'loading';

    menu.showLoading(TEXTS.savingWorld);


    if (!(await game.stop())) {

        state = 'paused';

        menu.showSaveError();

        return;

    }


    closeWorld();

}


// Wyjście bez zapisywania - tylko na wyraźne życzenie gracza
// (z ekranu błędu zapisu).

async function quitWithoutSaving() {

    if (!game || state === 'loading') {
        return;
    }


    state = 'loading';

    await game.stop({ save: false });

    closeWorld();

}


// ------------------------------------------------------------
// GRA ZE ZNAJOMYMI (0.92.0, src/net/)
// ------------------------------------------------------------

// Wejście bez sterowania (pauza, ukryte okno) - pusta klawiatura i mysz.

const IDLE_INPUT = new Proxy({}, {
    get: (_, name) => name === 'consumeMouseDelta' ? () => ({ x: 0, y: 0 }) : () => 0
});

function updateWithoutInput(dt) {
    const real = game.input;
    game.input = IDLE_INPUT;
    try { game.update(dt); }
    finally { game.input = real; }
}

// Okno w tle (zminimalizowane) - klatki nie przychodzą, a gospodarz
// i goście muszą dalej wymieniać świat.

let lastAnimateAt = 0;

setInterval(() => {
    if (!game?.net || performance.now() - lastAnimateAt < 250 || state === 'loading') return;
    try { updateWithoutInput(0.05); } catch (error) { console.warn(error); }
}, 100);

function playerIdentity() {
    let id = settings.get('playerId');
    if (!id) {
        id = newPlayerId();
        settings.set('playerId', id);
    }
    return { id, name: cleanName(settings.get('playerName')) };
}

function wireNet(net) {
    net.onChat = (name, text) => chat.print(`<${name}> ${text}`, 'player');
    net.onSystem = (text) => {
        chat.print(text, 'hint');
        // Pauza pokazuje liczbę graczy - odświeżamy ją.
        if (state === 'paused' && game?.net && menu.root.querySelector('.screen-pause')) menu.showPause();
    };
    net.onDisconnect = (reason) => { void disconnected(reason); };
}

async function disconnected(reason) {
    if (!game || state === 'loading') return;
    if (state === 'inventory') {
        inventoryScreen.close();
        quickTools.close();
        input.enabled = true;
    }
    state = 'loading';
    if (document.pointerLockElement) document.exitPointerLock();
    await game.stop({ save: false });
    closeWorld();
    menu.showJoin(`${TEXTS.disconnected}: ${reason}`);
}

async function joinGame(codeText, nameText) {
    if (state !== 'menu') return;
    const code = normalizeInviteCode(codeText);
    if (!code) {
        menu.showJoin(TEXTS.badInviteCode, String(codeText ?? ''));
        return;
    }
    settings.set('playerName', cleanName(nameText));
    const identity = playerIdentity();
    state = 'loading';
    menu.showLoading(TEXTS.connecting);
    let client = null;
    try {
        client = await NetClient.connect(code, {
            name: identity.name, id: identity.id, skin: skinDataURL(), server: settings.get('netServer')
        });
        menu.showLoading(TEXTS.downloadingWorld);
        const worldInfo = client.worldInfo();
        const start = worldInfo.player ?? { x: 0, z: 0 };
        await client.prefetch(start.x, start.z, START_LOAD_RADIUS + 1);
        diagnostics.breadcrumb('net.joined', 'Dołączono do gry znajomego.');
        state = 'menu';
        await playWorld(worldInfo, { client });
    } catch (error) {
        client?.lost?.('');
        diagnostics.record('warn', 'net.join.failed', 'Nie udało się dołączyć do gry.', { message: error?.message });
        state = 'menu';
        menu.showJoin(`${TEXTS.joinFailed}: ${error?.message ?? error}`, code);
    }
}

async function openToFriends(nameText) {
    if (!game || game.net) return;
    if (nameText !== undefined) settings.set('playerName', cleanName(nameText));
    const identity = playerIdentity();
    menu.showLoading(TEXTS.openingToFriends);
    const host = new NetHost({ name: identity.name, id: identity.id, server: settings.get('netServer') });
    wireNet(host);
    try {
        const code = await host.open(game);
        chat.print(TEXTS.hostOpened(code), 'success');
        diagnostics.breadcrumb('net.hosting', 'Świat otwarty dla znajomych.');
    } catch (error) {
        chat.print(TEXTS.hostFailed(error?.message ?? error), 'error');
    }
    if (game && state === 'paused') menu.showPause();
}

function closeToFriends() {
    if (!game?.net?.isHost) return;
    game.net.close();
    if (state === 'paused') menu.showPause();
}

function netState() {
    const net = game?.net;
    if (!net) return null;
    const players = net.players.players.size + 1;
    return net.isHost ? { role: 'host', code: net.code, players } : { role: 'client', host: net.hostName, players };
}

function copyText(text) {
    navigator.clipboard?.writeText(text).catch(() => {});
}


function closeWorld() {

    // Menu pokazuje postać bez ubrań z tego świata.
    setWornClothes([]);
    soilHint.hide();

    diagnostics.breadcrumb('world.closed', 'Zakończono rozgrywkę w świecie.');
    void diagnostics.flush();
    frameDiagnostics.reset('world-closed');

    game = null;

    achievements.detach();

    sounds.stopGameSounds();

    hotbar.reset();
    quickTools.close();
    quickTools.launcher.hidden = true;

    tutorialPanel.hide();

    terrainMap.close();

    chat.clear();


    state = 'menu';

    menu.showTitle();

}

// ------------------------------------------------------------
// PĘTLA GRY
// ------------------------------------------------------------

// Limit FPS (ustawienie): klatki przychodzą od przeglądarki
// (zwykle tyle, ile odświeża się monitor), a nadmiarowe pomijamy.
// nextFrameTime = kiedy wypada następna klatka; przesuwa się zawsze
// o równy odstęp, więc np. limit 60 na monitorze 144 Hz daje
// naprawdę 60 klatek, a nie co którąś klatkę monitora.

let lastFrameTime = 0;

let nextFrameTime = 0;

let fpsShownAt = 0;
let diagnosticState = null;


function animate(now) {

    requestAnimationFrame(animate);

    lastAnimateAt = performance.now();


    if (!game && document.hidden) {
        frameDiagnostics.reset('hidden');
        lastFrameTime = 0;
        nextFrameTime = 0;
        return;
    }

    const configuredLimit = settings.get('fpsLimit');
    const limit = game ? configuredLimit : Math.min(configuredLimit || 60, 60);

    if (limit > 0) {

        const interval = 1000 / limit;

        // Odrobina zapasu (1 ms), bo klatki przeglądarki nie
        // przychodzą idealnie równo.

        if (now < nextFrameTime - 1) {
            return;
        }

        // Po dłuższej przerwie nie nadrabiamy zaległych klatek.

        nextFrameTime = Math.max(nextFrameTime + interval, now - interval / 2);

    }


    const dt = lastFrameTime > 0
        ? Math.min((now - lastFrameTime) / 1000, 0.05)
        : 1 / 60;

    lastFrameTime = now;

    if (state !== diagnosticState) {
        diagnostics.breadcrumb('app.state', 'Zmiana stanu gry.', { from: diagnosticState, to: state });
        diagnosticState = state;
    }
    frameDiagnostics.beginFrame(now, {
        active: Boolean(game) && ['playing', 'chat', 'inventory'].includes(state),
        state, fpsLimit: configuredLimit, hidden: document.hidden
    });
    frameDiagnostics.beginStage('ui');


    // Dźwięki gry grają tylko w trakcie gry (w pauzie i w menu stoją;
    // menu ma swoje - src/audio/ui.js).

    sounds.setActive(Boolean(game) && (state === 'playing' || state === 'chat' || state === 'inventory'));
    music.update(dt, state);


    // Przyciski dotykowe (telefon) - zależnie od stanu.

    touch?.setState(game ? state : 'menu');

    touch?.update();


    // Niebieska nakładka, gdy kamera jest pod wodą.

    document.body.classList.toggle('underwater', Boolean(game?.water.underwater));


    if (!game) {
        menuBackdrop.update(dt);
        return;
    }


    perf.beginFrame(now);


    // Pasek bloków na dole ekranu.

    hotbar.update(game.inventory.slots.slice(0, HOTBAR_SIZE), game.inventory.selected, Boolean(game.spoilage?.active));
    quickTools.update(game, state === 'playing', touchMode, now);

    statusPanel.update(dt, game);

    soilHint.update(game, dt, state === 'playing' && game.cameraMode !== 'front');

    tutorialPanel.update(game);


    // Gra działa także przy otwartym czacie i ekwipunku.

    if (state === 'playing' || state === 'chat' || state === 'inventory') {

        // F3 - informacje debugowania w HUD.

        if (input.consumeKeyPress('F3')) {
            settings.set('showDebug', !settings.get('showDebug'));
        }


        perf.begin();
        frameDiagnostics.beginStage('update');

        try {
            game.update(dt);
            sounds.updateListener(game.camera);
        } finally { frameDiagnostics.endStage('update'); }

        perf.endUpdate();

        game.updateHud(infoElement);

    }
    else if (game.net && state !== 'loading') {

        // Gra ze znajomymi: w pauzie świat żyje dalej (inni grają),
        // tylko bez naszego sterowania.

        updateWithoutInput(dt);

    }


    chat.update();

    inventoryScreen?.update();

    crosshairElement.style.visibility = game.cameraMode === 'front' ? 'hidden' : '';

    terrainMap.weather = game.weather;
    terrainMap.thunder = game.thunder;
    terrainMap.update(game.player.pos.x, game.player.pos.z, game.player.yaw, game.player.pos.y);


    // W pauzie świat dalej jest widoczny pod menu.

    perf.begin();
    frameDiagnostics.beginStage('render');
    frameDiagnostics.beginGpu(renderer);

    try { game.render(); }
    finally {
        frameDiagnostics.endGpu();
        frameDiagnostics.endStage('render');
    }
    perf.endRender();

    perf.endFrame();
    frameDiagnostics.endStage('ui');
    frameDiagnostics.endFrame({ game, renderer });


    // Licznik FPS w rogu (odświeżany dwa razy na sekundę).

    if (!fpsElement.hidden && now - fpsShownAt > 500) {

        fpsShownAt = now;

        const summary = perf.summary(1);

        fpsElement.textContent = summary
            ? `${Math.round(summary.fps)} FPS | ${summary.frameMs.toFixed(1)} ms`
            : '-- FPS';

    }

}


window.addEventListener('resize', () => {

    applyAppSettings();

    game?.resize(window.innerWidth, window.innerHeight);
    menuBackdrop.resize(window.innerWidth, window.innerHeight);

});

// ------------------------------------------------------------
// START
// ------------------------------------------------------------

await loadTheme(settings.get('theme'));


// Ikonki bloków i pasek bloków na dole ekranu.

const blockIcons = await createBlockIcons();

achievements.setIcons(blockIcons);

const hotbar = new Hotbar(
    document.getElementById('hotbar'),
    blockIcons
);

const quickTools = new QuickTools(hotbar.root, blockIcons, {
    open: () => openInventory(null, true),
    close: closeInventory
});

// Ziemia pod celownikiem (1.29.0): jak szybko rosną tu rośliny.
const soilHint = new SoilHint();

let diagnosticErrorsShown = diagnostics.status().totalErrorOccurrences;
let diagnosticNoticeAt = -Infinity;
diagnostics.subscribe(status => {
    const newError = status.totalErrorOccurrences > diagnosticErrorsShown;
    diagnosticErrorsShown = status.totalErrorOccurrences;
    if (newError && game && performance.now() - diagnosticNoticeAt > 10000) {
        diagnosticNoticeAt = performance.now();
        hotbar.showName('Wystąpił błąd — szczegóły: Pauza → Diagnostyka i logi');
    }
});


// Ekwipunek (E) - te same ikonki.

const inventoryScreen = new InventoryScreen(blockIcons, {
    close: (relock) => closeInventory(relock)
});


// Sterowanie dotykowe (telefon, tablet) - przyciski na ekranie.

let touch = null;

function createTouchControls() {

    touch = new TouchControls(
        input,
        {
            pause: pauseGame,
            inventory: openInventory,
            chat: () => openChat(''),
            achievements: openAchievements,
            map: toggleMap,
            // W aplikacji na telefon gra i tak jest na pełnym ekranie.
            fullscreen: nativeApp ? null : toggleFullscreen,

            close: () => {

                if (state === 'chat') {
                    closeChat(true);
                }
                else if (state === 'inventory') {
                    closeInventory(true);
                }

            }
        },
        document.getElementById('hotbar')
    );

}

if (touchMode) {
    createTouchControls();
}


// Pierwsze dotknięcie ekranu palcem, a sterowanie dotykowe wyłączone
// (przeglądarka zgłosiła ekran jak w komputerze - zdarza się np. na
// telefonach z rysikiem): włączamy je od razu. Zostawione wyłączone
// tylko wtedy, gdy gracz sam tak chciał (?dotyk=0, /dotyk wyl).

function enableTouchMode() {

    if (touch) {
        return;
    }

    touchMode = true;

    input.pointerLock = false;

    if (document.pointerLockElement) {
        document.exitPointerLock();
    }

    // Lżejsze ustawienia telefonu tam, gdzie gracz nic nie zmieniał.
    settings.useDefaults(TOUCH_SETTINGS);

    createTouchControls();

    applyAppSettings();

    // (Menu zostaje, jak jest - to samo dotknięcie, np. "Wróć do gry",
    // od razu działa już po dotykowemu.)

    if (game) {

        game.touchMode = true;

        chat.print(TEXTS.touchHint, 'hint');

    }

    console.info('Sterowanie dotykowe włączone (dotknięcie ekranu).');

}

window.addEventListener('pointerdown', (event) => {

    if (event.pointerType === 'touch' && !touchMode && touchParameter === null) {
        enableTouchMode();
    }

}, { capture: true });

// ------------------------------------------------------------
// APLIKACJE: KOMPUTER (desktop/) I TELEFON (android/)
//
// W aplikacji na komputer jest obiekt window.desktop (desktop/preload.js):
// przed zamknięciem okna zapisujemy świat, a na ekranie tytułowym widać
// wersję gry i pobieraną aktualizację. W aplikacji na telefon to samo
// robi src/app/AndroidUpdates.js (wtyczka Aktualizacje). W przeglądarce
// nic się tu nie dzieje.
//
// appUpdates (dla komendy /aktualizacja) - niżej.
// ------------------------------------------------------------

// Ostatnia wersja ogłoszona na czacie (raz na wersję).
let announcedUpdate = null;

function announceUpdate(status) {

    if (status?.state !== 'ready' || !game || announcedUpdate === status.version) {
        return;
    }

    announcedUpdate = status.version;

    const text =
        status.kind === 'web' ? TEXTS.updateReadyInGameWeb(status.version) :
        status.kind === 'apk' ? TEXTS.updateReadyInGameApk(status.version) :
        TEXTS.updateReadyInGame(status.version);

    chat.print(text, 'hint');

}


if (window.desktop) {

    window.desktop.onBeforeClose(async () => {
        if (!(await saveBeforeLeaving())) return false;
        state = 'loading';
        if (game?.net?.isHost) game.net.close();
        if (game?.net?.isClient) game.net.leave(true);
        await diagnostics.dispose().catch(() => {});
        return true;
    });


    menu.setAppInfo({
        version: window.desktop.version,
        install: () => window.desktop.installUpdate(),
        download: () => window.desktop.downloadUpdate?.()
    });


    // Aktualizacje automatyczne (ustawienie) - aplikacja zapamiętuje je
    // u siebie (sprawdza wydania, zanim gra wystartuje).

    window.desktop.setAutoUpdates?.(settings.get('autoUpdates'));

    settings.onChange((key, value) => {

        if (key === 'autoUpdates') {
            window.desktop.setAutoUpdates?.(value);
        }

    });


    let desktopStatus = null;

    window.desktop.onUpdate((status) => {

        desktopStatus = status;

        menu.setUpdateStatus(status);

        // W trakcie gry - jedna informacja na czacie.

        announceUpdate(status);

    });


    appUpdates = {
        platform: 'desktop',
        version: window.desktop.version,
        status: () => desktopStatus,
        download: () => window.desktop.downloadUpdate?.(),
        install: () => {
            window.desktop.installUpdate();
            return desktopStatus?.state === 'ready';
        }
    };

}
else if (nativeApp === 'android' && AndroidUpdates.available()) {

    const updater = new AndroidUpdates({

        autoDownload: () => settings.get('autoUpdates'),

        onVersion: (version) => {

            menu.setAppInfo({
                version,
                install: () => updater.install(),
                download: () => updater.download()
            });

        },

        onStatus: (status) => {

            menu.setUpdateStatus(status);

            announceUpdate(status);

        },

        // Przed wczytaniem nowej wersji - zapis świata.

        beforeRestart: saveBeforeLeaving

    });

    updater.start().catch((error) => console.warn('Aktualizacje:', error));

    appUpdates = {
        platform: 'android',
        updater,
        get version() {
            return updater.version;
        },
        status: () => updater.status
    };

}


menu.showTitle();

requestAnimationFrame(animate);
