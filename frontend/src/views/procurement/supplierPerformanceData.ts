import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';

/**
 * Supplier Performance data layer — FULL Section #11 [PRMS01-13].
 * Schema source: Designer 1 - Procurement-v4.sql #11:
 *   1. SupplierKpiGroup [DIST][INH] + SupplierKpiGroupLine [LINE] (100% per group)
 *   2. SupplierRatingBand [DIST][INH]
 *   3. SupplierScorecard [DIST] (linked to supplier_kpi_group_id)
 *   4. SupplierScorecardLine [LINE] (linked to supplier_kpi_group_line_id)
 *   5. SupplierImprovementAction [DIST]
 */

// ─── Authoritative #0.11 Lookup Enums ────────────────────────────────────────
export type CriterionSource =
  | 'delivery_on_time'
  | 'delivery_in_full'
  | 'otif'
  | 'quality_acceptance'
  | 'lead_time'
  | 'price_variance'
  | 'invoice_accuracy'
  | 'responsiveness'
  | 'claims'
  | 'manual';

export type ScorecardGradeKey =
  | 'excellent'
  | 'satisfactory'
  | 'needs_improvement'
  | 'unsatisfactory';

export type ScorecardPeriodType =
  | 'monthly'
  | 'quarterly'
  | 'semi_annual'
  | 'annual'
  | 'per_contract';

export type ScorecardStatus =
  | 'draft'
  | 'calculated'
  | 'reviewed'
  | 'approved'
  | 'published'
  | 'cancelled';

export type ImprovementActionType =
  | 'corrective'
  | 'preventive'
  | 'training'
  | 'process_change'
  | 'warning'
  | 'probation'
  | 'category_restriction';

export type ImprovementActionStatus =
  | 'open'
  | 'in_progress'
  | 'completed'
  | 'verified'
  | 'overdue'
  | 'escalated'
  | 'cancelled';

// ─── 1A. SupplierKpiGroup [DIST][INH] ────────────────────────────────────────
export interface SupplierKpiGroupRecord {
  id: number;
  uuid: string;
  code: string;
  name: string;
  description: string;
  is_default: boolean;
  effective_from: string;
  effective_to: string | null;
  procurement_category_id: string | null;
  entity_id: string;
  state: 'active' | 'inactive';
}

// ─── 1B. SupplierKpiGroupLine [LINE] ─────────────────────────────────────────
export interface SupplierKpiGroupLineRecord {
  id: number;
  uuid: string;
  supplier_kpi_group_id: number;
  code: string;
  name: string;
  weight_percent: number;
  target_value: number | null;
  floor_value: number | null;
  display_order: number;
  source_lookup_value_id: CriterionSource;
  state: 'active' | 'inactive';
}

// ─── 2. SupplierRatingBand [DIST][INH] ───────────────────────────────────────
export interface RatingBandRecord {
  id: number;
  uuid: string;
  minimum_score: number;
  maximum_score: number;
  consequence: string;
  requires_improvement_action: boolean;
  effective_from: string;
  effective_to: string | null;
  grade_lookup_value_id: ScorecardGradeKey;
  entity_id: string;
  state: 'active' | 'inactive';
}

// ─── 3. SupplierScorecard [DIST] ─────────────────────────────────────────────
export interface SupplierScorecardRecord {
  id: number;
  uuid: string;
  scorecard_number: string;
  evaluation_period_start: string; // YYYY-MM-DD
  evaluation_period_end: string; // YYYY-MM-DD
  overall_score: number;
  review_note: string;
  recommendation: string;
  published_at: string | null;
  period_type_lookup_value_id: ScorecardPeriodType;
  procurement_category_id: string | null;
  supplier_kpi_group_id: number;
  supplier_rating_band_id: number;
  entity_id: string;
  supplier_id: string;
  evaluated_by: string;
  document_id: string;
  scorecard_status_lookup_value_id: ScorecardStatus;
  state: 'active' | 'inactive';
}

// ─── 4. SupplierScorecardLine [LINE] ─────────────────────────────────────────
export interface SupplierScorecardLineRecord {
  id: number;
  uuid: string;
  measured_value: number | null;
  score: number;
  comment: string;
  supplier_scorecard_id: number;
  supplier_kpi_group_line_id: number;
  evaluator_employee_id: string | null;
  state: 'active' | 'inactive';
}

// ─── 5. SupplierImprovementAction [DIST] ─────────────────────────────────────
export interface SupplierImprovementActionRecord {
  id: number;
  uuid: string;
  code: string;
  title: string;
  finding: string;
  required_action: string;
  target_date: string; // YYYY-MM-DD
  completed_at: string | null;
  verification_note: string;
  verified_at: string | null;
  effectiveness_note: string;
  effectiveness_verified_at: string | null;
  action_type_lookup_value_id: ImprovementActionType;
  supplier_scorecard_id: number | null;
  supplier_claim_id: string | null;
  entity_id: string;
  supplier_id: string;
  owner_employee_id: string;
  improvement_action_status_lookup_value_id: ImprovementActionStatus;
  state: 'active' | 'inactive';
}

export interface PerformanceActivityEntry {
  id: number;
  entityType: 'scorecard' | 'action';
  entityId: number;
  actor: string;
  action: string;
  timestamp: string;
  linkLabel?: string;
  linkTo?: string;
}

// ─── Lookup Option Lists ─────────────────────────────────────────────────────
export interface CriterionSourceMeta {
  value: CriterionSource;
  label: string;
  unit: string;
  unitLabel: string;
  direction: 'higher_better' | 'lower_better';
  directionLabel: string;
  defaultTarget: number;
  defaultFloor: number;
  step: number;
  targetHint: string;
  floorHint: string;
}

export const criterionSourceMeta: Record<CriterionSource, CriterionSourceMeta> = {
  delivery_on_time: {
    value: 'delivery_on_time',
    label: 'Delivery',
    unit: '%',
    unitLabel: 'Percentage (%)',
    direction: 'higher_better',
    directionLabel: 'Higher is better',
    defaultTarget: 100,
    defaultFloor: 0,
    step: 1,
    targetHint: 'Full marks (% — e.g. 100%)',
    floorHint: 'Zero marks (% — minimum allowed, e.g. 0%)'
  },
  delivery_in_full: {
    value: 'delivery_in_full',
    label: 'In-Full',
    unit: '%',
    unitLabel: 'Percentage (%)',
    direction: 'higher_better',
    directionLabel: 'Higher is better',
    defaultTarget: 100,
    defaultFloor: 0,
    step: 1,
    targetHint: 'Full marks (% — e.g. 100%)',
    floorHint: 'Zero marks (% — minimum allowed, e.g. 0%)'
  },
  otif: {
    value: 'otif',
    label: 'OTIF',
    unit: '%',
    unitLabel: 'Percentage (%)',
    direction: 'higher_better',
    directionLabel: 'Higher is better',
    defaultTarget: 100,
    defaultFloor: 0,
    step: 1,
    targetHint: 'Full marks (% — e.g. 100%)',
    floorHint: 'Zero marks (% — minimum allowed, e.g. 0%)'
  },
  quality_acceptance: {
    value: 'quality_acceptance',
    label: 'Quality',
    unit: '%',
    unitLabel: 'Percentage (%)',
    direction: 'higher_better',
    directionLabel: 'Higher is better',
    defaultTarget: 100,
    defaultFloor: 0,
    step: 1,
    targetHint: 'Full marks (% — e.g. 100%)',
    floorHint: 'Zero marks (% — minimum allowed, e.g. 0%)'
  },
  lead_time: {
    value: 'lead_time',
    label: 'Lead Time',
    unit: '%',
    unitLabel: 'Adherence (%)',
    direction: 'higher_better',
    directionLabel: 'Higher is better',
    defaultTarget: 100,
    defaultFloor: 0,
    step: 1,
    targetHint: 'Full marks (% SLA met — e.g. 100%)',
    floorHint: 'Zero marks (% — minimum allowed, e.g. 0%)'
  },
  price_variance: {
    value: 'price_variance',
    label: 'Price',
    unit: '%',
    unitLabel: 'Variance (%)',
    direction: 'lower_better',
    directionLabel: 'Lower is better',
    defaultTarget: 0,
    defaultFloor: 5,
    step: 0.5,
    targetHint: 'Full marks (% variance — 0% means no overrun)',
    floorHint: 'Zero marks (% — max overrun allowed, e.g. 5%)'
  },
  invoice_accuracy: {
    value: 'invoice_accuracy',
    label: 'Invoice',
    unit: '%',
    unitLabel: 'Percentage (%)',
    direction: 'higher_better',
    directionLabel: 'Higher is better',
    defaultTarget: 100,
    defaultFloor: 0,
    step: 1,
    targetHint: 'Full marks (% — e.g. 100%)',
    floorHint: 'Zero marks (% — minimum allowed, e.g. 0%)'
  },
  responsiveness: {
    value: 'responsiveness',
    label: 'Response',
    unit: '%',
    unitLabel: 'SLA Met (%)',
    direction: 'higher_better',
    directionLabel: 'Higher is better',
    defaultTarget: 100,
    defaultFloor: 0,
    step: 1,
    targetHint: 'Full marks (% — e.g. 100%)',
    floorHint: 'Zero marks (% — minimum allowed, e.g. 0%)'
  },
  claims: {
    value: 'claims',
    label: 'Claims',
    unit: 'claims',
    unitLabel: 'Claim Count',
    direction: 'lower_better',
    directionLabel: 'Lower is better',
    defaultTarget: 0,
    defaultFloor: 3,
    step: 1,
    targetHint: 'Full marks (0 claims is ideal)',
    floorHint: 'Zero marks (max claims allowed, e.g. 3)'
  },
  manual: {
    value: 'manual',
    label: 'Manual',
    unit: 'pts',
    unitLabel: '1–5 Scale (or blank)',
    direction: 'higher_better',
    directionLabel: 'Higher is better',
    defaultTarget: 5,
    defaultFloor: 1,
    step: 0.5,
    targetHint: 'Full marks (e.g. 5 on a 1–5 scale, or blank for direct 0–100)',
    floorHint: 'Zero marks (e.g. 1 on a 1–5 scale, or blank)'
  }
};

export const criterionSourceOptions: { value: CriterionSource; label: string }[] = (
  Object.values(criterionSourceMeta) as CriterionSourceMeta[]
).map((m) => ({ value: m.value, label: m.label }));

export const scorecardGradeOptions: { value: ScorecardGradeKey; label: string; color: BadgeColor }[] = [
  { value: 'excellent', label: 'Excellent', color: 'success' },
  { value: 'satisfactory', label: 'Satisfactory', color: 'blue' },
  { value: 'needs_improvement', label: 'Needs Improvement', color: 'warning' },
  { value: 'unsatisfactory', label: 'Unsatisfactory', color: 'error' }
];

export const scorecardPeriodTypeOptions: { value: ScorecardPeriodType; label: string; color: BadgeColor }[] = [
  { value: 'monthly', label: 'Monthly', color: 'blue' },
  { value: 'quarterly', label: 'Quarterly', color: 'indigo' },
  { value: 'semi_annual', label: 'Semi-Annual', color: 'purple' },
  { value: 'annual', label: 'Annual', color: 'primary' },
  { value: 'per_contract', label: 'Per Contract', color: 'warning' }
];

export const scorecardStatusOptions: { value: ScorecardStatus; label: string; color: BadgeColor }[] = [
  { value: 'draft', label: 'Draft', color: 'warning' },
  { value: 'calculated', label: 'Calculated', color: 'blue' },
  { value: 'reviewed', label: 'Reviewed', color: 'indigo' },
  { value: 'approved', label: 'Approved', color: 'success' },
  { value: 'published', label: 'Published', color: 'primary' },
  { value: 'cancelled', label: 'Cancelled', color: 'error' }
];

export const improvementActionTypeOptions: { value: ImprovementActionType; label: string; color: BadgeColor }[] = [
  { value: 'corrective', label: 'Corrective Action', color: 'error' },
  { value: 'preventive', label: 'Preventive Action', color: 'blue' },
  { value: 'training', label: 'Supplier Training', color: 'indigo' },
  { value: 'process_change', label: 'Process Change', color: 'purple' },
  { value: 'warning', label: 'Formal Warning', color: 'warning' },
  { value: 'probation', label: 'Probation', color: 'error' },
  { value: 'category_restriction', label: 'Category Restriction', color: 'error' }
];

export const improvementActionStatusOptions: { value: ImprovementActionStatus; label: string; color: BadgeColor }[] = [
  { value: 'open', label: 'Open', color: 'blue' },
  { value: 'in_progress', label: 'In Progress', color: 'indigo' },
  { value: 'completed', label: 'Completed', color: 'purple' },
  { value: 'verified', label: 'Verified', color: 'success' },
  { value: 'overdue', label: 'Overdue', color: 'warning' },
  { value: 'escalated', label: 'Escalated', color: 'error' },
  { value: 'cancelled', label: 'Cancelled', color: 'error' }
];

export const performanceSupplierOptions = [
  { value: 'SUP-501', label: 'Ethio Telecom' },
  { value: 'SUP-502', label: 'Shoa Supermarket' },
  { value: 'SUP-503', label: 'Siemens AG' },
  { value: 'SUP-540', label: 'Queens Supermarket' }
];

export const performanceEmployeeOptions = [
  { value: 'EMP-88', label: 'Hanna Girma' },
  { value: 'EMP-90', label: 'Yonas Alemu' },
  { value: 'EMP-91', label: 'Meseret Tadesse' },
  { value: 'EMP-92', label: 'Abebe Kassa' }
];

export const performanceClaimOptions = [
  { value: '', label: 'None' },
  { value: 'CLM-2026-0002', label: 'CLM-2026-0002 — Short Delivery (Ethio Telecom)' },
  { value: 'CLM-2026-0005', label: 'CLM-2026-0005 — Cold-Chain Breach (Shoa Supermarket)' }
];

export const performanceCategoryOptions = [
  { value: '', label: 'All Spend / Default' },
  { value: 'CAT-FB', label: 'Food & Beverage' },
  { value: 'CAT-CAPEX', label: 'Kitchen Equipment & CAPEX' },
  { value: 'CAT-CHEM', label: 'Housekeeping & Laundry Chemicals' },
  { value: 'CAT-FAC', label: 'Facility & Maintenance Services' }
];

// ─── Helpers ─────────────────────────────────────────────────────────────────
export function getCriterionSourceLabel(val: CriterionSource): string {
  return criterionSourceOptions.find((o) => o.value === val)?.label ?? val;
}

export function getCriterionSourceMeta(val: CriterionSource | '' | null | undefined): CriterionSourceMeta {
  if (val && val in criterionSourceMeta) {
    return criterionSourceMeta[val as CriterionSource];
  }
  return criterionSourceMeta.manual;
}

export function formatKpiThresholdValue(
  value: number | null | undefined,
  source: CriterionSource | '' | null | undefined
): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  const meta = getCriterionSourceMeta(source);
  if (meta.unit === '%') return `${value}%`;
  if (meta.unit === 'claims') return `${value} ${Number(value) === 1 ? 'claim' : 'claims'}`;
  return String(value);
}

/**
 * Converts a raw measured_value into a 0..100 score using linear interpolation
 * between floor_value (0 pts) and target_value (100 pts), supporting both
 * higher-is-better (target > floor) and lower-is-better (target < floor).
 */
export function computeKpiScoreFromMeasured(
  measured: number,
  target: number | null | undefined,
  floor: number | null | undefined
): number | null {
  if (
    target === null ||
    target === undefined ||
    floor === null ||
    floor === undefined ||
    Number.isNaN(Number(measured))
  ) {
    return null;
  }
  const t = Number(target);
  const f = Number(floor);
  if (t === f) return null;
  const raw = ((Number(measured) - f) / (t - f)) * 100;
  return Number(Math.min(100, Math.max(0, raw)).toFixed(1));
}

export function validateKpiBounds(
  source: CriterionSource | '' | null | undefined,
  target: number | '' | null | undefined,
  floor: number | '' | null | undefined
): { error?: string; warning?: string } {
  const hasTarget = target !== '' && target !== null && target !== undefined && !Number.isNaN(Number(target));
  const hasFloor = floor !== '' && floor !== null && floor !== undefined && !Number.isNaN(Number(floor));
  if (!hasTarget || !hasFloor) return {};
  const t = Number(target);
  const f = Number(floor);
  if (t === f) {
    return { error: 'Target and Floor cannot be equal.' };
  }
  const meta = getCriterionSourceMeta(source);
  if (meta.direction === 'higher_better' && t < f) {
    return { warning: 'Higher is better: Target should exceed Floor.' };
  }
  if (meta.direction === 'lower_better' && t > f) {
    return { warning: 'Lower is better: Target should be below Floor.' };
  }
  return {};
}

export function describeKpiRule(
  source: CriterionSource | '' | null | undefined,
  target: number | '' | null | undefined,
  floor: number | '' | null | undefined
): string {
  const meta = getCriterionSourceMeta(source);
  const hasTarget = target !== '' && target !== null && target !== undefined && !Number.isNaN(Number(target));
  const hasFloor = floor !== '' && floor !== null && floor !== undefined && !Number.isNaN(Number(floor));
  if (!hasTarget && !hasFloor) {
    return meta.value === 'manual'
      ? 'No target/floor set — evaluators enter a direct 0–100 score on the scorecard.'
      : `Leave both blank for direct 0–100 scoring, or set ${meta.directionLabel.toLowerCase()} bounds (${meta.unitLabel}).`;
  }
  if (!hasTarget || !hasFloor) {
    return 'Set both Target and Floor values so measured metrics convert linearly into a 0–100 score.';
  }
  const t = Number(target);
  const f = Number(floor);
  if (t === f) {
    return 'Target and Floor are equal — set different values to define a 0–100 scoring range.';
  }
  const tDisp = formatKpiThresholdValue(t, source);
  const fDisp = formatKpiThresholdValue(f, source);
  if (t > f) {
    return `${tDisp} or above = 100 pts · ${fDisp} or below = 0 pts (linear in between · higher is better).`;
  }
  return `${tDisp} or below = 100 pts · ${fDisp} or above = 0 pts (linear in between · lower is better).`;
}

export function getScorecardGradeLabel(val: ScorecardGradeKey): string {
  return scorecardGradeOptions.find((o) => o.value === val)?.label ?? val;
}

export function getScorecardGradeColor(val: ScorecardGradeKey): BadgeColor {
  return scorecardGradeOptions.find((o) => o.value === val)?.color ?? 'blue';
}

export function getPeriodTypeLabel(val: ScorecardPeriodType): string {
  return scorecardPeriodTypeOptions.find((o) => o.value === val)?.label ?? val;
}

export function getPeriodTypeColor(val: ScorecardPeriodType): BadgeColor {
  return scorecardPeriodTypeOptions.find((o) => o.value === val)?.color ?? 'indigo';
}

export function getScorecardStatusLabel(val: ScorecardStatus): string {
  return scorecardStatusOptions.find((o) => o.value === val)?.label ?? val;
}

export function getScorecardStatusColor(val: ScorecardStatus): BadgeColor {
  return scorecardStatusOptions.find((o) => o.value === val)?.color ?? 'blue';
}

export function getImprovementTypeLabel(val: ImprovementActionType): string {
  return improvementActionTypeOptions.find((o) => o.value === val)?.label ?? val;
}

export function getImprovementTypeColor(val: ImprovementActionType): BadgeColor {
  return improvementActionTypeOptions.find((o) => o.value === val)?.color ?? 'blue';
}

export function getImprovementStatusLabel(val: ImprovementActionStatus): string {
  return improvementActionStatusOptions.find((o) => o.value === val)?.label ?? val;
}

export function getImprovementStatusColor(val: ImprovementActionStatus): BadgeColor {
  return improvementActionStatusOptions.find((o) => o.value === val)?.color ?? 'blue';
}

export function getPerformanceSupplierLabel(id: string): string {
  return performanceSupplierOptions.find((s) => s.value === id)?.label ?? id;
}

export function getPerformanceEmployeeLabel(id: string | null): string {
  if (!id) return 'Derived (System)';
  return performanceEmployeeOptions.find((e) => e.value === id)?.label ?? id;
}

export function getPerformanceCategoryLabel(id: string | null): string {
  if (!id) return 'All Spend (Default)';
  return performanceCategoryOptions.find((c) => c.value === id)?.label ?? id;
}

// ─── Reactive Stores (Seeded from Designer 1 - Procurement-v4.sql #11) ───────
export const supplierKpiGroupsStore = ref<SupplierKpiGroupRecord[]>([
  {
    id: 1,
    uuid: 'skg-001',
    code: 'KPI-STD-GOODS',
    name: 'Standard Goods KPIs',
    description: 'Default 100% KPI group for local goods, F&B, and recurring supply vendors.',
    is_default: true,
    effective_from: '2026-07-01',
    effective_to: null,
    procurement_category_id: null,
    entity_id: 'ENT-SE',
    state: 'active'
  },
  {
    id: 2,
    uuid: 'skg-002',
    code: 'KPI-IMPORT',
    name: 'Strategic Import KPIs',
    description: 'Tailored 100% KPI group for foreign OEM and CAPEX equipment suppliers.',
    is_default: false,
    effective_from: '2026-07-01',
    effective_to: null,
    procurement_category_id: 'CAT-CAPEX',
    entity_id: 'ENT-SE',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'skg-003',
    code: 'KPI-SERVICES',
    name: 'Facility Services KPIs',
    description: '100% KPI group for contracted maintenance, cleaning, and service providers.',
    is_default: false,
    effective_from: '2026-07-01',
    effective_to: null,
    procurement_category_id: 'CAT-FAC',
    entity_id: 'ENT-SE',
    state: 'active'
  }
]);

export const supplierKpiGroupLinesStore = ref<SupplierKpiGroupLineRecord[]>([
  // Group 1: Standard Goods KPIs (35 + 35 + 20 + 10 = 100%)
  { id: 1, uuid: 'skgl-001', supplier_kpi_group_id: 1, code: 'OTD', name: 'On-Time Delivery', source_lookup_value_id: 'delivery_on_time', weight_percent: 35, target_value: 100, floor_value: 0, display_order: 1, state: 'active' },
  { id: 2, uuid: 'skgl-002', supplier_kpi_group_id: 1, code: 'QUALITY', name: 'Quality Rate', source_lookup_value_id: 'quality_acceptance', weight_percent: 35, target_value: 100, floor_value: 0, display_order: 2, state: 'active' },
  { id: 3, uuid: 'skgl-003', supplier_kpi_group_id: 1, code: 'PRICE', name: 'Price Variance', source_lookup_value_id: 'price_variance', weight_percent: 20, target_value: 0, floor_value: 5, display_order: 3, state: 'active' },
  { id: 4, uuid: 'skgl-004', supplier_kpi_group_id: 1, code: 'COMMS', name: 'Responsiveness', source_lookup_value_id: 'manual', weight_percent: 10, target_value: 5, floor_value: 1, display_order: 4, state: 'active' },
  // Group 2: Strategic Import KPIs (40 + 30 + 20 + 10 = 100%)
  { id: 5, uuid: 'skgl-005', supplier_kpi_group_id: 2, code: 'IMP-QUAL', name: 'Quality Acceptance', source_lookup_value_id: 'quality_acceptance', weight_percent: 40, target_value: 100, floor_value: 0, display_order: 1, state: 'active' },
  { id: 6, uuid: 'skgl-006', supplier_kpi_group_id: 2, code: 'IMP-LEAD', name: 'Lead Time', source_lookup_value_id: 'lead_time', weight_percent: 30, target_value: 100, floor_value: 0, display_order: 2, state: 'active' },
  { id: 7, uuid: 'skgl-007', supplier_kpi_group_id: 2, code: 'IMP-PRICE', name: 'Landed Price', source_lookup_value_id: 'price_variance', weight_percent: 20, target_value: 0, floor_value: 4, display_order: 3, state: 'active' },
  { id: 8, uuid: 'skgl-008', supplier_kpi_group_id: 2, code: 'IMP-DOCS', name: 'Export Docs', source_lookup_value_id: 'manual', weight_percent: 10, target_value: 5, floor_value: 1, display_order: 4, state: 'active' },
  // Group 3: Facility Services KPIs (45 + 25 + 15 + 15 = 100%)
  { id: 9, uuid: 'skgl-009', supplier_kpi_group_id: 3, code: 'SVC-SLA', name: 'SLA Adherence', source_lookup_value_id: 'quality_acceptance', weight_percent: 45, target_value: 100, floor_value: 0, display_order: 1, state: 'active' },
  { id: 10, uuid: 'skgl-010', supplier_kpi_group_id: 3, code: 'SVC-OTD', name: 'Service Timeliness', source_lookup_value_id: 'delivery_on_time', weight_percent: 25, target_value: 100, floor_value: 0, display_order: 2, state: 'active' },
  { id: 11, uuid: 'skgl-011', supplier_kpi_group_id: 3, code: 'SVC-INV', name: 'Invoice Accuracy', source_lookup_value_id: 'invoice_accuracy', weight_percent: 15, target_value: 100, floor_value: 0, display_order: 3, state: 'active' },
  { id: 12, uuid: 'skgl-012', supplier_kpi_group_id: 3, code: 'SVC-RESP', name: 'Site Response', source_lookup_value_id: 'manual', weight_percent: 15, target_value: 5, floor_value: 1, display_order: 4, state: 'active' }
]);

// SupplierQualification.supplier_kpi_group_id mapping (each supplier is tied to one 100% KPI Group)
export const supplierKpiAssignmentsStore = ref<Record<string, number>>({
  'SUP-501': 1, // Ethio Telecom -> Standard Goods KPIs
  'SUP-502': 1, // Shoa Supermarket -> Standard Goods KPIs
  'SUP-503': 2, // Siemens AG -> Strategic Import KPIs
  'SUP-540': 1  // Queens Supermarket -> Standard Goods KPIs
});

export const ratingBandsStore = ref<RatingBandRecord[]>([
  {
    id: 1,
    uuid: 'srb-001',
    grade_lookup_value_id: 'excellent',
    minimum_score: 85,
    maximum_score: 100,
    consequence: 'Preferred supplier priority in buyer pickers.',
    requires_improvement_action: false,
    entity_id: 'ENT-SE',
    effective_from: '2026-07-01',
    effective_to: null,
    state: 'active'
  },
  {
    id: 2,
    uuid: 'srb-002',
    grade_lookup_value_id: 'satisfactory',
    minimum_score: 70,
    maximum_score: 84.99,
    consequence: 'Standard approved vendor standing.',
    requires_improvement_action: false,
    entity_id: 'ENT-SE',
    effective_from: '2026-07-01',
    effective_to: null,
    state: 'active'
  },
  {
    id: 3,
    uuid: 'srb-003',
    grade_lookup_value_id: 'needs_improvement',
    minimum_score: 50,
    maximum_score: 69.99,
    consequence: 'Triggers mandatory Supplier Improvement Action.',
    requires_improvement_action: true,
    entity_id: 'ENT-SE',
    effective_from: '2026-07-01',
    effective_to: null,
    state: 'active'
  },
  {
    id: 4,
    uuid: 'srb-004',
    grade_lookup_value_id: 'unsatisfactory',
    minimum_score: 0,
    maximum_score: 49.99,
    consequence: 'Triggers Improvement Action and suspension review.',
    requires_improvement_action: true,
    entity_id: 'ENT-SE',
    effective_from: '2026-07-01',
    effective_to: null,
    state: 'active'
  }
]);

export const supplierScorecardsStore = ref<SupplierScorecardRecord[]>([
  {
    id: 1,
    uuid: 'ssc-001',
    scorecard_number: 'SCARD-2026-0001',
    evaluation_period_start: '2026-07-01',
    evaluation_period_end: '2026-09-30',
    overall_score: 84.0,
    review_note: 'Consistent quality acceptance (97.5%) across Q1 produce and dry-goods deliveries; weekend communication response time needs minor tightening.',
    recommendation: 'Retain preferred standing for dry goods; monitor price variance closely on seasonal produce.',
    published_at: '2026-10-06',
    period_type_lookup_value_id: 'quarterly',
    procurement_category_id: 'CAT-FB',
    supplier_kpi_group_id: 1,
    supplier_rating_band_id: 2,
    entity_id: 'ENT-SA',
    supplier_id: 'SUP-501',
    evaluated_by: 'Hanna Girma',
    document_id: 'DOC-SCARD-0001',
    scorecard_status_lookup_value_id: 'published',
    state: 'active'
  },
  {
    id: 2,
    uuid: 'ssc-002',
    scorecard_number: 'SCARD-2026-0002',
    evaluation_period_start: '2026-07-01',
    evaluation_period_end: '2026-09-30',
    overall_score: 58.2,
    review_note: 'Three late morning cold-chain deliveries in September reduced On-Time Delivery to 64%; mandatory improvement action triggered.',
    recommendation: 'Maintain dual-approval control until SIA-0007 and SIA-0009 are verified effective.',
    published_at: '2026-10-05',
    period_type_lookup_value_id: 'quarterly',
    procurement_category_id: 'CAT-FB',
    supplier_kpi_group_id: 1,
    supplier_rating_band_id: 3,
    entity_id: 'ENT-SA',
    supplier_id: 'SUP-502',
    evaluated_by: 'Hanna Girma',
    document_id: 'DOC-SCARD-0002',
    scorecard_status_lookup_value_id: 'published',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'ssc-003',
    scorecard_number: 'SCARD-2026-0003',
    evaluation_period_start: '2026-07-01',
    evaluation_period_end: '2026-09-30',
    overall_score: 88.0,
    review_note: 'Zero inspection defects on commercial pass-through dishwashers and proactive commissioning documentation.',
    recommendation: 'Approve Excellent grade and retain priority status for upcoming hotel kitchen CAPEX.',
    published_at: null,
    period_type_lookup_value_id: 'quarterly',
    procurement_category_id: 'CAT-CAPEX',
    supplier_kpi_group_id: 2,
    supplier_rating_band_id: 1,
    entity_id: 'ENT-SA',
    supplier_id: 'SUP-503',
    evaluated_by: 'Abebe Kassa',
    document_id: 'DOC-SCARD-0003',
    scorecard_status_lookup_value_id: 'reviewed',
    state: 'active'
  },
  {
    id: 4,
    uuid: 'ssc-004',
    scorecard_number: 'SCARD-2026-0004',
    evaluation_period_start: '2026-07-01',
    evaluation_period_end: '2026-09-30',
    overall_score: 60.0,
    review_note: 'Repeated carton packaging damage and missed office-delivery windows in September lowered overall Q1 standing; corrective action required.',
    recommendation: 'Require packaging inspection remediation and delivery-window recovery plan before expanding office supply awards.',
    published_at: null,
    period_type_lookup_value_id: 'quarterly',
    procurement_category_id: 'CAT-FB',
    supplier_kpi_group_id: 1,
    supplier_rating_band_id: 3,
    entity_id: 'ENT-SA',
    supplier_id: 'SUP-540',
    evaluated_by: 'Hanna Girma',
    document_id: 'DOC-SCARD-0004',
    scorecard_status_lookup_value_id: 'approved',
    state: 'active'
  },
  {
    id: 5,
    uuid: 'ssc-005',
    scorecard_number: 'SCARD-2025-0001',
    evaluation_period_start: '2026-04-01',
    evaluation_period_end: '2026-06-30',
    overall_score: 76.4,
    review_note: 'Prior-quarter Q4 baseline evaluation; steady delivery and invoice compliance.',
    recommendation: 'Maintain standard approved vendor status.',
    published_at: '2026-07-04',
    period_type_lookup_value_id: 'quarterly',
    procurement_category_id: 'CAT-FB',
    supplier_kpi_group_id: 1,
    supplier_rating_band_id: 2,
    entity_id: 'ENT-SA',
    supplier_id: 'SUP-501',
    evaluated_by: 'Hanna Girma',
    document_id: 'DOC-SCARD-2025-0001',
    scorecard_status_lookup_value_id: 'published',
    state: 'active'
  },
  {
    id: 6,
    uuid: 'ssc-006',
    scorecard_number: 'SCARD-2025-0002',
    evaluation_period_start: '2026-04-01',
    evaluation_period_end: '2026-06-30',
    overall_score: 68.0,
    review_note: 'Prior-quarter Q4 evaluation; slight OTD drift noted prior to Q1 decline.',
    recommendation: 'Monitor cold-chain delivery schedule.',
    published_at: '2026-07-04',
    period_type_lookup_value_id: 'quarterly',
    procurement_category_id: 'CAT-FB',
    supplier_kpi_group_id: 1,
    supplier_rating_band_id: 3,
    entity_id: 'ENT-SA',
    supplier_id: 'SUP-502',
    evaluated_by: 'Hanna Girma',
    document_id: 'DOC-SCARD-2025-0002',
    scorecard_status_lookup_value_id: 'published',
    state: 'active'
  }
]);

export const supplierScorecardLinesStore = ref<SupplierScorecardLineRecord[]>([
  { id: 1, uuid: 'sscl-001', supplier_scorecard_id: 1, supplier_kpi_group_line_id: 1, measured_value: 88.0, score: 88.0, evaluator_employee_id: null, comment: '', state: 'active' },
  { id: 2, uuid: 'sscl-002', supplier_scorecard_id: 1, supplier_kpi_group_line_id: 2, measured_value: 97.5, score: 97.5, evaluator_employee_id: null, comment: '', state: 'active' },
  { id: 3, uuid: 'sscl-003', supplier_scorecard_id: 1, supplier_kpi_group_line_id: 4, measured_value: 4, score: 75.0, evaluator_employee_id: 'EMP-91', comment: 'Slow to answer on weekends', state: 'active' },
  { id: 4, uuid: 'sscl-004', supplier_scorecard_id: 1, supplier_kpi_group_line_id: 3, measured_value: 2.1, score: 58.0, evaluator_employee_id: null, comment: '', state: 'active' },
  { id: 5, uuid: 'sscl-005', supplier_scorecard_id: 2, supplier_kpi_group_line_id: 1, measured_value: 64.0, score: 64.0, evaluator_employee_id: null, comment: '3 late deliveries in Sep 2026', state: 'active' },
  { id: 6, uuid: 'sscl-006', supplier_scorecard_id: 2, supplier_kpi_group_line_id: 2, measured_value: 58.0, score: 58.0, evaluator_employee_id: null, comment: '', state: 'active' },
  { id: 7, uuid: 'sscl-007', supplier_scorecard_id: 2, supplier_kpi_group_line_id: 3, measured_value: 2.5, score: 50.0, evaluator_employee_id: null, comment: '', state: 'active' },
  { id: 8, uuid: 'sscl-008', supplier_scorecard_id: 2, supplier_kpi_group_line_id: 4, measured_value: 3.2, score: 55.0, evaluator_employee_id: 'EMP-91', comment: 'Delayed dispatch alerts', state: 'active' },
  { id: 9, uuid: 'sscl-009', supplier_scorecard_id: 3, supplier_kpi_group_line_id: 5, measured_value: 99.5, score: 99.5, evaluator_employee_id: null, comment: 'Zero defects at commissioning', state: 'active' },
  { id: 10, uuid: 'sscl-010', supplier_scorecard_id: 3, supplier_kpi_group_line_id: 6, measured_value: 94.0, score: 94.0, evaluator_employee_id: null, comment: '', state: 'active' },
  { id: 11, uuid: 'sscl-011', supplier_scorecard_id: 3, supplier_kpi_group_line_id: 7, measured_value: 1.8, score: 55.0, evaluator_employee_id: null, comment: '', state: 'active' },
  { id: 12, uuid: 'sscl-012', supplier_scorecard_id: 3, supplier_kpi_group_line_id: 8, measured_value: 4.6, score: 90.0, evaluator_employee_id: 'EMP-92', comment: 'Prompt export docs', state: 'active' },
  { id: 13, uuid: 'sscl-013', supplier_scorecard_id: 4, supplier_kpi_group_line_id: 1, measured_value: 60.0, score: 60.0, evaluator_employee_id: null, comment: 'Missed two delivery windows', state: 'active' },
  { id: 14, uuid: 'sscl-014', supplier_scorecard_id: 4, supplier_kpi_group_line_id: 2, measured_value: 70.0, score: 70.0, evaluator_employee_id: null, comment: 'Damaged cartons on GRN-411', state: 'active' },
  { id: 15, uuid: 'sscl-015', supplier_scorecard_id: 4, supplier_kpi_group_line_id: 3, measured_value: 3.0, score: 40.0, evaluator_employee_id: null, comment: '', state: 'active' },
  { id: 16, uuid: 'sscl-016', supplier_scorecard_id: 4, supplier_kpi_group_line_id: 4, measured_value: 3.6, score: 65.0, evaluator_employee_id: 'EMP-88', comment: 'Slow dispatch follow-up', state: 'active' }
]);

export const supplierImprovementActionsStore = ref<SupplierImprovementActionRecord[]>([
  {
    id: 1,
    uuid: 'sia-001',
    code: 'SIA-0007',
    title: 'Cold-Chain Dispatch Plan',
    finding: 'Three consecutive morning poultry deliveries arrived 90–140 minutes past the 07:00 AM receiving window, disrupting F&B prep schedules.',
    required_action: 'Deploy dedicated backup refrigerated van for Sheraton Addis morning route and send automated pre-dispatch SMS 60 minutes before arrival.',
    target_date: '2026-11-15',
    completed_at: null,
    verification_note: '',
    verified_at: null,
    effectiveness_note: '',
    effectiveness_verified_at: null,
    action_type_lookup_value_id: 'corrective',
    supplier_scorecard_id: 2,
    supplier_claim_id: null,
    entity_id: 'ENT-SA',
    supplier_id: 'SUP-502',
    owner_employee_id: 'EMP-88',
    improvement_action_status_lookup_value_id: 'open',
    state: 'active'
  },
  {
    id: 2,
    uuid: 'sia-002',
    code: 'SIA-0008',
    title: 'Weighbridge Calibration Check',
    finding: 'Two produce deliveries exhibited 3.5% short weight against invoiced kilograms during receiving inspection (CLM-2026-0002).',
    required_action: 'Install calibrated digital platform scale at supplier packing bay and attach signed tare-weight slip to every delivery note.',
    target_date: '2026-10-31',
    completed_at: '2026-10-25',
    verification_note: 'Storekeeper verified calibration certificate and signed tare slips on 4 consecutive deliveries with <0.2% variance.',
    verified_at: '2026-10-28',
    effectiveness_note: 'Zero short-weight exceptions recorded over the following 30-day receiving cycle.',
    effectiveness_verified_at: '2026-11-24',
    action_type_lookup_value_id: 'preventive',
    supplier_scorecard_id: null,
    supplier_claim_id: 'CLM-2026-0002',
    entity_id: 'ENT-SA',
    supplier_id: 'SUP-501',
    owner_employee_id: 'EMP-91',
    improvement_action_status_lookup_value_id: 'verified',
    state: 'active'
  },
  {
    id: 3,
    uuid: 'sia-003',
    code: 'SIA-0009',
    title: 'Q1 OTD Performance Warning',
    finding: 'Q1 FY2026/27 scorecard (SCARD-2026-0002) closed at 58.2 (Needs Improvement), falling below the 70-point satisfactory threshold.',
    required_action: 'Achieve >=85% On-Time Delivery across Q2 deliveries; failure triggers automatic category suspension review.',
    target_date: '2026-12-31',
    completed_at: null,
    verification_note: '',
    verified_at: null,
    effectiveness_note: '',
    effectiveness_verified_at: null,
    action_type_lookup_value_id: 'warning',
    supplier_scorecard_id: 2,
    supplier_claim_id: null,
    entity_id: 'ENT-SA',
    supplier_id: 'SUP-502',
    owner_employee_id: 'EMP-90',
    improvement_action_status_lookup_value_id: 'in_progress',
    state: 'active'
  }
]);

export const performanceActivityLogsStore = ref<PerformanceActivityEntry[]>([
  { id: 1, entityType: 'scorecard', entityId: 3, actor: 'Abebe Kassa', action: 'submitted Q1 Scorecard SCARD-2026-0003 (88.6 — Excellent) for manager approval.', timestamp: 'Oct 4, 2026' },
  { id: 2, entityType: 'scorecard', entityId: 2, actor: 'Yonas Alemu', action: 'published SCARD-2026-0002 to supplier portal and raised corrective action SIA-0007.', timestamp: 'Oct 5, 2026', linkLabel: 'Open SIA-0007', linkTo: '/procurement/improvement-actions/1' },
  { id: 3, entityType: 'scorecard', entityId: 1, actor: 'Yonas Alemu', action: 'approved SCARD-2026-0001 (79.3 — Satisfactory).', timestamp: 'Oct 3, 2026' },
  { id: 4, entityType: 'action', entityId: 1, actor: 'Hanna Girma', action: 'opened Corrective Action SIA-0007 from SCARD-2026-0002.', timestamp: 'Oct 5, 2026', linkLabel: 'Open SCARD-2026-0002', linkTo: '/procurement/scorecards/2' },
  { id: 5, entityType: 'action', entityId: 2, actor: 'Meseret Tadesse', action: 'confirmed lasting effectiveness on Preventive Action SIA-0008.', timestamp: 'Nov 24, 2026' }
]);

// ─── Relational & Computation Helpers ────────────────────────────────────────
export function getScorecardById(id: number): SupplierScorecardRecord | null {
  return supplierScorecardsStore.value.find((s) => s.id === id) ?? null;
}

export function getScorecardLines(scorecardId: number): SupplierScorecardLineRecord[] {
  return supplierScorecardLinesStore.value.filter((l) => l.supplier_scorecard_id === scorecardId);
}

export function getKpiGroupById(id: number): SupplierKpiGroupRecord | null {
  return supplierKpiGroupsStore.value.find((g) => g.id === id) ?? null;
}

export function getKpiGroupLines(groupId: number): SupplierKpiGroupLineRecord[] {
  return supplierKpiGroupLinesStore.value
    .filter((l) => l.supplier_kpi_group_id === groupId && l.state === 'active')
    .slice()
    .sort((a, b) => a.display_order - b.display_order);
}

export function getKpiGroupLineById(id: number): SupplierKpiGroupLineRecord | null {
  return supplierKpiGroupLinesStore.value.find((l) => l.id === id) ?? null;
}

export function getDefaultKpiGroup(): SupplierKpiGroupRecord {
  return (
    supplierKpiGroupsStore.value.find((g) => g.state === 'active' && g.is_default) ??
    supplierKpiGroupsStore.value[0]
  );
}

export function getExplicitSupplierKpiGroup(supplierId: string): SupplierKpiGroupRecord | null {
  const assignedId = supplierKpiAssignmentsStore.value[supplierId];
  const group = assignedId ? getKpiGroupById(assignedId) : null;
  return group && group.state === 'active' ? group : null;
}

export function getSupplierAssignedKpiGroup(supplierId: string): SupplierKpiGroupRecord {
  return getExplicitSupplierKpiGroup(supplierId) ?? getDefaultKpiGroup();
}

export function setSupplierKpiGroup(supplierId: string, groupId: number | null): void {
  if (groupId === null) {
    delete supplierKpiAssignmentsStore.value[supplierId];
  } else {
    supplierKpiAssignmentsStore.value[supplierId] = groupId;
  }
}

export function getKpiGroupTotalWeight(groupId: number): number {
  const sum = getKpiGroupLines(groupId).reduce((acc, l) => acc + Number(l.weight_percent || 0), 0);
  return Math.round(sum * 100) / 100;
}

export function getKpiGroupAssignedSupplierCount(groupId: number): number {
  return Object.values(supplierKpiAssignmentsStore.value).filter((id) => id === groupId).length;
}

export function generateKpiGroupCode(name: string): string {
  const slug = name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 12);
  return `KPI-${slug || String(supplierKpiGroupsStore.value.length + 1).padStart(3, '0')}`;
}

export function getRatingBandById(id: number): RatingBandRecord | null {
  return ratingBandsStore.value.find((b) => b.id === id) ?? null;
}

export function resolveRatingBandForScore(score: number): RatingBandRecord {
  const activeBands = ratingBandsStore.value.filter((b) => b.state === 'active');
  const match = activeBands.find((b) => score >= b.minimum_score && score <= b.maximum_score);
  return match ?? activeBands[activeBands.length - 1] ?? ratingBandsStore.value[0];
}

export function getLatestEvaluatedScorecardForSupplier(
  supplierCode: string
): SupplierScorecardRecord | null {
  const list = supplierScorecardsStore.value
    .filter(
      (s) =>
        s.supplier_id === supplierCode &&
        s.state === 'active' &&
        s.scorecard_status_lookup_value_id !== 'draft' &&
        s.scorecard_status_lookup_value_id !== 'cancelled'
    )
    .slice()
    .sort((a, b) => {
      const dateCmp = b.evaluation_period_end.localeCompare(a.evaluation_period_end);
      return dateCmp !== 0 ? dateCmp : b.id - a.id;
    });
  return list[0] ?? null;
}

export interface DerivedSupplierRating {
  scorecard: SupplierScorecardRecord;
  scorecard_number: string;
  overall_score: number;
  stars: number;
  band: RatingBandRecord;
  grade: ScorecardGradeKey;
  gradeLabel: string;
  lines: {
    code: string;
    name: string;
    weight: number;
    score: number;
  }[];
}

export function getDerivedSupplierRating(
  supplierCode: string
): DerivedSupplierRating | null {
  const sc = getLatestEvaluatedScorecardForSupplier(supplierCode);
  if (!sc) return null;
  const band = resolveRatingBandForScore(sc.overall_score);
  const score = Number(sc.overall_score || 0);
  const stars = score <= 0 ? 0 : Math.max(0.5, Math.min(5, Math.round((score / 20) * 2) / 2));

  const rawLines = getScorecardLines(sc.id);
  const grouped = new Map<number, { code: string; name: string; weight: number; scores: number[] }>();
  for (const row of rawLines) {
    const kpiLine = getKpiGroupLineById(row.supplier_kpi_group_line_id);
    if (!kpiLine) continue;
    const bucket = grouped.get(kpiLine.id) ?? {
      code: kpiLine.code,
      name: kpiLine.name,
      weight: kpiLine.weight_percent,
      scores: []
    };
    bucket.scores.push(Number(row.score || 0));
    grouped.set(kpiLine.id, bucket);
  }
  const lines = Array.from(grouped.values()).map((b) => ({
    code: b.code,
    name: b.name,
    weight: b.weight,
    score: Number((b.scores.reduce((acc, v) => acc + v, 0) / b.scores.length).toFixed(1))
  }));

  return {
    scorecard: sc,
    scorecard_number: sc.scorecard_number,
    overall_score: score,
    stars,
    band,
    grade: band.grade_lookup_value_id,
    gradeLabel: getScorecardGradeLabel(band.grade_lookup_value_id),
    lines
  };
}

export function getImprovementActionById(id: number): SupplierImprovementActionRecord | null {
  return supplierImprovementActionsStore.value.find((a) => a.id === id) ?? null;
}

export function generateScorecardNumber(): string {
  const max = supplierScorecardsStore.value.reduce((acc, s) => {
    const m = s.scorecard_number.match(/(\d+)$/);
    return m ? Math.max(acc, Number(m[1])) : acc;
  }, 3);
  return `SCARD-2026-${String(max + 1).padStart(4, '0')}`;
}

export function generateImprovementCode(): string {
  const max = supplierImprovementActionsStore.value.reduce((acc, a) => {
    const m = a.code.match(/(\d+)$/);
    return m ? Math.max(acc, Number(m[1])) : acc;
  }, 9);
  return `SIA-${String(max + 1).padStart(4, '0')}`;
}
