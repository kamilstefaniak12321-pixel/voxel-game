import { WATER_SOURCE_ID as WATER, isSolidId, isWaterSourceId } from '../../blocks/BlockRegistry.js';
import { remember, SWIM_TICK as STEP } from './MarinePopulation.js';
import { spawnFrog, stepFrog, usableBank } from './Frogs.js';
import { swimStep } from './Swimming.js';
import { riverStep } from './RiverSwimming.js';
import { FLEE, sensePlayer } from './AnimalAwareness.js';

const TAU = Math.PI * 2;
const gap = (a,b) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const seedFor = (f,i) => (f.seed + .618033989 * (i+2)) % 1;
const ready = a => a.reaction !== FLEE && !a.alert && !(a.alarm > 1.85);
const hatch = f => f.stage === 'care' || f.stage === 'grown';

// Ławica i jej członkowie są odtwarzani razem. Nie wiążemy na stałe
// dwóch niezależnych siedlisk ani żab z przeciwnych brzegów.
export function compatiblePond(a,b) {
    return a !== b && a.kind === b.kind && ready(a) && ready(b) &&
        (a.kind === 'frog' ? a.home.waterY === b.home.waterY && gap(a,b) < 2.8
            : a.group === b.group && gap(a,b) <= 6);
}

function relative(f,a) {
    Object.defineProperty(a,'family',{value:f,writable:true,configurable:true});
    remember(a);
    return a;
}

// Wyłącznie lokalne kolizje w załadowanej wodzie. Rosnące zwierzę
// zachowuje ostatni bezpieczny rozmiar, aż wypłynie ze szczeliny.
function fits(pop,a,x,y,z) {
    return pop.canSwim(a,x,y,z) && (a.kind !== 'crayfish' ||
        isSolidId(pop.world.getBlockId(Math.floor(x),y-1,Math.floor(z))));
}

function waterBetween(world,a,b) {
    const steps=Math.ceil(gap(a,b)*2);
    for (let i=1;i<steps;i++) {
        const t=i/steps;
        if (!isWaterSourceId(world.getBlockId(Math.floor(a.x+(b.x-a.x)*t),
            Math.floor(a.y+(b.y-a.y)*t),Math.floor(a.z+(b.z-a.z)*t)))) return false;
    }
    return true;
}

function resize(a,parent,scale) {
    const ratio = scale / parent.scale;
    a.scale = scale;
    a.radius = parent.radius * ratio;
    a.length = parent.length * ratio;
    a.down = parent.down * ratio;
    a.up = parent.up * ratio;
}

function swimmer(f,pop,i) {
    if (f.tryIn>0) return null;
    const p = f.parent, seed = seedFor(f,i), bottom = p.kind === 'crayfish';
    const a = {kind:p.kind,group:p.group,seed,age:0,turn:0,activity:.38,
        speed:0,cruise:p.cruise*(.97+.08*seed),yaw:p.yaw,pitch:0,roll:0,
        phase:seed*TAU,adultScale:.86+seed*.25};
    resize(a,p,a.adultScale*(i < 0 ? 1 : .35+.65*f.growth));
    // Szukamy wolnego miejsca tylko przy pojawieniu się. Twardy limit
    // prób pozwala odłożyć lęg w zatłoczonej zatoce na kolejny krok.
    for (let k=0;k<16;k++) {
        const at = i >= 0 && k<10 && f.nursery && !bottom ? f.nursery : p;
        const angle = p.yaw + (seed+k*.382)*TAU;
        const r = (p.radius+a.radius)*(.98+.09*k);
        const x = at.x+r*Math.sin(angle), z = at.z+r*Math.cos(angle);
        const y = bottom ? p.y : Math.min(p.group.surface-a.up-.04,at.y+.35*Math.cos(2*angle));
        if (!fits(pop,a,x,y,z)) continue;
        a.x=x; a.y=y; a.z=z;
        const overlap = b => b && gap(a,b) < .96*(a.radius+b.radius);
        if (pop.list.some(overlap) || overlap(f.partner) || f.young.some(overlap) ||
            !waterBetween(pop.world,at,a)) continue;
        return relative(f,a);
    }
    f.tryIn=.65+.23*seed;
    return null;
}

function aim(a,x,y,z,pace) {
    const g = a.kinGoal ??= {};
    g.x=x; g.y=y; g.z=z; g.pace=pace;
}

// Punkt tarła przy dnie albo w toni. Żółwie i meduzy nie pilnują
// ikry pod wodą. Młode żółwie zaczynają przy tafli i płyną samodzielnie.
function spawningSite(f,pop) {
    if (f.nursery) {
        if (f.roe) {
            const x=Math.floor(f.roe.x), y=Math.floor(f.roe.y), z=Math.floor(f.roe.z);
            if (pop.world.getBlockId(x,y,z)!==WATER || !isSolidId(pop.world.getBlockId(x,y-1,z))) f.roe=null;
        }
        return;
    }
    const a = f.parent;
    if (a.kind === 'crayfish' || a.kind === 'jelly') return;
    const x=a.x, z=a.z, ix=Math.floor(x), iz=Math.floor(z);
    let y = a.y;
    if (a.kind === 'turtle') y = a.group.surface-.55;
    else if (!['sardine','mackerel','tang','butterflyfish'].includes(a.kind)) {
        for (let bed=Math.floor(y);bed>=y-3;bed--) {
            if (pop.world.getBlockId(ix,bed,iz) !== WATER) break;
            if (isSolidId(pop.world.getBlockId(ix,bed-1,iz))) {
                y = Math.min(a.group.surface-a.up-.1,bed+a.down+.45);
                f.roe = {x:ix+.5,y:bed+.075,z:iz+.5};
                break;
            }
        }
    }
    f.nursery = {x,y,z};
}

function escort(f,b) {
    const a = f.parent, phase = f.time*.74 + TAU*f.seed;
    if (a.kind === 'jelly' && gap(a,b)<2.6) {
        a.kinGoal=b.kinGoal=null;
        return;
    }
    if (f.stage === 'pair' || f.stage === 'nest') {
        // Dwa łuki o przeciwległej fazie. W trakcie tarła rodzice
        // zwalniają i zawracają ku miejscu złożenia ikry.
        const site = f.nursery && a.kind !== 'turtle' ? f.nursery : null;
        const x=site?.x ?? (a.x+b.x)*.5, y=site?.y ?? (a.y+b.y)*.5, z=site?.z ?? (a.z+b.z)*.5;
        const radius = (a.radius+b.radius)*.83+.19;
        const dx = radius*Math.sin(phase), dz = radius*Math.cos(phase);
        aim(a,x+dx,y,z+dz,a.cruise*.87);
        aim(b,x-dx,y,z-dz,b.cruise*.87);
        return;
    }
    a.kinGoal = b.kinGoal = null;
    if (f.stage === 'grown') for (const c of f.young) c.kinGoal=null;
    if (f.stage !== 'care' || a.kind === 'turtle' || a.kind === 'jelly') return;
    const crawl = a.kind === 'crayfish';
    const sx = Math.sin(a.yaw), sz = Math.cos(a.yaw);
    let last = null, far = 0;
    for (const [i,c] of f.young.entries()) {
        if (c.visible===false) continue;
        const d = gap(a,c);
        if (d > far) { far=d; last=c; }
        // Rak w pierwszych tygodniach trzyma się odwłoka samicy.
        // Narybek zbija się ciaśniej, kiedy dorosła ryba daje alarm.
        const spread = (.44+f.growth*.67) * (a.alert ? .66 : 1);
        const side = (i%2 ? 1 : -1)*(a.radius+c.radius)*spread;
        const rear = (a.radius+c.radius)*(.94+i*.42)+.08*Math.sin(phase+c.seed*TAU);
        aim(c,a.x-sx*rear+sz*side,a.y-.12,a.z-sz*rear-sx*side,c.cruise*1.52);
    }
    if (last && far > (crawl ? 1.3 : 2.4+a.radius)) {
        // Prowadzący czeka, drugi dorosły zawraca po marudera.
        aim(a,last.x,last.y,last.z,a.cruise*.35);
        aim(b,last.x+sz*a.radius,last.y,last.z-sx*a.radius,b.cruise*1.18);
    } else {
        const rear = a.radius*(2.45+f.growth)+.25;
        aim(b,a.x-sx*rear,a.y+.15,a.z-sz*rear,b.cruise*1.15);
    }
}

// Niedaleko domu szukamy równoległego, wolnego przejścia od wody
// na ląd. Każda dorosła żaba może potem samodzielnie skakać i wracać.
function bank(f,pop) {
    const h=f.parent.home;
    for (const side of [1,-1,2,-2]) {
        const x=h.x+h.dz*side, z=h.z-h.dx*side;
        const taken = a => a && a.home.x === x && a.home.z === z;
        if (pop.list.some(taken) || taken(f.partner) || f.young.some(taken)) continue;
        const home = {...h,x,z};
        for (;home.cells>=h.y-h.waterY;home.cells--) {
            if (usableBank(pop.world,{home})) return home;
        }
    }
    // Pojedynczy wolny blok w trzcinach też wystarczy rodzinie.
    // Korzystamy z tego samego sprawdzonego toru skoku.
    return h;
}

function littleFrog(f,pop,i) {
    const h=bank(f,pop);
    const a=spawnFrog(h,seedFor(f,i));
    if (h===f.parent.home) {
        const side=i%2 ? -.26 : .26, out=i<1 ? -.22 : .22;
        a.laneX=h.dx*out+h.dz*side;
        a.laneZ=h.dz*out-h.dx*side;
        a.reach-=Math.max(0,out);
    }
    if (i>=0 && f.stage==='care') {
        a.adultScale=a.scale;
        a.tadpole=true;
        a.state='swim';
        a.offset=a.landing;
        a.x=h.x+.5+h.dx*a.offset;
        a.z=h.z+.5+h.dz*a.offset;
        a.y=a.surface-.26;
    }
    a.x+=a.laneX ?? 0;
    a.z+=a.laneZ ?? 0;
    return relative(f,a);
}

// Kijanka pływa pod taflą. Najpierw rosną tylne nogi, później
// przednie, a zanik ogona kończy się pierwszym skokiem na brzeg.
function tadpole(a,f,observer) {
    const h=a.home;
    const reaction=sensePlayer(a,observer,STEP,2.1);
    const forward=(observer.x-h.x-.5)*h.dx+(observer.z-h.z-.5)*h.dz;
    const offset=f.growth>.74 ? a.landing : a.seeking ? Math.max(.85,Math.min(h.cells,forward-1.6))
        : reaction===FLEE ? h.cells : (h.cells+1)*.5+(h.cells-.55)*.5*Math.sin(a.phase*.12);
    const delta=offset-a.offset;
    a.age+=STEP;
    a.phase+=STEP*TAU*(1.72+Math.abs(delta));
    a.offset+=Math.max(-.024,Math.min(.024,delta*.1));
    a.activity=Math.min(1,.17+Math.abs(delta));
    a.x=h.x+.5+h.dx*a.offset;
    a.z=h.z+.5+h.dz*a.offset;
    a.y=a.surface-.1-.19*(1-f.growth)+.026*Math.sin(a.phase*.37);
    const heading=a.heading+(delta<0 ? Math.PI : 0)-a.yaw;
    a.yaw+=Math.max(-.17,Math.min(.17,Math.atan2(Math.sin(heading),Math.cos(heading))));
    a.pitch=a.eating>0 ? .15*Math.sin(16*a.eating) : .09*Math.sin(.28*a.phase);
    if (f.growth>=.8 && Math.abs(delta)<.05) {
        a.tadpole=false;
        a.timer=4+a.seed;
    }
}

function nursery(f,pop,observer) {
    const a=f.parent;
    if (!f.mate && !f.partner) f.partner=littleFrog(f,pop,-1);
    const b=f.mate ?? f.partner;
    if (!b) return;
    if (f.stage==='nest' && !f.roe) {
        const h=a.home;
        f.roe={x:h.x+.5+h.dx,y:a.surface-.13,z:h.z+.5+h.dz};
    }
    const kin=f.pondKin;
    if (f.partner) kin.push(b);
    if (hatch(f)) for (let i=0;i<f.count;i++) {
        const c = f.young[i] ?? littleFrog(f,pop,i);
        if (!f.young[i]) f.young.push(c);
        if (c.adultScale) {
            c.scale=c.adultScale*(.43+.57*f.growth);
            c.length=.36*c.scale;
        }
        kin.push(c);
    }
    for (const c of kin) {
        if (!usableBank(pop.world,c)) { c.visible=false; continue; }
        c.visible=true;
        const x=c.laneX ?? 0, z=c.laneZ ?? 0;
        c.x-=x; c.z-=z;
        if (c.tadpole) { remember(c); tadpole(c,f,observer); }
        else stepFrog(c,observer,pop.onSplash,pop.world);
        c.x+=x; c.z+=z;
        c.lastX+=x; c.lastZ+=z;
    }
    f.together=ready(a) && ready(b) && b.visible!==false && gap(a,b)<=2.9;
}

function brood(f,pop,observer) {
    const p=f.parent;
    f.tryIn=Math.max(0,(f.tryIn ?? 0)-STEP);
    if (!f.mate && !f.partner) f.partner=swimmer(f,pop,-1);
    const b=f.mate ?? f.partner;
    if (!b) return;
    if (f.stage==='nest' || f.stage==='care') spawningSite(f,pop);
    const kin=f.pondKin;
    if (f.partner) kin.push(b);
    if (hatch(f)) for (let i=0;i<f.count;i++) {
        const a=f.young[i] ?? swimmer(f,pop,i);
        if (!a) break;
        if (!f.young[i]) f.young.push(a);
        const scale=a.scale;
        resize(a,p,a.adultScale*(.35+.65*f.growth));
        if (!fits(pop,a,a.x,a.y,a.z)) resize(a,p,scale);
        kin.push(a);
    }
    escort(f,b);
    let n=0;
    for (const a of kin) {
        a.visible=fits(pop,a,a.x,a.y,a.z);
        if (!a.visible) continue;
        remember(a);
        a.age+=STEP;
        kin[n++]=a;
    }
    kin.length=n;
    if (p.group.bed!=null) riverStep(kin,STEP,pop.time,observer,pop.canSwim,pop.world);
    else swimStep(kin,STEP,pop.time,observer,pop.canSwim);
    f.together=ready(p) && ready(b) && b.visible!==false &&
        gap(p,b) <= 2.4+p.radius+b.radius && waterBetween(pop.world,p,b);
}

export function stepPond(f,pop,dt,observer) {
    f.pondKin ??= [];
    f.pondCarry=(f.pondCarry ?? 0)+Math.min(.15,dt);
    while (f.pondCarry+1e-10>=STEP) {
        f.pondCarry=Math.max(0,f.pondCarry-STEP);
        f.pondKin.length=0;
        f.together=false;
        if (f.stage!=='nest') f.roe=null;
        if (f.kind==='frog') nursery(f,pop,observer);
        else brood(f,pop,observer);
    }
}
