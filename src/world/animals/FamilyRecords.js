import { cleanIdentity, keyOf } from './AnimalFriends.js';
import { seedToNumber } from '../Noise.js';

// Liczba młodych widocznych przy parze, czas oczekiwania na młode
// oraz czas dorastania w sekundach symulacji przy zwykłym tempie gry.
const species = {
    hedgehog:      [2, 55, 215],
    duck:          [3, 37, 160],
    swan:          [2, 53, 230],
    heron:         [1, 49, 205],
    otter:         [2, 52, 224],
    beaver:        [2, 62, 265],
    frog:          [3, 29, 152],
    crayfish:      [2, 32, 132],
    perch:         [3, 29, 142],
    trout:         [3, 33, 155],
    roach:         [3, 26, 132],
    pike:          [2, 37, 180],
    jelly:         [2, 25, 122],
    turtle:        [2, 59, 256],
    sardine:       [3, 25, 124],
    mackerel:      [3, 31, 145],
    clownfish:     [2, 35, 155],
    tang:          [3, 31, 152],
    butterflyfish: [2, 35, 165]
};

export const familyKind = a => a.kind === 'hen' ? 'duck' : a.kind ?? 'hedgehog';
export const GUEST_FAMILY_LIMIT = 32;
export const FAMILY_LIMIT = 96;

// Zapisujemy wyłącznie tożsamość rodziców i etap życia. Ruch i pozy
// są odtwarzane w aktualnym terenie, również po przebudowie brzegu.
function sameHabitat(a,b) {
    if (familyKind(a)!==familyKind(b) || keyOf(a)===keyOf(b)) return false;
    if (familyKind(a)==='duck' && a.kind===b.kind) return false;
    if (a.school) return a.school===b.school;
    if (a.shrub) {
        const [x,z]=a.shrub.split(',').map(Number), [u,v]=b.shrub.split(',').map(Number);
        return Math.hypot(x-u,z-v)<18;
    }
    const h=a.home, k=b.home;
    if (a.kind==='frog') return h.waterY===k.waterY && Math.hypot(h.x-k.x,h.z-k.z)<18;
    return h.x===k.x && h.z===k.z && h.top===k.top && h.dx===k.dx && h.dz===k.dz;
}

export function cleanFamilies(data,limit=FAMILY_LIMIT) {
    const entries = [], keys = new Set(), ids = new Set();
    let next = Number.isSafeInteger(data?.next) && data.next > 0 && data.next < 1e9 ? data.next : 1;
    if (Array.isArray(data?.entries)) for (const r of data.entries.slice(-limit)) {
        if (!Number.isInteger(r?.id) || r.id<1 || r.id>=1e9 || ids.has(r.id) ||
            !['pair','nest','care','grown','rest'].includes(r.stage) ||
            !Number.isFinite(r.elapsed) || r.elapsed<0 || r.elapsed>1e8 ||
            !Number.isFinite(r.time) || r.time<0 || r.time>1e8) continue;
        const first=cleanIdentity(r.first), second=r.second ? cleanIdentity(r.second) : null;
        if (!first || first.kinKey || keys.has(keyOf(first)) || !Object.hasOwn(species,familyKind(first))) continue;
        if (r.second && (!second || second.kinKey || keys.has(keyOf(second)) || !sameHabitat(first,second))) continue;
        keys.add(keyOf(first));
        if (second) keys.add(keyOf(second));
        ids.add(r.id);
        entries.push({id:r.id,first,second,stage:r.stage,elapsed:r.elapsed,time:r.time});
        next = Math.max(next,r.id+1);
    }
    return {next,entries};
}

export function brood(record,worldSeed) {
    const kind = familyKind(record.first);
    const seed = seedToNumber(worldSeed + '/' + keyOf(record.first) + '/' + record.id) / 4294967296;
    const [max,wait,grow] = species[kind];
    const count = max > 1 && seed < .36 ? max-1 : max;
    const duration = {pair:8+8*seed, nest:wait*(1.12-.22*seed), care:grow*(1+.12*seed), grown:80, rest:140+80*seed};
    return {...record,kind,seed,duration,count,growth:0,young:[],together:false,
        parent:null,mate:null,partner:null};
}

export function familyHint(a) {
    const f = a.family;
    if (!f) return '';
    if (f.young.includes(a)) {
        if (f.stage === 'grown') return 'Samodzielne';
        const label = a.tadpole ? 'Kijanka' : f.kind === 'duck' ? 'Kaczątko'
            : f.first.school && !['turtle','crayfish','jelly'].includes(f.kind) ? 'Narybek' : 'Młode';
        return label + ' ' + Math.floor(f.growth*100) + '%';
    }
    if (f.stage==='pair') return 'Zaloty';
    if (f.stage==='nest') return 'W oczekiwaniu na młode';
    if (f.stage==='care') return f.kind==='jelly' || f.kind==='turtle' ? '' : 'Przy młodych';
    return '';
}
