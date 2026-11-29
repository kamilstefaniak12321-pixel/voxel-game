// Chmury między górami w prawdziwej grze (1.46.0).
import { runWebglFixture } from './fixtures/run-webgl.mjs';

const result = await runWebglFixture('chmury-gory', 'test-results/chmury-gory');
console.log(`OK: chmury między górami w WebGL — ${result.checks.length} sprawdzeń (wieża w chmurze i pod chmurami, morze chmur z góry, mgła w chmurze).`);
