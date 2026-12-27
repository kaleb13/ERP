---
name: qmt-figma
description: Unified QMT Figma workflow, Haleta ERP UI/UX craft, Figma Plugin API guardrails, and SQL schema-to-Figma runbook for designing or editing Haleta ERP screens, templates, tables, forms, and components in Figma. Use via /qmt-figma or whenever creating, updating, or auditing Figma designs.
metadata:
  version: "1.16.1"
  last_updated: "2026-12-26"
---

# QMT Figma — Haleta ERP Design Skill (`/qmt-figma`)

> **Version:** `1.16.1` | **History:** [CHANGELOG.md](CHANGELOG.md) | **Living Skill:** Auto-updates its rules and version on new Figma patterns or approved UX changes.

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

## Parent/child lines

**Parent/child lines:** one dynamic table with indented child rows (1, 1.1), expand/collapse, and under the parent's name a `N sub` expand link, and the children total (`Children 60 / 100%`, amber with an info icon when wrong) under the parent's weight; add-child sits beside the row's expand icon (no chips or filled buttons); no second table per parent and no per-row delete (checkbox + floating bar).

## Name, not Title

**Name, not Title:** a record's own name is labelled `Name` (`Clause Name`), in fields, columns, sort options and errors. `Title` stays only for a person's job title (`Job Title`, signatory title). The bare noun is not enough: the column or input holding the name reads `Measure Name`, never `Measure`; the bare noun is for picking or linking another record (`Measure` on a target).

## Clear parent labels

**Clear parent labels:** the label names what the link points to (`Parent Scorecard`, `Parent Period`), never a bare `Parent`; the placeholder stays two words (`Select Scorecard`).

## Used-up pickers

When a no-duplicates picker has every option taken, show `+ Add Row` disabled with a short reason beside it (`All perspectives are already added.`).

## Dependent inputs

**Dependent inputs sit beside their trigger:** an input that appears because of another field's value renders right after that field, never further down the form. One to three inputs stay inline in the grid. One choice that reveals four or more inputs, or a table, gets its own block directly under the trigger's row, never at the bottom of the form. When a choice opens or fills something the user cannot see beside the input (another section, tab or popup), the triggering input shows a `hint` naming it, only while it applies: `Set its levels in the Standards section, below the Measures table.` It keeps the normal grey hint colour, never blue, with a small info icon (`hint-tone="info"` on `FormSelect`). Inputs that appear right beside the trigger need no hint. Example: `Currency` right after `Unit`, `Range Minimum`/`Range Maximum` right after `Polarity`, `Rating Scale` and `Tolerance` right after `Method`. An input with two triggers sits between them. Applies to pages, popups, drawers and `#expand-modal`.

## Problem checklist

**Problem checklist:** when Save or Submit fails on a full-page Create/Edit form, show every problem at once in `ProblemChecklist` (floating bottom-right, above the help button), never one toast at a time. Each item names the record and the problem (`Returned Plans: enter a score cap.`) and leads to its input: it switches tab, opens the section or row popup, scrolls, focuses and briefly outlines the field. `useProblemChecklist(collect)` reviews the form again as the user edits; a fixed item is struck through with a check at its end, and once all are fixed the card says so and offers the same action again (`Submit`, `Save as Draft`). The card can be collapsed or closed. Field-level errors still show on the inputs. Reference: `ScorecardCreate.vue`.

## Long row popups

A row popup with more than about twelve inputs keeps the everyday ones on top and folds the rest under a collapsed `Advanced` section (`BaseCollapsible surface="subtle" radius="md"`). A required input never sits inside it: one that becomes required by another field's value renders beside that field.

## Required inputs in line tables

An input that every row must fill is a **column** of its `DynamicSubTable`, even when the table then scrolls sideways. The row popup repeats the columns and adds the optional inputs. An input that only another choice makes required (a rating scale for the Qualitative method) is a column too: it appears right after that choice as soon as any row needs it, and is disabled on the rows that don't. Never write `Expand the row to…` for a required value.

A child table that exists only because of a choice in another table gets **its own tab**, shown while the choice applies, instead of a section at the bottom of the page; the choice's hint names the tab. Reference: Standards in `ScorecardCreate.vue`.

## Ask only what the system cannot know

When the schema has more fields than a user should fill, simplify the form and leave the schema alone:

- **Pick, don't describe:** a line that can come from a catalog starts with one picker. The record fills its own settings. Required ones stay visible as columns, filled and read-only.
- **Add from the search:** where the schema allows a one-off record, typing a name with no exact match offers `Add "name"` at the bottom of the dropdown (`onCreate` on a `DynamicSubTable` select column, `create-label` + `@create` on `FormSelect`). The new row's required columns are then open to fill, and it is stored when the form is saved. It also joins the shared list on its own page, so the popup asks for any value only that list requires, and nothing is guessed.
- **Calculated dates are one pick:** once an interval and a period are known, list the date ranges in one `Dates` select instead of two date inputs.
- **One input for overlapping fields:** show one choice and map it on save (`Linear` plus an optional score cap saves as capped).
- **Keep old values:** a hidden field shows again on a row that already holds a value, so nothing is lost silently.

Reference: Measures and Targets in `ScorecardCreate.vue`.

## Alerts and detail trees

- An alert button that opens a page, popup or drawer ends with the `ExternalLink` icon; `Create` keeps `Plus`.
- A problem a few inputs can settle is fixed in a popup on the same page, with the full form one click away.
- Title badges match the alert: warning on warning, error on error, success on success, `blue` on info; one shade darker than the banner, never white.
- A detail page keeps the create form's tabs, names, order and main columns; links to other records sit on their row and in its side panel, never in their own tab.
- Parent and child records on a detail page: one tree table, indented children, parents open and close, no branch lines.
- A main list whose records have parents in the same list is a tree table too: children indented under a parent that opens and closes, no `Parent` column; a found child keeps its parent above it.
- Read-only progress uses the shared `ProgressBar`, and its label says what it measures (`Time Passed`), never a bare `Progress`.
- Every link a detail page shows has a place to enter it on the create form, beside the record it belongs to.
- Fixed rows that repeat for each parent, such as a Banded measure's levels, get one collapsible section per parent: rows already listed (`fixed-rows`), no repeated parent column, the first section open, and a filled count or error badge in the header.
- A record's rows that need someone's approval after it is created, such as shares of a scorecard measure, get their own section on the tab they belong to, never only a side panel: a one-line purpose with an example, a `primary` button that opens a popup, a badge with how many wait, and visible `Approve` / `Reject` buttons on each proposed row (the one exception to the 3-dot menu). Rejecting asks for a reason; a changed row must be approved again. They can also be entered on the create form as an optional, closed section beside Targets; approving stays on the detail page.
- A directory table's row menu also offers the record's usual next actions (`Add Objective`, `Add Measure`, `Share Measure`, `Add Member`), each opening the right tab with the new row or popup ready. Show an action only when the record's status allows it. `Share Measure` follows the same split everywhere (menu, button, row `Edit`): a draft or returned scorecard opens its edit page on the Measures tab with Shared With expanded and a row ready; one already in effect opens its own page.
- One dropdown lists one kind of record. When a value can be a unit, a position or an employee, the first input picks the type and the next lists only that type (`Select Employee`), disabled until the type is chosen; changing the type clears the name. Never mix kinds in one grouped list.

## Scorecard weights, currency and checks

**Weights follow the framework:** read `scorecardWeights.ts`, never a fixed 100%. Share of Parent: children total 100% in their parent and measures total 100% in their objective. Share of Total: they add up to their parent's points. Weights off: no weight inputs, show `Equal`.

**A shared record's stricter rule stays on:** when a picked measure requires evidence, the checkbox is ticked and locked, with a description saying why. A scorecard may add proof, never drop it.

**Amounts use the record's own currency:** never write a fixed `ETB` beside a measure's value; use `formatCurrencyAmount`.

**A decision records its real result:** when an approval also stores a check (Plan Adequacy), the approver picks the result in the rail's `#resolution-extra` slot, right after Resolution; results that need a reason show a required note. Never save a result nobody chose.

**Mandatory means everyone at the level:** a mandatory objective reaches every scorecard at its level in the period once its plan is approved (`scorecardLevelRules.ts`). New forms open with it: name locked, tick locked, not deletable, weight empty and required on Submit. Plans already submitted are named in a warning, never changed.

**Minimum blocks, maximum guides:** a configured minimum shows as progress in the tab badge (`1 of 3`) and blocks Submit; a maximum only shows a warning. The level's own limit wins over the framework's.

## Figma metric card component

**Figma metric cards:** use the library `Metric card` (linked instance, `Size=Small`, trailing icon tile), never the old `ERP Metric Card`. Four cards use icon tones `Brand`, `Info`, `Orange`, `Purple`, left to right (the component has no green or amber). Show only the parts the web card has (label, value, supporting text, icon); library key `e0b60846cdd37ffccaa24407136019aac93167f8`.

## Figma frame sidebar

**Figma frame sidebar:** show only the frame's own page: module header, its section title and that one item, selected, with the web's icon for it (plus the footer).

## Checkbox, number and lead cells

**Checkbox, number and lead cells:** their geometry lives once in `frontend/src/style.css` (the "Table checkbox, number and lead-name cells" block), not in each page. A lead cell (checkbox, then name and code) starts at the same left edge in its header and body.

**Editing a plan never touches results:** rows already reported or locked are shown disabled on the edit form, cannot be deleted, and are left out of the save. Results change only on the record's own page.

**One place for the owner:** when a roles table exists, the owner comes from its first Responsible row and shows as a read-only field; never ask for it twice.

**Done needs its proof:** a record that requires evidence has an Evidence tab with `FormFileUpload`, and every path to Done (page, list, popup) uses the same check.

**Copying to another plan (Carry Over, Pass Down):** a popup asks for the scorecard, objective and target, fills in what can be worked out, and creates the linked record; it never only changes a status.

**One record, one form:** a line with its own roles, targets or evidence (an action plan activity) is created and edited on its own tabbed form (`ActionPlanCreate.vue`), never in a second page that edits all lines in one table. The parent record's page and row menu open that form with only the parent filled. Dates and other values are not filled silently: show the parent's period as a hint.
