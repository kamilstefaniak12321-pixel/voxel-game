// Stałe ID zapisów świata. Rośliny wodne zajmują komórkę istniejącej
// wody: nie tworzą osobnej warstwy ani nowej tafli.
function plant(id, name, label, kind, texture, extra = {}) {
    return {
        id, name, label,
        model: 'riverPlant',
        riverPlant: { kind, waterlogged: false },
        solid: false,
        opaque: false,
        sound: 'plant',
        category: 'rosliny',
        ground: ['sand'],
        textures: { all: texture },
        ...extra
    };
}

function aquatic(id, name, label, kind, texture, extra = {}) {
    return plant(id, name, label, kind, texture, {
        liquid: true,
        riverPlant: { kind, waterlogged: true },
        ground: ['sand', 'gravel'],
        ...extra
    });
}

export const RIVER_PLANT_BLOCKS = {
    river_sedge: plant(246, 'River Sedge', 'Turzyca rzeczna', 'sedge', 'reed'),
    cattail: plant(247, 'Cattail', 'Pałka wodna', 'cattail', 'reed'),
    purple_loosestrife: plant(248, 'Purple Loosestrife', 'Krwawnica pospolita', 'loosestrife', 'cornflower'),
    water_milfoil: aquatic(249, 'Water Milfoil', 'Wywłócznik', 'milfoil', 'fern'),
    water_lily: aquatic(250, 'Water Lily', 'Grzybień biały', 'lily', 'clover'),
    duckweed: aquatic(251, 'Duckweed', 'Rzęsa wodna', 'duckweed', 'clover'),
    cattail_water: aquatic(252, 'Water Cattail', 'Pałka wodna (w wodzie)', 'cattail', 'reed', {
        creative: false,
        drops: 'cattail',
        pick: 'cattail'
    })
};

// Modele dna dzielą komórkę z wodą. Nie są przedmiotami do zbierania.
// Pęd listownicy jest też podporą kolejnego odcinka. Po utracie podłoża
// World.setBlock usuwa kolejne piętra, zostawiając w każdym źródło wody.
const seabed = ['sand', 'gravel', 'stone', 'granite', 'limestone', 'sandstone', 'slate', 'basalt'];
const kelpGround = [...seabed, 'kelp_stem'];

function marine(id, name, label, kind, texture, ground = seabed) {
    return aquatic(id, name, label, kind, texture, {
        ground, drops: null, inventory: false, creative: false
    });
}

export const MARINE_BLOCKS = {
    coral_branch: marine(16315, 'Branching Coral', 'Koral gałązkowy', 'coral_branch', 'poppy'),
    coral_fan: marine(16316, 'Sea Fan', 'Wachlarz morski', 'coral_fan', 'poppy'),
    coral_table: marine(16317, 'Table Coral', 'Koral stołowy', 'coral_table', 'dandelion'),
    coral_tube: marine(16318, 'Tube Coral', 'Koral rurkowy', 'coral_tube', 'cornflower'),
    kelp_stem: marine(16319, 'Kelp Stem', 'Trzon listownicy', 'kelp_stem', 'reed', kelpGround),
    kelp_tip: marine(16320, 'Kelp Tip', 'Szczyt listownicy', 'kelp_tip', 'fern', kelpGround),
    sea_grass: marine(16321, 'Seagrass', 'Trawa morska', 'sea_grass', 'reed')
};
