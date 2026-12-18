<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Award, ListChecks, MoreVertical, FileText, ChevronDown, ChevronRight, RefreshCw } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import BaseAlert from '../../components/BaseAlert.vue';
import BaseBadge from '../../components/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/BaseTabs.vue';
import FormClearUndoButton from '../../components/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/SaveStateBadge.vue';
import FormInput from '../../components/FormInput.vue';
import FormSelect from '../../components/FormSelect.vue';
import FormRichText from '../../components/FormRichText.vue';
import FormTextarea from '../../components/FormTextarea.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/DynamicSubTable.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import { entityOptions } from './purchaseRequisitionData';
import {
  supplierScorecardsStore,
  supplierScorecardLinesStore,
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
  getDefaultKpiGroup,
  getSupplierAssignedKpiGroup,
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
  (initialSupplierId ? getSupplierAssignedKpiGroup(initialSupplierId) : null) ??
  getDefaultKpiGroup();

const form = ref({
  supplier_id: initialSupplierId,
  supplier_kpi_group_id: initialGroup?.id ?? 1,
  entity_id: existing.value?.entity_id ?? 'ENT-SA',
  period_type_lookup_value_id: (existing.value?.period_type_lookup_value_id ?? 'quarterly') as ScorecardPeriodType,
  procurement_category_id: existing.value?.procurement_category_id ?? '',
  evaluation_period_start: existing.value?.evaluation_period_start ?? todayIso(),
  evaluation_period_end: existing.value?.evaluation_period_end ?? '',
  review_note: existing.value?.review_note ?? '',
  recommendation: existing.value?.recommendation ?? ''
});

const activeKpiGroup = computed(
  () => getKpiGroupById(form.value.supplier_kpi_group_id) ?? getDefaultKpiGroup()
);

const activeGroupLines = computed(() =>
  activeKpiGroup.value ? getKpiGroupLines(activeKpiGroup.value.id) : []
);

interface ScorecardLineDraft {
  id: number;
  supplier_kpi_group_line_id: string;
  target_display: string;
  measured_value: string;
  score: number;
  evaluator_employee_id: string;
  comment: string;
}

const formatTargetDisplay = (lineId: number): string => {
  const crit = getKpiGroupLineById(lineId);
  if (!crit || crit.target_value === null) return '—';
  const targetStr = formatKpiThresholdValue(crit.target_value, crit.source_lookup_value_id);
  const floorStr = crit.floor_value !== null ? formatKpiThresholdValue(crit.floor_value, crit.source_lookup_value_id) : null;
  return floorStr !== null ? `${targetStr} (Floor ${floorStr})` : targetStr;
};

const getScorecardLineHint = (lineId: string | number): string => {
  const crit = getKpiGroupLineById(Number(lineId));
  if (!crit) return 'Select a KPI Criterion to see target/floor scoring rules.';
  return describeKpiRule(crit.source_lookup_value_id, crit.target_value, crit.floor_value);
};

const syncScoreFromMeasuredValue = (row: ScorecardLineDraft) => {
  const crit = getKpiGroupLineById(Number(row.supplier_kpi_group_line_id));
  if (!crit) return;
  const trimmed = String(row.measured_value ?? '').trim();
  if (!trimmed || Number.isNaN(Number(trimmed))) return;
  const nextScore = computeKpiScoreFromMeasured(Number(trimmed), crit.target_value, crit.floor_value);
  if (nextScore !== null) {
    row.score = nextScore;
  }
};

const isBelowFloor = (row: ScorecardLineDraft): boolean => {
  const crit = getKpiGroupLineById(Number(row.supplier_kpi_group_line_id));
  if (!crit || crit.floor_value === null) return false;
  const val = row.measured_value.trim() !== '' && !Number.isNaN(Number(row.measured_value))
    ? Number(row.measured_value)
    : Number(row.score);
  // For price_variance / claims, lower is better (target < floor); otherwise higher is better (value < floor = breach)
  if (crit.target_value !== null && crit.floor_value > crit.target_value) {
    return val > crit.floor_value;
  }
  return val < crit.floor_value;
};

const buildLinesFromGroup = (groupId: number): ScorecardLineDraft[] =>
  getKpiGroupLines(groupId).map((l, idx) => {
    const initialMeasured = l.source_lookup_value_id === 'manual' ? '' : String(l.target_value ?? 85);
    const derived =
      initialMeasured !== '' && !Number.isNaN(Number(initialMeasured))
        ? computeKpiScoreFromMeasured(Number(initialMeasured), l.target_value, l.floor_value)
        : null;
    return {
      id: Date.now() + idx,
      supplier_kpi_group_line_id: String(l.id),
      target_display: formatTargetDisplay(l.id),
      measured_value: initialMeasured,
      score: derived ?? 80,
      evaluator_employee_id: l.source_lookup_value_id === 'manual' ? 'EMP-91' : '',
      comment: ''
    };
  });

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
  return buildLinesFromGroup(form.value.supplier_kpi_group_id);
};

const lineRows = ref<ScorecardLineDraft[]>(seedDefaultLines());

// Auto-resolve and lock KPI Group + 100% KPI lines whenever Supplier changes in Create Mode
watch(
  () => form.value.supplier_id,
  (newSupplierId) => {
    if (isEditMode.value || !newSupplierId) return;
    const assigned = getSupplierAssignedKpiGroup(newSupplierId);
    if (!assigned) return;
    form.value.supplier_kpi_group_id = assigned.id;
    lineRows.value = buildLinesFromGroup(assigned.id);
  }
);

const criterionSelectOptions = computed(() =>
  activeGroupLines.value.map((l) => ({
    value: String(l.id),
    label: `${l.code} — ${l.name} (${l.weight_percent}%)`
  }))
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
    label: 'KPI Criterion (Group-Locked)',
    type: 'select',
    options: criterionSelectOptions.value,
    unique: true,
    placeholder: 'Select Group KPI',
    searchable: true,
    minWidth: '240px'
  },
  {
    key: 'target_display',
    label: 'Target',
    type: 'readonly',
    tooltipTitle: 'Target & Floor Threshold',
    tooltipDesc: 'Compare the measured value against the KPI target. Red values indicate performance has fallen below the floor threshold.',
    minWidth: '145px'
  },
  {
    key: 'measured_value',
    label: 'Measured Value',
    type: 'custom',
    tooltipTitle: 'Below-Floor Highlight',
    tooltipDesc: 'Values shown in red have breached the KPI floor threshold and may require corrective action.',
    minWidth: '140px'
  },
  { key: 'score', label: 'Score (0–100)', type: 'number', min: 0, max: 100, step: 0.5, minWidth: '125px' },
  {
    key: 'evaluator_employee_id',
    label: 'Evaluator',
    type: 'select',
    options: evaluatorOptions,
    placeholder: 'Select Evaluator',
    minWidth: '175px'
  }
]);

const createDefaultLine = (): ScorecardLineDraft => ({
  id: Date.now() + Math.floor(Math.random() * 1000),
  supplier_kpi_group_line_id: '',
  target_display: '—',
  measured_value: '',
  score: 80,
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

const persistScorecard = (targetStatus: ScorecardStatus) => {
  const e: Record<string, string> = {};
  if (!form.value.supplier_id) e.supplier_id = 'Supplier is required.';
  if (!form.value.evaluation_period_start) e.evaluation_period_start = 'Evaluation start date is required.';
  if (!form.value.evaluation_period_end) e.evaluation_period_end = 'Evaluation end date is required.';
  if (
    form.value.evaluation_period_start &&
    form.value.evaluation_period_end &&
    form.value.evaluation_period_end < form.value.evaluation_period_start
  ) {
    e.evaluation_period_end = 'Period end date must be on or after the start date.';
  }
  errors.value = e;
  if (Object.keys(e).length > 0) {
    activeTab.value = 'details';
    toast.error('Please fix the highlighted fields in Scorecard Details.');
    return;
  }
  if (lineRows.value.length === 0 || lineRows.value.some((r) => !r.supplier_kpi_group_line_id)) {
    activeTab.value = 'lines';
    toast.error('Select a valid KPI criterion from the supplier’s assigned KPI group on every line.');
    return;
  }
  if (targetStatus !== 'draft' && totalCriteriaWeight.value !== 100) {
    activeTab.value = 'lines';
    toast.error(`All KPI lines from the assigned group must be included so total weight equals 100% (currently ${totalCriteriaWeight.value}%).`);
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
  const defaultGrp = getDefaultKpiGroup();
  form.value = {
    supplier_id: '',
    supplier_kpi_group_id: defaultGrp?.id ?? 1,
    entity_id: 'ENT-SA',
    period_type_lookup_value_id: 'quarterly',
    procurement_category_id: '',
    evaluation_period_start: todayIso(),
    evaluation_period_end: '',
    review_note: '',
    recommendation: ''
  };
  lineRows.value = buildLinesFromGroup(form.value.supplier_kpi_group_id);
  errors.value = {};
  isSaved.value = false;
  toast.info('Form cleared.');
};

const topMoreMenu: DropdownMenuItem[] = [
  {
    key: 'draft',
    label: 'Save as Draft',
    icon: FileText,
    onClick: () => persistScorecard('draft')
  }
];
</script>

<template>
  <div class="create-page">
    <!-- Transparent Canvas Top Bar WITH [â‹®] Save as Draft (SCORECARD_STATUS includes draft) -->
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
          size="sm"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="sm" @click="persistScorecard('reviewed')">
          Submit
        </AppButton>
      </div>
    </div>

    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="formTabs" type="rounded" :showCount="true" />
    </div>

    <!-- TAB 1: Scorecard Details -->
    <div v-if="activeTab === 'details'" class="form-stack">
      <div class="form-card">
        <div class="form-grid-3">
          <FormSelect v-model="form.entity_id" label="Entity" placeholder="Select Entity" :options="entityOptions" required />
          <FormSelect
            v-model="form.supplier_id"
            label="Supplier"
            placeholder="Select Supplier"
            :options="performanceSupplierOptions"
            :error="errors.supplier_id"
            required
          />
          <FormSelect
            v-model="form.period_type_lookup_value_id"
            label="Period Type"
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
            required
          />
          <FormInput
            v-model="form.evaluation_period_end"
            type="date"
            label="Evaluation Period End"
            :error="errors.evaluation_period_end"
            required
          />
        </div>

        <BaseAlert
          v-if="resolvedBand.requires_improvement_action"
          type="subtle"
          status="warning"
          title="Improvement Action Triggered by Rating Band"
          :description="`The resolved band '${getScorecardGradeLabel(resolvedBand.grade_lookup_value_id)}' requires opening a formal Supplier Improvement Action upon approval.`"
        />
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
    <div v-else-if="activeTab === 'lines'" class="subtable-card">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">KPI Lines</h3>
          <p class="subtable-subtitle">
            Auto-calculate system KPIs from ERP transactions or record and override scores (0–100) manually.
          </p>
        </div>
        <div class="subtable-header-actions">
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Total Weight</span>
            <span class="subtable-stat-value tabular-nums">{{ totalCriteriaWeight }}%</span>
          </div>
          <AppButton variant="secondary-gray" size="sm" @click="handleAutoCalculateKpis">
            <template #icon-left><RefreshCw :size="14" /></template>
            Auto-Calculate KPIs
          </AppButton>
        </div>
      </div>

      <BaseAlert
        type="subtle"
        :status="totalCriteriaWeight === 100 ? 'info' : 'warning'"
        :title="
          totalCriteriaWeight === 100
            ? `${activeKpiGroup?.name ?? 'KPI Group'} — Weights Verified (100%)`
            : `${activeKpiGroup?.name ?? 'KPI Group'} — Missing KPI Weight (${totalCriteriaWeight}% / 100%)`
        "
        :description="
          totalCriteriaWeight === 100
            ? 'Lines are locked to this supplier’s assigned KPI group. Use Auto-Calculate KPIs to pull ERP metrics — or enter and override any score manually.'
            : 'Include every KPI line from the supplier’s assigned KPI group so total weight equals 100% before submitting.'
        "
      >
        <template #title-badge>
          <BaseBadge size="sm" :color="totalCriteriaWeight === 100 ? 'blue' : 'warning'">
            {{ totalCriteriaWeight === 100 ? `${activeKpiGroup?.code ?? '100%'} · 100%` : `${totalCriteriaWeight}%` }}
          </BaseBadge>
        </template>
        <template v-if="activeKpiGroup" #button>
          <AppButton variant="secondary-gray" size="sm" @click="router.push('/procurement/performance-setup')">
            Manage KPI Groups
          </AppButton>
        </template>
      </BaseAlert>

      <DynamicSubTable
        v-model="lineRows"
        :columns="lineColumns"
        entityName="KPI Line"
        entityNamePlural="KPI Lines"
        :defaultInitialRow="true"
        :newRowFactory="createDefaultLine"
      >
        <template #cell-measured_value="{ row }">
          <div class="cell-measured-wrap">
            <input
              v-model="row.measured_value"
              type="text"
              class="cell-measured-input"
              :class="{ 'is-below-floor': isBelowFloor(row as ScorecardLineDraft) }"
              :title="isBelowFloor(row as ScorecardLineDraft) ? 'Below KPI floor threshold' : getScorecardLineHint(row.supplier_kpi_group_line_id)"
              placeholder="—"
            />
            <span v-if="row.supplier_kpi_group_line_id" class="cell-measured-unit">
              {{ getCriterionSourceMeta(getKpiGroupLineById(Number(row.supplier_kpi_group_line_id))?.source_lookup_value_id).unit }}
            </span>
          </div>
        </template>
        <template #expand-modal="{ row, getRowOptions }">
          <div class="modal-grid-2">
            <FormSelect
              v-model="row.supplier_kpi_group_line_id"
              label="KPI Criterion (Group-Locked)"
              placeholder="Select Group KPI"
              :options="getRowOptions('supplier_kpi_group_line_id')"
              searchable
              required
            />
            <FormInput
              :modelValue="row.measured_value"
              label="Measured Value (Derived or Manual)"
              :hint="getScorecardLineHint(row.supplier_kpi_group_line_id)"
              @update:modelValue="(val) => { row.measured_value = String(val ?? ''); syncScoreFromMeasuredValue(row as ScorecardLineDraft); }"
            />
            <FormInput v-model.number="row.score" type="number" label="Score (0 – 100)" :min="0" :max="100" required />
            <FormSelect
              v-model="row.evaluator_employee_id"
              label="Evaluator (Manual / Override)"
              placeholder="Select Evaluator"
              :options="evaluatorOptions"
            />
          </div>
          <div class="modal-extra-stack">
            <FormTextarea v-model="row.comment" label="Evaluator Comment" :rows="3" />
          </div>
        </template>
      </DynamicSubTable>
    </div>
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
.cell-measured-wrap { display: flex; align-items: center; gap: 6px; width: 100%; }
.cell-measured-input { flex: 1; min-width: 0; border: none; background: transparent; font-size: var(--qmt-font-size-sm, 13px); font-weight: 500; color: var(--alias-color-text-secondary, #404040); padding: 4px 2px; outline: none; font-variant-numeric: tabular-nums; }
.cell-measured-unit { font-size: var(--qmt-font-size-xs, 11px); font-weight: 500; color: var(--alias-color-text-tertiary, #737373); flex-shrink: 0; user-select: none; }
.cell-measured-input.is-below-floor { color: var(--alias-color-text-error, #e7000b); font-weight: 600; }
@media (max-width: 820px) { .form-grid-3, .modal-grid-2 { grid-template-columns: 1fr; } }
</style>
