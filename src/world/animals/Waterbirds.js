import { CHUNK_SIZE as S, CHUNK_HEIGHT, WATER_SURFACE } from '../../config.js';
import { isSolidId, isWaterSourceId } from '../../blocks/BlockRegistry.js';
import { random } from '../terrain/RiverVegetation.js';
import { seedToNumber } from '../Noise.js';
import { SWIM_TICK as STEP, remember } from './MarinePopulation.js';
import { sensePlayer, WATCH, FLEE } from './AnimalAwareness.js';
import { startFlight, flyStep } from './BirdFlight.js';
import { floats, forageStep, ledge, openWater } from './BirdForaging.js';
import { snowyIce, firmFooting, standOnIce, iceWalk } from './BirdIce.js';
import { shoreParentStep } from './ShoreFamily.js';

const TAU = Math.PI*2;
const DIRECTIONS = [[1,0],[0,1],[-1,0],[0,-1]];
const distance2 = (a,b) => (a.x-b.x)**2 + (a.y-b.y)**2 + (a.z-b.z)**2;
const inFlight = a => a.state==='takeoff' || a.state==='fly';
const nearby = [];
for(let x=-10;x<=10;x++) for(let z=-10;z<=10;z++) {
    if (x*x+z*z<=100) nearby.push([x,z]);
}
nearby.sort(([x,z],[a,b])=>x*x+z*z-a*a-b*b);

function snapshot(a) {
    remember(a);
    a.lastFeed=a.feed; a.lastFlight=a.flight; a.lastGlide=a.glide;
    a.lastLook=a.look; a.lastWalk=a.walk;
}

// Nie płoszymy ptaków przez ściany, skarpy ani strop jaskini.
function sees(a,observer,world,y) {
    const dx = observer.x-a.x, dy = observer.y+.48-y, dz = observer.z-a.z;
    const steps = Math.ceil(Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dz))*2);
    for(let i=1;i<steps;i++) {
        const t=i/steps;
        if(isSolidId(world.getBlockId(Math.floor(a.x+dx*t),Math.floor(y+dy*t),Math.floor(a.z+dz*t)))) return false;
    }
    return true;
}

function spawn(kind,home,x,z,rank,seed) {
    const heron = kind==='heron', swan = kind==='swan';
    const yaw = Math.atan2(home.dx,home.dz) + (heron ? 0 : (home.seed>.5 ? 1 : -1)*1.25);
    const a = { home,kind,x,z,rank,seed,y:heron ? home.top+1 : home.y,surface:home.y,
        state:heron ? 'wade' : 'swim',scale:.91+.16*seed,age:0,
        yaw,pitch:0,roll:0,phase:seed*TAU,look:0,walk:0,flight:0,glide:0,feed:0,
        nextFeed:1.55+seed*3.35,offset:0,course:yaw,cruise:(swan ? .87 : 1.07)*(.92+.17*seed),
        choiceIn:0,wakeIn:seed*1.6,speed:0,currentX:0,currentZ:0,pace:0,checkPassage:0 };
    snapshot(a);
    return a;
}

function swimmer(w,h,kind,rank,seed) {
    const {x,z,dx,dz}=h;
    const swan=kind==='swan';
    const out=(swan ? 2.45 : 1.73)+.64*seed;
    const side=rank*(swan ? 2.1 : 1.52);
    // Nie osiedlaj ptaka po drugiej stronie grobli lub pasa trzcin.
    const bank=swan ? 1.15 : .47;
    for(let step=0;step<=5;step++) {
        const t=step/5, d=bank+(out-bank)*t;
        if (!floats(w,x+dx*d+dz*side*t,z+dz*d-dx*side*t,h,swan)) return null;
    }
    return spawn(kind,h,x+dx*out+dz*side,z+dz*out-dx*side,rank,seed);
}

const group=kind=>kind==='hen' ? 'duck' : kind;

// Ten sam brzeg ma ten sam termin powrotu po ponownym wczytaniu świata.
// Oswojone zwierzęta i rodziny korzystają z restore, poza tą regułą.
function awayInWinter(h,season,seed) {
    if (!season || season.winter <= .18 + .44*h.seed) return false;
    h.migrant ??= random(seed,Math.floor(h.x),Math.floor(h.z),8368)<.6;
    return h.migrant;
}

export class Waterbirds {
    constructor(world) {
        this.world=world;
        this.seed=seedToNumber(world.seed);
        this.list=[];
        this.neighbors=[];
        this.resting=[];
        this.time=this.accumulator=this.cursor=this.cycle=0;
        this.onSplash=null;
    }

    // Jeden płat brzegu naraz. Obrót próbek pozwala znaleźć rzadkie luki
    // pomiędzy trzcinami bez skanowania całego jeziora w jednej klatce.
    inspect(i,j,observer,range,low) {
        const w=this.world;
        const x=i*4+((this.cycle+1)&3), z=j*4+((this.cycle*3+(this.cycle>>2))&3);
        const biome=w.biomeAt(x,z);
        if (biome!=='river' && biome!=='lake') return;
        const cx=Math.floor(x/S), cz=Math.floor(z/S);
        const top=(w.getChunk(cx,cz)?.waterBounds?.[S*S+(z-cz*S)*S+(x-cx*S)] ?? 0)-1;
        if (top<0 || Math.abs(observer.y-top)>range || !isWaterSourceId(w.getBlockId(x,top,z))) return;
        for(const [dx,dz] of DIRECTIONS) {
            let bx=x, bz=z;
            for(let d=0;d<4 && isWaterSourceId(w.getBlockId(bx,top,bz));d++) {
                bx-=dx; bz-=dz;
            }
            if (!isSolidId(w.getBlockId(bx,top,bz))) continue;
            const wx=bx+dx, wz=bz+dz;
            const water=w.biomeAt(wx,wz);
            if ((water!=='lake' && water!=='river') ||
                (!openWater(w,wx,top,wz,true) && !snowyIce(w,wx,top,wz))) continue;
            const h={x:wx+.5,y:top+WATER_SURFACE,z:wz+.5,top,dx,dz,seed:random(this.seed,bx,bz,1723)};
            const distance=distance2(h,observer);
            if (distance<10**2 || distance>range**2 || awayInWinter(h,observer.season,this.seed) ||
                this.resting.some(r=>distance2(h,r)<(r.until>this.time ? 14**2 : 5**2))) continue;
            if (this.list.some(a=>!inFlight(a) && distance2(h,a.home)<7**2)) continue;
            // Do startu potrzebny jest otwarty prześwit nad brzegiem.
            let clear=true;
            for(let y=top+3;y<=top+7;y++) if (isSolidId(w.getBlockId(wx,y,wz))) clear=false;
            if (!clear) continue;
            if (this.settle(h,observer,low)) return;
        }
    }

    restore(record,low=false,observer) {
        const {home,kind,rank,seed}=record ?? {};
        if (!home || !['duck','hen','heron','swan'].includes(kind)) return null;
        const {x,z,dx,dz,top}=home, w=this.world;
        const wx=x-.5, wz=z-.5;
        if (![wx,wz,dx,dz,top].every(Number.isSafeInteger) || Math.abs(dx)+Math.abs(dz)!==1 ||
            top<0 || top>=CHUNK_HEIGHT ||
            !Number.isFinite(rank) || !Number.isFinite(home.seed) || home.seed<0 || home.seed>=1) return null;
        if (kind==='heron') {
            if (rank!==0 || seed!==home.seed) return null;
        } else {
            // Wielkość rodziny zależała od wolnych miejsc przy osiedleniu.
            const max=kind==='swan' ? 2 : 3;
            let valid=false;
            for(let i=0;i<max;i++) {
                if (kind!=='swan' && (kind==='duck')!==(i===0)) continue;
                const count=1+2*(i-rank);
                if (Number.isInteger(count) && count>i && count<=max &&
                    seed===random(this.seed,wx,wz,8254+i)) valid=true;
            }
            if (!valid) return null;
        }
        const same=b=>b.home.x===x && b.home.z===z && b.home.top===top &&
            b.home.dx===dx && b.home.dz===dz;
        const existing=this.list.find(b=>same(b) && b.kind===kind && b.seed===seed);
        if (existing) return existing;
        // Współdzielony brzeg łączy rodzinę także po ponownym wczytaniu.
        const h=this.list.find(same)?.home ?? {x,z,dx,dz,top,seed:home.seed,y:top+WATER_SURFACE};
        if (this.resting.some(r=>r.until>this.time && distance2(r,h)<14**2)) return null;
        const type=group(kind), cap=(type==='duck' ? 3 : 1)*(low ? 1 : 2);
        const total=low ? 5 : 10, count=this.list.filter(b=>group(b.kind)===type).length;
        if (this.list.length>total || count>cap) return null;
        let replace=-1;
        if (this.list.length===total || count===cap) {
            if (!observer || !(record.meals>0 || record.returningFamily) || !(distance2(h,observer)<=13**2)) return null;
            let farthest=19**2;
            for (const [i,b] of this.list.entries()) {
                if (group(b.kind)!==type || b.meals || b.tamed || b.eating>0 || b.family ||
                    inFlight(b) || b.state==='alert') continue;
                const d=distance2(b,observer);
                if (d>farthest) { replace=i; farthest=d; }
            }
            if (replace<0) return null;
        }
        const biome=w.biomeAt(wx,wz);
        const frozen=snowyIce(w,wx,top,wz);
        if ((biome!=='river' && biome!=='lake') || !isSolidId(w.getBlockId(wx-dx,top,wz-dz)) ||
            !(openWater(w,wx,top,wz,true) || frozen)) return null;
        for(let y=top+3;y<=top+7;y++) if (isSolidId(w.getBlockId(wx,y,wz))) return null;
        let a;
        if (kind==='heron') {
            if (!ledge(w,wx-dx,wz-dz,h)) return null;
            a=spawn(kind,h,x-dx*.69,z-dz*.69,rank,seed);
        } else if (frozen && kind==='duck' && rank===0 && !record.returningFamily) {
            a=standOnIce(spawn(kind,h,x,z,rank,seed));
        } else a=swimmer(w,h,kind,rank,seed);
        if (!a || this.list.some(b=>distance2(a,b)<1.5)) return null;
        if (replace>=0) this.list[replace]=a;
        else this.list.push(a);
        return a;
    }

    settle(h,observer,low) {
        const {x,z,dx,dz,top}=h;
        let ducks=low ? 3 : 6, swans=low ? 1 : 2, herons=low ? 1 : 2;
        for (const a of this.list) {
            if (inFlight(a)) continue;
            if (a.kind==='heron') herons--;
            else if (a.kind==='swan') swans--;
            else ducks--;
        }
        const w=this.world;
        // Pierwszeństwo dla samotnej czapli tam, gdzie jest odsłonięty
        // grunt tuż nad wodą. Ptaki pływające mogą mieć za sobą szuwary.
        if (herons>0 && ledge(w,Math.floor(x)-dx,Math.floor(z)-dz,h) &&
            (h.seed<.46 || (!ducks && !swans))) {
            const a=spawn('heron',h,x-dx*.69,z-dz*.69,0,h.seed);
            if (distance2(a,observer)<10**2) return false;
            this.list.push(a);
            return true;
        }
        if (snowyIce(w,Math.floor(x),top,Math.floor(z))) {
            // Tylko zimujące osobniki. Korzystają z tego samego limitu,
            // siedlisk i reguły jesiennych odlotów co pływające kaczki.
            if (ducks<=0 || this.list.some(a=>distance2(a,h)<1.5)) return false;
            const seed=random(this.seed,Math.floor(x),Math.floor(z),8254);
            this.list.push(standOnIce(spawn('duck',h,x,z,0,seed)));
            return true;
        }
        const swan=swans>0 && (ducks<=0 || h.seed>.67);
        const slots=(low ? 5 : 10)-this.list.length;
        const count=Math.min(slots,swan ? swans : Math.min(ducks,2+Math.floor(h.seed*2)));
        if (count<=0) return false;
        const before=this.list.length;
        for(let i=0;i<count;i++) {
            const seed=random(this.seed,Math.floor(x),Math.floor(z),8254+i);
            const rank=i-(count-1)*.5;
            const a=swimmer(w,h,swan ? 'swan' : i ? 'hen' : 'duck',rank,seed);
            if(!a || distance2(a,observer)<9**2 || this.list.some(b=>distance2(a,b)<1.5)) continue;
            this.list.push(a);
        }
        return this.list.length>before;
    }

    // Jesienią część dzikich stad rusza na południe. Im bliżej szczytu
    // jesieni, tym krótszy postój. Odlot odwołuje nawet jeden ptak
    // zajęty rodziną, dokarmiany albo nadal obserwujący gracza.
    migrate(a,observer) {
        const autumn=observer.season?.autumn;
        if (!autumn) {
            if (a.migrationTime) a.migrationTime=0;
            return false;
        }
        const h=a.home;
        h.migrant ??= random(this.seed,Math.floor(h.x),Math.floor(h.z),8368)<.6;
        if (!h.migrant) return false;
        a.migrationTime=(a.migrationTime ?? 0)+STEP*autumn*autumn;
        if (a.migrationTime<32+100*a.seed) return false;
        a.migrationTime-=4;
        for (const b of this.list) {
            if (b.home!==h) continue;
            if (b.family || b.meals || b.tamed || b.seeking || b.eating>0 ||
                (b.state!=='swim' && b.state!=='wade') || distance2(b,observer)<11**2) return false;
        }
        let delay=.22;
        for (const b of this.list) {
            if (b.home!==h) continue;
            b.state='alert';
            b.migrationYaw=.58*(h.seed-.5);
            b.liftAt=this.time+delay;
            delay+=.32;
        }
        h.departed=true;
        h.until=this.time+45;
        this.resting.push(h);
        return true;
    }

    shoreStep(a,observer) {
        if (a.state==='alert') {
            a.feed=Math.max(0,a.feed-STEP*6);
            a.look*=.79;
            a.walk*=.83;
            if (this.time>=a.liftAt) startFlight(a,a.startledBy ?? observer,this.world);
            return;
        }
        const heron=a.kind==='heron', swan=a.kind==='swan';
        const range=(heron ? 7.7 : swan ? 4.35 : 5.25)+.68*a.seed;
        const eye=heron ? 1.33 : swan ? .74 : .39;
        let level=sensePlayer(a,observer,STEP,range,eye);
        if ((level || a.calmTime>0) && !observer.visible && !sees(a,observer,this.world,a.y+eye)) {
            level=a.reaction=a.calmTime=0;
            a.seeking=false;
        }
        if (shoreParentStep(a,STEP,this,observer)) return;
        if (a.onIce && level!==FLEE) {
            if (!level && this.migrate(a,observer)) return;
            iceWalk(a,STEP,this.world,level===WATCH ? observer : null);
            return;
        }
        // W ślepym zaułku pomiędzy tamą i brzegiem dwa zwierzęta
        // mogą wzajemnie zablokować sobie drogę. Daj im czas na ominięcie.
        let obstacle=null;
        if (this.time>=a.checkPassage) {
            a.checkPassage=this.time+.13+.04*a.seed;
            for(const b of this.neighbors) {
                if(b.kind==='beaver' && b.waiting>1.8 && distance2(a,b)<1.4**2) {
                    obstacle=b;
                    break;
                }
            }
        }
        if (obstacle && (a.tamed || a.seeking) && level!==FLEE) {
            // Zwolnij przesmyk płynąc, bez płoszenia oswojonej rodziny.
            forageStep(a,STEP,this.world,this.neighbors,this.onSplash);
            return;
        }
        if (!obstacle && level!==FLEE) {
            if (!level && this.migrate(a,observer)) return;
            // Groch zainteresuje tylko krzyżówki, gdy gracz da im
            // chwilę na oswojenie się. Alarm ma zawsze pierwszeństwo.
            const peas=!heron && !swan && observer.peas && observer.still>=1.5 && a.calmTime>=1.5;
            const comfort=a.seeking ? (swan ? 2.05 : 1.65) : peas ? .82*range : 0;
            forageStep(a,STEP,this.world,this.neighbors,this.onSplash,
                level===WATCH || peas ? observer : null,comfort,observer.season);
            return;
        }
        // Stado zauważa alarm w krótkich odstępach, a nie jednocześnie.
        for(const b of this.list) {
            if (b.home!==a.home || inFlight(b) || (b!==a && (b.tamed || b.seeking || b.eating>0 ||
                b.family?.stage==='nest' || b.family?.stage==='care'))) continue;
            b.state='alert';
            b.startledBy=obstacle;
            b.liftAt=this.time+.13+(b===a ? .09 : .21+.27*b.seed);
        }
        a.home.until=this.time+38+18*a.seed;
        this.resting.push(a.home);
    }

    update(dt,observer,low=false,mammals=[]) {
        this.accumulator+=Math.min(.15,dt);
        const range=low ? 26 : 39;
        while(this.accumulator+1e-10>=STEP) {
            this.accumulator=Math.max(0,this.accumulator-STEP);
            this.time+=STEP;
            let n=0;
            // Po odlocie inne stada mogą zająć sąsiedni brzeg, ale ta sama
            // grupa nie pojawi się i nie poleci ponownie w trakcie tej jesieni.
            for(const h of this.resting) {
                if ((h.until>this.time || (h.departed &&
                    (observer.season?.autumn || awayInWinter(h,observer.season,this.seed)))) &&
                    distance2(h,observer)<85**2) this.resting[n++]=h;
            }
            this.resting.length=n;
            if (low && this.list.length>5) {
                this.list.sort((a,b)=>Number(!!b.family)-Number(!!a.family) || distance2(a,observer)-distance2(b,observer));
                this.list.length=5;
            }
            this.neighbors.length=0;
            for(const bird of this.list) this.neighbors.push(bird);
            for(const a of mammals) if(a.y>a.surface-.46) this.neighbors.push(a);
            n=0;
            for(const a of this.list) {
                if (distance2(a,observer)>(low ? 43 : 62)**2) continue;
                snapshot(a);
                a.age+=STEP;
                if (inFlight(a)) {
                    if (!flyStep(a,STEP,this.world,observer,this.onSplash)) continue;
                } else {
                    if (distance2(a.home,observer)>(range+10)**2) continue;
                    if (a.onIce) {
                        // Przy odwilży kaczka odlatuje zanim postawi
                        // kolejny krok na zbyt cienkiej tafli.
                        if (!firmFooting(this.world,a.x,a.home.top,a.z)) startFlight(a,observer,this.world);
                    } else if (a.kind==='heron' ? !ledge(this.world,Math.floor(a.x),Math.floor(a.z),a.home)
                        : !floats(this.world,a.x,a.z,a.home,a.kind==='swan')) continue;
                    if (!inFlight(a)) this.shoreStep(a,observer);
                }
                this.list[n++]=a;
            }
            this.list.length=n;
            for(let k=0;k<(low ? 3 : 6) && this.list.length<(low ? 5 : 10);k++) {
                const [i,j]=nearby[this.cursor++];
                this.inspect(Math.floor(observer.x/4)+i,Math.floor(observer.z/4)+j,observer,range,low);
                if (this.cursor===nearby.length) { this.cursor=0; this.cycle=(this.cycle+1)&15; }
            }
        }
    }
}
