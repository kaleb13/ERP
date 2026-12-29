# QMT Web Skill Changelog (`/qmt-web`)

## [1.42.0] - 2026-12-29

- Work boards: a card opens a large popup with the full record, collapsible sections in one vertical view and the 3-dot menu; cards no longer have a menu.
- Activities have no page of their own: every page opens the shared `ActivityPopups`.
- Entity type badge matches the number badge on primary tabs.
- An activity's result is plain text, not a bar; targets come first in its popup, each with a button to enter the result.
- Work board cards no longer show their scorecard.
- Editing from a record's own list page opens the full form as a page; from another page it is a drawer.
- Marking an activity with a target `Done` asks for its result, with `Skip`.
- Boards have an icon button before `Filter` for soft card colours by status.
- Board cards show a clickable `Report Due` badge after the name instead of a border and button.
- Short form first: `Create Activity` is a small popup, scoring is filled in, and a board has one `Create`, in the top section.

## [1.41.5] - 2026-12-29

- `AppDataTable` `cards-on-page`: a board sits on the page under the table's own top section.

## [1.41.4] - 2026-12-29

- Work pages: one top section, title and view tabs above, tools and Create below.

## [1.41.3] - 2026-12-29

- Work pages: title line plus a slim white tool card.

## [1.41.2] - 2026-12-29

- Work pages: card and table view share one fixed top row.

## [1.41.1] - 2026-12-29

- Work boards on phones: one column at a time, hold to drag.

## [1.41.0] - 2026-12-29

- Pages for doing work may have their own layout from shared parts; the Action Plans board is its own page.

## [1.40.10] - 2026-12-29

- Work boards: cards with a report due come first in their column.

## [1.40.9] - 2026-12-29

- Work boards: columns fit the screen and their cards scroll inside.

## [1.40.8] - 2026-12-29

- Work boards: a report due shows on the card only, not in the column title.

## [1.40.7] - 2026-12-29

- Work boards: columns fold into a narrow strip.

## [1.40.6] - 2026-12-29

- Activities move freely between statuses, forwards and back; columns sit on the primary background.

## [1.40.5] - 2026-12-29

- Work boards: a dragged card stays solid and swings with the movement.

## [1.40.4] - 2026-12-29

- Work boards: bordered columns with plain status names, highlighted cards for reports due, roles in a popup menu.

## [1.40.3] - 2026-12-29

- Work boards: no metric cards; small buttons for reports due and late work beside the title.

## [1.40.2] - 2026-12-29

- Work boards show only the logged-in employee's own work; no row of people.

## [1.40.1] - 2026-12-29

- Work boards: drag a card to another column to change its status.

## [1.40.0] - 2026-12-29

- Work boards: Action Plans shows activities by status for one person or everyone.

## [1.39.0] - 2026-12-29

- Employee dropdowns show photo, name and email; inputs that depend on a Type take its name; solid entity type badge.

## [1.38.0] - 2026-12-29

- Action Plans lists every activity; the plan of one scorecard moved to the `Action Plan` tab of the scorecard page.

## [1.37.0] - 2026-12-29

- Yes/No values on detail pages, drawers and tables use the toggle; read-only `Yes` stays blue.

## [1.36.3] - 2026-12-29

- Disabled menu items say why; final statuses open no popup.

## [1.36.2] - 2026-12-29

- **Approval panel:** `In Review` hides Remark and the button reads `Save`.

## [1.36.1] - 2026-12-29

- **Status popup** shows only the next possible statuses.

## [1.36.0] - 2026-12-29

- One shared photo and logo upload block (`PhotoUpload`).

## [1.35.2] - 2026-12-29

- **Save as Draft** always uses the `Save` icon.

## [1.35.1] - 2026-12-29

- **One-line table rows** now apply to every table by default.

## [1.35.0] - 2026-12-29

- **One-line table rows:** tables scroll sideways instead of wrapping cells; replaces the no-scroll rule.

## [1.34.0] - 2026-12-28

- **Disabled controls** carry a tooltip that says why.

## [1.33.2] - 2026-12-28

- **Checkbox that asks for records:** disabled with a reason when there is nothing to pick.

## [1.33.1] - 2026-12-28

- **Checkbox that asks for records:** adds a tab beside an always visible `Details` tab; replaces the multi-select of the version before.

## [1.33.0] - 2026-12-28

- **Checkbox that asks for records:** a multi-select in its card, never a new tab.

## [1.32.0] - 2026-12-28

- **Sign-off records:** editing only saves, lists never accept or reject, reporting dates are offered instead of typed.

## [1.31.0] - 2026-12-28

- **Form templates** open on their own page instead of a side drawer.

## [1.30.2] - 2026-12-28

- **Template create forms:** Split View from 768px; the Editor form is at most 1100px wide.

## [1.30.1] - 2026-12-28

- **Template create forms:** the first view follows the screen size; the user can still switch.

## [1.31.0] - 2026-12-28

- **Activity Log:** `ActivityLogSection` is our always-open section. The collapsed, hidden-when-empty and drawer versions are not used.
- **One tree table:** `DynamicSubTable` with `is-child-row` is the only parent/child table (no `tree-meta` or `useTreeRows`). Leave out `child-row-factory` when the sub-rows are given; `row-number-start` keeps numbering across pages.

## [1.30.0] - 2026-12-28

- **Template create forms:** full-screen bottom drawer with Split View, Editor and Preview.

## [1.29.0] - 2026-12-28

- **Printed layouts:** form templates show the sheet itself in the list, the side panel, the create form and the print preview.

## [1.28.0] - 2026-12-28

- **Form Templates:** codes, order and parents come from the table; `Create Version` for prescribed or used records; sharing status words follow the schema.

## [1.27.3] - 2026-12-28

- **Achievement** shows as a plain percentage in the Measure Results list; the scorecard's Progress tab keeps the bar.

## [1.27.2] - 2026-12-28

- **One action column:** a row's button and its 3-dot menu share the `Actions` column.

## [1.27.1] - 2026-12-28

- **Work lists:** the metric cards themselves are the quick views; click one to show its rows. No tabs beside the title.

## [1.27.0] - 2026-12-28

- **Work lists:** a list with work waiting has quick views with counts beside its title, and a visible button on each row.
- **Achievement** shows as a progress bar with its real percentage.
- **Signed By:** last, optional column of a scorecard's measures.
- **Unit in the label** of a result (`Result (%)`).

## [1.26.2] - 2026-12-28

- **Target Status:** a result's band shows its colour and name as a badge beside the achievement.
- Reminder: tables fill their card edge to edge, with no space below.

## [1.26.1] - 2026-12-28

- **Measure Results:** replaces the names Measure Actuals and Reading in everything people see.

## [1.26.0] - 2026-12-28

- **Progress and Details:** an approved plan record opens on `Progress`; the plan and its approval sit in `[Record] Details`.

## [1.25.5] - 2026-12-28

- **Results are one number:** result forms ask for the record, dates and number; target, signers and source are filled by the system.

## [1.25.4] - 2026-12-28

- **Selectable lists:** checkbox column, `#` column, then the name, on every list including D1 and D3.
- **List statuses:** every status a person can move is clickable. A move that needs a signature, score or decision note uses the menu option's `openPage` and is made on the record page.

## [1.25.3] - 2026-12-28

- **Read-only table booleans:** `Yes` is brand blue, `No` is grey. `FormToggle` does this itself inside table cells.

## [1.25.2] - 2026-12-28

- Labels read `Evaluation Scheme`, never a bare `Scheme`.

## [1.25.1] - 2026-12-28

- **Table booleans:** every boolean in a table cell or dynamic sub-table column is a `FormToggle` labelled `Yes` / `No` again (reverses the checkbox rule). Row selection stays a checkbox.

## [1.25.0] - 2026-12-28

- Action plans read by objective: one page per scorecard with the activities under each objective, gaps shown, results reported in place; the directory shows one row per scorecard.

## [1.24.1] - 2026-12-27

- A line with its own roles, targets or evidence is created and edited on its own tabbed form, opened from the list or the parent record; no second page edits all lines in one table.
- Edit forms never touch reported results; the owner comes from the Responsible role; Done checks evidence everywhere; Carry Over and Pass Down create the linked record.
- **Table cells:** checkbox, number and lead-name cells share one geometry in `style.css`; header and body start at the same left edge on every table, including detail pages.

## [1.24.0] - 2026-12-26

- **Figma frame sidebar:** show only the frame's own page: module header, its section title and that one item, selected, with the web's icon for it (plus the footer).

## [1.23.0] - 2026-12-26

- **Figma metric cards:** use the library `Metric card` (linked instance, `Size=Small`, trailing icon tile), never the old `ERP Metric Card`.

## [1.22.0] - 2026-12-25

- Mandatory objectives reach every scorecard at their level once approved; minimum counts block Submit, maximum counts only warn.
- Weights follow the framework (share of parent, share of total, or off); amounts use the measure's own currency; an approval check such as Plan Adequacy is picked by the approver.
- Alert buttons that open something end with `ExternalLink`; small problems are fixed in a popup on the same page.
- Alert title badges match the alert: warning on warning, error on error, success on success, `blue` on info; never white.
- Detail pages keep the create form's tabs, names, order and main columns.
- Every link a detail page shows has a place to enter it on the create form, beside the record it belongs to.
- `Share Measure` opens the edit page on Shared With while a scorecard is editable.
- One dropdown lists one kind of record: type first, then name.
- Rows approved after creation (measure shares) get their own section on the tab, with visible actions.
- Directory row menus offer the record's next actions, opening the right tab ready to fill.
- Fixed rows per parent (rating levels) get one collapsible section per parent.
- Main lists with parent and child records are tree tables.
- New shared `ProgressBar` for read-only progress; its label says what it measures.
- Detail pages show parent and child records in one indented tree table without branch lines.

## [1.21.0] - 2026-12-25

- Every required line value is a column, including ones another choice makes required; the row popup holds optional inputs only.
- Dropdown search can add a new record (`Add "name"`); a picked record's required settings stay visible as filled columns.
- Ask only what the system cannot know: catalog pickers fill settings, calculated dates are one pick, overlapping fields share one input.

## [1.20.0] - 2026-12-25

- `ProblemChecklist` is mandatory on every full-page create form.
- Always-required line inputs are columns, never only in the row popup.
- A table opened by a choice in another table gets its own tab.

## [1.19.0] - 2026-12-25

- New `ProblemChecklist`: a failed Save or Submit lists every problem as a link to its input, struck through once fixed.
- Long row popups fold rarely used inputs under a collapsed `Advanced` section.

## [1.18.2] - 2026-12-25

- Every hint stays in the normal grey, including one that says what a choice opened; that one keeps its info icon.

## [1.18.1] - 2026-12-25

- A hint that says what a choice opened uses the info colour and info icon; ordinary hints stay grey.

## [1.18.0] - 2026-12-25

- A choice that opens or fills something elsewhere says so in its input's hint.
- Name columns and inputs read `Measure Name`, never the bare noun.

## [1.17.2] - 2026-12-25

- The children total and its warning sit under the parent's weight, not its name.

## [1.17.1] - 2026-12-25

- A choice that reveals four or more inputs, or a table, gets its own block directly under the trigger's row; one to three stay inline.

## [1.17.0] - 2026-12-25

- An input shown by another field renders right after that field.

## [1.16.0] - 2026-12-25

- `+ Add Row` is disabled, with a reason, once a no-duplicates picker has no option left.

## [1.15.1] - 2026-12-25

- A tree row without children can show its own subtitle line (`2 measures`), amber with a tooltip on warning.

## [1.15.0] - 2026-12-25

- Parent fields and columns name their noun.

## [1.14.0] - 2026-12-25

- Record name labels read `Name`, not `Title`.

## [1.13.3] - 2026-12-24

- Sub-row line is plain text with a `N sub` expand link; no chips or filled add button.

## [1.13.2] - 2026-12-24

- Sub-row count and add button sit under the parent's name; sub-table cell borders are always visible.

## [1.13.1] - 2026-12-24

- Parent/child lines show the sub-row count on the expand toggle, keeping the number column narrow.

## [1.13.0] - 2026-12-24

- Parent/child lines use the dynamic table's tree rows; no separate child tables or per-row delete.

## [1.12.1] - 2026-12-24

- Table + card views: view tabs moved to the title row, `Create` back in the toolbar.

## [1.12.0] - 2026-12-24

- Popups, drawers and action dialogs also open empty.

## 1.11.6 — 2026-12-24
- Four-card metric rows use four different icon colours.

## 1.11.5 — 2026-12-24
- Save as Draft appears only when the record has a draft status in the schema.

## 1.11.4 — 2026-12-24
- Main list pages: alerts sit above the standard table. Inner create and detail pages are unchanged.

## 1.11.3 — 2026-12-24
- All card views share one hover and selected style (`list-card`).

## 1.11.2 — 2026-12-24
- Layout switches such as tree/list use the same icon-only primary tabs as table/card views.

## 1.11.1 — 2026-12-24
- **View switch** is the primary tab component showing icons only; no new controls.

## 1.11.0 — 2026-12-24
- **Table + card views**: one toolbar for both views with the primary view tabs; only the body changes.

## 1.10.3 — 2026-12-24
- **Minimum-requirement tab badge**: A minimum-requirement tab is the exception: while unmet it shows progress in a `warning` badge, from `0 of 3`; once met it returns to the normal count.

## 1.10.2 — 2026-12-24
- **Checkbox & radio size**: `md` is the default with Figma text sizes (`16/24` title, `14/20` description); `sm` (`14/20`, `12/18`) only in tables.

## 1.10.1 — 2026-12-24
- **Empty table text**: dynamic tables show only the short tertiary `No rows yet` (no "Click + Add Row" sentence).

## 1.10.0 — 2026-12-24
- **Empty Start Law**: Web create forms open with empty dynamic tables and no prefilled demo data; Figma keeps at least one filled row. Tabs show count badges only from `1`. Total/weight errors and alerts are hidden on empty tables.

## 1.9.0 — 2026-12-24
- **Button Label Law**: commit buttons read `Save` / `Submit` / `Request`; new records read `Create [Noun]`; nouns over 17 characters drop the leading qualifier on buttons. Full text in `ui-copy.instructions.md` §7.

## 1.8.0 — 2026-12-22
- **Shared `WeightAllocationBar` & `HierarchyLeadCell` (`hierarchyRows.ts`) Components + PMS Criteria Sets & Evaluation Schemes**:
  - Added `WeightAllocationBar.vue` (`frontend/src/components/common/ui/WeightAllocationBar.vue`) for stacked `100%` / `score_max` weight allocation meters and nested 2-level block **Effective Share** breakdowns (`blockWeight * childWeight / sum(siblings)`).
  - Added `HierarchyLeadCell.vue` and `hierarchyRows.ts` (`frontend/src/components/common/tables/`) for self-referencing `parent_id` `[LINE]` tables inside `<DynamicSubTable #cell-*>`, keeping children grouped beneath their parent with `CornerDownRight` indentation, cycle-safe parent selection, 1-click sub-row insertion, and a clear Group Header vs. Rated Leaf / Block indicator.
  - Registered both shared components in `COMPONENT_CATALOG.md` and `components/common/index.ts`, and implemented `/pms/criteria-sets` (`EvaluationCriteriaSet` + `EvaluationCriterion`) and `/pms/evaluation-schemes` (`EvaluationScheme` + `EvaluationSchemeComponent`).

## 1.7.0 — 2026-12-22
- **Updated Quick-Create Modal Threshold (`<= 10` Required Fields) & `1:N` Parent-First `+ Add [Line Name]` Row-Action Workflow**:
  - Replaced the legacy `<= 5` required-field cap and Tier-3 `1:N` modal-bypass rule across `SKILL.md`, `references/schema-to-web.md`, `references/components-and-tables.md`, `creation-ux.instructions.md`, `haleta-ui-ux-craft.instructions.md`, `AGENTS.md`, `COMPONENT_CATALOG.md`, and `QuickCreateModal.vue`:
    1. `<QuickCreateModal />` now applies whenever a flat or `1:N` parent entity has **`<= 10` required (`NOT NULL`) user fields** (respecting Slot-1 `<FormEntitySelect>`, carrying over typed values via `route.query` on `Expand Full Form`, and never placing `<DynamicSubTable />` inside `<QuickCreateModal />`). Bypass modal straight to `[Entity]Create.vue` only when required fields exceed `10` or require heavy upfront multi-rule configuration.
    2. For `1:N` parent entities (`<= 10` required parent fields), `+ Create [Entity]` opens `<QuickCreateModal />` first to create the master record quickly, and the directory row's 3-dot (`⋯`) action menu exposes **`Add [Line Name]`** (`icon: Plus`, zero literal `'+'` inside `label` — opening a dedicated modal for small/simple line forms, or navigating to a full page for large/complex line forms).
    3. Clicking **`Expand Full Form`** navigates to `[Entity]Create.vue` structured with `2+` `<BaseTabs />` as needed (`Tab 1`: Master Details; `Tab 2+`: child `[LINE]` `<DynamicSubTable />` sections with reactive `count` badges).
  - Applied the updated pattern to **Rating Scales** (`RatingScalesView.vue` + `RatingScaleCreate.vue`: `+ Create Scale` `<QuickCreateModal />` + `Expand Full Form` query carry-over + row `⋯` `Add Scale Point` dedicated modal) and **Rating Level Sets** (`RatingLevelSetsView.vue` + `RatingLevelSetCreate.vue`: `+ Create Set` `<QuickCreateModal />` + `Expand Full Form` query carry-over + row `⋯` `Add Rating Level` dedicated modal).

## 1.6.8 — 2026-12-22
- **Detail Preview Drawer (`<BaseDrawer position="right">`) Print & Download Header Icons**:
  - Added top-right `Printer` (`Print`) and `Download` (`Download`) icon-only `tertiary-gray` `size="sm"` buttons wrapped in `<BaseTooltip>` immediately left of `×` Close on all right-side detail preview drawers (`BaseDrawer.vue` `position="right"`, omitted by default on `position="bottom"` creation drawers), with `@print` / `@download` overrides and built-in printable QMT sheet & CSV export (automatically capturing collapsed `<BaseCollapsible>` sections).
  - Added Vitest tests in `frontend/src/components/common/__tests__/base-drawer.spec.ts` and updated `COMPONENT_CATALOG.md`, `SKILL.md`, and `references/components-and-tables.md`.

## 1.6.7 — 2026-12-22
- **`DynamicSubTable` QMT Number Stepper Parity (`5274:6434`), Auto-Derived Row `order`, & Jump-Only Required Validation**:
  - Restored visible QMT `ChevronUp` / `ChevronDown` number stepper buttons (`.cell-number-spinner`) and decimal-safe `stepCellNumber()` stepping on all `DynamicSubTable.vue` `type: 'number'` cells to match `<FormInput type="number">` (`5274:6434`), while keeping static `unit: '%'` hoisted to the `<th>` header and dynamic `unit: (row) => ...` positioned cleanly left of the chevron stepper; updated `dynamic-inputs.spec.ts`.
  - Removed manual `Order` columns/inputs from `RatingScaleCreate.vue`, `RatingScalesView.vue`, `RatingLevelSetCreate.vue`, and `RatingLevelSetsView.vue` so backend display `order` is derived automatically on save.
  - Updated inline row required validation in `RatingScaleCreate.vue` and `RatingLevelSetCreate.vue` so `"… is required"` fires only when a user jumps/skips a required column (filling a column to its right) or clicks **Save** — never on unreached columns during normal left-to-right typing.

## 1.6.6 — 2026-12-21
- **Checkbox vs. Expandable Checkbox Card Hard Rule & CI Audit**:
  - Removed the bordered/shaded `.checkbox-panel-box` wrapper around the standalone `Require Financial Surety / Guarantor Refresh` checkbox in `EmployeeMovementCreate.vue` (now bare `<FormCheckbox>`, zero border/background) while keeping `Synchronize Direct Reporting manager` as `<FormCheckboxCard>`.
  - Added `align-items: start;` to `.checkbox-panels-grid` (`EmployeeMovementCreate.vue`) and `.checkbox-cards-grid` (`FrameworkAgreementCreate.vue`, `ProcurementPolicyExceptionCreate.vue`, `RfqCreate.vue`, `SupplierRegistrationCreate.vue`) so expanding one card never stretches an adjacent sibling card or checkbox.
  - Added permanent automated checks to `frontend/scripts/audit-ui.mjs` (`[empty-checkbox-card]`, `[bordered-checkbox-box]`, `[checkbox-grid-stretch]`) and documented the rule in `AGENTS.md`, `FormCheckboxCard.vue`, and `COMPONENT_CATALOG.md`.

## 1.6.5 — 2026-12-21
- **Aligned `FormTreeSelect` / `FormEntitySelect` Labels & Icons to Common / Company Setup**:
  - Updated `FormTreeSelect.vue` `DEFAULT_TYPES` from generic `Group`/`Entity`/`Shop` + `Landmark`/`Building2`/`Store` to the authoritative Common/Company Setup mapping (`companySetupData.ts`, `EntityTypesView.vue`, `EntitiesView.vue`): `Business Group` (`Building2`), `Organization` (`Layers`), `Branch` (`GitBranch`), `Branch Shop` (`Store`), `Outlet` (`Monitor`).
  - Updated `treeSelectModel.ts` to preserve `branch_shop` in `getDefaultCompanyEntityTree()`, match `\bbranch\s+shop\b` in `inferEntityNodeType()`, and support `branch_shop` parenting in `optionsToEntityTree()`.
  - Added regression test in `frontend/src/components/common/__tests__/tree-select.spec.ts`.

## 1.6.4 — 2026-12-21
- **QMT `CalendarPopover` (`3559:10554`), `SliderBar` (`5561:179`), and `FormSlider` (`5562:1306`)**:
  - Added `--qmt-slider-*` and `--qmt-calendar-*` light/dark tokens in `frontend/src/style.css` (keeping light-mode text `#404040` per `AGENTS.md`).
  - Exported Gregorian/Ethiopian JDN conversion helpers & month names from `frontend/src/utils/dateFormat.ts` so `CalendarPopover` supports both `GC` and 13-month `EC` calendars seamlessly while emitting canonical ISO strings.
  - Built `CalendarPopover.vue` (`basic`, `basic-range`, `two-month-range`, `month-time`, `month-time-stepper`, `month-quick-action`), `SliderBar.vue` (`single` / `range`, `md` / `sm`, keyboard + pointer drag + hover/focus/disabled), and `FormSlider.vue` (`header` / `tooltip` / `bottom` value modes, marks, supporting text); registered all three in `components/common/index.ts`, `COMPONENT_CATALOG.md`, and `AGENTS.md`.
  - Replaced OS native `showPicker()` proxy inside `FormInput.vue` (`type="date"`) with teleported `<CalendarPopover variant="basic">` (upgrading all 257 ERP date inputs), replaced raw `<input type="range">` in `LeavePolicyDetail.vue` (`<FormSlider>`) and `RfqDetail.vue` (`<SliderBar>`), dropping `raw-input` debt from `23` → `21`.
  - Added Vitest tests in `frontend/src/components/common/__tests__/calendar-and-slider.spec.ts`.

## 1.6.3 — 2026-12-21
- **Figma `Tooltip` & `HelpIcon` Parity (`3345:33314` / `3345:33475`)**:
  - Updated `--qmt-tooltip-*` light/dark tokens in `frontend/src/style.css` (`--qmt-tooltip-bg`, `--qmt-tooltip-fg`, `--qmt-tooltip-description-fg`, `--qmt-tooltip-light-bg`, `--qmt-tooltip-light-fg`, `--qmt-tooltip-light-title-fg` kept at `#404040` per `AGENTS.md`, `--qmt-tooltip-light-description-fg`, `--qmt-tooltip-padding-lg`, `--qmt-tooltip-text-gap`, `--qmt-tooltip-drop-shadow`), preserving legacy alias vars.
  - Upgraded `BaseTooltip.vue`: borderless unified `drop-shadow` wrapping bubble + `16×6` / `6×16` SVG pointer arrow (`arrowAlign: 'center' | 'start' | 'end'`, auto-flip on viewport edges, scroll/resize/`Escape` dismissal, `z-index: 100010` above teleported popovers), `320px`/`328px` supporting-text card layout, optional `showButton` (`Learn More` + `ExternalLink` + `@action` with hover persistence), and `block` wrapper mode for listbox options.
  - Replaced bespoke `.th-dark-tooltip` in `DynamicSubTable.vue`, native `:title` tooltips in `FormSelect.vue` (including Portal User ID hover tooltip inside `UserEmailLookup.vue`), and CSS border-triangle tooltip styling in `BaseNavItem.vue`.
  - Added Vitest tests in `frontend/src/components/common/__tests__/tooltip.spec.ts` and updated `dynamic-inputs.spec.ts` + `COMPONENT_CATALOG.md`.

## 1.6.2 — 2026-12-21
- **Unified `FormSelect` Portal User Lookup & DynamicSubTable Number/Unit UX**:
  - Extended `FormSelect.vue` `SelectOption` with `avatar`, `avatarName`, and hover `tooltip`, plus a `#popover-footer` slot.
  - Rebuilt `UserEmailLookup.vue` directly on `<FormSelect>` (eliminating its custom `.lookup-popover`), giving portal user selection identical search, scrolling, keyboard nav, and visual behavior as Qualification Document Type — with avatar on the left, email on top, `full_name · phone` below, User ID revealed strictly on hover, and `+ Create new user` in `#popover-footer`. Added optional `avatar?: string` to `CoreUserRecord`.
  - Updated `DynamicSubTable.vue`: removed number cell increment/decrement spinner buttons (`.cell-number-spinner`, `stepCellNumber`, WebKit/Firefox spinners); hoisted static `unit` strings (e.g. `unit: '%'`) into the `<th>` header (`<Percent>` icon or compact unit tag, stripped redundant trailing `(%)`, clean cell input); kept dynamic `unit: (row) => ...` indicators cleanly inside each row cell (e.g. KPI lines `%` / `PTS` / `ETB` / `days`).
  - Wired `unit: '%'` and dynamic row units across `ScorecardCreate.vue`, `RatingScaleCreate.vue`, and `RatingLevelSetCreate.vue` (matching `SupplierPerformanceCriteriaSetCreate.vue`).

## 1.6.1 — 2026-12-21
- **Exact Figma Tree Select Parity (`5431:10` / `5431:27` / `5433:395` / `5434:2123` / `5438:2480`) + Tests**:
  - Updated `--qmt-tree-select-row-md-height` (`34px` → `36px`) and `--qmt-tree-select-row-lg-height` (`38px` → `40px`) in `frontend/src/style.css`.
  - Aligned `FormTreeSelect.vue` `Popover` trigger (`40px` height, `16px` px, `14px` label — `5438:2140`), `Tree menu` search field (`40px` height, `12px` px, `16px` / `24px` text, `20px` search icon — `5434:278`), and checkbox checkmark color (`var(--alias-color-generic-white, #ffffff)`).
  - Synced `FormEntitySelect` / `FormTreeSelect` into root `AGENTS.md` and added Vitest smoke tests in `frontend/src/components/common/__tests__/tree-select.spec.ts`.

## 1.6.0 — 2026-12-21
- **QMT `Tree Select` Design System (`Figma 5431:2`), Universal `<FormEntitySelect>`, Slot-1 Placement & Permission Lock**:
  - Added all 48 `--qmt-tree-select-*` light/dark CSS tokens in `frontend/src/style.css` matching QMT Team Library `↳ Tree Select` (`5431:2` / `5438:2480`).
  - Built `treeSelectModel.ts`, `FormTreeSelect.vue` (`dropdown`, `popover`, `panel` surfaces; `single` & cascading `multiple` modes with indeterminate checkboxes and `N selected · Clear · Cancel · Apply` footer; `24px` indent steps + `1px` vertical guide lines; `Landmark`/`Building2`/`Store` type icons; QMT gray type pill badges; live search highlight; WAI-ARIA keyboard tree navigation; loading/empty/no-results/error/disabled/readOnly states), `useEntityPermission.ts`, and `FormEntitySelect.vue` (globally registered in `main.ts` and cataloged in `COMPONENT_CATALOG.md` & `components/common/index.ts`).
  - Migrated **all 69 Entity selection forms & creation modals** across PMS (16), Procurement (23), HR (28), and Company Setup (2) to `<FormEntitySelect>`, enforcing **Slot-1 (first field) placement** before `Name`/`Title` and automatic permission-driven `disabled` locking when `!canSelectEntity`.

## 1.5.2 — 2026-12-21
- **Merge & Sync Guardrails (Incoming-Diff Audit + 3-Way Skill Merge Protocol)**:
  - Added `.agents/instructions/merge-and-sync.instructions.md` documenting how agents handle incoming component violations and 3-way `SKILL.md` / `AGENTS.md` / `CHANGELOG.md` conflicts (additive vs contradictory stop-and-ask, upward version bumping, mechanical vs design triage, and 2-MR split strategy).
  - Added read-only `frontend/scripts/audit-diff.mjs` (`npm run audit:diff -- [incomingRef] [--base <ref>]`) to inspect rule/skill versions side by side and audit hard design-system errors + newly added debt inside incoming files *before* merging.
  - Linked the merge runbook in root `AGENTS.md`.

## 1.5.1 — 2026-12-21
- **Zero TypeScript Errors & Blocking CI Gate (`860 → 261 → 0`)**:
  - Burned down all remaining `261` `vue-tsc` errors across `src/views/` and data modules to **`0` errors** (`VUE_TSC_EXIT: 0`), catching and fixing real runtime bugs along the way (`ProcurementPeriodLocksView` transition payload, `LeavePoliciesView` `openStateModal` API, `OvertimeRequestsView` string passed into `approvedMinutes`, `EmployeeProfile` `NaN%` KPI denominators and `item.full_name` → `item.employee_name`, `EmployeeLettersView` & `InstitutionsView` `window.*` template crashes, `OrgStructureCreate` draft badge & `clearForm()`, `PerformanceFeedbackView` `title` → `name`, missing `#expand-modal` `onChange` prop in `DynamicSubTable.vue`, orphaned inspector modal in `EmployeeSeparationsView.vue`, Print Preview field mismatches in `LeaveEncashmentDetail.vue` & `LeaveRequestDetail.vue`, `AwardBasis`/`QuotationStatus`/`PoAmendmentType` alignment, `MeasureActualCreate` `monthly`/`weekly` → `month`/`week`, `FormInput`/`FormTextarea`/`FormSelect` prop typing, and 43 `FormCheckbox` handler casts).
  - Enabled `npm run build` (`vue-tsc && vite build`) as a blocking gate in `.gitlab-ci.yml` and updated `AGENTS.md`.
  - Extended `frontend/scripts/audit-ui.mjs` to scan extracted `views/**/*.css` for bare hex debt and slate/blue violations, and mocked `vue-router` in `input-family.spec.ts` to eliminate test injection warnings.

## 1.5.0 — 2026-12-21
- **Phases 2–4 Complete (Debt Cleanup, Type-Checker + Smoke Tests, `RfqDetail` CSS Split)**:
  - Phase 2: Eliminated all 11 off-scale font sizes (`FormColorPicker`, `BaseTabs`, `TableFloatingBar`, `MetricCard`, `SaveStateBadge`; `MAX_OFFSCALE_FONTS: 0`), replaced 15 ERP `.font-mono` usages with `tabular-nums` (`MAX_FONT_MONO: 3`), and upgraded `audit-ui.mjs` multi-line `<input>` parsing (`MAX_RAW_INPUTS: 23`).
  - Phase 3: Upgraded `vue-tsc` to `^3.4.4` (now runs cleanly on `typescript@5.9.3`), eliminated `599` errors in Batch 1 (`860 → 261`, **`0` errors across all 65 common components** — fixed `ColumnDef`, `BaseTabs`, `UnderlineTabs`, `BaseStepper`, `LineChart`, `AppSidebar`, `DynamicSubTable`, `ApprovalResolutionOption`, `StatusTransitionOption`, `OpenStateModalConfig`, `quickCalculator.ts`, `SupplierScoreHistoryPoint`, and the `letter_argument_date` typo in `EmployeeCreate.vue`). Added `vitest@^3.2.4`, `@vue/test-utils@^2.6.0`, `happy-dom`, `vitest.config.ts`, and 12 passing smoke tests in `src/components/common/__tests__/input-family.spec.ts` wired into `npm test` and `.gitlab-ci.yml`.
  - Phase 4: Extracted `3,088` lines of scoped CSS from `RfqDetail.vue` (`10,682 → 7,594` lines) into `frontend/src/views/procurement/rfqDetail.css` via `<style scoped src="./rfqDetail.css"></style>`.

## 1.4.4 — 2026-12-21
- **Phase 1 Automated Guardrails (CI, Stop Hook, Catalog Gate & Ratchets)**:
  - Added `.gitlab-ci.yml` running `npm ci`, `npm run audit:ui`, and `npx vite build` on MRs and `dev`/`main`.
  - Added `.agents/hooks.json` + `.agents/hooks/check-ui-on-stop.mjs` to auto-run `audit-ui.mjs` when `AGENTS.md` or `frontend/` changes (guarded by `continuationActive`).
  - Upgraded `frontend/scripts/audit-ui.mjs` with the common-component catalog & barrel registration gate, forbidden generic slate/blue hex check, `Back to` button check, and ratchet caps for `raw-input` (`26`), `bare-hex` (`9181`), `font-mono` (`18`), and `offscale-fonts` (`11`).
  - Added historical archive notice at the top of `.agents/instructions/haleta-complete-rules.md`.

## 1.4.3 — 2026-12-21
- **AI-Readiness & Guardrail Hardening**:
  - Archived full 111 KB `AGENTS.md` losslessly to `.agents/instructions/haleta-complete-rules.md` and compacted root `AGENTS.md` to `8.9 KB` (`< 20 KB` limit) so rules never truncate in agent context.
  - Added canonical `frontend/src/components/common/COMPONENT_CATALOG.md` (including explicit Figma ↔ Web scale mapping and mega-view decomposition roadmap) and barrel export `frontend/src/components/common/index.ts`.
  - Fixed 89 stale `var(--qmt-font-size-xs, 12px)` / `var(--qmt-font-size-sm, 14px)` CSS fallbacks across 29 components and added `--alias-color-background-surface` alias alongside legacy `--alias-color-background-surfae` in `style.css`.
  - Added `frontend/scripts/audit-ui.mjs` (`npm run audit:ui`) enforcing hard design-system rules and reporting baseline metrics.

## 1.4.2 — 2026-12-21
- **Sidebar Font Floor & Ceiling (`13px` min / `14px` max)**:
  - Updated `AppSidebar.vue` so the module title trigger uses `--qmt-font-size-md` (`14px` SemiBold) and all remaining sidebar sections (nav item labels/sub-items, badges/supporting text, section headers, collapsed popover titles/items, collapsed module code badge, module switcher, and footer brand text) use `--qmt-font-size-sm` (`13px`).

## 1.4.1 — 2026-12-21
- **Set Default Input Size to `md` (`44px` / `14px` px)**:
  - Switched the default `size` prop and CSS fallback variables from `sm` (`40px`) to `md` (`44px` height, `14px` horizontal padding) across `FormInput.vue`, `FormSelect.vue`, `FormCombobox.vue`, `FormTextarea.vue`, and `UserEmailLookup.vue` (matching `FormFileUpload.vue`, which already defaults to `md`).

## 1.4.0 — 2026-12-21
- **Figma `QMT · Input family` (`5274:6434`) Exact Size & Behavior Parity**:
  - Updated input-scoped light/dark tokens in `frontend/src/style.css` (`--qmt-input-sm-height: 40px`, `--qmt-input-md-height: 44px`, `--qmt-input-lg-height: 48px`, `--qmt-input-lg-padding-x: 16px`, `--qmt-input-icon-size: 20px`, `--qmt-input-bg-readonly`, `--qmt-input-addon-bg`/`-fg`, `--qmt-input-textarea-padding-y: 12px`, `--qmt-input-textarea-min-height: 120px`, and input-scoped `Label/md` `14/20 600`, `Body/md` `16/24 400`, `Caption/sm` `12/18 400`) while keeping `#404040` darkest text rule and leaving global `--qmt-font-size-*` untouched.
  - Upgraded `FormInput.vue` (`size="sm|md|lg"`, `optional`/`requiredIndicator`, `:read-only` `#f5f5f5` no shadow, `loading` spinner + `aria-busy`, `password` show/hide + `aria-pressed` + Caps Lock notice, `number` `stepper="chevrons|split"` + `role="spinbutton"` + Shift×10 / PageUp/Down / Home/End).
  - Upgraded `FormSelect.vue` (`size`, `optional`/`requiredIndicator`, `readonly`, `loading` trigger spinner + `aria-busy`, `helpIcon`, APG `role="combobox"`, `aria-controls`, `aria-activedescendant`, `Home`/`End`, type-ahead jump to match).
  - Upgraded `FormCombobox.vue` (`size`, `optional`/`requiredIndicator`, `readonly`, `loading`, `helpIcon`, `filter={false}` server search + `search` emit, APG `ArrowDown`/`ArrowUp`/`Home`/`End`/`Enter`/`Escape` + `aria-activedescendant`).
  - Upgraded `FormTextarea.vue` (`size`, `rows=4`, `min-height: 120px`, `autoResize`, `maxLength` counter with `aria-live="polite"` near limit, `optional`/`requiredIndicator`, `helpIcon`, `:read-only`) and aligned `UserEmailLookup.vue` default variant.

## 1.3.6 — 2026-12-21
- **Aligned PMS Rating Scales & Rating Level Sets with QMT Table, Backend-Code & DynamicSubTable Standards**:
  - Refactored `RatingScalesView.vue` and `RatingLevelSetsView.vue` to integrate `<FormCheckbox size="sm" />` in the lead column, remove top `<MetricCard>`s on `[REF]` governance catalogs, hide `State` by default alongside `Status`, render boolean `Default` as `<FormCheckbox size="sm" disabled />` + `Yes`/`No`, pass `:showDeactivate="false"` on `<TableFloatingBar>`, and remove `.table-card-header` `border-bottom` inside `<BaseDrawer>`.
  - Removed manual `Code` and `Status` inputs from `RatingScaleCreate.vue` and `RatingLevelSetCreate.vue` (auto-minting catalogue business codes on save), and prohibited `unit: '%'` on percentage `DynamicSubTable` columns (`Score (%)`, `Guide (%)`) so inline `%` suffixes do not crowd number steppers.

## 1.3.5 — 2026-12-17
- **Uniform Compact `DynamicSubTable` Empty State**:
  - Updated `DynamicSubTable.vue` `.empty-state-row` to render an identical compact (`padding: 14px 16px`) inline layout across all dynamic tables featuring a `TableProperties` icon (`15px`, `icon-tertiary`) and `"No data added yet. Click + Add Row to start adding."` in `13px` (`--qmt-font-size-sm`) copy.

## 1.3.4 — 2026-12-17
- **Create Form Section Card Radius Standardization (`16px` / `12px`)**:
  - Updated `BaseCollapsible.vue` default `radius` to `'lg'` (`var(--alias-radius-2xl, 16px)`), `SubmitOnBehalfCard.vue` outer card to `var(--alias-radius-2xl, 16px)` (keeping inner preview/select boxes `12px`), and standardized outer `.form-card` / `.clean-card` / `.subtable-card` / `<BaseCollapsible>` cards across 61 `*Create.vue` pages (`LeaveTypeCreate`, `LeaveAllocationCreate`, `LeaveRequestCreate`, `LeaveEncashmentCreate`, and 57 HR/Performance/Procurement Create forms) to `16px` (`var(--alias-radius-2xl, 16px)`) matching Figma.

## 1.3.3 — 2026-12-17
- **Compact Unified Modal Footer Height & Dynamic Table Modal Button Alignment**:
  - Added `--qmt-modal-footer-padding-y: var(--alias-spacing-lg, 12px)`, `--qmt-modal-footer-padding-x: var(--alias-spacing-3xl, 24px)`, and `--qmt-modal-footer-padding` in `frontend/src/style.css`.
  - Refactored `DynamicTableModal.vue` footer buttons from oversized `44px` raw `<button>` controls inside a fixed `74px` bar to authoritative `<BaseButton size="sm">` (`32px`) buttons matching `QuickCreateModal.vue`, with compact `12px 24px` footer padding (`~57px` total).
  - Applied `--qmt-modal-footer-padding` (`12px 24px`) across `QuickCreateModal.vue`, `DeleteConfirmModal.vue` (also aligned buttons to `size="sm"`), `DynamicSubTable.vue`, `BaseDrawer.vue`, `PrintPreviewDrawer.vue`, `TerminationNoticeModal.vue`, and 22 view-level custom modal/drawer footers across Procurement, HR, and Stock Summary (including `32px` row-modal controls in `CommitteeCreate.vue`, `EmployeeCreate.vue`, and `JobPositionCreate.vue`).
- **Tab Count Badge Enforcement (`BaseTabs` / `UnderlineTabs`)**:
  - Audited all 98 tabbed views across `frontend/src/` and converted remaining bracketed count labels (`LeaveRequestCreate.vue` `Daily Breakdown Schedule (N)` and `CommitteeCreate.vue` `Appointed Members (N)`) to use the `count` badge prop.
  - Updated `BaseTabs.vue` architectural header comment and codified both standards in `SKILL.md`.

## 1.3.2 — 2026-12-17
- **Standardized Post-Save Redirect to Directory / Table View across All Create & Edit Forms**:
  - Updated 36 Create/Edit views across Company Setup (`EntityCreate`), HR (`LeaveAllocationCreate`, `LeaveEncashmentCreate`, `LeavePolicyCreate`), PMS (`ActionPlanCreate`, `MeasureActualCreate`, `PerformanceAgreementCreate`, `PerformancePeriodCreate`, `PerformanceReviewCreate`, `PerformanceTeamCreate`, `ProgressReportCreate`, `ScorecardCreate`, `StakeholderGroupCreate`), and Procurement (`AwardRecommendationCreate`, `DeliveryNoticeCreate`, `DemandConsolidationCreate`, `FrameworkAgreementCreate`, `GoodsInspectionCreate`, `GoodsReceiptCreate`, `ImportShipmentCreate`, `ProcurementContractCreate`, `ProcurementPeriodLockCreate`, `ProcurementPlanCreate`, `ProcurementPolicyExceptionCreate`, `PurchaseOrderCreate`, `PurchaseRequisitionCreate`, `RfqCreate`, `ServiceAcceptanceCreate`, `SupplierClaimCreate`, `SupplierGuaranteeCreate`, `SupplierImprovementActionCreate`, `SupplierInvoiceCreate`, `SupplierQuotationCreate`, `SupplierRegistrationCreate`, `SupplierReturnCreate`, `SupplierScorecardCreate`) so saving/submitting always returns to the directory table view instead of the detail page.
  - Codified the **Post-Save Redirect Law** in `SKILL.md`.

## 1.3.1 — 2026-12-17
- **Tab-Scoped `<BaseAlert>` Placement Cleanup**:
  - Removed duplicate or misplaced child-line/rule `<BaseAlert>` banners from Tab 1 (`Details`) where the canonical alert belongs on Tab 2 (`Lines`):
    - `SupplierQuotationCreate.vue` (removed duplicate `Active Bidding Rules` banner from Tab 1; kept `RFQ Line Rules` inside Tab 2 `Quoted Line Items`).
    - `AwardRecommendationCreate.vue` (removed duplicate `Award Value Exceeds RFQ Internal Estimate` banner from Tab 1; kept inside Tab 2 `Awarded Line Items`).
    - `ProcurementPlanCreate.vue` (removed duplicate `Planned Spend Exceeds Linked Accounting Budget` banner from Tab 1; kept inside Tab 2 `Planned Items`).
    - `RfqCreate.vue` (removed duplicate `methodThresholdAlert` banner from Tab 1; kept inside Tab 2 `RFQ Lines`).
    - `SupplierScorecardCreate.vue` (removed duplicate `Assigned KPI Group` banner from Tab 1 and moved `Manage KPI Groups` button onto Tab 2's KPI Group lock `<BaseAlert>`).
    - `SupplierPortalDeliveryNoticeCreate.vue` (trimmed cross-tab `"Undelivered lines are pre-loaded in Announced Items."` duplicate text from Tab 1's PO summary banner so Tab 2 owns line-loading guidance).
  - Codified the **Tab-Scoped `<BaseAlert>` Placement Law** in `SKILL.md`.

## 1.3.0 — 2026-12-17
- Added **Edit-Mode `Clear Form` ↔ `Undo Change` Behavior (`useEditUndo.ts` + `FormClearUndoButton.vue`)**:
  - Created `frontend/src/composables/useEditUndo.ts` to snapshot hydrated record state on edit pages (`captureBaseline`), expose `canUndo` (`isEditMode && hasBaseline && !isSaved`), and restore the saved baseline + `SaveStateBadge` (`Saved` / `Draft Saved`) + `markFormClean()` via `undoChanges()`.
  - Created `frontend/src/components/FormClearUndoButton.vue` rendering `Clear Form` (`<X />`) at rest / in Create mode and automatically switching to `Undo Change` (`<Undo2 />`) as soon as edits are made or `Clear Form` is clicked in Edit mode.
  - Wired across all 55 edit-capable `*Create.vue` forms in Company Setup, HR, PMS, and Procurement, and updated `DashboardLayout.vue` unsaved-guard click handling (`Undo Change` / `Request`).

## 1.2.4 — 2026-12-16
- Added **Inline Clickable Status & State Transitions (`<BaseBadge clickable>` + `<StatusTransitionModal />`)** across ERP directory tables:
  - Added `clickable` prop + automatic `e.stopPropagation()` + keyboard (`Enter`/`Space`) activation to `BaseBadge.vue` (`role="button"`, `tabindex="0"`, subtle hover/focus ring).
  - Created `useStatusTransitionModal.ts` (`openStatusModal`, `openStateModal`, and domain presets `state`, `approval`, `movement`, `leave`, `supplier_eligibility`, `period`, `sourcing`, `purchase_order`, `verification`) + `StatusTransitionModal.vue` mounted globally in `App.vue`.
  - Options without extra input (`!opt.requiresReason`) apply immediately on click; transitions requiring a note/reason (Rejection, Return, Cancellation, Suspension, Revocation, Escalation, Closing, Blacklisting) smoothly reveal a required `<FormTextarea>` inside the same modal before applying.
  - Wired across Procurement (`PurchaseRequisitionsView`, `ProcurementPlansView`, `RfqsView`, `PurchaseOrdersView`, `ProcurementContractsView`, `ProcurementPolicyExceptionsView`, `DemandConsolidationsView`, `AwardRecommendationsView`, `SupplierQuotationsView`, `DeliveryNoticesView`, `GoodsReceiptsView`, `GoodsInspectionsView`, `ServiceAcceptancesView`, `ImportShipmentsView`, `SupplierInvoicesView`, `InvoiceMatchesView`, `ApHandoversView`, `SupplierReturnsView`, `SupplierClaimsView`, `SupplierGuaranteesView`, `SupplierScorecardsView`, `SupplierImprovementActionsView`, `SuppliersView`, `SupplierRegistrationsView`, `FrameworkAgreementsView`, `EvaluationCriteriaView`, `ProcurementPeriodLocksView`), HR (`EmployeeProfile`, `EmployeeMovementsView`, `EmployeeMovementsAdminView`, `LeaveRequestsView`, `LeaveApprovalsView`, `LeaveAllocationsView`, `LeaveEncashmentsView`, `AttendanceView`, `ShiftSwapsView`, `OvertimeRequestsView`, `EmployeeSeparationsView`, `ExitClearanceView`, `FinalSettlementsView`, `ClientAssignmentsView`, `HRServiceAgreementsView`, `HRServiceRequestsView`, `OrgStructuresView`, `EmployeeLettersView`, `LetterTemplatesView`), PMS (`PerformancePeriodsView`, `ScorecardsView`, `ActionPlansView`, `MeasureActualsView`, `MonthlyResultsView`, `PerformanceAgreementsView`, `PerformanceReviewsView`, `ProgressReportsView`, `PerformanceTeamsView`, `StakeholderGroupsView`, `PerformanceFeedbackView`), and Company Setup (`EntitiesView`, `EntityTypesView`).

## 1.2.3 — 2026-12-16
- Refined **`MetricCard.vue`** + **Sidebar / Module Navigation / Draft Parking UX**:
  - Updated `--qmt-metric-card-bg` to crisp white (`var(--alias-color-background-surface-elevated, #ffffff)` in light mode, `#171717` dark), `--qmt-metric-card-radius` to `16px`, changed `MetricCard` default `size` to `'Small'`, restored Figma `trailingIcon: false` default (iconless across top-banner cards and routine views; opt-in `:trailing-icon="true"` on 10 high-signal operational/telemetry/exception directories using theme-reactive `--qmt-badge-*` icon tokens), enforced strict single-line ellipsis truncation + hover `:title` tooltips, added `'Warning'` sentiment + `'None'` direction, added automatic colored formatting for numeric/percentage `subtext` metrics across all modules, and enabled `change-style="Badge"` pills on key percentage/threshold KPIs (`RfqsView`, `PurchaseRequisitionsView`, `ProcurementPlanDetail`, `FrameworkAgreementsView`, `HeadcountMonitoringView`, `EmployeeProfile`).
  - Enabled collapsed sidebar group submenus to open immediately on **hover** (with a `130ms` grace timer and hover gap bridge) in `AppSidebar.vue`.
  - Added per-module last-route & scroll-position persistence (`useModuleState.ts`) plus non-form `<KeepAlive :max="30">` caching in `App.vue` and `.page-content` scroll save/restore in `DashboardLayout.vue`.
  - Added global **3-Option Unsaved Changes Confirmation Modal** (`UnsavedChangesModal.vue` via `useUnsavedFormGuard.ts` + automatic field sync across `FormInput`, `FormSelect`, `FormTextarea`, `FormRichText`, `FormCheckbox`, `FormToggle`, `FormCombobox`, and `DynamicSubTable`): users choosing **Park & Leave** persist their draft snapshot (`localStorage`) and see a compact clickable **`<ParkedDraftBanner />`** card above the directory `BaseTable` (with `×` dismiss on the right and click-to-resume).

## 1.2.2 — 2026-12-16
- Rebuilt **`<MetricCard>` (`frontend/src/components/MetricCard.vue`)** and added `--qmt-metric-card-*` light/dark tokens in `frontend/src/style.css` to match QMT Team Library Figma **`6239:802`**:
  - Added exact Figma variants (`size`: `Small | Medium | Large`, `state`: `Default | Hover | Focused | Loading | Empty | Error`), `clickable`, `leadingIcon`/`trailingIcon` (`iconTone`: `brand | success | warning | error | info | gray | indigo | purple`), `showHelp`/`helpText`, `showMenu`, `showUnit`/`unit`, `showStatus` (`<BaseBadge size="sm" dot>`), `showSupportingText`/`supportingText`, `showChange` (`change`, `direction`, `sentiment`, `changeStyle`, `showChangeValue`, `comparison`), `showSparkline`/`sparklinePoints`, `showPrevious`, `showProgress`, `showTimestamp` (`Current | Stale` with `Delayed`), `showFooter`, `noDataText`, and `errorMessage` with Retry `<BaseButton>`.
  - Migrated `ProcurementDashboardView.vue` and `StockSummary.vue` to the explicit Figma props while keeping clean fallback bridging for legacy `subtext`, `trend`, `trendType`, and `sm | md | lg` callers.

## 1.2.1 — 2026-12-16
- Refined **Table Heights, Collapsed Sidebar UX & Dashboard Visual Invariants**:
  - Reduced global `.erp-table` header height to `34px` (`padding: 7px 14px`) and cell minimum height to `38px` (`padding: 7px 14px`, `.erp-table tbody tr { height: auto !important; }`) across `style.css` and `BaseTable.vue`.
  - Updated `AppSidebar.vue` with a `10px` top offset on `.brand-dropdown-menu.collapsed-dropdown`, 2-character active module monograms (`IN`, `PR`, `HR`, `PM`, `CS`, `SC`, `ST`) when collapsed with the rail visible, and hover-to-arrow reveal on the module icon when the module rail is hidden.
  - Updated `TopbarProfileMenu.vue` + `upgrade-crown.svg` with a full-width rounded cream-gold `Upgrade to Pro` banner and padded left-anchored crown peeking above the top rim.
  - Codified **Dashboard Visual Invariants**: vertical bar charts ALWAYS keep the stock brand-blue surface (`#F1F7FE` + `#BDDBFA`), ONLY Donut palettes and the far-right `<AppBreadcrumb #extra>` `<BadgeGroup>` vary by module, and Audit Trail / Ledger timelines ALWAYS use `icon-secondary` (`#404040`) for the first/latest circular dot and `icon-tertiary` (`#737373`) for all older dots (`StockSummary.vue` & `ProcurementDashboardView.vue`).

## 1.2.0 — 2026-12-16
- Refined the **QMT Typography Scale & Airy Table Spacing Standard** proportionally across `style.css`, shared components, and all 218 view stylesheets:
  - Scaled `--qmt-font-size-*` and `--qmt-line-height-*` proportionally (`xs: 11px/16px`, `sm: 13px/18px`, `md: 14px/20px`, `lg: 16px/24px`, `xl: 18px/26px`, `2xl: 21px/28px`, `3xl: 26px/34px`, `4xl: 34px/42px`, `5xl: 40px/50px`, `6xl/desk: 48px`, `7xl: 58px`) and synced `--alias-font-size-*` aliases.
  - Trimmed standard control heights proportionally (`--qmt-button-md-height: 36px`, `--qmt-input-sm-height: 36px`, `--qmt-tab-md-height: 36px`, `--qmt-pagination-item-height: 36px`) across `style.css`, `BaseTable.vue`, `BaseTabs.vue`, `UnderlineTabs.vue`, `BasePagination.vue`, and `DynamicSubTable.vue`.
  - Increased global `.erp-table` data cell breathing room (`padding: 10px 16px !important`, `height: 44px !important` minimum row height, `38px` `<th>` header) so tables feel cleaner and less cramped.
  - Replaced hardcoded CSS `font-size` rules across 218 view files (`1,594` CSS rules, skipping `@media print` / `.printable*` blocks) with `--qmt-font-size-*` CSS variables.

## 1.1.0 — 2026-12-15
- Standardized all file and document upload sections across Haleta ERP onto **`<FormFileUpload>`** aligned 1:1 with QMT Team Library **Dropzone** (`3345:4137`) and **File upload item** (`4102:11054`):
  - Added light & dark `--qmt-input-dropzone-*` and `--qmt-input-file-*` tokens to `frontend/src/style.css`.
  - Upgraded `frontend/src/components/FormFileUpload.vue` to support `size="md"` (stacked) and `size="sm"` (single-row), `Default`/`Asterisk`/`Optional` label indicators, all 6 Dropzone states (`Default`, `Hover`, `Drag over`, `Focused`, `Disabled`, `Error` with client-side accept/max-size validation), `File upload item` rows (`Selected`, `Uploading`, `Success`, `Error` with `Eye`/`Download`/`RotateCw`/`Trash2` icon actions), optional image thumbnail preview, and both multi-file (`v-model`) and single-file (`v-model:file-ref`) modes.
  - Replaced ad-hoc file-ref `<FormInput>` fields and custom dropzone `<div>`s across `SupplierQuotationCreate.vue` (`Required Bidder Documents` & Proforma upload), `RfqDetail.vue` (5 upload/attachment modals & inline paper-copy uploader), `SupplierPortalTenderDetail.vue` (compliance doc & sealed bid document), `SupplierPortalWorkspaceView.vue` (document request reply & invoice attachment), `SupplierDetail.vue` (risk event attachment), `SupplierReturnDetail.vue`, `LeaveRequestCreate.vue`, `EmployeeCreate.vue`, and `EntityCreate.vue`.

## 1.0.25 — 2026-12-15
- Consolidated workspace skills vs. instructions layout under `.agents/` and aligned all module schema folder paths (`HR Module Schema/`, `PMS/`, `Procurment Module Schema/`, `Inventory Module Schema/`, `Common Module Schema/`): kept `.agents/skills/` strictly for `qmt-web` and `qmt-figma`, and placed all 10 domain & UI/UX instruction files inside `.agents/instructions/*.instructions.md`.

## 1.0.24 — 2026-12-14
- Codified the **Optional-Only `<BaseCollapsible>` Law** and **Zero Redundant `#header-right` Status Notes Rule**:
  - Updated `MeasureActualCreate.vue`, `MeasureActualDetail.vue`, `ActionPlanCreate.vue`, `ScorecardCreate.vue`, `PerformanceAgreementCreate.vue`, `GoodsReceiptCreate.vue`, `ProcurementClauseCreate.vue`, `SupplierClaimCreate.vue`, `SupplierGuaranteeCreate.vue`, and `SupplierReturnCreate.vue` so required (or conditionally required when active) `<FormRichText>` sections (`Carry Reason`, `Revision Reason`, `Tolerance Exception Note`, `Clause Body`, `Claim Description & Evidence Summary`, `Release Condition`, `Return Justification`) always render **uncollapsed inside normal `.form-card` containers** with `label="..." required`.
  - Removed all redundant `'Optional'`, `'Required'`, `'Added'`, and `'Empty'` `<BaseCollapsible #header-right>` notes across optional collapsible sections, keeping `#header-right` strictly for genuine non-zero attachment counts (`v-if="uploadedFiles.length > 0"`) or real entity status badges.

## 1.0.23 — 2026-12-11
- Replaced the legacy column-2+ Tertiary table text rule with the **Secondary Table Cell Text Law (`#404040` Primary Cell Text Everywhere, `#737373` Strictly for 2nd-Line Subtitles)**:
  - Updated 118 Vue views/components so all primary cell values across every table column render in **Secondary (`var(--alias-color-text-secondary, #404040)`)**, reserving **Tertiary (`var(--alias-color-text-tertiary, #737373)`)** inside table cells strictly for second-line stacked subtitles (`.cell-sub`, `.cell-subtext`, `.col-secondary-desc`, `.qmt-table-sub`), `<MoneyValue />` currency prefixes, and empty-table placeholder cells.
- Enforced the **Search Input `background-primary` Surface Law** across `DashboardLayout.vue` (`.search-wrap`), `BaseTable.vue` (`.search-box-input`), `DynamicSubTable.vue` (`.catalog-search-input`), and 18 custom table filter toolbars (`var(--alias-color-background-primary, #fafafa)` instead of `#ffffff`).
- Completed the **7-Control Topbar Utility Bar** in `DashboardLayout.vue` (and `Home.vue`): `MessageCircleQuestion` Help & Guided Tour dropdown with unread blue dot, `Maximize`/`Minimize` Fullscreen, `Moon`/`Sun` Theme, `Contrast` High-Contrast toggle (`useTheme.ts` `data-contrast="high"`), USA (`flag-us.svg`) / Ethiopian (`flag-et.svg`) flag + `English`/`Amharic` language selector and dropdown options (`iconSrc` on `BaseDropdownMenu`), `CalendarDays` with `GC`/`EC` pill badge synced globally via `useCalendarSystem()` in `dateFormat.ts` & `FormInput.vue`, and `Bell` notifications.

## 1.0.22 — 2026-12-11
- Enforced the **Strict 2-Word `Select [Core Noun]` Dropdown Placeholder Law** and **Crisp Core-Noun Field Label & `2–4` Word Record/Line Naming Law** across all 16 PMS files (`PerformancePeriod*`, `Scorecard*`, `PerformanceAgreement*`, `ActionPlan*`):
  - Replaced all 3-word `<FormSelect>` placeholders (`Select Strategic Plan`, `Select Parent Period`, `Select Parent Scorecard`, `Select Parent Activity`) with strict 2-word core-noun placeholders (`Select Plan`, `Select Period`, `Select Scorecard`, `Select Activity`).
  - Shortened all seeded record names, objective/measure/activity line names, option/badge labels, and approval step titles across `performancePeriodData.ts`, `scorecardData.ts`, `performanceAgreementData.ts`, and `actionPlanData.ts` to crisp `2–3` word names (zero `&` in options/badges, zero verbose sentence titles).
  - Shortened redundant compound field, column, tab, collapsible, and modal labels to crisp core nouns (`Entity`, `Period`, `Type`, `Parent`, `Plan`, `Level`, `Title`, `Unit`, `Scheme`, `Template`, `Group`, `Objective`, `Measure`, `Owner`, `Position`, `Target`, `Details`, `Roles`, `Buckets`, `Scoring`, `Monitoring`, `Implementation`, `Support`).

## 1.0.21 — 2026-12-11
- Codified the **Clean Unfilled Create Form & Intentional Prefill Law** and **Crisp `1–2` Word Section/Collapsible/Tab Naming Law** across all PMS views (`PerformancePeriod*`, `Scorecard*`, `PerformanceAgreement*`, `ActionPlan*`):
  - Cleared arbitrary pre-selected demo FKs, numbers, dates, and `{ value: '', label: 'None (...)' }` rows from Create forms so `<FormSelect>` placeholders (`Select Entity`, `Select Period`, `Select Scorecard`, etc., with `:clearable="true"` on optional selects) and date inputs (`dd-mm-yyyy`) render cleanly on `+ Create`, restricting prefilled values strictly to `<DynamicSubTable>` initial rows and true workload-reducing upstream auto-derivations.
  - Shortened verbose `&`-filled section, tab, collapsible, and CTA titles (`Governance, Adequacy & Monitoring` → `Governance`, `Measurement, Scoring & Cascade Lineage` → `Scoring Details`, `Objectives & Measures` → `Measures`, `Cascade & Assignments` → `Cascading`, `Create Performance Agreement` → `Create Agreement`).

## 1.0.20 — 2026-12-11
- Codified the **Clean Single-Directory Rule (No Redundant Child-Matrix / Calendar Tabs on Operational Directories)**:
  - Removed the redundant `Cascade Matrix` tab from `ScorecardsView.vue` (putting the 4 `<MetricCard>`s bare on `#FAFAFA` canvas above `<AppDataTable>`), keeping child objective alignments and indicator assignments cleanly inside each record's `ScorecardDetail.vue` dossier.
  - Updated `SKILL.md` and `references/schema-to-web.md` so operational workflow directories never invent secondary matrix/calendar tabs when child `[LINE]` tables belong to the parent detail workspace.

## 1.0.19 — 2026-12-10
- Codified the **Concise Table Action Menu Naming Standard** across 79 views (279 action labels across Procurement, HR, and Company Setup) and tightened `BaseDropdownMenu.vue` default `minWidth` from `196px` to `164px` (plus `min-width: 164px; width: max-content` on custom action menus):
  - Shortened redundant entity-echoing table action labels to crisp 1-word verbs (`View`, `Edit`, `Duplicate`, `Submit`, `Issue`, `Confirm`, `Approve`, `Reject`, `Resolve`, `Close`, `Lock`, `Unlock`, `Reopen`, `Suspend`, `Reinstate`, `Revoke`, `Terminate`, `Activate`, `Deactivate`, `Cancel`, `Delete`, `Remove`).
  - Preserved concise 2–3 word qualifiers strictly where disambiguation matters (`Quick Edit` vs `Full Editor`, `New Version`, `Open Invoice`, `Open Match`, `Open GRN`, `Convert to PO`, `Convert to RFQ`, `Close Permanently`, `Raise Amendment`, `Log Risk`).
  - Extended global QMT Action Menu styling in `style.css` to cover legacy HR custom menu containers (`.action-popup-menu`, `.action-dropdown-popup`, `.dropdown-action-menu`, `.more-dropdown-menu`, `.draft-dropdown-menu`).

## 1.0.18 — 2026-12-10
- Codified the **Rounded Action Menu, Calm Separated Lifecycle/Danger Section & Hover-Reveal Standard** across `style.css`, `BaseDropdownMenu.vue`, `TopbarProfileMenu.vue`, `AppSidebar.vue`, `TableFloatingBar.vue`, `BaseTable.vue`, and all custom action menus in Procurement & HR:
  - Softened action menu panels (`--qmt-dropdown-panel-radius: 14px`, `--qmt-dropdown-panel-padding: 6px`, concentric `--qmt-dropdown-item-radius: 8px`).
  - Standardized normal top menu actions (`View`, `Edit`, `Duplicate`, `User Profile`, `Settings`, etc.) to **Secondary text (`#404040`) + Secondary icon (`#404040`)**.
  - Auto-grouped all confirmation-wanting / lifecycle / dangerous actions (`Activate`, `Deactivate`, `Suspend`, `Close`, `Cancel`, `Reject`, `Revoke`, `Delete`, `Logout`) into a single divider-separated bottom section rendering calmly with **Secondary text (`#404040`) + Tertiary icon (`#737373`)** at rest and revealing semantic surface + text + icon color on hover (Error Red for Delete/Cancel/Logout, Warning Amber for Deactivate/Suspend/Close, Success Green for Activate/Restore/Reopen).
  - Updated `TableFloatingBar.vue` so `Delete` (and `Activate`) stays calm at rest and transitions background + text + icon together to Error Red (or Success Green) on hover.

## 1.0.17 — 2026-12-10
- Completed full codebase **QMT Font & Typography Structure Alignment** across `style.css`, `constants/theme.ts`, and 223 `.vue` files:
  - Eliminated all 190 ERP `.font-mono` / `JetBrains Mono` leaks (35 CSS rules + 155 template usages across Procurement, Shared Print components, and HR), replacing them with `var(--qmt-font-family-sans)` (`Inter`) + `.tabular-nums` (preserving `JetBrains Mono` strictly for `code`/`pre`/`kbd`/`samp`, `.qmt-code-*`, and `FormRichText.vue`'s Monospace font picker).
  - Replaced all 55 hardcoded `'Inter', ...` strings with `var(--qmt-font-family-sans)` and fixed the `--qmt-font-line-height-xs` token typo in `style.css` and `BaseTable.vue`.
  - Snapped all 1,896 off-scale/fractional font sizes (`13px`, `12.5px`, `13.5px`, `11.5px`, `11px`, `15px`, `10px`, `10.5px`, `14.5px`, `17px`, `22px`, `28px`, etc.) onto the strict QMT token ladder (`--qmt-font-size-xs` `12px`, `sm` `14px`, `md` `16px`, `lg` `18px`, `xl` `20px`, `2xl` `24px`, `3xl` `32px`), including `.erp-table td` (`14px`), `--qmt-checkbox-*` (`12px`/`14px`), and `--qmt-tab-lg-font-size` (`16px`).
  - Zeroed all 57 non-zero `letter-spacing` overrides to `0`, replaced the 3 invalid intermediate font weights (`450`/`550`) with QMT `500`, and cleared all residual `#262626` text/icon references to Secondary `#404040`.

## 1.0.16 — 2026-12-10
- Refined the **Currency Display Standard (`<MoneyValue />`)**: currency prefixes use Tertiary color (`#737373`) strictly on neutral/dark text (tables, KPI cards, stat pills, metadata); inside colored `<BaseBadge>` variants, `<BaseAlert>` banners (`info`/`success`/`warning`/`error`), and semantically colored amounts (brand/success/warning/error), the currency prefix automatically adopts the section's semantic color (`inherit` at `0.82` opacity via `--qmt-money-currency-color`) while remaining smaller (`0.8em`).

## 1.0.15 — 2026-12-10
- Codified the **Unique Row Picker Law (`unique: true` + `getRowOptions`)** in `DynamicSubTable.vue`: non-repeatable `select` columns across all Procurement sub-tables automatically exclude options already selected in other rows (both inline and in `#expand-modal`) instead of showing duplicates and displaying error banners.
- Codified the **Inline Row Errors vs. Document/Section-Wide Alerts Law**: added native `error` / `warning` inline cell feedback to `DynamicTableColumn` in `DynamicSubTable.vue`, removed duplicate-row and line-level `<BaseAlert>` banners above tables (`RfqCreate`, `DemandConsolidationCreate`, `AwardRecommendationCreate`, `SupplierPortalDeliveryNoticeCreate`, `SupplierPortalPriceListCreate`), and reserved `<BaseAlert>` strictly for document-wide or section-wide aggregate issues.

## 1.0.14 — 2026-12-10
- Codified the **Strict Table Left-Alignment Law**: ALL table data columns (`DynamicSubTable`, `AppDataTable`, detail tables, and chart tables) — including numbers, quantities, and monetary amounts — MUST align left (`text-align: left`), NEVER right (`align: 'right'`, `.th-right`, `.td-right`, `.td-num { text-align: right }`). Enforced left alignment at the component level inside `DynamicSubTable.vue`.
- Codified the **Currency Display Standard (`<MoneyValue />`)**: introduced `MoneyValue.vue` (registered globally in `main.ts`) + `utils/currencyFormat.ts` and integrated it into `MetricCard.vue`, `DynamicSubTable.vue`, and all Procurement monetary cells so currency codes/symbols ALWAYS appear **in front** of amounts in **Tertiary color (`#737373`)** and a **smaller font (`0.8em`, baseline-aligned)**. Fixed trailing-currency formatters (`goodsReceiptData.ts`, `procurementApprovalRouteData.ts`, `procurementAssignmentRuleData.ts`, `procurementApprovalDelegationData.ts`).

## 1.0.13 — 2026-12-10
- Upgraded `<FormInput type="date" />` with the **Left Calendar Icon + Right Per-Input `GC` / `EC` Switch Button** standard (backed by exact Julian Day Number Gregorian ↔ Ethiopian Calendar conversion in `utils/dateFormat.ts`, including 13th month *Pagume* 5/6 leap-year handling, while keeping canonical ISO `YYYY-MM-DD` on `v-model` across all forms).

## 1.0.12 — 2026-12-10
- Codified the **Common Top-Anchored Working Modal Standard**: defined global `--qmt-modal-top-offset` (`clamp(48px, 7vh, 72px)`), `--qmt-modal-bottom-offset` (`40px`), and `--qmt-modal-max-height` tokens in `style.css` and applied them across `QuickCreateModal`, `DynamicTableModal`, `DynamicSubTable` multi-select modal, and all working modals across Procurement and HR so modals share one fixed header horizon, stretch smoothly downward as content grows, and scroll internally once capped. Kept `<DeleteConfirmModal>` vertically centered for short destructive confirmations.

## 1.0.11 — 2026-12-10
- Codified the **Clean Expanded Row Modal Law (`#expand-modal` / `<DynamicTableModal>`)**: expanded row detail modals MUST contain strictly the row's form fields (inputs, selects, checkboxes, textareas) — NEVER `<BaseAlert>` banners, info/debit callouts, or computed metric/summary strips. Use inline field `:error` for row-level validation and keep aggregate alerts on the parent sub-table card.

## 1.0.10 — 2026-12-10
- Codified the **Unified Checkbox Standard** across pages, modals, and table columns:
  - Tightened `<FormCheckbox>` typography tokens (`--qmt-checkbox-sm-font: 12.5px / 18px`, `--qmt-checkbox-sm-supporting-font: 11.5px / 16px`, `--qmt-checkbox-md-font: 13.5px / 20px`, `--qmt-checkbox-md-supporting-font: 12px / 17px`, `--qmt-checkbox-box-offset: 1px`) and required concise Title + Description pairs on all page/modal checkboxes (splitting long parenthetical/em-dash labels cleanly into `label` + `description`).
  - Replaced pill toggle switches in table columns (`DynamicSubTable`, `TableToggleCell`, and inline `<td>` boolean columns) with `<FormCheckbox size="sm" />` paired with the `Yes` / `No` label (`type: 'checkbox'`), keeping `Yes`/`No` while aligning table columns visually with modals and pages.

## 1.0.9 — 2026-12-10
- Codified the **3-Column Form Grid & Section Splitting Law**: all full-page Create/Edit forms use 3 inputs per row (`repeat(3, minmax(0, 1fr))`), splitting high-field forms cleanly into Core Card 1 + Important Secondary Card 2+ (uncollapsed) + Optional/Secondary `<BaseCollapsible :default-open="false">` sections.
- Codified the **`SaveStateBadge` Create vs. Edit vs. Draft Law**: Create New starts `Not Saved` (`isSaved = false`); Save Draft or Edit of an existing draft shows `Draft Saved`; Save/Submit or Edit of an existing non-draft shows `Saved`; Edit hydration must be guarded so deep watchers never clobber `isSaved = true`.
- Codified the **Unified DynamicSubTable Header & White Outlined Stat Pill Law**: every `<DynamicSubTable>` section card requires BOTH a Title (`16px` SemiBold) and Description (`13px` Regular) on the left, paired with a consistent white/outlined stat box (`#ffffff` background, `1px solid #e5e5e5` outline, `#737373` label, `#404040` SemiBold `.tabular-nums` value) on the top-right—never blue/gray background pills or bare unoutlined text.

## 1.0.8 — 2026-12-10
- Codified the **Breadcrumb Default Lifecycle vs. In-Alert Action Button Law** across `SKILL.md` and `references/components-and-tables.md`: top-right breadcrumb bars on detail views hold **only** the document's own default next lifecycle progression actions (plus `MoreVertical`); any alert-related, remediation, or linked-document button (`Open SIA-...`, `Raise Improvement Action`, `Open APH-...`, `Open IM-...`, `Open Source GRN`, `Open Purchase Order`, etc.) MUST live strictly inside `<BaseAlert #button>` (or inline hero metadata links), never in the breadcrumb bar.

## 1.0.7 — 2026-12-10
- Codified the **Full-Page Create/Edit Narrative Rich Text Placement Law** across `SKILL.md` and `references/components-and-tables.md`: every header-level long-text field (`notes`, `description`, `release_condition`, `justification`, `terms`, `exception_note`) on full-page Create/Edit views MUST use `<FormRichText>` inside a collapsed-by-default `<BaseCollapsible :default-open="false" radius="md">` (auto-expanding on validation error if required), never a raw `<FormTextarea>` inside `.form-card`. Reserved `<FormTextarea>` strictly for compact modals (`QuickCreateModal`, `#expand-modal`) and inline chat/Q&A composers.

## 1.0.6 — 2026-12-10
- Codified the **Search & Form Input Placeholder Standard** across `SKILL.md` and `references/components-and-tables.md`: directory `searchPlaceholder` strictly uses the concise singular formula `Search [entity]...` (never comma-separated field lists); `<FormInput>`, `<FormTextarea>`, and `<FormRichText>` carry zero placeholders; `<FormSelect>` uses Title Case `Select [Core Noun]` (or `All [Plural]` in `#filter-panel`).
- Reinforced the **In-Card `<BaseAlert>` Placement Law**: persistent alert banners must always be nested inside their owning `.detail-card`, `.form-card`, modal, or section card — never floated bare on the `#FAFAFA` canvas.

## 1.0.5 — 2026-12-09
- Codified the **DynamicSubTable Default Initial Row Law** across `SKILL.md` and `references/components-and-tables.md`: every `<DynamicSubTable>` MUST pass `:default-initial-row="true"` and initialize with at least 1 default/example row (filtering untouched blank optional rows cleanly on save); never pass `:default-initial-row="false"` or render empty sub-tables.
- Updated `references/components-and-tables.md` table column styling note from `.font-mono` to `.tabular-nums` (QMT `Inter`) with Tertiary (`#737373`) standard columns.

## 1.0.4 — 2026-12-09
- Codified the **Table Column Text Color Hierarchy**: first (lead) column primary text uses **Secondary (`#404040`)** while all subsequent standard data columns (and lead subtitles) use **Tertiary (`#737373`)**, reserving Secondary outside column 1 only for rare exceptional anchor cells (such as a final monetary total).

## 1.0.3 — 2026-12-09
- Codified the **Common Full-Width Page Layout & Spacing Standard**: `DashboardLayout.vue` owns outer page padding (`20px 24px 32px 24px`); every list, create, and detail root must stay full-width (`gap: 20px`, zero `max-width` / `margin: 0 auto`); cards & collapsibles standardized to `12px` radius, `24px` padding, `20px` form grid gaps, and `16px` KPI grid gaps.
- Standardized **QMT `Inter` Everywhere + `tabular-nums`**: removed `.font-mono` / `ui-monospace` from ERP tables, document numbers, and dossiers so all screens share unified `Inter` typography.
- Codified **Directory Table Action & Floating Bar Hygiene**: integrated lead checkbox inside `th-lead`/`td-lead`, centered borderless `32×32` `.btn-action-dots` (`<MoreVertical :size="18" />`) instead of `<AppButton>` inside `td-actions`, removed `Print`/`Refresh`/`Change Status` clutter from directory row menus, and required explicit `:show` + disabling unused buttons on `<TableFloatingBar>` plus async options-object `useConfirmDelete()` calls.

## 1.0.2 — 2026-12-09
- Documented exact `<MetricCard>` props (`label`, `value`, `subtext`, `:icon`, `:show-menu="false"` — never `title`/`subtitle`) and exact `<AppDataTable>` prop/slot contract (`v-model:searchQuery`, `:totalEntries`, `:filterCount`, `#filter-panel`).
- Enforced native `count` badge pill usage on `<BaseTabs>` / `<UnderlineTabs>` (never putting `(N)` or `, N` in `tab.label`) and `<UnderlineTabs>` for secondary in-card tabs.
- Clarified transparent-canvas `Activity Log` specification (no white card wrapper, `20px` SemiBold header, both `Filter` & `MoreVertical` `size="md"`, `16px` Regular text with inline date) and short `2–4` word table/badge labels.

## 1.0.1 — 2026-12-09
- Codified the **Zero Section Titles & Descriptions on Create Form Cards** rule across `SKILL.md` and `references/schema-to-web.md` (normal Create/Edit form cards omit section headings and descriptions; only `<BaseCollapsible>` carries a title-only header, `<DynamicSubTable>` sections may occasionally include a title/description, and rare unavoidable labels inside create cards are limited to small tertiary text with no description).

## 1.0.0 — 2026-12-07
- Initial release consolidating Haleta ERP Vue 3 Web instructions, `haleta-ui-ux-craft` design taste, QMT typography (`Inter` + `JetBrains Mono`) and dark-mode semantic CSS tokens, QMT component/table specifications, and SQL schema-to-Web representation rules.
- Added [schema-to-web.md](references/schema-to-web.md) and [components-and-tables.md](references/components-and-tables.md).
- Added self-updating semantic versioning protocol (`PATCH` / `MINOR` / `MAJOR`).
