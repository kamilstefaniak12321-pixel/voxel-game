// ------------------------------------------------------------
// DREWUTNIA - STOSY POLAN W ŚWIECIE (1.34.0, docs/drewno.md)
//
// Stan: WoodpileState.js, obraz: rendering/WoodpileRenderer.js,
// schnięcie: WoodDrying.js.
//
//   kucnięcie + PPM polanem w ziemię - nowy stos (bez kucania polano
//                                      zakłada ognisko, jak dotąd),
//   PPM polanem w stos               - dokłada jedno polano
//                                      (z kucnięciem - ile się zmieści),
//   PPM pustą ręką                   - zdejmuje jedno polano z wierzchu
//                                      (z kucnięciem - wszystkie tego
//                                      gatunku z wierzchu),
//   PPM czymkolwiek innym            - opis: ile polan i jak mokre,
//   rozbicie stosu                   - oddaje wszystkie polana.
//
// MIELERZ (1.51.0, items/metal.js, docs/metal.md): stos co najmniej 8
// polan, okryty z góry i z trzech boków, podpalony starterem ognia
// (PPM trzymany 3 s) tli się 4 minuty i zostawia węgiel drzewny.
// Odkryty - pali się zwyczajnie i węgla jest mniej albo wcale.
// ------------------------------------------------------------

import { WOODPILE, WOODPILE_CAPACITY, newWoodpile, restoreWoodpile, addLogs, takeLogs, topRun, woodpileDrops, pileWet, pileRoom, woodpileBoxes } from './WoodpileState.js';
import { fuelName, fuelWood } from './CampfireState.js';
import { getBlockId, getBlockDefinition, getBlockTypeById, isLiquidId, isSolidId, isOpaqueId } from '../blocks/BlockRegistry.js';
import { KILN_MIN_LOGS, KILN_SECONDS, KILN_SIDES, KILN_RUINED, LIGHT_SECONDS, coalYield } from '../items/metal.js';
import { wetOf, isWet, wetWord } from '../items/moisture.js';
import { WoodpileRenderer } from '../rendering/WoodpileRenderer.js';

const keyOf = ({ x, y, z }) => `${x},${y},${z}`;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const STARTER = 'fire_starter';
// Jak daleko gracz słyszy i widzi napisy o mielerzu.
const KILN_NOTICE_RANGE = 24;

// Czy blok okrywa mielerz: pełny, nie z drewna i nie liście (ziemia,
// piasek, glina, kamień).
function covers(id) {
    // Pełna, nieprzezroczysta bryła (do 1.51.1 liczyło się też posłanie ze
    // słomy i liście krzaków).
    if (id === 0 || !isSolidId(id) || !isOpaqueId(id)) return false;
    const definition = getBlockDefinition(getBlockTypeById(id));
    return Boolean(definition) && definition.sound !== 'wood' && !definition.tree && !definition.model && !definition.flat && !definition.shrub;
}

// Czy przedmiot w ręce to blok, którym da się okryć mielerz.
export function coverBlock(type) {
    const id = type ? getBlockId(type) : 0;
    return Boolean(id) && covers(id);
}

// Okrycie stosu: { top, sides, ok } - blok nad stosem i ile boków zakrytych.
export function kilnCover(world, pile) {
    const top = covers(world.getBlockId(pile.x, pile.y + 1, pile.z));
    const sides = SIDES.filter(([dx, dz]) => covers(world.getBlockId(pile.x + dx, pile.y, pile.z + dz))).length;
    // Bok w niewczytanym kawałku świata: nie wiadomo, czy okrywa.
    const unknown = SIDES.some(([dx, dz]) => !world.getChunk(world.toChunkCoord(pile.x + dx), world.toChunkCoord(pile.z + dz)));
    return { top, sides, ok: top && sides >= KILN_SIDES, ...(unknown ? { unknown: true } : {}) };
}

// Dlaczego stosu nie da się zapalić jako mielerza (słowami) albo null.
export function kilnProblem(world, pile) {
    if (pile.kiln) return 'Mielerz już się tli';
    if (pile.coal > 0) return 'To już węgiel drzewny - zabierz go pustą ręką';
    if (pile.logs.length < KILN_MIN_LOGS) return `Na mielerz trzeba co najmniej ${KILN_MIN_LOGS} polan w stosie (jest ${pile.logs.length})`;
    const cover = kilnCover(world, pile);
    if (!cover.top) return 'Mielerz trzeba okryć: połóż blok ziemi na stosie i przy trzech bokach - czwarty zostaw, żeby podpalić';
    if (cover.sides < KILN_SIDES) return `Mielerz trzeba okryć z trzech boków (jest ${cover.sides}) - ziemią, piaskiem, gliną albo kamieniem`;
    return null;
}

export class Woodpiles {

    constructor(game, saved = []) {
        this.game = game;
        this.piles = new Map();
        this.version = 0;
        this.clock = 0;
        // Starter ognia trzymany na stosie: { key, time, noticeAt, failed }.
        this.hold = { key: null, time: 0, noticeAt: 0, failed: false };
        for (const value of Array.isArray(saved) ? saved : []) {
            const pile = restoreWoodpile(value);
            if (pile) this.piles.set(keyOf(pile), pile);
        }
        this.renderer = new WoodpileRenderer(game);
    }

    get(position) { return position ? this.piles.get(keyOf(position)) : null; }
    getState() { return [...this.piles.values()].map((pile) => structuredClone(pile)); }
    drops(position) { return woodpileDrops(this.get(position)); }
    // Zmiana z sieci (StateSync).
    changed() { this.version++; }
    notice(text) { this.game.onNotice?.(text); }

    // Opis stosu słowami.
    description(pile) {
        if (pile.coal > 0) return `Mielerz wypalony: ${pile.coal} kawałków węgla drzewnego - zabierz pustą ręką (kucając: wszystkie)`;
        if (pile.kiln) {
            const open = !kilnCover(this.game.world, pile).ok;
            return `Mielerz tli się: ${Math.min(99, Math.floor(pile.kiln.time / KILN_SECONDS * 100))}%, jeszcze ok. ${Math.max(1, Math.ceil((KILN_SECONDS - pile.kiln.time) / 60))} min` +
                (open ? ' - ODKRYTY, drewno spala się na popiół! Okryj go.' : ' - nie odkrywaj go');
        }
        if (pile.logs.length === 0) return 'Pusty stos drewna - dokładaj polana PPM';
        const woods = new Map();
        for (const log of pile.logs) woods.set(log.wood, (woods.get(log.wood) ?? 0) + 1);
        const list = [...woods].map(([wood, count]) => `${fuelName(wood)} ${count}`).join(', ');
        const wet = pileWet(pile), damp = pile.logs.filter((log) => isWet(log.wet ?? 0)).length;
        const state = damp === 0 ? 'suche' : damp === pile.logs.length ? `${wetWord(wet)} (${Math.round(wet * 100)}% wody) - schnie` : `mokrych ${damp} z ${pile.logs.length} - schnie`;
        return `Stos drewna ${pile.logs.length}/${WOODPILE_CAPACITY}: ${list} - ${state}`;
    }

    interact(hit, type, crouching = false) {
        const game = this.game, world = game.world, wood = fuelWood(type);
        if (!hit?.hit) return false;
        const inventory = game.inventory, held = inventory?.selectedItem;

        if (hit.block.type === WOODPILE) {
            let pile = this.get(hit.block);
            // Stos bez wpisu (stary albo zmieniony zapis) - pusty.
            if (!pile) { pile = newWoodpile(hit.block.x, hit.block.y, hit.block.z); this.piles.set(keyOf(pile), pile); }

            // Mielerz (1.51.0): tlącego się stosu się nie rusza; z wypalonego
            // bierze się węgiel.
            // (Blok okrycia w ręce staje jak zwykle - odkryty mielerz trzeba móc
            // zasypać, celując w sam stos. Do 1.51.1 klik tylko pokazywał opis.)
            if (pile.kiln) { if (coverBlock(type)) return false; this.notice(this.description(pile)); return true; }
            if (pile.coal > 0) {
                if (type) { if ((crouching || coverBlock(type)) && type !== STARTER && !wood) return false; this.notice(this.description(pile)); return true; }
                const want = Math.min(crouching ? pile.coal : 1, Math.max(0, inventory.room('charcoal')));
                if (want === 0) { this.notice('Ekwipunek pełny'); return true; }
                // U gościa węgiel wydaje gospodarz (1.51.2): dwóch graczy naraz
                // nie weźmie tej samej partii.
                if (game.net?.isClient) {
                    if (this.waiting) return true;
                    this.waiting = true;
                    game.net.station({ k: 'pile', x: pile.x, y: pile.y, z: pile.z, op: 'coal', n: want }, (result) => {
                        this.waiting = false;
                        const got = Math.max(0, Math.min(want, Math.floor(Number(result?.items?.[0]?.count)) || 0));
                        if (got === 0) { this.notice('Węgla już nie ma - ktoś go zabrał'); return; }
                        const left = inventory.addItem({ type: 'charcoal', count: got });
                        if (left > 0) game.drops?.spawn('charcoal', left, { x: game.player.pos.x, y: game.player.pos.y + 1, z: game.player.pos.z }, { x: 0, y: 1, z: 0 });
                        game.playBlockSound('break', 'charred_log', pile);
                        this.notice(`Węgiel drzewny zabrany: ${got}`);
                    });
                    return true;
                }
                const taken = this.takeCoal(pile, want);
                const left = inventory.addItem({ type: 'charcoal', count: taken });
                if (left > 0) { pile.coal = (pile.coal ?? 0) + left; this.version++; }
                game.playBlockSound('break', 'charred_log', pile);
                this.notice(pile.coal > 0 ? this.description(pile) : 'Węgiel zabrany - stos jest pusty');
                return true;
            }
            // Starter ognia: trzymany PPM podpala mielerz (updateHold).
            if (type === STARTER) return true;

            if (wood) {
                const have = game.mode === 'adventure' ? held?.count ?? 0 : WOODPILE_CAPACITY;
                let count = Math.min(crouching ? have : 1, pileRoom(pile));
                if (count > 0) {
                    while (count > 0 && game.player?.intersectsBlock?.(pile.x, pile.y, pile.z, getBlockId(WOODPILE),
                        woodpileBoxes(pile, pile.logs.length + count))) count--;
                    if (!count) { this.notice('Odsuń się, żeby dołożyć polano.'); return true; }
                }
                const added = addLogs(pile, wood, count, wetOf(held?.type === type ? held : null));
                if (added === 0) { this.notice('Stos jest pełny - 16 polan. Ułóż następny obok.'); return true; }
                if (game.mode === 'adventure') inventory.take(inventory.selected, added);
                this.version++;
                game.playBlockSound('place', 'oak_log', pile);
                this.notice(this.description(pile));
                game.achieve?.('woodpile', { count: pile.logs.length, full: pileRoom(pile) === 0 });
            }
            else if (!type) {
                if (pile.logs.length === 0) { this.notice(this.description(pile)); return true; }
                const want = crouching ? topRun(pile) : 1;
                // Tyle, ile zmieści się w ekwipunku.
                const top = pile.logs.at(-1), fresh = top.wet > 0 ? 1 - top.wet : undefined;
                const room = inventory.room(`${top.wood}_firewood`, fresh);
                const stack = takeLogs(pile, Math.min(want, Math.max(room, 0)));
                if (!stack) { this.notice('Ekwipunek pełny'); return true; }
                const left = inventory.addItem(stack);
                // (Stos o innej wilgotności mógł się nie zmieścić - reszta wraca.)
                if (left > 0) addLogs(pile, top.wood, left, stack.fresh === undefined ? 0 : 1 - stack.fresh);
                this.version++;
                game.playBlockSound('break', 'oak_log', pile);
                this.notice(pile.logs.length ? this.description(pile) : 'Stos pusty - rozbij go albo dołóż polana');
            }
            // Z kucnięciem i blokiem w ręce - blok staje obok (jak przy skrzyni).
            // Blok, którym okrywa się mielerz (ziemia, piasek, kamień), staje
            // na stosie i przy nim także bez kucania (1.51.1).
            else if (crouching || coverBlock(type)) return false;
            else this.notice(this.description(pile));
            return true;
        }

        // Nowy stos: kucnięcie i polano w ziemię.
        if (!wood || !crouching) return false;
        const target = game.placer.targetOf(hit, WOODPILE);
        if (!target || isLiquidId(world.getBlockId(target.x, target.y, target.z)) ||
            !isSolidId(world.getBlockId(target.x, target.y - 1, target.z))) {
            this.notice('Stos drewna ułóż na suchym, stałym podłożu.'); return true;
        }
        // Pierwsze polano leży już w docelowej osi podczas sprawdzania kolizji.
        const yaw = game.player?.yaw ?? 0;
        const pile = newWoodpile(target.x, target.y, target.z, Math.abs(Math.sin(yaw)) > Math.abs(Math.cos(yaw)) ? 'x' : 'z');
        if (game.placer.placeBlock(hit, WOODPILE, woodpileBoxes(pile, 1))) {
            addLogs(pile, wood, 1, wetOf(held?.type === type ? held : null));
            this.piles.set(keyOf(pile), pile);
            if (game.mode === 'adventure') inventory.take(inventory.selected, 1);
            this.version++;
            game.playBlockSound('place', 'oak_log', pile);
            this.notice('Stos drewna 1/16 - dokładaj polana PPM (kucając: wszystkie naraz). Pod dachem nie zmoknie.');
            game.achieve?.('woodpile', { count: 1, full: false });
        }
        return true;
    }

    // Zabiera do `n` kawałków węgla z wypalonego stosu; zwraca, ile.
    takeCoal(pile, n = 1) {
        const taken = Math.max(0, Math.min(Math.floor(n), pile.coal ?? 0));
        if (taken === 0) return 0;
        pile.coal -= taken;
        if (!(pile.coal > 0)) delete pile.coal;
        this.version++;
        return taken;
    }

    // Prośba gościa (Game.stationRequest): węgiel wydaje gospodarz.
    serve(position, op, n = 1) {
        const pile = this.get(position);
        if (!pile || op !== 'coal') return { ok: false };
        const taken = this.takeCoal(pile, n);
        return { ok: true, items: taken > 0 ? [{ type: 'charcoal', count: taken }] : [] };
    }

    near(pile, range = KILN_NOTICE_RANGE) {
        const pos = this.game.player?.pos;
        return Boolean(pos) && Math.hypot(pos.x - pile.x - 0.5, pos.y - pile.y, pos.z - pile.z - 0.5) < range;
    }

    // Zapala stos jako mielerz. force - bez sprawdzania okrycia i liczby
    // polan (komenda). Zwraca powód odmowy albo null.
    lightKiln(pile, force = false) {
        const problem = force ? (pile.kiln || pile.coal > 0 || pile.logs.length === 0 ? 'Tego stosu nie da się zapalić' : null) : kilnProblem(this.game.world, pile);
        if (problem) return problem;
        pile.kiln = { time: 0, open: 0 };
        this.version++;
        return null;
    }

    // Mielerz skończył się tlić: polana zamieniają się w węgiel.
    finishKiln(pile) {
        const logs = pile.logs, open = pile.kiln.time > 0 ? pile.kiln.open / pile.kiln.time : 0;
        const coal = coalYield(logs, open);
        const woods = new Map();
        for (const log of logs) woods.set(log.wood, (woods.get(log.wood) ?? 0) + 1);
        const wood = [...woods].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
        pile.logs = [];
        delete pile.kiln;
        if (coal > 0) pile.coal = coal;
        this.version++;
        if (this.near(pile)) {
            this.notice(coal > 0 ? `Mielerz się wypalił: ${coal} kawałków węgla drzewnego z ${logs.length} polan${open > 0.05 ? ' (stał odkryty - część spłonęła)' : ''}`
                : 'Mielerz stał odkryty za długo - drewno spłonęło na popiół');
        }
        // (Osiągnięcie nie zależy od tego, czy gracz stoi obok - do 1.51.1
        // odejście na 25 bloków je odbierało.)
        this.game.achieve?.('charcoalKiln', { coal, logs: logs.length, wood, ruined: coal === 0, open });
        return coal;
    }

    // Tlenie mielerzy przez `seconds` (klatka albo nadrabianie snu).
    burnKilns(seconds, smoke = false) {
        const game = this.game, world = game.world;
        for (const pile of this.piles.values()) {
            if (!pile.kiln) continue;
            if (!world.getChunk(world.toChunkCoord(pile.x), world.toChunkCoord(pile.z))) continue;
            const cover = kilnCover(world, pile), covered = cover.ok;
            // Stos na granicy wczytanego terenu: mielerz czeka, aż widać całe
            // okrycie (do 1.51.1 niewczytany bok liczył się jak dziura
            // i dobrze okryty mielerz spalał się na nic).
            if (cover.unknown) continue;
            if (smoke && Math.random() < seconds * (covered ? 3.5 : 6)) {
                game.campfires?.renderer?.emit({ x: pile.x, y: pile.y + (covered ? 1.45 : 0.4), z: pile.z }, !covered && Math.random() < 0.3, null, 0.8);
            }
            // Czas liczy gospodarz (jak schnięcie stosów) - gość dostaje wynik.
            if (game.net?.isClient) continue;
            const step = Math.min(seconds, KILN_SECONDS - pile.kiln.time);
            pile.kiln.time += step;
            if (!covered) pile.kiln.open += step;
            // Odkryty za długo - nie ma na co czekać.
            if (pile.kiln.time >= KILN_SECONDS || pile.kiln.open > KILN_SECONDS * KILN_RUINED) this.finishKiln(pile);
        }
    }
    advance(seconds) { if (seconds > 0) this.burnKilns(seconds); }

    // Starter ognia trzymany na stosie: po LIGHT_SECONDS mielerz się zajmuje.
    updateHold(dt, holding) {
        const game = this.game, hit = game.currentHit, hold = this.hold;
        const pile = holding && hit?.hit && hit.block.type === WOODPILE && game.selectedBlock === STARTER ? this.get(hit.block) : null;
        if (!pile) { hold.key = null; hold.time = 0; return; }
        const key = keyOf(pile);
        if (hold.key !== key) { hold.key = key; hold.time = 0; hold.noticeAt = 0; hold.failed = false; }
        if (hold.failed) return;
        if (hold.time === 0) {
            const problem = game.net?.isClient ? 'Mielerz może podpalić tylko gospodarz gry' : kilnProblem(game.world, pile);
            if (problem) { hold.failed = true; this.notice(problem); return; }
        }
        hold.time += dt;
        if (hold.time < LIGHT_SECONDS) {
            if (hold.time >= hold.noticeAt) { hold.noticeAt = hold.time + 0.5; this.notice(`Podpalanie mielerza: ${Math.round(hold.time / LIGHT_SECONDS * 100)}% — trzymaj PPM`); }
            return;
        }
        hold.failed = true;
        const problem = this.lightKiln(pile);
        if (problem) { this.notice(problem); return; }
        this.notice(`Mielerz się tli - za ${Math.round(KILN_SECONDS / 60)} minuty będzie węgiel drzewny. Zasyp czwarty bok i nie odkrywaj.`);
        game.sounds?.play('sizzle', { position: { x: pile.x + 0.5, y: pile.y + 0.5, z: pile.z + 0.5 }, pitch: 0.7 });
        game.achieve?.('kilnLit', { logs: pile.logs.length });
    }

    update(dt, holding = false) {
        this.clock += dt;
        const game = this.game, id = getBlockId(WOODPILE);
        for (const [key, pile] of this.piles) {
            const chunk = game.world.getChunk(game.world.toChunkCoord(pile.x), game.world.toChunkCoord(pile.z));
            if (chunk && game.world.getBlockId(pile.x, pile.y, pile.z) !== id) { this.piles.delete(key); this.version++; }
        }
        this.updateHold(dt, holding);
        this.burnKilns(dt, true);
        this.renderer.update(dt, this.piles);
    }

    dispose() { this.renderer.dispose(); this.piles.clear(); }

}
