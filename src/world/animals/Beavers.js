import { CHUNK_SIZE as S, CHUNK_HEIGHT, WORLD_BORDER } from '../../config.js';
import { AIR_ID, WATER_SOURCE_ID as WATER, getBlockId } from '../../blocks/BlockRegistry.js';
import { sensePlayer, WATCH, FLEE } from './AnimalAwareness.js';
import { likesFood } from './AnimalFoods.js';

const GROUND = new Set(['sand','mud','gravel','dirt','clay','stone','grass'].map(getBlockId).filter(Boolean));
const wood = new Set(['dam_x','dam_z','crest_x','crest_z','lodge','roof','slope']
    .map(name=>getBlockId('beaver_'+name)).filter(Boolean));
const fresh = biome => biome==='lake' || biome==='river';
const loaded = (w,x,z) => w.getChunk(Math.floor(x/S),Math.floor(z/S));

// W zapisie przechowujemy tylko orientację i liczbę dostaw. Nigdy nie
// wykonujemy poleceń stawiania bloków odczytanych z pliku świata.
export function validLocation(s) {
    return s && Number.isInteger(s.x) && Math.abs(s.x)<WORLD_BORDER &&
        Number.isInteger(s.z) && Math.abs(s.z)<WORLD_BORDER &&
        Number.isInteger(s.top) && s.top>=3 && s.top<CHUNK_HEIGHT-3 &&
        Number.isInteger(s.dx) && Number.isInteger(s.dz) && Math.abs(s.dx)+Math.abs(s.dz)===1 &&
        (s.side===1 || s.side===-1);
}

export function validSite(s) {
    return validLocation(s) && Number.isInteger(s.done) && s.done>=1 && s.done<=37;
}

// u rośnie w głąb wody, v wzdłuż brzegu. Korytarz w kształcie T
// prowadzi od miejsca zbioru gałęzi do obu budowli.
function point(s,u,v) {
    return {x:s.x+s.dx*u+s.dz*s.side*v,z:s.z+s.dz*u-s.dx*s.side*v};
}

export function planSite(w,s) {
    const {x,z,dx,dz,top}=s;
    if (!fresh(w.biomeAt(x,z)) || !GROUND.has(w.getBlockId(x-dx,top,z-dz))) return null;
    const steps=[];
    const axis=dx ? 'x' : 'z';
    function column(u,v,base,cap,approach) {
        const {x,z}=point(s,u,v);
        const chunk=loaded(w,x,z);
        if (!chunk || (!s.done && chunk.modified) || !fresh(w.biomeAt(x,z))) return false;
        let y=top;
        for(;y>top-3;y--) {
            const id=w.getBlockId(x,y,z);
            if(id!==WATER && !wood.has(id)) break;
        }
        if(y===top || !GROUND.has(w.getBlockId(x,y,z))) return false;
        for(y++;y<=top;y++) steps.push({x,y,z,type:'beaver_'+base,approach});
        steps.push({x,y:top+1,z,type:'beaver_'+cap,approach});
        if(cap==='lodge') steps.push({x,y:top+2,z,type:'beaver_roof',approach});
        return w.getBlockId(x,top+(cap==='lodge'?3:2),z)===AIR_ID;
    }

    // Zostaw przejście dla tratwy i miejsce na zawracanie przy końcu tamy.
    for(const [u,v] of [[0,1],[1,1],[2,1],[3,1],[4,1],[4,0],[5,0],[1,2]]) {
        const p=point(s,u,v);
        if (w.getBlockId(p.x,top,p.z)!==WATER || w.getBlockId(p.x,top+1,p.z)!==AIR_ID) return null;
    }
    for(let u=0;u<4;u++) {
        if(!column(u,0,'dam_'+axis,'crest_'+axis,point(s,u,1))) return null;
    }
    // Najpierw dalekie ściany, potem środek i na końcu wejście.
    for(const [u,v] of [[0,4],[1,5],[2,4]]) {
        if(!column(u,v,'lodge','slope',point(s,1,4))) return null;
    }
    if(!column(1,4,'lodge','lodge',point(s,1,3)) ||
       !column(1,3,'lodge','slope',point(s,1,2))) return null;

    // Wykrywa też rozebranie kawałka tamy, zajęcie miejsca przez roślinę
    // lub budowę pomostu w trakcie nieobecności bobra.
    if(s.done>steps.length) return null;
    for(let i=0;i<steps.length;i++) {
        const p=steps[i];
        const expected=i<s.done ? getBlockId(p.type) : p.y<=top ? WATER : AIR_ID;
        if(w.getBlockId(p.x,p.y,p.z)!==expected) return null;
    }
    return steps;
}

export function startBuilder(a,site,steps) {
    a.site=site;
    a.steps=steps;
    a.pickup=point(site,0,1);
    a.fork=point(site,1,1);
    a.outer=point(site,4,1);
    a.entrance=point(site,1,2);
    a.visits=0;
    a.waiting=0;
    a.x=a.fork.x+.5;
    a.z=a.fork.z+.5;
    a.yaw=Math.atan2(-site.dx,-site.dz);
    a.state='return';
    a.delay=0;
    a.wakeIn=1;
}

function steer(a,dx,dz,dt) {
    const angle=Math.atan2(dx,dz)-a.yaw;
    const delta=Math.atan2(Math.sin(angle),Math.cos(angle));
    a.turn+=.18*(Math.max(-1,Math.min(1,delta))-a.turn);
    a.yaw+=Math.max(-4*dt,Math.min(4*dt,delta));
    return Math.abs(delta);
}

function free(w,a,x,z) {
    x=Math.floor(x); z=Math.floor(z);
    return w.getBlockId(x,a.site.top,z)===WATER && w.getBlockId(x,a.site.top+1,z)===AIR_ID;
}

function waypoint(a,goal) {
    const {site:s,fork}=a;
    const cross=Math.abs((goal.x-a.x+.5)*s.dz-(goal.z-a.z+.5)*s.dx);
    const along=Math.abs((goal.x-a.x+.5)*s.dx+(goal.z-a.z+.5)*s.dz);
    return cross>.12 && along>.12 ? fork : goal;
}

// Powrót po tym samym przesmyku. Wąskie zakręty bóbr pokonuje
// wolniej, obracając najpierw głowę i ogon w nowym kierunku.
function swimTo(a,w,goal,dt,neighbors) {
    const aim=waypoint(a,goal);
    const dx=aim.x+.5-a.x, dz=aim.z+.5-a.z;
    const dist=Math.hypot(dx,dz);
    if(dist<.085 && aim===goal) return true;
    const delta=steer(a,dx,dz,dt);
    const pace=a.state==='flee' ? 2.85 : 1.68;
    const speed=(pace+.21*Math.sin(a.phase))*Math.max(0,Math.cos(delta));
    a.speed+=.21*(speed-a.speed);
    const step=Math.min(dist,dt*a.speed);
    if(dist>.001) {
        const x=a.x+dx*step/dist, z=a.z+dz*step/dist;
        if(!free(w,a,x,z)) return null;
        // Poczekaj na wolny przesmyk. Ptaki i wydry przy wyborze
        // kierunku uwzględniają bobra, nawet gdy ten się zatrzyma.
        for(const b of neighbors) {
            if(b===a || b.kind==='heron' || Math.abs(b.y-a.y)>.5) continue;
            const d=(x-b.x)**2+(z-b.z)**2;
            if(d<(b.kind==='swan' ? 1.26 : .86)**2 && d<(a.x-b.x)**2+(a.z-b.z)**2) {
                a.speed=0;
                a.waiting+=dt;
                return false;
            }
        }
        a.waiting=0;
        a.x=x; a.z=z;
    }
    return false;
}

// Nie uciekaj wprost przez gracza stojącego w przesmyku. Na otwartym
// brzegu bóbr może wypłynąć jeszcze kilka metrów poza koniec tamy.
function endOfChannel(a,w) {
    let outer=a.outer;
    for(let i=5;i<=8;i++) {
        const p=point(a.site,i,1);
        if(!free(w,a,p.x,p.z)) break;
        outer=p;
    }
    return outer;
}

function shelter(a,w,observer) {
    const outer=endOfChannel(a,w);
    let best=null, score=Math.hypot(a.x-observer.x,a.z-observer.z)+.1;
    for(const goal of [outer,a.entrance,a.pickup]) {
        const distance=Math.hypot(goal.x+.5-observer.x,goal.z+.5-observer.z);
        if(distance<=score) continue;
        const via=waypoint(a,goal);
        if(blocked(a.x,a.z,via,observer) ||
            (via!==goal && blocked(via.x+.5,via.z+.5,goal,observer))) continue;
        best=goal; score=distance;
    }
    return best;
}

// Zachowaj drogę powrotną do obu budowli także w trakcie wizyty.
function visit(a,w,observer,dt,neighbors) {
    if (a.eating>0 || Math.hypot(a.x-observer.x,a.z-observer.z)<=1.79) return false;
    const {dx,dz}=a.site;
    const end=endOfChannel(a,w);
    const length=Math.abs(end.x-a.pickup.x)+Math.abs(end.z-a.pickup.z);
    const u=(observer.x-.5-a.pickup.x)*dx+(observer.z-.5-a.pickup.z)*dz;
    const channel=point(a.site,Math.max(0,Math.min(length,u)),1);
    const dist=p=>(observer.x-.5-p.x)**2+(observer.z-.5-p.z)**2;
    const target=dist(channel)<dist(a.entrance) ? channel : a.entrance;
    return swimTo(a,w,target,dt,neighbors)===false;
}

function blocked(x,z,to,observer) {
    const dx=to.x+.5-x, dz=to.z+.5-z;
    const ox=observer.x-x, oz=observer.z-z;
    const t=Math.min(1,(ox*dx+oz*dz)/Math.max(.001,dx*dx+dz*dz));
    return t>0 && (ox-t*dx)**2+(oz-t*dz)**2<1;
}

function disturb(a,w,observer,dt,splash) {
    const level=sensePlayer(a,observer,dt,4.6+.4*a.seed,.13);
    if(level===FLEE) {
        if(a.state!=='flee') {
            a.state='flee';
            a.alarm=0;
            a.escapeIn=0;
            a.waiting=0;
            a.recover=2.8+a.seed;
        }
        a.recover=Math.max(a.recover,1.5);
        if(a.escapeIn<=0) {
            a.refuge=shelter(a,w,observer);
            a.escapeIn=.5;
        }
    }
    if(a.state==='flee') {
        a.escapeIn-=dt;
        a.recover-=dt;
        a.alarm+=dt;
        if(a.alarm>=.2 && a.alarm-dt<.2) {
            const x=a.x-.46*Math.sin(a.yaw), z=a.z-.46*Math.cos(a.yaw);
            if(free(w,a,x,z)) splash?.(x,a.surface,z,1);
            else splash?.(a.x,a.surface,a.z,1);
            a.wakeIn=1;
        }
        if(a.recover>0) return;
        a.state='watch';
    }
    // Po przywitaniu bóbr wraca do pracy, nawet jeśli gracz nadal
    // obserwuje budowę. Kolejne jabłko może go ponownie zawołać.
    if (!a.seeking) a.visitStart=null;
    else a.visitStart??=a.age;
    const resume=a.seeking && !a.eating && !likesFood(a.kind,observer.heldItem) &&
        (a.age-a.visitStart)%24>=9;
    if(level===WATCH && !resume) a.state='watch';
    else if(a.state==='watch') a.state=a.loaded ? 'carry' : 'return';
}

export function beaverStep(a,dt,pop,observer) {
    const {world:w,onSplash:splash}=pop;
    const season=observer?.season;
    if(!free(w,a,a.x,a.z)) return false;
    const s=a.site, p=pop.canBuild ? a.steps[s.done] : null;
    if(!p && (a.state==='carry' || a.state==='build' || a.state==='gather')) a.state='return';
    // Po alarmie najpierw wracamy z gałęzią na miejsce tej samej
    // dostawy. Samo uspokojenie nie pozwala postawić bloku z oddali.
    if(a.state!=='watch' && a.state!=='flee') a.loaded=a.state==='carry' || a.state==='build';
    if(!p) a.loaded=false;
    disturb(a,w,observer,dt,splash);
    const fleeing=a.state==='flee', watching=a.state==='watch';
    const build=a.state==='build', gather=a.state==='gather';
    const working=build || gather;
    const carrying=a.loaded;
    // Po ukończeniu budowy bóbr może zanieść gałązkę do spiżarni.
    // To osobny kurs, bez zmian w planie i blokach gotowej budowli.
    const supplies=a.stocking && a.state==='patrol';
    a.carry+=.25*((carrying || supplies ? 1 : 0)-a.carry);
    const chewing=watching && a.eating>0;
    const picking=a.stocking && a.state==='rest';
    a.work+=.2*((working || picking ? 1 : chewing ? .62 : 0)-a.work);
    a.activity+=.15*(Math.min(1,a.speed*.6+.09)-a.activity);
    a.phase+=dt*(2.5+5*a.activity);
    a.roll=.07*a.turn+.022*Math.sin(a.phase);
    const depth=fleeing && a.alarm>.2 ? .43 : build ? Math.min(s.top-p.y,s.top-walkableFloor(w,a)) : 0;
    a.dive+=.15*((depth>0 ? 1 : 0)-a.dive);
    const pitch=fleeing ? (a.alarm<=.2 ? -.43 : a.alarm<.47 ? .21 : 0) :
        chewing ? .08+.21*Math.cos(a.eating*14) : watching ? .16 :
        build ? Math.max(-.57,.36*(p.y-a.surface+.6)) : gather ? .13 : 0;
    a.pitch+=.17*(pitch-a.pitch);
    a.y+=.16*(a.surface+.013*Math.sin(a.phase*.8)+a.work*.06-Math.max(0,depth)*.85-a.y);
    a.wakeIn-=dt;
    if (a.wakeIn<=0 && a.speed>.5 && a.dive<.3) {
        splash?.(a.x,a.surface,a.z,.23+.1*a.activity);
        a.wakeIn=1.1+.45*a.seed;
    }
    if(watching || fleeing) {
        if(watching && a.seeking && visit(a,w,observer,dt,pop.neighbors)) return true;
        if(fleeing && a.alarm>.24 && a.refuge) {
            const arrived=swimTo(a,w,a.refuge,dt,pop.neighbors);
            if(arrived===false) return true;
            a.refuge=null;
        }
        a.speed*=.68;
        if(watching) steer(a,observer.x-a.x,observer.z-a.z,dt);
        return true;
    }
    if(working) {
        const dx=build ? p.x+.5-a.x : -s.dx;
        const dz=build ? p.z+.5-a.z : -s.dz;
        a.speed*=.74;
        if(steer(a,dx,dz,dt)>.38) return true;
        // Zimą praca trwa dłużej, za to przed zimą dostawy przyspieszają.
        a.delay-=dt*(season ? 1+.22*season.spring+.58*season.autumn-.34*season.winter : 1);
        if(a.delay>0) return true;
        if(gather) a.state='carry';
        else {
            if(pop.occupied(p,observer)) { a.delay=.6; return true; }
            if(!pop.deliver(a,p)) return false;
            splash?.(a.x,a.surface,a.z,.86);
            a.state='return';
        }
        return true;
    }
    if(a.state==='rest') {
        a.speed*=.83;
        const look=a.facing+.51*Math.sin(a.age*1.76+a.seed);
        steer(a,Math.sin(look),Math.cos(look),dt);
        a.delay-=dt;
        if(a.delay<=0) a.state='patrol';
        return true;
    }
    const goal=carrying ? p.approach : a.state==='patrol' ? a.destination : a.pickup;
    const arrived=swimTo(a,w,goal,dt,pop.neighbors);
    if(arrived===null) return false;
    if(arrived) {
        if(!p) {
            a.state='rest';
            a.facing=a.yaw;
            a.delay=1.6+1.15*Math.sin(2.4*a.visits+a.seed)+Math.sin(a.age)**2;
            if(season) {
                if(goal===a.entrance) a.delay+=7*season.winter;
                if(goal===a.outer) a.delay+=3*season.summer;
            }
            // Przystanki przy żeremiu, na końcu tamy i pod brzegiem.
            a.destination=[a.entrance,a.outer,a.pickup,a.outer,a.entrance,a.pickup][a.visits++%6];
            a.stocking=s.done===a.steps.length && goal===a.pickup &&
                (season?.autumn ?? 0) > .5+.48*Math.sin(a.visits*2.7+a.seed);
            if(a.stocking) a.destination=a.entrance;
        }
        else {
            a.state=carrying ? 'build' : 'gather';
            a.delay=carrying ? .86 : .74+.17*Math.sin(a.phase);
        }
    }
    return true;
}

function walkableFloor(w,a) {
    let y=a.site.top;
    while(y>a.site.top-2 && w.getBlockId(Math.floor(a.x),y-1,Math.floor(a.z))===WATER) y--;
    return y;
}
