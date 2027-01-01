# QUINTAL (قنطار) — Visual Identity & Design System (`DESIGN.md`)

> **Status:** Locked v2.1 (2027-01-01)  
> **Scope:** Authoritative visual, brand, and UI governance for the Quintal (`قنطار`) Financial Markets & Economics Research Workbench (`frontend/`).  
> **Rule:** Every frontend component, chart, page, and exported visual asset MUST strictly conform to this document. Zero inspiration or CSS tokens may be carried over from the archived legacy frontend.

---

## 1. Design Philosophy: The Scientific Research Lab

Quintal (`قنطار`) is a local-first, bilingual (Arabic RTL / English LTR) **Financial Markets & Economics Research Workbench** built for Saudi Tadawul (TASI) and global macro analysis. In classical trade, a *qintar* is a calibrated standard of massive, verified weight.

Rather than imitating noisy retail trading terminals (dark neon casinos) or sterile enterprise SaaS (stark white boxes), Quintal adopts the visual language of a **modern quantitative & scientific research institute**:

- **Luminous Atmosphere, Never Stark White:** The primary workspace breathes on a calm, color-bathed **Ice Mist Blue (`#EAF4FF`)** canvas.
- **One Cohesive Color Family, Zero Rainbow:** The entire UI is unified by layered ice-blue, powder-sky, cool-slate, and electric-azure tones anchored by **Deep Obsidian Ink (`#0B0F14`)**.
- **High-Gravity Focal Anchors:** Every page uses **1–2 Deep Obsidian (`#0B0F14`) focal modules** (such as the primary Strategy Alpha hero readout or the `⌘K` command pill) to create immediate visual hierarchy without turning the app into a gloomy dark terminal.
- **Scientific Data Grammar:** Capital density, TASI sector weights, macro propagation, and portfolio allocations are expressed with **concentric orbital geometry**, fluid curves, and crisp tabular precision.

### Approved Visual North Stars
- **Brand System & Data Grammar:** `docs/design/quintal-brand-system.jpg`
- **Full-Screen Workbench Reference:** `docs/design/quintal-workbench-ui.jpg`

---

## 2. Brand Identity & The Orbital `Q` Mark

### 2.1 Logomark — Concentric Orbital Weight-Sphere `Q`
The Quintal mark abstracts a calibrated weight and orbital liquidity core into a crisp geometric `Q`:
- **Core:** Solid **Deep Obsidian (`#0B0F14`)** center nucleus.
- **Inner & Mid Rings:** Layered concentric arcs in **Deep Obsidian (`#0B0F14`)** and **Electric Azure (`#2584F5`)**, flanked by 2–3 minimal orbital satellite nodes.
- **Outer Halo:** Soft **Cool Mist Slate (`#CDDCE8`)** containment ring.
- **Calibration Tail:** A 45° diagonal **Electric Azure (`#2584F5`)** stem extending cleanly from the nucleus to the lower-right perimeter (forming the `Q` and referencing a precision measurement needle).

**Usage Rules:**
- **App Icon / Favicon (`16px–64px`):** Simplify to 2 concentric rings + Obsidian core + Azure 45° tail so it remains razor-sharp at 16px.
- **Inverted / Dark Surface:** Obsidian core becomes Ice Mist (`#EAF4FF`); Azure calibration stem remains `#2584F5` (or `#60A5FA` on small sizes).
- **Clearspace:** Maintain at least `0.5×` mark diameter on all sides.

### 2.2 Bilingual Wordmark Lockup
- **LTR Lockup:** `[Orbital Q Mark]` `QUINTAL` `|` `قنطار`
- **RTL Lockup:** `[Orbital Q Mark]` `قنطار` `|` `QUINTAL`
- **Separator:** Subtle 1px vertical rule in Cool Mist Slate (`#CDDCE8`).
- **Descriptor (when shown):** `AI FINANCIAL MARKETS & ECONOMICS RESEARCH WORKBENCH` / `منصة أبحاث الأسواق المالية والاقتصاد الكلي` in uppercase/tracked micro-type (`10px–11px`, `#475569`).

---

## 3. Color System & Design Tokens

Strictly adhere to this single monochromatic-analogous scientific family. **Do not introduce purple, neon green, bright yellow, or multi-hue rainbow cards.**

### 3.1 Core Palette Tokens (`src/index.css`)

```css
:root {
  /* Atmospheric Canvas & Surfaces (Never harsh #FFFFFF full-page backgrounds) */
  --q-canvas: #EAF4FF;            /* Ice Mist Blue — primary viewport canvas */
  --q-surface: #F4F9FF;           /* Frosted Mist — primary bento & panel cards */
  --q-surface-subtle: #DCECFD;    /* Soft Azure Wash — inset bays, table headers, pill rails */
  --q-surface-hover: #D0E6FC;     /* Hover fill on interactive rows & pills */

  /* Scientific Blue & Slate Hierarchy */
  --q-powder: #B8D9F8;            /* Powder Sky — orbital rings, active soft pills, chart fills */
  --q-slate-mist: #CDDCE8;        /* Cool Mist Slate — 1px hairline borders, dividers, outer halos */
  --q-azure: #2584F5;             /* Electric Azure — primary brand focus, active states, main curve */
  --q-azure-deep: #1663C7;        /* Deep Azure — hover/pressed CTA, accessible text on mist */

  /* Deep Obsidian Focal Anchors & Typography */
  --q-obsidian: #0B0F14;          /* Deep Obsidian Ink — primary text, hero KPI card, ⌘K bar, cores */
  --q-obsidian-surface: #131A23;  /* Elevated dark surface inside Obsidian focal cards & code editors */
  --q-obsidian-border: #233040;   /* Subtle 1px divider inside Obsidian focal modules */
  --q-ink-secondary: #475569;     /* Secondary labels, subheadings, metadata */
  --q-ink-muted: #64748B;         /* Axis ticks, captions, placeholders */

  /* Strict Semantic Signals (Numeric Deltas, Gate Pass/Fail & Live Dots ONLY) */
  --q-positive: #0E8F63;
  --q-positive-bg: #D6F5E9;
  --q-negative: #CF3434;
  --q-negative-bg: #FCE2E2;
  --q-warning: #C27803;
  --q-warning-bg: #FEF1D6;

  /* Elevation & Radii */
  --q-shadow-card: 0 10px 30px -14px rgba(11, 15, 20, 0.07), 0 1px 2px rgba(11, 15, 20, 0.03);
  --q-shadow-obsidian: 0 18px 40px -16px rgba(11, 15, 20, 0.35);
  --q-radius-card: 18px;
  --q-radius-inner: 12px;
  --q-radius-pill: 9999px;
}
```

### 3.2 Color Balance Proportions
- **65% Atmospheric Mist (`#EAF4FF`, `#F4F9FF`, `#DCECFD`):** Calm, readable workspace canvas and panels.
- **18% Obsidian Ink (`#0B0F14`):** Typography, 1–2 focal hero cards per view, `⌘K` command pill, and orbital cores.
- **12% Powder & Mist Slate (`#B8D9F8`, `#CDDCE8`):** Structural hairlines, orbital halos, soft badges, and chart area fills.
- **5% Electric Azure (`#2584F5`):** Primary actions, active navigation indicators, primary strategy curve, and calibration highlights.

---

## 4. Typography & Bilingual RTL/LTR Parity

### 4.1 Unified Font Triad
All three families share matching proportions and geometric clarity across English, Arabic, and financial telemetry:
- **English UI & Display:** `'IBM Plex Sans', system-ui, sans-serif`
- **Arabic UI & Display:** `'IBM Plex Sans Arabic', 'IBM Plex Sans', sans-serif`
- **Numeric Telemetry, Tickers & DSL/Python Code:** `'IBM Plex Mono', ui-monospace, monospace`

### 4.2 Type Scale & Rules
| Role | Size / Weight | Line Height | Tracking | Font & Notes |
|---|---|---|---|---|
| **Hero Focal Metric** | `40px–48px` / `600` | `1.05` | `-0.03em` | `IBM Plex Sans` + `tabular-nums` (e.g., `+18.42%`) |
| **Page / Module Title** | `18px–20px` / `600` | `1.25` | `-0.015em` | Bilingual Sans |
| **Card Header / Eyebrow** | `11px–12px` / `600` | `1.2` | `+0.06em` (EN) / `0` (AR) | Uppercase in EN, clean medium in AR |
| **Body & Research Copy** | `14px` / `400` | `1.55` | `0` | `#0B0F14` primary, `#475569` secondary |
| **Table & Metric Values** | `13px–14px` / `500` | `1.3` | `0` | `IBM Plex Mono`, strictly `tabular-nums` |
| **Micro Metadata / Tags** | `11px` / `500` | `1.2` | `+0.02em` | Status pills, timestamps, SHA-256 hashes |

### 4.3 First-Class Arabic RTL Rules
- Always toggle `dir="rtl"` and `lang="ar"` at the document root; never leave mixed layouts unmirrored.
- Use Tailwind logical properties exclusively (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `text-end`, `start-*`, `end-*`). Never hardcode `ml-*`/`mr-*` or `text-left` for structural alignment.
- Disable uppercase and wide letter-spacing (`tracking-normal`, `normal-case`) when rendering Arabic text.
- Preserve standard Western numerals (`0–9`) and standard TASI ticker symbols (`1120`, `2222`) inside charts, tables, and DSL code for institutional readability.

---

## 5. Layout Architecture & Navigation Shell

### 5.1 Airy Top Bar (`64px`, Sticky Frosted Mist)
Instead of a cramped legacy sidebar, Quintal uses a **floating, single-row top workbench header** on `rgba(234, 244, 255, 0.86)` with `backdrop-filter: blur(12px)` and a 1px `#CDDCE8` bottom hairline:
1. **Start Zone:** Orbital `Q` mark + `QUINTAL | قنطار` bilingual lockup.
2. **Center Zone — Floating Pill Rail:** Contained inside a frosted capsule (`#F4F9FF`, `1px solid #CDDCE8`, `border-radius: 9999px`, `4px` inner padding). Active tab gets a soft **Powder Sky (`#DCECFD`)** fill with an **Electric Azure (`#2584F5`)** status dot and Obsidian text.
   - Primary tabs: **Data Hub**, **Strategy Lab**, **Experiments**, **Robustness**, **Economics**, **Compare**, **MCP**, **Learn**.
3. **End Zone:**
   - **Obsidian Command Pill (`⌘K`):** Solid `#0B0F14` pill (`Search Research & Models...`) for instant symbol lookup, navigation, and MCP queries.
   - **Live Status Chip:** Compact pill showing `MCP: ACTIVE` / `RIYADH · AST` + `EN / عربي` switcher.

### 5.2 Canvas & Grid Rhythm
- **Max Content Width:** `1440px` centered with `24px` horizontal padding (`16px` on compact screens).
- **Bento Grid Gap:** `20px` between primary modules.
- **Primary Asymmetric Split (Hero Row):** `8-column` luminous Frosted Mist canvas (`#F4F9FF`) paired with a `4-column` **Deep Obsidian (`#0B0F14`) Focal Anchor Card** on the end side.
- **Strict Prohibition on Full-Height Side Drawers (Left or Right):** Never use edge-pinned, full-height slide-over side drawers (`fixed inset-0 ... justify-end` / `<aside>`). Keep primary controls inline and render every secondary utility surface (MCP Command Center, Data Sync & CSV Ingest, future inspectors) through the reusable **Origin-Aware Spatial Popover Engine (`AnchoredSurface`)** defined in Section 7.7.

---

## 6. Scientific Data Visualization Grammar

### 6.1 Signature Orbital Cluster Visualization
Used for TASI sector liquidity hubs, portfolio weight distribution, and parameter sensitivity clusters:
- Rendered in crisp SVG/Canvas on `#F4F9FF`.
- Each entity is a **concentric node**: outer translucent `#B8D9F8` halo (radius scaled to weight/volume) + mid `#2584F5` orbital ring + solid `#0B0F14` core.
- Subtle radial ticks and crisp leader labels (`Saudi Aramco · 2222`, `Al Rajhi Bank · 1120`).

### 6.2 Equity Curves, Macro Series & Candlesticks
- **Primary Strategy / Alpha Series:** Electric Azure (`#2584F5`), `2px` smooth stroke with a vertical linear gradient fill from `rgba(37, 132, 245, 0.22)` to `rgba(37, 132, 245, 0.0)`.
- **Benchmark (TASI) Series:** Deep Obsidian (`#0B0F14`), `1.75px` crisp stroke.
- **Secondary Comparison Series:** Cool Slate (`#64748B`) dashed or Powder Sky (`#7FB8F2`).
- **Candlesticks (TradingView Lightweight Charts):**
  - Up candle: `#0E8F63` (disciplined emerald) or `#2584F5` (azure mode).
  - Down candle: `#0B0F14` (obsidian) or `#CF3434` (muted crimson).
  - Chart gridlines: `rgba(205, 220, 232, 0.55)` horizontal-only hairlines; crosshair in `#2584F5` dashed.
- **Hover Callouts:** Frosted Mist pill (`#F4F9FF`, `1px solid #B8D9F8`) or Obsidian tooltip (`#0B0F14` text `#F4F9FF`) with strict `tabular-nums`.

---

## 7. Core Component Specifications

1. **Frosted Mist Card (Default Module):**
   - Background `#F4F9FF`, border `1px solid #CDDCE8`, radius `18px`, padding `20px–24px`, shadow `var(--q-shadow-card)`.
   - Top header row with tracked uppercase eyebrow title on the start side and compact pill controls/metadata on the end side.
2. **Obsidian Focal Card (1 per view max):**
   - Background `#0B0F14` (subtle radial sheen `radial-gradient(circle at top right, #162334, #0B0F14 65%)`), border `1px solid #1E293B`, radius `18px`, shadow `var(--q-shadow-obsidian)`.
   - Hero metric in `#7FB8F2` or `#F4F9FF` (`42px`, `600`, `tabular-nums`); supporting 2-column metric grid separated by `#1E293B` hairlines; bottom action button in crisp `#EAF4FF` with `#0B0F14` text.
3. **Buttons & Controls:**
   - **Primary CTA:** Solid Electric Azure (`#2584F5`), hover `#1663C7`, white/mist text, `border-radius: 10px` (or `9999px` in pill bars).
   - **High-Contrast CTA (on Ice Mist):** Solid Deep Obsidian (`#0B0F14`), `#F4F9FF` text.
   - **Secondary / Ghost:** `#DCECFD` background, `#0B0F14` text, `1px solid #B8D9F8`.
   - **Segmented Timeframe / Mode Pills:** Inset `#DCECFD` track with `#F4F9FF` or `#0B0F14` active pill.
4. **Data Tables:**
   - Clean horizontal hairlines (`1px solid #DCECFD`), zero vertical cell borders.
   - Header row in `11px` uppercase `#64748B` on `#EAF4FF` tint.
   - Numeric columns strictly end-aligned (`text-end font-mono tabular-nums`).
   - Status/signal tags rendered as soft rounded pills (`#DCECFD` + `#1663C7` for neutral/conviction, `#D6F5E9` + `#0E8F63` for positive/pass, `#FCE2E2` + `#CF3434` for negative/fail).
5. **DSL & Python Strategy Editor Bay:**
   - Recessed `#0B0F14` container (`border-radius: 14px`) with `IBM Plex Mono`, Powder Sky `#93C5FD` keywords, Electric Azure `#38BDF8` functions, `#F4F9FF` identifiers, and `#64748B` comments.
6. **Loading & Empty States:**
   - Concentric pulsing orbital rings in `#B8D9F8` and `#2584F5`—never generic grey spinning wheels.

### 7.7 Origin-Aware Spatial Popover Engine (`AnchoredSurface`)

All secondary interactive panels across Quintal MUST use the reusable spatial popover primitive at `frontend/src/components/ui/AnchoredSurface.tsx` instead of edge-pinned side drawers:

- **API & Trigger Contract:**
  - Pointer triggers capture their exact screen coordinates via `captureAnchorRect(e.currentTarget)` and pass `anchorRect: AnchorRect | null` into `<AnchoredSurface open onClose anchorRect width maxHeight ariaLabel>`.
  - Keyboard triggers (`⌘J`, `⌘K`, Command Palette actions) pass `anchorRect={null}` so the surface gracefully falls back to a centered spotlight modal.
  - Global overlays are mutually exclusive (opening one closes the other).
- **Viewport Geometry & Auto-Flip:**
  - Centers horizontally on the trigger's midpoint and clamps cleanly within a `16px` viewport margin (`RTL` and `LTR` safe, with live `resize` tracking).
  - Opens `12px` below the trigger by default (`spaceBelow >= 340` or `spaceBelow >= spaceAbove`) and automatically flips above the trigger when bottom space is constrained.
  - Dynamically computes `maxAvailableHeight` so internal scroll areas never clip off-screen.
- **Precision Vector Caret (`22×11` SVG):**
  - Renders a smooth curved SVG caret (`#F4F9FF` fill, `#CDDCE8` hairline stroke) positioned at the clamped `originX` coordinate, tethering the floating surface visually to the exact clicked control.
  - Automatically rotates `180°` (`-bottom-[10px] rotate-180`) when flipped above the trigger, and hides cleanly in centered keyboard-shortcut mode.
- **GPU Motion Physics (`src/index.css`):**
  - Sets `transform-origin` dynamically to `(${originX}px, ${originY}px)` so the panel blooms directly out of the clicked button rather than scaling from screen center.
  - Animates **only GPU-composited `transform` and `opacity`** (`will-change: transform, opacity`):
    - **Enter (`.q-pop-enter`):** `230ms cubic-bezier(0.22, 1, 0.36, 1)` from `translate3d(0, var(--q-pop-y), 0) scale(0.93)` and `opacity: 0` (never `ease-in` on enter).
    - **Exit (`.q-pop-exit`):** `150ms cubic-bezier(0.4, 0, 1, 1)` back toward the trigger, with a `155ms` managed unmount lifecycle so exit physics finish before DOM removal.
    - **Backdrop (`.q-backdrop-enter` / `.q-backdrop-exit`):** Soft `bg-q-obsidian/28 backdrop-blur-[3px]` (`180ms` in / `145ms` out).
    - **Origin Halo (`.q-origin-ripple`):** `340ms` expanding `#2584F5` translucent pulse ring centered on the clicked trigger.
    - **Tactile Press:** Subtle `button:active:not(:disabled) { transform: scale(0.98); }` feedback.
    - **Accessibility:** `Esc` dismissal, `role="dialog"`, `aria-modal="true"`, and full `@media (prefers-reduced-motion: reduce)` collapse to `1ms` / `transform: none`.
- **Dual Backdrop Mode & Portal Isolation (`backdrop="dim" | "none"`):**
  - Portals directly to `document.body` (`createPortal`) so ancestor `overflow-hidden`, `transform`, or `backdrop-filter` containers never clip or trap fixed positioning.
  - `backdrop="dim"` (default for MCP Command Center, Data Sync) renders a soft blurred veil + origin ripple halo; `backdrop="none"` (used by `Explainable` Concept Cards) keeps charts and live numbers readable alongside the inspector with click-outside dismissal and live scroll/resize trigger tracking.
- **Measured-Height Auto-Flip & Instant Sequential Switching:**
  - Observes rendered panel height via `ResizeObserver` so surfaces flipping above a trigger sit flush against the vector caret with zero floating gap.
  - Supports `instant={true}` (`.q-pop-enter-instant`, `115ms`) for singleton inspector groups (`Explainable` via `ExplainModeContext.activeConceptKey`) so scanning across adjacent KPI badges feels immediate without repeating full bloom animations.
- **Explainable Concept Card Standard (`components/explain/Explainable.tsx`):**
  - All `?` concept inspectors (`376px` wide, `backdrop="none"`) lead with the **Live Data Reading** (electric-azure start accent bar) whenever active numbers exist, followed by 1-sentence plain meaning, micro-SVG `ConceptSchematic`, and a compact **Decision vs. Formula** segmented switch (with 1-click Copy Formula in the Obsidian equation bay) instead of stacked boxes.

### 7.8 Obsidian Command Palette (`⌘K` — `components/shell/CommandPalette.tsx`)

The `⌘K` Command Palette is Quintal's keyboard-first high-gravity launcher (inspired by Raycast & Linear) built on the Deep Obsidian Focal Shell (`#0B0F14` with subtle azure radial sheen, `640px` wide, upper-third `pt-[10vh]` spotlight, portaled to `document.body` with `.q-pop-enter` / `.q-pop-exit` physics):

- **Zero-Mouse Keyboard Engine:** Focus stays locked in the search input (`role="combobox"` + `aria-activedescendant`) while `↑`/`↓` moves the active selection across group boundaries with wrap-around and `scrollIntoView`, `Enter` executes immediately, `Tab` cycles category filters (`All` / `Modes` / `Assets ($)` / `Actions (>)` / `Learn`), and `Esc` clears a non-empty query first before dismissing.
- **Prefix Modes & Fuzzy Highlighting:** Supports `$` prefix for instant TASI/Global ticker filtering and `>` prefix for workspace actions; fuzzy subsequence matching highlights matched characters inline (`bg-q-azure/30 text-q-powder`).
- **Spatial Memory & Recents:** Groups stay in fixed canonical order (`Recent` → `Workbench Modes` → `TASI & Global Assets` → `Tools & Actions` → `Learning & Guides`) so muscle memory never breaks; the last 3 executed commands persist in `localStorage` (`quintal:cmdRecents:v1`).
- **Physical Keycap Footer (`36px`):** Displays tactile keycaps (`↑↓`, `↵`, `Tab`, `Esc`) alongside live command count and active ticker/snapshot context.

---

## 8. Non-Traditional 3-Mode Hybrid Architecture (v2.0 — Locked)

To eliminate traditional 8-tab CRUD fragmentation and cold-start anxiety, Quintal v2.0 consolidates all research capabilities into **3 mental modes** + **2 global chrome surfaces** + a built-in **Read-Only TASI Demo Snapshot**:

| Surface (`frontend/src/`) | Mental Model & Capabilities | Replaces Legacy Tabs |
|---|---|---|
| **`pages/ResearchStudio.tsx`** | **Reactive Split-Stage Studio** (Hex/Marimo + OpenBB): Start pane holds Hypothesis, Obsidian DSL/Python code bay, live reactive parameter sliders with **Stale · Re-run** badge, and expandable **Canonical Quant Templates** (`01–08`). End pane holds the Deep Obsidian Strategy Alpha hero strip + fixed **In-Place Lenses** (`Equity & Candles`, `Trades`, `Robustness`, `Macro Regimes`). | `StrategyLab`, `ExperimentsLab`, `RobustnessLab`, `LearningTrack` |
| **`pages/UniverseMacro.tsx`** | **Unified Market & Macro Input Layer**: Orbital Cluster Map (`dir="ltr"` SVG isolated for Arabic RTL safety) + Obsidian Active Asset card (`Open in Research Studio`) + TASI Watchlist + SAMA/CPI/Brent Macroeconomic series. Permanent sync/CSV forms are removed from the main viewport. | `DataHub`, `EconomicsLab` |
| **`pages/CompareBriefs.tsx`** | **Synthesis & Research Briefs**: Fed by the persistent floating **Compare Tray**, offering multi-run normalized equity overlays, quantitative matrix with `BEST SHARPE` badge, and 1-click **4-format Research Brief export** (PDF / Markdown / LaTeX / CSV). | `CompareLab`, Report Export |
| **`components/ui/AnchoredSurface.tsx`** | **Reusable Origin-Aware Spatial Popover Engine**: Universal floating surface primitive (`captureAnchorRect` + viewport clamping + auto-flip + SVG vector caret + GPU spring bloom) used by all secondary panels. | All full-height side drawers |
| **`components/shell/McpCopilotDrawer.tsx`** | **Origin-Anchored MCP Command Center (`960×700`, `⌘J` / `MCP · PG`)**: Blooms from the clicked MCP button (or centered on `⌘J`); 2-pane interactive tool workbench with Smart Form/JSON toggle, 1-click AI agent setup (`Cursor`, `Claude Desktop`, `Gemini CLI`), and external BYO-MCP connections. | `McpHub` & legacy side drawer |
| **`components/shell/DataIngestDrawer.tsx`** | **Origin-Anchored Data Sync & CSV Popover (`500×560`)**: Blooms from any Sync/Import trigger; clean 3-tab surface (`Sync Ticker` with TASI chips, `Seed TASI`, `Import CSV` dropzone). | Permanent DataHub forms & legacy side drawer |
| **`data/demoSnapshot.ts`** | **Cold-Start TASI Demo Snapshot**: Automatically renders a live, interactive TASI dataset + sample backtests when PostgreSQL has `0` rows, paired with a non-intrusive banner to sync live Postgres data. | Empty `0 bars` screens |

---

## 9. Hard Prohibitions & BiDi Rules (Never Violate)

- **No Full-Height Side Drawers (Left or Right):** Edge-pinned slide-over `<aside>` drawers (`fixed inset-0 ... justify-end`) are strictly banned across Quintal. Every secondary popover or command panel MUST use `<AnchoredSurface />` with `captureAnchorRect(e.currentTarget)`.
- **No Stark `#FFFFFF` Full-Page Backgrounds:** Always ground the app in Ice Mist Blue (`#EAF4FF`) and Frosted Mist (`#F4F9FF`).
- **No Rainbow Dashboards:** Stay strictly inside the Ice Mist / Powder Sky / Electric Azure / Obsidian family (muted semantic green/red exclusively for numeric deltas and pass/fail gates).
- **No 8-Tab CRUD Fragmentation:** Keep top-level navigation strictly to the 3 researcher modes + persistent Context Pill + `⌘K` Command Palette + origin-anchored spatial popovers for secondary ops (`MCP` & `Data Ingest`).
- **Strict `<bdi dir="ltr">` BiDi Isolation:** Wrap every ticker (`2222.SR`, `^TASI.SR`), SHA-256 hash, negative percentage (`-8.64%`), code editor, and SVG cluster map in `dir="ltr"` / `<bdi>` so Arabic RTL never reverses tickers (`SR.2222`) or flips SVG `textAnchor` labels into nodes.
- **No Legacy Carryover:** Do not reuse any color, gradient, shadow, sidebar, or card markup from `archive/lovable-v1`.
