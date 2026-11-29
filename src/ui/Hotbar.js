import {
    getItemLabel
} from '../items/ItemRegistry.js';

import {
    HOTBAR_SIZE
} from '../config.js';

import { garmentIcon } from './garmentIcons.js';

import { freshBar } from '../items/freshness.js';
import { iconKeyOf } from '../items/toolWear.js';

// ------------------------------------------------------------
// PASEK BLOKÓW (na dole ekranu)
//
// Tylko wyświetlanie: co jest w miejscach paska i które jest
// wybrane. Same zasady (wybór klawiszami, kółkiem, branie bloku)
// są w game/Game.js. Wygląd: src/ui/hud.css i motyw.
// ------------------------------------------------------------

// Jak długo nad paskiem widać nazwę wybranego bloku (ms).

const NAME_DURATION = 2000;


export class Hotbar {

    // root  - element <div id="hotbar">
    // icons - Map: nazwa bloku -> obrazek (z BlockIcons.js)

    constructor(root, icons) {

        this.root = root;
        this.icons = icons;


        this.nameElement = document.createElement('div');

        this.nameElement.className = 'hotbar-name';


        this.slotsElement = document.createElement('div');

        this.slotsElement.className = 'hotbar-slots';


        this.slotElements = [];

        for (let i = 0; i < HOTBAR_SIZE; i++) {

            const slot = document.createElement('div');

            slot.className = 'hotbar-slot';


            const image = document.createElement('img');

            image.alt = '';
            image.draggable = false;

            // Liczba bloków w stosie (gdy więcej niż 1).

            const count = document.createElement('span');

            count.className = 'hotbar-count';

            // Pasek świeżości (1.29.0) - stos, który się psuje.

            const fresh = document.createElement('span');

            fresh.className = 'hotbar-fresh';

            fresh.hidden = true;

            slot.append(image, count, fresh);


            this.slotsElement.appendChild(slot);

            this.slotElements.push(slot);

        }


        this.root.replaceChildren(this.nameElement, this.slotsElement);


        // Ostatnio pokazany stan - odświeżamy tylko po zmianie.

        this.shownSlots = null;
        this.shownSelected = -1;

        this.nameTimer = 0;

    }


    // Wywoływane co klatkę: items = miejsca paska ({ type, count }
    // albo null = puste miejsce), selected = numer wybranego miejsca,
    // spoiling - czy jedzenie się psuje (pasek świeżości, 1.29.0).

    update(items, selected, spoiling = false) {

        const slots = items.map((item) => item?.type ?? null);

        // (Ubranie: też jego wygląd - ikonka w kolorach, 1.27.0; jedzenie -
        // świeżość z dokładnością do setnej, 1.29.0.)
        const bars = items.map((item) => freshBar(item, spoiling));
        const slotsKey = items.map((item, i) => (item ? `${item.type}:${item.count}${item.look ? `:${item.look.pattern}.${item.look.main}.${item.look.accent}` : ''}${bars[i] ? `~${bars[i].fresh.toFixed(2)}` : ''}${iconKeyOf(item) !== item.type ? `@${iconKeyOf(item)}` : ''}` : '')).join(',');

        const slotsChanged = slotsKey !== this.shownSlots;
        const selectionChanged = selected !== this.shownSelected;


        if (!slotsChanged && !selectionChanged) {
            return;
        }


        // Przy pierwszym pokazaniu (wejście do świata) nie
        // wyświetlamy nazwy bloku.

        const firstShow = this.shownSlots === null;

        const selectedBefore =
            this.shownSlots === null
                ? undefined
                : this.shownSlots.split(',')[this.shownSelected]?.split(':')[0];


        if (slotsChanged) {

            slots.forEach((type, i) => {

                const slot = this.slotElements[i];
                const image = slot.firstChild;

                slot.children[1].textContent = items[i] && items[i].count > 1 ? String(items[i].count) : '';

                const fresh = slot.children[2];

                fresh.hidden = !bars[i];

                if (bars[i]) {
                    fresh.style.setProperty('--fresh', bars[i].fresh.toFixed(3));
                    fresh.style.setProperty('--fresh-color', bars[i].color);
                }

                const icon = type ? (items[i].look ? garmentIcon(this.icons, items[i], () => { this.shownSlots = null; }) : this.icons.get(iconKeyOf(items[i])) ?? this.icons.get(type)) : null;


                if (icon) {
                    image.src = icon;
                    image.hidden = false;
                }
                else {
                    image.removeAttribute('src');
                    image.hidden = true;
                }


                slot.title = type ? getItemLabel(type) : '';

            });

        }


        this.slotElements.forEach(
            (slot, i) => slot.classList.toggle('selected', i === selected)
        );


        this.shownSlots = slotsKey;
        this.shownSelected = selected;


        const type = slots[selected];

        if (!firstShow && (type ?? '') !== (selectedBefore ?? '')) {
            this.showName(type ? getItemLabel(type) : '');
        }

    }


    // Nazwa bloku nad paskiem, znika po chwili.

    showName(text) {

        clearTimeout(this.nameTimer);

        this.nameElement.textContent = text;

        this.nameElement.classList.toggle('visible', text !== '');


        this.nameTimer = setTimeout(
            () => this.nameElement.classList.remove('visible'),
            NAME_DURATION
        );

    }


    // Przy wyjściu ze świata - następny świat pokaże się od nowa.

    reset() {

        this.shownSlots = null;
        this.shownSelected = -1;

        clearTimeout(this.nameTimer);

        this.nameElement.classList.remove('visible');

    }

}
