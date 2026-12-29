import { ANIMAL_FOODS, TRUST_MEALS } from './AnimalFoods.js';
import { CHUNK_HEIGHT, WORLD_BORDER } from '../../config.js';

export const GUEST_FRIEND_LIMIT = 256;

const bird = kind => ['duck','hen','heron','swan'].includes(kind);
const mammal = kind => kind === 'otter' || kind === 'beaver';
const coordinate = n => Number.isInteger(n) && Math.abs(n) <= WORLD_BORDER;
const height = n => Number.isInteger(n) && n >= 0 && n < CHUNK_HEIGHT;
const fraction = n => Number.isFinite(n) && n >= 0 && n <= 1;

// Pozycja z bieżącej klatki nie identyfikuje zwierzęcia. Liczy się jego
// stałe siedlisko oraz miejsce w stawie, ławicy, parze lub stadzie.
export function identity(a) {
    const {kind = 'hedgehog', home: h, seed, rank, member} = a;
    if (a.kinKey) return {kind,kinKey:a.kinKey};
    if (kind === 'hedgehog') return {kind, shrub:a.key ?? a.shrub ?? [h.x,h.z].join(',')};
    if (kind === 'frog') {
        const {x,y,z,dx,dz,waterY,cells} = h;
        return {kind, seed, home:{x,y,z,dx,dz,waterY,cells}};
    }
    if (!bird(kind) && !mammal(kind)) return {kind, school:a.group?.key ?? a.school, member};
    const {x,z,top,dx,dz} = h;
    const record = {kind, seed, rank, home:{x,z,top,dx,dz,seed:h.seed}};
    // Do pierwszej dostawy w świecie nie ma jeszcze zapisu placu budowy.
    if (kind === 'beaver' && a.site?.done === 0 && Math.abs(a.site.side) === 1) {
        record.site = {x:x-.5,z:z-.5,top,dx,dz,side:a.site.side,done:0};
    }
    return record;
}

export function keyOf(r) {
    if (r.kinKey) return r.kind + ':kin:' + r.kinKey;
    const h = r.home;
    if (!h) return r.kind + ':' + (r.shrub ?? r.school + ':' + r.member);
    return [r.kind,h.x,h.z,h.top ?? h.y,h.dx,h.dz,r.seed].join(':');
}

function valid(r) {
    if (!r || typeof r.kind !== 'string' || !Object.hasOwn(ANIMAL_FOODS,r.kind)) return false;
    if (r.kinKey !== undefined) return typeof r.kinKey === 'string' && /^[1-9]\d{0,9}:[0-3]$/.test(r.kinKey);
    const {kind,home:h} = r;
    if (kind === 'hedgehog') return typeof r.shrub === 'string' && /^-?\d{1,5},-?\d{1,5}$/.test(r.shrub);
    if (!bird(kind) && !mammal(kind) && kind !== 'frog') {
        return typeof r.school === 'string' && /^(?:(?:12|19),)?-?\d{1,5},-?\d{1,5}(?:,[0-4])?$/.test(r.school) &&
            Number.isInteger(r.member) && r.member >= 0 && r.member < 64;
    }
    if (!h || !fraction(r.seed) || !Number.isInteger(h.dx) || !Number.isInteger(h.dz) ||
        Math.abs(h.dx)+Math.abs(h.dz) !== 1) return false;
    if (kind === 'frog') return coordinate(h.x) && coordinate(h.z) && height(h.y) && height(h.waterY) &&
        h.y > h.waterY && h.y <= h.waterY+2 && Number.isInteger(h.cells) && h.cells >= h.y-h.waterY && h.cells <= 3;
    return Number.isFinite(h.x) && Number.isFinite(h.z) && coordinate(h.x-.5) && coordinate(h.z-.5) &&
        height(h.top) && fraction(h.seed) && [-1,-.5,0,.5,1].includes(r.rank) &&
        (kind !== 'beaver' || !r.site || (r.site.done === 0 && [1,-1].includes(r.site.side)));
}

export function cleanIdentity(r) {
    if (!valid(r)) return null;
    return identity({kind:r.kind,seed:r.seed,rank:r.rank,home:r.home,site:r.site,
        shrub:r.shrub,school:r.school,member:r.member,kinKey:r.kinKey});
}

// Odbudowujemy tylko znane pola, również dla zapisów gości z sieci.
export function cleanFriends(saved, limit = Infinity) {
    const result = new Map();
    if (Array.isArray(saved)) for (let i=Math.max(0,saved.length-limit); i<saved.length; i++) {
        const r = saved[i];
        if (!Number.isInteger(r?.meals) || r.meals < 1 || r.meals > TRUST_MEALS) continue;
        const clean = cleanIdentity(r);
        if (!clean) continue;
        clean.meals = r.meals;
        result.set(keyOf(clean),clean);
    }
    return [...result.values()];
}

export class AnimalFriends {
    constructor(saved) {
        this.records = new Map(cleanFriends(saved).map(r => [keyOf(r),r]));
        this.version = 0;
        this.restoreIn = 0;
    }

    getState() {
        return [...this.records.values()];
    }

    recognize(a) {
        if (a.meals !== undefined) return;
        const r = this.records.size && this.records.get(keyOf(identity(a)));
        a.meals = r?.meals ?? 0;
        a.tamed = a.meals === TRUST_MEALS;
    }

    remember(a) {
        this.recognize(a);
        if (a.tamed) return;
        a.meals++;
        a.tamed = a.meals === TRUST_MEALS;
        const r = {...identity(a), meals:a.meals};
        const key = keyOf(r);
        this.records.delete(key);
        this.records.set(key,r);
        this.version++;
    }

    // Jeżyki i ławice pojawiają się w stałych miejscach. Pozostałe gatunki
    // szukają wolnego brzegu przy graczu. Daj im pierwszeństwo przy powrocie.
    update(dt, game, observer, low) {
        for (const pop of [game.hedgehogs,game.waterbirds,game.mammals,game.freshwater.frogs,game.freshwater,game.marine]) {
            for (const a of pop.list) {
                this.recognize(a);
                if (a.eating > 0) a.eating = Math.max(0,a.eating-dt);
            }
            if (pop.kin) for (const a of pop.kin) {
                if (a.eating > 0) a.eating = Math.max(0,a.eating-dt);
            }
        }
        this.restoreIn -= dt;
        if (this.restoreIn <= 0) {
            this.restoreIn = .5;
            for (const r of this.records.values()) {
                const h = r.home;
                if (!h) continue;
                const range = r.kind === 'frog' ? (low ? 17 : 26) : low ? 26 : bird(r.kind) ? 39 : 36;
                if ((h.x-observer.x)**2 + (h.z-observer.z)**2 +
                    ((h.top ?? h.y)-observer.y)**2 > range**2) continue;
                const pop = r.kind === 'frog' ? game.freshwater.frogs : bird(r.kind) ? game.waterbirds : game.mammals;
                const a = pop.restore(r,low,observer);
                if (a) this.recognize(a);
            }
        }
    }
}
