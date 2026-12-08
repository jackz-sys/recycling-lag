/*
 * Product compositions.
 * Battery: Argonne GREET battery inventory (Iyer & Kelly, 2023), Table 11, 300-mile EV, 84 kWh pack.
 * Solar module: NREL PV_ICE world baseline (Ovaitt et al., 2022), grams per m2 by install year (pvice-data.js).
 * Wind turbine: IEA 15 MW offshore reference turbine (Gaertner et al., 2020).
 *
 * Recycling status codes: good = routinely recovered; warning = partly recovered / in some processes;
 * critical = rarely recovered today; none = not assessed here (no source in this project).
 */
window.TEARDOWN = {
  battery: {
    title: 'EV battery pack', sub: '84 kWh, 300-mile car (GREET)',
    energy_kWh: 84,
    variants: {
      nmc811: {
        label: 'NMC811', whkg: 196.4,
        cathode: { name: 'LiNi₀.₈Mn₀.₁Co₀.₁O₂', molar: 97.28, elements: { Li: 0.07135, Ni: 0.48271, Mn: 0.05648, Co: 0.06058 } },
        comp: [
          ['Cathode active material (NMC811)', 25.02, 'cathode'],
          ['Steel (pack casing and hardware)', 17.13, 'steel'],
          ['Graphite (anode)', 17.51, 'graphite'],
          ['Aluminium (foil and casing)', 12.20, 'al'],
          ['Copper (foil and wiring)', 7.74, 'cu'],
          ['Stainless steel', 6.83, 'steel'],
          ['Electrolyte (LiPF₆, EC, DMC)', 1.03 + 2.89 + 2.89, 'electrolyte'],
          ['Coolant (glycol)', 2.38, 'other'],
          ['Plastics (separator and parts)', 1.64 + 0.02 + 0.27, 'plastic'],
          ['Electronics (battery management)', 1.19, 'other'],
          ['Binder (PVDF)', 0.87, 'plastic'],
          ['Insulation and rubber', 0.38 + 0.01, 'other']
        ],
        lipf6: 1.03
      },
      lfp: {
        label: 'LFP', whkg: 144.0,
        cathode: { name: 'LiFePO₄', molar: 157.76, elements: { Li: 0.04400, Fe: 0.35400, P: 0.19634 } },
        comp: [
          ['Cathode active material (LFP)', 27.80, 'cathode'],
          ['Steel (pack casing and hardware)', 14.83, 'steel'],
          ['Graphite (anode)', 14.32, 'graphite'],
          ['Aluminium (foil and casing)', 12.63, 'al'],
          ['Copper (foil and wiring)', 9.77, 'cu'],
          ['Stainless steel', 6.23, 'steel'],
          ['Electrolyte (LiPF₆, EC, DMC)', 1.20 + 3.35 + 3.35, 'electrolyte'],
          ['Coolant (glycol)', 2.17, 'other'],
          ['Plastics (separator and parts)', 1.98 + 0.03 + 0.28, 'plastic'],
          ['Electronics (battery management)', 0.86, 'other'],
          ['Binder (PVDF)', 0.86, 'plastic'],
          ['Insulation and rubber', 0.33 + 0.01, 'other']
        ],
        lipf6: 1.20
      }
    },
    status: {
      cathode: { s: 'warning', label: 'Recovered in some processes', why: 'Hydrometallurgy recovers up to 93% of the lithium, nickel and cobalt {ma2025}.' },
      steel: { s: 'good', label: 'Routinely recycled', why: 'Iron, aluminium and copper are all among the 18 metals with a global end-of-life recycling rate above 50% {graedel2011}.' },
      al: { s: 'good', label: 'Routinely recycled', why: 'Iron, aluminium and copper are all among the 18 metals with a global end-of-life recycling rate above 50% {graedel2011}.' },
      cu: { s: 'good', label: 'Routinely recycled', why: 'Iron, aluminium and copper are all among the 18 metals with a global end-of-life recycling rate above 50% {graedel2011}.' },
      graphite: { s: 'none', label: 'Not assessed here', why: 'None of the studies used here report a recovery rate for anode graphite.' },
      electrolyte: { s: 'none', label: 'Not assessed here', why: 'No recovery rate in the sources used here.' },
      plastic: { s: 'none', label: 'Not assessed here', why: 'No recovery rate in the sources used here.' },
      other: { s: 'none', label: 'Not assessed here', why: 'No recovery rate in the sources used here.' }
    },
    refs: ['greet2023'],
    innovations: [
      { t: 'Hydrometallurgy', p: 'Leaching the black mass in acid recovers up to 93% of lithium, nickel and cobalt {ma2025}. Pyrometallurgy, the other established route, smelts the cells instead.' },
      { t: 'Smaller footprint than mining', p: 'Making battery-grade materials from recycled batteries can cut emissions, energy use and water use by at least 58% compared with conventional mined supply chains {machala2025}.' },
      { t: 'Electroextraction', p: 'Nth Cycle refines mined and recycled feedstocks into critical metals, including nickel and cobalt, with a modular electroextraction system {nthcycle}.' },
      { t: 'Feedstock is the real limit', p: 'China’s formal battery recycling industry ran at under half of its capacity in 2022 {liu2025}, and China would need to collect at least 84% of retired batteries to stabilize its battery-metal supply by 2060 {zhang2025}.' },
      { t: 'Changing the chemistry', p: 'LFP cathodes contain no nickel or cobalt, so a shift toward LFP cuts demand for both {xu2020;baars2021}. Compare the two packs above: the lithium per kWh barely changes.' }
    ]
  },

  pv: {
    title: 'Solar module', sub: 'Crystalline silicon, per m² or per kW (PV_ICE)',
    order: ['glass', 'aluminium_frames', 'encapsulant', 'backsheet', 'silicon', 'copper', 'silver'],
    names: {
      glass: 'Glass', aluminium_frames: 'Aluminium frame', encapsulant: 'Encapsulant (EVA)', backsheet: 'Backsheet (polymer)',
      silicon: 'Silicon (cells)', copper: 'Copper (ribbons)', silver: 'Silver (contacts)'
    },
    refs: ['ovaitt2022'],
    innovations: [
      { t: 'Mostly glass, by weight', p: 'Glass is about four-fifths of a module’s mass but not much of its value. The silver, silicon and copper worth recovering are laminated into the panel, and the economics of recycling silicon modules have historically been poor {deng2019}.' },
      { t: 'What the baseline recovers', p: 'In the PV_ICE baseline, 15% of retired modules are collected and 40% of those are recycled; recycling recovers glass, frames and some silicon, and does not target silver or copper at all {ovaitt2022}.' },
      { t: 'Thrifting', p: 'Silver use fell from about 45 g per m² in 2000 to about 2.5 g in 2025 {ovaitt2022}. Each old module returns more silver than a new one needs, which matters once enough of them retire.' }
    ]
  },

  turbine: {
    title: 'Offshore wind turbine', sub: 'IEA 15 MW reference design',
    mw: 15,
    comp: [
      ['Monopile foundation (steel)', 1318, 'steel'],
      ['Tower (steel)', 860, 'steel'],
      ['Rest of nacelle (structure, shaft, bearings, yaw)', 259.3, 'other'],
      ['Blades (composite), three', 195, 'blades'],
      ['Hub system', 190, 'other'],
      ['Generator electrical steel (laminations)', 180.95, 'steel'],
      ['Generator structural steel', 157.3, 'steel'],
      ['Permanent magnets (NdFeB)', 24.2, 'magnets'],
      ['Generator copper windings', 9.01, 'cu']
    ],
    status: {
      steel: { s: 'good', label: 'Routinely recycled', why: 'Iron and copper are both among the 18 metals with a global end-of-life recycling rate above 50% {graedel2011}.' },
      cu: { s: 'good', label: 'Routinely recycled', why: 'Iron and copper are both among the 18 metals with a global end-of-life recycling rate above 50% {graedel2011}.' },
      blades: { s: 'critical', label: 'Rarely recycled', why: 'Composite blades are hard to separate and recycling options are costly {cooperman2021}; about 43 Mt of blade waste is expected worldwide by 2050 {liubarlow2017}.' },
      magnets: { s: 'critical', label: 'Rarely recycled', why: 'Rare-earth end-of-life recycling was below 1% {binnemans2013}, and no commercial recycling of end-of-life NdFeB magnets had been identified {yang2017}.' },
      other: { s: 'none', label: 'Not assessed here', why: 'Mixed assemblies; materials not broken out in the reference design summary used here.' }
    },
    refs: ['gaertner2020'],
    innovations: [
      { t: 'Blades', p: 'About 43 million tonnes of blade waste could accumulate worldwide by 2050 {liubarlow2017}. Wind farms concentrate that waste in a few places, which makes collection easier than for rooftop solar.' },
      { t: 'Taking epoxy apart', p: 'A ruthenium-based catalyst can break the carbon–oxygen bonds in epoxy resin, recovering the resin’s building blocks and intact fibres; the method worked on a section of a real turbine blade {ahrens2023}.' },
      { t: 'Magnets', p: 'A hydrogen process recovered about 90% of the magnet powder from scrapped hard drives, and magnets remade from it kept over 90% of their original magnetic properties {walton2015}. A modern turbine generator can hold 1 to 2 t of magnet {yang2017}; this 15 MW design holds 24.2 t {gaertner2020}.' }
    ]
  }
};
