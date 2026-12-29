// Ryby dzielą siatkę długości 32 pikseli. W profilu 0 to pysk, 32 to
// koniec ogona. Każdy przekrój ma własną szerokość i ubarwienie boków.
const lengths = {
    sardine: 0.62, mackerel: 1.08, clownfish: 0.60, tang: 0.85, butterflyfish: 0.70,
    perch: 0.75, trout: 1.0, roach: 0.53, pike: 1.28
};
const ink = 0x141829, pearl = 0xfffae1;

export function buildFish(kind, box) {
    if (!Object.hasOwn(lengths, kind)) throw new RangeError('Nieznany gatunek ryby: ' + kind);
    const length = lengths[kind], unit = length / 32;

    // Na tułowiu pivot.z przechowuje długość potrzebną do normalizacji
    // fazy. Płetwy piersiowe mają własny przegub i długość w atrybucie part.
    function band(a, b, w, low, high, color) {
        box(0, (high + low) * unit / 2, (16 - (a+b)/2) * unit,
            w * unit, (high-low) * unit, (b-a) * unit, color, 0, 0, 0, length);
    }

    // Pary detali. Kolejne warstwy są wypukłe, by nie migotać z daleka.
    function sides(x, y, d, h, span, color) {
        for (const sign of [-1, 1]) {
            box(sign * x * unit, y * unit, (16-d) * unit,
                0.30 * unit, h * unit, span * unit, color, 0, 0, 0, length);
        }
    }

    function eyes(width, y, d, iris, size = 2) {
        sides(width/2 + 0.09, y, d, size+0.65, size+0.65, iris);
        sides(width/2 + 0.31, y, d-0.09, size, size, ink);
        sides(width/2 + 0.52, y+0.34, d-0.43, 0.54, 0.54, 0xffffff);
    }

    function fins(width, y, d, base, tip) {
        for (const side of [-1, 1]) {
            const x = side * width * 0.48;
            function blade(out, down, back, w, h, span, color) {
                box((x + side*out) * unit, (y-down) * unit, (16-d-back) * unit,
                    w * unit, h * unit, span * unit, color,
                    1 + length, x * unit, y * unit, (16-d) * unit);
            }
            blade(0.65, 0, 1.1, 1.7, 1.75, 2.4, base);
            blade(1.95, 0.45, 2.65, 1.4, 1.65, 2.1, base);
            blade(2.94, 0.88, 4.1, 1.15, 1.33, 1.9, tip);
        }
    }

    function fork(root, mid, tips) {
        band(25, 27, 1.55, -1.75, 1.75, root);
        for (const s of [-1, 1]) {
            function lobe(a, b, w, low, high, color) {
                band(a,b,w,s > 0 ? low : -high,s > 0 ? high : -low,color);
            }
            lobe(27, 28.5, 1.35, 0, 3.4, root);
            lobe(28.5, 30, 1.1, 1.65, 4.5, mid);
            lobe(30, 31, 0.95, 2.9, 5.25, mid);
            lobe(31, 32, 0.75, 4.35, 5.95, tips);
        }
    }

    // Grzbiet, dwa odcienie łusek i jasny spód. Wzory odpowiadają szerokości
    // kolejnych przekrojów, więc również przy skręcie pozostają na skórze.
    function scales(sections, back, upper, lower, belly) {
        let a = 0;
        for (const [b,w,r] of sections) {
            band(a,b,w*0.78,0.65*r,r,back);
            band(a,b,w,0.04*r,0.65*r,upper);
            band(a,b,w,-0.63*r,0.04*r,lower);
            band(a,b,w*0.84,-r,-0.63*r,belly);
            a = b;
        }
    }

    if (kind === 'perch') {
        scales([[2,2.4,1.8],[4,4,2.9],[7,5.1,4],[10,5.7,5],[14,6,5.2],
            [17,5.6,4.7],[20,4.6,3.8],[23,3.2,2.5],[25,2.2,1.6]],
            0x455929,0x82923f,0xc0bc5e,0xffe6a3);
        eyes(5.1,0.85,5.3,0xffcc48,1.75);
        sides(1.29,-0.38,0.91,0.34,1.8,0x67512d);
        for (const [d,x,h] of [[8.3,2.85,3.2],[11.3,3,3.3],[14.9,2.8,3],
            [17.9,2.3,2.4],[20.9,1.6,1.5],[23.7,1.1,0.98]]) {
            sides(x+0.07,h*0.49,d,h,1.21,0x324325);
            sides(x+0.08,-h*0.19,d+0.17,h*0.36,0.7,0x60713a);
        }
        // Dwie płetwy grzbietowe, pierwsza z kolcami i czarną plamką.
        band(8,10.15,1,4.8,7.2,0xa59950);
        band(10.15,13.85,1,5,7.7,0x8e8646);
        for (const d of [9,11,13]) band(d,d+0.54,1.21,5.25,8.35,0xd7bf69);
        band(13.85,15.6,1,4.4,6.8,0x252f23);
        band(16.7,19,1,3.6,5.73,0x9b934e);
        band(19,21,0.9,3.55,4.97,0xc7a857);
        band(11,13.88,1.4,-6.8,-4.8,0xea5826);
        band(17.16,21,1,-5.5,-3.5,0xf57429);
        fins(5.7,-0.7,7.55,0xd69629,0xf06726);
        fork(0xbc7737,0xe96626,0xfa9935);
        return;
    }

    if (kind === 'trout') {
        scales([[2,2.5,1.6],[4,3.8,2.35],[7,4.8,3],[11,5.4,3.6],[16,5.6,3.8],
            [19,4.8,3.3],[22,3.7,2.55],[25,2.48,1.71]],
            0x584733,0x99805a,0xe3b865,0xffecbd);
        eyes(4.8,0.6,5.32,0xf5c963,1.55);
        sides(1.32,-0.29,1,0.29,1.94,0x62422b);
        // Czerwone cętki w perłowych obwódkach i drobne ciemne plamy.
        for (const [d,x,y] of [[8,2.7,0.52],[12.15,2.8,-0.3],[15,2.8,0.53],
            [17.8,2.4,-0.28],[20.6,1.85,0.32],[23.5,1.24,0]]) {
            sides(x+0.06,y,d,1.35,1.35,0xffde9d);
            sides(x+0.27,y,d,0.88,0.88,0xcd3922);
            sides(x+0.07,1.76-d*0.037,d+0.74,0.63,0.69,0x382919);
        }
        band(11.2,13,1.15,3.5,5.3,0x926332);
        band(13,15,1,3.55,6.05,0xbb8341);
        band(15,16.9,0.84,3.1,5.08,0x8b542a);
        band(21.3,22.94,0.89,2.04,3.45,0xc4562f); // płetwa tłuszczowa
        band(17.5,20.8,1.1,-4.83,-2.36,0xcb8845);
        fins(5.4,-0.75,7.15,0xc5944e,0x8d572f);
        // Pstrąg ma jedynie płytkie wcięcie ogona.
        band(25,27,1.82,-2.18,2.18,0x9a6a37);
        band(27,30,1.36,-3.18,3.18,0xbb8147);
        for (const s of [-1,1]) {
            band(30,31,1.11,2*s-1.6,2*s+1.6,0xa86a38);
            band(31,32,1,3*s-1,3*s+1,0x74492b);
        }
        return;
    }

    if (kind === 'roach') {
        scales([[2,2,1.64],[4,3.55,2.76],[7,4.5,3.72],[11,5,4.59],
            [15,5.2,4.91],[19,4.3,4.04],[22,3.3,2.8],[25,2.22,1.41]],
            0x385553,0x85a4a1,0xc9d2c4,0xfff6df);
        eyes(4.5,0.6,5.42,0xf9522a,1.8);
        sides(1.09,-0.14,0.9,0.28,1.74,0x4e5e56);
        for (const [d,x] of [[8,2.5],[10,2.5],[12.3,2.6],[14.23,2.6],
            [16.2,2.15],[18.2,2.15],[20.4,1.65]]) {
            sides(x+0.06,0.6,d,0.47,1.03,0xd5ede4);
            sides(x+0.08,-0.66,d+0.36,0.57,0.81,0xf7f7e3);
        }
        band(12,14,1,4.5,6.24,0x6d7974);
        band(14,16,1,4,7.35,0x495955);
        band(16,18.3,0.84,3.81,5.76,0x7d7e71);
        band(12,14.7,1.1,-6.73,-4.6,0xf25625);
        band(17.8,20.9,1,-5.69,-2.62,0xdc3922);
        fins(5,-0.6,7.28,0xeea05a,0xda502c);
        fork(0xab6451,0xdb5637,0x9f4338);
        return;
    }

    if (kind === 'pike') {
        // Płaski, wydłużony pysk, wysunięta żuchwa i płetwy przy ogonie.
        band(0,5,3.2,-1.02,-0.44,0xe7d697);
        band(0.42,5,3.6,-0.44,-0.21,0x453e20);
        band(0.45,5,3.4,-0.21,0.78,0x74803e);
        band(5,8,4.1,-1.8,1.85,0x727d3e);
        eyes(4.1,0.65,6.23,0xffda49,1.18);
        for (const [a,b,w,r] of [[8,12,4.5,2.48],[12,17,4.62,2.62],[17,21,4.2,2.24],
            [21,23,3.42,1.91],[23,25,2.28,1.29]]) {
            band(a,b,w*0.8,0.55*r,r,0x35472d);
            band(a,b,w,-0.61*r,0.55*r,0x647941);
            band(a,b,w*0.84,-r,-0.61*r,0xe6ddad);
            for (let d = a+0.78; d < b-0.44; d += 1.86) {
                sides(w/2+0.07,0.26*r,d,0.55,1.04,0xdaca75);
                sides(w/2+0.08,-0.29*r,d+0.38,0.69,0.79,0xc0be6b);
            }
        }
        band(18.9,21.13,1,2.08,3.78,0x99873c);
        band(21.13,22.88,0.96,1.69,4.75,0xb79942);
        band(22.88,24,0.81,1.1,3.37,0x665f2d);
        band(20,23.1,1,-3.6,-1.73,0xb88731);
        band(13.7,16,1,-3.74,-2.23,0xa88b3b);
        fins(4.5,-0.58,8.21,0x978532,0xc7a24f);
        fork(0x756533,0xbb8e30,0x705631);
        return;
    }

    if (kind === 'sardine' || kind === 'mackerel') {
        const striped = kind === 'mackerel';
        const back = striped ? 0x145568 : 0x245086;
        const flank = striped ? 0x3aa6a4 : 0x428dd2;
        const line = striped ? 0x9be2d7 : 0x95ecff;
        const scale = striped ? 1.12 : 0.92;
        // Opływowy grzbiet, linia boczna, srebrny brzuch, wąski trzon ogona.
        let a = 0;
        for (const [b, w, r] of [[2,2,1.7],[4,3.8,2.4],[7,4.7,3.2],[11,5.25,3.6],
            [15,5,3.5],[18,4.45,3.1],[21,3.55,2.55],[23,2.5,1.77],[25,1.95,1.26]]) {
            const high = r * scale;
            band(a,b,w*0.86,0.65*high,high,back);
            band(a,b,w,0.16*high,0.65*high,flank);
            band(a,b,w,0,0.16*high,line);
            band(a,b,w,-0.6*high,0,0xbad8e5);
            band(a,b,w*0.88,-high,-0.6*high,0xf4faf9);
            a = b;
        }
        eyes(4.7, 0.46, 5.45, 0xffdc83, 1.75);
        sides(1.08, -0.22, 0.74, 0.37, 1.47, 0x365568);
        if (striped) {
            for (const [d, x, y] of [[8,2.625,2],[10.5,2.625,1.96],[12.9,2.5,1.87],
                [15.65,2.225,1.64],[18.45,1.775,1.35],[20.54,1.775,1.38]]) {
                sides(x+0.07, y, d, y*0.67, 0.93, 0x153749);
                sides(x+0.07, y*0.47, d+0.45, y*0.39, 0.68, 0x20485a);
            }
        } else {
            for (const [d,x] of [[8,2.625],[10,2.625],[12,2.5],[14,2.5],[16,2.225]]) {
                sides(x+0.07, 0.97, d, 0.75, 0.75, back);
            }
        }
        band(10,12,1.05,3*scale,4.9*scale,back);
        band(12,14,0.90,3*scale,5.9*scale,flank);
        band(14,15.75,0.85,3*scale,4.55*scale,back);
        band(18.1,20.9,0.86,-3.65*scale,-2.4*scale,0x699ea4);
        fins(5.25, -0.32, 7.6, 0x6997b5, 0x395d7f);
        fork(back, 0x548ca3, 0x205072);
        return;
    }

    if (kind === 'clownfish') {
        const sunny = 0xff941e, orange = 0xfa5d13, shadow = 0xd84011;
        // Trzy jasne przepaski przechodzą także przez grzbiet i brzuch.
        let a = 0;
        for (const [b,w,r,bar] of [[2,3,2],[4,5,3.6],[7,6,5],[8,6.3,5.4,ink],
            [10.5,6.8,5.9,pearl],[11.3,7,6.1,ink],[15,7,6.1],[16,6.8,6,ink],
            [19,6.3,5.7,pearl],[20,5.8,5.1,ink],[22,5,4.4],[24,4,3.4],
            [24.7,3.4,2.8,ink],[26.5,3,2.35,pearl],[27.2,2.9,2.3,ink]]) {
            if (bar) band(a,b,w,-r,r,bar);
            else {
                band(a,b,w*0.84,0.58*r,r,sunny);
                band(a,b,w,-r*0.68,r*0.58,orange);
                band(a,b,w*0.82,-r,-r*0.68,shadow);
            }
            a = b;
        }
        eyes(6, 1.1, 5.38, 0xffbf4b);
        sides(1.59, -0.35, 0.88, 0.42, 1.75, 0x953719);
        for (const [a,b,y,top] of [[8.1,11,5,7],[11,14.9,5,7.8],[14.9,20.1,5,7.3],[20.1,22,4,6]]) {
            band(a,b,1.26,y,top,sunny);
            band(a,b,1.02,top,top+0.8,ink);
        }
        band(16.1,21,1.38,-7.2,-4.8,shadow);
        band(17,21,1.18,-7.85,-7.2,ink);
        band(27.2,29,1.73,-3.6,3.6,orange);
        band(29,31,1.44,-4,4,sunny);
        band(31,32,1.15,-3.5,3.5,ink);
        for (const s of [-1,1]) band(28,31,1.25,4.4*s-0.4,4.4*s+0.4,ink);
        fins(7, -0.1, 11.6, sunny, ink);
        return;
    }

    // Cienki, wysoki dysk ryb rafowych. Dalej ku ogonowi grzbiet i płetwa
    // odbytowa płynnie przechodzą w kontrastujące obramowanie.
    const tang = kind === 'tang';
    const gold = 0xffcc25, lemon = 0xffee48;
    const edge = tang ? 0x101a46 : 0xe99311;
    const main = tang ? 0x2261ec : pearl;
    const lower = tang ? 0x3fbcff : 0xffdc58;
    let a = 0;
    for (const [b,w,r] of [[2,1.95,1.86],[4,3,3.8],[7,4.6,5.8],[10,5.2,7.1],
        [13,5.45,7.75],[17,5.3,8.05],[20,4.8,7.5],[22,3.65,6.45],[24,2.6,4.44],[25,2.1,2.15]]) {
        const bar = !tang && b===7;
        band(a,b,w,-0.64*r,r*0.64,bar ? ink : main);
        band(a,b,w*0.7,-r,-0.64*r,bar ? ink : lower);
        band(a,b,w*0.7,r*0.64,r,bar ? ink : tang ? 0x2545b7 : gold);
        if (b >= 10 && b <= 22) {
            band(a,b,1.06,r,r+1.3,edge);
            band(a,b,1.06,-r-0.98,-r,edge);
        }
        a = b;
    }
    eyes(4.6, 0.85, 5.38, tang ? 0x79dfff : gold, 1.73);
    sides(1.06, -0.23, 0.87, 0.45, 1.73, edge);
    if (tang) {
        // Czarna pętla z błękitnym oknem i żółty klin na ogonie.
        for (const [d,x,span,y,h] of [[8.5,2.6,3,3,3],[11.5,2.725,3,3.8,3],
            [15,2.65,4,4,2.7],[18.5,2.4,3,2.1,5.8],[21,1.825,2,0.8,6.7],
            [23,1.3,2,0,5.8],[11.5,2.725,3,-0.35,1.6],[15,2.65,4,-0.77,2.2]]) {
            sides(x+0.09,y,d,h,span-0.09,edge);
        }
        sides(1.49, -0.18, 23.2, 1.73, 1.59, gold);
        fork(gold, lemon, edge);
        fins(5.2, -0.8, 8.3, 0x3171cb, lemon);
    } else {
        for (const [d,x] of [[8.4,2.6],[11.2,2.725],[14.5,2.65],[17.31,2.4]]) {
            sides(x+0.08, 2.04, d, 4.36, 1.24, gold);
            sides(x+0.08, -2.04, d+0.78, 3.8, 1.25, gold);
        }
        sides(2.38, 2.18, 19.65, 5.43, 5.3, pearl);
        sides(2.60, 2.18, 19.65, 4.21, 4.16, ink);
        sides(2.81, 2.53, 19.72, 2.36, 2.1, 0x2e4663);
        band(25,27,1.56,-2,2,edge);
        band(27,29,1.29,-3.15,3.15,gold);
        band(29,31,1.1,-4.21,4.21,lemon);
        band(31,32,0.94,-4,4,pearl);
        fins(5.2, -0.84, 8.8, 0xffad27, 0xffda49);
    }
}

// Przesunięcie narasta ku ogonowi. Ta sama funkcja na każdym przekroju
// utrzymuje ciągłość bryły, w tym u nasady płetwy ogonowej.
export const FISH_SWIM_GLSL = /* glsl */ `
void swimFish(inout vec3 p, inout vec3 n, float part, vec3 pivot, vec4 motion, float clock) {
    float len = part > 1.0 ? part - 1.0 : pivot.z;
    if (part > 1.0) {
        float side = sign(pivot.x);
        float stroke = 0.5 + 0.5 * sin(motion.x + side * 0.29 + clock * 0.52 + motion.w * 6.28);
        float angle = side * (0.32 * stroke + 0.17 * max(0.0, -side * motion.y) - 0.09);
        float c = cos(angle), s = sin(angle);
        mat2 sweep = mat2(c, s, -s, c);
        p.xz = pivot.xz + sweep * (p.xz - pivot.xz);
        n.xz = sweep * n.xz;
    }
    float u = max(0.0, (0.28 - p.z / len) / 0.78);
    float phase = motion.x - 4.3 * u;
    float amp = (0.055 + 0.065 * motion.z) * (0.91 + 0.18 * motion.w);
    float wave = amp * sin(phase) - 0.115 * motion.y;
    float slope = -(2.0 * u * wave - 4.3 * u*u * amp * cos(phase)) / 0.78;
    p.x += len * u*u * wave;
    // Rzut zgiętego ogona na oś ciała jest krótszy.
    float fold = 0.88 * wave * wave + 0.48 * amp * amp;
    p.z += len * u*u*u * fold;
    n = normalize(vec3(n.xy, n.z - slope * n.x));
}
`;
