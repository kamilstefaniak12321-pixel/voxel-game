// ------------------------------------------------------------
// POŻAR: SUCHA TRAWA I ODRASTANIE (1.48.0, docs/pozar.md)
//
// - zasady (blocks/fireTraits.js): paliwo płatu, suchość trawy (pora
//   roku, deszcz, mokra ziemia, klimat, śnieg), szansa przeskoku, powody
//   odmowy,
// - blok spalonej ziemi: ziemia, żyzna, zarasta trawą (PlantGrowth),
// - prawdziwe Wildfire na łące z bloków: podpalenie, wypalanie płatu,
//   co płonie, a co zostaje, deszcz, ustawienie świata, zasięg, limit,
//   przeszkody, trawa -> drzewo, drzewo -> trawa, starter ognia,
// - po pożarze: liście wracają wiosną, sadzonki po sośnie, zapis,
//   /pozar odrosnij,
// - prawdziwy teren z generatora: zimą ogień gaśnie po kilku płatach,
//   latem potrafi pójść, ale nigdy dalej niż zasięg,
// - komenda, osiągnięcia, poradnik, opisy.
//
// Drzewa: tools/sprawdz_pozaru.mjs.
// Uruchomienie: node tools/sprawdz_pozaru_trawy.mjs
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
                import { Color } from 'three';
                export const blockAtlasTexture=null,atlasAverageTexture=null,atlasImage=null,getTileMask=()=>null,loadPackImage=async()=>null;
                export const atlasReady=Promise.resolve({tileSize:16,mipmaps:false}),atlasAveragesReady=Promise.resolve();
                export const getTileColors=()=>[],getAtlasAverage=()=>new Color(.4,.5,.6);
                export const getAtlasUV=()=>({uMin:0,uMax:1,vMin:0,vMax:1});
                export const ATLAS_COLUMNS=16,ATLAS_ROWS=16,ATLAS_TILES={water:{x:0,y:0}},ATLAS_TILE_SIZE=16,atlasTileSize=16,atlasUploadedAt=0,ATLAS_UV_INSET=0,PLANT_ATLAS_ROW=0;`
        };
        return next(url, url.endsWith('.js') && /\/(src|assets|lib)\//.test(url) ? { ...context, format: 'module' } : context);
    }
});
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const { CHUNK_SIZE } = await import('../src/config.js');
const { getBlockId, getBlockTypeById, getBlockDefinition, getGrowth, isSoilId, isSolidId, isPlantId } = await import('../src/blocks/BlockRegistry.js');
const { buildTree } = await import('../src/world/trees/TreeShapes.js');
const F = await import('../src/blocks/fireTraits.js');
const W = await import('../src/game/Wildfire.js');
const B = await import('../src/blocks/burnt.js');
const { soilGrowth } = await import('../src/blocks/soil.js');
const { treeKind } = await import('../src/game/TreeScan.js');
const { PlantGrowth } = await import('../src/game/PlantGrowth.js');
const { nextSeasonStart, SEASON_DAYS, seasonAt } = await import('../src/sky/Seasons.js');
const { ACHIEVEMENTS } = await import('../src/achievements/list.js');
const { GUIDE } = await import('../src/ui/guide.js');
const { WORLD_COMMANDS } = await import('../src/commands/worldCommands.js');

let checks = 0;
const check = (condition, message) => { assert.ok(condition, message); checks++; };
const equal = (actual, expected, message) => { assert.deepEqual(actual, expected, message); checks++; };

const mid = (season) => Math.floor(nextSeasonStart(season, 1000) + SEASON_DAYS * 0.5) + 0.5;
const SPRING = mid(0), SUMMER = mid(1), AUTUMN = mid(2), WINTER = mid(3);

// ------------------------------------------------------------
// 1. Zasady.
// ------------------------------------------------------------
equal([F.GRASS_PATCH, F.GRASS_CELLS], [4, 16], 'Płat trawy: 4 × 4 bloki');
equal([F.grassFuel(0, 9), F.grassFuel(16, 0), F.grassFuel(16, F.GRASS_FULL_PLANTS), F.grassFuel(16, 40)], [0, F.GRASS_BARE_FUEL, 1, 1], 'Paliwo: bez trawy 0, sama murawa słabo, gęsta trawa 1');
check(F.grassFuel(8, 6) === 0.5 && F.grassFuel(16, 3) > F.grassFuel(16, 1), 'Paliwo rośnie z trawą i z roślinami');
// Klimat.
check(F.climateDryness(0, 0) === 0.6 && F.climateDryness(-0.4, 0.5) > 0.9 && F.climateDryness(0.6, 0.3) < 0.5, 'Klimat: łąka 0,6, sawanna sucho, las deszczowy mokro');
check(F.climateDryness(2, -1) === 0.15 && F.climateDryness(-3, 3) === 1.3, 'Klimat w granicach');
// Suchość.
const meadow = (days, more = {}) => F.grassDryness({ days, ...more });
check(meadow(SUMMER) > meadow(AUTUMN) && meadow(AUTUMN) > meadow(SPRING) && meadow(SPRING) > meadow(WINTER), 'Suchość: lato > jesień > wiosna > zima');
equal([meadow(SUMMER, { rain: 0.5 }), meadow(SUMMER, { wetness: 1 }), meadow(SUMMER, { snow: 1 })], [0, 0, 0], 'Deszcz, mokra ziemia i śnieg: nic się nie zajmie');
check(meadow(SUMMER, { wetness: 0.5 }) < meadow(SUMMER) * 0.3 && meadow(SUMMER, { snow: 0.5 }) < meadow(SUMMER) * 0.3, 'Po deszczu i pod cienkim śniegiem dużo trudniej');
check(meadow(SUMMER, { humidity: -0.4, warmth: 0.5 }) > 1 && meadow(SUMMER, { humidity: 0.6 }) < 0.5, 'Sawanna latem ponad 1, wilgotne strony poniżej 0,5');
// Przeskok.
const east = { x: 8, z: 0, speed: 8 };
const jump = (more) => F.grassSpreadChance({ fuel: 1, dryness: 1, dx: 1, dz: 0, ...more });
equal([jump({ fuel: 0 }), jump({ dryness: 0 })], [0, 0], 'Bez paliwa albo na mokro ogień nie przeskakuje');
check(Math.abs(jump({}) - F.GRASS_SPREAD_BASE) < 1e-9 && jump({ fuel: 0.5 }) === jump({}) / 2, 'Szansa przeskoku: podstawa razy paliwo');
check(jump({ wind: east }) > 2 * jump({}) && jump({ dx: -1, wind: east }) < 0.2 * jump({}), 'Z wiatrem łatwiej, pod wiatr prawie wcale');
check(Math.abs(jump({ dx: 1, dz: 1 }) - jump({}) * F.GRASS_DIAGONAL) < 1e-9, 'Po przekątnej trudniej');
// Przez czas palenia płatu: zimą ogień gaśnie, latem jest na granicy.
{
    const whole = (dryness) => 1 - (1 - F.grassSpreadChance({ fuel: 0.7, dryness, dx: 1, dz: 0 })) ** F.grassBurnSeconds(0.7);
    check(whole(meadow(WINTER)) < 0.12 && whole(meadow(SUMMER)) > 0.2 && whole(meadow(SUMMER)) < 0.35, `Sąsiad zajmuje się zimą rzadko, latem co czwarty raz (${whole(meadow(WINTER)).toFixed(2)}, ${whole(meadow(SUMMER)).toFixed(2)})`);
}
equal([F.grassBurnSeconds(0), F.grassBurnSeconds(1), F.grassBurnSeconds(5)], [F.GRASS_BURN_MIN, F.GRASS_BURN_MAX, F.GRASS_BURN_MAX], 'Płat płonie 6-14 sekund');
check(F.grassProblem(1, 1, 0.5).includes('deszczu') && F.grassProblem(0.05, 1).includes('mało') && F.grassProblem(1, 0.1).includes('mokra') && F.grassProblem(0.5, 0.5) === null, 'Powody odmowy');
check(F.MAX_GRASS >= 24 && F.MAX_GRASS <= 80 && F.GRASS_REACH >= 8 && F.GRASS_REACH <= 24, 'Limit płatów i zasięg ognia w trawie');
// Po pożarze.
equal([F.seedlingsOf('birch'), F.seedlingsOf('oak'), F.seedlingsOf(undefined)], [0, 0, 0], 'Sieją się tylko sosna, sekwoja i eukaliptus');
equal(Object.keys(F.FIRE_SEEDERS).sort(), ['pine', 'rainbow_eucalyptus', 'sequoia'], 'Gatunki, które wysiewają się po pożarze');
for (const species of Object.keys(F.FIRE_SEEDERS)) {
    check(F.seedlingsOf(species, () => 0) === F.FIRE_SEEDERS[species][0] && F.seedlingsOf(species, () => 0.999) === F.FIRE_SEEDERS[species][1], `${species}: liczba sadzonek w granicach`);
    check(getBlockDefinition(`${species}_sapling`)?.grows?.tree === species, `${species}: jest sadzonka, która wyrasta w drzewo`);
}
check(F.canRegrow(SPRING, SPRING - 10) && !F.canRegrow(SPRING, SPRING - 1) && !F.canRegrow(SUMMER, SUMMER - 40) && !F.canRegrow(WINTER, WINTER - 40), 'Liście wracają wiosną, nie od razu');

// ------------------------------------------------------------
// 2. Spalona ziemia.
// ------------------------------------------------------------
const GRASS = getBlockId('grass'), DIRT = getBlockId('dirt'), BURNT = getBlockId('burnt_ground'), GREEN = getBlockId('burnt_ground_green');
{
    equal([BURNT, B.BURNT_GROUND_ID, B.BURNT_GROUND, GREEN, B.BURNT_GROUND_GREEN_ID, B.BURNT_GROUND_GREEN], [16305, 16305, 'burnt_ground', 16306, 16306, 'burnt_ground_green'], 'Numery bloków spalonej ziemi');
    for (const type of ['burnt_ground', 'burnt_ground_green']) {
        const burnt = getBlockDefinition(type);
        check(burnt.solid && burnt.soil && isSoilId(getBlockId(type)) && isSolidId(getBlockId(type)) && burnt.drops === 'dirt' && burnt.tills === 'tilled_dirt', `${type}: zwykła ziemia - da się sadzić, kopać i rozgrzebać`);
        check(burnt.label.startsWith('Spalona ziemia') && burnt.inventory === false && burnt.creative === false, `${type}: nie ma jej w ekwipunku (wykopana to ziemia)`);
        const grows = getGrowth(type);
        equal([grows.seconds, grows.empty], [F.BURNT_GROUND_SECONDS / 2, undefined], `${type}: zarasta, także gdy coś na niej stoi`);
        check(grows.seasons[0] > grows.seasons[1] && grows.seasons[1] > grows.seasons[2] && grows.seasons[3] === 0, `${type}: wiosną zarasta najszybciej, zimą wcale`);
        equal(soilGrowth(type), 1.3, `${type}: żyzna jak czarnoziem`);
    }
    // Dwa kroki: spalona -> pierwsze źdźbła -> trawa.
    equal([getGrowth('burnt_ground').into, getGrowth('burnt_ground_green').into, getGrowth('burnt_ground').sprout], ['burnt_ground_green', 'grass', undefined], 'Zarasta w dwóch krokach');
    const grows = getGrowth('burnt_ground_green');
    check(grows.sprout.every((type) => getBlockDefinition(type)?.model === 'cross') && grows.sproutChance > 0 && grows.sproutChance < 1, 'Na świeżej trawie czasem wschodzi kępa');
    check(F.BURNT_GROUND_SECONDS >= 2 * 1200 && F.BURNT_GROUND_SECONDS <= 4 * 1200, 'Zarasta po kilku dniach (2-4 doby)');
    equal([soilGrowth('humus'), soilGrowth('grass')], [1.3, 1], 'Dla porównania: czarnoziem i trawa');
    const manifest = JSON.parse(read('assets/textures/atlas.json'));
    for (const tile of ['burnt_ground_top', 'burnt_ground_side', 'burnt_ground_green_top']) check((manifest.tiles ?? manifest)[tile], `Tekstura ${tile}`);
    check(read('docs/numery-blokow.md').includes('16305') && read('docs/numery-blokow.md').includes('16306'), 'Numery zapisane w docs/numery-blokow.md');
    check(read('tools/pozar_tekstury.py').includes("'burnt_ground_top'"), 'Tekstury rysuje tools/pozar_tekstury.py');
}

// Zarastanie: prawdziwy PlantGrowth na kawałku z bloków.
{
    const blocks = new Map();
    const index = (x, y, z) => (y * CHUNK_SIZE + z) * CHUNK_SIZE + x;
    const chunk = { cx: 0, cz: 0, modified: true, growing: new Set(), get blocks() { return new Proxy({}, { get: (_, i) => blocks.get(Number(i)) ?? 0 }); } };
    const world = {
        chunks: new Map([['0,0', chunk]]),
        getBlockId: (x, y, z) => blocks.get(index(x, y, z)) ?? 0,
        setBlock(x, y, z, type) {
            blocks.set(index(x, y, z), type === null ? 0 : getBlockId(type));
            if (type !== null && getGrowth(type)) chunk.growing.add(index(x, y, z)); else chunk.growing.delete(index(x, y, z));
            return true;
        }
    };
    const lay = () => { blocks.clear(); chunk.growing.clear(); for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) world.setBlock(x, 4, z, 'burnt_ground'); };
    const count = (y, id) => { let n = 0; for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) if (world.getBlockId(x, y, z) === id) n++; return n; };
    const growth = new PlantGrowth(world);
    const realRandom = Math.random;
    let state = 4801;
    Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
    try {
        lay();
        growth.days = WINTER;
        for (let i = 0; i < 6000; i++) growth.tick();
        equal(count(4, BURNT), 256, 'Zimą spalona ziemia nie zarasta');
        growth.days = SUMMER;
        // Świeże pogorzelisko jest czarne: po dwóch minutach trawy jeszcze nie ma.
        for (let i = 0; i < 120; i++) growth.tick();
        check(count(4, GRASS) <= 3 && count(4, GREEN) > 5 && count(4, GREEN) < 45, `Po dwóch minutach: pierwsze źdźbła (${count(4, GREEN)} z 256), trawy prawie nie ma (${count(4, GRASS)})`);
        for (let i = 0; i < 1080; i++) growth.tick();
        const early = [count(4, BURNT), count(4, GREEN), count(4, GRASS)];
        check(early[0] > 60 && early[1] > 60 && early[2] > 20 && early[2] < 110, `Po dobie latem: część czarna, część ze źdźbłami, część zarosła (${early.join(', ')})`);
        for (let i = 0; i < 60000; i++) growth.tick();
        equal([count(4, GRASS), count(4, BURNT), count(4, GREEN)], [256, 0, 0], 'Po dłuższym czasie cała trawa wróciła');
        const sprouts = 256 - count(5, 0);
        check(sprouts > 60 && sprouts < 150, `Na części świeżej trawy wzeszły kępy (${sprouts} z 256)`);
        check([...Array(16).keys()].every((x) => [...Array(16).keys()].every((z) => { const id = world.getBlockId(x, 5, z); return id === 0 || F.REGROWTH_PLANTS.includes(getBlockTypeById(id)); })), 'Wschodzi tylko trawa');
        // Wiosną szybciej niż jesienią.
        const after = (days) => { lay(); state = 77; growth.days = days; for (let i = 0; i < 1500; i++) growth.tick(); return count(4, GRASS); };
        const spring = after(SPRING), autumn = after(AUTUMN);
        check(spring > autumn * 1.5, `Wiosną zarasta szybciej niż jesienią (${spring} i ${autumn} bloków po 1500 s)`);
        // Pod popiołem też zarasta, ale kępa nie wschodzi.
        lay();
        for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) world.setBlock(x, 5, z, 'ash_layer');
        growth.days = SUMMER;
        for (let i = 0; i < 60000; i++) growth.tick();
        equal([count(4, GRASS), count(5, getBlockId('ash_layer'))], [256, 256], 'Pod popiołem trawa wraca, popiół zostaje');
    }
    finally { Math.random = realRandom; }
}

// ------------------------------------------------------------
// 3. Prawdziwe Wildfire na łące z bloków.
// ------------------------------------------------------------
const GROUND = 10, BASE = GROUND + 1;
const TALL = getBlockId('tall_grass'), SHORT = getBlockId('short_grass'), POPPY = getBlockId('poppy');

// Świat: ziemia do GROUND; `turf(x, z)` mówi, co jest na wierzchu.
function makeGame({ days = SUMMER, turf = () => 'grass', plants = () => 'tall_grass', climate = null } = {}) {
    const blocks = new Map();
    const base = (x, y, z) => {
        if (y < GROUND) return DIRT;
        if (y === GROUND) { const type = turf(x, z); return type ? getBlockId(type) : 0; }
        if (y === BASE && turf(x, z) === 'grass') { const type = plants(x, z); return type ? getBlockId(type) : 0; }
        return 0;
    };
    const world = {
        blocks, changes: 0,
        generator: climate ? { humidityAt: () => climate.humidity, temperatureAt: () => climate.warmth } : null,
        getBlockId: (x, y, z) => blocks.get(`${x},${y},${z}`) ?? base(x, y, z),
        getBlock: (x, y, z) => getBlockTypeById(world.getBlockId(x, y, z)),
        setBlock(x, y, z, type) { blocks.set(`${x},${y},${z}`, type === null ? 0 : getBlockId(type)); world.changes++; return true; },
        clearBlock(x, y, z) { blocks.set(`${x},${y},${z}`, 0); world.changes++; return true; },
        toChunkCoord: (value) => Math.floor(value / 16), getChunk: () => ({})
    };
    const game = {
        world, mode: 'adventure', time: { days }, rainNow: 0, weather: { wetness: 0, wind: { x: 0, z: 0, speed: 0 }, snowCover: 0 },
        notices: [], events: [], onNotice: (text) => game.notices.push(text), achieve: (name, data) => game.events.push([name, data]),
        sounds: { play() {} }, selectedBlock: null, currentHit: null, player: { pos: { x: 0, y: BASE, z: 0 } }, inventory: { add() {} }
    };
    game.fire = new W.Wildfire(game);
    let seed = 12345;
    game.fire.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    return game;
}
function plant(world, species, x, z, seed = 7) {
    const shape = buildTree(species, seed);
    for (const [dx, dy, dz, type] of shape.blocks ?? shape) {
        const key = `${x + dx},${BASE + dy},${z + dz}`, id = getBlockId(type);
        if (treeKind(world.blocks.get(key) ?? 0)?.log && !treeKind(id)?.log) continue;
        world.blocks.set(key, id);
    }
}
const run = (fire, seconds) => { for (let t = 0; t < seconds; t += W.FIRE_STEP_SECONDS) fire.step(W.FIRE_STEP_SECONDS); };
const burnOut = (fire, limit = 3000) => { let t = 0; while (fire.burning > 0 && t < limit) { fire.step(W.FIRE_STEP_SECONDS); t += W.FIRE_STEP_SECONDS; } return t; };
const events = (game, name) => game.events.filter(([event]) => event === name).map(([, data]) => data);
const last = (game) => game.notices[game.notices.length - 1] ?? '';
// Ile bloków `id` leży w kwadracie [x0, x1] × [z0, z1] na wysokości y.
const area = (world, id, y, x0, z0, x1, z1) => { let n = 0; for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (world.getBlockId(x, y, z) === id) n++; return n; };

// Co płonie razem z trawą.
check(W.burnsWithGrass(TALL) && W.burnsWithGrass(SHORT) && W.burnsWithGrass(POPPY) && W.burnsWithGrass(getBlockId('fern')), 'Płoną trawy, paprocie i kwiaty');
check(!W.burnsWithGrass(getBlockId('oak_log')) && !W.burnsWithGrass(0) && !W.burnsWithGrass(GRASS) && !W.burnsWithGrass(getBlockId('oak_leaves')), 'Pień, liście drzewa i sama ziemia - nie');
// Od 1.49.0 płonie każda roślina (decyzja Kamila): zioła z paczek,
// sadzonki, krzaki z owocami.
{
    let plants = 0, herbs = 0;
    for (let id = 1; id < 17000; id++) {
        if (!isPlantId(id)) continue;
        plants++;
        if (getBlockDefinition(getBlockTypeById(id))?.harvest) herbs++;
        check(W.burnsWithGrass(id), `Roślina ${getBlockTypeById(id)} płonie razem z trawą`);
    }
    check(plants > 150 && herbs > 20, `Wszystkie rośliny (${plants}), w tym te z plonem (${herbs})`);
    check(W.burnsWithGrass(getBlockId('oak_sapling')) && W.burnsWithGrass(getBlockId('lawenda_etap3')) && W.burnsWithGrass(getBlockId('strawberry_bush_full')), 'Sadzonka, lawenda i krzak truskawek też');
}

// Jeden płat: podpalenie i wypalenie. Wokół goła ziemia.
{
    const inside = (x, z) => x >= 0 && x < 4 && z >= 0 && z < 4;
    const game = makeGame({ turf: (x, z) => inside(x, z) ? 'grass' : 'dirt', plants: (x, z) => (x + z) % 2 === 0 ? 'tall_grass' : null }), { fire, world } = game;
    world.setBlock(1, BASE, 0, 'oak_sapling');
    world.setBlock(3, BASE, 0, 'poppy');
    world.changes = 0;
    const scan = W.scanGrass(world, 0, 0, GROUND);
    equal([scan.cells.length, scan.plants, scan.y], [16, 10, GROUND], 'Płat: 16 pól trawy, 10 roślin (z sadzonką)');
    equal(W.grassTop(world, 0, 0, GROUND), GROUND, 'Wierzch trawy');
    equal([W.grassTop(world, 0, 0, GROUND + 6), W.grassTop(world, 5, 0, GROUND)], [null, null], 'Trawa za wysoko albo goła ziemia - nie ma czego palić');
    const result = fire.igniteGrass(2, BASE, 1);
    check(result.ok && result.grass.cells.length === 16 && result.grass.fuel === 1 && result.grass.reach === F.GRASS_REACH, 'Trawa się zajęła');
    equal([fire.grass.size, fire.flames.size, fire.burning, fire.trees.size], [1, 1, 1, 0], 'Jeden płonący płat, jedne płomienie');
    const flame = [...fire.flames.values()][0];
    check(flame.y === BASE && flame.radius > 2 && flame.height < 3 && W.restoreFlames(flame) && W.restoreFlames(flame).height === flame.height, 'Niskie płomienie nad płatem (docierają też do gości)');
    equal(events(game, 'grassIgnited')[0], { source: 'player', burning: 1, fuel: 1 }, 'Zdarzenie');
    check(fire.igniteGrass(0, BASE, 3).reason.includes('już płonie'), 'Ten sam płat nie zapali się drugi raz');
    check(fire.heatAt(2, BASE, 2) > 5 && fire.heatAt(60, BASE, 0) === 0, 'Przy płonącej trawie gorąco');
    run(fire, result.grass.duration / 2);
    const half = area(world, BURNT, GROUND, 0, 0, 3, 3);
    check(half >= 6 && half <= 10, `W połowie czasu wypalona połowa płatu (${half} z 16)`);
    run(fire, result.grass.duration / 2 + 1);
    equal([area(world, BURNT, GROUND, 0, 0, 3, 3), area(world, GRASS, GROUND, 0, 0, 3, 3)], [16, 0], 'Po pożarze: cały płat to spalona ziemia');
    equal([area(world, TALL, BASE, 0, 0, 3, 3), world.getBlockId(3, BASE, 0)], [0, 0], 'Trawa i kwiaty spłonęły');
    equal(world.getBlockId(1, BASE, 0), 0, 'Sadzonka też spłonęła (od 1.49.0 płonie każda roślina)');
    equal([fire.grass.size, fire.flames.size], [0, 0], 'Ogień zgasł');
    equal(events(game, 'grassBurnt')[0], { source: 'player', cells: 16 }, 'Zdarzenie końca');
    equal(area(world, BURNT, GROUND, -4, -4, 7, 7), 16, 'Goła ziemia dookoła: ogień nie poszedł dalej');
    check(world.changes === 16 + 10, `Zmienione tylko bloki płatu (${world.changes})`);
    check(!fire.igniteGrass(1, BASE, 1).ok && fire.igniteGrass(1, BASE, 1).reason.includes('nie ma trawy'), 'Spalona ziemia się nie pali');
}

// Kiedy trawa się nie zajmie.
{
    const tries = [
        [{ days: WINTER, climate: { humidity: 0.3, warmth: 0 } }, null, 'za mokra'],
        [{}, (game) => { game.rainNow = 0.6; game.rainAt = () => 0.6; }, 'deszczu'],
        [{}, (game) => { game.weather.wetness = 0.9; }, 'za mokra'],
        [{}, (game) => { game.weather.snowCover = 0.9; }, 'za mokra'],
        [{ climate: { humidity: 0.9, warmth: 0 }, days: SPRING }, null, 'za mokra'],
        [{ plants: () => null, turf: (x, z) => (x + z) % 4 === 0 ? 'grass' : 'dirt' }, null, 'mało'],
        [{ turf: () => 'sand' }, null, 'nie ma trawy'],
        [{}, (game) => { game.fire.setMode('off'); }, 'wyłączone'],
        [{}, (game) => { game.net = { isClient: true }; }, 'gospodarz']
    ];
    for (const [options, prepare, word] of tries) {
        const game = makeGame(options);
        prepare?.(game);
        const result = game.fire.igniteGrass(0, BASE, 0);
        check(!result.ok && result.reason.includes(word) && game.fire.grass.size === 0, `Odmowa: ${word} (${result.reason})`);
    }
    // Zima na suchej sawannie - da się; komenda podpala mimo wszystko (poza wyłączeniem).
    check(makeGame({ days: WINTER, climate: { humidity: -0.5, warmth: 0.6 } }).fire.igniteGrass(0, BASE, 0).ok, 'Na sawannie trawa zajmie się i zimą');
    const wet = makeGame();
    wet.weather.wetness = 0.95;
    check(!wet.fire.igniteGrass(0, BASE, 0).ok && wet.fire.igniteGrass(0, BASE, 0, 'command', true).ok, 'Komenda podpala mokrą trawę');
    // Zimą bez śniegu sucha trawa na zwykłej łące jeszcze się zajmie (ledwo).
    const dry = makeGame({ days: WINTER });
    check(dry.fire.igniteGrass(0, BASE, 0).ok && dry.fire.dryness(0, 0) > F.GRASS_MIN_DRYNESS && dry.fire.dryness(0, 0) < 0.3, 'Zimą bez śniegu trawa na łące zajmuje się ledwo');
    // Mokro tam, gdzie leży trawa, nie tam, gdzie stoi gracz.
    const far = makeGame();
    far.wetnessAt = (x) => x > 100 ? 1 : 0;
    check(far.fire.igniteGrass(0, BASE, 0).ok && !far.fire.igniteGrass(200, BASE, 0).ok, 'Mokra ziemia liczy się w miejscu trawy');
}

// Deszcz gasi: płat zostaje wypalony w części.
{
    const game = makeGame(), { fire, world } = game;
    const result = fire.igniteGrass(0, BASE, 0);
    run(fire, result.grass.duration * 0.4);
    game.rainNow = 0.5; game.rainAt = () => 0.5;
    run(fire, 1);
    const burnt = area(world, BURNT, GROUND, 0, 0, 3, 3);
    check(fire.burning === 0 && burnt > 2 && burnt < 12, `Deszcz zgasił trawę w połowie (${burnt} z 16 pól)`);
    check(events(game, 'fireRainedOut').some((data) => data.grass === true), 'Zdarzenie: deszcz zgasił');
    game.rainNow = 0; game.rainAt = () => 0;
    run(fire, 30);
    equal(area(world, BURNT, GROUND, 0, 0, 3, 3), burnt, 'Po deszczu ogień nie wraca');
}

// Gęsta łąka latem: ogień idzie sam, ale nie dalej niż zasięg i nie przez przeszkody.
{
    // Pas gołej ziemi (cały płat) na z = -24..-21.
    const turf = (x, z) => z >= -24 && z < -20 ? 'dirt' : 'grass';
    const game = makeGame({ climate: { humidity: -0.4, warmth: 0.5 }, turf }), { fire, world } = game;
    const result = fire.igniteGrass(0, BASE, 0, 'player', false, 6);
    check(result.ok && result.grass.reach === 6, 'Zasięg ognia: 6 płatów');
    let most = 0, steps = 0, worst = 0;
    while (fire.burning > 0 && steps < 20000) {
        const before = world.changes;
        fire.step(W.FIRE_STEP_SECONDS);
        worst = Math.max(worst, world.changes - before);
        most = Math.max(most, fire.grass.size);
        steps++;
    }
    equal(fire.burning, 0, 'Ogień w końcu gaśnie');
    const burnt = area(world, BURNT, GROUND, -60, -60, 60, 60);
    check(burnt > 400, `Sucha, gęsta trawa: ogień poszedł daleko (${burnt} bloków, ${burnt / 16} płatów)`);
    // Najdalszy płat: 6 skoków od płatu (0, 0), czyli pola od -24 do 27.
    equal(area(world, BURNT, GROUND, -60, -60, 60, 60) - area(world, BURNT, GROUND, -24, -24, 27, 27), 0, 'Nic nie spłonęło dalej niż 6 płatów od zapłonu');
    equal(area(world, BURNT, GROUND, -24, -24, 27, -21), 0, 'Pas gołej ziemi został nietknięty');
    check(area(world, BURNT, GROUND, -24, -28, 27, -25) === 0, 'Za pasem gołej ziemi nic nie spłonęło');
    check(most > 5 && most <= F.MAX_GRASS, `Naraz płonęło kilka-kilkanaście płatów (${most}), nie więcej niż limit`);
    check(worst <= W.GRASS_BLOCKS_PER_STEP + 1, `Najwyżej ${W.GRASS_BLOCKS_PER_STEP} zmian bloków na krok (było ${worst})`);
    check(events(game, 'grassSpread').length > 20 && events(game, 'grassSpread').some((data) => data.burning >= 10), 'Zdarzenia przeskoku (do osiągnięcia)');
}

// Woda zatrzymuje ogień (pas szerszy niż płat).
{
    const game = makeGame({ climate: { humidity: -0.5, warmth: 0.6 }, turf: (x) => x >= 8 && x < 12 ? 'water' : 'grass' }), { fire, world } = game;
    fire.igniteGrass(0, BASE, 0, 'player', false, 5);
    burnOut(fire);
    check(area(world, BURNT, GROUND, -20, -20, 7, 23) > 200 && area(world, BURNT, GROUND, 12, -20, 40, 23) === 0, 'Za wodą nic nie spłonęło');
}

// Zasięg 0: płat płonie, ale ogień nie idzie dalej.
{
    const game = makeGame({ climate: { humidity: -0.5, warmth: 0.6 } }), { fire, world } = game;
    fire.igniteGrass(0, BASE, 0, 'player', false, 0);
    burnOut(fire);
    equal(area(world, BURNT, GROUND, -20, -20, 23, 23), 16, 'Bez zasięgu płonie tylko jeden płat');
}

// Limit płatów naraz.
{
    const game = makeGame(), { fire } = game;
    for (let k = 0; k < F.MAX_GRASS + 5; k++) fire.igniteGrass(k * 4, BASE, 400);
    equal(fire.grass.size, F.MAX_GRASS, 'Naraz płonie najwyżej tyle płatów');
    check(fire.igniteGrass(-8, BASE, 400).reason.includes('udźwignie'), 'Powyżej limitu - odmowa');
    fire.putOutAll();
    equal([fire.grass.size, fire.flames.size], [0, 0], 'Gaszenie wszystkiego gasi też trawę');
}

// Wiatr: ogień idzie tam, gdzie wieje.
{
    const game = makeGame({ climate: { humidity: -0.3, warmth: 0.4 } }), { fire, world } = game;
    game.weather.wind = { x: 8, z: 0, speed: 8 };
    fire.igniteGrass(0, BASE, 0, 'player', false, 8);
    burnOut(fire);
    const down = area(world, BURNT, GROUND, 4, -40, 40, 40), up = area(world, BURNT, GROUND, -40, -40, -1, 40);
    check(down > 3 * Math.max(16, up), `Z wiatrem spłonęło dużo więcej niż pod wiatr (${down} i ${up} bloków)`);
}

// Trawa zapala drzewo, które w niej stoi.
{
    const game = makeGame({ plants: (x, z) => x === 0 && z === 0 ? null : 'tall_grass' }), { fire, world } = game;
    plant(world, 'spruce', 0, 0);
    // Pień stoi na rogu czterech płatów - płoną po kolei, aż drzewo się zajmie
    // (jeden płat zapala je z szansą ok. 6/7).
    let lit = 0;
    for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        if (fire.trees.size > 0) break;
        check(fire.igniteGrass(x, BASE, z, 'player', false, 0).ok, 'Trawa przy świerku płonie');
        lit++;
        for (let t = 0; t < 16 && fire.trees.size === 0; t++) run(fire, 1);
    }
    check(fire.trees.size === 1 && [...fire.trees.values()][0].species === 'spruce', `Świerk zajął się od trawy pod sobą (po ${lit} płatach)`);
    equal(events(game, 'treeFromGrass')[0], { species: 'spruce' }, 'Zdarzenie: drzewo od trawy');
    check([...fire.trees.values()][0].source === 'spread', 'Źródło: przeskok');
}
// ...ale nie baobab i nie w zimie mokry las.
{
    const game = makeGame({ plants: (x, z) => x === 0 && z === 0 ? null : 'tall_grass', climate: { humidity: -0.5, warmth: 0.6 } }), { fire, world } = game;
    plant(world, 'baobab', 0, 0);
    for (let attempt = 0; attempt < 30; attempt++) { fire.igniteGrass(4, BASE, 4, 'command', true, 0); fire.igniteGrass(-4, BASE, -4, 'command', true, 0); run(fire, 15); }
    equal(fire.trees.size + events(game, 'treeFromGrass').length, 0, 'Baobab nie zajmie się od trawy');
}

// Płonące drzewo zapala trawę pod sobą.
{
    const game = makeGame({ climate: { humidity: -0.4, warmth: 0.5 } }), { fire, world } = game;
    // Trzy brzozy daleko od siebie (jedna zapala trawę pod sobą z szansą ok. 9/10).
    for (const x of [2, 202, 402]) {
        plant(world, 'birch', x, 2);
        check(fire.ignite(x, BASE + 1, 2).ok, 'Brzoza płonie');
    }
    run(fire, 30);
    check(events(game, 'grassIgnited').some((data) => data.source === 'spread'), 'Trawa pod płonącą brzozą się zajęła');
    burnOut(fire);
    check(area(world, BURNT, GROUND, -40, -40, 440, 40) >= 16, 'Pod spalonym drzewem została spalona ziemia');
}
// ...a na gołej ziemi (jak w lesie) nie ma czego.
{
    const game = makeGame({ turf: () => 'forest_floor' }), { fire, world } = game;
    plant(world, 'birch', 2, 2);
    fire.ignite(2, BASE + 1, 2);
    burnOut(fire);
    equal([events(game, 'grassIgnited').length, area(world, BURNT, GROUND, -20, -20, 20, 20)], [0, 0], 'Na ściółce ogień nie schodzi w trawę');
}

// Starter ognia na trawie.
{
    const game = makeGame(), { fire } = game;
    game.selectedBlock = 'fire_starter';
    game.currentHit = { hit: true, block: { x: 1, y: BASE, z: 1 } };   // roślina na trawie
    fire.update(1, true);
    check(last(game).startsWith('Podpalanie trawy: 20%'), `Postęp podpalania (${last(game)})`);
    fire.update(3.5, true);
    equal(fire.grass.size, 0, 'Przed czasem trawa się nie zajmie');
    fire.update(1, true);
    check(fire.grass.size === 1 && last(game) === 'Trawa się zajęła!', 'Po 5 sekundach trawa płonie');
    equal(events(game, 'grassIgnited')[0].source, 'player', 'Podpalił gracz');
    // Celowanie w sam blok trawy (bez rośliny).
    const bare = makeGame({ plants: (x, z) => x === 9 && z === 9 ? null : 'tall_grass' });
    bare.selectedBlock = 'fire_starter';
    bare.currentHit = { hit: true, block: { x: 9, y: GROUND, z: 9 } };
    bare.fire.update(5.1, true);
    bare.fire.update(0.1, true);
    check(bare.fire.grass.size === 1, 'Starter działa też na samym bloku trawy');
    // Puszczenie przycisku zeruje; mokra trawa - odmowa od razu.
    const wet = makeGame();
    wet.weather.wetness = 0.95;
    wet.selectedBlock = 'fire_starter';
    wet.currentHit = { hit: true, block: { x: 1, y: BASE, z: 1 } };
    wet.fire.update(0.5, true);
    check(last(wet).includes('za mokra') && wet.fire.hold.failed, 'Mokra trawa: odmowa od razu');
    wet.fire.update(6, true);
    equal(wet.fire.grass.size, 0, 'Trzymanie dalej nic nie daje');
    // Kamień: ani drzewo, ani trawa.
    const stone = makeGame({ turf: () => 'stone' });
    stone.selectedBlock = 'fire_starter';
    stone.currentHit = { hit: true, block: { x: 1, y: GROUND, z: 1 } };
    stone.fire.update(6, true);
    equal([stone.fire.hold.time, stone.notices.length], [0, 0], 'Na kamieniu starter nic nie robi');
    equal(stone.fire.grassAt({ x: 1, y: GROUND, z: 1 }), null, 'Kamień to nie trawa');
}

// ------------------------------------------------------------
// 4. Po pożarze.
// ------------------------------------------------------------
const census = (world, species) => { let logs = 0, leaves = 0; for (const id of world.blocks.values()) { const kind = treeKind(id); if (kind?.tree === species) kind.log ? logs++ : leaves++; } return { logs, leaves }; };

// Sosna przeżywa: wiosną odzyskuje liście, a obok wschodzą sadzonki.
{
    const game = makeGame({ turf: () => 'dirt' }), { fire, world } = game;
    plant(world, 'pine', 0, 0);
    const before = census(world, 'pine');
    const snapshot = new Map(world.blocks);
    const result = fire.ignite(0, BASE + 1, 0);
    check(result.ok && result.tree.fate === 'survive', 'Sosna płonie i przeżyje');
    const version = fire.settingsVersion;
    burnOut(fire);
    const burnt = census(world, 'pine');
    check(burnt.leaves < before.leaves * 0.75 && burnt.leaves > before.leaves * 0.55 && burnt.logs === before.logs, `Sosna straciła dolne liście (${before.leaves} -> ${burnt.leaves})`);
    equal(fire.scars.length, 1, 'Drzewo czeka na liście');
    const scar = fire.scars[0];
    equal([scar.x, scar.y, scar.z, scar.species, scar.day], [result.tree.x, result.tree.y, result.tree.z, 'pine', SUMMER], 'Wpis: które drzewo i kiedy');
    equal(scar.leaves.reduce((sum, [, cells]) => sum + cells.length, 0), before.leaves - burnt.leaves, 'Zapamiętane wszystkie spalone liście');
    check(fire.seedlings.length >= F.FIRE_SEEDERS.pine[0] && fire.seedlings.length <= F.FIRE_SEEDERS.pine[1] && fire.seedlings.every((seed) => seed.species === 'pine' && seed.day >= SUMMER + F.SEEDLING_DAYS[0] && seed.day <= SUMMER + F.SEEDLING_DAYS[1]),
        `Po sośnie wzejdą sadzonki (${fire.seedlings.length}) za kilka dni`);
    check(fire.settingsVersion > version, 'To trafia do zapisu');

    // Zapis i wczytanie.
    const saved = JSON.parse(JSON.stringify(fire.getState()));
    equal(Object.keys(saved).sort(), ['away', 'mode', 'scars', 'seedlings'], 'Zapis: ustawienie, drzewa czekające na liście, sadzonki, ogień poza terenem');
    const again = new W.Wildfire(game, saved);
    equal([again.scars, again.seedlings], [fire.scars, fire.seedlings], 'Po wczytaniu to samo');
    check(JSON.stringify(saved).length < 4000, `Wpis jednego drzewa jest mały (${JSON.stringify(saved).length} znaków)`);

    // Latem i jesienią nic; sadzonki wschodzą po kilku dniach.
    const sapling = getBlockId('pine_sapling');
    const saplings = () => [...world.blocks.values()].filter((id) => id === sapling).length;
    game.time.days = SUMMER + 1;
    equal([fire.healStep(), saplings(), census(world, 'pine').leaves], [0, 0, burnt.leaves], 'Nazajutrz nic się nie dzieje');
    game.time.days = SUMMER + F.SEEDLING_DAYS[1] + 0.1;
    const planted = fire.seedlings.length;
    const made = fire.healStep();
    equal([made, saplings(), fire.seedlings.length], [planted, planted, 0], 'Po kilku dniach wschodzą sadzonki sosny');
    equal(events(game, 'fireSeedling')[0], { species: 'pine' }, 'Zdarzenie: sadzonka');
    for (const [key, id] of world.blocks) {
        if (id !== sapling) continue;
        const [x, y, z] = key.split(',').map(Number), distance = Math.hypot(x - scar.x, z - scar.z);
        check(y === BASE && isSoilId(world.getBlockId(x, y - 1, z)) && distance >= 1.4 && distance <= F.SEEDLING_RADIUS + 1, `Sadzonka stoi na ziemi, ${distance.toFixed(1)} bloku od pnia`);
    }
    equal(census(world, 'pine').leaves, burnt.leaves, 'Liście czekają na wiosnę');

    // Wiosna: liście wracają po trochu, dokładnie tam, gdzie były.
    game.time.days = nextSeasonStart(0, SUMMER) + 1;
    check(seasonAt(game.time.days).index === 0, 'Jest wiosna');
    const first = fire.healStep();
    check(first === F.REGROW_PER_STEP && census(world, 'pine').leaves === burnt.leaves + first, `Liście wracają po trochu (${first} na krok)`);
    let guard = 0;
    while (fire.scars.length > 0 && guard++ < 500) fire.healStep();
    equal(census(world, 'pine'), before, 'Sosna ma z powrotem wszystkie liście');
    let same = true;
    for (const [key, id] of snapshot) if (treeKind(id) && world.blocks.get(key) !== id) same = false;
    check(same, 'Każdy liść wrócił na swoje miejsce, w swojej odmianie');
    equal(events(game, 'treeRegrown'), [{ species: 'pine' }], 'Zdarzenie: drzewo znów zielone');
    equal(fire.healStep(), 0, 'Potem nic już nie rośnie');
}

// Zima: sadzonki czekają do wiosny.
{
    const game = makeGame({ turf: () => 'dirt', days: AUTUMN }), { fire, world } = game;
    plant(world, 'pine', 0, 0);
    fire.ignite(0, BASE + 1, 0, 'command', true);
    burnOut(fire);
    const waiting = fire.seedlings.length;
    game.time.days = WINTER;
    check(fire.seedlings.every((seed) => seed.day < WINTER) && fire.healStep() === 0 && fire.seedlings.length === waiting, 'Zimą sadzonki nie wschodzą');
    game.time.days = nextSeasonStart(0, WINTER) + 0.5;
    check(fire.healStep() >= waiting && fire.seedlings.length === 0, 'Wschodzą wiosną');
}

// Bez miejsca (skała dookoła): sadzonka czeka, potem przepada.
{
    const game = makeGame({ turf: (x, z) => x === 0 && z === 0 ? 'dirt' : 'stone' }), { fire, world } = game;
    plant(world, 'pine', 0, 0);
    fire.ignite(0, BASE + 1, 0);
    burnOut(fire);
    const waiting = fire.seedlings.length;
    game.time.days = SUMMER + 6;
    equal([fire.healStep(), fire.seedlings.length], [0, waiting], 'Na skale sadzonka nie ma gdzie wzejść - czeka');
    game.time.days = SUMMER + 20;
    fire.healStep();
    equal([fire.seedlings.length, [...world.blocks.values()].filter((id) => id === getBlockId('pine_sapling')).length], [0, 0], 'Po dziesięciu dobach przepada');
}

// Brzoza ugaszona przez deszcz żyje dalej - też odzyska liście. Spalona do końca - nie.
{
    const game = makeGame({ turf: () => 'dirt' }), { fire, world } = game;
    plant(world, 'birch', 0, 0);
    plant(world, 'birch', 30, 0, 9);
    const all = census(world, 'birch').leaves;
    fire.ignite(0, BASE + 1, 0);
    run(fire, 8);
    const left = census(world, 'birch').leaves;
    game.rainNow = 0.5; game.rainAt = () => 0.5;
    run(fire, 1);
    equal([fire.trees.size, fire.scars.length], [0, 1], 'Deszcz zgasił brzozę: żyje, czeka na liście');
    equal(fire.scars[0].leaves.reduce((sum, [, cells]) => sum + cells.length, 0), all - left, 'Zapamiętane liście spalone do tej chwili');
    equal(fire.seedlings.length, 0, 'Brzoza się nie wysiewa');
    game.rainNow = 0; game.rainAt = () => 0;
    fire.ignite(30, BASE + 1, 0, 'command', true);
    burnOut(fire);
    equal(fire.scars.length, 1, 'Drzewo spalone na popiół nie czeka na liście');
    // Ścięte przed wiosną: wpis znika bez liści.
    for (const [key, id] of [...world.blocks]) if (treeKind(id)?.log) world.blocks.set(key, 0);
    const leaves = census(world, 'birch').leaves;
    game.time.days = nextSeasonStart(0, SUMMER) + 1;
    equal([fire.healStep(), fire.scars.length, census(world, 'birch').leaves, events(game, 'treeRegrown').length], [0, 0, leaves, 0], 'Ścięte drzewo nie odrasta');
}

// Eukaliptus i sekwoja też się sieją; limit wpisów.
{
    for (const species of ['rainbow_eucalyptus', 'sequoia']) {
        const game = makeGame({ turf: () => 'dirt' }), { fire, world } = game;
        plant(world, species, 0, 0);
        check(fire.ignite(0, BASE + 1, 0, 'command', true).ok, `${species} płonie`);
        burnOut(fire, 6000);
        check(fire.seedlings.length >= 1 && fire.seedlings[0].species === species && fire.scars.length === 1, `${species}: przeżywa i się sieje`);
    }
    const game = makeGame(), { fire } = game;
    for (let k = 0; k < F.MAX_SCARS + 20; k++) fire.scar({ x: k * 20, y: BASE, z: 0, species: 'pine', lost: [k * 20, BASE + 5, 1, getBlockId('pine_leaves')] });
    equal([fire.scars.length, fire.scars[0].x], [F.MAX_SCARS, 400], 'Najwyżej tyle drzew czeka na liście (najstarsze przepadają)');
    fire.scar({ x: 0, y: BASE, z: 0, species: 'pine', lost: [] });
    fire.scar({ x: 0, y: BASE, z: 0, species: 'pine', lost: [200, BASE, 0, 5] });
    equal(fire.scars.length, F.MAX_SCARS, 'Drzewo bez spalonych liści (albo z liśćmi za daleko) nie dostaje wpisu');
}

// Zapis: śmieci nie przechodzą.
{
    const leaves = getBlockId('pine_leaves');
    const good = { x: 1, y: 20, z: 3, species: 'pine', day: 5, leaves: [[leaves, [1, 2, 3]]] };
    equal(W.restoreScars([good, null, { ...good, y: 99999 }, { ...good, species: 5 }, { ...good, leaves: [[leaves, []]] }, { ...good, leaves: [['x', [1]]] }, { ...good, day: NaN }]), [good], 'Wczytanie: tylko poprawne wpisy drzew');
    equal(W.restoreScars([{ ...good, leaves: [[leaves, [1, -4, 2.5, 'a', 2]]] }])[0].leaves, [[leaves, [1, 2]]], 'Wczytanie: tylko poprawne liście');
    equal(W.restoreSeedlings([{ x: 1, y: 20, z: 3, species: 'pine', day: 7, extra: 1 }, { x: 1.5, y: 20, z: 3, species: 'pine', day: 7 }, 'x', { x: 1, y: -1, z: 3, species: 'pine', day: 7 }]), [{ x: 1, y: 20, z: 3, species: 'pine', day: 7 }], 'Wczytanie: tylko poprawne sadzonki');
    equal([W.restoreScars(undefined), W.restoreSeedlings('nie')], [[], []], 'Stary zapis bez tych pól');
    const old = new W.Wildfire({}, { mode: 'full' });
    equal([old.mode, old.scars, old.seedlings], ['full', [], []], 'Zapis z 1.43-1.47: samo ustawienie');
}

// /pozar odrosnij: wszystko od razu.
{
    const game = makeGame({ climate: { humidity: -0.4, warmth: 0.5 } }), { fire, world } = game;
    plant(world, 'pine', 0, 0);
    const before = census(world, 'pine');
    fire.ignite(0, BASE + 1, 0);
    burnOut(fire, 6000);
    const ground = area(world, BURNT, GROUND, -48, -48, 48, 48);
    check(ground > 0 && fire.scars.length === 1 && fire.seedlings.length > 0, 'Po pożarze: spalona ziemia, drzewo bez dolnych liści, siew');
    const waiting = fire.seedlings.length;
    const done = fire.regrowNow(0, BASE, 0);
    equal([done.scars, done.seedlings, done.ground], [1, waiting, ground], 'Odrosło wszystko');
    equal([census(world, 'pine'), area(world, BURNT, GROUND, -48, -48, 48, 48), fire.scars.length, fire.seedlings.length], [before, 0, 0, 0], 'Liście wróciły, ziemia zarosła, sadzonki wzeszły');
    // (Wysoka trawa rosła tu i przedtem - liczymy krótką, której nie było.)
    const tufts = area(world, getBlockId('short_grass'), BASE, -48, -48, 48, 48);
    check(tufts > ground * 0.15 && tufts < ground * 0.4, `Na części świeżej trawy wzeszły kępy (${tufts} krótkiej trawy na ${ground} bloków)`);
    // Ziemia, która już zarasta, też wraca.
    world.setBlock(3, GROUND, 3, 'burnt_ground_green');
    equal([fire.regrowNow(0, BASE, 0).ground, world.getBlock(3, GROUND, 3)], [1, 'grass'], 'Zarastająca spalona ziemia też wraca od razu');
}

// ------------------------------------------------------------
// 4b. Ogień bez gracza (1.49.0): poza wczytanym terenem ogień nie czeka
// w miejscu - dopala się, gdy teren wróci.
// ------------------------------------------------------------

// Świat, w którym wczytany jest tylko pas chunków [from, to) wzdłuż x;
// poza nim nie widać bloków (jak w grze).
function partial(game, from, to) {
    const { world } = game, read = world.getBlockId;
    world.limits = [from, to];
    world.getChunk = (cx) => (cx >= world.limits[0] && cx < world.limits[1] ? {} : null);
    world.getBlockId = (x, y, z) => (world.getChunk(Math.floor(x / 16)) ? read(x, y, z) : 0);
    return world;
}

// Trawa: ogień dochodzi do granicy wczytanego terenu i idzie dalej, gdy teren się wczyta.
{
    const game = makeGame({ climate: { humidity: -0.5, warmth: 0.6 } }), { fire } = game;
    const world = partial(game, -1, 1);   // x od -16 do 15
    fire.igniteGrass(0, BASE, 0, 'player', false, 10);
    burnOut(fire);
    world.limits = [-100, 100];
    const inside = area(world, BURNT, GROUND, -16, -48, 15, 48), outside = area(world, BURNT, GROUND, -60, -48, 60, 48) - inside;
    check(inside > 300 && outside === 0, `Wczytany pas wypalony (${inside} bloków), za granicą jeszcze nic`);
    const waiting = fire.away.length;
    check(waiting >= 4 && fire.away.every((entry) => entry.t === 'grass' && (entry.x >= 12 || entry.x <= -16) && entry.reach < 10), `Ogień przeszedł za granicę: czeka ${waiting} płatów`);
    check(fire.settingsVersion > 0 && fire.getState().away.length === waiting, 'To jest w zapisie');
    // Gracz stoi przy granicy: ogień wraca i płonie zwyczajnie.
    game.player.pos.x = 20;
    check(fire.resumeAway() > 0 && fire.grass.size > 0 && [...fire.grass.values()].every((burn) => burn.boost === 1), 'Teren wczytany przy graczu - ogień płonie zwyczajnie');
    let guard = 0;
    while ((fire.burning > 0 || fire.away.length > 0) && guard++ < 4000) { run(fire, 1); fire.resumeAway(); }
    const beyond = area(world, BURNT, GROUND, -60, -48, 60, 48) - inside;
    check(fire.burning === 0 && fire.away.length === 0 && beyond > 200, `Za dawną granicą też spłonęło (${beyond} bloków)`);
    equal(area(world, BURNT, GROUND, -80, -80, 80, 80) - area(world, BURNT, GROUND, -40, -40, 43, 43), 0, 'Zasięg od miejsca zapłonu liczy się dalej (10 płatów)');
}

// Daleko od gracza ogień dopala się szybko - i idzie tak samo daleko.
{
    const game = makeGame({ climate: { humidity: -0.5, warmth: 0.6 } }), { fire, world } = game;
    game.player.pos.x = 1000;
    fire.away.push({ t: 'grass', x: 0, y: GROUND, z: 0, reach: 5 });
    equal(fire.resumeAway(), 1, 'Wpis wraca do gry');
    const burn = [...fire.grass.values()][0];
    check(burn.duration === W.FAST_GRASS_SECONDS && burn.boost > 3 && burn.source === 'spread', 'Daleko od gracza płat dopala się w 2 sekundy');
    const seconds = burnOut(fire);
    const burnt = area(world, BURNT, GROUND, -40, -40, 43, 43);
    check(burnt > 800 && seconds < 60, `Szybki ogień wypalił tyle, co zwykły (${burnt} bloków), w ${Math.round(seconds)} s`);
    equal(area(world, BURNT, GROUND, -60, -60, 63, 63) - area(world, BURNT, GROUND, -20, -20, 23, 23), 0, 'I nie dalej niż zasięg (5 płatów)');
    // Blisko gracza ten sam wpis płonie zwyczajnie.
    game.player.pos.x = 200;
    fire.away.push({ t: 'grass', x: 200, y: GROUND, z: 200, reach: 0 });
    game.player.pos.z = 200;
    fire.resumeAway();
    check([...fire.grass.values()][0].boost === 1 && [...fire.grass.values()][0].duration >= F.GRASS_BURN_MIN, 'Blisko gracza - zwykły czas palenia');
    fire.putOutAll();
}

// Deszcz, wyłączenie, limit, gaszenie.
{
    const game = makeGame(), { fire } = game;
    fire.away.push({ t: 'grass', x: 0, y: GROUND, z: 0, reach: 3 }, { t: 'tree', x: 40, y: BASE, z: 0, reach: 3 });
    game.rainNow = 0.5; game.rainAt = () => 0.5;
    equal([fire.resumeAway(), fire.away.length, fire.burning], [0, 0, 0], 'W deszczu ogień poza terenem zgasł');
    game.rainNow = 0; game.rainAt = () => 0;
    fire.away.push({ t: 'tree', x: 40, y: BASE, z: 0, reach: 3 });
    equal([fire.resumeAway(), fire.away.length], [0, 0], 'Drzewa już nie ma - wpis znika');
    for (let k = 0; k < F.MAX_GRASS; k++) fire.igniteGrass(k * 4, BASE, 400);
    fire.away.push({ t: 'grass', x: 0, y: GROUND, z: 0, reach: 3 });
    equal([fire.resumeAway(), fire.away.length], [0, 1], 'Przy limicie płonących wpis czeka na swoją kolej');
    fire.putOutAll();
    equal([fire.away.length, fire.burning], [0, 0], 'Gaszenie wszystkiego gasi też ogień poza terenem');
    fire.away.push({ t: 'grass', x: 0, y: GROUND, z: 0, reach: 3 });
    fire.setMode('off');
    equal(fire.away.length, 0, 'Wyłączenie pożarów też');
    for (let k = 0; k < W.MAX_AWAY + 30; k++) fire.sendAway({ t: 'grass', x: k * 4, y: GROUND, z: 0, reach: 1 });
    equal(fire.away.length, W.MAX_AWAY, 'Najwyżej tyle wpisów czeka');
}

// Drzewa: płonące drzewo, od którego gracz odszedł; sąsiad w niewczytanym terenie.
{
    const game = makeGame({ turf: () => 'dirt' }), { fire } = game;
    const world = partial(game, -100, 100);
    plant(world, 'spruce', 8, 0, 3);     // przy granicy (x < 16)
    plant(world, 'spruce', 22, 0, 4);    // za granicą - 14 bloków... za daleko
    plant(world, 'spruce', 17, 0, 5);    // za granicą, 9 bloków od pierwszego
    world.limits = [-100, 1];
    game.player.pos.x = -400;
    const far = () => { let logs = 0; for (const [key, id] of world.blocks) { const x = Number(key.split(',')[0]); if (x >= 13 && treeKind(id)?.log) logs++; } return logs; };
    const before = far();
    check(fire.ignite(8, BASE + 1, 0, 'command', true).ok, 'Świerk przy granicy płonie');
    // Korona sięga za granicę? Wtedy drzewo samo czeka; inaczej dopala się i zostawia front.
    burnOut(fire);
    check(fire.away.length === 1 && ['front', 'tree'].includes(fire.away[0].t), `Po pożarze przy granicy zostaje wpis (${fire.away[0]?.t})`);
    equal(far(), before, 'Drzewa za granicą nietknięte');
    world.limits = [-100, 100];
    fire.random = () => 0;
    let guard = 0;
    while ((fire.burning > 0 || fire.away.length > 0) && guard++ < 400) { fire.resumeAway(); run(fire, 1); }
    check(far() < before, `Gdy teren się wczytał, ogień poszedł na drzewa za granicą (kłód ${before} -> ${far()})`);
    check(events(game, 'treeBurnt').length >= 2, 'Spłonęło więcej niż jedno drzewo');
}

// Zapis w trakcie pożaru: po wczytaniu świata ogień płonie dalej.
{
    const game = makeGame(), { fire, world } = game;
    plant(world, 'birch', 40, 2);
    fire.ignite(40, BASE + 1, 2);
    fire.igniteGrass(0, BASE, 0, 'player', false, 7);
    run(fire, 2);
    const saved = JSON.parse(JSON.stringify(fire.getState()));
    check(saved.away.some((entry) => entry.t === 'tree' && entry.x === 40) && saved.away.some((entry) => entry.t === 'grass' && entry.x === 0 && entry.reach === 7), 'W zapisie jest to, co płonie');
    const again = new W.Wildfire(game, saved);
    again.random = fire.random;
    equal([again.burning, again.away.length], [0, saved.away.length], 'Po wczytaniu: ogień na liście');
    again.update(2.5);
    check(again.trees.size === 1 && again.grass.size >= 1 && again.away.length === 0, 'Po chwili płonie dalej');
    // Śmieci w zapisie.
    equal(W.restoreAway([{ t: 'grass', x: 1, y: 5, z: 2, reach: 99, extra: 1 }, { t: 'x', x: 1, y: 5, z: 2 }, { t: 'tree', x: 1.5, y: 5, z: 2 }, null, { t: 'front', x: 1, y: 5, z: 2, radius: 99, seconds: 'a' }]),
        [{ t: 'grass', x: 1, y: 5, z: 2, reach: F.GRASS_REACH }, { t: 'front', x: 1, y: 5, z: 2, reach: 0, radius: 12, high: 17, seconds: 30 }], 'Wczytanie: tylko poprawne wpisy ognia');
    equal(W.restoreAway(undefined), [], 'Stary zapis bez listy');
}

// ------------------------------------------------------------
// 5. Prawdziwy teren z generatora.
// ------------------------------------------------------------
{
    const { createGenerator } = await import('../src/world/terrain/generators.js');
    const { Chunk } = await import('../src/world/Chunk.js');
    const { findBiome } = await import('../src/commands/terrainCommands.js');
    const generator = createGenerator('realistic-346', 4242);
    const fresh = () => {
        const chunks = new Map();
        const chunkAt = (cx, cz) => { const key = `${cx},${cz}`; let chunk = chunks.get(key); if (!chunk) { chunk = new Chunk(cx, cz); generator.generateChunk(chunk); chunks.set(key, chunk); } return chunk; };
        const world = {
            generator, changes: 0,
            getBlockId(x, y, z) { if (y < 0 || y >= 346) return 0; const cx = Math.floor(x / 16), cz = Math.floor(z / 16); return chunkAt(cx, cz).getId(x - cx * 16, y, z - cz * 16); },
            setBlock(x, y, z, type) { const cx = Math.floor(x / 16), cz = Math.floor(z / 16); chunkAt(cx, cz).setId(x - cx * 16, y, z - cz * 16, type ? getBlockId(type) : 0); world.changes++; return true; },
            clearBlock(x, y, z) { return world.setBlock(x, y, z, null); },
            getChunk: (cx, cz) => chunkAt(cx, cz)
        };
        return world;
    };
    const spot = findBiome(generator, 0, 0, 'meadow', 3000);
    check(spot, 'Jest łąka przy środku świata');
    let rng = 99;
    const random = () => { rng = (rng * 1664525 + 1013904223) >>> 0; return rng / 4294967296; };
    // Kilka podpaleń w gęstej trawie wokół łąki, o tej porze roku.
    const season = (days, tries) => {
        const world = fresh(), sizes = [];
        let far = 0, most = 0;
        for (let k = 0; k < 60 && sizes.length < tries; k++) {
            const x = spot.x + Math.round((random() - 0.5) * 200), z = spot.z + Math.round((random() - 0.5) * 200), y = generator.getHeight(x, z);
            const scan = W.scanGrass(world, Math.floor(x / 4), Math.floor(z / 4), y);
            if (scan.fuel < 0.6) continue;
            const game = { world, time: { days }, rainNow: 0, weather: { wetness: 0, wind: { x: 0, z: 0, speed: 0 }, snowCover: 0 }, achieve() {}, sounds: { play() {} }, onNotice() {} };
            const fire = new W.Wildfire(game);
            fire.random = random;
            const result = fire.igniteGrass(x, y, z, 'command', true);
            if (!result.ok) continue;
            let patches = 1;
            const ignite = fire.igniteGrass.bind(fire);
            fire.igniteGrass = (...args) => { const made = ignite(...args); if (made.ok) { patches++; far = Math.max(far, Math.max(Math.abs(made.grass.px - result.grass.px), Math.abs(made.grass.pz - result.grass.pz))); } return made; };
            let steps = 0;
            while (fire.burning > 0 && steps++ < 12000) { fire.step(W.FIRE_STEP_SECONDS); most = Math.max(most, fire.grass.size); }
            check(fire.burning === 0, 'Ogień na prawdziwym terenie w końcu gaśnie');
            sizes.push(patches);
        }
        return { sizes: sizes.sort((a, b) => a - b), far, most };
    };
    const winter = season(WINTER, 8), summer = season(SUMMER, 8);
    check(winter.sizes.length === 8 && summer.sizes.length === 8, 'Wokół łąki jest dość gęstej trawy na próby');
    check(Math.max(...winter.sizes) <= 30, `Zimą ogień gaśnie po kilku płatach (${winter.sizes.join(', ')})`);
    check(Math.max(...summer.sizes) > 3 * Math.max(...winter.sizes) && Math.max(...summer.sizes) > 40, `Latem potrafi pójść daleko (${summer.sizes.join(', ')})`);
    check(summer.sizes[0] <= 12, `...ale często gaśnie od razu (najmniejszy pożar: ${summer.sizes[0]} płatów)`);
    check(summer.far <= F.GRASS_REACH && winter.far <= F.GRASS_REACH, `Nigdy dalej niż zasięg (${summer.far} z ${F.GRASS_REACH} płatów)`);
    check(summer.most <= F.MAX_GRASS, `Naraz najwyżej ${F.MAX_GRASS} płatów (było ${summer.most})`);
}

// ------------------------------------------------------------
// 6. Komenda, osiągnięcia, poradnik, opisy.
// ------------------------------------------------------------
{
    const pozar = WORLD_COMMANDS.find((command) => command.name === 'pozar');
    check(pozar.usage.includes('/pozar odrosnij') && pozar.description.includes('trawę'), 'Opis komendy /pozar');
    const game = makeGame();
    game.wildfire = game.fire;
    const info = pozar.run([], { game });
    check(info.includes(`płatów trawy: 0 z ${F.MAX_GRASS}`) && info.includes('suchość trawy tutaj') && info.includes('drzew czekających na liście 0'), `/pozar: ${info}`);
    game.currentHit = { hit: true, block: { x: 1, y: BASE, z: 1 } };
    check(pozar.run([], { game }).includes('Pod celownikiem: trawa - pól z trawą 16 z 16') && pozar.run([], { game }).includes('teraz da się podpalić'), '/pozar: trawa pod celownikiem');
    const lit = pozar.run(['podpal'], { game });
    check(lit.startsWith('Płonie trawa: płat 4 × 4') && game.fire.grass.size === 1, `/pozar podpal na trawie: ${lit}`);
    assert.throws(() => pozar.run(['podpal'], { game }), /już płonie/); checks++;
    check(pozar.run([], { game }).includes('płatów trawy: 1 z'), '/pozar liczy płonącą trawę');
    check(pozar.run(['zgas'], { game }).includes('płatów trawy: 1') && game.fire.burning === 0, '/pozar zgas gasi trawę');
    game.currentHit = { hit: true, block: { x: 1, y: GROUND - 1, z: 1 } };
    assert.throws(() => pozar.run(['podpal'], { game }), /To nie drzewo ani trawa/); checks++;
    check(pozar.run(['odrosnij'], { game }).startsWith('Odrosło: drzew z liśćmi 0'), '/pozar odrosnij');
    check(pozar.run(['daj'], { game }).includes('na trawie'), '/pozar daj mówi o trawie');
}
{
    const ids = { grass_ignited: 'grassIgnited', grass_fire: 'grassSpread', tree_regrown: 'treeRegrown', fire_seedling: 'fireSeedling' };
    for (const [id, event] of Object.entries(ids)) {
        const achievement = ACHIEVEMENTS.find((entry) => entry.id === id);
        check(achievement && achievement.on === event && achievement.task.length > 20 && achievement.comment.length > 10, `Osiągnięcie ${id}`);
        equal(ACHIEVEMENTS.filter((entry) => entry.title === achievement.title).length, 1, `Tytuł „${achievement.title}” jest jeden`);
    }
    const lit = ACHIEVEMENTS.find((entry) => entry.id === 'grass_ignited'), run10 = ACHIEVEMENTS.find((entry) => entry.id === 'grass_fire');
    check(lit.when({ source: 'player' }) && !lit.when({ source: 'spread' }) && run10.when({ burning: 10 }) && !run10.when({ burning: 9 }), 'Warunki osiągnięć');
    const guide = GUIDE.find((entry) => entry.id === 'wildfire');
    const text = guide.lines.map((line) => typeof line === 'string' ? line : `${line.text} ${line.touch}`).join(' ');
    check(text.includes('a na trawie - trawę') && text.includes('spalona ziemia') && text.includes('odzyskuje liście') && text.includes('wschodzą sadzonki'), 'Poradnik: trawa i odrastanie');
}
{
    const docs = read('docs/pozar.md');
    check(docs.includes('Sucha trawa') && docs.includes('Po pożarze') && docs.includes('1.48.0') && docs.includes('/pozar odrosnij'), 'docs/pozar.md');
    check(read('docs/komendy.md').includes('odrosnij') && read('CHANGELOG.md').includes('## 1.48.0'), 'docs/komendy.md i CHANGELOG.md');
    check(docs.includes('Ogień bez gracza (1.49.0)') && read('CHANGELOG.md').includes('## 1.49.0') && read('src/game/Wildfire.js').includes('this.resumeAway()'), 'Ogień bez gracza: opis i podpięcie');
    check(read('package.json').includes('sprawdz_pozaru_trawy.mjs'), 'Test jest w npm test');
    const wildfire = read('src/game/Wildfire.js');
    check(wildfire.includes('this.stepGrass(seconds, spreadNow, days)') && wildfire.includes('this.scar(burn)') && wildfire.includes('this.sow(burn)'), 'Podpięcie w kroku pożaru');
    check(read('src/storage/WorldSaver.js').includes('this.wildfire.getState()'), 'Zapis świata bierze stan pożaru');
}

console.log(`OK: pożar - sucha trawa i odrastanie - ${checks} sprawdzeń (zasady, spalona ziemia i zarastanie, płaty trawy, przeszkody, wiatr, zasięg i limit, trawa i drzewa, starter ognia, liście wiosną, sadzonki, zapis, prawdziwy teren, komenda, osiągnięcia, poradnik).`);
