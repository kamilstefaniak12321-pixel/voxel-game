import { SEA_LEVEL, WATER_SURFACE } from '../config.js';

// ------------------------------------------------------------
// POZIOM MORZA ŚWIATA NA EKRANIE (od 1.45.0)
//
// Stary teren ma morze na wysokości 48 (SEA_LEVEL w config.js), teren 346
// na 96 (generator.seaLevel). Mgiełka, perspektywa powietrzna, fale
// sztormowe, daleki teren, kula Ziemi z kosmosu i ściana pyłu czytają
// poziom morza świata, który teraz jest wczytany - ustawia go World przy
// tworzeniu (gra albo tło menu; generator bez morza - 48 jak dawniej).
//
// Dwa wspólne uniformy (ten sam obiekt we wszystkich materiałach):
//   seaLevelUniform   - uSeaLevel (viewUniforms.js, chmury),
//   seaSurfaceUniform - uSeaSurface: wierzch tafli morza (WaterWave.js).
// ------------------------------------------------------------

export const seaLevelUniform = { value: SEA_LEVEL };

export const seaSurfaceUniform = { value: SEA_LEVEL + WATER_SURFACE };


export function worldSeaLevel() {

    return seaLevelUniform.value;

}


export function setWorldSeaLevel(level) {

    const value = Number.isFinite(level) ? level : SEA_LEVEL;

    seaLevelUniform.value = value;
    seaSurfaceUniform.value = value + WATER_SURFACE;

    return value;

}
