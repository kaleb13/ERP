import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import type { UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import { makeAttachment, findPeriod, findUnit, entityName, getFrameworkPolicy, findRatingLevel, resolveRatingLevel, getPeriods, getUnits, getCommittees } from './evaluationSharedData';
import { getEntityLineageIds } from './ratingScaleData';
import { appraisalsStore } from './appraisalData';
import { ratingLevelSetsStore, ratingLevelsStore } from './ratingLevelSetData';
import type { DistributionPolicy } from './evaluationSharedData';
import type { Appraisal } from './appraisalData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.8 EVALUATION — CALIBRATION (2 SQL TABLES)
// Authoritative SQL: PMS/hr_pms-v9.sql (`#14.8 Evaluation`)
// Tables: AppraisalCalibration, AppraisalCalibrationLine
// ═════════════════════════════════════════════════════════════════════════════

export type CalibrationState = 'draft' | 'in_session' | 'justified' | 'approved';

export interface CalibrationSnapshotRow {
  rating_level_id: number;
  band_code: string;
  guide_percent: number | null;
  employee_count: number;
  calibrated_count: number;
  actual_percent: number;
}

export interface AppraisalCalibration {
  id: number;
  uuid: string;
  code: string;
  entity_id: number;
  performance_period_id: number;
  organization_unit_id: number | null;
  calibration_state_lookup_value_id: CalibrationState;
  committee_id: number | null;
  held_at: string | null;
  headcount: number;
  is_within_guide: boolean;
  justification: string | null;
  approved_by_employee_id: number | null;
  released_at: string | null;
  released_by_employee_id: number | null;
  distribution_snapshot: CalibrationSnapshotRow[] | null;
  evidence_attachments: UploadedDocumentFile[];
  user_id: number;
  state: 'active' | 'inactive';
}

export interface AppraisalCalibrationLine {
  id: number;
  uuid: string;
  entity_id: number;
  appraisal_calibration_id: number;
  rating_level_id: number;
  guide_percent: number | null;
  employee_count: number;
  calibrated_count: number | null;
  actual_percent: number;
  state: 'active' | 'inactive';
}

export const calibrationStateOptions: { value: CalibrationState; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'in_session', label: 'In Session' },
  { value: 'justified', label: 'Justified' },
  { value: 'approved', label: 'Approved' }
];

export function calibrationStateLabel(state: CalibrationState): string {
  return calibrationStateOptions.find(calibrationStateOption => calibrationStateOption.value === state)?.label ?? state;
}

export function calibrationStateColor(state: CalibrationState): BadgeColor {
  switch (state) {
    case 'approved': return 'success';
    case 'justified': return 'indigo';
    case 'in_session': return 'primary';
    case 'draft':
    default: return 'warning';
  }
}

export function distributionPolicyLabel(policy: DistributionPolicy): string {
  switch (policy) {
    case 'enforce': return 'Enforce Ceiling';
    case 'justify': return 'Justify Breach';
    case 'advisory': return 'Advisory Only';
    case 'none': return 'No Distribution Policy';
  }
}

export function distributionPolicyColor(policy: DistributionPolicy): BadgeColor {
  switch (policy) {
    case 'enforce': return 'error';
    case 'justify': return 'warning';
    case 'advisory': return 'blue';
    case 'none': return 'purple';
  }
}

export function guideLimit(headcount: number, guidePercent: number | null): number | null {
  return guidePercent === null || !Number.isFinite(guidePercent) ? null : Math.ceil(headcount * guidePercent / 100);
}

export function isLineWithinGuide(line: AppraisalCalibrationLine, headcount: number): boolean {
  const guideLimit2 = guideLimit(headcount, line.guide_percent);
  return guideLimit2 === null ? true : (line.calibrated_count !== null ? line.calibrated_count : line.employee_count) <= guideLimit2;
}

export const calibrationsStore = ref<AppraisalCalibration[]>([
  {
    id: 1,
    uuid: 'cal-2018ec-0001',
    code: 'CAL-2018EC-0001',
    entity_id: 20,
    performance_period_id: 2,
    organization_unit_id: 51,
    calibration_state_lookup_value_id: 'approved',
    committee_id: 25,
    held_at: '2027-01-21',
    headcount: 20,
    is_within_guide: true,
    justification: null,
    approved_by_employee_id: 201,
    released_at: '2027-01-22',
    released_by_employee_id: 201,
    distribution_snapshot: [
      {
        rating_level_id: 1,
        band_code: 'VERY_HIGH',
        guide_percent: 5,
        employee_count: 1,
        calibrated_count: 1,
        actual_percent: 5
      },
      {
        rating_level_id: 2,
        band_code: 'HIGH',
        guide_percent: 15,
        employee_count: 4,
        calibrated_count: 3,
        actual_percent: 15
      },
      {
        rating_level_id: 3,
        band_code: 'MEDIUM',
        guide_percent: 60,
        employee_count: 11,
        calibrated_count: 12,
        actual_percent: 60
      },
      {
        rating_level_id: 4,
        band_code: 'LOW',
        guide_percent: 15,
        employee_count: 3,
        calibrated_count: 3,
        actual_percent: 15
      },
      {
        rating_level_id: 5,
        band_code: 'VERY_LOW',
        guide_percent: 5,
        employee_count: 1,
        calibrated_count: 1,
        actual_percent: 5
      }
    ],
    evidence_attachments: [],
    user_id: 202,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'cal-2018ec-0002',
    code: 'CAL-2018EC-0002',
    entity_id: 20,
    performance_period_id: 2,
    organization_unit_id: 52,
    calibration_state_lookup_value_id: 'justified',
    committee_id: 25,
    held_at: '2027-01-22',
    headcount: 14,
    is_within_guide: false,
    justification: '<p>4 of 14 inspectors achieved Very High: verified regional market sweep targets exceeded 118% and passed independent internal audit sample.</p>',
    approved_by_employee_id: null,
    released_at: null,
    released_by_employee_id: null,
    distribution_snapshot: null,
    evidence_attachments: [makeAttachment(941, 'CAL-2018EC-0002_Internal_Audit_Verification.pdf', 'Yonas Tadesse', '2027-01-22')],
    user_id: 207,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'cal-2018ec-0003',
    code: 'CAL-2018EC-0003',
    entity_id: 20,
    performance_period_id: 2,
    organization_unit_id: 53,
    calibration_state_lookup_value_id: 'draft',
    committee_id: 21,
    held_at: null,
    headcount: 9,
    is_within_guide: true,
    justification: null,
    approved_by_employee_id: null,
    released_at: null,
    released_by_employee_id: null,
    distribution_snapshot: null,
    evidence_attachments: [],
    user_id: 201,
    state: 'active'
  },
  {
    id: 4,
    uuid: 'cal-2018ec-0004',
    code: 'CAL-2018EC-0004',
    entity_id: 20,
    performance_period_id: 2,
    organization_unit_id: null,
    calibration_state_lookup_value_id: 'in_session',
    committee_id: 21,
    held_at: '2027-01-23',
    headcount: 43,
    is_within_guide: false,
    justification: null,
    approved_by_employee_id: null,
    released_at: null,
    released_by_employee_id: null,
    distribution_snapshot: null,
    evidence_attachments: [],
    user_id: 201,
    state: 'active'
  },
  {
    id: 5,
    uuid: 'cal-2017ec-0005',
    code: 'CAL-2017EC-0005',
    entity_id: 20,
    performance_period_id: 12,
    organization_unit_id: 51,
    calibration_state_lookup_value_id: 'approved',
    committee_id: 25,
    held_at: '2026-07-18',
    headcount: 19,
    is_within_guide: true,
    justification: null,
    approved_by_employee_id: 201,
    released_at: '2026-07-19',
    released_by_employee_id: 201,
    distribution_snapshot: null,
    evidence_attachments: [],
    user_id: 201,
    state: 'active'
  }
]);

export const calibrationLinesStore = ref<AppraisalCalibrationLine[]>([
  {
    id: 1,
    uuid: 'acl-1',
    entity_id: 20,
    appraisal_calibration_id: 1,
    rating_level_id: 1,
    guide_percent: 5,
    employee_count: 1,
    calibrated_count: 1,
    actual_percent: 5,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'acl-2',
    entity_id: 20,
    appraisal_calibration_id: 1,
    rating_level_id: 2,
    guide_percent: 15,
    employee_count: 4,
    calibrated_count: 3,
    actual_percent: 15,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'acl-3',
    entity_id: 20,
    appraisal_calibration_id: 1,
    rating_level_id: 3,
    guide_percent: 60,
    employee_count: 11,
    calibrated_count: 12,
    actual_percent: 60,
    state: 'active'
  },
  {
    id: 4,
    uuid: 'acl-4',
    entity_id: 20,
    appraisal_calibration_id: 1,
    rating_level_id: 4,
    guide_percent: 15,
    employee_count: 3,
    calibrated_count: 3,
    actual_percent: 15,
    state: 'active'
  },
  {
    id: 5,
    uuid: 'acl-5',
    entity_id: 20,
    appraisal_calibration_id: 1,
    rating_level_id: 5,
    guide_percent: 5,
    employee_count: 1,
    calibrated_count: 1,
    actual_percent: 5,
    state: 'active'
  },
  {
    id: 6,
    uuid: 'acl-6',
    entity_id: 20,
    appraisal_calibration_id: 2,
    rating_level_id: 1,
    guide_percent: 5,
    employee_count: 5,
    calibrated_count: 4,
    actual_percent: 28.57,
    state: 'active'
  },
  {
    id: 7,
    uuid: 'acl-7',
    entity_id: 20,
    appraisal_calibration_id: 2,
    rating_level_id: 2,
    guide_percent: 15,
    employee_count: 3,
    calibrated_count: 3,
    actual_percent: 21.43,
    state: 'active'
  },
  {
    id: 8,
    uuid: 'acl-8',
    entity_id: 20,
    appraisal_calibration_id: 2,
    rating_level_id: 3,
    guide_percent: 60,
    employee_count: 5,
    calibrated_count: 6,
    actual_percent: 42.86,
    state: 'active'
  },
  {
    id: 9,
    uuid: 'acl-9',
    entity_id: 20,
    appraisal_calibration_id: 2,
    rating_level_id: 4,
    guide_percent: 15,
    employee_count: 1,
    calibrated_count: 1,
    actual_percent: 7.14,
    state: 'active'
  },
  {
    id: 10,
    uuid: 'acl-10',
    entity_id: 20,
    appraisal_calibration_id: 2,
    rating_level_id: 5,
    guide_percent: 5,
    employee_count: 0,
    calibrated_count: 0,
    actual_percent: 0,
    state: 'active'
  },
  {
    id: 11,
    uuid: 'acl-11',
    entity_id: 20,
    appraisal_calibration_id: 3,
    rating_level_id: 1,
    guide_percent: 5,
    employee_count: 1,
    calibrated_count: 1,
    actual_percent: 11.11,
    state: 'active'
  },
  {
    id: 12,
    uuid: 'acl-12',
    entity_id: 20,
    appraisal_calibration_id: 3,
    rating_level_id: 2,
    guide_percent: 15,
    employee_count: 2,
    calibrated_count: 2,
    actual_percent: 22.22,
    state: 'active'
  },
  {
    id: 13,
    uuid: 'acl-13',
    entity_id: 20,
    appraisal_calibration_id: 3,
    rating_level_id: 3,
    guide_percent: 60,
    employee_count: 5,
    calibrated_count: 5,
    actual_percent: 55.56,
    state: 'active'
  },
  {
    id: 14,
    uuid: 'acl-14',
    entity_id: 20,
    appraisal_calibration_id: 3,
    rating_level_id: 4,
    guide_percent: 15,
    employee_count: 1,
    calibrated_count: 1,
    actual_percent: 11.11,
    state: 'active'
  },
  {
    id: 15,
    uuid: 'acl-15',
    entity_id: 20,
    appraisal_calibration_id: 3,
    rating_level_id: 5,
    guide_percent: 5,
    employee_count: 0,
    calibrated_count: 0,
    actual_percent: 0,
    state: 'active'
  },
  {
    id: 16,
    uuid: 'acl-16',
    entity_id: 20,
    appraisal_calibration_id: 4,
    rating_level_id: 1,
    guide_percent: 5,
    employee_count: 6,
    calibrated_count: 5,
    actual_percent: 11.63,
    state: 'active'
  },
  {
    id: 17,
    uuid: 'acl-17',
    entity_id: 20,
    appraisal_calibration_id: 4,
    rating_level_id: 2,
    guide_percent: 15,
    employee_count: 9,
    calibrated_count: 8,
    actual_percent: 18.6,
    state: 'active'
  },
  {
    id: 18,
    uuid: 'acl-18',
    entity_id: 20,
    appraisal_calibration_id: 4,
    rating_level_id: 3,
    guide_percent: 60,
    employee_count: 22,
    calibrated_count: 24,
    actual_percent: 55.81,
    state: 'active'
  },
  {
    id: 19,
    uuid: 'acl-19',
    entity_id: 20,
    appraisal_calibration_id: 4,
    rating_level_id: 4,
    guide_percent: 15,
    employee_count: 5,
    calibrated_count: 5,
    actual_percent: 11.63,
    state: 'active'
  },
  {
    id: 20,
    uuid: 'acl-20',
    entity_id: 20,
    appraisal_calibration_id: 4,
    rating_level_id: 5,
    guide_percent: 5,
    employee_count: 1,
    calibrated_count: 1,
    actual_percent: 2.33,
    state: 'active'
  }
]);

let calibrationSeq = 15;
let calibrationLineSeq = 40;

export function nextCalibrationId() {
  calibrationSeq += 1;
  return calibrationSeq;
}

export function nextCalibrationCode(periodId: number): string {
  const period = findPeriod(periodId);
  // `CAL-<fiscal year>-<sequence>`: the half-year or quarter suffix of the period code is dropped
  // and the sequence continues from the highest code in use, so a delete never frees a number.
  const periodKey = period ? period.code.replace(/^PP-/, '').replace(/-(H|Q|M)\d+$/i, '') : 'GEN';
  const prefix = `CAL-${periodKey}-`;
  const highest = calibrationsStore.value
    .filter(calibration => calibration.code.startsWith(prefix))
    .reduce((max, calibration) => Math.max(max, Number(calibration.code.slice(prefix.length)) || 0), 0);
  return `${prefix}${String(highest + 1).padStart(4, '0')}`;
}

export function isDuplicateCalibration(periodId: number, unitId: number | null, excludeId?: number | null): boolean {
  return calibrationsStore.value.some(calibration => calibration.id !== excludeId && calibration.performance_period_id === periodId && calibration.organization_unit_id === unitId);
}

export function calibrationUnitLabel(calibration: AppraisalCalibration): string {
  return calibration.organization_unit_id ? findUnit(calibration.organization_unit_id)?.name || `Unit #${calibration.organization_unit_id}` : `Whole Organisation (${entityName(calibration.entity_id)})`;
}

export function getCalibrationPolicy(calibration: AppraisalCalibration): DistributionPolicy {
  const period = findPeriod(calibration.performance_period_id);
  return getFrameworkPolicy(period?.performance_framework_id).distribution_policy;
}

export function getCalibrationLines(calibrationId: number) {
  return calibrationLinesStore.value.filter(calibrationLine => calibrationLine.appraisal_calibration_id === calibrationId && calibrationLine.state === 'active').sort((a, b) => {
    const ratingLevel = findRatingLevel(a.rating_level_id);
    const ratingLevel2 = findRatingLevel(b.rating_level_id);
    return (ratingLevel?.order ?? 99) - (ratingLevel2?.order ?? 99);
  });
}

export function refreshCalibration(calibration: AppraisalCalibration): void {
  const calibrationLines = getCalibrationLines(calibration.id);
  const headcount = Math.max(1, calibration.headcount);
  let withinGuide = true;
  for (const calibrationLine of calibrationLines) {
    const bandCount = calibrationLine.calibrated_count !== null ? calibrationLine.calibrated_count : calibrationLine.employee_count;
    calibrationLine.actual_percent = Math.round(bandCount / headcount * 100 * 100) / 100;
    if (!isLineWithinGuide(calibrationLine, calibration.headcount)) {
      withinGuide = false;
    }
  }
  calibration.is_within_guide = withinGuide;
}

export function getCalibrationAppraisals(calibration: AppraisalCalibration) {
  return appraisalsStore.value.filter(appraisal => appraisal.performance_period_id === calibration.performance_period_id && (calibration.organization_unit_id ? appraisal.entity_id === calibration.entity_id : getEntityLineageIds(calibration.entity_id).includes(appraisal.entity_id) || appraisal.entity_id === calibration.entity_id) && (!calibration.organization_unit_id || appraisal.organization_unit_id === calibration.organization_unit_id) && appraisal.state === 'active');
}

/** The default rating level set of the period's framework, or `null` when there is none. */
export function getCalibrationLevelSet(periodId: number) {
  const period = findPeriod(periodId);
  if (!period?.performance_framework_id) return null;
  return ratingLevelSetsStore.value.find(ratingLevelSet => ratingLevelSet.performance_framework_id === period.performance_framework_id && ratingLevelSet.is_default && ratingLevelSet.state === 'active') || null;
}

/** Removes a session together with its level rows. */
export function removeCalibration(calibrationId: number): void {
  calibrationLinesStore.value = calibrationLinesStore.value.filter(line => line.appraisal_calibration_id !== calibrationId);
  calibrationsStore.value = calibrationsStore.value.filter(calibration => calibration.id !== calibrationId);
}

// ─── Pickers: active, inside the session's entity lineage ────────────────────
type CalibrationOption = { value: string; label: string };
const keyOf = (value: number | string | null | undefined) => value === null || value === undefined || value === '' ? null : Number(value);

/** Periods of the entity lineage whose framework uses a rating distribution. */
export function getCalibrationPeriodOptions(entityId: number | string | null | undefined): CalibrationOption[] {
  const entity = keyOf(entityId);
  const lineage = entity === null ? null : getEntityLineageIds(entity);
  return getPeriods()
    .filter(period => period.state === 'active'
      && (lineage === null || lineage.includes(period.entity_id))
      && getFrameworkPolicy(period.performance_framework_id).distribution_policy !== 'none')
    .map(period => ({ value: String(period.id), label: `${period.name} (${period.code})` }));
}

export function getCalibrationUnitOptions(entityId: number | string | null | undefined): CalibrationOption[] {
  const entity = keyOf(entityId);
  return getUnits()
    .filter(unit => entity === null || unit.entity_id === entity)
    .map(unit => ({ value: String(unit.id), label: `${unit.name} (${unit.code})` }));
}

export function getCalibrationCommitteeOptions(entityId: number | string | null | undefined): CalibrationOption[] {
  const entity = keyOf(entityId);
  const lineage = entity === null ? null : getEntityLineageIds(entity);
  return getCommittees()
    .filter(committee => lineage === null || lineage.includes(committee.entity_id))
    .map(committee => ({ value: String(committee.id), label: `${committee.name} (${committee.code})` }));
}

/** Appraisals a new session of this scope would cover. */
export function countScopeAppraisals(entityId: number, periodId: number, unitId: number | null): number {
  return appraisalsStore.value.filter(appraisal => appraisal.state === 'active'
    && appraisal.performance_period_id === periodId
    && (unitId ? appraisal.entity_id === entityId && appraisal.organization_unit_id === unitId : getEntityLineageIds(entityId).includes(appraisal.entity_id) || appraisal.entity_id === entityId)).length;
}

export function seedCalibrationLines(calibration: AppraisalCalibration): void {
  const period = findPeriod(calibration.performance_period_id);
  const ratingLevelSet = getCalibrationLevelSet(calibration.performance_period_id);
  if (!period || !ratingLevelSet) {
    // No framework or no default level set: nothing is seeded (no other set is assumed).
    return;
  }
  const matchingRatingLevels = ratingLevelsStore.value.filter(ratingLevel => ratingLevel.rating_level_set_id === ratingLevelSet.id && ratingLevel.state === 'active').sort((a, b) => a.order - b.order);
  const calibrationAppraisals = getCalibrationAppraisals(calibration);
  if (calibrationAppraisals.length > 0 && calibration.headcount <= 0) {
    calibration.headcount = calibrationAppraisals.length;
  }
  for (const ratingLevel of matchingRatingLevels) {
    const length = calibrationAppraisals.filter(calibrationAppraisal => calibrationAppraisal.rating_level_id === ratingLevel.id).length;
    calibrationLineSeq += 1;
    calibrationLinesStore.value.push({
      id: calibrationLineSeq,
      uuid: `acl-${calibrationLineSeq}`,
      entity_id: calibration.entity_id,
      appraisal_calibration_id: calibration.id,
      rating_level_id: ratingLevel.id,
      guide_percent: ratingLevel.guide_percent,
      employee_count: length,
      calibrated_count: length,
      actual_percent: calibration.headcount > 0 ? Math.round(length / calibration.headcount * 100 * 100) / 100 : 0,
      state: 'active'
    });
  }
  refreshCalibration(calibration);
}

export function calibrateAppraisal(appraisal: Appraisal, calibration: AppraisalCalibration, score: number, note: string): void {
  appraisal.calibrated_score = Math.round(score * 100) / 100;
  appraisal.appraisal_calibration_id = calibration.id;
  appraisal.calibration_note = note.trim();
  const ratingLevel = resolveRatingLevel(appraisal.calibrated_score, appraisal.performance_framework_id);
  if (ratingLevel) {
    appraisal.rating_level_id = ratingLevel.id;
  }
}

export function freezeDistribution(calibration: AppraisalCalibration): void {
  const calibrationLines = getCalibrationLines(calibration.id);
  calibration.distribution_snapshot = calibrationLines.map(calibrationLine => {
    return {
      rating_level_id: calibrationLine.rating_level_id,
      band_code: findRatingLevel(calibrationLine.rating_level_id)?.code || `BAND_${calibrationLine.rating_level_id}`,
      guide_percent: calibrationLine.guide_percent,
      employee_count: calibrationLine.employee_count,
      calibrated_count: calibrationLine.calibrated_count ?? calibrationLine.employee_count,
      actual_percent: calibrationLine.actual_percent
    };
  });
}
