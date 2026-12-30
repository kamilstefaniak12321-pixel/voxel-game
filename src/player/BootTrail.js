// Obciążenie ruchem w świeżym puchu. Pierwsze cztery centymetry
// nie przeszkadzają. W zaspie sięgającej kolan krok skraca się o 1/4.
export function snowEffort(depth) {
    const t=Math.min(1,Math.max(0,(depth-.04)/.48));
    return t*t*(3-2*t);
}

export function snowStride(state,depth) {
    return (state.crouching ? .53 : state.sprinting ? .94 : .78) * (1-.25*snowEffort(depth));
}

// Ścieżkę gracza i gości wyznaczamy z drogi faktycznie przebytej przez
// model. Dzięki temu do odtworzenia odcisków wystarczają dane o ruchu.
export class BootTrail {
    constructor() {
        this.next=.18;
        this.side=1;
    }

    stamp(snow,x,y,z,dx,dz) {
        const offset=this.side*.115;
        snow.stamp(x-dz*offset,y,z+dx*offset,dx,dz,'boot',this.side,1);
        this.side*=-1;
    }

    update(snow,pos,state,depth,x,y,z,wasSnow,walking,landed) {
        if (!depth || !snow.stamp) {
            this.next=.18;
            return;
        }
        const dx=pos.x-x, dz=pos.z-z;
        const distance=Math.hypot(dx,dz);
        if (!wasSnow || distance>2) {
            this.next=.18;
            if (landed>3 && distance<=2) {
                const fx=-Math.sin(state.yaw), fz=-Math.cos(state.yaw);
                this.stamp(snow,pos.x,pos.y,pos.z,fx,fz);
                this.stamp(snow,pos.x,pos.y,pos.z,fx,fz);
                this.next=snowStride(state,depth);
            }
            return;
        }
        if (!walking || distance<1e-6) return;
        while (this.next<=distance) {
            const t=this.next/distance;
            this.stamp(snow,x+t*dx,y+t*(pos.y-y),z+t*dz,dx/distance,dz/distance);
            this.next+=snowStride(state,depth);
        }
        this.next-=distance;
    }
}
