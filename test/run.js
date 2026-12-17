'use strict';
const { describe, test, run, assert } = require('./harness');
const D = require('../lib/design');
const { demoFacts } = require('../lib/demo');

describe('colour', () => {
  test('parses rgb, rgba, slash syntax and hex', () => {
    assert.deepStrictEqual(D.parse('rgb(79, 70, 229)'), { r: 79, g: 70, b: 229, a: 1 });
    assert.deepStrictEqual(D.parse('rgb(0 0 0 / 50%)'), { r: 0, g: 0, b: 0, a: 0.5 });
    assert.deepStrictEqual(D.parse('#abc'), { r: 170, g: 187, b: 204, a: 1 });
    assert.strictEqual(D.parse('#00000080').a, 0.5);
    assert.strictEqual(D.parse('transparent'), null);
  });
  test('converts to hex and hsl', () => {
    assert.strictEqual(D.toHex({ r: 79, g: 70, b: 229, a: 1 }), '#4f46e5');
    assert.strictEqual(D.toHex({ r: 0, g: 0, b: 0, a: 0.5 }), '#00000080');
    assert.deepStrictEqual(D.toHsl(D.parse('#ff0000')), { h: 0, s: 100, l: 50 });
    assert.strictEqual(D.hslString(D.parse('#4f46e5')), 'hsl(243 75% 59%)');
  });
  test('WCAG contrast and perceptual distance', () => {
    assert.strictEqual(Math.round(D.contrast(D.parse('#fff'), D.parse('#000')) * 10) / 10, 21);
    assert.strictEqual(Math.round(D.contrast(D.parse('#767676'), D.parse('#fff')) * 100) / 100, 4.54);
    assert.ok(D.deltaE(D.parse('#4f46e5'), D.parse('#4e46e4')) < 1);
    assert.ok(D.deltaE(D.parse('#4f46e5'), D.parse('#10b981')) > 20);
  });
  test('readable names', () => {
    assert.deepStrictEqual(['#ffffff', '#000000', '#6b7280', '#4f46e5', '#10b981', '#ef4444', '#f59e0b', '#1f2937'].map((h) => D.colorName(D.parse(h))),
      ['white', 'black', 'gray-500', 'indigo-600', 'green-400', 'red-400', 'orange-300', 'gray-900']);
  });
});

describe('analysis', () => {
  const f = demoFacts();
  test('near-duplicate colours are grouped', () => {
    const g = D.nearDuplicates(f.colors);
    const flat = g.map((x) => x.map((c) => c.hex).sort().join(','));
    assert.ok(flat.includes('#4e46e4,#4f46e5'), flat.join(' | '));
    assert.ok(flat.includes('#e5e7eb,#e6e7eb'), flat.join(' | '));
    assert.ok(flat.includes('#1f2937,#1f2938'), flat.join(' | '));
  });
  test('contrast matrix verdicts', () => {
    const m = D.contrastMatrix([{ hex: '#1f2937' }, { hex: '#9ca3af' }], [{ hex: '#ffffff' }, { hex: '#111827' }]);
    assert.deepStrictEqual(m.map((r) => r.cells.map((c) => c.aa)), [[true, false], [false, true]]);
    assert.strictEqual(m[1].cells[0].aaLarge, false);
    assert.ok(m[0].cells[0].aaa);
  });
  test('spacing grid and type scale', () => {
    const sp = D.spacingScale(f.spacing);
    assert.strictEqual(sp.base, 4);
    assert.ok(sp.share > 90 && sp.share < 100, sp.share);
    assert.deepStrictEqual(sp.offGrid.map((v) => v.px).slice(0, 3), [6, 10, 14]);
    assert.strictEqual(D.spacingScale([{ px: 8, count: 10 }, { px: 16, count: 10 }, { px: 24, count: 5 }]).base, 8);
    const ts = D.typeScale([12, 15, 18.75, 23.4, 29.3]);
    assert.strictEqual(ts.name, 'Major third');
    assert.strictEqual(D.typeScale([14, 16]).ratio, null);
  });
  test('consistency report on the demo page', () => {
    const r = D.consistency(f);
    const titles = r.issues.map((i) => i.title);
    assert.ok(titles.some((t) => /near-identical/.test(t)));
    assert.ok(titles.some((t) => /4 font families/.test(t)), titles.join(' | '));
    assert.ok(titles.some((t) => /border radii/.test(t)));
    assert.ok(r.score < 90 && r.score > 40, r.score);
  });
});

describe('tokens', () => {
  const t = D.tokens(demoFacts());
  test('token names are unique and readable', () => {
    const names = t.colors.map((c) => c.name);
    assert.strictEqual(new Set(names).size, names.length);
    assert.ok(names.includes('white') && names.includes('indigo-600'), names.join(','));
    assert.strictEqual(new Set(t.fontSizes.map((s) => s.name)).size, t.fontSizes.length);
    assert.strictEqual(t.fontSizes.find((s) => s.px === 16).name, 'base');
    assert.deepStrictEqual(t.fontFamilies.map((x) => x.name), ['sans', 'display', 'mono']);
    assert.ok(t.radii.some((r) => r.name === 'full' && r.value === '9999px'));
    assert.ok(t.spacing.length <= 12 && t.spacing[0].px === 4 && t.spacing.find((s) => s.px === 16).name === '4');
  });
  test('CSS, SCSS, Tailwind and W3C JSON exports', () => {
    const css = D.exportTokens(t, 'css');
    assert.ok(css.startsWith(':root {') && css.includes('--color-indigo-600: #4f46e5;') && css.includes('--text-base: 1rem; /* 16px */') && css.includes('--radius-full: 9999px;'));
    const scss = D.exportTokens(t, 'scss');
    assert.ok(scss.includes('$color-white: #ffffff;') && scss.includes('$space-4: 1rem;'));
    const tw = D.exportTokens(t, 'tailwind');
    const obj = new Function('module', tw + '; return module.exports;')({});
    assert.strictEqual(obj.theme.extend.colors['indigo-600'], '#4f46e5');
    assert.deepStrictEqual(obj.theme.extend.fontFamily.sans, ['Inter', 'Segoe UI', 'system-ui', 'sans-serif']);
    const j = JSON.parse(D.exportTokens(t, 'json'));
    assert.deepStrictEqual(j.color.white, { $type: 'color', $value: '#ffffff' });
    assert.deepStrictEqual(j.fontSize.base, { $type: 'dimension', $value: '16px' });
  });
});

run();
