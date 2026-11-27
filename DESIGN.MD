---
version: alpha
name: procurement-intelligence-design
description: A calm, data-dense B2B workspace for a multi-tenant Public Procurement Intelligence Platform. The system anchors on a cool paper-white canvas with a deep "Aegean" navy primary, a single teal accent reserved for AI output, and a strict semantic palette for procurement lifecycle status, match scores, bid decisions and source health. Type is Inter (full Greek coverage) with tabular numerals for money and dates, and JetBrains Mono for CPV codes and procedure IDs. Built on React + Tailwind v4 + shadcn/ui (new-york, neutral base) — tokens map 1:1 onto the shadcn CSS variables in app/src/index.css.

colors:
  # Brand
  primary: "#1e3a5f"            # Aegean navy — primary actions, active nav, focus
  primary-hover: "#16304f"
  primary-active: "#10253d"
  primary-soft: "#e8eef6"       # selected rows, active nav background
  primary-disabled: "#c9d3df"
  on-primary: "#ffffff"
  ai: "#0e8a7e"                 # AI accent — ONLY for AI-generated content
  ai-soft: "#e6f5f3"
  ai-border: "#a7dbd5"
  on-ai: "#ffffff"

  # Neutrals (light)
  ink: "#0f172a"
  body: "#334155"
  muted: "#64748b"
  muted-soft: "#94a3b8"
  canvas: "#f7f8fa"             # app background behind cards
  surface: "#ffffff"            # cards, tables, popovers
  surface-soft: "#f1f4f8"       # table header, filter bar, inset panels
  surface-strong: "#e5eaf0"
  hairline: "#e2e8f0"
  hairline-strong: "#cbd5e1"

  # Neutrals (dark)
  dark-canvas: "#0b1120"
  dark-surface: "#111827"
  dark-surface-soft: "#1a2333"
  dark-hairline: "#243044"
  dark-ink: "#e5e9f0"
  dark-muted: "#94a3b8"
  dark-primary: "#7aa7e0"

  # Feedback
  success: "#15803d"
  success-soft: "#e7f6ec"
  warning: "#b45309"
  warning-soft: "#fdf3e4"
  danger: "#b91c1c"
  danger-soft: "#fdecec"
  info: "#1d4ed8"
  info-soft: "#e8effd"

  # Procurement lifecycle status (spec §6, §58)
  status-upcoming: "#7c3aed"    # consultations / pre-tender
  status-active: "#15803d"      # can still bid
  status-closed: "#64748b"      # deadline passed, no award yet
  status-awarded: "#1d4ed8"
  status-contracted: "#0e7490"
  status-paid: "#4d7c0f"
  status-historical: "#475569"
  status-cancelled: "#b91c1c"
  status-unknown: "#94a3b8"

  # Match / bid score bands (spec §18, §27)
  score-high: "#15803d"         # 80–100
  score-medium: "#b45309"       # 50–79
  score-low: "#b91c1c"          # 0–49
  decision-bid: "#15803d"
  decision-review: "#b45309"
  decision-no-bid: "#b91c1c"

  # Source health (spec §46)
  health-online: "#16a34a"
  health-degraded: "#d97706"
  health-offline: "#dc2626"

  # Charts — categorical, colorblind-checked order
  chart-1: "#1e3a5f"
  chart-2: "#0e8a7e"
  chart-3: "#d97706"
  chart-4: "#7c3aed"
  chart-5: "#64748b"
  chart-6: "#db2777"

typography:
  page-title:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: -0.4px
  section-title:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: -0.2px
  card-title:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0
  kpi-value:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -0.5px
    fontFeature: "tnum"
  body-md:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0
  body-sm:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  table-cell:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: 0
    fontFeature: "tnum"
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0
  caption:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: 0
  overline:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.6px
    textTransform: uppercase
  badge:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1
    letterSpacing: 0
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0
  button:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1
    letterSpacing: 0
  nav-link:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0

rounded:
  xs: 4px
  sm: 6px
  md: 8px      # shadcn --radius-md; buttons, inputs
  lg: 10px     # shadcn --radius (0.625rem); cards, popovers, dialogs
  xl: 14px     # sheets, large panels
  pill: 9999px

spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 48px

layout:
  sidebar-width: 256px
  sidebar-collapsed: 56px
  topbar-height: 56px
  content-max: 1440px
  content-padding: 24px
  detail-rail-width: 360px
  assistant-panel-width: 420px

components:
  app-sidebar:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.body}"
    typography: "{typography.nav-link}"
    width: "{layout.sidebar-width}"
  sidebar-item-active:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.primary}"
    rounded: "{rounded.md}"
  topbar:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    height: "{layout.topbar-height}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    height: 36px
    padding: 0 16px
  button-primary-active:
    backgroundColor: "{colors.primary-active}"
    textColor: "{colors.on-primary}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline-strong}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    height: 36px
  button-ghost:
    backgroundColor: transparent
    textColor: "{colors.body}"
    rounded: "{rounded.md}"
    height: 36px
  button-ai:
    backgroundColor: "{colors.ai}"
    textColor: "{colors.on-ai}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    height: 36px
  button-destructive:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    height: 36px
  text-input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline-strong}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    height: 36px
    padding: 0 12px
  text-input-focused:
    borderColor: "{colors.primary}"
    ring: "0 0 0 3px rgba(30,58,95,0.18)"
  card:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.hairline}"
    rounded: "{rounded.lg}"
    padding: 20px
  kpi-card:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.hairline}"
    typography: "{typography.kpi-value}"
    rounded: "{rounded.lg}"
    padding: 16px 20px
  opportunity-card:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.hairline}"
    typography: "{typography.card-title}"
    rounded: "{rounded.lg}"
    padding: 16px
  data-table:
    backgroundColor: "{colors.surface}"
    headerBackground: "{colors.surface-soft}"
    borderColor: "{colors.hairline}"
    typography: "{typography.table-cell}"
    rowHeight: 44px
    rowHeightCompact: 36px
  filter-bar:
    backgroundColor: "{colors.surface-soft}"
    borderColor: "{colors.hairline}"
    rounded: "{rounded.lg}"
    padding: 12px
  filter-chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.body}"
    borderColor: "{colors.hairline-strong}"
    typography: "{typography.badge}"
    rounded: "{rounded.pill}"
    padding: 4px 10px
  status-badge:
    typography: "{typography.badge}"
    rounded: "{rounded.pill}"
    padding: 3px 8px
    # background = status color at 12% alpha; text + 6px dot = status color
  score-pill:
    typography: "{typography.mono}"
    rounded: "{rounded.pill}"
    padding: 3px 8px
  decision-badge:
    typography: "{typography.overline}"
    rounded: "{rounded.sm}"
    padding: 4px 8px
  cpv-tag:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.body}"
    typography: "{typography.mono}"
    rounded: "{rounded.xs}"
    padding: 2px 6px
  deadline-indicator:
    typography: "{typography.label}"
  ai-panel:
    backgroundColor: "{colors.ai-soft}"
    borderColor: "{colors.ai-border}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: 16px
  explain-why:
    backgroundColor: "{colors.surface-soft}"
    borderColor: "{colors.hairline}"
    rounded: "{rounded.md}"
    padding: 12px
  provenance-line:
    textColor: "{colors.muted}"
    typography: "{typography.caption}"
  disclaimer-banner:
    backgroundColor: "{colors.warning-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 10px 14px
  data-unavailable:
    textColor: "{colors.muted}"
    typography: "{typography.body-sm}"
  workflow-stepper:
    activeColor: "{colors.primary}"
    doneColor: "{colors.success}"
    pendingColor: "{colors.hairline-strong}"
  assistant-panel:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.hairline}"
    width: "{layout.assistant-panel-width}"
  chat-message-user:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: 10px 14px
  chat-message-ai:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.hairline}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: 12px 14px
  source-citation:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.primary}"
    typography: "{typography.caption}"
    rounded: "{rounded.xs}"
    padding: 1px 6px
  health-dot:
    size: 8px
    rounded: "{rounded.pill}"
  notification-item:
    backgroundColor: "{colors.surface}"
    unreadBackground: "{colors.primary-soft}"
    padding: 12px 16px
  empty-state:
    textColor: "{colors.muted}"
    padding: 48px
---

## Overview

The product is a **procurement intelligence and opportunity management platform** (see `docs/Product_Specification.md` §71) — not a scraper dashboard, and not a marketing site. Users spend hours inside it triaging opportunities, reading tender requirements, comparing historical prices and moving bids through an internal workflow. The design optimises for **scan speed, trust and explainability**, in that order.

Three ideas carry the whole system:

1. **Calm, dense workspace.** Cool paper canvas (`{colors.canvas}`), white cards and tables (`{colors.surface}`), hairline borders, almost no shadow. Colour is spent on *meaning* (status, score, decision, deadline), not decoration.
2. **Truth vs. analysis is always visible.** Official procurement data renders in neutral ink with a provenance line. Anything produced by AI sits inside the teal `{colors.ai}` treatment with an "AI analysis" label and a "Why?" disclosure. The two must never be visually confusable (spec §18, §25, §56, §57).
3. **Status is never ambiguous.** Every procurement record shows exactly one lifecycle status badge from a fixed palette. A CLOSED or HISTORICAL record can never look like an ACTIVE opportunity (spec §6, §58).

**Key characteristics**
- Aegean navy primary (`{colors.primary}` #1e3a5f) — institutional, trustworthy, distinct from the default shadcn neutral-black.
- Teal (`{colors.ai}` #0e8a7e) is **reserved for AI**: AI buttons ("Generate proposal", "Bid analysis"), AI panels, AI assistant. Nowhere else.
- Inter everywhere, with `font-variant-numeric: tabular-nums` on every number, money amount and date so columns align.
- JetBrains Mono for machine identifiers: CPV codes (`72230000-6`), procedure/ADAM IDs, source record IDs.
- Left sidebar app shell + 56px top bar with global search (⌘K) and notifications; right-side sheets for detail and the AI assistant.
- Full light and dark themes via shadcn CSS variables.

## Colors

### Brand
- **Primary** (`{colors.primary}` #1e3a5f): primary buttons, active nav item text, links, focus rings, selected checkbox/radio, the first chart series. Hover `#16304f`, pressed `#10253d`.
- **Primary Soft** (`{colors.primary-soft}` #e8eef6): active sidebar item background, selected table rows, unread notifications, user chat bubbles.
- **AI** (`{colors.ai}` #0e8a7e) + **AI Soft** (#e6f5f3) + **AI Border** (#a7dbd5): exclusively for AI-generated surfaces and AI-triggering actions. Seeing teal must always mean "this was produced by a model — verify it".

### Neutrals
Slate-based, cool. `{colors.ink}` #0f172a headings and primary text; `{colors.body}` #334155 running text; `{colors.muted}` #64748b secondary text, provenance lines, table meta; `{colors.muted-soft}` #94a3b8 placeholders and disabled. Surfaces step `canvas` #f7f8fa → `surface` #ffffff → `surface-soft` #f1f4f8 (table headers, filter bars, inset panels) → `surface-strong` #e5eaf0. Borders `{colors.hairline}` #e2e8f0, input borders `{colors.hairline-strong}` #cbd5e1.

### Procurement status palette
One badge per record, colour + label + dot (never colour alone):

| Status | Token | Hex | Meaning |
|---|---|---|---|
| UPCOMING / CONSULTATION | `{colors.status-upcoming}` | #7c3aed | Preliminary consultation, not yet a tender |
| ACTIVE | `{colors.status-active}` | #15803d | Accepting offers — the only biddable state |
| CLOSED | `{colors.status-closed}` | #64748b | Deadline passed, no award yet |
| AWARDED | `{colors.status-awarded}` | #1d4ed8 | Award decision published |
| CONTRACTED | `{colors.status-contracted}` | #0e7490 | Contract signed |
| PAID | `{colors.status-paid}` | #4d7c0f | Payment recorded in KIMDIS |
| HISTORICAL | `{colors.status-historical}` | #475569 | Archive / market-intelligence record |
| CANCELLED | `{colors.status-cancelled}` | #b91c1c | Procedure cancelled |
| UNKNOWN | `{colors.status-unknown}` | #94a3b8 | Source did not provide status |

### Scores, decisions, health
- **Match / bid score** (0–100): ≥80 `{colors.score-high}`, 50–79 `{colors.score-medium}`, <50 `{colors.score-low}`.
- **Bid decision**: BID `{colors.decision-bid}`, REVIEW `{colors.decision-review}`, NO BID `{colors.decision-no-bid}`.
- **Source health**: ONLINE `{colors.health-online}`, DEGRADED `{colors.health-degraded}`, OFFLINE `{colors.health-offline}`.
- **Deadline urgency**: >14 days muted; 7–14 days `{colors.warning}`; <7 days `{colors.danger}`; passed → strike the date and show CLOSED.

### Feedback
success #15803d / warning #b45309 / danger #b91c1c / info #1d4ed8, each with a `-soft` tint for alert backgrounds. All text tokens meet WCAG AA (4.5:1) on `surface` and on their own `-soft` tint.

### Charts
Categorical order `chart-1`…`chart-6` (navy, teal, amber, violet, slate, pink). Single-series charts use `chart-1`. Budget-vs-award comparisons use navy (budget) vs amber (award). Never reuse the status palette for unrelated chart series.

### Dark theme
`dark-canvas` #0b1120, `dark-surface` #111827, `dark-surface-soft` #1a2333, `dark-hairline` #243044, text `dark-ink` #e5e9f0 / `dark-muted` #94a3b8, primary lightens to `dark-primary` #7aa7e0. Status/score colours keep hue but render as text-on-12%-alpha so they stay legible on dark.

### Mapping to shadcn variables (`app/src/index.css`)

| shadcn var | Light | Dark |
|---|---|---|
| `--background` | canvas #f7f8fa | #0b1120 |
| `--foreground` | ink #0f172a | #e5e9f0 |
| `--card`, `--popover` | surface #ffffff | #111827 |
| `--primary` / `--primary-foreground` | #1e3a5f / #ffffff | #7aa7e0 / #0b1120 |
| `--secondary`, `--muted`, `--accent` | surface-soft #f1f4f8 | #1a2333 |
| `--muted-foreground` | #64748b | #94a3b8 |
| `--destructive` | #b91c1c | #ef4444 |
| `--border`, `--input` | #e2e8f0 / #cbd5e1 | #243044 |
| `--ring` | #1e3a5f | #7aa7e0 |
| `--chart-1…5` | chart-1…5 | same hues, +10% lightness |
| `--sidebar` | #ffffff | #111827 |
| `--sidebar-primary` | #1e3a5f | #7aa7e0 |
| `--sidebar-accent` | primary-soft #e8eef6 | #1a2333 |

Add custom variables `--ai`, `--ai-soft`, `--ai-border`, `--status-*`, `--success`, `--warning`, `--info` and expose them in `@theme inline` as `--color-*` so Tailwind utilities (`bg-ai-soft`, `text-status-active`) work.

## Typography

**Inter** for all UI (load weights 400/500/600 with the `greek` + `latin` subsets — authority names, titles and documents are mostly Greek). **JetBrains Mono** 500 for identifiers. No display serif, no weights above 600.

| Token | Size | Weight | LH | Use |
|---|---|---|---|---|
| `{typography.page-title}` | 24px | 600 | 1.25 | Page H1 ("Opportunities", project name) |
| `{typography.section-title}` | 18px | 600 | 1.35 | Section headings, dialog titles |
| `{typography.card-title}` | 15px | 600 | 1.4 | Opportunity titles, card headers |
| `{typography.kpi-value}` | 28px | 600 | 1.1 | Dashboard KPI numbers (tabular) |
| `{typography.body-md}` | 14px | 400 | 1.55 | Default text, descriptions, AI answers |
| `{typography.body-sm}` | 13px | 400 | 1.5 | Secondary text, help text |
| `{typography.table-cell}` | 13px | 400 | 1.4 | Data tables (tabular) |
| `{typography.label}` | 13px | 500 | 1.4 | Form labels, deadline text |
| `{typography.caption}` | 12px | 400 | 1.4 | Provenance, timestamps, footnotes |
| `{typography.overline}` | 11px | 600 | 1.3 | Uppercase group labels, BID/NO BID |
| `{typography.badge}` | 12px | 500 | 1 | Status badges, chips |
| `{typography.mono}` | 12px | 500 | 1.4 | CPV codes, procedure IDs, scores |

**Formatting rules**
- Money: `el-GR` locale, `€` prefix, thousands with `.` — `€66.500` (show VAT state: "excl. VAT" caption where known). Compact form in KPIs: `€1,2M`.
- Dates: `dd/MM/yyyy`; deadlines add time and relative form: `12/12/2026 14:00 · in 15 days`.
- Long Greek titles wrap to max 2 lines in cards/tables with ellipsis and full title in tooltip.

## Layout

### App shell
```
┌──────────┬──────────────────────────────────────────────┐
│          │ Topbar: org switcher · ⌘K search · 🔔 · user │
│ Sidebar  ├──────────────────────────────────────────────┤
│ 256px    │ Page header (title, actions)                 │
│          │ Filter bar                                   │
│ nav per  │ Content (cards / table / charts)   [Sheet ▸] │
│ spec §49 │                                              │
└──────────┴──────────────────────────────────────────────┘
```
- **Sidebar** (`components/ui/sidebar.tsx`): Dashboard · Projects (collapsible: Overview, Opportunities, Consultations, Saved Searches, Analytics, Alerts) · Opportunities · Consultations · Competitions · Historical Intelligence · Market Analytics · AI Assistant · Proposals · Tasks · Organization · Settings. Admin area appears as a separate group for platform admins only. Collapses to 56px icon rail.
- **Topbar** 56px: organization switcher (multi-tenant), global search (`cmdk` command palette across opportunities, authorities, suppliers, CPVs, projects), notifications bell with unread count, AI assistant toggle, profile menu.
- **Content**: max 1440px, 24px padding, 24px gap between sections, 16px gap inside grids.
- **Detail views** open as full pages for opportunities (deep-linkable) and as right **Sheets** for quick-peek from tables.
- **AI assistant** docks as a 420px right panel that stays open across navigation and knows the current org/project/opportunity context.

### Spacing
4px base. Tokens `xxs 4 · xs 8 · sm 12 · md 16 · lg 24 · xl 32 · xxl 48`. Card padding 20px (16px for opportunity cards and KPI cards). Table cell padding 12px horizontal.

### Grids
- Dashboard KPIs: 4-up desktop, 2-up tablet, 1-up mobile.
- Opportunity cards: 2-up ≥1280px, 1-up below. Lists of >20 items default to **table view** with a card/table toggle.
- Opportunity detail: main column + 360px right rail (status, key dates, value, match score, bid decision, assignee, actions).

## Elevation & Depth

| Level | Treatment | Use |
|---|---|---|
| 0 | none | Canvas, sidebar, page headers |
| 1 | 1px `{colors.hairline}` border | Cards, tables, filter bar, inputs |
| 2 | border + `0 1px 2px rgba(15,23,42,0.06)` | Hover-lift on clickable cards |
| 3 | `0 8px 24px rgba(15,23,42,0.12)` | Popovers, dropdowns, command palette |
| 4 | `0 16px 48px rgba(15,23,42,0.18)` + overlay `rgba(15,23,42,0.4)` | Dialogs, sheets |

Border-first, shadow only for floating layers.

## Shapes

| Token | Value | Use |
|---|---|---|
| `{rounded.xs}` | 4px | CPV tags, citation chips, checkboxes |
| `{rounded.sm}` | 6px | Decision badges, small buttons, menu items |
| `{rounded.md}` | 8px | Buttons, inputs, selects, explain-why boxes |
| `{rounded.lg}` | 10px | Cards, tables, popovers, dialogs, AI panels |
| `{rounded.xl}` | 14px | Sheets, assistant panel |
| `{rounded.pill}` | 9999px | Status badges, score pills, filter chips, avatars |

Icons: **lucide-react**, 16px in buttons/tables, 20px in nav, stroke 1.75. AI surfaces use the `Sparkles` icon; provenance uses `Database`/`ExternalLink`; deadlines use `Clock`.

## Components

### Navigation
**`app-sidebar`** — white, right hairline, nav items 36px tall with 16px icon + label. **`sidebar-item-active`**: `primary-soft` background, `primary` text and icon. Project sub-nav indents 12px. Each project shows a small count of new matches as a pill.

**`topbar`** — white, bottom hairline. Global search input is 360px wide with ⌘K hint.

### Buttons (shadcn `button.tsx` variants)
- **`button-primary`** (`default`): navy fill, white text, 36px tall. Main action per view ("Create project", "Save filter").
- **`button-secondary`** (`outline`): white with `hairline-strong` border.
- **`button-ghost`** (`ghost`): toolbar and row actions.
- **`button-ai`** (new `ai` variant): teal fill + `Sparkles` icon. Used for "Generate proposal", "Run bid analysis", "Recommend price", "Summarize tender". Shows inline spinner + "Analyzing…" while running; never blocks the page.
- **`button-destructive`**: delete project / remove member, always behind `confirmation-dialog`.
- Sizes: `sm` 32px, default 36px, `lg` 40px, `icon` 36×36.

### Status & scoring
- **`status-badge`** — pill with 6px dot + uppercase-free label ("Active", "Awarded"), text = status colour, background = status colour at 12% alpha. Required on every opportunity card, table row and detail header.
- **`score-pill`** — mono numeral "91" with score-band colour on its 12% tint; in detail views pair with a 4px progress bar. Label "Match" or "Bid score" in caption above.
- **`decision-badge`** — overline-styled BID / REVIEW / NO BID on decision colour tint, square-ish (`rounded.sm`) to differ from status pills.
- **`deadline-indicator`** — `Clock` icon + date + relative time, coloured by urgency rule.
- **`cpv-tag`** — mono code on `surface-soft`; tooltip shows the Greek/English description and parent category.
- **`health-dot`** — 8px dot + label for source health in admin.

### Cards & data
- **`kpi-card`** — overline label, tabular `kpi-value`, caption delta vs previous period (▲ success / ▼ danger), optional sparkline.
- **`opportunity-card`** (spec §51) — top row: status badge · source · deadline indicator; title (2 lines); authority + location in `body-sm` muted; row of value (tabular), CPV tags (max 2 + "+N"), project tag; right side: score pill and risk level; footer actions: View · Save (bookmark) · Assign (avatar picker) · Bid analysis (ai) · Generate proposal (ai, overflow menu on narrow widths).
- **`data-table`** (shadcn `table.tsx`) — sticky `surface-soft` header, 44px rows (36px compact toggle), right-aligned numeric columns, sortable headers, row checkboxes for bulk assign/save, server-side pagination (`pagination.tsx`, 25/50/100). Never load thousands of rows client-side (spec §61).
- **`filter-bar`** — horizontal bar of quick filters (status, project, CPV, region, budget, deadline) + "Advanced" button opening the **filter builder** sheet. Applied filters render as removable **`filter-chip`**s. "Save as search" is a secondary button at the right.
- **Filter builder** (spec §17, §52) — groups of rows `[field] [operator] [value]` joined by an AND/OR segmented toggle; nested groups indent 16px with a left `hairline-strong` rule. CPV value uses a searchable hierarchical tree picker (`command.tsx` + collapsible tree) showing code + description and parent/child selection.
- **`workflow-stepper`** — horizontal stepper NEW → REVIEWING → QUALIFIED → BID/NO BID → PROPOSAL → SUBMITTED → WON/LOST; done steps success, current primary, pending hairline. Clicking a step changes status (with audit log entry).

### AI surfaces (spec §18, §25–27, §39–40, §56)
- **`ai-panel`** — teal-tinted container with header `Sparkles` + "AI analysis" overline + model/generatedAt caption. Contents: summary, strengths (✓ success), risks (⚠ warning), recommended next actions. Footer always contains: *"AI-generated analysis — not legal advice. Verify against official tender documents."*
- **`explain-why`** — collapsible "Why?" block under every AI score/recommendation listing the factors and linking to the underlying records ("Based on 8 comparable contracts · same CPV · last 24 months — View records").
- **Pricing workspace** (spec §55) — KPI row (budget, average, median, P25, P75), a strip chart of comparable contracts with the recommended range shaded teal and the recommended bid as a teal marker, confidence as a labelled percentage, a comparable-records table beneath, and an editable "Your price" input that visibly overrides the AI value.
- **Proposal editor** (spec §54) — left section outline, centre editor, right rail with version history; each AI-generated section carries a teal left border and a "Generated draft" badge until a user edits/approves it.
- **`assistant-panel`** — chat layout; **`chat-message-user`** on primary-soft right-aligned, **`chat-message-ai`** white with hairline, left-aligned, with inline **`source-citation`** chips `[1]` linking to opportunities/documents. Context chips at the top show current org / project / opportunity. Suggested prompts as ghost buttons on empty state.

### Trust & provenance (spec §57, §69, §70)
- **`provenance-line`** — caption under official data blocks: "Source: KIMDIS · ID 23PROC012345678 · retrieved 27/11/2026 09:12 · View original ↗".
- **`data-unavailable`** — renders the literal text "Data unavailable" in muted italic with an info tooltip. Never a dash that could be mistaken for zero, never a guessed value.
- **`disclaimer-banner`** — warning-soft strip on opportunity detail, proposal and pricing pages: "This platform is not the official procurement system. Confirm deadlines and documents on the official platform before submitting." Dismissible per session, not permanently.

### Forms
shadcn `form.tsx` + react-hook-form. Labels above inputs (`label` token), help text in `body-sm` muted, error text in `danger` below the field with the input border turning danger. **`text-input`** 36px, focus = primary border + 3px primary ring at 18%. Multi-step flows (create organization, create project) use a left step list in a 2-column layout.

### Feedback
- Toasts (`toaster.tsx`) bottom-right for async results ("Bid analysis ready — View").
- **`notification-item`** — icon by type, title, project tag, relative time; unread items on primary-soft with a navy dot. Similar notifications are grouped ("5 new matches in Municipal IT Opportunities").
- **`empty-state`** — 48px padded, lucide icon in a 40px surface-soft circle, one sentence, one primary action ("Create your first project").
- Loading: `skeleton.tsx` matching final layout for lists/cards; never a full-page spinner after first load.

## Do's and Don'ts

### Do
- Show a lifecycle `status-badge` on every procurement record, everywhere.
- Use teal only for AI. Put every AI output inside an `ai-panel` or with a teal marker, and always offer "Why?".
- Show provenance and a link to the official source on every detail view.
- Use tabular numerals and right-align every numeric column.
- Render "Data unavailable" instead of inferring missing values.
- Prefer tables for scanning many records, cards for triage of a short ranked list.
- Keep destructive and status-changing actions confirmable and audited.

### Don't
- Don't let a CLOSED/HISTORICAL record use green or appear in "active opportunities" lists.
- Don't use teal for brand decoration, links or non-AI buttons.
- Don't convey status by colour alone — always dot + text label.
- Don't present AI scores, prices or proposals as official or certain; no "guaranteed", "will win".
- Don't use marketing patterns (hero bands, full-bleed CTAs, serif display) inside the app.
- Don't add new surface tints beyond canvas / surface / surface-soft / ai-soft.
- Don't load thousands of records into the browser or render charts from unpaginated data.

## Responsive Behavior

| Name | Width | Key changes |
|---|---|---|
| Mobile | < 768px | Sidebar becomes a sheet behind a hamburger; tables collapse to stacked cards; detail right rail moves above content; assistant opens full-screen |
| Tablet | 768–1279px | Sidebar collapsed to 56px rail; KPIs 2-up; opportunity cards 1-up; assistant as overlay sheet |
| Desktop | 1280–1599px | Full sidebar; KPIs 4-up; opportunity cards 2-up; assistant docks and narrows content |
| Wide | ≥ 1600px | Content max 1440px; assistant docks without overlapping content |

- Touch targets ≥ 40px on mobile (buttons grow from 36 → 40px).
- Wide tables scroll horizontally inside their card with the title column sticky; never wrap numeric columns.
- Filter bar collapses to a single "Filters (n)" button opening a sheet on mobile.

## Accessibility & Localisation
- WCAG 2.1 AA contrast for all text; focus ring always visible (`--ring`).
- Full keyboard support: ⌘K search, `j/k` row navigation in tables, `Esc` closes sheets.
- UI supports Greek and English; layout must tolerate Greek strings ~30% longer than English. Never truncate status labels or buttons.
- Charts include a "View as table" toggle and aria descriptions.

## Iteration Guide
1. Change tokens in this file first, then mirror them into `app/src/index.css` (`:root` / `.dark` + `@theme inline`).
2. Extend shadcn components with `cva` variants (e.g. `ai` button variant, `status` badge variant) rather than forking new components.
3. Reference tokens (`{colors.status-active}`), never inline hex in components.
4. New statuses or score bands must be added to the semantic tables above before they ship.
5. When unsure about emphasis, use weight 600 and position before reaching for colour.

## Known Gaps
- Concrete illustrations/logo for the product are not defined yet; use lucide icons and the product name in Inter 600 as a wordmark.
- Map visualisations (regional distribution) are not specified — if added, use a single-hue navy sequential scale.
- Exact chart library is not chosen (recharts is the expected default with shadcn charts); chart tokens above apply regardless.
- Email notification templates need their own simplified version of this system (table layout, no CSS variables).
