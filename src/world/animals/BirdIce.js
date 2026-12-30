import { AIR_ID, WATER_SOURCE_ID } from '../../blocks/BlockRegistry.js';
import { hasSolidIce, ICE_HEIGHT } from '../SurfaceIce.js';

const TAU=Math.PI*2;
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const turn=(v)=>Math.atan2(Math.sin(v),Math.cos(v));

// Nad lodem musi pozostać miejsce na ptaka. Cienka tafla nie jest
// dostępna do chodzenia nawet przy brzegu.
function ice(world,x,y,z) {
    return hasSolidIce(world,x,y,z) && world.getBlockId(x,y,z)===WATER_SOURCE_ID &&
        world.getBlockId(x,y+1,z)===AIR_ID && world.getBlockId(x,y+2,z)===AIR_ID;
}

export function snowyIce(world,x,y,z) {
    return !!world.snow && ice(world,x,y,z) && world.snow.depthAt(x+.5,y+ICE_HEIGHT,z+.5)>.02;
}

// Zapas na obie stopy w trakcie kroku i obrotu.
export function firmFooting(world,x,y,z) {
    for (let i=Math.floor(x-.24);i<=Math.floor(x+.24);i++)
        for (let j=Math.floor(z-.24);j<=Math.floor(z+.24);j++)
            if (!ice(world,i,y,j)) return false;
    return true;
}

export function standOnIce(a) {
    // U krzyżówki początek modelu jest na linii zanurzenia,
    // a stopy 8,8 jednostki modelu niżej.
    a.y=a.lastY=a.home.top+ICE_HEIGHT+.2*a.scale;
    a.onIce=true;
    a.state='wade';
    return a;
}

// Krótki spacer wzdłuż brzegu. Przy wabieniu kaczka skręca do
// gracza tylko tam, gdzie obie łapy nadal mają podparcie.
export function iceWalk(a,dt,world,observer) {
    const h=a.home;
    const along=3.4*Math.sin(.33*a.age+TAU*a.seed);
    const across=.58*(1+Math.cos(.62*a.age+TAU*a.seed));
    const dx=observer ? observer.x-a.x : h.x+along*h.dz+across*h.dx-a.x;
    const dz=observer ? observer.z-a.z : h.z-along*h.dx+across*h.dz-a.z;
    const dist=Math.hypot(dx,dz);
    const diff=turn(Math.atan2(dx,dz)-a.yaw);
    a.yaw+=clamp(diff,-dt*3.4,dt*3.4);
    const go=observer ? a.seeking && dist>1.3 && !a.eating : dist>.18;
    const step=go && Math.abs(diff)<.56 ? dt*.69 : 0;
    const x=a.x+Math.sin(a.yaw)*step, z=a.z+Math.cos(a.yaw)*step;
    const moved=step>0 && (x-h.x)**2+(z-h.z)**2<=5**2 && firmFooting(world,x,h.top,z);
    a.walk+=((moved ? 1 : 0)-a.walk)*dt*9;
    if (moved) {
        a.x=x; a.z=z;
        a.phase+=TAU*step/(.56*a.scale);
    }
    a.roll=.064*a.walk*Math.sin(a.phase);
    a.look+=((observer ? clamp(diff,-.58,.58) : .35*Math.sin(1.63*a.age))-a.look)*dt*5;
    a.feed+=((a.eating>0 ? .29+.17*Math.cos(a.eating*13) : 0)-a.feed)*dt*6;
}
