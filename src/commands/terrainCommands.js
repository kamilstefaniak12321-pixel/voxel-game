// ------------------------------------------------------------
// KOMENDY GRY - GENERATOR TERENU
//
// Część listy komend (wszystkie zbiera gameCommands.js). Opis budowy
// komendy jest w CommandRegistry.js, lista dla gracza w docs/komendy.md.
// ------------------------------------------------------------

import { simplify, CommandError } from './CommandRegistry.js';
import { getBlockTypeById, getBlockDefinition } from '../blocks/BlockRegistry.js';
import { LANDFORMS, RELIEFS } from '../world/terrain/landforms.js';
import { terrainName } from '../world/terrain/generators.js';
import { MAP_LAYERS, MAP_SCALES } from '../ui/TerrainMap.js';
import { ROCK_INFO, blockNamePl, blockFromWord } from '../world/terrain/rocks.js';
import { BIOMES, LAND_BIOMES, BIOME_KEYS, biomeByWord } from '../world/terrain/Biomes.js';
import { PLANT_HABITATS, PLANT_HABITAT_NAMES } from '../blocks/plantHabitats.js';
import { CHUNK_HEIGHT } from '../config.js';
import {
    usageError,
    parseNumber,
    parseCoordinate,
    OFF_WORDS,
    treeName,
    riverBank
} from './commandHelpers.js';

// Formy terenu do wpisania w /teren znajdz (bez polskich znaków).
// Część słów to pasy wysokości (niziny, wyżyny, góry, morze).

const LANDFORM_WORDS = {
    morze: { relief: 'sea' },
    wybrzeze: { landform: 'coast' },
    plaza: { landform: 'coast' },
    nizina: { relief: 'lowland' },
    wyzyna: { relief: 'upland' },
    gory: { relief: 'mountains' },
    zbocze: { landform: 'mountains' },
    grzbiet: { landform: 'ridge' },
    turnia: { landform: 'crag' },
    wzgorze: { landform: 'hill' },
    pagorek: { landform: 'hillock' },
    dolina: { landform: 'valley' },
    kotlina: { landform: 'basin' },
    zleb: { landform: 'gully' },
    depresja: { landform: 'depression' },
    rownina: { landform: 'plain' },
    rownia: { landform: 'flat' },
    plaskowyz: { landform: 'plateau' },
    rzeka: { landform: 'river' },
    jezioro: { landform: 'lake' }
};

const SURFACE_NAMES = {
    grass: 'ziemia (trawa, ściółka, mech...)',
    riverbed: 'dno rzeki albo jeziora',
    rock: 'skała',
    sand: 'piasek',
    seabed: 'dno morza (piasek)',
    water: 'woda'
};


// Opis miejsca z generatora (do /teren).

function terrainText(world, x, z) {

    const generator = world.generator;

    const info = generator.describe(x, z);

    const sea = generator.seaLevel;

    const fields = Object.entries(info.fields)
        .map(([name, value]) => `${name} ${value.toFixed(2)}`)
        .join(', ');

    return `Teren: ${terrainName(world.terrain)} | ${x}, ${z} | wysokość ${info.height}` +
        `${sea !== null ? ` (${info.height - sea >= 0 ? '+' : ''}${info.height - sea} nad morzem)` : ''} | ` +
        `${RELIEFS[info.relief] ?? info.relief} | forma: ${LANDFORMS[info.landform]?.name ?? info.landform} | ` +
        `powierzchnia: ${SURFACE_NAMES[info.surface] ?? info.surface}` +
        (BIOMES[info.biome] ? ` | biom: ${BIOMES[info.biome].name} (/biom)` : '') +
        (info.rock ? ` | skała pod spodem: ${blockNamePl(info.rock)} (/skaly)` : '') +
        (info.forest?.species
            ? ` | las: ${Math.round(info.forest.density * 100)}% kratek z drzewem, przeważa ${treeName(info.forest.species)} (/drzewa)`
            : '') +
        (fields ? `\nPola: ${fields}` : '');

}


// Profil wysokości świata (/teren profil): poziom morza, granica
// terenu, granice skał i śniegu (teren realistyczny), podstawa chmur.

function profileText(world, weather) {

    const generator = world.generator;
    const shape = generator.shape;
    const sea = generator.seaLevel;
    const top = generator.top ?? CHUNK_HEIGHT;

    const lines = [
        `Teren: ${terrainName(world.terrain)} | świat 0-${CHUNK_HEIGHT - 1} (budowanie do ${CHUNK_HEIGHT - 1})`,
        sea !== null && sea !== undefined
            ? `Poziom morza: ${sea} | teren najwyżej do ${top - 6} (granica generatora ${top})`
            : `Bez morza | teren najwyżej do ${top}`
    ];

    if (shape) {

        const level = (above) => Math.round(sea + shape.fromLegacy(above));
        const profile = shape.CONTINENT_PROFILE;

        lines.push(
            `Najgłębsze morze: ok. ${sea + profile[0][1]} (${-profile[0][1]} pod powierzchnią) | ` +
            `niziny do ok. ${sea + profile[profile.length - 1][1]}`,
            `Goła skała od ok. ${level(shape.ROCK_LINE)} | śnieg od ok. ${level(shape.BIOME_SHAPE.snowLine)} ` +
            `(w ciepłym klimacie wyżej) | góry od ok. ${level(shape.RELIEF_MOUNTAINS)}`,
            `Biomy: lasy i łąki w plamach ok. ${Math.round(shape.FORESTS.scale * 1.05 / 100) * 100} bloków, ` +
            `klimat zmienia się co ok. ${Math.round(shape.SCALES.temperature / 1000)} km` +
            (shape.BIOME_SIZE > 1 ? ` (${shape.BIOME_SIZE} razy większe niż w dawnym terenie)` : '')
        );

    }

    if (weather) {
        lines.push(`Podstawa chmur niskich teraz: ${Math.round(weather.base)} (latem wyżej, zimą niżej)`);
    }

    return lines.join('\n');

}


// Najwyższy punkt terenu w promieniu `radius` od (x0, z0): siatka co 16
// bloków, potem dokładnie (co blok) wokół najwyższego oczka.

function findPeak(generator, x0, z0, radius) {

    let best = { x: x0, z: z0, height: -Infinity };

    for (let dx = -radius; dx <= radius; dx += 16) {

        for (let dz = -radius; dz <= radius; dz += 16) {

            if (dx * dx + dz * dz > radius * radius) continue;

            const height = generator.getHeight(x0 + dx, z0 + dz);

            if (height > best.height) best = { x: x0 + dx, z: z0 + dz, height };

        }

    }

    const cx = best.x, cz = best.z;

    for (let dx = -12; dx <= 12; dx++) {

        for (let dz = -12; dz <= 12; dz++) {

            const height = generator.getHeight(cx + dx, cz + dz);

            if (height > best.height) best = { x: cx + dx, z: cz + dz, height };

        }

    }

    return best;

}


// Kolumna bloków (x, z) z generatora jako tekst: od góry, kolejne
// bloki tej samej skały razem - np. "trawa 1, ziemia 3, wapień 8 (y 50-57)".

function columnText(generator, x, z) {

    const { blocks, top } = generator.columnBlocks(x, z);

    const runs = [];

    for (let y = top; y >= 0; y--) {

        const type = getBlockTypeById(blocks[y]);

        const last = runs[runs.length - 1];

        if (last && last.type === type) {
            last.bottom = y;
        }
        else {
            runs.push({ type, top: y, bottom: y });
        }

    }


    const lepidolite = runs.filter((run) => run.type === 'lepidolite');

    const text = runs.map(({ type, top: from, bottom }) =>
        `${blockNamePl(type)} ${from - bottom + 1} (y ${bottom === from ? from : `${bottom}-${from}`})`
    ).join(', ');

    return `Kolumna ${x}, ${z} od góry: ${text}` +
        (lepidolite.length > 0
            ? ` | Lepidolit: ${lepidolite.reduce((sum, run) => sum + run.top - run.bottom + 1, 0)} bl.`
            : ' | Lepidolitu tu nie ma (/skaly zyla - najbliższa żyła).');

}


// Punkty na pierścieniach coraz dalej od (x0, z0), co `step` bloków.
// test(x, z) zwraca wynik albo null - pierwszy wynik kończy szukanie.

function searchRings(x0, z0, maxRadius, step, test) {

    for (let radius = 0; radius <= maxRadius; radius += step) {

        const count = radius === 0 ? 1 : Math.ceil(2 * Math.PI * radius / step);

        for (let k = 0; k < count; k++) {

            const angle = 2 * Math.PI * k / count;

            const x = Math.round(x0 + Math.cos(angle) * radius);
            const z = Math.round(z0 + Math.sin(angle) * radius);

            const result = test(x, z);

            if (result) {
                return { x, z, distance: radius, ...result };
            }

        }

    }

    return null;

}


// Najbliższe miejsce z formą terenu (szukanie coraz dalej).

function findLandform(generator, x0, z0, target, maxRadius) {

    // Rzeki są wąskie - szukamy ich w sieci rzek, nie co kilka bloków.

    if ((target.landform === 'river' || target.landform === 'lake') && generator.rivers) {

        const found = target.landform === 'river'
            ? generator.rivers.nearest(x0, z0, maxRadius)
            : generator.rivers.nearestLake(x0, z0, maxRadius);

        if (!found) {
            return null;
        }

        const spot = target.landform === 'river' ? found : riverBank(generator, found.x, found.z);

        return { x: spot.x, z: spot.z, info: generator.describe(found.x, found.z), distance: Math.round(found.distance) };

    }

    const step = 12;

    for (let radius = 0; radius <= maxRadius; radius += step) {

        const count = radius === 0 ? 1 : Math.ceil(2 * Math.PI * radius / step);

        for (let k = 0; k < count; k++) {

            const angle = 2 * Math.PI * k / count;

            const x = Math.round(x0 + Math.cos(angle) * radius);
            const z = Math.round(z0 + Math.sin(angle) * radius);

            const info = generator.describe(x, z);

            if (
                (target.landform && info.landform === target.landform) ||
                (target.relief && info.relief === target.relief)
            ) {
                return { x, z, info, distance: radius };
            }

        }

    }

    return null;

}


// Rozmiar biomu wokół (x0, z0) - /biom rozmiar: jak daleko ten sam biom
// sięga w ośmiu kierunkach (bloki; kolejność jak BIOME_DIRECTIONS: wschód,
// południowy wschód, południe...). Idziemy co 4 bloki; przerwa do 12
// bloków (rzeka, strzęp poszarpanej granicy) nie kończy biomu. Najdalej
// `limit` bloków - dalej niż limit znaczy "biom sięga dalej".

const BIOME_DIRECTIONS = ['na wschód', 'na południowy wschód', 'na południe', 'na południowy zachód',
    'na zachód', 'na północny zachód', 'na północ', 'na północny wschód'];

export function biomeExtent(generator, x0, z0, limit = 4000) {

    const sample = {};

    const at = (x, z) => generator.biomes.classify(x, z, generator.compute(x, z, 0, sample));

    const biome = at(x0, z0);

    const reach = [];

    for (let k = 0; k < 8; k++) {

        const dx = Math.cos(k * Math.PI / 4);
        const dz = Math.sin(k * Math.PI / 4);

        let last = 0;

        for (let d = 4; d <= limit; d += 4) {

            if (at(Math.round(x0 + dx * d), Math.round(z0 + dz * d)) === biome) {
                last = d;
            }
            else if (d - last > 12) {
                break;
            }

        }

        reach.push(last);

    }

    return { biome, reach, limit };

}


// Najbliższe miejsce z biomem `target` (klucz z BIOMES) - kawałek w głębi
// biomu (sąsiednie punkty o kilkanaście bloków też w nim), nie na samej
// granicy: { x, z, distance } albo null.
//
// Krok szukania rośnie z odległością (od 1.47.0): do 1600 bloków co 16,
// dalej co setną część odległości. Blisko szukamy dokładnie (wąskie
// biomy - rzeka, plaża, mokradła - są wszędzie niedaleko), daleko rzadziej
// (dalekie biomy to całe strefy klimatu), więc szukanie do 24 km trwa
// sekundy, nie minuty.

export function findBiome(generator, x0, z0, target, maxRadius) {

    const sample = {};

    const inside = (x, z) => generator.biomes.classify(x, z, generator.compute(x, z, 0, sample)) === target;

    let step = 16;

    for (let radius = 0; radius <= maxRadius; radius += step) {

        step = Math.max(16, Math.floor(radius / 100));

        const count = radius === 0 ? 1 : Math.ceil(2 * Math.PI * radius / step);

        for (let k = 0; k < count; k++) {

            const angle = 2 * Math.PI * k / count;

            const x = Math.round(x0 + Math.cos(angle) * radius);
            const z = Math.round(z0 + Math.sin(angle) * radius);

            if (!inside(x, z)) {
                continue;
            }

            // Woda - wystarczy jedna kolumna (rzeki są wąskie).

            if (BIOMES[target].water) {
                return { x, z, distance: radius };
            }

            let around = 0;

            for (const [dx, dz] of [[10, 0], [-10, 0], [0, 10], [0, -10]]) {
                around += inside(x + dx, z + dz) ? 1 : 0;
            }

            if (around >= 3) {
                return { x, z, distance: radius };
            }

        }

    }

    return null;

}

export const TERRAIN_COMMANDS = [

    // ========================================================
    // TEREN (generator terenu - docs/generator-terenu.md)
    // ========================================================

    {
        name: 'teren',
        aliases: ['terrain'],
        usage: '/teren [x z] | /teren znajdz <forma> [promien] [tp] | /teren formy | /teren profil | /teren szczyt [promien] [tp]',
        description: 'Teren w miejscu gracza (albo x z): wysokość, niziny/wyżyny/góry, forma terenu, pola generatora. Szukanie form, profil wysokości świata, najwyższy szczyt w okolicy.',

        run(args, { world, player, game }) {

            const [action] = args;


            if (!action) {
                return terrainText(world, Math.floor(player.pos.x), Math.floor(player.pos.z));
            }


            const word = simplify(action);


            if (word === 'formy') {

                return 'Formy terenu (/teren znajdz <forma>): ' +
                    Object.keys(LANDFORM_WORDS).join(', ');

            }


            // Profil wysokości świata (teren 346 - od 1.45.0).

            if (word === 'profil') {
                return profileText(world, game?.weather);
            }


            // Najwyższy punkt terenu w promieniu (szukanie co 16 bloków,
            // potem dokładnie wokół najlepszego).

            if (word === 'szczyt') {

                const teleport = args.slice(1).some((arg) => simplify(arg) === 'tp');
                const radiusArg = args.slice(1).find((arg) => simplify(arg) !== 'tp');
                const radius = radiusArg === undefined ? 1500 : parseNumber(radiusArg, 'promień');

                if (radius < 16 || radius > 4000) {
                    throw new CommandError('Promień: od 16 do 4000 bloków');
                }

                const peak = findPeak(world.generator, Math.floor(player.pos.x), Math.floor(player.pos.z), radius);
                const distance = Math.round(Math.hypot(peak.x - player.pos.x, peak.z - player.pos.z));

                if (teleport) {

                    world.ensureColumnLoaded(peak.x, peak.z);

                    player.pos.set(peak.x + 0.5, world.getSurfaceY(peak.x, peak.z), peak.z + 0.5);
                    player.vel.set(0, 0, 0);
                    player.updateCamera();

                    return `Przeniesiono na szczyt: ${peak.x}, ${peak.z}, wysokość ${peak.height} (${distance} bloków stąd).`;

                }

                return `Najwyższy szczyt w promieniu ${radius}: ${peak.x}, ${peak.z}, wysokość ${peak.height} ` +
                    `(ok. ${distance} bloków stąd). Przeniesienie: /teren szczyt ${radius} tp`;

            }


            if (['znajdz', 'find'].includes(word)) {

                const target = LANDFORM_WORDS[simplify(args[1] ?? '')];

                if (!target) {
                    throw new CommandError(`Podaj formę terenu: ${Object.keys(LANDFORM_WORDS).join(', ')}`);
                }

                const teleport = args.slice(2).some((arg) => simplify(arg) === 'tp');

                const radiusArg = args.slice(2).find((arg) => simplify(arg) !== 'tp');

                const radius = radiusArg === undefined ? 1500 : parseNumber(radiusArg, 'promień');

                if (radius < 16 || radius > 4000) {
                    throw new CommandError('Promień: od 16 do 4000 bloków');
                }


                const found = findLandform(
                    world.generator,
                    Math.floor(player.pos.x),
                    Math.floor(player.pos.z),
                    target,
                    radius
                );

                if (!found) {
                    throw new CommandError(`Nie ma "${args[1]}" w promieniu ${radius} bloków. Spróbuj większy promień.`);
                }


                const { x, z, info, distance } = found;

                const what = target.landform
                    ? LANDFORMS[info.landform].name
                    : RELIEFS[info.relief];

                if (teleport) {

                    world.ensureColumnLoaded(x, z);

                    player.pos.set(x + 0.5, world.getSurfaceY(x, z), z + 0.5);
                    player.vel.set(0, 0, 0);
                    player.updateCamera();

                    return `Przeniesiono: ${what} na ${x}, ${z} (${distance} bloków stąd).`;

                }

                return `Najbliżej: ${what} na ${x}, ${z} (ok. ${distance} bloków stąd, wysokość ${info.height}). ` +
                    `Przeniesienie: /tp ${x} ${z} albo /teren znajdz ${simplify(args[1])} tp`;

            }


            if (args.length === 2) {

                const x = Math.floor(parseCoordinate(args[0], player.pos.x));
                const z = Math.floor(parseCoordinate(args[1], player.pos.z));

                return terrainText(world, x, z);

            }

            throw usageError(this);

        },

        complete(args) {

            if (args.length === 1) return ['znajdz', 'formy', 'profil', 'szczyt', '~'];
            if (args.length === 2 && simplify(args[0]) === 'znajdz') return Object.keys(LANDFORM_WORDS);
            if (args.length >= 3 && simplify(args[0]) === 'znajdz') return ['tp', '500', '3000'];
            if (args.length >= 2 && simplify(args[0]) === 'szczyt') return ['tp', '500', '3000'];

            return [];

        }
    },


    // Tryb przesady (src/world/terrain/PlantExcess.js, docs/przesada.md).
    {
        name: 'przesada',
        aliases: ['excess', 'dywan'],
        usage: '/przesada | /przesada tp',
        description: 'Najbliższe miejsce, w którym jedna roślina opanowała całą okolicę (tryb przesady generatora); tp - przenosi na jego środek.',

        run(args, { world, player }) {

            const excess = world.generator.excess;

            if (!excess) {
                throw new CommandError('Teren klasyczny nie ma trybu przesady - jest w terenie realistycznym.');
            }

            const x = Math.floor(player.pos.x), z = Math.floor(player.pos.z);
            const here = excess.zoneAt(x, z);
            const found = excess.nearest(x, z);

            if (!found) {
                return 'W promieniu 3000 bloków nie ma takiego miejsca.';
            }

            const { zone, distance } = found;
            const text = `${zone.pack.label} opanował(a) okolicę na ${zone.x}, ${zone.z} (promień ok. ${Math.round(zone.radius)} bloków, biom: ${BIOMES[zone.biome].name.toLowerCase()})`;

            if (simplify(args[0] ?? '') === 'tp') {

                world.ensureColumnLoaded(zone.x, zone.z);

                player.pos.set(zone.x + 0.5, world.getSurfaceY(zone.x, zone.z), zone.z + 0.5);
                player.vel.set(0, 0, 0);
                player.updateCamera();

                return `Przeniesiono: ${text}.`;

            }

            return here
                ? `Jesteś w miejscu przesady: ${text}.`
                : `Najbliżej: ${text} - ${Math.round(distance)} bloków stąd (/przesada tp).`;

        }
    },

    {
        name: 'biom',
        aliases: ['biome', 'biomy'],
        usage: '/biom | /biom lista | /biom rozmiar | /biom znajdz <biom> [promien] [tp]',
        description: 'Biom w miejscu gracza (łąka, las liściasty, hala, mokradła...): co tam rośnie, klimat. Lista biomów, rozmiar biomu wokół gracza i szukanie najbliższego.',

        run(args, { world, player, game }) {

            const generator = world.generator;

            if (!generator.biomes) {
                throw new CommandError('Teren klasyczny nie ma biomów - są w terenie realistycznym (nowy świat: Teren - Realistyczny).');
            }

            const visited = new Set(game?.achievements?.data?.progress?.biomes ?? []);

            const [action] = args;


            if (!action) {

                const x = Math.floor(player.pos.x);
                const z = Math.floor(player.pos.z);

                const key = generator.biomeAt(x, z);

                const info = generator.biomes.info;

                const biome = BIOMES[key];

                // Wysokość nad morzem naprawdę (info.above - w skali starego
                // terenu; w terenie 346 inna - shapes.js).
                const above = generator.getHeight(x, z) - (generator.seaLevel ?? 0);
                const scaled = Math.round(info.above) !== above ? ` (w skali starego terenu ${Math.round(info.above)})` : '';

                return `Biom: ${biome.name} (${x}, ${z}) - ${biome.about}. ` +
                    `Temperatura ${info.temperature.toFixed(2)}, wilgotność ${info.humidity.toFixed(2)}, wysokość ${above >= 0 ? '+' : ''}${above} nad morzem${scaled}. ` +
                    `Trawa: ${PLANT_HABITAT_NAMES[PLANT_HABITATS[game?.world?.habitatAt?.(x, z) ?? 0]]}. ` +
                    `Odwiedzone: ${LAND_BIOMES.filter((k) => visited.has(k)).length} z ${LAND_BIOMES.length} (/biom lista, /mapa biomy).`;

            }


            const word = simplify(action);


            if (['lista', 'list'].includes(word)) {

                return 'Biomy (✔ - odwiedzone; /biom znajdz <słowo>): ' +
                    BIOME_KEYS.map((key) => `${!BIOMES[key].water && visited.has(key) ? '✔ ' : ''}${BIOMES[key].name} (${BIOMES[key].words[0]})`).join(', ');

            }


            // Rozmiar biomu, w którym stoi gracz: jak daleko sięga w osiem
            // stron (sprawdzenie, czy biomy mają zamierzoną wielkość).

            if (['rozmiar', 'size'].includes(word)) {

                const x = Math.floor(player.pos.x);
                const z = Math.floor(player.pos.z);

                const { biome, reach, limit } = biomeExtent(generator, x, z);

                const span = (a, b) => (reach[a] >= limit || reach[b] >= limit ? 'ponad ' : 'ok. ') + (reach[a] + reach[b]);

                const near = reach.indexOf(Math.min(...reach));
                const far = reach.indexOf(Math.max(...reach));

                return `Biom: ${BIOMES[biome].name} (${x}, ${z}). ` +
                    `Ze wschodu na zachód ${span(0, 4)} bloków, z północy na południe ${span(2, 6)}. ` +
                    `Do granicy najbliżej ${reach[near]} bloków ${BIOME_DIRECTIONS[near]}, ` +
                    `najdalej ${reach[far] >= limit ? 'ponad ' : ''}${reach[far]} ${BIOME_DIRECTIONS[far]}.`;

            }


            if (['znajdz', 'find'].includes(word)) {

                const target = biomeByWord(simplify(args[1] ?? ''));

                if (!target) {
                    throw new CommandError(`Podaj biom: ${BIOME_KEYS.map((key) => BIOMES[key].words[0]).join(', ')}`);
                }

                const teleport = args.slice(2).some((arg) => simplify(arg) === 'tp');

                const radiusArg = args.slice(2).find((arg) => simplify(arg) !== 'tp');

                // W terenie z większymi biomami (shape.BIOME_SIZE) szukamy
                // tyle razy dalej.

                const size = generator.shape?.BIOME_SIZE ?? 1;

                const radius = radiusArg === undefined ? 3000 * size : parseNumber(radiusArg, 'promień');

                if (radius < 16 || radius > 8000 * size) {
                    throw new CommandError(`Promień: od 16 do ${8000 * size} bloków`);
                }

                const found = findBiome(generator, Math.floor(player.pos.x), Math.floor(player.pos.z), target, radius);

                if (!found) {
                    throw new CommandError(`Nie ma biomu "${BIOMES[target].name}" w promieniu ${radius} bloków. Spróbuj większy promień.`);
                }

                const { x, z, distance } = found;

                if (teleport) {

                    world.ensureColumnLoaded(x, z);

                    player.pos.set(x + 0.5, world.getSurfaceY(x, z), z + 0.5);
                    player.vel.set(0, 0, 0);
                    player.updateCamera();

                    return `Przeniesiono: ${BIOMES[target].name} na ${x}, ${z} (${distance} bloków stąd).`;

                }

                return `Najbliżej: ${BIOMES[target].name} na ${x}, ${z} (ok. ${distance} bloków stąd). ` +
                    `Przeniesienie: /tp ${x} ${z} albo /biom znajdz ${BIOMES[target].words[0]} tp`;

            }

            throw usageError(this);

        },

        complete(args) {

            if (args.length === 1) return ['lista', 'rozmiar', 'znajdz'];
            if (args.length === 2 && simplify(args[0]) === 'znajdz') return BIOME_KEYS.map((key) => BIOMES[key].words[0]);
            if (args.length >= 3 && simplify(args[0]) === 'znajdz') return ['tp', '1000', '6000'];

            return [];

        }
    },


    {
        name: 'skaly',
        aliases: ['rocks', 'geologia'],
        usage: '/skaly | /skaly statystyki [promien] | /skaly znajdz <skala> [promien] [tp] | /skaly zyla [promien] [tp] | /skaly przekroj',
        description: 'Skały pod ziemią: kolumna pod graczem, udział skał w okolicy, szukanie odsłoniętych skał i żył lepidolitu, przekrój.',

        run(args, { world, player, game, map }) {

            const generator = world.generator;

            if (!generator.columnBlocks) {
                throw new CommandError('Ten typ terenu nie ma opisu skał.');
            }


            const px = Math.floor(player.pos.x);
            const pz = Math.floor(player.pos.z);

            const action = simplify(args[0] ?? '');


            if (!action) {
                return columnText(generator, px, pz);
            }


            const flags = args.slice(1).map(simplify);

            const teleport = flags.includes('tp');

            const radiusOf = (fallback, max) => {

                const text = args.slice(1).find((arg) => /^\d+$/.test(arg));

                const radius = text === undefined ? fallback : Number(text);

                if (radius < 16 || radius > max) {
                    throw new CommandError(`Promień: od 16 do ${max} bloków`);
                }

                return radius;

            };

            const moveTo = (x, z) => {

                world.ensureColumnLoaded(x, z);

                player.pos.set(x + 0.5, world.getSurfaceY(x, z), z + 0.5);
                player.vel.set(0, 0, 0);
                player.updateCamera();

            };


            if (['statystyki', 'stat', 'stats'].includes(action)) {

                const radius = radiusOf(128, 1024);

                const step = Math.max(1, Math.ceil(radius / 20));

                const counts = {};

                let columns = 0;
                let rock = 0;
                let exposed = 0;

                const buffer = new Uint16Array(CHUNK_HEIGHT);

                for (let dz = -radius; dz <= radius; dz += step) {

                    for (let dx = -radius; dx <= radius; dx += step) {

                        if (dx * dx + dz * dz > radius * radius) {
                            continue;
                        }

                        const { blocks, height } = generator.columnBlocks(px + dx, pz + dz, buffer);

                        columns++;

                        for (let y = 0; y <= height; y++) {

                            const type = getBlockTypeById(blocks[y]);

                            if (type in ROCK_INFO) {
                                counts[type] = (counts[type] ?? 0) + 1;
                                rock++;
                            }

                        }

                        if (getBlockTypeById(blocks[height]) === 'lepidolite') {
                            exposed++;
                        }

                    }

                }


                const shares = Object.entries(counts)
                    .sort((a, b) => b[1] - a[1])
                    .map(([type, count]) => `${blockNamePl(type)} ${(100 * count / rock).toFixed(type === 'lepidolite' ? 2 : 1)}%`)
                    .join(', ');

                return `Skały w promieniu ${radius} bl. (${columns} kolumn co ${step} bl.): ${shares || 'brak'}. ` +
                    `Lepidolit na wierzchu: ${exposed} kolumn.`;

            }


            if (['znajdz', 'find'].includes(action)) {

                const target = blockFromWord(flags[0] ?? '');

                if (!target || !(target in ROCK_INFO)) {
                    throw new CommandError(`Podaj skałę: ${Object.values(ROCK_INFO).map((info) => info.word).join(', ')}`);
                }


                // Odsłonięte skały zajmują duże plamy - wystarczy rzadka
                // siatka. Lepidolit wychodzi na wierzch w małych miejscach,
                // więc szukamy gęsto (i bliżej).

                const lepidolite = target === 'lepidolite';

                const radius = radiusOf(lepidolite ? 256 : 1500, lepidolite ? 512 : 4000);

                const found = searchRings(px, pz, radius, lepidolite ? 2 : 12, (x, z) =>
                    generator.surfaceBlock(x, z) === target ? {} : null
                );

                if (!found) {

                    throw new CommandError(
                        `Nie ma odsłoniętego: ${blockNamePl(target)} w promieniu ${radius} bl.` +
                        (lepidolite ? ' Lepidolit rzadko wychodzi na wierzch - pod ziemią szukaj: /skaly zyla' : '')
                    );

                }

                if (teleport) {

                    moveTo(found.x, found.z);

                    return `Przeniesiono: ${blockNamePl(target)} na wierzchu, ${found.x}, ${found.z} (${found.distance} bl. stąd).`;

                }

                return `Najbliżej: ${blockNamePl(target)} na wierzchu, ${found.x}, ${found.z} (ok. ${found.distance} bl. stąd). ` +
                    `Przeniesienie: /skaly znajdz ${flags[0]} tp`;

            }


            if (['zyla', 'zyly', 'vein'].includes(action)) {

                const radius = radiusOf(192, 512);

                const buffer = new Uint16Array(CHUNK_HEIGHT);

                const lepidoliteId = getBlockDefinition('lepidolite').id;

                const found = searchRings(px, pz, radius, 4, (x, z) => {

                    const { blocks, height } = generator.columnBlocks(x, z, buffer);

                    for (let y = height; y >= 0; y--) {

                        if (blocks[y] === lepidoliteId) {
                            return { y, height };
                        }

                    }

                    return null;

                });

                if (!found) {
                    throw new CommandError(`Nie ma żyły lepidolitu w promieniu ${radius} bl. Spróbuj większy promień albo inne miejsce (żyły są w granicie - pod górami płycej).`);
                }

                const depth = found.height - found.y;

                if (teleport) {

                    moveTo(found.x, found.z);

                    return `Przeniesiono nad żyłę lepidolitu: ${found.x}, ${found.z} - żyła ${depth} bl. pod tobą (y ${found.y}).`;

                }

                return `Najbliższa żyła lepidolitu: ${found.x}, ${found.z}, y ${found.y} (${depth} bl. pod powierzchnią, ` +
                    `ok. ${found.distance} bl. stąd). Przeniesienie: /skaly zyla tp`;

            }


            if (['przekroj', 'section'].includes(action)) {

                if (!map) {
                    throw new CommandError('Mapa jest niedostępna.');
                }

                map.open(generator, player.pos.x, player.pos.z, 'przekroj', 1, player.yaw);

                return 'Przekrój terenu w kierunku patrzenia (to samo co /mapa przekroj). Zamknięcie: M albo /mapa wyl.';

            }


            throw usageError(this);

        },

        complete(args) {

            if (args.length === 1) return ['statystyki', 'znajdz', 'zyla', 'przekroj'];

            const action = simplify(args[0]);

            if (action === 'znajdz' && args.length === 2) return Object.values(ROCK_INFO).map((info) => info.word);
            if (action === 'znajdz' && args.length >= 3) return ['tp', '500', '3000'];
            if (action === 'zyla') return ['tp', '256', '512'];
            if (action === 'statystyki' && args.length === 2) return ['64', '128', '512'];

            return [];

        }
    },


    {
        name: 'mapa',
        aliases: ['map'],
        usage: '/mapa [warstwa] [skala] | /mapa wyl   (skala = bloki na punkt: 1, 2, 4, 8, 16, 32, 64, 128)',
        description: 'Mapa terenu z góry: wysokość, formy terenu, niziny/wyżyny/góry, skały, pogoda na żywo (/mapa pogoda), pola generatora; ' +
            'przekrój pionowy w kierunku patrzenia (/mapa przekroj). Klawisz M.',

        run(args, { game, player, map }) {

            if (!map) {
                throw new CommandError('Mapa jest niedostępna.');
            }


            if (args.length === 0 && map.isOpen) {

                map.close();

                return 'Mapa zamknięta.';

            }

            if (OFF_WORDS.includes(simplify(args[0] ?? ''))) {

                map.close();

                return 'Mapa zamknięta.';

            }


            let layer = map.layer;
            let scale = null;

            for (const arg of args) {

                const word = simplify(arg);

                if (word in MAP_LAYERS) {
                    layer = word;
                }
                else if (MAP_SCALES.includes(Number(word))) {
                    scale = Number(word);
                }
                else {
                    throw new CommandError(`Warstwy: ${Object.keys(MAP_LAYERS).join(', ')}. Skale: ${MAP_SCALES.join(', ')}`);
                }

            }


            // Bez podanej skali: przekrój z bliska (1 blok na punkt),
            // a po przekroju zwykła mapa wraca do 8.

            if (scale === null) {

                // Pogoda: z daleka (64 bloki na punkt - fronty mają
                // po kilka tysięcy bloków).

                scale =
                    layer === 'przekroj' ? 1 :
                    layer === 'pogoda' ? (map.layer === 'pogoda' ? map.scale : 64) :
                    map.layer === 'przekroj' || map.layer === 'pogoda' ? 8 :
                    map.scale;

            }


            map.open(game.world.generator, player.pos.x, player.pos.z, layer, scale, player.yaw);

            return `Mapa: ${MAP_LAYERS[layer]}, 1 punkt = ${scale} bl. ` +
                (layer === 'przekroj'
                    ? 'Przy otwartym czacie wskaż punkt myszą - pokaże wysokość i skałę.'
                    : layer === 'pogoda'
                        ? 'Pogoda nakłada się po narysowaniu terenu i płynie na żywo. Przy otwartym czacie wskaż punkt myszą - pokaże pogodę w tym miejscu.'
                        : 'Przy otwartym czacie wskaż punkt myszą - pokaże współrzędne i formę terenu.');

        },

        complete(args) {
            return args.length <= 2 ? [...Object.keys(MAP_LAYERS), ...MAP_SCALES.map(String), 'wyl'] : [];
        }
    }

];
