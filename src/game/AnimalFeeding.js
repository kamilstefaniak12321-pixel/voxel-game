import { AnimalTarget } from './AnimalTarget.js';
import { AnimalFriends } from '../world/animals/AnimalFriends.js';
import { ANIMAL_FOODS, TRUST_MEALS, likesFood } from '../world/animals/AnimalFoods.js';
import { FLEE } from '../world/animals/AnimalAwareness.js';
import { HEDGEHOG, HEDGEHOG_FOODS } from '../world/animals/Hedgehog.js';
import { getFood } from '../items/foods.js';
import { getItemLabel } from '../items/ItemRegistry.js';
import { plainKeys } from '../input/bindings.js';
import { familyHint } from '../world/animals/FamilyRecords.js';

const snacks = new Set([...Object.values(ANIMAL_FOODS).flatMap(entry => entry.slice(1)), ...HEDGEHOG_FOODS]);
const offered = item => !item || snacks.has(item) || getFood(item);
const likes = (a,item) => a.kind ? likesFood(a.kind,item) : HEDGEHOG_FOODS.has(item);

function waitFor(a) {
    if (a.eating > 0 || a.state === 'eat') return 'Jeszcze je';
    if (!a.kind && !a.awake) return 'Śpi';
    if (a.state === 'curl' || a.state === 'flee' || a.reaction === FLEE || a.liftAt != null ||
        (a.kind === 'frog' && ['hop','leap','return'].includes(a.state))) return 'Poczekaj chwilę';
    return '';
}

export class AnimalFeeding {
    constructor(game,saved) {
        this.game = game;
        this.target = new AnimalTarget(game);
        this.friends = new AnimalFriends(saved);
        this.hint = '';
        this.nextHint = 0;
    }

    get version() { return this.friends.version; }
    getState() { return this.friends.getState(); }

    update(dt,observer,low) {
        this.friends.update(dt,this.game,observer,low);
        this.nextHint -= dt;
        if (this.nextHint > 0) return;
        this.nextHint = .08;
        const g = this.game, item = g.selectedBlock;
        const hit = offered(item) && this.target.hit(g.camera,g.currentHit);
        this.hint = hit ? this.describe(hit.animal,item) : '';
    }

    describe(a,item) {
        const [name,favorite] = ANIMAL_FOODS[a.kind ?? 'hedgehog'];
        const trust = a.tamed ? '♥ Ufa Ci' : 'Zaufanie ' + a.meals + '/' + TRUST_MEALS;
        const action = likes(a,item) ? waitFor(a) || (this.game.touchMode ? 'Stuknij, by nakarmić' : plainKeys('PPM • Nakarm'))
            : 'Przysmak – ' + getItemLabel(favorite).toLowerCase();
        return [name,familyHint(a),trust,action].filter(Boolean).join(' · ');
    }

    interact(terrainHit) {
        const g = this.game, inv = g.inventory, stack = inv.selectedItem;
        const item = stack?.type;
        // Narzędzia i budowanie zachowują swoje zwykłe działanie.
        if (!offered(item)) return false;
        const hit = this.target.hit(g.camera,terrainHit);
        if (!hit) return false;
        const a = hit.animal;
        this.friends.recognize(a);
        this.nextHint = .7;
        this.hint = this.describe(a,item);
        if (!likes(a,item) || waitFor(a) || (!a.kind && !a.canEat(item)) || !(stack.count > 0)) return true;

        if (g.mode === 'adventure') inv.set(inv.selected,{...stack,count:stack.count-1});
        if (!a.kind) {
            a.feed();
            g.achieve?.('hedgehogFed',{item,variant:a.variant,fed:a.fed});
        }
        const trusted = a.tamed;
        this.friends.remember(a);
        a.eating = a.kind ? 2 : HEDGEHOG.eat;
        g.swingArm(.32);
        const [name] = ANIMAL_FOODS[a.kind ?? 'hedgehog'];
        this.hint = a.tamed ? '♥ ' + name + (trusted ? ' · Smakuje!' : ' już Ci ufa!')
            : '♥ ' + name + ' · Zaufanie ' + a.meals + '/' + TRUST_MEALS;
        this.nextHint = 1.4;
        return true;
    }
}
