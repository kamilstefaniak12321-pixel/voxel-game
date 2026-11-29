// Numery są częścią zapisu świata. Kolejność listy wariantów narzędzi
// może się zmienić, dlatego ID każdego kamyka jest podane wprost.
import { registerShape } from './woodShapes.js';
import { STONE_TOOL_MATERIALS } from '../items/stoneTools.js';

const IDS = { stone: 16309, granite: 16310, limestone: 16311, sandstone: 16312, slate: 16313, basalt: 16314 };

export const LOOSE_ROCK_BLOCKS = Object.fromEntries(STONE_TOOL_MATERIALS.map(({ stone, label, texture }) => {
    const type = 'loose_' + stone, id = IDS[stone];
    registerShape(id, { type, kind: 'pebble' });
    return [type, {
        id, name: 'Loose ' + stone, label: 'Luźny ' + label, looseRock: stone,
        model: 'shape', flat: { attach: 'down' }, solid: false, opaque: false,
        textures: { all: texture }, sound: 'stone', hardness: 0.1,
        inventory: false, creative: false, pick: stone, drops: stone
    }];
}));
