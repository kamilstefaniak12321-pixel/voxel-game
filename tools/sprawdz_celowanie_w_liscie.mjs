// node tools/sprawdz_celowanie_w_liscie.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getBlockId } from '../src/blocks/BlockRegistry.js';
import { plantSelectionBoxes } from '../src/interaction/PlantSelection.js';
import { registerPlaneModel, getPlaneModelFaces } from '../src/rendering/PlaneModelGeometry.js';
import { plantTransform } from '../src/rendering/RiverPlantGeometry.js';
import { setPlantDrawData, setPlantMaskReader } from '../src/rendering/PlantDrawData.js';

const id = getBlockId('fern');
const draw = [];
setPlantDrawData(draw);
const cell = [3, 5, 6];
const pose = plantTransform(...cell);
const inside = (boxes, [x, y, z]) => {
    const p = [pose.x + x * pose.cos - z * pose.sin, y, pose.z + x * pose.sin + z * pose.cos];
    return boxes.some(box => p.every((v, k) => box[k] <= v + 1e-8 && v <= box[k + 3] + 1e-8));
};

// Niezależny wzorzec z trójkątów 0-2-1 i 1-2-3, zgodny z siatką chunka.
function point([a,b,c,d], u, v) {
    return a.map((n,k) => u + v <= 1
        ? (1-u-v)*n + u*b[k] + v*c[k]
        : (1-v)*b[k] + (1-u)*c[k] + (u+v-1)*d[k]);
}

function sample(kind, mask) {
    draw[id] = { riverPlant: { kind } };
    setPlantMaskReader(() => mask);
    const result = plantSelectionBoxes(null, id, ...cell);
    assert.equal(result, plantSelectionBoxes(null, id, ...cell), 'Ponowne użycie pudełek');
    return result;
}

function patch(vertices, mask, flip = false) {
    const kind = 'plane:test-lisc';
    const faces = getPlaneModelFaces(kind, pose.variant);
    const u = Number(flip);
    faces.splice(0, faces.length, { vertices, uv: [[u,0],[1-u,0],[u,1],[1-u,1]], texture: 'leaf' });
    return sample(kind, mask);
}
const mask = (w,h,x,y) => {
    const pixels = new Uint8Array(w*h);
    pixels[x+y*w] = 1;
    return { width:w, height:h, pixels };
};

const blade = [[-.4,1,0],[.4,1,0],[-.08,0,-.2],[.08,0,.2]];
const base = patch(blade, mask(16, 16, 15, 15));
assert.ok(inside(base, blade[3]), 'Skręcony prawy dolny narożnik');
assert.ok(!inside(base, [.72,0,-.2]), 'Niewidoczny narożnik równoległoboku');
assert.ok(!inside(base, blade[2]) && !inside(base, blade[1]), 'Przezroczyste brzegi');
const mirrored = patch(blade, mask(16, 16, 15, 15), true);
assert.ok(inside(mirrored, blade[2]) && !inside(mirrored, blade[3]), 'Lustrzane UV');

// Przekątna przecina środek wycinka, jego cztery narożniki są niżej.
const crease = [[-.2,.65,0],[.2,.65,.42],[-.2,0,.42],[.2,0,0]];
const boxes = patch(crease, mask(6, 8, 3, 3));
assert.ok(inside(boxes, point(crease,.56,.44)), 'Załamanie wewnątrz wycinka');
const smooth = .42 * (.56 ** 2 + .44 ** 2);
assert.ok(!inside(boxes, [.024,.364,smooth]), 'Bez wygładzania zgięcia');

let count = 0;
for (const name of ['paproc', 'krotka-trawa', 'mak']) {
    const path = new URL('../assets/models/rosliny/' + name + '/model.json', import.meta.url);
    const spec = JSON.parse(readFileSync(path, 'utf8')).etapy.at(-1).polrealistyczny;
    const kind = 'plane:test-' + name;
    registerPlaneModel(kind, spec, name);
    const boxes = sample(kind, null);
    for (const face of getPlaneModelFaces(kind, pose.variant)) {
        for (let x=0; x<=12; x++) for (let y=0; y<=12; y++) {
            assert.ok(inside(boxes, point(face.vertices,x/12,y/12)), name + ' — karta poza zasięgiem');
            count++;
        }
    }
}
assert.ok(count > 0);
console.log('OK: celowanie w liście, obie strony kart, maski i zgięcia, ' + count + ' punktów.');
