import test from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
// compile shared TS modules once with tsc for testing
execSync('npx tsc src/lib/shared/calc.ts src/lib/shared/vocab.ts src/lib/shared/nlquery.ts src/lib/shared/filters.ts --outDir .test-build --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck', { stdio: 'inherit' });
fs.writeFileSync('.test-build/package.json', '{"type":"module"}');
const calc = await import('../.test-build/calc.js');
const vocab = await import('../.test-build/vocab.js');
const close = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test('EMI matches standard formula', () => {
  const r = calc.emi(5000000, 9, 240); close(r.emi, 44986.30, 0.1);
  close(calc.emi(1200, 0, 12).emi, 100);
});
test('acquisition cost', () => { const a = calc.acquisitionCost({ basePrice: 1e7, stampDutyPct: 4.9, registrationPct: 1, gstPct: 5, otherCharges: 100000, brokeragePct: 1 }); close(a.total, 1e7 + 490000 + 100000 + 500000 + 100000 + 100000); });
test('yields', () => { close(calc.grossYield(360000, 1e7), 3.6); close(calc.netYield(360000, 60000, 0, 1e7), 3.0); });
test('appreciation compounding', () => { close(calc.appreciationScenarios(100, 2, [10])[0].series[2].value, 121); });
test('area conversions', () => {
  close(vocab.convertArea(1, 'acre', 'sqm'), 4046.856); close(vocab.convertArea(1, 'sqyd', 'sqft'), 9); close(vocab.convertArea(1, 'hectare', 'acre'), 2.4711, 0.0001);
  close(vocab.convertRate(1000, 'sqft', 'sqyd'), 9000);
});
