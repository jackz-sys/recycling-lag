/* Shared helpers: theme, number formats, tooltip, citation popovers, table views, PNG export. */
(function () {
  'use strict';
  const RL = (window.RL = window.RL || {});
  const doc = document;

  /* ---------- theme ---------- */
  const THEME_KEY = 'rl-theme';
  function storedTheme() {
    try { return localStorage.getItem(THEME_KEY) || 'auto'; } catch (e) { return 'auto'; }
  }
  function applyTheme(mode) {
    const root = doc.documentElement;
    if (mode === 'light' || mode === 'dark') root.setAttribute('data-theme', mode);
    else root.removeAttribute('data-theme');
  }
  applyTheme(storedTheme());

  const themeListeners = [];
  RL.onTheme = function (cb) { themeListeners.push(cb); };
  function fireTheme() { themeListeners.forEach(cb => { try { cb(); } catch (e) { console.error(e); } }); }
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    (mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(fireTheme);
  }

  RL.colors = function () {
    const cs = getComputedStyle(doc.documentElement);
    const g = n => cs.getPropertyValue(n).trim();
    return {
      page: g('--page'), surface: g('--surface'), surface2: g('--surface-2'),
      ink: g('--ink'), ink2: g('--ink-2'), ink3: g('--ink-3'),
      rule: g('--rule'), grid: g('--grid'), axis: g('--axis'),
      recycled: g('--recycled'), mined: g('--mined'), eol: g('--eol'), flamingo: g('--flamingo'),
      good: g('--good'), warning: g('--warning'), serious: g('--serious'), critical: g('--critical'),
      wash: parseFloat(g('--wash')) || 0.16,
      dark: isDark()
    };
  };
  function isDark() {
    const t = doc.documentElement.getAttribute('data-theme');
    if (t) return t === 'dark';
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }
  RL.isDark = isDark;

  // Run fn with the light theme applied (used so exported figures are always light).
  RL.withLightTheme = async function (fn) {
    const root = doc.documentElement;
    const prev = root.getAttribute('data-theme');
    if (!isDark()) return fn();
    root.setAttribute('data-theme', 'light');
    fireTheme();
    try { return await fn(); }
    finally {
      if (prev) root.setAttribute('data-theme', prev); else root.removeAttribute('data-theme');
      fireTheme();
    }
  };

  function initThemeToggle() {
    const btn = doc.querySelector('.theme-toggle');
    if (!btn) return;
    const labels = { auto: 'Theme: auto', light: 'Theme: light', dark: 'Theme: dark' };
    const order = ['auto', 'light', 'dark'];
    let mode = storedTheme();
    btn.textContent = labels[mode];
    btn.addEventListener('click', () => {
      mode = order[(order.indexOf(mode) + 1) % order.length];
      try { localStorage.setItem(THEME_KEY, mode); } catch (e) { /* storage unavailable */ }
      applyTheme(mode);
      btn.textContent = labels[mode];
      fireTheme();
    });
  }

  /* ---------- numbers ---------- */
  const nfCache = {};
  function nf(digits) {
    const k = String(digits);
    if (!nfCache[k]) nfCache[k] = new Intl.NumberFormat('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
    return nfCache[k];
  }
  RL.fmt = function (v, digits) {
    if (v == null || !isFinite(v)) return 'n/a';
    if (digits == null) digits = Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2;
    return nf(digits).format(v);
  };
  RL.fmtCompact = function (v) {
    if (v == null || !isFinite(v)) return 'n/a';
    const a = Math.abs(v);
    if (a >= 1e9) return RL.fmt(v / 1e9, a >= 1e10 ? 0 : 1) + 'B';
    if (a >= 1e6) return RL.fmt(v / 1e6, a >= 1e7 ? 0 : 1) + 'M';
    if (a >= 1e4) return RL.fmt(v / 1e3, a >= 1e5 ? 0 : 1) + 'K';
    return RL.fmt(v, a >= 100 ? 0 : a >= 10 ? 1 : 2);
  };
  RL.pct = function (v, digits) {
    if (v == null || !isFinite(v)) return 'n/a';
    if (digits == null) digits = v < 0.1 && v > 0 ? 1 : 0;
    return nf(digits).format(100 * v) + '%';
  };

  /* ---------- tooltip ---------- */
  let tipEl = null;
  function tipNode() {
    if (!tipEl) {
      tipEl = doc.createElement('div');
      tipEl.className = 'tip';
      tipEl.setAttribute('role', 'status');
      tipEl.setAttribute('aria-live', 'polite');
      doc.body.appendChild(tipEl);
    }
    return tipEl;
  }
  // rows: [{color, kind: 'line'|'box', value, name}]
  RL.tip = {
    show(x, y, spec) {
      const el = tipNode();
      el.textContent = '';
      if (spec.title) {
        const t = doc.createElement('div'); t.className = 'tip-title'; t.textContent = spec.title; el.appendChild(t);
      }
      (spec.rows || []).forEach(r => {
        const row = doc.createElement('div'); row.className = 'row';
        const k = doc.createElement('span'); k.className = 'k' + (r.kind === 'box' ? ' box' : '');
        k.style.background = r.color || 'transparent';
        const v = doc.createElement('span'); v.className = 'v'; v.textContent = r.value;
        const n = doc.createElement('span'); n.className = 'n'; n.textContent = r.name;
        row.append(k, v, n); el.appendChild(row);
      });
      if (spec.foot) {
        const f = doc.createElement('div'); f.className = 'tip-foot'; f.textContent = spec.foot; el.appendChild(f);
      }
      el.classList.add('on');
      const pad = 14, w = el.offsetWidth, h = el.offsetHeight;
      let left = x + pad, top = y + pad;
      if (left + w > window.innerWidth - 8) left = x - w - pad;
      if (top + h > window.innerHeight - 8) top = y - h - pad;
      el.style.left = Math.max(8, left) + 'px';
      el.style.top = Math.max(8, top) + 'px';
    },
    hide() { if (tipEl) tipEl.classList.remove('on'); }
  };

  /* ---------- citations ---------- */
  RL.ref = key => (window.REFS || {})[key];
  RL.citeLabel = key => { const r = RL.ref(key); return r ? r.short : key; };
  // Inline citation as an HTML string (all strings here are authored in this repo).
  // It is a real link to the sources page, upgraded to a popover by the click handler below.
  RL.citeHTML = function (key, label) {
    return `<a class="cite" href="sources.html#${key}" data-ref="${key}" aria-haspopup="dialog">${label || RL.citeLabel(key)}</a>`;
  };
  RL.citeList = function (keys) {
    if (!keys || !keys.length) return '';
    return '(' + keys.map(k => RL.citeHTML(k)).join('; ') + ')';
  };
  // Replace {key} or {key1;key2} placeholders in authored text with parenthetical citations.
  RL.citeText = function (html) {
    return html.replace(/\{([\w;]+)\}/g, (_, ks) => RL.citeList(ks.split(';')));
  };
  let pop = null, popFor = null;
  function closePop() {
    if (pop) { pop.remove(); pop = null; }
    if (popFor) { popFor.setAttribute('aria-expanded', 'false'); popFor = null; }
  }
  function openPop(btn) {
    const key = btn.getAttribute('data-ref');
    const r = RL.ref(key);
    if (!r) return;
    closePop();
    pop = doc.createElement('div');
    pop.className = 'cite-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Reference');
    const txt = doc.createElement('div');
    txt.className = 'ref-text';
    txt.innerHTML = r.apa; // authored reference text from refs.js
    pop.appendChild(txt);
    const act = doc.createElement('div');
    act.className = 'ref-actions';
    const href = r.doi ? 'https://doi.org/' + r.doi : r.url;
    if (href) {
      const a = doc.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = r.doi ? 'Open DOI' : 'Open source'; act.appendChild(a);
    }
    const all = doc.createElement('a'); all.href = 'sources.html#' + key; all.textContent = 'All sources';
    act.appendChild(all);
    pop.appendChild(act);
    doc.body.appendChild(pop);
    const b = btn.getBoundingClientRect();
    const w = pop.offsetWidth;
    let left = window.scrollX + b.left;
    if (left + w > window.scrollX + window.innerWidth - 12) left = window.scrollX + window.innerWidth - 12 - w;
    pop.style.left = Math.max(window.scrollX + 12, left) + 'px';
    pop.style.top = (window.scrollY + b.bottom + 6) + 'px';
    btn.setAttribute('aria-expanded', 'true');
    popFor = btn;
  }
  doc.addEventListener('click', e => {
    const btn = e.target.closest && e.target.closest('.cite');
    if (btn && !(e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1)) {
      // On the sources page itself, let the link jump to the entry.
      if (/sources\.html$/.test(location.pathname) && btn.closest('main')) return;
      e.preventDefault();
      if (popFor === btn) closePop(); else openPop(btn);
      return;
    }
    if (pop && !pop.contains(e.target)) closePop();
  });
  doc.addEventListener('keydown', e => { if (e.key === 'Escape') { closePop(); RL.tip.hide(); } });
  window.addEventListener('resize', closePop);

  /* ---------- table view ---------- */
  // columns: [{label, value: row => string}]
  RL.renderTable = function (container, columns, rows, caption) {
    container.textContent = '';
    const wrap = doc.createElement('div'); wrap.className = 'table-scroll';
    const t = doc.createElement('table'); t.className = 'data-table';
    if (caption) { const c = doc.createElement('caption'); c.className = 'visually-hidden'; c.textContent = caption; t.appendChild(c); }
    const thead = doc.createElement('thead'); const hr = doc.createElement('tr');
    columns.forEach(c => { const th = doc.createElement('th'); th.scope = 'col'; th.textContent = c.label; hr.appendChild(th); });
    thead.appendChild(hr); t.appendChild(thead);
    const tb = doc.createElement('tbody');
    rows.forEach(r => {
      const tr = doc.createElement('tr');
      columns.forEach((c, i) => {
        const td = doc.createElement(i === 0 ? 'th' : 'td');
        if (i === 0) td.scope = 'row';
        td.textContent = c.value(r); tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
    t.appendChild(tb); wrap.appendChild(t); container.appendChild(wrap);
  };

  /* ---------- resize ---------- */
  RL.onResize = function (el, cb) {
    let last = 0, raf = 0;
    const ro = new ResizeObserver(entries => {
      const w = Math.round(entries[0].contentRect.width);
      if (w === last) return;
      last = w;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => cb(w));
    });
    ro.observe(el);
    return ro;
  };

  /* ---------- status icons (teardown) ---------- */
  RL.statusIcon = function (kind) {
    const c = { good: 'var(--good)', warning: 'var(--warning)', critical: 'var(--critical)', none: 'var(--ink-3)' }[kind] || 'var(--ink-3)';
    if (kind === 'good') return `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="${c}"/><path d="M4.6 8.3l2.2 2.2 4.6-4.8" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    if (kind === 'warning') return `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5l7 12.5H1z" fill="${c}"/><path d="M8 6v3.6" stroke="#0b0b0b" stroke-width="1.7" stroke-linecap="round"/><circle cx="8" cy="11.9" r="0.95" fill="#0b0b0b"/></svg>`;
    if (kind === 'critical') return `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="${c}"/><path d="M5.4 5.4l5.2 5.2M10.6 5.4l-5.2 5.2" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>`;
    return `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="${c}" stroke-width="1.6"/><path d="M5.2 8h5.6" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  };

  /* ---------- PNG export ---------- */
  const STYLE_PROPS = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray',
    'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-family', 'font-size', 'font-weight', 'font-stretch',
    'text-anchor', 'dominant-baseline', 'paint-order', 'font-variant-numeric', 'letter-spacing', 'visibility', 'display'];
  let fontDataCache = null;
  async function fontCSS() {
    if (fontDataCache !== null) return fontDataCache;
    try {
      const href = new URL('assets/fonts/archivo-latin-standard-normal.woff2', doc.baseURI).href;
      const buf = await (await fetch(href)).arrayBuffer();
      let bin = '';
      const bytes = new Uint8Array(buf);
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      fontDataCache = `@font-face{font-family:'Archivo';font-weight:100 900;font-stretch:62% 125%;src:url(data:font/woff2;base64,${btoa(bin)}) format('woff2');}`;
    } catch (e) {
      fontDataCache = '';
    }
    return fontDataCache;
  }

  // Render an on-page SVG chart to a PNG with a title, optional subtitle and a source line.
  RL.exportPNG = async function (svg, opts) {
    opts = opts || {};
    const C = RL.colors();
    const rect = svg.getBoundingClientRect();
    const W = Math.round(rect.width), H = Math.round(rect.height);
    const clone = svg.cloneNode(true);
    const src = svg.querySelectorAll('*');
    const dst = clone.querySelectorAll('*');
    for (let i = 0; i < src.length; i++) {
      const cs = getComputedStyle(src[i]);
      let style = '';
      for (const p of STYLE_PROPS) {
        const v = cs.getPropertyValue(p);
        if (v) style += `${p}:${v};`;
      }
      dst[i].setAttribute('style', style);
      dst[i].removeAttribute('class');
    }
    // Wrap the subtitle to the figure width (about 6.6 px per character at 13 px).
    const wrap = (str, max) => {
      const words = String(str || '').split(/\s+/), lines = [];
      let line = '';
      words.forEach(w => { if ((line + ' ' + w).trim().length > max) { lines.push(line.trim()); line = w; } else line += ' ' + w; });
      if (line.trim()) lines.push(line.trim());
      return lines;
    };
    const subLines = opts.subtitle ? wrap(opts.subtitle, Math.max(40, Math.floor(W / 6.6))) : [];
    const titleLines = opts.title ? wrap(opts.title, Math.max(30, Math.floor(W / 9.4))) : [];
    const srcLines = opts.source ? wrap(opts.source, Math.max(40, Math.floor(W / 6.0))) : [];
    const pad = 24, titleH = titleLines.length ? titleLines.length * 23 + 7 : 0, subH = subLines.length * 19 + (subLines.length ? 4 : 0), footH = srcLines.length ? 18 + srcLines.length * 16 : 8;
    const totalW = W + pad * 2, totalH = H + pad + titleH + subH + footH + 10;
    const ns = 'http://www.w3.org/2000/svg';
    const out = doc.createElementNS(ns, 'svg');
    out.setAttribute('xmlns', ns);
    out.setAttribute('width', totalW);
    out.setAttribute('height', totalH);
    out.setAttribute('viewBox', `0 0 ${totalW} ${totalH}`);
    const style = doc.createElementNS(ns, 'style');
    style.textContent = await fontCSS();
    out.appendChild(style);
    const bg = doc.createElementNS(ns, 'rect');
    bg.setAttribute('width', totalW); bg.setAttribute('height', totalH); bg.setAttribute('fill', C.surface);
    out.appendChild(bg);
    const fam = "Archivo, 'Segoe UI', Helvetica, Arial, sans-serif";
    function text(str, x, y, size, weight, color) {
      const t = doc.createElementNS(ns, 'text');
      t.setAttribute('x', x); t.setAttribute('y', y);
      t.setAttribute('style', `font-family:${fam};font-size:${size}px;font-weight:${weight};fill:${color};`);
      t.textContent = str;
      out.appendChild(t);
    }
    let y = pad;
    titleLines.forEach((ln, i) => text(ln, pad, y + 18 + i * 23, 17, 650, C.ink));
    y += titleH;
    subLines.forEach((ln, i) => text(ln, pad, y + 12 + i * 19, 13, 400, C.ink2));
    y += subH;
    const g = doc.createElementNS(ns, 'g');
    g.setAttribute('transform', `translate(${pad},${y + 6})`);
    clone.removeAttribute('width'); clone.removeAttribute('height');
    clone.setAttribute('width', W); clone.setAttribute('height', H);
    clone.setAttribute('overflow', 'visible');
    g.appendChild(clone);
    out.appendChild(g);
    srcLines.forEach((ln, i) => text(ln, pad, totalH - 16 - (srcLines.length - 1 - i) * 16, 11.5, 400, C.ink2));

    const xml = new XMLSerializer().serializeToString(out);
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
    try {
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
      const scale = W < 600 ? 3 : 2;
      const canvas = doc.createElement('canvas');
      canvas.width = totalW * scale; canvas.height = totalH * scale;
      const ctx = canvas.getContext('2d');
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
      const a = doc.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (opts.filename || 'figure') + '.png';
      doc.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  /* ---------- init ---------- */
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', initThemeToggle);
  else initThemeToggle();
})();
