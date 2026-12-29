// ------------------------------------------------------------
// GRA - CELOWANIE I KLIKNIĘCIA (0.96.0, wydzielone z Game.js)
//
// To, co gracz robi z blokami i przedmiotami:
//
//   updateInteraction - co klatkę: cel pod celownikiem, LPM i PPM
//                       (co się stanie, zależy od tego, co gracz
//                       trzyma i na co patrzy), środkowy przycisk,
//   updateMining      - kopanie (przygoda: trzymany LPM, pęknięcia;
//                       kreatywny: od razu),
//   breakTarget, breakDrops - zniszczenie bloku i to, co z niego wypada,
//   harvestTarget, addHarvest - zbiór owoców, żywicy, kwiatów (PPM;
//                       kwiaty i zioła - nożem),
//   stripTarget       - okorowanie pnia siekierą,
//   tillTarget, canPlantAt - rozgrzebana ziemia i sadzenie na niej,
//   updateWellbeing, eat - energia i jedzenie (Wellbeing.js),
//   pickBlock         - "weź blok" (środkowy przycisk).
//
// Game dziedziczy po tej klasie (class Game extends GameInteraction),
// więc wszystkie metody działają na grze: this to obiekt Game (świat,
// gracz, ekwipunek...). Nowe narzędzie albo nowy rodzaj kliknięcia
// dopisz tutaj, nie w Game.js.
// ------------------------------------------------------------

import { isMetalTool, METAL_DIG_SPEED, BLOOMERY, BLOOMERY_LIT } from '../items/metal.js';
import { pricklyStage } from '../blocks/plantSeasons.js';
import * as THREE from 'three';
import { dyeTorch } from './TorchInteraction.js';
import { shapeInfo, shapeItem } from '../blocks/woodShapes.js';
import { beddingOf } from '../blocks/bedding.js';
import { isChestType } from '../blocks/chest.js';
import { SEWING_TABLE } from '../blocks/sewingTable.js';
import {
    getStrip,
    getTill,
    getHarvest,
    getRiverPlant,
    getBlockId,
    getBlockDefinition,
    getBlockTypeById,
    getDropType,
    getBreakTime,
    isWaterloggedPlantId,
    isWaterSourceId,
    getLiquidKindId,
    isPlantId,
    canPlantStay,
    ATTACH_OFFSETS,
    getAttach,
    getDropCount,
    getLoot,
    needsKnife,
    isReplaceableId,
    isLiquidId,
    FIELD_BLOCK
} from '../blocks/BlockRegistry.js';
import { getTool, getPlacedBlock, isItemType, getItemLabel } from '../items/ItemRegistry.js';
import { VINES, vineOfItem } from '../blocks/vines.js';
// Łuczywo (1.35.0, items/torchFuel.js) stawia się jak pochodnię.
const LUCZYWO = 'luczywo';
import { vinePlanting } from './VineGrowth.js';
import { STATES, isNight, COLD_STATES, SLEEP_WARMTH } from './Wellbeing.js';

// Stopnie zimna od najcieplejszego (Wellbeing.js - COLD_STATES).
const COLD_ORDER_UP = ['warm', 'chilly', 'cold'];
import { getFood } from '../items/foods.js';
import { POT, POT_WATER } from '../items/cooking.js';
import { hasSolidIce } from '../world/SurfaceIce.js';
import { COMPOST, COMPOST_BOWL } from '../items/spoilage.js';
import { FERTILIZERS, fertilizerOf, isFieldBlock, canFertilize } from '../blocks/fertilizers.js';

// Z czego kompost robi czarnoziem.
const COMPOSTABLE = ['grass', 'dirt', 'coarse_dirt', 'forest_floor'];
import { EFFECTS } from '../items/effects.js';
import {
    CREATIVE_REPEAT_SECONDS,
    EAT_SECONDS,
    EAT_BITE_SECONDS,
    MINING_HIT_SECONDS,
    MINING_DELAY_SECONDS,
    HOTBAR_SIZE,
    isCreative
} from '../config.js';


import { collectLooseStone } from './LooseStones.js';

export class GameInteraction {

    // Co klatkę (z Game.update): cel pod celownikiem i kliknięcia.
    // Zwraca { breakPressed, breakHeld } - reszta klatki (ogniska)
    // musi wiedzieć, czy gracz właśnie kopie.

    updateInteraction(dt, input) {

        this.currentHit =
            this.raycast.castFromCamera(this.camera);


        // Oba kliknięcia odczytujemy od razu: gdy w tej samej klatce
        // wciśnięto LPM i PPM, wygrywa niszczenie, a PPM przepada
        // (inaczej blok postawiłby się klatkę później sam z siebie).

        let breakPressed = input.consumeMousePress(0);
        let placePressed = input.consumeMousePress(2);

        // Z pokładu też można karmić. AnimalTarget uwzględnia inne tratwy na linii wzroku.
        if (placePressed && !breakPressed && this.feeding?.interact(this.currentHit)) {
            placePressed = false;
            this.mining = null;
        }
        const raftInteraction = this.rafts?.interact({ breakPressed, placePressed, terrainHit: this.currentHit });
        if (raftInteraction) { breakPressed = false; placePressed = false; this.mining = null; }
        if (!raftInteraction && (breakPressed || !this.feeding) &&
            this.hedgehogs?.interact({ breakPressed, placePressed, terrainHit: this.currentHit })) {
            breakPressed = false; placePressed = false; this.mining = null;
        }

        if (placePressed && !breakPressed && this.mode === 'adventure' && this.currentHit?.hit &&
            getBlockDefinition(this.currentHit.block.type)?.looseRock) {
            collectLooseStone(this, this.currentHit.block);
            placePressed = false;
        }

        // Kompost (1.23.0, pole od 1.24.0): PPM na rozgrzebanej ziemi - pole z kompostem,
        // na ziemi albo trawie - czarnoziem; miska z kompostem się opróżnia.
        if (placePressed && fertilizerOf(this.selectedBlock) && this.fertilize(this.currentHit)) {
            placePressed = false;
        }

        // Garnek (1.20.0): PPM pustym garnkiem na wodzie nabiera wody.
        if (placePressed && this.selectedBlock === POT && this.fillPot()) {
            placePressed = false;
        }

        // Trzymany LPM: w przygodzie kopie (blok pęka i znika po czasie
        // kopania), w kreatywnym niszczy kolejne bloki co chwilę.

        const breakHeld = !raftInteraction && !this.rafts?.mounted && input.isMouseDown(0);


        // PPM siekierą na pniu - okorowanie.

        // (Leżący pień - 1.37.0 - da się okorować także gołą ręką.)

        const stripping =
            placePressed &&
            this.currentHit?.hit &&
            (getTool(this.selectedBlock) === 'axe' ||
                (!this.selectedBlock && Boolean(getBlockDefinition(this.currentHit.block.type)?.lying))) &&
            getStrip(this.currentHit.block.type) !== null;


        // PPM łopatą na ziemi albo trawie - rozgrzebana ziemia (pole).

        const tilling =
            placePressed &&
            getTool(this.selectedBlock) === 'shovel' &&
            this.currentHit?.hit &&
            getTill(this.currentHit.block.type) !== null;


        // PPM na krzaku z owocami zbiera owoce (z Shiftem i czymś
        // w ręce - zwyczajnie stawia obok). Tak samo żywica z pnia
        // sosny i kwiaty z kwitnącej lipy.

        const harvesting =
            placePressed &&
            !stripping &&
            !(this.player.crouching && this.selectedBlock) &&
            this.currentHit?.hit &&
            getHarvest(this.currentHit.block.type) !== null;


        // Machnięcie ręką przy każdym kliknięciu (jak w Minecrafcie).

        if (breakPressed || (placePressed && (this.selectedBlock || harvesting))) {
            this.swingArm();
        }


        const mined = this.updateMining(dt, breakPressed, breakHeld);

        if (breakPressed || mined) {

            this.currentHit =
                this.raycast.castFromCamera(this.camera);

        }

        // PPM - tylko gdy w tej samej klatce nie było LPM.

        const placing = !breakPressed;

        // Stół stolarski (deski na blat, wyroby) i furtka (otwórz/zamknij).
        // Z Shiftem i blokiem w ręce przy furtce - stawia się blok obok.
        const hitShape = this.currentHit?.hit ? shapeInfo(this.world.getBlockId(this.currentHit.block.x, this.currentHit.block.y, this.currentHit.block.z)) : null;
        // Łóżko i posłanie (0.98.0): pościelenie stelaża albo sen. Z Shiftem
        // i blokiem w ręce - stawia się blok obok.
        const bedHit = hitShape?.kind === 'bed' || hitShape?.kind === 'mat';
        const shapeInteraction = placing && !breakHeld && placePressed && hitShape && (bedHit
            ? !(this.player.crouching && this.selectedBlock) && this.beds.interact(this.currentHit, this.selectedBlock)
            // Stół krawiecki (1.27.0, SewingTables) - jak stolarski.
            : hitShape.kind === 'sewing'
            ? this.sewingTables.interact(this.currentHit, this.selectedBlock, this.player.crouching)
            : (hitShape.kind === 'table' || (['gate', 'door', 'trapdoor'].includes(hitShape.kind) && !(this.player.crouching && this.selectedBlock))) &&
                this.carpenterTables.interact(this.currentHit, this.selectedBlock, this.player.crouching));
        if (shapeInteraction) this.currentHit = this.raycast.castFromCamera(this.camera);
        const chestInteraction = !shapeInteraction && placing && !breakHeld && placePressed &&
            this.chests.interact(this.currentHit);
        // Drewutnia (1.34.0): stos polan - przed ogniskiem, bo kucnięcie
        // z polanem układa stos zamiast ogniska.
        // (Dymarka - 1.51.0, Bloomeries.js - tak samo przed stawianiem bloków.)
        const pileInteraction = !chestInteraction && !shapeInteraction && placing && !breakHeld && placePressed &&
            (this.bloomeries.interact(this.currentHit, this.selectedBlock, this.player.crouching) ||
            this.woodpiles.interact(this.currentHit, this.selectedBlock, this.player.crouching));
        const fireInteraction = pileInteraction || (!chestInteraction && placing && !breakHeld && placePressed &&
            this.campfires.interact(this.currentHit, this.selectedBlock));
        // Pochodnia (1.35.0): dolanie paliwa, rozpalenie, opis - potem barwienie.
        const torchInteraction = !fireInteraction && placing && !breakHeld && placePressed &&
            (this.torchBurn?.interact(this.currentHit, this.selectedBlock) || dyeTorch(this, this.currentHit, this.selectedBlock));

        // Nacięcie w pniu (1.41.0, dary pnia): nóż, kubek, zbiór żywicy i soku.
        const tapInteraction = !fireInteraction && !torchInteraction && !shapeInteraction && !chestInteraction && placing && !breakHeld && placePressed &&
            Boolean(this.treeTaps?.interact(this.currentHit, this.selectedBlock, this.player.crouching));

        // Sen na gołej ziemi: kucnięcie + PPM pustą ręką w ziemię pod nogami.
        const groundSleep = !shapeInteraction && !chestInteraction && !fireInteraction && placing && !breakHeld && placePressed &&
            this.player.crouching && !this.selectedBlock && this.player.onGround && this.currentHit?.hit &&
            this.currentHit.normal?.y === 1 && isNight(this.time.days) && this.sleep.startOnGround();

        if (chestInteraction || shapeInteraction || groundSleep) {
            // Ekwipunek ze skrzynią już się otwiera / stół i furtka obsłużone.
        }
        else if (fireInteraction || torchInteraction || tapInteraction) {
            this.currentHit = this.raycast.castFromCamera(this.camera);
        }
        else if (placing && stripping) {

            this.stripTarget(this.currentHit);

            this.currentHit =
                this.raycast.castFromCamera(this.camera);

        }

        else if (placing && tilling) {

            this.tillTarget(this.currentHit);

            this.currentHit =
                this.raycast.castFromCamera(this.camera);

        }

        else if (placing && harvesting) {

            this.harvestTarget(this.currentHit);

            this.currentHit =
                this.raycast.castFromCamera(this.camera);

        }

        else if (placing && placePressed && !breakHeld && this.touchMode && this.treeShaking?.interact(this.currentHit)) {
            // Dotknięcie żywego pnia. Zbiór, nacięcia w pniu i pozostałe
            // działania związane z użyciem mają pierwszeństwo.
        }

        else if (placing && placePressed) {

            // Puste miejsce na pasku - nie ma czego postawić. Owoc albo
            // nasiono sadzi się tylko na rozgrzebanej ziemi (useSeed),
            // inny przedmiot - nic.

            const type = this.selectedBlock;

            // Owoc pnącza (1.30.0): sadzi się przy podporze, nie na polu.
            const vineSpecies = type ? vineOfItem(type) : null;

            // Łuczywo (1.35.0) stawia się jak pochodnię - pali się krótko.
            const block = type === LUCZYWO ? 'torch' : type && !vineSpecies ? getPlacedBlock(type) : null;

            if (vineSpecies) {
                this.plantVine(vineSpecies, type);
            }

            // Kompost w misce: PPM wysypuje kompost i oddaje miskę.

            if (type === COMPOST_BOWL) {
                this.emptyBowl();
            }

            if (block && isItemType(type) && type !== LUCZYWO && !this.canPlantAt(this.currentHit, block)) {

                // Nie na polu: jedzenie się zjada, nasiono podpowiada.

                if (getFood(type) && this.wellbeing.active) {
                    this.eat();
                }
                else {
                    this.onNotice?.('Najpierw rozgrzeb ziemię łopatą');
                }

            }
            else if (block) {

                const river = getRiverPlant(getBlockId(block));
                const surfacePlant = river && river.kind !== 'milfoil' &&
                    (river.waterlogged || river.kind === 'cattail');
                const placeHit = surfacePlant
                    ? this.raycast.castFromCamera(this.camera, true)
                    : this.currentHit;
                const target = this.placer.targetOf(placeHit, block);

                // Stół stolarski i drzwi - dwa bloki naraz (CarpenterTables).
                const item = shapeItem(block);
                const table = item?.kind === 'table' ? item : null;
                const door = item?.kind === 'door' ? item : null;
                // Stelaż łóżka i posłanie - też dwa bloki (Beds).
                const bed = item?.kind === 'bed' ? item : null;
                const mat = beddingOf(block);

                const placed = table
                    ? (target ? this.carpenterTables.place(target, table.wood, this.player.yaw, this.player) : false)
                    : block === SEWING_TABLE
                    ? (target ? this.sewingTables.place(target, this.player.yaw, this.player) : false)
                    : door
                    ? (target ? this.carpenterTables.placeDoor(target, door.wood, this.player.yaw, this.player) : false)
                    : bed
                    ? (target ? this.beds.placeBed(target, bed.wood, this.player.yaw, this.player) : false)
                    : mat
                    ? (target ? this.beds.placeMat(target, mat, this.player.yaw, this.player) : false)
                    : this.placer.placeBlock(
                        placeHit,
                        block
                    );

                if (placed) {

                    this.playBlockSound('place', block, target);

                    // Nowa skrzynia - pusta zawartość (i model).
                    if (isChestType(placed)) {
                        this.chests.ensure(target);
                    }

                    // Pochodnia (1.35.0): paliwa tyle, ile miał stos; łuczywo - mało.
                    // Kozioł (1.38.0): podpowiedź, czy pień leży już na kozłach.
                    if (block === 'sawhorse' && target) this.sawhorses?.placed(target);

                    const torch = typeof placed === 'string' ? getBlockDefinition(placed)?.torch : null;
                    if (torch && target) this.torchBurn?.placedItem(target, this.inventory.selectedItem, torch.colorKey);

                    this.achieve('blockPlaced', { type: block, placed, y: target?.y });

                    // Owoc postawiony jako sadzonka - posadzony.

                    if (block !== type && type !== LUCZYWO) {
                        this.achieve('planted', { type: block, item: type });
                    }

                }

                // W przygodzie postawiony blok (posadzony owoc) znika ze stosu.

                if (placed && this.mode === 'adventure') {
                    this.inventory.take(this.inventory.selected, 1);
                }

                this.currentHit =
                    this.raycast.castFromCamera(this.camera);

            }

        }


        // Środkowy przycisk: weź blok, na który patrzysz.

        if (
            input.consumeMousePress(1) &&
            this.currentHit &&
            this.currentHit.hit
        ) {
            this.pickBlock(getBlockDefinition(this.currentHit.block.type)?.pick ?? this.currentHit.block.type);
        }

        return { breakPressed, breakHeld };

    }


    // KOPANIE. Zwraca true, gdy w tej klatce zniknął blok.
    //
    // Kreatywny: kliknięcie niszczy blok od razu, trzymany LPM - kolejne
    // bloki co CREATIVE_REPEAT_SECONDS.
    // Przygoda: trzeba trzymać LPM na bloku przez czas kopania
    // (getBreakTime; pasujące narzędzie - siekiera, kilof, łopata -
    // szybciej). Blok pęka (BlockCracks), co MINING_HIT_SECONDS ręka
    // uderza: stuk i odłamki. Zmiana celu albo puszczenie LPM - od nowa.
    // Rośliny znikają od razu.

    updateMining(dt, pressed, held) {

        const hit = this.currentHit?.hit ? this.currentHit : null;


        if (this.mode !== 'adventure') {

            this.stopMining();

            if (pressed) {

                this.breakRepeat = CREATIVE_REPEAT_SECONDS;

                return this.breakTarget(hit);

            }

            if (held && hit) {

                this.breakRepeat -= dt;

                if (this.breakRepeat <= 0) {

                    this.breakRepeat = CREATIVE_REPEAT_SECONDS;

                    this.swingArm(Math.max(CREATIVE_REPEAT_SECONDS, 0.2));

                    return this.breakTarget(hit);

                }

            }

            return false;

        }


        this.miningDelay = Math.max(0, this.miningDelay - dt);

        // Siekiera na pniu żywego drzewa (1.36.0, Felling.js): ciosy
        // i karb zamiast kopania bloku.

        if (hit && this.felling?.chop(hit, pressed, held)) {

            this.stopMining();

            return false;

        }

        if ((pressed || held) && this.treeShaking?.interact(hit)) {
            this.stopMining();
            return false;
        }

        // Bez siekiery (1.37.0): żywego drzewa i zdrowego leżącego pnia
        // się nie ruszy - pierwsze drewno bierze się z powalonego pnia.

        const needsAxe = hit && (pressed || held) ? this.felling?.needsAxe(hit) : null;

        if (needsAxe) {

            if (pressed) this.onNotice?.(needsAxe);

            this.stopMining();

            return false;

        }

        if (!(pressed || held) || !hit) {

            // Puszczony LPM tuż przed rozbiciem (osiągnięcie).

            if (this.mining && !held && this.mining.progress >= 0.5) {
                this.achieve('miningAbandoned', { type: this.mining.type, progress: this.mining.progress });
            }

            this.stopMining();

            return false;

        }


        // Przerwa po rozbitym bloku (albo po napisie "Ekwipunek pełny" -
        // żeby trzymany LPM nie powtarzał go w każdej klatce).

        if (this.miningDelay > 0) {

            this.cracks.update(null, 0);

            return false;

        }


        const { x, y, z, type } = hit.block;

        let mining = this.mining;

        if (!mining || mining.x !== x || mining.y !== y || mining.z !== z || mining.type !== type) {

            // Pełny ekwipunek - nie ma sensu kopać (blok i tak by został).

            // (Trawa i kwiaty bez noża nic nie dają - nie ma na co czekać.)

            const drop = needsKnife(type) && getTool(this.selectedBlock) !== 'knife' ? null : getDropType(type);

            if (drop && !this.inventory.canAdd(drop)) {

                this.onNotice?.('Ekwipunek pełny');

                this.stopMining();

                this.miningDelay = 1;

                return false;

            }

            mining = this.mining = { x, y, z, type, progress: 0, hit: 0 };

        }


        // Zmęczony kopie wolniej, w świetnej formie szybciej.

        // (Leżący pień bez kozłów - 1.38.0 - tnie się trzy razy wolniej.)

        // Narzędzie z metalu meteorytowego kopie swoje bloki jeszcze szybciej (1.51.0).
        const metal = isMetalTool(this.selectedBlock) && getBreakTime(type, getTool(this.selectedBlock)) < getBreakTime(type) ? METAL_DIG_SPEED : 1;
        const time = getBreakTime(type, getTool(this.selectedBlock)) * (this.sawhorses?.slow(hit.block) ?? 1) / this.wellbeing.effects.work / metal;

        mining.progress = time <= 0 ? 1 : mining.progress + dt / time;


        // Uderzenie: machnięcie, stuk (dźwięk kroku po tym bloku), odłamki.

        mining.hit -= dt;

        if (mining.hit <= 0 && mining.progress < 1) {

            mining.hit = MINING_HIT_SECONDS;

            if (!pressed) {
                this.swingArm(MINING_HIT_SECONDS);
            }

            this.playBlockSound('step', type, hit.block, 0.7);

            this.debris.chips(type, x, y, z, hit.normal);

        }


        if (mining.progress >= 1) {

            const broken = this.breakTarget(hit);

            this.stopMining();

            // Pełny ekwipunek - blok zostaje; nie próbujemy co klatkę.

            this.miningDelay = broken ? MINING_DELAY_SECONDS : 1;

            return broken;

        }

        this.cracks.update(mining, mining.progress);

        return false;

    }


    // Energia: zużycie przy wysiłku, burczenie w brzuchu, jedzenie (F).

    // Kłujące rośliny (pole "kluje" w roslina.json - mikołajek): gracz, który
    // wchodzi w roślinę z pąkami albo kwiatami, dostaje lekkie ukłucie -
    // chwilę idzie wolniej (Wellbeing.prick). Liczy się widoczny etap
    // (poza porą roku mikołajek to same liście i nie kłuje).

    updatePrick() {

        const player = this.player, world = this.world;

        if (Math.hypot(player.vel.x, player.vel.z) < 0.5 || this.wellbeing.prickWait > 0) {
            return;
        }

        const half = player.width / 2;
        const y = Math.floor(player.pos.y + 0.05);

        for (const dx of [-half, half]) {

            for (const dz of [-half, half]) {

                const x = Math.floor(player.pos.x + dx), z = Math.floor(player.pos.z + dz);
                const id = world.shownBlockId ? world.shownBlockId(x, y, z) : world.getBlockId(x, y, z);

                if (pricklyStage(id) < 1 || !this.wellbeing.prick()) {
                    continue;
                }

                this.sounds?.play('hurt', { volume: 0.45, pitch: 1.25 });
                this.onNotice?.(`Au! ${getBlockDefinition(getBlockTypeById(id))?.label?.split(' (')[0] ?? 'Roślina'} kłuje`);
                this.onWellbeing?.({ type: 'prick' });
                this.achieve('pricked', { type: getBlockTypeById(id) });

                return;

            }

        }

    }


    updateWellbeing(dt, input) {

        const player = this.player, wellbeing = this.wellbeing;
        const jumps = player.jumpCount - this.seenJumps;
        this.seenJumps = player.jumpCount;
        this.eatDelay = Math.max(0, this.eatDelay - dt);

        if (input.consumeKeyPress('KeyF')) {
            this.eat();
        }

        this.updateEating(dt, input.isMouseDown(0));

        // W bryle lodu (Freeze.js) ciało czeka - nic nie ubywa ani nie przybywa.

        if (!wellbeing.active || player.flying || this.freeze?.active) {
            return;
        }

        // Twarde lądowanie tłucze nogę (nie w wodzie i nie po locie
        // z kosmosu - tam rządzi Skyfall).

        const skyfall = player.skyfall || this.wasSkyfall;
        this.wasSkyfall = player.skyfall;

        if (player.landed > 0 && !skyfall && player.submerged < 0.3 && wellbeing.fall(player.landed) > 0) {
            this.sounds?.play('hurt');
            this.onNotice?.('Stłukłeś nogę - przez jakiś czas utykasz');
            this.onWellbeing?.({ type: 'hurt' });
            this.achieve('hurt', { speed: player.landed });
        }

        this.updatePrick();

        const events = wellbeing.update(dt, {
            moving: Math.hypot(player.vel.x, player.vel.z) > 0.5,
            sprinting: player.sprinting,
            swimming: player.swimming,
            mining: Boolean(this.mining),
            jumps,
            // Głowa pod wodą: zanurzone ponad 93% wysokości ciała.
            underwater: player.submerged >= 0.93 && !this.blackout?.active,
            sleeping: Boolean(this.sleep?.lying),
            // Zimno (1.26.0): odczuwalna temperatura (Warmth.js).
            // (Śpiący w łóżku albo na posłaniu jest przykryty - cieplej.)
            felt: this.warmth ? this.warmth.felt + (this.sleep?.lying ? SLEEP_WARMTH[this.sleep.spot?.place] ?? 0 : 0) : undefined
        }, this.time.days);

        for (const event of events) {

            if (event.type === 'drown') {
                this.blackout.start();
            }
            else if (event.type === 'freeze') {
                this.freeze?.start();
            }
            else if (event.type === 'cold') {
                // Zimno (1.26.0): coraz zimniej - ostrzeżenie; cieplej - ulga.
                const colder = COLD_ORDER_UP.indexOf(event.to) > COLD_ORDER_UP.indexOf(event.from);
                if (colder) {
                    this.onNotice?.(COLD_STATES[event.to].text);
                    this.sounds?.play('shiver');
                }
                else if (event.to === 'warm') this.onNotice?.('Rozgrzałeś się');
                else this.onNotice?.('Robi ci się cieplej');
                if (!colder && event.from === 'cold' && (this.warmth?.heat ?? 0) >= 10) this.achieve('warmedUp', {});
                this.onWellbeing?.(event);
            }
            else if (event.type === 'rest') {
                // Wyspanie zmieniło stan (pobudkę opisuje Sleep.wake).
                if (event.to === 'sleepy') this.onNotice?.('Robisz się senny');
                else if (event.to === 'worn') this.onNotice?.('Jesteś niewyspany - prześpij się');
                this.onWellbeing?.(event);
            }
            else if (event.type === 'healed') {
                this.onNotice?.('Noga już nie boli');
                this.onWellbeing?.(event);
            }
            else if (event.type === 'effectEnded') {
                this.onNotice?.(`Napar przestał działać (${EFFECTS[event.effect]?.label ?? event.effect})`);
            }
            else if (event.type === 'rumble') {
                this.sounds?.play('stomach');
                this.onNotice?.('Burczy ci w brzuchu');
                this.onWellbeing?.(event);
            }
            else if (event.type === 'state' && event.to !== 'hungry') {
                this.onNotice?.(`Samopoczucie: ${STATES[event.to].label.toLowerCase()}`);
            }
            else if (event.type === 'day' && event.change !== 0) {
                this.onWellbeing?.(event);
                this.onMessage?.(event.change > 0
                    ? 'Nowy dzień. Jadłeś regularnie - kondycja rośnie.'
                    : 'Nowy dzień. Jadłeś za mało - kondycja spada.');
            }

        }

    }


    // JEDZENIE (klawisz F, PPM z jedzeniem poza polem, przycisk w oknie
    // statusu). Od 0.100.0 trwa chwilę: eat() zaczyna jeść to, co gracz
    // trzyma, a po EAT_SECONDS sztuka jest zjedzona (finishEating).
    // W tym czasie ręka podnosi jedzenie do ust (FirstPersonHand,
    // PlayerAnimator), słychać kęsy. Przerywa je zmiana miejsca na pasku,
    // kopanie, sen i utrata przytomności - wtedy nic nie ubywa.
    // Zwraca true, gdy gracz zaczął jeść.

    eat() {

        const inventory = this.inventory;
        const item = inventory.selectedItem;

        if (this.eating || this.eatDelay > 0 || !item || !getFood(item.type)) {
            return false;
        }

        const food = getFood(item.type);

        // To, co zostaje po wypiciu (kubek), musi się gdzieś zmieścić:
        // w zwolnionym miejscu w ręce albo obok.

        if (food.returns && item.count > 1 && !inventory.canAdd(food.returns)) {
            this.onNotice?.(`Brak miejsca w ekwipunku na: ${getItemLabel(food.returns)}`);
            return false;
        }

        const check = this.wellbeing.canEat(item.type);

        if (!check.ok) {
            this.onNotice?.(check.reason);
            return false;
        }

        this.eating = {
            type: item.type,
            slot: inventory.selected,
            time: 0,
            seconds: EAT_SECONDS[food.kind] ?? EAT_SECONDS.snack,
            bite: 0
        };

        return true;

    }


    // Co klatkę: postęp jedzenia. interrupted - gracz właśnie kopie.

    updateEating(dt, interrupted = false) {

        const eating = this.eating;

        if (!eating) {
            return;
        }

        const item = this.inventory.selectedItem;

        if (
            interrupted ||
            this.inventory.selected !== eating.slot ||
            item?.type !== eating.type ||
            this.sleep?.active ||
            this.blackout?.active
        ) {
            this.eating = null;
            return;
        }

        eating.time += dt;
        eating.bite -= dt;

        // Kęsy (ostatni dźwięk daje finishEating).

        if (eating.bite <= 0 && eating.time < eating.seconds - 0.2) {
            eating.bite = EAT_BITE_SECONDS;
            this.sounds?.play('eat', { volume: 0.5, pitch: 0.9 + Math.random() * 0.25 });
        }

        if (eating.time >= eating.seconds) {
            this.eating = null;
            this.finishEating();
        }

    }


    // Koniec jedzenia: jedna sztuka znika, energia i żołądek rosną.
    // Zwraca true, gdy coś zostało zjedzone.

    finishEating() {

        const inventory = this.inventory;
        const item = inventory.selectedItem;

        if (!item || !getFood(item.type)) {
            return false;
        }

        // To, co zostaje po wypiciu (kubek), musi się gdzieś zmieścić:
        // w zwolnionym miejscu w ręce albo obok.

        const food = getFood(item.type);

        if (food.returns && item.count > 1 && !inventory.canAdd(food.returns)) {
            this.onNotice?.(`Brak miejsca w ekwipunku na: ${getItemLabel(food.returns)}`);
            return false;
        }

        const result = this.wellbeing.eat(item.type, this.time.days);

        if (!result.ok) {
            this.onNotice?.(result.reason);
            return false;
        }

        const type = item.type;

        inventory.take(inventory.selected, 1);

        if (food.returns) {
            inventory.add(food.returns);
        }

        this.eatDelay = 0.25;

        this.sounds?.play('eat');

        this.achieve('ate', { type, meal: result.meal, mealsToday: result.mealsToday, kind: food.kind, effects: result.effects });

        if (result.meal) {
            this.onNotice?.('Posiłek zaliczony');
            this.onWellbeing?.({ type: 'meal' });
        }

        // Napar albo owoc z charakterem: co daje (items/effects.js).

        for (const effect of result.effects) {
            this.onNotice?.(`${EFFECTS[effect].text} (${EFFECTS[effect].label})`);
            this.onWellbeing?.({ type: 'effect', effect });
        }

        return true;

    }


    stopMining() {

        this.mining = null;

        this.cracks.update(null, 0);

    }


    // Zniszczenie wskazanego bloku. W przygodzie blok (albo to, co
    // z niego zostaje - np. trawa daje ziemię) trafia do ekwipunku;
    // gdy nie mieści się cała paczka łupów (także owoce), blok zostaje.
    // Roślina i dekoracje, które tracą oparcie, też trafiają do ekwipunku.

    breakTarget(hit) {

        if (!hit || !hit.hit) {
            return false;
        }

        if (this.mode === 'adventure') {
            if (getBlockDefinition(hit.block.type)?.looseRock) return collectLooseStone(this, hit.block);
            if (this.net?.isClient) {
                // Zbierz też otoczak na kopanej podporze u gospodarza, zanim
                // zwykłe kopanie mogłoby przyznać go dwóm graczom jednocześnie.
                const { x, y, z } = hit.block;
                const above = this.world.getBlock(x, y + 1, z);
                if (getBlockDefinition(above)?.looseRock) return collectLooseStone(this, { x, y: y + 1, z, type: above });
            }
        }

        // Gość rezerwuje skrzynię także przy rozbijaniu: inny gracz mógł
        // właśnie ją otworzyć lub włożyć przedmiot przed dostarczeniem kliknięcia.
        if (this.net?.isClient && isChestType(hit.block.type) && !this.net.miningChest) {
            return this.net.breakChest(hit);
        }

        // Skrzynia z czymś w środku - najpierw trzeba ją opróżnić.

        if (this.chests && !this.chests.canBreak(hit.block)) {
            this.onNotice?.('Najpierw opróżnij skrzynię');
            return false;
        }

        // Stół z deskami na blacie - najpierw zabierz deski.
        if (this.carpenterTables && !this.carpenterTables.canBreak(hit.block)) {
            this.onNotice?.('Najpierw zabierz deski ze stołu');
            return false;
        }

        // Stół krawiecki z czymś na blacie - najpierw zabierz materiał.
        if (this.sewingTables && !this.sewingTables.canBreak(hit.block)) {
            this.onNotice?.('Najpierw zabierz materiał ze stołu');
            return false;
        }

        const brokenShape = shapeInfo(this.world.getBlockId(hit.block.x, hit.block.y, hit.block.z));

        if (this.mode !== 'adventure') {

            const broken = this.breaker.breakBlock(hit);

            if (broken) {

                this.carpenterTables?.broken(hit.block, brokenShape);

                this.sewingTables?.broken(hit.block, brokenShape);

                this.beds?.broken(hit.block, brokenShape);

                this.playBlockSound('break', hit.block.type, hit.block);

                this.debris.burst(hit.block.type, hit.block.x, hit.block.y, hit.block.z);

                this.achieve('blockBroken', { type: hit.block.type, mode: this.mode, tool: getTool(this.selectedBlock) });

            }

            return broken;

        }


        const { x, y, z, type } = hit.block;

        const tool = getTool(this.selectedBlock);

        const drops = this.breakDrops(type, hit.block, tool);
        // Zużycie siekiery za ten blok (1.39.0) - liczone, póki blok stoi.
        const toolWear = this.toolWear?.forBlock(type, hit.block, tool) ?? 0;

        // Te same sąsiednie bloki, które usuwa World.setBlock:
        // roślina nad podłożem i dekoracje przylegające do podpory.
        // Mapa po pozycji pilnuje, żeby żaden blok nie dał łupu dwa razy.
        const supported = new Map();

        const rememberSupported = (sx, sy, sz) => {
            const key = `${sx},${sy},${sz}`;

            if (!supported.has(key)) {
                supported.set(key, {
                    x: sx, y: sy, z: sz,
                    type: this.world.getBlock(sx, sy, sz),
                    drops: this.breakDrops(this.world.getBlock(sx, sy, sz), {x:sx,y:sy,z:sz}, tool)
                });
            }
        };

        const aboveId = this.world.getBlockId(x, y + 1, z);
        const currentId = this.world.getBlockId(x, y, z);
        const replacementId = isWaterloggedPlantId(currentId) ? getLiquidKindId(currentId) : 0;
        if (isPlantId(aboveId) && !canPlantStay(aboveId, replacementId, this.world.getBlockId(x, y + 2, z))) {
            rememberSupported(x, y + 1, z);
        }

        for (let attach = 1; attach < ATTACH_OFFSETS.length; attach++) {
            const [dx, dy, dz] = ATTACH_OFFSETS[attach];
            const sx = x - dx, sy = y - dy, sz = z - dz;

            if (getAttach(this.world.getBlockId(sx, sy, sz)) === attach) {
                rememberSupported(sx, sy, sz);
            }
        }

        // Losujemy raz, przed usunięciem bloku. Osobne canAdd dla każdego
        // łupu nie wystarczyłyby: dwa rodzaje mogłyby liczyć to samo miejsce.
        const supportedDrops = [...supported.values()].flatMap((block) => block.drops);

        if (!this.inventory.canAddAll([...drops, ...supportedDrops])) {

            this.onNotice?.('Ekwipunek pełny');

            return false;

        }


        if (!this.breaker.breakBlock(hit)) {
            return false;
        }

        this.carpenterTables?.broken(hit.block, brokenShape);

        this.sewingTables?.broken(hit.block, brokenShape);

        this.beds?.broken(hit.block, brokenShape);

        for (const block of supported.values()) {
            if (this.world.getBlock(block.x, block.y, block.z) !== block.type) {
                drops.push(...block.drops);
            }
        }

        // (Stos z jego stanem: mokre polana z rozebranego ogniska zostają mokre.)
        for (const drop of drops) {
            this.inventory.addItem(drop);
        }

        this.playBlockSound('break', type, hit.block);

        this.debris.burst(type, x, y, z);

        this.achieve('blockBroken', { type, mode: this.mode, tool });

        // Wykopany pień zużywa siekierę (1.39.0, ToolWear.js).

        if (toolWear > 0) this.toolWear.apply(toolWear);

        // Ścięta gołą ręką trawa albo kwiat: nic nie zostało - podpowiedź
        // (nie częściej niż co pół minuty).

        if (needsKnife(type) && tool !== 'knife' && performance.now() - (this.knifeHintAt ?? -Infinity) > 30000) {
            this.knifeHintAt = performance.now();
            this.onNotice?.('Trawę i kwiaty ścina się nożem - gołą ręką nic z nich nie zostaje');
        }

        return true;

    }


    // Cała paczka ze zniszczonego bloku, bez zmieniania ekwipunku.
    // Ten sam wynik służy do sprawdzenia miejsca i przyznania łupów.
    // tool - narzędzie w ręce: trawa, kwiaty i zioła (pole cut) zostają
    // tylko po ścięciu nożem; tak samo plon rośliny zbieranej nożem.

    // Nawóz w ręce (kompost albo kompost w misce - blocks/fertilizers.js):
    //   rozgrzebana ziemia (albo roślina, która na niej rośnie) - pole
    //     z nawozem: rośliny rosną na nim szybciej,
    //   ziemia albo trawa - czarnoziem,
    // Zwraca true, gdy kliknięcie dotyczyło nawozu.

    fertilize(hit) {

        const tool = fertilizerOf(this.selectedBlock);

        if (!tool) {
            return false;
        }

        let target = hit?.hit ? hit.block : null;

        // Roślina na polu: nawóz trafia pod nią.

        if (target && isPlantId(this.world.getBlockId(target.x, target.y, target.z)) &&
            isFieldBlock(this.world.getBlock(target.x, target.y - 1, target.z))) {
            target = { x: target.x, y: target.y - 1, z: target.z, type: this.world.getBlock(target.x, target.y - 1, target.z) };
        }

        const type = target?.type;

        const into = canFertilize(type) ? FERTILIZERS[tool.fertilizer].field : COMPOSTABLE.includes(type) ? 'humus' : null;

        if (!into) {

            if (type === 'humus' || isFieldBlock(type)) {
                this.onNotice?.('Ta ziemia jest już użyźniona');
                return true;
            }

            // (Miska opróżnia się zwykłym PPM - niżej, gdy kliknięcie
            // nie trafiło w skrzynię, ognisko ani nic innego.)
            return false;

        }

        if (!this.world.setBlock(target.x, target.y, target.z, into)) {
            return false;
        }

        if (this.mode === 'adventure') {
            this.inventory.take(this.inventory.selected, 1);
            if (tool.returns) this.giveOrDrop(tool.returns, 1);
        }

        this.playBlockSound('place', into, target);
        this.swingArm();
        this.achieve('composted', { from: type, into });

        return true;

    }


    // Kompost w misce (zepsuta potrawa): PPM wysypuje kompost i oddaje
    // miskę - jedna miska na kliknięcie. Zwraca true, gdy się udało.

    emptyBowl() {

        const item = this.inventory.selectedItem;

        if (this.mode !== 'adventure' || item?.type !== COMPOST_BOWL) {
            return false;
        }

        this.inventory.take(this.inventory.selected, 1);
        this.giveOrDrop(COMPOST, 1);
        this.giveOrDrop(fertilizerOf(COMPOST_BOWL).returns, 1);

        this.sounds?.play('harvest', { volume: 0.4, pitch: 0.8 });
        this.swingArm();

        return true;

    }


    // Do ekwipunku, a gdy nie ma miejsca - na ziemię przed gracza.

    giveOrDrop(type, count) {

        const left = this.inventory.add(type, count);

        if (left > 0) {
            this.drops?.throwFromPlayer(type, left);
        }

    }


    // Pusty gliniany garnek w ręce i woda pod celownikiem: garnek z wodą
    // (items/cooking.js). Zwraca true, gdy nabrano wody.

    fillPot() {

        const hit = this.raycast.castFromCamera(this.camera, true);

        if (!hit?.hit || !isLiquidId(getBlockId(hit.block.type))) {
            return false;
        }

        const inventory = this.inventory;
        const item = inventory.get(inventory.selected);

        if (item?.type !== POT) {
            return false;
        }

        const { x, y, z } = hit.block;
        if (hasSolidIce(this.world, x, y, z)) {
            this.onNotice?.('Tu jest lód. Poszukaj otwartej wody.');
            return true;
        }

        if (item.count === 1) {
            inventory.set(inventory.selected, { type: POT_WATER, count: 1 });
        }
        else if (inventory.canAdd(POT_WATER)) {
            inventory.take(inventory.selected, 1);
            inventory.add(POT_WATER);
        }
        else {
            this.onNotice?.('Ekwipunek pełny');
            return true;
        }

        this.sounds?.play('pot_serve');
        this.swingArm();
        this.onNotice?.('Garnek z wodą - postaw go na ognisku (PPM)');
        this.achieve('potFilled', {});

        return true;

    }


    breakDrops(type, position = null, tool = null) {

        if (type === 'campfire') return this.campfires.drops(position);
        if (type === 'woodpile') return this.woodpiles.drops(position);
        if (type === BLOOMERY || type === BLOOMERY_LIT) return this.bloomeries.drops(position);
        // Pochodnia (1.35.0): z resztą paliwa albo ogarek.
        if (this.torchBurn && getBlockDefinition(type)?.torch) return this.torchBurn.drops(type, position);
        // Pień na kozłach (1.38.0, Sawhorses.js): kucając, łupiesz go na opał.
        const split = this.sawhorses?.drops(type, position, tool);
        if (split) return split;

        const drops = [];
        const drop = getDropType(type);

        if (drop && !(needsKnife(type) && tool !== 'knife')) {
            drops.push({ type: drop, count: getDropCount(type) });
        }

        const harvest = getHarvest(type);

        if (harvest && (!harvest.tool || harvest.tool === tool)) {

            const [min, max] = harvest.count;
            const count = min + Math.floor(Math.random() * (max - min + 1));

            drops.push({ type: harvest.item, count });

        }

        for (const [item, chance] of getLoot(type)) {

            if (Math.random() < chance) {
                drops.push({ type: item, count: 1 });
            }

        }

        return drops;

    }


    // Okorowanie siekierą (PPM na pniu): pień zamienia się w okorowany,
    // z brzozy zostaje jeszcze kora (do ekwipunku - w obu trybach).

    // PPM łopatą: ziemia albo trawa -> rozgrzebana ziemia. Nad blokiem
    // musi być wolno (trawa i kwiaty na nim znikają).

    tillTarget(hit) {

        if (!hit || !hit.hit) {
            return false;
        }

        const { x, y, z, type } = hit.block;

        const into = getTill(type);

        if (!into) {
            return false;
        }

        const aboveId = this.world.getBlockId(x, y + 1, z);

        if (aboveId !== 0 && (!isReplaceableId(aboveId) || isLiquidId(aboveId))) {
            return false;
        }

        if (!this.world.setBlock(x, y, z, into)) {
            return false;
        }

        if (aboveId !== 0) {
            this.world.setBlock(x, y + 1, z, null);
        }

        this.playBlockSound('break', into, hit.block);

        this.achieve('tilled', { type, into });

        return true;

    }


    // Czy owoc albo nasiono da się tu posadzić: sadzonka stanie na
    // rozgrzebanej ziemi (kliknięta z góry albo roślina na niej).

    canPlantAt(hit, block) {

        const target = this.placer.targetOf(hit, block);

        if (!target) {
            return false;
        }

        const below = this.world.getBlock(target.x, target.y - 1, target.z);

        if (below === FIELD_BLOCK || isFieldBlock(below)) {
            return true;
        }

        // Siewka namorzynu (1.10.0): także prosto w dno płytkiej wody.
        const wades = getBlockDefinition(block)?.wades;
        const here = this.world.getBlockId(target.x, target.y, target.z);

        return Boolean(wades) && isWaterSourceId(here) && !isWaterloggedPlantId(here) &&
            canPlantStay(getBlockId(wades), this.world.getBlockId(target.x, target.y - 1, target.z),
                this.world.getBlockId(target.x, target.y + 1, target.z));

    }


    stripTarget(hit) {

        if (!hit || !hit.hit) {
            return false;
        }

        const { x, y, z, type } = hit.block;

        const strip = getStrip(type);

        if (!strip) {
            return false;
        }

        if (strip.item && !this.inventory.canAdd(strip.item)) {

            this.onNotice?.('Ekwipunek pełny');

            return false;

        }

        if (!this.world.setBlock(x, y, z, strip.into)) {
            return false;
        }

        if (strip.item) {
            this.inventory.add(strip.item);
        }

        this.playBlockSound('break', strip.into, hit.block);

        this.achieve('stripped', { type, into: strip.into, item: strip.item });

        return true;

    }


    // Owoce z rośliny (zbiór albo zniszczony krzak) do ekwipunku.
    // Zwraca, ile sztuk się zmieściło.

    addHarvest(type) {

        const harvest = getHarvest(type);

        if (!harvest) {
            return 0;
        }

        const [min, max] = harvest.count;

        const count = min + Math.floor(Math.random() * (max - min + 1));

        return count - this.inventory.add(harvest.item, count);

    }


    // Zbiór (PPM na krzaku z owocami): owoce trafiają do ekwipunku
    // (w obu trybach), krzak wraca do etapu bez owoców i owocuje od
    // nowa (PlantGrowth.js). Pełny ekwipunek - nic się nie dzieje.

    // Sadzenie pnącza owocem (1.30.0, game/VineGrowth.js): przy murze,
    // w kratkę albo tyczkę na ziemi. Gdzie indziej jedzenie się zjada,
    // a chmiel podpowiada, gdzie go posadzić.

    plantVine(species, item) {

        const spot = vinePlanting(this.world, this.currentHit, species);

        if (!spot) {
            if (getFood(item) && this.wellbeing.active) this.eat();
            else this.onNotice?.(VINES[species].annual
                ? `${VINES[species].label} sieje się w ${species === 'bean' ? 'tyczkę, kratkę albo wigwam' : 'siatkę, chrust albo kratkę'} na ziemi - albo prosto na polu`
                : 'Pnącze sadzi się przy murze, w kratkę albo tyczkę - na ziemi');
            return false;
        }

        if (!this.world.setBlock(spot.x, spot.y, spot.z, spot.type)) return false;

        this.playBlockSound('place', spot.type, spot);
        this.achieve('planted', { type: spot.type, item, vine: species });

        if (this.mode === 'adventure') this.inventory.take(this.inventory.selected, 1);

        this.currentHit = this.raycast.castFromCamera(this.camera);

        return true;

    }


    harvestTarget(hit) {

        if (!hit || !hit.hit) {
            return false;
        }

        const { x, y, z, type } = hit.block;

        const harvest = getHarvest(type);

        if (!harvest) {
            return false;
        }

        // Kwiaty i zioła ścina się nożem: bierzesz kwiat, łodyga zostaje
        // i kwitnie od nowa.

        if (harvest.tool && getTool(this.selectedBlock) !== harvest.tool) {

            this.onNotice?.('Kwiaty i zioła ścina się nożem');
            this.plantAnimations?.reject(x, y, z);

            return false;

        }

        const bonus = this.orchard?.level(x, y, z) ?? 0;

        if (!this.inventory.canAdd(harvest.item, harvest.count[1] + bonus)) {

            this.onNotice?.('Ekwipunek pełny');
            this.plantAnimations?.reject(x, y, z);

            return false;

        }

        if (this.net?.isClient && getBlockDefinition(type)?.part === 'leaves') {
            this.net.gather({ k: 'fruit', x, y, z, type, room: this.inventory.room(harvest.item) }, result => {
                if (!result.ok || result.item !== harvest.item) return;
                const left = this.inventory.add(result.item, result.count);
                if (left) this.drops.throwFromPlayer(result.item, left);
                this.sounds?.play('harvest', { position: new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5) });
                this.achieve('harvested', { type, item: harvest.item });
            });
            return true;
        }

        if (!this.world.setBlock(x, y, z, harvest.becomes)) {
            return false;
        }

        const count = this.addHarvest(type);

        // Roślina, która dobrze przezimowała, daje więcej (game/Orchard.js).
        if (bonus > 0) this.inventory.add(harvest.item, bonus);

        this.orchard?.harvested(x, y, z);

        this.sounds?.play('harvest', {
            position: new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5)
        });

        this.achieve('harvested', { type, item: harvest.item });

        return count > 0;

    }


    // --------------------------------------------------------
    // WEŹ BLOK
    // --------------------------------------------------------

    // "Weź blok" (środkowy przycisk myszy):
    // - blok jest na pasku -> wybieramy jego miejsce,
    // - jest w reszcie ekwipunku -> zamienia się z wybranym miejscem paska,
    // - nie ma go: w trybie kreatywnym trafia do pierwszego pustego
    //   miejsca paska (albo zastępuje wybrany), w przygodzie - nic.

    pickBlock(type) {

        // Podwodna kolonia nie ma przedmiotu do wstawienia na pasek.
        const definition = getBlockDefinition(type);
        if (definition?.riverPlant?.waterlogged && definition.inventory === false) return;

        const inventory = this.inventory;


        const onHotbar = inventory.find(type, 0, HOTBAR_SIZE);

        if (onHotbar !== -1) {

            inventory.selected = onHotbar;

            return;

        }


        const inMain = inventory.find(type, HOTBAR_SIZE);

        if (inMain !== -1) {

            const selected = inventory.selected;

            const item = inventory.get(selected);

            inventory.set(selected, inventory.get(inMain));
            inventory.set(inMain, item);

            return;

        }


        if (!isCreative(this.mode)) {
            return;
        }


        const empty = inventory.slots.slice(0, HOTBAR_SIZE).indexOf(null);

        if (empty !== -1) {
            inventory.selected = empty;
        }

        inventory.set(inventory.selected, { type, count: 1 });

    }

}
