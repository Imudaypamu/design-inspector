# Design Inspector

> Point it at any website and get that site's design system: palette, fonts, type scale, spacing, radii, shadows and contrast. Export it as CSS variables, SCSS, a Tailwind theme or design-token JSON.

© 2026 Imudaypamu · Source: [github.com/Imudaypamu/design-inspector](https://github.com/Imudaypamu/design-inspector)

**Design Inspector** is a Microsoft Edge and Google Chrome extension for front-end developers and designers. Click the toolbar button and a side panel opens next to the page. It reads the computed style of every visible element (up to 6,000), so it sees what the browser actually renders, not what a stylesheet says. Logged-in apps and pages built from CSS-in-JS work too.

![Manifest V3](https://img.shields.io/badge/Manifest-V3-1757ac) ![Edge](https://img.shields.io/badge/Edge-supported-0078d7) ![Chrome](https://img.shields.io/badge/Chrome-supported-4285f4) ![Side panel](https://img.shields.io/badge/UI-side%20panel-e24d8b)

## Features

| Tab | What you get |
|---|---|
| **Summary** | Consistency score (0-100), colour, font and size counts, spacing grid, and a palette strip weighted by usage. |
| **Colours** | Every colour with its usage count and where it is used (text, background, border, SVG). Filter by use and switch between HEX, RGB and HSL. Each colour gets a generated name such as `indigo-600` or `gray-100`. **Near-duplicates** (`#4f46e5` ≈ `#4e46e4`) are grouped by perceptual distance (OKLab ΔE), and the page's `:root` CSS custom properties are listed. Click a swatch to copy it. |
| **Type** | Font families with their weights and sizes. Every distinct type style is rendered in its real font, size, weight, tracking and case, with line-height and tag. Detects the **type-scale ratio**, for example 1.25 Major third. Click a style to inspect that element on the page. |
| **Space** | A histogram of margin, padding and gap values. Detects a **4px or 8px grid** and highlights off-grid values. Border radii and box shadows are rendered as previews you can click to copy. Also lists the media-query **breakpoints**. |
| **Contrast** | A text × background **WCAG 2.2 matrix** showing ratio, AA / AAA / large-text verdicts, and the weakest pairs. |
| **Tokens** | One-click export: **CSS custom properties**, **SCSS variables**, **Tailwind `theme.extend`** and **W3C Design Tokens JSON**. Copy or download. The raw scan is also available as JSON. |
| **Issues** | Too many colours, near-duplicates, too many fonts or sizes, off-grid spacing, radius and shadow sprawl, each with a suggested fix. |

### Element picker

Click **⌖ Pick** (or press **Alt+Shift+I** on any page) and hover. The element under the cursor is outlined, with its size and font. Click it to pin an inspector card with:

- size and display
- typography
- colours with swatches
- a box-model diagram (margin, border, padding, content)
- radius and shadow
- **copy-ready CSS** with only the non-default properties

Press **Esc** to exit.

## Using it

1. Open a site and click the **Design Inspector** toolbar button. The side panel scans the page.
2. Move through the tabs. Click any swatch, radius, shadow or token block to copy it.
3. Open **Tokens**, pick a format and **Download** it as `tokens.css`, `_tokens.scss`, `tailwind.config.js` or `tokens.json`.
4. Click **⌖ Pick** to inspect one element.

A **demo** is linked from the empty panel.

> By default the extension only gets access to a tab when you click its toolbar button or press its shortcut (`activeTab`). **Allow on all sites** is an optional permission for scanning after switching tabs. You can revoke it at any time.

## How it works

- `lib/extract.js` is injected into the page on demand. It walks visible elements, reads `getComputedStyle` and aggregates colours (weighted by count and painted area), fonts, type styles, spacing, radii and shadows. It also reads custom properties and the `@media` rules of same-origin stylesheets.
- `lib/design.js` holds the pure maths: colour parsing and conversion, OKLab ΔE, WCAG contrast, naming, the grid and type-scale fit, the consistency score and token generation. It is unit-tested in Node.

## Privacy

- Permissions: `sidePanel`, `activeTab`, `scripting`, `storage`, plus the optional `<all_urls>` described above.
- Everything runs locally. No page content or results leave your browser.

## Development

```bash
node test/run.js        # unit tests for lib/design.js
```

<!-- common:start -->
## Installation

Works in **Microsoft Edge** and **Google Chrome** (Manifest V3, version 114 or newer) and other Chromium browsers.

**From a release**

1. Download `design-inspector-x.y.z.zip` from the [Releases](https://github.com/Imudaypamu/design-inspector/releases) page and unzip it.
2. Open `edge://extensions` (Edge) or `chrome://extensions` (Chrome).
3. Turn on **Developer mode**, click **Load unpacked**, and pick the unzipped folder.
4. Pin the extension from the puzzle-piece menu so its icon stays in the toolbar.

**From source**

```bash
git clone https://github.com/Imudaypamu/design-inspector.git
```
Then use **Load unpacked** on the cloned folder. After you edit a file, click the reload icon on the extension's card.

## Development

| Task | Command |
|---|---|
| Run unit tests | `node test/run.js` |
| Build the store / release zip | `python scripts/package.py` → `dist/design-inspector-<version>.zip` |
| Debug | `edge://extensions` → the extension's card → **Inspect views** (service worker or page) |

Plain JavaScript with **no dependencies, no build step and no remote code**. Everything runs locally in your browser, and nothing is sent anywhere.

```
manifest.json   # Manifest V3
background.js   # service worker
lib/            # logic with no browser APIs (unit-tested in Node)
shared/         # UI kit: ui.css, charts.js (SVG charts), theme.js (light/dark)
icons/          # 16, 32, 48 and 128 px icons
test/           # zero-dependency unit tests
```

## Branching model

| Branch | Purpose |
|---|---|
| `main` | Stable, released code. Every release is tagged. |
| `develop` | Integration branch. Feature branches merge here first. |
| `release` | Release staging: version bump, changelog and final checks before merging into `main`. |

Workflow: `feature/*` → `develop` → `release` → `main` (tagged `vX.Y.Z`).

## License

[MIT](LICENSE) · © 2026 Imudaypamu · Source: [github.com/Imudaypamu/design-inspector](https://github.com/Imudaypamu/design-inspector)
<!-- common:end -->
