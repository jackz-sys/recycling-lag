/* Home page: the explorable sentence and its chart. */
(function () {
  'use strict';
  const RL = window.RL, d3 = window.d3;
  const $ = s => document.querySelector(s);
  const NOW = 2025;
  const S = { ratio: 10, life: 25 };
  const SPEC = {
    ratio: { min: 1, max: 30, step: 0.5, px: 7, fmt: v => RL.fmt(v, v % 1 ? 1 : 0) + '×', text: v => `${RL.fmt(v, 1)} times as many` },
    life: { min: 3, max: 60, step: 1, px: 7, fmt: v => `${v} years`, text: v => `${v} years` }
  };

  function clamp(k, v) {
    const s = SPEC[k];
    v = Math.round(v / s.step) * s.step;
    return Math.min(s.max, Math.max(s.min, v));
  }
  function set(k, v) {
    S[k] = clamp(k, v);
    update();
  }

  function update() {
    const g = Math.pow(S.ratio, 1 / S.life) - 1;
    const ceiling = 1 / S.ratio;
    document.querySelectorAll('.scrub').forEach(el => {
      const k = el.dataset.key;
      el.textContent = SPEC[k].fmt(S[k]);
      el.setAttribute('aria-valuenow', S[k]);
      el.setAttribute('aria-valuetext', SPEC[k].text(S[k]));
    });
    $('#heroResult').textContent = RL.pct(ceiling, ceiling < 0.1 ? 1 : 0);
    $('#heroGrowth').textContent = RL.pct(g, 1);
    $('#heroLife').textContent = S.life + '-year';
    const r = $('#sRatio'), l = $('#sLife');
    r.value = S.ratio; l.value = S.life;
    $('#sRatioOut').textContent = SPEC.ratio.fmt(S.ratio);
    $('#sLifeOut').textContent = SPEC.life.fmt(S.life);
    r.setAttribute('aria-valuetext', SPEC.ratio.text(S.ratio));
    l.setAttribute('aria-valuetext', SPEC.life.text(S.life));
    $('#heroThreshold').innerHTML = thresholdText(g);
    drawChart(g);
  }

  function thresholdText(g) {
    const grosse = RL.citeHTML('grosse2010', 'Grosse (2010)');
    if (g <= 0.0001) return 'With no growth at all, every new panel could be made from an old one.';
    if (g <= 0.0105) return `That is at or below the roughly 1% a year that ${grosse} identified as the point where recycling can keep up.`;
    return `That is far above the roughly 1% a year beyond which, ${grosse} argued, recycling mainly delays depletion rather than preventing it.`;
  }

  /* ---------- scrubbable numbers ---------- */
  function initScrub(el) {
    const k = el.dataset.key, s = SPEC[k];
    el.setAttribute('role', 'slider');
    el.tabIndex = 0;
    el.setAttribute('aria-valuemin', s.min);
    el.setAttribute('aria-valuemax', s.max);
    el.setAttribute('aria-label', k === 'ratio' ? 'How many times more panels are built this year' : 'Panel lifetime in years');
    let startX = 0, startV = 0, dragging = false;
    el.addEventListener('pointerdown', e => {
      dragging = true; startX = e.clientX; startV = S[k];
      el.setPointerCapture(e.pointerId); el.classList.add('dragging');
      e.preventDefault();
    });
    el.addEventListener('pointermove', e => {
      if (!dragging) return;
      set(k, startV + Math.round((e.clientX - startX) / s.px) * s.step);
    });
    const end = e => { if (!dragging) return; dragging = false; el.classList.remove('dragging'); try { el.releasePointerCapture(e.pointerId); } catch (_) { /* released */ } };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('keydown', e => {
      const big = s.step * 5;
      const map = { ArrowRight: s.step, ArrowUp: s.step, ArrowLeft: -s.step, ArrowDown: -s.step, PageUp: big, PageDown: -big };
      if (e.key in map) { e.preventDefault(); set(k, S[k] + map[e.key]); }
      else if (e.key === 'Home') { e.preventDefault(); set(k, s.min); }
      else if (e.key === 'End') { e.preventDefault(); set(k, s.max); }
    });
  }

  /* ---------- chart ---------- */
  function drawChart(g) {
    const C = RL.colors();
    const el = $('#heroChart');
    const w = Math.max(280, el.clientWidth), h = w < 460 ? 230 : 270;
    const m = { top: 14, right: 14, bottom: 28, left: 40 };
    const iw = w - m.left - m.right, ih = h - m.top - m.bottom;
    const L = S.life;
    const x0 = NOW - Math.max(2 * L, 20), x1 = NOW;
    const D = t => 100 * Math.pow(1 + g, t - NOW);
    const ret = t => Math.min(D(t), D(t - L));
    const steps = 160;
    const rows = d3.range(steps + 1).map(i => { const t = x0 + (x1 - x0) * i / steps; return { t, d: D(t), r: ret(t) }; });
    const x = d3.scaleLinear().domain([x0, x1]).range([0, iw]);
    const y = d3.scaleLinear().domain([0, d3.max(rows, r => r.d) * 1.08]).nice(4).range([ih, 0]);
    const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('width', w).attr('height', h).attr('role', 'img');
    svg.selectAll('*').remove();
    const G = svg.append('g').attr('transform', `translate(${m.left},${m.top})`);
    const yt = y.ticks(4);
    G.append('g').selectAll('line').data(yt).join('line').attr('x1', 0).attr('x2', iw).attr('y1', d => y(d)).attr('y2', d => y(d)).attr('stroke', C.grid);
    G.append('g').selectAll('text').data(yt).join('text').attr('x', -8).attr('y', d => y(d)).attr('dy', '0.32em').attr('text-anchor', 'end')
      .attr('fill', C.ink2).style('font-size', '11px').style('font-variant-numeric', 'tabular-nums').text(d => d);
    G.append('path').datum(rows).attr('d', d3.area().x(r => x(r.t)).y0(r => y(r.r)).y1(r => y(r.d))).attr('fill', C.mined).attr('fill-opacity', C.wash + 0.06);
    G.append('path').datum(rows).attr('d', d3.area().x(r => x(r.t)).y0(y(0)).y1(r => y(r.r))).attr('fill', C.recycled).attr('fill-opacity', C.wash + 0.12);
    G.append('path').datum(rows).attr('d', d3.line().x(r => x(r.t)).y(r => y(r.d))).attr('fill', 'none').attr('stroke', C.mined).attr('stroke-width', 2);
    G.append('path').datum(rows).attr('d', d3.line().x(r => x(r.t)).y(r => y(r.r))).attr('fill', 'none').attr('stroke', C.recycled).attr('stroke-width', 2);
    // Baseline and year ticks
    G.append('line').attr('x1', 0).attr('x2', iw).attr('y1', ih).attr('y2', ih).attr('stroke', C.axis);
    const ticks = [NOW - L, NOW];
    ticks.forEach((t, i) => {
      G.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', ih).attr('y2', ih + 4).attr('stroke', C.axis);
      G.append('text').attr('x', x(t)).attr('y', ih + 17).attr('text-anchor', i === 0 ? 'middle' : 'end').attr('fill', C.ink2).style('font-size', '11px')
        .text(i === 0 ? `${L} years ago` : 'This year');
    });
    // The lag: what was built then is what can return now.
    const then = NOW - L, hgt = D(then);
    if (x(then) > 0) {
      G.append('line').attr('x1', x(then)).attr('x2', x(NOW)).attr('y1', y(hgt)).attr('y2', y(hgt)).attr('stroke', C.ink).attr('stroke-width', 1);
      [[then, C.mined], [NOW, C.recycled]].forEach(([t, col]) => G.append('circle').attr('cx', x(t)).attr('cy', y(hgt)).attr('r', 4.5).attr('fill', col).attr('stroke', C.surface).attr('stroke-width', 2));
      const midX = (x(then) + x(NOW)) / 2;
      G.append('text').attr('x', midX).attr('y', y(hgt) - 8).attr('text-anchor', 'middle').attr('fill', C.ink).style('font-size', '11.5px').style('font-weight', 600)
        .style('paint-order', 'stroke').attr('stroke', C.surface).attr('stroke-width', 3)
        .text(`Built then, retiring now`);
    }
    // Direct labels at the right edge
    const last = rows[rows.length - 1];
    const lab = (txt, yy) => G.append('text').attr('x', iw - 4).attr('y', yy).attr('dy', '0.32em').attr('text-anchor', 'end').attr('fill', C.ink)
      .style('font-size', '12px').style('font-weight', 650).style('paint-order', 'stroke').attr('stroke', C.surface).attr('stroke-width', 3).text(txt);
    if (y(last.r) - y(last.d) > 40) lab('Must be mined', (y(last.r) + y(last.d)) / 2);
    if (ih - y(last.r) > 40) lab('Can come from recycling', (ih + y(last.r)) / 2 + 6);
    svg.attr('aria-label', `Chart: yearly material need, today = 100. With ${RL.fmt(S.ratio, 1)} times growth over a ${L}-year lifetime, perfectly recycled retiring panels supply ${RL.pct(1 / S.ratio)} of this year's need.`);
  }

  function init() {
    document.querySelectorAll('.scrub').forEach(initScrub);
    $('#sRatio').addEventListener('input', e => set('ratio', +e.target.value));
    $('#sLife').addEventListener('input', e => set('life', +e.target.value));
    update();
    RL.onResize($('#heroChart'), () => update());
    RL.onTheme(update);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
