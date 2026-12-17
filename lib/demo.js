/* Design Inspector - demo facts for a made-up SaaS landing page (used by ?demo=1 and the tests). */
(function (root) {
  'use strict';
  function demoFacts() {
    const c = (hex, count, area, uses, sel) => ({ hex, count, area, uses: Object.assign({ text: 0, bg: 0, border: 0, fill: 0 }, uses), sel: sel || 'body' });
    const sans = 'Inter, "Segoe UI", system-ui, sans-serif';
    return {
      url: 'https://www.acme-analytics.example/', title: 'Acme Analytics - dashboards for data teams', at: Date.now(), elements: 1243, ms: 86, viewport: { w: 1440, h: 900 },
      colors: [
        c('#ffffff', 310, 2900000, { bg: 300, text: 10 }, 'main'), c('#1f2937', 402, 0, { text: 402 }, 'p'), c('#4f46e5', 64, 120000, { bg: 22, text: 30, border: 12 }, 'a.btn-primary'),
        c('#6b7280', 188, 0, { text: 188 }, 'p.muted'), c('#f3f4f6', 54, 980000, { bg: 54 }, 'section.features'), c('#e5e7eb', 140, 0, { border: 140 }, 'div.card'),
        c('#111827', 40, 640000, { bg: 6, text: 34 }, 'footer'), c('#4e46e4', 9, 8000, { bg: 9 }, 'button.cta'), c('#10b981', 18, 4000, { fill: 10, text: 8 }, 'span.badge-good'),
        c('#f59e0b', 7, 1500, { fill: 7 }, 'svg.star'), c('#ef4444', 4, 600, { text: 4 }, 'span.error'), c('#e6e7eb', 11, 0, { border: 11 }, 'hr'), c('#9ca3af', 60, 0, { text: 60 }, 'small'),
        c('#eef2ff', 12, 210000, { bg: 12 }, 'div.hero-bg'), c('#6366f1', 14, 2000, { fill: 14 }, 'svg.logo'), c('#1f2938', 6, 0, { text: 6 }, 'li'), c('#a5b4fc', 5, 0, { border: 5 }, 'input:focus'),
        c('#00000080', 3, 1400000, { bg: 3 }, 'div.modal-backdrop')
      ],
      fonts: [
        { family: 'Inter', stack: sans, count: 820, weights: [400, 500, 600, 700], sizes: [12, 13, 14, 16, 18, 20, 24, 30, 36, 48] },
        { family: 'Cal Sans', stack: '"Cal Sans", Inter, sans-serif', count: 22, weights: [600], sizes: [36, 48, 60] },
        { family: 'JetBrains Mono', stack: '"JetBrains Mono", ui-monospace, monospace', count: 31, weights: [400], sizes: [13, 14] },
        { family: 'Georgia', stack: 'Georgia, serif', count: 4, weights: [400], sizes: [17] }
      ],
      type: [
        { size: 60, weight: 600, family: 'Cal Sans', stack: '"Cal Sans", Inter, sans-serif', lineHeight: 1.05, letterSpacing: '-1.2px', transform: 'none', count: 1, sample: 'Dashboards your data team will love', tag: 'h1', sel: 'section.hero > h1' },
        { size: 48, weight: 700, family: 'Inter', stack: sans, lineHeight: 1.1, letterSpacing: '-0.96px', transform: 'none', count: 3, sample: 'Ship insights, not spreadsheets', tag: 'h2', sel: 'h2.display' },
        { size: 36, weight: 600, family: 'Cal Sans', stack: '"Cal Sans", Inter, sans-serif', lineHeight: 1.15, letterSpacing: 'normal', transform: 'none', count: 4, sample: 'Pricing', tag: 'h2', sel: 'section.pricing > h2' },
        { size: 30, weight: 700, family: 'Inter', stack: sans, lineHeight: 1.2, letterSpacing: 'normal', transform: 'none', count: 6, sample: '$49 / month', tag: 'p', sel: 'div.price' },
        { size: 24, weight: 600, family: 'Inter', stack: sans, lineHeight: 1.33, letterSpacing: 'normal', transform: 'none', count: 9, sample: 'Real-time pipelines', tag: 'h3', sel: 'div.card > h3' },
        { size: 20, weight: 500, family: 'Inter', stack: sans, lineHeight: 1.4, letterSpacing: 'normal', transform: 'none', count: 5, sample: 'Connect S3, Glue and Athena in minutes.', tag: 'p', sel: 'p.lead' },
        { size: 18, weight: 400, family: 'Inter', stack: sans, lineHeight: 1.55, letterSpacing: 'normal', transform: 'none', count: 22, sample: 'Every chart is backed by SQL you can read.', tag: 'p', sel: 'section.features p' },
        { size: 17, weight: 400, family: 'Georgia', stack: 'Georgia, serif', lineHeight: 1.6, letterSpacing: 'normal', transform: 'none', count: 4, sample: '"We cut our reporting time in half."', tag: 'blockquote', sel: 'blockquote' },
        { size: 16, weight: 400, family: 'Inter', stack: sans, lineHeight: 1.5, letterSpacing: 'normal', transform: 'none', count: 410, sample: 'Acme Analytics turns raw tables into dashboards.', tag: 'p', sel: 'p' },
        { size: 16, weight: 600, family: 'Inter', stack: sans, lineHeight: 1.5, letterSpacing: 'normal', transform: 'none', count: 48, sample: 'Start free trial', tag: 'a', sel: 'a.btn-primary' },
        { size: 14, weight: 500, family: 'Inter', stack: sans, lineHeight: 1.43, letterSpacing: 'normal', transform: 'none', count: 160, sample: 'Product', tag: 'a', sel: 'nav a' },
        { size: 14, weight: 400, family: 'JetBrains Mono', stack: '"JetBrains Mono", ui-monospace, monospace', lineHeight: 1.6, letterSpacing: 'normal', transform: 'none', count: 28, sample: 'SELECT region, sum(revenue) FROM sales', tag: 'code', sel: 'pre > code' },
        { size: 13, weight: 400, family: 'Inter', stack: sans, lineHeight: 1.4, letterSpacing: 'normal', transform: 'none', count: 70, sample: 'No credit card required', tag: 'small', sel: 'small' },
        { size: 12, weight: 600, family: 'Inter', stack: sans, lineHeight: 1.33, letterSpacing: '0.6px', transform: 'uppercase', count: 24, sample: 'NEW', tag: 'span', sel: 'span.badge' },
        { size: 11, weight: 400, family: 'Inter', stack: sans, lineHeight: 1.3, letterSpacing: 'normal', transform: 'none', count: 6, sample: '© 2026 Acme Analytics', tag: 'p', sel: 'footer p' }
      ],
      spacing: [[2, 10], [4, 120], [6, 22], [8, 340], [10, 14], [12, 210], [14, 6], [16, 420], [18, 4], [20, 60], [24, 260], [30, 5], [32, 140], [40, 44], [48, 70], [64, 38], [80, 12], [96, 8], [120, 3]].map(([px, count]) => ({ px, count })),
      radii: [{ value: '8px', count: 160 }, { value: '6px', count: 90 }, { value: '9999px', count: 40 }, { value: '12px', count: 32 }, { value: '16px', count: 10 }, { value: '4px', count: 8 }, { value: '10px', count: 3 }],
      shadows: [{ value: 'rgba(0, 0, 0, 0.05) 0px 1px 2px 0px', count: 70 }, { value: 'rgba(0, 0, 0, 0.1) 0px 4px 6px -1px, rgba(0, 0, 0, 0.1) 0px 2px 4px -2px', count: 32 }, { value: 'rgba(0, 0, 0, 0.25) 0px 25px 50px -12px', count: 3 }, { value: 'rgba(79, 70, 229, 0.4) 0px 0px 0px 3px', count: 6 }],
      vars: [{ name: '--brand', value: '#4f46e5' }, { name: '--brand-hover', value: '#4338ca' }, { name: '--ink', value: '#1f2937' }, { name: '--muted', value: '#6b7280' }, { name: '--surface', value: '#f3f4f6' }, { name: '--radius', value: '8px' }, { name: '--font-sans', value: 'Inter, "Segoe UI", system-ui, sans-serif' }],
      breakpoints: [640, 768, 1024, 1280, 1536], blockedSheets: 1
    };
  }
  const api = { demoFacts };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DesignDemo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
