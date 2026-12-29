import { runWebglFixture } from './fixtures/run-webgl.mjs';

const result = await runWebglFixture('barwy-nieba', 'test-results/niebo-168');
console.log('OK: niebo i opady w WebGL, średnia jasność kadrów', result.luma);
console.log('Piksele zmienione przez opad', result.changedPixels);
