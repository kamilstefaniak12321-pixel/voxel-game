import { CHUNK_SIZE as S, CHUNK_HEIGHT, WORLD_BORDER } from '../../config.js';
import { AIR_ID, WATER_SOURCE_ID as WATER, getBlockId } from '../../blocks/BlockRegistry.js';

const GROUND = new Set(['sand','mud','gravel','dirt','clay','stone','grass'].map(getBlockId).filter(Boolean));
const wood = new Set(['dam_x','dam_z','crest_x','crest_z','lodge','roof','slope']
    .map(name=>getBlockId('beaver_'+name)).filter(Boolean));
const fresh = biome => biome==='lake' || biome==='river';
const loaded = (w,x,z) => w.getChunk(Math.floor(x/S),Math.floor(z/S));

// W zapisie przechowujemy tylko orientację i liczbę dostaw. Nigdy nie
// wykonujemy poleceń stawiania bloków odczytanych z pliku świata.
export function validSite(s) {
    return s && Number.isInteger(s.x) && Math.abs(s.x)<WORLD_BORDER &&
        Number.isInteger(s.z) && Math.abs(s.z)<WORLD_BORDER &&
        Number.isInteger(s.top) && s.top>=3 && s.top<CHUNK_HEIGHT-3 &&
        Number.isInteger(s.dx) && Number.isInteger(s.dz) && Math.abs(s.dx)+Math.abs(s.dz)===1 &&
        (s.side===1 || s.side===-1) && Number.isInteger(s.done) && s.done>=1 && s.done<=37;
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

// Powrót po tym samym przesmyku. Wąskie zakręty bóbr pokonuje
// wolniej, obracając najpierw głowę i ogon w nowym kierunku.
function swimTo(a,w,goal,dt,neighbors) {
    const {site:s,fork}=a;
    const cross=Math.abs((goal.x-a.x+.5)*s.dz-(goal.z-a.z+.5)*s.dx);
    const along=Math.abs((goal.x-a.x+.5)*s.dx+(goal.z-a.z+.5)*s.dz);
    const aim=cross>.12 && along>.12 ? fork : goal;
    const dx=aim.x+.5-a.x, dz=aim.z+.5-a.z;
    const dist=Math.hypot(dx,dz);
    if(dist<.085 && aim===goal) return true;
    const delta=steer(a,dx,dz,dt);
    const speed=(1.68+.21*Math.sin(a.phase))*Math.max(0,Math.cos(delta));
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

export function beaverStep(a,dt,pop,observer) {
    const {world:w,onSplash:splash}=pop;
    if(!free(w,a,a.x,a.z)) return false;
    const s=a.site, p=pop.canBuild ? a.steps[s.done] : null;
    if(!p && (a.state==='carry' || a.state==='build' || a.state==='gather')) a.state='return';
    const build=a.state==='build', gather=a.state==='gather';
    const working=build || gather;
    const carrying=a.state==='carry' || build;
    a.carry+=.25*((carrying ? 1 : 0)-a.carry);
    a.work+=.2*((working ? 1 : 0)-a.work);
    a.activity+=.15*(Math.min(1,a.speed*.6+.09)-a.activity);
    a.phase+=dt*(2.5+5*a.activity);
    a.roll=.07*a.turn+.022*Math.sin(a.phase);
    const depth=build ? Math.min(s.top-p.y,s.top-walkableFloor(w,a)) : 0;
    a.dive+=.15*((depth>0 ? 1 : 0)-a.dive);
    a.pitch+=.17*((build ? Math.max(-.57,.36*(p.y-a.surface+.6)) : gather ? .13 : 0)-a.pitch);
    a.y+=.16*(a.surface+.013*Math.sin(a.phase*.8)+a.work*.06-Math.max(0,depth)*.85-a.y);
    a.wakeIn-=dt;
    if (a.wakeIn<=0 && a.speed>.5 && a.dive<.3) {
        splash?.(a.x,a.surface,a.z,.23+.1*a.activity);
        a.wakeIn=1.1+.45*a.seed;
    }
    if(working) {
        const dx=build ? p.x+.5-a.x : -s.dx;
        const dz=build ? p.z+.5-a.z : -s.dz;
        a.speed*=.74;
        if(steer(a,dx,dz,dt)>.38) return true;
        a.delay-=dt;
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
            // Przystanki przy żeremiu, na końcu tamy i pod brzegiem.
            a.destination=[a.entrance,a.outer,a.pickup,a.outer,a.entrance,a.pickup][a.visits++%6];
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
