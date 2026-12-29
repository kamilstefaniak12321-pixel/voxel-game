import { isLiquidId, isSolidId, isWaterSourceId } from '../../blocks/BlockRegistry.js';
import { hasSolidIce } from '../SurfaceIce.js';

const TAU = Math.PI * 2;
const clamp = (x,lo,hi) => Math.max(lo,Math.min(x,hi));
const delta = angle => Math.atan2(Math.sin(angle),Math.cos(angle));

// Wszystkie odległości w blokach. Punkt odniesienia czapli jest u stóp,
// u pływających ptaków na linii zanurzenia. Kaczki startują prawie pionowo,
// łabędź najpierw rozpędza się na wodzie.
const mallard = { run:0, speed:8.7, beat:5.7, lift:4.7, slope:0.72, radius:0.26, span:0.71, top:0.75, bottom:0.35 };
const swan = { run:3.4, speed:9.6, beat:2.9, lift:2.8, slope:0.39, radius:0.41, span:1.41, top:1.36, bottom:0.71 };
const heron = { run:0, speed:7.2, beat:2.5, lift:3.8, slope:0.68, radius:0.32, span:1.18, top:1.92, bottom:0 };
const profile = kind => kind === 'swan' ? swan : kind === 'heron' ? heron : mallard;

// Krótki test rzeczywistych bloków. Trawy i pałki mogą się ugiąć,
// natomiast pnie, korony, mosty i strugi nad taflą zamykają drogę.
function room(world, a, p, x,y,z, spread) {
    const radius = (p.radius + (p.span-p.radius)*spread)*a.scale;
    const low = Math.floor(y - p.bottom*a.scale + 0.001), high = Math.floor(y+p.top*a.scale);
    const right = Math.floor(x+radius), back = Math.floor(z+radius);
    for (let ix = Math.floor(x-radius); ix <= right; ++ix) {
        for (let iz = Math.floor(z-radius); iz <= back; ++iz) {
            for (let iy = low; iy <= high; ++iy) {
                const id = world.getBlockId(ix,iy,iz);
                if (isSolidId(id) || (iy > a.surface && isLiquidId(id))) return false;
            }
        }
    }
    return true;
}

function water(world,a,x,z) {
    const bx = Math.floor(x), y = Math.floor(a.surface), bz = Math.floor(z);
    return isWaterSourceId(world.getBlockId(bx,y,bz)) && !hasSolidIce(world,bx,y,bz);
}

// Przewidujemy tor startu albo kilka bloków lotu. Najpierw prosto od
// gracza, potem po obu stronach. Przy braku pełnego prześwitu zapamiętujemy
// najdłuższy wolny odcinek, np. wyjście spod kładki.
function chooseCourse(a,world,p,bearing,launch) {
    let best = -1;
    const side = a.seed < 0.5 ? -1 : 1;
    const slope = launch ? p.slope : a.climb/Math.max(3,a.speed);
    for (let i=0; i<10; ++i) {
        const yaw = bearing + side * (i%2 ? 1 : -1) * Math.ceil(i/2)*TAU/10;
        const dx = Math.sin(yaw), dz = Math.cos(yaw);
        let d = 0.8;
        for (; d<6; d+=0.85) {
            const x = a.x+dx*d, z = a.z+dz*d;
            const y = a.y + Math.max(0,d-(launch ? p.run : 0))*slope;
            if (launch && d <= p.run && !water(world,a,x,z)) break;
            if (!room(world,a,p,x,y,z,launch ? 0.35 : 0.74)) break;
        }
        if (d > best) {
            best = d;
            a.courseYaw = yaw;
        }
        if (d >= 6) break;
    }
    return best;
}

export function startFlight(a,observer,world) {
    const p = profile(a.kind);
    const x = a.x-observer.x, z = a.z-observer.z;
    const away = x*x+z*z > 0.01 ? Math.atan2(x,z) : a.yaw;
    a.escapeYaw = a.migrationYaw ?? (away + 0.45*(a.seed-0.5));
    a.state = 'takeoff';
    a.speed = a.climb = a.flightTime = a.runDistance = a.stepIn = 0;
    a.flight = a.glide = 0;
    a.windup = p === heron ? 0.24 : 0.12;
    const clear = chooseCourse(a,world,p,a.escapeYaw,true);
    a.escapeYaw += 0.75*delta(a.courseYaw-a.escapeYaw);
    // W wąskim kanale łabędź wykorzystuje dostępną część rozbiegu.
    a.runLength = Math.min(p.run,Math.max(0,clear-0.85));
}

function turn(a,dt,rate) {
    const diff = delta(a.courseYaw-a.yaw);
    const change = clamp(diff*5,-rate,rate);
    a.yaw += dt*change;
    const bank = a.state === 'fly' ? clamp(-0.38*change,-0.58,0.58) : 0;
    a.roll += (bank-a.roll)*dt*5;
    return Math.abs(diff);
}

function takeoff(a,p,dt,world,splash) {
    const angle = turn(a,dt,6);
    a.pitch += (0.08-a.pitch)*dt*8;
    a.walk += (1-a.walk)*dt*7;
    // Obrót i wybicie nogami przed pierwszym silnym uderzeniem skrzydeł.
    if (angle > 0.32 || a.windup > 0) {
        a.windup -= dt;
        a.phase += dt*TAU*1.6;
        return;
    }
    a.flight = Math.min(1,a.flight+dt*(p === swan ? 1.65 : 5));
    a.phase += dt*TAU*p.beat*(0.6+0.55*a.flight);
    if (a.runDistance < a.runLength) {
        a.speed = Math.min(5.6,a.speed+dt*5.7);
        const step = a.speed*dt;
        const x = a.x+Math.sin(a.yaw)*step, z = a.z+Math.cos(a.yaw)*step;
        if (water(world,a,x,z) && room(world,a,p,x,a.y,z,0)) {
            a.x=x; a.z=z;
            a.runDistance+=step;
            a.stepIn-=dt;
            if (a.stepIn <= 0) {
                splash?.(x,a.surface,z,0.28);
                a.stepIn=0.25;
            }
            return;
        }
    }
    if (a.flight < 0.5) return;
    if (water(world,a,a.x,a.z)) splash?.(a.x,a.surface,a.z,p === swan ? 0.9 : 0.57);
    a.state='fly';
    a.speed=Math.max(a.speed,p === heron ? 1.3 : 1.8);
    a.climb=p.lift;
    a.checkIn=0.24+a.seed*0.1;
}

export function flyStep(a,dt,world,observer,splash) {
    const bx = Math.floor(a.x), bz = Math.floor(a.z);
    if (!world.biomeAt(bx,bz) || isSolidId(world.getBlockId(bx,Math.floor(a.y),bz))) return false;
    const p = profile(a.kind);
    a.feed = Math.max(0,a.feed-dt*6);
    a.look *= 1-dt*7;
    if (a.state === 'takeoff') {
        takeoff(a,p,dt,world,splash);
        return true;
    }

    a.flightTime += dt;
    const t = a.flightTime;
    const height = a.y-a.surface;
    const cruise = p.speed*(0.94+0.12*a.seed);
    const level = 10+4*a.seed;
    const target = clamp((level-height)*0.73,0,p.lift*0.85);
    a.climb += dt*1.65*(target-a.climb);
    a.speed += dt*1.48*(cruise-a.speed);
    a.checkIn -= dt;
    if (a.checkIn <= 0) {
        const dx = a.x-observer.x, dz = a.z-observer.z;
        // Po ominięciu koron wędrujące stado wraca na wspólny kurs.
        const migrating = a.migrationYaw !== undefined;
        if (migrating) a.escapeYaw += .34*delta(a.migrationYaw-a.escapeYaw);
        else if (dx*dx+dz*dz > 4) a.escapeYaw += 0.15*delta(Math.atan2(dx,dz)-a.escapeYaw);
        const bend = (migrating ? .09 : .32)*Math.sin(t*0.96+a.seed*TAU);
        const space = chooseCourse(a,world,p,a.escapeYaw+bend,false);
        // Po wykryciu przeszkody trzymamy się wybranej strony, zamiast
        // na przemian wybierać dwa jednakowo dobre obejścia drzewa.
        a.escapeYaw += 0.75*delta(a.courseYaw-a.escapeYaw-bend);
        if (space < 4) a.climb=Math.max(a.climb,4.6);
        a.checkIn=0.23+a.seed*0.08;
    }
    const angle = turn(a,dt,1.56+2.2*(1-a.speed/cruise));
    a.flight = Math.min(1,a.flight+dt*5);
    a.walk = Math.max(0,a.walk-dt*3);
    const coast = height > level*0.6 && angle < 0.4 && Math.sin(t*2.35+a.seed*TAU) > 0.46;
    a.glide += ((coast ? 1 : 0)-a.glide)*dt*5;
    const beat = p.beat*(1+0.22*Math.exp(-t))*(0.94+0.12*a.seed);
    a.phase += dt*TAU*beat*(1-0.8*a.glide);
    const lift = a.climb - 0.78*a.glide;
    const pitch = clamp(Math.atan2(lift,a.speed),-0.12,0.34);
    a.pitch += (pitch-a.pitch)*dt*6;
    const step = a.speed*dt;
    const x = a.x+Math.sin(a.yaw)*step, z = a.z+Math.cos(a.yaw)*step;
    const y = a.y + dt*(lift+0.22*Math.sin(a.phase)*(1-a.glide));
    // Po edycji terenu lub przy nagłym zakręcie sprawdź każdy krok,
    // nawet jeśli od ostatniej prognozy minęła tylko jedna klatka.
    if (room(world,a,p,x,y,z,Math.min(1,t*1.5))) {
        a.x=x; a.y=y; a.z=z;
    } else {
        a.speed = Math.max(1,a.speed*0.65);
        a.climb = Math.max(0,a.climb);
        // Tuż przy ścianie skróć zamach i wyjdź z zakrętu.
        if (angle < 0.8 && room(world,a,p,x,y,z,0.12)) {
            a.x=x; a.y=y; a.z=z;
            a.flight=Math.min(a.flight,0.69);
        } else if (room(world,a,p,a.x,a.y+dt*4,a.z,0)) {
            a.y += dt*4;
            a.climb = 4;
        } else if (room(world,a,p,x,a.y,z,0)) {
            a.x=x; a.z=z;
            a.flight=Math.min(a.flight,0.69);
            a.climb=0;
        }
        a.checkIn = Math.min(a.checkIn,0.08);
    }
    return true;
}
