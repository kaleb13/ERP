---
name: qmt-figma
description: Unified QMT Figma workflow, Haleta ERP UI/UX craft, Figma Plugin API guardrails, and SQL schema-to-Figma runbook for designing or editing Haleta ERP screens, templates, tables, forms, and components in Figma. Use via /qmt-figma or whenever creating, updating, or auditing Figma designs.
metadata:
  version: "1.34.0"
  last_updated: "2026-12-29"
---

# QMT Figma — Haleta ERP Design Skill (`/qmt-figma`)

> **Version:** `1.34.0` | **History:** [CHANGELOG.md](CHANGELOG.md) | **Living Skill:** Auto-updates its rules and version on new Figma patterns or approved UX changes.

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
11. **Table booleans**: every Yes/No column in a table uses the toggle (`Toggle`, labelled `Yes` / `No`), not a checkbox. Row selection stays a checkbox.
12. **Table + Card Views**: both frames keep the identical header and toolbar; only the body differs. `Columns` appears in the table frame only, and the view switch is the linked primary tab, icons only, at the far right of the title row; `Create` ends the toolbar.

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

**Evaluation Scheme, in full:** a field, column, filter or error that picks an evaluation scheme reads `Evaluation Scheme`, never a bare `Scheme`. The placeholder stays `Select Scheme`.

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

**Progress and Details:** a plan record that people report against has two parts once it is approved, switched by `BaseTabs` at the right of the hero card: `Progress` (opens first; every line grouped under its goal, with what is entered, late or waiting, and the button to enter the next result) and `[Record] Details` (the plan, approval rail and history, with its own tabs as `UnderlineTabs`). Before approval only the details show, without the switch.

**Measure Results:** the page, buttons and messages for what a measure achieved say `Measure Results`, `Create Result`, `Edit Result`, never Actual or Reading. Popups still commit with `Submit` (or `Save` when nobody signs). The schema table stays `ScorecardMeasureActual`.

**Target Status:** the coloured band of a result is labelled `Target Status`, never a bare `Band`, and always shows its colour and name together as a badge. In a form or summary card the badge sits beside the achievement percentage instead of in a field of its own.

**Results are one number:** a result form asks for the record, its dates and the number (plus evidence when the measure needs it). Target, achievement, signers and source are filled, never typed.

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

**Plans read by objective:** the Action Plans directory lists every activity as its own row, with its scorecard as a link. A scorecard's whole plan is the `Action Plan` tab of its detail page (`ScorecardActionPlan.vue`, opened with `?tab=plan`): each objective is a section with the things to do under it (steps indented), who does them, by when, progress and a `Report` button when a result is due. Objectives without activities stay visible with `Nothing planned yet` and `Create Activity`. Never list the parents in a child's own directory. Both places share one set of row actions (`useActivityActions.ts`). Saving returns to where the form was opened from.

## Codes, versions and sharing status

- Never ask for a row's code, order or parent code: the name, the row's place and tree rows give them.
- A prescribed or used record is read-only and offers `Create Version`; the older version ends the day before the new one starts.
- Sharing status reads `Accept for All`, `Accept for This`, `Pending`, `Reject`, as in the schema.

## Things that print show their look

A form or letter template is listed as cards with a small drawing of the sheet, opens on its own page with the sheet first (never a side drawer), and its create form is a full-screen bottom drawer (Figma `7528:132772`) with the inputs left, the live sheet right and `Split View` / `Editor` / `Preview` tabs. Split View is the first choice from tablet size (768px); only phones open in Editor. Print uses the shared print preview drawer.

## Records sent for sign-off

Edit mode shows `Save` and never sends; `Submit` is on Create, the record's page and its row menu. Lists never accept or reject, they open the page. Reports pick `Interval`, then offered `Dates`; typed dates only for `Own Dates`.

## A checkbox that asks for other records

`Details` is always a visible tab, even alone; ticking the box adds the second tab, named after the checkbox (`Integrated Reports`), and its description names it. With nothing to pick, the checkbox is disabled and says why. The records are lines of a dynamic table there, each with a `Note`.

## Disabled controls say why

Every disabled control has a tooltip with one short reason, unless the reason is already visible beside it or the whole record is locked under an alert. On Web use `BaseTooltip` with `text`.

## One-line table rows

**One-line rows:** every table row stays one line high. Columns keep their natural width, long text ends in an ellipsis, and the table is clipped and scrolls sideways when it needs more room.

**Save as Draft icon:** always the `Save` icon.

## Photo and logo upload

A person's photo or a record's logo always uses `PhotoUpload` (round preview, `No Media`, upload, Remove, size hint); never a custom avatar uploader or a dropzone.

**Status popup:** show only the next possible statuses, never an earlier one.

**In Review in the approval panel:** offered while a record is Submitted; Remark hides and the button reads `Save`.

**Disabled menu items** say why (`disabledReason` on Web, a tooltip in Figma). A final status badge is not clickable.

**Yes/No values on pages and in tables** always show the toggle labelled `Yes` / `No` (read-only `Yes` stays blue), never a checkbox or plain text. Checkboxes are for forms and row selection.

**People and entity dropdowns:** every employee dropdown lists photo, name and email (`employeeOption` in PMS). When a Type choice decides what the next input lists, that input is named after the type (`Employee`, `Unit`, `Position`), never a general word like `Party`. The entity type in the entity dropdown looks like the number badge on the primary tabs: a soft grey pill with grey text, never solid blue.

**Work boards:** a list of work people follow by status (Action Plans) offers a board as its card view: one bordered column per status, on the primary background (`#FAFAFA`) while its cards are plain white and on white in Colorful mode, titled in plain text (no badge, no status icon) with its count, and cards with name, objective, result and due date only (the scorecard is in the popup and the table; the popup, and a `Done` card, also says `38% of target met` under the result; a card still going does not, because a percentage there reads as its status; the real figure above 100% and nothing without a target). A card waiting for a result comes first in its column and has a clickable `Report Due` badge right after its name (the name is cut with `…` before the badge; the badge opens the result popup, so there is no border or extra button); a Done card whose results are all locked has a small grey `Lock` icon in its top right corner, with who locked them and when in its tooltip, and it stays: when dragged it gives way only a little and springs back, and the column it is held over gets a red outline and a tooltip with the reason; the column title does not repeat it, and only a folded column shows a small flag. A card other people, units or committees have a role on ends in a white strip with up to three photos, a `+N` circle and the text `Linked Roles` (no names) that opens the shared roles menu (`AvatarGroup` with `showRosterMenu` and `#label`); it never grows the card, and cards without other roles have no strip. The page shows only the logged-in employee's own work (what they own or do) and work they support or are accountable for (a short `Support` or `Accountable` badge above the name, never beside the owner; the owner's photo and name in their own ruled-off section at the bottom, no result entry, and a `You Are Supporting` or `You Are Accountable` note first in the popup saying who does the work and what the user's part is; missing evidence reads `Waiting for Evidence` with the owner's name and no button there, and `Evidence Needed` with `Attach Document` only for the person doing the work; `My Role` in the filter panel narrows it; the top section has three parts, with no side panel. **Top:** title, description and the view switch at the far right, as on every list (no list of due work, which the cards already flag, and no bell of its own: the bell in the top bar is the only one). **Middle, its own ruled-off section (`#below-title`):** the dates between two circular arrow buttons, as on the calendar page (`‹ Dec 28, 2026 → Jan 3, 2027 ›`) at the left, and `All`, `Day`, `Week` (open by default) and `Month` in the centre. **Bottom:** the normal toolbar with the search field, `Filter`, the table tools, the colour button and `Create`. An active filter shows only its number on `Filter`: no removable badges under the row. All four share one date, so changing the view keeps it; the arrows step by the chosen unit; away from now a `Today` button comes back; `All` has no arrows. Other days show only their own work. On a phone the tabs come first with the dates below them, and below 360px of page width `Create Activity` is a plus icon with its name as label. The dates narrow the board to what is due, late work included, and on a phone a day, week or month becomes one list grouped by day with the status on each card; work finished in those days stays visible, and creating something due later switches to `All`; so it has no people picker or owner filter; it is laid out as its own page, not as a table with cards: the normal top section of `AppDataTable` (`cards-on-page`): never a hand-made toolbar, so search, `Filter` and its panel, `Columns` and `Create` look the same as everywhere; then the columns directly on the page. No sort, metric cards or white box around the columns. **Switching views never moves the top:** card and table view share the same top section, in the same place and with controls of one height, and keep the search and filters; only the content below changes, with a short fade. `Sort`, `Columns` and full screen show in the table only, and extra filters go last. **Layouts may be unique, parts may not:** a page for doing work (board, calendar) gets the layout and tools its job needs, built from the shared colours, text, buttons, inputs and popups; record lists keep the standard table. The table view adds small filter buttons (`2 reports due`, `1 late`), hidden at zero. A manager sees someone's full plan on that scorecard's Action Plan tab. Final statuses that are rare (`Dropped`, `Carried Over`) get a column only when they hold something. The board is at most as tall as the space left on the screen (`useAvailableHeight`): cards scroll inside their column under a fixed title, and the page does not scroll. Each column is only as tall as its own cards, never stretched to the tallest one; an empty one is 160px, and a card can also be dropped in the space below a short column. While a card is held over a column that takes it, the column grows smoothly by an empty dashed place as tall as that card, opened where the card is held (top, between two cards or end), which also replaces `Nothing here`, and shrinks back when the card leaves. The card stays where it was put, also when moved within its own column; choosing a sort puts all cards back in that order. It folds with a button beside its count into a 44px strip as tall as it was open, with the name running down it; the whole strip opens it again, still takes a dropped card, and the choice is remembered. On phones one column shows at a time (86% wide, the next one showing at the edge), a swipe stops at each column, nothing folds, the top section is the table's own phone toolbar. With a finger, press and hold lifts a card (`useTouchDrag`) and the board scrolls along at its edges. A dragged card stays solid and swings against the movement (`useDragCard`), and its place shows a dashed outline. Cards are dragged to another column to change status, with the same rules as the status popup: cards move freely forwards and back, also out of Done (a column that cannot take the card dims), a status that needs a reason opens the popup for it, and rare columns appear while a card that can go there is dragged. The popup keeps `Change Status` for keyboard and touch. **A card opens in a popup, not a page:** clicking a card (or its table row) opens a large popup (`ActivityModal` on `BaseModal size="xl"`) over the board. The status badge sits beside the name in its header, and clicking it changes the status. The body is one vertical view, never two columns: figures, a collapsible `Details`, the targets table, steps, evidence, collapsible `Roles` and `Scoring`, then the log. All actions, including `Change Status`, live in the 3-dot menu in the popup's header, so cards have no menu. Marking work with a target `Done` (by drag, badge or menu) first asks for its result: `Save` or `Skip` finishes it, closing the popup leaves the status as it was. `Edit` opens the full form as a normal page on the activity's own list page; from another page (a scorecard) it opens in a bottom drawer that returns to the popup and asks before losing changes. The activity has no page of its own: every page that lists activities opens the same popup (`ActivityPopups`), and an old link opens it over the list. Names that lead elsewhere (its scorecard) are styled as links. **An activity's result is plain text, never a bar or stars:** `Result: 3 of 8` (`None yet, target 8` before the first report), because a bar reads as if it moved the status. In the popup, targets come first, one row each with target, result, achievement and a visible button (`Enter Result`, `Edit Result`, `Correct Result`); above three targets only the current one shows, with `Show All`; `Details` starts folded. A move that is blocked says why in a toast with a button to the place that fixes it (`Attach Evidence First` → `Attach Document`). A card dropped on a status that needs a reason opens a popup with the reason only (`Move to Delayed`, `chosen` in `openStatusModal`), never the list of statuses again. **Colorful cards:** badges keep their own colour on a tinted card, over a see-through layer of it (never white); one icon button as tall as `Filter`, right before `Create`, showing the current mode: an empty rectangle for plain, a palette with coloured dots for colorful (`toolbar-right` slot; off at first, remembered) gives cards the soft fill of their status badge, with `#404040` text; never free colours per card or person, and no gradients. The `Report Due` badge carries the same flag icon that a folded column shows, and both have a tooltip that says what is due. The `Support` and `Accountable` badges say on hover whose task it is and what the user does in it.

## Short form first

**Short form first, for work people add often** (reference `ActivityQuickCreate.vue`): `Create Activity` opens a popup with only what the person must decide: scorecard (chosen when there is one), objective, name, target, the owner only on a scorecard without a person, and dates (or `Continuous`) last. The system fills what it knows: the entity from the scorecard, unit, polarity and method from the measure (else number, higher is better, capped linear), the parent from `Create Step`, and one dated target from the total, so a result can be reported. Staff are never asked for scoring terms up front; the full form keeps them in a collapsed `Scoring` section, with rare links in `Links` and evidence in `Verification`. `Expand Full Form` carries everything typed. In a popup, an input alone in its row takes the full width; only short inputs (dates, numbers) share a row, and pickers with long names (scorecard, objective) never do. A board has one `Create` button, in the page's top section. The only other way in is one short dashed card with a plus (`Plan a New Activity`) after the last card of the first status, which is also that column's empty state; no other column has one, because new work always starts in the first status. Users who may not create see neither.

**Two-sided signing (Performance Agreements):** the status follows the signatures, so its badge is never clickable and no popup sets it. Only the person whose turn it is gets the decision rail; everyone else sees `Waiting for [name]`. Declining or voiding needs a reason, shown again on the form of the next offer. The two sides are never the same person. A signed record stays in force until its replacement is signed, not when the replacement is saved. Never show a file, a stamp or a "verified" mark that nobody uploaded or gave. The form starts from the record being agreed on and lists only those that can be signed now; that record fills the people, period and template. Compare versions by listing only what changed, before and now. Shared rules live in `performanceAgreementData.ts`.

**Inputs filled by one main choice:** when a form's other inputs come from one record (an agreement from its scorecard), show them all from the start, disabled, with a tooltip that says why (`Select the scorecard first.`). Disable only what that record fills or decides; optional picks and texts that do not depend on it stay open, and what the user already entered is kept when the record fills the rest. Picking the record fills and unlocks them; what the record alone decides stays disabled with its own reason. Never hide them until the pick. An input that applies only to some choices still appears right after its trigger. Optional long texts written by different people get a closed collapsible section each, open only when they already hold text.

**Passing scorecards down:** an approved scorecard warns, in one `Not Fully Passed Down` alert, about goals no scorecard below supports and divided targets whose units take less than 100%. It names them (three, then `and N more`) and never blocks. A parent measure picker offers only measures with the same unit and direction. An objective has one main `Parent Goal` in the table; further ones are added in the row's popup (`Other Parent Goals`), and the next one takes over when the main one is cleared.

**Tabs that follow work on a record:** work attached to the record is first (`Action Plan`), then its results (`Progress`), and the record's own details are last. The first tab opens by default; before approval the details open, because the record is still being checked. A tab for attached work shows only when there is some; the first item is created from the 3-dot menu, which then opens the tab. Hide the tab row when only one tab is left. Example: `ScorecardDetail.vue`.

**Notifications:** the bell tells a person only about work they have a part in (`Role Given`, `Scorecard Locked`, `Activity Done` for Informed, `Activity Started` for Consulted), never the one who made the change, and sends one message per event. The message names the record and the person's part in it, and a click opens that record. Each module has its own filter and icon colour in the bell. Example: `useNotifications.ts`.
