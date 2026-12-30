import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { installBase } from '../native/base.mjs';
import { installWorkers } from '../native/workers.mjs';

installBase();

async function until(ready, description) {
    const limit = performance.now() + 15000;
    while (!ready()) {
        if (performance.now() > limit) assert.fail('Przekroczony czas: ' + description);
        await wait(10);
    }
}

const stopThreads = installWorkers();
try {
    const { ChunkGeneration } = await import('../src/world/ChunkGeneration.js');
    const { ChunkGenerationData } = await import('../src/world/ChunkGenerationData.js');
    const terrain = 'realistic-coast', seed = 42, naturalTrees = true;
    const generation = new ChunkGeneration(terrain, seed, { naturalTrees });
    assert.ok(generation.start());

    assert.throws(() => new Worker(new URL(import.meta.url)), /Nieznany wątek/);
    const far = new Worker(new URL('../src/world/FarTerrainWorker.js', import.meta.url));
    let tile, error;
    far.onerror = reason => { error = reason; };
    far.onmessage = ({ data }) => {
        if (data.type === 'ready') {
            far.postMessage({ type: 'init', terrain, seed, naturalTrees });
            far.postMessage({ type: 'tile', id: 21, cells: 4, spacing: 4, x0: 0, z0: 0, vegetation: true });
        } else tile = data;
    };
    await until(() => generation.workerReady || !generation.enabled, 'wątek terenu');
    assert.ok(generation.request(33, 5, undefined, undefined, true), generation.stats.lastError);
    const local = new ChunkGenerationData(terrain, seed, undefined, naturalTrees).generate(33, 5, undefined, true);
    await until(() => generation.readyChunks().length || !generation.enabled, 'bliski teren');
    const chunk = generation.take(33, 5);
    assert.ok(chunk, generation.stats.lastError);
    assert.deepEqual(chunk.blocks, local.blocks);
    assert.deepEqual(chunk.farLayers, local.farLayers);
    await until(() => tile || error, 'daleki teren');
    assert.ifError(error);
    assert.equal(tile.type, 'tile');
    assert.equal(tile.id, 21);
    assert.equal(tile.heights.length, 36);
    assert.ok(tile.heights instanceof Int16Array);
    generation.dispose();
    far.terminate();
} finally {
    await stopThreads();
}

const { installAudio } = await import('../native/audio.mjs');
await installAudio({ silent: true });
const { SoundManager } = await import('../src/audio/SoundManager.js');
const { MusicManager } = await import('../src/audio/MusicManager.js');
const { PerspectiveCamera } = await import('three');
const settings = { get: () => 50, onChange() {} };
const sounds = new SoundManager(settings);
const music = new MusicManager(sounds, settings, { random: () => 0 });
try {
    sounds.unlock();
    assert.equal(sounds.context.sinkId.type, 'none');
    await sounds.ready;
    assert.ok(sounds.fileCount > 0);
    assert.equal(sounds.loadedCount, sounds.fileCount);
    sounds.setActive(true);
    sounds.updateListener(new PerspectiveCamera());
    const position = { x: 1, y: 1, z: 5 };
    const loop = sounds.loop('water_stream', { position });
    assert.ok(sounds.play('water_splash', { position }).panner);
    sounds.setUnderwater(true);
    sounds.setActive(false);
    sounds.setActive(true);
    loop.setPosition({ ...position, z: 6 });
    loop.stop(0.1);
    music.unlock();
    // Pauza podczas dekodowania, następnie podczas odtwarzania.
    music.setForeground(false);
    music.setForeground(true);
    await until(() => !music.pending && loop.ended, 'dźwięk');
    assert.deepEqual(music.errors, []);
    assert.ok(music.stats().playing && music.audio.duration > 0);
    music.update(0.1, 'game');
    assert.ok(music.stats().gain > 0);
    music.setForeground(false);
    const at = music.audio.currentTime;
    await wait(50);
    assert.equal(music.audio.currentTime, at);
    music.setForeground(true);
    await until(() => music.audio.currentTime > at, 'wznowienie utworu');
} finally {
    music.dispose();
    sounds.stopGameSounds();
    await sounds.context?.close();
}
console.log('Natywne wątki terenu, dźwięk przestrzenny i muzyka działają.');
