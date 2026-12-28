import { getBlockDefinition, getBlockId, getBlockTypeById } from '../blocks/BlockRegistry.js';
import { chestFacing, isChestId } from '../blocks/chest.js';
import { getTorchInfo } from '../blocks/torches.js';
import { shapeInfo } from '../blocks/woodShapes.js';
import { woodpileBoxes } from '../game/WoodpileState.js';
import { CAMPFIRE_LOGS } from '../rendering/CampfireGeometry.js';
import { ASH_OUTLINE, COAL_POSITIONS, COAL_SIZE, KINDLING_STICKS, KINDLING_SIZE, TINDER_SIZE, POT_PARTS, potHeight } from '../rendering/CampfireLayout.js';
import { CHEST_BOUNDS, CHEST_HINGE, CHEST_PART_BOXES } from '../rendering/ChestGeometry.js';
import { maskRevision } from '../rendering/PlantDrawData.js';
import { torchSelectionBoxes } from '../rendering/TorchGeometry.js';
import { connectMask, rotateBox, shapeBoxes, pebbleVariant } from '../world/ShapeBoxes.js';
import { vineSelectionBoxes } from './VineSelection.js';

const CAMPFIRE = getBlockId('campfire'), WOODPILE = getBlockId('woodpile');
const closedChests = new Map(), raisedChests = new Map(), shapes = new Map();
let atlasRevision = -1;
const boxAt = (x, y, z, w, h, d) => [x - w/2, y - h/2, z - d/2, x + w/2, y + h/2, z + d/2];
const chestProtrusions = CHEST_PART_BOXES.filter(({box}) => CHEST_BOUNDS.min.some((low, axis) =>
    box[axis] < low || box[axis + 3] > CHEST_BOUNDS.max[axis]));

function chestBoxes(facing, angle) {
    if (!angle) {
        if (!closedChests.has(facing)) closedChests.set(facing, [
            [...CHEST_BOUNDS.min, ...CHEST_BOUNDS.max],
            ...chestProtrusions.map(({box}) => rotateBox(box, facing))
        ]);
        return closedChests.get(facing);
    }
    if (raisedChests.get(facing)?.angle === angle) return raisedChests.get(facing).boxes;
    const boxes = [], c = Math.cos(angle), s = Math.sin(angle), hy = CHEST_HINGE.y, hz = CHEST_HINGE.z + .5;
    for (const {part, box} of CHEST_PART_BOXES) {
        if (part === 'body') { boxes.push(rotateBox(box, facing)); continue; }
        // Pochylone wieko dzielimy wzdłuż głębokości, aby można było trafić pod nie.
        const [x0, y0, z0, x1, y1, z1] = box;
        const slices = Math.ceil((z1 - z0) * 8);
        for (let i = 0; i < slices; i++) {
            const slice = [x0, Infinity, Infinity, x1, -Infinity, -Infinity];
            for (const y of [y0, y1]) for (const end of [i, i + 1]) {
                const z = z0 + (z1 - z0) * end / slices;
                const ry = hy + (y - hy) * c - (z - hz) * s, rz = hz + (y - hy) * s + (z - hz) * c;
                slice[1] = Math.min(slice[1], ry); slice[2] = Math.min(slice[2], rz);
                slice[4] = Math.max(slice[4], ry); slice[5] = Math.max(slice[5], rz);
            }
            boxes.push(rotateBox(slice, facing));
        }
    }
    raisedChests.set(facing, {angle, boxes});
    return boxes;
}

function logBox(log, mesh) {
    // Podczas krótkiego opadania i zwęglania stosujemy bieżącą pozę modelu.
    const m = mesh?.matrix.elements;
    const c = Math.cos(log.rotation), s = Math.sin(log.rotation);
    const result = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const [x,y,z] of log.corners) {
        const point = m ? [.5 + m[0]*x + m[4]*y + m[8]*z + m[12], m[1]*x + m[5]*y + m[9]*z + m[13], .5 + m[2]*x + m[6]*y + m[10]*z + m[14]]
            : [.5 + log.position[0] + c*x + s*z, log.position[1] + y, .5 + log.position[2] - s*x + c*z];
        for (let a = 0; a < 3; a++) {
            result[a] = Math.min(result[a], point[a]);
            result[a + 3] = Math.max(result[a + 3], point[a]);
        }
    }
    return result;
}

const logs = CAMPFIRE_LOGS.map(log => ({...log,
    corners: [...new Map(log.faces.flatMap(f => f.vertices).map(p => [p.toString(), p])).values()]
}));
const restingLogs = logs.map(log => logBox(log));
const restingStacks = Array.from({length: logs.length + 1}, (_, count) => restingLogs.slice(0, count));
// Przekrój schodkowego wielokąta popiołu. ExtrudeGeometry obraca go o -90° wokół X.
const ashBoxes = [];
for (const y of [...new Set(ASH_OUTLINE.map(p => p[1]))].sort((a,b) => a-b)) {
    const edges = ASH_OUTLINE.map(([x0,y0], i) => {
        const [x1,y1] = ASH_OUTLINE[(i + 1) % ASH_OUTLINE.length];
        return x0 === x1 && Math.min(y0,y1) <= y && Math.max(y0,y1) > y ? x0 : null;
    }).filter(x => x !== null);
    if (!edges.length) continue;
    const next = Math.min(...ASH_OUTLINE.map(p => p[1]).filter(h => h > y));
    ashBoxes.push([.5+Math.min(...edges)/16, 0, .5-next/16, .5+Math.max(...edges)/16, 1/16, .5-y/16]);
}
const coals = COAL_POSITIONS.map(([x,z], i) => {
    const [w,h,d] = COAL_SIZE;
    return boxAt(.5+x/16, 3/32, .5+z/16, i % 3 === 1 ? d : w, h, i % 3 === 1 ? w : d);
});
const kindling = KINDLING_STICKS.map(([x,y,z,lean]) => {
    const [w,h,d] = KINDLING_SIZE, c = Math.cos(lean), s = Math.sin(lean);
    return Array.from({length: 4}, (_, i) => {
        const along = ((i + .5) / 4 - .5) * w;
        return boxAt(.5+x+along*c, y+along*s, .5+z, w/4*c+h*Math.abs(s), w/4*Math.abs(s)+h*c, d);
    });
});
const tinder = boxAt(.5,.27,.5,...TINDER_SIZE);
const emberBed = [...ashBoxes, ...coals];
function campfireBoxes(fire, view) {
    if (!fire) return restingStacks[1];
    const ash = fire.ash || fire.phase === 'collapsing';
    const extras = ash || fire.tinder || fire.kindling || fire.pot;
    if (!fire.logs.length && ash && !fire.tinder && !fire.kindling && !fire.pot) return emberBed;
    let stack = restingStacks[fire.logs.length];
    for (let i = 0; i < fire.logs.length; i++) {
        const mesh = view?.logs[i]?.mesh;
        if (!mesh || (!fire.collapse && mesh.position.y === logs[i].position[1])) continue;
        if (stack === restingStacks[fire.logs.length]) stack = stack.slice();
        mesh.updateMatrix();
        stack[i] = logBox(logs[i], mesh);
    }
    if (!extras) return stack.length ? stack : restingStacks[1];
    const boxes = stack.slice();
    if (ash) boxes.push(...emberBed);
    if (fire.tinder) boxes.push(tinder);
    if (fire.phase === 'unlit') for (let i = 0; i < fire.kindling; i++) boxes.push(...kindling[i]);
    if (fire.pot) {
        const base = view?.potY ?? potHeight(fire);
        for (const [w,h,d,x,y,z] of POT_PARTS) boxes.push(boxAt(.5+x/16,base+y/16,.5+z/16,w/16,h/16,d/16));
    }
    return boxes;
}

export function objectMayOverhang(id) {
    const torch = getTorchInfo(id);
    return (torch && torch.attach !== 'down') || id === CAMPFIRE || isChestId(id) || Boolean(shapeInfo(id)?.sprite);
}

// null oznacza, że blok należy do innej rodziny (roślina, płyn, pełny blok).
export function objectSelectionBoxes(world, id, x, y, z) {
    const info = shapeInfo(id);
    if (info) {
        if (atlasRevision !== maskRevision) {
            shapes.clear();
            atlasRevision = maskRevision;
        }
        const mask = info.kind === 'pebble' ? pebbleVariant(x, z)
            : info.kind === 'fence' && world ? connectMask((a,b,c) => world.getBlockId(a,b,c), x,y,z) : 0;
        const key = id * 16 + mask;
        if (shapes.has(key)) return shapes.get(key);
        const boxes = shapeBoxes(id, 'render', mask);
        if (!boxes) return null;
        if (info.kind.startsWith('vine_')) {
            const cutout = vineSelectionBoxes(boxes, info, getBlockDefinition(getBlockTypeById(id)));
            if (!cutout) return boxes.map(box => box.slice(0,6)); // atlas jest jeszcze wczytywany
            shapes.set(key, cutout);
        }
        else shapes.set(key, boxes.map(box => box.slice(0,6)));
        return shapes.get(key);
    }
    const torch = getTorchInfo(id);
    if (torch) return torchSelectionBoxes(torch.attach, torch.stage);
    if (isChestId(id)) return chestBoxes(chestFacing(getBlockTypeById(id)), world?.getChestLidAngle?.(x,y,z));
    if (id === WOODPILE) {
        const pile = world?.getWoodpileState?.(x,y,z);
        // Puste miejsce stosu pozostaje celem do dokładania kolejnych polan.
        return woodpileBoxes(pile, pile?.coal || pile?.logs.length || 1);
    }
    if (id === CAMPFIRE) return campfireBoxes(world?.getCampfireState?.(x,y,z), world?.getCampfireView?.(x,y,z));
    return null;
}
