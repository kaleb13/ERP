# Haleta ERP — Canonical Component Catalog

> **Single source of truth for AI agents & developers.**
> Check this file before creating any new component or choosing between overlapping names.
> Barrel export: [`./index.ts`](./index.ts) (preferred for discovering exports; direct path imports remain valid across existing views).

---

## Figma ↔ Web Scale Mapping (Do Not Mix)

| Scope | Source of Truth | Scale | Notes |
| --- | --- | --- | --- |
| **Global ERP UI** | `frontend/src/style.css` (`--qmt-font-size-*`) | `xs: 11px/16px` · `sm: 13px/18px` · `md: 14px/20px` · `lg: 16px/24px` · `xl: 18px/26px` | Used by tables, buttons, badges, cards, page headers. Do **not** mutate these globally. |
| **Sidebar** | `navigation/AppSidebar.vue` | Min **`13px`** (`sm`) · Max **`14px`** (`md`) | Module title trigger is `14px`; nav items, headers, badges, switcher, footer are `13px`. |
| **Input Family** | Figma `5274:6434` (`--qmt-input-*`) | `sm: 40px` (`12px` px) · **`md` (default): `44px`** (`14px` px) · `lg: 48px` (`16px` px) | Input-scoped label `14/20 600`, value `16/24 400` (`#404040`), hint `12/18 400`, icon `20px`, help `16px`. |
| **Darkest Text/Icon** | `AGENTS.md` | `#404040` (`--alias-color-text-secondary`) | `#262626` is strictly reserved for dark-mode surfaces/borders. |

---

## Canonical Component Picker (1 Preferred Component per Job)

### 1. Forms & Inputs (`forms/`)
| Need | Use (Canonical) | Do NOT Use / Alias Note | Key Props |
| --- | --- | --- | --- |
| Single-line text, email, url, tel, password, number, date | **`FormInput`** | Never raw `<input>` | `size="sm\|md\|lg"` (`md` default), `type`, `required`, `optional`, `requiredIndicator`, `readonly`, `loading`, `stepper="chevrons\|split"` (number), `helpIcon`, `hint`, `error` |
| Closed enum / lookup / FK dropdown (single or multi) | **`FormSelect`** | Never raw `<select>` or for Entity selection | `size`, `options`, `multiple`, `searchable`, `clearable`, `readonly`, `loading`, `hint`, `hintTone="info"` (info icon, same grey: what this choice opened elsewhere), `variant="default\|cell"` |
| Operating entity / branch / outlet selector (Slot 1) | **`FormEntitySelect`** | Never flat `FormSelect` for entities; always Slot 1 | `size`, `multiple`, `options` / `data`, `clearable`, `permissionMode`, `allowedEntities`, `ignorePermissionLock` |
| Hierarchical tree selector (Group → Entity → Branch → Outlet) | **`FormTreeSelect`** | Use `FormEntitySelect` when picking operating entities | `data`, `selectionMode="single\|multiple"`, `presentation="dropdown\|popover\|panel"`, `cascade`, `confirm`, `searchable` |
| Searchable selector with inline create / server search | **`FormCombobox`** | Not for closed enums (use `FormSelect`) | `size`, `options`, `filter` (`false` for server search), `loading`, `readonly`, `@create`, `@search` |
| Header-level narrative / description on full-page Create/Edit | **`FormRichText`** | Never `FormTextarea` on full-page Create/Edit | `placeholder=""`, `:max-length="5000"` |
| Short multi-line notes in modals, drawers, chat | **`FormTextarea`** | Not for master Create form descriptions | `size`, `rows` (`4` default), `autoResize`, `maxLength`, `showCount`, `readonly` |
| Boolean field in a form | **`FormCheckbox`** | Standalone flags stay bare (NO border/background box); never raw `<input type="checkbox">` | `size="sm\|md"`, `label`, `description`, `indeterminate` |
| Conditional expandable checkbox card | **`FormCheckboxCard`** | ONLY when checkbox expands/collapses nested child fields; ALWAYS `align-items: start` on multi-column grids | `expandWhenChecked` (`true` default), `#default` slot required |
| Same records as table **and** cards | **`AppDataTable`** with `v-model:view` + `#cards` slot (renders primary **`BaseTabs`**) | One toolbar for both views; never a new switch control or a separate card-view search bar | `tables/AppDataTable.vue` |
| Boolean shown on a page or in a table (`Yes`/`No`); instant UI preference | **`FormToggle`** | Read-only values use `disabled`; never in Create/Edit form fields | `modelValue`, `label` |
| Radio group option | **`FormRadio`** | — | `modelValue`, `value`, `label` |
| Person photo or record logo (round preview + upload) | **`PhotoUpload`** | Never a custom avatar/logo uploader or a dropzone for a photo | `v-model` (data URL), `button-label`, `@selected` (file name) |
| File upload dropzone & file item list | **`FormFileUpload`** | Never ad-hoc file-ref inputs or custom dropzones | `size="md\|sm"` (`md` default), `single`, `accept`, `maxSizeMb` |
| Calendar / date-range / datetime / quick-action popover | **`CalendarPopover`** | Never OS native date pickers (wired into `FormInput type="date"`) | Figma `3559:10554`: `variant="basic\|basic-range\|two-month-range\|month-time\|month-time-stepper\|month-quick-action"`, `calendarSystem="GC\|EC"`, `rangeValue`, `@save`, `@clear` |
| Slider bar (low-level track + thumbs) | **`SliderBar`** | Never raw `<input type="range">` | Figma `5561:179`: `type="single\|range"`, `size="md\|sm"`, `min`, `max`, `step`, `disabled` |
| Labeled slider with header / tooltip / bottom values & marks | **`FormSlider`** | Never bespoke range + badge rows | Figma `5562:1306`: `valuePosition="header\|tooltip\|bottom\|none"`, `showMarks`, `marks`, `supportingText`, `formatValue`, `unit` |
| Color picker | **`FormColorPicker`** | — | — |
| Clear / Undo button pair for Create/Edit forms | **`FormClearUndoButton`** | Pair with `useEditUndo()` | — |
| Email-first core user lookup + inline create | **`UserEmailLookup`** | — | `size`, `variant="default\|cell"`, `readonly`, `required`, `optional` |

### 2. Buttons, Badges, Alerts & UI Primitives (`ui/`)
| Need | Use (Canonical) | Do NOT Use / Alias Note | Key Props |
| --- | --- | --- | --- |
| Primary / secondary / tertiary / error / success button | **`BaseButton`** | **`AppButton` is a wrapper alias** — prefer `BaseButton` in new code | `variant`, `size="xs\|sm\|md\|lg\|xl"`, `iconOnly`, `loading` |
| Status / state / category pill | **`BaseBadge`** | Never `.status-pill` / `.status-dot` | **Always `:color="..."`**, NEVER `:variant="..."`. `gray` = inactive only |
| Compound / callout badge with message & arrow | **`BadgeGroup`** | — | Place far right in `<AppBreadcrumb #extra>` on dashboards |
| Info / warning / error / success / policy banner | **`BaseAlert`** | Never raw alert `<div>` boxes | `type="subtle\|outline"`, `status="default\|info\|success\|warning\|error"`, `#button` slot |
| Collapsible optional section | **`BaseCollapsible`** | Never hide required fields inside | `chevronPosition="inline"`, `:default-open="false"`, `flush` (for tables), title only |
| Activity Log on detail pages (`10679:31692`) | **`ActivityLogSection`** | Never wrap it in a card, collapse it or hide it when empty | `:entries` |
| Currency amount (`ETB 12,500.00`) | **`MoneyValue`** | Never trailing `12,500.00 ETB` | `:value` / `:amount`, `:currency` |
| KPI metric card | **`MetricCard`** | — | Bare on canvas only when nothing sits above except breadcrumb. A card that filters the table below takes `clickable` and `:selected` |
| Unsaved / Draft / Saved pill | **`SaveStateBadge`** | Seal inside `<AppBreadcrumb #badge>` | `isSaved`, `isDraft` |
| Avatar / stacked avatars | **`BaseAvatar`**, **`AvatarGroup`** | — | — |
| Tooltip | **`BaseTooltip`** | Never native `title` or bespoke `.th-dark-tooltip` | Figma `3345:33314` / `3345:33475`: `theme="dark\|light"`, `supportingText`, `placement`, `arrow`, `arrowAlign="center\|start\|end"`, `showButton`, `block`, `@action` |
| Column-visibility icon | **`IconColumnSolid`** | No arbitrary UI SVGs | — |
| Insights carousel / parked draft / star rating | **`InsightsCarouselCard`**, **`ParkedDraftBanner`**, **`StarRating`** | — | — |
| Read-only progress bar (tables, detail pages) | **`ProgressBar`** | Never hand-made track and fill divs | `value` (0 to 100), `caption`, `ariaLabel`; for shares of work done, never for an activity's result (plain text) |
| Stacked 100% / `score_max` weight & block effective-share bar | **`WeightAllocationBar`** | Never ad-hoc percentage progress divs | `segments`, `targetTotal`, `unit`, `helperNote` |

### 3. Tables (`tables/`)
| Need | Use (Canonical) | Do NOT Use / Alias Note | Key Props |
| --- | --- | --- | --- |
| Directory listing page table (full toolbar + pagination + floating bar) | **`AppDataTable`** | — | `searchPlaceholder="Search [entity]..."`, `#actions`, `#filter-panel` |
| Low-level table shell (custom embedded tables) | **`BaseTable`** | Use `AppDataTable` for directories | — |
| 1:N inline editable child lines inside Create/Edit forms | **`DynamicSubTable`** | Bottom CTA must stay **`+ Add Row`** | Opens empty (no seeded row), `unique: true` on non-dup selects |
| `1:N` line with its own child lines (tree / sub-rows, Figma `14039:18313`) | **`DynamicSubTable` `:is-child-row`** | A second table or card per parent, or a page building its own tree state | One flat `v-model` where each child follows its parent. `:child-row-factory` adds the `+` sub-row button (leave it out when the sub-rows are given), `child-label`, `:row-number-start` for paged lists |
| Self-referencing `parent_id` tree-row & leaf-vs-group lead cell | **`HierarchyLeadCell`** | Pair with `hierarchyRows.ts` inside `<DynamicSubTable #cell-*>` | `isChild`, `isGroupHeader`, `expanded`, `@toggle` (chevron expand / collapse on parent rows), `groupHint`, `canAddChild`, `@add-child` |
| Expanded row detail modal | **`DynamicTableModal`** | No `<BaseAlert>` or summary strips inside | — |
| Bulk selection floating bar | **`TableFloatingBar`** | Explicitly hide unused default buttons | `:show="selectedRowIds.length > 0"` |
| Pagination | **`BasePagination`** | — | — |

### 4. Navigation (`navigation/`)
| Need | Use (Canonical) | Notes |
| --- | --- | --- |
| Page breadcrumb (transparent canvas) | **`AppBreadcrumb`** | `#badge` for status, `#extra` for dashboard `BadgeGroup`. Zero back buttons. |
| App sidebar | **`AppSidebar`** | `13px`–`14px` font scale |
| Sidebar/profile nav item | **`BaseNavItem`** | Shared with `TopbarProfileMenu` |
| Primary tabs | **`BaseTabs`** | Pass numeric counts via `count` prop (never `(5)` in `label`) |
| Secondary / flush underline tabs | **`UnderlineTabs`** | Pass numeric counts via `count` prop |
| Topbar popovers | **`GlobalSearchPopover`**, **`TopbarNotificationMenu`**, **`TopbarProfileMenu`** | — |

### 5. Overlays (`overlays/`)
| Need | Use (Canonical) | Notes |
| --- | --- | --- |
| Centered working modal | **`BaseModal`** | Top-anchored working layout |
| `<= 10` required-field quick create modal (flat & `1:N` parents) | **`QuickCreateModal`** | Compact `#fafafa` footer, `size="sm"` buttons, `Expand Full Form` (`route.query` carry-over to `2+` tab `*Create.vue`); zero `DynamicSubTable` inside modal |
| Right inspection drawer / bottom contextual Create drawer | **`BaseDrawer`** | `position="right"` (includes top-right `Printer` Print & `Download` icon buttons left of `×` Close by default) or `position="bottom" :show-full-form="true"` |
| Dropdown / kebab menu | **`BaseDropdownMenu`** | `14px` panel radius, separated calm lifecycle/danger bottom section |
| Confirmations & transitions | **`DeleteConfirmModal`**, **`UnsavedChangesModal`**, **`StatusTransitionModal`**, **`PrintPreviewDrawer`** | Use `await confirmDelete({ entityType, entityName, count })` |

### 6. Feedback (`feedback/`), Workflow (`workflow/`), Charts (`charts/`)
- **Feedback:** `BaseToast`, `BaseToaster` (always via `useToast()` — never inline `.toast-bar`), `AppLoadingOverlay`, `HaletaLoader`, `FloatingHelpButton`, `ProblemChecklist` (problems found on Save or Submit, as links to their inputs; use with `useProblemChecklist()`), `NewFeatureHint`, `RouteErrorBoundary`.
- **Help (`help/`):** `HelpBottomDrawer` (contextual slide-up bottom help drawer mounted once in `DashboardLayout.vue`, driven by `useHelpCenter()`), `HelpCenterContent` (shared RFQ-spotlight-style hero banner, sliding tips, inline SVG illustrations, walkthrough, shortcuts, and FAQ accordions reused on `/help`).
- **Workflow:** `ApprovalWorkflowRail` (Archetype 1 right rail, `PanelLeft` collapse icon), `BaseStepper`.
- **Charts:** `BarChart`, `LineChart`, `PieChart`, `ChartLegend`, `ChartTooltip` (also exported from `charts/index.ts`).

---

## Mega-View Decomposition Roadmap (Optional Follow-Up)

These views exceed `3,500` lines — extract section/modal/drawer subcomponents into `views/<module>/components/` one PR at a time (do **not** big-bang refactor without browser verification):

1. `views/procurement/RfqDetail.vue` (`7,594` lines — `3,088` lines of scoped CSS extracted to `rfqDetail.css`):
   - Lines `3842–4037`: Stage 1 Setup → `RfqStageSetup.vue`
   - Lines `4038–4438`: Stage 2 Bidding → `RfqStageBidding.vue`
   - Lines `4439–4689`: Stage 3 Opening → `RfqStageOpening.vue`
   - Lines `4690–4965`: Stage 4 Evaluation → `RfqStageEvaluation.vue`
   - Lines `4966–5213`: Stage 5 Award & Outcome → `RfqStageAward.vue`
   - Lines `5214–7592`: Drawers & modals → `RfqInspectors.vue` / per-drawer files
2. `views/hr/EmployeeCreate.vue` (`5,830` lines)
3. `views/procurement/SupplierPortalWorkspaceView.vue` (`4,422` lines)
4. `views/procurement/ProcurementRoutingRulesView.vue` (`3,894` lines)
5. `views/hr/EmployeeProfile.vue` (`3,556` lines)
