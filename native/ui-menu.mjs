import { Painter, ink, gold, moss, clamp, cycle } from './ui-draw.mjs';
import { GAME_TITLE, DEFAULT_GAME_MODE, DEFAULT_TERRAIN } from '../src/config.js';
import { GAME_MODES } from '../src/game/Game.js';
import { FIRE_MODES, NEW_WORLD_FIRE_MODE } from '../src/blocks/fireTraits.js';
import { TERRAIN_TYPES, terrainName } from '../src/world/terrain/generators.js';
import { SETTINGS_CHOICES, SETTINGS_RANGES, graphicsPreset, nextGraphicsPreset } from '../src/settings/Settings.js';
import { SETTINGS_TABS, ADVANCED_VIDEO } from '../src/ui/settingsLayout.js';
import { TEXTS } from '../src/ui/texts.js';
import { GUIDE } from '../src/ui/guide.js';
import { ACTIONS, bindings, formatKeys } from '../src/input/bindings.js';
import { ACHIEVEMENTS, TIERS } from '../src/achievements/list.js';
import pkg from './package.json' with { type: 'json' };

const OPTIONS = {
    video: SETTINGS_TABS.video,
    advanced: ADVANCED_VIDEO,
    models: SETTINGS_TABS.models,
    player: SETTINGS_TABS.player.filter(k => !['skin','keys'].includes(k)),
    keys: [],
    sound: SETTINGS_TABS.sound,
    game: ['hudScale', 'inventoryScale', 'menuMotion', 'meteorites', 'stormFlashes', 'showFps', 'tutorial'],
    experiments: SETTINGS_TABS.experiments
};

export class Menus extends Painter {
    constructor(actions, settings) {
        super();
        this.actions = actions;
        this.settings = settings;
        this.fields = {};
        this.worlds = [];
        this.screen = 'menu';
        this.group = 'video';
        this.chapter = 0;
    }
    set screen(value) {
        this._screen = value;
        this.hits = [];
        this.page = 0;
        this.focus = -1;
        this.field = null;
        this.binding = null;
    }
    get screen() { return this._screen; }
    show(screen) {
        this.screen = screen;
        this.actions.screenChanged?.(screen);
    }
    back() {
        if (this.screen === 'confirm') return this.show('worlds');
        if (this.screen === 'create') return this.show(this.worlds.length ? 'worlds' : 'menu');
        if (this.screen === 'worlds') return this.show('menu');
        if (this.screen === 'pause') return this.actions.resume();
        if (this.screen === 'settings') this.actions.saveSettings?.();
        if (this.screen !== 'menu') this.show(this.game ? 'pause' : 'menu');
    }
    menu() {
        const x = Math.max(60,this.w*.086), y = this.cy-253, w = 366;
        this.crestAt(x+w/2,y,318);
        for (const [dy,color] of [[6,'#081713'], [4,'#402d1b'], [2,'#bc9355'], [0,'#fff0c1']])
            this.text(GAME_TITLE,x+w/2,y+112+dy,59,color,'center',400,true);
        const items = [
            ['Graj',0,()=>this.worlds.length ? this.show('worlds') : this.createForm()],
            ['Poradnik',1,()=>this.show('guide')],
            ['Osiągnięcia',2,()=>this.show('achievements')],
            ['Ustawienia',3,()=>this.show('settings')]
        ];
        items.forEach(([name,icon,go],i) => {
            if (!i && this.actions.join) {
                this.button(name,x,y+179,182,go,{h:54,icon,main:true});
                this.button('Dołącz',x+194,y+179,w-194,()=>this.networkForm('join'),{h:54,size:20});
            } else this.button(name,x,y+179+i*66,w,go,{h:54,icon,main:i===0});
        });
        this.button('Zakończ grę',x,y+443,w,()=>this.actions.quit(),{h:46});
        this.text('Wersja '+pkg.version,x+w/2,y+520,15,moss,'center');
    }
    pause() {
        const {x,y,w} = this.panel('Pauza',460,550);
        const list = [
            ['Wróć do gry',()=>this.actions.resume()],
            ['Ustawienia',()=>this.show('settings')],
            ['Poradnik',()=>this.show('guide')],
            ['Osiągnięcia',()=>this.show('achievements')]
        ];
        const tutorial = this.game?.tutorial;
        if (tutorial?.allowed) list.push(tutorial.active ?
            ['Zakończ samouczek',()=>tutorial.stop()] :
            ['Zacznij samouczek',()=>{ tutorial.start(); this.actions.resume(); }]);
        if (this.actions.host && !this.game?.net?.isClient) {
            const invite=this.game?.net?.code;
            list.push([invite?'Kod zaproszenia   '+invite:'Zaproś do świata',()=>this.networkForm('host')]);
        }
        list.push([this.game?.net?.isClient?'Rozłącz i wróć do menu':'Zapisz i wróć do menu',()=>this.actions.leave()]);
        list.forEach(([name,go],i)=>this.button(name,x,y+i*59,w,go,{main:!i,h:48}));
        this.text('Esc  ·  Wróć do gry',this.cx,y+425,15,moss,'center');
    }
    networkForm(screen) {
        this.show(screen);
        this.fields.player=this.settings.get('playerName')||'';
        this.fields.code='';
        if (!this.game?.net?.isHost) this.field=screen==='join'?'code':'player';
    }
    connect() {
        const {code,player}=this.fields;
        if (this.screen==='join') {
            if (code.trim()) this.actions.join(code.trim(),player.trim());
        } else if (!this.game?.net?.isHost) this.actions.host(player.trim());
    }
    network() {
        const join=this.screen==='join';
        const {x,y,w,bottom}=this.panel(join?'Dołącz do świata':'Zaproś do świata',560,351);
        if (this.game?.net?.isHost) {
            this.text('Przekaż znajomym kod zaproszenia',this.cx,y+15,18,moss,'center');
            this.text(this.game.net.code,this.cx,y+85,40,gold,'center',w,true);
            this.button('Zamknij połączenie',x+167,bottom,w-167,()=>this.actions.closeHost(),{danger:true});
        } else {
            this.text('Imię gracza',x,y+8,16,moss);
            this.input('player','Gracz',x,y+27,w);
            if (join) {
                this.text('Kod zaproszenia',x,y+103,16,moss);
                this.input('code','Kod od gospodarza',x,y+122,w);
            } else this.text('Znajomi dołączą do tego świata po podaniu kodu.',x,y+125,17,moss);
            this.button(join?'Dołącz':'Utwórz zaproszenie',x+167,bottom,w-167,
                join&&!this.fields.code.trim()?null:()=>this.connect(),{main:true});
        }
        this.button('Wróć',x,bottom,152,()=>this.back());
    }
    createForm() {
        Object.assign(this.fields, { name:'', seed:'', terrain:DEFAULT_TERRAIN, mode:DEFAULT_GAME_MODE,
            fire:NEW_WORLD_FIRE_MODE, tutorial:this.settings.get('tutorial') });
        this.show('create');
        this.field = 'name';
    }
    create() {
        const {name,seed,terrain,mode,fire} = this.fields;
        this.newTutorial=mode==='adventure' && this.fields.tutorial;
        this.actions.create(name.trim() || 'Mój świat',seed.trim(),terrain,mode,fire);
    }
    drawCreate() {
        const {x,y,w,bottom}=this.panel('Nowy świat',650,555);
        const f=this.fields;
        this.text('Nazwa świata',x,y+15,16,moss);
        this.text('Ziarno świata',x+338,y+15,16,moss);
        this.input('name','Mój świat',x,y+36,320);
        this.input('seed','Losowe',x+338,y+36,w-338);
        const terrain = Object.keys(TERRAIN_TYPES).filter(k=>!TERRAIN_TYPES[k].hidden &&
            (!TERRAIN_TYPES[k].developer || f.mode==='developer'));
        const choice = (label,kind,values,display,row) => {
            this.button(label+'  ·  '+display,x,y+105+row*55,w,b=>{
                f[kind] = cycle(values,f[kind],b===2?-1:1);
                if (f.mode!=='developer' && TERRAIN_TYPES[f.terrain].developer) f.terrain=DEFAULT_TERRAIN;
            },{left:true,h:45});
            this.text('‹      ›',x+w-18,y+126+row*55,20,gold,'right');
        };
        choice('Tryb gry','mode',Object.keys(GAME_MODES),GAME_MODES[f.mode],0);
        choice('Teren','terrain',terrain,terrainName(f.terrain),1);
        choice('Pożary','fire',Object.keys(FIRE_MODES),FIRE_MODES[f.fire],2);
        this.lines(TEXTS.terrainNotes[f.terrain] || '',w,16).slice(0,3)
            .forEach((line,i)=>this.text(line,x,y+284+i*21,16,moss));
        if (f.mode==='adventure' && this.settings.get('tutorial')) {
            this.button(f.tutorial?'Samouczek włączony':'Samouczek wyłączony',x,y+345,237,()=>{f.tutorial=!f.tutorial;},{h:36,size:16});
        }
        this.button('Wróć',x,bottom,170,()=>this.back());
        this.button('Stwórz świat',x+185,bottom,w-185,()=>this.create(),{main:true});
    }
    drawWorlds() {
        const {x,y,w,bottom}=this.panel('Wybierz świat',730,584);
        const first=this.pager(x+w-180,y,180,this.worlds.length,4);
        this.button('Nowy świat',x,y,180,()=>this.createForm(),{main:true,h:36});
        if (this.actions.importWorld) this.button('Importuj',x+194,y,140,()=>this.actions.importWorld(),{h:36});
        if (!this.worlds.length) this.text(TEXTS.noWorlds,this.cx,this.cy,18,moss,'center');
        this.worlds.slice(first,first+4).forEach((info,i)=>{
            const top=y+57+i*92;
            const hot=this.hit(x,top,w,81,()=>this.actions.start(info));
            this.box(x,top,w,81,hot?'#385f4d':'#1c4137');
            this.box(x,top,4,81,hot?gold:'#6e9877');
            this.text(info.name,x+18,top+24,21,ink,'left',w-240,true);
            const date=new Date(info.lastPlayed || info.created).toLocaleDateString('pl-PL');
            this.text([GAME_MODES[info.gameMode]||'Kreatywny',terrainName(info.terrain),date].join('   ·   '),x+18,top+55,16,moss,'left',w-224);
            let edge=x+w-12;
            if (this.actions.deleteWorld) {
                this.button('Usuń',edge-68,top+21,68,()=>{this.selected=info;this.show('confirm');},{danger:true,h:38,size:15});
                edge-=80;
            }
            if (this.actions.exportWorld) {
                this.button('Eksportuj',edge-98,top+21,98,()=>this.actions.exportWorld(info),{h:38,size:15});
                edge-=110;
            }
            this.text('Graj  ›',edge-8,top+40,18,gold,'right',78,true);
        });
        this.button('Wróć',x,bottom,160,()=>this.back());
    }
    confirm() {
        const {x,y,w,bottom}=this.panel('Usunąć świat?',562,258);
        this.text(this.selected.name,this.cx,y+18,22,gold,'center',w,true);
        this.text('Tego zapisu nie będzie można odzyskać.',this.cx,y+61,17,moss,'center');
        this.button('Anuluj',x,bottom,245,()=>this.back(),{main:true});
        this.button('Usuń świat',x+w-245,bottom,245,()=>{
            this.show('worlds');
            this.actions.deleteWorld(this.selected);
        },{danger:true});
    }
    drawSettings() {
        const {x,y,w,bottom}=this.panel('Ustawienia',850,580);
        Object.keys(OPTIONS).forEach((group,i)=>{
            this.button(TEXTS.settingsTabs[group] || (group==='keys'?'Klawisze':'Zaawansowane'),x,y+i*50,195,()=>{
                this.group=group;
                this.page=0;
            },{main:this.group===group,left:true});
        });
        const group=OPTIONS[this.group];
        if (this.group==='keys') this.drawKeys(x+216,y,w-216,bottom);
        if (this.group==='player' && !this.game && this.actions.resetSkin) {
            this.text('Przeciągnij skórkę PNG na menu.',x+216,y+315,16,moss);
            this.button('Przywróć domyślną skórkę',x+216,y+343,278,()=>this.actions.resetSkin(),{h:38});
        }
        if (this.group==='video' && !this.game && this.actions.removePack) {
            this.text('Przeciągnij plik ZIP na menu, aby wczytać tekstury.',x+216,y+315,16,moss);
            if (this.pack) {
                this.text(this.pack,x+216,y+362,17,gold,'left',365);
                this.button('Usuń paczkę',x+w-163,y+343,163,()=>this.actions.removePack(),{h:38,danger:true});
            }
        }
        const first=group.length>8 ? this.pager(x+w-165,bottom+4,165,group.length,8) : 0;
        group.slice(first,first+8).forEach((key,i)=>{
            const preset=key==='graphicsPreset';
            const value=preset ? graphicsPreset(this.settings) : this.settings.get(key);
            const label=typeof TEXTS[key]==='function' ? TEXTS[key](value) : key+'  ·  '+value;
            const range=SETTINGS_RANGES[key], choices=SETTINGS_CHOICES[key];
            const change=(dir)=>{
                if (preset) return nextGraphicsPreset(this.settings);
                const next=range?clamp(value+dir*range.step,range.min,range.max):
                    choices?cycle(choices,value,dir):!value;
                this.settings.set(key,next);
            };
            const X=x+216,Y=y+i*49,W=w-216;
            if (!range) this.button(label,X,Y,W,b=>change(b===2?-1:1),{left:true,h:40});
            else {
                this.button('−',X,Y,43,()=>change(-1),{h:40,size:23});
                this.button('+',X+W-43,Y,43,()=>change(1),{h:40,size:22});
                const a=X+54,len=W-108;
                this.hit(a,Y,len,40,()=>{
                    const n=range.min+(this.mouse.x-a)/len*(range.max-range.min);
                    this.settings.set(key,clamp(Math.round(n/range.step)*range.step,range.min,range.max));
                });
                this.text(label,a+len/2,Y+13,17,ink,'center',len);
                this.box(a,Y+32,len,4,'#4e705d');
                this.box(a,Y+32,len*(value-range.min)/(range.max-range.min),4,gold);
            }
        });
        this.button('Gotowe',x,bottom,195,()=>this.back(),{main:true});
        if (this.actions.toggleFullscreen && this.group!=='keys')
            this.button('Pełny ekran  ·  F11',x+216,bottom,215,()=>this.actions.toggleFullscreen());
    }
    assignKey(code) {
        const id=this.binding;
        this.binding=null;
        if (!code||code==='Escape') return;
        if (code==='F2') return this.toast('F2 służy do robienia zrzutów ekranu.');
        const result=bindings.assign(id,code);
        if (!result.ok) this.toast(result.reason);
        else this.settings.set('keys',bindings.custom);
    }
    drawKeys(x,y,w,bottom) {
        const start=this.pager(x+w-165,bottom+4,165,ACTIONS.length,8);
        ACTIONS.slice(start,start+8).forEach(({id,label},i)=>{
            const Y=y+i*49, active=this.binding===id;
            this.text(label,x,Y+19,17,active?gold:ink,'left',w-226);
            this.button(active?'Wybierz klawisz…':bindings.label(id),x+w-203,Y,203,b=>{
                if (b===2) {
                    bindings.restore(id);
                    this.settings.set('keys',bindings.custom);
                } else this.binding=id;
            },{main:active,h:39});
        });
        this.button('Przywróć domyślne',x,bottom,227,()=>{
            bindings.reset();
            this.settings.set('keys',{});
        });
    }
    guide() {
        const {x,y,w,bottom}=this.panel('Poradnik',880,594);
        const chapter=GUIDE[this.chapter];
        this.button('‹',x,y,50,()=>this.changeChapter(-1),{size:27});
        this.button('›',x+w-50,y,50,()=>this.changeChapter(1),{size:27});
        this.text((this.chapter+1)+' / '+GUIDE.length+'     '+chapter.title,this.cx,y+20,21,gold,'center',w-120,true);
        const lines=chapter.lines.flatMap(line=>{
            const value=typeof line==='string'?line:(line.keys?line.keys+'    ':'')+line.text;
            return this.lines(formatKeys(value),w-27,17).map((text,index)=>({text,index}));
        });
        const offset=this.pager(x+w-185,bottom+4,185,lines.length,12);
        lines.slice(offset,offset+12).forEach(({text,index},i)=>{
            if (!index) this.box(x+3,y+77+i*27,5,5,gold);
            this.text(text,x+21,y+79+i*27,17,ink,'left',w-23);
        });
        this.button('Wróć',x,bottom,170,()=>this.back());
        this.text('←   →    Zmień rozdział',this.cx,bottom+19,16,moss,'center');
    }
    changeChapter(n) {
        this.chapter=(this.chapter+GUIDE.length+n)%GUIDE.length;
        this.page=0;
    }
    drawAchievements() {
        const {x,y,w,bottom}=this.panel('Osiągnięcia',830,590);
        const book=this.achievements;
        const summary=book?.summary();
        const first=this.pager(x+w-185,bottom+4,185,ACHIEVEMENTS.length,6);
        if (summary) this.text(summary.unlocked+' / '+summary.total+'     ·     '+summary.points+' pkt',x+w,y-45,17,gold,'right');
        ACHIEVEMENTS.slice(first,first+6).forEach((a,i)=>{
            const have=book?.has(a.id), secret=a.secret&&!have, Y=y+i*70;
            this.box(x,Y,w,62,have?'#385b42':'#1c3d35');
            if (!secret && a.icon) this.icon({type:a.icon},x+8,Y+8,46);
            else this.text('?',x+30,Y+30,22,moss,'center');
            this.text(secret ? TEXTS.achievementSecret : a.title,x+68,Y+16,18,have?gold:ink,'left',w-205,true);
            this.text(have?'Zdobyte':TIERS[a.tier].name,x+w-15,Y+16,15,have?gold:moss,'right');
            this.text(secret?TEXTS.achievementSecretTask:have?a.comment:a.task,x+68,Y+43,16,moss,'left',w-82);
        });
        this.button('Wróć',x,bottom,175,()=>this.back());
    }
    loading() {
        const p=this.progress || {};
        this.frame(this.cx-303,this.cy-112,606,224);
        this.text(typeof p==='string'?p:p.title||'Wczytywanie świata',this.cx,this.cy-62,26,ink,'center',550,true);
        this.text(p.detail||'',this.cx,this.cy-15,17,moss,'center',540);
        this.box(this.cx-265,this.cy+33,530,13,'#0b1c19');
        if (Number.isFinite(p.ratio)) this.box(this.cx-265,this.cy+33,530*clamp(p.ratio,0,1),13,gold);
        else this.box(this.cx-48+215*Math.sin(this.time*2),this.cy+33,96,13,gold);
    }
}
