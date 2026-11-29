// Kontrolowane przekroje rzeczywistej siatki dalekiego terenu. Szerokość
// prześwitu, sufity i ściany sprawdzamy w buforach przekazywanych do WebGL.
import assert from 'node:assert/strict';
import { createMeshScratch, kindIndex, KINDS, meshFarTile } from '../src/world/farSamples.js';
import { surfaceMaterialId, SURFACE_MATERIAL_COUNT } from '../src/rendering/SurfaceMaterials.js';

const water = kindIndex('water'), rock = kindIndex('rock'), grass = kindIndex('grass');
const stone = surfaceMaterialId('stone'), oak = surfaceMaterialId('oak_planks'), liquid = surfaceMaterialId('water');
const palette = new Uint8Array(KINDS.length * 9).fill(40);
const albedo = new Uint8Array(SURFACE_MATERIAL_COUNT * 18).fill(100);
albedo.fill(199, oak * 18 + 9, oak * 18 + 12); // łatwy do rozpoznania spód deski

function fixture(size, profile, spacing = 1, layered = true) {
    const width = size + 2, length = width * width;
    const heights = new Int16Array(length), kinds = new Uint8Array(length), materials = new Uint16Array(length);
    const layers = new Array(length);
    for (let z = -1; z <= size; z++) {
        for (let x = -1; x <= size; x++) {
            const i = (z + 1) * width + x + 1;
            const column = profile(x, z);
            const top = column?.length ? column.slice(-4) : [0, column ? 0 : 64, rock, stone];
            heights[i] = top[1]; kinds[i] = top[2]; materials[i] = top[3];
            layers[i] = column;
        }
    }
    return meshFarTile(heights, kinds, size, spacing, palette, createMeshScratch(size), materials, albedo, layered ? layers : null);
}

// Ściana o danej normalnej i płaszczyźnie, zawierająca punkt w swoim wnętrzu.
function faceAt(mesh, axis, direction, point) {
    const { positions, normals } = mesh;
    for (let i = 0; i < positions.length; i += 16) {
        if (normals[i + axis] !== direction * 127 || positions[i + axis] !== point[axis]) continue;
        let contains = true;
        for (let d = 0; d < 3; d++) {
            if (d === axis) continue;
            const corners = [positions[i + d], positions[i + d + 4], positions[i + d + 8], positions[i + d + 12]];
            if (point[d] <= Math.min(...corners) || point[d] >= Math.max(...corners)) contains = false;
        }
        if (contains) return i;
    }
    return -1;
}

const river = [0, 58, rock, stone, 58, 64, water, liquid];
const span = [...river, 75, 76, grass, oak];
const support = [0, 58, rock, stone, 58, 76, grass, oak];
function bridge(filled, dx = 0, dz = 0) {
    return (x, z) => {
        x -= dx;
        z -= dz;
        if (x < 2 || x > 13 || z < 6 || z > 8) return undefined;
        return filled || x === 2 || x === 13 ? support : span;
    };
}
const open = fixture(16, bridge(false)), wall = fixture(16, bridge(true));
assert.equal(faceAt(open, 2, -1, [6.5, 70.5, 6]), -1, 'Pomost ma prześwit od przodu');
assert.equal(faceAt(open, 2, 1, [6.5, 70.5, 9]), -1, 'Pomost ma prześwit od tyłu');
assert.notEqual(faceAt(wall, 2, -1, [6.5, 70.5, 6]), -1, 'Pełny mur zachowuje przednią ścianę');
assert.notEqual(faceAt(open, 2, -1, [2.5, 70.5, 6]), -1, 'Podpora zachowuje przednią ścianę');
assert.notEqual(faceAt(open, 0, 1, [3, 70.5, 7.5]), -1, 'Bok podpory w otworze przy identycznych wysokościach pomostu');
const underside = faceAt(open, 1, -1, [7.5, 75, 7.5]);
assert.notEqual(underside, -1, 'Widoczny spód pomostu');
assert.equal(open.surfaceAlbedo[underside], 199);
assert.ok(open.colors[underside] > 150, 'Klasyczny materiał spodu drewnianego pomostu zachowuje kolor desek');
assert.ok(open.shadowIndices.includes(underside / 4), 'Pomost rzuca cień');
const waterTop = faceAt(open, 1, 1, [7.5, 64, 7.5]);
assert.notEqual(waterTop, -1, 'Tafla pozostaje widoczna pod przęsłem');
assert.equal(open.colors[waterTop + 3], 0, 'Shader otrzymuje znacznik wysokości tafli');
assert.equal(open.shadowIndices.includes(waterTop / 4), false, 'Cień nie zawiera tafli rzeki');
assert.equal(faceAt(open, 1, -1, [7.5, 58, 7.5]), -1, 'Na styku dna i wody nie ma wewnętrznego sufitu');

const edge = fixture(16, bridge(false, 0, -7));
assert.equal(faceAt(edge, 2, -1, [6.5, 70.5, 0]), -1, 'Fartuch na krawędzi kafla nie zasłania prześwitu');
assert.notEqual(faceAt(edge, 1, -1, [7.5, 75, .5]), -1);
const mixed = fixture(2, x => x === 0 ? [0, 28, rock, stone, 60, 64, grass, oak] : undefined);
assert.notEqual(faceAt(mixed, 0, -1, [1, 40.5, .5]), -1, 'Proceduralny słup tworzy widoczną ścianę wewnątrz sąsiedniego otworu');
const voidTile = fixture(2, () => []);
assert.equal(voidTile.indices.length, 0, 'Całkowicie wybrany grunt nie dostaje sztucznej podłogi');

const coarseA = fixture(16, bridge(false), 4, false), coarseB = fixture(16, bridge(true), 4, false);
assert.deepEqual(coarseA, coarseB, 'Jednowarstwowa ścieżka nadal może obsłużyć najdalszy pas');
const dense = fixture(32, (x, z) => {
    const intervals = [];
    for (let layer = 0; layer < 6; layer++) {
        const y = 4 + layer * 8 + ((x + z) & 1) * 3;
        intervals.push(y, y + 1, grass, oak);
    }
    return intervals;
});
assert.ok(dense.positions.length / 4 > 65535, 'Próba przekracza oryginalny rozmiar bufora');
assert.ok(dense.indices instanceof Uint32Array && dense.shadowIndices instanceof Uint32Array);
assert.equal(dense.indices.at(-1), dense.positions.length / 4 - 1, 'Indeksy nie zawijają się do początkowych wierzchołków');
assert.equal(dense.shadowIndices.at(-1), dense.indices.at(-1));
for (let i = 0; i < dense.normals.length; i += 4) {
    assert.ok([dense.normals[i], dense.normals[i + 1], dense.normals[i + 2]].some(v => Math.abs(v) === 127));
}
console.log(`OK: warstwowy horyzont — most, sąsiedni grunt, szew kafli, woda i jej cień, pełna pustka, ${dense.positions.length / 4} wierzchołków w próbie 32-bitowej.`);
