// Odczyt obrazu z prawdziwego Game i renderera pełnych i dalekich chunków.
import { runWebglFixture } from './fixtures/run-webgl.mjs';

const result = await runWebglFixture('horyzont-warstwowy', 'test-results/horyzont-warstwowy');
if (result.failures.length) {
    if (!process.env.VOXEL_TEST_DEBUG) throw Error(result.failures.join(' | '));
    console.warn(result.failures.join(' | '));
} else console.log(`OK: warstwowy horyzont w WebGL — ${result.checks.length} sprawdzeń.`);
