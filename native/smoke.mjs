import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createWorldInfo } from '../src/storage/WorldStorage.js';
import { screenshot } from './graphics.mjs';

// Ten test uruchamia prawdziwy renderer i wątki gry, bez dostępu do zapisów
// gracza. Zrzuty są opcjonalne i trafiają tylko do podanego katalogu QA.
export async function runSmoke(app) {
    const {ui,gpu:{win,gl,glfw,renderer}} = app;
    const frame = async (label='')=>{
        glfw.pollEvents();
        app.resize();
        app.tick(1/60);
        if (label) app.overlay.dirty = true;
        app.draw();
        assert.equal(gl.getError(),gl.NO_ERROR,'Błąd OpenGL '+label);
        if (label) {
            assert(!renderer.info.programs.some(p => p.diagnostics?.runnable === false),'Błąd programu GPU');
            const buffer = screenshot(app.width,app.height);
            assert(buffer.length>14000,'Pusty obraz '+label);
            if (process.env.VR_QA_DIR) await writeFile(join(process.env.VR_QA_DIR,label+'.png'),buffer);
            console.log('OK',label,buffer.length);
        }
        win.swapBuffers();
        await wait(3);
    };
    const key = (which,code='')=>{
        win.emit('keydown',{which,code,repeat:false});
        win.emit('keyup',{which,code});
    };
    assert.deepEqual(ui.worlds,[]);
    await frame('menu');
    const extended = process.argv.includes('--extended');
    if (extended) {
        for (let i=0;i<1800 && !ui.panorama && !app.panorama.failed;i++) {
            if (i%400===399) console.log('Menu',app.panorama.stats());
            await frame();
        }
        assert(ui.panorama,'Nie udało się uruchomić sceny 3D menu');
        await frame('panorama');
        const w = app.width, h = app.height;
        key(glfw.KEY_F11);
        await frame('fullscreen');
        key(glfw.KEY_F11);
        await frame();
        assert.deepEqual([app.width,app.height],[w,h]);
    }
    key(glfw.KEY_ENTER);
    assert.equal(ui.screen,'create');
    await frame('create');
    key(glfw.KEY_ESCAPE);
    const info = createWorldInfo('Bór nad wodą',42,'realistic-coast','creative','off');
    info.player={x:529.8,y:99.7,z:82.5,flying:true,yaw:.3,pitch:-.39};
    info.time=8.446;
    await app.start(info,true);
    for(let i=0;i<78;i++) await frame();
    await frame('game');
    assert.equal(ui.screen,'game');
    win.emit('keydown',{which:glfw.KEY_W,code:'w'});
    assert(app.input.isKeyDown('KeyW'));
    win.emit('keyup',{which:glfw.KEY_W,code:'w'});
    assert(!app.input.isKeyDown('KeyW'));
    win.emit('mousemove',{x:350,y:167});
    win.emit('mousemove',{x:351,y:164});
    assert.deepEqual(app.input.consumeMouseDelta(),{x:1,y:-3});
    key(glfw.KEY_F3);
    await frame('debug');
    key(glfw.KEY_F3);
    await frame();
    key(glfw.KEY_E,'e');
    assert.equal(ui.screen,'inventory');
    await frame('inventory');
    ui.slots.tab = 'inventory';
    await frame('bag');
    assert(ui.preview?.canvas);
    key(glfw.KEY_ESCAPE);
    assert.equal(ui.screen,'game');
    key(glfw.KEY_F5);
    await frame('camera');
    assert.equal(app.game.cameraMode,'back');
    key(glfw.KEY_M,'m');
    assert.equal(ui.screen,'map');
    await frame('map');
    key(glfw.KEY_ESCAPE);
    key(glfw.KEY_ESCAPE);
    assert.equal(ui.screen,'pause');
    await frame('pause');
    await app.leave();
    assert.equal(ui.worlds[0].name,info.name);
    assert(ui.worlds[0].player);
    await app.start(ui.worlds[0]);
    assert.equal(app.game.worldInfo.id,info.id);
    for(let i=0;i<12;i++) await frame();
    await app.leave();
    if (extended) {
        ui.createForm();
        const name = 'Nowy świat';
        ui.textInput(name);
        ui.create();
        while(app.busy) await frame();
        assert.equal(app.game.worldInfo.name,name);
        for(let i=0;i<120;i++) await frame();
        await frame('adventure');
        key(glfw.KEY_E,'e');
        await frame('equipment');
        key(glfw.KEY_ESCAPE);
        win.shouldClose=true;
        await app.run();
        assert((await app.storage.listWorlds()).some(world=>world.name===name && world.player));
    }
    console.log('OK Various Roots — renderer, sterowanie, menu, zapis i powrót do świata');
}
