import { ref, watch } from 'vue';
import { frameworksStore as d1FrameworksStore } from './d1/pmsFrameworkData';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import {
  pmsEntitiesCatalog,
  pmsFrameworksCatalog,
  getEntityById,
  periodTypeOptions,
  getPeriodTypeLabel,
  type PerformancePeriodType
} from './performancePeriodData';
import {
  lookupValueStatusOptions,
  getShareStatusLabel,
  getShareStatusBadgeColor,
  type LookupValueStatus
} from './ratingScaleData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.1 — PERFORMANCE FRAMEWORKS (`PerformanceFramework` [REF] Shell)
// Authoritative SQL: PMS/hr_pms-v9.sql (lines 448–520)
//
// D1 HANDOFF NOTE (Tasks S1 & S2):
// - Minimal host shell for `/pms/frameworks` (list, create/edit, detail) created
//   so D3's `AchievementBand [LINE]` tab (`AchievementBandsTab.vue`) can run and
//   be verified end-to-end without waiting on S1/S2.
// - D1 can extend `PerformanceFrameworkRecord` with full feature flags / directive
//   fields and plug `Perspective [LINE]` & `ScorecardLevel [LINE]` tabs directly
//   into `PerformanceFrameworkCreate.vue` and `PerformanceFrameworkDetail.vue`.
// ═════════════════════════════════════════════════════════════════════════════

export type FrameworkType =
  | 'balanced_scorecard'
  | 'results_based'
  | 'kpi'
  | 'okr'
  | 'hybrid';

export type MeasureScoringMethod =
  | 'linear'
  | 'capped_linear'
  | 'tiered'
  | 'binary'
  | 'milestone'
  | 'qualitative'
  | 'banded_level'
  | 'exact_target'
  | 'range_tolerance';

export type FrameworkPublicationState =
  | 'draft'
  | 'pending_approval'
  | 'published'
  | 'superseded';

export interface PerformanceFrameworkRecord {
  id: number;
  uuid: string;
  code: string;
  name: string;
  description: string | null;
  framework_type_lookup_value_id: FrameworkType;
  entity_id: number | null;
  version: number;
  effective_from: string;
  effective_to: string | null;
  locked_at: string | null;
  has_period_scorecards: boolean;
  publication_state_lookup_value_id: FrameworkPublicationState;
  evaluation_period_type_lookup_value_id: PerformancePeriodType;
  default_scoring_method_lookup_value_id: MeasureScoringMethod;
  score_max: number;
  is_system: boolean;
  status_lookup_value_id: LookupValueStatus;
  state: 'active' | 'inactive';
}

export const frameworkTypeOptions: Array<{ value: FrameworkType; label: string }> = [
  { value: 'balanced_scorecard', label: 'Balanced Scorecard' },
  { value: 'results_based', label: 'Results-Based' },
  { value: 'kpi', label: 'KPI' },
  { value: 'okr', label: 'OKR' },
  { value: 'hybrid', label: 'Hybrid' }
];

export const measureScoringMethodOptions: Array<{ value: MeasureScoringMethod; label: string }> = [
  { value: 'banded_level', label: 'Banded Level' },
  { value: 'capped_linear', label: 'Capped Linear' },
  { value: 'tiered', label: 'Tiered' },
  { value: 'linear', label: 'Linear' },
  { value: 'binary', label: 'Binary' },
  { value: 'milestone', label: 'Milestone' },
  { value: 'qualitative', label: 'Qualitative' },
  { value: 'exact_target', label: 'Exact Target' },
  { value: 'range_tolerance', label: 'Range Tolerance' }
];

export const frameworkPublicationStateOptions: Array<{
  value: FrameworkPublicationState;
  label: string;
}> = [
  { value: 'draft', label: 'Draft' },
  { value: 'pending_approval', label: 'Pending Approval' },
  { value: 'published', label: 'Published' },
  { value: 'superseded', label: 'Superseded' }
];

export function getFrameworkTypeLabel(type: FrameworkType): string {
  return frameworkTypeOptions.find((o) => o.value === type)?.label ?? type;
}

export function getFrameworkTypeBadgeColor(type: FrameworkType): BadgeColor {
  switch (type) {
    case 'balanced_scorecard':
      return 'primary';
    case 'results_based':
      return 'purple';
    case 'kpi':
      return 'blue';
    case 'okr':
      return 'indigo';
    case 'hybrid':
      return 'warning';
  }
}

export function getScoringMethodLabel(method: MeasureScoringMethod): string {
  return measureScoringMethodOptions.find((o) => o.value === method)?.label ?? method;
}

export function getScoringMethodBadgeColor(method: MeasureScoringMethod): BadgeColor {
  switch (method) {
    case 'banded_level':
      return 'indigo';
    case 'capped_linear':
      return 'primary';
    case 'tiered':
      return 'purple';
    default:
      return 'blue';
  }
}

export function getPublicationStateLabel(pubState: FrameworkPublicationState): string {
  return frameworkPublicationStateOptions.find((o) => o.value === pubState)?.label ?? pubState;
}

export function getPublicationStateBadgeColor(pubState: FrameworkPublicationState): BadgeColor {
  switch (pubState) {
    case 'published':
      return 'success';
    case 'pending_approval':
      return 'warning';
    case 'superseded':
      return 'purple';
    case 'draft':
    default:
      return 'blue';
  }
}

export function getFrameworkScopeLabel(entityId: number | null): string {
  if (entityId === null) return 'Platform Seed';
  return getEntityById(entityId)?.name ?? `Entity #${entityId}`;
}

export const performanceFrameworksStore = ref<PerformanceFrameworkRecord[]>([
  {
    id: 7,
    uuid: 'fw-et-directive-404-v1',
    code: 'ET_DIRECTIVE_404',
    name: 'Directive 404 Seed',
    description:
      'Platform Directive 404 Balanced Scorecard seed governing public-service consequence rules, front-runner awards, and 3-tier civil-service appeals.',
    framework_type_lookup_value_id: 'balanced_scorecard',
    entity_id: null,
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    locked_at: null,
    has_period_scorecards: false,
    publication_state_lookup_value_id: 'draft',
    evaluation_period_type_lookup_value_id: 'half_year',
    default_scoring_method_lookup_value_id: 'capped_linear',
    score_max: 100,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 6,
    uuid: 'fw-dimensional-bsc-v2',
    code: 'DIMENSIONAL_BSC',
    name: 'Dimensional BSC',
    description:
      'Updated Dimensional Balanced Scorecard rulebook converting measure achievement percentages into discrete level points.',
    framework_type_lookup_value_id: 'balanced_scorecard',
    entity_id: null,
    version: 2,
    effective_from: '2026-07-08',
    effective_to: null,
    locked_at: null,
    has_period_scorecards: false,
    publication_state_lookup_value_id: 'draft',
    evaluation_period_type_lookup_value_id: 'half_year',
    default_scoring_method_lookup_value_id: 'banded_level',
    score_max: 100,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 5,
    uuid: 'fw-dimensional-bsc-v1',
    code: 'DIMENSIONAL_BSC',
    name: 'Dimensional BSC',
    description:
      'Prior fiscal-year Dimensional BSC version locked by active period scorecards (84.00% top threshold).',
    framework_type_lookup_value_id: 'balanced_scorecard',
    entity_id: null,
    version: 1,
    effective_from: '2025-07-08',
    effective_to: '2026-07-07',
    locked_at: '2025-07-08',
    has_period_scorecards: true,
    publication_state_lookup_value_id: 'superseded',
    evaluation_period_type_lookup_value_id: 'half_year',
    default_scoring_method_lookup_value_id: 'banded_level',
    score_max: 100,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 1,
    uuid: 'fw-ftb-404-v1',
    code: 'FTB_404',
    name: 'Directive 404 BSC',
    description:
      'Civil-service Balanced Scorecard rulebook implementing Directive 404 with half-year evaluation cycles.',
    framework_type_lookup_value_id: 'balanced_scorecard',
    entity_id: 20,
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    locked_at: '2026-07-08',
    has_period_scorecards: true,
    publication_state_lookup_value_id: 'published',
    evaluation_period_type_lookup_value_id: 'half_year',
    default_scoring_method_lookup_value_id: 'capped_linear',
    score_max: 100,
    is_system: false,
    status_lookup_value_id: 'ACCEPT_FOR_THIS',
    state: 'active'
  },
  {
    id: 2,
    uuid: 'fw-corporate-bsc-v1',
    code: 'CORPORATE_BSC',
    name: 'Corporate BSC',
    description:
      'Enterprise Balanced Scorecard framework for commercial groups running annual evaluation cycles.',
    framework_type_lookup_value_id: 'balanced_scorecard',
    entity_id: null,
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    locked_at: '2026-07-08',
    has_period_scorecards: true,
    publication_state_lookup_value_id: 'published',
    evaluation_period_type_lookup_value_id: 'annual',
    default_scoring_method_lookup_value_id: 'tiered',
    score_max: 100,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'fw-rbm-logframe-v1',
    code: 'RBM_LOGFRAME',
    name: 'Results LogFrame',
    description:
      'Results-Based Management logical framework for programme and NGO impact tracking.',
    framework_type_lookup_value_id: 'results_based',
    entity_id: null,
    version: 1,
    effective_from: '2026-01-01',
    effective_to: null,
    locked_at: '2026-01-01',
    has_period_scorecards: true,
    publication_state_lookup_value_id: 'published',
    evaluation_period_type_lookup_value_id: 'annual',
    default_scoring_method_lookup_value_id: 'linear',
    score_max: 100,
    is_system: true,
    status_lookup_value_id: 'ACCEPT_FOR_ALL',
    state: 'active'
  },
  {
    id: 4,
    uuid: 'fw-simple-kpi-v1',
    code: 'SIMPLE_KPI',
    name: 'Simple KPI',
    description:
      'Lightweight flat KPI framework for teams without perspectives or complex cascading.',
    framework_type_lookup_value_id: 'kpi',
    entity_id: null,
    version: 1,
    effective_from: '2026-07-08',
    effective_to: null,
    locked_at: null,
    has_period_scorecards: false,
    publication_state_lookup_value_id: 'draft',
    evaluation_period_type_lookup_value_id: 'annual',
    default_scoring_method_lookup_value_id: 'linear',
    score_max: 100,
    is_system: true,
    status_lookup_value_id: 'PENDING',
    state: 'active'
  }
]);

/**
 * Per hr_pms-v9.sql (lines 460, 728):
 * A framework version locks once a period on it leaves draft or any period scorecard exists.
 * Editing its lines (`AchievementBand`, `Perspective`, `ScorecardLevel`, etc.) then requires
 * creating a new framework version.
 */
export function isFrameworkVersionLocked(fw: PerformanceFrameworkRecord | null | undefined): boolean {
  if (!fw) return false;
  if (fw.locked_at !== null || fw.has_period_scorecards) return true;
  if (
    fw.publication_state_lookup_value_id === 'published' ||
    fw.publication_state_lookup_value_id === 'superseded'
  ) {
    return true;
  }
  return false;
}

export function syncSharedFrameworksCatalog(): void {
  const existingById = new Map(pmsFrameworksCatalog.value.map((f) => [f.id, f]));
  pmsFrameworksCatalog.value = performanceFrameworksStore.value.map((fw) => {
    const prev = existingById.get(fw.id);
    return {
      id: fw.id,
      code: fw.code,
      name: `${fw.name}${fw.version > 1 || fw.code === 'DIMENSIONAL_BSC' ? ` (v${fw.version})` : ''}`,
      version: fw.version,
      evaluation_period_type: fw.evaluation_period_type_lookup_value_id,
      agreement_due_days: prev?.agreement_due_days ?? 14,
      evaluation_due_days: prev?.evaluation_due_days ?? 15,
      report_accept_note_required: prev?.report_accept_note_required ?? false,
      tracking_depth: prev?.tracking_depth ?? 'Month',
      weight_mode: prev?.weight_mode ?? 'Share of Parent (100%)',
      locked_at: fw.locked_at
    };
  });
}

syncSharedFrameworksCatalog();

// ═════════════════════════════════════════════════════════════════════════════
// DESIGNER 1 -> SHARED FRAMEWORK BRIDGE
// Designer 1's `Frameworks` page keeps its own store (`d1/pmsFrameworkData.ts`) with its own id
// space, while Designer 2 and Designer 3 (periods, level sets, criteria sets, schemes, outcome
// rules) key everything on `performanceFrameworksStore`. Until the two seeds are merged into one
// store, this bridge makes a framework version created or edited in Designer 1 appear live in
// every Designer 2 / Designer 3 framework picker.
// - Match is by the schema's natural key: UNIQUE (entity_id, code, version).
// - A Designer 1 framework with no match is added here under a fresh shared id.
// - A seeded framework that already exists on both sides is left untouched (the two seeds
//   disagree on id and publication state; reconciling them is a data decision, not done here).
// - Deleting a bridged framework in Designer 1 only deactivates it here, so records that
//   already point at it keep resolving.
// ═════════════════════════════════════════════════════════════════════════════

/** Designer 1 framework id -> shared framework id. */
const d1FrameworkIdBridge = new Map<number, number>();
/** Shared ids this bridge created (and therefore keeps in step with Designer 1). */
const bridgeOwnedFrameworkIds = new Set<number>();

export function getSharedFrameworkIdForD1(d1FrameworkId: number): number | null {
  return d1FrameworkIdBridge.get(d1FrameworkId) ?? null;
}

export function syncFrameworksFromD1(): void {
  const seenD1Ids = new Set<number>();
  for (const d1 of d1FrameworksStore) {
    seenD1Ids.add(d1.id);
    // Designer 1 keeps entity ids as text and state as 1 / 0.
    const entityId = d1.entity_id === null ? null : Number(d1.entity_id);
    const bridgedId = d1FrameworkIdBridge.get(d1.id);
    const shared =
      (bridgedId !== undefined
        ? performanceFrameworksStore.value.find((f) => f.id === bridgedId)
        : undefined) ??
      performanceFrameworksStore.value.find(
        (f) => f.entity_id === entityId && f.code === d1.code && f.version === d1.version
      );

    const mapped = {
      code: d1.code,
      name: d1.name,
      description: d1.description || null,
      framework_type_lookup_value_id: d1.framework_type_lookup_value_id as FrameworkType,
      entity_id: entityId,
      version: d1.version,
      effective_from: d1.effective_from,
      effective_to: d1.effective_to,
      locked_at: d1.locked_at,
      publication_state_lookup_value_id: d1.publication_state_lookup_value_id,
      evaluation_period_type_lookup_value_id: d1.evaluation_period_type_lookup_value_id,
      default_scoring_method_lookup_value_id: (d1.default_scoring_method_lookup_value_id ?? 'linear') as MeasureScoringMethod,
      score_max: d1.score_max,
      is_system: d1.is_system,
      status_lookup_value_id: d1.status_lookup_value_id as LookupValueStatus,
      state: d1.state === 1 ? ('active' as const) : ('inactive' as const)
    };

    if (shared) {
      d1FrameworkIdBridge.set(d1.id, shared.id);
      if (bridgeOwnedFrameworkIds.has(shared.id)) Object.assign(shared, mapped);
      continue;
    }

    const newId = nextPerformanceFrameworkId();
    performanceFrameworksStore.value.push({
      id: newId,
      uuid: `fw-d1-${d1.id}`,
      has_period_scorecards: false,
      ...mapped
    });
    d1FrameworkIdBridge.set(d1.id, newId);
    bridgeOwnedFrameworkIds.add(newId);
  }

  for (const [d1Id, sharedId] of d1FrameworkIdBridge) {
    if (seenD1Ids.has(d1Id) || !bridgeOwnedFrameworkIds.has(sharedId)) continue;
    const orphan = performanceFrameworksStore.value.find((f) => f.id === sharedId);
    if (orphan) orphan.state = 'inactive';
    d1FrameworkIdBridge.delete(d1Id);
  }

  syncSharedFrameworksCatalog();
}

export function getPerformanceFrameworkRecordById(
  id: number | null | undefined
): PerformanceFrameworkRecord | null {
  if (id === null || id === undefined) return null;
  return performanceFrameworksStore.value.find((f) => f.id === id) ?? null;
}

export function nextPerformanceFrameworkId(): number {
  const max = performanceFrameworksStore.value.reduce((acc, f) => Math.max(acc, f.id), 0);
  return max + 1;
}

export {
  pmsEntitiesCatalog,
  getEntityById,
  periodTypeOptions,
  getPeriodTypeLabel,
  lookupValueStatusOptions,
  getShareStatusLabel,
  getShareStatusBadgeColor
};
export type { PerformancePeriodType, LookupValueStatus };

watch(d1FrameworksStore, syncFrameworksFromD1, { deep: true, immediate: true });
