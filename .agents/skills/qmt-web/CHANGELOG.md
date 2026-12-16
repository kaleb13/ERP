# QMT Web Skill Changelog (`/qmt-web`)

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
