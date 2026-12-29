// Dwa konta, ponowne dołączenie i zapis przy wyjściu. Połączenie lokalne,
// przez te same komunikaty JSON co w grze, bez serwera i bez grafiki.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        const mock = source => ({format:'module', shortCircuit:true, source});
        if (url.endsWith('/src/net/RemotePlayers.js')) return mock('export class RemotePlayers {}');
        if (url.endsWith('/src/player/skin.js')) return mock('export const skinDataURL=()=>null;');
        if (url.endsWith('/src/rendering/TextureAtlas.js')) return mock(`
            export const blockAtlasTexture=null, atlasAverageTexture=null,
                atlasReady=Promise.resolve({tileSize:16}), atlasAveragesReady=Promise.resolve(),
                getAtlasAverage=()=>null, getTileColors=()=>[], getTileMask=()=>null,
                ATLAS_COLUMNS=16, ATLAS_ROWS=36, ATLAS_TILE_SIZE=16, ATLAS_TILES={water:{x:0,y:0}},
                getAtlasUV=()=>({});`);
        return next(url, url.endsWith('.js') && /\/(src|assets|lib)\//.test(url)
            ? { ...context, format: 'module' } : context);
    }
});

const { NetClient } = await import('../src/net/NetClient.js');
const { NetHost } = await import('../src/net/NetHost.js');
const { MSG, PROTOCOL_VERSION, registryFingerprint } = await import('../src/net/protocol.js');
const { GUEST_FRIEND_LIMIT } = await import('../src/world/animals/AnimalFriends.js');

const duck = {kind:'duck',home:{x:1.5,z:2.5,top:99,dx:1,dz:0,seed:.5},rank:0,seed:.2,meals:3};
const owner = {kind:'hedgehog',shrub:'11,23',meals:1};
const host = new NetHost({id:'aaaaaaaa',name:'Kamil'});
const worldInfo = {seed:7, animalFriends:[owner]};
const player = {getState:() => ({x:1,y:64,z:2})};
let saved;
host.game = {worldInfo, player, time:{getState:()=>({})}, rafts:{bodies:[]},
    world:{chunks:new Map(), savedChunks:new Map()},
    saver:{async save() { saved = structuredClone(worldInfo); return true; }}};
host.state = {snapshot:()=>[], systems:{}};
host.players = {add(){}, remove(){}};
host.playerMessage = () => [];
const wire = msg => JSON.parse(JSON.stringify(msg));

function join(id) {
    const client = new NetClient({id, name:'Gość'});
    const connection = {send(message) {
        if (message.t === MSG.WELCOME) client.welcome = wire(message);
        if (message.t === MSG.SAVE_RESULT) client.receive(wire(message));
        return true;
    }};
    const guest = {connection, ready:false};
    host.guests.set(connection,guest);
    client.connection = {send(message) {
        client.lastMessage = wire(message);
        host.receive(guest, client.lastMessage);
        return true;
    }};
    client.connection.send({t:MSG.HELLO, id, name:client.name, protocol:PROTOCOL_VERSION, registry:registryFingerprint()});
    const info = client.worldInfo();
    client.game = {worldInfo:info, player, inventory:{data:{}}, wellbeing:{data:{}},
        feeding:{getState:()=>info.animalFriends},families:{getState:()=>info.animalFamilies}};
    return {client, guest, info};
}

const id = 'bbbbbbbb', otherId = 'cccccccc';
const a = join(id);
assert.deepEqual(a.info.animalFriends, []);
assert.ok(!JSON.stringify(a.client.welcome).includes(owner.shrub));
a.info.animalFriends.push(duck);
const juvenile = {kind:'hen',kinKey:'3:1',meals:2};
const {meals,...parent} = duck;
const family = {id:3,first:parent,second:null,stage:'care',elapsed:65,time:120};
a.info.animalFamilies = {next:4,entries:[family]};
assert.ok(a.client.saveNow());
assert.deepEqual(worldInfo.guests[id].animalFriends, [duck]);
assert.deepEqual(worldInfo.animalFriends, [owner]);
const b = join(otherId);
assert.deepEqual(b.info.animalFriends, []);
assert.ok(!JSON.stringify(b.client.welcome).includes('"duck"'));

// Skrzynia i klient sprzed wprowadzenia oswajania nie wysyłają listy.
host.remember(a.guest,{t:MSG.CHEST,inventory:{slots:[]}});
host.receive(a.guest,{t:MSG.SAVE,player:{x:5}});
assert.deepEqual(worldInfo.guests[id].animalFriends, [duck]);
assert.ok(await a.client.saveBeforeExit(1000));
assert.deepEqual(saved.guests[id].animalFriends, [duck]);
host.leave(a.guest);
const back = join(id);
assert.deepEqual(back.info.animalFriends, [duck]);
assert.deepEqual(back.info.animalFamilies, {next:4,entries:[family]});
assert.deepEqual(b.info.animalFamilies.entries, []);
host.receive(b.guest,{t:MSG.SAVE,animalFamilies:{entries:[null,{...family,stage:'oops'}]},animalFriends:[juvenile]});
assert.deepEqual(worldInfo.guests[otherId].animalFamilies.entries, []);
assert.deepEqual(worldInfo.guests[otherId].animalFriends, [juvenile]);
delete back.client.game.feeding;
assert.ok(back.client.saveNow());
assert.deepEqual(worldInfo.guests[id].animalFriends, [duck]);
delete back.client.welcome.you.animalFriends;
assert.deepEqual(back.client.worldInfo().animalFriends, [], 'gospodarz starszej wersji');

host.receive(b.guest,{t:MSG.SAVE,animalFriends:[null,{kind:'smok'}, {...duck,extra:'usuwamy'}]});
assert.deepEqual(worldInfo.guests[otherId].animalFriends, [duck]);
const list = Array.from({length:GUEST_FRIEND_LIMIT+7}, (_,i) => ({...owner,shrub:i+',2'}));
b.info.animalFriends = list;
assert.ok(b.client.saveNow());
const recent = list.slice(-GUEST_FRIEND_LIMIT);
assert.deepEqual(b.client.lastMessage.animalFriends, recent);
assert.deepEqual(worldInfo.guests[otherId].animalFriends, recent);
host.receive(b.guest,{t:MSG.SAVE,animalFriends:list});
assert.deepEqual(worldInfo.guests[otherId].animalFriends, recent);
host.receive(b.guest,{t:MSG.SAVE,animalFriends:[]});
assert.deepEqual(worldInfo.guests[otherId].animalFriends, []);
assert.deepEqual(worldInfo.guests[id].animalFriends, [duck]);
assert.deepEqual(worldInfo.animalFriends, [owner]);
console.log('OK: osobne oswajanie gości, zapis, ponowne dołączenie i limit', GUEST_FRIEND_LIMIT);
