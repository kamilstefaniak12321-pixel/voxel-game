import { readFileSync } from 'node:fs';
import { loadImage } from '@napi-rs/canvas';

export const ink = '#fff1cc', gold = '#f6ca7b', moss = '#bccfb7', forest = '#122d27';
export const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
export const cycle = (a, v, dir = 1) => a[(a.indexOf(v) + dir + a.length) % a.length];
const glyph = name => loadImage(readFileSync(new URL('../assets/ui/' + name + '.svg', import.meta.url)));
const [valley, crest, signs] = await Promise.all(['dolina', 'szlak', 'znaki'].map(glyph));

// Współrzędne okien i celów myszy żyją w jednej przestrzeni. Przy zmianie
// rozdzielczości skaluje się cały interfejs, bez zależności od DPI monitora.
export class Painter {
    constructor() {
        this.scale = 1;
        this.hits = [];
        this.mouse = { x: -1, y: -1 };
        this.focus = -1;
        this.field = null;
        this.page = 0;
    }
    begin(ctx, w, h, seconds) {
        this.ctx = ctx;
        this.time = seconds;
        this.hits = [];
        this.pages = 1;
        const zoom = this.screen === 'inventory' ? this.settings.get('inventoryScale') / 175 : 1;
        this.scale = Math.min(w / 955, h / 635, Math.min(w / 980, h / 660, 1.65) * zoom);
        this.w = w / this.scale;
        this.h = h / this.scale;
        this.cx = this.w / 2;
        this.cy = this.h / 2;
        ctx.save();
        ctx.clearRect(0, 0, w, h);
        ctx.scale(this.scale, this.scale);
        ctx.imageSmoothingEnabled = false;
        ctx.textBaseline = 'middle';
    }
    move(x, y) {
        this.focus = -1;
        this.mouse = { x: x / this.scale, y: y / this.scale };
    }
    get hovered() {
        return this.hits.findLast(b => this.inside(b.x, b.y, b.w, b.h));
    }
    inside(x, y, w, h) {
        return this.mouse.x >= x && this.mouse.x < x + w && this.mouse.y >= y && this.mouse.y < y + h;
    }
    hit(x, y, w, h, click, data) {
        if (!click) return false;
        const active = this.focus < 0 ? this.inside(x, y, w, h) : this.focus === this.hits.length;
        this.hits.push({ x, y, w, h, click, data });
        return active;
    }
    box(x, y, w, h, color) {
        this.ctx.fillStyle = color;
        this.ctx.fillRect(x, y, w, h);
    }
    font(size, bold) {
        this.ctx.font = (bold ? 'bold ' : '') + size + 'px "Segoe UI", Arial, sans-serif';
    }
    text(value, x, y, size = 17, color = ink, align = 'left', max = 1200, bold = false) {
        this.font(size, bold);
        this.ctx.textAlign = align;
        this.ctx.fillStyle = color;
        this.ctx.fillText(String(value), x, y, max);
    }
    lines(value, width, size = 16) {
        this.font(size);
        const lines = [];
        for (const para of String(value).split('\n')) {
            let line = '';
            for (const word of para.split(' ')) {
                if (line && this.ctx.measureText(line + ' ' + word).width > width) {
                    lines.push(line);
                    line = '';
                }
                line += (line ? ' ' : '') + word;
            }
            lines.push(line);
        }
        return lines;
    }
    frame(x, y, w, h, fill = '#112924f5') {
        this.box(x-3, y-3, w+6, h+10, '#071914d9');
        this.box(x, y, w, h, '#648168');
        this.box(x+2, y+2, w-4, h-4, fill);
        for (const i of [x, x+w-22]) for (const j of [y, y+h-3]) this.box(i, j, 22, 3, gold);
    }
    panel(title, w = 624, h = 550) {
        const x = this.cx - w/2, y = this.cy - h/2;
        this.frame(x, y, w, h);
        this.text(title, x+28, y+40, 28, ink, 'left', w-56, true);
        this.box(x+28, y+68, w-56, 1, '#486358');
        return { x: x+28, y: y+86, w: w-56, bottom:y+h-66 };
    }
    button(label, x, y, w, action, { main=false, h=42, icon, danger=false, size=17, left=false }={}) {
        const hot = this.hit(x, y, w, h, action);
        const lit = main && action;
        this.box(x-2, y-2, w+4, h+6, '#0a1d19e0');
        this.box(x, y, w, h, hot || lit ? '#ffe4a8' : action ? '#66846c' : '#40594d');
        const fill = !action ? '#1b352e' : lit ? hot ? '#ffe3a2' : '#efc77d' : hot ? '#3d6551' : '#21463b';
        this.box(x+2, y+2, w-4, h-4, fill);
        this.box(x+2, y+2, w-4, 2, '#fffbd523');
        this.box(x+2, y+h-6, w-4, 4, lit ? '#b38044' : '#0e271f8c');
        const color = !action ? '#80968a' : lit ? '#243623' : danger ? '#f5ae90' : ink;
        if (icon != null) {
            this.ctx.drawImage(signs, icon*16, 0, 16, 16, x+18, y+(h-28)/2, 28, 28);
            this.text(label, x+64, y+h/2-1, 21, color, 'left', w-108, true);
            if (hot || lit) this.text('›', x+w-24, y+h/2-3, 32, color, 'center', 22, true);
        } else this.text(label, left ? x+14 : x+w/2, y+h/2-1, size, color, left ? 'left' : 'center', w-18, !!lit);
    }
    input(id, placeholder, x, y, w, h=43) {
        const active = this.field === id;
        const hot = this.hit(x,y,w,h, () => { this.field = id; });
        this.box(x,y,w,h, active || hot ? gold : '#66846c');
        this.box(x+2,y+2,w-4,h-4,'#0e201d');
        const cursor = active && this.time % 1 < 0.6 ? '│' : '';
        const value = this.fields[id] || '';
        this.text(value ? value + cursor : cursor + placeholder, x+12,y+h/2,17,value ? ink : '#90ab99','left',w-24);
    }
    pager(x,y,w,total,perPage) {
        this.pages = Math.max(1, Math.ceil(total/perPage));
        this.page = clamp(this.page, 0, this.pages-1);
        this.button('‹',x,y,39,this.page ? () => this.page-- : null,{h:34,size:27});
        this.button('›',x+w-39,y,39,this.page+1 < this.pages ? () => this.page++ : null,{h:34,size:27});
        this.text((this.page+1)+' / '+this.pages,x+w/2,y+16,15,moss,'center',w-88);
        return this.page*perPage;
    }
    backdrop() {
        const {ctx,w,h,time} = this;
        const tw = Math.max(w, h*16/9), th=tw*9/16;
        if (!this.panorama) {
            this.box(0,0,w,h,'#18372e');
            ctx.drawImage(valley, (w-tw)*0.68, (h-th)/2, tw, th);
        }
        const shade=ctx.createLinearGradient(0,0,w,0);
        shade.addColorStop(0,'#041917e5');
        shade.addColorStop(.28,'#07231ea5');
        shade.addColorStop(.68,'#03161300');
        this.box(0,0,w,h,shade);
        if (this.settings.get('menuMotion') === 'off') return;
        for (let i=0; i<36; i++) {
            const x = Math.floor(w * ((i*.617+time*.008)%1));
            const y = Math.floor(h * (.63+.36*((i*.731)%1)) + Math.sin(i+time*.8)*13);
            ctx.globalAlpha = .23+.22*Math.sin(time*1.6+i*31);
            this.box(x,y,3,3,'#ffec9e');
        }
        ctx.globalAlpha = 1;
    }
    crestAt(x,y,w) {
        this.ctx.drawImage(crest,x-w/2,y,w,w*35/128);
    }
}
