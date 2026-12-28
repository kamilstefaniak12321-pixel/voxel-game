// node tools/sprawdz_pokroj_drzew.mjs
// Spójność i różnorodność geometrii niezależnie od tekstury, liści
// wariantowych i kolejności rysowania bloków. Stare kształty mają też
// własne testy zgodności z historycznymi sumami kontrolnymi.
import assert from 'node:assert/strict';
import { TREE_NAMES, TREE_SPECIES } from '../src/blocks/trees.js';
import { buildTree, treeShapeLimits, treeVisualDimensions } from '../src/world/trees/TreeShapes.js';

const key = (x, y, z) => (y * 64 + z) * 64 + x;
const neighbours = [];
for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    if (x || y || z) neighbours.push(key(x, y, z));
}

// Ukośne gałęzie mają kontakt przez krawędź lub narożnik. Słupy
// banianu i kolana korzeni cypryśnika mogą osobno wyrastać z ziemi.
function connected(blocks, label) {
    const pending = new Set(), queue = [];
    for (const [x, y, z] of blocks) {
        if (y === 0) queue.push(key(x, y, z));
        else pending.add(key(x, y, z));
    }
    for (let i = 0; i < queue.length; i++) for (const delta of neighbours) {
        const next = queue[i] + delta;
        if (pending.delete(next)) queue.push(next);
    }
    assert.equal(pending.size, 0, label);
}

// Dwa rzuty korony. Dziurka we wnętrzu lub inny wariant barwny nie
// liczą się jako zmiana sylwetki.
function outline(blocks) {
    const rows = [];
    for (const [x, y, z, type] of blocks) {
        if (!type.includes('_leaves')) continue;
        const row = rows[y] ??= [Infinity, -Infinity, Infinity, -Infinity];
        row[0] = Math.min(row[0], x);
        row[1] = Math.max(row[1], x);
        row[2] = Math.min(row[2], z);
        row[3] = Math.max(row[3], z);
    }
    return JSON.stringify(rows);
}

let count = 0, total = 0, previous = 0;
for (const name of TREE_NAMES) {
    const { reach, maxHeight } = treeShapeLimits(name);
    const silhouettes = new Set(), skeletons = new Set();
    assert.deepEqual(buildTree(name, 19, 0.56), buildTree(name, 19, 0.56, false));
    for (const size of [0, 0.25, 0.56, 0.75, 1]) for (let seed = 0; seed < 16; seed++) {
        const label = `${name}, rozmiar ${size}, seed ${seed}`;
        const tree = buildTree(name, seed, size, true);
        const { blocks, roots, top } = tree;
        const dimensions = treeVisualDimensions(name, size);
        if (seed === 0) assert.deepEqual(tree, buildTree(name, seed, size, true), label);
        if (dimensions) assert.equal(top + 1, dimensions.height, label);
        const templates = TREE_SPECIES[name].shape?.templates;
        if (templates?.length) {
            const cells = templates[Math.min(templates.length - 1, Math.floor(size * templates.length))];
            assert.equal(top, Math.max(...cells.map(cell => cell[1])), label);
        }
        const cells = new Map(blocks.map(([x, y, z, type]) => [key(x, y, z), type]));
        assert.equal(cells.size, blocks.length, label);
        assert.match(cells.get(0), /_log/, label);
        assert.ok(roots.length && blocks.some(block => block[3].includes('_leaves')), label);
        for (const [x, z, type] of roots) assert.equal(cells.get(key(x, 0, z)), type, label);
        assert.ok(blocks.every(([x, y, z]) => Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(z)
            && Math.max(Math.abs(x), Math.abs(z)) <= reach && y >= 0 && y <= maxHeight), label);
        const wood = blocks.filter(block => block[3].includes('_log'));
        connected(wood, 'Oderwany konar ' + label);
        connected(blocks, 'Oderwane liście ' + label);
        if (size === 0.56) {
            silhouettes.add(outline(blocks));
            skeletons.add(wood.map(([x, y, z]) => key(x, y, z)).sort((a, b) => a - b).join(','));
        }
        const old = buildTree(name, seed, size);
        if (name === 'pine') {
            const resin = tree => tree.blocks.filter(cell => cell[3] === 'pine_log_resin');
            assert.deepEqual(resin(tree), resin(old), label);
        }
        if (name === 'jablon' || name === 'coconut_palm') {
            assert.ok(blocks.some(cell => /_(jablka|kokosy)$/.test(cell[3])), label);
        }
        if (name === 'mangrove') assert.ok(roots.some(root => root[2] === 'mangrove_roots'), label);
        count++;
        total += blocks.length;
        previous += old.blocks.length;
    }
    assert.ok(silhouettes.size >= 12, name + ' powtarza zarys korony');
    assert.ok(skeletons.size >= 12, name + ' powtarza szkielet gałęzi');
}
assert.ok(total <= previous * 1.1, 'Znaczny wzrost liczby bloków drzew');
console.log(`OK: ${TREE_NAMES.length} gatunki, ${count} drzew. Liczba bloków względem poprzednich modeli: ${(100 * total / previous).toFixed(1)}%.`);
