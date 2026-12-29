import { createPixelPlant } from './PixelPlantBuilder.js';

// A palette per colony, from its shaded base to the growing edge.
// All shapes share the plant batch, neutral atlas texel and 1/16 grid.
const pigments = {
    coral_branch: [[0xb54022, 0xf26632, 0xff9a62, 0xffe6ae], [0xca5144, 0xff7855, 0xffb683, 0xffeed1]],
    coral_fan:    [[0xaf385e, 0xe94c6c, 0xff7988, 0xffd0a6], [0xa63052, 0xe44c59, 0xff7663, 0xffbc86]],
    coral_table:  [[0xa65027, 0xdb7626, 0xf5ac38, 0xffdf84], [0xb75e33, 0xe58941, 0xffbf55, 0xffef99]],
    coral_tube:   [[0x50285f, 0x87549e, 0xb879d1, 0xf4b4de], [0x36276a, 0x6b62b8, 0x998de8, 0xe0c2ff]],
    sea_grass:    [[0x21644f, 0x378763, 0x62a856, 0xa2cc64], [0x256146, 0x4a873e, 0x7db349, 0xb9cc60]],
    kelp_stem:    [[0x586629, 0x829531, 0xa2ba40, 0xcece57], [0x53652f, 0x829347, 0xa9b23c, 0xd8c258]],
    kelp_tip:     [[0x6b7224, 0x939f34, 0xbcc346, 0xd7d269], [0x6b7c28, 0x90ad48, 0xc3ca41, 0xdcd363]]
};

export const isKelp = kind => kind === 'kelp_stem' || kind === 'kelp_tip';
export const isMarine = kind => Object.hasOwn(pigments, kind);

function branch({ box }, pick) {
    const tall = 8 + pick(5);
    box(-2, 0, -2, 4, 2, 4, 0);
    box(-1, 1, -1, 2, tall - 1, 2, 1, 3);
    box(0, tall - 1, 0, 1, 2 + pick(3), 1, 2, 3);
    for (let i = 0; i < 4; i++) {
        const elbow = 1 + i + pick(3);
        const reach = 3 + pick(3);
        const rise = 3 + pick(3);
        const offset = pick(2) - 1;
        const sign = i % 2 ? 1 : -1;
        // The elbow and all forks share voxel faces with their parent.
        function sprig(r, y, w, h, color, cap = color) {
            const u = sign > 0 ? r : -r - w;
            if (i < 2) box(u, y, offset, w, h, 2, color, cap);
            else box(offset, y, u, 2, h, w, color, cap);
        }
        sprig(1, elbow, reach - 1, 2, 1);
        sprig(reach - 1, elbow + 1, 2, rise, 2, 3);
        sprig(reach, elbow + rise - 1, 2, 3 + pick(2), 2, 3);
        if (reach > 3) sprig(reach - 3, elbow + 2, 1, 2 + pick(4), 2, 3);
        else sprig(reach - 1, elbow + rise, 1, 2, 2, 3);
    }
}

// A perforated fan with two offset lobes on a woody foot. Missing
// pixels are real holes, so the water and other colonies show through.
function fan({ box, sheet }, pick) {
    box(-1, 0, -1, 2, 4, 2, 0);
    for (const axis of [2, 0]) {
        sheet(axis, 0, ({ rect, pixel }) => {
            const wide = axis === 2;
            const size = wide ? 9 + pick(4) : 5 + pick(4);
            rect(-1, 3, 2, size - 4, 1);
            rect(-1, size - 1, 1, 2 + pick(2), 2);
            for (const sign of [-1, 1]) {
                const u = d => sign > 0 ? d : -d - 1;
                const reach = (wide ? 4 : 2) + pick(3);
                for (let d = 1; d <= reach; d++) {
                    const y = 3 + Math.floor(d * 0.8);
                    const end = Math.max(y + 1, size + 3 - (d === reach ? 2 : 0) - pick(4));
                    rect(u(d), y, 1, 2, 1);
                    if (d % 2 || d === reach) {
                        rect(u(d), y + 1, 1, end - y, 2);
                        pixel(u(d), end, 3);
                    } else {
                        pixel(u(d), Math.min(y + 3, size), 2);
                    }
                }
            }
        });
    }
}

function table({ box }, pick) {
    const height = 6 + pick(5);
    box(-1, 0, -1, 3, height, 3, 0);
    function plate(x, z, y, radius) {
        // A scalloped growing edge, shaded underside and scattered polyps.
        box(x - 1, y - 1, z - 1, 3, 1, 3, 1);
        const clipped = pick(2) ? 1 : -1;
        for (let row = -radius; row <= radius; row++) {
            const span = Math.floor(Math.sqrt((radius + 0.25) ** 2 - row * row));
            const left = span - Number(row === clipped || row === clipped * 2);
            box(x - left, y, z + row, left + span + 1, 1, 1, 3);
            if (Math.abs(row) < radius) box(x - left + 1, y, z + row, left + span - 1, 1, 1, 2);
        }
        for (let i = 0; i < radius; i++) {
            box(x - radius + 2 + pick(2 * radius - 3), y, z - 1 + pick(3), 1, 1, 1, pick(2) ? 3 : 1);
        }
    }
    if (pick(3)) plate(-3, -2, height - 5, 3);
    plate(3, 1 + pick(2), height - 3, 2 + pick(2));
    plate(-2 + pick(3), pick(3) - 1, height, 3 + pick(3));
}

function tubes({ box }, pick) {
    box(-4, 0, -3, 8, 2, 6, 0);
    function tube(x, z, height, size) {
        box(x, 1, z, size, height - 2, size, 1, 0);
        // Recessed mouth: dark interior below four bright rim pieces.
        for (const offset of [0, size - 1]) {
            box(x, height - 2, z + offset, size, 3, 1, 2, 3);
            box(x + offset, height - 2, z + 1, 1, 3, size - 2, 2, 3);
        }
    }
    tube(-4, -3, 8 + pick(5), 4);
    tube(1, -4, 5 + pick(3), 3);
    tube(-3, 2, 4 + pick(3), 3);
    tube(1, 1, 7 + pick(4), 4);
}

function grass({ sheet }, pick) {
    for (const axis of [2, 0]) {
        sheet(axis, pick(3) - 1, ({ leaf, rect, pixel }) => {
            const bend = pick(3) - 1, height = 7 + pick(6);
            leaf(-1, 0, bend, height, 2);
            for (const side of [-1, 1]) {
                leaf(side * 2 - 1, 0, side * (1 + pick(3)), 4 + pick(6), 1 + pick(3));
            }
            rect(-2, 0, 4, 2, 0);
            pixel(-1 + bend, height - 1, 3);
        });
    }
}

function kelp({ box, sheet }, pick, tip) {
    box(-1, 0, -1, 2, tip ? 8 : 16, 2, 0);
    // Flat blades curl outward from opposite sides, changing orientation
    // between segments. Each joint keeps the same square cross section.
    for (const axis of [2, 0]) {
        sheet(axis, 0, ({ rect }) => {
            for (const side of [-1, 1]) {
                const y = tip ? 1 + pick(4) : side < 0 ? 1 + pick(4) : 4 + pick(3);
                const length = tip ? 11 + pick(5) - y : Math.min(15 - y, 7 + pick(6));
                const bend = 3 + pick(3);
                const curl = 1.6 + pick(4) * 0.42;
                const broad = 2 + pick(2);
                let previous = 0;
                for (let i = 0; i < length; i++) {
                    const width = i < 2 ? 2 : i === length - 1 ? 1 : broad;
                    const target = Math.round(bend * Math.sin(i / length * curl));
                    const x = Math.max(previous - width + 1, Math.min(7 - width, previous + 1, target));
                    rect(side > 0 ? x : -x - width, y + i, width, 1, i < 3 ? 1 : i < length - 2 ? 2 : 3);
                    previous = x;
                }
            }
        });
    }
}

export function marineTemplate(kind, variant, pick, linear, joint) {
    const stalk = isKelp(kind);
    const plant = stalk || kind === 'sea_grass';
    const palette = pigments[kind][variant % pigments[kind].length].map(linear);
    const model = createPixelPlant(palette, false, plant ? 160 : 0, 1,
        plant ? ['branch', 'leaf', 'leaf', 'leaf'] : null);
    if (stalk) kelp(model, pick, kind === 'kelp_tip');
    else if (plant) grass(model, pick);
    else if (kind === 'coral_branch') branch(model, pick);
    else if (kind === 'coral_fan') fan(model, pick);
    else if (kind === 'coral_table') table(model, pick);
    else tubes(model, pick);

    const faces = model.finish();
    for (const face of faces) {
        // Thin walls and translucent blades catch scattered skylight even
        // against the sun. Keep each side distinct and the geometry flat.
        if (face.normal[1] === 0) {
            face.normal = [face.normal[0] * 0.6, 0.8, face.normal[2] * 0.6];
        }
        if (!plant) face.weights.fill(0);
        if (stalk) face.weights = face.vertices.map(([x, y, z]) => {
            if (!joint && y === 0) return 0;
            // Equal weight at both ends of a joint keeps the central stem
            // continuous, while the outer edges of blades drift further.
            return 112 + Math.round(300 * (Math.max(Math.abs(x), Math.abs(z)) - 1/16));
        });
    }
    return faces;
}
