// Pokrój nowych drzew. Kierunek lepszego dostępu do światła i okółki
// losujemy dla całej rośliny. Sąsiednie konary rozwijają się podobnie,
// a postrzępienie samego brzegu liści zostaje w TreeBuilder.blob.

const TURN = Math.PI * 2;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

// Świerk ma luźne, opadające końce gałęzi. Jodła ma bardziej zwarte,
// poziome okółki i krótki, spłaszczony wierzchołek.
export function evergreen(tree, base, top, radius, centre = 0) {
    const fir = tree.species === 'fir', random = tree.growth;
    const phase = random() * TURN;
    const taper = 0.77 + random() * 0.36;
    const span = top - base;
    let tier = 0;
    for (let y = base; y <= top; y++) {
        const t = (y - base) / span;
        const width = fir ? (t < 0.12 ? 0.7 + t * 2.5 : 1 - (t - 0.12) * 0.84) : 1 - t;
        const r = Math.max(0.9, radius * width ** taper + (fir ? 0 : 0.55));
        const core = Math.max(1, r * (fir ? 0.56 : 0.51));
        tree.disk(centre, y, centre, core, core <= 1.15 ? 0.08 : 0.32);
        if (tier-- > 0 || r < 1.35) continue;

        tier = random() < (fir ? 0.83 : 0.61) ? 1 : 2;
        const count = Math.floor(3.2 + r * 0.64 + random() * 1.8);
        for (let i = 0; i < count; i++) {
            const angle = phase + y * GOLDEN_ANGLE + TURN * (i + random() * 0.41) / count;
            const length = r * Math.min(fir ? 1.06 : 1.19, tree.spread(angle)) * (0.82 + random() * 0.19);
            const x = Math.cos(angle) * length, z = Math.sin(angle) * length;
            const tip = y - (!fir && length > 2 && random() < 0.7 ? 1 : 0);
            if (length > 2.25) tree.branch(centre, y, centre, centre + x * 0.48, y, centre + z * 0.48);
            const w = 0.83 + r * 0.19;
            tree.blob(centre + x * 0.63, y + 0.22, centre + z * 0.63, w, 1.23, w, 0.58, 0.76);
            const steps = Math.ceil(length);
            for (let j = 1; j <= steps; j++) tree.leaf(centre + x * j / steps, y, centre + z * j / steps);
            tree.leaf(centre + x, tip, centre + z);
            if (tip < y) tree.leaf(centre + x * 0.8, tip, centre + z * 0.8);
        }
    }
}

// Rozłożyste drzewa z przewodnikiem. Dolne gałęzie wyrastają z różnych
// wysokości, na końcach rozdzielają się na mniejsze pędy poszukujące światła.
export function broadleaf(tree, cx, cy, cz, radius, tall) {
    const random = tree.growth;
    const birch = tree.species === 'birch', linden = tree.species === 'linden';
    const phase = random() * TURN;
    const limbs = Math.floor((birch ? 4 : 6) + random() * 3);
    const core = radius * (birch ? 0.97 : 0.77);
    tree.blob(cx, cy, cz, core, tall, core, 0.6, birch ? 0.58 : 0.69);
    for (let i = 0; i < limbs; i++) {
        const t = (i + random()) / limbs;
        const angle = phase + i * GOLDEN_ANGLE + random() * 0.56;
        const length = radius * tree.spread(angle) * (0.67 - (linden ? 0.24 : 0.1) * t);
        const x = cx + Math.cos(angle) * length, z = cz + Math.sin(angle) * length;
        const y = cy + (t - 0.54) * tall * (birch ? 1.24 : 0.94);
        const from = Math.round(y - 1 - random() * (linden ? 2 : 1));
        // Brzoza może mieć przesunięty pień. Punkt zaczepienia musi
        // pozostać na jego właściwej części, również pod załamaniem.
        const onLeader = tree.cells.get(tree.key(cx, from, cz))?.[3] === tree.parts.log;
        if (!birch || i === 1 || i === 3) {
            const bx = cx + (x - cx) * 0.7, bz = cz + (z - cz) * 0.7;
            tree.branch(onLeader ? cx : 0, from, onLeader ? cz : 0, bx, y, bz);
            enclose(tree, bx, y, bz);
        }
        const r = Math.max(1.33, radius * (0.42 + random() * 0.16));
        tree.blob(x, y + 0.2, z, r, r * (linden ? 1.26 : birch ? 1.19 : 1), r, 0.59, birch ? 0.61 : 0.66);
        if (birch && i < limbs - 1 && random() < 0.82) {
            const dx = x + Math.cos(angle) * 0.73, dz = z + Math.sin(angle) * 0.73;
            const drop = 2 + Math.floor(random() * 2);
            tree.leaf(x, y, z);
            for (let j = 0; j < drop; j++) tree.leaf(dx, y - j, dz);
        }
    }
}

// Ostatni pełny blok drewna jest schowany wewnątrz kępy. Na zewnątrz
// sięgają już tylko drobne ulistnione pędy.
function enclose(tree, x, y, z) {
    x = Math.round(x);
    y = Math.round(y);
    z = Math.round(z);
    tree.leaf(x + 1, y, z);
    tree.leaf(x - 1, y, z);
    tree.leaf(x, y, z + 1);
    tree.leaf(x, y, z - 1);
    tree.leaf(x, y + 1, z);
    tree.leaf(x, y - 1, z);
}

// Rozwidlenie boczne dębu lub sosny. Odrost biegnie od istniejącego
// konaru i niesie mniejszą, niżej osadzoną kępę.
export function fork(tree, x, y, z, angle, r) {
    const random = tree.growth;
    const pine = tree.species === 'pine';
    enclose(tree, x, y, z);
    if (random() > 0.61) return;
    const side = angle + (random() < 0.5 ? -1 : 1) * (0.95 + random() * 0.65);
    const reach = r * (0.65 + random() * 0.43);
    const ex = x + Math.cos(side) * reach, ez = z + Math.sin(side) * reach;
    const ey = y + random() * 1.2 - (pine ? 0.65 : 0.12);
    if (!pine && reach > 2.2) {
        const bx = (ex + x) / 2, bz = (ez + z) / 2;
        tree.branch(x, y, z, bx, ey, bz);
        enclose(tree, bx, ey, bz);
    }
    tree.blob(ex, ey + 0.16, ez, r * 0.71, pine ? 1.34 : r * 0.75, r * 0.71, 0.65, 0.72);
}

// Dla trzech rysunków warstwowych zachowujemy skalę, położenie
// rozwidlenia i liczbę owoców z katalogu. Układ gałęzi jest wyznaczany
// indywidualnie, także dla dwóch drzew o identycznym rozmiarze.
const outlines = new WeakMap();
function outline(cells) {
    if (outlines.has(cells)) return outlines.get(cells);
    let radius = 0, top = 0, base = Infinity, fruit = 0;
    for (const [x, y, z, char] of cells) {
        radius = Math.max(radius, Math.abs(x), Math.abs(z));
        top = Math.max(top, y);
        if (x || z) base = Math.min(base, y);
        if (char === 'O') fruit++;
    }
    const result = { radius, top, base, fruit };
    outlines.set(cells, result);
    return result;
}

export function orchard(tree, cells, fruitType) {
    const { radius, top, base, fruit } = outline(cells);
    const random = tree.growth;
    const willow = tree.species === 'wierzba', alder = tree.species === 'olcha';
    const forkY = willow ? base + 1 : base;
    const cy = (top + forkY) / 2;
    const depth = top - cy;
    const core = radius * (willow ? 0.74 : 0.69);
    tree.trunk(0, 0, 0, alder ? top - 2 : forkY);
    tree.blob(0, cy, 0, core, depth + 0.45, core, 0.71, 0.75);
    tree.leaf(0, top, 0);
    const phase = random() * TURN;
    const limbs = Math.floor(radius + (alder ? 4 : willow ? 3 : 1.6) + random() * 2);
    for (let i = 0; i < limbs; i++) {
        const t = (i + random()) / limbs;
        const angle = phase + GOLDEN_ANGLE * i + random() * 0.51;
        const length = radius * tree.spread(angle) * (alder ? 0.77 - 0.35 * t : 0.55 + random() * 0.24);
        const x = Math.cos(angle) * length, z = Math.sin(angle) * length;
        const y = alder ? base + 1 + t * (top - base - 3) : cy - 1 + random() * 1.27;
        const from = alder ? y - 1 : forkY - (random() < 0.37 ? 1 : 0);
        tree.branch(0, from, 0, x, y, z);
        enclose(tree, x, y, z);
        const r = Math.max(1.36, radius * (0.42 + random() * 0.13));
        const h = Math.min(top - y - 0.36, alder ? depth * 0.54 : depth * 0.94);
        tree.blob(x, y + 0.36, z, r, Math.max(1, h), r, 0.71, 0.74);
        if (!willow) continue;

        // Prześwity między wiązkami zwisających witek. Każda zaczyna
        // się w istniejącym liściu, a nie w powietrzu obok korony.
        for (let j = -2; j <= 2; j++) {
            const a = angle + j * 0.43;
            const dx = Math.round(x + Math.cos(a) * r * 0.75);
            const dz = Math.round(z + Math.sin(a) * r * 0.75);
            let start = Math.round(y + 1);
            while (start >= forkY && !tree.has(dx, start, dz)) start--;
            const floor = 1 + Math.floor(random() * 4);
            if (start >= forkY) for (let k = start - 1; k >= floor; k--) tree.leaf(dx, k, dz);
        }
    }
    if (fruit) {
        const outside = [];
        for (const cell of tree.cells.values()) {
            const [x, y, z, type] = cell;
            if (type !== tree.parts.leaves) continue;
            if (!tree.has(x, y - 1, z) || !tree.has(x + Math.sign(x), y, z + Math.sign(z))) outside.push(cell);
        }
        for (let i = 0; i < fruit && i < outside.length; i++) {
            const index = i + Math.floor(random() * (outside.length - i));
            outside[index][3] = fruitType;
            outside[index] = outside[i];
        }
    }
}
