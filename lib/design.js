/*
 * Design Inspector - pure design maths: colour conversion and naming, near-duplicate detection,
 * contrast matrix, spacing / type scale analysis and token export (CSS, SCSS, Tailwind, W3C JSON).
 */
(function (root) {
  'use strict';

  // ---------------------------------------------------------------- colour
  function parse(s) {
    const t = String(s || '').trim().toLowerCase();
    let m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)$/.exec(t);
    if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4] };
    m = /^#([0-9a-f]{3,8})$/.exec(t);
    if (m) {
      let x = m[1]; if (x.length <= 4) x = x.split('').map((c) => c + c).join('');
      return { r: parseInt(x.slice(0, 2), 16), g: parseInt(x.slice(2, 4), 16), b: parseInt(x.slice(4, 6), 16), a: x.length === 8 ? Math.round(parseInt(x.slice(6, 8), 16) / 255 * 100) / 100 : 1 };
    }
    return null;
  }
  const h2 = (v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0');
  function toHex(c) { return '#' + h2(c.r) + h2(c.g) + h2(c.b) + (c.a < 1 ? h2(c.a * 255) : ''); }
  function toHsl(c) {
    const r = c.r / 255; const g = c.g / 255; const b = c.b / 255; const max = Math.max(r, g, b); const min = Math.min(r, g, b);
    let hh = 0; let s = 0; const l = (max + min) / 2; const d = max - min;
    if (d) { s = l > 0.5 ? d / (2 - max - min) : d / (max + min); hh = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; }
    return { h: Math.round(hh), s: Math.round(s * 100), l: Math.round(l * 100) };
  }
  function hslString(c) { const x = toHsl(c); return `hsl(${x.h} ${x.s}% ${x.l}%${c.a < 1 ? ' / ' + c.a : ''})`; }
  function rgbString(c) { return c.a < 1 ? `rgb(${c.r} ${c.g} ${c.b} / ${c.a})` : `rgb(${c.r} ${c.g} ${c.b})`; }
  function lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function toOklab(c) {
    const r = lin(c.r); const g = lin(c.g); const b = lin(c.b);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b); const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b); const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return { L: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, a: 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, b: 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s };
  }
  function deltaE(c1, c2) { const a = toOklab(c1); const b = toOklab(c2); return Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b) * 100; }
  function luminance(c) { return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b); }
  function contrast(a, b) { const l1 = luminance(a); const l2 = luminance(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
  function blendOver(fg, bg) { const a = fg.a; return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1 }; }

  const HUES = [[15, 'red'], [40, 'orange'], [65, 'yellow'], [85, 'lime'], [165, 'green'], [185, 'teal'], [205, 'cyan'], [235, 'blue'], [260, 'indigo'], [290, 'violet'], [320, 'purple'], [345, 'pink'], [361, 'red']];
  // OKLab lightness of each step in common 50-950 ramps
  const STEPS = [[50, 0.97], [100, 0.93], [200, 0.87], [300, 0.79], [400, 0.68], [500, 0.59], [600, 0.51], [700, 0.45], [800, 0.38], [900, 0.29], [950, 0.21]];
  /** A readable token-ish name like indigo-600 or gray-100 (family from hue, step from OKLab lightness). */
  function colorName(c) {
    const lab = toOklab(c); const chroma = Math.hypot(lab.a, lab.b);
    if (lab.L > 0.995 && chroma < 0.01) return 'white';
    if (lab.L < 0.08 && chroma < 0.02) return 'black';
    const family = chroma < 0.03 ? 'gray' : HUES.find(([lim]) => toHsl(c).h < lim)[1];
    const step = STEPS.reduce((a, s) => (Math.abs(s[1] - lab.L) < Math.abs(a[1] - lab.L) ? s : a))[0];
    return `${family}-${step}`;
  }

  /** Merge colour usage entries ({hex, count, area, uses}) that are within deltaE threshold. */
  function nearDuplicates(colors, threshold = 2.5) {
    const groups = [];
    const used = new Set();
    colors.forEach((c, i) => {
      if (used.has(i)) return;
      const pc = parse(c.hex); const g = [c];
      colors.forEach((d, j) => { if (j > i && !used.has(j) && Math.abs((pc.a || 1) - (parse(d.hex).a || 1)) < 0.05 && deltaE(pc, parse(d.hex)) < threshold) { g.push(d); used.add(j); } });
      if (g.length > 1) groups.push(g);
    });
    return groups;
  }

  /** Text colours × background colours, with WCAG ratio and AA / AAA verdicts. */
  function contrastMatrix(texts, backgrounds) {
    return texts.map((t) => {
      const fg = parse(t.hex);
      return { text: t.hex, cells: backgrounds.map((b) => { const bg = parse(b.hex); const base = bg.a < 1 ? blendOver(bg, { r: 255, g: 255, b: 255, a: 1 }) : bg; const ratio = contrast(fg.a < 1 ? blendOver(fg, base) : fg, base); return { bg: b.hex, ratio: Math.round(ratio * 100) / 100, aa: ratio >= 4.5, aaLarge: ratio >= 3, aaa: ratio >= 7 }; }) };
    });
  }

  // ---------------------------------------------------------------- scales
  /** Which base unit (4 or 8 px) the spacing follows, and how well. */
  function spacingScale(values) {
    const total = values.reduce((a, v) => a + v.count, 0) || 1;
    const fit = (u) => values.filter((v) => v.px % u === 0 || v.px <= 2).reduce((a, v) => a + v.count, 0) / total;
    const f8 = fit(8); const f4 = fit(4);
    const base = f8 >= 0.8 ? 8 : 4; const share = base === 8 ? f8 : f4;
    const offGrid = values.filter((v) => v.px > 2 && v.px % base !== 0).sort((a, b) => b.count - a.count);
    return { base, share: Math.round(share * 1000) / 10, offGrid: offGrid.slice(0, 12) };
  }
  const RATIOS = [[1.067, 'Minor second'], [1.125, 'Major second'], [1.2, 'Minor third'], [1.25, 'Major third'], [1.333, 'Perfect fourth'], [1.414, 'Augmented fourth'], [1.5, 'Perfect fifth'], [1.618, 'Golden ratio']];
  function typeScale(sizes) {
    const s = [...new Set(sizes.map((x) => Math.round(x * 2) / 2))].filter((x) => x >= 10).sort((a, b) => a - b);
    if (s.length < 3) return { ratio: null, name: null, sizes: s };
    const steps = []; for (let i = 1; i < s.length; i++) if (s[i] / s[i - 1] > 1.04) steps.push(s[i] / s[i - 1]);
    if (!steps.length) return { ratio: null, name: null, sizes: s };
    const sorted = [...steps].sort((a, b) => a - b); const med = sorted[Math.floor(sorted.length / 2)];
    const best = RATIOS.reduce((a, r) => (Math.abs(r[0] - med) < Math.abs(a[0] - med) ? r : a));
    return { ratio: Math.round(med * 1000) / 1000, name: Math.abs(best[0] - med) < 0.04 ? best[1] : 'Custom', sizes: s };
  }

  // ---------------------------------------------------------------- consistency
  function consistency(f) {
    const issues = [];
    const dupes = nearDuplicates(f.colors.slice(0, 80));
    if (dupes.length) issues.push({ severity: dupes.length > 5 ? 'serious' : 'warning', title: `${dupes.length} groups of near-identical colours`, detail: dupes.slice(0, 4).map((g) => g.map((c) => c.hex).join(' ≈ ')).join('  ·  '), fix: 'Collapse each group into one token.' });
    if (f.colors.length > 40) issues.push({ severity: 'warning', title: `${f.colors.length} distinct colours`, detail: 'Large palettes are hard to keep consistent.', fix: 'Aim for one neutral ramp plus 1-3 brand colours and status colours.' });
    const fams = f.fonts.filter((x) => !/^(system-ui|-apple-system|sans-serif|serif|monospace|inherit)$/i.test(x.family));
    if (fams.length > 3) issues.push({ severity: 'warning', title: `${fams.length} font families`, detail: fams.map((x) => x.family).join(', '), fix: 'Two families (text + display/mono) is usually enough.' });
    const sizes = new Set(f.type.map((t) => t.size));
    if (sizes.size > 12) issues.push({ severity: 'warning', title: `${sizes.size} font sizes`, detail: [...sizes].sort((a, b) => a - b).join(', ') + ' px', fix: 'Pick a type scale of 6-9 steps.' });
    const sp = spacingScale(f.spacing);
    if (sp.share < 85) issues.push({ severity: 'info', title: `${100 - sp.share}% of spacing is off the ${sp.base}px grid`, detail: 'Off-grid values: ' + sp.offGrid.slice(0, 8).map((v) => v.px + 'px').join(', '), fix: `Round spacing to multiples of ${sp.base}px.` });
    if (f.radii.length > 6) issues.push({ severity: 'info', title: `${f.radii.length} border radii`, detail: f.radii.slice(0, 10).map((r) => r.value).join(', '), fix: 'Use 3-4 radius tokens (sm / md / lg / full).' });
    if (f.shadows.length > 5) issues.push({ severity: 'info', title: `${f.shadows.length} box shadows`, detail: 'Many one-off shadows.', fix: 'Define an elevation scale of 3-5 shadows.' });
    const weights = { serious: 15, warning: 8, info: 3 };
    const score = Math.max(0, 100 - issues.reduce((a, i) => a + weights[i.severity], 0));
    return { score, issues, spacing: sp, scale: typeScale(f.type.map((t) => t.size)) };
  }

  // ---------------------------------------------------------------- tokens
  function tokens(f, opts = {}) {
    const max = opts.maxColors || 24;
    const names = new Map(); const taken = {};
    f.colors.slice(0, max).forEach((c) => { const p = parse(c.hex); let n = colorName(p); if (p.a < 1) n += '-a' + Math.round(p.a * 100); taken[n] = (taken[n] || 0) + 1; names.set(c.hex, taken[n] > 1 ? `${n}-${taken[n]}` : n); });
    const colors = [...names.entries()].map(([hex, name]) => ({ name, hex }));
    const sizes = [...new Set(f.type.map((t) => t.size))].sort((a, b) => a - b).slice(0, 12);
    const sizeNames = ['2xs', 'xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl'];
    const baseIdx = Math.max(0, sizes.findIndex((s) => s >= 15) === -1 ? sizes.length - 1 : sizes.findIndex((s) => s >= 15));
    const nm = (i) => sizeNames[Math.max(0, Math.min(sizeNames.length - 1, 3 + i - baseIdx))];
    const usedN = {};
    const fontSizes = sizes.map((px, i) => { let n = nm(i); usedN[n] = (usedN[n] || 0) + 1; if (usedN[n] > 1) n = `${n}-${px}`; return { name: n, px }; });
    const spacing = f.spacing.filter((v) => v.px > 0 && v.px <= 160).sort((a, b) => b.count - a.count).slice(0, 12).map((v) => v.px).sort((a, b) => a - b).map((px) => ({ name: String(px / 4).replace('.', '_'), px }));
    const radii = f.radii.slice(0, 5).map((r) => r.value).sort((a, b) => (parseFloat(a) || 0) - (parseFloat(b) || 0)).map((v, i, arr) => ({ name: /50%|9999|999px|100%/.test(v) ? 'full' : ['sm', 'md', 'lg', 'xl', '2xl'][i] || 'r' + i, value: v }));
    const shadows = f.shadows.slice(0, 4).map((s, i) => ({ name: ['sm', 'md', 'lg', 'xl'][i], value: s.value }));
    const famNames = []; const fontFamilies = f.fonts.slice(0, 3).map((x, i) => { let n = /mono|consol|courier|code/i.test(x.stack) ? 'mono' : ['sans', 'display', 'alt'][i]; if (famNames.includes(n)) n += i; famNames.push(n); return { name: n, stack: x.stack }; });
    return { colors, fontSizes, spacing, radii, shadows, fontFamilies };
  }
  function exportTokens(t, format) {
    const rem = (px) => `${+(px / 16).toFixed(4)}rem`;
    if (format === 'css') return `:root {\n${[
      ...t.colors.map((c) => `  --color-${c.name}: ${c.hex};`),
      ...t.fontFamilies.map((x) => `  --font-${x.name}: ${x.stack};`),
      ...t.fontSizes.map((s) => `  --text-${s.name}: ${rem(s.px)}; /* ${s.px}px */`),
      ...t.spacing.map((s) => `  --space-${s.name}: ${rem(s.px)}; /* ${s.px}px */`),
      ...t.radii.map((r) => `  --radius-${r.name}: ${r.value};`),
      ...t.shadows.map((s) => `  --shadow-${s.name}: ${s.value};`)].join('\n')}\n}\n`;
    if (format === 'scss') return [
      '// Colours', ...t.colors.map((c) => `$color-${c.name}: ${c.hex};`), '', '// Typography', ...t.fontFamilies.map((x) => `$font-${x.name}: ${x.stack};`), ...t.fontSizes.map((s) => `$text-${s.name}: ${rem(s.px)};`),
      '', '// Spacing', ...t.spacing.map((s) => `$space-${s.name}: ${rem(s.px)};`), '', '// Radii & shadows', ...t.radii.map((r) => `$radius-${r.name}: ${r.value};`), ...t.shadows.map((s) => `$shadow-${s.name}: ${s.value};`), ''].join('\n');
    if (format === 'tailwind') {
      const obj = { colors: Object.fromEntries(t.colors.map((c) => [c.name, c.hex])), fontFamily: Object.fromEntries(t.fontFamilies.map((x) => [x.name, x.stack.split(/,\s*/).map((s) => s.replace(/^["']|["']$/g, ''))])),
        fontSize: Object.fromEntries(t.fontSizes.map((s) => [s.name, rem(s.px)])), spacing: Object.fromEntries(t.spacing.map((s) => [s.name, rem(s.px)])), borderRadius: Object.fromEntries(t.radii.map((r) => [r.name, r.value])), boxShadow: Object.fromEntries(t.shadows.map((s) => [s.name, s.value])) };
      return `/** @type {import('tailwindcss').Config} */\nmodule.exports = {\n  theme: {\n    extend: ${JSON.stringify(obj, null, 2).split('\n').join('\n    ')}\n  }\n};\n`;
    }
    // W3C Design Tokens Community Group format
    const node = (type, value) => ({ $type: type, $value: value });
    return JSON.stringify({
      color: Object.fromEntries(t.colors.map((c) => [c.name, node('color', c.hex)])),
      fontFamily: Object.fromEntries(t.fontFamilies.map((x) => [x.name, node('fontFamily', x.stack.split(/,\s*/).map((s) => s.replace(/^["']|["']$/g, '')))])),
      fontSize: Object.fromEntries(t.fontSizes.map((s) => [s.name, node('dimension', s.px + 'px')])),
      spacing: Object.fromEntries(t.spacing.map((s) => [s.name, node('dimension', s.px + 'px')])),
      radius: Object.fromEntries(t.radii.map((r) => [r.name, node('dimension', r.value)])),
      shadow: Object.fromEntries(t.shadows.map((s) => [s.name, node('shadow', s.value)]))
    }, null, 2) + '\n';
  }

  const api = { parse, toHex, toHsl, hslString, rgbString, toOklab, deltaE, luminance, contrast, blendOver, colorName, nearDuplicates, contrastMatrix, spacingScale, typeScale, consistency, tokens, exportTokens };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Design = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
