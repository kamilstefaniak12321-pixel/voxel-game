import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { Settings } from '../src/settings/Settings.js';
import { Game } from '../src/game/Game.js';
import { PerfMonitor } from '../src/game/PerfMonitor.js';
import { MenuBackdrop } from '../src/menu/MenuBackdrop.js';
import { menuSettings } from '../src/menu/menuScene.js';
import { AchievementBook } from '../src/achievements/AchievementBook.js';
import { InputManager } from '../src/input/InputManager.js';
import { bindings, plainKeys } from '../src/input/bindings.js';
import { SoundManager } from '../src/audio/SoundManager.js';
import { MusicManager } from '../src/audio/MusicManager.js';
import { setUiSounds } from '../src/audio/ui.js';
import { POTATO_RENDER_SCALE, START_LOAD_RADIUS } from '../src/config.js';
import { createWorldInfo, seedFromText } from '../src/storage/WorldStorage.js';
import { applyPlantModelLevel } from '../src/rendering/PlantModelLevels.js';
import { setLeafParts } from '../src/rendering/ChunkMesher.js';
import { plantWindUniforms } from '../src/rendering/PlantWind.js';
import { atlasReady } from '../src/rendering/TextureAtlas.js';
import { skinReady, setWornClothes, skinDataURL, setSkinFromURL, resetSkin } from '../src/player/skin.js';
import { NetHost } from '../src/net/NetHost.js';
import { NetClient } from '../src/net/NetClient.js';
import { cleanName, normalizeInviteCode, newPlayerId } from '../src/net/protocol.js';
import { controls } from './input.mjs';
import { NativeUI } from './ui.mjs';
import { Overlay } from './overlay.mjs';
import { screenshot } from './graphics.mjs';
import { importPack, getPackInfo, resetPack } from './packs.mjs';
import { root } from './base.mjs';

export class Application {
    constructor(gpu, storage, profile, hidden) {
        this.gpu = gpu;
        this.storage = storage;
        this.profile = profile;
        this.hidden = hidden;
        this.settings = new Settings();
        this.input = new InputManager(gpu.renderer.domElement);
        this.overlay = new Overlay(gpu);
        this.sounds = new SoundManager(this.settings);
        setUiSounds(this.sounds);
        this.music = new MusicManager(this.sounds,this.settings);
        this.actions = {
            create: (name,seed,terrain,mode,fire) => this.start(createWorldInfo(name,seedFromText(seed),terrain,mode,fire),true),
            start: info => this.start(info),
            deleteWorld: info => this.task('Usuwanie świata',async()=>{
                await this.storage.deleteWorld(info.id);
                await this.refresh();
                this.screen('worlds');
            }),
            pause: () => this.screen('pause'),
            resume: () => this.screen('game'),
            leave: () => this.leave(),
            quit: () => {this.exitRequested = true;},
            toggleFullscreen: () => this.controls.fullscreen(),
            screenChanged: () => this.controls.sync(),
            screenshot: () => {this.capture = true;},
            saveSettings: () => this.settings.save(),
            join: (code,name) => this.join(code,name),
            host: name => this.host(name),
            closeHost: () => { this.game?.net?.close(); this.screen('pause'); },
            removePack: () => this.changePack(null),
            resetSkin: () => this.changeSkin(null)
        };
        this.ui = new NativeUI(this.actions,this.settings);
        this.ui.renderer = gpu.renderer;
        // Mniejszy promień wyłącznie w tle menu. Rozgrywka ma własne ustawienia.
        const scene = menuSettings(this.settings);
        const menu = {viewDistance:80,loadBudget:12};
        this.panorama = new MenuBackdrop(gpu.renderer,this.settings,{
            sceneSettings:{get:key => menu[key] ?? scene.get(key)}
        });
        this.ui.achievements = new AchievementBook();
        this.controls = controls(gpu,this.input,this.ui,this.overlay,this.actions,hidden);
        this.frames = 0;
        this.lastFps = performance.now();
        this.active = true;
    }

    async init() {
        const {win,glfw} = this.gpu;
        const icon = await loadImage(join(root,'desktop','icon.png'));
        const badge = createCanvas(64,64).getContext('2d');
        badge.drawImage(icon,0,0,64,64);
        win.icon = {width:64,height:64,data:badge.getImageData(0,0,64,64).data,noflip:true};
        this.updateSettings(null);
        this.settings.onChange(key=>this.updateSettings(key));
        this.loading('Various Roots','Przygotowywanie tekstur i modeli…',.25);
        this.draw();
        if (!this.hidden) win.show();
        win.swapBuffers();
        const pump = setInterval(()=>glfw.pollEvents(),40);
        try {
            await Promise.all([this.refresh(),this.ui.ready,atlasReady,skinReady]);
            this.ui.pack = (await getPackInfo())?.name;
            this.screen('menu');
            this.sounds.unlock();
            this.music.unlock();
        } finally { clearInterval(pump); }
        win.on('drop',e=>{
            if (this.game || this.busy || e.files?.length!==1) return;
            const [file] = e.files;
            if (/\.zip$/i.test(file)) void this.changePack(file);
            if (/\.png$/i.test(file)) void this.changeSkin(file);
        });
    }

    async refresh() { this.ui.worlds = await this.storage.listWorlds(); }

    screen(name) {
        this.ui.screen = name;
        this.controls.sync();
    }

    loading(title,detail='',ratio=.4) {
        this.ui.progress = {title,detail,ratio};
        this.screen('loading');
    }

    // Tylko jedna operacja na świecie może być w toku. Zamknięcie okna
    // podczas wczytywania czeka na zakończenie, potem zapisuje grę.
    async task(title,fn) {
        if (this.busy) return;
        this.busy = true;
        this.loading(title);
        try {
            await wait(20);
            await fn();
        } catch (error) {
            console.error(title,error);
            this.screen(this.game ? 'pause':'menu');
            this.ui.toast(error.message,7);
            if (this.hidden) throw error;
            this.exitRequested = false;
        } finally { this.busy = false; }
    }

    changeSkin(file) {
        return this.task('Skórka gracza',async()=>{
            if (file) {
                if ((await stat(file)).size > 1024*1024) throw Error('Plik skórki przekracza 1 MB.');
                const png = await readFile(file);
                if (png.length < 33 || png.toString('hex',0,8)!=='89504e470d0a1a0a' ||
                    png.readUInt32BE(16)!==64 || ![32,64].includes(png.readUInt32BE(20))) {
                    throw Error('Wybierz PNG o wymiarach 64 × 64 lub 64 × 32.');
                }
                this.ui.toast(await setSkinFromURL('data:image/png;base64,'+png.toString('base64'),basename(file)));
            } else {
                await resetSkin();
                this.ui.toast('Przywrócono domyślną skórkę.');
            }
            this.screen(this.game ? 'pause':'menu');
        });
    }

    changePack(file) {
        return this.task('Tekstury',async()=>{
            if (file) await importPack(file);
            else await resetPack();
            this.ui.pack = (await getPackInfo())?.name;
            this.screen('menu');
            this.ui.toast('Uruchom grę ponownie, aby zmienić tekstury.',7);
        });
    }

    start(info,fresh=false) {
        return this.task('Wczytywanie świata',async()=>{
            if (fresh) await this.storage.saveWorld(info);
            await this.open(info);
        });
    }

    async open(info,client=null) {
        this.panorama.stop();
        this.ui.panorama = false;
        const {renderer} = this.gpu;
        const game = await Game.start(renderer,this.input,client ? null : this.storage,info,this.settings,
            client ? {savedChunks:client.store} : {});
        this.game = this.ui.game = game;
        game.perf = new PerfMonitor();
        if (client) { client.attach(game); this.wire(client); }
        game.sounds = this.sounds;
        game.achievements = this.ui.achievements;
        game.achievements.attach(game,info);
        game.onNotice = text => this.ui.toast(plainKeys(text));
        game.onMessage = text => this.ui.print(plainKeys(text),'hint');
        game.onOpenChest = chest => this.ui.openInventory(chest);
        game.onOpenAchievements = () => this.screen('achievements');
        game.onClothes = equip => setWornClothes(equip);
        game.clothesChanged();
        game.resize(innerWidth,innerHeight);
        this.screen('game');
    }

    leave({save=true,quit=false}={}) {
        if (this.ui.slots?.isOpen) this.ui.slots.close();
        return this.task(save?'Zapisywanie świata':'Zamykanie świata',async()=>{
            if (this.game && !(await this.game.stop({save}))) throw Error('Błąd zapisu. Sprawdź wolne miejsce i spróbuj ponownie.');
            this.ui.achievements.detach();
            this.ui.game = this.game = null;
            setWornClothes([]);
            this.sounds.setActive(false);
            if (quit) this.done = true;
            else { await this.refresh(); this.screen('menu'); }
        });
    }

    identity(name) {
        if (!this.settings.get('playerId')) this.settings.set('playerId',newPlayerId());
        this.settings.set('playerName',cleanName(name));
        return {id:this.settings.get('playerId'),name:this.settings.get('playerName'),server:this.settings.get('netServer')};
    }

    wire(session) {
        session.onChat = (who,text) => this.ui.print('<'+who+'> '+text,'player');
        session.onSystem = text => this.ui.print(text,'hint');
        session.onDisconnect = reason => {
            if (this.game && !this.busy) this.leave({save:false}).then(()=>this.ui.toast(reason,6));
        };
    }

    host(name) {
        return this.task('Udostępnianie świata',async()=>{
            this.closeNetwork ??= await (await import('./network.mjs')).installNetwork();
            const host = new NetHost(this.identity(name));
            this.wire(host);
            await host.open(this.game);
            this.screen('pause');
        });
    }

    join(code,name) {
        return this.task('Łączenie ze światem',async()=>{
            const invite = normalizeInviteCode(code);
            if (!invite) throw Error('Sprawdź kod zaproszenia.');
            this.closeNetwork ??= await (await import('./network.mjs')).installNetwork();
            const client = await NetClient.connect(invite,{...this.identity(name),skin:skinDataURL()});
            try {
                const info = client.worldInfo();
                const start = info.player ?? {x:0,z:0};
                await client.prefetch(start.x,start.z,START_LOAD_RADIUS+1);
                await this.open(info,client);
            } catch (error) { client.lost(''); throw error; }
        });
    }

    updateSettings(key) {
        const s = this.settings;
        if (!key || key==='keys') bindings.load(s.get('keys'));
        if (!key || ['plantWind','plantModels','leafModel','potato'].includes(key)) {
            plantWindUniforms.uPlantSway.value = s.get('plantWind') ? 1:0;
            const leaves = setLeafParts(s.get('leafModel')==='parts' && !s.get('potato'));
            const models = applyPlantModelLevel(s.get('plantModels'));
            if (leaves) this.game?.world.remeshAll();
            else if (models) this.game?.world.remeshPlants();
        }
        if (!key || key==='renderScale' || key==='potato') this.resize(true);
        this.game?.applySettings(key);
        if (this.panorama.active) this.panorama.applySettings();
        this.overlay.dirty = true;
    }

    resize(force=false) {
        const {renderer,win} = this.gpu;
        const {width:w,height:h} = win.framebufferSize;
        if (!w || !h) return false;
        if (!force && this.width===w && this.height===h) return true;
        this.width = globalThis.innerWidth = w;
        this.height = globalThis.innerHeight = h;
        const scale = Math.min(this.settings.get('renderScale'),this.settings.get('potato') ? POTATO_RENDER_SCALE:100)/100;
        renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
        renderer.setViewport(0,0,w,h);
        this.game?.resize(w,h);
        this.panorama.resize(w,h);
        this.overlay.resize(w,h);
        return true;
    }

    tick(dt) {
        const {game,ui,input,sounds,music} = this;
        this.elapsed = dt;
        const live = ['game','chat','inventory','tools'].includes(ui.screen);
        sounds.setActive(Boolean(game && live && this.active));
        music.update(dt,game ? live?'playing':'paused' : 'menu');
        if (game && !this.busy) game.perf.beginFrame(performance.now());
        if (game && !this.busy && (live || game.net)) {
            if (input.consumeKeyPress('F3')) this.settings.set('showDebug',!this.settings.get('showDebug'));
            game.perf.begin();
            game.update(dt);
            sounds.updateListener(game.camera);
            game.perf.endUpdate();
        }
    }

    draw(now=performance.now()) {
        const {renderer} = this.gpu;
        if (this.game && !this.busy) {
            this.game.perf.begin();
            this.game.render();
            this.game.perf.endRender();
            this.game.perf.endFrame();
        }
        else {
            renderer.setClearColor(0x102c26,1);
            renderer.clear();
            const animated = !this.game && this.ui.screen!=='loading' && this.settings.get('menuMotion')!=='off';
            const p = this.panorama;
            if (animated) {
                if (!p.active && !p.failed) void p.start();
                const view = ({create:'mountains',worlds:'river',settings:'forest',guide:'mountains'})[this.ui.screen] ?? 'home';
                if (p.view!==view) p.setView(view);
                p.update(this.elapsed ?? 0);
            } else if (p.active && !this.busy) p.stop();
            const ready = Boolean(animated && p.world?.ready);
            if (ready!==this.ui.panorama) {
                this.ui.panorama = ready;
                this.overlay.dirty = true;
            }
        }
        this.overlay.draw(this.ui,now);
        if (this.capture) {
            this.capture = false;
            const dir = join(this.profile,'Zrzuty');
            const file = join(dir,new Date().toISOString().replaceAll(':','-')+'.png');
            const data = screenshot(this.width,this.height);
            mkdir(dir,{recursive:true}).then(()=>writeFile(file,data))
                .then(()=>this.ui.toast('Zapisano zrzut ekranu')).catch(error=>this.ui.toast(error.message));
        }
    }

    async run() {
        const {win,glfw} = this.gpu;
        let last = performance.now();
        while (!this.done) {
            glfw.pollEvents();
            if (win.shouldClose) { win.shouldClose=false; this.exitRequested=true; }
            if (this.exitRequested && !this.busy) {
                if (!this.game) break;
                await this.leave({quit:true});
                continue;
            }
            const active = Boolean(win.getWindowAttrib(glfw.FOCUSED));
            if (active !== this.active) {
                this.active = active;
                this.music.setForeground(active);
                if (!active && this.ui.screen==='game') this.screen('pause');
            }
            const now = performance.now();
            this.tick(Math.min(.1,(now-last)/1000));
            last = now;
            if (this.resize()) {
                this.draw(now);
                win.swapBuffers();
                this.frames++;
            }
            if (now-this.lastFps>=500) {
                this.ui.fps = Math.round(this.frames*1000/(now-this.lastFps));
                this.lastFps = now;
                this.frames = 0;
            }
            const limit = !this.active ? 100 : this.ui.screen==='game' ? 0 : 1000/30;
            await wait(Math.max(0,limit-(performance.now()-now)));
        }
    }

    async dispose() {
        this.panorama.dispose();
        this.ui.dispose?.();
        await this.closeNetwork?.();
        this.music.dispose();
        this.sounds.setActive(false);
        await this.sounds.context?.close();
        this.overlay.dispose();
    }
}
