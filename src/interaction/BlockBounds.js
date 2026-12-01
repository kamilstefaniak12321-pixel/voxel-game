import { getBlockDefinition, getBlockTypeById, isLiquidId } from '../blocks/BlockRegistry.js';
import { shapeInfo } from '../blocks/woodShapes.js';
import { FULL_BLOCK } from '../world/BlockCollision.js';
import { objectSelectionBoxes, objectMayOverhang } from './ObjectSelection.js';
import { plantSelectionBoxes, plantMayOverhang } from './PlantSelection.js';

export { FLAT_THICKNESS } from './PlantSelection.js';
export const FULL_CELL = FULL_BLOCK;
const EMPTY = Object.freeze([]);
const resolvers = [];
const overhang = [];

function resolverFor(id) {
    const def = getBlockDefinition(getBlockTypeById(id));
    if (!def) return EMPTY;
    if (def.torch || shapeInfo(id) || def.model === 'chest' || def.model === 'structure') return objectSelectionBoxes;
    // Rośliny zanurzone mają równocześnie własny model i taflę wody.
    if (def.model === 'riverPlant' || def.model === 'cross' || def.model === 'flat') return plantSelectionBoxes;
    if (isLiquidId(id)) return EMPTY;
    return FULL_CELL;
}

// Współrzędne lokalne względem właściciela modelu. Części wystające za
// komórkę wciąż należą do tego samego bloku podczas kopania i stawiania.
export function cellBoxes(world, id, x, y, z) {
    if (!id) return EMPTY;
    const resolver = resolvers[id] ??= resolverFor(id);
    return typeof resolver === 'function' ? resolver(world, id, x, y, z) ?? EMPTY : resolver;
}

export function mayOverhang(id) {
    return !!id && (overhang[id] ??= !!(objectMayOverhang(id) || plantMayOverhang(id)));
}
