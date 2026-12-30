import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtempSync, rmSync } from 'node:fs';
import { installBase } from './base.mjs';
import { installWorkers } from './workers.mjs';
import { installAudio } from './audio.mjs';
import { graphics } from './graphics.mjs';

async function main() {
    const smoke = process.argv.includes('--smoke');
    const profile = smoke ? mkdtempSync(join(tmpdir(), 'VariousRoots-test-'))
        : join(process.env.LOCALAPPDATA || join(homedir(), 'AppData','Local'), 'Various Roots Native');
    installBase();
    const { installStorage } = await import('./storage.mjs');
    const storage = installStorage(profile);
    const stopWorkers = installWorkers();
    let gpu, app;
    try {
        gpu = await graphics({hidden:smoke});
        const {setPackLimit} = await import('./packs.mjs');
        setPackLimit(gpu.gl.getParameter(gpu.gl.MAX_TEXTURE_SIZE));
        await installAudio({silent:smoke});
        const { Application } = await import('./application.mjs');
        app = new Application(gpu,storage,profile,smoke);
        await app.init();
        if (smoke) await (await import('./smoke.mjs')).runSmoke(app);
        else await app.run();
    } finally {
        await app?.dispose();
        await stopWorkers();
        await storage.close();
        gpu?.renderer.dispose();
        gpu?.win.destroy();
        if (smoke) rmSync(profile,{recursive:true,force:true});
    }
}

// GLFW i sterowniki dźwięku mogą pozostawić uchwyty pętli libuv.
// Kończymy proces dopiero po zamknięciu zapisów i wątków.
main().then(()=>process.exit(0),error=>{console.error(error);process.exit(1);});
