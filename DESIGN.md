# APOLLO Design System (`DESIGN.md`)

A small, tactile gift shop for books, records, and films.

- **Foundations:** Silicon UI (`ui.teamofsilicons.com`, npm `@teamofsilicons/silicon-ui`). Its `styles.css` is imported in `src/main.tsx` after Radix and before `src/styles.css`, and supplies every colour, type role, space, corner, shadow and motion token. `<html data-density="comfortable">` picks Silicon's roomier set for a shop.
- **UI kit:** Radix Themes, with its variables pointed at Silicon's tokens in the `.radix-themes` block of `src/styles.css`.
- **Layout reference:** Rough Trade (`roughtrade.com`): full-width horizontal bands, ruled section headers with a right-aligned `See all`, borderless cover art that carries the colour.
- **Kept from before:** the painted navy-and-gilt sign (`.masthead`, `.topbar`: `--board #16284a`, `--gilt #cfae62`, `--vellum #f3ebd6`, Hedvig Letters Serif for the APOLLO name only), the holiday red `.stripe` (`--red #b3242f`), and the wrapping papers and present drawings. These are the only colour in the interface.

---

## 1. Colour

APOLLO's own names stay in use in `src/styles.css`, but each one is now a Silicon token:

| APOLLO name | Silicon token | Role |
| :--- | :--- | :--- |
| `--paper` | `--background` (`#FCFCFC`) | The page |
| `--paper-warm` | `--canvas` (`--neutral-2`) | Alternating band, Otto's ground |
| `--paper-light` | `--surface` (white) | Inputs, pills, frames |
| `--paper-relief` | `--surface-muted` | Soft fills and hovers |
| `--ink` | `--foreground` (`#1B1B1B`) | Titles and names |
| `--ink-2` | `--text-secondary` (`#505050`) | Facts and quiet links |
| `--ink-3` | `--text-muted` (`#6B6B6B`) | Small labels and hints |
| `--rule` / `--rule-strong` | `--border` / `--border-strong` | Hairlines, input edges |
| `--frost` | `--surface` at 78% | Glass over Otto's drawing |
| `--cover-shadow` | `--shadow-showcase` | Covers |

- Filled actions (Find, Otto's send, Radix solid buttons) use `--primary` (near-black), never the accent.
- Links and soft fills use Silicon's accent (TOS blue, `--accent` / `--accent-ink`), through Radix's `accentColor="blue"`.
- `--text-faint` is only for placeholders and disabled text.

## 2. Typography

- One face: **Allo** (the `allo-font` package) at Silicon's roundness `20`, applied globally by Silicon. Hedvig Letters Serif is only the painted APOLLO name.
- Use Silicon's text roles: `font: var(--h2); letter-spacing: var(--h2-tracking);`. Comfortable density: display 36, h1 28, h2 22, h3 18, body 16, label 14, small 14, caption 12, hint 12.
- **Hero line (`.hero-h1`):** `--weight-title`, `clamp(--text-3xl, 4.2vw, --text-4xl)`, `--leading-display`, `--tracking-display`; the second half in `--ink-2`.
- **Section titles (`.editorial-h2`):** `--h2`. **Item and aisle names:** `--h3`. **Creators, blurbs, notes:** `--small`. **Tags, counts:** `--caption`. **Field hints:** `--hint`.

## 3. Space, corners, elevation, motion

- **Space:** Silicon's steps only (`--space-related` 8, `--space-group` 12, `--space-inset` 16, `--space-comfort` 20, `--space-section` 24, `--space-block` 32, `--space-page` 48, `--space-stage` 64, `--space-screen` 80). Spend space between sections, not inside them.
- **Corners:** one role each: `--radius-detail` (covers), `--radius-control`, `--radius-container` (frames, cards), `--radius-overlay` (Otto, bubbles). Silicon draws squircles. Pills and circles use `--pill` with `corner-shape: round`. `--pill` exists because Radix sets its own `--radius-full` to `0` unless `radius="full"`.
- **Elevation:** `--shadow-resting`, `--shadow-raised` (the search pill), `--shadow-floating` (focused pill, floating docks), `--shadow-showcase` (covers).
- **Motion:** `--duration-fast` for hover colour, `--duration-standard` for most transitions, `--duration-instant` for press, `--duration-spring` with `--ease-spring` for transforms (the rising presents, covers lifting). `--stagger-item` between the presents. Never `--duration-expressive` on hover. Everything respects `prefers-reduced-motion: reduce`.
- **Focus:** Silicon's: no ring on pointer focus, an accent outline on keyboard focus.

## 4. Rules

1. **No card-itis around covers.** Covers sit in a light frame with `--cover-shadow`, crisp aspect ratios and type below.
2. **No eyebrow headers, no em dashes, no loose uppercase buttons, and no trailing arrows.** Sentence-case labels, `text-box: trim-both cap alphabetic` for optical centring.
3. **Hairlines over heavy shadows** between sections and columns. Shadows are for objects: covers, parcels, the search pill.
4. **Shared pill language** for the hero search and Otto's input: white surface, hairline border, near-black submit.
5. **No hard-coded colours, sizes or timings** outside the sign, the stripe and the illustrations: use a Silicon token.

---

## 5. Component Playground

Run `npm run dev` and visit `/playground` (dev-only) to compare search pill and Otto variants and token specimens.

For the search bar alone, `/playground/search` has a knob for every decision (shape, height, fill, edge, button, presents, hint, ground, viewport), shown in the real hero, with presets and a "Copy settings" button.
