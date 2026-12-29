// Budowle bobrów. Zapisujemy tylko część i oś. Układ chrustu w danej
// komórce odtwarza ShapeBoxes.js, także po ponownym wczytaniu świata.
import { registerShape } from './woodShapes.js';

// Każda gałąź ma korę wzdłuż swojej osi, a na końcach przekrój pnia.
const log = block => [{ block: block + '_x' }, { block }, { block: block + '_z' }];
const materials = {
    alder: log('olcha_log'),
    willow: log('wierzba_log'),
    peeled: log('wierzba_log_stripped'),
    earth: 'humus',
    straw: 'bedding_straw'
};
const shapeTextures = Object.values(materials).flat();

// Wywoływane przy tworzeniu szablonów, po obrocie pudełka do osi tamy.
export function beaverMaterialSlot(material, [x0, y0, z0, x1, y1, z1]) {
    const texture = materials[material];
    if (!texture) throw new Error(`Nieznany materiał budowli bobra: ${material}`);
    if (!Array.isArray(texture)) return shapeTextures.indexOf(texture) + 1;
    const length = [x1 - x0, y1 - y0, z1 - z0];
    const axis = length.indexOf(Math.max(...length));
    return shapeTextures.indexOf(texture[axis]) + 1;
}

const parts = [
    ['beaver_dam_x',   10002, 'Tama bobrowa',       'Beaver dam (X)'],
    ['beaver_dam_z',   10003, 'Tama bobrowa',       'Beaver dam (Z)'],
    ['beaver_crest_x', 10004, 'Korona tamy',        'Beaver dam crest (X)'],
    ['beaver_crest_z', 10005, 'Korona tamy',        'Beaver dam crest (Z)'],
    ['beaver_lodge',   10006, 'Żeremie',            'Beaver lodge'],
    ['beaver_slope',   10007, 'Zbocze żeremia',     'Beaver lodge slope'],
    ['beaver_roof',    10008, 'Sklepienie żeremia', 'Beaver lodge roof']
];

export const BEAVER_BLOCKS = Object.fromEntries(parts.map(([type, id, label, name]) => {
    registerShape(id, { type, kind: type === 'beaver_slope' ? 'beaver_slope' : 'beaver' });
    return [type, {
        id, label, name, model: 'shape', solid: true, opaque: false,
        sound: 'wood', hardness: 0.8, textures: { all: 'mud' }, shapeTextures,
        inventory: false, creative: false, drops: null, pick: 'stick'
    }];
}));
