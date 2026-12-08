/*
 * 2025 mine production by country (estimates), from the U.S. Geological Survey,
 * Mineral Commodity Summaries 2026, "World mine production and reserves" tables.
 * Country ids are ISO 3166-1 numeric codes, matching the Natural Earth / world-atlas map.
 * Shares are computed against USGS's rounded world totals.
 */
window.MINERALS = [
  {
    id: 'li', symbol: 'Li', number: 3, name: 'Lithium', unit: 't', unitLong: 'metric tons of lithium content',
    world: 290000,
    url: 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-lithium.pdf',
    note: 'U.S. production is withheld by the USGS to protect company data, so the world total excludes it.',
    uses: 'Battery cathodes and electrolyte',
    countries: [
      ['Australia', '036', 92000], ['China', '156', 62000], ['Chile', '152', 56000], ['Zimbabwe', '716', 28000],
      ['Argentina', '032', 23000], ['Brazil', '076', 12000], ['Mali', '466', 9400], ['Canada', '124', 5600], ['Portugal', '620', 380]
    ],
    other: 0
  },
  {
    id: 'co', symbol: 'Co', number: 27, name: 'Cobalt', unit: 't', unitLong: 'metric tons of cobalt content',
    world: 310000,
    url: 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-cobalt.pdf',
    note: '',
    uses: 'NMC and NCA battery cathodes, superalloys',
    countries: [
      ['DR Congo', '180', 230000], ['Indonesia', '360', 44000], ['Russia', '643', 7700], ['Madagascar', '450', 3900],
      ['Australia', '036', 3700], ['Philippines', '608', 3700], ['Canada', '124', 3500], ['Papua New Guinea', '598', 2800],
      ['China', '156', 2000], ['Cuba', '192', 2000], ['Turkey', '792', 1900], ['United States', '840', 300]
    ],
    other: 9100
  },
  {
    id: 'ni', symbol: 'Ni', number: 28, name: 'Nickel', unit: 't', unitLong: 'metric tons of nickel content',
    world: 3900000,
    url: 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-nickel.pdf',
    note: '',
    uses: 'Stainless steel, NMC battery cathodes',
    countries: [
      ['Indonesia', '360', 2600000], ['Philippines', '608', 270000], ['Russia', '643', 200000], ['Canada', '124', 140000],
      ['New Caledonia', '540', 140000], ['China', '156', 120000], ['Brazil', '076', 70000], ['Australia', '036', 45000],
      ['United States', '840', 10000]
    ],
    other: 290000
  },
  {
    id: 'cu', symbol: 'Cu', number: 29, name: 'Copper', unit: 't', unitLong: 'metric tons of copper content',
    world: 23000000,
    url: 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-copper.pdf',
    note: '',
    uses: 'Wiring, generators, cables, battery current collectors',
    countries: [
      ['Chile', '152', 5300000], ['DR Congo', '180', 3200000], ['Peru', '604', 2700000], ['China', '156', 1800000],
      ['Russia', '643', 1300000], ['United States', '840', 1000000], ['Zambia', '894', 940000], ['Australia', '036', 730000],
      ['Indonesia', '360', 710000], ['Kazakhstan', '398', 710000], ['Mexico', '484', 690000], ['Canada', '124', 500000],
      ['Poland', '616', 410000], ['India', '356', 23000]
    ],
    other: 3000000
  },
  {
    id: 'ree', symbol: 'REE', number: null, name: 'Rare earths', unit: 't', unitLong: 'metric tons of rare-earth-oxide equivalent',
    world: 390000,
    url: 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-rare-earths.pdf',
    note: 'China’s figure is its production quota and excludes undocumented production. Figures for Burma (Myanmar), Thailand, Madagascar, Vietnam and Malaysia are USGS estimates from Chinese import data.',
    uses: 'NdFeB permanent magnets in wind generators and EV motors',
    countries: [
      ['China', '156', 270000], ['United States', '840', 51000], ['Australia', '036', 29000], ['Myanmar (Burma)', '104', 22000],
      ['Thailand', '764', 4800], ['India', '356', 2900], ['Madagascar', '450', 2700], ['Russia', '643', 2600],
      ['Brazil', '076', 2000], ['Nigeria', '566', 1500], ['Vietnam', '704', 150], ['Malaysia', '458', 110]
    ],
    other: 550
  },
  {
    id: 'gr', symbol: 'C', number: 6, name: 'Graphite', unit: 't', unitLong: 'metric tons of natural graphite',
    world: 1800000,
    url: 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-graphite.pdf',
    note: 'Natural graphite only; synthetic graphite, also used in battery anodes, is not included.',
    uses: 'Battery anodes, refractories',
    countries: [
      ['China', '156', 1400000], ['Madagascar', '450', 80000], ['Tanzania', '834', 75000], ['Brazil', '076', 65000],
      ['Mozambique', '508', 60000], ['Russia', '643', 25000], ['India', '356', 17000], ['Canada', '124', 8000],
      ['North Korea', '408', 8000], ['Norway', '578', 6600], ['Sri Lanka', '144', 3200], ['Turkey', '792', 2200],
      ['Ukraine', '804', 800], ['Mexico', '484', 740], ['South Korea', '410', 500], ['Vietnam', '704', 500],
      ['Austria', '040', 200], ['Germany', '276', 140]
    ],
    other: 0
  }
];

/* Case studies. Coordinates are [longitude, latitude]. */
window.CASES = [
  {
    id: 'atacama', mineral: 'li', coords: [-68.25, -23.5],
    title: 'Salar de Atacama, Chile', sub: 'Lithium brine and flamingos',
    html: 'The Salar de Atacama is the center of lithium mining in Chile’s part of the Lithium Triangle. Gutiérrez et al. combined a 30-year record of flamingo counts with satellite measures of surface water. Across the region, flamingo numbers rose and fell with water levels and food supply but showed no overall trend. In the Salar de Atacama itself, mining was negatively correlated with the abundance of two of the three flamingo species studied {gutierrez2022}. Chile mined about 56,000 t of lithium in 2025, roughly a fifth of the world total {usgs2026}.'
  },
  {
    id: 'ccz', mineral: 'ni', coords: [-125, 12], approximate: true,
    title: 'Clarion–Clipperton Zone, Pacific', sub: 'Deep-sea nodules, 44 years after a test',
    html: 'Polymetallic nodules on the abyssal seafloor between Hawaii and Mexico contain metals such as nickel and cobalt. In 1979 the Ocean Minerals Company tested a nodule collector here, at a depth of roughly 5,000 m. Jones et al. surveyed the track in 2023. Forty-four years later, many groups of animals were still reduced where nodules had been removed, although some, including sediment macrofauna and mobile deposit feeders, had begun to return. Areas reached only by the sediment plume showed limited lasting effects. The authors conclude that mining impacts in the abyss would persist for at least decades {jones2025}. The pin marks the zone, not the exact test site.'
  },
  {
    id: 'indonesia', mineral: 'ni', coords: [121.9, -2.4],
    title: 'Indonesia', sub: 'Nickel in tropical forest',
    html: 'Indonesia mined about 2.6 of the world’s 3.9 million tonnes of nickel in 2025, two-thirds of the total {usgs2026}. It is one of four countries, with Brazil, Ghana and Suriname, that account for 80% of the 3,264 km² of tropical forest cleared directly by industrial mining between 2000 and 2019 {giljum2022}. Sonter et al. estimate that keeping nickel mining out of remaining old-growth tropical forest could cut its associated biodiversity losses about tenfold {sonter2023}. Where a mine goes is a choice that can be made now, decades before recycling can make a dent.'
  },
  {
    id: 'drc', mineral: 'co', coords: [25.5, -10.7],
    title: 'Copperbelt, DR Congo', sub: 'Supply concentration',
    html: 'The Democratic Republic of the Congo mined about 230,000 t of cobalt in 2025, nearly three-quarters of the world total, and 3.2 million tonnes of copper, second only to Chile {usgs2026}. When one region supplies most of a mineral, the environmental and social conditions of that region shape the footprint of every battery that uses it.'
  }
];

/* Global figures shown under the map. */
window.GLOBAL_STATS = [
  { v: '50 million km²', html: 'of land is potentially influenced by mining. 8% of that area overlaps Protected Areas, 7% Key Biodiversity Areas and 16% Remaining Wilderness {sonter2020}.' },
  { v: '82%', html: 'of mining areas target materials needed for renewable energy production {sonter2020}.' },
  { v: '11,314 species', html: 'are threatened by mining, compared with 12,260 threatened by climate change; 1,179 face both {sonter2023}.' },
  { v: '3,264 km²', html: 'of tropical forest was lost directly to industrial mining from 2000 to 2019, 80% of it in Indonesia, Brazil, Ghana and Suriname {giljum2022}.' }
];
