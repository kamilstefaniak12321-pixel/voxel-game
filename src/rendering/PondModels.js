// +Z wskazuje pysk, y = 0 to podłoże. Osobne stawy pozostają częścią
// wspólnej geometrii gatunku, włącznie z palcami żaby i szczypcami raka.
const frogUnit = 0.36 / 24;
const crayUnit = 0.55 / 44;

// Łagodnie zwężający się ogon kijanki. Wspólna geometria z żabą,
// wycofywana w miarę wzrostu tylnych i przednich łapek.
export function tadpoleTail(box) {
    for (let i=0;i<5;i++) {
        const z=-.083-.044*i;
        const w=.051-.009*i;
        box(0,.063,z,w,.071-.012*i,.051,0x353825,5);
        box(0,.073,z,w*.42,.094-.012*i,.048,0x8c894e,5);
    }
}

export function spawnCluster(box) {
    for (let i=0;i<14;i++) {
        const angle=i*2.4, r=.048*Math.sqrt(i);
        const x=r*Math.sin(angle), z=r*Math.cos(angle), y=.015*Math.sin(i*3.7);
        const size=.059+.008*Math.cos(angle);
        box(x,y,z,size,size*.8,size,i%3 ? 0xbdb975 : 0xe7d59a);
        box(x+.004,y+size*.36,z,size*.54,size*.26,size*.5,0x514135);
    }
}

export function buildPondAnimal(kind, box) {
    const u = kind === 'frog' ? frogUnit : crayUnit;
    const piece = (part = 0, px = 0, py = 0, pz = 0) =>
        (x, y, z, w, h, d, color) => box(x*u, y*u, z*u, w*u, h*u, d*u,
            color, part, px*u, py*u, pz*u, 1);
    if (kind === 'frog') frog(piece);
    else if (kind === 'crayfish') crayfish(piece);
    else throw new RangeError('Nieznane zwierzę słodkowodne: ' + kind);
}

function frog(piece) {
    const body = piece();
    const fern = 0x618f31, moss = 0x445f28, dark = 0x273b1a, lime = 0xa6c648;
    const belly = 0xe6dda2, toes = 0xb9b55e;
    body(0,4.2,-2.5,12,6,13,fern);
    body(0,2.1,-1,10.5,2.1,10.6,belly);
    body(0,7.3,-1.7,9.2,2.6,11.8,moss);
    body(0,4.3,-9.6,8.5,4.4,2.8,moss);
    body(0,8.63,-1.42,0.84,0.35,11.66,lime);
    // Szeroka szczęka, linia pyska i jasny worek gardłowy.
    body(0,6.6,6.65,14,5.1,7.3,fern);
    body(0,6.16,10.68,11.8,3.2,2.34,0x749e36);
    body(0,4.67,10.81,11.4,0.48,2.28,dark);
    body(0,3.87,8.4,12.6,1.28,6.5,belly);
    piece(1,0,4,7)(0,3.12,7.5,9.3,3.32,7.2,0xf5edbb);
    for (const s of [-1,1]) {
        body(2.5*s,7.54,11.52,0.85,0.73,0.96,dark);
        body(4.4*s,9.3,7.5,4.1,4,4.4,moss);
        body(4.43*s,9.65,8.15,4.35,3.42,3.86,0xeaba45);
        body(4.55*s,10.25,8.86,4.55,1.24,2.89,0x1b2014);
        body(5.34*s,10.41,10.28,0.8,0.69,0.46,0xfff9d1);
        body(6.91*s,6.64,5.2,0.45,2.64,2.44,0x586428);
        body(4.66*s,7.42,-1.83,1.22,1.66,11.23,lime);
        for (const [x,z,r] of [[2.28,2.3,1.62],[3.1,-1.2,1.28],[2,-4.65,1.9]]) {
            body(x*s,8.55,z,r,0.48,r*1.32,dark);
        }
        body(5.94*s,5.54,-1.5,0.48,1.7,2.58,moss);
        // Biodro i kolano. Dolna część nogi podąża za końcem uda.
        const thigh = piece(2,5*s,4,-6);
        thigh(6.55*s,4,-3,4.5,4.6,8.6,fern);
        thigh(6.88*s,6.22,-3.12,3,1,1.82,moss);
        thigh(7.51*s,4.22,-0.46,3.3,3.62,3.72,0x7d9d3e);
        const shin = piece(3,8*s,4,0);
        shin(8.42*s,2.16,-3.6,2.84,2.77,8.7,moss);
        shin(8.1*s,1.09,-7.98,3.35,1.72,3.47,fern);
        const arm = piece(4,5.5*s,4.5,4);
        arm(6.78*s,3.2,3.72,2.9,4.82,2.77,0x82a442);
        arm(7.43*s,1.04,5.17,2.65,1.67,4.02,0x98b550);
        for (let i = -1; i <= 1; i++) {
            shin((8.1+i*1.34)*s,0.52,-10.07,1.08,1.04,i ? 2.71 : 3.86,toes);
            arm((7.47+i*1.11)*s,0.45,7.77,0.93,0.9,i ? 2.26 : 3.12,toes);
        }
    }
}

function crayfish(piece) {
    const shell = piece();
    const rust = 0xa74d2a, clay = 0x82412b, wine = 0x592c27, ember = 0xd97436;
    shell(0,4.26,1.7,9.2,5.1,12.6,clay);
    shell(0,6.88,1.41,7.16,2.57,10.43,0x73402a);
    shell(0,8.06,2.23,1.2,0.68,8.1,0xa56439);
    shell(0,5.84,8.41,2.33,2.11,4.82,rust);
    // Odwłok z zachodzącymi na siebie płytkami i wachlarzem ogona.
    for (let i = 0; i < 6; i++) {
        const z = -5.34-i*2.09, w = 8.44-i*0.67;
        shell(0,3.93-i*0.27,z,w,4.55-i*0.36,2.2,i % 2 ? clay : 0x93492b);
        shell(0,4.23-i*0.27,z-0.7,w+0.12,4.32-i*0.34,0.42,wine);
    }
    shell(0,1.87,-19,3.84,1.81,6,rust);
    for (const s of [-1,1]) {
        shell(s*2.91,1.82,-18.54,2.52,1.43,5.16,clay);
        shell(s*4.86,1.72,-17.5,1.94,1.08,3.69,ember);
        shell(s*2.9,6.91,7,1.82,2.45,2.78,rust);
        shell(s*3.1,7.91,7.86,1.97,1.93,2.25,0x241d1c);
        shell(s*3.59,8.34,8.91,0.59,0.56,0.57,0xffdec0);
        const feeler = piece(1,s*1.61,6.5,8);
        for (let i = 0; i < 4; i++) {
            feeler(s*(1.61+i*0.42),6.5+i*0.41,9.4+i*3.6,
                0.86-i*0.11,0.85-i*0.1,3.6,i < 2 ? ember : 0xee9954);
        }
        const claw = piece(2,s*4,4,5.5);
        claw(s*5.87,4,6.03,4.36,2.84,3.09,wine);
        claw(s*7.92,4.13,8.44,3.74,2.71,4.68,clay);
        claw(s*8.46,4.45,12.52,5.92,4.1,5.59,rust);
        claw(s*8.63,6.39,12.46,4.11,0.92,4.12,0xc86a33);
        claw(s*10.08,4.66,17.04,2.81,3.05,5.53,0xb9572b);
        claw(s*9.38,4.68,20,2.15,2.3,2.69,ember);
        claw(s*6.11,4.56,16.82,2.17,2.58,4.27,0xd36530);
        claw(s*6.67,4.59,19.01,1.65,1.9,1.91,0xf39343);
        // Cztery pary nóg krocznych z osobnymi fazami podporu.
        for (let i = 0; i < 4; i++) {
            const z = 3.35-i*2.26, step = 0.66-i*0.49;
            const leg = piece(3+i,s*4,3.1,z);
            leg(s*5.8,3.18,z,4.12,1.61,1.43,0xb76034);
            leg(s*8.81,2.74,z+step,3,1.49,1.29,clay);
            leg(s*10.28,1.61,z+step*2,1.4,2.33,1.21,rust);
            leg(s*11.09,0.47,z+step*2.6,1.49,0.94,1.12,ember);
        }
    }
}

export const POND_SWIM_GLSL = /* glsl */ `
    mat2 pondRotate(float angle) {
        float c = cos(angle), s = sin(angle);
        return mat2(c,s,-s,c);
    }

    void swimFrog(inout vec3 p, inout vec3 n, float part, vec3 pivot, vec4 motion, float clock) {
        float growth = swimState.w;
        if (part > 4.5) {
            float tail = 1.0 - smoothstep(0.52,0.8,growth);
            vec3 root = vec3(0.0,0.063,-0.055);
            p = root + (p-root)*tail;
            float t = max(0.0,-0.055-p.z);
            mat2 bend = pondRotate(sin(motion.x-11.0*t)*t*2.8);
            p.xz = root.xz + bend*(p.xz-root.xz);
            n.xz = bend*n.xz;
            return;
        }
        if (part > 1.5 && growth < 0.8) {
            float limb = part > 3.5 ? smoothstep(0.49,0.8,growth) : smoothstep(0.25,0.69,growth);
            p = pivot + (p-pivot)*limb;
        }
        if (part < 0.5) return;
        float jump = swimState.y;
        if (part < 1.5) {
            float pulse = 0.5 + 0.5 * sin(clock * 4.5 + motion.w * 6.28);
            vec3 scale = vec3(1.0) + vec3(0.09,0.43,0.06) * pulse * (1.0-jump);
            p = pivot + (p-pivot) * scale;
            n = normalize(n/scale);
            return;
        }
        float side = sign(pivot.x);
        // Krótki wyprost i wolniejszy powrót nóg podczas pływania.
        float stroke = smoothstep(-0.88,0.54,sin(motion.x));
        float kick = max(jump, motion.z * stroke);
        vec3 q = p-pivot;
        mat2 sweep;
        if (part < 3.5) {
            mat2 hip = pondRotate(-side * kick * 2.07);
            if (part < 2.5) {
                sweep = hip;
            } else {
                // Przemieszczenie kolana względem biodra (3, 0, 6).
                vec2 bone = vec2(3.0*side,6.0) * ${frogUnit};
                pivot.xz += hip * bone - bone;
                sweep = pondRotate(kick * (0.18 * motion.y - side * 0.32));
                mat2 lift = pondRotate(0.27*kick);
                q.yz = lift * q.yz;
                n.yz = lift * n.yz;
            }
        } else {
            sweep = pondRotate(-0.83*side*kick);
            mat2 reach = pondRotate(-0.72 * jump);
            q.yz = reach * q.yz;
            n.yz = reach * n.yz;
        }
        q.xz = sweep * q.xz;
        n.xz = sweep * n.xz;
        p = pivot+q;
    }

    void swimCrayfish(inout vec3 p, inout vec3 n, float part, vec3 pivot, vec4 motion, float clock) {
        if (part < 0.5) return;
        float side = sign(pivot.x);
        float time = clock + motion.w * 6.28;
        vec3 q = p-pivot;
        float angle;
        if (part < 1.5) {
            angle = side * (-0.11 + 0.16*sin(time*2.83 + side));
            mat2 scan = pondRotate(-0.15 + 0.12*sin(time*3.68-side));
            q.yz = scan * q.yz;
            n.yz = scan * n.yz;
        } else if (part < 2.5) {
            angle = side * (0.088*sin(time*1.57+side) - 0.09) - 0.13*motion.y;
            mat2 raise = pondRotate(-0.10 * (1.0 + sin(time*2.05+side)));
            q.yz = raise * q.yz;
            n.yz = raise * n.yz;
        } else {
            float phase = motion.x + part * 2.37 + side * 1.57;
            angle = side * motion.z * (0.144 - 0.022*side*motion.y) * cos(phase);
            float lift = 0.25 * motion.z * max(0.0,sin(phase));
            mat2 stepUp = pondRotate(side*lift);
            q.xy = stepUp * q.xy;
            n.xy = stepUp * n.xy;
        }
        mat2 sweep = pondRotate(angle);
        q.xz = sweep * q.xz;
        n.xz = sweep * n.xz;
        p = pivot+q;
    }
`;
