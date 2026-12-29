<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Award,
  ListChecks,
  MoreVertical,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  Link2,
  Save
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import { formatDisplayDate } from '../../utils/dateFormat';
import { entityOptions } from './purchaseRequisitionData';
import {
  supplierScorecardsStore,
  supplierScorecardLinesStore,
  supplierKpiGroupsStore,
  performanceActivityLogsStore,
  scorecardPeriodTypeOptions,
  performanceSupplierOptions,
  performanceEmployeeOptions,
  performanceCategoryOptions,
  type ScorecardPeriodType,
  type ScorecardStatus,
  getScorecardById,
  getScorecardLines,
  getKpiGroupById,
  getKpiGroupLines,
  getKpiGroupLineById,
  getCriterionSourceMeta,
  formatKpiThresholdValue,
  computeKpiScoreFromMeasured,
  describeKpiRule,
  getExplicitSupplierKpiGroup,
  setSupplierKpiGroup,
  resolveRatingBandForScore,
  getScorecardGradeLabel,
  generateScorecardNumber
} from './supplierPerformanceData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const todayIso = () => new Date().toISOString().split('T')[0];

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null);
const existing = computed(() => (editId.value ? getScorecardById(editId.value) : null));

const isSaved = ref(isEditMode.value);
const isDraftState = ref(
  Boolean(existing.value && existing.value.scorecard_status_lookup_value_id === 'draft')
);
const activeTab = ref<'details' | 'lines'>('details');
const isReviewNoteOpen = ref(false);
const isRecommendationOpen = ref(false);

const initialSupplierId = existing.value?.supplier_id ?? (route.query.supplierId ? String(route.query.supplierId) : '');
const initialGroup =
  (existing.value ? getKpiGroupById(existing.value.supplier_kpi_group_id) : null) ??
  (initialSupplierId ? getExplicitSupplierKpiGroup(initialSupplierId) : null);

const form = ref({
  supplier_id: initialSupplierId,
  supplier_kpi_group_id: initialGroup?.id ?? (0 as number),
  entity_id: existing.value?.entity_id ?? 'ENT-SA',
  period_type_lookup_value_id: (existing.value?.period_type_lookup_value_id ?? 'quarterly') as ScorecardPeriodType,
  procurement_category_id: existing.value?.procurement_category_id ?? '',
  evaluation_period_start: existing.value?.evaluation_period_start ?? todayIso(),
  evaluation_period_end: existing.value?.evaluation_period_end ?? '',
  review_note: existing.value?.review_note ?? '',
  recommendation: existing.value?.recommendation ?? ''
});

const activeKpiGroup = computed(() =>
  form.value.supplier_kpi_group_id ? getKpiGroupById(form.value.supplier_kpi_group_id) : null
);

const showLinkKpiModal = ref(false);
const selectedLinkGroupId = ref<string>('');
const linkGroupOptions = computed(() =>
  supplierKpiGroupsStore.value
    .filter((g) => g.state === 'active')
    .map((g) => ({
      value: String(g.id),
      label: `${g.code} — ${g.name}`
    }))
);

const openLinkKpiModal = () => {
  selectedLinkGroupId.value = '';
  showLinkKpiModal.value = true;
};

const confirmLinkKpiGroup = () => {
  const gid = Number(selectedLinkGroupId.value);
  if (!gid) {
    toast.error('Select a KPI group to link.');
    return;
  }
  if (form.value.supplier_id) {
    setSupplierKpiGroup(form.value.supplier_id, gid);
  }
  form.value.supplier_kpi_group_id = gid;
  lineRows.value = buildLinesFromGroup(gid);
  syncMeasuredTracker(lineRows.value);
  showLinkKpiModal.value = false;
  const grp = getKpiGroupById(gid);
  toast.success(`Linked ${grp?.name ?? 'KPI Group'} and imported ${lineRows.value.length} KPI lines (100%).`);
};

interface ScorecardLineDraft {
  id: number;
  supplier_kpi_group_line_id: string;
  target_display: string;
  measured_value: string;
  score: number;
  evaluator_employee_id: string;
  comment: string;
}

const getCrit = (row: ScorecardLineDraft) => getKpiGroupLineById(Number(row.supplier_kpi_group_line_id));

const isManualLine = (row: ScorecardLineDraft): boolean =>
  getCrit(row)?.source_lookup_value_id === 'manual';

const isScoreReadOnly = (row: ScorecardLineDraft): boolean => {
  const crit = getCrit(row);
  if (!crit) return true;
  if (crit.source_lookup_value_id !== 'manual') return true;
  // Manual KPI becomes auto-calculated when a 1–5 Measured Value is supplied; blank allows direct 0–100 score
  return String(row.measured_value ?? '').trim() !== '';
};

const getTargetBoundsDisplay = (lineId: number): { target: string; floor: string | null; directionNote: string } => {
  const crit = getKpiGroupLineById(lineId);
  if (!crit || crit.target_value === null) {
    return { target: '—', floor: null, directionNote: 'No threshold configured' };
  }
  const meta = getCriterionSourceMeta(crit.source_lookup_value_id);
  const targetStr = formatKpiThresholdValue(crit.target_value, crit.source_lookup_value_id);
  const floorStr =
    crit.floor_value !== null ? formatKpiThresholdValue(crit.floor_value, crit.source_lookup_value_id) : null;
  const directionNote =
    crit.source_lookup_value_id === 'manual'
      ? '1–5 or 0–100'
      : meta.direction === 'lower_better'
      ? 'Lower is better'
      : 'Higher is better';
  return { target: targetStr, floor: floorStr, directionNote };
};

const formatTargetDisplay = (lineId: number): string => {
  const info = getTargetBoundsDisplay(lineId);
  return info.floor !== null ? `${info.target} → ${info.floor}` : info.target;
};

const getScorecardLineHint = (lineId: string | number): string => {
  const crit = getKpiGroupLineById(Number(lineId));
  if (!crit) return 'Select a KPI Criterion to see target/floor scoring rules.';
  return describeKpiRule(crit.source_lookup_value_id, crit.target_value, crit.floor_value);
};

const getWeightedContribution = (row: ScorecardLineDraft): number => {
  const crit = getCrit(row);
  if (!crit) return 0;
  const s = Math.min(100, Math.max(0, Number(row.score || 0)));
  return Number(((s * crit.weight_percent) / 100).toFixed(1));
};

const syncScoreFromMeasuredValue = (row: ScorecardLineDraft) => {
  const crit = getCrit(row);
  if (!crit) return;
  const trimmed = String(row.measured_value ?? '').trim();
  if (!trimmed || Number.isNaN(Number(trimmed))) return;
  const nextScore = computeKpiScoreFromMeasured(Number(trimmed), crit.target_value, crit.floor_value);
  if (nextScore !== null) {
    row.score = nextScore;
  }
};

const isBelowFloor = (row: ScorecardLineDraft): boolean => {
  const crit = getCrit(row);
  if (!crit || crit.floor_value === null) return false;
  const trimmed = String(row.measured_value ?? '').trim();
  if (!trimmed || Number.isNaN(Number(trimmed))) return false;
  const val = Number(trimmed);
  // For price_variance / claims, lower is better (floor > target); otherwise higher is better (value < floor = breach)
  if (crit.target_value !== null && crit.floor_value > crit.target_value) {
    return val > crit.floor_value;
  }
  return val < crit.floor_value;
};

const buildLinesFromGroup = (groupId: number): ScorecardLineDraft[] => {
  if (!groupId) return [];
  return getKpiGroupLines(groupId).map((l, idx) => {
    const initialMeasured = l.source_lookup_value_id === 'manual' ? '' : String(l.target_value ?? '');
    const derived =
      initialMeasured !== '' && !Number.isNaN(Number(initialMeasured))
        ? computeKpiScoreFromMeasured(Number(initialMeasured), l.target_value, l.floor_value)
        : null;
    return {
      id: Date.now() + idx,
      supplier_kpi_group_line_id: String(l.id),
      target_display: formatTargetDisplay(l.id),
      measured_value: initialMeasured,
      score: derived ?? 0,
      evaluator_employee_id: '',
      comment: ''
    };
  });
};

const seedDefaultLines = (): ScorecardLineDraft[] => {
  if (editId.value) {
    return getScorecardLines(editId.value).map((l) => ({
      id: l.id,
      supplier_kpi_group_line_id: String(l.supplier_kpi_group_line_id),
      target_display: formatTargetDisplay(l.supplier_kpi_group_line_id),
      measured_value: l.measured_value !== null ? String(l.measured_value) : '',
      score: l.score,
      evaluator_employee_id: l.evaluator_employee_id ?? '',
      comment: l.comment
    }));
  }
  return form.value.supplier_kpi_group_id ? buildLinesFromGroup(form.value.supplier_kpi_group_id) : [];
};

const lineRows = ref<ScorecardLineDraft[]>(seedDefaultLines());

// Auto-resolve and lock KPI Group + 100% KPI lines whenever Supplier changes in Create Mode
watch(
  () => form.value.supplier_id,
  (newSupplierId) => {
    if (isEditMode.value) return;
    if (!newSupplierId) {
      form.value.supplier_kpi_group_id = 0;
      lineRows.value = [];
      syncMeasuredTracker([]);
      return;
    }
    const assigned = getExplicitSupplierKpiGroup(newSupplierId);
    if (!assigned) {
      form.value.supplier_kpi_group_id = 0;
      lineRows.value = [];
      syncMeasuredTracker([]);
      return;
    }
    form.value.supplier_kpi_group_id = assigned.id;
    lineRows.value = buildLinesFromGroup(assigned.id);
    syncMeasuredTracker(lineRows.value);
  }
);

const evaluatorOptions = [
  { value: '', label: 'Derived (System)' },
  ...performanceEmployeeOptions
];

// Average multiple evaluator rows per unique KPI group line so weights never double-count
const computedOverallScore = computed(() => {
  const byLine = new Map<number, { weight: number; scores: number[] }>();
  for (const row of lineRows.value) {
    const lineId = Number(row.supplier_kpi_group_line_id);
    const crit = getKpiGroupLineById(lineId);
    if (!crit) continue;
    const bucket = byLine.get(lineId) ?? { weight: crit.weight_percent, scores: [] };
    bucket.scores.push(Number(row.score || 0));
    byLine.set(lineId, bucket);
  }
  let weightedSum = 0;
  let totalWeight = 0;
  byLine.forEach((bucket) => {
    const avgScore = bucket.scores.reduce((a, b) => a + b, 0) / bucket.scores.length;
    weightedSum += (avgScore * bucket.weight) / 100;
    totalWeight += bucket.weight;
  });
  if (totalWeight <= 0) return 0;
  return Number(Math.min(100, Math.max(0, weightedSum)).toFixed(1));
});

const resolvedBand = computed(() => resolveRatingBandForScore(computedOverallScore.value));

const totalCriteriaWeight = computed(() => {
  const seen = new Set<number>();
  let total = 0;
  for (const row of lineRows.value) {
    const lineId = Number(row.supplier_kpi_group_line_id);
    if (seen.has(lineId)) continue;
    const crit = getKpiGroupLineById(lineId);
    if (crit) {
      seen.add(lineId);
      total += crit.weight_percent;
    }
  }
  return Number(total.toFixed(1));
});

const handleAutoCalculateKpis = () => {
  if (!form.value.supplier_id) {
    toast.warning('Select a supplier on Scorecard Details first to pull system KPI metrics.');
    activeTab.value = 'details';
    return;
  }
  const derivedSnapshots: Record<string, number> = {
    delivery_on_time: 88.0,
    delivery_in_full: 94.0,
    otif: 86.5,
    quality_acceptance: 97.5,
    price_variance: 2.1,
    invoice_accuracy: 98.0,
    lead_time: 91.0,
    responsiveness: 85.0,
    claims: 1.0
  };

  let updatedCount = 0;
  for (const row of lineRows.value) {
    const crit = getKpiGroupLineById(Number(row.supplier_kpi_group_line_id));
    if (!crit || crit.source_lookup_value_id === 'manual') continue;
    const snapMeasured = derivedSnapshots[crit.source_lookup_value_id];
    if (snapMeasured !== undefined) {
      row.measured_value = String(snapMeasured);
      const computedScore = computeKpiScoreFromMeasured(snapMeasured, crit.target_value, crit.floor_value);
      row.score = computedScore ?? Math.min(100, Math.max(0, Number(snapMeasured)));
      row.evaluator_employee_id = '';
      updatedCount += 1;
    }
  }

  if (updatedCount === 0) {
    toast.info('No system-derived KPI lines found in this KPI group. Enter manual KPI scores directly in the table.');
    return;
  }
  toast.success(
    `Auto-calculated ${updatedCount} system-derived KPI ${updatedCount === 1 ? 'line' : 'lines'} from ERP records. You can manually edit or override any score below.`
  );
};

const lineColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'supplier_kpi_group_line_id',
    label: 'KPI Criterion',
    type: 'custom',
    width: '260px',
    minWidth: '240px'
  },
  {
    key: 'target_display',
    label: 'Target & Floor',
    type: 'custom',
    tooltipTitle: 'Target vs Floor',
    tooltipDesc:
      'Target → Floor numeric bounds (100 pts at target, 0 pts at floor).',
    width: '155px',
    minWidth: '145px'
  },
  {
    key: 'measured_value',
    label: 'Measured Value',
    type: 'custom',
    tooltipTitle: 'Rate & Measured Value Meanings',
    tooltipDesc:
      'Period metric: % for OTD/Quality/Lead Time/Price Variance, count for Claims, or 1–5 for Manual KPIs. Red = floor breach (0 pts).',
    width: '115px',
    minWidth: '110px'
  },
  {
    key: 'score',
    label: 'Score (0–100)',
    type: 'custom',
    tooltipTitle: 'Derived vs Manual Scoring',
    tooltipDesc:
      'System-derived KPIs calculate Score (0–100) automatically from Measured Value. Manual KPIs allow direct 0–100 entry when Measured Value is blank.',
    width: '125px',
    minWidth: '115px'
  },
  {
    key: 'weighted_score',
    label: 'Weighted Score',
    type: 'custom',
    tooltipTitle: 'Actual Weighted Contribution',
    tooltipDesc: 'Calculated as (Score × KPI Weight %) ÷ 100. The sum across all lines equals the Scorecard Result.',
    width: '130px',
    minWidth: '125px'
  },
  {
    key: 'evaluator_employee_id',
    label: 'Evaluator',
    type: 'select',
    options: evaluatorOptions,
    placeholder: 'Derived (System)',
    disabled: (row) => !isManualLine(row as ScorecardLineDraft),
    width: '170px',
    minWidth: '160px'
  }
]);

const createDefaultLine = (): ScorecardLineDraft => ({
  id: Date.now() + Math.floor(Math.random() * 1000),
  supplier_kpi_group_line_id: '',
  target_display: '—',
  measured_value: '',
  score: 0,
  evaluator_employee_id: '',
  comment: ''
});

const formTabs = computed<BaseTabItem<'details' | 'lines'>[]>(() => [
  { id: 'details', label: 'Scorecard Details', icon: Award },
  { id: 'lines', label: 'KPI Lines', icon: ListChecks, count: lineRows.value.length }
]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Scorecards', to: '/procurement/scorecards' },
  { label: isEditMode.value && existing.value ? `Edit ${existing.value.scorecard_number}` : 'Create Scorecard' }
]);

const errors = ref<Record<string, string>>({});

const previousMeasuredByRow = new Map<number, string>();
const syncMeasuredTracker = (rows: ScorecardLineDraft[]) => {
  previousMeasuredByRow.clear();
  for (const r of rows) {
    previousMeasuredByRow.set(r.id, String(r.measured_value ?? ''));
  }
};
syncMeasuredTracker(lineRows.value);

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft: isDraftState,
  captureState: () => ({
    form: form.value,
    lineRows: lineRows.value
  }),
  restoreState: (snap) => {
    form.value = snap.form;
    syncMeasuredTracker(snap.lineRows);
    lineRows.value = snap.lineRows;
  },
  onAfterUndo: () => {
    errors.value = {};
  }
});
captureBaseline();

watch(
  lineRows,
  (rows) => {
    for (const row of rows) {
      const nextTarget = formatTargetDisplay(Number(row.supplier_kpi_group_line_id));
      if (row.target_display !== nextTarget) row.target_display = nextTarget;

      const curMeasured = String(row.measured_value ?? '');
      const prevMeasured = previousMeasuredByRow.get(row.id);
      if (prevMeasured !== undefined && prevMeasured !== curMeasured) {
        syncScoreFromMeasuredValue(row);
      }
      previousMeasuredByRow.set(row.id, curMeasured);
    }
  },
  { deep: true }
);

watch([form, lineRows], () => { isSaved.value = false; }, { deep: true });

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (isDraft: boolean) => {
  const e: Record<string, string> = {};
  if (!isDraft && !form.value.entity_id) e.entity_id = 'Entity is required.';
  if (!form.value.supplier_id) e.supplier_id = 'Supplier is required.';
  if (!isDraft && !form.value.period_type_lookup_value_id) e.period_type_lookup_value_id = 'Period type is required.';
  if (!form.value.evaluation_period_start) e.evaluation_period_start = 'Evaluation start date is required.';
  if (!form.value.evaluation_period_end) e.evaluation_period_end = 'Evaluation end date is required.';
  if (
    form.value.evaluation_period_start &&
    form.value.evaluation_period_end &&
    form.value.evaluation_period_end < form.value.evaluation_period_start
  ) {
    e.evaluation_period_end = 'Period end date must be on or after the start date.';
  }
  return e;
};

const goToTable = (tab: typeof activeTab.value, ...selectors: string[]) => {
  activeTab.value = tab;
  focusProblemTarget(...selectors);
};

/** One problem per incomplete row: names every missing field and leads to the first one. */
const rowProblem = (
  id: string,
  rowName: string,
  checks: [isMissing: boolean, key: string, label: string][],
  go: (key: string) => void
): ChecklistProblem[] => {
  const missing = checks.filter(([isMissing]) => isMissing);
  if (missing.length === 0) return [];
  const labels = missing.map(([, , label]) => label).join(', ').replace(/, ([^,]+)$/, ' and $1');
  return [{ id, text: `${rowName}: enter ${labels}.`, go: () => go(missing[0][1]) }];
};

const collectProblems = (isDraft: boolean): ChecklistProblem[] => {
  const problems = fieldProblems(collectErrors(isDraft), () => (activeTab.value = 'details'));
  if (lineRows.value.length === 0) {
    problems.push({
      id: 'lines-none',
      text: 'Link a KPI group so the scorecard has KPI lines.',
      go: () => goToTable('lines', '[data-problem="lines"]')
    });
    return problems;
  }
  lineRows.value.forEach((row, idx) => {
    const isManual = !isDraft && isManualLine(row);
    problems.push(
      ...rowProblem(
        `line-${row.id}`,
        `KPI line ${idx + 1}`,
        [
          [!row.supplier_kpi_group_line_id, 'supplier_kpi_group_line_id', 'a KPI criterion'],
          [isManual && !Number(row.score), 'score', 'a score'],
          [isManual && !row.evaluator_employee_id, 'evaluator_employee_id', 'an evaluator']
        ],
        (key) => goToTable('lines', ...rowTargets('lines', idx, key))
      )
    );
  });
  if (!isDraft && totalCriteriaWeight.value !== 100) {
    problems.push({
      id: 'lines-total',
      text: `KPI line weights total ${totalCriteriaWeight.value}%, not 100%.`,
      go: () => goToTable('lines', '[data-problem="lines"]')
    });
  }
  return problems;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(collectProblems);

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  form,
  () => {
    const left = collectErrors(problemsAsDraft.value);
    errors.value = Object.fromEntries(
      Object.entries(errors.value).filter(([key]) => left[key])
    );
  },
  { deep: true }
);

const persistScorecard = (targetStatus: ScorecardStatus) => {
  const isDraft = targetStatus === 'draft';
  errors.value = collectErrors(isDraft);
  if (!checkProblems(isDraft)) {
    activeTab.value = Object.keys(errors.value).length > 0 ? 'details' : 'lines';
    return;
  }

  const scId = editId.value ?? Date.now();
  const scNo = existing.value?.scorecard_number ?? generateScorecardNumber();

  const payload = {
    id: scId,
    uuid: existing.value?.uuid ?? `ssc-${scId}`,
    scorecard_number: scNo,
    evaluation_period_start: form.value.evaluation_period_start,
    evaluation_period_end: form.value.evaluation_period_end,
    overall_score: computedOverallScore.value,
    review_note: form.value.review_note,
    recommendation: form.value.recommendation,
    published_at: existing.value?.published_at ?? null,
    period_type_lookup_value_id: form.value.period_type_lookup_value_id,
    procurement_category_id: form.value.procurement_category_id || null,
    supplier_kpi_group_id: activeKpiGroup.value?.id ?? form.value.supplier_kpi_group_id,
    supplier_rating_band_id: resolvedBand.value.id,
    entity_id: form.value.entity_id,
    supplier_id: form.value.supplier_id,
    evaluated_by: existing.value?.evaluated_by ?? 'Hanna Girma',
    document_id: existing.value?.document_id ?? `DOC-${scNo}`,
    scorecard_status_lookup_value_id: targetStatus,
    state: existing.value?.state ?? ('active' as const)
  };

  if (isEditMode.value && existing.value) {
    const idx = supplierScorecardsStore.value.findIndex((s) => s.id === editId.value);
    if (idx !== -1) supplierScorecardsStore.value[idx] = payload;
  } else {
    supplierScorecardsStore.value.unshift(payload);
    performanceActivityLogsStore.value.unshift({
      id: Date.now(),
      entityType: 'scorecard',
      entityId: scId,
      actor: payload.evaluated_by,
      action:
        targetStatus === 'draft'
          ? `saved draft Scorecard ${scNo} (${payload.overall_score.toFixed(1)}).`
          : `submitted Scorecard ${scNo} (${payload.overall_score.toFixed(1)} — ${getScorecardGradeLabel(resolvedBand.value.grade_lookup_value_id)}) for approval.`,
      timestamp: formatDisplayDate(todayIso())
    });
  }

  supplierScorecardLinesStore.value = supplierScorecardLinesStore.value.filter(
    (l) => l.supplier_scorecard_id !== scId
  );
  lineRows.value.forEach((r, idx) => {
    supplierScorecardLinesStore.value.push({
      id: r.id,
      uuid: `sscl-${scId}-${idx + 1}`,
      supplier_scorecard_id: scId,
      supplier_kpi_group_line_id: Number(r.supplier_kpi_group_line_id),
      measured_value: r.measured_value.trim() !== '' && !Number.isNaN(Number(r.measured_value)) ? Number(r.measured_value) : null,
      score: Number(r.score || 0),
      evaluator_employee_id: r.evaluator_employee_id || null,
      comment: r.comment,
      state: 'active'
    });
  });

  isDraftState.value = targetStatus === 'draft';
  isSaved.value = true;
  toast.success(targetStatus === 'draft' ? `${scNo} saved as draft.` : `${scNo} submitted for review.`);
  router.push('/procurement/scorecards');
};

const clearForm = () => {
  form.value = {
    supplier_id: '',
    supplier_kpi_group_id: 0,
    entity_id: 'ENT-SA',
    period_type_lookup_value_id: 'quarterly',
    procurement_category_id: '',
    evaluation_period_start: todayIso(),
    evaluation_period_end: '',
    review_note: '',
    recommendation: ''
  };
  lineRows.value = [];
  syncMeasuredTracker([]);
  errors.value = {};
  clearProblems();
  isSaved.value = false;
  toast.info('Form cleared.');
};

const topMoreMenu: DropdownMenuItem[] = [
  {
    key: 'draft',
    label: 'Save as Draft',
    icon: Save,
    onClick: () => persistScorecard('draft')
  }
];
</script>

<template>
  <div class="create-page">
    <!-- Transparent Canvas Top Bar WITH [⋮] Save as Draft (SCORECARD_STATUS includes draft) -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraftState" />
        </template>
      </AppBreadcrumb>
      <div class="header-actions">
        <BaseDropdownMenu :items="topMoreMenu" minWidth="180px">
          <template #trigger="{ isOpen, toggle }">
            <AppButton variant="secondary-gray" size="md" :iconOnly="true" :active="isOpen" title="More Actions" @click.stop="toggle">
              <MoreVertical :size="18" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="md" @click="persistScorecard('reviewed')">
          Submit
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : 'Submit'"
      @select="goToProblem"
      @action="persistScorecard(problemsAsDraft ? 'draft' : 'reviewed')"
      @close="clearProblems"
    />

    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="formTabs" type="rounded" :showCount="true" />
    </div>

    <!-- TAB 1: Scorecard Details -->
    <div v-if="activeTab === 'details'" class="form-stack">
      <div class="form-card">
        <div class="form-grid-3">
          <FormEntitySelect v-model="form.entity_id" label="Entity" placeholder="Select Entity" :options="entityOptions" :error="errors.entity_id" data-problem="entity_id" required />
          <FormSelect
            v-model="form.supplier_id"
            label="Supplier"
            placeholder="Select Supplier"
            :options="performanceSupplierOptions"
            :error="errors.supplier_id"
            data-problem="supplier_id"
            required
          />
          <FormSelect
            v-model="form.period_type_lookup_value_id"
            label="Period Type"
            :error="errors.period_type_lookup_value_id"
            data-problem="period_type_lookup_value_id"
            placeholder="Select Period"
            :options="scorecardPeriodTypeOptions"
            required
          />
          <FormSelect
            v-model="form.procurement_category_id"
            label="Procurement Category"
            placeholder="Select Category"
            :options="performanceCategoryOptions"
          />
          <FormInput
            v-model="form.evaluation_period_start"
            type="date"
            label="Evaluation Period Start"
            :error="errors.evaluation_period_start"
            data-problem="evaluation_period_start"
            required
          />
          <FormInput
            v-model="form.evaluation_period_end"
            type="date"
            label="Evaluation Period End"
            :error="errors.evaluation_period_end"
            data-problem="evaluation_period_end"
            required
          />
        </div>
      </div>

      <!-- Collapsible Review Note Accordion -->
      <div class="accordion-card">
        <div class="card-accordion-header" :class="{ 'is-collapsed': !isReviewNoteOpen }" @click="isReviewNoteOpen = !isReviewNoteOpen">
          <span class="card-accordion-title">Review Note</span>
          <ChevronDown v-if="isReviewNoteOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isReviewNoteOpen" class="card-accordion-body">
          <FormRichText v-model="form.review_note" :max-length="5000" />
        </div>
      </div>

      <!-- Collapsible Recommendation Accordion -->
      <div class="accordion-card">
        <div class="card-accordion-header" :class="{ 'is-collapsed': !isRecommendationOpen }" @click="isRecommendationOpen = !isRecommendationOpen">
          <span class="card-accordion-title">Procurement Recommendation</span>
          <ChevronDown v-if="isRecommendationOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isRecommendationOpen" class="card-accordion-body">
          <FormRichText v-model="form.recommendation" :max-length="5000" />
        </div>
      </div>
    </div>

    <!-- TAB 2: KPI Lines (SupplierScorecardLine DynamicSubTable) -->
    <div v-else-if="activeTab === 'lines'" class="subtable-card" data-problem="lines">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">
            KPI Lines
            <template v-if="activeKpiGroup"> · {{ activeKpiGroup.name }}</template>
          </h3>
          <p class="subtable-subtitle">
            Imported 100% KPI criteria from the supplier’s assigned KPI group. Enter or auto-calculate measured values to compute weighted scores.
          </p>
        </div>
        <div class="subtable-header-actions">
          <AppButton
            v-if="lineRows.length > 0"
            variant="secondary-gray"
            size="md"
            @click="handleAutoCalculateKpis"
          >
            <template #icon-left><RefreshCw :size="14" /></template>
            Auto
          </AppButton>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Actual Score</span>
            <span class="subtable-stat-value tabular-nums">{{ computedOverallScore.toFixed(1) }} / 100%</span>
          </div>
        </div>
      </div>

      <BaseAlert
        v-if="lineRows.length > 0 && resolvedBand.requires_improvement_action"
        type="subtle"
        status="warning"
        title="Improvement Action Triggered by Rating Band"
        :description="`Overall score ${computedOverallScore.toFixed(1)} / 100 falls in '${getScorecardGradeLabel(resolvedBand.grade_lookup_value_id)}' (${resolvedBand.consequence}).`"
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">
            {{ getScorecardGradeLabel(resolvedBand.grade_lookup_value_id) }}
          </BaseBadge>
        </template>
      </BaseAlert>

      <!-- Empty / Unlinked KPI Group State -->
      <div v-if="!activeKpiGroup || lineRows.length === 0" class="kpi-unlinked-box">
        <div class="kpi-unlinked-copy">
          <p class="kpi-unlinked-title">
            {{ form.supplier_id ? 'No KPI Group Linked to This Supplier' : 'Select a Supplier First' }}
          </p>
          <p class="kpi-unlinked-sub">
            {{
              form.supplier_id
                ? 'This supplier has no assigned 100% KPI Group yet. Link one now to import all weighted KPI lines.'
                : 'Choose a supplier under Scorecard Details to auto-load their assigned 100% KPI group.'
            }}
          </p>
        </div>
        <AppButton v-if="form.supplier_id" variant="primary" size="md" @click="openLinkKpiModal">
          <template #icon-left><Link2 :size="14" /></template>
          Link KPI Group
        </AppButton>
        <AppButton v-else variant="secondary-gray" size="md" @click="activeTab = 'details'">
          Go to Scorecard Details
        </AppButton>
      </div>

      <DynamicSubTable
        v-else
        v-model="lineRows"
        :columns="lineColumns"
        entityName="KPI Line"
        entityNamePlural="KPI Lines"

        :canAddRow="false"
        :canDelete="false"
        :canDuplicate="false"
        :newRowFactory="createDefaultLine"
      >
        <template #cell-supplier_kpi_group_line_id="{ row }">
          <div class="cell-readonly-stack">
            <span class="cell-primary-val">
              {{ getCrit(row as ScorecardLineDraft)?.name ?? 'KPI Line' }}
            </span>
            <span class="cell-sub-caption">
              {{ getCrit(row as ScorecardLineDraft)?.code ?? '—' }} · {{ getCrit(row as ScorecardLineDraft)?.weight_percent ?? 0 }}% weight
            </span>
          </div>
        </template>

        <template #cell-target_display="{ row }">
          <div class="cell-target-stack">
            <span class="cell-target-range">
              <template v-if="getTargetBoundsDisplay(Number(row.supplier_kpi_group_line_id)).floor !== null">
                {{ getTargetBoundsDisplay(Number(row.supplier_kpi_group_line_id)).target }} → {{ getTargetBoundsDisplay(Number(row.supplier_kpi_group_line_id)).floor }}
              </template>
              <template v-else>
                {{ getTargetBoundsDisplay(Number(row.supplier_kpi_group_line_id)).target }}
              </template>
            </span>
            <span class="cell-sub-caption">
              {{ getTargetBoundsDisplay(Number(row.supplier_kpi_group_line_id)).directionNote }}
            </span>
          </div>
        </template>

        <template #cell-measured_value="{ row }">
          <div class="cell-measured-stack">
            <div class="cell-measured-wrap">
              <input
                v-model="row.measured_value"
                type="text"
                size="6"
                class="cell-measured-input"
                :class="{ 'is-below-floor': isBelowFloor(row as ScorecardLineDraft) }"
                :title="isBelowFloor(row as ScorecardLineDraft) ? 'Measured value breached floor threshold (0 pts)' : getScorecardLineHint(row.supplier_kpi_group_line_id)"
                :placeholder="isManualLine(row as ScorecardLineDraft) ? '1–5 or —' : '—'"
              />
              <span v-if="row.supplier_kpi_group_line_id" class="cell-measured-unit">
                {{ getCriterionSourceMeta(getKpiGroupLineById(Number(row.supplier_kpi_group_line_id))?.source_lookup_value_id).unit }}
              </span>
            </div>
            <span v-if="isBelowFloor(row as ScorecardLineDraft)" class="cell-floor-alert">
              Below floor · 0 pts
            </span>
          </div>
        </template>

        <template #cell-score="{ row, index }">
          <div v-if="isScoreReadOnly(row as ScorecardLineDraft)" class="cell-readonly-stack">
            <span class="cell-score-readonly tabular-nums" :class="{ 'is-below-floor': isBelowFloor(row as ScorecardLineDraft) }">
              {{ Number(row.score || 0).toFixed(1) }}
            </span>
            <span class="cell-sub-caption">Auto-calculated</span>
          </div>
          <input
            v-else
            v-model.number="row.score"
            type="number"
            size="6"
            min="0"
            max="100"
            step="0.5"
            class="cell-score-input tabular-nums"
            :data-cell-row="index"
            data-cell-key="score"
            placeholder="0–100"
          />
        </template>

        <template #cell-weighted_score="{ row }">
          <div class="cell-readonly-stack">
            <span class="cell-weighted-val tabular-nums">
              {{ getWeightedContribution(row as ScorecardLineDraft).toFixed(1) }}%
            </span>
            <span class="cell-sub-caption">
              of {{ getCrit(row as ScorecardLineDraft)?.weight_percent ?? 0 }}% weight
            </span>
          </div>
        </template>

        <template #expand-modal="{ row }">
          <div class="modal-grid-2">
            <FormInput
              :modelValue="`${getCrit(row as ScorecardLineDraft)?.code ?? ''} — ${getCrit(row as ScorecardLineDraft)?.name ?? ''} (${getCrit(row as ScorecardLineDraft)?.weight_percent ?? 0}%)`"
              label="KPI Criterion"
              disabled
            />
            <FormInput
              :modelValue="row.measured_value"
              label="Measured Value (Derived or Manual)"
              :hint="getScorecardLineHint(row.supplier_kpi_group_line_id)"
              @update:modelValue="(val) => { row.measured_value = String(val ?? ''); syncScoreFromMeasuredValue(row as ScorecardLineDraft); }"
            />
            <FormInput
              v-model.number="row.score"
              type="number"
              label="Score (0 – 100)"
              :min="0"
              :max="100"
              :disabled="isScoreReadOnly(row as ScorecardLineDraft)"
              :hint="isScoreReadOnly(row as ScorecardLineDraft) ? 'Auto-calculated from Measured Value vs Target & Floor.' : 'Manual KPI score (0–100).'"
              required
            />
            <FormInput
              :modelValue="`${getWeightedContribution(row as ScorecardLineDraft).toFixed(1)}% / ${getCrit(row as ScorecardLineDraft)?.weight_percent ?? 0}%`"
              label="Weighted Score Contribution"
              disabled
            />
            <FormSelect
              v-model="row.evaluator_employee_id"
              label="Evaluator"
              placeholder="Derived (System)"
              :options="evaluatorOptions"
              :disabled="!isManualLine(row as ScorecardLineDraft)"
            />
          </div>
          <div class="modal-extra-stack">
            <FormTextarea v-model="row.comment" label="Evaluator Comment" :rows="3" />
          </div>
        </template>
      </DynamicSubTable>
    </div>

    <QuickCreateModal
      v-model:show="showLinkKpiModal"
      title="Link KPI Group to Supplier"
      width="sm"
      saveLabel="Save"
      :showExpandButton="false"
      @save="confirmLinkKpiGroup"
    >
      <FormSelect
        v-model="selectedLinkGroupId"
        label="KPI Group (100%)"
        placeholder="Select KPI Group"
        :options="linkGroupOptions"
        required
      />
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.create-page { display: flex; flex-direction: column; gap: 20px; }
.create-header-bar { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.header-actions { display: flex; align-items: center; gap: 10px; }
.tabs-row { display: flex; align-items: center; }
.form-stack { display: flex; flex-direction: column; gap: 20px; }
.form-card { background-color: var(--alias-color-background-surface-elevated, #ffffff); border: 1px solid var(--alias-color-border-subtle, #e5e5e5); border-radius: var(--alias-radius-2xl, 16px); padding: 24px; display: flex; flex-direction: column; gap: 20px; }
.subtable-card { background-color: var(--alias-color-background-surface-elevated, #ffffff); border: 1px solid var(--alias-color-border-subtle, #e5e5e5); border-radius: var(--alias-radius-2xl, 16px); padding: 24px; display: flex; flex-direction: column; gap: 16px; }
.subtable-header-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.subtable-header-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; flex-shrink: 0; }
.subtable-stat-outline { display: inline-flex; align-items: center; gap: 8px; padding: 6px 12px; background: var(--alias-color-background-surface-elevated, #ffffff); border: 1px solid var(--alias-color-border-subtle, #e5e5e5); border-radius: 8px; }
.subtable-stat-label { font-size: var(--qmt-font-size-xs, 11px); font-weight: 500; color: var(--alias-color-text-tertiary, #737373); }
.subtable-stat-value { font-size: var(--qmt-font-size-sm, 13px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); font-variant-numeric: tabular-nums; }
.subtable-heading { display: flex; flex-direction: column; gap: 4px; }
.subtable-title { margin: 0; font-size: var(--qmt-font-size-md, 14px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.subtable-subtitle { margin: 0; font-size: var(--qmt-font-size-sm, 13px); color: var(--alias-color-text-tertiary, #737373); }
.form-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px 20px; }
.accordion-card { background-color: var(--alias-color-background-surface-elevated, #ffffff); border: 1px solid var(--alias-color-border-subtle, #e5e5e5); border-radius: 12px; overflow: hidden; }
.card-accordion-header { padding: 16px 24px; display: flex; align-items: center; justify-content: flex-start; gap: 4px; cursor: pointer; user-select: none; border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5); transition: background-color 0.15s ease; }
.card-accordion-header:hover { background-color: var(--alias-color-background-primary, #fafafa); }
.card-accordion-header.is-collapsed { border-bottom: none; }
.card-accordion-title { font-size: var(--qmt-font-size-sm, 13px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.header-chevron { color: var(--alias-color-text-tertiary, #737373); }
.card-accordion-body { padding: 20px 24px; }
.modal-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.modal-extra-stack { margin-top: 16px; display: flex; flex-direction: column; gap: 14px; }
.cell-measured-stack { display: flex; flex-direction: column; gap: 3px; width: 100%; padding: 8px 14px; box-sizing: border-box; }
.cell-measured-wrap { display: flex; align-items: center; gap: 6px; width: 100%; }
.cell-measured-input { flex: 1; width: 100%; min-width: 0; border: none; background: transparent; font-size: var(--qmt-font-size-sm, 13px); font-weight: 500; color: var(--alias-color-text-secondary, #404040); padding: 2px 0; outline: none; font-variant-numeric: tabular-nums; }
.cell-measured-unit { font-size: var(--qmt-font-size-xs, 11px); font-weight: 500; color: var(--alias-color-text-tertiary, #737373); padding: 2px 6px; flex-shrink: 0; user-select: none; white-space: nowrap; }
.cell-measured-input.is-below-floor,
.cell-score-readonly.is-below-floor { color: var(--alias-color-text-error, #e7000b); font-weight: 600; }
.cell-floor-alert { font-size: 11px; line-height: 14px; font-weight: 500; color: var(--alias-color-text-error, #e7000b); }
.cell-readonly-stack,
.cell-target-stack { display: flex; flex-direction: column; gap: 2px; width: 100%; min-width: 0; padding: 8px 14px; box-sizing: border-box; cursor: default; }
.cell-target-range { font-size: 12px; line-height: 16px; font-weight: 600; color: var(--alias-color-text-secondary, #404040); font-variant-numeric: tabular-nums; white-space: nowrap; }
.cell-primary-val,
.cell-score-readonly,
.cell-weighted-val { font-size: var(--qmt-font-size-sm, 13px); line-height: 18px; font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.cell-weighted-val { color: var(--alias-color-text-brand-primary, #0b529c); }
.cell-sub-caption { font-size: 11px; line-height: 14px; color: var(--alias-color-text-tertiary, #737373); }
.cell-score-input { width: 100%; min-width: 0; min-height: 42px; box-sizing: border-box; border: none; background: transparent; font-size: var(--qmt-font-size-sm, 13px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); padding: 8px 14px; outline: none; font-variant-numeric: tabular-nums; }
.kpi-unlinked-box { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; padding: 18px 20px; border: 1px dashed var(--alias-color-border-primary, #d4d4d4); border-radius: 12px; background-color: var(--alias-color-background-surface-elevated, #ffffff); }
.kpi-unlinked-copy { display: flex; flex-direction: column; gap: 4px; }
.kpi-unlinked-title { margin: 0; font-size: var(--qmt-font-size-sm, 13px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.kpi-unlinked-sub { margin: 0; font-size: var(--qmt-font-size-xs, 11px); color: var(--alias-color-text-tertiary, #737373); }
@media (max-width: 820px) { .form-grid-3, .modal-grid-2 { grid-template-columns: 1fr; } }
</style>
