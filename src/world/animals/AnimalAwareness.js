import { likesFood } from './AnimalFoods.js';

// Wspólna ocena zachowania gracza. To gatunek decyduje, czy na alarm
// odpowie skokiem, odlotem, zanurkowaniem czy zwinięciem się w kulkę.
export const CALM=0, WATCH=1, FLEE=2;

export function sensePlayer(a,observer,dt,range,eyeOffset=0) {
    a.seeking=false;
    if (!observer) return reset(a);
    const dx=a.x-observer.x, dy=a.y-observer.y, dz=a.z-observer.z;
    const d2=dx*dx+dy*dy+dz*dz;
    // Również w dużej ławicy większość osobników odpada przed testem widoczności.
    if (d2>Math.max(4*range*range,9*9)) return reset(a);
    const food=likesFood(a.kind,observer.heldItem);
    const curious=a.tamed || food || a.eating>0;
    const vx=observer.vx ?? 0, vz=observer.vz ?? 0;
    const speed=Math.sqrt(vx*vx+vz*vz);
    const quiet=!!observer.quiet;
    const noise=Math.min(1,Math.max(observer.splash || 0,observer.noise || 0));
    const rush=!quiet && (observer.sprint || speed>5.3);
    const moving=rush || speed>.17 || Math.abs(observer.vy ?? 0)>.55;
    const notice=Math.max(curious ? (a.tamed ? 9 : 7.5) : 0,
        range*(1.55+(rush ? .27 : quiet ? -.31 : 0)+.16*noise));
    if(d2>notice*notice) return reset(a);

    if (observer.visible) {
        // Bliskie zwierzęta sprawdzają przeszkody częściej. Po skoku
        // gracza w inne miejsce odrzucamy od razu poprzedni wynik.
        a.sightIn=(a.sightIn ?? 0)-dt;
        if(a.sightIn<=0 || Math.abs(a.sightX-dx)+Math.abs(a.sightZ-dz)+Math.abs(a.sightY-dy)>.58 ||
           a.sightRevision!==observer.revision) {
            a.sightX=dx; a.sightZ=dz; a.sightY=dy;
            a.sightRevision=observer.revision;
            a.sightIn=(d2<9 ? .08 : .15)+.045*(a.seed ?? 0);
            a.inSight=observer.visible(a.x,a.y+eyeOffset,a.z);
        }
        if(!a.inSight) {
            a.calmTime=0;
            return a.reaction=CALM;
        }
    }

    // Liczymy czas osobno dla każdego zwierzęcia. Wejście w zasięg po
    // długim postoju za wzgórzem nie oznacza, że zna już obserwatora.
    const calm=(a.calmTime ?? 0);
    a.calmTime=moving || noise>.05 ? 0 : Math.min(7,calm+dt,observer.still ?? Infinity);
    const patience=3.1+1.6*(a.seed ?? .5);
    const familiar=Math.min(1,a.calmTime/patience);
    // Zwierzę nie płoszy się własnym podejściem do wyciągniętej ręki.
    // Zaufanie działa też bez przysmaku. Sprint i hałas nadal ostrzegają.
    if (curious && !rush && noise<.38 && (a.tamed || quiet || speed<2)) {
        a.seeking=d2<=(a.tamed ? 9**2 : 7.5**2) &&
            (a.tamed || a.eating>0 || a.calmTime>=.45 || quiet);
        return a.reaction=WATCH;
    }
    const closing=Math.max(0,vx*dx+vz*dz)/Math.max(1,Math.sqrt(d2));
    const pace=quiet ? .55 : rush ? 1.29 : .88+Math.min(.15,.03*speed);
    const startled=Math.max(pace+Math.min(quiet ? .035 : .16,.032*closing),.55+noise);
    const tolerance=!rush && noise<.38 ? .11*(a.meals || 0) : 0;
    const threshold=range*Math.max(.36,startled-.32*familiar-tolerance);
    const flight=threshold+(a.reaction===FLEE ? .10*range : 0);
    if(d2<flight*flight) return a.reaction=FLEE;
    return a.reaction=familiar>=1 ? CALM : WATCH;
}

function reset(a) {
    a.calmTime=0;
    a.sightIn=0;
    return a.reaction=CALM;
}
