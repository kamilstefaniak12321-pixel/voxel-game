import { getBlockDefinition, getBlockTypeById, getBlockId, isOpaqueId } from '../blocks/BlockRegistry.js';
import { getRiverPlantFaces, plantRandom, plantTransform } from '../rendering/RiverPlantGeometry.js';
import { getBushyGrassFaces } from '../rendering/BushyGrassGeometry.js';
import { atlasAlphaMask, maskRevision, plantDrawData, pickRegionalPlant, REGIONAL_SALT } from '../rendering/PlantDrawData.js';
import { getRotationAt, mossCarpetVariant, MOSS_CARPET_TEXTURES } from '../rendering/SurfaceTextureVariants.js';
import { WATER_WAVE_HEIGHT } from '../config.js';
import { maskHasHoles, opaqueRectangles } from './AlphaRectangles.js';

const shortGrass = getBlockId('short_grass'), tallGrass = getBlockId('tall_grass');
const moss = getBlockId('moss_carpet');
const offsets = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
const fullUV = [[0, 0], [1, 0], [0, 1], [1, 1]];
const definitions = new Map(), positioned = new Map();
let templates = new WeakMap(), revision = -1;

function definitionFor(id) {
    if (!definitions.has(id)) {
        const def = getBlockDefinition(getBlockTypeById(id));
        definitions.set(id, ['cross', 'flat', 'riverPlant'].includes(def?.model) ? def : null);
    }
    return definitions.get(id);
}

export function plantMayOverhang(id) {
    const def = definitionFor(id);
    return def?.model === 'cross' || def?.model === 'riverPlant';
}

// Keep thin surfaces easy to hit from the edge. For flat decals this also
// covers the render offset of 0.03 block from their supporting face.
export const FLAT_THICKNESS = 1 / 16;
const EDGE = 1 / 64;

function neighborMask(world, data, x, y, z) {
    const tuft = data?.tuft;
    if (!world?.getBlockId || !(data.carpet || tuft?.coating || tuft?.bracket || tuft?.wide)) return 0;
    const idAt = (dx, dy, dz) => world.getBlockId(x + dx, y + dy, z + dz);
    const solid = (dx, dy, dz) => isOpaqueId(idAt(dx, dy, dz));
    const carpet = (dx, dy, dz) => {
        const shown = world.shownBlockId?.(x + dx, y + dy, z + dz) ?? idAt(dx, dy, dz);
        return definitionFor(shown)?.riverPlant?.carpet === data.carpet;
    };
    let mask = 0;
    if (data.carpet) {
        for (let i = 0; i < 4; i++) {
            const [dx, dz] = offsets[i], bit = 1 << i;
            if (carpet(dx, 0, dz)) mask |= bit;
            else if (solid(dx, 0, dz)) {
                if (carpet(dx, 1, dz)) mask |= bit;
            } else if (solid(0, -1, 0) && !solid(dx, -1, dz)) {
                mask |= carpet(dx, -1, dz) ? bit << 8 : bit << 4;
            }
        }
    } else if (tuft.wide && !tuft.coating && !tuft.bracket) {
        offsets.forEach(([dx, dz], bit) => {
            if (solid(dx, 0, dz)) mask |= 1 << bit;
            if (solid(dx, 1, dz)) mask |= 1 << (bit + 8);
        });
        if (solid(0, 1, 0)) mask |= 1 << 16;
    } else {
        for (let i = 0; i < 4; i++) if (solid(offsets[i][0], 0, offsets[i][1])) mask |= 1 << i;
        if (solid(0, -1, 0)) mask |= 16;
        if (solid(0, 1, 0)) mask |= 32;
    }
    return mask;
}

function axisRange(a, b, c) {
    return [a + Math.min(0, b) + Math.min(0, c), a + Math.max(0, b) + Math.max(0, c)];
}

// ChunkMesher splits plant cards along 1–2. The second triangle adds
// (s + t - 1) times the fourth corner's offset from the parallelogram.
// A patch crossing this crease can also have extrema on the crease itself.
function bentPatch(min, max, a, right, down, offset, s, t, ds, dt) {
    const side = s + t - 1;
    const from = Math.max(0, -side - dt), to = Math.min(ds, -side);
    for (let k = 0; k < 3; k++) {
        const x = right[k], y = down[k], w = offset[k];
        const base = a[k] + s * x + t * y;
        const p = base + w * Math.max(0, side);
        const q = base + ds * x + w * Math.max(0, side + ds);
        const r = base + dt * y + w * Math.max(0, side + dt);
        const last = base + ds * x + dt * y + w * Math.max(0, side + ds + dt);
        min[k] = Math.min(p, q, r, last);
        max[k] = Math.max(p, q, r, last);
        if (from < to) {
            const first = base - side * y + from * (x - y);
            const second = base - side * y + to * (x - y);
            min[k] = Math.min(min[k], first, second);
            max[k] = Math.max(max[k], first, second);
        }
    }
}

// Ignore transparent patches of cards (including large sprites). Each patch
// covers at most two texture pixels on regular cards. Merge nearby occupied
// patches into a few stable boxes, preserving space between stems/branches.
function addFace(bins, vertices, uv, mask) {
    const [a, b, c, d] = vertices;
    const right = b.map((n, i) => n - a[i]), down = c.map((n, i) => n - a[i]);
    // Keep the existing path for sprites and rectangular pixel faces.
    const offset = d && (Math.abs(d[0] - c[0] - right[0]) > 1e-8 ||
        Math.abs(d[1] - c[1] - right[1]) > 1e-8 || Math.abs(d[2] - c[2] - right[2]) > 1e-8)
        ? d.map((n, k) => n - c[k] - right[k]) : null;
    const u = uv[1].map((n, i) => n - uv[0][i]), v = uv[2].map((n, i) => n - uv[0][i]);
    const divisions = (delta, duv) => Math.max(1, Math.ceil(Math.hypot(...delta) * 4),
        mask ? Math.ceil(Math.max(Math.abs(duv[0]) * mask.width, Math.abs(duv[1]) * mask.height) / 2) : 0);
    let nx = divisions(right, u), ny = divisions(down, v);
    if (offset) {
        nx = Math.max(nx, divisions(d.map((n, k) => n - c[k]), u));
        ny = Math.max(ny, divisions(d.map((n, k) => n - b[k]), v));
    }
    const stepX = right.map(n => n / nx), stepY = down.map(n => n / ny);
    const bounds = a.map((n, i) => axisRange(n, stepX[i], stepY[i]));
    const uvBounds = uv[0].map((n, i) => axisRange(n, u[i] / nx, v[i] / ny));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        if (mask) {
            const dx = i * u[0] / nx + j * v[0] / ny, dy = i * u[1] / nx + j * v[1] / ny;
            const left = Math.max(0, Math.floor((uvBounds[0][0] + dx) * mask.width + 1e-8));
            const top = Math.max(0, Math.floor((uvBounds[1][0] + dy) * mask.height + 1e-8));
            const rightEdge = Math.min(mask.width, Math.ceil((uvBounds[0][1] + dx) * mask.width - 1e-8));
            const bottom = Math.min(mask.height, Math.ceil((uvBounds[1][1] + dy) * mask.height - 1e-8));
            let ink = false;
            for (let py = top; py < bottom && !ink; py++) {
                for (let px = left; px < rightEdge; px++) if (mask.pixels[py * mask.width + px]) { ink = true; break; }
            }
            if (!ink) continue;
        }
        const min = [], max = [];
        if (offset) bentPatch(min, max, a, right, down, offset, i / nx, j / ny, 1 / nx, 1 / ny);
        else for (let k = 0; k < 3; k++) {
            const delta = stepX[k] * i + stepY[k] * j;
            min[k] = bounds[k][0] + delta;
            max[k] = bounds[k][1] + delta;
        }
        const bin = (axis) => Math.floor((min[axis] + max[axis]) * 2 + 1e-7) + 32;
        const key = (bin(0) * 64 + bin(1)) * 64 + bin(2);
        const box = bins.get(key);
        if (!box) bins.set(key, [...min, ...max]);
        else for (let k = 0; k < 3; k++) {
            box[k] = Math.min(box[k], min[k]);
            box[k + 3] = Math.max(box[k + 3], max[k]);
        }
    }
}

function plantTemplate(faces, texture) {
    let boxes = templates.get(faces);
    if (boxes) return boxes;
    const bins = new Map();
    for (const face of faces) {
        const mask = face.uv ? atlasAlphaMask(face.texture ?? texture) : null;
        addFace(bins, face.vertices, face.uv ?? fullUV, mask);
    }
    boxes = [...bins.values()];
    templates.set(faces, boxes);
    return boxes;
}

function positionBoxes(boxes, { cos, sin, x, z }, wave) {
    return boxes.map(([x0, y0, z0, x1, y1, z1]) => {
        const ax = x + cos * x0 - sin * z0, bx = x + cos * x1 - sin * z1;
        const az = z + sin * x0 + cos * z0, bz = z + sin * x1 + cos * z1;
        return [Math.min(ax, bx) - EDGE, y0 >= 0 ? Math.max(0, y0 - wave - EDGE) : y0 - wave - EDGE, Math.min(az, bz) - EDGE,
            Math.max(ax, bx) + EDGE, y1 + wave + EDGE, Math.max(az, bz) + EDGE];
    });
}

function crossBoxes(data, def, x, y, z) {
    const { planes = 2, width = .45, height = 1, sprite } = data;
    const cx = .5 + (plantRandom(x,y,z,2) - .5) * .3, cz = .5 + (plantRandom(x,y,z,3) - .5) * .3;
    const radius = sprite ? sprite.width / 2 : width;
    const top = sprite ? sprite.height : height * (.85 + .3 * plantRandom(x,y,z,4));
    const mask = atlasAlphaMask(data.texture ?? def.textures.all);
    if (!mask) { // Atlas still loading, or a headless game.
        const r = Math.min(radius * .58, .48);
        return [[cx-r, 0, cz-r, cx+r, top, cz+r]];
    }
    const angle = plantRandom(x,y,z,1) * Math.PI, bins = new Map();
    for (let i = 0; i < planes; i++) {
        const yaw = angle + i * Math.PI / planes, dx = radius * Math.cos(yaw), dz = radius * Math.sin(yaw);
        addFace(bins, [[cx-dx,top,cz-dz],[cx+dx,top,cz+dz],[cx-dx,0,cz-dz]], fullUV, mask);
    }
    return positionBoxes([...bins.values()], { x: 0, z: 0, cos: 1, sin: 0 }, 0)
        .map(box => { box[1] = Math.max(0, box[1]); box[4] = Math.min(top, box[4]); return box; });
}

// Top-left, top-right and bottom-left exactly as BoxGeometry maps each face.
const mounts = {
    down:  { axis: 1, face: 'top',   corners: [[0,0,0],[1,0,0],[0,0,1]] },
    north: { axis: 2, face: 'front', corners: [[0,1,0],[1,1,0],[0,0,0]] },
    south: { axis: 2, face: 'back',  corners: [[1,1,1],[0,1,1],[1,0,1]] },
    east:  { axis: 0, face: 'left',  corners: [[1,1,0],[1,1,1],[1,0,0]] },
    west:  { axis: 0, face: 'right', corners: [[0,1,1],[0,1,0],[0,0,1]] },
};
const flatCache = new Map();
function flatPoint(corners, turn, u, v) {
    const [s,t] = [[u,v],[v,1-u],[1-u,1-v],[1-v,u]][turn];
    return corners[0].map((n, k) => n + (corners[1][k] - n) * s + (corners[2][k] - n) * t);
}
function decalBoxes(mount, mask, turn, start, end, bottomV = 0) {
    const boxes = [];
    for (const [u0,v0,u1,v1] of opaqueRectangles(mask)) {
        if (v1 <= bottomV) continue;
        const a = flatPoint(mount.corners, turn, u0, Math.max(bottomV, v0)), b = flatPoint(mount.corners, turn, u1, v1);
        const box = [...a.map((n,k) => Math.min(n,b[k])), ...a.map((n,k) => Math.max(n,b[k]))];
        box[mount.axis] = start;
        box[mount.axis + 3] = end;
        boxes.push(box);
    }
    return boxes;
}

function flatBoxes(world, def, id, x, y, z) {
    const { axis, face, corners } = mounts[def.flat.attach];
    const texture = id === moss ? MOSS_CARPET_TEXTURES[mossCarpetVariant(x,y,z)] : def.textures[face] ?? def.textures.all;
    const turn = def.randomRotation?.includes(face) ? getRotationAt(x,y,z) : 0;
    const thick = def.flat.height || FLAT_THICKNESS;
    const mask = atlasAlphaMask(texture);
    const sideMask = mask && def.flat.height ? atlasAlphaMask(def.textures.side ?? def.textures.all) : null;
    const firstSidePixel = sideMask ? Math.floor((1 - thick) * sideMask.height) * sideMask.width : 0;
    const plate = mask && !!def.flat.height && (maskHasHoles(mask) || maskHasHoles(sideMask, firstSidePixel));
    let sides = 0;
    if (plate) for (let i = 0; i < 4; i++) {
        const [dx,dz] = offsets[i];
        const neighbor = world?.shownBlockId?.(x+dx,y,z+dz) ?? world?.getBlockId?.(x+dx,y,z+dz) ?? 0;
        if (!isOpaqueId(neighbor) && (definitionFor(neighbor)?.flat?.height ?? 0) < thick) sides |= 1 << i;
    }
    const key = [id,texture,turn,sides].join(':');
    if (flatCache.has(key)) return flatCache.get(key);
    const end = corners[0][axis] === 1 ? 1 : thick;
    const boxes = decalBoxes(mounts[def.flat.attach], mask, turn, plate ? end - EDGE : end - thick, end);
    if (plate) {
        // Each side uses the bottom rows of the side picture (ChunkMesher.addPlate).
        for (const [i, side] of ['west','north','east','south'].entries()) {
            if (!(sides & (1 << i))) continue;
            // Same outward-facing UV axes as the exposed cube face. The mount
            // lies on the opposite wall of the cell; move just its depth.
            const mount = mounts[side], high = i < 2;
            boxes.push(...decalBoxes(mount, sideMask, 0, high ? 1 - EDGE : 0, high ? 1 : EDGE, 1 - thick));
        }
    }
    flatCache.set(key, boxes);
    return boxes;
}

export function plantSelectionBoxes(world, id, x, y, z) {
    // VoxelRaycast supplies world.shownBlockId, including the seasonal stage.
    const def = definitionFor(id);
    if (!def) return null;
    if (revision !== maskRevision) {
        revision = maskRevision;
        positioned.clear();
        flatCache.clear();
        templates = new WeakMap();
    }
    if (def.model === 'flat') return flatBoxes(world, def, id, x, y, z);
    const draw = plantDrawData[id];
    const river = draw ? draw.riverPlant : def.riverPlant;
    const plain = river ?? draw?.cross ?? def.plant;
    const data = plain.regional ? pickRegionalPlant(plain, world?.habitatAt?.(x,z) ?? 0, plantRandom(x,y,z,REGIONAL_SALT)) : plain;
    const bushy = (id === shortGrass || id === tallGrass) && world?.experiments?.bushyGrass;
    const mask = river && !bushy ? neighborMask(world, data, x,y,z) : 0;
    const key = [id,x,y,z,mask,bushy ? 1 : 0].join(',');
    const hit = positioned.get(key);
    if (hit?.data === data) return hit.boxes;
    let boxes;
    if (river || bushy) {
        const transform = plantTransform(x,y,z, bushy ? null : data.tuft, data.kind);
        const faces = bushy ? getBushyGrassFaces(id === tallGrass, transform.variant, 0)
            : getRiverPlantFaces(data.kind, transform.variant, data.waterlogged, data.tuft, mask);
        const wave = data.kind === 'duckweed' || data.kind === 'lily' ? 3 * WATER_WAVE_HEIGHT : 0;
        boxes = positionBoxes(plantTemplate(faces, data.texture), transform, wave);
    } else boxes = crossBoxes(data, def, x,y,z);
    if (positioned.size >= 256) positioned.delete(positioned.keys().next().value);
    positioned.set(key, { data, boxes });
    return boxes;
}
