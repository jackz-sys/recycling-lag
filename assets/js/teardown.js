/* Product teardown explorer. */
(function () {
  'use strict';
  const RL = window.RL, T = window.TEARDOWN, PV = window.PVICE;
  const $ = s => document.querySelector(s);
  const cite = html => RL.citeText(html);
  const MAP_LINK = { Li: 'li', Ni: 'ni', Co: 'co', Cu: 'cu', C: 'gr', REE: 'ree' };
  const Z = { Li: 3, C: 6, Al: 13, Si: 14, P: 15, Mn: 25, Fe: 26, Co: 27, Ni: 28, Cu: 29, Ag: 47 };
  const ELNAME = { Li: 'Lithium', C: 'Graphite', Al: 'Aluminium', Si: 'Silicon', P: 'Phosphorus', Mn: 'Manganese', Fe: 'Iron', Co: 'Cobalt', Ni: 'Nickel', Cu: 'Copper', Ag: 'Silver', REE: 'Rare earths' };

  const state = { product: 'battery', variant: 'nmc811', pvYear: 2025, pvBasis: 'm2' };

  /* ---------- formatting ---------- */
  function massFmt(g) {
    // g in grams
    if (g >= 1e6) return RL.fmt(g / 1e6, g >= 1e7 ? 0 : 1) + ' t';
    if (g >= 1000) return RL.fmt(g / 1000, g >= 1e5 ? 0 : g >= 1e4 ? 1 : 2) + ' kg';
    return RL.fmt(g, g >= 100 ? 0 : g >= 10 ? 1 : 2) + ' g';
  }

  /* ---------- product data in a common shape ---------- */
  function model() {
    if (state.product === 'battery') {
      const v = T.battery.variants[state.variant];
      const packKg = T.battery.energy_kWh * 1000 / v.whkg;
      const rows = v.comp.map(([name, pct, cat]) => ({ name, g: pct / 100 * packKg * 1000, pct: pct / 100, cat, status: T.battery.status[cat] }));
      const camKg = v.comp[0][1] / 100 * packKg;
      const els = [];
      const liSalt = v.lipf6 / 100 * packKg * (6.941 / 151.905);
      Object.entries(v.cathode.elements).forEach(([sym, frac]) => {
        let kg = camKg * frac;
        if (sym === 'Li') kg += liSalt;
        els.push({ sym, kg, note: sym === 'Li' ? 'cathode and electrolyte salt' : 'cathode' });
      });
      const find = cat => rows.filter(r => r.cat === cat).reduce((a, r) => a + r.g / 1000, 0);
      els.push({ sym: 'C', kg: find('graphite'), note: 'anode graphite' });
      els.push({ sym: 'Cu', kg: find('cu'), note: 'foil and wiring' });
      els.push({ sym: 'Al', kg: find('al'), note: 'foil and casing' });
      const li = els.find(e => e.sym === 'Li').kg;
      return {
        rows, els, unit: 'per pack',
        facts: [
          ['Pack mass', RL.fmt(packKg, 0) + ' kg'], ['Energy', T.battery.energy_kWh + ' kWh'],
          ['Specific energy', RL.fmt(v.whkg, 1) + ' Wh/kg'], ['Lithium per kWh', RL.fmt(li * 1000 / T.battery.energy_kWh, 0) + ' g']
        ],
        sub: `${v.label} pack, ${RL.fmt(packKg, 0)} kg. Cathode ${v.cathode.name}.`,
        refs: T.battery.refs, total: packKg * 1000
      };
    }
    if (state.product === 'pv') {
      const i = PV.years.indexOf(state.pvYear);
      const eff = PV.eff[i] / 100;
      const per = state.pvBasis === 'kw' ? 1 / eff : 1; // m2 per kW = 1 / (eff x 1 kW/m2)
      const rows = T.pv.order.map(k => {
        const gpm2 = PV.gpm2[k][i];
        const r = PV.recycling[k];
        const eolRec = (r.targetPct / 100) * (r.yieldPct / 100);
        const status = eolRec >= 0.5 ? 'good' : eolRec > 0 ? 'warning' : 'critical';
        const label = eolRec > 0 ? `${RL.pct(eolRec)} recovered when recycled` : 'Not recovered in baseline';
        return { name: T.pv.names[k], g: gpm2 * per, cat: k, status: { s: status, label, why: `PV_ICE baseline: ${r.targetPct}% of the ${T.pv.names[k].toLowerCase()} in a recycled module is targeted, with a ${r.yieldPct}% process yield; only 6% of retired modules are recycled at all {ovaitt2022}.` } };
      });
      const total = rows.reduce((a, r) => a + r.g, 0);
      rows.forEach(r => { r.pct = r.g / total; });
      const get = k => rows.find(r => r.cat === k).g;
      const els = [
        { sym: 'Si', kg: get('silicon') / 1000, note: 'cells' },
        { sym: 'Ag', kg: get('silver') / 1000, note: 'cell contacts' },
        { sym: 'Cu', kg: get('copper') / 1000, note: 'ribbons' },
        { sym: 'Al', kg: get('aluminium_frames') / 1000, note: 'frame' }
      ];
      return {
        rows, els, unit: state.pvBasis === 'kw' ? 'per kW' : 'per m²',
        facts: [
          ['Module mass', massFmt(total) + (state.pvBasis === 'kw' ? '/kW' : '/m²')], ['Efficiency', RL.fmt(PV.eff[i], 1) + '%'],
          ['Glass share', RL.pct(get('glass') / total)], ['Silver', massFmt(get('silver')) + (state.pvBasis === 'kw' ? '/kW' : '/m²')]
        ],
        sub: `Modules installed in ${state.pvYear}${state.pvYear > 2025 ? ' (PV_ICE baseline projection)' : ''}, ${state.pvBasis === 'kw' ? 'per kW of capacity' : 'per m² of module'}.`,
        refs: T.pv.refs, total
      };
    }
    const rows = T.turbine.comp.map(([name, t, cat]) => ({ name, g: t * 1e6, cat, status: T.turbine.status[cat] }));
    const total = rows.reduce((a, r) => a + r.g, 0);
    rows.forEach(r => { r.pct = r.g / total; });
    const steel = rows.filter(r => r.cat === 'steel').reduce((a, r) => a + r.g, 0);
    const mag = rows.find(r => r.cat === 'magnets').g;
    return {
      rows,
      els: [
        { sym: 'Fe', kg: steel / 1000, note: 'steel and electrical steel' },
        { sym: 'Cu', kg: rows.find(r => r.cat === 'cu').g / 1000, note: 'generator windings' },
        { sym: 'REE', kg: mag * 0.315 / 1000, note: 'about 31.5% of magnet mass' }
      ],
      unit: 'per turbine',
      facts: [
        ['Total mass', RL.fmt(total / 1e6, 0) + ' t'], ['Per MW', RL.fmt(total / 1e6 / T.turbine.mw, 0) + ' t'],
        ['Steel and iron', RL.pct(steel / total)], ['Magnets', RL.fmt(mag / 1e6, 1) + ' t']
      ],
      sub: 'Components of the 15 MW reference design, including the monopile foundation.',
      refs: T.turbine.refs, total
    };
  }

  /* ---------- tabs ---------- */
  function buildTabs() {
    const box = $('#productTabs');
    [['battery', T.battery], ['pv', T.pv], ['turbine', T.turbine]].forEach(([id, p]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'product-tab'; b.id = 'tab-' + id;
      b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'productPanel'); b.dataset.id = id;
      b.innerHTML = '<span class="t"></span><span class="s"></span>';
      b.querySelector('.t').textContent = p.title; b.querySelector('.s').textContent = p.sub;
      b.addEventListener('click', () => { state.product = id; history.replaceState(null, '', '#' + id); render(); });
      box.appendChild(b);
    });
    box.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const tabs = [...box.querySelectorAll('[role="tab"]')];
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      const j = (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[j].focus(); tabs[j].click();
    });
  }

  /* ---------- variant controls ---------- */
  function renderVariantControls() {
    const box = $('#variantControls');
    box.textContent = '';
    if (state.product === 'battery') {
      box.innerHTML = `<div class="seg" role="group" aria-label="Cathode chemistry">${Object.entries(T.battery.variants).map(([k, v]) => `<button type="button" data-v="${k}" aria-pressed="${k === state.variant}">${v.label}</button>`).join('')}</div>`;
      box.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { state.variant = b.dataset.v; render(); }));
    } else if (state.product === 'pv') {
      const y0 = 2000, y1 = 2050;
      box.innerHTML = `<div class="year-row"><label for="pvYear" class="small">Install year</label><input type="range" id="pvYear" min="${y0}" max="${y1}" step="1" value="${state.pvYear}"><output id="pvYearOut">${state.pvYear}</output>` +
        `<div class="seg" role="group" aria-label="Basis"><button type="button" data-b="m2" aria-pressed="${state.pvBasis === 'm2'}">Per m²</button><button type="button" data-b="kw" aria-pressed="${state.pvBasis === 'kw'}">Per kW</button></div></div>`;
      const inp = box.querySelector('#pvYear');
      inp.addEventListener('input', () => { state.pvYear = +inp.value; box.querySelector('#pvYearOut').textContent = inp.value; renderBody(); });
      box.querySelectorAll('[data-b]').forEach(b => b.addEventListener('click', () => {
        state.pvBasis = b.dataset.b;
        box.querySelectorAll('[data-b]').forEach(o => o.setAttribute('aria-pressed', o === b ? 'true' : 'false'));
        renderBody();
      }));
    }
  }

  /* ---------- body ---------- */
  function renderBody() {
    const C = RL.colors();
    const md = model();
    $('#compSub').innerHTML = md.sub + ' ' + RL.citeList(md.refs);
    const facts = $('#facts');
    facts.textContent = '';
    md.facts.forEach(([k, v]) => {
      const d = document.createElement('div'); d.className = 'stat';
      d.innerHTML = '<div class="k"></div><div class="v"></div>';
      d.querySelector('.k').textContent = k; d.querySelector('.v').textContent = v;
      facts.appendChild(d);
    });

    // Ranked bars: one series, one color; status is carried by icon + words, never by bar color.
    const rows = md.rows.slice().sort((a, b) => b.g - a.g);
    const max = rows[0].g;
    const box = $('#compBars');
    box.textContent = '';
    rows.forEach(r => {
      const row = document.createElement('div');
      row.className = 'hbar hbar-status';
      row.tabIndex = 0;
      row.innerHTML = `<span class="hbar-label"></span><span class="hbar-track"><span class="hbar-fill"></span></span><span class="hbar-val"></span><span class="status">${RL.statusIcon(r.status.s)}<span></span></span>`;
      row.querySelector('.hbar-label').textContent = r.name;
      const fill = row.querySelector('.hbar-fill');
      fill.style.width = Math.max(0.4, 100 * r.g / max) + '%';
      fill.style.background = C.eol;
      row.querySelector('.hbar-val').textContent = massFmt(r.g);
      row.querySelector('.status span').textContent = r.status.label;
      const show = ev => {
        const rect = ev.type === 'focus' ? row.getBoundingClientRect() : null;
        RL.tip.show(rect ? rect.left + 160 : ev.clientX, rect ? rect.top : ev.clientY, {
          title: r.name,
          rows: [{ color: C.eol, kind: 'box', value: massFmt(r.g), name: `${md.unit}, ${RL.pct(r.pct, r.pct < 0.01 ? 2 : 1)} of total` }],
          foot: r.status.label
        });
      };
      row.addEventListener('pointermove', show); row.addEventListener('focus', show);
      row.addEventListener('pointerleave', () => RL.tip.hide()); row.addEventListener('blur', () => RL.tip.hide());
      box.appendChild(row);
    });

    // Why each status: one line per distinct status, with sources.
    const seen = new Map();
    rows.forEach(r => { const key = r.status.s + '|' + r.status.why; if (!seen.has(key)) seen.set(key, r); });
    const notes = $('#statusNotes');
    notes.textContent = '';
    if (state.product === 'pv') {
      const li = document.createElement('li');
      li.innerHTML = `${RL.statusIcon('warning')}<span>${cite('Percentages are what the PV_ICE baseline recovers from a module once it reaches a recycler. In the baseline only 6% of retired modules get there: 15% are collected and 40% of those are recycled {ovaitt2022}.')}</span>`;
      notes.appendChild(li);
    } else {
      seen.forEach(r => {
        const names = rows.filter(x => x.status.why === r.status.why).map(x => x.name.split(' (')[0].toLowerCase());
        const li = document.createElement('li');
        li.innerHTML = `${RL.statusIcon(r.status.s)}<span><strong></strong> ${cite(r.status.why)}</span>`;
        li.querySelector('strong').textContent = `${r.status.label}: ${names.join(', ')}.`;
        notes.appendChild(li);
      });
    }

    RL.renderTable($('#compTable'), [
      { label: 'Component', value: r => r.name },
      { label: 'Mass ' + md.unit, value: r => massFmt(r.g) },
      { label: 'Share', value: r => RL.pct(r.pct, 1) },
      { label: 'Recycling status', value: r => r.status.label }
    ], rows, 'Composition');

    // Elements
    const eb = $('#elements');
    eb.textContent = '';
    md.els.forEach(e => {
      const link = MAP_LINK[e.sym];
      const el = document.createElement(link ? 'a' : 'div');
      el.className = 'el';
      if (link) { el.href = 'map.html#' + link; el.title = `See where ${ELNAME[e.sym].toLowerCase()} is mined`; }
      el.innerHTML = `<span class="z">${Z[e.sym] || ''}</span><span class="sym"></span><span class="kg"></span><span class="nm"></span>`;
      el.querySelector('.sym').textContent = e.sym;
      el.querySelector('.kg').textContent = massFmt(e.kg * 1000);
      el.querySelector('.nm').innerHTML = `${ELNAME[e.sym]}, ${cite(e.note)}${link ? '<br>Mining map' : ''}`;
      eb.appendChild(el);
    });
    $('#elemSub').textContent = state.product === 'battery'
      ? 'Element masses in one pack, from cathode stoichiometry and the pack inventory. Linked tiles open the mining map.'
      : state.product === 'pv'
        ? `Element masses ${md.unit} for modules installed in ${state.pvYear}. Linked tiles open the mining map.`
        : 'Element masses in one turbine. Linked tiles open the mining map.';

    const inn = $('#innov');
    inn.textContent = '';
    T[state.product === 'pv' ? 'pv' : state.product].innovations.forEach(it => {
      const li = document.createElement('li');
      li.innerHTML = `<h3></h3><p>${cite(it.p)}</p>`;
      li.querySelector('h3').textContent = it.t;
      inn.appendChild(li);
    });
  }

  function render() {
    document.querySelectorAll('#productTabs [role="tab"]').forEach(t => {
      const on = t.dataset.id === state.product;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
    $('#productPanel').setAttribute('aria-labelledby', 'tab-' + state.product);
    renderVariantControls();
    renderBody();
  }

  function init() {
    buildTabs();
    const h = location.hash.replace('#', '');
    if (['battery', 'pv', 'turbine'].includes(h)) state.product = h;
    render();
    RL.onTheme(renderBody);
    window.addEventListener('hashchange', () => { const k = location.hash.replace('#', ''); if (['battery', 'pv', 'turbine'].includes(k)) { state.product = k; render(); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
