import { readFile } from 'node:fs/promises';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { Menus } from './ui-menu.mjs';
import { PlayerPreview } from './ui-preview.mjs';
import { ink, gold, moss, clamp, cycle } from './ui-draw.mjs';
import { InventoryScreen, EQUIPMENT_SLOTS } from '../src/ui/InventoryScreen.js';
import { createBlockIcons } from '../src/ui/BlockIcons.js';
import { getPackInfo } from '../src/rendering/TexturePacks.js';
import { recolor } from '../src/ui/garmentIcons.js';
import { lookColors } from '../src/items/clothing.js';
import { freshBar } from '../src/items/freshness.js';
import { iconKeyOf } from '../src/items/toolWear.js';
import { CREATIVE_ITEMS, getItemLabel } from '../src/items/ItemRegistry.js';
import { CATEGORY_ORDER, CATEGORIES, getCategory, sortByCategory } from '../src/items/categories.js';
import { gridResult, ingredientIcon, ingredientLabel, maxCrafts, recipeCells, recipeIngredients, stockOf } from '../src/crafting/Crafting.js';
import { starterToolOptions, craftStarterTool } from '../src/crafting/StarterTools.js';
import { isCreative } from '../src/config.js';
import { playUi } from '../src/audio/ui.js';

const simplify = str => str.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l');
const blocks = sortByCategory(CREATIVE_ITEMS).map(type => ({type, name:simplify(getItemLabel(type))}));

export class Pack extends Menus {
    constructor(actions,settings) {
        super(actions,settings);
        this.slots=new InventoryScreen(null,{close:()=>this.closeInventory()},{native:true});
        this.ready=this.prepareIcons();
        this.cache=new Map();
        this.fields.search='';
    }
    async prepareIcons() {
        if (await getPackInfo()) {
            this.urls=await createBlockIcons();
            return;
        }
        try {
            const file=await readFile(new URL('ui-icons.json',import.meta.url),'utf8');
            this.atlas=JSON.parse(file);
            this.atlas.image=await loadImage(await readFile(new URL('ui-icons.png',import.meta.url)));
        } catch (error) {
            if (error.code!=='ENOENT') console.warn('Odtwarzam ikony ekwipunku.',error);
            this.urls=await createBlockIcons();
        }
    }
    icon(item,x,y,size,showCount=true) {
        if (!item) return;
        const key=iconKeyOf(item);
        let source;
        if (this.atlas?.image) {
            const {image,tile,cols,index}=this.atlas;
            const i=index[key]??index[item.type];
            if (i!==undefined) source=[image,i%cols*tile,Math.floor(i/cols)*tile,tile,tile];
        } else if (this.urls) {
            const url=this.urls.get(key)??this.urls.get(item.type);
            if (url && !this.cache.has(url)) {
                this.cache.set(url,null);
                loadImage(url).then(img=>this.cache.set(url,[img])).catch(console.warn);
            }
            source=this.cache.get(url);
        }
        if (source && item.look) {
            const id=item.type+JSON.stringify(item.look);
            if (!this.cache.has(id)) {
                const c=createCanvas(64,64), ctx=c.getContext('2d');
                ctx.drawImage(...source,0,0,64,64);
                const image=ctx.getImageData(0,0,64,64);
                recolor(image.data,64,lookColors(item.type,null),lookColors(item.type,item.look));
                ctx.putImageData(image,0,0);
                this.cache.set(id,[c]);
            }
            source=this.cache.get(id);
        }
        if (source) this.ctx.drawImage(...source,x,y,size,size);
        if (!showCount) return;
        if (item.count>1) {
            this.text(item.count,x+size+2,y+size-3,16,'#071815','right',size,true);
            this.text(item.count,x+size+1,y+size-5,16,'#fffceb','right',size,true);
        }
        const bar=freshBar(item,!!this.game?.spoilage?.active);
        if (bar) {
            this.box(x,y+size,size,3,'#0e201b');
            this.box(x,y+size,size*bar.fresh,3,bar.color);
        }
    }
    openInventory(chest=null) {
        if (!this.game || this.slots.isOpen) return;
        this.slots.open(this.game,chest);
        this.fields.search='';
        this.show('inventory');
    }
    closeInventory() {
        this.slots.close();
        this.actions.resume();
    }
    slot(kind,index,item,x,y,step=55,ghost=false,recipe=null) {
        const inv=this.slots;
        const data={kind,index,item,recipe,type:item?.type};
        const hot=this.hit(x,y,step-2,step-2,(b,shift)=>{
            const right=b===2;
            if (kind==='result') inv.clickResult(shift);
            else if (kind==='recipe') inv.clickRecipe(recipe.id,shift);
            else if (kind==='equip') inv.clickEquip(index,shift);
            else if (kind==='chest') inv.clickChest(index,right,shift);
            else {
                const slot={dataset:data}, before=inv.snapshot(slot);
                if (kind==='creative') inv.clickCreative(item.type,right,shift);
                else inv.clickSlot(kind,index,right,shift);
                inv.playClickSound(before,inv.snapshot(slot),shift);
            }
        },data);
        const active=kind==='slot'&&this.game.inventory.selected===index;
        this.box(x,y,step-2,step-2,hot||active||kind==='result'?gold:'#536c59');
        this.box(x+2,y+2,step-6,step-6,hot?'#405e48':active?'#294438':'#0d211d');
        if (ghost) this.ctx.globalAlpha=.38;
        this.icon(item,x+6,y+6,step-14);
        this.ctx.globalAlpha=1;
    }
    category(kind,x,y,w) {
        const owner=kind==='recipe'?this.slots.book:this.slots;
        const label=CATEGORIES[owner.category]?.label || 'Wszystkie';
        this.button(label+'  ›',x,y,w,b=>{
            owner.category=cycle([null,...CATEGORY_ORDER],owner.category,b===2?-1:1);
            this.page=0;
        },{h:38,size:15});
    }
    drawRecipes(x,y) {
        const inv=this.slots;
        this.input('search','Szukaj przepisu',x,y,350,38);
        this.category('recipe',x,y+48,174);
        this.button(inv.book.craftable?'Tylko dostępne':'Każdy przepis',x+186,y+48,164,()=>{
            inv.book.craftable=!inv.book.craftable;
            this.page=0;
        },{main:inv.book.craftable,h:38,size:15});
        inv.book.search=this.fields.search;
        const stock=stockOf(this.game.inventory);
        const recipes=inv.bookRecipes(stock);
        const start=this.pager(x+88,y+402,175,recipes.length,36);
        recipes.slice(start,start+36).forEach((r,i)=>{
            const [type,count]=r.result;
            this.slot('recipe',i,{type,count},x+10+(i%6)*55,y+99+Math.floor(i/6)*49,49,maxCrafts(r,stock,1)===0,r);
        });
    }
    dispose() {
        this.preview?.dispose();
        this.preview=null;
    }
    drawPortrait(x,y) {
        const w=110,h=154;
        this.box(x,y,w,h,'#4e6956');
        this.box(x+2,y+2,w-4,h-4,'#0e201c');
        if (!this.renderer || !this.game.model) return;
        const preview=this.preview??=new PlayerPreview(this.game.model);
        const mx=this.mouse.x<0 ? x+w/2 : this.mouse.x;
        const my=this.mouse.y<0 ? y+h/5 : this.mouse.y;
        preview.update(this.renderer,this.game.model,(mx-x-w/2)/300,(my-y-h/5)/300);
        this.ctx.drawImage(preview.canvas,x,y,w,h);
    }
    drawBag(x,y) {
        const inv=this.slots, bag=this.game.inventory;
        const grid=(kind,items,X,Y,step=55,start=0)=>{
            items.forEach((item,i)=>this.slot(kind,i+start,item,X+(i%9)*step,Y+Math.floor(i/9)*step,step));
        };
        if (inv.chest) {
            grid('chest',inv.chest.slots,x,y,55);
            this.box(x,y+177,493,1,'#66866d');
        } else {
            this.drawPortrait(x,y);
            this.text('Ubranie',x+134,y+13,17,moss);
            this.text('Wytwarzanie',x+282,y+13,17,moss);
            EQUIPMENT_SLOTS.slice(0,4).forEach((name,i)=>{
                const left=x+134+(i%2)*62, top=y+30+Math.floor(i/2)*68;
                this.slot('equip',i,bag.equip[i],left,top,48);
                this.text(name,left+23,top+54,13,moss,'center',54);
            });
            if (bag.craft.some(Boolean)) inv.ghost=null;
            const ghost=inv.ghost ? recipeCells(inv.ghost) : [];
            bag.craft.forEach((item,i)=>{
                const fake=ghost[i]?{type:ingredientIcon(ghost[i])}:null;
                this.slot('craft',i,item||fake,x+282+(i%2)*55,y+33+Math.floor(i/2)*55,55,!item);
            });
            const result=gridResult(bag.craft);
            const fake=inv.ghost?{type:inv.ghost.result[0],count:inv.ghost.result[1]}:null;
            this.text('›',x+412,y+82,32,gold,'center');
            this.slot('result',0,result||fake,x+437,y+58,58,!result);
            this.text('Plecak',x,y+168,17,moss);
            this.drawRecipes(x+521,y);
        }
        grid('slot',bag.slots.slice(9),x,y+187,55,9);
        grid('slot',bag.slots.slice(0,9),x,y+377);
    }
    drawCreative(x,y,w) {
        this.input('search','Szukaj przedmiotu lub bloku',x,y,425,38);
        this.category('creative',x+437,y,195);
        this.button('Usuń z ręki',x+644,y,w-644,()=>{
            this.slots.cursor=null;
            playUi('item_trash');
        },{h:38,danger:true});
        const query=simplify(this.fields.search);
        const list=blocks.filter(({type,name})=>query ? name.includes(query)||type.includes(query):
            !this.slots.category||getCategory(type)===this.slots.category);
        const start=this.pager(x+w/2-95,y+340,190,list.length,75);
        list.slice(start,start+75).forEach((item,i)=>this.slot('creative',i,item,x+(i%15)*55,y+53+Math.floor(i/15)*55));
        this.game.inventory.slots.slice(0,9).forEach((item,i)=>this.slot('slot',i,item,x+165+i*55,y+391));
    }
    inventory() {
        const inv=this.slots;
        inv.update();
        if (!inv.isOpen) return;
        const creative=inv.tab==='blocks';
        const {x,y,w,bottom}=this.panel(inv.chest?'Skrzynia':creative?'Bloki':'Ekwipunek',inv.chest?550:creative?880:930,610);
        this.button('Zamknij',x+w-105,y-64,105,()=>this.closeInventory(),{h:36,size:16});
        if (!inv.chest&&isCreative(this.game.mode)) this.button(creative?'Ekwipunek':'Bloki',x+w-262,y-64,144,()=>{
            this.fields.search='';
            inv.tab=creative?'inventory':'blocks';
            this.page=0;
        },{h:36,size:16});
        if (creative) this.drawCreative(x,y,w);
        else this.drawBag(x,y);
        this.text('LPM  ·  weź lub odłóż     PPM  ·  podziel stos     Shift + klik  ·  przenieś szybko',this.cx,bottom+26,15,moss,'center',w);
        const data=this.hovered?.data;
        if (inv.cursor) this.icon(inv.cursor,this.mouse.x-20,this.mouse.y-20,44);
        else if (data?.item) {
            const title=getItemLabel(data.item.type);
            const notes=data.recipe ? recipeIngredients(data.recipe).map(({spec,count})=>count+' × '+ingredientLabel(spec)).join('  +  '):'';
            this.font(17,true);
            const width=clamp(Math.max(this.ctx.measureText(title).width,this.ctx.measureText(notes).width)+32,95,580);
            const tx=Math.min(this.mouse.x+16,this.w-width-10),ty=clamp(this.mouse.y-61,10,this.h-78);
            this.frame(tx,ty,width,notes?65:41);
            this.text(title,tx+15,ty+19,17,gold,'left',width-30,true);
            if (notes) this.text(notes,tx+15,ty+45,15,ink,'left',width-30);
        }
    }
    tools() {
        const {x,y,w,bottom}=this.panel('Zrób narzędzie',592,470);
        const {materials,options}=starterToolOptions(this.game.inventory);
        this.text('Patyki   '+materials.sticks+'      ·      Kamienie   '+materials.rocks,x,y+11,17,moss);
        options.forEach((opt,i)=>{
            const type=opt.result?.type??opt.id, Y=y+42+i*65;
            this.icon({type},x+4,Y,50);
            this.button(getItemLabel(type),x+72,Y,w-72,opt.result?()=>{
                const result=craftStarterTool(this.game.inventory,opt.id);
                if (!result) return;
                this.game.achieve?.('crafted',{type:result.type,count:result.count,recipe:result.recipe.id});
                this.toast('Wykonano '+getItemLabel(result.type));
                playUi('item_craft');
                this.actions.resume();
            }:null,{left:true,h:49});
            this.text('1 patyk + '+opt.rocks+(opt.rocks===1?' kamień':' kamienie'),x+w-13,Y+24,15,moss,'right',153);
        });
        this.button('Wróć do gry',x,bottom,185,()=>this.actions.resume());
    }
}
