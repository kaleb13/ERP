# Haleta ERP — Agent Guidelines

> **Size discipline:** Keep this file under **20 KB** so it never truncates in agent context.
> Every detailed rule, edge case, and Figma node ID from the original 111 KB guideline is archived verbatim at [haleta-complete-rules.md](.agents/instructions/haleta-complete-rules.md) — consult it and the topic docs below before complex work.

## Project map

- Frontend app: `frontend/src/` (`225` views, `71` components)
- Canonical component catalog & barrel: [COMPONENT_CATALOG.md](frontend/src/components/common/COMPONENT_CATALOG.md) · [`frontend/src/components/common/index.ts`](frontend/src/components/common/index.ts)
- Styles & design tokens: `frontend/src/style.css` (light + `[data-theme="dark"]`)
- Unified workflow skills:
  - Web: [.agents/skills/qmt-web/SKILL.md](.agents/skills/qmt-web/SKILL.md) (`/qmt-web`)
  - Figma: [.agents/skills/qmt-figma/SKILL.md](.agents/skills/qmt-figma/SKILL.md) (`/qmt-figma`)
- Detailed rulebook & topic docs (`.agents/instructions/`):
  - Full verbatim archive: [haleta-complete-rules.md](.agents/instructions/haleta-complete-rules.md)
  - UX craft & visual taste: [haleta-ui-ux-craft.instructions.md](.agents/instructions/haleta-ui-ux-craft.instructions.md)
  - Components: [frontend-components.instructions.md](.agents/instructions/frontend-components.instructions.md) · [figma-component-first.instructions.md](.agents/instructions/figma-component-first.instructions.md)
  - Tables & sub-tables: [table-architecture.instructions.md](.agents/instructions/table-architecture.instructions.md) · [dynamic-relations.instructions.md](.agents/instructions/dynamic-relations.instructions.md)
  - Forms & detail pages: [creation-ux.instructions.md](.agents/instructions/creation-ux.instructions.md) · [detail-pages.instructions.md](.agents/instructions/detail-pages.instructions.md)
  - Status, schema & copy: [status-metrics.instructions.md](.agents/instructions/status-metrics.instructions.md) · [schema-alignment.instructions.md](.agents/instructions/schema-alignment.instructions.md) · [ui-copy.instructions.md](.agents/instructions/ui-copy.instructions.md)
  - Pull / merge & skill-conflict protocol: [merge-and-sync.instructions.md](.agents/instructions/merge-and-sync.instructions.md)
- Authoritative module schemas (inspect before creating fields or screens):
  - HR: `HR Module Schema/HR_Schema_final-v4.sql` (`HR Schema Designer 1.sql`, `hr_attendance-v5- New Update.sql`)
  - PMS: `PMS/hr_pms-v9.sql` (`Designer 2 - hr_pms-v9.sql`)
  - Procurement: `Procurment Module Schema/procurement-v4.sql` (`Designer 1 - Procurement-v4.sql`)
  - Inventory: `Inventory Module Schema/Inventory and its related schema New.md`
  - Common: `Common Module Schema/Comon Module Schema Schema.sql`

## Non-negotiable hard rules

### Colors, tokens & typography
- **Strict QMT palette:** Brand `#0B529C`, Secondary `#404040`, Tertiary `#737373`, Canvas `#FAFAFA`, Subtle border `#E5E5E5`, Success `#009966`, Error `#E7000B`, Warning `#E17100`. Never use generic slate/blue (`#0f172a`, `#334155`, `#475569`, `#2563eb`).
- **Secondary (`#404040`) is the darkest text/icon color** in light mode (`icon-secondary`). Do NOT use `#262626` for text or icons (`#262626` is strictly reserved for dark-mode surfaces/borders).
- **Zero bare hex inside new components/views:** wrap colors in `--alias-color-*` / `--qmt-*` variables so `[data-theme="dark"]` works cleanly.
- **Font:** `var(--qmt-font-family-sans)` (`Inter`) + `tabular-nums` for numbers/codes/dates, `letter-spacing: 0`, weights `400 | 500 | 600 | 700`. Never put `.font-mono` on ERP document codes or tables.
- **Explicit scale map (do NOT mix them):**
  - Global ERP tokens (`style.css`): `xs = 11px`, `sm = 13px`, `md = 14px`, `lg = 16px`, `xl = 18px`.
  - Sidebar (`AppSidebar.vue`): `13px` min (`--qmt-font-size-sm`) → `14px` max (`--qmt-font-size-md`).
  - Input family (`5274:6434`, input-scoped tokens): default **`size="md"`** (`44px` height, `14px` px); `sm = 40px`, `lg = 48px`; `20px` leading/chevron icons; `14/20 600` label, `16/24 400` value (`#404040`), `12/18 400` hint.
- **Zero background behind text wrappers:** text nodes and inner label/value wrappers stay transparent (`fills = []` in Figma; `background: transparent` on Web). Only cards, pills, badges, and buttons carry background fills.

### Reuse before building (check [COMPONENT_CATALOG.md](frontend/src/components/common/COMPONENT_CATALOG.md))
- **NEVER** render raw `<select>`, `<input type="checkbox">`, `<textarea>`, `<span class="status-pill">`, `<span class="status-dot">`, or inline `.toast-bar`.
- Always reuse: `FormInput`, `FormSelect`, `FormEntitySelect` (Slot 1 for entity pickers, built on `FormTreeSelect` `5431:2`), `FormCombobox`, `FormCheckbox` (forms and row selection only), `FormToggle` (every boolean shown on a page or in a table, labelled `Yes`/`No`; also instant UI prefs), `FormFileUpload` (documents), `PhotoUpload` (every person photo or record logo), `CalendarPopover` (`3559:10554`, wired into `FormInput type="date"`), `SliderBar` (`5561:179`), `FormSlider` (`5562:1306`, never raw `<input type="range">`), `FormRichText` (header-level narratives on full-page Create/Edit; `FormTextarea` is for modals/chat only), `BaseButton` (`AppButton` is a legacy alias), `AppDataTable` (directories), `DynamicSubTable` (1:N child lines), `BaseBadge` (**always `:color="..."`, NEVER `:variant="..."`**), `BadgeGroup`, `BaseAlert`, `BaseCollapsible` (`chevronPosition="inline"`, title-only, `:default-open="false"` on Web, `flush` for tables), `BaseTooltip` (`3345:33314`), `MoneyValue` (`ETB 12,500.00`), `useToast()`.
- **Checkbox vs. Checkbox Card (hard rule):** Standalone boolean checkboxes with **no** dependent child fields MUST render bare `<FormCheckbox>` (zero border, zero background). Use `<FormCheckboxCard>` **ONLY** when toggling dependent child inputs inside its slot — never self-closing, never bespoke `.checkbox-panel-box` — and ALWAYS set `align-items: start` on multi-column `.checkbox-*-grid` rows so expanding one card never stretches siblings.
- **Checkbox & radio size (Figma `3345:25771`)**: forms, modals and cards use **`md`** (the default): 20px box, title `16/24` Medium `#404040`, description `14/20` Regular `#737373`, 2px top offset. Table cells and row selection use **`size="sm"`**: 16px box, title `14/20`, description `12/18`.
- **No `gray` badge on active lookups:** `color="gray"` is strictly for inactive/dormant states. Use `indigo`, `blue`, `purple`, etc. for active categories.
- **DynamicSubTable borders:** every column and row divider is visible at rest, not only on focus.
- **DynamicSubTable:** bottom primary button MUST always say **`+ Add Row`** (never entity-specific labels). Web: tables open **empty** on Create (never `:default-initial-row="true"`, no blank or sample row in `v-model`, also after `Clear Form`); the built-in short tertiary `No rows yet` text shows. Figma: keep **at least one filled row** so the design shows its columns and controls. **Create forms, popups, drawers and action dialogs open empty**: never invent text, notes, locations, amounts, people or a first-in-list pick, and never pre-sign attendance. Only today's date, the locked entity, currency, genuine system defaults and values from a record the user opened or picked may be filled. Tabs show a count badge only from `1` upwards. A minimum-requirement tab is the exception: while unmet it shows progress in a `warning` badge, from `0 of 3`; once met it returns to the normal count. Total/weight errors (`must equal 100%`), allocation bars and table alerts stay **hidden while the table is empty**; they appear once rows exist, and Save-time validation still applies. Always use exact input types (`type: 'text'` for text, `type: 'number'` for numbers with visible QMT `ChevronUp`/`ChevronDown` `.cell-number-spinner` steppers matching `FormInput` `5274:6434`), never expose backend row-sequence `order` columns manually, and fire inline `"… is required"` errors **only** when a required column was jumped/skipped or on Save. In Figma, apply `1px` left-side vertical divider strokes (`#E5E5E5`) between columns.
- **Dependent inputs sit beside their trigger:** an input that appears because of another field's value renders right after that field, never further down the form. One choice that reveals four or more inputs, or a table, gets its own block directly under the trigger's row. When a choice opens or fills something elsewhere (another section, tab or popup), the input's `hint` names it while it applies, in the normal grey hint colour with the info icon (`hint-tone="info"`), never blue.
- **Problem checklist:** when Save or Submit fails, every full-page create form must list every problem in `ProblemChecklist` (bottom-right, above the help button), never one toast at a time. Each item leads to its input and is struck through with a check once fixed; when all are fixed the card offers the action again (`useProblemChecklist`).
- **Required means visible:** a required line-table input is always a column, never only in the row popup. One that another choice makes required gets a column right after that choice, shown once any row needs it and disabled on rows that don't. The popup adds optional inputs only.
- **Ask only what the system cannot know:** pick a catalog record and let it fill its own settings (required ones stay visible as filled, read-only columns; if the schema allows a one-off, the picker's search offers `Add "…"` through `onCreate` / `create-label`); offer calculated dates as one pick; show overlapping schema fields as one input and map it on save. Older rows keep and show the values they already have.
- **One kind per dropdown:** never mix units, positions and employees in one list; pick the type first, then the name from that type only.
- **Used-up pickers:** once every option of a no-duplicates picker is taken, `+ Add Row` is disabled with a short reason beside it; `DynamicSubTable` does this for `unique` columns.
- **Parent/child lines:** one `DynamicSubTable` in tree mode (`is-child-row` + `child-row-factory`), never a second table or card per parent (except fixed rows such as rating levels: one collapsible section per parent with `fixed-rows`), and no per-row delete buttons (tick rows, use the floating bar).

### Navigation, layout & surfaces
- **Transparent breadcrumbs only:** `<AppBreadcrumb>` sits directly on `#FAFAFA` canvas (no white card/border). Top-level directories show **only** the exact page name. Intermediate items MUST be clickable (`to` / `onClick`).
- **Zero Back buttons** anywhere (`← Back to ...` forbidden) — breadcrumb is the only back navigation.
- **Breadcrumb badges sealed:** put status/save-state badges inside `<AppBreadcrumb><template #badge>...</template></AppBreadcrumb>`.
- **Zero floating CRUD buttons on detail pages:**
  - Approval-gated (`ApprovalWorkflowRail`) & read-only profiles: keep breadcrumb bar clean; decisions live in the right rail (`PanelLeft` collapse icon, `.step-card` surfaces).
  - View/detail pages: **`Edit` lives strictly inside the top-right `MoreVertical` 3-dot menu** (never inline text links or standalone header buttons). Do not put `<AvatarGroup>` in a detail hero banner when members are listed below.
  - Non-approval operational workspaces: at most 1 primary next-step CTA + `MoreVertical` top-right of the transparent breadcrumb bar.
  - Tab hierarchy: always use primary `<BaseTabs>` (`type="rounded"`); use `<UnderlineTabs>` only beneath an existing `<BaseTabs>`.
  - Tabbed hubs: primary action lives inside the **active tab's header**, never the breadcrumb bar.
  - Alert actions/linked-doc shortcuts live strictly inside `<BaseAlert><template #button>...</template></BaseAlert>`. A button that opens a page, popup or drawer ends with the `ExternalLink` icon (`#icon-right`); `Create` keeps `Plus`. A problem the alert names is fixed in a popup on the same page, with a link to the full form, when a few inputs settle it.
- **Surface escalation:** compact records / up to 10 required-field flat forms → top-anchored Modal (`QuickCreateModal`); rich multi-line inspection → Right Drawer (`BaseDrawer position="right"`); contextual secondary Create on a parent dossier → Bottom Drawer (`position="bottom" :show-full-form="true"`); `> 10` required fields or 1:N flows → Full Page.
- **Full-width pages & 3-column Create forms:** `DashboardLayout.vue` owns outer padding (`20px 24px 32px`). Full-page Create/Edit forms use `repeat(3, minmax(0, 1fr))` (`16px` card radius, `24px` padding, `20px` gaps). Post-save redirects to the **directory table view**.
- **Tables:** selectable lists start with a checkbox column, a `#` column, then the name (geometry shared in `style.css`, never per page); 3-dot `MoreVertical` actions column (`80px`); ALL columns left-aligned; primary cell text `#404040` (single-line after lead column); `#737373` reserved for stacked subtitles, empty state, and `MoneyValue` prefix; search inputs use `background-primary` (`#FAFAFA`).
- **Actions in view:** rows people approve get their own section on the tab with visible buttons, never only a side panel; directory row menus also offer the next actions (`Add Measure`), opening the right tab ready to fill.
- **Dates:** always render via `formatDisplayDate()` / `formatDisplayDateRange()` (`MMM D, YYYY`).
- **Table + card lists:** one `AppDataTable` with `v-model:view` and a `#cards` slot. Title with the view tabs at its far right; `Create` in the toolbar (`#actions`); search, filter, sort and filter chips serve **both** views; `Columns` shows in table view only; the view tabs are icon-only primary `BaseTabs` (no text) and the choice is remembered; phones always get cards. Reference: `RfqsView.vue`. Other layout switches (tree/list) use the same icon-only tabs. Every card takes `list-card`, which gives the one hover and selected style; never restyle hover per page.
- **Alerts on main list pages sit above the table:** on a top-level page built on our standard table (`AppDataTable`), an alert or warning banner is its own part on top of the table, passed through its `#alert` slot, never inside the table card, toolbar or card view. Content inside create and detail pages keeps its alerts where they are, including in its section cards.
- **Save as Draft:** a create or detail page shows the 3-dot `Save as Draft` item only when that record's status list in the module schema includes `draft`. No `draft` status, no item (and no 3-dot menu if it would be empty).
- **Four metric cards, four icon colours:** a row of four `MetricCard`s with icons shows brand blue, green, amber and purple, left to right. `MetricCard` does this itself; never pass `iconTone` to force two alike in such a row.
- **Figma frame sidebar:** show only the frame's own page: module header, its section title and that one item, selected, with the web's icon for it (plus the footer).
- **Figma metric cards:** use the library `Metric card` (linked instance, `Size=Small`, trailing icon tile), never the old `ERP Metric Card`.
- **Activity Log (`10679:31692`):** transparent `#FAFAFA` canvas, `Filter` + `MoreVertical` dropdowns, `#404040` dot for latest entry & `#737373` for older entries, inline action buttons revealed on hover/focus-within.
- **New shared components:** reuse `WeightAllocationBar` (`100%` / `score_max` weight meter) and `HierarchyLeadCell` + `hierarchyRows.ts` (self-referencing `parent_id` `[LINE]` sub-tables). Right-side `BaseDrawer` includes `Printer`/`Download` header actions.
- **Strictly English copy** unless backend localization is explicitly requested.

### Action button labels (hard rule)
Buttons that commit a create form, popup or record action read only **`Save`**, **`Submit`** or **`Request`** — never entity or action wording (`Issue RFQ`, `Save Shift`, `Create Pattern`, `Save Changes`, `Submit for Approval`). Choose by what the handler does; no icon on `Save`.

| Label | The handler… | Examples |
|---|---|---|
| `Save` | only stores or records information, including a direct grant or a buyer recording a supplier's document | Job Title, Work Shift, Leave Allocation, Supplier Invoice |
| `Submit` | sends work forward: for approval, to another party, or to the next stage | Purchase Order, Goods Inspection, Issue RFQ, Close Order |
| `Request` | asks for permission or a change that can be refused | Leave, Overtime, Shift Swap, Policy Exception |

- A form that submits on create but only stores on edit shows `Save` in edit mode.
- The `ApprovalWorkflowRail` button is `Submit`; for `In Review` it is `Save` and Remark hides (`isProgress`).
- **Exceptions (keep their own names):** approve/reject decision buttons; buttons that only open a form, page or next step (`+ Create [Entity]`, `+ Add Row`, `Edit`, `Continue to…`, `Convert to…`); destructive actions (`Delete`, `Discard`, `Rollback`, `Deactivate`); dismiss and tool buttons (`Close`, `Print`, `Download`, `Send`).

- **Clear parent labels:** the label names what the link points to (`Parent Scorecard`, `Parent Period`), never a bare `Parent`; the placeholder stays two words (`Select Scorecard`).
- **Name, not Title:** a record's own name is labelled `Name` (`Clause Name`), in fields, columns, sort options and errors. Never the bare noun: `Measure Name`, not `Measure`; the bare noun is for picking another record. `Title` stays only for a person's job title (`Job Title`, signatory title).
- **Create buttons:** anything that opens a new record (table toolbar, section header, empty state, row menu) reads **`Create [Noun]`**. Never `New`, `Record`, `Register`, `Log`, `Raise`, `Report` or `Initiate`. `Add` is only for attaching something that exists (`Add Member`) or adding a child line (`+ Add Row`, `Add Criterion`).
- **Short nouns on buttons:** if the noun is longer than 17 characters, the button drops the leading qualifier (`Create Recommendation`, not `Create Award Recommendation`); shorter names stay whole (`Create Purchase Order`). Page titles, popup titles, breadcrumbs and global search keep the full name.
- Details and word list: [ui-copy.instructions.md](.agents/instructions/ui-copy.instructions.md) §7.

## Keeping the skills current
When a new rule, component or correction is agreed, record it in the same task: short hard rule here → detail in the matching `.agents/instructions/*.md` → workflow impact in **both** `qmt-web` and `qmt-figma` `SKILL.md`, with a version bump and `CHANGELOG.md` entry.

## Verification workflow

After editing `frontend/src/`:
1. Run `npm run audit:ui` inside `frontend/` (checks forbidden raw HTML, wrong `BaseBadge` prop, `#262626` text/icon usage, stale font fallbacks, unregistered common components, generic slate/blue hexes, `Back to` buttons, ratchets, and `AGENTS.md` size). Also auto-enforced on `Stop` via `.agents/hooks.json` and on MRs via `.gitlab-ci.yml`.
2. Run `npm test` inside `frontend/` (`vitest run` — 12 component smoke tests covering `FormInput`, `FormSelect`, `FormCombobox`, `FormTextarea`, and `BaseBadge`).
3. Run `npm run build` inside `frontend/` (`vue-tsc@3.4.4 && vite build`) and confirm exit code `0` (**`0` TypeScript errors** across all views and components — enforced as a blocking CI gate in `.gitlab-ci.yml`).
4. Check the diff and avoid touching unrelated files or mega-views outside task scope.

## Git workflow (`design-system/haleta-design`)

- Never push directly to `dev` or `main` (both protected). Branch `feature/<issue>-<slug>` or `fix/<issue>-<slug>` from `dev` and open an MR targeting **`dev`** for Maintainer review (`@muluken.zemed` / `@abuchu`).
- Before pulling/merging `dev`, run `npm run audit:diff -- <remote>/dev` inside `frontend/` and follow [merge-and-sync.instructions.md](.agents/instructions/merge-and-sync.instructions.md) (never blind-resolve `SKILL.md` / `AGENTS.md` conflicts).
- Local workspace `origin` tracks GitHub (`https://github.com/kaleb13/ERP.git`); GitLab `design-system/haleta-design` has a separate history (use a temp clone off `dev` when opening GitLab MRs).
