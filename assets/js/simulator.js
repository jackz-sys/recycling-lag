/* Recycling-lag simulator: controls, charts, flow diagram, growth x lifetime map. */
(function () {
  'use strict';
  const RL = window.RL, M = window.RLModel, P = window.RLPresets, d3 = window.d3;
  const $ = s => document.querySelector(s);
  const X0 = 2000, X1 = 2070, ANCHOR = 2025;

  let preset = null;      // pristine copy of the active preset
  let params = null;      // working copy edited by the controls
  let result = null;
  let flowYear = 2040;
  let flowMode = 'share';

  /* ---------------- control schema ---------------- */
  const pctFmt = v => RL.fmt(100 * v, 1).replace(/\.0$/, '') + '%';
  const yrFmt = v => String(Math.round(v));
  const SCHEMA = [
    { id: 'deploy', title: 'Deployment', note: 'deploy', items: [
      { key: 'g0', label: 'Growth from 2026', path: ['deploy', 'g0'], min: -0.05, max: 0.4, step: 0.005, fmt: pctFmt },
      { key: 'gL', label: 'Long-run growth', path: ['deploy', 'gLong'], min: -0.05, max: 0.15, step: 0.005, fmt: pctFmt },
      { key: 'py', label: 'Growth reaches long-run rate by', path: ['deploy', 'plateauYear'], min: 2026, max: 2080, step: 1, fmt: yrFmt },
      { key: 'gh', label: 'Historical growth (back-cast)', path: ['deploy', 'gHist'], min: 0, max: 0.6, step: 0.005, fmt: pctFmt }
    ] },
    { id: 'intensity', title: 'Material per unit', note: 'intensity', items: [
      { key: 'r', label: 'Change per year, by build year', path: ['intensity', 'rate'], min: -0.12, max: 0.05, step: 0.005, fmt: pctFmt, hideIf: p => !!p.intensity.series }
    ] },
    { id: 'lifetime', title: 'Lifetime', note: 'lifetime', items: [
      { key: 't50', label: 'Median age at retirement', path: ['lifetime', 't50'], min: 3, max: 60, step: 1, fmt: v => v + ' yr' },
      { key: 't90', label: '90% retired by', path: ['lifetime', 't90'], min: 4, max: 90, step: 0.5, fmt: v => RL.fmt(v, 1) + ' yr' }
    ] },
    { id: 'secondLife', title: 'Second life', note: 'secondLife', items: [
      { key: 's', label: 'Share reused before recycling', path: ['secondLife', 'share'], min: 0, max: 1, step: 0.05, fmt: pctFmt },
      { key: 'E', label: 'Extra years in second life', path: ['secondLife', 'years'], min: 0, max: 20, step: 1, fmt: v => v + ' yr' }
    ] },
    { id: 'eol', title: 'End of life', note: 'eol', items: [
      { key: 'c0', label: 'Collected for recycling, 2025', path: ['eol', 'c0'], min: 0, max: 1, step: 0.01, fmt: pctFmt },
      { key: 'c1', label: 'Collection target', path: ['eol', 'c1'], min: 0, max: 1, step: 0.01, fmt: pctFmt },
      { key: 'cy', label: 'Collection target year', path: ['eol', 'cYear'], min: 2026, max: 2070, step: 1, fmt: yrFmt },
      { key: 'e0', label: 'Material recovered, 2025', path: ['eol', 'e0'], min: 0, max: 1, step: 0.01, fmt: pctFmt },
      { key: 'e1', label: 'Recovery target', path: ['eol', 'e1'], min: 0, max: 1, step: 0.01, fmt: pctFmt },
      { key: 'ey', label: 'Recovery target year', path: ['eol', 'eYear'], min: 2026, max: 2070, step: 1, fmt: yrFmt }
    ] }
  ];
  const ALL_ITEMS = SCHEMA.flatMap(g => g.items);
  const getPath = (o, path) => path.reduce((a, k) => (a == null ? a : a[k]), o);
  const setPath = (o, path, v) => { let a = o; for (let i = 0; i < path.length - 1; i++) a = a[path[i]]; a[path[path.length - 1]] = v; };

  /* ---------------- presets ---------------- */
  function buildTiles() {
    const box = $('#presetTiles');
    P.list.forEach(p => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tile' + (p.symbol.length > 2 ? ' wide' : '');
      b.setAttribute('role', 'radio');
      b.dataset.id = p.id;
      b.innerHTML = `<span class="z">${p.number || ''}</span><span class="sym">${p.symbol}</span><span><span class="nm">${p.element}</span><br><span class="app">${p.label}</span></span>`;
      b.setAttribute('aria-label', `${p.title}`);
      b.addEventListener('click', () => { loadPreset(p.id); writeHash(); });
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

  function loadPreset(id, material) {
    preset = P.get(id, { material });
    params = JSON.parse(JSON.stringify(preset));
    document.querySelectorAll('#presetTiles .tile').forEach(t => {
      const on = t.dataset.id === id;
      t.setAttribute('aria-checked', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (id === 'pv' && on) {
        t.querySelector('.sym').textContent = preset.symbol;
        t.querySelector('.z').textContent = preset.number || '';
        t.querySelector('.nm').textContent = preset.element;
      }
    });
    $('#presetTitle').textContent = preset.title;
    const storyEl = $('#presetStory');
    let story = preset.story;
    if (id === 'pv') story += ' PV_ICE also assumes modules installed from 2020 stay in service 35 years instead of 25, so retirements dip in the late 2040s.';
    storyEl.innerHTML = '<p>' + escapeHTML(story) + '</p>';
    const bl = $('#benchList');
    bl.textContent = '';
    (preset.benchmarks || []).forEach(b => {
      const li = document.createElement('li');
      li.innerHTML = `<span class="mk" aria-hidden="true"></span><span>${escapeHTML(b.label)} ${RL.citeList([b.ref])}</span>`;
      bl.appendChild(li);
    });
    buildControls();
    update();
  }

  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ---------------- controls ---------------- */
  // Settings start collapsed on narrow screens so the charts come first; the choice persists across presets.
  let settingsOpen = window.innerWidth >= 900;
  function buildControls() {
    const outer = $('#controls');
    outer.textContent = '';
    const det = document.createElement('details');
    det.className = 'settings';
    det.open = settingsOpen;
    det.innerHTML = '<summary><h2>Model settings</h2><span class="settings-hint"></span></summary>';
    det.addEventListener('toggle', () => { settingsOpen = det.open; hint(); });
    const hint = () => { det.querySelector('.settings-hint').textContent = det.open ? 'Hide' : 'Show'; };
    hint();
    const box = document.createElement('div');
    det.appendChild(box);
    outer.appendChild(det);
    SCHEMA.forEach(g => {
      const sec = document.createElement('div');
      sec.className = 'group';
      const note = preset.notes && preset.notes[g.note];
      sec.innerHTML = `<h3><span>${g.title}</span></h3>` +
        (note && note.refs && note.refs.length ? `<p class="src">Source: ${note.refs.map(k => RL.citeHTML(k)).join('; ')}</p>` : (note ? `<p class="src">${escapeHTML(note.kind)}</p>` : ''));
      if (g.id === 'intensity' && preset.id === 'pv') {
        const wrap = document.createElement('div');
        wrap.className = 'control';
        const opts = Object.entries(P.PV_MATERIALS).map(([k, m]) => `<option value="${k}"${k === params.material ? ' selected' : ''}>${m.name}</option>`).join('');
        wrap.innerHTML = `<label for="pvMat"><span>Module material</span></label><select id="pvMat">${opts}</select><p class="src" style="margin:4px 0 0">Per-MW intensity by install year from PV_ICE.</p>`;
        sec.appendChild(wrap);
        wrap.querySelector('select').addEventListener('change', e => { loadPreset('pv', e.target.value); writeHash(); });
      }
      if (g.id === 'lifetime' && preset.lifetime.cohort) {
        const lab = document.createElement('label');
        lab.className = 'check';
        lab.innerHTML = `<input type="checkbox" id="cohortLife"${params.lifetime.override ? '' : ' checked'}><span>Use PV_ICE reliability by install year (25-year projects before 2020, 35 after)</span>`;
        sec.appendChild(lab);
        lab.querySelector('input').addEventListener('change', e => {
          params.lifetime.override = !e.target.checked;
          update(); writeHash();
        });
      }
      g.items.forEach(it => {
        if (it.hideIf && it.hideIf(params)) return;
        const id = 'c_' + it.key;
        const v = getPath(params, it.path);
        const row = document.createElement('div');
        row.className = 'control';
        row.innerHTML = `<label for="${id}"><span>${it.label}</span><output id="${id}_o" for="${id}">${it.fmt(v)}</output></label>` +
          `<input type="range" id="${id}" min="${it.min}" max="${it.max}" step="${it.step}" value="${v}">`;
        const input = row.querySelector('input');
        input.setAttribute('aria-valuetext', it.fmt(v));
        input.addEventListener('input', () => {
          let val = parseFloat(input.value);
          setPath(params, it.path, val);
          if (it.key === 't50' || it.key === 't90') {
            if (params.lifetime.cohort) { params.lifetime.override = true; const cb = $('#cohortLife'); if (cb) cb.checked = false; }
            if (params.lifetime.t90 <= params.lifetime.t50) {
              if (it.key === 't50') { params.lifetime.t90 = params.lifetime.t50 + 1; syncControl('t90'); }
              else { params.lifetime.t50 = Math.max(it.min, params.lifetime.t90 - 1); syncControl('t50'); }
            }
          }
          row.querySelector('output').textContent = it.fmt(getPath(params, it.path));
          input.setAttribute('aria-valuetext', it.fmt(getPath(params, it.path)));
          scheduleUpdate();
        });
        input.addEventListener('change', writeHash);
        sec.appendChild(row);
      });
      box.appendChild(sec);
    });
  }

  function syncControl(key) {
    const it = ALL_ITEMS.find(i => i.key === key);
    const el = document.getElementById('c_' + key);
    if (!it || !el) return;
    const v = getPath(params, it.path);
    el.value = v;
    const o = document.getElementById('c_' + key + '_o');
    if (o) o.textContent = it.fmt(v);
    el.setAttribute('aria-valuetext', it.fmt(v));
  }

  /* ---------------- URL state ---------------- */
  function isModified() {
    if (!preset) return false;
    const changed = ALL_ITEMS.some(it => {
      const a = getPath(params, it.path), b = getPath(preset, it.path);
      return a != null && b != null && Math.abs(a - b) > 1e-9;
    });
    return changed || (!!params.lifetime.override !== !!preset.lifetime.override);
  }
  function writeHash() {
    const parts = ['p=' + preset.id];
    if (preset.id === 'pv') parts.push('m=' + params.material);
    ALL_ITEMS.forEach(it => {
      const a = getPath(params, it.path), b = getPath(preset, it.path);
      if (a != null && b != null && Math.abs(a - b) > 1e-9) parts.push(it.key + '=' + (+a.toFixed(4)));
    });
    if (params.lifetime.cohort && params.lifetime.override) parts.push('lo=1');
    const h = '#' + parts.join('&');
    if (location.hash !== h) history.replaceState(null, '', h);
    $('#modifiedFlag').hidden = !isModified();
  }
  function readHash() {
    const q = new URLSearchParams(location.hash.replace(/^#/, ''));
    const id = q.get('p');
    if (!id || !P.list.some(p => p.id === id)) return false;
    loadPreset(id, q.get('m') || undefined);
    ALL_ITEMS.forEach(it => {
      if (q.has(it.key)) {
        const v = parseFloat(q.get(it.key));
        if (isFinite(v)) setPath(params, it.path, Math.min(it.max, Math.max(it.min, v)));
      }
    });
    if (params.lifetime.t90 <= params.lifetime.t50) params.lifetime.t90 = params.lifetime.t50 + 1;
    if (q.get('lo') === '1' && params.lifetime.cohort) params.lifetime.override = true;
    buildControls();
    update();
    return true;
  }

  /* ---------------- update ---------------- */
  let raf = 0;
  function scheduleUpdate() { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); }
  function update() {
    result = M.run(params, { firstYear: 1900, lastYear: 2100 });
    renderKPIs();
    renderSupply();
    renderRates();
    renderFlow();
    renderHeat();
    renderNotes();
    $('#modifiedFlag').hidden = !isModified();
  }

  /* ---------------- units ---------------- */
  function unitInfo() {
    const u = params.unit;
    if (u.index) {
      const base = result.at(ANCHOR, 'M') || 1;
      return { k: 100 / base, label: 'Index, 2025 demand = 100', short: '', digits: 0 };
    }
    return { k: u.scale, label: `${u.material} per year`, short: ' ' + u.material, digits: u.digits };
  }
  const val = (v, U) => RL.fmt(v * U.k, Math.abs(v * U.k) < 10 ? 1 : U.digits);

  /* ---------------- KPI tiles ---------------- */
  function renderKPIs() {
    const s = M.summarize(result, { searchFrom: 2000 });
    const box = $('#kpis');
    box.textContent = '';
    const tile = (k, v, sub) => {
      const d = document.createElement('div'); d.className = 'stat';
      d.innerHTML = `<div class="k"></div><div class="v"></div><div class="s"></div>`;
      d.querySelector('.k').textContent = k; d.querySelector('.v').textContent = v; d.querySelector('.s').textContent = sub || '';
      box.appendChild(d);
    };
    s.kpis.forEach(k => tile(`Recycled share of new material, ${k.year}`, RL.pct(k.RC), `Ceiling with perfect recycling: ${k.ceiling > 1 ? 'over 100%' : RL.pct(k.ceiling)}`));
    tile('Mining avoided by recycling, 2026 to 2050', RL.pct(s.avoidedShare), 'Share of cumulative demand met by recycled material');
    tile('Recycled supply first meets half of demand', s.halfYear ? String(s.halfYear) : 'Not by 2100', s.halfYear && s.halfYear <= ANCHOR ? 'Already the case' : 'Year recycled share reaches 50%');
  }

  /* ---------------- shared chart scaffolding ---------------- */
  function frame(container, height, margin) {
    const w = Math.max(280, container.clientWidth);
    const svg = d3.select(container).selectAll('svg').data([0]).join('svg')
      .attr('width', w).attr('height', height).attr('role', 'img');
    const iw = w - margin.left - margin.right, ih = height - margin.top - margin.bottom;
    return { svg, w, h: height, iw, ih, m: margin };
  }
  function yearAxis(g, x, ih, C, ticks) {
    const ax = g.append('g').attr('class', 'axis x').attr('transform', `translate(0,${ih})`)
      .call(d3.axisBottom(x).tickValues(ticks || d3.range(2000, 2071, 10)).tickFormat(d3.format('d')).tickSize(4).tickPadding(6));
    ax.select('.domain').attr('stroke', C.axis);
    ax.selectAll('.tick line').attr('stroke', C.axis);
  }
  function yGrid(g, y, iw, C, fmt, ticks) {
    const tv = y.ticks(ticks || 5);
    const gr = g.append('g').attr('class', 'grid');
    gr.selectAll('line').data(tv).join('line').attr('x1', 0).attr('x2', iw).attr('y1', d => y(d)).attr('y2', d => y(d)).attr('stroke', C.grid);
    const ax = g.append('g').attr('class', 'axis y');
    ax.selectAll('text').data(tv).join('text').attr('x', -8).attr('y', d => y(d)).attr('dy', '0.32em')
      .attr('text-anchor', 'end').attr('class', 'tick').text(fmt);
  }
  function projectionMark(g, x, ih, C) {
    const xx = x(ANCHOR + 0.5);
    g.append('line').attr('x1', xx).attr('x2', xx).attr('y1', 0).attr('y2', ih).attr('stroke', C.axis).attr('stroke-width', 1);
    g.append('text').attr('x', xx + 6).attr('y', 11).attr('fill', C.ink3).style('font-size', '11px').text('Projection');
    g.append('text').attr('x', xx - 6).attr('y', 11).attr('text-anchor', 'end').attr('fill', C.ink3).style('font-size', '11px').text('Back-cast');
  }
  function crosshair(svg, g, x, iw, ih, onMove) {
    const line = g.append('line').attr('y1', 0).attr('y2', ih).attr('stroke', RL.colors().ink3).attr('stroke-width', 1).style('display', 'none');
    const dots = g.append('g').style('display', 'none');
    const overlay = g.append('rect').attr('width', iw).attr('height', ih).attr('fill', 'transparent').style('cursor', 'crosshair');
    const move = ev => {
      const [mx] = d3.pointer(ev, g.node());
      const yr = Math.max(X0, Math.min(X1, Math.round(x.invert(mx))));
      line.attr('x1', x(yr)).attr('x2', x(yr)).style('display', null);
      dots.style('display', null);
      onMove(yr, dots, ev);
    };
    overlay.on('pointermove', move).on('pointerdown', move)
      .on('pointerleave', () => { line.style('display', 'none'); dots.style('display', 'none'); RL.tip.hide(); });
    return { line, dots };
  }
  function dot(sel, cx, cy, color, surface) {
    sel.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 4.5).attr('fill', color).attr('stroke', surface).attr('stroke-width', 2);
  }

  /* ---------------- chart 1: supply ---------------- */
  function renderSupply() {
    const C = RL.colors();
    const U = unitInfo();
    const el = $('#supplyChart');
    const f = frame(el, el.clientWidth < 520 ? 270 : 340, { top: 30, right: 16, bottom: 30, left: 52 });
    f.svg.selectAll('*').remove();
    const years = d3.range(X0, X1 + 1);
    const rows = years.map(y => ({ y, M: result.at(y, 'M') * U.k, used: result.at(y, 'used') * U.k, O: result.at(y, 'O') * U.k, P: result.at(y, 'primary') * U.k }));
    const ymax = d3.max(rows, r => Math.max(r.M, r.O)) || 1;
    const x = d3.scaleLinear().domain([X0, X1]).range([0, f.iw]);
    const y = d3.scaleLinear().domain([0, ymax * 1.06]).nice().range([f.ih, 0]);
    const g = f.svg.append('g').attr('transform', `translate(${f.m.left},${f.m.top})`);
    yGrid(g, y, f.iw, C, d => RL.fmtCompact(d));
    projectionMark(g, x, f.ih, C);
    const areaRec = d3.area().x(d => x(d.y)).y0(y(0)).y1(d => y(d.used));
    const areaMin = d3.area().x(d => x(d.y)).y0(d => y(d.used)).y1(d => y(d.M));
    g.append('path').datum(rows).attr('d', areaMin).attr('fill', C.mined).attr('fill-opacity', C.wash + 0.06);
    g.append('path').datum(rows).attr('d', areaRec).attr('fill', C.recycled).attr('fill-opacity', C.wash + 0.1);
    const ln = key => d3.line().x(d => x(d.y)).y(d => y(d[key]));
    g.append('path').datum(rows).attr('d', ln('M')).attr('fill', 'none').attr('stroke', C.mined).attr('stroke-width', 2).attr('stroke-linejoin', 'round');
    g.append('path').datum(rows).attr('d', ln('used')).attr('fill', 'none').attr('stroke', C.recycled).attr('stroke-width', 2).attr('stroke-linejoin', 'round');
    g.append('path').datum(rows).attr('d', ln('O')).attr('fill', 'none').attr('stroke', C.eol).attr('stroke-width', 2).attr('stroke-linejoin', 'round');
    yearAxis(g, x, f.ih, C);
    g.append('text').attr('x', -f.m.left + 2).attr('y', -18).style('font-size', '11px').attr('fill', C.ink3).text(U.label);

    // End labels for the two stacked parts (the legend above repeats them).
    const last = rows[rows.length - 1];
    const labels = [];
    if (last.P > 0 && y(last.used) - y(last.M) > 16) labels.push({ t: 'Mined', yy: (y(last.used) + y(last.M)) / 2 });
    if (last.used > 0 && y(0) - y(last.used) > 16) labels.push({ t: 'Recycled', yy: (y(0) + y(last.used)) / 2 });
    labels.forEach(l => g.append('text').attr('x', f.iw - 4).attr('y', l.yy).attr('dy', '0.32em').attr('text-anchor', 'end').attr('class', 'label-strong').text(l.t));

    f.svg.attr('aria-label', `Stacked area chart of yearly material demand from ${X0} to ${X1}, split into recycled and mined supply, with the amount retiring from use. In 2050, recycled material meets ${RL.pct(result.at(2050, 'RC'))} of demand.`);
    crosshair(f.svg, g, x, f.iw, f.ih, (yr, dots, ev) => {
      const r = rows[yr - X0];
      dots.selectAll('*').remove();
      dot(dots, x(yr), y(r.M), C.mined, C.surface);
      dot(dots, x(yr), y(r.used), C.recycled, C.surface);
      dot(dots, x(yr), y(r.O), C.eol, C.surface);
      const fmt = v => RL.fmt(v, Math.abs(v) < 10 ? 1 : U.digits) + U.short;
      RL.tip.show(ev.clientX, ev.clientY, {
        title: String(yr) + (yr > ANCHOR ? ' (projection)' : ''),
        rows: [
          { color: C.mined, kind: 'box', value: fmt(r.P), name: 'Mined' },
          { color: C.recycled, kind: 'box', value: fmt(r.used), name: 'Recycled' },
          { color: C.eol, kind: 'line', value: fmt(r.O), name: 'Retiring from use' }
        ],
        foot: `Demand ${fmt(r.M)}; recycled share ${RL.pct(result.at(yr, 'RC'))}`
      });
    });

    const tbl = $('#supplyTable');
    if (tbl.closest('details').open) {
      RL.renderTable(tbl, [
        { label: 'Year', value: r => String(r.y) },
        { label: 'Demand', value: r => RL.fmt(r.M, U.digits) },
        { label: 'Recycled', value: r => RL.fmt(r.used, U.digits) },
        { label: 'Mined', value: r => RL.fmt(r.P, U.digits) },
        { label: 'Retiring', value: r => RL.fmt(r.O, U.digits) },
        { label: 'Recycled share', value: r => RL.pct(result.at(r.y, 'RC'), 1) }
      ], rows.filter(r => r.y % 5 === 0), 'Yearly material flows, ' + U.label);
    }
  }

  /* ---------------- chart 2: rates ---------------- */
  function renderRates() {
    const C = RL.colors();
    const el = $('#ratesChart');
    const f = frame(el, el.clientWidth < 520 ? 250 : 300, { top: 18, right: 18, bottom: 30, left: 44 });
    f.svg.selectAll('*').remove();
    const years = d3.range(X0, X1 + 1);
    const rows = years.map(y => ({ y, rc: result.at(y, 'RC'), rr: result.at(y, 'EOLRR'), cl: Math.min(1, result.at(y, 'ceiling')) }));
    const x = d3.scaleLinear().domain([X0, X1]).range([0, f.iw]);
    const y = d3.scaleLinear().domain([0, 1]).range([f.ih, 0]);
    const g = f.svg.append('g').attr('transform', `translate(${f.m.left},${f.m.top})`);
    yGrid(g, y, f.iw, C, d => Math.round(d * 100) + '%', 5);
    projectionMark(g, x, f.ih, C);
    const ln = key => d3.line().x(d => x(d.y)).y(d => y(d[key]));
    g.append('path').datum(rows).attr('d', ln('cl')).attr('fill', 'none').attr('stroke', C.ink3).attr('stroke-width', 1.5);
    g.append('path').datum(rows).attr('d', ln('rr')).attr('fill', 'none').attr('stroke', C.eol).attr('stroke-width', 2);
    g.append('path').datum(rows).attr('d', ln('rc')).attr('fill', 'none').attr('stroke', C.recycled).attr('stroke-width', 2);
    yearAxis(g, x, f.ih, C);

    // Published benchmarks
    const bg = g.append('g');
    (preset.benchmarks || []).forEach(b => {
      if (b.kind === 'band') {
        const xa = x(Math.max(X0, b.years[0])), xb = x(Math.min(X1, b.years[1])), yy = y(b.value);
        bg.append('line').attr('x1', xa).attr('x2', xb).attr('y1', yy).attr('y2', yy).attr('stroke', C.ink).attr('stroke-width', 2);
        [xa, xb].forEach(xx => bg.append('line').attr('x1', xx).attr('x2', xx).attr('y1', yy - 5).attr('y2', yy + 5).attr('stroke', C.ink).attr('stroke-width', 2));
        const anchorRight = xb > f.iw - 120;
        bg.append('text').attr('x', anchorRight ? xb : xa).attr('y', yy - 9).attr('text-anchor', anchorRight ? 'end' : 'start').attr('class', 'label-strong').style('font-size', '11.5px').text(b.short);
      } else {
        const xx = x(b.year), yy = y(b.value);
        bg.append('rect').attr('x', xx - 5).attr('y', yy - 5).attr('width', 10).attr('height', 10)
          .attr('transform', `rotate(45 ${xx} ${yy})`).attr('fill', C.ink).attr('stroke', C.surface).attr('stroke-width', 2);
        const right = xx < f.iw - 150;
        bg.append('text').attr('x', right ? xx + 11 : xx - 11).attr('y', yy).attr('dy', '0.32em').attr('text-anchor', right ? 'start' : 'end')
          .attr('class', 'label-strong').style('font-size', '11.5px').text(b.short);
      }
    });

    f.svg.attr('aria-label', `Line chart of end-of-life recycling rate, recycled content and the perfect-recycling ceiling from ${X0} to ${X1}. In 2040 the recycling rate is ${RL.pct(result.at(2040, 'EOLRR'))} while recycled content is ${RL.pct(result.at(2040, 'RC'))}.`);
    crosshair(f.svg, g, x, f.iw, f.ih, (yr, dots, ev) => {
      const r = rows[yr - X0];
      dots.selectAll('*').remove();
      dot(dots, x(yr), y(r.cl), C.ink3, C.surface);
      dot(dots, x(yr), y(r.rr), C.eol, C.surface);
      dot(dots, x(yr), y(r.rc), C.recycled, C.surface);
      const rawCl = result.at(yr, 'ceiling');
      RL.tip.show(ev.clientX, ev.clientY, {
        title: String(yr),
        rows: [
          { color: C.eol, value: RL.pct(r.rr), name: 'End-of-life recycling rate' },
          { color: C.recycled, value: RL.pct(r.rc), name: 'Recycled content' },
          { color: C.ink3, value: rawCl > 1 ? 'over 100%' : RL.pct(rawCl), name: 'Ceiling, perfect recycling' }
        ]
      });
    });

    const tbl = $('#ratesTable');
    if (tbl.closest('details').open) {
      RL.renderTable(tbl, [
        { label: 'Year', value: r => String(r.y) },
        { label: 'End-of-life recycling rate', value: r => RL.pct(r.rr, 1) },
        { label: 'Recycled content', value: r => RL.pct(r.rc, 1) },
        { label: 'Ceiling', value: r => (result.at(r.y, 'ceiling') > 1 ? 'over 100%' : RL.pct(r.cl, 1)) }
      ], rows.filter(r => r.y % 5 === 0), 'Recycling metrics by year');
    }
  }

  /* ---------------- chart 3: flow diagram ---------------- */
  function renderFlow() {
    const C = RL.colors();
    const U = unitInfo();
    const el = $('#flowChart');
    const w = Math.max(300, el.clientWidth);
    const H = w < 520 ? 300 : 330;
    const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('width', w).attr('height', H).attr('role', 'img');
    svg.selectAll('*').remove();
    const yr = flowYear;
    const g = k => result.at(yr, k);
    const v = {
      mined: g('primary'), retired: g('O'), collected: g('collected'), notCollected: g('notCollected'),
      recovered: g('recovered'), losses: g('losses'), used: g('used'), surplus: g('surplus'), demand: g('M')
    };
    // Scale: absolute uses the largest single-year throughput in the window; share normalizes to this year's demand.
    let scaleBase;
    if (flowMode === 'abs') {
      scaleBase = 0;
      for (let t = X0; t <= X1; t++) scaleBase = Math.max(scaleBase, result.at(t, 'M') + result.at(t, 'surplus'), result.at(t, 'primary') + result.at(t, 'O'));
    } else {
      scaleBase = Math.max(v.demand + v.surplus, v.mined + v.retired);
    }
    // Narrow screens drop the "Collected" column so labels have room.
    const compact = w < 560;
    const labelW = compact ? 84 : 112;
    const nodeW = 10, top = 26, usableH = H - top - 34, gap = 16;
    const k = scaleBase > 0 ? (usableH - gap * 2) / scaleBase : 0;
    const c0 = labelW, cLast = w - labelW - nodeW;
    const cols = compact ? [c0, c0 + (cLast - c0) * 0.5, cLast] : [c0, c0 + (cLast - c0) * 0.36, c0 + (cLast - c0) * 0.68, cLast];
    const left = 8;
    const last = cols.length - 1;
    const nodes = {
      mined: { col: 0, v: v.mined, color: C.mined, name: 'Mined' },
      retired: { col: 0, v: v.retired, color: C.eol, name: 'Retiring products' },
      recovered: { col: compact ? 1 : 2, v: v.recovered, color: C.recycled, name: 'Recovered' },
      losses: { col: compact ? 1 : 2, v: v.losses, color: C.axis, name: 'Process losses' },
      products: { col: last, v: v.demand, color: C.ink, name: 'New products' },
      surplus: { col: last, v: v.surplus, color: C.recycled, name: 'Surplus' }
    };
    if (compact) nodes.notCollected = { col: 1, v: v.notCollected, color: C.axis, name: 'Not collected' };
    else {
      nodes.collected = { col: 1, v: v.collected, color: C.eol, name: 'Collected' };
      nodes.notCollected = { col: 1, v: v.notCollected, color: C.axis, name: 'Not collected' };
    }
    const order = compact
      ? [['mined', 'retired'], ['recovered', 'losses', 'notCollected'], ['products', 'surplus']]
      : [['mined', 'retired'], ['collected', 'notCollected'], ['recovered', 'losses'], ['products', 'surplus']];
    // Middle-column nodes sit level with the retiring stream so links stay short.
    order.forEach((ids, ci) => {
      let yy = top;
      if (ci > 0 && ci < last) yy = top + v.mined * k + gap;
      ids.forEach(id => {
        const n = nodes[id];
        n.x = cols[ci]; n.y = yy; n.h = Math.max(n.v > 0 ? 1.5 : 0, n.v * k);
        yy += n.h + (n.v > 0 ? gap : 0);
      });
    });
    const links = compact ? [
      ['mined', 'products', v.mined, C.mined],
      ['retired', 'recovered', v.recovered, C.recycled],
      ['retired', 'losses', v.losses, C.axis],
      ['retired', 'notCollected', v.notCollected, C.axis],
      ['recovered', 'products', v.used, C.recycled],
      ['recovered', 'surplus', v.surplus, C.recycled]
    ] : [
      ['mined', 'products', v.mined, C.mined],
      ['retired', 'collected', v.collected, C.eol],
      ['retired', 'notCollected', v.notCollected, C.axis],
      ['collected', 'recovered', v.recovered, C.recycled],
      ['collected', 'losses', v.losses, C.axis],
      ['recovered', 'products', v.used, C.recycled],
      ['recovered', 'surplus', v.surplus, C.recycled]
    ];
    const outOff = {}, inOff = {};
    Object.keys(nodes).forEach(id => { outOff[id] = 0; inOff[id] = 0; });
    const lg = svg.append('g');
    links.forEach(([a, b, val, col]) => {
      if (!(val > 0)) return;
      const A = nodes[a], B = nodes[b];
      const wdt = Math.max(1, val * k);
      const y0 = A.y + outOff[a] + wdt / 2, y1 = B.y + inOff[b] + wdt / 2;
      outOff[a] += val * k; inOff[b] += val * k;
      const x0 = A.x + nodeW, x1 = B.x, xm = (x0 + x1) / 2;
      lg.append('path').attr('d', `M${x0},${y0}C${xm},${y0} ${xm},${y1} ${x1},${y1}`)
        .attr('fill', 'none').attr('stroke', col).attr('stroke-opacity', 0.35).attr('stroke-width', wdt)
        .on('pointermove', ev => RL.tip.show(ev.clientX, ev.clientY, { title: `${A.name} to ${B.name}, ${yr}`, rows: [{ color: col, kind: 'box', value: RL.fmt(val * U.k, U.digits) + U.short, name: RL.pct(v.demand > 0 ? val / v.demand : 0) + ' of demand' }] }))
        .on('pointerleave', () => RL.tip.hide());
    });
    const ng = svg.append('g');
    const shown = Object.entries(nodes).filter(([id, n]) => n.v > 0 || id === 'products' || id === 'mined' || id === 'retired');
    // Label positions: start at each node's middle, then push apart within a column so two-line labels never overlap.
    const LABEL_H = 30, minY = top + 4, maxY = H - 16;
    cols.forEach((_, col) => {
      const inCol = shown.filter(([, n]) => n.col === col).map(([, n]) => n).sort((a, b) => a.y - b.y);
      inCol.forEach(n => { n.ly = n.y + Math.max(1.5, n.h) / 2; });
      for (let i = 1; i < inCol.length; i++) inCol[i].ly = Math.max(inCol[i].ly, inCol[i - 1].ly + LABEL_H);
      const over = inCol.length ? inCol[inCol.length - 1].ly - maxY : 0;
      if (over > 0) inCol.forEach(n => { n.ly -= over; });
      inCol.forEach(n => { n.ly = Math.max(minY + 8, n.ly); });
    });
    shown.forEach(([, n]) => {
      ng.append('rect').attr('x', n.x).attr('y', n.y).attr('width', nodeW).attr('height', Math.max(1.5, n.h)).attr('rx', 2).attr('fill', n.color);
      // Outer columns label outward; inner columns label to the right with a surface halo.
      const tx = n.col === 0 ? n.x - 6 : n.x + nodeW + 6;
      const anchor = n.col === 0 ? 'end' : 'start';
      const mid = n.y + Math.max(1.5, n.h) / 2;
      if (Math.abs(n.ly - mid) > 6) {
        const lx = n.col === 0 ? n.x - 3 : n.x + nodeW + 3;
        ng.append('line').attr('x1', n.col === 0 ? n.x : n.x + nodeW).attr('y1', mid).attr('x2', lx).attr('y2', n.ly).attr('stroke', C.ink3).attr('stroke-width', 1);
      }
      const t = ng.append('text').attr('x', tx).attr('y', n.ly).attr('text-anchor', anchor).attr('dy', '-0.25em')
        .style('paint-order', 'stroke').attr('stroke', C.surface).attr('stroke-width', 3).attr('stroke-linejoin', 'round');
      t.append('tspan').attr('class', 'label-strong').text(n.name);
      t.append('tspan').attr('x', tx).attr('dy', '1.2em').text(flowMode === 'abs' ? RL.fmt(n.v * U.k, U.digits) + U.short : RL.pct(v.demand > 0 ? n.v / v.demand : 0));
    });
    svg.append('text').attr('x', left).attr('y', 14).style('font-size', '11px').attr('fill', C.ink3)
      .text(flowMode === 'abs' ? `Widths to scale across years (${U.label})` : 'Widths as a share of this year’s demand');
    svg.attr('aria-label', `Flow diagram for ${yr}: ${RL.pct(result.at(yr, 'RC'))} of new material is recycled; ${RL.pct(v.demand > 0 ? v.mined / v.demand : 0)} is mined. Of products retiring, ${RL.pct(v.retired > 0 ? v.collected / v.retired : 0)} are collected.`);
    $('#flowYearOut').textContent = yr;
    $('#flowSummary').textContent = `In ${yr}, recycling supplies ${RL.pct(result.at(yr, 'RC'))} of the material in new products; mining supplies ${RL.pct(v.demand > 0 ? v.mined / v.demand : 0)}.`;
  }

  /* ---------------- chart 4: growth x lifetime map ---------------- */
  let heatCache = { key: null, data: null };
  const GS = d3.range(0, 0.301, 0.01);
  const LS = d3.range(4, 51, 2);
  const THRESH = [0.1, 0.25, 0.5, 0.75];
  function heatData() {
    const ratio = params.lifetime.t90 / params.lifetime.t50;
    const s = params.secondLife.share, E = params.secondLife.years;
    const key = [ratio.toFixed(3), s, E].join('|');
    if (heatCache.key === key) return heatCache.data;
    const grid = [];
    LS.forEach(L => GS.forEach(gr => {
      grid.push({ g: gr, L, v: M.steadyCeilingSmooth(gr, L, L * ratio, s, E) });
    }));
    // Isolines: for each growth rate, the lifetime at which the ceiling equals the threshold.
    const isolines = THRESH.map(th => {
      const pts = [];
      for (let i = 0; i <= 60; i++) {
        const gr = 0.3 * i / 60;
        const L = lifetimeForCeiling(th, gr, ratio, s, E);
        if (L != null) pts.push({ g: gr, L });
      }
      return { th, pts };
    });
    heatCache = { key, data: { grid, isolines } };
    return heatCache.data;
  }
  function renderHeat() {
    const C = RL.colors();
    const el = $('#heatChart');
    const f = frame(el, el.clientWidth < 520 ? 300 : 340, { top: 14, right: 18, bottom: 40, left: 50 });
    f.svg.selectAll('*').remove();
    const hd = heatData();
    const grid = hd.grid;
    const x = d3.scaleBand().domain(GS.map((_, i) => i)).range([0, f.iw]).paddingInner(0.06);
    const y = d3.scaleBand().domain(LS.map((_, i) => i)).range([f.ih, 0]).paddingInner(0.08);
    const xc = d3.scaleLinear().domain([GS[0], GS[GS.length - 1]]).range([x.bandwidth() / 2, f.iw - x.bandwidth() / 2]);
    const yc = d3.scaleLinear().domain([LS[0], LS[LS.length - 1]]).range([f.ih - y.bandwidth() / 2, y.bandwidth() / 2]);
    const lo = d3.color(C.dark ? '#1f3532' : '#e8f5f2'), hi = d3.color(C.dark ? '#86e3d2' : '#07463d');
    const color = d3.scaleSequential(d3.interpolateLab(lo, hi)).domain([0, 1]);
    const g = f.svg.append('g').attr('transform', `translate(${f.m.left},${f.m.top})`);
    const cells = g.append('g');
    cells.selectAll('rect').data(grid).join('rect')
      .attr('x', d => x(GS.indexOf(d.g)))
      .attr('y', d => y(LS.indexOf(d.L)))
      .attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', 1.5)
      .attr('fill', d => color(Math.min(1, d.v)))
      .style('cursor', 'pointer')
      .on('pointermove', (ev, d) => {
        d3.select(ev.currentTarget).attr('stroke', C.ink).attr('stroke-width', 1.5);
        RL.tip.show(ev.clientX, ev.clientY, {
          title: `${Math.round(d.g * 100)}% growth a year, median life ${d.L} years`,
          rows: [{ color: color(Math.min(1, d.v)), kind: 'box', value: RL.pct(Math.min(1, d.v)), name: 'most recycled content possible' }],
          foot: 'Click to run this steady-growth scenario'
        });
      })
      .on('pointerleave', ev => { d3.select(ev.currentTarget).attr('stroke', null); RL.tip.hide(); })
      .on('click', (ev, d) => applySteady(d.g, d.L));

    // Preset markers (grouped when they share a position, e.g. Li and Co) and their label boxes,
    // computed first so the isoline labels can stay clear of them.
    const spots = new Map();
    P.list.forEach(p => {
      const pp = P.get(p.id);
      const gv = Math.max(0, Math.min(0.3, pp.deploy.g0)), Lv = Math.max(4, Math.min(50, pp.lifetime.t50));
      const key = gv.toFixed(3) + '|' + Lv;
      if (!spots.has(key)) spots.set(key, { gv, Lv, syms: [] });
      spots.get(key).syms.push(p.symbol);
    });
    const boxes = [];
    spots.forEach(sp => {
      const mx = xc(sp.gv), my = yc(sp.Lv), tw = 7 * sp.syms.join(', ').length;
      sp.right = mx < f.iw - 60;
      boxes.push([mx - 6, my - 6, mx + 6, my + 6]);
      boxes.push(sp.right ? [mx + 7, my - 8, mx + 7 + tw, my + 8] : [mx - 7 - tw, my - 8, mx - 7, my + 8]);
    });
    const cx0 = xc(Math.max(0, Math.min(0.3, params.deploy.g0))), cy0 = yc(Math.max(4, Math.min(50, params.lifetime.t50)));
    boxes.push([cx0 - 11, cy0 - 11, cx0 + 11, cy0 + 11]);
    const clear = b => boxes.every(o => b[2] < o[0] - 3 || b[0] > o[2] + 3 || b[3] < o[1] - 3 || b[1] > o[3] + 3);
    // Isolines (analytic, cached) with a label part-way along each.
    const iso = g.append('g').attr('pointer-events', 'none');
    const line = d3.line().x(d => xc(d.g)).y(d => yc(d.L)).curve(d3.curveMonotoneX);
    hd.isolines.forEach(({ th, pts }) => {
      const vis = pts.filter(p => p.L >= 4 && p.L <= 50);
      if (vis.length < 2) return;
      const ink = th >= 0.5 ? C.surface : C.ink;
      iso.append('path').attr('d', line(vis)).attr('fill', 'none').attr('stroke', ink).attr('stroke-opacity', 0.6).attr('stroke-width', 1.2);
      let lp = null;
      for (const fr of [0.55, 0.42, 0.68, 0.3, 0.8, 0.2, 0.9]) {
        const c = vis[Math.min(vis.length - 1, Math.floor(vis.length * fr))];
        const bx = xc(c.g) + 4, by = yc(c.L) - 5;
        if (clear([bx, by - 11, bx + 30, by + 2])) { lp = c; break; }
      }
      if (!lp) return;
      iso.append('text').attr('x', xc(lp.g) + 4).attr('y', yc(lp.L) - 5).attr('fill', ink)
        .style('paint-order', 'stroke').attr('stroke', th >= 0.5 ? color(Math.min(1, th + 0.25)) : C.surface).attr('stroke-width', 3).attr('stroke-linejoin', 'round')
        .style('font-size', '11px').style('font-weight', 650).text(Math.round(th * 100) + '%');
    });

    // Axes
    const ax = g.append('g').attr('transform', `translate(0,${f.ih})`);
    [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3].forEach(gv => ax.append('text').attr('x', xc(gv)).attr('y', 16).attr('text-anchor', 'middle').attr('class', 'tick').text(Math.round(gv * 100) + '%'));
    ax.append('text').attr('x', f.iw / 2).attr('y', 34).attr('text-anchor', 'middle').attr('fill', C.ink2).text('Annual growth in demand');
    [5, 10, 20, 30, 40, 50].forEach(L => g.append('text').attr('x', -8).attr('y', yc(L)).attr('dy', '0.32em').attr('text-anchor', 'end').attr('class', 'tick').text(L));
    g.append('text').attr('transform', `translate(${-38},${f.ih / 2}) rotate(-90)`).attr('text-anchor', 'middle').attr('fill', C.ink2).text('Median lifetime (years)');

    // Presets and the current scenario
    const marks = g.append('g').attr('pointer-events', 'none');
    spots.forEach(({ gv, Lv, syms, right }) => {
      marks.append('circle').attr('cx', xc(gv)).attr('cy', yc(Lv)).attr('r', 4).attr('fill', C.surface).attr('stroke', C.ink).attr('stroke-width', 1.5);
      marks.append('text').attr('x', xc(gv) + (right ? 7 : -7)).attr('y', yc(Lv)).attr('dy', '0.32em').attr('text-anchor', right ? 'start' : 'end')
        .style('font-size', '11px').style('font-weight', 650)
        .attr('fill', C.ink).style('paint-order', 'stroke').attr('stroke', C.surface).attr('stroke-width', 3).text(syms.join(', '));
    });
    const cg = Math.max(0, Math.min(0.3, params.deploy.g0)), cL = Math.max(4, Math.min(50, params.lifetime.t50));
    marks.append('circle').attr('cx', xc(cg)).attr('cy', yc(cL)).attr('r', 9).attr('fill', 'none').attr('stroke', C.flamingo).attr('stroke-width', 2.5);
    f.svg.attr('aria-label', 'Heat map of the most recycled content that perfect recycling could deliver, by annual growth (0 to 30%) and median product lifetime (4 to 50 years). Higher growth and longer lifetimes lower the ceiling.');
    // Color key
    const lgBox = $('#heatLegend');
    lgBox.textContent = '';
    const lw = 200;
    const lsvg = d3.select(lgBox).append('div').attr('class', 'heat-key');
    lsvg.append('span').style('font-size', '.75rem').style('color', 'var(--ink-2)').text('Most recycled content possible');
    const ks = lsvg.append('svg').attr('width', lw + 24).attr('height', 32).attr('aria-hidden', 'true');
    const gid = 'heatgrad';
    const lgd = ks.append('defs').append('linearGradient').attr('id', gid);
    d3.range(0, 1.0001, 0.1).forEach(t => lgd.append('stop').attr('offset', t).attr('stop-color', color(t)));
    ks.append('rect').attr('x', 4).attr('y', 4).attr('width', lw).attr('height', 10).attr('rx', 2).attr('fill', `url(#${gid})`);
    [0, 0.25, 0.5, 0.75, 1].forEach(v => {
      ks.append('line').attr('x1', 4 + lw * v).attr('x2', 4 + lw * v).attr('y1', 14).attr('y2', 18).attr('stroke', C.axis);
      ks.append('text').attr('x', 4 + lw * v).attr('y', 30).attr('text-anchor', v === 0 ? 'start' : v === 1 ? 'end' : 'middle').style('font-size', '11px').attr('fill', C.ink2).text(Math.round(v * 100) + '%');
    });
    $('#heatNow').textContent = `Current scenario (ringed): ${RL.pct(params.deploy.g0)} growth from 2026 and a ${params.lifetime.t50}-year median life, which caps steady-state recycled content near ${RL.pct(Math.min(1, M.steadyCeilingSmooth(Math.max(0, params.deploy.g0), params.lifetime.t50, params.lifetime.t90, params.secondLife.share, params.secondLife.years)))}.`;
  }
  function lifetimeForCeiling(th, gr, ratio, s, E) {
    let lo = 2, hi = 60;
    const f = L => M.steadyCeilingSmooth(gr, L, L * ratio, s, E) - th;
    if (f(lo) < 0 || f(hi) > 0) return null;
    for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (f(mid) > 0) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  function applySteady(gr, L) {
    const ratio = params.lifetime.t90 / params.lifetime.t50;
    params.deploy.gHist = gr; params.deploy.g0 = gr; params.deploy.gLong = gr;
    params.lifetime.t50 = L; params.lifetime.t90 = Math.round(L * ratio * 2) / 2;
    if (params.lifetime.t90 <= L) params.lifetime.t90 = L + 1;
    if (params.lifetime.cohort) params.lifetime.override = true;
    buildControls(); update(); writeHash();
    $('#supplyH').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }

  /* ---------------- notes ---------------- */
  function renderNotes() {
    const box = $('#notesGrid');
    box.textContent = '';
    const names = { deploy: 'Deployment', intensity: 'Material per unit', lifetime: 'Lifetime', secondLife: 'Second life', eol: 'End of life' };
    Object.keys(names).forEach(k => {
      const n = preset.notes[k];
      if (!n) return;
      const d = document.createElement('div');
      d.className = 'note';
      d.innerHTML = `<h3>${names[k]} <span class="kind">${escapeHTML(n.kind)}</span></h3><p>${escapeHTML(n.text)} ${RL.citeList(n.refs)}</p>`;
      box.appendChild(d);
    });
  }

  // One-line description of the settings behind an exported figure.
  function scenarioNote() {
    const p = params, pc = v => RL.pct(v, v < 0.1 && v > 0 ? 1 : 0);
    const life = p.lifetime.cohort && !p.lifetime.override ? 'PV_ICE lifetimes by install year'
      : `median life ${p.lifetime.t50} yr (90% retired by ${RL.fmt(p.lifetime.t90, 1)} yr)`;
    const sl = p.secondLife.share > 0 ? `; ${pc(p.secondLife.share)} reused for ${p.secondLife.years} yr` : '';
    const col = p.eol.c0 === p.eol.c1 ? `collection ${pc(p.eol.c0)}` : `collection ${pc(p.eol.c0)} rising to ${pc(p.eol.c1)} by ${p.eol.cYear}`;
    const rec = p.eol.e0 === p.eol.e1 ? `recovery ${pc(p.eol.e0)}` : `recovery ${pc(p.eol.e0)} rising to ${pc(p.eol.e1)} by ${p.eol.eYear}`;
    const gr = p.deploy.g0 === p.deploy.gLong ? `Growth ${pc(p.deploy.g0)} a year` : `Growth ${pc(p.deploy.g0)} in 2026 easing to ${pc(p.deploy.gLong)} by ${p.deploy.plateauYear}`;
    return `${gr}; ${life}${sl}; ${col}; ${rec}${isModified() ? ' (modified from the preset)' : ''}. Units: ${unitInfo().label}.`;
  }

  /* ---------------- flow controls ---------------- */
  let playing = false, playTimer = 0;
  function setFlowYear(y) {
    flowYear = y;
    $('#flowYear').value = y;
    $('#flowYear').setAttribute('aria-valuetext', String(y));
    renderFlow();
  }
  function togglePlay() {
    const btn = $('#flowPlay');
    if (playing) { playing = false; clearInterval(playTimer); btn.textContent = 'Play'; btn.setAttribute('aria-pressed', 'false'); return; }
    playing = true; btn.textContent = 'Pause'; btn.setAttribute('aria-pressed', 'true');
    if (flowYear >= X1) setFlowYear(X0);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    playTimer = setInterval(() => {
      if (flowYear >= X1) { togglePlay(); return; }
      setFlowYear(Math.min(X1, flowYear + (reduce ? 5 : 1)));
    }, reduce ? 900 : 160);
  }

  /* ---------------- init ---------------- */
  function init() {
    buildTiles();
    if (!readHash()) loadPreset('li-ev');
    $('#resetBtn').addEventListener('click', () => { loadPreset(preset.id, preset.id === 'pv' ? preset.material : undefined); writeHash(); });
    $('#copyLink').addEventListener('click', async () => {
      writeHash();
      const btn = $('#copyLink');
      try { await navigator.clipboard.writeText(location.href); btn.textContent = 'Link copied'; }
      catch (e) { btn.textContent = 'Copy the address bar'; }
      setTimeout(() => { btn.textContent = 'Copy link to this scenario'; }, 1800);
    });
    $('#flowYear').addEventListener('input', e => setFlowYear(+e.target.value));
    $('#flowPlay').addEventListener('click', togglePlay);
    document.querySelectorAll('#flowMode button').forEach(b => b.addEventListener('click', () => {
      flowMode = b.dataset.mode;
      document.querySelectorAll('#flowMode button').forEach(o => o.setAttribute('aria-pressed', o === b ? 'true' : 'false'));
      renderFlow();
    }));
    document.querySelectorAll('details.table-view').forEach(d => d.addEventListener('toggle', update));
    document.querySelectorAll('[data-export]').forEach(btn => btn.addEventListener('click', async () => {
      const which = btn.dataset.export;
      const svgSel = { supply: '#supplyChart svg', rates: '#ratesChart svg', flow: '#flowChart svg', heat: '#heatChart svg' }[which];
      const U = unitInfo();
      const titles = {
        supply: [`Where new material comes from: ${preset.title}`, scenarioNote()],
        rates: [`End-of-life recycling rate vs recycled content: ${preset.title}`, scenarioNote()],
        flow: [`Material flows in ${flowYear}: ${preset.title}`, (flowMode === 'abs' ? 'Widths to scale across years' : 'Widths as a share of this year\u2019s demand') + '. ' + scenarioNote()],
        heat: ['Most recycled content possible, by growth and median lifetime', 'Steady exponential growth with perfect collection and recovery']
      }[which];
      await RL.withLightTheme(async () => {
        await RL.exportPNG(document.querySelector(svgSel), {
          filename: `recycling-lag-${preset.id}-${which}`,
          title: titles[0], subtitle: titles[1],
          source: 'Cohort material-flow model, The Recycling Lag (J. Zawadzki, 2026), jackz-sys.github.io/recycling-lag. Parameters and sources are listed on the simulator page.'
        });
      });
    }));
    RL.onResize($('#supplyChart'), () => update());
    // On wide screens the settings are always visible.
    const wide = window.matchMedia('(min-width: 901px)');
    const forceOpen = () => { if (wide.matches) { settingsOpen = true; const d = document.querySelector('#controls details'); if (d) d.open = true; } };
    (wide.addEventListener ? wide.addEventListener.bind(wide, 'change') : wide.addListener.bind(wide))(forceOpen);
    RL.onTheme(update);
    window.addEventListener('hashchange', readHash);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
