import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import { formatDisplayDate } from '../../utils/dateFormat';
import { getEmployeeRefById } from './scorecardData';
import {
  performanceReviewsStore,
  performanceReviewEmployeesStore,
  doesReviewRatePerformance,
  type PerformanceReviewRecord,
  type PerformanceReviewEmployeeRecord
} from './performanceReviewData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.7 — MONTHLY RESULTS (`PerformanceMonthlyResult` [DIST])
// Authoritative SQL: PMS/Designer 2 - hr_pms-v9.sql (lines 1448–1481)
// ═════════════════════════════════════════════════════════════════════════════

export type MonthlyConfirmationStatus = 'confirmed' | 'draft';

export interface PerformanceMonthlyResultRecord {
  id: number;
  entity_id: number;
  performance_period_id: number;
  employee_id: number;
  scorecard_id: number | null;
  organization_unit_id: number;
  performance_team_id: number | null;
  month_start: string;
  score: number | null;
  supervisor_comment: string | null;
  performance_review_id: number | null;
  approved_by_employee_id: number | null;
  approved_at: string | null;
  state: 'active' | 'inactive';
}

export const monthlyResultStatusOptions: Array<{
  value: MonthlyConfirmationStatus;
  label: string;
}> = [
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'draft', label: 'Draft' }
];

// ─── Date Window & Rated Weekly Score Aggregation Helpers ────────────────────

export function getFiscalMonthEnd(monthStart: string): string {
  if (!monthStart) return '';
  const d = new Date(`${monthStart}T00:00:00`);
  if (Number.isNaN(d.getTime())) return monthStart;
  d.setDate(d.getDate() + 29);
  return d.toISOString().slice(0, 10);
}

export function windowsOverlap(aFrom: string, aTo: string, bFrom: string, bTo: string): boolean {
  if (!aFrom || !aTo || !bFrom || !bTo) return false;
  return aFrom <= bTo && bFrom <= aTo;
}

export interface ContributingRatedReviewRow {
  review: PerformanceReviewRecord;
  entry: PerformanceReviewEmployeeRecord;
}

export function getContributingRatedReviews(
  employeeId: number,
  monthStart: string
): ContributingRatedReviewRow[] {
  if (!employeeId || !monthStart) return [];
  const monthEnd = getFiscalMonthEnd(monthStart);
  const reviewMap = new Map<number, PerformanceReviewRecord>(
    performanceReviewsStore.value
      .filter((r) => r.state === 'active' && r.review_state !== 'cancelled')
      .map((r) => [r.id, r])
  );

  const list: ContributingRatedReviewRow[] = [];
  for (const entry of performanceReviewEmployeesStore.value) {
    if (entry.state !== 'active' || entry.employee_id !== employeeId) continue;
    const rev = reviewMap.get(entry.performance_review_id);
    if (!rev || !doesReviewRatePerformance(rev)) continue;
    if (entry.period_score === null) continue;
    if (windowsOverlap(rev.covers_from, rev.covers_to, monthStart, monthEnd)) {
      list.push({ review: rev, entry });
    }
  }
  return list.sort((a, b) => a.review.covers_from.localeCompare(b.review.covers_from));
}

export function computeDerivedMonthlyScore(
  employeeId: number,
  monthStart: string
): number | null {
  const rows = getContributingRatedReviews(employeeId, monthStart);
  if (rows.length === 0) return null;
  const total = rows.reduce((sum, r) => sum + Number(r.entry.period_score || 0), 0);
  return Number((total / rows.length).toFixed(2));
}

// ─── Confirmation Status & Sitting Resolution (SQL Rule) ─────────────────────

export function getLinkedReview(reviewId: number | null): PerformanceReviewRecord | null {
  if (!reviewId) return null;
  return performanceReviewsStore.value.find((r) => r.id === reviewId) || null;
}

export function isMonthlyResultConfirmed(row: PerformanceMonthlyResultRecord): boolean {
  if (row.approved_at) return true;
  const sitting = getLinkedReview(row.performance_review_id);
  return Boolean(sitting && sitting.approved_at);
}

export interface MonthlyConfirmationMeta {
  status: MonthlyConfirmationStatus;
  label: string;
  color: BadgeColor;
  confirmedByText: string;
  confirmedDate: string | null;
}

export function getMonthlyConfirmationMeta(
  row: PerformanceMonthlyResultRecord
): MonthlyConfirmationMeta {
  const sitting = getLinkedReview(row.performance_review_id);
  if (row.approved_at) {
    const emp = row.approved_by_employee_id
      ? getEmployeeRefById(row.approved_by_employee_id)
      : null;
    return {
      status: 'confirmed',
      label: 'Confirmed',
      color: 'success',
      confirmedByText: emp ? emp.name : 'Supervisor',
      confirmedDate: row.approved_at
    };
  }
  if (sitting && sitting.approved_at) {
    return {
      status: 'confirmed',
      label: 'Confirmed',
      color: 'success',
      confirmedByText: sitting.code,
      confirmedDate: sitting.approved_at
    };
  }
  return {
    status: 'draft',
    label: 'Draft',
    color: 'warning',
    confirmedByText: sitting ? `${sitting.code} (Pending)` : 'Unconfirmed',
    confirmedDate: null
  };
}

// ─── Period Trend & Unit Month Ranking (Derived Read-Only Analytics) ────────

export interface EmployeePeriodTrendResult {
  rows: PerformanceMonthlyResultRecord[];
  derivedAverage: number | null;
}

export function getEmployeePeriodTrend(
  employeeId: number,
  periodId: number
): EmployeePeriodTrendResult {
  const rows = performanceMonthlyResultsStore.value
    .filter(
      (r) =>
        r.state === 'active' &&
        r.employee_id === employeeId &&
        r.performance_period_id === periodId
    )
    .sort((a, b) => a.month_start.localeCompare(b.month_start));
  const scored = rows.filter((r) => r.score !== null);
  const derivedAverage =
    scored.length > 0
      ? Number((scored.reduce((s, r) => s + Number(r.score || 0), 0) / scored.length).toFixed(2))
      : null;
  return { rows, derivedAverage };
}

export function getUnitMonthRank(
  record: PerformanceMonthlyResultRecord
): { rank: number; total: number } | null {
  if (record.score === null) return null;
  const peers = performanceMonthlyResultsStore.value
    .filter(
      (r) =>
        r.state === 'active' &&
        r.organization_unit_id === record.organization_unit_id &&
        r.month_start === record.month_start &&
        r.score !== null
    )
    .sort((a, b) => Number(b.score || 0) - Number(a.score || 0));

  const idx = peers.findIndex((p) => p.id === record.id);
  if (idx === -1) return null;
  return { rank: idx + 1, total: peers.length };
}

export function formatMonthLabel(monthStart: string): string {
  return formatDisplayDate(monthStart);
}

// ─── Seeded Store (Designer 2 - hr_pms-v9.sql Lines 1474–1480) ──────────────

export const performanceMonthlyResultsStore = ref<PerformanceMonthlyResultRecord[]>([
  {
    id: 1,
    entity_id: 20,
    performance_period_id: 2,
    employee_id: 204,
    scorecard_id: 3,
    organization_unit_id: 51,
    performance_team_id: 1,
    month_start: '2026-07-08',
    score: 91,
    supervisor_comment: 'Strong Hamle intake throughput and zero checklist errors.',
    performance_review_id: 320,
    approved_by_employee_id: null,
    approved_at: null,
    state: 'active'
  },
  {
    id: 2,
    entity_id: 20,
    performance_period_id: 2,
    employee_id: 204,
    scorecard_id: 3,
    organization_unit_id: 51,
    performance_team_id: 1,
    month_start: '2026-08-07',
    score: 93.5,
    supervisor_comment: 'Cleared carry-over backlog and coached new desk examiners.',
    performance_review_id: 321,
    approved_by_employee_id: null,
    approved_at: null,
    state: 'active'
  },
  {
    id: 3,
    entity_id: 20,
    performance_period_id: 2,
    employee_id: 205,
    scorecard_id: 3,
    organization_unit_id: 51,
    performance_team_id: 1,
    month_start: '2026-07-08',
    score: 66,
    supervisor_comment: 'Improve daily submission punctuality during peak intake weeks.',
    performance_review_id: 320,
    approved_by_employee_id: null,
    approved_at: null,
    state: 'active'
  },
  {
    id: 4,
    entity_id: 20,
    performance_period_id: 2,
    employee_id: 206,
    scorecard_id: 4,
    organization_unit_id: 51,
    performance_team_id: 1,
    month_start: '2026-08-07',
    score: 95,
    supervisor_comment: 'Top unit score for Nehase corporate verification accuracy.',
    performance_review_id: 321,
    approved_by_employee_id: null,
    approved_at: null,
    state: 'active'
  },
  {
    id: 5,
    entity_id: 3,
    performance_period_id: 4,
    employee_id: 22,
    scorecard_id: 5,
    organization_unit_id: 6,
    performance_team_id: 3,
    month_start: '2026-08-07',
    score: 88,
    supervisor_comment: 'Day-3 payroll and bank close delivered on target.',
    performance_review_id: null,
    approved_by_employee_id: 44,
    approved_at: '2026-09-10',
    state: 'active'
  },
  {
    id: 6,
    entity_id: 20,
    performance_period_id: 2,
    employee_id: 205,
    scorecard_id: 3,
    organization_unit_id: 51,
    performance_team_id: 1,
    month_start: '2026-08-07',
    score: 64.5,
    supervisor_comment: 'Awaiting monthly confirmation after Nehase leave adjustment.',
    performance_review_id: null,
    approved_by_employee_id: null,
    approved_at: null,
    state: 'active'
  },
  {
    id: 7,
    entity_id: 20,
    performance_period_id: 2,
    employee_id: 203,
    scorecard_id: 4,
    organization_unit_id: 51,
    performance_team_id: 1,
    month_start: '2026-08-07',
    score: 89.2,
    supervisor_comment: null,
    performance_review_id: null,
    approved_by_employee_id: null,
    approved_at: null,
    state: 'active'
  },
  {
    id: 8,
    entity_id: 20,
    performance_period_id: 2,
    employee_id: 204,
    scorecard_id: 3,
    organization_unit_id: 51,
    performance_team_id: 1,
    month_start: '2026-09-11',
    score: 94.0,
    supervisor_comment: 'Meskerem preliminary score ready for supervisor sign-off.',
    performance_review_id: null,
    approved_by_employee_id: null,
    approved_at: null,
    state: 'active'
  }
]);
