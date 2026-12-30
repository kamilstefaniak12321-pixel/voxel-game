import { identity, keyOf } from './AnimalFriends.js';
import { brood, familyKind, cleanFamilies, FAMILY_LIMIT, GUEST_FAMILY_LIMIT } from './FamilyRecords.js';
import { compatibleShore, stepShore } from './ShoreFamily.js';
import { compatiblePond, stepPond } from './PondFamily.js';
import { compatibleHedgehog, stepHedgehog } from './HedgehogFamily.js';
import { FLEE } from './AnimalAwareness.js';
import { seedToNumber } from '../Noise.js';

// Okno zalotów otwiera się w różnych terminach w różnych siedliskach.
// Wagi oznaczają udział miejsc, nie szansę losowaną co klatkę.
const COURTSHIP = {
    duck:       [1, .6, .18, .05],
    swan:       [1, .5, .15, .12],
    heron:      [1, .45, .05, 0],
    hedgehog:   [.82, 1, .14, 0],
    beaver:     [.83, .4, .45, 1],
    otter:      [.95, 1, .7, .52],
    frog:       [1, .48, .04, 0],
    roach:      [1, .62, .08, 0],
    perch:      [1, .52, .12, .02],
    pike:       [1, .23, .05, .18],
    trout:      [.25, .18, 1, .5],
    crayfish:   [.5, .65, 1, .1],
    turtle:     [.82, 1, .38, .16],
    jelly:      [.75, 1, .78, .51],
    sardine:    [.87, 1, .6, .5],
    mackerel:   [1, .9, .43, .21]
};

export function courtshipShare(kind, season) {
    // Ryby rafowe mogą tworzyć pary przez cały rok.
    const w = COURTSHIP[kind];
    if (!season || !w) return 1;
    return season.spring*w[0] + season.summer*w[1] + season.autumn*w[2] + season.winter*w[3];
}

const distance2 = (a,b) => (a.x-b.x)**2 + (a.y-b.y)**2 + (a.z-b.z)**2;
const calm = a => a && !a.onIce && a.reaction!==FLEE && !a.dead && a.visible!==false &&
    !['flee','fly','takeoff','alert','leap','curl','sleep'].includes(a.state) &&
    (a.kind || (a.awake && !a.hibernating));
const setFamily = (a,f) => Object.defineProperty(a,'family',{value:f,writable:true,configurable:true});

function suitable(a,b) {
    if (familyKind(a)!==familyKind(b)) return false;
    if (a.group && a.group!==b.group) return false;
    if (familyKind(a)==='duck' && a.kind===b.kind) return false;
    return true;
}

// Jedna para w ławicy lub w jednym gnieździe. Nie rezerwujemy rodziców
// na podstawie współrzędnych zwierzęcia w chwili zapisu.
function site(r) {
    if (r.school) return r.kind + '/' + r.school;
    if (!r.home) return r.shrub;
    return [familyKind(r),r.home.x,r.home.z].join('/');
}

function habitat(pop,kinds,limit,compatible,step) {
    pop.kin = [];
    return {pop,kinds,limit,compatible,step,active:[],scanIn:0};
}

export class AnimalFamilies {
    constructor(game,saved) {
        this.seed=game.world.seed;
        this.friends=game.feeding.friends;
        this.limit=game.worldInfo?.remote ? GUEST_FAMILY_LIMIT : FAMILY_LIMIT;
        this.version=0;
        this.families=[];
        this.reserved=new Set();
        this.sites=new Set();
        this.habitats=[
            habitat(game.hedgehogs,['hedgehog'],1,compatibleHedgehog,stepHedgehog),
            habitat(game.waterbirds,['duck','swan','heron'],2,compatibleShore,stepShore),
            habitat(game.mammals,['beaver','otter'],2,compatibleShore,stepShore),
            habitat(game.freshwater.frogs,['frog'],1,compatiblePond,stepPond),
            habitat(game.freshwater,['trout','perch','roach','pike','crayfish'],3,compatiblePond,stepPond),
            habitat(game.marine,['turtle','jelly','sardine','mackerel','clownfish','tang','butterflyfish'],3,compatiblePond,stepPond)
        ];
        const state=cleanFamilies(saved,this.limit);
        this.next=state.next;
        this.clock=0;
        this.checkAt=1;
        this.keys=new WeakMap();
        for (const r of state.entries) this.register(r);
    }

    key(a) {
        let key=this.keys.get(a);
        if (!key) {
            key=keyOf(identity(a));
            this.keys.set(a,key);
        }
        return key;
    }

    register(r) {
        const f=brood(r,this.seed);
        f.firstKey=keyOf(f.first);
        f.secondKey=f.second && keyOf(f.second);
        this.reserved.add(f.firstKey);
        if (f.secondKey) this.reserved.add(f.secondKey);
        this.sites.add(site(f.first));
        f.last=this.clock;
        this.families.push(f);
        return f;
    }

    getState() {
        return {next:this.next,entries:this.families.map(f=>({
            id:f.id,first:f.first,second:f.second,stage:f.stage,elapsed:f.elapsed,time:f.time
        }))};
    }

    // Czas płynie także w oddalonych siedliskach i podczas snu gracza.
    // Sam upływ czasu nie zastępuje jednak spotkania dwojga dorosłych.
    advance(seconds) {
        if (!(seconds>0) || !Number.isFinite(seconds)) return;
        this.clock+=seconds;
        if (this.clock<this.checkAt) return;
        this.checkAt=this.clock+1;
        for (let i=this.families.length-1;i>=0;i--) {
            const f=this.families[i];
            if (!f.parent || seconds>=1) this.age(f);
            if (f.stage!=='rest' || f.elapsed<f.duration.rest) continue;
            this.reserved.delete(f.firstKey);
            this.reserved.delete(f.secondKey);
            this.sites.delete(site(f.first));
            this.families.splice(i,1);
            this.version++;
        }
    }

    transition(f,stage,elapsed=0) {
        f.stage=stage;
        f.elapsed=elapsed;
        this.version++;
    }

    // Młode zaprzyjaźnione z graczem nie znikają po osiągnięciu dorosłości.
    knownKin(f) {
        for (const r of this.friends.records.values()) {
            if (r.kinKey?.startsWith(f.id+':')) return true;
        }
        return false;
    }

    age(f) {
        const dt=this.clock-f.last;
        f.time+=dt;
        f.last=this.clock;
        if (f.stage==='pair') {
            if (f.time>110 && !this.knownKin(f)) this.transition(f,'rest');
        } else {
            f.elapsed+=dt;
            if (f.stage==='nest' && f.elapsed>=f.duration.nest) this.transition(f,'care',f.elapsed-f.duration.nest);
            if (f.stage==='care' && f.elapsed>=f.duration.care) this.transition(f,'grown',f.elapsed-f.duration.care);
            if (f.stage==='grown' && !f.parent && f.elapsed>=f.duration.grown && !this.knownKin(f))
                this.transition(f,'rest');
        }
        f.growth=f.stage==='grown' ? 1 : f.stage==='care' ? Math.min(1,f.elapsed/f.duration.care) : 0;
    }

    bind(h,f,a,b) {
        f.parent=a;
        f.mate=b;
        f.together=false;
        setFamily(a,f);
        if (b) setFamily(b,f);
        this.age(f);
        h.active.push(f);
    }

    detach(h,i) {
        const f=h.active[i];
        for (const a of [f.parent,f.mate]) if (a?.family===f) delete a.family;
        f.parent=f.mate=f.partner=null;
        f.young.length=0;
        f.pondKin?.splice(0);
        f.roe=f.nursery=null;
        if (f.stage==='grown' && f.elapsed>=f.duration.grown && !this.knownKin(f)) this.transition(f,'rest');
        h.active.splice(i,1);
    }

    find(h,r,key,observer,low) {
        const {pop}=h;
        const current=pop.list.find(a=>this.key(a)===key);
        if (current) return current;
        if (!r.home || !pop.restore) return null;
        const {x,z,top,y}=r.home;
        const range=h.kinds[0]==='frog' ? (low ? 17 : 26) : low ? 26 : 36;
        if ((x-observer.x)**2+(z-observer.z)**2+((top ?? y)-observer.y)**2 > range**2) return null;
        const a=pop.restore({...r,returningFamily:true},low,observer);
        if (a) this.friends.recognize(a);
        return a;
    }

    restore(h,observer,low,cap) {
        for (const f of this.families) {
            if (h.active.length>=cap) break;
            if (f.parent || f.stage==='rest' || !h.kinds.includes(f.kind)) continue;
            const a=this.find(h,f.first,f.firstKey,observer,low);
            if (!a || a.family || a.onIce) continue;
            const b=f.second ? this.find(h,f.second,f.secondKey,observer,low) : null;
            if (f.second && (!b || b.family || b.onIce || !suitable(a,b))) continue;
            this.bind(h,f,a,b);
        }
    }

    choose(h,observer,low) {
        if (this.families.length>=this.limit) return;
        const {list}=h.pop;
        let parent, best=Infinity;
        for (const a of list) {
            if (a.family || a.kinKey || !calm(a) || (a.age ?? a.clock ?? 0)<3) continue;
            const d=distance2(a,observer);
            if (d>(low ? 14 : 22)**2 || this.reserved.has(this.key(a))) continue;
            const location = site(identity(a));
            if (this.sites.has(location)) continue;
            // Tylko nowe pary. Zmiana pory nie rozdziela rodziców,
            // nie przerywa opieki ani nie resetuje wieku młodych.
            const share = courtshipShare(familyKind(a), observer.season);
            if (share < 1 && seedToNumber(this.seed + '/' + location) / 4294967296 >= share) continue;
            // Przy podobnej odległości preferuj zwierzęta znane graczowi
            // i inny gatunek niż rodzina obserwowana tuż obok.
            const score=d-16*(a.meals || 0)+120*h.active.some(f=>f.kind===familyKind(a));
            if (score<best) { best=score; parent=a; }
        }
        if (!parent) return;
        let mate=null;
        best=Infinity;
        for (const b of list) {
            if (b===parent || b.family || b.kinKey || !calm(b) || !suitable(parent,b) ||
                this.reserved.has(this.key(b)) || !h.compatible(parent,b)) continue;
            const d=distance2(parent,b);
            if (d<best) { best=d; mate=b; }
        }
        const f=this.register({id:this.next++,first:identity(parent),second:mate ? identity(mate) : null,
            stage:'pair',time:0,elapsed:0});
        this.bind(h,f,parent,mate);
        this.version++;
    }

    include(pop,a,f,slot) {
        if (!a) return;
        const key=f.id+':'+slot;
        if (a.kinKey!==key) {
            a.kinKey=key;
            setFamily(a,f);
            a.meals=undefined;
            a.eating=0;
            this.friends.recognize(a);
        }
        if (a.visible!==false) pop.kin.push(a);
    }

    update(pop,dt,observer,low) {
        const h=this.habitats.find(group=>group.pop===pop);
        const cap=low ? 1 : h.limit;
        pop.kin.length=0;
        for (let i=h.active.length-1;i>=0;i--) {
            const f=h.active[i];
            if (i>=cap || !pop.list.includes(f.parent) || (f.mate && !pop.list.includes(f.mate)) ||
                (f.stage==='grown' && f.elapsed>=f.duration.grown && distance2(f.parent,observer)>18**2 &&
                 !this.knownKin(f))) this.detach(h,i);
        }
        h.scanIn-=dt;
        if (h.scanIn<=0) {
            h.scanIn=.8;
            this.restore(h,observer,low,cap);
            if (h.active.length<cap) this.choose(h,observer,low);
        }
        for (let i=h.active.length-1;i>=0;i--) {
            const f=h.active[i];
            this.age(f);
            if (f.stage==='rest') { this.detach(h,i); continue; }
            h.step(f,pop,dt,observer,low);
            if (f.stage==='pair') {
                const ready=f.together && calm(f.parent) && calm(f.mate ?? f.partner);
                f.elapsed=Math.max(0,f.elapsed+dt*(ready ? 1 : -.28));
                if (f.elapsed>=f.duration.pair) this.transition(f,'nest');
            }
            this.include(pop,f.partner,f,0);
            for (let j=0;j<f.young.length;j++) this.include(pop,f.young[j],f,j+1);
        }
    }
}
