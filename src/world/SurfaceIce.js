import { CHUNK_SIZE as S, WATER_SURFACE } from '../config.js';
import { isFallingWaterId, isSolidId, isWaterSourceId, getWaterLevel } from '../blocks/BlockRegistry.js';
import { BIOME_INDEX } from './terrain/Biomes.js';

export const ICE_SOLID = 0.55;
export const ICE_SIZE = 512;
export const ICE_HEIGHT = WATER_SURFACE + 0.04;

export function hasSolidIce(world, x, y, z) {
    return world?.ice?.cover(x, y, z) >= ICE_SOLID;
}

const N = S * S, W = S * 3, MASK = ICE_SIZE - 1;
const STEP = 4, REGION = ICE_SIZE / STEP;
const offset = (x,z) => ((z & MASK) * ICE_SIZE + (x & MASK)) * 4;
const wet = biome => biome === BIOME_INDEX.river || biome === BIOME_INDEX.lake;
const clamp = t => Math.max(0,Math.min(1,t));
const smooth = t => t*t*(3-2*t);

// Kryształki powstają najpierw na spokojnych płyciznach. Nurt przy
// brzegu jest wolniejszy niż w osi tego samego odcinka rzeki.
export function freezeThreshold(distance, depth, speed, variation = 0) {
    const bank = Math.min(S, Math.max(0, distance - 1));
    const current = speed * (.48 + .52 * Math.min(1, bank / 5));
    return .18 + .315*bank + .075*Math.min(12,depth) +
        current*(.26 + 1.12*current) + variation;
}

function grain(x,z) {
    let a = Math.imul(x, 73856093) ^ Math.imul(z, 19349663);
    a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
    return ((a ^ (a >>> 15)) & 65535) / 65535;
}

function isShore(c,k) {
    const biome = c.biomes[k];
    if (biome === BIOME_INDEX.sea) return false;
    if (!wet(biome)) return true;
    const h = c.waterBounds?.[N+k];
    return !h || isSolidId(c.blocks[(h-1)*N+k]);
}

// Odległość do brzegu w ramce 3×3 chunków. Brak danych o sąsiedzie
// nie tworzy brzegu na granicy wczytanego świata.
function shores(world, chunk, dist) {
    dist.fill(S+1);
    for (let j=0;j<3;j++) for (let i=0;i<3;i++) {
        const c = world.getChunk(chunk.cx+i-1,chunk.cz+j-1);
        if (!c?.biomes) continue;
        const start = j*S*W+i*S;
        for (let k=0;k<N;k++) {
            if (isShore(c,k)) dist[start + Math.floor(k/S)*W + k%S] = 0;
        }
    }
    propagate(dist,W);
}

// Dwie propagacje po bokach i przekątnych, także w ciasnym zakolu.
function propagate(dist,W) {
    const diagonal = Math.SQRT2;
    for (let i=W+1;i<W*W;i++) {
        if (dist[i] && i%W && (i+1)%W) dist[i] = Math.min(dist[i],dist[i-1]+1,
            dist[i-W]+1,dist[i-W-1]+diagonal,dist[i-W+1]+diagonal);
    }
    for (let i=W*(W-1)-2;i>=0;i--) {
        if (dist[i] && i%W && (i+1)%W) dist[i] = Math.min(dist[i],dist[i+1]+1,
            dist[i+W]+1,dist[i+W+1]+diagonal,dist[i+W-1]+diagonal);
    }
}

// Dalej niż jeden chunk od lądu korzystamy ze wspólnej mapy brzegów
// co cztery bloki. Dzięki temu środek rozległego jeziora nie zamarza
// jednocześnie w całości. Próbkujemy tylko już wczytany teren.
function wideShores(world,dist,x0,z0) {
    dist.fill(80 / STEP);
    for (let z=0;z<ICE_SIZE;z+=S) for (let x=0;x<ICE_SIZE;x+=S) {
        const c=world.getChunk((x0+x)/S,(z0+z)/S);
        if (!c?.biomes) continue;
        const start=(z*REGION+x)/STEP;
        for (let j=0;j<S;j+=STEP) for (let i=0;i<S;i+=STEP) {
            if (isShore(c,(j+STEP/2)*S+i+STEP/2)) dist[start+(j*REGION+i)/STEP]=0;
        }
    }
    propagate(dist,REGION);
}

function lakeDelay(dist,x,z) {
    const u=Math.max(0,Math.min(REGION-1.001,x/STEP-.5));
    const v=Math.max(0,Math.min(REGION-1.001,z/STEP-.5));
    const i=Math.floor(u), j=Math.floor(v), k=j*REGION+i;
    const north=dist[k]+(dist[k+1]-dist[k])*(u-i);
    const south=dist[k+REGION]+(dist[k+REGION+1]-dist[k+REGION])*(u-i);
    return .048*Math.max(0,STEP*(north+(south-north)*(v-j))-S-1);
}

// Woda na progu wodospadu i u jego podstawy pozostaje otwarta.
function turbulent(world,x,y,z) {
    for (let i=0;i<4;i++) {
        const nx=x+(i===0?1:i===1?-1:0), nz=z+(i===2?1:i===3?-1:0);
        const c=world.getChunk(Math.floor(nx/S),Math.floor(nz/S));
        if (!c) continue;
        const k=y*N+(nz-c.cz*S)*S+nx-c.cx*S;
        const id=c.blocks[k];
        if (isFallingWaterId(id) || isFallingWaterId(c.blocks[k+N]) ||
            (getWaterLevel(id)<0 && !isSolidId(id) && getWaterLevel(c.blocks[k-N])>=0)) return true;
    }
    return false;
}

// Statyczne cechy tylko w kolumnach wody słodkiej. Przeliczane po
// wczytaniu lub edycji brzegu, niezależnie od kolejnych zmian temperatury.
function bed(world,chunk,dist) {
    const bounds=chunk.waterBounds;
    if (!bounds || !chunk.biomes || (!chunk.biomes.includes(BIOME_INDEX.lake) &&
        !chunk.biomes.includes(BIOME_INDEX.river))) return null;
    const cells = [];
    let highest = 0;
    for (let k=0;k<N;k++) {
        const y=bounds[N+k]-1;
        if (y<0 || !wet(chunk.biomes[k])) continue;
        const index=y*N+k;
        if (!isWaterSourceId(chunk.blocks[index]) || isSolidId(chunk.blocks[index+N]) ||
            getWaterLevel(chunk.blocks[index+N])>=0) continue;
        // Dachy, jaskinie i wysoko położone baseny gracza w kolumnie rzeki.
        if (chunk.skySources && chunk.skySources[index+N]===0) continue;
        const top=chunk.flowBounds?.[N+k];
        if (top && y+1!==top) continue;
        const lx=k%S, lz=Math.floor(k/S), x=chunk.cx*S+lx, z=chunk.cz*S+lz;
        if (turbulent(world,x,y,z)) continue;
        if (!cells.length) shores(world,chunk,dist);
        const distance=dist[(S+lz)*W+S+lx];
        const speed=chunk.flow ? Math.hypot(chunk.flow[k*2],chunk.flow[k*2+1])/32 : 0;
        const variation=.24*grain(x,z)+.36*grain(x>>2,z>>2)-.18;
        const threshold=freezeThreshold(distance,y+2-bounds[k],speed,variation);
        highest = Math.max(highest, y);
        cells.push({x,z,y,lx:(lx+.5)/S,lz:(lz+.5)/S,threshold,span:2.1+.36*speed,
            offshore:distance>=S+1 && chunk.biomes[k]===BIOME_INDEX.lake});
    }
    return cells.length ? { cells, highest, frozen:false } : null;
}

// Pokrywa jest warstwą powierzchni. Źródła, nurt, organizmy wodne
// i zapisane bloki pozostają nienaruszone, także po roztopach.
export class SurfaceIce {
    constructor(world) {
        this.world=world;
        this.pixels=new Uint8Array(ICE_SIZE*ICE_SIZE*4);
        this.dist=new Float32Array(W*W);
        this.region=new Float32Array(REGION*REGION);
        this.dirty=true;
        this.chunks=new Map();
        this.pending=new Set();
        this.centerX=this.centerZ=this.count=this.version=this.elapsed=0;
        this.days=-Infinity;
    }

    cover(x,y,z) {
        if (!this.count || Math.abs(x+.5-this.centerX)>=ICE_SIZE/2 ||
            Math.abs(z+.5-this.centerZ)>=ICE_SIZE/2) return 0;
        const k=offset(x,z), p=this.pixels;
        return p[k] && p[k+1]+256*p[k+2]===y ? p[k]/255 : 0;
    }

    write(x,y,z,byte) {
        const k=offset(x,z), p=this.pixels;
        if (p[k]===byte && (!byte || p[k+1]+256*p[k+2]===y)) return;
        this.count+=(byte>0)-(p[k]>0);
        p[k]=byte;
        p[k+1]=y;
        p[k+2]=y>>8;
        this.version++;
    }

    invalidate(cx,cz) {
        this.dirty=true;
        for (let z=cz-1;z<=cz+1;z++) for (let x=cx-1;x<=cx+1;x++) {
            const c=this.world.getChunk(x,z);
            if (c?.waterBounds && c.biomes) this.pending.add(c);
        }
    }

    blockChanged(x,y,z,id,old) {
        if (isWaterSourceId(id)===isWaterSourceId(old) &&
            isFallingWaterId(id)===isFallingWaterId(old) && isSolidId(id)===isSolidId(old)) return;
        const cx=Math.floor(x/S), cz=Math.floor(z/S);
        if (this.cover(x,y,z) || this.cover(x,y-1,z)) this.write(x,y,z,0);
        this.invalidate(cx,cz);
    }

    clearBed(bed) {
        if (!bed?.frozen) return;
        for (const c of bed.cells) this.write(c.x,c.y,c.z,0);
        bed.frozen=false;
    }

    unload(chunk) {
        this.dirty=true;
        this.pending.delete(chunk);
        this.clearBed(this.chunks.get(chunk));
        this.chunks.delete(chunk);
    }

    paint(chunk,bed,weather,radius) {
        const x=chunk.cx*S,z=chunk.cz*S,map=weather.map;
        // Nie wpisuj odległych chunków (np. po teleportacji) do tych
        // samych miejsc tekstury co okolica gracza.
        if (Math.abs(x + S/2 - this.centerX) >= ICE_SIZE/2 ||
            Math.abs(z + S/2 - this.centerZ) >= ICE_SIZE/2) return;
        // Temperatura wody opóźnia się względem powietrza. Każdy punkt
        // korzysta z historii pogody, także po śnie i ponownym wczytaniu.
        const nw=map.thermalAt(x,z), ne=map.thermalAt(x+S,z);
        const sw=map.thermalAt(x,z+S), se=map.thermalAt(x+S,z+S);
        if (Math.min(nw,ne,sw,se)>=weather.lapse*Math.max(0,bed.highest-weather.seaLevel)) {
            this.clearBed(bed);
            return;
        }
        bed.frozen=false;
        for (const c of bed.cells) {
            const north=nw+(ne-nw)*c.lx, south=sw+(se-sw)*c.lx;
            const cold=weather.lapse*Math.max(0,c.y-weather.seaLevel)-(north+(south-north)*c.lz);
            let cover=0;
            if (cold>c.threshold) {
                let delay=0;
                if (c.offshore) {
                    if (this.dirty) {
                        this.x0=this.centerX-S/2-ICE_SIZE/2;
                        this.z0=this.centerZ-S/2-ICE_SIZE/2;
                        wideShores(this.world,this.region,this.x0,this.z0);
                        this.dirty=false;
                    }
                    delay=lakeDelay(this.region,c.x-this.x0,c.z-this.z0);
                }
                const dx=c.x+.5-this.x, dz=c.z+.5-this.z;
                const fade=clamp((radius-Math.sqrt(dx*dx+dz*dz))/20);
                cover=smooth(clamp((cold-c.threshold-delay)/c.span))*smooth(fade);
            }
            const byte = Math.round(cover*255);
            if (byte>0) bed.frozen=true;
            this.write(c.x,c.y,c.z,byte);
        }
    }

    update(days,dt,weather,x,z,radius) {
        this.elapsed+=dt;
        const cx=Math.floor(x/S), cz=Math.floor(z/S);
        const moved=this.centerX!==(cx+.5)*S || this.centerZ!==(cz+.5)*S;
        const refresh=moved || Math.abs(days-this.days)>.001 || this.elapsed>=.4 || radius!==this.radius;
        if (refresh) {
            if (moved) this.dirty=true;
            this.elapsed=0;
            this.days=days;
            this.x=x;
            this.z=z;
            this.centerX=(cx+.5)*S;
            this.centerZ=(cz+.5)*S;
            this.radius=radius;
            // Zwolnij dawne pola przed wpisaniem nowych po zmianie okna.
            if (moved) for (const [chunk,bed] of this.chunks) {
                if (Math.abs(chunk.cx-cx)*S >= ICE_SIZE/2 || Math.abs(chunk.cz-cz)*S >= ICE_SIZE/2)
                    this.clearBed(bed);
            }
            for (const [chunk,bed] of this.chunks) {
                if (bed && !this.pending.has(chunk)) this.paint(chunk,bed,weather,radius);
            }
        }
        // Ograniczony budżet przy doczytywaniu, najbliższa okolica od razu.
        if (!this.pending.size) return;
        let budget=3;
        for (const chunk of this.pending) {
            if (budget<=0 && Math.max(Math.abs(chunk.cx-cx),Math.abs(chunk.cz-cz))>1) continue;
            this.pending.delete(chunk);
            this.clearBed(this.chunks.get(chunk));
            const entry=bed(this.world,chunk,this.dist);
            this.chunks.set(chunk,entry);
            if (entry) {
                this.paint(chunk,entry,weather,radius);
                budget--;
            }
        }
    }
}
