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
// worker - chunki generuje osobny wątek (ChunkGeneration.js),
// requiresSupport - gość musi potwierdzić obsługę terenu w HELLO.
//
// Nowy typ terenu = nowa klasa z tymi metodami + wpis niżej.
// ------------------------------------------------------------

export const TERRAIN_TYPES = {

    'realistic-coast': {
        name: 'Realistyczny',
        worker: true,
        requiresSupport: true,
        create: (seed, naturalTrees) => new RealisticGenerator(seed, {
            shape: 'alpine', naturalTrees, wideRivers: true, naturalBanks: true, naturalCoast: true
        })
    },

    // Światy z 1.59 zachowują dawną linię brzegową mórz.
    'realistic-shores': {
        name: 'Realistyczny (1.59)',
        developer: true,
        worker: true,
        requiresSupport: true,
        create: (seed, naturalTrees) => new RealisticGenerator(seed, {
            shape: 'alpine', naturalTrees, wideRivers: true, naturalBanks: true
        })
    },

    // Odtwarzaj te same materiały i rośliny w zapisach z 1.57 i 1.58.
    'realistic-rivers': {
        name: 'Realistyczny (1.57)',
        developer: true,
        worker: true,
        requiresSupport: true,
        create: (seed, naturalTrees) => new RealisticGenerator(seed, { shape: 'alpine', naturalTrees, wideRivers: true })
    },

    // Rozległe pasma górskie z 1.56.0. Odtwarzaj te same koryta także
    // w miejscach, które gracz odwiedzi po raz pierwszy po aktualizacji.
    'realistic-alpine': {
        name: 'Realistyczny (1.56)',
        developer: true,
        worker: true,
        requiresSupport: true,
        create: (seed, naturalTrees) => new RealisticGenerator(seed, { shape: 'alpine', naturalTrees })
    },

    // Poprzedni teren realistyczny (od 1.47.0; docs/teren-346.md):
    // świat 0-346, morze 96, góry do ok. 320, biomy trzy razy większe.
    // W 1.45.0 i 1.46.0 był próbny (tryb programisty) i miał mniejsze
    // biomy - numer terenu został ten sam.
    'realistic-346': {
        name: 'Realistyczny (346)',
        developer: true,
        worker: true,
        create: (seed, naturalTrees) => new RealisticGenerator(seed, { shape: 'tall', naturalTrees })
    },

    // Dawny teren realistyczny (morze 48, góry do 128) - światy sprzed
    // 1.47.0 zostają na nim blok w blok. Nowy świat z takim terenem - tylko
    // w trybie programisty (do prób starych światów).
    realistic: {
        name: 'Realistyczny (dawny)',
        developer: true,
        worker: true,
        create: (seed, naturalTrees) => new RealisticGenerator(seed, { naturalTrees })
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

export function createGenerator(type, seed, naturalTrees = false) {

    return (TERRAIN_TYPES[type] ?? TERRAIN_TYPES.classic).create(seed, naturalTrees);

}


export function generatesInWorker(type) {

    return TERRAIN_TYPES[type]?.worker === true;

}


export function terrainName(type) {

    return (TERRAIN_TYPES[type] ?? TERRAIN_TYPES.classic).name;

}
