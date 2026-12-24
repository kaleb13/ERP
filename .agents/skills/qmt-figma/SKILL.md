---
name: qmt-figma
description: Unified QMT Figma workflow, Haleta ERP UI/UX craft, Figma Plugin API guardrails, and SQL schema-to-Figma runbook for designing or editing Haleta ERP screens, templates, tables, forms, and components in Figma. Use via /qmt-figma or whenever creating, updating, or auditing Figma designs.
metadata:
  version: "1.4.0"
  last_updated: "2026-12-24"
---

# QMT Figma — Haleta ERP Design Skill (`/qmt-figma`)

> **Version:** `1.4.0` | **History:** [CHANGELOG.md](CHANGELOG.md) | **Living Skill:** Auto-updates its rules and version on new Figma patterns or approved UX changes.

Build and refine every Haleta ERP Figma screen using **real linked QMT components**, the **Haleta UX Craft Laws**, and **1:1 SQL Schema Fidelity**. Load the two references inside this skill when touching schemas, tables, forms, or template cloning:
- [Schema Representation in Figma](references/schema-to-figma.md) — SQL-to-Figma architecture, Tier 1/2/3 creation flows, `FormCheckboxCard` real-bool law, `State` vs `Status`, lookup `Badge` colors, and zero phantom/backend fields.
- [Canonical Templates & Column-First Tables](references/templates-and-tables.md) — Exact copyable node IDs in `10178:21881`, QMT Team Library (`EVkNwnkJXcHROkdv2QqXoU`) components, Column-First table assembly, `1px` Dynamic Table vertical dividers, `Alert - 2`, `Toast`, `Tab base`, and Modals.

Also load `figma-use` (and `figma-generate-design` / `figma-generate-library` before mutating) on `use_figma` calls, and check [figma-component-first](../../instructions/figma-component-first.instructions.md) and [haleta-ui-ux-craft](../../instructions/haleta-ui-ux-craft.instructions.md) for component-first rules and newly approved design refinements.

---

## 1. Mandatory Figma Execution & API Guardrails

1. **Duplicate Canonical Templates — Never Build Screens From Scratch**:
   - Call `create_session` once with the target `fileKey`, then discover and copy from **Haleta ERP — Procurement Module (`05qJWp6THRmHsOuLX8oc5U`) → `Resources - To Copy AnD Edit` (`10178:21881`)**.
   - **Never** call `get_design_context` on root `10178:21881`; call `get_metadata` on `10178:21881` first, then `get_design_context` on the specific child template frame ID only.
2. **Real Linked Instances Only (Zero `_` Internal Components)**:
   - Never detach instances or substitute missing components with raw rectangles/shapes. If a needed component cannot be imported, **stop and ask the user**.
   - **Strictly forbid internal `_` sub-components** (`_Input field base`, `_Button base`, `_Checkbox base`). Always use the public outer component **`Input field`** (replacing `_Input field base` if found in a template).
3. **Critical `use_figma` Plugin API Rules**:
   - **Zero Background on Text & Text-Wrapper Frames (`fills = []`)**: `figma.createFrame()` and `figma.createAutoLayout()` initialize with `#FFFFFF` fill by default. **Immediately set `fills = []`** on every text-wrapper frame, label/value stack, inline text group, and breadcrumb container (`AppBreadcrumb` sits bare on `#FAFAFA`).
   - **Fonts & `"Semi Bold"` Gotcha**: Load every font used (`await figma.loadFontAsync(seg.fontName)` from `getStyledTextSegments(['fontName'])` before text edits). For **`Inter`**, Figma uses **`"Semi Bold"`** (with space — **NEVER `"SemiBold"`**) and `"Extra Bold"`. Code blocks/chips use **`JetBrains Mono`** (`Code/sm`, `Code/md`).
   - **Pages & Sizing**: Use `await figma.setCurrentPageAsync(page)` at most once per call; set `resize()` before `layoutSizingHorizontal/Vertical = 'HUG' | 'FILL'`; return all created/mutated node IDs (`return { createdNodeIds, mutatedNodeIds }`).

---

## 2. QMT Tokens, Spacing & 1440px Desktop Screen Shell

- **Colors**: `#0B529C` Brand Blue, **`#404040` Secondary (Darkest Text & Icon color system-wide)**, `#737373` Tertiary (helper metadata, inactive breadcrumbs), `#FAFAFA` Canvas (`color/background/primary`), `#FFFFFF` Card Surface, `#E5E5E5` Subtle Border (`color/border/subtle`), `#009966` Success, `#E7000B` Error, `#E17100` Warning, `#0069A8` Info.
- **Root Screen (`1440px` wide × `min-height: 900px`, Canvas `#FAFAFA`)**:
  - **Sidebar**: `284px` expanded (`68px` collapsed), **`height <= 800px` FIXED pinned at `y = 0`** (never stretch past `800px` even on tall pages).
  - **Top Header**: `1156px × 86px`, `#FFFFFF`, bottom border `1px #E5E5E5`, center pill `562px × 40px` (`Search Everything...` + `⌘K`).
  - **Main Content**: `24px` outer padding, `gap: 24px` vertical stack between top breadcrumb bar, metrics, and cards.
- **Figma Spacing Law (`24px`, `20px`, `16px`)**:
  - `24px`: Card outer padding, table header bar horizontal padding (`20px 24px`), left dossier-to-rail gap (`gap: 24px`).
  - `20px`: Vertical gap between major cards (`gap: 20px`), KPI `<MetricCard>` internal padding (`20px`) & 4-card grid gap (`gap: 20px`), 2-column/3-column card gaps.
  - `16px`: Border radius on major cards & modals (`12px` on inner cards/accordions/alerts/tables), horizontal table cell padding (`0 16px`), 2-column checkbox horizontal gap (`20px` vertical / `16px` horizontal).

---

## 3. Core Haleta UX Craft Laws (Figma Screens)

1. **Transparent Breadcrumb, Badge Sealing & Primary CTA Placement**:
   - Breadcrumb sits bare on `#FAFAFA` (`fills = []`), no Back button (`← Back`), parent items clickable styling (`#737373` vs `#404040` active), directory root shows exact page name only.
   - Seal **1 Status badge** (or `State` fallback) beside the breadcrumb (`#badge`); never duplicate status inside detail hero cards.
   - **Tabbed Hubs**: Primary action (`Create ...`) sits inside the active tab's section header; **non-tabbed** operational workspaces place top-right primary CTA beside the breadcrumb. Approval-gated & inspection dossiers have zero floating `Edit`/`Delete` header buttons.
2. **Over-Badging & Component Discipline**:
   - At most **1 contextual badge per card/row** (`<= 1` status badge); **never place a `Badge` beside an action button**.
   - `Alert - 2` (`10777:60848`): Always use linked instance instead of raw banners; when `Show title badge` is enabled, **match the inner `Badge` `Color` to the alert `Status`** (`Warning` → `Warning`, `Error` → `Error`, `Success` → `Success`, `Info` → `Blue`/`Primary` — never default `Gray`). Never float alerts bare on `#FAFAFA`.
   - **`Tab base`**: Enable native `Show badge#5602:643 = true` (active brand tab → nested `Badge` `Type=Solid, Color=Primary`; inactive tab → `Type=Pill color, Color=Gray`; attention/unanswered tabs with `count > 0` → `Color=Warning` solid when active). Omit `count` badges on passive directory tabs.
3. **Max-Cap Cards vs. Column-First Tables**: Cards (`transparent`, hover `#FAFAFA`) for 1–6 bounded items; Column-First linked QMT Tables (`Table header gray`) for unbounded lists (20–100+ items).
4. **Above-the-Metrics Rule & Three Detail Archetypes**:
   - KPI `MetricCard`s sit bare on `#FAFAFA` **only** when nothing sits above/beside them except the breadcrumb; otherwise contain `.metrics-grid` inside the white top card above tabs.
   - **Archetype 1**: Dossier (`minmax(0, 1fr)`) + Right `ApprovalWorkflowRail` (`360px` / `68px` Focus icon = `sidebar open` / `PanelLeft`, `.step-card` `#FAFAFA` backgrounds, `44px` circles, `2px` gradient connectors).
   - **Archetype 2**: Hero (`size="profile-md"` `96px` on Profile Hubs; `48px` compact on transactional approvals) → Master Workspace Card (4 KPIs + `[Edit Record]` link + flush Underline Tabs) → 2×2 sections.
   - **Archetype 3**: Submitter justification + approver-editable grid + trail.
   - Copy `Activity Section - To Copy` (`10679:31692`, `#404040` current dot, `#737373` older dots, inline action button on hover) and Comparison frames `10716:32900` / `10703:39712`.
5. **Collapsibles, Flush Tables & Clean Create Form Cards**:
   - Collapsed by default, **inline chevron left of title** (`gap: 4px`, never right-aligned chevron), title-only (no subtitle), badges/counts on right, `0` left/right/bottom padding around tables inside cards/collapsibles.
   - **Zero Section Titles & Descriptions on Create Form Cards**: Normal Create/Edit form cards NEVER have section titles or descriptions. Only collapsible sections carry a title (title-only, no description), and Dynamic Table sections may occasionally include a title and brief description. In the rare case a divider label inside a normal create card is strictly unavoidable, use at most a small-font tertiary title only (`12px`–`13px`, `#737373`, zero description).
6. **Surface Escalation**: Small info (`1–5` fields / concise lookup) → **Centered Modal**; rich inspection → **Right Slide-Over Drawer** (`100vh`, `16px` left radius, badge beside title); parent-page child Create → **Bottom Drawer** (`100%` width, `16px` top radius, centered `720px` stack, `Open Full Form` left of `×`); complex 1:N → **Full Page**.
7. **Strictly English Copy**: Zero Amharic text; `MMM D, YYYY` display dates; `Select [Core Noun]` dropdown placeholders; `DD/MM/YYYY` empty date inputs (`From` = today); empty Rich Text body keeping `0 / 5,000 Characters`.

---

8. **Button Labels** (full text: [ui-copy](../../instructions/ui-copy.instructions.md) §7):
   - Commit buttons read only `Save` (stores), `Submit` (sends forward or changes stage) or `Request` (asks for something refusable).
   - New records read `Create [Noun]`, never `New` / `Record` / `Register` / `Log`; `Add` only for existing things or child lines.
   - Noun over 17 characters → the button drops the leading qualifier (`Create Recommendation`); frame, modal and breadcrumb titles keep the full name.
9. **Dynamic Table Initial State**: Figma frames show at least one filled row; the Web build of the same screen opens empty, with no prefilled data. A tab with `0` items shows no count badge (`Show badge = false`). A minimum-requirement tab is the exception: while unmet it shows progress in a `warning` badge, from `0 of 3`; once met it returns to the normal count. Empty-table frames show no total/weight error or alert. Their text is the short tertiary `No rows yet`.
10. **Checkbox & Radio Size**: use `Size=md` in forms, modals and cards (title `16/24`, description `14/20`) and `Size=sm` only in table cells and row selection.
11. **Table + Card Views**: both frames keep the identical header and toolbar; only the body differs. `Columns` appears in the table frame only, and the view switch is the linked primary tab, icons only, at the far right of the title row; `Create` ends the toolbar.

---

## 4. Final Figma Verification Checklist

Before finishing any `/qmt-figma` task:
1. Verify every shared control (`Button`, `Input field`, `Badge`, `Alert - 2`, `Table header gray`, `Table cell/*`, `Checkbox`, `Toggle`) is a **linked `INSTANCE`** (no detached shapes, no `_` internal components).
2. Confirm `fills = []` on all text wrappers & breadcrumb bars, Sidebar `height <= 800px`, Column-First vertical tables, and `1px` `strokeLeftWeight` dividers (`color/border/subtle`) on Dynamic Tables.
3. Call `get_screenshot` on the completed target frame(s) and visually inspect alignment, text wrapping/clipping, contrast, and spacing before reporting back with clickable Figma URLs.

## Alert placement

On main list pages, place a table alert as its own frame above the standard table. Alerts inside create and detail pages stay within their section cards.

## Save as Draft

**Save as Draft:** a create or detail page shows the 3-dot `Save as Draft` item only when that record's status list in the module schema includes `draft`. No `draft` status, no item (and no 3-dot menu if it would be empty).

## Metric card icon colours

**Four metric cards, four icon colours:** a row of four `MetricCard`s with icons shows brand blue, green, amber and purple, left to right. `MetricCard` does this itself; never pass `iconTone` to force two alike in such a row.

## Empty by default

**Create forms, popups, drawers and action dialogs open empty**: never invent text, notes, locations, amounts, people or a first-in-list pick, and never pre-sign attendance. Only today's date, the locked entity, currency, genuine system defaults and values from a record the user opened or picked may be filled.
