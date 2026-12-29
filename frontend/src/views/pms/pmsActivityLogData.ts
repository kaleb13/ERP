import { ref } from 'vue';
import type { ActivityLogEntry } from '../../components/common/ui/ActivityLogSection.vue';

// ═════════════════════════════════════════════════════════════════════════════
// PMS CONFIGURATION CHANGE LOG STORE (`RatingScale`, `RatingLevelSet`,
// `EvaluationCriteriaSet`, `EvaluationScheme`) and 14.8 evaluation records
//
// Records ONLY actual post-creation changes (field edits, child line additions/
// updates, sharing status transitions, and active/inactive state changes).
// Newly created or untouched records carry 0 entries and show "No activity yet".
// ═════════════════════════════════════════════════════════════════════════════

export type PmsLogEntityKind =
  | 'rating_scale'
  | 'rating_level_set'
  | 'criteria_set'
  | 'evaluation_scheme'
  | 'performance_survey'
  | 'special_case'
  | 'extension_request'
  | 'scorecard_evaluation'
  | 'appraisal'
  | 'appraisal_calibration'
  | 'annual_summary';

export type PmsLogCategory = 'edit' | 'line' | 'status';

export interface PmsStoredActivityLog extends ActivityLogEntry {
  entityKind: PmsLogEntityKind;
  recordId: number;
  category: PmsLogCategory;
}

const DEFAULT_ACTOR = 'Marta Tadesse Bekele';

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

let logSeq = 500;

export const pmsActivityLogsStore = ref<PmsStoredActivityLog[]>([
  // ─── 1. Rating Scales (post-seed sharing approvals & point calibrations) ───
  {
    id: 101,
    entityKind: 'rating_scale',
    recordId: 1, // FIVE_POINT
    actor: 'Abebe Kebede',
    action: 'changed sharing status from Pending to Accept for All',
    category: 'status',
    changed_at: '2026-08-14'
  },
  {
    id: 102,
    entityKind: 'rating_scale',
    recordId: 1,
    actor: 'Selamawit Girma',
    action: 'updated behavioural anchor descriptions across 5 scale points',
    category: 'line',
    changed_at: '2026-07-19'
  },
  {
    id: 103,
    entityKind: 'rating_scale',
    recordId: 2, // HML
    actor: 'Abebe Kebede',
    action: 'changed sharing status from Pending to Accept for All',
    category: 'status',
    changed_at: '2026-08-10'
  },
  {
    id: 104,
    entityKind: 'rating_scale',
    recordId: 3, // FOUR_LEVEL
    actor: 'Dawit Mekonnen',
    action: 'changed sharing status from Pending to Accept for All',
    category: 'status',
    changed_at: '2026-07-12'
  },
  {
    id: 105,
    entityKind: 'rating_scale',
    recordId: 4, // AGREE_5
    actor: 'Abebe Kebede',
    action: 'changed sharing status from Pending to Accept for All',
    category: 'status',
    changed_at: '2026-09-02'
  },
  {
    id: 106,
    entityKind: 'rating_scale',
    recordId: 5, // HOTEL_STARS (Haleta Retail Division)
    actor: 'Marta Tadesse Bekele',
    action: 'changed sharing status from Pending to Accept for This for Haleta Retail Division',
    category: 'status',
    changed_at: '2026-10-05'
  },
  {
    id: 107,
    entityKind: 'rating_scale',
    recordId: 5,
    actor: 'Marta Tadesse Bekele',
    action: 'normalized 5 guest star scale points to 20%–100% scores',
    category: 'line',
    changed_at: '2026-10-03'
  },
  {
    id: 108,
    entityKind: 'rating_scale',
    recordId: 6, // FOUR_POINT
    actor: 'Dawit Mekonnen',
    action: 'changed sharing status from Pending to Accept for All',
    category: 'status',
    changed_at: '2026-08-22'
  },

  // ─── 2. Rating Level Sets (Note: KPI_THREE id=5 is still PENDING & untouched -> 0 logs!) ───
  {
    id: 201,
    entityKind: 'rating_level_set',
    recordId: 1, // ET404_STAFF
    actor: 'Abebe Kebede',
    action: 'changed sharing status from Pending to Accept for All',
    category: 'status',
    changed_at: '2026-07-10'
  },
  {
    id: 202,
    entityKind: 'rating_level_set',
    recordId: 1,
    actor: 'Selamawit Girma',
    action: 'calibrated 5 result band distribution guide shares to 100.00%',
    category: 'line',
    changed_at: '2026-07-09'
  },
  {
    id: 203,
    entityKind: 'rating_level_set',
    recordId: 2, // ET404_ORG
    actor: 'Abebe Kebede',
    action: 'changed sharing status from Pending to Accept for All',
    category: 'status',
    changed_at: '2026-07-10'
  },
  {
    id: 204,
    entityKind: 'rating_level_set',
    recordId: 3, // BSC_FIVE
    actor: 'Marta Tadesse Bekele',
    action: 'changed sharing status from Pending to Accept for All',
    category: 'status',
    changed_at: '2026-07-15'
  },
  {
    id: 205,
    entityKind: 'rating_level_set',
    recordId: 4, // BSC_SIX
    actor: 'Marta Tadesse Bekele',
    action: 'added rating level "Extra ordinary (98.00)" with 2.00% guide share',
    category: 'line',
    changed_at: '2026-08-18'
  },
  {
    id: 206,
    entityKind: 'rating_level_set',
    recordId: 6, // ET404_SEED_STAFF
    actor: 'Abebe Kebede',
    action: 'changed sharing status from Pending to Accept for All',
    category: 'status',
    changed_at: '2026-07-11'
  },
  {
    id: 207,
    entityKind: 'rating_level_set',
    recordId: 7, // DIM_V2_BANDS
    actor: 'Dawit Mekonnen',
    action: 'raised Distinguished minimum score from 84.00 to 85.00 for Dimensional BSC v2',
    category: 'line',
    changed_at: '2026-11-04'
  },
  {
    id: 208,
    entityKind: 'rating_level_set',
    recordId: 8, // DIM_V1_BANDS
    actor: 'Dawit Mekonnen',
    action: 'changed sharing status from Pending to Accept for All',
    category: 'status',
    changed_at: '2025-07-08'
  },

  // ─── 3. Criteria Sets ──────────────────────────────────────────────────────
  {
    id: 301,
    entityKind: 'criteria_set',
    recordId: 1, // ET404_F14_BEHAVIOUR
    actor: 'Selamawit Girma',
    action: 'split "Citizen-centred service delivery (30.00%)" into 2 rated leaf sub-criteria',
    category: 'line',
    changed_at: '2026-08-26'
  },
  {
    id: 302,
    entityKind: 'criteria_set',
    recordId: 1,
    actor: 'Abebe Kebede',
    action: 'changed sharing status from Pending to Accept for All',
    category: 'status',
    changed_at: '2026-07-14'
  },
  {
    id: 303,
    entityKind: 'criteria_set',
    recordId: 2, // ET404_F17_LEADERSHIP
    actor: 'Abebe Kebede',
    action: 'updated pass score threshold to 40.00 and approved sharing for all entities',
    category: 'edit',
    changed_at: '2026-07-14'
  },
  {
    id: 304,
    entityKind: 'criteria_set',
    recordId: 3, // ET404_F18_CITIZEN_WING
    actor: 'Abebe Kebede',
    action: 'changed sharing status from Pending to Accept for All',
    category: 'status',
    changed_at: '2026-07-14'
  },
  {
    id: 305,
    entityKind: 'criteria_set',
    recordId: 4, // BSC_EFFECTIVENESS
    actor: 'Marta Tadesse Bekele',
    action: 'updated pass score threshold to 70.00 across 2 survey criteria',
    category: 'edit',
    changed_at: '2026-09-19'
  },
  {
    id: 306,
    entityKind: 'criteria_set',
    recordId: 5, // HALETA_VALUES
    actor: 'Marta Tadesse Bekele',
    action: 'changed sharing status from Pending to Accept for This for Haleta Group HQ',
    category: 'status',
    changed_at: '2026-07-08'
  },
  {
    id: 307,
    entityKind: 'criteria_set',
    recordId: 6, // DIM_BEHAVIOUR
    actor: 'Dawit Mekonnen',
    action: 'linked Four-Point Scale and balanced 2 leaf competency weights to 100.00%',
    category: 'line',
    changed_at: '2026-11-06'
  },
  {
    id: 308,
    entityKind: 'criteria_set',
    recordId: 7, // AAU_ATTITUDE
    actor: 'Dawit Mekonnen',
    action: 'changed sharing status from Pending to Accept for All',
    category: 'status',
    changed_at: '2026-11-08'
  },

  // ─── 4. Evaluation Schemes ─────────────────────────────────────────────────
  {
    id: 401,
    entityKind: 'evaluation_scheme',
    recordId: 1, // ET404_INSTITUTION
    actor: 'Abebe Kebede',
    action: 'configured 80.00% Plan Achievement and 20.00% Citizen Wing stakeholder components',
    category: 'line',
    changed_at: '2026-07-15'
  },
  {
    id: 402,
    entityKind: 'evaluation_scheme',
    recordId: 2, // ET404_PROCESS
    actor: 'Abebe Kebede',
    action: 'set stakeholder missing-rater rule to Redistribute Weight (min 3 raters)',
    category: 'line',
    changed_at: '2026-07-15'
  },
  {
    id: 403,
    entityKind: 'evaluation_scheme',
    recordId: 3, // ET404_LEADER
    actor: 'Selamawit Girma',
    action: 'linked Directive 404 Staff Bands (Seed) and 25.00% Unit Result component',
    category: 'edit',
    changed_at: '2026-07-16'
  },
  {
    id: 404,
    entityKind: 'evaluation_scheme',
    recordId: 4, // ET404_EMPLOYEE
    actor: 'Selamawit Girma',
    action: 'updated 4 evaluator component shares (70% team, 15% committee, 10% supervisor, 5% self)',
    category: 'line',
    changed_at: '2026-07-16'
  },
  {
    id: 405,
    entityKind: 'evaluation_scheme',
    recordId: 7, // BSC_EMPLOYEE_360
    actor: 'Marta Tadesse Bekele',
    action: 'enabled anonymous peer rating (min 3 peers) with weight redistribution fallback',
    category: 'line',
    changed_at: '2026-07-08'
  },
  {
    id: 406,
    entityKind: 'evaluation_scheme',
    recordId: 8, // AAU_EMPLOYEE
    actor: 'Dawit Mekonnen',
    action: 'added 30.00% multi-rater attitude grouping block across supervisor, anonymous peer, and self shares',
    category: 'line',
    changed_at: '2026-11-10'
  },

  // ─── 5. Evaluation (surveys, exceptions, evaluations, appraisals) ───
  {
    id: 421,
    entityKind: 'performance_survey',
    recordId: 1,
    actor: 'Tigist Alemu',
    action: 'analysed 9 citizen-wing responses and froze weighted result at 78.40',
    category: 'status',
    changed_at: '2027-01-14'
  },
  {
    id: 422,
    entityKind: 'performance_survey',
    recordId: 3,
    actor: 'Marta Tadesse',
    action: 'closed Q1 guest satisfaction survey window with 1,830 responses',
    category: 'status',
    changed_at: '2026-10-12'
  },
  {
    id: 423,
    entityKind: 'special_case',
    recordId: 1,
    actor: 'Girma Bekele',
    action: 'confirmed Carry Forward Previous treatment for 88.0 maternity leave days',
    category: 'status',
    changed_at: '2026-12-18'
  },
  {
    id: 424,
    entityKind: 'extension_request',
    recordId: 2,
    actor: 'Girma Bekele',
    action: 'approved extension until Jan 31, 2027 with disciplinary referral DSC-2018EC-0031',
    category: 'status',
    changed_at: '2027-01-24'
  },
  {
    id: 425,
    entityKind: 'scorecard_evaluation',
    recordId: 1,
    actor: 'Girma Bekele',
    action: 'approved Licensing Directorate H1 evaluation at 86.40 (High)',
    category: 'status',
    changed_at: '2027-01-20'
  },
  {
    id: 426,
    entityKind: 'appraisal_calibration',
    recordId: 1,
    actor: 'Girma Bekele',
    action: 'approved and released Licensing Directorate H1 spread (20 headcount within guide)',
    category: 'status',
    changed_at: '2027-01-22'
  },
  {
    id: 427,
    entityKind: 'appraisal',
    recordId: 142,
    actor: 'Selamawit Kebede',
    action: 'signed and agreed with H1 appraisal result 91.92 (High)',
    category: 'status',
    changed_at: '2027-01-21'
  },
  {
    id: 428,
    entityKind: 'appraisal',
    recordId: 143,
    actor: 'Biniam Hailu',
    action: 'recorded formal disagreement on H1 partial-service appraisal (60.40 Low)',
    category: 'status',
    changed_at: '2027-01-22'
  },
  {
    id: 429,
    entityKind: 'annual_summary',
    recordId: 1,
    actor: 'Girma Bekele',
    action: 'counter-signed annual rollup result 89.50 (High) across H1 and H2 child appraisals',
    category: 'status',
    changed_at: '2026-07-20'
  }
]);

export function getPmsRecordActivityLogs(
  entityKind: PmsLogEntityKind,
  recordId: number | null | undefined
): PmsStoredActivityLog[] {
  if (!recordId) return [];
  return pmsActivityLogsStore.value.filter(
    (entry) => entry.entityKind === entityKind && entry.recordId === recordId
  );
}

export function recordPmsActivityChange(params: {
  entityKind: PmsLogEntityKind;
  recordId: number;
  action: string;
  category: PmsLogCategory;
  actor?: string;
}): void {
  logSeq += 1;
  pmsActivityLogsStore.value.unshift({
    id: logSeq,
    entityKind: params.entityKind,
    recordId: params.recordId,
    actor: params.actor ?? DEFAULT_ACTOR,
    action: params.action,
    category: params.category,
    changed_at: todayIsoDate()
  });
}

export function removePmsRecordActivityLogs(
  entityKind: PmsLogEntityKind,
  recordIds: Iterable<number>
): void {
  const idSet = new Set(recordIds);
  if (idSet.size === 0) return;
  pmsActivityLogsStore.value = pmsActivityLogsStore.value.filter(
    (entry) => !(entry.entityKind === entityKind && idSet.has(entry.recordId))
  );
}

