// Pełne main.js: otwarcie przez celownik, kliknięcia myszy i rzeczywiste
// zdarzenia dotykowe Chromium. Próba ustawia skrzynię oraz początkowe stosy.
import assert from 'node:assert/strict';
import { runWebglFixture } from './fixtures/run-webgl.mjs';

const mainProbe = `
menuBackdrop.stop();
menuBackdrop.start = async () => {};
let testChest;
window.chestQA = {
    state: () => state,
    async start() {
        for (const [key,value] of Object.entries({tutorial:false, farTerrain:0, viewDistance:48,
            shadows:0, musicVolume:0, cloudCover:0, renderScale:55, lightShafts:false, bounceLight:false})) settings.set(key,value);
        await playWorld(createWorldInfo('Próba skrzyni',731,'realistic-346','adventure'));
    },
    prepare(type) {
        const {world, inventory} = game;
        const x = Math.floor(world.spawnPoint.x), z = Math.floor(world.spawnPoint.z) - 3;
        const y = world.getGroundY(x,z);
        world.setBlock(x,y,z,type);
        const chest = testChest = game.chests.ensure({x,y,z});
        for (const [index,kind,count] of [[0,'oak_planks',12],[1,'stick',8],[2,'jablon_jablko',5],
            [9,'pickaxe',1],[10,'limestone',16],[12,'blueberry',4],[20,'birch_log',6],[26,'granite',3]]) {
            chest.slots[index] = {type:kind,count};
        }
        game.chests.changed();
        inventory.slots[0] = {type:'axe',count:1};
        inventory.slots[10] = {type:'stone',count:7};
        inventory.slots[12] = {type:'blueberry',count:3};
        inventory.slots[19] = {type:'stick',count:5};
        inventory.slots[3] = {type:'shovel',count:1};
    },
    aim() {
        const {player} = game, {x,y,z} = testChest;
        player.flying = true;
        player.pos.set(x+0.5, y+0.1, z+2.8);
        player.vel.set(0,0,0);
        player.yaw = 0;
        player.pitch = Math.atan2(y + 0.40 - player.pos.y - player.eyeHeight,2.3);
        player.updateCamera();
    },
    hit: () => game.currentHit?.block?.type,
    items: () => ({chest:testChest.slots, player:game.inventory.slots, cursor:game.inventory.cursor}),
    async appearance() {
        const frame = document.querySelector('.inv-chest-window');
        const css = getComputedStyle(frame);
        const url = css.getPropertyValue('--chest-planks-image').trim().match(/^url\\(["']?(.*?)["']?\\)$/)?.[1];
        if (!url || !css.backgroundImage.includes(url)) return null;
        const [{atlasReady, ATLAS_TILES}, {CHEST_BLOCKS}] = await Promise.all([
            import('/src/rendering/TextureAtlas.js'), import('/src/blocks/chest.js')]);
        const atlas = await atlasReady;
        const block = CHEST_BLOCKS[game.chests.blockType(testChest)];
        const tile = ATLAS_TILES[block.textures.all], size = atlas.iconTileSize;
        const board = new Image(); board.src = url; await board.decode();
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d', {willReadFrequently:true});
        ctx.drawImage(atlas.iconImage,tile.x*size,tile.y*size,size,size,0,0,size,size);
        const expected = ctx.getImageData(0,0,size,size).data;
        ctx.clearRect(0,0,size,size); ctx.drawImage(board,0,0,size,size);
        const seen = ctx.getImageData(0,0,size,size).data;
        return {wood:frame.dataset.planks, label:frame.querySelector('.inv-title').textContent,
            size:board.naturalWidth, matches:expected.every((v,i)=>v===seen[i]),
            sample:Array.from(seen.slice(4,7))};
    }
};`;

const slot = (kind, index) => `[data-kind="${kind}"][data-index="${index}"]`;
const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
async function drive(call, origin) {
    const results = {profiles:{}, shots:{}};
    const evaluate = async expression => {
        const r = await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});
        if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
        return r.result.value;
    };
    async function until(expression, label) {
        const end = Date.now()+45000;
        do {const v=await evaluate(expression); if(v) return v; await wait(90);} while(Date.now()<end);
        throw Error(label+'; '+await evaluate("JSON.stringify({state:window.chestQA?.state(),hit:window.chestQA?.hit(),text:document.body.innerText.slice(0,250)})"));
    }
    async function pressAt(x,y,touch,button='left',shift=false) {
        if (touch) {
            const start = Date.now()/1000;
            await Promise.all([
                call('Input.dispatchTouchEvent',{type:'touchStart',timestamp:start,touchPoints:[{x,y}]}),
                call('Input.dispatchTouchEvent',{type:'touchEnd',timestamp:start+0.03,touchPoints:[]})
            ]);
        } else {
            for (const type of ['mousePressed','mouseReleased']) await call('Input.dispatchMouseEvent',{type,x,y,button,clickCount:1,modifiers:shift?8:0});
        }
    }
    async function press(selector,touch,button='left',shift=false) {
        const p = await evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)return null;
            const r=el.getBoundingClientRect(), x=r.left+r.width/2,y=r.top+r.height/2;
            return {x,y,hits:el.contains(document.elementFromPoint(x,y))};})()`);
        assert.ok(p?.hits,'Pod kursorem lub palcem: '+selector+' '+JSON.stringify(p));
        await pressAt(p.x,p.y,touch,button,shift);
    }
    async function open(type,touch) {
        const target = JSON.stringify(type);
        if (!touch) {
            await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});
            await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
        }
        await evaluate('chestQA.aim()');
        await until('chestQA.hit()==='+target,'Skrzynia pod celownikiem');
        if (touch) {
            const point = await until(`(()=>{for(const x of [0.62,0.72,0.80]) for(const y of [0.35,0.45,0.55]){
                    const px=innerWidth*x,py=innerHeight*y;
                    if(document.elementFromPoint(px,py)?.classList.contains('touch-look'))return {x:px,y:py};}return null;})()`,'Strefa dotyku');
            await pressAt(point.x,point.y,true);
        } else await pressAt(0,0,false,'right');
        await until("chestQA.state()==='inventory' && !!document.querySelector('.inv-chest-window')",'Otwarcie skrzyni przez grę');
    }
    const dimensions = (width,height,touch) => call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:touch});
    async function capture(name) {
        await evaluate('document.fonts.ready');
        const iconsReady = await evaluate(`(async()=>{
            const icons = [...document.querySelectorAll('.inv-chest-window .inv-slot img:not([hidden])')];
            await Promise.all(icons.map(image=>image.decode()));
            return icons.length > 0 && icons.every(image=>image.complete && image.naturalWidth > 0);
        })()`);
        assert.ok(iconsReady, 'Wczytano wszystkie widoczne ikonki');
        await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
        const info = await evaluate(`(()=>{
            const q = selector => [...document.querySelectorAll(selector)];
            const boxes = q('[data-kind="chest"],[data-kind="slot"]').map(el=>{
                const r=el.getBoundingClientRect(),left=r.x,top=r.y,right=r.right,bottom=r.bottom;
                return {left,top,right,bottom,reachable:el.contains(document.elementFromPoint((right+left)/2,(top+bottom)/2))};
            });
            const groups = ['.inv-chest-grid','.inv-items','.inv-hotbar'].map(s=>q(s+' .inv-slot').map(e=>e.getBoundingClientRect()));
            return {chest:groups[0].length,bag:groups[1].length,hotbar:groups[2].length,
                cols: new Set(groups[0].map(r=>Math.round(r.x))).size, rows:new Set(groups[0].map(r=>Math.round(r.y))).size,
                ordered:groups[0].at(-1).bottom<=groups[1][0].top+1 && groups[1].at(-1).bottom<=groups[2][0].top+1,
                reachable:boxes.every(r=>r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.reachable),
                viewport:[innerWidth,innerHeight], bodyWidth:document.documentElement.scrollWidth,
                slotWidth:Math.round(groups[0][0].width)};
        })()`);
        assert.equal(info.chest,27); assert.equal(info.bag,27); assert.equal(info.hotbar,9);
        assert.equal(info.cols,9); assert.equal(info.rows,3);
        assert.ok(info.reachable && info.ordered && info.bodyWidth<=info.viewport[0]+1, name+' '+JSON.stringify(info));
        results.shots[name] = (await call('Page.captureScreenshot',{format:'png'})).data;
        return info;
    }
    for (const [type,touch,width,height] of [['birch_chest_east',false,1100,760],['dark_chest_west',true,390,844]]) {
        console.log('Próba GUI',type,width,height);
        await dimensions(width,height,touch);
        await call('Emulation.setTouchEmulationEnabled',{enabled:touch});
        await call('Page.navigate',{url:origin+'/?ziemniak=1&dotyk='+Number(touch)});
        await call('Page.bringToFront'); await call('Emulation.setFocusEmulationEnabled',{enabled:true});
        await until('!!window.chestQA','Start aplikacji'); await evaluate('chestQA.start()');
        if (!touch) {
            await wait(1000);
            if (await evaluate("chestQA.state()==='paused'")) {
                const p=await evaluate(`(()=>{const e=[...document.querySelectorAll('#menu button')].find(e=>e.textContent.includes('Wróć do gry'));const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
                await pressAt(p.x,p.y,false);
            }
            // Odczekaj początkowy ruch związany z przechwyceniem myszy przed ustawieniem kamery.
            await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});
            await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
        }
        await until("chestQA.state()==='playing'",'Tryb przygody');
        await evaluate('chestQA.prepare('+JSON.stringify(type)+')');
        await open(type,touch);
        const appearance = await until('chestQA.appearance()','Wczytane drewno w oknie');
        assert.equal(appearance.wood,touch?'dark_planks':'birch_planks');
        assert.equal(appearance.matches,true,'Warstwa desek w GUI odpowiada pikselom z atlasu gry');
        const name = touch ? 'ciemna-telefon' : 'brzoza-komputer';
        results.profiles[name] = {appearance, layout:await capture(name)};
        if (touch) {
            await dimensions(844,390,true);
            results.profiles['ciemna-poziomo']={layout:await capture('ciemna-poziomo')};
        }
        const items = await evaluate('chestQA.items()');
        assert.equal(items.chest[0].count,12); assert.equal(items.player[10].count,7);
        if (!touch) {
            await press(slot('chest',0),false,'right');
            await until('chestQA.items().cursor?.count===6','PPM podzielił stos na pół');
            await press(slot('chest',25),false,'right');
            await until('chestQA.items().chest[25]?.count===1 && chestQA.items().cursor?.count===5','PPM odłożył sztukę');
            await press(slot('slot',11),false);
            await until('chestQA.items().player[11]?.count===5','Przeniesiono z kursora do plecaka');
            await press(slot('chest',25),false,'left',true);
            await until('!chestQA.items().chest[25]','Shift przeniósł stos ze skrzyni');
        }
        if (touch) {
            await press('.inv-chest-action',true);
            await press(slot('chest',26),true);
            await until("!chestQA.items().chest[26] && !chestQA.items().cursor && chestQA.items().player.some(i=>i?.type==='granite' && i.count===3)",'Szybki transfer jednym stuknięciem');
            await press('.inv-chest-action',true);
        }
        await press(slot('slot',10),touch);
        await until("chestQA.items().cursor?.type==='stone'",'Podniesiono kamień z plecaka');
        await press(slot('chest',24),touch);
        await until("chestQA.items().chest[24]?.count===7 && !chestQA.items().cursor",'Umieszczono kamień w skrzyni');
        await press('.inv-chest-window .inv-close',touch);
        await until("chestQA.state()==='playing'",'Zamknięto skrzynię');
        await open(type,touch);
        await press(slot('chest',24),touch);
        await press(slot('slot',10),touch);
        await until('chestQA.items().player[10]?.count===7 && !chestQA.items().chest[24] && !chestQA.items().cursor','Stos odzyskany po ponownym otwarciu');
    }
    assert.notDeepEqual(results.profiles['brzoza-komputer'].appearance.sample,results.profiles['ciemna-telefon'].appearance.sample);
    return results;
}
await runWebglFixture('okno-skrzyni','test-results/okno-skrzyni',{mainProbe,drive});
console.log('OK: dwa gatunki drewna zgodne z atlasem, 27 pól, trzy rozmiary ekranu i transfery w działającej grze.');
