import { AIR_ID, WATER_SOURCE_ID, isOpaqueId } from '../../blocks/BlockRegistry.js';
import { hasSolidIce } from '../SurfaceIce.js';
import { snowyIce } from './BirdIce.js';

const TAU = Math.PI*2;
const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
const turn = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a));
const ease = t => t*t*(3-2*t);

// Płyniemy po jednej, ciągłej tafli. Omijamy liście grzybieni, wysokie
// szuwary i krawędzie wodospadów. Brak danych też zatrzymuje ptaka.
export function openWater(world,x,y,z,tall) {
    return world.getBlockId(x,y,z) === WATER_SOURCE_ID &&
        world.getBlockId(x,y+1,z) === AIR_ID && (!tall || world.getBlockId(x,y+2,z) === AIR_ID) &&
        !hasSolidIce(world,x,y,z);
}

export function floats(world,x,z,home,swan) {
    const r = swan ? .54 : .31;
    const x1 = Math.floor(x+r), z1 = Math.floor(z+r);
    for(let i=Math.floor(x-r);i<=x1;i++) for(let j=Math.floor(z-r);j<=z1;j++) {
        if (!openWater(world,i,home.top,j,swan)) return false;
    }
    return true;
}

export function ledge(world,x,z,home) {
    const {top,dx,dz} = home;
    return isOpaqueId(world.getBlockId(x,top,z)) &&
        world.getBlockId(x,top+1,z) === AIR_ID && world.getBlockId(x,top+2,z) === AIR_ID &&
        (openWater(world,x+dx,top,z+dz,true) || snowyIce(world,x+dx,top,z+dz));
}

function feedPose(a,dt,splash) {
    const heron = a.kind==='heron', swan = a.kind==='swan';
    const t = a.meal / a.duration;
    // Czapla najpierw zamiera, potem błyskawicznie prostuje szyję.
    // Łabędź sięga pod wodę dłużej, kaczka zanurza przód tułowia.
    const start = heron ? .34 : 0, dip = heron ? .13 : swan ? .34 : .26;
    const hold = heron ? .54 : .67;
    const f = ease(clamp(Math.min((t-start)/dip,(1-t)/(1-hold)),0,1));
    if (f >= .92 && a.feed < .92) {
        const reach = heron ? .86 : swan ? 1.04 : .4;
        splash?.(a.x+Math.sin(a.yaw)*reach,a.surface,a.z+Math.cos(a.yaw)*reach,.48);
    }
    a.feed = f;
    a.meal += dt;
    if (a.meal >= a.duration) {
        a.state = heron ? 'wade' : 'swim';
        a.feed = 0;
        a.nextFeed = (heron ? 4.8 : 6) + 5.2 * (0.5+.5*Math.sin(a.age*2.35+a.seed*TAU));
    }
}

function startMeal(a) {
    a.meal = 0;
    a.state = 'feed';
    a.duration = (a.kind==='swan' ? 3.4 : a.kind==='heron' ? 1.25 : 1.78) * (.91+.18*a.seed);
}

function heronStep(a,dt,world,observer,comfort,season) {
    const h = a.home;
    // Tylko po ciągłym pasie wilgotnej ziemi, z wodą na wyciągnięcie dzioba.
    // Na zamarzniętym brzegu czapla szuka przerwy w lodzie. Nie próbuje
    // zanurzać dzioba ani wywoływać plusku przez grubą taflę.
    const frozen = hasSolidIce(world,Math.floor(a.x)+h.dx,h.top,Math.floor(a.z)+h.dz);
    if (frozen && a.state==='feed') a.state='wade';
    const busy = a.state==='feed';
    const side = Math.sin(a.age*.45+a.seed*TAU);
    // Rzut na kierunek brzegu. Czapla nie przecina zatoki ani nie
    // schodzi z półki nawet wtedy, gdy gracz stanie w głębokiej wodzie.
    // W upał czapla patroluje dłuższy pas brzegu. Zimą długo wypatruje
    // pokarmu z jednego miejsca, ale nadal może podejść po żurawinę.
    const reach=frozen ? 2.9 : season ? 2.4 + 1.3*season.summer - 1.45*season.winter : 2.4;
    let target = busy ? a.offset : reach * side;
    if (observer) {
        const dx=observer.x-a.x, dz=observer.z-a.z;
        target=Math.hypot(dx,dz)<=comfort || a.eating>0 ? a.offset :
            clamp(a.offset+dx*h.dz-dz*h.dx,-7,7);
    }
    const remaining = target-a.offset;
    const stride = dt*(observer ? .82 : frozen ? .37 : .41 - .24*(season?.winter ?? 0));
    const offset = a.offset + clamp(remaining,-stride,stride);
    const x = h.x - h.dx*.69 + h.dz*offset;
    const z = h.z - h.dz*.69 - h.dx*offset;
    const canMove = !busy && Math.abs(remaining)>.07 &&
        ledge(world,Math.floor(x),Math.floor(z),h);
    a.walk += ((canMove ? 1 : 0)-a.walk)*dt*8;
    if (canMove) {
        a.phase += Math.abs(offset-a.offset)*TAU/.52;
        a.x=x; a.z=z;
        a.offset=offset;
    }
    const heading = observer ? Math.atan2(observer.x-a.x,observer.z-a.z) :
        Math.atan2(h.dx,h.dz)+(canMove ? Math.sign(remaining)*.84 : 0);
    a.yaw += clamp(turn(a.yaw,heading),-dt*2,dt*2);
    a.look += (Math.sin(a.age*1.27+a.seed*TAU)*.24*(1-a.feed)-a.look)*dt*8;
    if (!observer && !busy && a.nextFeed<=0 &&
        openWater(world,Math.floor(a.x)+h.dx,h.top,Math.floor(a.z)+h.dz,true)) startMeal(a);
}

// Wybór kursu jest rzadszy niż animacja. Badamy najpierw zamierzony
// kierunek, potem odchylamy go w obie strony przed trzcinami i lądem.
function pickCourse(a,world,birds,observer,season) {
    const h = a.home, swan = a.kind==='swan';
    const t = a.age * (swan ? .22 : .32) + h.seed*TAU;
    const towardBank = !observer && a.nextFeed < 3.8;
    // Wiosną trzymają się szuwarów, latem wypływają na otwartą wodę.
    // Zimą stado pływa bliżej siebie i wykonuje krótsze nawroty.
    const span = season ? 1 + .38*season.summer - .22*season.spring - .52*season.winter : 1;
    const along = (towardBank ? 1.3 : 3.4*span)*Math.sin(t) + a.rank*1.34;
    const out = towardBank ? (swan ? 1.38 : .68) : 2.8 + (span-1)*1.75 + Math.sin(t*1.41)*1.75*span;
    let dx = h.x + h.dx*out + h.dz*along - a.x;
    let dz = h.z + h.dz*out - h.dx*along - a.z;
    const sign=a.state==='approach' ? 1 : -1;
    if (observer) {
        dx=sign*(observer.x-a.x);
        dz=sign*(observer.z-a.z);
    }
    const mag = Math.max(.45, Math.hypot(dx,dz));
    a.pace = Math.min(a.state==='approach' && !a.seeking ? .74 : 1,mag*.83);
    dx/=mag; dz/=mag;
    // Towarzysze wpływają na kurs, ale zachowują odstęp przy skręcie.
    for(const b of birds) {
        if (b===a || b.flight>0 || b.kind==='heron' || Math.abs(b.y-a.y)>.75) continue;
        const x=a.x-b.x, z=a.z-b.z, d2=x*x+z*z;
        if (d2>25) continue;
        if (a.home===b.home && !towardBank && !observer) {
            const alignment=season ? .35 + .26*season.spring + .35*season.winter : .35;
            dx+=alignment*Math.sin(b.yaw);
            dz+=alignment*Math.cos(b.yaw);
        }
        const clear = b.kind==='beaver' ? 2.45 : swan || b.kind==='swan' ? 2.04 : 1.27;
        if(d2>=clear*clear) continue;
        const push = 1.55*(clear-Math.sqrt(d2))/Math.max(.15,Math.sqrt(d2));
        dx+=x*push; dz+=z*push;
    }
    const flow = world.getWaterFlow(Math.floor(a.x),h.top,Math.floor(a.z));
    // Nawet przy ujściu rwącej rzeki ptak kompensuje znoszenie
    // mocniejszą pracą nóg. Zostaje mu zapas na powrót pod prąd.
    const drift = flow ? Math.min(.32,.46*a.cruise/Math.max(.01,Math.hypot(flow[0],flow[1]))) : 0;
    a.currentX = (flow?.[0] ?? 0)*drift;
    a.currentZ = (flow?.[1] ?? 0)*drift;
    const desired = Math.atan2(dx-a.currentX,dz-a.currentZ);
    const prefer = a.seed>.5 ? 1 : -1;
    for (let i=0;i<11;i++) {
        const angle = desired + (i%2 ? 1 : -1)*prefer*Math.ceil(i/2)*.61;
        const x=Math.sin(angle), z=Math.cos(angle);
        if (observer && sign*((observer.x-a.x)*x+(observer.z-a.z)*z)<(a.seeking ? .2 : -.1)) continue;
        const probe = a.seeking ? .4 : swan ? 1.03 : .69;
        if (!floats(world,a.x+probe*x,a.z+probe*z,h,swan)) continue;
        a.course=angle;
        return;
    }
    a.pace=0;
}

function swim(a,dt,world,birds,splash,observer,season) {
    const swan = a.kind==='swan', h = a.home;
    const eating = a.state==='feed';
    a.choiceIn-=dt;
    if (!eating && a.choiceIn<=0) {
        pickCourse(a,world,birds,observer,season);
        a.choiceIn=.28+.13*a.seed;
    }
    const limit=dt*(swan ? 1.12 : 1.95);
    const delta=turn(a.yaw,a.course);
    const steer=eating ? 0 : clamp(delta,-limit,limit);
    a.yaw+=steer;
    const paddle = eating ? 0 : a.pace*Math.max(.1,Math.cos(delta))*(.91+.09*Math.sin(a.phase*2));
    const cruise = season ? a.cruise*(1 + .1*season.summer - .31*season.winter) : a.cruise;
    a.speed += (paddle*cruise-a.speed)*dt*(swan ? 2 : 3.5);
    const fx=Math.sin(a.yaw), fz=Math.cos(a.yaw);
    const x=a.x+dt*(fx*a.speed+a.currentX*(1-a.feed));
    const z=a.z+dt*(fz*a.speed+a.currentZ*(1-a.feed));
    // Podczas zawracania i żerowania nurt może jeszcze znosić ptaka
    // wprost na przepływającego ssaka. Pozwól mu tylko zwiększyć odstęp.
    let blocked=false;
    for (const b of birds) {
        if ((b.kind!=='beaver' && b.kind!=='otter') || Math.abs(b.y-a.y)>.5) continue;
        const d=(x-b.x)**2+(z-b.z)**2;
        if (d<(swan ? 1.3 : .91)**2 && d<(a.x-b.x)**2+(a.z-b.z)**2) {
            blocked=true;
            break;
        }
    }
    if (!blocked && floats(world,x,z,h,swan)) {
        a.x=x; a.z=z;
    } else {
        a.speed*=.65;
        a.choiceIn=0;
    }
    a.walk += (Math.min(1,a.speed/a.cruise+.16)-a.walk)*dt*5;
    a.phase += dt*TAU*(.34+a.walk*(swan ? .68 : 1.28));
    a.roll += ((.023*Math.sin(a.phase)-steer/limit*.07)-a.roll)*dt*5;
    a.pitch = .014*Math.cos(a.phase*2);
    a.y = a.surface+.018*Math.sin(a.age*2.93+TAU*a.seed)+.008*a.walk*Math.sin(2*a.phase);
    const glance=observer ? clamp(turn(a.yaw,Math.atan2(observer.x-a.x,observer.z-a.z)),-.57,.57)
        : (.26*Math.sin(a.age*1.8+a.seed*TAU)+.25*steer/limit)*(1-a.feed);
    a.look+=(glance-a.look)*dt*8;
    a.wakeIn -= dt;
    if (a.wakeIn<=0 && a.speed>.35) {
        const tail=swan ? .52 : .29;
        splash?.(a.x-fx*tail,a.surface,a.z-fz*tail,swan ? .3 : .16);
        a.wakeIn=1.5+a.seed*.65;
    }
    if (!eating && !observer && a.nextFeed<=0) {
        // Żerowanie tylko przy brzegu. Zanim zanurzy dziób, ptak
        // sprawdza jeszcze, czy przed nim nie ma pomostu lub kamienia.
        const neck=swan ? 1.04 : .42;
        const near=(a.x-h.x)*h.dx+(a.z-h.z)*h.dz;
        const bx=Math.floor(a.x+fx*neck), bz=Math.floor(a.z+fz*neck);
        if(near<2.8 && Math.hypot(a.x-h.x,a.z-h.z)<4.4 && openWater(world,bx,h.top,bz,swan)) startMeal(a);
    }
}

// Czapla przystaje na brzegu, łabędź odwraca się ku człowiekowi.
// Krzyżówki po krótkim spojrzeniu zwiększają dystans po wodzie.
function watch(a,dt,observer,comfort,world) {
    const heron=a.kind==='heron', swan=a.kind==='swan';
    if (a.state!=='watch' && a.state!=='withdraw' && a.state!=='approach') {
        a.state='watch';
        a.watchUntil=a.age+.36+.31*a.seed;
        a.nextFeed=Math.max(a.nextFeed,heron ? 1.8 : 1);
        a.choiceIn=0;
    }
    if (a.eating>0) a.feed+=(.36+.24*Math.cos(a.eating*13)-a.feed)*dt*11;
    else a.feed=Math.max(0,a.feed-dt*3.4);
    if (heron && comfort && a.age>=a.watchUntil) {
        heronStep(a,dt,world,observer,comfort);
        return;
    }
    if ((!swan || comfort) && !heron && a.age>=a.watchUntil) {
        // Zachowaj margines do granicy płoszenia i nie prowadź rodziny
        // za graczem z dala od brzegu. Z bliska wystarcza spojrzenie.
        const dx=observer.x-a.x, dz=observer.z-a.z;
        const distance=Math.hypot(dx,dz);
        // Przy wabieniu pickCourse może wybrać kurs równoległy do brzegu,
        // nawet jeśli prosta do ręki gracza przebiega już nad lądem.
        const stop=comfort
            ? a.eating>0 || distance<=comfort || (!a.seeking &&
                !floats(world,a.x+.42*dx/distance,a.z+.42*dz/distance,a.home,swan))
            : a.calmTime>=1.55 || distance>=(observer.quiet ? 5.8 : 7.25);
        const hx=a.x-a.home.x, hz=a.z-a.home.z;
        const limit=a.seeking ? hx*hx+hz*hz>=9**2 && hx*dx+hz*dz>=0 : Math.hypot(hx,hz)>=6.4;
        const goal=stop || limit ? 'watch' : comfort ? 'approach' : 'withdraw';
        if (a.state!==goal) a.choiceIn=0;
        a.state=goal;
        if (goal!=='watch') return;
    }
    const bearing=Math.atan2(observer.x-a.x,observer.z-a.z);
    const limit=dt*(heron ? 1.55 : swan ? 1.18 : .58);
    const swivel=clamp(turn(a.yaw,bearing),-limit,limit);
    a.yaw+=swivel;
    a.look+=(clamp(turn(a.yaw,bearing),-1.09,1.09)-a.look)*dt*8;
    a.walk+=((heron ? 0 : .3*Math.abs(swivel)/limit)-a.walk)*dt*7;
    a.speed*=1-dt*5;
    if (!heron) {
        a.phase+=dt*TAU*(.34+a.walk);
        a.roll*=1-dt*5;
        a.pitch=.014*Math.cos(a.phase*2);
        a.y=a.surface+.018*Math.sin(a.age*2.93+TAU*a.seed);
    }
}

export function forageStep(a,dt,world,birds,splash,observer,comfort=0,season) {
    if (observer) {
        watch(a,dt,observer,comfort,world);
        if (a.state!=='watch') swim(a,dt,world,birds,splash,observer);
        return;
    }
    if (a.state==='watch' || a.state==='withdraw' || a.state==='approach') {
        a.state=a.kind==='heron' ? 'wade' : 'swim';
        a.choiceIn=0;
    }
    // Przed odlotami częściej wracają na płyciznę. Rytm się zmienia,
    // lecz ptak kończy rozpoczęte zanurzenie dzioba w swoim tempie.
    a.nextFeed-=dt*(season ? 1 + .21*season.spring + .68*season.autumn - .37*season.winter : 1);
    if (a.kind==='heron') heronStep(a,dt,world,null,0,season);
    else swim(a,dt,world,birds,splash,null,season);
    if (a.state==='feed') feedPose(a,dt,splash);
    else if (a.feed>0) a.feed=Math.max(0,a.feed-dt*3.4);
}
