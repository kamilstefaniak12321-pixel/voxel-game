import assert from 'node:assert/strict';
import { installBase } from '../native/base.mjs';

// Test paneli Skia bez GPU i bez dostępu do katalogu zapisów gracza.
installBase();
globalThis.localStorage = { getItem: () => null, setItem() {} };
const { NativeUI } = await import('../native/ui.mjs');
const { Settings } = await import('../src/settings/Settings.js');
const { Inventory } = await import('../src/game/Inventory.js');
const { newChest } = await import('../src/game/ChestState.js');
const { createGenerator } = await import('../src/world/terrain/generators.js');
const { bindings } = await import('../src/input/bindings.js');
const { DEFAULT_TERRAIN } = await import('../src/config.js');

const canvas = document.createElement('canvas');
canvas.width = 1024;
canvas.height = 640;
const ctx = canvas.getContext('2d');
const settings = new Settings();
let created, joined;
const ui = new NativeUI({
    resume: () => { ui.screen = 'game'; },
    create: (...args) => { created = args; },
    join: (...args) => { joined = args; },
    host() {}, quit() {}, removePack() {}, resetSkin() {}
}, settings);
await ui.ready;
function draw() { ui.draw(ctx, canvas.width, canvas.height, 1); }
function hit(target, button = 0, shift = false) {
    assert.ok(target, 'Brak aktywnego pola');
    ui.click((target.x + target.w/2)*ui.scale, (target.y + target.h/2)*ui.scale, button, shift);
}
function slot(kind, index = 0, button = 0, shift = false) {
    const target = ui.hits.find(({data}) => data?.kind === kind && data.index === index);
    hit(target, button, shift);
}
draw();
assert.equal(ctx.getImageData(500, 300, 1, 1).data[3], 255);
hit(ui.hits[0]);
assert.equal(ui.screen, 'create');
ui.textInput('Łąka o świcie');
ui.key('Tab');
ui.textInput('42');
ui.key('Enter');
assert.deepEqual(created, ['Łąka o świcie','42',DEFAULT_TERRAIN,'adventure','full']);
ui.networkForm('join');
ui.textInput('VR-ABCD-EFGH');
ui.key('Tab');
ui.textInput('Gracz');
ui.key('Enter');
assert.deepEqual(joined, ['VR-ABCD-EFGH','Gracz']);

ui.screen = 'settings';
for (const group of ['video','advanced','models','player','sound','game','experiments','keys']) {
    ui.group = group;
    ui.page = 0;
    draw();
    for (let i=1; i<ui.pages; i++) { ui.page=i; draw(); }
}
ui.binding = 'jump';
ui.key('KeyI','i');
assert.equal(bindings.logical('KeyI'),'Space');
assert.equal(settings.get('keys').jump,'KeyI');
ui.binding = 'jump';
ui.key('Space',' ');
assert.equal(bindings.logical('Space'),'Space');
for (const screen of ['loading','guide','achievements','worlds']) {
    ui.screen = screen;
    draw();
}
const inventory = Inventory.load({}, 'creative');
ui.game = { inventory, mode:'creative', world:{generator:createGenerator('classic',42)},
    player:{pos:{x:0,y:30,z:0}, yaw:0}, chests:{changed(){}} };
ui.screen = 'game';
draw();
ui.key('KeyE','e');
draw();
assert.equal(ui.slots.tab,'blocks');
slot('creative');
assert.ok(inventory.cursor);
slot('slot',0);
ui.key('KeyE','e');
assert.equal(ui.screen,'game');
assert.equal(inventory.cursor,null);
ui.game.mode='adventure';
inventory.set(0,{type:'stick',count:6});
ui.key('KeyE','e');
draw();
slot('slot',0,2);
assert.equal(inventory.get(0).count,3);
assert.equal(inventory.cursor.count,3);
slot('craft',0);
ui.key('Escape');
assert.ok(inventory.count('stick')>=6);
assert.ok(inventory.craft.every(item=>!item));
const chest = newChest(1,2,3);
ui.openInventory(chest);
draw();
slot('slot',0,0,true);
assert.equal(chest.slots[0].type,'stick');
slot('chest',0,0,true);
assert.equal(chest.slots[0],null);
ui.key('KeyE','e');
ui.key('KeyM','m');
draw();
assert.ok(ui.map.isOpen);
ui.scroll(1);
assert.equal(ui.map.scale,16);
ui.key('Escape');
assert.equal(ui.screen,'game');
ui.key('Slash','/');
ui.textInput('pomoc');
ui.key('Enter');
assert.equal(ui.logs.at(-1).kind,'success');
assert.equal(ui.screen,'game');
console.log('OK · Okno gry, menu, ustawienia, zaproszenia, ekwipunek, skrzynia, mapa i komendy.');
