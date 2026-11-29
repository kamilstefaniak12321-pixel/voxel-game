// Rzeczywista kolumna: kolejne zajęte przedziały [dół, góra, rodzaj, materiał].
// Góry są wyłączne; odstęp pomiędzy przedziałami to powietrze (np. pod mostem).
// Brak wpisu pozostawia stary słup proceduralny. Ramka ma takie same indeksy jak kafel.
export function layerEdgeIndex(width, boundary, along, axisX) {
    return axisX ? (along + 1) * width + boundary + 1 : (boundary + 1) * width + along + 1;
}

function waterSurfaceAt(column, height, water) {
    for (let i = 0; i < column.length; i += 4) {
        if (column[i + 1] === height && column[i + 2] === water &&
            (i + 4 === column.length || column[i + 4] > height)) return true;
    }
    return false;
}

// Odetnij od każdego boku przedziały zajęte w sąsiedniej kolumnie. Sąsiad
// może mieć ten sam dach i inną podporę pod nim.
function exposedSides(column, neighbour, direction, water, side) {
    let first = 0;
    for (let i = 0; i < column.length; i += 4) {
        const high = column[i + 1], kind = column[i + 2], material = column[i + 3];
        let low = column[i];
        const exposedTop = i + 4 === column.length || column[i + 4] > high;
        const waterTop = kind === water && exposedTop;
        while (first < neighbour.length && neighbour[first + 1] <= low) first += 4;
        for (let n = first; n < neighbour.length && neighbour[n] < high; n += 4) {
            if (neighbour[n] > low) {
                side(low, neighbour[n], kind, material, direction, waterSurfaceAt(neighbour, low, water), false, low);
            }
            low = Math.max(low, neighbour[n + 1]);
            if (low >= high) break;
        }
        if (low < high) {
            side(low, high, kind, material, direction, waterSurfaceAt(neighbour, low, water), waterTop, low);
        } else if (kind !== water && exposedTop && waterSurfaceAt(neighbour, high, water)) {
            // Shader opuszcza taflę odrobinę w dół: zostaje wąski bok brzegu.
            side(high, high, kind, material, direction, true, false, high);
        }
    }
}

function groundTop(column) {
    if (!column.length || column[0] !== 0) return 0;
    let i = 0;
    while (i + 4 < column.length && column[i + 4] === column[i + 1]) i += 4;
    return column[i + 1];
}

// Prostokąty na wspólnym poziomie, z tym samym materiałem i kierunkiem
// (sufit / podłoga). Zwykły najwyższy wierzch obsługuje meshFarTile.
function interiorCaps(layers, cells, emit) {
    const width = cells + 2;
    const levels = new Map();
    function add(x, z, y, kind, material, down) {
        const key = `${y}/${kind}/${material}/${down}`;
        let level = levels.get(key);
        if (!level) {
            level = { y, kind, material, down, positions: new Set() };
            levels.set(key, level);
        }
        level.positions.add(z * cells + x);
    }
    for (let z = 0; z < cells; z++) {
        for (let x = 0; x < cells; x++) {
            const column = layers[(z + 1) * width + x + 1];
            if (!column) continue;
            for (let i = 0; i < column.length; i += 4) {
                const low = column[i], high = column[i + 1], kind = column[i + 2], material = column[i + 3];
                if (low > 0 && (i === 0 || column[i - 3] < low)) add(x, z, low, kind, material, true);
                if (i + 4 < column.length && column[i + 4] > high) add(x, z, high, kind, material, false);
            }
        }
    }
    for (const { y, kind, material, down, positions } of levels.values()) {
        for (const index of positions) {
            const x = index % cells, z = Math.floor(index / cells);
            let endX = x + 1;
            while (endX < cells && positions.has(z * cells + endX)) endX++;
            let endZ = z + 1;
            rows: for (; endZ < cells; endZ++) {
                for (let xx = x; xx < endX; xx++) {
                    if (!positions.has(endZ * cells + xx)) break rows;
                }
            }
            for (let zz = z; zz < endZ; zz++) {
                for (let xx = x; xx < endX; xx++) positions.delete(zz * cells + xx);
            }
            emit(x, z, endX, endZ, y, kind, material, down);
        }
    }
}

export function emitFarLayerFaces(layers, cells, spacing, heights, kinds, materialAt, water, cap, sideX, sideZ) {
    interiorCaps(layers, cells, cap);
    const width = cells + 2;
    const empty = [];
    // Proceduralny sąsiad ma dotychczasowy przekrój od ziemi do wierzchu.
    const fallback = (i) => heights[i] > 0 ? [0, heights[i], kinds[i], materialAt(i)] : empty;

    for (const axisX of [true, false]) {
        const emit = axisX ? sideX : sideZ;
        for (let b = 0; b <= cells; b++) {
            const runs = new Map();
            const finish = (run) => emit(b * spacing, run.start * spacing, run.end * spacing,
                run.low, run.high, run.kind, run.direction, run.lowWater, run.material, run.shadowBase, false, run.highWater);
            let t = 0;
            function add(low, high, kind, material, direction, lowWater, highWater, shadowBase) {
                const key = `${low}/${high}/${kind}/${material}/${direction}/${+lowWater}/${+highWater}/${shadowBase}`;
                const run = runs.get(key);
                if (run?.end === t) {
                    run.end++;
                } else {
                    if (run) finish(run);
                    runs.set(key, { start: t, end: t + 1, low, high, kind, material, direction, lowWater, highWater, shadowBase });
                }
            }
            for (; t < cells; t++) {
                const right = layerEdgeIndex(width, b, t, axisX);
                const left = right - (axisX ? 1 : width);
                if (!layers[left] && !layers[right]) continue;
                const a = layers[left] ?? fallback(left);
                const c = layers[right] ?? fallback(right);
                if (b > 0) exposedSides(a, c, 1, water, add);
                if (b < cells) exposedSides(c, a, -1, water, add);
                if (b !== 0 && b !== cells) continue;
                // Fartuch przy łączeniu różnych dokładności dotyczy gruntu.
                // Przedłużenie pomostu w dół zamurowałoby prześwit na brzegu kafla.
                const ground = Math.min(groundTop(a), groundTop(c));
                if (ground === 0) continue;
                const owner = b === 0 ? c : a;
                let i = 0;
                while (owner[i + 1] < ground) i += 4;
                add(ground - (spacing * 2 + 4), ground, owner[i + 2], owner[i + 3],
                    b === 0 ? -1 : 1, false, waterSurfaceAt(owner, ground, water), ground);
            }
            for (const run of runs.values()) finish(run);
        }
    }
}
