import { Hedgehog, hedgehogNight, hedgehogVariant } from './Hedgehog.js';

const distance = (a,b) => Math.hypot(a.x-b.x, a.z-b.z, a.y-b.y);
const ready = a => a.awake && !a.hibernating && a.state !== 'curl' && a.state !== 'home' && a.state !== 'eat';

export function compatibleHedgehog(a,b) {
    return !!a && !!b && a !== b && ready(a) && ready(b) &&
        distance(a,b) < 6 && distance(a.home,b.home) < 9 && Math.abs(a.y-b.y) < 1.2;
}

// W miocie każdy ma własne miejsce w liściach. Drugi dorosły śpi
// obok krzewu, o ile nie ma tam wody, ściany ani stromego uskoku.
function relative(f,pop,index) {
    const mother = f.parent;
    const angle = f.seed * Math.PI * 2 + index * Math.PI;
    const adult = index < 0;
    let home = mother.home;
    if (adult) {
        for (let i=0; i<8; i++) {
            const dir = angle + i * Math.PI / 4;
            const x = home.x + Math.round(Math.sin(dir)), z = home.z + Math.round(Math.cos(dir));
            const y = mother.footing(x,z,home.y);
            if (y === null || Math.abs(y-home.y) > 1) continue;
            home = {x,y,z};
            break;
        }
    }
    const bed = { x:home.x+.5+.41*Math.sin(angle), z:home.z+.5+.41*Math.cos(angle) };
    const father = f.mate ?? f.partner;
    const likeMother = (index === 0) === (f.seed < .5);
    const variant = adult ? hedgehogVariant((f.seed+.37)%1) :
        likeMother ? mother.variant : father?.variant ?? mother.variant;
    const a = new Hedgehog(mother.world, {
        id:pop.nextId++, home, variant, shift:mother.shift, yaw:angle, ...bed
    });
    a.bed = bed;
    // Różne fazy oddechu i węszenia także przy jednoczesnym wczytaniu miotu.
    a.clock = .53 * (index+2);
    return a;
}

function guide(a,x,z,near,speed,look,allowFood=false) {
    a.familyGoal = {x,z,near,speed,lookX:look.x,lookZ:look.z,allowFood};
}

function court(f,b) {
    const a = f.parent;
    if (!ready(a) || !ready(b)) return;
    const gap = distance(a,b);
    // Nawet przy dwóch sąsiednich krzewach blok wody albo pień może
    // rozdzielać parę. Muszą spotkać się po tej samej stronie przeszkody.
    const level = Math.floor(a.y+.001);
    f.together = gap < 1.7 && Math.abs(a.y-b.y) < .7 &&
        a.footing(Math.floor((a.x+b.x)*.5),Math.floor((a.z+b.z)*.5),level) === level;
    if (f.stage === 'nest') {
        // Przed porodem samica wraca do własnego krzewu.
        guide(a,a.home.x+.5,a.home.z+.5,.25,.95,b);
        guide(b,a.x,a.z,.78,1.08,a);
    } else {
        guide(a,b.x,b.z,.73,.60,b,gap < 2);
        guide(b,a.x,a.z,.73,.64,a,gap < 2);
    }
}

function lead(f) {
    const a = f.parent;
    let lagging, farthest = 1.55 + 1.1 * f.growth;
    const sin = Math.sin(a.yaw), cos = Math.cos(a.yaw);
    for (let i=0; i<f.young.length; i++) {
        const pup = f.young[i];
        const d = distance(pup,a);
        if (d > farthest || pup.state === 'curl') {
            lagging = pup;
            farthest = d;
        }
        if (!ready(pup)) continue;
        if (a.state === 'curl') {
            guide(pup,pup.bed.x,pup.bed.z,.23,1.15,a);
            continue;
        }
        // Młode wędrują za samicą w luźnym szyku. Z wiekiem oddalają
        // się coraz bardziej i węszą po obu stronach wydeptanej ścieżki.
        const swing = Math.sin(pup.clock*1.25 + i*2.7);
        const side = (i%2 ? -1 : 1) * (.28 + f.growth*.44 + (.08+.31*f.growth)*swing);
        const trail = .59 + .23*i + f.growth*.50;
        let x = a.x - sin*trail + cos*side, z = a.z - cos*trail - sin*side;
        // Podczas nawrotu rodzeństwo mija się po dwóch stronach ścieżki.
        const other = f.young[1-i];
        if (other) {
            const gap = distance(pup,other), limit = .35 + .26*f.growth;
            if (gap < limit) {
                const push = (limit-gap)/Math.max(gap,.05);
                x += (pup.x-other.x)*push;
                z += (pup.z-other.z)*push;
            }
        }
        guide(pup,x,z,.19 + .18*f.growth,d>1.3 ? 1.22 : .84,a,d<1.6 && !!pup.focus && distance(pup.focus,a)<2.5);
    }
    // Samica ogląda się i wraca po marudera. Jedzenie, zwijanie,
    // powrót o świcie i sen mają pierwszeństwo przed prowadzeniem.
    if (lagging && ready(a)) {
        guide(a,lagging.x,lagging.z,.83,.62,lagging);
    }
}

export function stepHedgehog(f,pop,dt) {
    if (f.stage === 'rest') return;
    const env = pop.env;
    const sleeping = env.season ? f.parent.hibernating : env.winter;
    const active = !sleeping && hedgehogNight(env.timeOfDay,f.parent.shift,env.season);
    f.together = false;
    if (f.stage === 'pair' && !active && !f.partner) return;
    if (!f.mate && !f.partner) f.partner = relative(f,pop,-1);
    const mate = f.mate ?? f.partner;
    const step = Math.min(dt,.1);
    if (f.stage === 'pair' || f.stage === 'nest') {
        if (active) court(f,mate);
    } else {
        while (f.young.length < f.count) f.young.push(relative(f,pop,f.young.length));
        if (active && f.stage === 'care') lead(f);
        for (const pup of f.young) {
            pup.scale = f.stage === 'grown' ? 1 : .45 + .55 * f.growth;
            pup.update(step,env);
        }
    }
    f.partner?.update(step,env);
}
