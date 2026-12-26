import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import { getFrameworkById } from './performancePeriodData';
import {
  scorecardsStore,
  scorecardMeasuresStore,
  getEmployeeRefById,
  getPeriodRefById,
  resolveScorecardSubjectDisplay,
  type TargetBucket
} from './scorecardData';
import {
  scorecardMeasureActualsStore,
  type ScorecardMeasureActualRecord
} from './measureActualData';
import {
  scorecardActivitiesStore,
  scorecardActivityTargetsStore,
  getBucketLabel,
  type ScorecardActivityRecord,
  type ScorecardActivityTargetRecord
} from './actionPlanData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.6 — PROGRESS REPORTS & CONSOLIDATION (3 SQL TABLES)
// Authoritative SQL: PMS/Designer 2 - hr_pms-v9.sql (lines 990–1075)
// Tables: ProgressReport [DIST], ProgressReportSource [LINE],
//   ProgressReportApproval [LINE]
// ═════════════════════════════════════════════════════════════════════════════

export type ProgressReportState =
  | 'draft'
  | 'submitted'
  | 'in_review'
  | 'accepted'
  | 'rejected';

export type ProgressApprovalState = 'pending' | 'accepted' | 'rejected';

export type ProgressReportScopeType = 'full_plan' | 'single_measure' | 'integrated';

export interface ProgressReportLogEntry {
  id: number;
  actor: string;
  action: string;
  changed_at: string;
}

export interface ProgressReportRecord {
  id: number;
  code: string;
  entity_id: number;
  scorecard_id: number;
  scorecard_measure_id: number | null;
  bucket: TargetBucket | null;
  period_from: string;
  period_to: string;
  report_text: string | null;
  report_state: ProgressReportState;
  submitted_by_employee_id: number;
  submitted_at: string | null;
  committee_id: number | null;
  performance_form_template_id: number | null;
  is_integrated: boolean;
  state: 'active' | 'inactive';
  logs: ProgressReportLogEntry[];
}

export interface ProgressReportSourceRecord {
  id: number;
  entity_id: number;
  progress_report_id: number;
  source_progress_report_id: number;
  note: string | null;
  state: 'active' | 'inactive';
}

export interface ProgressReportApprovalRecord {
  id: number;
  entity_id: number;
  progress_report_id: number;
  step_order: number;
  step_name: string;
  approver_employee_id: number | null;
  approver_name: string;
  approver_role: string;
  approval_state: ProgressApprovalState;
  comments: string | null;
  seen_at: string | null;
  approved_at: string | null;
  state: 'active' | 'inactive';
}

export interface PmsReportTemplateRef {
  id: number;
  performance_framework_id: number;
  code: string;
  name: string;
}

export const pmsReportFormTemplates: PmsReportTemplateRef[] = [
  { id: 101, performance_framework_id: 1, code: 'ET404_FORM_04', name: 'Form 4 Report' },
  { id: 102, performance_framework_id: 1, code: 'ET404_FORM_09', name: 'Form 9 Summary' },
  { id: 103, performance_framework_id: 2, code: 'BSC_MONTHLY_RPT', name: 'BSC Monthly Sheet' },
  { id: 104, performance_framework_id: 3, code: 'RBM_QUARTER_RPT', name: 'LogFrame Quarterly Sheet' }
];

// ─── Option Arrays & Semantic Badge Helpers ──────────────────────────────────

export const progressReportStateOptions: Array<{ value: ProgressReportState; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'in_review', label: 'In Review' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'rejected', label: 'Rejected' }
];

export const reportBucketOptions: Array<{ value: TargetBucket; label: string }> = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'quarter', label: 'Quarter' },
  { value: 'half_year', label: 'Half-Year' },
  { value: 'year', label: 'Year' }
];

export const reportScopeOptions: Array<{ value: ProgressReportScopeType; label: string }> = [
  { value: 'full_plan', label: 'Full Plan' },
  { value: 'single_measure', label: 'Single Measure' },
  { value: 'integrated', label: 'Integrated' }
];

export function getReportStateLabel(state: ProgressReportState): string {
  return progressReportStateOptions.find((o) => o.value === state)?.label || state;
}

export function getReportStateColor(state: ProgressReportState): BadgeColor {
  switch (state) {
    case 'draft':
      return 'warning';
    case 'submitted':
      return 'blue';
    case 'in_review':
      return 'indigo';
    case 'accepted':
      return 'success';
    case 'rejected':
      return 'error';
  }
}

export function getReportBucketLabel(bucket: TargetBucket | null): string {
  if (!bucket) return 'Ad-Hoc';
  return getBucketLabel(bucket);
}

export function getReportBucketColor(bucket: TargetBucket | null): BadgeColor {
  switch (bucket) {
    case null:
      return 'warning';
    case 'day':
    case 'week':
      return 'blue';
    case 'month':
    case 'half_month':
      return 'indigo';
    case 'quarter':
      return 'purple';
    case 'half_year':
      return 'primary';
    case 'year':
      return 'success';
  }
}

export function resolveReportScope(report: Pick<ProgressReportRecord, 'is_integrated' | 'scorecard_measure_id'>): ProgressReportScopeType {
  if (report.is_integrated) return 'integrated';
  if (report.scorecard_measure_id) return 'single_measure';
  return 'full_plan';
}

export function getReportScopeLabel(scope: ProgressReportScopeType): string {
  return reportScopeOptions.find((o) => o.value === scope)?.label || scope;
}

export function getReportScopeColor(scope: ProgressReportScopeType): BadgeColor {
  if (scope === 'integrated') return 'purple';
  if (scope === 'single_measure') return 'blue';
  return 'indigo';
}

export function getReportTemplateById(id: number | null) {
  if (!id) return null;
  return pmsReportFormTemplates.find((t) => t.id === id) || null;
}

export function getFrameworkForReportScorecard(scorecardId: number) {
  const sc = scorecardsStore.value.find((s) => s.id === scorecardId);
  if (!sc) return null;
  const period = getPeriodRefById(sc.performance_period_id);
  return period ? getFrameworkById(period.performance_framework_id) || null : null;
}

// ─── Lineage, Window Overlap & Auto-Compiled Data Helpers ────────────────────

export function isDescendantScorecard(candidateChildId: number, parentScorecardId: number): boolean {
  if (!candidateChildId || !parentScorecardId || candidateChildId === parentScorecardId) return false;
  let current = scorecardsStore.value.find((s) => s.id === candidateChildId);
  const visited = new Set<number>([candidateChildId]);
  while (current && current.parent_id) {
    if (current.parent_id === parentScorecardId) return true;
    if (visited.has(current.parent_id)) break;
    visited.add(current.parent_id);
    current = scorecardsStore.value.find((s) => s.id === current?.parent_id);
  }
  return false;
}

export function windowsOverlap(aFrom: string, aTo: string, bFrom: string, bTo: string): boolean {
  if (!aFrom || !aTo || !bFrom || !bTo) return false;
  return aFrom <= bTo && bFrom <= aTo;
}

export function getCompiledActualsForReport(
  report: Pick<ProgressReportRecord, 'id' | 'scorecard_id' | 'scorecard_measure_id' | 'period_from' | 'period_to'>
): ScorecardMeasureActualRecord[] {
  return scorecardMeasureActualsStore.value.filter((r) => {
    if (r.state !== 'active') return false;
    if (report.id > 0 && r.progress_report_id === report.id) return true;
    if (r.scorecard_id !== report.scorecard_id) return false;
    if (report.scorecard_measure_id && r.scorecard_measure_id !== report.scorecard_measure_id) {
      return false;
    }
    return windowsOverlap(r.bucket_start, r.bucket_end, report.period_from, report.period_to);
  });
}

export interface CompiledActivityTargetRow {
  target: ScorecardActivityTargetRecord;
  activity: ScorecardActivityRecord;
}

export function getCompiledActivityTargetsForReport(
  report: Pick<ProgressReportRecord, 'id' | 'scorecard_id' | 'scorecard_measure_id' | 'period_from' | 'period_to'>
): CompiledActivityTargetRow[] {
  const activityById = new Map<number, ScorecardActivityRecord>(
    scorecardActivitiesStore.value.map((a) => [a.id, a])
  );
  const out: CompiledActivityTargetRow[] = [];
  for (const tgt of scorecardActivityTargetsStore.value) {
    if (tgt.state !== 'active') continue;
    const act = activityById.get(tgt.scorecard_activity_id);
    if (!act || act.state !== 'active') continue;
    if (report.id > 0 && tgt.progress_report_id === report.id) {
      out.push({ target: tgt, activity: act });
      continue;
    }
    if (act.scorecard_id !== report.scorecard_id) continue;
    if (report.scorecard_measure_id && act.scorecard_measure_id !== report.scorecard_measure_id) {
      continue;
    }
    if (windowsOverlap(tgt.bucket_start, tgt.bucket_end, report.period_from, report.period_to)) {
      out.push({ target: tgt, activity: act });
    }
  }
  return out;
}

export function getReportSources(reportId: number): ProgressReportSourceRecord[] {
  return progressReportSourcesStore.value.filter(
    (s) => s.progress_report_id === reportId && s.state === 'active'
  );
}

export function getReportApprovals(reportId: number): ProgressReportApprovalRecord[] {
  return progressReportApprovalsStore.value
    .filter((a) => a.progress_report_id === reportId && a.state === 'active')
    .sort((a, b) => a.step_order - b.step_order);
}

export function resolveReportDisplayMeta(report: ProgressReportRecord) {
  const sc = scorecardsStore.value.find((s) => s.id === report.scorecard_id) || null;
  const measure = report.scorecard_measure_id
    ? scorecardMeasuresStore.value.find((m) => m.id === report.scorecard_measure_id) || null
    : null;
  const sender = getEmployeeRefById(report.submitted_by_employee_id);
  const subject = sc ? resolveScorecardSubjectDisplay(sc) : null;
  return {
    scorecard: sc,
    scorecardCode: sc?.code || `SC-${report.scorecard_id}`,
    scorecardName: sc?.name || 'Scorecard',
    subjectName: subject?.subjectName || sender?.name || 'Owner',
    measureName: measure?.name || null,
    senderName: sender?.name || 'Employee',
    senderAvatar: sender?.avatar
  };
}

export function generateProgressReportCode(scorecardId: number): string {
  const sc = scorecardsStore.value.find((s) => s.id === scorecardId);
  const yearTag = sc?.code.includes('FY27') ? 'FY27' : '2018EC';
  const maxNum = progressReportsStore.value.reduce((max, r) => {
    const match = r.code.match(/(\d+)$/);
    const n = match ? Number(match[1]) : 0;
    return n > max ? n : max;
  }, 521);
  return `PRR-${yearTag}-${String(maxNum + 1).padStart(4, '0')}`;
}

export function stampCompiledLinksOnReportAccept(report: ProgressReportRecord) {
  for (const actual of scorecardMeasureActualsStore.value) {
    if (
      actual.state === 'active' &&
      actual.scorecard_id === report.scorecard_id &&
      (!report.scorecard_measure_id || actual.scorecard_measure_id === report.scorecard_measure_id) &&
      windowsOverlap(actual.bucket_start, actual.bucket_end, report.period_from, report.period_to) &&
      actual.progress_report_id === null
    ) {
      actual.progress_report_id = report.id;
    }
  }
  const activityById = new Map<number, ScorecardActivityRecord>(
    scorecardActivitiesStore.value.map((a) => [a.id, a])
  );
  for (const tgt of scorecardActivityTargetsStore.value) {
    if (tgt.state !== 'active') continue;
    const act = activityById.get(tgt.scorecard_activity_id);
    if (
      act &&
      act.scorecard_id === report.scorecard_id &&
      (!report.scorecard_measure_id || act.scorecard_measure_id === report.scorecard_measure_id) &&
      windowsOverlap(tgt.bucket_start, tgt.bucket_end, report.period_from, report.period_to) &&
      tgt.progress_report_id === null
    ) {
      tgt.progress_report_id = report.id;
    }
  }
}

// ─── Seeded Stores (Matching Designer 2 - hr_pms-v9.sql Lines 1018–1074) ─────

export const progressReportsStore = ref<ProgressReportRecord[]>([
  {
    id: 512,
    code: 'PRR-2018EC-0512',
    entity_id: 20,
    scorecard_id: 3,
    scorecard_measure_id: null,
    bucket: 'week',
    period_from: '2026-08-10',
    period_to: '2026-08-14',
    report_text:
      'Completed front-desk screening across 13 new licence dossiers and cleared all carryover files before Friday close.',
    report_state: 'accepted',
    submitted_by_employee_id: 204,
    submitted_at: '2026-08-14',
    committee_id: null,
    performance_form_template_id: 101,
    is_integrated: false,
    state: 'active',
    logs: [
      { id: 5123, actor: 'Girma Bekele', action: 'accepted weekly progress report PRR-2018EC-0512 at Bureau Head tier.', changed_at: '2026-08-15' },
      { id: 5122, actor: 'Tigist Alemu', action: 'accepted weekly file count with note: Good week; keep the Friday cut-off.', changed_at: '2026-08-15' },
      { id: 5121, actor: 'Selamawit Kebede', action: 'submitted weekly report PRR-2018EC-0512 for Form 4 verification.', changed_at: '2026-08-14' }
    ]
  },
  {
    id: 513,
    code: 'PRR-2018EC-0513',
    entity_id: 20,
    scorecard_id: 4,
    scorecard_measure_id: null,
    bucket: 'week',
    period_from: '2026-08-10',
    period_to: '2026-08-14',
    report_text:
      'Submitted weekly corporate renewal log; awaiting bank fee slip reconciliation on 3 applications.',
    report_state: 'rejected',
    submitted_by_employee_id: 203,
    submitted_at: '2026-08-14',
    committee_id: null,
    performance_form_template_id: 101,
    is_integrated: false,
    state: 'active',
    logs: [
      { id: 5132, actor: 'Tigist Alemu', action: 'rejected PRR-2018EC-0513: Day figures do not match registry files.', changed_at: '2026-08-15' },
      { id: 5131, actor: 'Dawit Teshome', action: 'submitted weekly progress report PRR-2018EC-0513.', changed_at: '2026-08-14' }
    ]
  },
  {
    id: 514,
    code: 'PRR-2018EC-0514',
    entity_id: 20,
    scorecard_id: 2,
    scorecard_measure_id: null,
    bucket: 'month',
    period_from: '2026-07-08',
    period_to: '2026-08-06',
    report_text:
      'Licensing Directorate cleared 94% of backlog applications under the 5-day statutory turnaround target during Hamle.',
    report_state: 'in_review',
    submitted_by_employee_id: 202,
    submitted_at: '2026-08-08',
    committee_id: 21,
    performance_form_template_id: 102,
    is_integrated: false,
    state: 'active',
    logs: [
      { id: 5142, actor: 'Tigist Alemu', action: 'recorded closest-manager endorsement and routed PRR-2018EC-0514 to Bureau Head.', changed_at: '2026-08-09' },
      { id: 5141, actor: 'Tigist Alemu', action: 'submitted Hamle monthly progress report PRR-2018EC-0514.', changed_at: '2026-08-08' }
    ]
  },
  {
    id: 516,
    code: 'PRR-FY27-0044',
    entity_id: 3,
    scorecard_id: 5,
    scorecard_measure_id: null,
    bucket: 'month',
    period_from: '2026-08-07',
    period_to: '2026-09-05',
    report_text:
      'Completed August bank and payroll sub-ledger close by working day 3 with zero reconciliation variances.',
    report_state: 'submitted',
    submitted_by_employee_id: 22,
    submitted_at: '2026-09-06',
    committee_id: 6,
    performance_form_template_id: 103,
    is_integrated: false,
    state: 'active',
    logs: [
      { id: 5161, actor: 'Rahel Desta', action: 'submitted August monthly close report PRR-FY27-0044 to Finance Director.', changed_at: '2026-09-06' }
    ]
  },
  {
    id: 518,
    code: 'PRR-2018EC-0518',
    entity_id: 20,
    scorecard_id: 3,
    scorecard_measure_id: 13,
    bucket: 'month',
    period_from: '2026-07-08',
    period_to: '2026-08-06',
    report_text:
      'Indicator-level Hamle report confirming 52 new licence files examined against the 48-file monthly target.',
    report_state: 'accepted',
    submitted_by_employee_id: 204,
    submitted_at: '2026-08-07',
    committee_id: null,
    performance_form_template_id: 101,
    is_integrated: false,
    state: 'active',
    logs: [
      { id: 5182, actor: 'Tigist Alemu', action: 'verified indicator actual (52 files) and accepted PRR-2018EC-0518.', changed_at: '2026-08-08' },
      { id: 5181, actor: 'Selamawit Kebede', action: 'submitted indicator progress report PRR-2018EC-0518.', changed_at: '2026-08-07' }
    ]
  },
  {
    id: 519,
    code: 'PRR-2018EC-0519',
    entity_id: 20,
    scorecard_id: 2,
    scorecard_measure_id: null,
    bucket: 'month',
    period_from: '2026-08-07',
    period_to: '2026-09-05',
    report_text:
      'Consolidated Nehase directorate progress report aggregating weekly examiner reports from Teams 1 and 2.',
    report_state: 'draft',
    submitted_by_employee_id: 202,
    submitted_at: null,
    committee_id: 21,
    performance_form_template_id: 102,
    is_integrated: true,
    state: 'active',
    logs: [
      { id: 5191, actor: 'Tigist Alemu', action: 'opened integrated Nehase directorate consolidation draft PRR-2018EC-0519.', changed_at: '2026-09-06' }
    ]
  },
  {
    id: 520,
    code: 'PRR-2018EC-0520',
    entity_id: 20,
    scorecard_id: 1,
    scorecard_measure_id: null,
    bucket: 'month',
    period_from: '2026-07-08',
    period_to: '2026-08-06',
    report_text:
      'Bureau-wide Hamle executive progress synthesis combining Licensing Directorate and individual indicator summaries.',
    report_state: 'draft',
    submitted_by_employee_id: 201,
    submitted_at: null,
    committee_id: 21,
    performance_form_template_id: 102,
    is_integrated: true,
    state: 'active',
    logs: [
      { id: 5201, actor: 'Girma Bekele', action: 'prepared institutional Hamle consolidation draft PRR-2018EC-0520.', changed_at: '2026-08-10' }
    ]
  },
  {
    id: 521,
    code: 'PRR-2018EC-0521',
    entity_id: 20,
    scorecard_id: 1,
    scorecard_measure_id: null,
    bucket: null,
    period_from: '2026-09-11',
    period_to: '2026-09-25',
    report_text:
      'Special briefing on regional e-licensing scanner uptime and weekend backlog clearance protocol.',
    report_state: 'accepted',
    submitted_by_employee_id: 202,
    submitted_at: '2026-09-26',
    committee_id: 21,
    performance_form_template_id: null,
    is_integrated: false,
    state: 'active',
    logs: [
      { id: 5212, actor: 'Girma Bekele', action: 'accepted ad-hoc operational briefing PRR-2018EC-0521.', changed_at: '2026-09-27' },
      { id: 5211, actor: 'Tigist Alemu', action: 'filed ad-hoc progress briefing for Bureau Head review.', changed_at: '2026-09-26' }
    ]
  }
]);

export const progressReportSourcesStore = ref<ProgressReportSourceRecord[]>([
  {
    id: 1,
    entity_id: 20,
    progress_report_id: 519,
    source_progress_report_id: 512,
    note: 'Taken whole from Weekly Form 4 verified count.',
    state: 'active'
  },
  {
    id: 2,
    entity_id: 20,
    progress_report_id: 519,
    source_progress_report_id: 513,
    note: 'Waiting for corrected resubmission after registry mismatch.',
    state: 'active'
  },
  {
    id: 3,
    entity_id: 20,
    progress_report_id: 520,
    source_progress_report_id: 518,
    note: 'Summarised into institutional licensing turnaround brief.',
    state: 'active'
  },
  {
    id: 4,
    entity_id: 20,
    progress_report_id: 520,
    source_progress_report_id: 514,
    note: 'Pending Bureau Head acceptance on Licensing Hamle monthly pack.',
    state: 'active'
  }
]);

export const progressReportApprovalsStore = ref<ProgressReportApprovalRecord[]>([
  // Report 512 (Accepted)
  {
    id: 9201,
    entity_id: 20,
    progress_report_id: 512,
    step_order: 1,
    step_name: 'Closest Manager',
    approver_employee_id: 202,
    approver_name: 'Tigist Alemu',
    approver_role: 'Licensing Director',
    approval_state: 'accepted',
    comments: 'Good week; keep the Friday cut-off.',
    seen_at: '2026-08-15',
    approved_at: '2026-08-15',
    state: 'active'
  },
  {
    id: 9202,
    entity_id: 20,
    progress_report_id: 512,
    step_order: 2,
    step_name: 'General Manager',
    approver_employee_id: 201,
    approver_name: 'Girma Bekele',
    approver_role: 'Bureau Head',
    approval_state: 'accepted',
    comments: 'Verified against weekly service window totals.',
    seen_at: '2026-08-15',
    approved_at: '2026-08-15',
    state: 'active'
  },
  // Report 513 (Rejected)
  {
    id: 9203,
    entity_id: 20,
    progress_report_id: 513,
    step_order: 1,
    step_name: 'Closest Manager',
    approver_employee_id: 202,
    approver_name: 'Tigist Alemu',
    approver_role: 'Licensing Director',
    approval_state: 'rejected',
    comments: 'Day figures do not match registry files.',
    seen_at: '2026-08-15',
    approved_at: '2026-08-15',
    state: 'active'
  },
  // Report 514 (In Review — Step 1 Accepted, Step 2 Unread/Pending)
  {
    id: 9204,
    entity_id: 20,
    progress_report_id: 514,
    step_order: 1,
    step_name: 'Closest Manager',
    approver_employee_id: 202,
    approver_name: 'Tigist Alemu',
    approver_role: 'Licensing Director',
    approval_state: 'accepted',
    comments: 'Backlog trend is right.',
    seen_at: '2026-08-08',
    approved_at: '2026-08-09',
    state: 'active'
  },
  {
    id: 9205,
    entity_id: 20,
    progress_report_id: 514,
    step_order: 2,
    step_name: 'General Manager',
    approver_employee_id: 201,
    approver_name: 'Girma Bekele',
    approver_role: 'Bureau Head',
    approval_state: 'pending',
    comments: null,
    seen_at: null,
    approved_at: null,
    state: 'active'
  },
  // Report 516 (Submitted — Corporate BSC Step 1 Seen & Pending)
  {
    id: 9206,
    entity_id: 3,
    progress_report_id: 516,
    step_order: 1,
    step_name: 'Finance Director',
    approver_employee_id: 44,
    approver_name: 'Marta Tadesse',
    approver_role: 'Finance Director',
    approval_state: 'pending',
    comments: null,
    seen_at: '2026-09-06',
    approved_at: null,
    state: 'active'
  },
  // Report 518 (Accepted Single-Measure)
  {
    id: 9207,
    entity_id: 20,
    progress_report_id: 518,
    step_order: 1,
    step_name: 'Closest Manager',
    approver_employee_id: 202,
    approver_name: 'Tigist Alemu',
    approver_role: 'Licensing Director',
    approval_state: 'accepted',
    comments: 'Verified against e-licensing Hamle monthly export.',
    seen_at: '2026-08-08',
    approved_at: '2026-08-08',
    state: 'active'
  },
  // Report 521 (Accepted Ad-Hoc)
  {
    id: 9208,
    entity_id: 20,
    progress_report_id: 521,
    step_order: 1,
    step_name: 'General Manager',
    approver_employee_id: 201,
    approver_name: 'Girma Bekele',
    approver_role: 'Bureau Head',
    approval_state: 'accepted',
    comments: 'Weekend batch scanner protocol endorsed.',
    seen_at: '2026-09-27',
    approved_at: '2026-09-27',
    state: 'active'
  }
]);
