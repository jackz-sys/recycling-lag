/*
 * Recycling-lag model: a dynamic, cohort-based material flow analysis (MFA).
 *
 * Every year a new cohort of products enters use. Each cohort carries the material
 * intensity of the year it was built, retires along a Weibull lifetime curve,
 * optionally spends extra years in a second life, and is then collected and
 * recycled at that year's collection and recovery rates. Recycled supply can
 * only come from what retires, so it is bounded by what was built one lifetime ago.
 *
 * Pure functions, no DOM. Loads as a browser global (window.RLModel) or a
 * CommonJS module (for the Node tests in /tests).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RLModel = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LN2 = Math.LN2;
  const LN10 = Math.LN10;

  /* ---------- lifetime distributions ---------- */

  // Weibull shape k and scale lambda from the ages by which 50% and 90% of a cohort has retired.
  function weibullFromT50T90(t50, t90) {
    if (!(t50 > 0) || !(t90 > t50)) throw new Error('Lifetime needs 0 < T50 < T90');
    const k = Math.log(LN10 / LN2) / Math.log(t90 / t50);
    const lambda = t50 / Math.pow(LN2, 1 / k);
    return { k, lambda };
  }

  function weibullCdf(t, w) {
    return t <= 0 ? 0 : 1 - Math.exp(-Math.pow(t / w.lambda, w.k));
  }

  // Lanczos approximation, good to ~1e-13 for the arguments used here.
  const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  function gamma(z) {
    if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
    z -= 1;
    let x = LANCZOS[0];
    for (let i = 1; i < 9; i++) x += LANCZOS[i] / (z + i);
    const t = z + 7.5;
    return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
  }

  function weibullMean(w) {
    return w.lambda * gamma(1 + 1 / w.k);
  }

  // Probability that a unit retires at integer age a (years after the build year).
  // Units are assumed to enter service mid-year, so age-a retirements are those
  // with lifetimes in (a - 0.5, a + 0.5]. An optional hard retirement age
  // (e.g. a project's design life) retires every survivor at that age.
  function retirementPmf(w, maxAge, hardAge) {
    const pmf = new Float64Array(maxAge + 1);
    let prev = 0;
    for (let a = 0; a <= maxAge; a++) {
      if (hardAge != null && isFinite(hardAge) && a >= hardAge) {
        pmf[a] = 1 - prev;
        prev = 1;
        break;
      }
      const c = weibullCdf(a + 0.5, w);
      pmf[a] = c - prev;
      prev = c;
    }
    return pmf;
  }

  /* ---------- helpers ---------- */

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  // Linear ramp from v0 (at or before t0) to v1 (at or after t1).
  function ramp(t, v0, v1, t0, t1) {
    if (t1 <= t0) return t >= t1 ? v1 : v0;
    const f = clamp01((t - t0) / (t1 - t0));
    return v0 + (v1 - v0) * f;
  }

  // Piecewise-linear lookup in a {years, values} series, flat beyond both ends.
  function seriesAt(series, year) {
    const ys = series.years, vs = series.values;
    if (year <= ys[0]) return vs[0];
    const last = ys.length - 1;
    if (year >= ys[last]) return vs[last];
    let lo = 0, hi = last;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (ys[mid] <= year) lo = mid; else hi = mid;
    }
    const f = (year - ys[lo]) / (ys[hi] - ys[lo]);
    return vs[lo] + (vs[hi] - vs[lo]) * f;
  }

  /* ---------- deployment and intensity ---------- */

  // Annual deployment (units/yr). Anchored at p.anchorYear with value D0.
  // Future growth falls linearly from g0 to gLong by plateauYear, then holds.
  // Past years are back-cast at a constant historical growth rate gHist.
  function buildDeployment(p, firstYear, lastYear) {
    const d = p.deploy;
    const n = lastYear - firstYear + 1;
    const D = new Float64Array(n);
    const T0 = p.anchorYear;
    const i0 = T0 - firstYear;
    D[i0] = d.D0;
    for (let i = i0 + 1; i < n; i++) {
      const t = firstYear + i;
      const g = ramp(t, d.g0, d.gLong, T0, d.plateauYear);
      D[i] = D[i - 1] * (1 + g);
    }
    for (let i = i0 - 1; i >= 0; i--) D[i] = D[i + 1] / (1 + d.gHist);
    if (d.startYear != null) {
      for (let i = 0; i < n && firstYear + i < d.startYear; i++) D[i] = 0;
    }
    return D;
  }

  // Material intensity (material per unit) by build year (cohort).
  function buildIntensity(p, firstYear, n) {
    const I = new Float64Array(n);
    const m = p.intensity;
    for (let i = 0; i < n; i++) {
      const y = firstYear + i;
      let v;
      if (m.series) {
        v = seriesAt(m.series, y);
      } else {
        v = m.I0 * Math.pow(1 + (m.rate || 0), y - p.anchorYear);
        if (m.maxMultiple != null) v = Math.min(v, m.I0 * m.maxMultiple);
        if (m.minMultiple != null) v = Math.max(v, m.I0 * m.minMultiple);
      }
      I[i] = v;
    }
    return I;
  }

  // Lifetime settings for one cohort: either one distribution for everyone or
  // cohort-specific values (e.g. PV_ICE reliability by install year).
  function lifetimeFor(p, year) {
    const L = p.lifetime;
    if (L.cohort && !L.override) {
      return {
        t50: seriesAt(L.cohort.t50, year),
        t90: seriesAt(L.cohort.t90, year),
        hardAge: L.cohort.hardAge ? Math.round(seriesAt(L.cohort.hardAge, year)) : null
      };
    }
    return { t50: L.t50, t90: L.t90, hardAge: L.hardAge != null ? L.hardAge : null };
  }

  /* ---------- the run ---------- */

  function run(p, opts) {
    opts = opts || {};
    const firstYear = opts.firstYear != null ? opts.firstYear : 1900;
    const lastYear = opts.lastYear != null ? opts.lastYear : 2100;
    const n = lastYear - firstYear + 1;
    const years = new Int32Array(n);
    for (let i = 0; i < n; i++) years[i] = firstYear + i;

    const D = buildDeployment(p, firstYear, lastYear);
    const I = buildIntensity(p, firstYear, n);
    const M = new Float64Array(n);          // material demand for new products
    for (let i = 0; i < n; i++) M[i] = D[i] * I[i];

    const R1 = new Float64Array(n);         // first-life retirements (material)
    const O = new Float64Array(n);          // final end-of-life outflow (material)
    const s = clamp01(p.secondLife ? p.secondLife.share : 0);
    const E = Math.max(0, Math.round(p.secondLife ? p.secondLife.years : 0));

    const cache = new Map();
    for (let v = 0; v < n; v++) {
      if (M[v] === 0) continue;
      const lt = lifetimeFor(p, years[v]);
      const key = lt.t50 + '|' + lt.t90 + '|' + lt.hardAge;
      let pmf = cache.get(key);
      if (!pmf) {
        pmf = retirementPmf(weibullFromT50T90(lt.t50, lt.t90), 250, lt.hardAge);
        cache.set(key, pmf);
      }
      const mv = M[v];
      const lim = Math.min(pmf.length, n - v);
      for (let a = 0; a < lim; a++) {
        const r = mv * pmf[a];
        if (r === 0) continue;
        R1[v + a] += r;
        O[v + a] += r * (1 - s);
        if (s > 0 && v + a + E < n) O[v + a + E] += r * s;
      }
    }

    const eol = p.eol;
    const c = new Float64Array(n), e = new Float64Array(n);
    const collected = new Float64Array(n), recovered = new Float64Array(n);
    const used = new Float64Array(n), primary = new Float64Array(n), surplus = new Float64Array(n);
    const notCollected = new Float64Array(n), losses = new Float64Array(n);
    const RC = new Float64Array(n), EOLRR = new Float64Array(n), ceiling = new Float64Array(n);
    const stock = new Float64Array(n);
    let st = 0;
    for (let i = 0; i < n; i++) {
      const t = years[i];
      c[i] = clamp01(ramp(t, eol.c0, eol.c1, p.anchorYear, eol.cYear));
      e[i] = clamp01(ramp(t, eol.e0, eol.e1, p.anchorYear, eol.eYear));
      collected[i] = O[i] * c[i];
      notCollected[i] = O[i] - collected[i];
      recovered[i] = collected[i] * e[i];
      losses[i] = collected[i] - recovered[i];
      used[i] = Math.min(recovered[i], M[i]);
      primary[i] = M[i] - used[i];
      surplus[i] = recovered[i] - used[i];
      RC[i] = M[i] > 0 ? used[i] / M[i] : 0;
      EOLRR[i] = c[i] * e[i];
      ceiling[i] = M[i] > 0 ? O[i] / M[i] : 0;
      st += M[i] - O[i];
      stock[i] = st;
    }

    return {
      firstYear, lastYear, years, D, I, M, R1, O, c, e, collected, notCollected,
      recovered, losses, used, primary, surplus, RC, EOLRR, ceiling, stock,
      at(year, key) {
        const i = year - firstYear;
        return i >= 0 && i < n ? this[key][i] : NaN;
      }
    };
  }

  /* ---------- summary numbers ---------- */

  function summarize(res, opts) {
    opts = opts || {};
    const from = opts.from != null ? opts.from : 2026;
    const to = opts.to != null ? opts.to : 2050;
    const kpiYears = opts.kpiYears || [2030, 2040, 2050];
    let cumM = 0, cumUsed = 0, cumO = 0;
    for (let y = from; y <= to; y++) {
      cumM += res.at(y, 'M');
      cumUsed += res.at(y, 'used');
      cumO += res.at(y, 'O');
    }
    let halfYear = null;
    const startSearch = opts.searchFrom != null ? opts.searchFrom : 2000;
    for (let y = startSearch; y <= res.lastYear; y++) {
      if (res.at(y, 'RC') >= 0.5) { halfYear = y; break; }
    }
    let peakPrimaryYear = null, peak = -Infinity;
    for (let y = startSearch; y <= res.lastYear; y++) {
      const v = res.at(y, 'primary');
      if (v > peak + 1e-12) { peak = v; peakPrimaryYear = y; }
    }
    const kpis = kpiYears.map(y => ({
      year: y,
      RC: res.at(y, 'RC'),
      ceiling: res.at(y, 'ceiling'),
      EOLRR: res.at(y, 'EOLRR')
    }));
    return {
      from, to, kpis, cumDemand: cumM, cumRecycled: cumUsed, cumRetired: cumO,
      avoidedShare: cumM > 0 ? cumUsed / cumM : 0,
      halfYear, peakPrimaryYear
    };
  }

  /* ---------- steady-growth ceiling (for the growth x lifetime map) ---------- */

  // Under constant exponential growth g, end-of-life outflow divided by demand
  // settles at E[(1+g)^-T] over the lifetime distribution (plus the second-life delay).
  // This is the most recycled content perfect collection and recovery could deliver.
  function steadyCeiling(g, t50, t90, hardAge, s, E) {
    const pmf = retirementPmf(weibullFromT50T90(t50, t90), 250, hardAge);
    const delay = s > 0 ? Math.pow(1 + g, -(E || 0)) : 1;
    let sum = 0;
    for (let a = 0; a < pmf.length; a++) {
      if (pmf[a] === 0) continue;
      sum += pmf[a] * Math.pow(1 + g, -a) * ((1 - s) + s * delay);
    }
    return sum;
  }

  // Same quantity with continuous lifetimes (no whole-year rounding), used for the
  // smooth growth x lifetime map: the mean of (1+g)^-T over 200 Weibull quantiles.
  function steadyCeilingSmooth(g, t50, t90, s, E) {
    const w = weibullFromT50T90(t50, t90);
    const N = 200, lg = Math.log(1 + g);
    let sum = 0;
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N;
      const t = w.lambda * Math.pow(-Math.log(1 - u), 1 / w.k);
      sum += Math.exp(-lg * t);
    }
    const base = sum / N;
    s = s || 0;
    return base * ((1 - s) + s * Math.exp(-lg * (E || 0)));
  }

  // Constant growth that turns ratio N into N over L years: (1+g)^L = N.
  function growthForRatio(N, L) {
    return Math.pow(N, 1 / L) - 1;
  }

  return {
    weibullFromT50T90, weibullCdf, weibullMean, gamma, retirementPmf, ramp, seriesAt,
    buildDeployment, buildIntensity, run, summarize, steadyCeiling, steadyCeilingSmooth, growthForRatio
  };
});
