// Ujęcie do porównania wersji atlasu w płaskim świecie testowym.
// Wszystko powstaje ze zwykłych bloków i modeli gry. Południowa ściana
// domu jest zwrócona do słońca, a od wschodu widać również bok budynku.
import { plantTree } from '../../src/world/trees/plantTree.js';
import { addLogs, newWoodpile } from '../../src/game/WoodpileState.js';

export function prepareGarden(game) {
    const { world } = game;
    const X = -216, Z = -6;
    world.loadAround(X, Z, 3);
    const Y = world.getGroundY(X, Z + 9);
    const put = (x, y, z, type) => world.setBlock(X + x, Y + y, Z + z, type);

    // Chata na kamiennym cokole. Belki biegną wzdłuż ścian.
    for (let z = -5; z <= 0; z++) for (let x = -4; x <= 4; x++) {
        const front = z === 0 || z === -5, side = Math.abs(x) === 4;
        const post = (front && (side || Math.abs(x) === 1)) || (side && z === -3);
        put(x, 0, z, front || side ? 'stone' : 'oak_planks');
        if (!front && !side) continue;
        for (let y = 1; y <= 3; y++) {
            const wall = y === 1 ? 'red_clay_bricks' : 'lime_plaster';
            put(x, y, z, post ? 'spruce_log' : y === 3 ? (front ? 'spruce_log_x' : 'spruce_log_z') : wall);
        }
    }
    for (const x of [-3, -2, 2, 3]) {
        put(x, 2, -1, 'lamp');
        put(x, 2, 0, 'dark_fence');
    }
    put(4, 2, -2, 'lamp');
    put(0, 1, 0, 'oak_door_south_lower_left');
    put(0, 2, 0, 'oak_door_south_upper_left');
    put(0, 3, 1, 'flower_wreath');
    for (const x of [-1, 1]) put(x, 2, 1, 'torch_north');

    // Dwuspadowy dach z wysuniętym okapem, jaśniejszą deską szczytową
    // i kominem z wypalanej cegły. Szczyt ma małe okno nad wejściem.
    for (let x = -5; x <= 5; x++) {
        const rise = 5 - Math.abs(x), top = 4 + Math.floor(rise / 2);
        for (let z = -6; z <= 1; z++) {
            const timber = z === 1 || z === -6 ? 'spruce' : 'dark';
            for (let y = 4; y < top; y++) {
                if (z === 0 || z === -5) put(x, y, z, x === 0 ? 'spruce_log' : 'oak_planks');
                else if (y === top - 1) put(x, y, z, timber + '_slab_top');
            }
            put(x, top, z, timber + (rise % 2 ? '_planks' : '_slab'));
        }
    }
    put(0, 5, 0, 'lamp');
    for (let y = 2; y <= 7; y++) put(-3, y, -3, 'red_clay_bricks');
    put(-3, 8, -3, 'slate');

    // Ganek z zapasem opału.
    for (let x = -4; x <= 4; x++) put(x, 0, 1, 'oak_planks');
    for (const x of [-4, 4]) for (let y = 1; y <= 3; y++) put(x, y, 1, 'spruce_fence');
    for (const x of [-1, 0, 1]) put(x, 0, 2, 'oak_stairs');
    put(-1, 1, 1, 'chest_south');
    game.chests.ensure({x: X - 1, y: Y + 1, z: Z + 1});
    for (const x of [2, 3]) {
        put(x, 1, 1, 'woodpile');
        const pile = newWoodpile(X + x, Y + 1, Z + 1);
        addLogs(pile, 'oak', 8);
        addLogs(pile, 'birch', x === 2 ? 3 : 7);
        game.woodpiles.piles.set([pile.x, pile.y, pile.z].join(','), pile);
    }
    game.woodpiles.changed();

    // Skraj sadu, iglaki w tle i niski płot okalający rabaty.
    const trees = [
        [-8, 2, 'jablon'], [9, 0, 'birch'], [-7, -7, 'spruce'], [6, -8, 'oak'],
        [13, -5, 'spruce'], [-12, 6, 'birch'], [16, 3, 'pine'], [0, -13, 'spruce']
    ];
    trees.forEach(([x, z, species], i) => plantTree(world, X + x, Y, Z + z, species, 170 + i, .28));
    for (let z = -6; z <= 3; z++) put(7, 0, z, 'oak_fence');
    for (let x = -9; x <= -4; x++) put(x, 0, 4, 'oak_fence');
    for (const [x, z] of [[-4, 4], [7, 3]]) {
        put(x, 0, z, 'granite');
        put(x, 1, z, 'lamp');
        put(x, 2, z, 'spruce_slab');
    }

    const plants = ['short_grass', 'clover', 'fern', 'chamomile', 'poppy', 'cornflower',
        'short_grass', 'dandelion', 'tall_grass', 'short_grass', 'heather'];
    const path = ['gravel', 'coarse_dirt', 'stone', 'coarse_dirt', 'gravel', 'limestone'];
    for (let z = -4; z <= 10; z++) for (let x = -11; x <= 14; x++) {
        if (z < 2 && Math.abs(x) < 5 || world.getBlockId(X + x, Y, Z + z)) continue;
        const n = (x * 29 + z * 71 + x * z * 13 + 4717) % 997;
        if (z >= 3 && Math.abs(x - .46 * (z - 3)) <= 1.08) {
            put(x, -1, z, path[n % path.length]);
            if (n % 5 === 0) put(x, 0, z, 'loose_stone');
        } else if (n % 5 > 0) put(x, 0, z, plants[n % plants.length]);
    }
    for (const [x, z, plant] of [
        [-3, 2, 'hazel'], [-2, 3, 'blueberry'], [-3, 5, 'blackberry'],
        [-1, 5, 'strawberry'], [0, 6, 'blueberry'], [3, 3, 'blackberry'],
        [4, 4, 'blueberry'], [5, 5, 'strawberry'], [6, 2, 'hazel'], [6, 6, 'blackberry']
    ]) put(x, 0, z, plant + '_bush_full');

    // Ujęcie może następować po poprzednim kadrze z zatrzymanym zegarem.
    // Pozwól modelom skrzyń odświeżyć listę widocznych obiektów.
    game.chests.update(.25);
    return {eye: [X + 4.7, Y + 2.45, Z + 9.2], target: [X + .55, Y + 2.4, Z + 1.25]};
}
