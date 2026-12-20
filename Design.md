# Design — CampusCare UI/UX Design Specification

| | |
|---|---|
| **Version** | 1.0 |
| **Status** | Draft — awaiting approval |
| **Role** | **Primary visual reference for all implementation.** When code and this document disagree, this document wins (then update it deliberately). |
| **Companions** | [`PRD.md`](./PRD.md) · [`Architecture.md`](./Architecture.md) · [`Rules.md`](./Rules.md) · [`Tasks.md`](./Tasks.md) |

**Modes:** the landing page is a *Persuade* surface (convince a visitor to sign up). Every dashboard, table and form is an *Operate* surface (get a task done fast) — here, **precision and restraint beat expression**. The two roles (Student, Admin) share one design system; the admin side is denser, never different.

---

## 1. Brand Identity

| | |
|---|---|
| **Name** | CampusCare |
| **Tagline** | "Every complaint, accounted for." |
| **Personality** | Institutional but not bureaucratic · calm under pressure · transparent · accountable |
| **Logo** | Wordmark "CampusCare" in Geist 600, `-0.02em` tracking, preceded by a 42 px teal badge (32 px wordmark) containing a white check-in-shield glyph (Lucide `ShieldCheck`). In the 216–240 px app sidebar a compact 28 px badge + 16 px wordmark is used so the lockup fits. No tagline in the header lockup. |
| **Voice** | Sentence case everywhere. Plain verbs. Buttons say exactly what happens: "Submit complaint", "Mark as resolved", "Export CSV". Errors state what happened and the next step — never apologize, never blame. |
| **Sound of the product** | A well-run registrar's office: quiet, precise, everything on record. |

**Design thesis:** *the case file.* Every complaint in CampusCare is a numbered case with a permanent paper trail. The complaint ID, the timeline rail and the status badge are the recurring motifs that make the product feel like one coherent system rather than a set of pages.

---

## 2. Design Philosophy

1. **Information before decoration.** Every visual element encodes information (status, priority, age, ownership). If it doesn't, it's cut.
2. **One hero per screen.** Each page has exactly one dominant element (a metric, a table, a form). Everything else recedes. No grid of equally-loud cards.
3. **Density with air.** Admin screens are information-dense but breathe: 8 px rhythm, hairline dividers instead of nested boxes.
4. **Flat, not flashy.** No gradients on UI surfaces, no glassmorphism, no drop-shadow stacks. Depth comes from 1 px borders and one subtle shadow level.
5. **Real data, always.** Mockups and tests use realistic college content (see §27), never "Lorem ipsum" or "Item 1".
6. **Motion answers an action.** Animations only for state changes the user caused (dialog open, row update, toast). Nothing animates on scroll in the app. `prefers-reduced-motion` disables all of it.
7. **The system is the brand.** Status colors, the ID typeface, the timeline rail and the spacing rhythm repeat identically across student and admin surfaces.

**Anti-patterns banned in this project (per brief):** excessive gradients · glassmorphism · every element in an identical rounded card · repetitive 4-card stat grids · ALL-CAPS eyebrow labels above headings · decorative monospace labels · stock-illustration heroes · color used without meaning.

---

## 3. Color Palette

### 3.1 Brand & neutrals

| Token | Hex | Usage |
|---|---|---|
| `--brand-700` | `#0F5D55` | Primary buttons, active nav, links on hover, logo mark |
| `--brand-800` | `#0B4A44` | Primary button hover/pressed |
| `--brand-100` | `#DCEDEA` | Selected nav background, subtle brand tints |
| `--brand-50` | `#F0F7F6` | Rare brand-tinted surfaces (e.g., success-adjacent panels) |
| `--ink-900` | `#101828` | Primary text, headings |
| `--ink-700` | `#344054` | Secondary text |
| `--ink-500` | `#667085` | Muted text, table meta, placeholders |
| `--ink-300` | `#D0D5DD` | Strong borders, input borders |
| `--line` | `#E4E7EC` | Default hairline dividers, card borders, table rules |
| `--surface` | `#FFFFFF` | Cards, tables, dialogs, inputs |
| `--canvas` | `#F7F8FA` | App background (cool white, not cream) |
| `--canvas-dark` | `#0C1A18` | Landing page footer band only |

**Why teal:** trust colors default to SaaS blue (generic) or academic navy (stuffy). Deep teal reads institutional and calm, holds white text at 7:1 contrast, and — critically — leaves the blue/green/red semantic space free for *status* meaning.

### 3.2 Semantic status colors (complaint lifecycle)

Each status = one hue, used identically in badges, chart slices, timeline dots and filters.

| Status | Text | Badge background | Meaning |
|---|---|---|---|
| Submitted | `#175CD3` | `#EFF8FF` | Received, not yet seen |
| Under Review | `#B54708` | `#FFFAEB` | Admin is assessing |
| In Progress | `#5925DC` | `#F4F3FF` | Actively being worked |
| Resolved | `#027A48` | `#ECFDF3` | Done — feedback open |
| Rejected | `#B42318` | `#FEF3F2` | Declined (reason given) |
| Reopened | `#0E7490` | `#ECFEFF` | Student sent it back |

### 3.3 Priority colors

| Priority | Text | Badge bg | Dot |
|---|---|---|---|
| Low | `#475467` | `#F2F4F7` | ● |
| Medium | `#175CD3` | `#EFF8FF` | ● |
| High | `#B54708` | `#FFFAEB` | ● |
| Critical | `#B42318` | `#FEF3F2` | ● pulsing once on render |

### 3.4 Functional colors

| Token | Hex | Usage |
|---|---|---|
| `--danger-600` | `#B42318` | Destructive actions, form errors |
| `--danger-50` | `#FEF3F2` | Error banners |
| `--success-600` | `#027A48` | Success toasts, positive deltas |
| `--warning-600` | `#B54708` | Attention (e.g., "3 days overdue") |
| `--focus` | `#0F5D55` | 2 px focus ring, 2 px offset (never removed) |

**Chart palette (order of use):** `#0F5D55` · `#175CD3` · `#5925DC` · `#B54708` · `#0E7490` · `#667085` — max 6 series; status charts use the status colors from §3.2 instead.

**Contrast rule:** all body text ≥ 4.5:1, large text and icons ≥ 3:1 (WCAG 2.1 AA). Badges use the dark text on light tint pattern to guarantee this.

---

## 4. Typography System

| Role | Family | Source |
|---|---|---|
| **UI / body / headings** | **Geist Sans** (400, 500, 600) | `next/font` (already installed) |
| **Identifiers & data** | **Geist Mono** (500) — complaint IDs (`CC-2026-004281`), roll numbers, timestamps in tables, chart axis numerals | `next/font` |

Two families only. The mono face is reserved for *machine identifiers* — it never labels sections or decorates text. No ALL-CAPS labels; no italic display accents.

**Rationale:** Geist is precise and screen-native (not the default Inter), its mono sibling matches optically, and using it across the whole product makes every screen unmistakably one system. Landing-page display type uses Geist 600 with tight tracking — personality comes from scale and spacing, not a novelty font.

---

## 5. Font Sizes & Weights

Type scale (px / line-height / weight):

| Token | Size | LH | Weight | Usage |
|---|---|---|---|---|
| `display` | 56 / 64 (mobile 36/42) | 600 | `-0.03em` | Landing hero only |
| `h1` | 30 / 38 | 600 | `-0.02em` | Page titles ("All complaints") |
| `h2` | 20 / 28 | 600 | `-0.01em` | Section titles, dialog titles |
| `h3` | 16 / 24 | 600 | — | Card/panel titles |
| `body` | 14 / 22 | 400 | — | Default UI text, table cells |
| `body-lg` | 16 / 26 | 400 | — | Landing body, complaint descriptions |
| `label` | 13 / 18 | 500 | — | Form labels, buttons, nav items |
| `meta` | 12 / 18 | 400 | — | Timestamps, helper text, table meta |
| `metric` | 38 / 42 | 600 | `-0.02em`, tabular | Stat-strip numbers |
| `metric-sm` | 24 / 30 | 600 | tabular | Secondary metrics |
| `mono-id` | 13 / 18 | 500 | `+0.02em` | Complaint IDs, roll numbers |

**Rules:** max 3 sizes visible per screen section · line length ≤ 80 characters · `font-variant-numeric: tabular-nums` on every number that changes (metrics, table columns, chart labels).

---

## 6. Spacing System

4 px base grid. Only these values are allowed as margin/padding:

`4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64`

| Context | Value |
|---|---|
| Page horizontal padding | 24 px desktop / 16 px mobile |
| Page vertical padding | 24 px |
| Card / panel padding | 20–24 px |
| Table cell padding | 12 px 16 px |
| Form field stack gap | 20 px |
| Label → input gap | 6 px |
| Inline control gap | 8 px |
| Section gap inside a page | 24–32 px |
| Stat strip internal gap | 0 (divided by 1 px rules) |

---

## 7. Border Radius

| Token | Value | Usage |
|---|---|---|
| `--r-sm` | 6 px | Inputs, buttons, badges, chips |
| `--r-md` | 8 px | Cards, panels, dropdown menus |
| `--r-lg` | 12 px | Dialogs, drawers |
| `--r-full` | 999 px | Dots, avatars, bell pill, switch |

**No oversized pill-cards.** Radius stays small and consistent; hierarchy comes from borders and spacing, not roundness. (Status badges are the only routinely pill-shaped text element.)

---

## 8. Shadows

Exactly three levels — nothing else:

| Token | Value | Usage |
|---|---|---|
| `--shadow-xs` | `0 1px 2px rgba(16,24,40,.05)` | Cards at rest (barely there) |
| `--shadow-sm` | `0 4px 12px rgba(16,24,40,.08)` | Menus, dropdowns, sticky header |
| `--shadow-lg` | `0 16px 40px rgba(16,24,40,.14)` | Dialogs, mobile drawer |

Cards do **not** lift on hover (they aren't clickable objects); rows and buttons change background instead. No inner shadows, no colored shadows, no blur/glass.

---

## 9. Button Styles

| Variant | Background | Text | Border | Usage |
|---|---|---|---|---|
| **Primary** | `--brand-700` | `#FFF` | — | One per view: Submit, Save, Mark as resolved |
| **Secondary** | `#FFF` | `--ink-700` | 1 px `--ink-300` | Cancel, Back, Export CSV |
| **Ghost** | transparent | `--ink-700` | — | Toolbar actions, table row actions |
| **Danger** | `#B42318` | `#FFF` | — | Deactivate account (always behind a confirm dialog) |
| **Danger-ghost** | transparent | `#B42318` | 1 px `#FDA29B` | Reject complaint (paired with confirm) |
| **Link** | — | `--brand-700` | — | Inline actions ("View all") |

**Sizes:** `sm` 32 px (table actions) · `md` 38 px (default) · `lg` 44 px (forms, landing CTAs).
**Rules:** icon + label when the icon adds meaning (Lucide, 16 px, `gap: 8px`) · loading state replaces label with spinner + keeps width (`aria-busy`) · disabled = 50% opacity + `cursor: not-allowed` · focus ring always visible · **no button exists unless it performs a real action** (`Rules.md`).

---

## 10. Form Styles

Layout: single column, max width **560 px** (complaint form **640 px**). Two columns only for short paired fields (Priority radios are a segmented row).

| Aspect | Spec |
|---|---|
| Field order | Title → Category → Priority → Description → Attachments → (Submit) |
| Label | `label` token, above the field, always visible (never placeholder-as-label) |
| Required | Word "(optional)" on optional fields instead of asterisks on required ones |
| Help text | `meta` token under the field, ≤ 1 line |
| Validation | On blur + on submit; server errors override. Error text `--danger-600`, 12 px, with `CircleAlert` icon, tied via `aria-describedby` |
| Grouping | Fieldsets with a 12 px legend ("Priority", "Supporting documents") — no nested cards |
| Sticky actions | Submit/Cancel bar sticks to the bottom on mobile |
| Pending | Button spinner + all fields `disabled` (prevents double submit) |

**Priority selector:** segmented control of 4 options, each showing a colored dot + label; selected = `--brand-100` background + 1 px `--brand-700` border. Never a native `<select>` for 4 options.

**Attachment uploader:** dashed 1 px `--ink-300` drop zone, 96 px tall, "Drop files here or browse · JPG, PNG, PDF · up to 5 MB each, 3 max". Selected files become a list: icon, name, size, progress bar, remove (X). Rejections appear inline in the list with the reason.

---

## 11. Input Styles

| State | Spec |
|---|---|
| Rest | 38 px height (44 px in auth forms), 1 px `--ink-300` border, `--r-sm`, 12 px padding, `--surface` bg |
| Hover | border `--ink-500` |
| Focus | border `--brand-700` + 2 px focus ring (`--focus`, offset 2) |
| Error | border `#F04438`, ring `--danger-50`, message below |
| Disabled | `--canvas` bg, `--ink-500` text, not-allowed cursor |
| Read-only | `--canvas` bg, no border change, value in `--ink-700` |

Textarea: min-height 120 px, vertical resize only, character counter bottom-right (`meta`, turns `--danger-600` at >90% of max).
Search input: 36 px, leading `Search` icon, `Cmd/Ctrl+K` hint chip on desktop admin pages.

---

## 12. Sidebar Design

```
┌──────────────────────────┐
│ [◧] CampusCare        ⟣ │  ← 56 px header row: mark + wordmark (+ collapse)
│                          │
│ ── Student ──────────── │  ← section label: 12 px, --ink-500, sentence case
│ ▤ Dashboard              │  ← nav item: 36 px, --r-sm, icon 18 px, gap 10
│ ▢ Complaints          12 │  ← unread/active count in a pill
│ ＋ New complaint          │
│ 🔔 Notifications   •3    │  ← red dot when unread > 0
│ ⚙ Settings               │
│                          │
│ ──────────────────────── │
│ ● Anjali Verma           │  ← footer: avatar 28, name 13/500, email 12 muted
│   student@college.edu    │     + Sign out (LogOut icon)
└──────────────────────────┘
```

- Width: **240 px** fixed (216 px at 1024–1280). Collapses to 64 px icon rail ≥ 1280 px only if the user toggles it (persisted in `localStorage`).
- Background `--surface`, right border 1 px `--line`. Active item: `--brand-100` bg, `--brand-700` text/icon, 600 weight — **no** animated underline.
- Admin sidebar uses the identical structure with a `--brand-700` 2 px left edge on the section label reading "Administration" to signal the different context — same system, higher density.
- The sidebar never shows links the role cannot access (but access is enforced server-side regardless).

---

## 13. Navigation Design

| Element | Spec |
|---|---|
| Top bar (app) | 56 px, `--surface`, bottom hairline. Left: page title (`h2`) or breadcrumb on detail pages. Right: search (admin), bell (all), user menu |
| Bell | 36 px ghost button, unread pill in `#B42318` (max `9+`). Opens a 380 px popover: items = title, body, relative time ("2 h ago"), unread rows on `--brand-50` |
| User menu | Dropdown: name/email header, Settings, Sign out |
| Breadcrumbs | Detail pages: `Complaints / CC-2026-004281` — ID in mono |
| Tabs | Detail page tabs: **Overview · Timeline · Feedback** (underline style, 2 px `--brand-700`) |
| Page transitions | None. Instant render; skeleton only when data is genuinely pending |
| Browser back | Restores filters — all filter/search state lives in the URL query string |

---

## 14. Dashboard Cards (stat strip — not a card grid)

**The signature admin/student overview element.** One full-width white panel divided by 1 px vertical rules — a single instrument, not four floating cards:

```
┌───────────────────────────────────────────────────────────────────────┐
│  Open complaints          Resolved (30d)      Avg. resolution         │
│      27                       118                 2.4 d               │
│  ▲ 4 since Monday          92% of total        ▼ 0.6 d vs last month │
│                                                                       │
│  Critical today: 3   ████████████████░░░░  73% within SLA             │
└───────────────────────────────────────────────────────────────────────┘
```

Rules:
- First metric is the **hero** (`metric` 38 px); the rest use `metric-sm`.
- Deltas: green `#027A48` up / red `#B42318` down, with `TrendingUp/Down` icon — only when the comparison is meaningful.
- The strip spans the content width; supporting charts sit **below** in an asymmetric 2/3 + 1/3 split (§16).
- Panels: `--surface`, 1 px `--line`, `--r-md`, `--shadow-xs`. **Max one strip + two panels per dashboard screen.**

---

## 15. Tables and Filters

Tables are the product's core surface — treated as first-class design, wrapped in **one** panel (no card-per-row).

```
┌ All complaints · 128 ────────────── [Search…] [Status▾] [Category▾] [Priority▾] [Date▾] [Reset] ─┐
├────────────┬──────────────────────┬─────────────┬──────────┬──────────┬────────────┬───────────┤
│ ID         │ Title                │ Student     │ Category │ Priority │ Status     │ Filed     │  ← header: 12/500, --ink-500, bg #F9FAFB
├────────────┼──────────────────────┼─────────────┼──────────┼──────────┼────────────┼──────────┤
│ CC-2026-…  │ Hostel water supply  │ Anjali V.   │ Hostel   │ ● High   │ [In Progress]│ 12 Jun  │  ← rows 52 px, hover #F9FAFB
│ CC-2026-…  │ Lab equipment…       │ Rahul S.    │ Academics│ ● Medium │ [Submitted]  │ 11 Jun  │  ← ID in mono, title 500 weight
├────────────┴──────────────────────┴─────────────┴──────────┴──────────┴────────────┴──────────┤
│  Showing 1–20 of 128    ‹ 1 2 3 … 7 ›                                Page size: 20 ▾        │
└───────────────────────────────────────────────────────────────────────────────────────────────┘
```

| Aspect | Spec |
|---|---|
| Header | 12 px/500, `--ink-500`, bg `#F9FAFB`, sortable columns show `ArrowUpDown` on hover (active sort: `ArrowUp/Down` + `--brand-700`) |
| Rows | 52 px, 1 px `--line` bottom border, hover `#F9FAFB`, whole row clickable on list pages (cursor pointer) |
| Cells | Title = 14/500 `--ink-900` with 1-line ellipsis; everything else 14/400; dates as `12 Jun 2026` + mono time in title attr |
| Status/Priority | Badge components (§3.2/3.3) — never raw text |
| Selection | Checkbox column only where a bulk action exists (v1: none → **no checkbox column**) |
| Toolbar | Count in the panel title; filters as chips that show active values (`Status: In Progress ×`) |
| Empty | Designed empty state (§20), never a bare table shell |
| Loading | 6 skeleton rows preserving column widths |
| Responsive | < 768 px each row becomes a stacked card: ID + status on line 1, title, then a 2-col meta grid |

Pagination: numbered, 20/page default, keyboard accessible. Filters and page live in the URL.

---

## 16. Charts and Analytics

All Recharts, rendered Client Components, wrapped in the same panel chrome as tables.

| Chart | Type | Placement |
|---|---|---|
| Status distribution | Donut (inner label = total, center `h3`) | Admin dashboard, right 1/3 |
| Volume last 30 days | Line, 2 px `--brand-700`, area fill 8% opacity, dots only on hover | Admin dashboard, left 2/3 |
| Category breakdown | Horizontal bars, single `--brand-700`, value labels at bar end | Analytics page |
| Priority mix | Stacked bar using §3.3 colors | Analytics page |
| Resolution time trend | Line, dashed target line at 3 days | Analytics page |

**Chart rules:** grid lines 1 px `--line` **horizontal only**; axis text 12 px `--ink-500` mono-numeral; tooltip = white panel, `--shadow-sm`, `--r-sm`, no arrow; legend only when series aren't self-evident; ≤ 6 colors; every chart has a one-line caption stating the period ("Last 30 days · updated 12 Jun, 09:15"); charts never animate on scroll — they render with a subtle 200 ms fade only when data arrives.

---

## 17. Modal and Dialog Design

| Type | Size | Usage |
|---|---|---|
| Confirm dialog | 400 px | Deactivate student, reject with reason, discard unsaved form |
| Action dialog | 520 px | Reopen complaint (reason textarea), status change note |
| Detail drawer | 560 px (right) | Quick-peek complaint from the admin table (full page remains the source of truth) |
| Sheet (mobile) | 100% − 24 px | Filters on small screens |

Spec: `--r-lg`, `--shadow-lg`, backdrop `rgba(16,24,40,.45)` (no blur), header = `h2` + X close, body scroll ≤ 70 vh, footer right-aligned: Secondary (Cancel) then Primary. Focus trapped, Escape closes, focus returns to the trigger. Destructive confirms state the consequence in one sentence ("Deactivating blocks Anjali from logging in. Her 14 complaints stay on record.").

---

## 18. Toast Notifications

Sonner, bottom-right (top-right on mobile), 320 px, `--r-md`.

| Event | Tone | Example copy |
|---|---|---|
| Complaint submitted | success | "Complaint submitted · CC-2026-004281" (with copy button) |
| Status updated | success | "Status changed to In Progress" |
| Response added | success | "Response sent to Anjali" |
| Reopen | success | "Complaint reopened" |
| Validation failure | error | "Fix the highlighted fields and try again" |
| Server/network error | error | "Something went wrong. Try again." |
| Info | info | "Filters cleared" |

Rules: success auto-dismisses at 4 s, errors persist until dismissed · one toast per action (no stacks) · `role="status"` · the copy action on complaint IDs is the only "extra" affordance.

---

## 19. Loading States

| Context | Treatment |
|---|---|
| First page load | Skeleton matching final layout: stat strip = 3 grey blocks; table = 6 rows × real column widths; form = field blocks. Shimmer only (opacity pulse), 1.2 s |
| Button/action pending | Spinner replaces button label, width locked, `aria-busy` |
| Table filter/search | Table body fades to 50% + rows stay (no full-page loader for in-page updates) |
| Chart data | Panel shows skeleton chart area, then 200 ms fade-in of the real chart |
| Route transition | `loading.tsx` only for genuinely slow segments (detail pages), never for instant navigations |

Hard rule: **no spinner without a skeleton equivalent on any list/dashboard surface.**

---

## 20. Empty States

Every list has a designed empty state: 40 px Lucide icon in `--brand-100` circle, `h3` title, one sentence of guidance, one primary action. Centered, 64 px vertical padding.

| Context | Title | Action |
|---|---|---|
| No complaints yet | "No complaints yet" | "Submit your first complaint" |
| No results after filter | "No complaints match these filters" | "Clear filters" (ghost) |
| No notifications | "You're all caught up" | — |
| Admin: zero complaints in system | "No complaints in the system" | — |
| Feedback already given | "Thanks — your feedback is on record" | — (read-only summary) |

Empty states are invitations to act, not mood pieces. Never "Oops!".

---

## 21. Error States

| Level | Treatment |
|---|---|
| Field error | Red border + 12 px message below (§11). Announced via `aria-describedby` |
| Form-level error | `--danger-50` banner above the form: `CircleAlert` + one sentence ("Email or password is incorrect.") |
| Page error | `error.tsx`: centered, `h2` "This page couldn't load", one plain sentence, **Try again** button, error reference in `meta` |
| Not found / not visible | Same shape, copy "This complaint doesn't exist or isn't available to you." + Back action — deliberately identical for both cases so IDs can't be probed |
| Network/offline | Toast: "Connection lost — your changes weren't saved." |
| Permission denied (action) | Toast error + state reverts optimistically |

Copy rules: state what happened, then the next step. No apologies, no jargon ("Row Level Security" never appears in UI copy), no stack traces in production.

---

## 22. Responsive Breakpoints

| Token | Width | Layout |
|---|---|---|
| `sm` | ≥ 640 px | Large phones: single column, 16 px padding |
| `md` | ≥ 768 px | Tablets: 2-col forms, tables still card-mode until 768 |
| `lg` | ≥ 1024 px | **Sidebar appears** (240 px), content max 1120 px |
| `xl` | ≥ 1280 px | Content max 1200 px, dashboard 2/3 + 1/3 split |
| `2xl` | ≥ 1536 px | Extra gutters only — no new components |

Content max-width: 1200 px, left-aligned to the sidebar (never centered under it).

---

## 23. Mobile Navigation (< 1024 px)

- Sidebar becomes an off-canvas **drawer** (left, `--shadow-lg`) opened by a hamburger in a 56 px top bar; backdrop click/Escape closes; focus trapped.
- Bell and user menu remain in the top bar (user menu shows name + role).
- Tables → stacked cards (§15). Stat strip → vertical stack with horizontal rules.
- Detail page: tabs scroll horizontally; sticky bottom action bar for forms (56 px + safe-area inset).
- Filters: full-screen sheet with "Apply" / "Clear all".
- Minimum target size: 44 × 44 px.

---

## 24. Accessibility Guidelines

1. **Keyboard:** every flow completable with Tab/Enter/Escape alone; skip-to-content link; logical focus order; focus visible everywhere (`--focus` ring, never `outline: none` without a replacement).
2. **Screen readers:** semantic landmarks (`nav`, `main`, `header`), `aria-current="page"` on active nav, `aria-live="polite"` for toasts and result counts, labels on all inputs, `aria-describedby` for errors/help, dialogs with `role="dialog"` + `aria-modal` + focus trap.
3. **Color:** never the sole carrier of meaning — status/priority badges always include text; charts include labels/patterns.
4. **Contrast:** ≥ 4.5:1 text (§3.4).
5. **Motion:** all transitions ≤ 200 ms, disabled under `prefers-reduced-motion: reduce`.
6. **Forms:** errors summarized at top on submit for long forms; `aria-invalid` on failing fields.
7. **Tables:** `<th scope>`; sortable headers expose `aria-sort`.
8. **Testing:** one light pass per wave with keyboard only; the consolidated accessibility/contrast check runs once in Wave 4 (`Tasks.md`).

---

## 25. Component Design Guidelines

| Rule | Detail |
|---|---|
| One system | Every page composes from §26's component inventory. No page-local button/table/dialog variants |
| Client boundary | Server Components render structure; Client Components only for interactivity (forms, dialogs, charts, bell) |
| Composition over config | Prefer `variant` props on a shared component over new components; a new component requires reusing existing tokens only |
| Size cap | A component file > ~300 lines must be split |
| States | Every data component implements: loading · empty · error · populated (§19–21) |
| Icons | Lucide only, 16 px (inline) / 18 px (nav) / 24 px (empty states), stroke 1.75. Never emoji as icons |
| Tokens | Colors/type/spacing only via CSS variables from `globals.css` — no hard-coded hex in components (badges/charts may reference named status tokens) |
| Copy | Sentence case, active voice, consistent names: a complaint is a "complaint" everywhere (never "ticket/request/issue") |
| Dates | `date-fns`: `12 Jun 2026` in tables, `12 Jun 2026, 09:15` in detail, relative ("2 h ago") in notifications |

### Component inventory (build once, reuse everywhere)

`Button` · `Input` · `Textarea` · `Select` · `Checkbox` · `RadioGroup`/`SegmentedControl` · `Badge` (status/priority) · `Avatar` · `Card`/`Panel` · `StatStrip` · `DataTable` · `FilterChips` · `SearchInput` · `Tabs` · `Dialog` · `Drawer` · `DropdownMenu` · `Toast` · `Tooltip` · `Skeleton` · `EmptyState` · `ErrorState` · `PageHeader` · `Breadcrumbs` · `SidebarNav` · `BellPopover` · `StatusTimeline` · `FileUploader` · `RatingInput` · `Pagination`

---

## 26. Page Specifications

### 26.1 Public pages

**Landing (`/`)** — *Persuade mode.*
```
┌ header: [◧] CampusCare      Features · How it works · For admins   [Sign in] [Register] ─┐
├──────────────────────────────────────────────────────────────────────────────────────────┤
│  Every complaint,                                                                      │
│  accounted for.                          ┌ real product moment (not a screenshot) ──────┐│
│  Submit once. Track it to closure.        │ CC-2026-004281 · Hostel · High              ││
│  [Register as a student] [See how it works]│ ─●─ Submitted      12 Jun, 09:02           ││
│                                           │ ─●─ Under Review   12 Jun, 14:20  "…plumber"││
│                                           │ ─●─ In Progress    13 Jun, 10:00           ││
│                                           │ ─○─ Resolved       14 Jun, 16:45           ││
├── three proof points (icon + 1 line each, dividers — not cards) ────────────────────────┤
│  [Track by ID]      [Real updates]        [Private by design]                          │
├── "For administrators" band: dashboard preview (stat strip crop) + 3 bullet outcomes ──┤
├── footer on --canvas-dark: links, college note, © CampusCare ──────────────────────────┤
```
Hero headline `display` 56 px, left-aligned, max 14 words; the live timeline panel is the hero visual (the product's own motif). No gradient background, no illustration, no stats row of invented numbers.

**Login (`/login`)** — centered 400 px column on `--canvas`: mark, `h1` "Welcome back", email + password, **Sign in** primary (full width), "Forgot password?" link, divider "New here?", **Create an account** secondary. Role hint line in `meta`: "Admins use this same page." Error banner above fields. No role selector.

**Register (`/register`)** — same shell, 440 px: full name, email, password (+ strength rule list in `meta`), confirm password, **Create account**, link back to sign in. No roll number at signup — it is added in Settings. Terms line: "Complaints are visible only to you and college administrators."

### 26.2 Student pages

| Page | Layout & content (realistic sample data) |
|---|---|
| **Dashboard** (`/dashboard`) | `PageHeader` "Good morning, Anjali" + date. **Stat strip:** Open 2 · Awaiting your feedback 1 · Resolved 8. Below: asymmetric split — left 2/3 "Recent complaints" (5-row table), right 1/3 "Latest activity" timeline mini-feed. Primary action in header: **Submit complaint** |
| **Submit** (`/complaints/new`) | `PageHeader` + single 640 px form (§10). Breadcrumb `Complaints / New`. Success → toast + redirect to detail. Cancel → confirm if dirty |
| **My complaints** (`/complaints`) | Filter chips + search + full table (§15) with columns ID · Title · Category · Priority · Status · Filed. Row click → detail |
| **Complaint detail** (`/complaints/[id]`) | Header: `h1` title + mono ID chip (copy button) + status badge + priority badge + filed date. Tabs: **Overview** (description, attachments with signed-URL previews, admin responses as a threaded list with avatar + timestamp) · **Timeline** (vertical rail: 12 px dot, 1 px line, each step = status, actor ("Dr. R. Menon"), timestamp, note) · **Feedback** (rating input or read-only summary). Contextual footer actions: **Reopen** (from Resolved/Rejected) · **Leave feedback** (Resolved only) |
| **Notifications** (`/notifications`) | Two tabs: Unread / All. Rows: icon by type, title, body, relative time, unread = `--brand-50` bg. Header action: **Mark all as read** |
| **Settings** (`/settings`) | Two 560 px panels stacked: Profile (64 px photo + uploader, name, department, enrollment/roll number, email read-only, **Save profile**) · Security (current/new/confirm password → **Update password**). Success toast each |

### 26.3 Admin pages

| Page | Layout & content (realistic sample data) |
|---|---|
| **Dashboard** (`/admin`) | `PageHeader` "Administration" + date range selector (30 d default). **Stat strip (hero):** Open 27 · Resolved (30d) 118 · Avg. resolution 2.4 d · Reopen rate 6%. Below: 2/3 line chart "Complaint volume — last 30 days" + 1/3 donut "By status". Bottom row: **Needs attention** table (Submitted > 24 h, Critical, Reopened) with row actions |
| **All complaints** (`/admin/complaints`) | Full-width table (§15). Toolbar: search (ID/title/student), filters Status/Category/Priority/Student/Date. Row click → detail. Count in title: "All complaints · 128". CSV export lives on **Reports**, not here. |
| **Detail & response** (`/admin/complaints/[id]`) | 2-col: left 2/3 = complaint (title, meta grid, description, attachments, student card, timeline) · right 1/3 sticky rail = **Status control** (current → allowed next transitions as buttons, confirm dialog) + **Response composer** (textarea + **Send response**) + quick facts (days open, priority, category). After each action: toast + timeline updates + row revalidates |
| **Students** (`/admin/students`) | Table: Student (avatar+name+email), Roll no, Complaints (count, clickable), Open, Joined, Status. Row actions: **View profile** (drawer with their complaints), **Deactivate** (danger, confirm). Search + filter active/inactive |
| **Categories** (`/admin/categories`) | Editable list (not a table): name (inline edit), description, active switch, complaint count. **Add category** primary. Deactivate switch ≠ delete (copy: "Hidden from new complaints; history preserved") |
| **Reports & analytics** (`/admin/reports`) | Filter bar (mirrors complaints) → 4 charts in a 2×2 grid (§16) + **Export CSV** primary in `PageHeader`. Caption under each chart states the exact period |
| **Settings** (`/admin/settings`) | Profile panel + Security panel (same components as student settings) + a read-only "Your role: Admin" note (no self-service role UI) |

**Consistency guarantee:** student and admin detail pages share the same `ComplaintHeader`, `StatusTimeline`, `ResponseThread` and badge components — only density and available actions differ.

---

## 27. Realistic Sample Data (mockups, tests, seeds)

Use this vocabulary everywhere — never lorem, never "Item 1":

- **Students:** Anjali Verma (21BCS1042), Rahul Shetty (21BCS0987), Fatima Sheikh (22EC1023), Rohit Nair (21ME2088), Priya Menon (23CS1104)
- **Admin:** Dr. R. Menon (Admin Officer)
- **Titles:** "Hostel water supply broken for 3 days" · "Library Wi-Fi disconnects every evening" · "Mess menu not updated for next week" · "Bus route 4 arriving 25 minutes late" · "Lab 3 PC crashing during practicals" · "Exam timetable clash for elective"
- **IDs:** `CC-2026-004281`, `CC-2026-004276`, `CC-2026-004263`
- **Dates:** 12 Jun 2026 era; times 09:02–17:40
- **Numbers:** 128 total · 27 open · 118 resolved (30 d) · 2.4 d average · 6% reopen rate

---

## 28. Design → Implementation Mapping

| Design token | Code location (Wave 2) |
|---|---|
| Colors, type scale, spacing, radius, shadows | `app/globals.css` CSS variables (`:root` + `@theme` for Tailwind 4) |
| Fonts | `app/layout.tsx` via `next/font` (Geist Sans + Geist Mono) |
| Components (§25) | `components/ui/*` (shadcn base) + `components/*` (domain) |
| Status/priority badge mapping | `lib/constants.ts` (single source shared with charts) |
| Page shells | `app/(student)/…/layout.tsx`, `app/(admin)/…/layout.tsx` |

**Definition of done for any screen:** matches this document's layout and tokens · implements loading/empty/error states · keyboard-accessible · responsive at 360/768/1024/1280 · zero dead controls · copy follows §1 voice rules.
