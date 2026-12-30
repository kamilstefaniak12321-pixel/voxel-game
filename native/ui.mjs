import { createCanvas } from '@napi-rs/canvas';
import { Pack } from './ui-inventory.mjs';
import { ink, gold, moss, clamp, cycle } from './ui-draw.mjs';
import { drawHud } from './ui-hud.mjs';
import { TerrainMap, MAP_LAYERS, MAP_SCALES } from '../src/ui/TerrainMap.js';
import { CommandRegistry } from '../src/commands/CommandRegistry.js';
import { GAME_COMMANDS } from '../src/commands/gameCommands.js';
import { diagnostics } from '../src/diagnostics/Diagnostics.js';
import { bindings, mouseCode } from '../src/input/bindings.js';
import { isCreative } from '../src/config.js';
import { playUi } from '../src/audio/ui.js';

export class NativeUI extends Pack {
    constructor(actions,settings) {
        super(actions,settings);
        this.map=new TerrainMap(createCanvas(1,1));
        this.commands=new CommandRegistry();
        for (const command of GAME_COMMANDS) this.commands.register(command);
        this.logs=[];
        this.history=[];
        this.debug={};
    }
    set game(game) {
        this.dispose();
        this._game=game;
        this.status=false;
        this.map.close();
        this.logs=[];
        this.history=[];
        this.lastSelected=null;
        this.slots.tab='blocks';
        if (game?.tutorial?.shouldOffer(this.newTutorial,true)) game.tutorial.start();
        this.newTutorial=false;
    }
    get game() {return this._game;}
    toast(message,seconds=3) {
        this.notice=String(message);
        this.noticeEnd=performance.now()+seconds*1000;
    }
    print(text,kind='player') {
        this.logs.push({text:String(text),kind,end:performance.now()+8500});
        if (this.logs.length>100) this.logs.shift();
    }
    textInput(value) {
        if (!this.field || !value || /[\x00-\x1f]/.test(value)) return;
        const max={chat:512,search:70,name:48,seed:64,code:80,player:28}[this.field] || 48;
        this.fields[this.field]=(this.fields[this.field]+value).slice(0,max);
        if (this.field==='search') this.page=0;
    }
    key(code,key='',shift=false) {
        if (this.screen==='loading') return true;
        if (this.binding) {
            this.assignKey(code);
            return true;
        }
        if (this.screen==='game') {
            if (code==='KeyE') this.openInventory();
            else if (code==='KeyN'&&!isCreative(this.game.mode)) this.show('tools');
            else if (code==='KeyL') this.show('achievements');
            else if (code==='KeyC') {
                this.status=!this.status;
                if (this.status) this.game.tutorial?.event('statusOpened');
            } else if (code==='KeyM') this.openMap();
            else if (code==='KeyT'||code==='Slash') {
                this.show('chat');
                this.field='chat';
                this.fields.chat=code==='Slash'?'/':'';
                this.historyIndex=this.history.length;
            } else return false;
            return true;
        }
        if (this.screen==='chat') {
            if (code==='Enter'||code==='NumpadEnter') this.submit();
            else if (code==='Escape') this.actions.resume();
            else if (code==='ArrowUp'||code==='ArrowDown') {
                this.historyIndex=clamp(this.historyIndex+(code==='ArrowUp'?-1:1),0,this.history.length);
                this.fields.chat=this.history[this.historyIndex]||'';
            } else if (code==='Tab'&&this.fields.chat.startsWith('/')) {
                const suggestions=this.commands.complete(this.fields.chat.slice(1),this.context());
                if (suggestions.length===1) this.fields.chat='/'+suggestions[0]+' ';
                else if (suggestions.length) this.print(suggestions.slice(0,12).join('   ·   '),'command');
            } else this.type(code,key);
            return true;
        }
        if (this.screen==='inventory') {
            if (this.field) {
                if (code==='Escape'||code==='Enter') this.field=null;
                else this.type(code,key);
            } else {
                const hover=this.hovered?.data;
                this.slots.hover=['creative','chest','slot','craft'].includes(hover?.kind)?hover:null;
                this.slots.onKeyDown({code,shiftKey:shift,preventDefault(){}});
            }
            return true;
        }
        if (this.screen==='map') {
            if (code==='Escape'||bindings.logical(code)==='KeyM') this.closeMap();
            if (code==='ArrowLeft'||code==='ArrowRight') this.layer(code==='ArrowLeft'?-1:1);
            if (code==='Minus'||code==='Equal') this.zoom(code==='Minus'?1:-1);
            return true;
        }
        if (this.screen==='tools' && ['Escape','KeyN','KeyE'].includes(bindings.logical(code))) {
            this.actions.resume();
            return true;
        }
        if (code==='Escape') this.back();
        else if (code==='Enter'||code==='NumpadEnter') {
            if (this.focus>=0&&this.hits[this.focus]) this.hits[this.focus].click(0,shift);
            else if (this.screen==='create') this.create();
            else if (this.screen==='join'||this.screen==='host') this.connect();
            else if (this.screen==='worlds'&&this.worlds.length) this.actions.start(this.worlds[this.page*4]);
            else this.hits[0]?.click(0,shift);
        } else if (code==='Tab' && ['create','join'].includes(this.screen)) {
            const names=this.screen==='create'?['name','seed']:['player','code'];
            this.field=cycle(names,this.field);
            this.focus=-1;
        } else if (['Tab','ArrowUp','ArrowDown'].includes(code)&&this.hits.length) {
            const n=this.hits.length;
            this.focus=(this.focus+n+(code==='ArrowUp'||shift?-1:1))%n;
            this.field=null;
        } else if (this.screen==='guide'&&['ArrowLeft','ArrowRight'].includes(code))
            this.changeChapter(code==='ArrowLeft'?-1:1);
        else if (['PageDown','PageUp'].includes(code)) this.scroll(code==='PageUp'?-1:1);
        else this.type(code,key);
        return true;
    }
    type(code,key) {
        if (!this.field) return;
        if (code==='Backspace') this.fields[this.field]=this.fields[this.field].slice(0,-1);
        else if (key?.length===1) this.textInput(key);
        else if (code==='Space') this.textInput(' ');
    }
    click(x,y,button=0,shift=false) {
        this.move(x,y);
        if (this.binding) return this.assignKey(mouseCode(button));
        const hit=this.hovered;
        if (this.screen!=='chat') this.field=null;
        if (hit && [0,2].includes(button)) {
            if (!hit.data) playUi('ui_click');
            hit.click(button,shift);
        }
    }
    scroll(delta) {
        if (this.screen==='map') this.zoom(Math.sign(delta));
        else this.page=clamp(this.page+Math.sign(delta),0,Math.max(0,this.pages-1));
    }
    context() {
        const game=this.game, unavailable=()=>this.print('Ta funkcja wymaga ponownego uruchomienia gry.','error');
        return { game, world:game.world, player:game.player, sky:game.sky, time:game.time,
            chat:{print:(...args)=>this.print(...args),clear:()=>{this.logs=[];}},
            diagnostics,commands:this.commands, map:this.map,updates:null,
            markProblem:()=>diagnostics.breadcrumb('game.marker','Gracz zaznaczył problem.'),
            openDiagnostics:()=>this.print('Logi są w katalogu zapisów gry.'),
            reload:unavailable,touch:{enabled:false,app:null,reload:unavailable} };
    }
    submit() {
        const line=this.fields.chat.trim();
        if (line) {
            this.history.push(line);
            if (this.history.length>100) this.history.shift();
            if (line.startsWith('/')) {
                const result=this.commands.execute(line.slice(1),this.context());
                if (result.text) this.print(result.text,result.ok?'success':'error');
            } else if (this.game.net) this.game.net.chatLine(line);
            else this.print(line);
        }
        if (this.map.isOpen) this.show('map');
        else this.actions.resume();
    }
    openMap(layer=this.map.layer,scale=this.map.scale) {
        const {player,world}=this.game;
        this.map.open(world.generator,player.pos.x,player.pos.z,layer,scale,player.yaw);
        this.show('map');
    }
    closeMap() {
        this.map.close();
        this.actions.resume();
    }
    layer(dir) { this.openMap(cycle(Object.keys(MAP_LAYERS),this.map.layer,dir)); }
    zoom(dir) {
        const next=MAP_SCALES[clamp(MAP_SCALES.indexOf(this.map.scale)+dir,0,MAP_SCALES.length-1)];
        if (next!==this.map.scale) this.openMap(this.map.layer,next);
    }
    drawMap() {
        const m=this.map,{player,weather,thunder}=this.game;
        m.weather=weather;
        m.thunder=thunder;
        m.update(player.pos.x,player.pos.z,player.yaw,player.pos.y);
        const {x,y,w,bottom}=this.panel('Mapa terenu',865,620);
        const d=465,X=x+d+25;
        this.box(x,y,d,d,'#081f18');
        this.ctx.drawImage(m.canvas,x,y,d,d);
        if (!m.marker.hidden) {
            this.ctx.save();
            this.ctx.translate(x+parseFloat(m.marker.style.left)*d/100,y+parseFloat(m.marker.style.top)*d/100);
            this.ctx.rotate(m.isSection?Math.PI/2:-player.yaw);
            this.ctx.beginPath();
            this.ctx.moveTo(0,-12);
            this.ctx.lineTo(7,8);
            this.ctx.lineTo(0,5);
            this.ctx.lineTo(-7,8);
            this.ctx.closePath();
            this.ctx.lineWidth=3;
            this.ctx.strokeStyle='#121c25';
            this.ctx.stroke();
            this.ctx.fillStyle='#ffda65';
            this.ctx.fill();
            this.ctx.restore();
        }
        this.button('‹    '+MAP_LAYERS[m.layer]+'    ›',X,y,316,b=>this.layer(b===2?-1:1));
        this.button('+',X,y+54,56,()=>this.zoom(-1));
        this.text('1 px  =  '+m.scale+' bl.',X+158,y+75,16,moss,'center');
        this.button('−',X+260,y+54,56,()=>this.zoom(1));
        m.entries.slice(0,13).forEach(([color,name],i)=>{
            this.box(X,y+114+i*23,15,15,color);
            this.text(name,X+24,y+120+i*23,15,ink,'left',291);
        });
        if (this.inside(x,y,d,d)) m.onHover({clientX:this.mouse.x,clientY:this.mouse.y},{left:x,top:y,width:d,height:d});
        else m.hover.textContent='';
        this.text(m.hover.textContent||'Środek mapy   '+m.center.x+'   /   '+m.center.z,x,bottom+24,16,moss,'left',w-8);
        this.button('Wróć do gry',X,y+422,316,()=>this.closeMap(),{main:true});
    }
    draw(ctx,width,height,timeSeconds) {
        this.begin(ctx,width,height,timeSeconds);
        try {
            const scene=this.screen;
            if (scene==='game'||scene==='chat') drawHud(this,scene==='chat');
            else {
                if (!this.game||scene==='loading') this.backdrop();
                if (scene!=='menu') this.box(0,0,this.w,this.h,'#0718147a');
                switch (scene) {
                    case 'menu': this.menu(); break;
                    case 'worlds': this.drawWorlds(); break;
                    case 'create': this.drawCreate(); break;
                    case 'confirm': this.confirm(); break;
                    case 'loading': this.loading(); break;
                    case 'settings': this.drawSettings(); break;
                    case 'achievements': this.drawAchievements(); break;
                    case 'guide': this.guide(); break;
                    case 'pause': this.pause(); break;
                    case 'inventory': this.inventory(); break;
                    case 'tools': this.tools(); break;
                    case 'map': this.drawMap(); break;
                    case 'join': case 'host': this.network(); break;
                }
            }
            if (this.noticeEnd>performance.now()) {
                const lines=this.lines(this.notice,700,17).slice(0,4);
                const y=scene==='game'?this.h-149:this.h-43;
                const span=Math.min(735,Math.max(...lines.map(s=>ctx.measureText(s).width))+40);
                this.box(this.cx-span/2,y-(lines.length-1)*23,span,35+(lines.length-1)*23,'#0e201df5');
                lines.forEach((s,i)=>this.text(s,this.cx,y+16+(i-lines.length+1)*23,17,gold,'center',span-16));
            }
        } finally {ctx.restore();}
    }
}
