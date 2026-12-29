import { FLEE, sensePlayer } from './AnimalAwareness.js';
import { remember } from './MarinePopulation.js';
import { floats, ledge } from './BirdForaging.js';
import { validOtter } from './Otters.js';

const TAU=Math.PI*2;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const turn=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
const species=a=>a.kind==='hen' ? 'duck' : a.kind;
const mammal=a=>a.kind==='otter' || a.kind==='beaver';
const air=a=>a.state==='fly' || a.state==='takeoff' || a.state==='alert';
const spacing=a=>a.kind==='swan' ? 1.85 : mammal(a) ? 1.5 : 1.02;

export function compatibleShore(a,b) {
    if (a===b || species(a)!==species(b) || air(a) || air(b)) return false;
    // Krzyżówki łączą się w pary samiec – samica. Nie łączymy dwóch
    // kolonii bobrów ani zwierząt z przeciwnych stron grobli.
    return a.kind!=='beaver' && (species(a)!=='duck' || a.kind!==b.kind) &&
        a.home.x===b.home.x && a.home.z===b.home.z && a.home.top===b.home.top &&
        a.home.dx===b.home.dx && a.home.dz===b.home.dz;
}

function safe(world,a,x,z) {
    const h=a.home;
    if (a.kind==='heron') return ledge(world,Math.floor(x),Math.floor(z),h);
    return floats(world,x,z,h,a.kind==='swan');
}

function clearPath(w,a,from,x,z) {
    const n=Math.max(1,Math.ceil(Math.hypot(x-from.x,z-from.z)*3));
    for (let i=1;i<=n;i++) {
        const t=i/n;
        if (!safe(w,a,from.x+(x-from.x)*t,from.z+(z-from.z)*t)) return false;
    }
    return true;
}

// Przy zakolu lub kępie trzciny partnerzy mogą dopłynąć do siebie
// dwoma krótkimi odcinkami. Oba muszą mieścić się na tej samej tafli.
function meetingRoute(f,w,a,b) {
    if (f.meeting && !safe(w,a,f.meeting.x,f.meeting.z)) f.meeting=null;
    if (clearPath(w,b,a,b.x,b.z)) return true;
    if (f.stage!=='pair' || a.kind==='heron') return false;
    function via(x,z) {
        return Math.hypot(a.x-x,a.z-z)+Math.hypot(b.x-x,b.z-z)<=4.45 &&
            clearPath(w,a,a,x,z) && clearPath(w,b,b,x,z);
    }
    if (f.meeting && via(f.meeting.x,f.meeting.z)) return true;
    f.meeting=null;
    if (f.time<f.nextRoute) return false;
    f.nextRoute=f.time+.25;
    const dx=b.x-a.x,dz=b.z-a.z,d=Math.max(.1,Math.hypot(dx,dz));
    const corners=[[a.x,b.z],[b.x,a.z]];
    for (const shift of [.76,-.76,1.46,-1.46]) {
        corners.push([a.x+.5*dx+dz*shift/d,a.z+.5*dz-dx*shift/d]);
    }
    for (const [x,z] of corners) {
        if (!via(x,z)) continue;
        f.meeting={x,z};
        return true;
    }
    return false;
}

function groupAt(f) {
    const other=f.mate ?? f.partner;
    // U krzyżówek to samica wyprowadza pisklęta. Przy budowie nad
    // bobrzętami czuwa drugi opiekun, nie ten niosący gałąź.
    return f.parent.kind==='duck' || f.parent.kind==='beaver' ? other : f.parent;
}

function fit(f,pop,a,from) {
    const h=a.home, heron=a.kind==='heron';
    const size=spacing(a)*a.scale;
    const animals=pop.list;
    function near(b) {
        return b!==a && b.visible!==false && !air(b) && b.home.top===h.top &&
            gap(a,b)<.44*(size+spacing(b)*b.scale);
    }
    // Próba tylko przy narodzinach lub po przebudowie siedliska. Czapla
    // chodzi po jednym pasie suchego gruntu, także jako pisklę.
    for (let i=0;i<42;i++) {
        const phase=TAU*a.seed+i*2.4;
        const r=.42+size*.46+i*.056;
        const side=i%2 ? -1 : 1;
        a.x=from.x+r*(heron ? h.dz*side : Math.sin(phase));
        a.z=from.z+r*(heron ? -h.dx*side : Math.cos(phase));
        if (animals.some(near) || (f.partner && near(f.partner)) || f.young.some(near)) continue;
        if (!clearPath(pop.world,a,from,a.x,a.z)) continue;
        a.visible=true;
        a.age=0;
        a.yaw=Math.atan2(from.x-a.x,from.z-a.z);
        return true;
    }
    a.visible=false;
    a.fitIn=1.2;
    return false;
}

function relative(f,index) {
    const seed=(f.seed+.61803399*(index+2))%1;
    const adult=index<0, h=f.parent.home;
    let kind=species(f.parent);
    if (kind==='duck' && (adult ? f.parent.kind==='duck' : seed<.5)) kind='hen';
    return {kind,home:h,seed,rank:index,age:0,adultScale:.93+.13*seed,visible:false,
        y:kind==='heron' ? h.top+1 : h.y,surface:h.y,yaw:0,roll:0,pitch:0,
        phase:seed*TAU,speed:0,walk:0,feed:0,flight:0,glide:0,look:0,
        carry:0,work:0,turn:0,activity:0,play:0,dive:0,wakeIn:seed,state:'swim'};
}

function markAlarm(f,a) {
    if (a.reaction===FLEE) f.alarmUntil=f.time+1.1;
}

function steer(a,pop,dt,x,z,speed,look,dip,others) {
    const h=a.home, heron=a.kind==='heron', animal=mammal(a), swan=a.kind==='swan';
    const dx=x-a.x,dz=z-a.z;
    const dist=Math.hypot(dx,dz);
    const gaze=look ? Math.atan2(look.x-a.x,look.z-a.z) : Math.atan2(h.dx,h.dz);
    const angle=dist>.16 && speed>0 ? Math.atan2(dx,dz) : gaze;
    const delta=turn(a.yaw,angle);
    const limit=dt*(heron ? 2 : swan ? 1.55 : animal ? 3.8 : 3.2);
    a.yaw+=clamp(delta,-limit,limit);
    const pace=Math.min(speed,dist*1.72)*(heron ? 1 : Math.max(0,Math.cos(delta)));
    a.speed+=(pace-a.speed)*Math.min(1,dt*5);
    const step=Math.min(dist,dt*a.speed);
    let moved=false;
    if (step>.0001) {
        // Uskok wzdłuż brzegu jest możliwy tylko na tej samej tafli.
        const n=heron ? 1 : 5;
        candidate: for (let i=0;i<n;i++) {
            const yaw=a.yaw+Math.ceil(i*.5)*(i%2 ? .74 : -.74);
            const px=a.x+step*(heron ? dx/dist : Math.sin(yaw));
            const pz=a.z+step*(heron ? dz/dist : Math.cos(yaw));
            for (const b of others) {
                if (!b || b===a || b.visible===false) continue;
                const r=.31*(spacing(a)*a.scale+spacing(b)*b.scale);
                const d=(px-b.x)**2+(pz-b.z)**2;
                if (d<r*r && d<(a.x-b.x)**2+(a.z-b.z)**2) continue candidate;
            }
            if (!safe(pop.world,a,px,pz)) continue;
            if (a.kind==='otter' && !validOtter(pop.world,px,Math.min(a.y,a.surface),pz,a.surface)) continue;
            a.x=px; a.z=pz; moved=true;
            break;
        }
    }
    if (!moved) a.speed*=.68;
    const active=Math.min(1,a.speed/(animal ? 1.6 : heron ? .69 : .86));
    a.walk+=(active-a.walk)*dt*6;
    a.phase+=heron ? step*TAU/(.52*a.scale) : dt*TAU*(.34+1.42*active)/Math.max(.66,a.scale);
    const bob=Math.sin(a.phase);
    const chewing=a.eating>0;
    if (animal) {
        a.activity=.15+.78*active;
        a.turn+=(clamp(delta,-1,1)-a.turn)*dt*6;
        a.work+=((chewing ? .68 : dip*.73)-a.work)*dt*7;
        a.play*=1-dt*6;
        // Pod opieką rodzica wydrzątko zaczyna od krótkich, płytkich
        // nurkowań. Zawsze zachowuje wolne pionowe wyjście na powierzchnię.
        const dive=a.kind==='otter' && !chewing && Math.sin(a.age*.81+TAU*a.seed)>.64;
        const depth=dive ? (.82-.73*(a.youth || 0)) : 0;
        const py=a.surface-depth;
        const next=a.y+((dive && validOtter(pop.world,a.x,py,a.z,a.surface) ? py : a.surface)-a.y)*dt*4;
        a.y=validOtter(pop.world,a.x,next,a.z,a.surface) ? next : a.surface;
        a.dive=clamp((a.surface-a.y)*1.76,0,1);
        a.pitch+=((chewing ? .14+.17*Math.cos(a.eating*14) : .03*bob-.1*dip)-a.pitch)*dt*7;
        a.roll+=turn(a.roll,-a.turn*.13)*dt*6;
    } else {
        const nod=chewing ? .34+.24*Math.cos(a.eating*13) : dip;
        a.feed+=(nod-a.feed)*dt*7;
        a.look+=(clamp(turn(a.yaw,gaze),-.86,.86)-a.look)*dt*6;
        if (!heron) {
            a.roll=.023*bob-.045*clamp(delta,-1,1);
            a.pitch=.012*Math.cos(2*a.phase);
            a.y=a.surface+.018*a.scale*Math.sin(a.age*2.93+TAU*a.seed);
        }
    }
    a.wakeIn=(a.wakeIn ?? 0)-dt;
    if (!heron && a.wakeIn<=0 && active>.5 && !(a.dive>.3)) {
        const tail=a.scale*(swan || animal ? .47 : .28);
        pop.onSplash?.(a.x-Math.sin(a.yaw)*tail,a.surface,a.z-Math.cos(a.yaw)*tail,tail*.53);
        a.wakeIn=1.22+.61*a.seed;
    }
}

function guide(f,pop,a,dt,observer,child,index) {
    const lead=groupAt(f), other=f.parent===a ? f.mate ?? f.partner : f.parent;
    const h=a.home, heron=a.kind==='heron', swan=a.kind==='swan', beaver=a.kind==='beaver';
    const family=f.stage==='care', free=f.stage==='grown';
    const threat=observer && !free && f.time<f.alarmUntil;
    const size=spacing(a);
    // Na wąskiej półce lądu nie można się minąć. Dorosłe zostają
    // po swojej stronie gniazda, a pisklęta kryją się między nimi.
    let side=a===lead ? 1 : -1;
    if (heron && !child && !free) {
        side=Math.sign((a.x-other.x)*h.dz-(a.z-other.z)*h.dx) || side;
    }
    const wave=Math.sin(a.age*.47+TAU*a.seed);
    const pace=heron ? .56 : swan ? .84 : mammal(a) ? 1.28 : 1;
    const greeting=Math.max(0,Math.sin(f.time*2.7+a.seed));
    let out=heron ? -.69 : swan ? 1.95 : 1.27;
    let along=side*size*.61;
    let speed=pace,look=other,dip=0;
    a.state='guard';
    if (free) {
        // Młode nie zajmuje już pozycji za opiekunem.
        along=wave*3.6;
        out+=1.9+Math.sin(1.33*a.age+a.seed);
        look=null;
        a.state=heron ? 'wade' : 'swim';
    } else if (family && !child && !beaver) {
        out+=.9+.9*Math.sin(f.time*.34);
        along=2.6*Math.sin(f.time*.24+TAU*f.seed);
        if (heron) {
            // Jeden ptak zostaje na skraju gniazda, drugi po żerowaniu
            // pochyla się ku pisklętom. Po chwili zamieniają się rolami.
            const active=Math.sin(f.time*.64)*side;
            along=side*(1.28+Math.max(0,active)*1.3);
            dip=active>.65 ? .9 : active<-.72 ? .57 : 0;
            look=active<0 ? f.young[0] : null;
        }
    } else if (!child) {
        dip=f.stage==='pair' ? .26*greeting : side*Math.sin(f.time*.57)>.62 ? .66 : 0;
        if (f.stage==='nest') along*=1.24;
        // Jeśli dwa tory rozdziela kępa trzcin, szukaj miejsca
        // na otwartej wodzie, zamiast czekać po obu stronach łodyg.
        else if (!heron && !f.together && f.time>3) out+=1.65*(1-Math.cos((f.time-3)*.51));
    }

    let x=h.x+h.dx*out+h.dz*along, z=h.z+h.dz*out-h.dx*along;
    if (beaver && !free) {
        const site=f.parent;
        // Opiekun patroluje strefę za wejściem, obok trasy dostaw.
        // Nie wchodzi na tamę i nie blokuje bobrowi miejsca pracy.
        const p=site.entrance;
        const u=f.stage==='pair' ? 1.8 : 1.65+.78*wave;
        x=p.x+.5+u*h.dx; z=p.z+.5+u*h.dz;
        look=child ? lead : site;
    }
    if (child && !free) {
        const spread=.48+.51*f.growth;
        const row=1+Math.floor(index/2);
        const drift=((index%2 ? 1 : -1)*.52+.16*wave)*spread*size;
        const back=(.53+row*.63)*size*(.76+.24*f.growth);
        x=lead.x-back*Math.sin(lead.yaw)+drift*Math.cos(lead.yaw);
        z=lead.z-back*Math.cos(lead.yaw)-drift*Math.sin(lead.yaw);
        if (heron) {
            const edge=(index-.5*(f.count-1)+.1*wave)*.82;
            x=h.x+h.dz*edge; z=h.z-h.dx*edge;
        }
        speed=pace*1.52;
        look=lead;
        a.state='follow';
    } else if (!free && family && !heron) {
        // Gdy ostatnie młode zostaje z tyłu, prowadzący zawraca po nie.
        let last=null, distance=2.45*size;
        for (const b of f.young) {
            if (!b.visible) continue;
            const d=gap(a,b);
            if (d>distance) { last=b; distance=d; }
        }
        if (a===lead) {
            speed*=.62+.2*f.growth;
            look=f.young[0] ?? other;
            if (last) {
                look=last; x=last.x; z=last.z;
                a.state='regroup';
                speed=pace;
            } else if (Math.sin(f.time*.81)>.8) {
                speed=0;
                dip=.37*greeting;
                a.state='tend';
            }
        } else {
            // Drugi dorosły zamyka szyk.
            const tail=last ?? f.young.at(-1) ?? lead;
            look=tail;
            x=tail.x-size*Math.sin(lead.yaw);
            z=tail.z-size*Math.cos(lead.yaw);
        }
    }

    if (f.stage==='pair' && f.meeting) {
        x=f.meeting.x;
        z=f.meeting.z;
    }
    if ((free && a.reaction===FLEE) || (threat && !child)) {
        const from=free ? a : lead;
        const yaw=Math.atan2(from.x-observer.x,from.z-observer.z);
        look=observer;
        const d=free || a===lead ? 3.2 : -1.32*size;
        x=from.x+d*Math.sin(yaw);
        z=from.z+d*Math.cos(yaw);
        speed=pace*(a===lead ? 1.1 : 1.65);
        a.state=free || a===lead ? 'flee' : 'guard';
        dip=0;
    } else if (a.seeking && (!threat || a.eating>0)) {
        // Wabione młode może wypłynąć tylko na krótki dystans od rodzica.
        const dist=Math.max(.001,gap(a,observer));
        const forward=clamp(dist-1.6,0,child && !free ? .92+f.growth*1.25 : 8);
        x=a.x+(observer.x-a.x)*forward/dist;
        z=a.z+(observer.z-a.z)*forward/dist;
        if (child && !free) {
            const bound=.92+f.growth*1.25;
            const scale=Math.min(1,bound/Math.max(.001,Math.hypot(x-lead.x,z-lead.z)));
            x=lead.x+(x-lead.x)*scale;
            z=lead.z+(z-lead.z)*scale;
        }
        speed=a.eating>0 || dist<1.6 ? 0 : pace*1.45;
        a.state='watch'; look=observer;
    }
    // Zostaw prześwit między rodzeństwem oraz drogę dorosłym ze stada.
    const others=[f.parent,f.mate ?? f.partner,...f.young];
    for (const b of others) {
        if (!b || b===a || b.visible===false) continue;
        const d=gap(a,b), space=.48*(size*a.scale+spacing(b)*b.scale);
        if (d<space) {
            const push=2.4*(space-d)/Math.max(.05,d);
            x+=(a.x-b.x)*push;
            z+=(a.z-b.z)*push;
        }
    }
    const limit=free ? 8 : 6;
    if (heron) {
        const offset=clamp((x-h.x)*h.dz-(z-h.z)*h.dx,-limit,limit);
        x=h.x-.69*h.dx+h.dz*offset;
        z=h.z-.69*h.dz-h.dx*offset;
    } else {
        const factor=Math.min(1,limit/Math.max(.01,Math.hypot(x-h.x,z-h.z)));
        x=h.x+(x-h.x)*factor;
        z=h.z+(z-h.z)*factor;
    }
    steer(a,pop,dt,x,z,speed,look?.visible===false ? null : look,dip,others);
}

// Rodzice ze zwykłej populacji zachowują własne zegary, pamięć i pozycje.
// Po usamodzielnieniu potomstwa wracają do zwykłego żerowania i zabawy.
export function shoreParentStep(a,dt,pop,observer) {
    const f=a.family;
    if (!f || f.stage==='grown' || !(f.mate ?? f.partner)?.home || f.partner?.visible===false) {
        if (a.raising) {
            a.raising=false;
            a.state=a.kind==='heron' ? 'wade' : 'swim';
            a.chooseIn=a.choiceIn=0;
            a.left=1.5+a.seed;
            a.nextFeed=2.2+a.seed;
        }
        return false;
    }
    if (a.kind==='otter') {
        if (!safe(pop.world,a,a.x,a.z)) return false;
        sensePlayer(a,observer,dt,3.8,.12);
    }
    markAlarm(f,a);
    if (f.stage==='pair' && a.reaction===FLEE) {
        a.raising=false;
        return false;
    }
    a.raising=true;
    guide(f,pop,a,dt,observer,false,-1);
    if (a.kind==='heron') a.offset=(a.x-a.home.x)*a.home.dz-(a.z-a.home.z)*a.home.dx;
    return true;
}

function extra(f,pop,a,dt,observer,index) {
    const child=index>=0;
    const first=a.kind==='swan' ? .36 : mammal(a) ? .51 : .44;
    a.youth=child ? 1-f.growth : 0;
    a.scale=a.adultScale*(1-(1-first)*a.youth);
    if (!a.visible || !safe(pop.world,a,a.x,a.z)) {
        a.fitIn=(a.fitIn ?? 0)-dt;
        if (a.fitIn>0 || !fit(f,pop,a,child ? groupAt(f) : f.parent)) return;
    }
    remember(a);
    a.age+=dt;
    sensePlayer(a,observer,dt,child ? 2.45 : 4.35,a.kind==='heron' ? a.scale : .2);
    if (f.stage!=='grown') markAlarm(f,a);
    guide(f,pop,a,dt,observer,child,index);
}

export function stepShore(f,pop,dt,observer) {
    f.together=false;
    const a=f.parent;
    if (!a || air(a)) return;
    dt=Math.min(.1,dt);
    if (!f.mate) {
        f.partner ??= relative(f,-1);
        extra(f,pop,f.partner,dt,observer,-1);
    }
    const b=f.mate ?? f.partner;
    if (b.visible===false || air(b)) {
        for (const k of f.young) k.visible=false;
        return;
    }
    f.together=gap(a,b)<(a.kind==='beaver' ? 4.25 : 3.3) && !(f.time<f.alarmUntil) &&
        a.reaction!==FLEE && b.reaction!==FLEE && meetingRoute(f,pop.world,a,b);
    if (f.stage!=='care' && f.stage!=='grown') return;
    for (let i=0;i<f.count;i++) {
        const young=f.young[i] ??= relative(f,i);
        extra(f,pop,young,dt,observer,i);
    }
}
