// Współrzędne w połówkach piksela bloku. Nos jest skierowany w +Z.
// Każda bryła danej płetwy ma wspólny staw, także przy skręcie.
const unit = 1 / 32;

export function buildOceanAnimal(kind, box) {
    const piece = (part = 0, px = 0, py = 0, pz = 0) =>
        (x, y, z, w, h, d, color, alpha = 1) => box(
            x * unit, y * unit, z * unit, w * unit, h * unit, d * unit,
            color, part, px * unit, py * unit, pz * unit, alpha
        );
    if (kind === 'turtle') turtle(piece);
    else if (kind === 'jelly') jelly(piece);
    else throw new Error('Nieznany model morski ' + kind);
}

function turtle(piece) {
    const shell = piece();
    const seam = 0x384530, rim = 0xc5ac69, belly = 0xe9d49a;
    const skin = 0x709562, scale = 0x345c47;

    // Podwinięty brzeg karapaksu i jaśniejszy, węższy plastron.
    for (const [z, length, width] of [
        [-18, 4, 12], [-14, 4, 20], [-9, 6, 25], [-2, 8, 28],
        [5, 6, 26], [10, 4, 22], [13, 2, 15]
    ]) {
        shell(0, -0.5, z, width, 3, length, seam);
        shell(0, -2.55, z, width - 1, 1.1, length, rim);
        shell(0, -3.6, z, width - 5, 1, length, belly);
        for (const side of [-1, 1]) {
            shell(side * (width * 0.5 - 1.45), 1.1, z, 2.45, 0.7, length - 0.5, 0x978945);
        }
    }
    shell(0, -4.55, -1, 15, 0.9, 20, 0xf6e5ae);
    shell(0, -1.7, -21.2, 2.5, 1.8, 4.3, skin);

    // Tarczki z przesuniętymi rzędami i ciepłym środkiem na ciemnym tle.
    function scute(x, z, w, d, h, tone, glint) {
        const y = 0.5 + h * 0.5;
        shell(x, y, z, w, h, d - 2.4, tone);
        for (const side of [-1, 1]) {
            shell(x, y - 0.18, z + side * (d / 2 - 0.6), w - 2.3, h - 0.36, 1.2, tone);
        }
        shell(x, h + 0.67, z, w * 0.54, 0.34, d * 0.44, glint);
        shell(x - 0.24 * w, h + 0.60, z + d * 0.25, 1.1, 0.28, 1.2, 0xabb05d);
    }
    scute(0, -16.6, 7.8, 6, 2, 0x656c39, 0x908044);
    scute(0, -10.1, 9.0, 6.4, 4.1, 0x777435, 0xa59548);
    scute(0, -3.1, 9.4, 6.8, 5.2, 0x79843e, 0xb6ac52);
    scute(0, 4, 9.2, 6.7, 4.7, 0x657337, 0x9c9b42);
    scute(0, 10.1, 8.3, 5, 2.9, 0x788044, 0x9f984a);
    for (const side of [-1, 1]) {
        scute(6.6 * side, -13.1, 3.9, 5.4, 2.1, 0x566a38, 0x889746);
        scute(7.7 * side, -6.7, 5.5, 6.8, 3.1, 0x66733c, 0x939c48);
        scute(8.1 * side, 0.6, 6.1, 7, 3.5, 0x586637, 0x839246);
        scute(6.9 * side, 7.2, 4.2, 5.6, 2.6, 0x69763a, 0x91974f);
    }

    // Szyja i pysk. Jasna szczęka, łuski, nozdrza i błysk w tęczówce.
    const head = piece(3, 0, -1.8, 11);
    head(0, -1.7, 15.4, 6.7, 4.9, 10, 0x809e61);
    head(0, -0.7, 20.7, 9.8, 6.5, 8.2, skin);
    head(0, -1.25, 24.7, 7.8, 4.8, 2.4, 0x96a962);
    head(0, -3.12, 24.3, 7.5, 1.65, 3.5, 0xe1cd87);
    head(0, -1.55, 25.9, 7.35, 0.66, 0.44, 0x42543c);
    head(0, 2.74, 20, 4, 0.38, 5.1, scale);
    for (const s of [-1, 1]) {
        head(3.1 * s, 2.68, 21.3, 1.6, 0.46, 3.8, 0x4e7849);
        head(2.1 * s, 0.22, 25.9, 0.78, 0.61, 0.35, scale);
        head(4.9 * s, -0.08, 22.35, 0.55, 3.35, 3.2, 0xe8c878);
        head(5.15 * s, -0.03, 22.5, 0.54, 2.74, 2.5, 0x122929);
        head(5.47 * s, 0.54, 23.03, 0.16, 0.83, 0.76, 0xfffae7);
        head(4.88 * s, -1.7, 19.1, 0.45, 1.76, 2, scale);
        head(4.85 * s, 0.55, 18.6, 0.45, 1.8, 2.56, 0x50724b);
        head(3.36 * s, -2.1, 15.5, 0.44, 1.69, 1.42, 0x476947);

        // Łagodnie wygięte wiosła zwężają się za nadgarstkiem.
        const fin = piece(1, s * 9.5, -2, 8.3);
        for (let i = 0; i < 7; i++) {
            const x = [11.4, 14.8, 18, 21, 24, 27, 29.7][i];
            const z = [8.55, 9.8, 10.5, 11, 10.8, 10.3, 9.8][i];
            const span = [4, 3.3, 3.2, 3.1, 3.1, 3, 2.5][i];
            const chord = [6.8, 7.7, 8.1, 7.6, 6.4, 4.8, 2.9][i];
            const thick = 2.5 - i * 0.23;
            fin(x * s, -2, z, span, thick, chord, skin);
            fin(x * s, -2 + thick / 2, z - 0.45, span - 0.55, 0.48, chord * 0.48,
                i % 2 ? scale : 0x4d7045);
            fin(x * s, -2.15, z + chord / 2, span - 0.2, thick * 0.66, 0.52, 0xb2b773);
        }
        const rear = piece(2, 7.5 * s, -2.2, -13.5);
        for (let i = 0; i < 4; i++) {
            const x = [8, 10.2, 12.1, 13.2][i] * s;
            const z = -14 - i * 2.6;
            rear(x, -2.2, z, 5.8 - 0.6 * i, 2.2 - 0.28 * i, 2.6, skin);
            rear(x, -1.1 - i * 0.14, z, 3.9 - 0.6 * i, 0.44, 1.9, scale);
        }
    }
}

function jelly(piece) {
    // Najpierw wnętrze dzwonu, później jego półprzezroczysta otoczka.
    const bell = piece();
    const pearl = 0xffedc3, coral = 0xff8daf, iris = 0xcda0ff;
    bell(0, 3.3, 0, 6, 6, 6, 0xffbbdc, 0.56);
    for (const s of [-1, 1]) {
        bell(s * 4.5, 5.2, 0, 3, 2.5, 4, pearl, 0.82);
        bell(0, 5.2, s * 4.5, 4, 2.5, 3, pearl, 0.82);
    }
    // Cienkie nici i szersze, pofałdowane ramiona gębowe.
    for (let i = 0; i < 12; i++) {
        const inner = i >= 8;
        const theta = inner ? (i + 0.5) * Math.PI / 2 : i * Math.PI / 4;
        const radius = inner ? 3.2 : 8.9;
        const x = Math.cos(theta) * radius, z = Math.sin(theta) * radius;
        const strand = piece(1, x, 0, z);
        const length = inner ? 20 : [31, 23, 28, 20, 30, 25, 22, 27][i];
        const steps = inner ? 5 : 6, step = length / steps;
        for (let j = 0; j < steps; j++) {
            const w = inner ? (j % 2 ? 3.2 : 2.2) : 1.1 - 0.085 * j;
            const color = j === steps - 1 ? pearl : inner ? coral : (i % 2 ? iris : 0xffbad7);
            strand(x, 0.6 - (j + 0.5) * step, z, w, step, w, color, inner ? 0.74 : 0.83);
        }
    }
    // Każda warstwa ma ośmiokątny obrys. Szerokość rośnie ku dołowi.
    function layer(y, h, width, color, opacity) {
        const band = width * 0.13;
        bell(0, y, 0, width - 4 * band, h, width, color, opacity);
        for (const s of [-1, 1]) {
            bell((width / 2 - 1.5 * band) * s, y, 0, band, h, width - 2 * band, color, opacity);
            bell((width / 2 - 0.5 * band) * s, y, 0, band, h, width - 4 * band, color, opacity);
        }
    }
    layer(1.0, 3.4, 24, 0xce93ff, 0.48);
    layer(4.2, 3, 22, 0xf6a0db, 0.39);
    layer(7.1, 2.8, 18, 0xffc7ea, 0.40);
    layer(9.5, 2, 12, 0xffe6ec, 0.56);
    for (let i = 0; i < 16; ++i) {
        const a = i * Math.PI / 8;
        bell(Math.cos(a) * 10.6, -0.91, Math.sin(a) * 10.6,
            1.92, i % 2 ? 1.5 : 2.4, 1.92, i % 2 ? pearl : coral, 0.90);
    }
}

export const OCEAN_SWIM_GLSL = /* glsl */ `
    mat2 oceanRotate(float radiansValue) {
        float c = cos(radiansValue), s = sin(radiansValue);
        return mat2(c, s, -s, c);
    }

    void swimTurtle(inout vec3 p, inout vec3 n, float part, vec3 pivot, vec4 motion, float clock, float breath) {
        if (part < 0.5) return;
        float side = sign(pivot.x);
        float beat = motion.x + 0.055 * side;
        float swim = motion.z;
        float turn = motion.y;
        vec3 q = p - pivot;
        if (part < 1.5) {
            // Natarcie prowadzi bark. Koniec płetwy dogania go przy powrocie.
            float reach = smoothstep(0.10, 0.64, abs(q.x));
            float phase = beat - 0.38 * reach;
            float power = swim * (1.0 - 0.28 * side * turn);
            float lift = -0.09 + power * (0.63 * cos(phase) - 0.08 * sin(2.0 * phase));
            float fold = smoothstep(-0.15, 1.0, -sin(phase));
            float sweep = -0.20 + power * (0.27 * cos(phase - 0.5) - 0.66 * fold)
                - 0.21 * reach - 0.19 * side * turn;
            // Przy powrocie ustawia płetwę krawędzią do wody i podciąga ją do tyłu.
            mat2 pitch = oceanRotate(power * (0.44 * sin(phase) - 0.70 * fold));
            mat2 flap = oceanRotate(lift * side);
            mat2 back = oceanRotate(sweep * side);
            q.yz = pitch * q.yz;
            q.xy = flap * q.xy;
            q.xz = back * q.xz;
            n.yz = pitch * n.yz;
            n.xy = flap * n.xy;
            n.xz = back * n.xz;
        } else if (part < 2.5) {
            mat2 steer = oceanRotate(0.35 * turn + side * (0.13 * sin(beat - 0.8) * swim - 0.07));
            mat2 kick = oceanRotate(0.17 * swim * cos(beat - 1.0) + 0.20 * side * turn);
            q.xz = steer * q.xz;
            q.yz = kick * q.yz;
            n.xz = steer * n.xz;
            n.yz = kick * n.yz;
        } else {
            // Wzrok prowadzi skręt, a szyja kompensuje ruch tułowia.
            float gaze = clock * 0.87 + motion.w * 6.283185;
            mat2 look = oceanRotate(-0.31 * turn + 0.064 * sin(gaze));
            mat2 nod = oceanRotate(-0.06 + 0.044 * cos(beat - 0.8) * swim + 0.05 * sin(gaze * 0.63) - 0.62 * breath);
            q.xz = look * q.xz;
            q.yz = nod * q.yz;
            n.xz = look * n.xz;
            n.yz = nod * n.yz;
        }
        p = pivot + q;
    }

    void swimJelly(inout vec3 p, inout vec3 n, float part, vec3 pivot, vec4 motion, float clock) {
        // Szybki skurcz, krótki odrzut i wolne napełnianie dzwonu.
        float phase = mod(motion.x, 6.283185);
        float pulse = smoothstep(0.0, 1.570796, phase) * (1.0 - smoothstep(1.570796, 6.283185, phase));
        float drop = max(0.0, -p.y);
        float squeeze = 1.0 - 0.26 * pulse * (1.0 - smoothstep(0.01, 0.4, p.y));
        vec3 stretch = vec3(squeeze, 1.0 + 0.12 * pulse, squeeze);
        p *= stretch;
        n = normalize(n / stretch);
        if (part > 0.5) {
            // Ta sama deformacja po obu stronach łączenia segmentów nici.
            float trail = smoothstep(0.0, 1.0, drop);
            float id = motion.w * 6.283185 + dot(pivot.xz, vec2(14.2, 9.7));
            float lag = phase - 4.9 * drop + id;
            p.xz += trail * (vec2(0.091 * sin(lag), 0.065 * cos(lag + 1.1))
                + vec2(0.05 * cos(clock * 0.64 + id), -0.14 - motion.z * 0.055));
            p.y += trail * (0.082 + 0.042 * cos(lag));
        }
    }
`;
