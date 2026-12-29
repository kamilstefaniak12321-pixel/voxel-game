// ------------------------------------------------------------
// POPRAWKI PO AUDYCIE 1.51.1 (wersja 1.51.2) - to, co nie należy do
// pożaru (tools/sprawdz_pozaru_natury.mjs, rozdział 7) ani do metalu
// (tools/sprawdz_metalu.mjs, rozdział 8):
//
//   05 świeżość leżącego jedzenia u gościa, 17 nacięcia baobabu,
//   18 świeżość składników w garnku, 19 otwarty plecak po zepsuciu,
//   20 ikonki zużytej siekiery z piaskowca, 21 pasek szybkiego dostępu,
//   22 bryzgi nad morzem, 23 paski pustych pól „wkrótce",
//   24 omdlenie w wysokim zbiorniku.
//   (25 Puszcza przez jezioro: tools/sprawdz_biomy_x3.mjs.)
//
// Uruchomienie: node tools/sprawdz_audytu_1511.mjs
// ------------------------------------------------------------
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        if (url.endsWith('/src/rendering/TextureAtlas.js')) return {
            format: 'module', shortCircuit: true, source: `
                export const blockAtlasTexture=null,atlasAverageTexture=null,getTileMask=()=>null;
                export const atlasReady=Promise.resolve({tileSize:16,mipmaps:false}),atlasAveragesReady=Promise.resolve();
                export const getTileColors=()=>[],getAtlasAverage=()=>null;
                export const getAtlasUV=()=>({uMin:0,uMax:1,vMin:0,vMax:1});
                export const ATLAS_COLUMNS=16,ATLAS_ROWS=16,ATLAS_TILES={water:{x:0,y:0}};`
        };
        if (url.endsWith('/src/rendering/CampfireRenderer.js')) return {
            format: 'module', shortCircuit: true,
            source: 'export class CampfireRenderer { constructor() {} update() {} dispose() {} }'
        };
        // Stos bez rysowania (obraz sprawdzamy osobno, na samej geometrii).
        if (url.endsWith('/src/rendering/WoodpileRenderer.js') && !url.includes('?real')) return {
            format: 'module', shortCircuit: true,
            source: 'export class WoodpileRenderer { constructor() { this.updates = 0; } update() { this.updates++; } updateBounce() {} dispose() {} }'
        };
        if (url.endsWith('/src/rendering/ModelMaterial.js')) return {
            format: 'module', shortCircuit: true, source: 'export const createModelMaterial = (options) => ({ options, dispose() {} });'
        };
        if (url.endsWith('.js') && url.includes('/assets/models/')) return next(url, { ...context, format: 'module' });
        return next(url, context);
    }
});

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
let checks = 0;
const check = (value, message) => { assert.ok(value, message); checks++; };
const equal = (actual, expected, message) => { assert.deepEqual(actual, expected, message); checks++; };
const { getBlockId } = await import('../src/blocks/BlockRegistry.js');

// 18. Garnek: składniki wracają z tą świeżością, z jaką wpadły.
{
    const C = await import('../src/game/CookingState.js');
    const pot = C.newPot();
    check(C.addIngredient(pot, 'raspberry', 0.05) && C.addIngredient(pot, 'raspberry', 0.05) && C.addIngredient(pot, 'raspberry'), 'Trzy maliny: dwie 5%, jedna świeża');
    const drops = C.potDrops(pot);
    equal(drops.slice(1), [{ type: 'raspberry', count: 2, fresh: 0.05 }, { type: 'raspberry', count: 1 }], 'Zdjęty garnek oddaje maliny z ich świeżością (dwa stosy)');
    const back = C.restorePot(JSON.parse(JSON.stringify(pot)));
    equal([back.items, back.fresh], [['raspberry', 'raspberry', 'raspberry'], [0.05, 0.05, null]], 'Świeżość jest w zapisie i w sieci');
    equal(C.restorePot({ items: ['raspberry'] }).fresh, undefined, 'Stary zapis bez świeżości działa jak dotąd');
    equal(C.restorePot({ items: ['raspberry', 'bzdura', 'raspberry'], fresh: [0.3, 0.9, 7] }).fresh, [0.3, 1], 'Zapis: świeżość idzie za składnikiem i jest w granicach');
    const plain = C.newPot(); C.addIngredient(plain, 'raspberry');
    equal([plain.fresh, C.potDrops(plain).slice(1)], [undefined, [{ type: 'raspberry', count: 1 }]], 'Świeże składniki: bez dodatkowych pól');
    const fires = read('src/game/Campfires.js');
    check(fires.includes('addIngredient(pot, type, held?.type === type && Number.isFinite(held.fresh) ? held.fresh : null)') && fires.includes('for (const drop of drops) inventory.addItem({ ...drop });'), 'Ognisko przekazuje świeżość w obie strony');
}

// 19. Otwarty plecak odświeża się, gdy jedzenie się zepsuje.
{
    const { Spoilage } = await import('../src/game/Spoilage.js');
    const spoilage = Object.create(Spoilage.prototype);
    spoilage.noteChange({ type: 'raspberry', count: 1, fresh: 0.5 }, { type: 'raspberry', count: 1, fresh: 0.4996 });
    equal(spoilage.packVersion, undefined, 'Zmiana mniejsza niż setna paska - bez odświeżania');
    spoilage.noteChange({ type: 'raspberry', count: 1, fresh: 0.5 }, { type: 'raspberry', count: 1, fresh: 0.48 });
    spoilage.noteChange({ type: 'raspberry', count: 1, fresh: 0.001 }, { type: 'compost', count: 1 });
    spoilage.noteChange({ type: 'raspberry', count: 1, fresh: 0.001 }, null);
    equal(spoilage.packVersion, 3, 'Pasek o setną, inny przedmiot, zniknięcie - odświeżenie');
    const screen = read('src/ui/InventoryScreen.js'), code = read('src/game/Spoilage.js');
    check(screen.includes('this.game?.spoilage?.packVersion') && screen.includes('if (!first && this.isOpen) this.refresh();') && (code.match(/this\.noteChange\(/g) ?? []).length === 2, 'Plecak patrzy na licznik zmian; psucie go podbija (plecak, siatka, kursor)');
}

// 20 i 21. Ikonka zużytej siekiery: także piaskowiec; pasek zmienia ją na progu.
{
    const T = await import('../src/items/toolWear.js');
    const size = 16, plain = new Uint8ClampedArray(size * size * 4), sand = new Uint8ClampedArray(size * size * 4);
    const put = (pixels, x, y, r, g, b) => pixels.set([r, g, b, 255], (y * size + x) * 4);
    for (let y = 2; y < 7; y++) for (let x = 8; x < 14; x++) { put(plain, x, y, 120, 122, 128); put(sand, x, y, 214, 190, 140); }
    for (let k = 0; k < 8; k++) { put(plain, 8 - k, 7 + k, 130, 90, 50); put(sand, 8 - k, 7 + k, 130, 90, 50); }
    const differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) n++; return n; };
    equal([differ(sand, T.wornIconPixels(sand, size, 'chipped')), differ(sand, T.wornIconPixels(sand, size, 'cracked'))], [0, 0], 'Bez maski ciepłej skały nie widać (tak było w 1.51.1)');
    const chipped = T.wornIconPixels(sand, size, 'chipped', plain), cracked = T.wornIconPixels(sand, size, 'cracked', plain);
    check(differ(sand, chipped) === 3 && differ(chipped, cracked) >= 4, `Z maską zwykłej siekiery piaskowiec ma trzy różne ikonki (${differ(sand, chipped)}, ${differ(chipped, cracked)})`);
    const handle = (pixels) => { for (let k = 0; k < 8; k++) if (pixels[((7 + k) * size + 8 - k) * 4] !== 130) return false; return true; };
    check(handle(chipped) && handle(cracked), 'Trzonek nietknięty');
    const icons = read('src/ui/BlockIcons.js'), hotbar = read('src/ui/Hotbar.js');
    check(icons.includes('const plain = ATLAS_TILES[item.tool];') && icons.includes('wornIconPixels(source.data, T, stage, mask.data)'), 'Ikony: sylwetka głowicy z ikonki zwykłej siekiery');
    // Próg 50%: 50,36% i 49,86% zaokrąglają się do tego samego paska, a ikonka jest inna.
    const key = (fresh) => T.iconKeyOf({ type: 'axe_limestone', count: 1, fresh });
    equal([key(0.5036), key(0.4986), (0.5036).toFixed(2) === (0.4986).toFixed(2), key(0.2004), key(0.1996)], ['axe_limestone', 'axe_limestone@chipped', true, 'axe_limestone@chipped', 'axe_limestone@cracked'], 'Etap zmienia się na progu, choć pasek po zaokrągleniu ten sam');
    check(hotbar.includes("${iconKeyOf(item) !== item.type ? `@${iconKeyOf(item)}` : ''}"), 'Pasek szybkiego dostępu odświeża się przy zmianie etapu');
}

// 22. Bryzgi nad morzem: okres zawijania pasuje do wszystkich prędkości.
{
    const { SAND_WRAP_BOXES } = await import('../src/rendering/SandStorm.js');
    const speeds = [];
    for (let k = 0; k < 5; k++) for (const factor of [1, 1.3]) speeds.push((0.8 + 0.1 * k) * factor);
    const jump = (boxes) => Math.max(...speeds.map((speed) => { const turns = speed * boxes; return Math.abs(turns - Math.round(turns)); }));
    check(jump(SAND_WRAP_BOXES) < 1e-9, `Po ${SAND_WRAP_BOXES} pudełkach żadna cząstka nie przeskakuje`);
    check(jump(10) > 0.2, 'Przy 10 pudełkach (1.51.1) bryzgi przeskakiwały');
    const code = read('src/rendering/SandStorm.js');
    check(code.includes('box.x * SAND_WRAP_BOXES') && code.includes('box.z * SAND_WRAP_BOXES') && code.includes("${water ? '1.3' : '1.0'}"), 'Shader i zawijanie używają tych liczb');
}

// 23 i 24. Puste pola „wkrótce" bez paska; omdlenie w wysokim zbiorniku.
{
    const screen = read('src/ui/InventoryScreen.js');
    check(screen.includes("const fresh = el('span', 'inv-fresh');\n        fresh.hidden = true;"), 'Pasek świeżości powstaje ukryty');
    const css = read('src/ui/inventory.css');
    check(/\.inv-fresh\[hidden\]|\[hidden\]\s*\{[^}]*display:\s*none/.test(css) || !/\.inv-fresh\s*\{[^}]*display\s*:/.test(css), 'Styl nie odkrywa ukrytego paska');
    const blackout = read('src/game/Blackout.js');
    check(blackout.includes('while (y < CHUNK_HEIGHT - 1 && isLiquidId(') && !/y < 255/.test(blackout), 'Wynurzenie szuka powierzchni do wysokości świata (346), nie do 255');
    const { CHUNK_HEIGHT } = await import('../src/config.js');
    check(CHUNK_HEIGHT > 270, 'Zbiornik na 260-270 mieści się w świecie');
}

// 17. Baobab: jedno drzewo, jeden limit nacięć.
{
    const { trunkBody } = await import('../src/game/TreeTaps.js');
    const { tapsAllowed } = await import('../src/blocks/treeGifts.js');
    const log = getBlockId('baobab_log'), blocks = new Map();
    // Pień 5 × 5, wysoki na 8.
    for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) for (let y = 60; y < 68; y++) blocks.set(`${x},${y},${z}`, log);
    const world = { getBlockId: (x, y, z) => blocks.get(`${x},${y},${z}`) ?? 0 };
    const sides = [[0, 61, 2], [4, 61, 2], [2, 61, 0], [2, 61, 4], [4, 63, 4], [0, 60, 0], [3, 66, 0]];
    const bodies = sides.map(([x, y, z]) => trunkBody(world, x, y, z, 'baobab'));
    equal([...new Set(bodies.map((body) => `${body.corner.x},${body.corner.z}`))], ['0,0'], 'Z każdej strony pnia to samo drzewo');
    equal([...new Set(bodies.map((body) => body.width))], [5], 'Grubość pnia 5');
    check(tapsAllowed(5) === 6, 'Limit: 6 nacięć na drzewo');
    const taps = read('src/game/TreeTaps.js');
    check(taps.includes('const body = scan.cut.length ? null : trunkBody(world, x, y, z, species);') && taps.includes('const first = body ? body.corner'), 'Nacinanie liczy baobab jako jedno drzewo');
    // Sąsiednie drzewo (przerwa jednego bloku) to inne drzewo.
    for (let y = 60; y < 68; y++) blocks.set(`6,${y},2`, log);
    check(trunkBody(world, 6, 61, 2, 'baobab').corner.x === 6, 'Drzewo obok jest osobne');
}

// 05. Leżące jedzenie: świeżość dociera do gościa.
{
    const { StateSync } = await import('../src/net/StateSync.js');
    const drops = new Map();
    const game = { chests: { chests: new Map(), changed() {} }, carpenterTables: { tables: new Map(), version: 0 }, campfires: { fires: new Map(), version: 0 }, drops: { drops, changed() {} } };
    const out = [];
    const sync = new StateSync(game, (name, key, value) => out.push([name, key, value]));
    const tick = (seconds) => { for (let t = 0; t < seconds - 1e-9; t += 0.1) sync.update(0.1); };
    const drop = { id: 'd1', type: 'raspberry', count: 1, x: 0, y: 60, z: 0, vx: 0, vy: 0, vz: 0, rest: true, fresh: 1 };
    drops.set('d1', drop);
    tick(1);
    const first = out.filter(([name]) => name === 'drops').length;
    drop.fresh = 0.99; tick(1);
    equal(out.filter(([name]) => name === 'drops').length, first, 'Drobna zmiana świeżości nie zalewa sieci');
    drop.fresh = 0.6751; tick(1);
    const sent = out.filter(([name]) => name === 'drops');
    check(sent.length === first + 1 && Math.abs(sent.at(-1)[2].fresh - 0.6751) < 0.01, `Po dobie gość dostaje malinę 67% (${sent.at(-1)[2].fresh})`);
    const stone = { id: 'd2', type: 'stone', count: 3, x: 0, y: 60, z: 0, vx: 0, vy: 0, vz: 0, rest: true };
    drops.set('d2', stone);
    check(!sync.systems.drops.sign(stone).includes(':f'), 'Rzeczy, które się nie psują - podpis jak dotąd');
}

check(read('CHANGELOG.md').includes('## 1.51.2') && read('package.json').includes('sprawdz_audytu_1511.mjs'), 'Historia zmian i npm test');
console.log(`OK: poprawki po audycie 1.51.1 - ${checks} sprawdzeń (garnek, plecak, ikonki siekier, pasek, bryzgi, pola „wkrótce", omdlenie, baobab, leżące jedzenie).`);
