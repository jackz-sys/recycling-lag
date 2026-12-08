/*
 * Checks for the recycling-lag model. Run with:  node tests/model.test.js
 * Uses only Node built-ins.
 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const M = require('../assets/js/model.js');
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets/js/pvice-data.js'), 'utf8'), sandbox);
const PVICE = sandbox.window.PVICE;
const P = require('../assets/js/presets.js')(PVICE);

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { console.error('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1; }
}
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} expected ${b} ± ${tol}, got ${a}`);

console.log('Lifetime distribution');
test('Weibull from T50/T90 reproduces both quantiles', () => {
  const w = M.weibullFromT50T90(15, 19);
  near(M.weibullCdf(15, w), 0.5, 1e-9);
  near(M.weibullCdf(19, w), 0.9, 1e-9);
});
test('retirement probabilities sum to 1', () => {
  const pmf = M.retirementPmf(M.weibullFromT50T90(25, 40), 250);
  near(pmf.reduce((a, b) => a + b, 0), 1, 1e-9);
});
test('hard retirement age retires every survivor at that age', () => {
  const pmf = M.retirementPmf(M.weibullFromT50T90(31, 36), 250, 25);
  near(pmf.reduce((a, b) => a + b, 0), 1, 1e-12);
  assert.strictEqual(pmf[26], 0);
  assert.ok(pmf[25] > 0.8, 'most modules leave at the 25-year project life');
});
test('gamma function', () => { near(M.gamma(5), 24, 1e-9); near(M.gamma(0.5), Math.sqrt(Math.PI), 1e-9); });

console.log('Mass balance');
for (const p of P.list) {
  test(`${p.id}: inflow = in-use stock + outflow`, () => {
    const pr = P.get(p.id);
    const r = M.run(pr);
    let cumIn = 0, cumOut = 0;
    for (let i = 0; i < r.M.length; i++) { cumIn += r.M[i]; cumOut += r.O[i]; }
    near(cumIn - cumOut, r.stock[r.stock.length - 1], 1e-6 * cumIn);
  });
  test(`${p.id}: recycled + mined = demand, every year`, () => {
    const r = M.run(P.get(p.id));
    for (let i = 0; i < r.M.length; i++) near(r.used[i] + r.primary[i], r.M[i], 1e-9 * (1 + r.M[i]));
  });
}

console.log('Physics of the lag');
test('thought experiment: 10x growth over a 25-year life caps recycled content at 10%', () => {
  const r = M.run(P.get('thought'));
  near(r.at(2050, 'RC'), 0.1, 0.004, 'RC 2050');
  near(r.at(2030, 'RC'), 0.1, 0.004, 'RC 2030');
});
test('steady-growth ceiling matches the simulated ceiling', () => {
  const p = P.get('thought');
  const steady = M.steadyCeiling(p.deploy.g0, p.lifetime.t50, p.lifetime.t90, null, 0, 0);
  near(steady, M.run(p).at(2050, 'ceiling'), 1e-6);
});
test('zero growth with perfect recycling approaches 100% recycled content', () => {
  const p = P.get('thought');
  p.deploy = { D0: 100, gHist: 0, g0: 0, gLong: 0, plateauYear: 2026 };
  near(M.run(p).at(2050, 'RC'), 1, 1e-6);
});
test('higher collection never lowers recycled content', () => {
  const lo = P.get('nd-wind'); const hi = P.get('nd-wind'); hi.eol.c1 = 1;
  const a = M.run(lo), b = M.run(hi);
  for (let y = 2025; y <= 2070; y++) assert.ok(b.at(y, 'RC') >= a.at(y, 'RC') - 1e-12);
});
test('second-life use delays recycled supply', () => {
  const a = P.get('li-ev'); const b = P.get('li-ev'); b.secondLife.share = 0;
  assert.ok(M.run(a).at(2040, 'RC') < M.run(b).at(2040, 'RC'));
});
test('falling intensity raises recycled content (old products carry more)', () => {
  const a = P.get('co-ev'); const b = P.get('co-ev'); b.intensity.rate = 0;
  assert.ok(M.run(a).at(2040, 'RC') > M.run(b).at(2040, 'RC'));
});

console.log('Benchmarks');
test('Li (Xu-style settings) stays within Xu et al.\'s "at most ~31%" through 2050', () => {
  const r = M.run(P.get('li-ev'));
  for (let y = 2040; y <= 2050; y++) assert.ok(r.at(y, 'RC') <= 0.33, `${y}: ${r.at(y, 'RC')}`);
  assert.ok(r.at(2050, 'RC') > 0.12, 'recycling should be growing by 2050');
});
test('PV silver: zero recycled content under the PV_ICE baseline (silver not targeted)', () => {
  assert.strictEqual(M.run(P.get('pv')).at(2040, 'RC'), 0);
});
test('PV silver 2025 demand is in the thousands of tonnes', () => {
  const v = M.run(P.get('pv')).at(2025, 'M');
  assert.ok(v > 4000 && v < 12000, String(v));
});
test('PV cumulative installs by 2025 near IEA PVPS ~2,974 GW', () => {
  const r = M.run(P.get('pv'));
  let cum = 0; for (let y = r.firstYear; y <= 2025; y++) cum += r.at(y, 'D');
  near(cum / 1000, 2974, 150, 'GW');
});

// Report the headline numbers for every preset (used to check copy on the site).
console.log('\nPreset summary (RC = recycled share of new material; ceiling = perfect-recycling limit)');
for (const p of P.list) {
  const pr = P.get(p.id);
  const r = M.run(pr);
  const s = M.summarize(r);
  const f = x => (100 * x).toFixed(1).padStart(5) + '%';
  console.log(`  ${p.id.padEnd(9)} RC 2030 ${f(r.at(2030, 'RC'))}  2040 ${f(r.at(2040, 'RC'))}  2050 ${f(r.at(2050, 'RC'))} | ceiling 2050 ${f(r.at(2050, 'ceiling'))} | avoided 2026-50 ${f(s.avoidedShare)} | RC>=50% in ${s.halfYear}`);
}
for (const mat of Object.keys(P.PV_MATERIALS)) {
  const r = M.run(P.get('pv', { material: mat }));
  console.log(`  pv:${mat.padEnd(17)} demand 2025 ${r.at(2025, 'M').toFixed(0)} t, ceiling 2040 ${(100 * r.at(2040, 'ceiling')).toFixed(1)}%, 2050 ${(100 * r.at(2050, 'ceiling')).toFixed(1)}%`);
}
console.log(`\n${passed} checks passed${process.exitCode ? ', some FAILED' : ''}.`);
