// ------------------------------------------------------------
// PO POŻARZE (1.43.0, docs/pozar.md)
//
//   zwęglony pień (16303) - stoi po spalonym drzewie średniej grubości;
//     kruchy, wyłamany daje węgiel drzewny,
//   popiół (16304)        - płaska warstwa na ziemi po drzewie, które
//     spłonęło całe; zebrany jest nawozem jak kompost.
//
//   spalona ziemia (16305, od 1.48.0) - zostaje po trawie, przez którą
//     przeszedł ogień. Zwykła ziemia (da się na niej sadzić i ją
//     rozgrzebać), żyzna od popiołu jak czarnoziem; po kilku dniach sama
//     zarasta trawą - wiosną szybciej, zimą wcale (game/PlantGrowth.js).
//     Zarasta w dwóch krokach: najpierw między zwęgloną darnią pokazują
//     się zielone źdźbła (16306 - zarastająca spalona ziemia), potem jest
//     znów trawa. Dzięki temu świeże pogorzelisko jest przez pierwsze
//     godziny całe czarne, a nie od razu w zielone kropki.
//
// Numery raz nadane zostają (docs/numery-blokow.md).
// ------------------------------------------------------------

import { BURNT_GROUND_SECONDS, BURNT_GROUND_SEASONS, REGROWTH_SPROUT, REGROWTH_PLANTS } from './fireTraits.js';

export const CHARRED_LOG_ID = 16303;
export const ASH_LAYER_ID = 16304;
export const BURNT_GROUND_ID = 16305;
export const BURNT_GROUND_GREEN_ID = 16306;
export const CHARRED_LOG = 'charred_log';
export const ASH_LAYER = 'ash_layer';
export const BURNT_GROUND = 'burnt_ground';
export const BURNT_GROUND_GREEN = 'burnt_ground_green';
export const CHARCOAL = 'charcoal';
export const ASH = 'ash';
// Na spalonej ziemi rośliny rosną szybciej (popiół nawozi) - jak na
// czarnoziemie (blocks/soil.js).
export const BURNT_GROUND_GROWTH = 1.3;

export function burntBlocks() {
    return {
        [CHARRED_LOG]: {
            id: CHARRED_LOG_ID,
            name: 'Charred Log',
            label: 'Zwęglony pień',
            // Nie 'log': to nie pień żywego drzewa ani kłoda do przepisów.
            part: 'charred',
            sound: 'wood',
            solid: true,
            hardness: 1.1,
            textures: { top: 'charred_log_top', bottom: 'charred_log_top', side: 'charred_log_side' },
            drops: CHARCOAL,
            pick: CHARCOAL,
            inventory: false,
            creative: false
        },
        [ASH_LAYER]: {
            id: ASH_LAYER_ID,
            name: 'Ash',
            label: 'Popiół',
            sound: 'sand',
            solid: false,
            replaceable: true,
            model: 'flat',
            flat: { attach: 'down' },
            hardness: 0.2,
            textures: { all: 'ash_layer' },
            randomRotation: ['top'],
            drops: ASH,
            pick: ASH,
            inventory: false,
            creative: false
        },
        [BURNT_GROUND]: {
            id: BURNT_GROUND_ID,
            name: 'Burnt Ground',
            label: 'Spalona ziemia',
            sound: 'dirt',
            solid: true,
            soil: true,
            drops: 'dirt',
            pick: 'dirt',
            tills: 'tilled_dirt',
            textures: { top: 'burnt_ground_top', side: 'burnt_ground_side', bottom: 'dirt' },
            randomRotation: ['top'],
            // Zarasta, także gdy coś na niej stoi: najpierw pierwsze źdźbła...
            grows: { into: BURNT_GROUND_GREEN, seconds: BURNT_GROUND_SECONDS / 2, seasons: BURNT_GROUND_SEASONS },
            inventory: false,
            creative: false
        },
        [BURNT_GROUND_GREEN]: {
            id: BURNT_GROUND_GREEN_ID,
            name: 'Burnt Ground (regrowing)',
            label: 'Spalona ziemia (zarasta)',
            sound: 'dirt',
            solid: true,
            soil: true,
            drops: 'dirt',
            pick: 'dirt',
            tills: 'tilled_dirt',
            textures: { top: 'burnt_ground_green_top', side: 'burnt_ground_side', bottom: 'dirt' },
            randomRotation: ['top'],
            // ...potem znów trawa; na świeżej trawie czasem od razu wschodzi kępa.
            grows: { into: 'grass', seconds: BURNT_GROUND_SECONDS / 2, seasons: BURNT_GROUND_SEASONS, sprout: REGROWTH_PLANTS, sproutChance: REGROWTH_SPROUT },
            inventory: false,
            creative: false
        }
    };
}
