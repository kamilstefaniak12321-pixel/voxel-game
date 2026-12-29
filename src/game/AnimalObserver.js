import { isOpaqueId } from '../blocks/BlockRegistry.js';
import { seasonBlend } from '../sky/Seasons.js';

// Przejście od oczu zwierzęcia do oczu gracza po granicach wokseli.
// Skała i ściany zasłaniają, woda, szkło i trzciny pozostają przezroczyste.
// Nie alokuj wektorów ani tablic w pętli ławicy.
function clearView(world,x,y,z,tx,ty,tz) {
    let i=Math.floor(x), j=Math.floor(y), k=Math.floor(z);
    const ex=Math.floor(tx), ey=Math.floor(ty), ez=Math.floor(tz);
    const dx=tx-x, dy=ty-y, dz=tz-z;
    const sx=Math.sign(dx), sy=Math.sign(dy), sz=Math.sign(dz);
    const stepX=dx ? 1/Math.abs(dx) : Infinity;
    const stepY=dy ? 1/Math.abs(dy) : Infinity;
    const stepZ=dz ? 1/Math.abs(dz) : Infinity;
    let u=dx ? (i+(sx>0 ? 1 : 0)-x)/dx : Infinity;
    let v=dy ? (j+(sy>0 ? 1 : 0)-y)/dy : Infinity;
    let w=dz ? (k+(sz>0 ? 1 : 0)-z)/dz : Infinity;
    while(i!==ex || j!==ey || k!==ez) {
        const t=Math.min(u,v,w);
        if(t>=1) break;
        if(u===t) { i+=sx; u+=stepX; }
        if(v===t) { j+=sy; v+=stepY; }
        if(w===t) { k+=sz; w+=stepZ; }
        if(isOpaqueId(world.getBlockId(i,j,k))) return false;
    }
    return true;
}

export class AnimalObserver {
    constructor(world) {
        this.world=world;
        this.weights = [0, 0, 0, 0];
        this.still=this.noise=this.splash=0;
        this.visible=(x,y,z)=>clearView(world,x,y,z,this.x,this.eyeY,this.z);
    }

    update(dt,player,heldItem,strike=false,days) {
        // Jedna próbka czasu świata dla wszystkich siedlisk w tej klatce.
        // Sen i skoki kalendarza nie wymagają nadrabiania dni symulacji.
        if (Number.isFinite(days)) {
            const w = seasonBlend(days, this.weights);
            const s = this.season ??= {};
            s.spring = w[0];
            s.summer = w[1];
            s.autumn = w[2];
            s.winter = w[3];
        } else {
            this.season = undefined;
        }
        const {pos,vel}=player;
        const moved=this.x!==undefined && ((pos.x-this.x)**2+(pos.z-this.z)**2+
            (pos.y+1-this.y)**2)>Math.max(.0001,dt*dt*.16);
        this.x=pos.x; this.y=pos.y+1; this.z=pos.z;
        this.eyeY=pos.y+player.eyeHeight;
        this.vx=vel.x; this.vy=vel.y; this.vz=vel.z;
        this.revision=this.world.version;
        this.quiet=player.crouching;
        this.sprint=player.sprinting;
        this.peas=heldItem==='peas' || heldItem==='pea_pod';
        this.heldItem=heldItem;

        // Impuls trwa dłużej niż klatka, żeby także przy 120 Hz dotarł
        // do symulacji zwierząt wykonywanej 30 razy na sekundę.
        this.splash=Math.max(0,this.splash-dt*1.35,Math.min(1,(player.splash || 0)/6));
        const landing=Math.min(1,Math.max(0,((player.landed || 0)-3)/7));
        this.noise=Math.max(0,this.noise-dt*1.6,strike ? .85 : 0,landing);
        const restless=moved || this.noise>.05 || this.splash>.05 || this.sprint ||
            vel.x*vel.x+vel.z*vel.z>.17**2 || Math.abs(vel.y)>.55;
        this.still=restless ? 0 : Math.min(60,this.still+dt);
    }
}
