/* Mining & biodiversity map: USGS 2025 production choropleth, CI hotspots, case studies. */
(function () {
  'use strict';
  const RL = window.RL, d3 = window.d3, topojson = window.topojson;
  const $ = s => document.querySelector(s);
  const MIN = window.MINERALS, CASES = window.CASES;

  let mineral = MIN[0];
  let activeCase = null;
  let showHotspots = true;
  const world = topojson.feature(window.WORLD_110M, window.WORLD_110M.objects.countries);
  world.features = world.features.filter(f => f.id !== '010' && f.id !== '260');
  const hotspots = topojson.feature(window.HOTSPOTS_TOPO, window.HOTSPOTS_TOPO.objects[Object.keys(window.HOTSPOTS_TOPO.objects)[0]]);

  const cite = html => RL.citeText(html);
  const share = (t, m) => t / m.world;

  function prodMap(m) {
    const mp = new Map();
    m.countries.forEach(([name, id, t]) => mp.set(id, { name, t }));
    return mp;
  }

  /* ---------- mineral tiles ---------- */
  function buildTiles() {
    const box = $('#mineralTiles');
    MIN.forEach(m => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tile' + (m.symbol.length > 2 ? ' wide' : '');
      b.setAttribute('role', 'radio');
      b.dataset.id = m.id;
      b.innerHTML = `<span class="z">${m.number || ''}</span><span class="sym">${m.symbol}</span><span class="nm">${m.name}</span>`;
      b.addEventListener('click', () => { setMineral(m.id); history.replaceState(null, '', '#' + m.id); });
      box.appendChild(b);
    });
    box.addEventListener('keydown', e => {
      if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
      const tiles = [...box.querySelectorAll('.tile')];
      const i = tiles.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      const j = (i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + tiles.length) % tiles.length;
      tiles[j].focus(); tiles[j].click();
    });
  }

  function setMineral(id) {
    mineral = MIN.find(m => m.id === id) || MIN[0];
    document.querySelectorAll('#mineralTiles .tile').forEach(t => {
      const on = t.dataset.id === mineral.id;
      t.setAttribute('aria-checked', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
    render();
  }

  /* ---------- color ---------- */
  function colorScale() {
    const C = RL.colors();
    const lo = C.dark ? '#3a2f1f' : '#f8e7cc', hi = C.dark ? '#f6b866' : '#6b3a02';
    const s = d3.scaleSequentialSqrt(d3.interpolateLab(lo, hi)).domain([0, 0.8]).clamp(true);
    return s;
  }

  /* ---------- map ---------- */
  function renderMap() {
    const C = RL.colors();
    const el = $('#map');
    const w = Math.max(300, el.clientWidth);
    const proj = d3.geoEqualEarth().rotate([-10, 0]);
    proj.fitWidth(w, { type: 'Sphere' });
    const path = d3.geoPath(proj);
    const [[, y0], [, y1]] = path.bounds({ type: 'Sphere' });
    const h = Math.ceil(y1 - y0) + 2;
    const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('width', w).attr('height', h).attr('role', 'img');
    svg.selectAll('*').remove();
    const defs = svg.append('defs');
    const pat = defs.append('pattern').attr('id', 'hatch').attr('patternUnits', 'userSpaceOnUse').attr('width', 5).attr('height', 5).attr('patternTransform', 'rotate(45)');
    pat.append('line').attr('x1', 0).attr('y1', 0).attr('x2', 0).attr('y2', 5).attr('stroke', C.flamingo).attr('stroke-width', 1.4).attr('stroke-opacity', 0.75);
    svg.append('path').datum({ type: 'Sphere' }).attr('class', 'sphere').attr('d', path).attr('fill', C.surface2).attr('stroke', C.rule);
    svg.append('path').datum(d3.geoGraticule10()).attr('class', 'graticule').attr('d', path).attr('stroke', C.grid).attr('fill', 'none');

    const pm = prodMap(mineral);
    const color = colorScale();
    const none = C.dark ? '#26323a' : '#dfe5e6';
    svg.append('g').selectAll('path').data(world.features).join('path')
      .attr('class', 'country').attr('d', path)
      .attr('fill', d => { const p = pm.get(d.id); return p && p.t > 0 ? color(share(p.t, mineral)) : none; })
      .attr('stroke', C.surface).attr('stroke-width', 0.5)
      .on('pointermove', (ev, d) => {
        d3.select(ev.currentTarget).attr('stroke', C.ink).attr('stroke-width', 1.2).raise();
        const p = pm.get(d.id);
        RL.tip.show(ev.clientX, ev.clientY, p ? {
          title: p.name,
          rows: [{ color: color(share(p.t, mineral)), kind: 'box', value: RL.fmt(p.t, 0) + ' t', name: `${mineral.name}, 2025` }],
          foot: `${RL.pct(share(p.t, mineral), 1)} of world mine production`
        } : { title: d.properties.name, rows: [], foot: `No ${mineral.name.toLowerCase()} mine production listed by the USGS` });
      })
      .on('pointerleave', ev => { d3.select(ev.currentTarget).attr('stroke', C.surface).attr('stroke-width', 0.5); RL.tip.hide(); });

    if (showHotspots) {
      svg.append('g').attr('pointer-events', 'none').selectAll('path').data(hotspots.features).join('path')
        .attr('class', 'hotspot').attr('d', path).attr('fill', 'url(#hatch)').attr('stroke', C.flamingo).attr('stroke-width', 0.8).attr('stroke-opacity', 0.85);
    }

    // Case-study pins
    const pins = svg.append('g');
    CASES.forEach(c => {
      const [px, py] = proj(c.coords);
      const g = pins.append('g').attr('class', 'pin' + (activeCase === c.id ? ' active' : '')).attr('transform', `translate(${px},${py})`)
        .attr('tabindex', 0).attr('role', 'button').attr('aria-label', `${c.title}: ${c.sub}`).style('cursor', 'pointer');
      g.append('circle').attr('class', 'hit').attr('r', 13).attr('fill', 'transparent');
      g.append('circle').attr('class', 'dot').attr('r', activeCase === c.id ? 7 : 6)
        .attr('fill', activeCase === c.id ? C.ink : C.flamingo).attr('stroke', C.surface).attr('stroke-width', 2);
      if (w > 640 || activeCase === c.id) {
        const left = px > w * 0.72;
        g.append('text').attr('x', left ? -11 : 11).attr('y', 0).attr('dy', '0.32em').attr('text-anchor', left ? 'end' : 'start')
          .attr('fill', C.ink).style('paint-order', 'stroke').attr('stroke', C.surface).attr('stroke-width', 3).attr('stroke-linejoin', 'round')
          .style('font-size', '12px').style('font-weight', 650).text(c.title.split(',')[0]);
      }
      const act = () => selectCase(c.id, true);
      g.on('click', act).on('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); act(); } })
        .on('pointermove', ev => RL.tip.show(ev.clientX, ev.clientY, { title: c.title, rows: [], foot: c.sub + (c.approximate ? ' (approximate location)' : '') }))
        .on('pointerleave', () => RL.tip.hide());
    });
    const top = mineral.countries.slice().sort((a, b) => b[2] - a[2])[0];
    svg.attr('aria-label', `World map of 2025 ${mineral.name.toLowerCase()} mine production by country. ${top[0]} is the largest producer with ${RL.pct(share(top[2], mineral))} of the world total.${showHotspots ? ' Biodiversity hotspots are hatched.' : ''}`);
    renderLegend(color, none);
  }

  function renderLegend(color, none) {
    const C = RL.colors();
    const box = $('#mapLegend');
    box.textContent = '';
    // Gradient bar for the share scale
    const wrap = document.createElement('div');
    const w = 220, h = 10;
    const svg = d3.select(wrap).append('svg').attr('width', w + 20).attr('height', 34).attr('aria-hidden', 'true');
    const id = 'lg-' + mineral.id;
    const lg = svg.append('defs').append('linearGradient').attr('id', id);
    // The color scale is square-root, so the key is drawn on the same square-root axis.
    d3.range(0, 1.0001, 0.1).forEach(t => lg.append('stop').attr('offset', t).attr('stop-color', color(0.8 * t * t)));
    svg.append('rect').attr('x', 4).attr('y', 4).attr('width', w).attr('height', h).attr('rx', 2).attr('fill', `url(#${id})`);
    [0, 0.05, 0.2, 0.45, 0.8].forEach(v => {
      const x = 4 + w * Math.sqrt(v / 0.8);
      svg.append('line').attr('x1', x).attr('x2', x).attr('y1', 4 + h).attr('y2', 4 + h + 4).attr('stroke', C.axis);
      svg.append('text').attr('x', x).attr('y', 30).attr('text-anchor', v === 0 ? 'start' : v === 0.8 ? 'end' : 'middle').style('font-size', '11px').attr('fill', C.ink2).text(Math.round(v * 100) + '%' + (v === 0.8 ? '+' : ''));
    });
    const lab = document.createElement('div');
    lab.innerHTML = `<div style="font-size:.75rem;color:var(--ink-2)">Share of world mine production, 2025</div>`;
    lab.appendChild(wrap);
    box.appendChild(lab);
    const key = (html) => { const s = document.createElement('span'); s.className = 'key'; s.style.display = 'inline-flex'; s.style.alignItems = 'center'; s.style.gap = '7px'; s.innerHTML = html; box.appendChild(s); };
    key(`<span class="sw" style="width:14px;height:10px;border-radius:2px;display:inline-block;background:${none}"></span>None listed`);
    if (showHotspots) key(`<svg width="16" height="12" aria-hidden="true"><rect x="0.5" y="0.5" width="15" height="11" rx="2" fill="url(#hatch)" stroke="${C.flamingo}"/></svg>Biodiversity hotspot`);
    key(`<span class="dot" style="width:10px;height:10px;border-radius:50%;display:inline-block;background:${C.flamingo}"></span>Case study`);
  }

  /* ---------- producers panel ---------- */
  function renderProducers() {
    const C = RL.colors();
    const m = mineral;
    const rows = m.countries.slice().sort((a, b) => b[2] - a[2]);
    const shares = rows.map(r => share(r[2], m));
    const top3 = d3.sum(shares.slice(0, 3));
    const hhi = d3.sum(shares, s => (100 * s) ** 2);
    $('#prodH').textContent = `Top ${m.name.toLowerCase()} producers, 2025`;
    $('#prodSub').innerHTML = `World mine production: ${RL.fmt(m.world, 0)} ${m.unitLong} ${RL.citeList(['usgs2026'])}. ${m.note}`;
    const conc = $('#conc');
    conc.innerHTML = '';
    [['Largest producer', RL.pct(shares[0]), rows[0][0]], ['Top three', RL.pct(top3), 'of world output'], ['Concentration (HHI)', RL.fmt(hhi, 0), hhi > 2500 ? 'Highly concentrated' : hhi > 1500 ? 'Moderately concentrated' : 'Unconcentrated']]
      .forEach(([k, v, s]) => {
        const d = document.createElement('div'); d.className = 'stat';
        d.innerHTML = '<div class="k"></div><div class="v"></div><div class="s"></div>';
        d.querySelector('.k').textContent = k; d.querySelector('.v').textContent = v; d.querySelector('.s').textContent = s;
        conc.appendChild(d);
      });
    const box = $('#prodBars');
    box.textContent = '';
    const shown = rows.slice(0, 8);
    const rest = rows.slice(8).reduce((a, r) => a + r[2], 0) + (m.other || 0);
    const items = shown.map(r => ({ name: r[0], t: r[2] }));
    if (rest > 0) items.push({ name: 'All other countries', t: rest, other: true });
    const max = d3.max(items, d => d.t);
    items.forEach(it => {
      const row = document.createElement('div');
      row.className = 'hbar';
      row.tabIndex = 0;
      row.innerHTML = `<span class="hbar-label"></span><span class="hbar-track"><span class="hbar-fill"></span></span><span class="hbar-val"></span>`;
      row.querySelector('.hbar-label').textContent = it.name;
      const fill = row.querySelector('.hbar-fill');
      fill.style.width = (100 * it.t / max) + '%';
      fill.style.background = it.other ? C.axis : C.mined;
      row.querySelector('.hbar-val').textContent = RL.pct(share(it.t, m), share(it.t, m) < 0.1 ? 1 : 0);
      const show = ev => {
        const r = ev.type === 'focus' ? row.getBoundingClientRect() : null;
        RL.tip.show(r ? r.right - 40 : ev.clientX, r ? r.top : ev.clientY, { title: it.name, rows: [{ color: fill.style.background, kind: 'box', value: RL.fmt(it.t, 0) + ' t', name: m.name + ', 2025' }], foot: RL.pct(share(it.t, m), 1) + ' of world mine production' });
      };
      row.addEventListener('pointermove', show); row.addEventListener('focus', show);
      row.addEventListener('pointerleave', () => RL.tip.hide()); row.addEventListener('blur', () => RL.tip.hide());
      box.appendChild(row);
    });
    const tbl = $('#prodTable');
    RL.renderTable(tbl, [
      { label: 'Country', value: r => r[0] },
      { label: `Mine production 2025 (${m.unit})`, value: r => RL.fmt(r[2], 0) },
      { label: 'Share of world', value: r => RL.pct(share(r[2], m), 1) }
    ], rows.concat(m.other ? [['Other countries', '', m.other]] : []), `${m.name} mine production by country, 2025`);
  }

  /* ---------- cases ---------- */
  function buildCases() {
    const ul = $('#cases');
    CASES.forEach(c => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'case-btn'; b.dataset.id = c.id;
      b.setAttribute('aria-pressed', 'false');
      b.innerHTML = '<span class="t"></span><span class="s"></span>';
      b.querySelector('.t').textContent = c.title; b.querySelector('.s').textContent = c.sub;
      b.addEventListener('click', () => selectCase(c.id, false));
      li.appendChild(b); ul.appendChild(li);
    });
  }
  function selectCase(id, fromMap) {
    activeCase = id;
    const c = CASES.find(x => x.id === id);
    document.querySelectorAll('.case-btn').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id ? 'true' : 'false'));
    const det = $('#caseDetail');
    det.innerHTML = `<h3></h3><div class="prose"><p>${cite(c.html)}</p></div>`;
    det.querySelector('h3').textContent = c.title;
    if (c.mineral && c.mineral !== mineral.id) setMineral(c.mineral); else renderMap();
    if (fromMap) det.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
  }

  function renderGlobal() {
    const box = $('#globalStats');
    window.GLOBAL_STATS.forEach(s => {
      const d = document.createElement('div');
      d.className = 'gstat';
      d.innerHTML = `<div class="v"></div><p>${cite(s.html)}</p>`;
      d.querySelector('.v').textContent = s.v;
      box.appendChild(d);
    });
  }

  function render() {
    $('#mapH').textContent = `${mineral.name}: who mines it`;
    $('#mapSub').textContent = `Mine production by country, 2025 estimates. Used in: ${mineral.uses}.`;
    renderMap();
    renderProducers();
  }

  function init() {
    buildTiles();
    buildCases();
    renderGlobal();
    const fromHash = (location.hash || '').replace('#', '');
    setMineral(MIN.some(m => m.id === fromHash) ? fromHash : 'li');
    // Open the case study that matches the starting mineral, so the panel is never empty.
    const first = CASES.find(c => c.mineral === mineral.id) || CASES[0];
    selectCase(first.id, false);
    $('#hsToggle').addEventListener('change', e => { showHotspots = e.target.checked; renderMap(); });
    RL.onResize($('#map'), () => renderMap());
    RL.onTheme(render);
    window.addEventListener('hashchange', () => { const h = location.hash.replace('#', ''); if (MIN.some(m => m.id === h)) setMineral(h); });
    const ex = document.querySelector('[data-export="map"]');
    if (ex) ex.addEventListener('click', () => RL.withLightTheme(() => RL.exportPNG(document.querySelector('#map svg'), {
      filename: `mine-production-${mineral.id}-2025`,
      title: `${mineral.name} mine production by country, 2025`,
      subtitle: `Share of world total${showHotspots ? '; hatched areas are biodiversity hotspots' : ''}`,
      source: 'Data: USGS Mineral Commodity Summaries 2026; Conservation International hotspots (2011); Natural Earth. Figure: The Recycling Lag (J. Zawadzki, 2026), jackz-sys.github.io/recycling-lag.'
    })));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
