import { SEA_LEVEL, LEGACY_TERRAIN_HEIGHT } from '../../config.js';

import * as LEGACY from './TerrainShape.js';
import * as TALL from './TerrainShapeTall.js';
import * as ALPINE from './TerrainShapeAlpine.js';

// ------------------------------------------------------------
// PROFILE TERENU REALISTYCZNEGO (od 1.45.0)
//
// Generator realistyczny (RealisticGenerator.js) i jego części (Geology,
// Biomes, Rivers, Forests) czytają liczby kształtu terenu z jednego
// obiektu - generator.shape:
//   'legacy' - stary teren (TerrainShape.js): morze 48, góry do 128,
//   'tall'   - teren 346 (TerrainShapeTall.js): morze 96, góry do ok. 320;
//              liczby, których tam nie ma, są ze starego terenu,
//   'alpine' - rozległe pasma (TerrainShapeAlpine.js) na bazie 'tall'.
// Oprócz liczb profil ma:
//   SEA_LEVEL, TOP       - poziom morza i górną granicę terenu (y świata),
//   toLegacy(above)      - wysokość nad morzem w skali starego terenu
//                          (granice biomów, lasu, skał, śniegu, klimatu),
//   fromLegacy(above)    - odwrotnie.
// Stary teren nie przelicza niczego - jego światy zostają blok w blok
// takie same (test: tools/sprawdz_swiat_346.mjs).
// ------------------------------------------------------------

// Obiekty z liczbami, które teren 346 zmienia pole po polu.
const NESTED = ['SCALES', 'HILLS', 'DUNES', 'STRATA', 'LEPIDOLITE', 'PLANTS', 'BIOME_SHAPE', 'FORESTS'];

// Tego teren 346 nie może zmienić: Rivers.js liczy z tych liczb stałe
// modułu (rozmiar kratki, zasięgi szukania).
const FIXED = ['RIVERS'];


const identity = (above) => above;


// Odcinkami liniowe przeliczenie wg par [x, y] (rosnących); poza parami -
// dalej skrajnym odcinkiem.

function piecewise(points, from, to) {

    return (value) => {

        let i = 1;

        while (i < points.length - 1 && value > points[i][from]) i++;

        const a = points[i - 1];
        const b = points[i];

        return a[to] + (value - a[from]) * (b[to] - a[to]) / (b[from] - a[from]);

    };

}


function build(overrides) {

    const shape = { ...LEGACY };

    for (const [key, value] of Object.entries(overrides)) {

        if (FIXED.includes(key)) {
            throw new Error(`Profil terenu nie może zmieniać ${key}`);
        }

        shape[key] = NESTED.includes(key) ? Object.freeze({ ...LEGACY[key], ...value }) : value;

    }

    shape.toLegacy = shape.ALTITUDE ? piecewise(shape.ALTITUDE, 0, 1) : identity;
    shape.fromLegacy = shape.ALTITUDE ? piecewise(shape.ALTITUDE, 1, 0) : identity;

    return Object.freeze(shape);

}


export const TERRAIN_SHAPES = {

    legacy: build({ SEA_LEVEL, TOP: LEGACY_TERRAIN_HEIGHT }),

    tall: build(TALL),
    alpine: build(ALPINE)

};


export function terrainShape(name) {

    const shape = TERRAIN_SHAPES[name];

    if (!shape) {
        throw new Error(`Nieznany profil terenu: ${name}`);
    }

    return shape;

}
