/*
 * Design Inspector - runs in the page. extract() walks visible elements and returns the design
 * facts (colours by usage and area, fonts, type styles, spacing, radii, shadows, CSS variables,
 * breakpoints). pick() starts the element picker with an in-page inspector card.
 */
(function (root) {
  'use strict';

  function hexOf(s) {
    const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)/.exec(s || '');
    if (!m) return null;
    const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4];
    if (a === 0) return null;
    const h = (v) => Math.round(+v).toString(16).padStart(2, '0');
    return '#' + h(m[1]) + h(m[2]) + h(m[3]) + (a < 1 ? h(a * 255) : '');
  }
  function selOf(el) {
    if (el.id) return '#' + CSS.escape(el.id);
    const parts = []; let e = el;
    while (e && e.nodeType === 1 && parts.length < 4 && e !== document.body) {
      let p = e.tagName.toLowerCase();
      const cls = [...e.classList].filter((c) => !/^(is-|has-|js-)|[:[\]]/.test(c)).slice(0, 2);
      if (cls.length) p += '.' + cls.map((c) => CSS.escape(c)).join('.');
      parts.unshift(p); e = e.parentElement;
    }
    return parts.join(' > ');
  }
  const firstFamily = (stack) => String(stack || '').split(',')[0].trim().replace(/^["']|["']$/g, '');

  function extract() {
    const t0 = performance.now();
    const colors = new Map(); const fonts = new Map(); const types = new Map(); const spacing = new Map(); const radii = new Map(); const shadows = new Map();
    const addColor = (hex, use, area, el) => {
      if (!hex) return;
      let c = colors.get(hex); if (!c) { c = { hex, count: 0, area: 0, uses: { text: 0, bg: 0, border: 0, fill: 0 }, sel: selOf(el) }; colors.set(hex, c); }
      c.count++; c.area += area; c.uses[use]++;
    };
    const inc = (map, key) => map.set(key, (map.get(key) || 0) + 1);
    const els = document.body ? document.body.querySelectorAll('*') : [];
    let visited = 0;
    for (const el of els) {
      if (visited >= 6000) break;
      if (/^(SCRIPT|STYLE|NOSCRIPT|META|LINK|TEMPLATE|BR|HEAD|TITLE)$/.test(el.tagName)) continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      visited++;
      const area = Math.min(r.width * r.height, 4e6);
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (hasText) {
        addColor(hexOf(cs.color), 'text', 0, el);
        const fam = firstFamily(cs.fontFamily); const size = Math.round(parseFloat(cs.fontSize) * 2) / 2; const weight = parseInt(cs.fontWeight, 10) || 400;
        let f = fonts.get(fam); if (!f) { f = { family: fam, stack: cs.fontFamily, count: 0, weights: new Set(), sizes: new Set() }; fonts.set(fam, f); }
        f.count++; f.weights.add(weight); f.sizes.add(size);
        const lh = cs.lineHeight === 'normal' ? 'normal' : Math.round(parseFloat(cs.lineHeight) / parseFloat(cs.fontSize) * 100) / 100;
        const key = `${size}|${weight}|${fam}`;
        let ty = types.get(key);
        if (!ty) { const txt = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim(); ty = { size, weight, family: fam, stack: cs.fontFamily, lineHeight: lh, letterSpacing: cs.letterSpacing, transform: cs.textTransform, count: 0, sample: txt.slice(0, 60), tag: el.tagName.toLowerCase(), sel: selOf(el) }; types.set(key, ty); }
        ty.count++;
      }
      addColor(hexOf(cs.backgroundColor), 'bg', area, el);
      ['Top', 'Right', 'Bottom', 'Left'].forEach((s) => { if (parseFloat(cs['border' + s + 'Width']) > 0 && cs['border' + s + 'Style'] !== 'none') addColor(hexOf(cs['border' + s + 'Color']), 'border', 0, el); });
      if (el instanceof SVGElement) { addColor(hexOf(cs.fill), 'fill', 0, el); if (cs.stroke !== 'none') addColor(hexOf(cs.stroke), 'fill', 0, el); }
      ['margin', 'padding'].forEach((p) => ['Top', 'Right', 'Bottom', 'Left'].forEach((s) => { const v = Math.round(parseFloat(cs[p + s])); if (v > 0 && v <= 400) inc(spacing, v); }));
      ['rowGap', 'columnGap'].forEach((g) => { const v = Math.round(parseFloat(cs[g])); if (v > 0 && v <= 400) inc(spacing, v); });
      if (cs.borderRadius && cs.borderRadius !== '0px') inc(radii, cs.borderRadius.split(' ')[0]);
      if (cs.boxShadow && cs.boxShadow !== 'none') inc(shadows, cs.boxShadow);
    }
    // CSS custom properties on :root (Chromium enumerates them in computed style)
    const rootCs = getComputedStyle(document.documentElement); const vars = [];
    for (let i = 0; i < rootCs.length; i++) { const n = rootCs[i]; if (n.startsWith('--')) vars.push({ name: n, value: rootCs.getPropertyValue(n).trim() }); }
    // breakpoints from readable stylesheets
    const bps = new Set(); let blockedSheets = 0;
    const scan = (rules) => { for (const r of rules) { if (r.media && r.conditionText) (r.conditionText.match(/(min|max)-width:\s*([\d.]+)(px|em|rem)/g) || []).forEach((m) => { const x = /([\d.]+)(px|em|rem)/.exec(m); bps.add(Math.round(+x[1] * (x[2] === 'px' ? 1 : 16))); }); if (r.cssRules) scan(r.cssRules); } };
    for (const sh of document.styleSheets) { try { scan(sh.cssRules); } catch (e) { blockedSheets++; } }
    const sortBy = (arr, k) => arr.sort((a, b) => b[k] - a[k]);
    return {
      url: location.href, title: document.title, at: Date.now(), elements: visited, ms: Math.round(performance.now() - t0), viewport: { w: innerWidth, h: innerHeight },
      colors: sortBy([...colors.values()], 'count').sort((a, b) => (b.count + b.area / 5000) - (a.count + a.area / 5000)),
      fonts: sortBy([...fonts.values()].map((f) => ({ family: f.family, stack: f.stack, count: f.count, weights: [...f.weights].sort((a, b) => a - b), sizes: [...f.sizes].sort((a, b) => a - b) })), 'count'),
      type: [...types.values()].sort((a, b) => b.size - a.size || b.weight - a.weight),
      spacing: [...spacing.entries()].map(([px, count]) => ({ px, count })).sort((a, b) => a.px - b.px),
      radii: [...radii.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count),
      shadows: [...shadows.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count),
      vars: vars.slice(0, 400), breakpoints: [...bps].sort((a, b) => a - b), blockedSheets
    };
  }

  // ---------------------------------------------------------------- element picker
  function pick() {
    if (window.__diPick) { window.__diPick.stop(); }
    const host = document.createElement('div'); host.id = '__design_inspector';
    Object.assign(host.style, { position: 'fixed', inset: '0', zIndex: 2147483647, pointerEvents: 'none' });
    const sh = host.attachShadow({ mode: 'open' });
    sh.innerHTML = `<style>
      .box{position:fixed;pointer-events:none;outline:2px solid #e24d8b;background:rgba(226,77,139,.08);border-radius:2px;transition:all .05s}
      .pad{position:fixed;pointer-events:none;background:rgba(0,184,148,.18)}
      .tip{position:fixed;pointer-events:none;background:#16191f;color:#fff;font:600 11.5px/1.5 system-ui,sans-serif;padding:3px 8px;border-radius:6px;white-space:nowrap}
      .tip span{color:#f2a600;font-weight:500}
      .hint{position:fixed;top:12px;left:50%;transform:translateX(-50%);pointer-events:none;background:#16191f;color:#fff;font:600 12px system-ui,sans-serif;padding:6px 12px;border-radius:999px;box-shadow:0 6px 20px rgba(0,0,0,.3)}
      .card{position:fixed;right:16px;top:16px;width:320px;max-height:calc(100vh - 32px);overflow:auto;pointer-events:auto;background:#fff;color:#16191f;border-radius:12px;box-shadow:0 18px 50px rgba(0,0,0,.35);font:13px/1.45 system-ui,sans-serif}
      .card header{display:flex;align-items:center;gap:8px;padding:10px 12px;background:linear-gradient(135deg,#e24d8b,#f2a600);color:#fff;border-radius:12px 12px 0 0}
      .card header b{flex:1;font-family:ui-monospace,Consolas,monospace;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .card button{all:unset;cursor:pointer;padding:3px 9px;border-radius:6px;background:rgba(255,255,255,.22);font-weight:600;font-size:12px}
      .sec{padding:8px 12px;border-bottom:1px solid #eee}
      .sec h5{margin:0 0 4px;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:#8a8f98}
      .kv{display:grid;grid-template-columns:96px 1fr;gap:2px 8px;font-size:12px}
      .kv span:nth-child(odd){color:#5f6368}
      .kv code{font-family:ui-monospace,Consolas,monospace;font-size:11.5px;overflow-wrap:anywhere}
      .sw{display:inline-block;width:12px;height:12px;border-radius:3px;border:1px solid rgba(0,0,0,.15);vertical-align:-2px;margin-right:5px}
      .bm{position:relative;margin:4px auto;width:250px;text-align:center;font:11px ui-monospace,Consolas,monospace}
      .bm div{border:1px dashed #aab;padding:4px 10px;position:relative}
      .bm .m{background:#fdf0dc}.bm .b{background:#fbe3a5;border-style:solid}.bm .p{background:#d7f2e3}.bm .c{background:#d6e6fb;padding:6px}
      .bm .lab{position:absolute;left:4px;top:1px;font-size:9px;color:#8a8f98}
      pre{margin:0;font:11.5px/1.5 ui-monospace,Consolas,monospace;white-space:pre-wrap;background:#f6f7f9;border-radius:6px;padding:6px 8px}
      .foot{display:flex;gap:6px;padding:8px 12px}.foot button{background:#16191f;color:#fff}
    </style><div class="pad" hidden></div><div class="box" hidden></div><div class="tip" hidden></div><div class="hint">Click an element to inspect it · Esc to exit</div>`;
    document.documentElement.appendChild(host);
    const box = sh.querySelector('.box'); const tip = sh.querySelector('.tip'); const pad = sh.querySelector('.pad'); const hint = sh.querySelector('.hint');
    let current = null; let locked = false;
    const px = (v) => Math.round(parseFloat(v) || 0);
    function place(el) {
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      Object.assign(box.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); box.hidden = false;
      Object.assign(pad.style, { left: r.left + px(cs.borderLeftWidth) + 'px', top: r.top + px(cs.borderTopWidth) + 'px', width: Math.max(0, r.width - px(cs.borderLeftWidth) - px(cs.borderRightWidth)) + 'px', height: Math.max(0, r.height - px(cs.borderTopWidth) - px(cs.borderBottomWidth)) + 'px', boxShadow: `inset ${px(cs.paddingLeft)}px ${px(cs.paddingTop)}px 0 0 rgba(0,184,148,.25), inset -${px(cs.paddingRight)}px -${px(cs.paddingBottom)}px 0 0 rgba(0,184,148,.25)`, background: 'transparent' }); pad.hidden = false;
      tip.innerHTML = ''; tip.append(el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + ([...el.classList][0] ? '.' + [...el.classList][0] : ''), Object.assign(document.createElement('span'), { textContent: `  ${Math.round(r.width)}×${Math.round(r.height)}  ${px(cs.fontSize)}px ${firstFamily(cs.fontFamily)}` }));
      tip.hidden = false; tip.style.left = Math.min(innerWidth - 260, Math.max(4, r.left)) + 'px'; tip.style.top = (r.top > 28 ? r.top - 26 : r.bottom + 4) + 'px';
    }
    function cssOf(el) {
      const cs = getComputedStyle(el);
      const keep = ['display', 'position', 'width', 'height', 'margin', 'padding', 'gap', 'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'text-transform', 'color', 'background-color', 'background-image', 'border', 'border-radius', 'box-shadow', 'opacity'];
      const defaults = { position: 'static', gap: 'normal', 'letter-spacing': 'normal', 'text-transform': 'none', 'background-color': 'rgba(0, 0, 0, 0)', 'background-image': 'none', 'border-radius': '0px', 'box-shadow': 'none', opacity: '1', margin: '0px', padding: '0px' };
      const lines = [];
      keep.forEach((k) => { let v = cs.getPropertyValue(k); if (k === 'border') v = cs.borderTopWidth !== '0px' ? `${cs.borderTopWidth} ${cs.borderTopStyle} ${hexOf(cs.borderTopColor) || cs.borderTopColor}` : ''; if (/color/.test(k)) v = hexOf(v) || (k === 'color' ? v : ''); if (!v || defaults[k] === v) return; lines.push(`  ${k}: ${v};`); });
      return `${selOf(el)} {\n${lines.join('\n')}\n}`;
    }
    function card(el) {
      const old = sh.querySelector('.card'); if (old) old.remove();
      const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
      const c = document.createElement('div'); c.className = 'card';
      const sw = (v) => { const h = hexOf(v); return h ? `<span class="sw" style="background:${h}"></span><code>${h}</code>` : '<code>transparent</code>'; };
      const esc = (s) => String(s).replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));
      const m = (s) => px(cs['margin' + s]); const p = (s) => px(cs['padding' + s]); const b = (s) => px(cs['border' + s + 'Width']);
      c.innerHTML = `<header><b title="${esc(selOf(el))}">${esc(selOf(el))}</b><button class="x" title="Close">✕</button></header>
        <div class="sec"><h5>Size</h5><div class="kv"><span>Box</span><code>${Math.round(r.width)} × ${Math.round(r.height)} px</code><span>Display</span><code>${esc(cs.display)}${cs.position !== 'static' ? ' · ' + esc(cs.position) : ''}</code></div></div>
        <div class="sec"><h5>Typography</h5><div class="kv"><span>Font</span><code>${esc(cs.fontFamily)}</code><span>Size / weight</span><code>${esc(cs.fontSize)} / ${esc(cs.fontWeight)}</code><span>Line height</span><code>${esc(cs.lineHeight)}</code>${cs.letterSpacing !== 'normal' ? `<span>Letter spacing</span><code>${esc(cs.letterSpacing)}</code>` : ''}</div></div>
        <div class="sec"><h5>Colour</h5><div class="kv"><span>Text</span><span>${sw(cs.color)}</span><span>Background</span><span>${sw(cs.backgroundColor)}</span>${b('Top') ? `<span>Border</span><span>${sw(cs.borderTopColor)}</span>` : ''}</div></div>
        <div class="sec"><h5>Box model</h5><div class="bm"><div class="m"><span class="lab">margin</span>${m('Top')}<div class="b"><span class="lab">border</span>${b('Top')}<div class="p"><span class="lab">padding</span>${p('Top')}<div class="c">${m('Left')}·${b('Left')}·${p('Left')} │ ${Math.round(r.width - p('Left') - p('Right') - b('Left') - b('Right'))}×${Math.round(r.height - p('Top') - p('Bottom') - b('Top') - b('Bottom'))} │ ${p('Right')}·${b('Right')}·${m('Right')}</div>${p('Bottom')}</div>${b('Bottom')}</div>${m('Bottom')}</div></div>
          <div class="kv">${cs.borderRadius !== '0px' ? `<span>Radius</span><code>${esc(cs.borderRadius)}</code>` : ''}${cs.boxShadow !== 'none' ? `<span>Shadow</span><code>${esc(cs.boxShadow)}</code>` : ''}</div></div>
        <div class="sec"><h5>CSS</h5><pre></pre></div>
        <div class="foot"><button class="cp">Copy CSS</button><button class="again">Pick another</button></div>`;
      const css = cssOf(el); c.querySelector('pre').textContent = css;
      c.querySelector('.x').onclick = stop;
      c.querySelector('.cp').onclick = () => navigator.clipboard.writeText(css).then(() => { c.querySelector('.cp').textContent = 'Copied ✓'; });
      c.querySelector('.again').onclick = () => { locked = false; c.remove(); hint.hidden = false; };
      sh.appendChild(c);
    }
    const onMove = (e) => { if (locked) return; const el = document.elementFromPoint(e.clientX, e.clientY); if (!el || el === host || el === current) return; current = el; place(el); };
    const onClick = (e) => { if (e.composedPath().includes(host)) return; e.preventDefault(); e.stopPropagation(); if (!current) return; locked = true; hint.hidden = true; place(current); card(current); };
    const onKey = (e) => { if (e.key === 'Escape') stop(); };
    function stop() { document.removeEventListener('mousemove', onMove, true); document.removeEventListener('click', onClick, true); document.removeEventListener('keydown', onKey, true); host.remove(); window.__diPick = null; }
    document.addEventListener('mousemove', onMove, true); document.addEventListener('click', onClick, true); document.addEventListener('keydown', onKey, true);
    window.__diPick = { stop, inspect: (el) => { current = el; locked = true; hint.hidden = true; place(el); card(el); } };
    return true;
  }

  const api = { extract, pick, hexOf, selOf };
  root.DesignExtract = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
