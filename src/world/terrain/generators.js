import { TerrainGenerator } from '../TerrainGenerator.js';
import { RealisticGenerator } from './RealisticGenerator.js';
import { TestSiteGenerator } from './TestSiteGenerator.js';

// ------------------------------------------------------------
// TYPY TERENU (GENERATORY)
//
// Każdy świat pamięta swój typ terenu (worldInfo.terrain), więc
// zmiana albo dodanie generatora nie psuje starych światów.
//
// Generator to obiekt z polami i metodami:
//   type                 - 'classic', 'realistic'...
//   seaLevel             - poziom morza (null = bez morza)
//   baseHeight           - typowa wysokość nizin (np. horyzont)
//   getHeight(x, z)      - y najwyższego bloku terenu
//   generateChunk(chunk) - wypełnia chunk blokami
//   farSurface(x, z, spacing) -> { top, kind, floor } - dla dalekiego
//                          terenu i kuli Ziemi z kosmosu; kind: 'grass',
//                          'rock', 'sand', 'water' albo nazwa skały
//                          ('granite', 'limestone'...); floor (tylko
//                          woda, opcjonalnie) - wierzch dna
//   describe(x, z)       - opis miejsca: wysokość, pas wysokości,
//                          forma terenu, skała pod glebą (rock), pola
//                          (/teren, /mapa)
//   columnBlocks(x, z)   - bloki jednej kolumny, dokładnie jak w chunku:
//                          { height, kind, top, blocks } (/mapa przekroj,
//                          /skaly)
//   findSpawn(x, z)      - miejsce startu nowego świata
//
// Pola wpisu: name - nazwa w menu, developer - tylko w trybie
// programisty, hidden - nie ma go przy tworzeniu świata (stare światy),
// worker - chunki generuje osobny wątek (ChunkGeneration.js).
//
// Nowy typ terenu = nowa klasa z tymi metodami + wpis niżej.
// ------------------------------------------------------------

export const TERRAIN_TYPES = {

    realistic: {
        name: 'Realistyczny',
        worker: true,
        create: (seed) => new RealisticGenerator(seed)
    },

    // Teren 346 (od 1.45.0, docs/teren-346.md): morze 96, góry do ok. 320.
    // Na razie próbny - tylko w trybie programisty; w następnym etapie
    // (biomy 3 razy większe) jeszcze się zmieni.
    'realistic-346': {
        name: 'Realistyczny 346 (próbny)',
        developer: true,
        worker: true,
        create: (seed) => new RealisticGenerator(seed, { shape: 'tall' })
    },

    classic: {
        name: 'Klasyczny',
        create: (seed) => new TerrainGenerator(seed)
    },

    // Tylko w trybie programisty (Menu: developer).
    flat: {
        name: 'Plac testowy',
        developer: true,
        create: (seed) => new TestSiteGenerator(seed)
    },

    // Dawne "Laboratorium światła" (0.4x) - stare światy dostają plac
    // testowy (bez stanowisk - te stawia scena "Światło i materiały").
    // Nie ma go na liście przy tworzeniu świata.
    'light-lab': {
        name: 'Plac testowy',
        hidden: true,
        create: (seed) => new TestSiteGenerator(seed)
    }

};


// Światy bez zapisanego typu (sprzed wprowadzenia typów) są klasyczne.

export function createGenerator(type, seed) {

    return (TERRAIN_TYPES[type] ?? TERRAIN_TYPES.classic).create(seed);

}


export function generatesInWorker(type) {

    return TERRAIN_TYPES[type]?.worker === true;

}


export function terrainName(type) {

    return (TERRAIN_TYPES[type] ?? TERRAIN_TYPES.classic).name;

}
