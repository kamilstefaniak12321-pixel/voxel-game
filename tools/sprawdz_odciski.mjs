import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    load(url, context, next) {
        return next(url, url.endsWith('.js') ? { ...context, format: 'module' } : context);
    }
});
const { SNOW_PRINT_RESOLUTION, snowPrint } = await import('../src/world/SnowPrints.js');

const kinds = ['boot', 'paw', 'beaver', 'web', 'bird', 'frog', 'hedgehog'];
assert.equal(SNOW_PRINT_RESOLUTION, 40);
const seen = new Set();
for (const kind of kinds) {
    const left = snowPrint(kind, -1), right = snowPrint(kind, 1);
    assert.equal(snowPrint(kind, -1), left);
    assert.equal(snowPrint(kind, 1), right);
    const { width, height, data } = left;
    assert.ok(data instanceof Uint8Array);
    assert.equal(data.length, width * height);
    assert.equal(right.width, width);
    assert.equal(right.height, height);
    assert.ok(width >= 6 && width <= 12 && height >= 6 && height <= 16);
    assert.equal(Math.max(...data), 255);
    assert.ok(new Set(data).size >= 4);
    assert.notDeepEqual(data, right.data);
    for (let y = 0; y < height; y++) {
        assert.ok(data.subarray(y * width, (y + 1) * width).some(Boolean));
        for (let x = 0; x < width; x++) {
            assert.equal(data[y * width + x], right.data[y * width + width - 1 - x]);
        }
    }
    for (const x of [0, width - 1]) assert.ok(data.some((v, i) => i % width === x && v > 0));
    seen.add(data.join(','));
}
assert.equal(seen.size, kinds.length);
const boot = snowPrint('boot', -1);
const pressure = y => boot.data.subarray(y * boot.width, (y + 1) * boot.width).reduce((a,b) => a+b);
assert.ok(pressure(4) > 2 * pressure(10) && pressure(13) > 2 * pressure(10), 'Osobny obcas i przód podeszwy');
assert.ok(snowPrint('web', 1).data.filter(Boolean).length > snowPrint('bird', 1).data.filter(Boolean).length);
console.log('OK. Siedem rodzajów odcisków, kierunek, lustro, nacisk i ponowne użycie masek.');
