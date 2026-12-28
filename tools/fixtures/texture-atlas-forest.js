// Trzy niezależne fragmenty płaskiego świata. Zwykła plantTree korzysta
// z tych samych modeli co generator i wyrastające w grze sadzonki.
import { plantTree } from '../../src/world/trees/plantTree.js';

// Pozycje drzew względem oka (x, odległość na północ), gatunek, ziarno, rozmiar.
const scenes = {
    grove: {
        x: -312, eyeHeight: 1.6, rise: 1.35,
        trees: [
            [-3, 3, 'oak', 220, .40], [5, 5, 'jablon', 222, .12],
            [3, 8, 'birch', 220, .28], [-6, 12, 'beech', 225, .35],
            [10, 12, 'oak', 223, .51], [-2, 15, 'birch', 223, .42],
            [-12, 14, 'birch', 226, .64], [5, 18, 'oak', 224, .52],
            [-9, 21, 'oak', 227, .67], [15, 21, 'birch', 224, .53],
            [0, 27, 'spruce', 230, .79], [-14, 29, 'pine', 231, .65],
            [12, 28, 'linden', 232, .81], [-5, 31, 'birch', 233, .71]
        ]
    },
    orchard: {
        x: -648, eyeHeight: 2.75, rise: 1.15,
        trees: [
            [-5, 6, 'jablon', 543, .35], [6, 8, 'cherry', 711, .42],
            [-9, 15, 'cherry', 721, .71], [-2, 15, 'cherry', 791, .44],
            [12, 16, 'jablon', 563, .37], [2, 21, 'birch', 95, .25],
            [-12, 26, 'ginkgo', 167, .4], [-5, 32, 'pine', 518, .61],
            [8, 24, 'maple', 778, .27], [16, 25, 'linden', 13, .52],
            [0, 29, 'jacaranda', 781, .67], [-15, 16, 'beech', 235, .62]
        ]
    },
    stand: {
        // Dwa dęby o takim samym rozmiarze i innych ziarnach po bokach.
        // Płytszy łuk pośrodku zostawia miejsce na koronę każdego drzewa.
        x: -424, eyeHeight: 3.8, rise: 1.2,
        trees: [
            [-14, 18, 'oak', 220, .42], [-4, 16, 'birch', 223, .42],
            [3, 15, 'beech', 223, .42], [14, 19, 'oak', 224, .42]
        ]
    },
    needles: {
        x: -536, eyeHeight: 2.1, rise: 2.95,
        trees: [
            [-4, 4, 'pine', 218, .45], [-11, 18, 'spruce', 221, .04],
            [-2, 21, 'pine', 221, .75], [8, 17, 'spruce', 223, .53],
            [8, 5, 'mugo', 224, .05]
        ]
    }
};

// Runo nie zależy od kolejności generowania koron ani od losowań gry.
// Odstępy między kępami pozostawiają widoczne podstawy pni.
function understory(world, X, Y, Z, name) {
    const grove = name === 'grove', conifers = name === 'needles', orchard = name === 'orchard';
    const plants = conifers
        ? ['fern', 'moss_carpet', 'short_grass', 'heather', 'short_grass', 'moss_carpet']
        : ['short_grass', 'clover', 'chamomile', 'fern', 'short_grass', 'cornflower', 'short_grass'];
    const depth = grove ? 20 : 24;
    for (let d = 2; d <= depth; d++) {
        const extent = Math.min(20, Math.ceil(d * 1.25));
        for (let x = -extent; x <= extent; x++) {
            const wx = X + x, wz = Z - d;
            if (world.getBlockId(wx, Y, wz)) continue;
            const n = (317 * x + 157 * d + 83 * x * d + 97 * x * x + 20000) % 997;
            const edge = Math.abs(x - .95 * Math.sin(d * .53));
            if (grove && edge < 1.05) {
                world.setBlock(wx, Y - 1, wz, n % 4 ? 'forest_floor' : 'coarse_dirt');
                if (n % 6 === 0) world.setBlock(wx, Y, wz, 'oak_leaf_litter');
                continue;
            }
            const patch = Math.sin(.73 * x + .24 * d) + Math.cos(.9 * d - .19 * x);
            if (conifers && patch > .55) world.setBlock(wx, Y - 1, wz, 'forest_floor');
            const density = grove ? .54 : conifers ? .27 : orchard ? .45 : .12;
            if (n / 997 < density + patch * .13) {
                const plant = grove && d < 8 && patch > .9 ? 'fern' :
                    orchard && n % 6 === 0 ? 'poppy' : plants[n % plants.length];
                world.setBlock(wx, Y, wz, plant);
            }
        }
    }
}

export function prepareForest(game, name) {
    const { world } = game;
    const { x, eyeHeight, rise, trees } = scenes[name === 'canopy' ? 'orchard' : name];
    const z = 8;
    world.loadAround(x, z, 4);
    const y = world.getGroundY(x, z);
    // Ten sam sad, z wysokości koron, zaraz po ujęciu spod drzew.
    if (name === 'canopy') return { eye: [x + 1, y + 7.6, z + 1], target: [x, y + 6.25, z - 11] };
    for (const [dx, distance, species, seed, size] of trees) {
        plantTree(world, x + dx, y, z - distance, species, seed, size);
    }
    understory(world, x, y, z, name);
    return {
        eye: [x + .5, y + eyeHeight, z + .5],
        target: [x + .5, y + eyeHeight + rise, z - 9.5]
    };
}
