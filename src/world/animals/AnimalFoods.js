// Przysmaki w świecie gry. Pierwszy przedmiot jest pokazywany przy celowaniu.
// Wszystkie są zwykłymi rzeczami z ekwipunku, dostępnymi też w przygodzie.
export const ANIMAL_FOODS = {
    hedgehog:     ['Jeżyk', 'blueberry'],
    duck:         ['Krzyżówka', 'peas', 'pea_pod'],
    hen:          ['Krzyżówka', 'peas', 'pea_pod'],
    swan:         ['Łabędź', 'pumpkin_seeds'],
    heron:        ['Czapla', 'cranberry'],
    beaver:       ['Bóbr', 'jablon_jablko'],
    otter:        ['Wydra', 'raspberry'],
    frog:         ['Żaba', 'wild_strawberry'],
    crayfish:     ['Rak', 'pumpkin_slice'],
    trout:        ['Pstrąg', 'blackberry'],
    perch:        ['Okoń', 'redcurrant'],
    roach:        ['Płoć', 'pea_pod'],
    pike:         ['Szczupak', 'gooseberry'],
    sardine:      ['Sardynka', 'grapes'],
    mackerel:     ['Makrela', 'blackcurrant'],
    clownfish:    ['Błazenek', 'strawberry'],
    tang:         ['Pokolec', 'bean_pod'],
    butterflyfish:['Chetonik', 'rose_petals'],
    jelly:        ['Meduza', 'elderflower'],
    turtle:       ['Żółw morski', 'zucchini']
};

export const TRUST_MEALS=3;
export const likesFood=(kind,item)=>!!item && ANIMAL_FOODS[kind]?.includes(item,1)===true;
