// Pełne main.js, InputManager, TouchControls i interfejs. CDP wysyła zwykłe
// kliknięcia, klawisze lub dotyk. Sterownik tylko ustawia kamerę przy celu.
import assert from 'node:assert/strict';
import { runWebglFixture } from './fixtures/run-webgl.mjs';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
// Te odwołania istnieją wyłącznie w odpowiedzi serwera testowego.
const mainProbe = `
menuBackdrop.stop();
menuBackdrop.start = async () => {};
const {adventureProbe} = await import('/tools/fixtures/start-przygody.js');
window.adventure = adventureProbe(() => game, async seed => {
    for (const [key, value] of Object.entries({tutorial:false, farTerrain:0, viewDistance:48, shadows:0, musicVolume:0,
        lightShafts:false, bounceLight:false, cloudCover:0, renderScale:55})) settings.set(key,value);
    await playWorld(createWorldInfo('Próba początku przygody', seed, 'realistic-346', 'adventure'));
}, () => state);
`;

async function drive(call, origin) {
    const report = {checks:[], shots:{}, profiles:{}};
    const evaluate = async (expression) => {
        const r = await call('Runtime.evaluate', {expression, returnByValue:true, awaitPromise:true, userGesture:true});
        if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
        return r.result.value;
    };
    async function until(expression, label, timeout = 20000) {
        const end = Date.now() + timeout;
        while (Date.now() < end) {
            if (await evaluate(expression)) return;
            await wait(100);
        }
        const debug = await evaluate('JSON.stringify({ready:!!window.adventure, state:window.adventure?.state(), lock:document.pointerLockElement?.outerHTML.slice(0,80),focus:document.hasFocus(),status:window.adventure?.state()==="playing" ? adventure.status() : null, text:document.body.innerText.slice(0,400)})');
        throw Error(label + ': ' + debug);
    }
    async function input(x, y, touch, button = 'left') {
        if (touch) {
            // Oba zdarzenia trafiają kolejno do tej samej kolejki CDP. Czas palca
            // nie obejmuje oczekiwania na potwierdzenie klatki ze SwiftShaderem.
            const down = Date.now() / 1000;
            await Promise.all([
                call('Input.dispatchTouchEvent', {type:'touchStart', timestamp:down, touchPoints:[{x,y}]}),
                call('Input.dispatchTouchEvent', {type:'touchEnd', timestamp:down + 0.03, touchPoints:[]})
            ]);
        } else {
            await call('Input.dispatchMouseEvent', {type:'mousePressed',x,y,button,clickCount:1});
            await call('Input.dispatchMouseEvent', {type:'mouseReleased',x,y,button,clickCount:1});
        }
    }
    async function key(code) {
        const key = code === 'Escape' ? 'Escape' : code.slice(3).toLowerCase();
        const windowsVirtualKeyCode = code === 'Escape' ? 27 : code.charCodeAt(3);
        for (const type of ['keyDown','keyUp']) await call('Input.dispatchKeyEvent', {type,code,key,windowsVirtualKeyCode});
    }
    async function press(selector,touch) {
        const point = await evaluate(`(() => {const e=document.querySelector(${JSON.stringify(selector)}); if(!e) return null; const r=e.getBoundingClientRect(); const x=r.x+r.width/2,y=r.y+r.height/2; return {x,y,hits: e.contains(document.elementFromPoint(x,y))};})()`);
        assert.ok(point?.hits, 'Element jest rzeczywiście dostępny pod palcem/myszą: ' + selector + ' ' + JSON.stringify(point));
        await input(point.x,point.y,touch);
    }
    const shown = selector => `(()=>{const e=document.querySelector(${JSON.stringify(selector)});return Boolean(e?.getClientRects().length && getComputedStyle(e).visibility!=="hidden");})()`;
    const button = '#quick-tools-button', panel = '#quick-tools-panel';
    for (const [profile, seed, touch] of [['desktop',731,false],['dotyk',1530,true]]) {
        const width = touch ? 740 : 880, height = touch ? 400 : 500;
        console.log('Próba',profile,'ziarno',seed);
        const check = (condition, message) => {assert.ok(condition, profile + ': ' + message); report.checks.push(profile + ': ' + message);};
        await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:touch});
        await call('Emulation.setTouchEmulationEnabled',{enabled:touch});
        await call('Page.navigate',{url:origin + '/?dotyk=' + Number(touch) + '&ziemniak=1'});
        await call('Page.bringToFront');
        await call('Emulation.setFocusEmulationEnabled',{enabled:true});
        await until('Boolean(window.adventure)', 'Start aplikacji', 60000);
        await evaluate(`adventure.start(${JSON.stringify(String(seed))})`);
        if (!touch) {
            await wait(1200);
            if (await evaluate('adventure.state()') === 'paused') {
                const point = await evaluate(`(()=>{const b=[...document.querySelectorAll('#menu button')].find(e=>e.textContent.includes('Wróć do gry')); const r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
                await input(point.x,point.y,false);
            }
        }
        await until("adventure.state()==='playing' && !adventure.status().starter", 'Nowy świat i teren startowy',30000);
        const inv = () => evaluate('adventure.status()');
        const start = await inv();
        check(start.mode === 'adventure' && start.touch === touch && start.items.length === 0, 'nowy świat i pusty ekwipunek');
        check(!await evaluate(shown(button)), 'przycisk narzędzi ukryty przy pustym plecaku');
        const stones = await evaluate('adventure.findStones()');
        check(stones.length >= 3, 'w okolicy startu są trzy luźne kamienie');
        async function settlePointer() {
            if (touch) return;
            await call('Input.dispatchMouseEvent', {type:'mouseMoved', x:0, y:0});
            await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))');
        }
        await settlePointer();
        const tree = await evaluate('adventure.tree()');
        const interaction = async (action) => {
            // Po zamknięciu modalu TouchControls przywraca strefę w kolejnej klatce.
            const spot = `(() => {for (const y of [0.38,0.50,0.62]) for (const x of [0.59,0.69,0.81]) {
                const px=innerWidth*x,py=innerHeight*y; if(document.elementFromPoint(px,py)?.classList.contains('touch-look')) return {x:px,y:py};
            }return null;})()`;
            if (touch) await until(spot,'Widoczna strefa sterowania dotykowego');
            // W pointer lock Chromium przekazuje współrzędne CDP jako ruch względny.
            const {x,y} = touch ? await evaluate(spot) : {x:0,y:0};
            await input(x, y, touch, action === 'take' ? 'right' : 'left');
        };
        let hits = 0;
        while (hits < 3) {
            await interaction('shake'); hits++;
            await wait(750);
            const status = await inv();
            if (status.sticks || status.stickDrop) break;
            await until('adventure.status().cooldown <= 0', 'Przerwa między ciosami');
        }
        await until('adventure.status().sticks > 0 || adventure.status().stickDrop', 'Patyk po najwyżej trzech uderzeniach');
        await until('adventure.status().sticks > 0 || (adventure.approachDrop() && false)', 'Podniesienie patyka');
        const withStick = await inv();
        check(withStick.trunk?.includes('log') && !withStick.axes, 'pień nadal rośnie po uderzeniu');
        for (let i=0;i<3;i++) {
            await settlePointer();
            const target = await evaluate(`adventure.aimStone(${i})`);
            await until(`adventure.onTarget(${JSON.stringify(target)})`, 'Klatka gry z kamieniem pod celownikiem');
            if (!i) {
                await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))');
                report.shots[profile + '-kamien'] = (await call('Page.captureScreenshot',{format:'png'})).data;
            }
            console.log(profile, 'zbiór', i + 1);
            await interaction('take');
            await until(`adventure.stoneGone(${i}) && adventure.status().rocks===${i+1}`, 'Zebranie kamienia nr ' + (i+1));
            if (i !== 0) continue;
            await until(shown(button), 'Przycisk przy pasku');
            check(!await evaluate(shown(panel)), 'podniesienie przedmiotów nie otwiera okna');
            if (touch) await press(button,true); else await key('KeyN');
            await until(shown(panel), 'Rysowanie panelu narzędzi');
            const choices = await evaluate("Object.fromEntries([...document.querySelectorAll('#quick-tools-panel [data-tool]')].map(b=>[b.dataset.tool,!b.disabled]))");
            assert.deepEqual(choices,{knife:true,shovel:true,pickaxe:false,axe:false});
            check(true, 'jedna skała odblokowuje tylko nóż i łopatę');
            report.shots[profile + '-wybor'] = (await call('Page.captureScreenshot',{format:'png'})).data;
            await press(panel+' [data-close]',touch);
            await until("adventure.state()==='playing'", 'Powrót z okna');
            check((await inv()).rocks === 1, 'zamknięcie panelu pozostawia surowce');
        }
        if (touch) await press(button,true); else await key('KeyN');
        await until(shown(panel), 'Panel po trzecim kamieniu');
        await press(panel+' [data-tool="axe"]',touch);
        await until("adventure.state()==='playing' && adventure.status().axes === 1", 'Wytworzenie pierwszej siekiery');
        const end = await inv();
        check(end.axes === 1 && end.rocks === 0 && end.sticks === withStick.sticks - 1, 'jedna siekiera za trzy skały i jeden patyk');
        check(!await evaluate(shown(panel)), 'gra wznowiona po wyborze');
        report.profiles[profile] = {seed,tree,hits,stones:stones.slice(0,3),firstSlotAfterStick:withStick.selected,inventory:end.items};
    }
    report.shader = await evaluate("import('/tools/fixtures/tree-shake-probe.js').then(m => m.probeTreeShake())");
    report.checks.push('Wychylenie i powrót korony w rzeczywistym shaderze WebGL2');
    return report;
}
const result = await runWebglFixture('start-przygody','test-results/start-przygody',{mainProbe,drive});
console.log(`OK: początek przygody na komputerze i ekranie dotykowym — ${result.checks.length} sprawdzeń.`);
