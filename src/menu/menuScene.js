// Scenografia menu: prawdziwy generator i zasoby aktualnej wersji gry.
// Kolejne duże wydania mogą wymienić ten opis, zachowując nawigację UI.
export const MENU_SCENE = {
    id: 'forest-trail-1.68',
    seed: 86,
    terrain: 'realistic',
    time: 8.6 / 24,
    clouds: 'pierzaste',
    // Naturalne kaskady tego seeda: 80 -> 73 -> 62. Nie przebudowujemy
    // generatora ani świata gracza dla scenografii menu.
    waterfalls: [{ x: -768, z: 192, top: 80, bottom: 73 },
        { x: -752, z: 208, top: 73, bottom: 62 }],
    views: {
        home: { position: [-752, 89, 247], target: [-774, 82, 278], atmosphere: 'warm' },
        river: { position: [-754, 80, 238], target: [-779, 72, 195], atmosphere: 'waterfall' },
        forest: { position: [-775, 80, 266], target: [-735, 73, 255], atmosphere: 'neutral' },
        mountains: { position: [-758, 102, 274], target: [-699, 88, 319], atmosphere: 'warm' }
    }
};

// Osobny odczyt ustawień: nie zapisuje ani nie zmienia preferencji gracza.
export function menuSettings(settings, mobile = false) {
    return {
        get(key) {
            const value = settings.get(key);
            if (key === 'viewDistance') return mobile ? 128 : 256;
            if (key === 'farTerrain') return mobile ? 768 : 1024;
            if (key === 'farDetail') return Math.min(value, 2);
            if (key === 'loadBudget') return mobile ? 6 : 12;
            if (key === 'fov') return 58;
            return value;
        }
    };
}
