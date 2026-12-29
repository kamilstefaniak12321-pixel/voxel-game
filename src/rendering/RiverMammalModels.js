import { Euler, Vector3 } from 'three';

// Jednostka modelu to centymetr. Nos wskazuje +Z, tafla jest na Y=0,
// a podeszwy na lądzie na Y=-22. Wspólny układ stawów obu gatunków:
// 0 pierś, 1 zad, 2 szyja, 3 głowa, 4 żuchwa, 5–9 ogon,
// 10–17 po dwa stawy każdej łapy, 18 gałąź, 19 uszy.
export const JOINT_COUNT = 20;
const cm = .01;
const sides = [-1,1];
const beaver = {
    neck:19, skull:31, jaw:45, ear:35,
    shoulder:13, chest:16, hip:14, rump:-17,
    tail:[-25,-35,-44,-56,-68], height:-6
};
const otter = {
    neck:20, skull:38, jaw:51, ear:43,
    shoulder:9, chest:17, hip:8, rump:-18,
    tail:[-26,-40,-53,-66,-78], height:-4
};

export function buildRiverMammal(kind,box) {
    if (kind!=='beaver' && kind!=='otter') throw new RangeError('Nieznany ssak wodny: '+kind);
    const piece = joint => (x,y,z,w,h,d,color) => box(joint,x*cm,y*cm,z*cm,w*cm,h*cm,d*cm,color);
    if (kind==='beaver') {
        beaverBody(piece);
        paddle(piece);
        branch(piece(18));
    } else {
        otterBody(piece);
        longTail(piece);
    }
    for (const s of sides) {
        paws(piece,kind==='beaver' ? beaver : otter,s);
    }
}

function beaverBody(piece) {
    const chest = piece(0), hip = piece(1), collar = piece(2);
    // Wysoki zaokrąglony grzbiet i ciemna linia mokrego futra.
    chest(0,0,10,39,26,29,0x864524);
    chest(0,12,8.5,32,8.4,25.4,0x9b5932);
    chest(0,16.3,5.2,23.4,3.8,19.5,0x8c4d29);
    chest(0,-11,11,33,8,24,0x693720);
    hip(0,1.3,-13.7,42.4,27.1,29,0x773b22);
    hip(0,0,-26,34.2,20,10.2,0x64331e);
    hip(0,13,-12.1,35.6,8.6,25.7,0x8d4925);
    hip(0,17,-9.6,24,3.9,19.7,0xa55d32);
    hip(0,-11.4,-12,32.6,7.5,24.3,0x5b2d1f);
    collar(0,2.4,25.8,32.9,23,20.2,0x904922);
    collar(0,12.1,26.8,25.4,7.57,17.4,0xa46030);
    collar(0,-7.2,28.2,23.1,8.4,16.8,0x72361c);
    for(const s of sides) {
        chest(s*18.7,.3,5.2,2.7,10.6,16.4,0x804222);
        chest(s*19.7,-5.7,1.3,1.5,6.1,10.9,0x75381c);
        chest(s*19.4,6.85,13.2,1.39,4.27,12.8,0x99512c);
        chest(s*16.4,10.9,11.3,4.7,5.8,12.3,0xb36736);
        hip(s*20.8,-3.3,-13.5,2.2,14.4,16.85,0x69331f);
        hip(s*21.31,-5.4,-20.3,1.48,8.36,9.3,0x602c1a);
        hip(s*21.19,3.98,-10.65,1.71,7.26,9.48,0x7d4022);
        hip(s*19.4,9.3,-15.2,2.4,9.2,12.7,0x9d5529);
        hip(s*12.7,16.93,-10.9,4.08,2.19,7.81,0xc37844);
        collar(s*15.3,4.1,25.3,4.23,9.6,11.8,0xb86a36);
    }

    const head=piece(3), jaw=piece(4);
    head(0,8.3,40.5,27.2,19.6,22.7,0x995024);
    head(0,17.1,38.2,21.1,6.3,18.3,0xaa6332);
    head(0,11.1,49.5,17.2,9.8,9.3,0x804425);
    head(0,12.6,54.2,11.8,6.6,5.6,0x302321);
    head(0,15.7,55.7,6.6,1.17,2.19,0x725449);
    jaw(0,.15,48.4,18.6,5.4,10.8,0x512819);
    jaw(0,-2.1,47.5,12.7,3.7,9.8,0xc48951);
    for(const s of sides) {
        head(s*11.8,5.5,43,7.5,11.8,14.4,0xb76a34);
        head(s*6.4,5.9,51.3,12.53,8.6,9.7,0xe3aa6a);
        head(s*7.7,6.1,55.8,2.1,1.39,1.65,0x7d4b2c);
        head(s*2.08,1.2,53.05,3.81,5.9,2.1,0xffbb60);
        head(s*12.37,13.2,49.57,5.32,5.37,5.63,0x281a14);
        head(s*14.37,14.1,52.07,1.65,1.68,1.82,0xfff0cc);
        head(s*12.7,16.6,45.1,4.1,2.42,8.72,0xcc8742);
        const ear=piece(19);
        ear(s*11,18,35.4,7.41,7.8,5.34,0x532c1d);
        ear(s*11,19.2,37.9,4.8,4.3,1.95,0xb9764e);
        whiskers(head,s,5,50,0xecc180);
    }
}

function whiskers(head,s,y,z,color) {
    head(s*15.4,y+1,z+2,10.35,.49,.8,color);
    head(s*16.3,y-1.42,z+.48,9.81,.51,.73,color);
}

function otterBody(piece) {
    const chest=piece(0), hip=piece(1), collar=piece(2);
    chest(0,1.4,9,25.5,18.5,31,0x64402e);
    chest(0,10.2,10,19.6,5,27,0x734e38);
    chest(0,-6,9.4,21.3,7.8,28.2,0x9c7658);
    chest(0,-9.1,15.4,16.2,4.8,20.25,0xc29d76);
    hip(0,.2,-16,26.3,19.42,30,0x583628);
    hip(0,9.6,-14,20.8,6.35,25.7,0x674331);
    hip(0,-7.87,-14.5,20.2,6.31,23.9,0x86644a);
    collar(0,2.22,29.3,19.9,18.4,25.7,0x6a4530);
    collar(0,10.4,29.4,16.3,6.7,24.7,0x78523b);
    collar(0,-5.7,32.1,18.4,8.2,22,0xe6c398);
    collar(0,-8.8,30.4,11.33,3.23,22.2,0xf0d4ad);
    for (const s of sides) {
        chest(s*12.1,.42,14.6,2.8,8.1,15.5,0x704b35);
        chest(s*12.8,-3.24,17.4,1.93,6.57,10.25,0x8e694b);
        chest(s*12.46,4.8,8.21,1.65,4.21,12.53,0x77523c);
        chest(s*8.15,11.4,9.8,4.1,3.44,12.13,0x926a48);
        hip(s*12.3,1.79,-16.3,3.79,10.91,17.6,0x654331);
        hip(s*13.39,-3.38,-19,1.94,6.19,13.56,0x543122);
        hip(s*8.8,10.9,-13,4.47,3.1,13.7,0x77533c);
        collar(s*9.54,.2,34.8,2.84,8.21,14.8,0xc19871);
    }

    const head=piece(3), jaw=piece(4);
    head(0,7.5,46,24.5,15.6,20.33,0x754d37);
    head(0,14.36,44.9,18,6.25,15.27,0x835b40);
    head(0,10.7,53.6,14.1,5.56,9.24,0xa27b58);
    head(0,8.66,58.4,8.1,5.72,5.15,0x231e21);
    head(0,10.83,60.87,4.85,1.1,.68,0x725e56);
    jaw(0,-.17,51.6,15.91,6.15,15.39,0xd7b389);
    jaw(0,-2.51,50.93,11.1,3.8,13.75,0xf2dab5);
    jaw(0,1.98,57.66,11.78,1.2,4.28,0x4f2c23);
    for (const s of sides) {
        head(s*10.56,3,47.54,6.1,9.7,13.52,0xc89c72);
        head(s*6.38,5.43,54.94,11.3,6.31,10.2,0xf0d4ab);
        head(s*7.3,5.82,59.9,2.13,1.14,1.18,0x916a4b);
        head(s*10.13,11.2,54.22,5.91,5.83,4.83,0x201c1a);
        head(s*12.33,12.21,56.22,1.9,1.84,1.96,0xfff7dc);
        head(s*10.45,14.4,51.8,4.9,2.14,7.49,0xa3774f);
        const ear=piece(19);
        ear(s*11.73,13,42.4,5.12,6.9,5.85,0x4b3225);
        ear(s*12.16,13.74,44.72,3.44,4.05,2.5,0xbe9470);
        whiskers(head,s,5.7,53.45,0xf6e2c6);
    }
}

function paddle(piece) {
    // Owłosiona nasada przechodzi w płaską, ciemną łuskę.
    piece(5)(0,-5,-30,17,14,15.2,0x563021);
    piece(6)(0,-6,-40,14,8,13.3,0x3e2a24);
    piece(7)(0,-6,-50,20,5.75,14.4,0x3b2e2a);
    piece(8)(0,-6,-62,21.5,4.87,14.7,0x352826);
    piece(9)(0,-6,-71.7,15.7,4.25,10.6,0x33231f);
    for(const s of sides) {
        piece(7)(s*5,-3.3,-50+s,6,1.14,3.8,0x574136);
        piece(8)(s*4,-3.76,-62+s*2.7,7.63,1.25,4.3,0x503b32);
        piece(9)(s*3,-4,-71+s,4.3,1.11,4.26,0x47372f);
    }
}

function longTail(piece) {
    for(let i=0;i<5;i++) {
        const start=otter.tail[i], end=otter.tail[i+1] ?? -87;
        const z=(start+end)/2, d=start-end;
        const w=15.3-i*2.76, h=w*.9;
        piece(5+i)(0,-4,z,w,h,d+2.25, i===4 ? 0x39251d : 0x513123);
        piece(5+i)(0,-4+h*.41,z,w*.73,h*.34,d+.9,i<3 ? 0x674430 : 0x5b3827);
        piece(5+i)(0,-4-h*.43,z,w*.64,h*.32,d+.3,i<2 ? 0x886043 : 0x664431);
    }
}

function branch(add) {
    // Przegryziony kij z rozwidleniem, jasnym łykiem i przekrojem drewna.
    add(0,2.1,56,74,4.46,4.63,0x674229);
    add(-6,3.93,56,51,1.36,3.37,0x996c42);
    add(-37,2,56,2.4,4,4.17,0xe4b671);
    add(37,2.1,56,2.6,3.54,3.93,0xd1a262);
    add(31,4,56.6,9,1.53,3.21,0xc79454);
    add(-23,4.54,56.2,3.58,6.45,3.74,0x7d5233);
    add(-26.1,7.27,56.2,8.43,2.65,2.72,0x835639);
    add(-30,9,56.2,3.1,4,2.43,0x926b43);
}

function paws(piece,rig,s) {
    const wide = rig===beaver;
    for(let pair=0;pair<2;pair++) {
        const j=(s<0 ? 10 : 12)+4*pair;
        const web=pair && wide;
        const x=s*(pair ? rig.hip : rig.shoulder), z=pair ? rig.rump : rig.chest;
        const w=web ? 11 : pair || wide ? 8.4 : 7;
        piece(j)(x,-10,z,w-.49,17,w*1.25,wide ? 0x69341d : 0x563524);
        const foot=piece(j+1), length=web ? 16 : 10;
        foot(x,-19,z+length*.19,w,6,length,0x38241e);
        for(let i=-1;i<=1;i++) {
            foot(x+i*w*.33,-20,z+length*.64-Math.abs(i),w*.29,3.48,4.45,0x513934);
        }
    }
}

// Kąt w osiach całego zwierzęcia, zawias w układzie poprzedniej kości.
// Pozwala utrzymać nos nad wodą i stopy na ziemi mimo falowania grzbietu.
const angles=new Euler(), pivot=new Vector3(), size=new Vector3();
function place(m,parent,x,y,z,pitch,yaw=0,roll=0,scale=1) {
    x*=cm; y*=cm; z*=cm;
    pivot.set(x,y,z);
    if(parent) pivot.applyMatrix4(parent);
    m.makeRotationFromEuler(angles.set(pitch,yaw,roll,'YZX'));
    if(scale!==1) m.scale(size.setScalar(scale));
    const e=m.elements;
    m.setPosition(pivot.x-e[0]*x-e[4]*y-e[8]*z,
        pivot.y-e[1]*x-e[5]*y-e[9]*z, pivot.z-e[2]*x-e[6]*y-e[10]*z);
}

const mix=(a,b,t)=>a+(b-a)*t;

export function poseRiverMammal(kind,pose,m) {
    if (kind!=='beaver' && kind!=='otter') throw new RangeError('Nieznany ssak wodny: '+kind);
    const builder=kind==='beaver', r=builder ? beaver : otter;
    const {phase=0,time=0,seed=0,swim=0,activity=0,turn=0,dive=0}=pose;
    const play=builder ? 0 : pose.play ?? 0;
    const work=builder ? pose.work ?? 0 : 0;
    const carry=builder ? pose.carry ?? 0 : 0;
    const breath=Math.sin(time*2.9+seed*6.28);
    const walk=(1-swim)*activity;
    const push=activity*swim;
    const wave=push*(builder ? .036 : .12+.056*dive);
    const sway=.053*walk*Math.sin(phase);
    const bob=.014*breath+.03*walk*Math.sin(phase*2);
    const bite=work*(.5+.5*Math.sin(time*10+seed*6.28));
    place(m[0],null,0,0,0,bob+wave*Math.sin(phase)+.054*work,.08*turn+sway);
    place(m[1],m[0],0,0,-2,-bob+wave*1.35*Math.sin(phase-1.23),
        -.14*turn-sway+.038*push*Math.sin(phase-1));

    const look=.32*turn+(.18-.12*activity)*Math.sin(time*1.52+seed*12);
    const lift=swim*(1-dive);
    const neck=-.105*lift+.52*play+.25*work+.056*bite;
    const tilt=.026*breath-.047*lift+.59*play+.28*work+.095*bite;
    place(m[2],m[0],0,3,r.neck,neck,.58*look);
    const youth=pose.youth ?? 0;
    place(m[3],m[2],0,7,r.skull,tilt,look,-.24*look+.113*play*Math.sin(phase),1+.2*youth);
    place(m[4],null,0,2,r.jaw,.3*bite+.17*carry+.12*play);
    m[4].premultiply(m[3]);
    const flick=Math.pow(Math.max(0,Math.sin(time*3.4+seed*5)),24);
    place(m[19],null,0,builder ? 16 : 12,r.ear,-.25*dive-.18*flick);
    m[19].premultiply(m[3]);
    if(builder) {
        // Przy zerowym udziale gałąź mieści się w pysku. Zachowujemy
        // odwracalną macierz dla normalnych na początku i końcu ruchu.
        place(m[18],null,.8,3,53,0,0,.052*Math.sin(phase),Math.max(.001,carry));
        m[18].premultiply(m[3]);
    } else m[18].identity();

    // Fala wędruje od bioder do końca ogona. U bobra ster pozostaje
    // sztywniejszy, u wydry wydłuża podwodny ruch tułowia.
    for(let i=0;i<5;i++) {
        const beat=phase-1.8-i*(builder ? .19 : .54);
        const flex=builder ? .125 : .27+.058*i;
        const drag=i<2 ? (builder ? .46 : .37) : .11;
        const bend=-(1-swim)*drag
            +swim*(-.11+.08*dive)+push*flex*Math.sin(beat);
        const yaw=-(.22+.073*i)*turn+(.07*walk+push*flex*.5)*Math.cos(beat);
        place(m[5+i],i ? m[4+i] : m[1],0,r.height,r.tail[i],bend,yaw,0,1-.13*youth);
    }

    for(let i=0;i<4;i++) {
        const s=i%2 ? 1 : -1, hind=i>=2, j=10+2*i;
        const x=s*(hind ? r.hip : r.shoulder), z=hind ? r.rump : r.chest;
        const stroke=phase+(hind ? Math.PI : 0)+(s<0 ? Math.PI : 0);
        const step=Math.sin(stroke);
        const kick=hind ? .85+.69*step*activity : 1.15+.34*step*activity;
        const ankle=hind ? 2.45+.53*Math.sin(stroke-.64)*activity : 2.54;
        // Podczas obrotu na grzbiet przednie łapy zbliżają się do piersi.
        const tuck=hind ? 0 : play;
        const reach=hind ? 0 : work;
        const arm=mix(-.51*activity*step,kick,swim)*(1-tuck-reach)
            -(.49+.12*step)*tuck-(.87+.22*bite)*reach;
        const spread=s*(swim*(hind ? .35 : .23)-.48*tuck);
        place(m[j],m[hind ? 1 : 0],x,-4,z,arm,0,spread);
        if(swim<1) {
            const y=pivot.set(x*cm,-.17,z*cm).applyMatrix4(m[j]).y;
            const lift=.046*activity*Math.max(0,Math.cos(stroke));
            m[j].elements[13]+=(lift-.17-y)*(1-swim)*(1-reach);
        }
        const foot=swim*ankle*(1-tuck-reach)-.18*tuck-.16*reach;
        place(m[j+1],m[j],x,-17,z,foot,-s*.59*tuck,s*.22*swim);
    }
}
