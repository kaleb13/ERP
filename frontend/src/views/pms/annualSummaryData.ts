import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import { getPeriods, findPeriod, getFrameworkPolicy, resolveRatingLevel } from './evaluationSharedData';
import { appraisalsStore, getFinalScore } from './appraisalData';
import { getEntityLineageIds } from './ratingScaleData';
import type { AnnualResultMethod } from './evaluationSharedData';
import type { Appraisal } from './appraisalData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.8 EVALUATION — ANNUAL APPRAISAL SUMMARIES (1 SQL TABLE)
// Authoritative SQL: PMS/hr_pms-v9.sql (`#14.8 Evaluation`)
// Tables: AnnualAppraisalSummary
// ═════════════════════════════════════════════════════════════════════════════

export interface ChildAppraisal {
  periodCode: string;
  periodName: string;
  appraisal: Appraisal | null;
}

export interface AnnualAppraisalSummary {
  id: number;
  uuid: string;
  code: string;
  entity_id: number;
  performance_period_id: number;
  employee_id: number;
  legacy_import_batch_id: number | null;
  annual_score: number | null;
  rating_level_id: number | null;
  approver_employee_id: number | null;
  approver_comment: string | null;
  approver_signed_at: string | null;
  employee_comment: string | null;
  employee_signed_at: string | null;
  signatures_invalidated_by_appeal_note: string | null;
  user_id: number;
  state: 'active' | 'inactive';
}

export function annualMethodLabel(method: AnnualResultMethod): string {
  switch (method) {
    case 'average_of_periods': return 'Average of the Periods in the Year';
    case 'last_period': return 'Last Period of the Year';
    case 'weighted_periods': return 'Weighted by Months in Service';
  }
}

export function signatureStatus(summary: AnnualAppraisalSummary): { label: string; color: BadgeColor } {
  return summary.signatures_invalidated_by_appeal_note && (!summary.approver_signed_at || !summary.employee_signed_at) ? { label: 'Re-Sign Required (Appeal)', color: 'warning' } : summary.approver_signed_at && summary.employee_signed_at ? { label: 'Dual-Signed', color: 'success' } : summary.approver_signed_at ? { label: 'Awaiting Employee', color: 'indigo' } : { label: 'Pending Approver', color: 'primary' };
}

export const annualSummariesStore = ref<AnnualAppraisalSummary[]>([
  {
    id: 1,
    uuid: 'aas-1',
    code: 'AAS-2017EC-0204',
    entity_id: 20,
    performance_period_id: 10,
    employee_id: 204,
    legacy_import_batch_id: null,
    annual_score: 89.5,
    rating_level_id: 2,
    approver_employee_id: 201,
    approver_comment: 'Consistent High delivery across both H1 and H2 half-year cycles.',
    approver_signed_at: '2026-07-20',
    employee_comment: 'Acknowledged annual result.',
    employee_signed_at: '2026-07-20',
    signatures_invalidated_by_appeal_note: null,
    user_id: 201,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'aas-2',
    code: 'AAS-2017EC-0205',
    entity_id: 20,
    performance_period_id: 10,
    employee_id: 205,
    legacy_import_batch_id: null,
    annual_score: 63.1,
    rating_level_id: 4,
    approver_employee_id: 201,
    approver_comment: 'Assigned structured capacity-building coaching for FY 2018 EC.',
    approver_signed_at: '2026-07-20',
    employee_comment: 'Signed after annual review discussion.',
    employee_signed_at: '2026-07-21',
    signatures_invalidated_by_appeal_note: null,
    user_id: 201,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'aas-3',
    code: 'AAS-2017EC-0206',
    entity_id: 20,
    performance_period_id: 10,
    employee_id: 206,
    legacy_import_batch_id: 3,
    annual_score: 84,
    rating_level_id: 2,
    approver_employee_id: 201,
    approver_comment: 'Strong full-year licensing quality benchmark.',
    approver_signed_at: '2026-07-20',
    employee_comment: 'Agreed.',
    employee_signed_at: '2026-07-20',
    signatures_invalidated_by_appeal_note: null,
    user_id: 201,
    state: 'active'
  },
  {
    id: 4,
    uuid: 'aas-4',
    code: 'AAS-2017EC-0203',
    entity_id: 20,
    performance_period_id: 10,
    employee_id: 203,
    legacy_import_batch_id: null,
    annual_score: 95.4,
    rating_level_id: 1,
    approver_employee_id: 201,
    approver_comment: 'Top corporate file examiner of the budget year.',
    approver_signed_at: '2026-07-20',
    employee_comment: 'Thank you for the recognition.',
    employee_signed_at: '2026-07-20',
    signatures_invalidated_by_appeal_note: null,
    user_id: 201,
    state: 'active'
  },
  {
    id: 5,
    uuid: 'aas-5',
    code: 'AAS-2017EC-0202',
    entity_id: 20,
    performance_period_id: 10,
    employee_id: 202,
    legacy_import_batch_id: null,
    annual_score: 86.2,
    rating_level_id: 2,
    approver_employee_id: 201,
    approver_comment: 'Effective work-process leadership throughout FY 2017 EC.',
    approver_signed_at: '2026-07-20',
    employee_comment: 'Agreed.',
    employee_signed_at: '2026-07-20',
    signatures_invalidated_by_appeal_note: null,
    user_id: 201,
    state: 'active'
  }
]);

let annualSummarySeq = 20;

export function nextAnnualSummaryId() {
  annualSummarySeq += 1;
  return annualSummarySeq;
}

export function isDuplicateAnnualSummary(periodId: number, employeeId: number): boolean {
  return annualSummariesStore.value.some(annualSummary => annualSummary.performance_period_id === periodId && annualSummary.employee_id === employeeId);
}

export function getChildPeriods(parentId: number) {
  return getPeriods().filter(period => period.parent_id === parentId).sort((a, b) => a.period_start.localeCompare(b.period_start));
}

export function getChildAppraisals(summary: AnnualAppraisalSummary): ChildAppraisal[] {
  return getChildPeriods(summary.performance_period_id).map(childPeriod => ({
    periodCode: childPeriod.code,
    periodName: childPeriod.name,
    appraisal: appraisalsStore.value.find(appraisal => appraisal.performance_period_id === childPeriod.id && appraisal.employee_id === summary.employee_id && appraisal.state === 'active') || null
  }));
}

export function computeAnnualScore(summary: AnnualAppraisalSummary): { score: number | null; method: AnnualResultMethod } {
  const period = findPeriod(summary.performance_period_id);
  const annualResultMethod = getFrameworkPolicy(period?.performance_framework_id).annual_result_method;
  const matchingChildAppraisals = getChildAppraisals(summary).map(childAppraisal => childAppraisal.appraisal).filter((childAppraisal): childAppraisal is Appraisal => !!(childAppraisal && getFinalScore(childAppraisal) !== null));
  if (matchingChildAppraisals.length === 0) {
    // No scored appraisal inside the year: there is no annual score (the stored one is not reused).
    return { score: null, method: annualResultMethod };
  }
  if (annualResultMethod === 'last_period') {
    const rating = matchingChildAppraisals[matchingChildAppraisals.length - 1];
    return { score: getFinalScore(rating), method: annualResultMethod };
  }
  if (annualResultMethod === 'weighted_periods') {
    let weightedTotal = 0;
    let totalMonths = 0;
    for (const childAppraisal of matchingChildAppraisals) {
      const months = childAppraisal.months_in_service ?? 6;
      const score = getFinalScore(childAppraisal) ?? 0;
      weightedTotal += score * months;
      totalMonths += months;
    }
    return { score: totalMonths > 0 ? Math.round(weightedTotal / totalMonths * 100) / 100 : null, method: annualResultMethod };
  }
  const total = matchingChildAppraisals.reduce((sum, childAppraisal) => sum + (getFinalScore(childAppraisal) ?? 0), 0);
  return { score: Math.round(total / matchingChildAppraisals.length * 100) / 100, method: annualResultMethod };
}

/** Why an appeal revision cannot be applied to this appraisal, or `null` when it can. */
export function getAppealRevisionBlocker(summary: AnnualAppraisalSummary, appraisal: Appraisal): string | null {
  if (summary.legacy_import_batch_id) {
    return 'This summary was imported from a spreadsheet batch and is a read-only record.';
  }
  if (!getChildAppraisals(summary).some(child => child.appraisal?.id === appraisal.id)) {
    return 'This appraisal does not belong to the summary.';
  }
  if (appraisal.calibrated_score !== null) {
    // The final score of a calibrated appraisal is its calibrated score. Whether an appeal
    // replaces that score or the score before calibration is not settled, so nothing is changed.
    return `${appraisal.code} was calibrated to ${appraisal.calibrated_score.toFixed(2)}%. A revision cannot be applied until it is decided whether an appeal replaces the calibrated score.`;
  }
  return null;
}

/**
 * Applies an upheld appeal to the contested appraisal and recomputes the annual result. The two
 * signatures are cleared only when the annual score or level actually changed. Returns whether
 * it changed.
 */
export function applyAppealRevision(summary: AnnualAppraisalSummary, appraisal: Appraisal, revisedScore: number): boolean {
  appraisal.total_score = Math.round(revisedScore * 100) / 100;
  // No level is kept from the old score: the level always follows the revised score.
  appraisal.rating_level_id = resolveRatingLevel(getFinalScore(appraisal), appraisal.performance_framework_id)?.id ?? null;
  const period = findPeriod(summary.performance_period_id);
  const before = { score: summary.annual_score, level: summary.rating_level_id };
  summary.annual_score = computeAnnualScore(summary).score;
  summary.rating_level_id = resolveRatingLevel(summary.annual_score, period?.performance_framework_id)?.id ?? null;
  const changed = before.score !== summary.annual_score || before.level !== summary.rating_level_id;
  if (changed) {
    summary.approver_signed_at = null;
    summary.employee_signed_at = null;
    summary.signatures_invalidated_by_appeal_note = `Appraisal ${appraisal.code} was revised to ${appraisal.total_score.toFixed(2)}% after an upheld appeal. The annual score is now ${summary.annual_score?.toFixed(2) ?? '—'}%, so the approver and the employee must sign again.`;
  }
  return changed;
}

/** Active annual periods of the entity lineage. */
export function getAnnualPeriodOptions(entityId: number | string | null | undefined) {
  const entity = entityId === null || entityId === undefined || entityId === '' ? null : Number(entityId);
  const lineage = entity === null ? null : getEntityLineageIds(entity);
  return getPeriods()
    .filter(period => period.state === 'active'
      && (lineage === null || lineage.includes(period.entity_id))
      && period.period_type === 'annual')
    .map(period => ({ value: String(period.id), label: `${period.name} (${period.code})` }));
}
