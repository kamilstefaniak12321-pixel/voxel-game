// Dłoń porusza żywym pniem. Zapamiętujemy tylko liczbę potrząśnięć
// potrzebnych do strącenia luźnych patyków. Dojrzałość owocu określa blok.
import { getBlockDefinition, getBlockTypeById, isLeavesId, isSolidId } from '../blocks/BlockRegistry.js';
import { wholeTree } from './Wildfire.js';
import { logSpecies, NO_FELLING } from './TreeScan.js';
import { fruitOf } from '../rendering/TreeParticles.js';
import { clearTreeShake, playTreeShake, updateTreeShake } from '../rendering/TreeShake.js';

export const TREE_HIT_SECONDS = 0.55;
const ROOT_KEY = /^-?\d+,\d+,-?\d+:[a-z_]+$/;

function twigsAt(x, y, z) {
    const hash = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0;
    const first = 2 + (hash & 1);
    return { first, last: (hash & 2) ? first + 2 : first };
}

function leafDropPosition(world, leaf, baseY) {
    // Wypada spod tej samej kolumny korony. Szukamy prześwitu aż do
    // wysokości gruntu przy pniu, aby patyk nie został na niższym piętrze liści.
    let y = leaf.y - 1;
    while (y > baseY && isLeavesId(world.getBlockId(leaf.x, y, leaf.z))) y--;
    if (isSolidId(world.getBlockId(leaf.x, y, leaf.z))) return null;
    for (let below = y - 1; below > baseY + 1; below--) {
        if (isSolidId(world.getBlockId(leaf.x, below, leaf.z))) return null;
    }
    return { x: leaf.x + 0.5, y: y + 0.65, z: leaf.z + 0.5 };
}

export class TreeShaking {
    constructor(game, saved) {
        this.game = game;
        this.hits = new Map();
        for (const [key, count] of Object.entries(saved ?? {})) {
            if (ROOT_KEY.test(key) && Number.isInteger(count) && count > 0 && count <= 5) this.hits.set(key, count);
        }
        this.version = 0;
        this.cooldown = 0;
        this.cached = null;
        clearTreeShake();
    }

    getState() { return Object.fromEntries(this.hits); }

    // Samo trzymanie przycisku nie czyta ponownie drzewa w każdej klatce.
    interact(hit) {
        const game = this.game;
        if (game.mode !== 'adventure' || game.selectedBlock || !hit?.hit) return false;
        const { x, y, z } = hit.block;
        const species = logSpecies(game.world.getBlockId(x, y, z));
        if (!species || NO_FELLING[species]) return false;
        const target = `${x},${y},${z}`;
        if (this.cooldown > 0 && target === this.lastHit) return true;
        if (this.cooldown > 0) return Boolean(this.find(x, y, z));
        if (game.net?.isClient) {
            if (!this.find(x, y, z)) return false;
            game.net.shakeTree({ x, y, z });
        } else {
            const actor = game.player;
            if (!this.strike(x, y, z, { x: actor.pos.x, z: actor.pos.z, yaw: actor.yaw })) return false;
        }
        this.lastHit = target;
        this.cooldown = TREE_HIT_SECONDS;
        game.swingArm?.(0.23);
        return true;
    }

    find(x, y, z) {
        const world = this.game.world;
        const key = `${x},${y},${z}`;
        if (this.cached && this.cached.version === world.version &&
            (this.cached.target === key || this.cached.tree?.trunk.has(key))) return this.cached.tree;
        const tree = wholeTree(world, x, y, z, false);
        let result = null;
        if (tree?.leaves.length) {
            // Rozpoznanie po kłodach obejmuje również drzewa posadzone przez gracza.
            // Na grubym pniu najniższy narożnik jest wspólny dla wszystkich stron.
            const base = tree.logs.reduce((low, c) =>
                c.y < low.y || (c.y === low.y && (c.x < low.x || (c.x === low.x && c.z < low.z))) ? c : low, tree.base);
            const width = tree.width;
            const centerX = base.x + width / 2, centerZ = base.z + width / 2;
            let top = base.y, radius = 1;
            const leaves = [];
            for (const leaf of tree.leaves) {
                if (!isLeavesId(leaf.id) || getBlockDefinition(getBlockTypeById(leaf.id))?.part !== 'leaves') continue;
                leaves.push(leaf);
                radius = Math.max(radius, Math.hypot(Math.abs(leaf.x + 0.5 - centerX) + 0.5, Math.abs(leaf.z + 0.5 - centerZ) + 0.5));
                top = Math.max(top, leaf.y + 1);
            }
            if (leaves.length) {
                // Ten sam pionowy pień, także po przełożeniu celownika o blok.
                const trunk = new Set(tree.logs.filter(cell => cell.x === x && cell.z === z)
                    .map(cell => `${cell.x},${cell.y},${cell.z}`));
                result = { base, species:tree.species, width, centerX, centerZ, radius, height:top - base.y, leaves, trunk };
            }
        }
        this.cached = { target:key, version:world.version, tree:result };
        return result;
    }

    // Gospodarz wykonuje tę samą zmianę dla własnej dłoni i dla gościa.
    strike(x, y, z, actor) {
        const game = this.game, world = game.world;
        const hitSpecies = logSpecies(world.getBlockId(x, y, z));
        if (game.net?.isClient || !hitSpecies || NO_FELLING[hitSpecies]) return null;
        const tree = this.find(x, y, z);
        if (!tree) return null;
        const { base, species, width, centerX, centerZ, radius, height, leaves } = tree;
        const key = `${base.x},${base.y},${base.z}:${species}`;
        const supply = twigsAt(base.x, base.y, base.z);
        const count = this.hits.get(key) ?? 0;
        const next = Math.min(count + 1, supply.last);
        const twigDue = next !== count && (next === supply.first || next === supply.last);
        let loose = null, ripe = null;
        let near = Infinity;
        for (const leaf of leaves) {
            const id = world.getBlockId(leaf.x, leaf.y, leaf.z);
            const def = getBlockDefinition(getBlockTypeById(id));
            if (def?.tree !== species || def.part !== 'leaves') continue;
            const distance = (leaf.x + 0.5 - actor.x) ** 2 + (leaf.z + 0.5 - actor.z) ** 2;
            const fruit = !ripe && fruitOf(def) && world.shownBlockId(leaf.x, leaf.y, leaf.z) === id;
            if (distance >= near && !fruit) continue;
            const position = leafDropPosition(world, leaf, base.y);
            if (!position) continue;
            if (distance < near) { loose = { leaf, position }; near = distance; }
            if (fruit) ripe = { leaf, position, harvest:def.harvest };
        }
        // Brak miejsca pod koroną nie zużywa zapasu patyków.
        if (next !== count && (!twigDue || loose)) {
            if (twigDue) game.drops.spawnForaged('stick', 1, loose.position);
            this.hits.set(key, next);
            this.version++;
        }
        if (ripe) {
            const { leaf, harvest, position } = ripe;
            if (world.setBlock(leaf.x, leaf.y, leaf.z, harvest.becomes)) {
                const [min, max] = harvest.count;
                const amount = min + Math.floor(Math.random() * (max - min + 1)) + (game.orchard?.level(leaf.x, leaf.y, leaf.z) ?? 0);
                game.drops.spawnForaged(harvest.item, amount, position);
                game.orchard?.harvested(leaf.x, leaf.y, leaf.z);
                // Owocujące liście zamieniły się w liście bez owoców. Obrys
                // korony i pień są te same, stan konkretnego bloku czytamy przy ciosie.
                this.cached.version = world.version;
            }
        }
        const leaf = (ripe ?? loose)?.leaf ?? leaves[0];
        const dx = x + 0.5 - actor.x, dz = z + 0.5 - actor.z;
        const length = Math.hypot(dx, dz);
        const event = { x:centerX, y:base.y, z:centerZ, width, radius, height, species,
            dx:length ? dx / length : -Math.sin(actor.yaw ?? 0), dz:length ? dz / length : -Math.cos(actor.yaw ?? 0),
            leafX:leaf.x, leafY:leaf.y, leafZ:leaf.z, hitX:x, hitY:y, hitZ:z };
        this.play(event);
        game.net?.treeShaken?.(event);
        return event;
    }

    felled(cells, species) {
        this.cached = null;
        for (const cell of cells) {
            if (this.hits.delete(`${cell.x},${cell.y},${cell.z}:${species}`)) this.version++;
        }
    }

    play(event) {
        playTreeShake(event);
        const game = this.game, world = game.world;
        const leaf = { x:event.leafX, y:event.leafY, z:event.leafZ };
        leaf.id = world.getBlockId(leaf.x, leaf.y, leaf.z);
        if (game.treeParticles?.enabled && game.treeParticles.amount > 0 && isLeavesId(leaf.id)) {
            game.treeParticles.leaf(leaf);
            game.treeParticles.leaf(leaf);
        }
        game.playBlockSound?.('step', `${event.species}_log`, {x:event.hitX, y:event.hitY, z:event.hitZ}, 0.55);
        game.playBlockSound?.('step', `${event.species}_leaves`, leaf, 0.45);
    }

    update(dt) {
        this.cooldown = Math.max(0, this.cooldown - dt);
        updateTreeShake(dt);
    }

    dispose() { this.cached = null; clearTreeShake(); }
}
