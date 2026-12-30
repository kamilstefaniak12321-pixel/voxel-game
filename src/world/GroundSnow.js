import { CHUNK_SIZE as S, WORLD_BORDER } from '../config.js';
import { isLiquidId, isSolidId, isPassableId, isLeavesId, isOpaqueId } from '../blocks/BlockRegistry.js';
import { ICE_HEIGHT, ICE_SOLID } from './SurfaceIce.js';
import { snowPrint, SNOW_PRINT_RESOLUTION } from './SnowPrints.js';
import { snowShare } from '../weather/WeatherField.js';

export const MAX_SNOW = .52;
export const MAX_PRINTS = 256;
const N = S * S;
const key = (x,z) => x * 65536 + z;
const sat = x => Math.max(0, Math.min(1, x));
const smooth = x => x * x * (3 - 2 * x);

function grain(x,z) {
    let a = Math.imul(x, 73856093) ^ Math.imul(z, 19349663);
    a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
    return ((a ^ (a >>> 15)) & 65535) / 65535;
}

// Większe zaspy mają kilka bloków szerokości. Granice płatów są stałe
// w świecie, także przy powrocie z innego obszaru i po wczytaniu gry.
function drift(x,z) {
    const u = x / 5, v = z / 5, i = Math.floor(u), j = Math.floor(v);
    const a = smooth(u-i), b = smooth(v-j);
    const north = grain(i,j)*(1-a) + grain(i+1,j)*a;
    const south = grain(i,j+1)*(1-a) + grain(i+1,j+1)*a;
    return .86*(north*(1-b) + south*b) + .14*grain(x,z);
}

// Pierwsze płatki tylko bielą podłoże. Później rosną oddzielne płaty,
// aż w końcu łączą się w warstwę o nierównej, stopniowanej grubości.
export function snowDepth(cover, exposure, bank, ice = 1) {
    const start = .46 - .28*bank;
    const amount = sat((cover*exposure - start)/(1-start));
    if (amount <= 0) return 0;
    const depth = (.32 + .20*bank) * amount * (.47 + .53*amount) * ice;
    return Math.min(MAX_SNOW, Math.round(depth*64)/64);
}

// Śnieg leży na zewnętrznej powierzchni. Liście mają osobną pokrywę,
// a trawa i kwiaty wystają z puchu. Nigdy nie zasypujemy wnętrza ani
// nie wypełniamy pełnym sześcianem płotów, schodów i drobnych modeli.
function ground(chunk,k,x,z) {
    for (let y=chunk.maxY-1;y>=0;y--) {
        const index=y*N+k, id=chunk.blocks[index];
        const water=isLiquidId(id);
        if (!water && (!isSolidId(id) || isPassableId(id) || isLeavesId(id))) continue;
        if (!water && !isOpaqueId(id)) return null;
        return { x, z, y:y+(water ? ICE_HEIGHT : 1), water, index:index+N, chunk,
            bank:drift(x,z), depth:0, sky:0 };
    }
    return null;
}

function valid(x,y,z,dx,dz,kind,side,scale) {
    return Math.abs(x) <= WORLD_BORDER && Math.abs(z) <= WORLD_BORDER &&
        [x,y,z,dx,dz,scale].every(Number.isFinite) && (side===1 || side===-1) &&
        scale>=.2 && scale<=1.6 && Math.hypot(dx,dz)>.01 && snowPrint(kind,side);
}

export class GroundSnow {
    constructor(world,weather,saved) {
        this.world=world;
        this.weather=weather;
        this.columns=new WeakMap();
        this.marks=[];
        this.tiles=new Map();
        this.version=0;
        this.serial=0;
        this.days=null;
        if (Array.isArray(saved)) for (const row of saved.slice(-MAX_PRINTS)) {
            if (!Array.isArray(row) || row.length!==9) continue;
            const [x,y,z,dx,dz,kind,side,scale,pressure]=row;
            if (Number.isFinite(pressure) && pressure>0 && pressure<=1 &&
                valid(x,y,z,dx,dz,kind,side,scale)) this.insert(x,y,z,dx,dz,kind,side,scale,pressure);
        }
    }

    // Jeden odczyt kolumny na czas życia chunka lub do edycji bloku.
    // Samą wysokość pokrywy liczymy z aktualnej mapy pogody.
    surface(x,z) {
        const w=this.weather;
        if (w.snowSurfaces===false || (w.coverOverride ?? w.map.maxFresh) < .17) return null;
        const cx=Math.floor(x/S), cz=Math.floor(z/S);
        const c=this.world.getChunk(cx,cz);
        if (!c) return null;
        const k=(z-cz*S)*S+x-cx*S;
        let entries=this.columns.get(c);
        if (!entries) this.columns.set(c,entries=new Array(N));
        if (entries[k]===undefined) entries[k]=ground(c,k,x,z);
        const tile=entries[k];
        if (!tile) return null;
        const sky=c.skySources?.[tile.index] ?? 15;
        if (sky<=7) return null;
        let glaze=1;
        if (tile.water) {
            const ice=this.world.ice?.cover(x,Math.floor(tile.y),z) ?? 0;
            if (ice<=ICE_SOLID) return null;
            // Wiatr zmiata puch z gładkiej tafli, zostawiając odkryty lód
            // między podłużnymi płatami i drobniejszymi zaspami.
            const streak=drift(x*.55+z*.26,z*1.6-x*.62);
            glaze=.42*smooth(sat((ice-ICE_SOLID)/.38))*smooth(sat((streak-.22)/.42));
        }
        const cover=w.coverOverride ?? w.map.snowAt(x+.5,z+.5,tile.y);
        tile.depth=snowDepth(cover,smooth(sat((sky-7)/8)),tile.bank,glaze);
        tile.sky=c.skyLight?.[tile.index] ?? sky;
        return tile.depth>0 ? tile : null;
    }

    visibleDepthAt(x,y,z) {
        const tile=this.surface(Math.floor(x),Math.floor(z));
        if (!tile || Math.abs(y-tile.y)>.53) return 0;
        if (!this.view) return tile.depth;
        const { cx,cz,radius }=this.view;
        return tile.depth*sat((radius-Math.hypot(tile.x-cx,tile.z-cz))/9);
    }

    depthAt(x,y,z) {
        const i=Math.floor(x), j=Math.floor(z);
        const tile=this.surface(i,j);
        if (!tile || Math.abs(y-tile.y)>.53) return 0;
        const tracks=this.tiles.get(key(i,j));
        if (!tracks) return tile.depth;
        // Opór puchu jest mniejszy tam, gdzie kilka stóp ubiło już szlak.
        let packed=0;
        for (const t of tracks) {
            if (t.y!==tile.y) continue;
            const distance2=(t.x-x)**2+(t.z-z)**2;
            packed+=Math.max(0,1-distance2/.24)*t.pressure*(t.kind==='boot' ? 1 : .22*t.scale);
        }
        return tile.depth*(1-.38*sat(packed*.54));
    }

    marksAt(x,z) {
        return this.tiles.get(key(x,z));
    }

    stamp(x,y,z,dx,dz,kind,side,scale=1) {
        if (!valid(x,y,z,dx,dz,kind,side,scale)) return false;
        const tile=this.surface(Math.floor(x),Math.floor(z));
        if (!tile || Math.abs(tile.y-y)>.53) return false;
        this.insert(x,tile.y,z,dx,dz,kind,side,scale,1);
        return true;
    }

    insert(x,y,z,dx,dz,kind,side,scale,pressure) {
        const len=Math.hypot(dx,dz);
        const mask=snowPrint(kind,side);
        const radius=.5*scale*Math.hypot(mask.width,mask.height)/SNOW_PRINT_RESOLUTION;
        if (this.marks.length===MAX_PRINTS) {
            // Stado nie może w kilka sekund zatrzeć całej trasy gracza.
            let oldest=0;
            if (kind!=='boot' && this.marks[0].kind==='boot') {
                let boots=0;
                for (const mark of this.marks) if (mark.kind==='boot') boots++;
                if (boots<=96) oldest=this.marks.findIndex(mark=>mark.kind!=='boot');
            }
            this.remove(oldest);
        }
        const t={ x,y,z,dx:dx/len,dz:dz/len,kind,side,scale,pressure,mask,radius,keys:[],serial:++this.serial };
        // Część buta może wchodzić na sąsiedni blok, również przez szew
        // chunków. Do oporu pod stopą liczy się też okolica odcisku.
        for (let j=Math.floor(z-.5);j<=Math.floor(z+.5);j++) {
            for (let i=Math.floor(x-.5);i<=Math.floor(x+.5);i++) {
                const k=key(i,j);
                let list=this.tiles.get(k);
                if (!list) this.tiles.set(k,list=[]);
                list.push(t);
                t.keys.push(k);
            }
        }
        this.marks.push(t);
        this.version++;
    }

    remove(index) {
        const t=this.marks[index];
        for (const k of t.keys) {
            const list=this.tiles.get(k);
            list.splice(list.indexOf(t),1);
            if (!list.length) this.tiles.delete(k);
        }
        this.marks.splice(index,1);
        this.version++;
    }

    changed(x,z,y=Infinity) {
        const cx=Math.floor(x/S), cz=Math.floor(z/S);
        const c=this.world.getChunk(cx,cz);
        const entries=this.columns.get(c);
        const list=this.marksAt(x,z);
        if (!entries && !list) return;
        const k=(z-cz*S)*S+x-cx*S;
        if (entries?.[k] && y<Math.ceil(entries[k].y)-1) return;
        if (entries) entries[k]=undefined;
        if (list) for (let i=list.length-1;i>=0;i--) {
            const t=list[i];
            if (Math.floor(t.x)===x && Math.floor(t.z)===z && y>=Math.ceil(t.y)-1) {
                this.remove(this.marks.indexOf(t));
            }
        }
        this.version++;
    }

    update(days) {
        const dt=days-(this.days ?? days);
        if (this.days!==null && dt>=-.002 && dt<.0002) return;
        this.days=days;
        if (!this.marks.length) return;
        const w=this.weather;
        const wind=Math.max(0,(w.wind?.speed ?? 0)-3);
        for (let i=this.marks.length-1;i>=0;i--) {
            const t=this.marks[i];
            const x=Math.floor(t.x), z=Math.floor(t.z);
            const cover=w.coverOverride ?? w.map.snowAt(t.x,t.z,t.y);
            // Nawet przy pełnej pokrywie nowy opad zasypuje ślady.
            const rain=w.precipitationOverride ?? w.map.read(t.x,t.z,0);
            const snow=rain*snowShare(w.temperature);
            t.pressure-=dt*(.72+.21*wind+90*snow+12*(rain-snow)+.65*Math.max(0,w.temperature));
            const loaded=this.world.getChunk(Math.floor(x/S),Math.floor(z/S));
            if (dt<0 || t.pressure<.035 || cover<.17 ||
                (loaded && w.snowSurfaces!==false && !this.world.ice?.pending?.has(loaded) &&
                    this.surface(x,z)?.y!==t.y)) this.remove(i);
        }
    }

    save() {
        return this.marks.map(t=>[t.x,t.y,t.z,t.dx,t.dz,t.kind,t.side,t.scale,t.pressure]);
    }
}
