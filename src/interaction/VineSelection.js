import { atlasAlphaMask } from '../rendering/PlantDrawData.js';
import { maskHasHoles, opaqueRectangles } from './AlphaRectangles.js';

// Kierunek kolumn i wierszy tekstury na ścianach BoxGeometry.
// [oś normalnej, strona, oś U, zwrot U, oś V, zwrot V, tekstura].
const FACES = [
    [0, 1, 2,-1, 1,-1,'side'], [0, 0, 2, 1, 1,-1,'side'],
    [1, 1, 0, 1, 2, 1,'top'], [1, 0, 0, 1, 2,-1,'bottom'],
    [2, 1, 0, 1, 1,-1,'side'], [2, 0, 0,-1, 1,-1,'side']
];

// Zwykła kratka 1×1 i rozciągnięty wigwam 2×3 używają tych samych UV co
// addShape w mesherze. Wycięcia w siatce, między tyczkami i w liściach
// pozostają pustą przestrzenią również dla promienia.
export function vineSelectionBoxes(boxes, info, definition) {
    const width = info.sprite?.width ?? 1, height = info.sprite?.height ?? 1;
    const size = [width,height,width], offset = [(1-width)/2,0,(1-width)/2];
    const result = [];
    for (const box of boxes) {
        const texture = box[6] ? definition.shapeTextures[box[6]-1] : null;
        const masks = FACES.map(face => atlasAlphaMask(texture ?? definition.textures[face[6]] ?? definition.textures.all));
        if (masks.some(mask => !mask)) return null;
        if (masks.every(mask => !maskHasHoles(mask))) {
            result.push(box.slice(0,6));
            continue;
        }
        for (let i = 0; i < FACES.length; i++) {
            const [axis,positive,u,du,v,dv] = FACES[i];
            const depth = box[axis+3] - box[axis];
            for (const [left,top,right,bottom] of opaqueRectangles(masks[i])) {
                const part = box.slice(0,6);
                part[u] = Math.max(box[u], offset[u] + (du > 0 ? left : 1-right) * size[u]);
                part[u+3] = Math.min(box[u+3], offset[u] + (du > 0 ? right : 1-left) * size[u]);
                part[v] = Math.max(box[v], offset[v] + (dv > 0 ? top : 1-bottom) * size[v]);
                part[v+3] = Math.min(box[v+3], offset[v] + (dv > 0 ? bottom : 1-top) * size[v]);
                if (part[u] >= part[u+3] || part[v] >= part[v+3]) continue;
                if (depth > 2/16) {
                    if (positive) part[axis] = part[axis+3] - 1/64;
                    else part[axis+3] = part[axis] + 1/64;
                }
                result.push(part);
            }
        }
    }
    return result;
}
