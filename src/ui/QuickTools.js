import { isCreative } from '../config.js';
import { bindings, formatKeys } from '../input/bindings.js';
import { getItemLabel } from '../items/ItemRegistry.js';
import { craftStarterTool, starterMaterials, starterToolOptions } from '../crafting/StarterTools.js';
import { playUi } from '../audio/ui.js';
import { uiIcon } from './UiIcons.js';

const USES = { knife: 'Zbieranie roślin', shovel: 'Kopanie ziemi', pickaxe: 'Kopanie skał', axe: 'Ścinanie drzew' };

function button(text) {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = text;
    return node;
}

export class QuickTools {
    constructor(hotbar, icons, handlers) {
        this.icons = icons;
        this.handlers = handlers;
        this.nextCheck = 0;
        this.launcher = button('Zrób narzędzie');
        this.shortcut = document.createElement('kbd');
        this.launcher.prepend(uiIcon('break'));
        this.launcher.append(this.shortcut);
        this.launcher.id = 'quick-tools-button';
        this.launcher.hidden = true;
        this.launcher.setAttribute('aria-haspopup', 'dialog');
        this.launcher.setAttribute('aria-controls', 'quick-tools-panel');
        this.launcher.addEventListener('pointerdown', event => event.stopPropagation());
        this.launcher.addEventListener('click', handlers.open);
        hotbar.insertBefore(this.launcher, hotbar.querySelector('.hotbar-slots'));

        const panel = document.createElement('dialog');
        panel.id = 'quick-tools-panel';
        panel.setAttribute('aria-labelledby', 'quick-tools-title');
        this.panel = panel;
        const head = document.createElement('header');
        const title = document.createElement('h2');
        title.id = 'quick-tools-title';
        title.textContent = 'Zrób narzędzie';
        const close = button('');
        close.append(uiIcon('close'));
        close.setAttribute('aria-label', 'Zamknij');
        close.dataset.close = '';
        close.className = 'inv-close';
        close.addEventListener('click', () => handlers.close(true));
        head.append(title, close);

        this.stock = document.createElement('p');
        this.stock.className = 'quick-tools-stock';
        const grid = document.createElement('div');
        grid.className = 'quick-tools-grid';
        this.cards = new Map();
        for (const [id, use] of Object.entries(USES)) {
            const card = button('');
            card.dataset.tool = id;
            const img = document.createElement('img');
            img.alt = '';
            img.draggable = false;
            const name = document.createElement('strong');
            const description = document.createElement('span');
            description.textContent = use;
            const cost = document.createElement('small');
            card.append(img, name, description, cost);
            grid.append(card);
            this.cards.set(id, { card, img, name, cost });
            card.addEventListener('click', () => this.craft(id));
        }
        panel.append(head, this.stock, grid);
        document.body.append(panel);
        panel.addEventListener('cancel', event => { event.preventDefault(); handlers.close(false); });
        panel.addEventListener('keydown', event => {
            const key = bindings.logical(event.code);
            if (!event.repeat && (key === 'KeyN' || key === 'KeyE')) {
                event.preventDefault();
                event.stopPropagation();
                handlers.close(true);
            }
        });
    }

    available(game) {
        if (!game || isCreative(game.mode)) return false;
        const { rocks, sticks } = starterMaterials(game.inventory);
        return rocks > 0 && sticks > 0;
    }

    update(game, playing, touch, now) {
        if (!playing) this.launcher.hidden = true;
        if (now < this.nextCheck || !playing && !this.panel.open) return;
        this.nextCheck = now + 250;
        if (this.panel.open) {
            this.refresh();
        } else {
            this.launcher.hidden = !this.available(game);
            const label = touch ? '' : formatKeys('[quicktools]');
            if (this.shortcut.textContent !== label) this.shortcut.textContent = label;
        }
    }

    open(game) {
        this.game = game;
        this.launcher.hidden = true;
        this.lastStock = null;
        this.refresh();
        this.panel.showModal();
        this.panel.querySelector('[data-tool]:enabled')?.focus();
        playUi('ui_open');
    }

    close() {
        if (!this.panel.open) return;
        this.panel.close();
        this.nextCheck = 0;
        this.game = null;
        playUi('ui_close');
    }

    refresh() {
        const inventory = this.game.inventory;
        // Leżące w świecie przedmioty nadal mogą wpaść do plecaka podczas
        // wyboru. Kosztowne dopasowanie czterech przepisów tylko po zmianie.
        const key = [...inventory.slots, ...inventory.craft].map(s => s ? s.type + ':' + s.count + ':' + (s.fresh ?? '') : '').join('|');
        if (key === this.lastStock) return;
        this.lastStock = key;
        const { materials, options } = starterToolOptions(inventory);
        this.stock.textContent = 'Patyki: ' + materials.sticks + ' · Kamienie: ' + materials.rocks;
        for (const opt of options) {
            const { card, img, name, cost } = this.cards.get(opt.id);
            const type = opt.result?.type ?? opt.id;
            img.src = this.icons.get(type) ?? '';
            name.textContent = getItemLabel(type);
            card.disabled = !opt.result;
            if (opt.missingStick) cost.textContent = 'Brakuje patyka';
            else if (opt.missingRock) cost.textContent = 'Kamienie: ' + materials.rocks + '/' + opt.rocks;
            else if (!opt.result) cost.textContent = 'Brak miejsca w ekwipunku';
            else cost.textContent = '1 patyk + ' + opt.rocks + (opt.rocks === 1 ? ' kamień' : ' kamienie');
        }
    }

    craft(id) {
        if (!this.panel.open) return;
        const result = craftStarterTool(this.game.inventory, id);
        if (!result) {
            this.refresh();
            return;
        }
        this.game.achieve?.('crafted', { type: result.type, count: result.count, recipe: result.recipe.id });
        playUi('item_craft');
        this.game.onNotice?.('Wykonano: ' + getItemLabel(result.type));
        this.handlers.close(true);
    }
}
