/* Design Inspector - side panel. */
(function () {
  'use strict';
  const { h, s, clear, btn, toast, copy, tabs, segmented, findingsList, fmt } = window.UI;
  const C = window.Charts;
  const D = window.Design;
  const app = document.getElementById('app');
  const DEMO = new URLSearchParams(location.search).get('demo');
  let tab = null; let facts = null; let report = null; let busy = false; let error = ''; let stale = false;
  let colorFmt = 'hex'; let exportFmt = 'css'; let colorFilter = 'all';

  const fmtColor = (hex) => { const c = D.parse(hex); return colorFmt === 'rgb' ? D.rgbString(c) : colorFmt === 'hsl' ? D.hslString(c) : hex; };
  const inkOn = (hex) => { const c = D.parse(hex); const base = c.a < 1 ? D.blendOver(c, { r: 255, g: 255, b: 255, a: 1 }) : c; return D.contrast(base, { r: 255, g: 255, b: 255, a: 1 }) > 2.6 ? '#fff' : '#16191f'; };
  const dot = (hex) => h('span', { class: 'dot', style: { background: hex }, title: hex });

  async function currentTab() { const [t] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }); return t || null; }
  async function inject(tabId) { await chrome.scripting.executeScript({ target: { tabId }, files: ['lib/extract.js'] }); }

  async function scan() {
    if (DEMO) { facts = window.DesignDemo.demoFacts(); report = D.consistency(facts); render(); return; }
    busy = true; error = ''; stale = false; render();
    try {
      tab = await currentTab();
      if (!tab || !/^(https?|file):/.test(tab.url || 'http:')) throw new Error('This page cannot be inspected (browser pages and the extension store are protected).');
      await inject(tab.id);
      const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => globalThis.DesignExtract.extract() });
      if (!r || !r.result) throw new Error('The page did not return results.');
      facts = r.result; facts.tabId = tab.id; report = D.consistency(facts);
    } catch (e) {
      error = /Cannot access|permission|activeTab|host/i.test(String(e.message)) ? 'NOACCESS' : String(e.message || e);
    }
    busy = false; render();
  }

  async function pick() {
    if (DEMO) { toast('Open a real page to pick elements'); return; }
    try {
      const t = (facts && facts.tabId) ? { id: facts.tabId } : await currentTab();
      await inject(t.id);
      await chrome.scripting.executeScript({ target: { tabId: t.id }, func: () => globalThis.DesignExtract.pick() });
      toast('Hover the page and click an element');
    } catch (e) { error = 'NOACCESS'; render(); }
  }

  async function inspectSel(sel) {
    if (DEMO || !facts || !sel) { if (sel) copy(sel); return; }
    try {
      await inject(facts.tabId);
      const [r] = await chrome.scripting.executeScript({ target: { tabId: facts.tabId }, func: (q) => { const el = document.querySelector(q); if (!el) return false; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); globalThis.DesignExtract.pick(); globalThis.__diPick.inspect(el); return true; }, args: [sel] });
      if (!r || !r.result) toast('Element not found. Re-scan the page.');
    } catch (e) { toast('Cannot reach the page. Re-scan.'); }
  }

  function download(name, text) {
    const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: name });
    document.body.appendChild(a); a.click(); a.remove();
  }

  // ---------------------------------------------------------------- render
  function scoreRing(v) {
    const R = 30; const Cc = 2 * Math.PI * R; const col = v >= 85 ? 'var(--good)' : v >= 60 ? 'var(--warning)' : 'var(--critical)';
    return s('svg', { viewBox: '0 0 72 72', role: 'img', 'aria-label': `Consistency ${v} of 100` },
      s('circle', { class: 'ring-bg', cx: 36, cy: 36, r: R, style: { fill: 'none', strokeWidth: 7 } }),
      s('circle', { cx: 36, cy: 36, r: R, transform: 'rotate(-90 36 36)', style: { fill: 'none', stroke: col, strokeWidth: 7, strokeLinecap: 'round', strokeDasharray: `${(Cc * v) / 100} ${Cc}` } }),
      s('text', { class: 'ring-val', x: 36, y: 38, 'text-anchor': 'middle', text: String(v) }),
      s('text', { class: 'ring-lbl', x: 36, y: 50, 'text-anchor': 'middle', text: 'CONSISTENCY' }));
  }

  function render() {
    clear(app);
    const title = facts ? facts.title || facts.url : tab ? tab.title : 'Design Inspector';
    const url = facts ? facts.url : tab ? tab.url : '';
    app.appendChild(h('div', { class: 'head' }, h('div', { class: 'logo' }, 'DI'),
      h('div', { class: 't' }, h('b', null, title || 'Untitled page'), h('div', { class: 'u', title: url }, url || 'Open a web page, then scan it')),
      h('div', { class: 'acts' },
        btn(busy ? 'Scanning…' : facts ? 'Re-scan' : 'Scan', scan, { kind: 'primary', sm: true, disabled: busy }),
        btn('⌖ Pick', pick, { sm: true, title: 'Pick an element on the page (Alt+Shift+I)' }))));
    if (DEMO) app.appendChild(h('div', { class: 'note' }, '🧪 Demo data for a made-up SaaS landing page. Click the toolbar button on any site to inspect it.'));
    if (stale && facts) app.appendChild(h('div', { class: 'note' }, 'The page changed since this scan.', btn('Re-scan', scan, { sm: true })));
    if (error === 'NOACCESS') app.appendChild(h('div', { class: 'note err' }, 'No access to this tab. Click the Design Inspector toolbar button while on the page, or allow it on all sites.',
      btn('Allow on all sites', async () => { const ok = await chrome.permissions.request({ origins: ['<all_urls>'] }); if (ok) scan(); }, { sm: true })));
    else if (error) app.appendChild(h('div', { class: 'note err' }, error));
    if (!facts) {
      app.appendChild(h('div', { class: 'cta' }, h('div', { class: 'big' }, busy ? '⏳' : '🎨'), h('h3', null, busy ? 'Reading the page…' : 'Extract this page\'s design system'),
        h('p', { class: 'muted' }, 'Colours, fonts, type scale, spacing, radii, shadows and contrast from the computed styles of every visible element. Export them as CSS variables, SCSS, a Tailwind theme or design-token JSON.'),
        busy ? null : h('div', { class: 'row', style: { justifyContent: 'center', gap: '8px' } }, btn('Scan page', scan, { kind: 'primary' }), btn('⌖ Pick an element', pick)),
        h('div', { class: 'mt-16' }, h('a', { href: '#', onclick: (e) => { e.preventDefault(); location.search = '?demo=1'; } }, 'See a demo'))));
      return;
    }
    const f = facts; const sp = report.spacing;
    app.appendChild(h('div', { class: 'summary' }, scoreRing(report.score),
      h('div', null, h('div', { class: 'stats' },
        [[f.colors.length, 'colours'], [f.fonts.length, 'fonts'], [new Set(f.type.map((t) => t.size)).size, 'font sizes'], [sp.base + 'px', 'grid · ' + Math.round(sp.share) + '%']].map(([v, k]) => h('div', { class: 'stat' }, h('div', { class: 'v' }, String(v)), h('div', { class: 'k' }, k)))),
      h('div', { class: 'strip', title: 'Palette by usage' }, f.colors.slice(0, 24).map((c) => h('span', { style: { background: c.hex, flexGrow: Math.max(1, Math.sqrt(c.count)) }, title: `${c.hex} · ${c.count} uses`, onclick: () => copy(c.hex) }))))));
    app.appendChild(h('div', { class: 'subtle', style: { fontSize: '11px', marginTop: '4px' } }, `${fmt.num(f.elements)} visible elements read in ${f.ms} ms`));
    const wrap = h('div', { class: 'tabwrap' }); app.appendChild(wrap);
    tabs(wrap, [
      { id: 'colors', label: 'Colours', render: renderColors },
      { id: 'type', label: 'Type', render: renderType },
      { id: 'space', label: 'Space', render: renderSpace },
      { id: 'contrast', label: 'Contrast', render: renderContrast },
      { id: 'tokens', label: 'Tokens', render: renderTokens },
      { id: 'issues', label: 'Issues', count: report.issues.length, render: (el) => el.appendChild(findingsList(report.issues, { emptyTitle: 'Consistent design', emptyText: 'No palette, type or spacing problems found.' })) }
    ], { key: 'di' });
  }

  function renderColors(el) {
    const f = facts;
    const sec = h('div', { class: 'sec' }); el.appendChild(sec);
    const grid = h('div', { class: 'swatches' });
    const draw = () => {
      clear(grid);
      f.colors.filter((c) => colorFilter === 'all' || c.uses[colorFilter] > 0).slice(0, 60).forEach((c) => {
        const name = D.colorName(D.parse(c.hex)); const uses = Object.entries(c.uses).filter(([, n]) => n).map(([k]) => k).join(' · ');
        grid.appendChild(h('div', { class: 'sw', title: `Click to copy ${fmtColor(c.hex)}\nFirst seen on ${c.sel}`, onclick: () => copy(fmtColor(c.hex)) },
          h('div', { class: 'chip' }, h('i', { style: { background: c.hex } }), h('em', { style: { color: inkOn(c.hex) } }, name)),
          h('div', { class: 'meta' }, h('code', null, fmtColor(c.hex)), h('div', { class: 'n' }, h('span', null, uses), h('span', null, fmt.compact(c.count) + '×')))));
      });
      if (!grid.children.length) grid.appendChild(h('div', { class: 'muted' }, 'No colours of this kind.'));
    };
    sec.appendChild(h('h4', null, 'Palette'));
    sec.appendChild(h('div', { class: 'ctrls' },
      segmented([{ value: 'all', label: 'All' }, { value: 'text', label: 'Text' }, { value: 'bg', label: 'Bg' }, { value: 'border', label: 'Border' }, { value: 'fill', label: 'SVG' }], colorFilter, (v) => { colorFilter = v; draw(); }),
      segmented([{ value: 'hex', label: 'HEX' }, { value: 'rgb', label: 'RGB' }, { value: 'hsl', label: 'HSL' }], colorFmt, (v) => { colorFmt = v; draw(); })));
    sec.appendChild(grid); draw();
    const dupes = D.nearDuplicates(f.colors.slice(0, 80));
    if (dupes.length) {
      el.appendChild(h('div', { class: 'sec' }, h('h4', null, `Near-duplicates (${dupes.length})`),
        h('div', { class: 'dupes' }, dupes.map((g) => h('div', { class: 'dupe' }, g.map((c, i) => [i ? h('span', { class: 'subtle' }, '≈') : null, dot(c.hex), h('code', null, c.hex), h('span', { class: 'subtle' }, `(${c.count})`)]),
          h('span', { class: 'subtle', style: { marginLeft: 'auto' } }, 'ΔE ' + D.deltaE(D.parse(g[0].hex), D.parse(g[1].hex)).toFixed(1)))))));
    }
    const top = [...f.colors].sort((a, b) => b.count - a.count).slice(0, 12).map((c) => ({ label: c.hex, value: c.count, color: c.hex, extra: [{ k: 'Area', v: fmt.compact(Math.round(c.area)) + ' px²' }] }));
    el.appendChild(h('div', { class: 'sec' }, h('h4', null, 'Usage'), C.hbars(top, { valueLabel: 'Uses', labelWidth: '84px' })));
    if (f.vars.length) {
      el.appendChild(h('div', { class: 'sec' }, h('h4', null, `CSS custom properties on :root (${f.vars.length})`, h('span', { class: 'sp' }), btn('Copy', () => copy(':root {\n' + f.vars.map((v) => `  ${v.name}: ${v.value};`).join('\n') + '\n}'), { sm: true })),
        h('div', { class: 'vars' }, f.vars.slice(0, 120).map((v) => { const c = D.parse(v.value); return h('div', null, c ? dot(D.toHex(c)) : h('span', { class: 'dot none' }), h('span', { class: 'vn' }, v.name), h('span', { class: 'vv', title: v.value }, v.value)); }))));
    }
  }

  function renderType(el) {
    const f = facts; const sc = report.scale;
    el.appendChild(h('div', { class: 'sec' }, h('h4', null, 'Font families'),
      f.fonts.map((x) => h('div', { class: 'fam' }, h('div', { class: 'aa', style: { fontFamily: x.stack } }, 'Aa'),
        h('div', { class: 'info' }, h('b', null, x.family), h('code', { title: x.stack }, x.stack), h('div', { class: 'subtle', style: { fontSize: '11px' } }, `weights ${x.weights.join(', ')} · ${x.sizes.length} sizes`)),
        h('span', { class: 'subtle' }, fmt.compact(x.count) + '×'), btn('Copy', () => copy(`font-family: ${x.stack};`), { sm: true })))));
    el.appendChild(h('div', { class: 'sec' }, h('h4', null, 'Type styles', h('span', { class: 'sp' }), sc.ratio ? h('span', { style: { textTransform: 'none', letterSpacing: 0 } }, `scale ≈ ${sc.ratio} (${sc.name})`) : null),
      f.type.slice(0, 40).map((t) => h('div', { class: 'typerow', title: 'Click to inspect this element on the page', onclick: () => inspectSel(t.sel) },
        h('div', { class: 'smp', style: { fontFamily: t.stack, fontSize: Math.min(34, t.size) + 'px', fontWeight: t.weight, letterSpacing: t.letterSpacing, textTransform: t.transform } }, t.sample || 'The quick brown fox'),
        h('div', { class: 'spec' }, `${t.size}px / ${t.weight}`),
        h('div', { class: 'sub' }, h('span', null, t.family), h('span', null, 'line-height ' + t.lineHeight), t.letterSpacing !== 'normal' ? h('span', null, 'tracking ' + t.letterSpacing) : null, h('span', null, '<' + t.tag + '>'), h('span', null, fmt.compact(t.count) + '×'))))));
  }

  function renderSpace(el) {
    const f = facts; const sp = report.spacing;
    const vals = f.spacing.filter((v) => v.px <= 128);
    el.appendChild(h('div', { class: 'sec' }, h('h4', null, 'Spacing values (margin, padding, gap)', h('span', { class: 'sp' }), h('span', { style: { textTransform: 'none', letterSpacing: 0 } }, `${sp.share}% on a ${sp.base}px grid`)),
      C.columns({ categories: vals.map((v) => v.px + ''), series: [{ name: 'Uses', values: vals.map((v) => v.count), color: 'var(--s1)' }] }, { height: 170, ariaLabel: 'Spacing histogram' }),
      h('div', { class: 'chips mt-8' }, vals.map((v) => h('span', { class: 'chiplet' + (v.px > 2 && v.px % sp.base ? ' off' : ''), title: `${v.count} uses${v.px > 2 && v.px % sp.base ? ' · off grid' : ''}` }, v.px + 'px')))));
    if (f.radii.length) el.appendChild(h('div', { class: 'sec' }, h('h4', null, `Border radius (${f.radii.length})`),
      h('div', { class: 'radii' }, f.radii.slice(0, 12).map((r) => h('div', { class: 'rbox', onclick: () => copy(`border-radius: ${r.value};`), title: 'Copy' }, h('i', { style: { borderRadius: /9999|50%/.test(r.value) ? '999px' : r.value } }), `${r.value} · ${r.count}×`)))));
    if (f.shadows.length) el.appendChild(h('div', { class: 'sec' }, h('h4', null, `Box shadows (${f.shadows.length})`),
      h('div', { class: 'shadows' }, f.shadows.slice(0, 12).map((x, i) => h('div', { class: 'shbox', onclick: () => copy(`box-shadow: ${x.value};`), title: x.value }, h('i', { style: { boxShadow: x.value } }), `shadow ${i + 1} · ${x.count}×`)))));
    el.appendChild(h('div', { class: 'sec' }, h('h4', null, 'Media query breakpoints'),
      f.breakpoints.length ? h('div', { class: 'bp' }, f.breakpoints.map((b) => h('span', { class: 'chiplet' }, b + 'px'))) : h('div', { class: 'muted' }, 'None found in readable stylesheets.'),
      f.blockedSheets ? h('div', { class: 'subtle', style: { fontSize: '11px', marginTop: '4px' } }, `${f.blockedSheets} cross-origin stylesheet(s) could not be read.`) : null));
  }

  function renderContrast(el) {
    const f = facts;
    const texts = f.colors.filter((c) => c.uses.text > 0).slice(0, 8);
    const bgs = f.colors.filter((c) => c.uses.bg > 0 && D.parse(c.hex).a >= 0.6).slice(0, 5);
    if (!texts.length || !bgs.length) { el.appendChild(h('div', { class: 'muted mt-16' }, 'Not enough text and background colours to compare.')); return; }
    const m = D.contrastMatrix(texts, bgs);
    const tbl = h('table', null, h('thead', null, h('tr', null, h('th', null, 'text ↓ / bg →'), bgs.map((b) => h('th', null, dot(b.hex), ' ', b.hex)))),
      h('tbody', null, m.map((row) => h('tr', null, h('th', { style: { textAlign: 'left' } }, dot(row.text), ' ', row.text),
        row.cells.map((c) => h('td', { style: { background: c.bg, color: row.text }, title: `${c.ratio}:1 · ${c.aaa ? 'AAA' : c.aa ? 'AA' : c.aaLarge ? 'AA large text only' : 'fails'}` },
          h('b', null, 'Aa'), h('span', { class: 'v' + (c.aa ? '' : c.aaLarge ? ' warn' : ' fail') }, c.ratio.toFixed(1) + ' ' + (c.aaa ? 'AAA' : c.aa ? 'AA' : c.aaLarge ? 'AA18' : '✕'))))))));
    el.appendChild(h('div', { class: 'sec' }, h('h4', null, 'Text × background contrast (WCAG 2.2)'), h('div', { class: 'matrix' }, tbl),
      h('div', { class: 'subtle mt-8', style: { fontSize: '11px' } }, 'AA needs 4.5:1 for body text and 3:1 for large text (24px, or 18.66px bold). AAA needs 7:1. Every pair is shown, including ones the page may never use together.')));
    const pairs = []; m.forEach((r) => r.cells.forEach((c) => pairs.push({ text: r.text, bg: c.bg, ratio: c.ratio })));
    const failing = pairs.filter((p) => p.ratio < 4.5 && p.ratio >= 1.5).sort((a, b) => a.ratio - b.ratio).slice(0, 8);
    if (failing.length) el.appendChild(h('div', { class: 'sec' }, h('h4', null, 'Weakest pairs'),
      C.hbars(failing.map((p) => ({ label: `${p.text} on ${p.bg}`, value: p.ratio, color: p.ratio >= 3 ? 'var(--warning)' : 'var(--critical)' })), { fmt: (v) => v.toFixed(2) + ':1', max: 4.5, valueLabel: 'Ratio', labelWidth: '160px' })));
  }

  function renderTokens(el) {
    const t = D.tokens(facts);
    const out = h('pre', { class: 'code' });
    const ext = { css: 'tokens.css', scss: '_tokens.scss', tailwind: 'tailwind.config.js', json: 'tokens.json' };
    const draw = () => { out.textContent = D.exportTokens(t, exportFmt); };
    el.appendChild(h('div', { class: 'sec' }, h('h4', null, 'Export design tokens', h('span', { class: 'sp' }),
      btn('Copy', () => copy(out.textContent), { sm: true, kind: 'primary' }), btn('Download', () => download(ext[exportFmt], out.textContent), { sm: true })),
      segmented([{ value: 'css', label: 'CSS vars' }, { value: 'scss', label: 'SCSS' }, { value: 'tailwind', label: 'Tailwind' }, { value: 'json', label: 'Tokens JSON' }], exportFmt, (v) => { exportFmt = v; draw(); }),
      h('div', { class: 'mt-8' }, out),
      h('div', { class: 'subtle mt-8', style: { fontSize: '11px' } }, `${t.colors.length} colours, ${t.fontSizes.length} font sizes, ${t.spacing.length} spacing steps, ${t.radii.length} radii, ${t.shadows.length} shadows. Names are generated from hue and lightness; rename them to match your system. Tokens JSON follows the W3C Design Tokens format.`)));
    draw();
    el.appendChild(h('div', { class: 'sec' }, h('h4', null, 'Raw scan'), btn('Download scan JSON', () => download('design-scan.json', JSON.stringify(facts, null, 2)), { sm: true })));
  }

  // ---------------------------------------------------------------- lifecycle
  (async function init() {
    if (DEMO) { scan(); return; }
    tab = await currentTab(); render(); scan();
    chrome.tabs.onActivated.addListener(async () => { const t = await currentTab(); if (!facts || (t && t.id !== facts.tabId)) { tab = t; facts = null; error = ''; render(); } });
    chrome.tabs.onUpdated.addListener((id, info) => { if (facts && id === facts.tabId && info.status === 'complete') { stale = true; render(); } });
  })();
})();
