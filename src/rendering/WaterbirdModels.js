import * as THREE from 'three';

// +Z wskazuje dziób. Współrzędne krzyżówki i łabędzia liczymy od
// tafli wody, czapli od ziemi. Jeden szkielet obsługuje cztery szaty.
// 0 tułów, 1–6 szyja, 7 głowa, 8–13 skrzydła, 14–19 nogi.
export const JOINT_COUNT = 20;
const mallard = {
    unit: 1/44, hip: -1.2, foot: -8.8, ankle: -5.3, legX: 2.45,
    neckY: 4.9, neckZ: 6.4, step: 2.2, width: 5.2,
    rest: [0.33,0.12,0.76], dive: [1.32,2.1,2.6], fly: [0.98,1.3,1.57],
    wingX: 4.57, wingY: 3.8, wingZ: 3.8, arm: 8, forearm: 5, tip: 12, chord: 7.1,
    bend: 1.03, billDip: 1.26
};
const swan = {
    unit: 1/34, hip: -2, foot: -13.1, ankle: -8.15, legX: 3.7,
    neckY: 7, neckZ: 9.7, step: 4.8, width: 4.55,
    rest: [0.6,0.24,-0.26,-0.37,0.1,0.59],
    dive: [1.34,1.69,2.05,2.5,2.88,3.04],
    fly: [1.3,1.46,1.57,1.56,1.47,1.35],
    wingX: 6.55, wingY: 6, wingZ: 5, arm: 12, forearm: 10, tip: 17, chord: 12.35,
    bend: 0.24, billDip: 1.21
};
const heron = {
    unit: 1/38, hip: 26.1, foot: 0.55, ankle: 12.8, legX: 2.38,
    neckY: 31, neckZ: 7, step: 5, width: 4.42,
    rest: [0.42,0.09,-0.8,-0.81,0.06,0.73],
    dive: [1.25,1.65,2.02,2.4,2.95,3.15],
    fly: [1.61,0.91,-1.03,-1.14,0.29,1.52],
    wingX: 4.8, wingY: 31.7, wingZ: 4.8, arm: 12, forearm: 9.5, tip: 16, chord: 10.1,
    bend: 0.45, billDip: 1.4
};
const rigs = { duck: mallard, hen: mallard, swan, heron };
const sides = [-1,1];

export function buildWaterbird(kind, box) {
    const rig = rigs[kind];
    if (!rig) throw new RangeError('Nieznany ptak wodny: ' + kind);
    const u = rig.unit;
    const piece = joint => (x,y,z,w,h,d,color) => box(joint,x*u,y*u,z*u,w*u,h*u,d*u,color);
    if (rig === mallard) duckBody(piece,kind==='hen');
    else if (rig === swan) swanBody(piece);
    else heronBody(piece);
    const {neckY,neckZ,step,width,rest} = rig;
    for (let i=0; i<rest.length; i++) {
        const y = neckY + (i+0.5)*step;
        const w = width * (1.14-i*0.065);
        const neck = piece(i+1);
        const color = rig===swan ? 0xf6f5ee : rig===heron ? 0xd4d7d4 : kind==='hen' ? 0xb18759 : 0x145146;
        neck(0,y,neckZ,w,step+w*0.32,w,color);
        if (rig===heron && i<4) {
            for (const s of sides) neck(s*w*0.22,y+0.45,neckZ+w*0.51,0.67,step*0.7,0.58,0x444c59);
        }
        if (kind==='duck' && i===1) neck(0,y-0.12,neckZ,w*1.25,1.15,w*1.22,0xfff9ec);
    }
    const head = piece(7);
    const add = (x,y,z,w,h,d,color) => head(x,neckY+rest.length*step+y,neckZ+z,w,h,d,color);
    if (rig===heron) heronHead(add);
    else if (rig===swan) swanHead(add);
    else duckHead(add,kind==='hen');
    for (const s of sides) {
        wing(piece,kind,rig,s);
        leg(piece,rig,s);
    }
}

function duckBody(piece, hen) {
    const body = piece(0);
    const back = hen ? 0x76513a : 0x888686, breast = hen ? 0xb48659 : 0x843d2d;
    body(0,1.4,-1.5,10.45,8.35,15.4,hen ? 0xa57a51 : 0xbdb9ae);
    body(0,-2.14,-0.7,8.36,3.56,15,hen ? 0xcdab75 : 0xdedbc8);
    body(0,5.49,-2.63,8.7,3.73,15.33,back);
    body(0,6.6,-1.21,6.16,2.27,10.3,hen ? 0x5f3d2c : 0x6a645c);
    body(0,2.23,6.01,10.35,9.12,5.91,breast);
    body(0,2.41,9.47,7.88,6.31,3.45,hen ? 0xbd905b : 0x9b4832);
    body(0,5.04,5.35,8.74,4.36,6.7,hen ? 0x90673d : 0x6b3228);
    body(0,1.84,-10.65,9.18,7.83,6.64,hen ? 0x694835 : 0x242535);
    body(0,2.96,-14.5,7.6,3.85,4.24,hen ? 0x9f7753 : 0xe7ded1);
    body(0,3.95,-16.71,5.62,2.21,3.12,hen ? 0x5d4434 : 0x393336);
    if (!hen) {
        body(0,5.92,-13.7,2.32,2.32,3.91,0x1b2533);
        body(0,7.51,-14.66,1.85,1.4,2.39,0x282e38);
    }
    for (const s of sides) {
        body(s*4.86,1.36,-9.12,1.09,2.4,6.45,hen ? 0xd4a96b : 0xece9df);
        body(s*3.47,5.62,-9.6,1.91,1.78,4.91,hen ? 0x553826 : 0xaba9a4);
        if (hen) for (let i=0; i<3; i++) {
            body(s*5.12,4.8-i*1.93,6.69+i%2,0.52,1.21,1.14,0x734428);
            body(s*2.52,3.87-i*1.92,11.21,1.4,0.84,0.53,0x8e5732);
        }
    }
}

function duckHead(add, hen) {
    add(0,0.45,0.15,7.25,6.95,8.3,hen ? 0xc49961 : 0x176457);
    add(0,3.87,-0.08,5.8,1.95,6.38,hen ? 0x5b3b2a : 0x14453b);
    add(0,-2.09,1.81,5.67,2.72,6.38,hen ? 0xe0bb7b : 0x123c3c);
    for (const s of sides) {
        add(s*3.6,-0.84,0.47,0.52,2.35,5.1,hen ? 0xd5a769 : 0x248461);
        add(s*3.64,1.31,-0.73,0.36,1.5,6.43,hen ? 0x503225 : 0x165542);
        add(s*3.5,2.45,0.08,0.61,0.89,6.25,hen ? 0xf0cd91 : 0x22774f);
        add(s*3.76,1.27,1.95,0.43,1.89,1.8,0x13181b);
        add(s*3.97,1.74,2.42,0.23,0.53,0.48,0xfffaeb);
    }
    add(0,-0.12,4.42,4.53,2.06,2.9,hen ? 0x614637 : 0xe7ad26);
    add(0,-0.77,7.03,4.69,1.61,4.8,hen ? 0xb26836 : 0xffc634);
    add(0,-1.61,7.38,4.44,0.75,4.2,hen ? 0x805034 : 0xcc7721);
    add(0,-0.98,9.85,4.08,1.48,1.75,hen ? 0x452f27 : 0xe7ac23);
    add(0,-0.55,10.64,1.73,0.81,0.44,0x43342a);
    for (const s of sides) add(s*1.42,0.05,6.28,0.67,0.53,1.3,0x6b4525);
}

function swanBody(piece) {
    const body = piece(0);
    body(0,2.19,-1.51,15.55,12.37,24.5,0xe5e6e2);
    body(0,-3.39,0.23,12.35,3.9,20.36,0xc0c8cc);
    body(0,7.27,-1.87,12.72,5.2,20.03,0xf6f4ea);
    body(0,2.83,10.33,13.43,12.06,7.27,0xf5f2e7);
    body(0,3.81,13.56,9.22,8.35,3.73,0xf9f8ee);
    body(0,8.36,9.62,8.38,6.41,7.8,0xf1f0eb);
    body(0,2.85,-14.64,13.28,10.29,7.66,0xe8e8df);
    body(0,5.32,-18.68,9.27,5.61,6.91,0xf5f2ea);
    body(0,6.68,-22.37,6.49,2.64,5.22,0xe0e1dc);
    for (const s of sides) {
        body(s*5.12,8.87,-6,3.71,4.52,14.4,0xfffcf4);
        body(s*5.95,10.82,-10.45,2.82,3.26,9.68,0xe6e7e4);
        body(s*5.72,12.02,-13.98,2.24,2.7,7.84,0xf7f5eb);
        body(s*4.27,8.89,-15.18,3.24,3.55,8.77,0xf9f7f1);
    }
}

function swanHead(add) {
    add(0,0.5,0.4,6.31,5.87,8.31,0xfffcf3);
    add(0,3.22,0.23,5.13,1.78,6.52,0xf7f5eb);
    add(0,-1.4,2.2,4.88,3.24,6,0xe2e1dd);
    add(0,0.1,5.13,4.21,3.48,2.48,0x171820);
    add(0,1.97,5.52,3.16,2.05,2.1,0x29282c);
    add(0,-0.59,8.16,3.68,2.54,4.44,0xff7730);
    add(0,-1.25,11.47,3.2,2.02,3.17,0xf1622d);
    add(0,-1.92,8.76,3.56,0.62,5.5,0x2d2726);
    add(0,-1.85,12.94,2.75,1.3,1.1,0x191922);
    for (const s of sides) {
        add(s*2.91,0.74,3.17,0.73,2.28,3.37,0x27232a);
        add(s*3.19,1.21,1.67,0.54,1.62,1.74,0x12141a);
        add(s*3.43,1.6,2.04,0.19,0.45,0.55,0xfaf8f1);
        add(s*1.77,0.11,7.82,0.47,0.66,1.53,0x9d3e2e);
    }
}

function heronBody(piece) {
    const body = piece(0);
    body(0,30.23,-1.88,11.55,10.44,21.5,0x8795a7);
    body(0,34.75,-1.43,8.36,3.87,18.86,0x6c798b);
    body(0,26.35,0.27,9.42,5.73,16.3,0xc9d1da);
    body(0,30.45,8.15,9.45,11.46,6.35,0xd4d7d3);
    body(0,30.41,-12.63,8.72,6.15,6.57,0x546173);
    body(0,30.89,-16.47,6.34,2.97,5.19,0x41475a);
    for (const s of sides) {
        body(s*4.41,31.72,7.95,0.83,5.04,5.86,0x33394c);
        body(s*2.4,26.64,9.7,1.36,7.93,4.02,0xf1efdc);
        body(s*1.39,26.87,11.33,0.93,5.69,1.24,0x515162);
    }
}
function heronHead(add) {
    add(0,0.44,0.67,5.98,5.16,9.63,0xe6e7df);
    add(0,2.92,0.14,4.63,1.54,7.6,0xf5f3e7);
    add(0,-1.48,3.12,4.65,2.38,6.42,0xfdf7df);
    for (const s of sides) {
        add(s*2.76,1.51,-0.65,0.85,2.2,7.65,0x202231);
        add(s*2.41,2.06,-6.76,1.37,1.23,7.58,0x252535);
        add(s*2.98,0.71,2.42,0.64,2.12,2.42,0xf4c041);
        add(s*3.31,0.72,2.58,0.37,1.18,1.14,0x201c15);
        add(s*3.48,0.99,2.94,0.17,0.36,0.36,0xfffaea);
    }
    // Długi, ostro zakończony dziób z ciemniejszą dolną krawędzią.
    add(0,0,6.1,3.64,2.46,3.4,0xdf9924);
    add(0,-0.26,10.81,2.85,2.07,6.76,0xf2ab28);
    add(0,-0.83,15.98,1.93,1.44,4.54,0xffc84c);
    add(0,-1.12,19.36,1.22,0.89,2.88,0xe99d30);
    add(0,-1.43,10.64,2.72,0.63,7.8,0xa36626);
}

// Lotki poza obrysem przedramienia. W spoczynku ramię i nadgarstek
// biegną do tyłu, przedramię do przodu, tworząc trzy warstwy piór.
const feathers = {
    duck:  [0x6a625d,0x92877b,0x534c49,0x33323c,0x365ac5,0xe9e1d6],
    hen:   [0x5c4232,0xa87a4c,0x805431,0x513328,0x4053a9,0xdaba80],
    swan:  [0xeeeae4,0xfffcf4,0xe0e2e2,0xcacfd2,0xe9e9e7,0xfaf8f2],
    heron: [0x596378,0x929eaf,0x41485a,0x282e40,0x657185,0xbac2cc]
};
function wing(piece,kind,r,s) {
    const [back,light,dark,tip,bar,trim] = feathers[kind];
    const start = s<0 ? 8 : 11;
    const feather = (j,x,y,z,w,h,d,c) => piece(start+j)(
        s*(r.wingX+x),r.wingY+y*r.chord,r.wingZ+z*r.chord,w,h*r.chord,d*r.chord,c);
    const a = r.arm, b = r.forearm, c = r.tip, wrist = a+b;
    feather(0,a*0.49,0,0,a*1.18,0.26,0.96,back);
    feather(0,a*0.5,0.09,0.27,a*1.04,0.2,0.39,light);
    feather(1,a+b*0.5,0,-0.048,b*1.16,0.19,1.04,light);
    for (let i=0; i<4; i++) {
        const x = a+b*(i+0.5)/4;
        feather(1,x,0.005,-0.38,b*0.245,0.13,0.69-i*0.026,i%2 ? dark : tip);
    }
    // Zewnętrzna warstwa pokazuje barwne lusterko także po złożeniu.
    feather(2,wrist+c*0.22,0,-0.02,c*0.54,0.2,0.88,back);
    feather(2,wrist+c*0.23,0,0.255,c*0.51,0.23,0.32,light);
    feather(2,wrist+c*0.35,0,-0.08,c*0.57,0.24,0.37,trim);
    feather(2,wrist+c*0.35,0,-0.07,c*0.56,0.26,0.236,bar);
    for (let i=0; i<6; i++) {
        const end = c*(1-0.032*(i-2)**2);
        const base = c*(0.23+i*0.01);
        feather(2,wrist+(end+base)/2,0.012*i,0.281-i*0.143,
            end-base,0.115,0.15,i%2 ? tip : dark);
    }
}

function leg(piece,r,s) {
    const j = s<0 ? 14 : 17;
    const x = s*r.legX, y = r.foot;
    const color = r===heron ? 0x99713b : r===swan ? 0x39363a : 0xe87021;
    const width = r===heron ? 1.33 : 1.8;
    piece(j)(x,(r.hip+r.ankle)/2,0,width,r.hip-r.ankle+1.6,width,color);
    piece(j+1)(x,(r.ankle+y)/2,0,width*0.88,r.ankle-y+0.93,width*0.88,color);
    const foot = piece(j+2);
    if (r===heron) {
        piece(j)(x,24.03,0,3.54,6.42,3.92,0xb2b9bc);
        piece(j+1)(x,r.ankle+0.15,0,1.81,2.4,1.91,0x785030);
        foot(x,y,0.32,1.26,1.1,7.89,color);
        for (const dir of sides) foot(x+dir*0.84,y,2.44,0.91,0.89,4.68,0x816234);
    } else {
        const size = r===swan ? 1.37 : 1;
        foot(x,y,1.47*size,size*2.52,0.92,size*3.86,color);
        foot(x,y-0.04,3.55*size,size*4.44,0.81,size*2.18,color);
    }
}

// Przeniesienie punktu zawiasu do końca poprzedniej kości. Obrót
// podajemy w osiach całego ptaka, dzięki czemu dziób łatwo poziomować.
const angles = new THREE.Euler(), pivot = new THREE.Vector3();
function place(m,parent,x,y,z,pitch,yaw=0,roll=0,scale=1) {
    pivot.set(x,y,z);
    if (parent) pivot.applyMatrix4(parent);
    m.makeRotationFromEuler(angles.set(pitch,yaw,roll,'YZX'));
    if (scale!==1) m.scale(pivotScale.setScalar(scale));
    const e = m.elements;
    m.setPosition(pivot.x-e[0]*x-e[4]*y-e[8]*z,
        pivot.y-e[1]*x-e[5]*y-e[9]*z, pivot.z-e[2]*x-e[6]*y-e[10]*z);
}
const pivotScale=new THREE.Vector3();
const mix = (a,b,t) => a+(b-a)*t;

export function poseWaterbird(kind, pose, m) {
    const r = rigs[kind];
    if (!r) throw new RangeError('Nieznany ptak wodny: ' + kind);
    const {phase,time,seed,flight,walk,glide} = pose;
    const youth=pose.youth ?? 0;
    const feed = pose.feed * (1-flight);
    const quiet = (1-feed)*(1-flight);
    const u = r.unit, hip = r.hip*u;
    const breath = Math.sin(time*2.76+seed*6.28);
    const look = pose.look*(1-feed)*(1-0.91*flight);
    place(m[0],null,0,hip,0,r.bend*feed+quiet*(0.012*breath+0.019*walk*Math.cos(phase*2)));
    for (let i=0; i<6; i++) {
        if (i>=r.rest.length) { m[i+1].identity(); continue; }
        const t = (i+1)/r.rest.length;
        const bend = r.rest[i] + (r.dive[i]-r.rest[i])*feed + (r.fly[i]-r.rest[i])*flight;
        const sway = quiet*(0.029*breath+0.065*walk*Math.cos(phase*2-t));
        place(m[i+1],m[i],0,(r.neckY+i*r.step)*u,r.neckZ*u,bend+sway,look*t*0.72,-0.19*look*t,1-.16*youth);
    }
    const n = r.rest.length;
    const tilt = r.billDip*feed + quiet*(0.032+0.053*Math.sin(time*1.47+seed*21));
    place(m[7],m[n],0,(r.neckY+n*r.step)*u,r.neckZ*u,tilt,look,0,1+.23*youth);
    const folded = 1-flight, flap = (1-glide)*flight;
    for (let side=0; side<2; side++) {
        const s = 2*side-1;
        // Echa ruchu barku w łokciu i nadgarstku wyginają skrzydło na
        // powrocie. W locie szybowcowym lotki lekko unoszą się na końcach.
        const first = 8+side*3;
        let x = r.wingX;
        for (let i=0; i<3; i++) {
            const yaw = (i===1 ? -1.38 : 1.47)*folded + (i===1 ? -0.22 : 0.26)*flight;
            const beat = phase-i*0.47;
            const roll = flight*(0.07+0.09*glide)
                + flap*((r===swan ? 0.68 : 0.79)*Math.sin(beat)-0.125*i*Math.max(0,Math.cos(beat)));
            const twist = -1.56*folded + flap*0.23*Math.cos(beat);
            const parent = i ? m[first+i-1] : null;
            place(m[first+i],parent,s*x*u,r.wingY*u,r.wingZ*u,twist,s*yaw,s*roll);
            x += i ? r.forearm : r.arm;
        }
        for (let i=0; i<3; i++) m[first+i].premultiply(m[0]);
        // Obie nogi pracują naprzemiennie. Czapla przenosi stopę nad
        // podłożem, płetwonogi składają błony przy powrocie do przodu.
        const leg = 14+side*3, her = r===heron;
        const stride = s*Math.sin(phase)*walk;
        const lift = Math.max(0,s*Math.cos(phase))*walk;
        // Na lodzie kaczka stawia całą błonę płasko i unosi ją
        // przy kolejnym kroku. Podczas pływania zagarnia nią wodę.
        const ice = pose.onIce && !flight;
        const upper = ice ? .53*lift-.58*stride : her ? 0.28*lift-0.32*stride : 0.23+stride*0.75;
        const lower = ice ? -.78*lift-.58*stride : her ? -0.56*lift-0.32*stride : -0.36+stride*0.71;
        const ankle = ice ? -.27*lift : her ? lift*0.2 : 0.25+1.24*lift;
        const lx = s*r.legX*u;
        const trail = flight*(1-walk);
        place(m[leg],null,lx,hip,0,mix(upper,1.51,trail));
        place(m[leg+1],m[leg],lx,r.ankle*u,0,mix(lower,1.49,trail));
        place(m[leg+2],m[leg+1],lx,r.foot*u,0,mix(ankle,3.09,trail));
    }
}
