import { createCanvas } from '@napi-rs/canvas';
import { statusView } from '../src/ui/StatusPanel.js';
import { drawHeart } from '../src/ui/HeartIcon.js';
import { getItemLabel } from '../src/items/ItemRegistry.js';
import { ink, gold, moss, clamp } from './ui-draw.mjs';

function environment(ui,g) {
    const {w,h,cx,cy,ctx}=ui;
    if (g.water?.underwater) {
        ctx.save();
        ctx.scale(w,h);
        const water=ctx.createRadialGradient(.5,.5,.24,.5,.5,.71);
        water.addColorStop(0,'rgba(40,110,170,.08)');
        water.addColorStop(1,'rgba(4,22,48,.5)');
        ctx.fillStyle=water;
        ctx.fillRect(0,0,1,1);
        ctx.restore();
    }
    const well=g.wellbeing;
    const frost=Math.max(well?.frost||0,g.freeze?.overlay||0), dim=well?.effects?.dim||0;
    if (frost>0||dim>0) {
        const fade=ctx.createRadialGradient(cx,cy,h*.2,cx,cy,Math.hypot(cx,cy));
        fade.addColorStop(0,'#00000000');
        fade.addColorStop(1,frost>0?'rgba(181,222,247,'+clamp(frost,0,1)+')':'rgba(0,0,0,'+clamp(dim,0,1)+')');
        ui.box(0,0,w,h,fade);
    }
    if (g.blackout?.phase==='out'||g.sleep?.lying) {
        ui.box(0,0,w,h,'#030707f8');
        if (g.sleep?.lying) ui.text('Rusz się lub kliknij, żeby wstać',cx,cy,20,ink,'center');
        return true;
    }
    return false;
}

function status(ui,g) {
    const well=g.wellbeing;
    if (!well?.active) return;
    if (ui.heartState!==well.state||!ui.heart) {
        ui.heart=createCanvas(1,1);
        drawHeart(ui.heart,well.state);
        ui.heartState=well.state;
    }
    ui.ctx.drawImage(ui.heart,18,18,44,40);
    if (well.breath<1) for (let i=0;i<5;i++) {
        ui.box(17+i*10,66,8,8,'#0e2426');
        if (i<Math.ceil(well.breath*5)) ui.box(18+i*10,67,6,6,'#a2e3fa');
    }
    if (!ui.status) return;
    const view=statusView(g),X=26,Y=92;
    ui.frame(X-10,Y-12,420,104+view.rows.length*26);
    ui.text(view.label,X+5,Y+16,20,gold,'left',390,true);
    ui.text(view.text,X+5,Y+47,15,ink,'left',385);
    view.rows.forEach(([label,value],i)=>{
        ui.text(label,X+5,Y+80+i*26,15,moss);
        ui.text(value,X+391,Y+80+i*26,15,ink,'right',271,true);
    });
}

function hotbar(ui,g) {
    const size=clamp(50*(ui.settings.get('hudScale')||100)/100,32,90);
    const y=ui.h-size-23,x=ui.cx-size*4.5;
    const bag=g.inventory;
    ui.box(x-5,y-5,size*9+10,size+10,'#081813c9');
    for (let i=0;i<9;i++) {
        const X=x+i*size,active=i===bag.selected;
        ui.box(X,y,size-1,size,active?gold:'#66836ad9');
        const edge=active?3:1;
        ui.box(X+edge,y+edge,size-1-edge*2,size-edge*2,active?'#37503a':'#122925');
        ui.icon(bag.get(i),X+6,y+6,size-12);
    }
    const selected=bag.selectedItem?.type;
    if (ui.lastSelected!==selected) {
        ui.lastSelected=selected;
        ui.labelEnd=performance.now()+2200;
    }
    if (selected&&ui.labelEnd>performance.now()) {
        const label=getItemLabel(selected);
        ui.font(17,true);
        const width=ui.ctx.measureText(label).width+27;
        ui.box(ui.cx-width/2,y-46,width,29,'#071b18c4');
        ui.text(label,ui.cx,y-33,17,ink,'center',width,true);
    }
    if (g.cameraMode!=='front') {
        for (const [color,t] of [['#061612aa',4],['#fffdf3',2]]) {
            ui.box(ui.cx-9,ui.cy-t/2,18,t,color);
            ui.box(ui.cx-t/2,ui.cy-9,t,18,color);
        }
    }
}

function tutorial(ui,g) {
    const view=g.tutorial?.view();
    if (!view) return;
    const lines=ui.lines(view.text+(view.wait?' '+view.wait:''),325,16);
    const X=ui.w-366;
    ui.frame(X-13,19,359,73+lines.length*21);
    ui.text(view.completed?'Zrobione!':view.index+' / '+view.total+'    '+view.title,X,45,17,gold,'left',328,true);
    lines.forEach((s,i)=>ui.text(s,X,75+i*21,16,ink));
}

function logs(ui,open) {
    const now=performance.now();
    let y=ui.h-(open?99:172);
    for (let i=ui.logs.length-1;i>=0&&y>65;i--) {
        const entry=ui.logs[i];
        if (!open&&entry.end<now) break;
        const color=({error:'#ffae99',hint:gold,success:'#bce1ad'})[entry.kind]||ink;
        for (const line of ui.lines(entry.text,652,16).reverse()) {
            if (y<64) break;
            ui.box(20,y-12,680,24,'#0a1c19d4');
            ui.text(line,32,y,16,color,'left',652);
            y-=24;
        }
    }
    if (open) ui.input('chat','Wiadomość lub /pomoc',20,ui.h-66,ui.w-40);
}

export function drawHud(ui,chat) {
    const g=ui.game;
    if (!g||environment(ui,g)) return;
    if (!chat) {
        hotbar(ui,g);
        status(ui,g);
        tutorial(ui,g);
    }
    if (ui.settings.get('showFps')) ui.text((ui.fps??0)+' FPS',80,34,17,gold,'left',128,true);
    if (g.updateHud) {
        g.updateHud(ui.debug);
        const lines=(ui.debug.innerHTML||'').split('<br>').filter(Boolean);
        if (!ui.status) lines.slice(0,28).forEach((line,i)=>{
            ui.font(14);
            const width=Math.min(ui.ctx.measureText(line).width+20,ui.w-50);
            ui.box(19,81+i*16,width,16,'#071b18ca');
            ui.text(line,29,89+i*16,14,ink,'left',width-18);
        });
    }
    logs(ui,chat);
}
