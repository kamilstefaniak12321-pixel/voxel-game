// Lewy ślad widziany z góry, pierwszy wiersz wskazuje kierunek ruchu.
// Kropka to nienaruszony śnieg. Cyfry określają nacisk od lekkiego
// muśnięcia błony pławnej po głęboki odcisk palców lub bieżnika.
export const SNOW_PRINT_RESOLUTION = 40; // pikseli na blok

const shapes = {
    boot: [
        '...23343..',
        '..3444443.',
        '.344222443',
        '2442332244',
        '3423444324',
        '4422222244',
        '2433443343',
        '342333224.',
        '.4421112..',
        '.3421.....',
        '.321......',
        '.3433333..',
        '.44222244.',
        '.44344344.',
        '.34444443.',
        '..233332..'
    ],
    // Wydra zostawia wachlarz pięciu palców nad szeroką poduszką.
    paw: [
        '....34.2..',
        '..43.4.43.',
        '3.34...32.',
        '42..121..3',
        '.1.34443.4',
        '..34433431',
        '..4433334.',
        '..3422234.',
        '...22.22..'
    ],
    // Dłuższy odcisk tylnej stopy bobra z błoną między palcami.
    beaver: [
        '....4..3..',
        '..3.4..4..',
        '..414224..',
        '3.424224.3',
        '3143432424',
        '.43434334.',
        '.23334343.',
        '..3444432.',
        '..233343..',
        '...23342..',
        '...3443...',
        '...3442...',
        '....22....'
    ],
    web: [
        '.....4.....',
        '3....4....3',
        '34..242..34',
        '.412242214.',
        '.242242242.',
        '..3434334..',
        '...34443...',
        '....344....',
        '.....32....',
        '......2....'
    ],
    // Czapla ma trzy długie, rozstawione palce i jeden skierowany w tył.
    bird: [
        '.....3.....',
        '.....4.....',
        '3....4....3',
        '.4...4...4.',
        '..42.4.24..',
        '...43434...',
        '....444....',
        '.....43....',
        '......4....',
        '......3....',
        '.......3...',
        '.......2...'
    ],
    frog: [
        '...4.....',
        '.3.4.3...',
        '.414.4...',
        '324424.3.',
        '.32434143',
        '..2334324',
        '....3433.',
        '.....43..',
        '.....34..',
        '......3..'
    ],
    hedgehog: [
        '...4.3.',
        '.4.3.4.',
        '23....3',
        '4.343.4',
        '..4443.',
        '..343..',
        '...32..'
    ]
};

const pressure = { '.': 0, 1: 72, 2: 136, 3: 204, 4: 255 };
const prints = new Map();
for (const [kind, rows] of Object.entries(shapes)) {
    const width = rows[0].length, height = rows.length;
    const left = new Uint8Array(width * height), right = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const value = pressure[rows[y][x]];
            left[y * width + x] = value;
            right[y * width + width - 1 - x] = value;
        }
    }
    prints.set(kind, [{ width, height, data: left }, { width, height, data: right }]);
}

// Obie strony przygotowane raz, bez kopiowania przy kolejnych krokach.
export function snowPrint(kind, side) {
    return prints.get(kind)?.[side > 0 ? 1 : 0];
}
