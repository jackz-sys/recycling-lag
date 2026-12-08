# The Recycling Lag

Interactive companion to the research paper *Can Renewable Energy Technologies Become Truly Renewable? Recycling, Mineral Demand, and Mining Threats to Biodiversity* (Jack Zawadzki, Tulane University, December 2026).

**Live site: https://jackz-sys.github.io/recycling-lag/**

Recycled supply can only come from products that have retired, and what retires today was built one product lifetime ago. These tools make that lag visible and connect it to where the minerals are mined.

## The three tools

| Page | What it does |
| --- | --- |
| `simulator.html` | Cohort material-flow model. Six presets (lithium and cobalt in EV batteries, neodymium in wind magnets, five solar module materials from NREL PV_ICE, steel, and the paper's 10x-in-25-years thought experiment). Every parameter is adjustable; published results (Xu et al. 2020, Dunn et al. 2021, Pauliuk et al. 2013) are plotted for comparison. Scenarios can be shared by link and every chart exports as a PNG. |
| `teardown.html` | Material breakdowns of an 84 kWh EV battery pack (NMC811 and LFP, Argonne GREET), a crystalline-silicon solar module by install year (PV_ICE) and the IEA 15 MW offshore reference turbine, with recycling status and sources for each part. |
| `map.html` | 2025 mine production by country for lithium, cobalt, nickel, copper, rare earths and graphite (USGS Mineral Commodity Summaries 2026), Conservation International's 35 biodiversity hotspots, and case studies (Salar de Atacama, Clarion-Clipperton Zone, Indonesia, DR Congo). |

`sources.html` documents the model equations, the data behind each tool and the full reference list.

## Running it

It is a static site with no build step and no external requests. Either open `index.html` directly in a browser, or serve the folder:

```
python3 -m http.server 8000
```

and visit http://localhost:8000.

## Publishing on GitHub Pages

1. Create a public repository and upload the contents of this folder (keep the folder structure, including the empty `.nojekyll` file).
2. In the repository, open **Settings > Pages**, choose **Deploy from a branch**, select the `main` branch and the `/ (root)` folder, and save.
3. The site appears at `https://<username>.github.io/<repository>/` within a minute or two.

## Model checks

```
node tests/model.test.js
```

Checks the lifetime distribution, mass balance for every preset, the thought experiment's 10% ceiling, the steady-growth formula, the lithium preset against Xu et al. (2020), and the solar back-cast against IEA PVPS's cumulative capacity.

## Layout

```
index.html, simulator.html, teardown.html, map.html, sources.html
assets/css/site.css
assets/js/model.js          cohort material-flow model (also used by the tests)
assets/js/presets.js        scenario presets with a source for every parameter
assets/js/pvice-data.js     NREL PV_ICE world baseline, 1995-2050
assets/js/map-data.js       USGS 2025 production tables and case studies
assets/js/teardown-data.js  product compositions
assets/js/refs.js           reference list
assets/geo/                 Natural Earth countries and CI hotspots (TopoJSON)
assets/vendor/              D3 and topojson-client
assets/fonts/               Archivo and Source Serif 4
tests/model.test.js
```

## Data and licenses

- U.S. Geological Survey, *Mineral Commodity Summaries 2026* (public domain).
- IEA, *Global EV Outlook 2026*; IEA PVPS, *Snapshot of Global PV Markets 2026*.
- NREL PV_ICE baseline data (Ovaitt et al., 2022, iScience 25:103488; github.com/NREL/PV_ICE).
- Argonne National Laboratory GREET battery inventory (Iyer & Kelly, 2023).
- IEA Wind 15 MW offshore reference turbine (Gaertner et al., 2020, NREL/TP-5000-75698).
- Conservation International biodiversity hotspots (2011), GeoJSON by R. Page (github.com/rdmpage/biodiversity-hotspots), simplified for the web.
- Natural Earth country boundaries via the world-atlas package (public domain).
- D3 and topojson-client (ISC license); Archivo and Source Serif 4 (SIL Open Font License). License texts are in `assets/vendor/` and `assets/fonts/`.
