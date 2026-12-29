import { CHUNK_SIZE as S, WATER_SURFACE } from '../../config.js';
import { isSolidId, isWaterSourceId } from '../../blocks/BlockRegistry.js';
import { seedToNumber } from '../Noise.js';
import { random } from '../terrain/RiverVegetation.js';
import { fitsWater, remember, SWIM_TICK } from './MarinePopulation.js';
import { Frogs } from './Frogs.js';
import { riverStep } from './RiverSwimming.js';

// Długość, prędkość względem wody, najmniejsza i największa grupa.
export const FRESH_SPECIES = {
    perch:    [0.75, 1.05, 3, 6],
    trout:    [1.00, 1.55, 2, 4],
    roach:    [0.53, 1.22, 5, 9],
    pike:     [1.28, 0.85, 1, 1],
    crayfish: [0.55, 0.28, 1, 1]
};
const TAU = Math.PI * 2;
const distance2 = (a,b) => (a.x-b.x)**2 + (a.y-b.y)**2 + (a.z-b.z)**2;
const fresh = biome => biome === 'river' || biome === 'lake';

// Zaczynamy od okolicy gracza. Kolejne kroki sprawdzają po kilka punktów,
// nawet po teleportacji i przy długim brzegu. Bez wywoływania generatora.
const sites = [];
for (let i=-7; i<=7; ++i) for (let j=-7; j<=7; ++j) {
    if (i*i+j*j <= 49) sites.push([i,j]);
}
sites.sort(([i,j],[k,l]) => i*i+j*j-k*k-l*l);

export class FreshwaterPopulation {
    constructor(world) {
        this.world = world;
        this.seed = seedToNumber(world.seed);
        this.frogs = new Frogs(world);
        this.list = [];
        this.groups = new Map();
        this.time = this.accumulator = this.cursor = 0;
        this.canSwim = (a,x,y,z) => fitsWater(world,a,x,y,z) && fresh(world.biomeAt(x,z));
    }

    inspect(i, j, observer, range, low) {
        const w = this.world, seed = this.seed;
        const x = 4*i + Math.floor(4*random(seed,i,j,7101));
        const z = 4*j + Math.floor(4*random(seed,i,j,7102));
        if ((x-observer.x)**2 + (z-observer.z)**2 > range*range || !fresh(w.biomeAt(x,z))) return;
        const cx = Math.floor(x/S), cz = Math.floor(z/S);
        const bounds = w.getChunk(cx,cz)?.waterBounds;
        const col = (z-cz*S)*S + x-cx*S;
        if (!bounds?.[col]) return;
        // Granice są zachowawcze po wykopaniu bloku. Sprawdzamy bieżącą
        // taflę oraz ciągłość wody, bez schodzenia do podziemnych zbiorników.
        const top = bounds[S*S+col]-1;
        if (observer.y > top+range || !isWaterSourceId(w.getBlockId(x,top,z))) return;
        this.frogs.offer(x,top,z);
        const roll = random(seed,i,j,7103);
        if (roll > 0.46) return;
        const key = i+','+j;
        if (this.groups.has(key)) return;
        let bed = top;
        while (bed > 0 && top-bed < 32 && isWaterSourceId(w.getBlockId(x,bed-1,z))) --bed;
        const surface = top+WATER_SURFACE;
        const depth = surface-bed;
        const r = random(seed,i,j,7104);
        const flow = w.getWaterFlow(x,top,z);
        const rapid = flow && flow[0]*flow[0]+flow[1]*flow[1] > 0.09;
        let kind;
        if (roll < 0.14 || depth < 1.6) {
            if (depth > 13 || !isSolidId(w.getBlockId(x,bed-1,z))) return;
            kind = 'crayfish';
        } else if (r < (rapid ? 0.48 : 0.08)) kind = 'trout';
        else if (r < (rapid ? 0.67 : 0.43)) kind = 'perch';
        else if (r < 0.89 || depth < 2.3) kind = 'roach';
        else kind = 'pike';
        const bottom = kind === 'crayfish';
        const immersion = (kind === 'roach' ? 0.6 : 1.2) + random(seed,i,j,7105)*Math.min(3,depth*0.6);
        const y = bottom ? bed : Math.max(bed+0.82,surface-immersion);
        const group = {x:x+0.5,y,z:z+0.5,bed,surface,key,kind,bottom,count:0};
        const d = distance2(group,observer);
        if (d > range*range) return;

        // Osobne limity ławic i raków. W czasie wędrówki odległe grupy
        // ustępują bliższym z zapasem, aby nie migotać na granicy zasięgu.
        let free = bottom ? (low ? 4 : 9) : (low ? 22 : 52);
        let far = null, max = (Math.sqrt(d)+6)**2;
        for (const other of this.groups.values()) {
            if (other.bottom !== bottom) continue;
            free -= other.count;
            const dist = distance2(other,observer);
            if (dist > max) { far = other; max = dist; }
        }
        const min = FRESH_SPECIES[kind][2];
        if (free < min && (!far || free+far.count < min)) return;
        this.populate(group,free < min ? free+far.count : free,random(seed,i,j,7106)*4294967296);
        if (group.count && free < min) this.groups.delete(far.key);
    }

    populate(group, budget, seed) {
        const {kind,bottom} = group;
        const [size,speed,min,max] = FRESH_SPECIES[kind];
        const roll = (i,salt) => random(seed,i,0,salt);
        const total = min+Math.floor(roll(0,1)*(max-min+1));
        const n = Math.min(budget,total);
        const yaw = roll(0,2)*TAU, spread = size*Math.sqrt(total);
        const start = this.list.length;
        for (let i=0; i<n*3 && group.count<n; ++i) {
            const scale = 0.84+roll(i,3)*0.32, length = size*scale;
            const cruise = speed*(0.93+roll(i,4)*0.14);
            const offset = bottom || !i ? 0 : spread;
            const x = group.x + offset*(2*roll(i,5)-1);
            const y = group.y + (offset ? (roll(i,6)-0.5)*0.78 : 0);
            const z = group.z + offset*(2*roll(i,7)-1);
            const a = {kind,group,x,y,z,scale,length,cruise,speed:cruise,
                yaw:yaw+(roll(i,8)-0.5)*0.7,pitch:0,roll:0,turn:0,
                phase:roll(i,9)*TAU,seed:roll(i,10),activity:0.5,age:0,
                radius:length*0.53,up:length*0.43,down:bottom ? 0 : length*0.43};
            if (!this.canSwim(a,x,y,z) || this.list.some(b => distance2(a,b)<((length+b.length)*0.49)**2)) continue;
            a.member = group.count;
            remember(a);
            this.list.push(a);
            group.count++;
        }
        if (group.count < min) {
            this.list.length = start;
            group.count = 0;
        } else this.groups.set(group.key,group);
    }

    update(dt, observer, low = false) {
        const range = low ? 18 : 27;
        this.accumulator += Math.min(0.15,dt);
        while (this.accumulator+1e-10 >= SWIM_TICK) {
            this.accumulator = Math.max(0,this.accumulator-SWIM_TICK);
            this.time += SWIM_TICK;
            const cx = Math.floor(observer.x/4), cz = Math.floor(observer.z/4);
            for (let k=0; k<(low ? 2 : 4); ++k) {
                const [i,j] = sites[this.cursor];
                this.cursor = (this.cursor+1)%sites.length;
                this.inspect(cx+i,cz+j,observer,range,low);
            }
            this.frogs.update(SWIM_TICK,observer,low);
            let n = 0, fish = 0, cray = 0;
            for (const a of this.list) {
                const g = a.group;
                if (this.groups.get(g.key) !== g) continue;
                if (distance2(g,observer) > (range+6)**2 || !this.canSwim(a,a.x,a.y,a.z) ||
                    (g.bottom && !isSolidId(this.world.getBlockId(Math.floor(a.x),a.y-1,Math.floor(a.z)))) ||
                    (low && (g.bottom ? cray >= 4 : fish >= 22))) {
                    if (--g.count === 0) this.groups.delete(g.key);
                    continue;
                }
                if (g.bottom) ++cray; else ++fish;
                remember(a);
                a.age += SWIM_TICK;
                this.list[n++] = a;
            }
            this.list.length = n;
            if (n) riverStep(this.list,SWIM_TICK,this.time,observer,this.canSwim,this.world);
        }
    }
}
