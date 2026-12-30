// Przygotowanie ikon w kopii dystrybucyjnej. W katalogu źródłowym UI
// używa aktualnych ikon gry bez konieczności uruchamiania tego skryptu.
import { writeFile } from 'node:fs/promises';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { installBase } from './base.mjs';

installBase();
globalThis.localStorage = { getItem: () => null };
const { createBlockIcons } = await import('../src/ui/BlockIcons.js');
const icons = await createBlockIcons();
if (!icons.size) throw Error('Nie udało się odczytać ikon ekwipunku');
const urls = new Map(), index = Object.create(null);
for (const [type,url] of icons) {
    if (!urls.has(url)) urls.set(url, urls.size);
    index[type] = urls.get(url);
}
const tile = 64, cols = 32;
const sheet = createCanvas(cols*tile, Math.ceil(urls.size/cols)*tile);
const ctx = sheet.getContext('2d');
ctx.imageSmoothingEnabled = false;
for (const [url,i] of urls) {
    const image = await loadImage(url);
    ctx.drawImage(image, i%cols*tile, Math.floor(i/cols)*tile, tile, tile);
}
await writeFile(new URL('ui-icons.png', import.meta.url), await sheet.encode('png'));
await writeFile(new URL('ui-icons.json', import.meta.url), JSON.stringify({tile, cols, index}));
console.log('Gotowe ikony ekwipunku:', icons.size, 'odmian,', urls.size, 'obrazów.');
