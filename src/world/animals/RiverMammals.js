import { CHUNK_SIZE as S, CHUNK_HEIGHT, WATER_SURFACE } from '../../config.js';
import { isSolidId, WATER_SOURCE_ID as WATER } from '../../blocks/BlockRegistry.js';
import { random } from '../terrain/RiverVegetation.js';
import { seedToNumber } from '../Noise.js';
import { SWIM_TICK as STEP, remember } from './MarinePopulation.js';
import { validSite, validLocation, planSite, startBuilder, beaverStep } from './Beavers.js';
import { otterStep, validOtter } from './Otters.js';
import { shoreParentStep } from './ShoreFamily.js';

const directions=[[1,0],[0,1],[-1,0],[0,-1]];
const nearby=[];
for(let i=-9;i<=9;i++) for(let j=-9;j<=9;j++) if(i*i+j*j<=81) nearby.push([i,j]);
nearby.sort(([x,z],[a,b])=>x*x+z*z-a*a-b*b);
const horizontal=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const distance=(a,b)=>horizontal(a,b)+(a.y-b.y)**2;

function snapshot(a) {
    remember(a);
    a.lastActivity=a.activity; a.lastTurn=a.turn; a.lastDive=a.dive;
    a.lastPlay=a.play; a.lastCarry=a.carry; a.lastWork=a.work;
}

function animal(kind,home,x,z,rank,seed) {
    return {kind,home,x,y:home.y,z,rank,seed,age:0,surface:home.y,scale:.94+.11*seed,
        yaw:Math.atan2(home.dx,home.dz),pitch:0,roll:0,phase:seed*Math.PI*2,
        state:'swim',speed:0,swim:1,activity:.5,turn:0,dive:0,play:0,carry:0,work:0};
}

export class RiverMammals {
    constructor(world,worldInfo={}) {
        this.world=world;
        this.info=worldInfo;
        this.sites=Array.isArray(worldInfo.beaverSites) ? worldInfo.beaverSites.filter(validSite) : [];
        this.seed=seedToNumber(world.seed);
        this.list=[];
        this.neighbors=[];
        this.onSplash=this.busy=null;
        this.canBuild=true;
        this.cursor=this.cycle=this.time=this.accumulator=this.nextCheck=0;
    }

    occupied(p,observer) {
        const near=a=>Math.abs(p.y-a.y)<2.6 && (p.x+.5-a.x)**2+(p.z+.5-a.z)**2<1.6**2;
        return near(observer) || this.list.some(a=>a.kind==='otter' && near(a)) ||
            this.kin?.some(a=>a.visible!==false && Math.floor(a.x)===p.x && Math.floor(a.z)===p.z) || this.busy?.(p);
    }

    deliver(a,p) {
        if(!this.canBuild) return false;
        const s=a.site;
        const now=planSite(this.world,s)?.[s.done];
        if(!now || now.x!==p.x || now.y!==p.y || now.z!==p.z || now.type!==p.type) return false;
        if(!this.world.setBlock(p.x,p.y,p.z,p.type)) return false;
        // setBlock oznaczył chunk do zapisu. Ten sam zapis świata zawiera
        // nowy stan kolonii, bez zmieniania tablic z trwającego zapisu.
        const next={...s,done:s.done+1};
        this.sites=s.done ? this.sites.map(item=>item===s ? next : item) : [...this.sites,next];
        this.info.beaverSites=this.sites;
        a.site=next;
        return true;
    }

    home(x,z,top,dx,dz) {
        return {x:x+.5,z:z+.5,top,dx,dz,y:top+WATER_SURFACE,seed:random(this.seed,x,z,2103)};
    }

    settle(s,h) {
        const steps=planSite(this.world,s);
        if(!steps) return false;
        const a=animal('beaver',h,h.x,h.z,0,h.seed);
        startBuilder(a,s,steps);
        snapshot(a);
        this.list.push(a);
        return true;
    }

    restore(record,low=false,observer) {
        const {kind,home,site,rank,seed}=record ?? {};
        if (!home || (kind!=='otter' && kind!=='beaver')) return null;
        const {x,z,top,dx,dz}=home;
        const wx=x-.5, wz=z-.5;
        if (![wx,wz,dx,dz,top].every(Number.isSafeInteger) || Math.abs(dx)+Math.abs(dz)!==1 ||
            top<0 || top>=CHUNK_HEIGHT) return null;
        const h=this.home(wx,wz,top,dx,dz);
        const same=b=>b.home.x===x && b.home.z===z && b.home.top===top &&
            b.home.dx===dx && b.home.dz===dz && b.kind===kind;
        const existing=this.list.find(b=>same(b) && b.rank===rank);
        if (existing) return existing.seed===seed ? existing : null;
        const priority=observer && (record.meals>0 || record.returningFamily) && distance(h,observer)<=13**2;
        const distant=b=>priority && !b.meals && !b.tamed && !b.family && !(b.eating>0) &&
            b.state!=='flee' && distance(b,observer)>19**2;
        if (kind==='beaver') {
            if (rank!==0 || seed!==h.seed) return null;
            const builder=this.list.find(b=>b.kind==='beaver');
            if (builder && !distant(builder)) return null;
            // Stan prac w świecie jest nowszy niż wspomnienie karmienia.
            let s=this.sites.find(p=>p.x===wx && p.z===wz && p.top===top && p.dx===dx && p.dz===dz);
            if (!s) {
                if (!site || site.done!==0 || site.x!==wx || site.z!==wz || site.top!==top ||
                    site.dx!==dx || site.dz!==dz || !validLocation(site) ||
                    this.sites.some(p=>horizontal(p,h)<48**2)) return null;
                s={x:wx,z:wz,top,dx,dz,side:site.side,done:0};
            }
            // Dopiero po sprawdzeniu całego planu zwolnij miejsce. Poprzednia
            // kolonia zachowuje wszystkie dostawy w tym samym zapisie świata.
            if (!this.settle(s,h)) return null;
            if (builder) this.list.splice(this.list.indexOf(builder),1);
            return this.list.at(-1);
        }
        if ((rank!==0 && rank!==1) || seed!==random(this.seed,wx,wz,2104+rank) ||
            this.list.some(b=>b.kind==='otter' && horizontal(h,b.home)<11**2)) return null;
        const otters=this.list.filter(b=>b.kind==='otter'), cap=low ? 2 : 4;
        if (otters.length>cap) return null;
        let replace;
        if (otters.length+2>cap) {
            // Wydry wracają parami. Jedna znajoma lub bliska wydra chroni
            // również swojego towarzysza przed ustąpieniem miejsca.
            for (const b of otters) {
                if (!distant(b)) continue;
                const pair=otters.filter(c=>c.home===b.home);
                if (pair.length===2 && pair.every(distant)) { replace=pair; break; }
            }
            if (!replace) return null;
        }
        const biome=this.world.biomeAt(wx,wz);
        if ((biome!=='river' && biome!=='lake') ||
            !isSolidId(this.world.getBlockId(wx-dx,top,wz-dz)) ||
            this.world.getBlockId(wx,top,wz)!==WATER) return null;
        if (!this.otters(h)) return null;
        if (replace) for (const b of replace) this.list.splice(this.list.indexOf(b),1);
        return this.list.at(rank-2);
    }

    resume(observer,range) {
        // Nie przeszukuj wszystkich odwiedzonych brzegów co klatkę.
        this.nextCheck=this.time+1;
        for(const s of this.sites) {
            if(horizontal(s,observer)>range**2 || Math.abs(s.top-observer.y)>range) continue;
            const h=this.home(s.x,s.z,s.top,s.dx,s.dz);
            if(this.settle(s,h)) return true;
        }
        return false;
    }

    otters(h) {
        const {x,z,dx,dz,y}=h, w=this.world;
        // Dwa sąsiednie tory do zabawy i co najmniej jedna głębsza
        // kolumna w zasięgu krótkiego wypłynięcia.
        let deep=false;
        for(let i=1;i<=5;i++) {
            if(!validOtter(w,x+dx*i,y,z+dz*i,y)) return false;
            if(validOtter(w,x+dx*i,y-1.1,z+dz*i,y)) deep=true;
        }
        if(!deep) return false;
        const pair=[];
        for(let rank=0;rank<2;rank++) {
            const side=rank ? .87 : -.87;
            const px=x+dx*(1.55+rank)+dz*side, pz=z+dz*(1.55+rank)-dx*side;
            if(!validOtter(w,px,y,pz,y)) return false;
            const a=animal('otter',h,px,pz,rank,random(this.seed,Math.floor(x),Math.floor(z),2104+rank));
            snapshot(a);
            pair.push(a);
        }
        this.list.push(...pair);
        return true;
    }

    inspect(x,z,observer,range,builder,otters) {
        const w=this.world,cx=Math.floor(x/S),cz=Math.floor(z/S);
        const top=(w.getChunk(cx,cz)?.waterBounds?.[S*S+(z-cz*S)*S+(x-cx*S)] ?? 0)-1;
        if(top<0 || Math.abs(observer.y-top)>range || w.getBlockId(x,top,z)!==WATER) return;
        const biome=w.biomeAt(x,z);
        if(biome!=='river' && biome!=='lake') return;
        for(const [dx,dz] of directions) {
            let bx=x,bz=z;
            for(let d=0;d<4 && w.getBlockId(bx,top,bz)===WATER;d++) { bx-=dx; bz-=dz; }
            if(!isSolidId(w.getBlockId(bx,top,bz))) continue;
            const wx=bx+dx,wz=bz+dz;
            const h=this.home(wx,wz,top,dx,dz),dist=distance(h,observer);
            if(dist<8**2 || dist>range**2) continue;
            const bank=w.biomeAt(wx,wz);
            if(bank!=='lake' && bank!=='river') continue;
            if(builder && !this.sites.some(s=>horizontal(s,h)<48**2)) {
                const sign=h.seed<.5 ? 1 : -1;
                for(const side of [sign,-sign]) {
                    if(this.settle({x:wx,z:wz,top,dx,dz,side,done:0},h)) return;
                }
            }
            if(otters && !this.list.some(a=>horizontal(h,a.home)<11**2) && this.otters(h)) return;
        }
    }

    update(dt,observer,low=false,canBuild=true,birds=[]) {
        this.canBuild=canBuild;
        this.accumulator+=Math.min(.15,dt);
        const range=low ? 26 : 36;
        while(this.accumulator+1e-10>=STEP) {
            this.accumulator=Math.max(0,this.accumulator-STEP);
            this.time+=STEP;
            let n=0,beaver=false,count=0;
            this.neighbors.length=0;
            for(const a of this.list) this.neighbors.push(a);
            for(const bird of birds) if(bird.y<bird.surface+1) this.neighbors.push(bird);
            for(const a of this.list) {
                if(distance(a.home,observer)>(range+11)**2) continue;
                snapshot(a);
                a.age+=STEP;
                if(a.kind==='beaver') {
                    if(!beaverStep(a,STEP,this,observer)) continue;
                    beaver=true;
                } else {
                    if((low && count>=2) || (!shoreParentStep(a,STEP,this,observer) &&
                        !otterStep(a,STEP,this.world,observer,this.neighbors,this.onSplash))) continue;
                    count++;
                }
                this.list[n++]=a;
            }
            this.list.length=n;
            if(!beaver && this.time>=this.nextCheck) beaver=this.resume(observer,range);
            for(let k=0;k<(low ? 3 : 6);k++) {
                const search=count<=(low ? 0 : 2);
                if(beaver && !search) break;
                const [i,j]=nearby[this.cursor++];
                const x=(Math.floor(observer.x/4)+i)*4+(this.cycle&3);
                const z=(Math.floor(observer.z/4)+j)*4+((this.cycle*3+(this.cycle>>2))&3);
                if(this.cursor===nearby.length) { this.cursor=0; this.cycle=(this.cycle+1)&15; }
                this.inspect(x,z,observer,range,!beaver,search);
                if(this.list.length!==n) break;
            }
        }
    }
}
