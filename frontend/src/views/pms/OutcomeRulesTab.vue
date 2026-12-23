<script setup lang="ts">
import { computed, watch } from 'vue';
import { ArrowRight } from 'lucide-vue-next';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import DynamicSubTable, {
  type DynamicTableColumn
} from '../../components/common/tables/DynamicSubTable.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import {
  consequenceTypeOptions,
  topPerformerScopeOptions,
  rankingBasisOptions,
  evaluatorSourceOptions,
  appealStageOptions,
  periodTypeOptions,
  getFrameworkRatingLevelOptions,
  getConsequenceTypeLabel,
  getAppealStageLabel,
  getFilingClockDisplay,
  buildConsequencePreviewText,
  buildTopPerformerSummaryText,
  createDefaultConsequenceDraftRow,
  createDefaultTopPerformerDraftRow,
  createDefaultAppealStageDraftRow,
  isConsequenceDraftBlank,
  isTopPerformerDraftBlank,
  isAppealStageDraftBlank,
  type ConsequenceRuleDraftRow,
  type TopPerformerRuleDraftRow,
  type AppealStageRuleDraftRow
} from './outcomeRulesData';

const props = withDefaults(
  defineProps<{
    consequences: ConsequenceRuleDraftRow[];
    topPerformers: TopPerformerRuleDraftRow[];
    appeals: AppealStageRuleDraftRow[];
    frameworkId?: number | null;
    locked?: boolean;
    readOnly?: boolean;
    hasAttemptedSave?: boolean;
  }>(),
  {
    frameworkId: null,
    locked: false,
    readOnly: false,
    hasAttemptedSave: false
  }
);

const emit = defineEmits<{
  (e: 'update:consequences', rows: ConsequenceRuleDraftRow[]): void;
  (e: 'update:topPerformers', rows: TopPerformerRuleDraftRow[]): void;
  (e: 'update:appeals', rows: AppealStageRuleDraftRow[]): void;
}>();

const isImmutable = computed(() => Boolean(props.locked || props.readOnly));

const consequenceModel = computed<ConsequenceRuleDraftRow[]>({
  get: () => props.consequences,
  set: (val) => emit('update:consequences', val)
});

const topPerformerModel = computed<TopPerformerRuleDraftRow[]>({
  get: () => props.topPerformers,
  set: (val) => emit('update:topPerformers', val)
});

const appealModel = computed<AppealStageRuleDraftRow[]>({
  get: () => props.appeals,
  set: (val) => emit('update:appeals', val)
});

const frameworkRatingLevelOptions = computed(() =>
  getFrameworkRatingLevelOptions(props.frameworkId)
);

const filingClockInlineOptions = [
  { value: '', label: 'Subject signature' },
  { value: 'result_announcement', label: 'Result announcement' }
];

const filledConsequences = computed(() =>
  consequenceModel.value.filter((r) => !isConsequenceDraftBlank(r))
);

const filledTopPerformers = computed(() =>
  topPerformerModel.value.filter((r) => !isTopPerformerDraftBlank(r))
);

const filledAppeals = computed(() =>
  appealModel.value.filter((r) => !isAppealStageDraftBlank(r))
);

// ─── Reactive Derived Previews ────────────────────────────────────────────────
watch(
  consequenceModel,
  () => {
    for (const row of consequenceModel.value) {
      const nextPreview = buildConsequencePreviewText(row);
      if (row.rule_preview !== nextPreview) row.rule_preview = nextPreview;
      const nextAutoNote = row.is_automatic ? 'System drafts; Workflow approves.' : '';
      if (row.auto_note !== nextAutoNote) row.auto_note = nextAutoNote;
    }
  },
  { immediate: true, deep: true }
);

watch(
  topPerformerModel,
  () => {
    for (const row of topPerformerModel.value) {
      const nextSummary = buildTopPerformerSummaryText(row);
      if (row.selection_summary !== nextSummary) row.selection_summary = nextSummary;
    }
  },
  { immediate: true, deep: true }
);

// Appeal Ladder sorted by explicit `order` (fallback to row index + 1); highest `order` tagged Final
const activeAppealSteps = computed(() => {
  const candidates = filledAppeals.value
    .filter((r) => r.state !== 'inactive' && Boolean(r.stage_lookup_value_id))
    .map((row, idx) => {
      const rawOrder = String(row.order ?? '').trim();
      const parsedOrder = rawOrder !== '' && Number.isFinite(Number(rawOrder))
        ? Number(rawOrder)
        : idx + 1;
      return { row, parsedOrder };
    })
    .sort((a, b) => a.parsedOrder - b.parsedOrder);

  const maxOrder = candidates.reduce((acc, item) => Math.max(acc, item.parsedOrder), 0);

  return candidates.map((item, idx) => ({
    row: item.row,
    stepOrder: item.parsedOrder,
    isFinal: candidates.length > 0 && item.parsedOrder === maxOrder && idx === candidates.length - 1,
    stageLabel: getAppealStageLabel(item.row.stage_lookup_value_id),
    clockLabel: getFilingClockDisplay(item.row.filing_clock_lookup_value_id),
    filingDays:
      String(item.row.filing_due_days ?? '').trim() !== ''
        ? Number(item.row.filing_due_days)
        : null,
    decisionDays:
      String(item.row.decision_due_days ?? '').trim() !== ''
        ? Number(item.row.decision_due_days)
        : null,
    legalBasis: String(item.row.legal_basis ?? '').trim()
  }));
});

// ═════════════════════════════════════════════════════════════════════════════
// SECTION 1 VALIDATION & COLUMNS — `Consequences` (`PerformanceConsequenceRule`)
// ═════════════════════════════════════════════════════════════════════════════
function shouldShowConsequenceSaveErr(row: ConsequenceRuleDraftRow): boolean {
  return Boolean(props.hasAttemptedSave && !isConsequenceDraftBlank(row));
}

function hasFilledConsequenceAfter(
  row: ConsequenceRuleDraftRow,
  col: 'code' | 'rating_level_id' | 'consecutive_count'
): boolean {
  const hasBand = Boolean(String(row.rating_level_id ?? '').trim());
  const hasCount = String(row.consecutive_count ?? '').trim() !== '';
  const hasCons = Boolean(String(row.consequence_type_lookup_value_id ?? '').trim());
  const hasDesc = Boolean(String(row.description ?? '').trim());
  if (col === 'code') return hasBand || hasCount || hasCons || hasDesc;
  if (col === 'rating_level_id') return hasCount || hasCons || hasDesc;
  return hasCons || hasDesc;
}

function getConsequenceCodeError(row: Record<string, any>): string | undefined {
  if (isImmutable.value) return undefined;
  const r = row as ConsequenceRuleDraftRow;
  const clean = String(r.code ?? '').trim();
  if (!clean) {
    if (hasFilledConsequenceAfter(r, 'code') || shouldShowConsequenceSaveErr(r)) {
      return 'Code is required';
    }
    return undefined;
  }
  const dup = filledConsequences.value.filter(
    (item) => String(item.code ?? '').trim().toUpperCase() === clean.toUpperCase()
  ).length;
  if (dup > 1) return 'Duplicate rule code in framework';
  return undefined;
}

function getConsequenceBandError(row: Record<string, any>): string | undefined {
  if (isImmutable.value) return undefined;
  const r = row as ConsequenceRuleDraftRow;
  if (String(r.rating_level_id ?? '').trim()) return undefined;
  if (hasFilledConsequenceAfter(r, 'rating_level_id') || shouldShowConsequenceSaveErr(r)) {
    return 'Trigger band is required';
  }
  return undefined;
}

function getConsequenceCountError(row: Record<string, any>): string | undefined {
  if (isImmutable.value) return undefined;
  const r = row as ConsequenceRuleDraftRow;
  const raw = String(r.consecutive_count ?? '').trim();
  if (raw === '') {
    if (hasFilledConsequenceAfter(r, 'consecutive_count') || shouldShowConsequenceSaveErr(r)) {
      return 'Count is required';
    }
    return undefined;
  }
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return 'Enter integer >= 1';
  return undefined;
}

function getConsequenceTypeError(row: Record<string, any>): string | undefined {
  if (isImmutable.value) return undefined;
  const r = row as ConsequenceRuleDraftRow;
  if (String(r.consequence_type_lookup_value_id ?? '').trim()) return undefined;
  if (shouldShowConsequenceSaveErr(r)) return 'Consequence is required';
  return undefined;
}

const consequenceColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'code',
    label: 'Code',
    minWidth: '140px',
    type: 'text',
    placeholder: '',
    disabled: () => isImmutable.value,
    error: getConsequenceCodeError
  },
  {
    key: 'rating_level_id',
    label: 'Trigger Band',
    minWidth: '180px',
    type: 'select',
    placeholder: 'Select Band',
    options: frameworkRatingLevelOptions.value,
    disabled: () => isImmutable.value || !props.frameworkId,
    disabledTitle: () => (!props.frameworkId ? 'Select a Performance Framework first' : ''),
    error: getConsequenceBandError
  },
  {
    key: 'consecutive_count',
    label: 'In a Row',
    minWidth: '115px',
    type: 'number',
    min: 1,
    step: 1,
    disabled: () => isImmutable.value,
    error: getConsequenceCountError
  },
  {
    key: 'consequence_type_lookup_value_id',
    label: 'Consequence',
    minWidth: '175px',
    type: 'select',
    placeholder: 'Select Consequence',
    options: consequenceTypeOptions,
    disabled: () => isImmutable.value,
    error: getConsequenceTypeError
  },
  {
    key: 'rule_preview',
    label: 'Rule Preview',
    minWidth: '280px',
    type: 'readonly',
    subtitleKey: 'auto_note'
  }
]);

// ═════════════════════════════════════════════════════════════════════════════
// SECTION 2 VALIDATION & COLUMNS — `Top Performers` (`TopPerformerRule`)
// ═════════════════════════════════════════════════════════════════════════════
function shouldShowTopPerformerSaveErr(row: TopPerformerRuleDraftRow): boolean {
  return Boolean(props.hasAttemptedSave && !isTopPerformerDraftBlank(row));
}

function hasFilledTopPerformerAfter(
  row: TopPerformerRuleDraftRow,
  col: 'code' | 'name' | 'period' | 'scope' | 'basis'
): boolean {
  const hasName = Boolean(String(row.name ?? '').trim());
  const hasPeriod = Boolean(String(row.period_type_lookup_value_id ?? '').trim());
  const hasScope = Boolean(String(row.scope_lookup_value_id ?? '').trim());
  const hasBasis = Boolean(String(row.ranking_basis_lookup_value_id ?? '').trim());
  const hasRest =
    String(row.winners_per_scope ?? '').trim() !== '' ||
    Boolean(String(row.min_rating_level_id ?? '').trim()) ||
    Boolean(String(row.nominator_source_lookup_value_id ?? '').trim()) ||
    Boolean(String(row.consequence_type_lookup_value_id ?? '').trim());
  if (col === 'code') return hasName || hasPeriod || hasScope || hasBasis || hasRest;
  if (col === 'name') return hasPeriod || hasScope || hasBasis || hasRest;
  if (col === 'period') return hasScope || hasBasis || hasRest;
  if (col === 'scope') return hasBasis || hasRest;
  return hasRest;
}

function getTopCodeError(row: Record<string, any>): string | undefined {
  if (isImmutable.value) return undefined;
  const r = row as TopPerformerRuleDraftRow;
  const clean = String(r.code ?? '').trim();
  if (!clean) {
    if (hasFilledTopPerformerAfter(r, 'code') || shouldShowTopPerformerSaveErr(r)) {
      return 'Code is required';
    }
    return undefined;
  }
  const dup = filledTopPerformers.value.filter(
    (item) => String(item.code ?? '').trim().toUpperCase() === clean.toUpperCase()
  ).length;
  if (dup > 1) return 'Duplicate rule code in framework';
  return undefined;
}

function getTopNameError(row: Record<string, any>): string | undefined {
  if (isImmutable.value) return undefined;
  const r = row as TopPerformerRuleDraftRow;
  if (String(r.name ?? '').trim()) return undefined;
  if (hasFilledTopPerformerAfter(r, 'name') || shouldShowTopPerformerSaveErr(r)) {
    return 'Name is required';
  }
  return undefined;
}

function getTopPeriodError(row: Record<string, any>): string | undefined {
  if (isImmutable.value) return undefined;
  const r = row as TopPerformerRuleDraftRow;
  if (String(r.period_type_lookup_value_id ?? '').trim()) return undefined;
  if (hasFilledTopPerformerAfter(r, 'period') || shouldShowTopPerformerSaveErr(r)) {
    return 'Period is required';
  }
  return undefined;
}

function getTopScopeError(row: Record<string, any>): string | undefined {
  if (isImmutable.value) return undefined;
  const r = row as TopPerformerRuleDraftRow;
  if (String(r.scope_lookup_value_id ?? '').trim()) return undefined;
  if (hasFilledTopPerformerAfter(r, 'scope') || shouldShowTopPerformerSaveErr(r)) {
    return 'Scope is required';
  }
  return undefined;
}

function getTopBasisError(row: Record<string, any>): string | undefined {
  if (isImmutable.value) return undefined;
  const r = row as TopPerformerRuleDraftRow;
  if (String(r.ranking_basis_lookup_value_id ?? '').trim()) return undefined;
  if (hasFilledTopPerformerAfter(r, 'basis') || shouldShowTopPerformerSaveErr(r)) {
    return 'Ranking basis is required';
  }
  return undefined;
}

function getTopWinnersError(row: Record<string, any>): string | undefined {
  if (isImmutable.value) return undefined;
  const r = row as TopPerformerRuleDraftRow;
  const raw = String(r.winners_per_scope ?? '').trim();
  if (raw === '') return undefined;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return 'Enter integer >= 1 or leave blank';
  return undefined;
}

function getPositiveOrderError(rawVal: unknown): string | undefined {
  if (isImmutable.value) return undefined;
  const raw = String(rawVal ?? '').trim();
  if (raw === '') return undefined;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return 'Enter integer >= 1';
  return undefined;
}

const topPerformerColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'code',
    label: 'Code',
    minWidth: '140px',
    type: 'text',
    placeholder: '',
    disabled: () => isImmutable.value,
    error: getTopCodeError
  },
  {
    key: 'name',
    label: 'Name',
    minWidth: '175px',
    type: 'text',
    placeholder: '',
    disabled: () => isImmutable.value,
    error: getTopNameError
  },
  {
    key: 'period_type_lookup_value_id',
    label: 'Period',
    minWidth: '135px',
    type: 'select',
    placeholder: 'Select Period',
    options: periodTypeOptions,
    disabled: () => isImmutable.value,
    error: getTopPeriodError
  },
  {
    key: 'scope_lookup_value_id',
    label: 'Scope',
    minWidth: '155px',
    type: 'select',
    placeholder: 'Select Scope',
    options: topPerformerScopeOptions,
    disabled: () => isImmutable.value,
    error: getTopScopeError
  },
  {
    key: 'ranking_basis_lookup_value_id',
    label: 'Ranking Basis',
    minWidth: '155px',
    type: 'select',
    placeholder: 'Select Basis',
    options: rankingBasisOptions,
    disabled: () => isImmutable.value,
    error: getTopBasisError
  },
  {
    key: 'winners_per_scope',
    label: 'Winners',
    minWidth: '130px',
    type: isImmutable.value ? 'custom' : 'number',
    min: 1,
    step: 1,
    disabled: () => isImmutable.value,
    subtitle: (row) =>
      !isImmutable.value && String(row.winners_per_scope ?? '').trim() === ''
        ? 'All qualifying'
        : '',
    error: getTopWinnersError
  },
  {
    key: 'min_rating_level_id',
    label: 'Min Band',
    minWidth: '165px',
    type: 'select',
    placeholder: 'Select Band',
    options: [{ value: '', label: 'Any band' }, ...frameworkRatingLevelOptions.value],
    disabled: () => isImmutable.value || !props.frameworkId,
    disabledTitle: () => (!props.frameworkId ? 'Select a Performance Framework first' : '')
  }
]);

// ═════════════════════════════════════════════════════════════════════════════
// SECTION 3 VALIDATION & COLUMNS — `Appeal Ladder` (`AppealStageRule`)
// ═════════════════════════════════════════════════════════════════════════════
function shouldShowAppealSaveErr(row: AppealStageRuleDraftRow): boolean {
  return Boolean(props.hasAttemptedSave && !isAppealStageDraftBlank(row));
}

function hasFilledAppealAfterStage(row: AppealStageRuleDraftRow): boolean {
  return (
    String(row.order ?? '').trim() !== '' ||
    String(row.filing_due_days ?? '').trim() !== '' ||
    Boolean(String(row.filing_clock_lookup_value_id ?? '').trim()) ||
    String(row.decision_due_days ?? '').trim() !== '' ||
    Boolean(String(row.legal_basis ?? '').trim())
  );
}

function getAppealStageError(row: Record<string, any>): string | undefined {
  if (isImmutable.value) return undefined;
  const r = row as AppealStageRuleDraftRow;
  const val = String(r.stage_lookup_value_id ?? '').trim();
  if (!val) {
    if (hasFilledAppealAfterStage(r) || shouldShowAppealSaveErr(r)) {
      return 'Appeal stage is required';
    }
    return undefined;
  }
  const dup = filledAppeals.value.filter(
    (item) => String(item.stage_lookup_value_id ?? '').trim() === val
  ).length;
  if (dup > 1) return 'Appeal stage already exists in this framework';
  return undefined;
}

function getPositiveDaysError(rawVal: unknown): string | undefined {
  if (isImmutable.value) return undefined;
  const raw = String(rawVal ?? '').trim();
  if (raw === '') return undefined;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return 'Enter integer >= 1';
  return undefined;
}

const appealColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'stage_lookup_value_id',
    label: 'Stage',
    minWidth: '185px',
    type: 'select',
    placeholder: 'Select Stage',
    options: appealStageOptions,
    unique: true,
    disabled: () => isImmutable.value,
    error: getAppealStageError
  },
  {
    key: 'order',
    label: 'Order',
    minWidth: '105px',
    type: 'number',
    min: 1,
    step: 1,
    disabled: () => isImmutable.value,
    error: (row) => getPositiveOrderError(row.order)
  },
  {
    key: 'filing_due_days',
    label: 'Filing Days',
    minWidth: '120px',
    type: 'number',
    min: 1,
    step: 1,
    disabled: () => isImmutable.value,
    error: (row) => getPositiveDaysError(row.filing_due_days)
  },
  {
    key: 'filing_clock_lookup_value_id',
    label: 'Filing Clock',
    minWidth: '175px',
    type: 'select',
    placeholder: 'Subject signature',
    options: filingClockInlineOptions,
    disabled: () => isImmutable.value
  },
  {
    key: 'decision_due_days',
    label: 'Decision Days',
    minWidth: '125px',
    type: 'number',
    min: 1,
    step: 1,
    disabled: () => isImmutable.value,
    error: (row) => getPositiveDaysError(row.decision_due_days)
  },
  {
    key: 'legal_basis',
    label: 'Legal Basis',
    minWidth: '205px',
    type: 'text',
    placeholder: '',
    disabled: () => isImmutable.value
  }
]);

function resolveConsequenceDefaultName(row: ConsequenceRuleDraftRow): string {
  const explicit = String(row.name ?? '').trim();
  if (explicit) return explicit;
  const cons = getConsequenceTypeLabel(row.consequence_type_lookup_value_id);
  const code = String(row.code ?? '').trim().toUpperCase();
  if (cons && cons !== '—') return cons;
  return code || 'Consequence Rule';
}

function validateOutcomeRules(): {
  valid: boolean;
  message?: string;
} {
  for (const row of filledConsequences.value) {
    if (
      getConsequenceCodeError(row) ||
      getConsequenceBandError(row) ||
      getConsequenceCountError(row) ||
      getConsequenceTypeError(row)
    ) {
      return {
        valid: false,
        message: 'Please fix the highlighted errors in Consequences.'
      };
    }
  }

  for (const row of filledTopPerformers.value) {
    if (
      getTopCodeError(row) ||
      getTopNameError(row) ||
      getTopPeriodError(row) ||
      getTopScopeError(row) ||
      getTopBasisError(row) ||
      getTopWinnersError(row) ||
      getPositiveOrderError(row.order)
    ) {
      return {
        valid: false,
        message: 'Please fix the highlighted errors in Top Performers.'
      };
    }
  }

  for (const row of filledAppeals.value) {
    if (
      getAppealStageError(row) ||
      getPositiveOrderError(row.order) ||
      getPositiveDaysError(row.filing_due_days) ||
      getPositiveDaysError(row.decision_due_days)
    ) {
      return {
        valid: false,
        message: 'Please fix the highlighted errors in Appeal Ladder.'
      };
    }
  }

  return { valid: true };
}

defineExpose({
  validateOutcomeRules,
  resolveConsequenceDefaultName,
  filledConsequences,
  filledTopPerformers,
  filledAppeals
});
</script>

<template>
  <div class="outcome-sections-stack">
    <!-- ═══════════════════════════════════════════════════════════════════════
         SECTION 1: CONSEQUENCES (`PerformanceConsequenceRule [LINE]`)
         ═══════════════════════════════════════════════════════════════════════ -->
    <section class="subtable-card">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Consequences</h3>
          <p class="subtable-subtitle">
            Escalating recognition, capacity-building, demotion, or dismissal triggers by consecutive evaluation band.
          </p>
        </div>
        <div class="subtable-stat-box">
          <span class="subtable-stat-label">Rules</span>
          <span class="subtable-stat-value tabular-nums">{{ filledConsequences.length }}</span>
        </div>
      </div>

      <DynamicSubTable
        v-model="consequenceModel"
        :columns="consequenceColumns"
        entityName="Consequence Rule"
        entityNamePlural="Consequence Rules"
        :defaultInitialRow="!isImmutable"
        :canAddRow="!isImmutable"
        :canDelete="!isImmutable"
        :canDuplicate="!isImmutable"
        :canExpand="!isImmutable"
        :newRowFactory="() => createDefaultConsequenceDraftRow()"
      >
        <template #expand-modal="{ row }">
          <div class="modal-form-stack">
            <div class="modal-grid-2">
              <FormInput
                v-model="row.code"
                label="Code"
                placeholder=""
                required
                :disabled="isImmutable"
                :error="getConsequenceCodeError(row)"
              />
              <FormInput
                v-model="row.name"
                label="Name"
                placeholder=""
                :disabled="isImmutable"
              />
              <FormSelect
                v-model="row.rating_level_id"
                label="Trigger Band"
                placeholder="Select Band"
                :options="frameworkRatingLevelOptions"
                required
                :disabled="isImmutable || !frameworkId"
                :error="getConsequenceBandError(row)"
                :teleport="true"
              />
              <FormInput
                v-model="row.consecutive_count"
                type="number"
                :min="1"
                :step="1"
                label="In a Row"
                placeholder=""
                required
                :disabled="isImmutable"
                :error="getConsequenceCountError(row)"
              />
              <FormSelect
                v-model="row.consequence_type_lookup_value_id"
                label="Consequence"
                placeholder="Select Consequence"
                :options="consequenceTypeOptions"
                required
                :disabled="isImmutable"
                :error="getConsequenceTypeError(row)"
                :teleport="true"
              />
              <FormInput
                :model-value="row.rule_preview"
                label="Rule Preview"
                placeholder=""
                disabled
              />
            </div>

            <div class="modal-checkbox-grid">
              <FormCheckbox
                v-model="row.requires_prior_capacity_building"
                size="sm"
                :disabled="isImmutable"
                label="Prior Capacity Building"
                description="Counts only evaluations after a closed PerformanceImprovementPlan."
              />
              <FormCheckbox
                v-model="row.is_automatic"
                size="sm"
                :disabled="isImmutable"
                label="Automatic Consequence"
                description="System drafts; Workflow approves."
              />
            </div>

            <FormTextarea
              v-model="row.description"
              label="Description"
              placeholder=""
              :rows="3"
              :disabled="isImmutable"
            />
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <!-- ═══════════════════════════════════════════════════════════════════════
         SECTION 2: TOP PERFORMERS (`TopPerformerRule [LINE]`)
         ═══════════════════════════════════════════════════════════════════════ -->
    <section class="subtable-card">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Top Performers</h3>
          <p class="subtable-subtitle">
            Best-performer ranking windows, qualifying band floors, winner caps, and nominator rules per scope.
          </p>
        </div>
        <div class="subtable-stat-box">
          <span class="subtable-stat-label">Rules</span>
          <span class="subtable-stat-value tabular-nums">{{ filledTopPerformers.length }}</span>
        </div>
      </div>

      <BaseAlert
        v-if="filledTopPerformers.length === 0"
        type="subtle"
        status="info"
        title="Top Performer Selection Disabled"
        description="No rules configured — top performer selection will not run for this framework."
      />

      <DynamicSubTable
        v-model="topPerformerModel"
        :columns="topPerformerColumns"
        entityName="Top Performer Rule"
        entityNamePlural="Top Performer Rules"
        emptyText="No rules configured — top performer selection will not run for this framework."
        :defaultInitialRow="!isImmutable"
        :canAddRow="!isImmutable"
        :canDelete="!isImmutable"
        :canDuplicate="!isImmutable"
        :canExpand="!isImmutable"
        :newRowFactory="() => createDefaultTopPerformerDraftRow(topPerformerModel.length + 1)"
      >
        <template #cell-winners_per_scope="{ row }">
          <span class="readonly-cell-text tabular-nums">
            {{
              String(row.winners_per_scope ?? '').trim() !== ''
                ? row.winners_per_scope
                : 'All qualifying'
            }}
          </span>
        </template>

        <template #expand-modal="{ row }">
          <div class="modal-form-stack">
            <div class="modal-grid-2">
              <FormInput
                v-model="row.code"
                label="Code"
                placeholder=""
                required
                :disabled="isImmutable"
                :error="getTopCodeError(row)"
              />
              <FormInput
                v-model="row.name"
                label="Name"
                placeholder=""
                required
                :disabled="isImmutable"
                :error="getTopNameError(row)"
              />
              <FormSelect
                v-model="row.period_type_lookup_value_id"
                label="Period"
                placeholder="Select Period"
                :options="periodTypeOptions"
                required
                :disabled="isImmutable"
                :error="getTopPeriodError(row)"
                :teleport="true"
              />
              <FormSelect
                v-model="row.scope_lookup_value_id"
                label="Scope"
                placeholder="Select Scope"
                :options="topPerformerScopeOptions"
                required
                :disabled="isImmutable"
                :error="getTopScopeError(row)"
                :teleport="true"
              />
              <FormSelect
                v-model="row.ranking_basis_lookup_value_id"
                label="Ranking Basis"
                placeholder="Select Basis"
                :options="rankingBasisOptions"
                required
                :disabled="isImmutable"
                :error="getTopBasisError(row)"
                :teleport="true"
              />
              <FormInput
                v-model="row.winners_per_scope"
                type="number"
                :min="1"
                :step="1"
                label="Winners"
                placeholder=""
                hint="Leave blank for All qualifying"
                :disabled="isImmutable"
                :error="getTopWinnersError(row)"
              />
              <FormSelect
                v-model="row.min_rating_level_id"
                label="Min Band"
                placeholder="Select Band"
                :options="frameworkRatingLevelOptions"
                :clearable="true"
                :disabled="isImmutable || !frameworkId"
                :teleport="true"
              />
              <FormSelect
                v-model="row.nominator_source_lookup_value_id"
                label="Nominator Source"
                placeholder="Select Source"
                :options="evaluatorSourceOptions"
                :clearable="true"
                hint="Leave blank for System ranked"
                :disabled="isImmutable"
                :teleport="true"
              />
              <FormSelect
                v-model="row.consequence_type_lookup_value_id"
                label="Consequence"
                placeholder="Select Consequence"
                :options="consequenceTypeOptions"
                :clearable="true"
                :disabled="isImmutable"
                :teleport="true"
              />
              <FormInput
                v-model="row.order"
                type="number"
                :min="1"
                :step="1"
                label="Order"
                placeholder=""
                :disabled="isImmutable"
                :error="getPositiveOrderError(row.order)"
              />
            </div>
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <!-- ═══════════════════════════════════════════════════════════════════════
         SECTION 3: APPEAL LADDER (`AppealStageRule [LINE]`)
         ═══════════════════════════════════════════════════════════════════════ -->
    <section class="subtable-card">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Appeal Ladder</h3>
          <p class="subtable-subtitle">
            Sequential grievance and appeal stages, filing deadlines, decision SLAs, and statutory citations.
          </p>
        </div>
        <div class="subtable-stat-box">
          <span class="subtable-stat-label">Stages</span>
          <span class="subtable-stat-value tabular-nums">{{ filledAppeals.length }}</span>
        </div>
      </div>

      <BaseAlert
        v-if="filledAppeals.length === 0"
        type="subtle"
        status="info"
        title="PMS Appeals Disabled"
        description="No appeal stages configured — appeals cannot be filed through PMS."
      />

      <!-- Compact Horizontal Stepper Preview (`1. Supervisor → 2. Grievance Committee → 3. External Tribunal [Final]`) -->
      <div
        v-if="activeAppealSteps.length > 0"
        class="appeal-ladder-strip"
        role="list"
        aria-label="Appeal escalation ladder"
      >
        <template v-for="(step, idx) in activeAppealSteps" :key="step.row.id">
          <div role="listitem" class="appeal-step-card">
            <div class="appeal-step-top">
              <span class="appeal-step-num tabular-nums">{{ step.stepOrder }}.</span>
              <span class="appeal-step-title">{{ step.stageLabel }}</span>
              <BaseBadge v-if="step.isFinal" color="indigo" size="sm">
                Final
              </BaseBadge>
            </div>
            <div class="appeal-step-meta tabular-nums">
              <span>
                {{ step.filingDays !== null ? `${step.filingDays}d to file` : 'Open filing' }}
              </span>
              <span>·</span>
              <span>
                {{ step.decisionDays !== null ? `${step.decisionDays}d to decide` : 'Statutory SLA' }}
              </span>
              <span>·</span>
              <span>{{ step.clockLabel }}</span>
            </div>
            <div v-if="step.legalBasis" class="appeal-step-basis">
              {{ step.legalBasis }}
            </div>
          </div>
          <ArrowRight
            v-if="idx < activeAppealSteps.length - 1"
            :size="16"
            class="appeal-step-arrow"
          />
        </template>
      </div>

      <DynamicSubTable
        v-model="appealModel"
        :columns="appealColumns"
        entityName="Appeal Stage"
        entityNamePlural="Appeal Stages"
        emptyText="No appeal stages configured — appeals cannot be filed through PMS."
        :defaultInitialRow="!isImmutable"
        :canAddRow="!isImmutable"
        :canDelete="!isImmutable"
        :canDuplicate="!isImmutable"
        :canExpand="!isImmutable"
        :newRowFactory="() => createDefaultAppealStageDraftRow(appealModel.length + 1)"
      >
        <template #expand-modal="{ row, getRowOptions }">
          <div class="modal-form-stack">
            <div class="modal-grid-2">
              <FormSelect
                v-model="row.stage_lookup_value_id"
                label="Stage"
                placeholder="Select Stage"
                :options="getRowOptions('stage_lookup_value_id')"
                required
                :disabled="isImmutable"
                :error="getAppealStageError(row)"
                :teleport="true"
              />
              <FormInput
                v-model="row.order"
                type="number"
                :min="1"
                :step="1"
                label="Order"
                placeholder=""
                :disabled="isImmutable"
                :error="getPositiveOrderError(row.order)"
              />
              <FormInput
                v-model="row.filing_due_days"
                type="number"
                :min="1"
                :step="1"
                label="Filing Days"
                placeholder=""
                :disabled="isImmutable"
                :error="getPositiveDaysError(row.filing_due_days)"
              />
              <FormSelect
                v-model="row.filing_clock_lookup_value_id"
                label="Filing Clock"
                placeholder="Select Clock"
                :options="filingClockInlineOptions"
                :disabled="isImmutable"
                hint="Defaults to Subject signature when blank"
                :teleport="true"
              />
              <FormInput
                v-model="row.decision_due_days"
                type="number"
                :min="1"
                :step="1"
                label="Decision Days"
                placeholder=""
                :disabled="isImmutable"
                :error="getPositiveDaysError(row.decision_due_days)"
              />
              <FormInput
                v-model="row.legal_basis"
                label="Legal Basis"
                placeholder=""
                :disabled="isImmutable"
              />
            </div>
          </div>
        </template>
      </DynamicSubTable>
    </section>
  </div>
</template>

<style scoped>
.outcome-sections-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.subtable-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl);
  padding: 24px;
}

.subtable-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.subtable-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.subtable-stat-box {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-lg);
  padding: 6px 12px;
  flex-shrink: 0;
}

.subtable-stat-label {
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
  color: var(--alias-color-text-tertiary);
}

.subtable-stat-value {
  font-size: var(--qmt-font-size-sm);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
}

.subtable-title {
  margin: 0;
  font-size: var(--qmt-font-size-md);
  font-weight: 600;
  line-height: 20px;
  color: var(--alias-color-text-secondary);
}

.subtable-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-tertiary);
}

.readonly-cell-text {
  display: inline-flex;
  align-items: center;
  padding: 0 12px;
  font-size: var(--qmt-font-size-sm);
  color: var(--alias-color-text-secondary);
}

.appeal-ladder-strip {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  background-color: var(--alias-color-background-primary);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-xl);
  padding: 14px 16px;
}

.appeal-step-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-lg);
  padding: 10px 14px;
  min-width: 190px;
}

.appeal-step-top {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.appeal-step-num {
  font-size: var(--qmt-font-size-sm);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
}

.appeal-step-title {
  font-size: var(--qmt-font-size-sm);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
}

.appeal-step-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: var(--qmt-font-size-xs);
  font-weight: 400;
  color: var(--alias-color-text-tertiary);
}

.appeal-step-basis {
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
  color: var(--alias-color-text-secondary);
}

.appeal-step-arrow {
  color: var(--alias-color-icon-tertiary);
  flex-shrink: 0;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.modal-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}

@media (max-width: 640px) {
  .modal-grid-2,
  .modal-checkbox-grid {
    grid-template-columns: 1fr;
  }
}
</style>
