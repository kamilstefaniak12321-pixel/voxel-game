// Odstęp kolejnych stóp i odchylenie od osi ruchu, w blokach.
// Pół cyklu chodu jeża to 0,28 bloku, czapli 0,26.
const gaits = {
    hedgehog: ['hedgehog', .28, .09],
    heron: ['bird', .26, .08],
    duck: ['web', .28, .09],
    hen: ['web', .28, .09],
    swan: ['web', .42, .14],
    otter: ['paw', .32, .12],
    beaver: ['beaver', .39, .14]
};

function standing(a) {
    if (a.state === 'fly' || a.state === 'takeoff') return false;
    if (a.kind === 'heron' || !a.kind || a.kind === 'hedgehog') return true;
    if (a.kind === 'frog') return !a.tadpole && (a.state === 'idle' || a.state === 'watch');
    // Pływające zwierzę może cały czas dotykać brzegu bokiem ciała.
    // Samo sąsiedztwo śniegu nie oznacza podparcia stóp.
    return a.onIce || a.onLand || a.state === 'walk';
}

// Unosimy sam model i jego celownik. Współrzędne symulacji nadal
// opisują podłoże, co zachowuje trasy powrotne, gniazda i skoki.
export function animalSnowLift(snow, a) {
    if (!snow) return 0;
    const frog = a.kind === 'frog';
    const jump = frog && !a.tadpole && (a.state === 'hop' || a.state === 'leap' || a.state === 'return');
    const launch = a.state === 'takeoff' && (a.kind === 'heron' || a.onIce);
    if (!jump && !launch && !standing(a)) return 0;
    const y = frog ? a.home?.y ?? a.y : a.y;
    // Łuk skoku pozostaje ciągły nad granicą gruntu i wody.
    const crossing = jump && a.state !== 'hop';
    const x = crossing ? a.home.x+.5 : a.x, z = crossing ? a.home.z+.5 : a.z;
    const depth = snow.visibleDepthAt?.(x,y,z) ?? snow.depthAt(x,y,z);
    if (!depth) return 0;
    const sink = frog ? .025 : a.kind === 'heron' ? .16 : .073;
    const lift = depth - Math.min(depth*.6, sink*(a.scale ?? 1));
    if (crossing) return lift * Math.max(0,1-a.offset/a.landing);
    if (launch) return lift * Math.max(0, 1 - 2*a.flight);
    return lift;
}

function mark(snow, x,y,z, dx,dz, kind,side,scale, width) {
    const offset=side*scale*width;
    x-=dz*offset;
    z+=dx*offset;
    // Na krótkiej ścieżce patrolowej nie zużywaj puli śladów
    // na kilkakrotne odciskanie stopy w tym samym świeżym zagłębieniu.
    const near=snow.marksAt?.(Math.floor(x),Math.floor(z));
    if (near) for (const t of near) {
        if (t.kind===kind && t.pressure>.7 && (t.x-x)**2+(t.z-z)**2<(.1*scale)**2 &&
            Math.abs(t.y-y)<.3) return;
    }
    snow.stamp(x,y,z,dx,dz,kind,side,scale);
}

export class AnimalSnow {
    constructor(game) {
        this.game=game;
        this.last=new WeakMap();
        this.frame=0;
    }

    update(dt) {
        const g=this.game, snow=g.world.snow;
        this.frame++;
        if (!snow || dt<=0) return;
        this.track(g.hedgehogs, snow, dt);
        this.track(g.waterbirds, snow, dt);
        this.track(g.mammals, snow, dt);
        this.track(g.freshwater?.frogs, snow, dt);
    }

    track(pop, snow, dt) {
        if (!pop) return;
        const p=this.game.player.pos, n=pop.list.length;
        for (let i=0;i<n+(pop.kin?.length ?? 0);i++) {
            const a=i<n ? pop.list[i] : pop.kin[i-n];
            if (a.visible===false || a.dead || a.tadpole || a.state==='sleep' || a.state==='curl' ||
                (a.x-p.x)**2+(a.z-p.z)**2>30**2) continue;
            const frog=a.kind==='frog';
            const land=standing(a);
            if (!land && !(frog && (a.state==='hop' || a.state==='return'))) continue;
            const scale=Math.max(.35,a.scale ?? 1);
            const gait=frog ? null : gaits[a.kind ?? 'hedgehog'];
            if (!frog && (!gait || Math.abs(a.y-(a.ground ?? a.y))>.2)) continue;
            let prev=this.last.get(a);
            if (!prev) {
                prev={x:a.x, y:a.y, z:a.z, side:-1, distance:0};
                this.last.set(a,prev);
            }
            const vx=a.x-prev.x, vz=a.z-prev.z, d=Math.hypot(vx,vz);
            // Kilka kroków symulacji może przypadać na jedną klatkę.
            // Po ponownym wczytaniu zwierzęcia nie łącz dawnych miejsc.
            if (prev.frame!==this.frame-1 || d>Math.min(1.3,.14+4*dt)) {
                prev.distance=0;
                if ((a.kind==='heron' || a.onIce) && Number.isFinite(a.phase)) {
                    // Stopa ptaka ląduje po fazie przenoszenia, gdy
                    // cos(faza) zmienia znak. Dalej liczymy drogę.
                    const phase=a.phase/Math.PI-.5;
                    prev.distance=(phase-Math.floor(phase))*gait[1]*scale;
                    prev.side=Math.floor(phase)%2 ? -1 : 1;
                }
            } else if (frog) {
                // Tylne łapki opadają jednocześnie, tylko po lądowaniu.
                if (land && (prev.state==='hop' || prev.state==='return')) {
                    for (let side=-1;side<=1;side+=2)
                        mark(snow,a.x,a.y,a.z,Math.sin(a.yaw),Math.cos(a.yaw),'frog',side,scale,.122);
                }
            } else if (d>0) {
                const [kind,stride,width]=gait;
                const step=stride*scale;
                const dx=vx/d, dz=vz/d;
                let next=step-prev.distance;
                while (next<=d+1e-8) {
                    mark(snow,prev.x+next*dx,prev.y+(a.y-prev.y)*next/d,prev.z+next*dz,
                        dx,dz,kind,prev.side,scale,width);
                    prev.side=-prev.side;
                    next+=step;
                }
                prev.distance=step+d-next;
            }
            prev.x=a.x; prev.y=a.y; prev.z=a.z;
            prev.frame=this.frame; prev.state=a.state;
        }
    }
}
