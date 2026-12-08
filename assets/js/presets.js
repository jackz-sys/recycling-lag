/*
 * Scenario presets for the recycling-lag simulator.
 * Each preset records where every parameter comes from: a dataset, a study's
 * own assumption, or an illustrative choice (labeled as such in the interface).
 * Reference keys point to entries in refs.js.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.RLPresets = factory(root.PVICE);
})(typeof self !== 'undefined' ? self : this, function (PVICE) {
  'use strict';

  const ANCHOR = 2025;

  /* ---------- PV module materials from PV_ICE ---------- */

  const PV_MATERIALS = {
    silver: { name: 'Silver', symbol: 'Ag', number: 47, unit: 't', scale: 1, digits: 0 },
    silicon: { name: 'Silicon', symbol: 'Si', number: 14, unit: 'kt', scale: 1e-3, digits: 0 },
    aluminium_frames: { name: 'Aluminium (frames)', symbol: 'Al', number: 13, unit: 'kt', scale: 1e-3, digits: 0 },
    glass: { name: 'Glass', symbol: 'SiO\u2082', number: null, unit: 'kt', scale: 1e-3, digits: 0 },
    copper: { name: 'Copper', symbol: 'Cu', number: 29, unit: 't', scale: 1, digits: 0 }
  };

  // PV_ICE gives grams per m2 of module and module efficiency (%), by install year.
  // g/m2 divided by W/m2 (efficiency x 1000 W/m2) is g/W, which equals t/MW.
  function pvIntensitySeries(material) {
    const g = PVICE.gpm2[material];
    return {
      years: PVICE.years.slice(),
      values: PVICE.years.map((y, i) => g[i] / (PVICE.eff[i] * 10))
    };
  }

  function pvRecovery(material) {
    const r = PVICE.recycling[material];
    return (r.targetPct / 100) * (r.yieldPct / 100);
  }

  function pvCohortLifetime() {
    return {
      t50: { years: PVICE.years, values: PVICE.t50 },
      t90: { years: PVICE.years, values: PVICE.t90 },
      hardAge: { years: PVICE.years, values: PVICE.life }
    };
  }

  /* ---------- shared pieces ---------- */

  // EV battery deployment: 1.2 TWh in 2025 and more than seven times the 2020 level (IEA, 2026),
  // which back-casts at about 48% a year. Growth from 2026 slows from 25% to 1% by 2040
  // (an assumption; it reaches about 3 TWh in 2030 and about 7 TWh in 2050).
  const EV_DEPLOY = { D0: 1200, gHist: 0.485, g0: 0.25, gLong: 0.01, plateauYear: 2040 };
  const EV_DEPLOY_NOTE = {
    text: '1.2 TWh of EV batteries deployed in 2025, more than 7 times 2020, so the history is back-cast at about 48% a year. Growth after 2025 slowing to 1% a year by 2040 is an assumption.',
    refs: ['iea2026'], kind: 'data + assumption'
  };
  const EV_LIFE_NOTE = {
    text: 'First-life median of 15 years, after the EV battery lifespan distribution in Xu et al. (mode 15, maximum 20 years).',
    refs: ['xu2020'], kind: 'study assumption'
  };

  const list = [
    {
      id: 'li-ev',
      symbol: 'Li', number: 3, element: 'Lithium', label: 'EV batteries',
      title: 'Lithium in electric-vehicle batteries',
      unit: { deploy: 'GWh/yr', material: 'kt Li', scale: 1e-3, digits: 0, index: false },
      anchorYear: ANCHOR,
      deploy: Object.assign({}, EV_DEPLOY),
      intensity: { I0: 90, rate: 0 },
      lifetime: { t50: 15, t90: 19 },
      secondLife: { share: 0.75, years: 10 },
      eol: { c0: 1, c1: 1, cYear: 2040, e0: 0.93, e1: 0.93, eYear: 2040 },
      notes: {
        deploy: EV_DEPLOY_NOTE,
        intensity: { text: 'About 90 t of lithium per GWh, from the GREET pack inventories for NMC811 and LFP packs (cathode plus electrolyte salt). Both chemistries need roughly the same lithium per kWh.', refs: ['greet2023'], kind: 'data' },
        lifetime: EV_LIFE_NOTE,
        secondLife: { text: '75% of retired EV batteries get a 10-year second life (e.g. stationary storage) before recycling, as in Xu et al.', refs: ['xu2020'], kind: 'study assumption' },
        eol: { text: 'Every battery collected (Xu et al. assume full collection); hydrometallurgy recovers up to 93% of the lithium (Ma et al.).', refs: ['xu2020', 'ma2025'], kind: 'idealized' }
      },
      benchmarks: [
        { kind: 'band', years: [2040, 2050], value: 0.31, label: 'Xu et al. (2020): no more than about 31% of lithium demand met by recycling through 2050', short: 'Xu 2020: at most ~31%', ref: 'xu2020' },
        { kind: 'point', year: 2040, value: 0.53, label: 'Dunn et al. (2021): retired batteries could supply 53% of lithium demand in 2040 under idealized conditions', short: 'Dunn 2021: 53%', ref: 'dunn2021' }
      ],
      story: 'Even with every battery collected, recycled lithium stays a minority of supply through 2050, because the batteries retiring now were built when the market was a fraction of its current size. Second-life use pushes the returns back another decade. Set the second-life share to zero and watch the gap to Dunn et al. narrow.'
    },
    {
      id: 'co-ev',
      symbol: 'Co', number: 27, element: 'Cobalt', label: 'EV batteries',
      title: 'Cobalt in electric-vehicle batteries, with chemistry shift',
      unit: { deploy: 'GWh/yr', material: 'index', scale: 1, digits: 0, index: true },
      anchorYear: ANCHOR,
      deploy: Object.assign({}, EV_DEPLOY, { D0: 100 }),
      intensity: { I0: 1, rate: -0.06, maxMultiple: 5, minMultiple: 0.1 },
      lifetime: { t50: 15, t90: 19 },
      secondLife: { share: 0, years: 10 },
      eol: { c0: 1, c1: 1, cYear: 2040, e0: 0.93, e1: 0.93, eYear: 2040 },
      notes: {
        deploy: Object.assign({}, EV_DEPLOY_NOTE, { text: 'Same battery deployment path as the lithium preset (IEA, 2026), shown as an index with 2025 cobalt demand = 100.' }),
        intensity: { text: 'Cobalt per kWh falls 6% a year as the market moves toward low-cobalt NMC and cobalt-free LFP cathodes (illustrative; capped at 5 times the 2025 level for old batteries). Old, cobalt-rich batteries return into a market that needs less cobalt.', refs: ['xu2020', 'baars2021'], kind: 'illustrative' },
        lifetime: EV_LIFE_NOTE,
        secondLife: { text: 'No second life, so every retired battery goes straight to recycling, as in idealized circularity estimates.', refs: ['dunn2021'], kind: 'idealized' },
        eol: { text: 'Full collection and up to 93% recovery by hydrometallurgy.', refs: ['ma2025'], kind: 'idealized' }
      },
      benchmarks: [
        { kind: 'point', year: 2040, value: 0.60, label: 'Dunn et al. (2021): 60% of cobalt demand in 2040 under idealized conditions', short: 'Dunn 2021: 60%', ref: 'dunn2021' },
        { kind: 'point', year: 2040, value: 0.85, label: 'Dunn et al. (2021): up to 85% in 2040 if NMC811 (low cobalt) dominates', short: 'Dunn 2021, NMC811: 85%', ref: 'dunn2021' }
      ],
      story: 'Here the gap closes faster than for lithium. Falling cobalt per kWh means each retired battery carries more cobalt than a new one needs, which is the effect Dunn et al. found for a market dominated by NMC811. Set the intensity change to 0% to see the difference chemistry makes.'
    },
    {
      id: 'nd-wind',
      symbol: 'Nd', number: 60, element: 'Neodymium', label: 'Wind magnets',
      title: 'Neodymium in wind-turbine permanent magnets',
      unit: { deploy: 'index', material: 'index', scale: 1, digits: 0, index: true },
      anchorYear: ANCHOR,
      deploy: { D0: 100, gHist: 0.12, g0: 0.06, gLong: 0.02, plateauYear: 2040 },
      intensity: { I0: 1, rate: 0 },
      lifetime: { t50: 22, t90: 28 },
      secondLife: { share: 0, years: 0 },
      eol: { c0: 0.01, c1: 0.8, cYear: 2040, e0: 0.9, e1: 0.9, eYear: 2040 },
      notes: {
        deploy: { text: 'Growth of magnet demand from direct-drive turbines is illustrative: 12% a year historically, slowing from 6% to 2% by 2040. Shown as an index with 2025 demand = 100.', refs: [], kind: 'illustrative' },
        intensity: { text: 'Constant magnet mass per unit of capacity. A modern turbine generator can hold 1 to 2 t of NdFeB magnet, about 31 to 32% rare earths by weight.', refs: ['yang2017'], kind: 'data' },
        lifetime: { text: 'Median 22 years: turbines are designed for about 20 years and their magnets last 20 to 30 years.', refs: ['cooperman2021', 'yang2017'], kind: 'study range' },
        secondLife: { text: 'No second life.', refs: [], kind: 'assumption' },
        eol: { text: 'Rare-earth end-of-life recycling was under 1% (Binnemans et al.); collection rising to 80% by 2040 is a policy scenario. Hydrogen processing recovered about 90% of magnet powder from scrap hard drives (Walton et al.).', refs: ['binnemans2013', 'walton2015'], kind: 'data + scenario' }
      },
      benchmarks: [
        { kind: 'point', year: 2012, value: 0.01, label: 'Binnemans et al. (2013): rare-earth recycling below 1%', short: 'Binnemans 2013: <1%', ref: 'binnemans2013', metric: 'EOLRR' }
      ],
      story: 'Magnets are the clearest case where technology is not the bottleneck: the hydrogen process already works in the lab. With 20 to 30 year lifetimes, the turbines that could feed a magnet recycling industry mostly have not retired yet, so even an aggressive collection policy only matters after 2040.'
    },
    {
      id: 'pv',
      symbol: 'Ag', number: 47, element: 'Silver', label: 'Solar modules',
      title: 'Solar PV module materials (PV_ICE data)',
      material: 'silver',
      unit: { deploy: 'MW/yr', material: 't', scale: 1, digits: 0, index: false },
      anchorYear: ANCHOR,
      deploy: { D0: 698000, gHist: 0.30, g0: 0.10, gLong: 0, plateauYear: 2040 },
      intensity: { series: null },
      lifetime: { t50: 31, t90: 36, cohort: null, override: false },
      secondLife: { share: 0, years: 0 },
      eol: { c0: 0.06, c1: 0.06, cYear: 2040, e0: 0, e1: 0, eYear: 2040 },
      notes: {
        deploy: { text: 'About 698 GW of PV installed in 2025 and about 2,974 GW cumulative (IEA PVPS). A constant 30% a year history reproduces that cumulative total. Growth after 2025 slowing from 10% to 0% by 2040 is an assumption.', refs: ['ieapvps2026'], kind: 'data + assumption' },
        intensity: { text: 'Material per MW by install year from the PV_ICE world baseline: grams per m2 of module divided by module efficiency. Silver per m2 fell from about 45 g in 2000 to about 2.5 g in 2025.', refs: ['ovaitt2022'], kind: 'data' },
        lifetime: { text: 'PV_ICE cohort reliability: median failure age 31 years (T90 36) and a 25-year project life for 2000 to 2019 modules; 40 years (T90 44) and 35-year projects from 2020. Moving a lifetime slider replaces this with one distribution for every cohort.', refs: ['ovaitt2022'], kind: 'data' },
        secondLife: { text: 'No resale or reuse (PV_ICE baseline).', refs: ['ovaitt2022'], kind: 'data' },
        eol: { text: 'PV_ICE baseline: 15% of retired modules are collected and 40% of those are recycled (6% overall). Recovery is the PV_ICE material target times process yield; the baseline does not target silver or copper at all.', refs: ['ovaitt2022', 'deng2019'], kind: 'data' }
      },
      benchmarks: [],
      story: 'Solar is the extreme case. Lifetimes of 25 to 35 years and a market that grew about 30% a year mean the modules retiring now were built when the industry was tiny. For silver there is a twist: old modules used far more silver per watt, so each one returns more than a new one needs, but there are still too few of them.'
    },
    {
      id: 'fe-steel',
      symbol: 'Fe', number: 26, element: 'Iron', label: 'Steel',
      title: 'Steel, a mature material (after Pauliuk et al., 2013)',
      unit: { deploy: 'index', material: 'index', scale: 1, digits: 0, index: true },
      anchorYear: ANCHOR,
      deploy: { D0: 100, gHist: 0.033, g0: 0.01, gLong: 0, plateauYear: 2050 },
      intensity: { I0: 1, rate: 0 },
      lifetime: { t50: 40, t90: 75 },
      secondLife: { share: 0, years: 0 },
      eol: { c0: 0.85, c1: 0.85, cYear: 2040, e0: 0.9, e1: 0.9, eYear: 2040 },
      notes: {
        deploy: { text: 'Illustrative: about 3.3% a year historical growth, slowing to zero by 2050 as in-use stocks saturate, the mechanism Pauliuk et al. model. Shown as an index with 2025 demand = 100.', refs: ['pauliuk2013'], kind: 'illustrative' },
        intensity: { text: 'Constant.', refs: [], kind: 'assumption' },
        lifetime: { text: 'Broad lifetimes (median 40 years, T90 75) for buildings, infrastructure and machinery. Illustrative.', refs: [], kind: 'illustrative' },
        secondLife: { text: 'No second life.', refs: [], kind: 'assumption' },
        eol: { text: '85% collection and 90% recovery (illustrative). Iron is one of only 18 metals with an end-of-life recycling rate above 50% (Graedel et al.). Copper contamination limits how much scrap can return to high-grade steel (Daehn et al.).', refs: ['graedel2011', 'daehn2017'], kind: 'illustrative' }
      },
      benchmarks: [
        { kind: 'band', years: [2050, 2060], value: 0.5, label: 'Pauliuk et al. (2013): secondary steel may overtake primary production between 2050 and 2060', short: 'Pauliuk 2013: secondary overtakes primary', ref: 'pauliuk2013' }
      ],
      story: 'Steel shows what a mature material looks like. Growth has slowed and a century of stock is retiring, so recycled supply is already large and can overtake mining once demand stops growing. The chemistry was never the issue; the timing was.'
    },
    {
      id: 'thought',
      symbol: '10×', number: null, element: 'Thought experiment', label: '10× in 25 years',
      title: 'The thought experiment: ten times the panels, 25 years apart',
      unit: { deploy: 'index', material: 'index', scale: 1, digits: 0, index: true },
      anchorYear: ANCHOR,
      deploy: { D0: 100, gHist: 0.0965, g0: 0.0965, gLong: 0.0965, plateauYear: 2026 },
      intensity: { I0: 1, rate: 0 },
      lifetime: { t50: 25, t90: 25.8 },
      secondLife: { share: 0, years: 0 },
      eol: { c0: 1, c1: 1, cYear: 2040, e0: 1, e1: 1, eYear: 2040 },
      notes: {
        deploy: { text: 'Constant 9.65% a year growth, which multiplies yearly installs by 10 every 25 years. With growth above about 1% a year, recycling mainly delays depletion (Grosse).', refs: ['grosse2010'], kind: 'thought experiment' },
        intensity: { text: 'Same material in every panel.', refs: [], kind: 'thought experiment' },
        lifetime: { text: 'Every panel lasts 25 years.', refs: ['deng2019'], kind: 'thought experiment' },
        secondLife: { text: 'No second life.', refs: [], kind: 'thought experiment' },
        eol: { text: 'Perfect collection and perfect recovery.', refs: [], kind: 'thought experiment' }
      },
      benchmarks: [
        { kind: 'band', years: [2000, 2070], value: 0.1, label: 'Analytic ceiling: (1 + g)^-L = 1/10', short: 'Ceiling 1/10', ref: 'grosse2010' }
      ],
      story: 'If we build ten times as many panels this year as 25 years ago, perfect recycling of every old panel still covers only a tenth of what the new ones need. Drag growth toward 1% a year to see why Grosse put the threshold there.'
    }
  ];

  function attachPV(p, material) {
    p.material = material;
    const m = PV_MATERIALS[material];
    p.symbol = m.symbol;
    p.number = m.number;
    p.element = m.name;
    p.unit = Object.assign({}, p.unit, { material: m.unit, scale: m.scale, digits: m.digits });
    p.intensity = { series: pvIntensitySeries(material) };
    p.lifetime = { t50: 31, t90: 36, cohort: pvCohortLifetime(), override: false };
    const rec = pvRecovery(material);
    p.eol = Object.assign({}, p.eol, { e0: rec, e1: rec });
    return p;
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function get(id, opts) {
    const base = list.find(p => p.id === id);
    if (!base) return null;
    const p = clone(base);
    if (id === 'pv' && PVICE) attachPV(p, (opts && opts.material) || 'silver');
    return p;
  }

  return { list, get, PV_MATERIALS, pvIntensitySeries, pvRecovery, attachPV, ANCHOR };
});
