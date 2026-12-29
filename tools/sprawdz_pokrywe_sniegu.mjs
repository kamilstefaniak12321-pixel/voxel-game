// node tools/sprawdz_pokrywe_sniegu.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : specifier, context);
    },
    load(url, context, next) {
        return next(url, url.endsWith('.js') ? { ...context, format: 'module' } : context);
    }
});

const { Weather, WEATHER_MAP_TEXEL: T, WEATHER_MAP_SIZE: N } = await import('../src/weather/Weather.js');
const { DAY_SECONDS } = await import('../src/weather/WeatherField.js');
const { cloudUniforms } = await import('../src/weather/cloudShader.js');

const near = (a, b, tol = 0.002) => assert.ok(Math.abs(a - b) <= tol, `${a} ≈ ${b}`);
const cover = weather => [weather.snowCover, weather.treeSnowCover];
const forced = (temp, rain, options) => {
    const weather = new Weather('śnieżyca', options);
    weather.field.tempOverride = temp;
    weather.precipitationOverride = rain;
    weather.update(10, 0, 0, 0);
    return weather;
};
const tick = (weather, seconds, x = 0, z = 0, y = weather.seaLevel) =>
    weather.update(weather.days + seconds / DAY_SECONDS, seconds, x, z, y);

// Sam mróz i suchy wyż nie produkują śniegu. Opad z komendy zastępuje
// opad pola, również zerowy w środku śnieżycy. Pauza zatrzymuje przyrost.
{
    const w = forced(-12, 0);
    w.field.force('burze', 0, 0, w.days, { stay: true });
    w.reset();
    tick(w, 60);
    assert.ok(w.local.rain > 0.3);
    assert.deepEqual(cover(w), [0, 0]);
    w.precipitationOverride = 1;
    const state = [];
    for (let i = 0; i < 4; i++) {
        tick(w, 6);
        state.push(w.snowCover);
        assert.ok(w.treeSnowCover > w.snowCover);
        near(w.snowCover, (i + 1) / 6, 0.004);
    }
    assert.ok(state.every((v, i) => !i || v > state[i - 1]));
    const snow = cover(w);
    w.update(w.days, 90, 0, 0);
    assert.deepEqual(cover(w), snow);
    const now = w.days, row = w.map.row;
    w.update(now - 0.0015, 0.016, 0, 0);
    w.update(now, 0.016, 0, 0);
    assert.deepEqual(cover(w), snow, 'Korekta zegara sieciowego nie kasuje ani nie podwaja opadu');
    assert.equal(w.map.row, row + 2, 'Korekta zegara zachowuje bieżący obieg');
    w.coverOverride = 0.15;
    tick(w, 0);
    assert.deepEqual(cover(w), [0.15, 0.15]);
    w.coverOverride = null;
    w.precipitationOverride = 0;
    w.reset();
    tick(w, 0);
    assert.deepEqual(cover(w), snow);
    assert.equal(cloudUniforms.uSnow.value.x, 1);
    tick(w, 90);
    assert.ok(w.snowCover > 0.64 && w.treeSnowCover < snow[1]);
    w.dispose();
}

// Liczy się czas gry, także przy małej liczbie klatek. Mokrą odwilż
// porównujemy z suchą przy identycznej temperaturze i wietrze.
{
    const fine = forced(-6, 0.65), coarse = forced(-6, 0.65);
    for (let i = 0; i < 480; i++) tick(fine, 0.05);
    tick(coarse, 24);
    near(fine.snowCover, coarse.snowCover);
    near(fine.treeSnowCover, coarse.treeSnowCover);
    for (const w of [fine, coarse]) {
        w.field.tempOverride = 6;
        w.precipitationOverride = w === fine ? 0 : 1;
        w.reset();
        const old = cover(w);
        tick(w, 0);
        assert.deepEqual(cover(w), old);
        tick(w, 20);
        assert.ok(w.snowCover > 0 && w.snowCover < old[0]);
        assert.ok(w.treeSnowCover < old[1] - (old[0] - w.snowCover));
        near(w.map.thermalAt(0, 0), 6 - 12 * Math.exp(-2 * 20 / DAY_SECONDS));
    }
    assert.ok(coarse.snowCover < fine.snowCover);
    tick(coarse, 80);
    assert.deepEqual(cover(coarse), [0, 0]);
    coarse.field.tempOverride = -9;
    coarse.precipitationOverride = 0;
    coarse.reset();
    tick(coarse, 10);
    assert.deepEqual(cover(coarse), [0, 0], 'Deszcz nie pozostawia zapasu na następny mróz');
    fine.dispose();
    coarse.dispose();
}

// Wysokość w starym i nowym generatorze. Lot ponad górami nie zwiększa
// ilości śniegu. Odczyt przy granicy czterech tekseli jak w LinearFilter.
for (const options of [{ seaLevel: 48, terrainTop: 128 }, { seaLevel: 96, terrainTop: 346, lapseScale: 0.4 }]) {
    const w = forced(4, 1, options);
    tick(w, 35, -1, 0, 9999);
    assert.ok(w.snowCover > 0.92);
    const { seaLevel, terrainTop } = options;
    const map = w.map;
    assert.equal(map.snowAt(-1, 0, seaLevel), 0);
    assert.equal(map.snowAt(-1, 0, terrainTop), w.snowCover);
    for (let y = seaLevel; y < terrainTop; y++) {
        assert.ok(map.snowAt(-1, 0, y) <= map.snowAt(-1, 0, y + 1));
    }
    for (const tree of [true, false]) {
        const edge = x => map.snowAt(x, 0, terrainTop, tree);
        near(edge(2 * T), (edge(1.5 * T) + edge(2.5 * T)) / 2);
        assert.ok(edge(2 * T) > 0 && edge(2 * T) < edge(1.5 * T));
    }
    w.dispose();
}

// Zapis utrzymuje wszystkie piętra i temperaturę na obu stronach zera.
// Komenda podglądu nie fałszuje zapisu. Stare i uszkodzone zapisy działają.
{
    const original = forced(-4, 0.75);
    tick(original, 22, -1, -1);
    const snow = cover(original);
    original.coverOverride = 1;
    const saved = JSON.parse(JSON.stringify(original.saveSnow()));
    assert.ok(saved.data.length < 12000);
    const restored = new Weather('śnieżyca');
    restored.restoreSnow(saved);
    assert.deepEqual(restored.saveSnow(), saved);
    restored.update(original.days, 0, -1, -1);
    assert.deepEqual(cover(restored), snow);
    near(restored.map.thermalAt(-1, -1), original.map.thermalAt(-1, -1));
    for (const y of [48, 65, 98, 128]) {
        for (const tree of [false, true]) {
            assert.equal(restored.map.snowAt(-112, 78, y, tree), original.map.snowAt(-112, 78, y, tree));
        }
    }
    restored.update(original.days, 0, T * 4, T * 2);
    assert.equal(restored.map.snowAt(-1, -1), snow[0], 'Przesunięcie okna zachowuje stan w świecie');
    const blank = new Weather('śnieżyca');
    for (const invalid of [null, {}, { ...saved, x: NaN }, { ...saved, data: '!'.repeat(saved.data.length) }]) {
        blank.restoreSnow(invalid);
        assert.equal(blank.saveSnow(), null);
    }
    original.update(original.days - 1, 0, -1, -1);
    assert.equal(original.map.snowAt(-1, -1), 0, 'Cofnięcie czasu usuwa przyszły opad');
    original.dispose();
    restored.dispose();
    blank.dispose();
}

// Ziarno, przespanie części doby i skok do wiosny. Pełne odtworzenie
// pogody na 16 km nie może oznaczać kilkunastu próbek na każdy teksel.
{
    const w = new Weather('lepidolit');
    const sample = w.field.sample.bind(w.field);
    let calls = 0;
    w.field.sample = (...args) => { calls++; return sample(...args); };
    w.update(26.5, 0, 0, 0);
    assert.ok(calls < 1.3 * N * N);
    assert.ok(w.snowCover > 0.9 && w.treeSnowCover > 0.9);
    calls = 0;
    tick(w, 0.016);
    assert.ok(calls <= N + 1, 'Jeden wiersz i próbka pod graczem');
    w.update(26.75, 0, 0, 0);
    assert.ok(w.snowCover > 0.1 && w.snowCover < 0.9 && w.treeSnowCover < w.snowCover);
    w.update(30, 0, 0, 0);
    assert.deepEqual(cover(w), [0, 0]);
    assert.ok(w.map.thermalAt(0, 0) > 0);
    w.update(26.5, 0, 0, 0);
    assert.ok(w.snowCover > 0.9);
    w.dispose();
}

console.log('OK: pokrywa śnieżna na ziemi i drzewach, klimat, odwilż, wysokość, zapis, skoki czasu i koszt aktualizacji.');
