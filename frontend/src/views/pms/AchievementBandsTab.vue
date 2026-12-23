<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Lock } from 'lucide-vue-next';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import DynamicSubTable, {
  type DynamicTableColumn
} from '../../components/common/tables/DynamicSubTable.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import {
  getAchievementLevelScalePointOptions,
  resolveAchievementPointMeta,
  computeAchievementRangeLabel,
  buildCoverageBarSegments,
  evaluateSampleAchievementPercent,
  formatPercentFixed,
  createDefaultAchievementBandRow,
  isAchievementBandRowBlank,
  type AchievementBandDraftRow
} from './achievementBandData';

const props = withDefaults(
  defineProps<{
    modelValue: AchievementBandDraftRow[];
    locked?: boolean;
    readOnly?: boolean;
    frameworkCode?: string;
    frameworkVersion?: number;
    hasAttemptedSave?: boolean;
  }>(),
  {
    locked: false,
    readOnly: false,
    frameworkCode: '',
    frameworkVersion: 1,
    hasAttemptedSave: false
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', rows: AchievementBandDraftRow[]): void;
}>();

const isImmutable = computed(() => Boolean(props.locked || props.readOnly));

const rowsModel = computed<AchievementBandDraftRow[]>({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
});

const pointOptions = computed(() => getAchievementLevelScalePointOptions());

const stateSelectOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

const filledRows = computed(() =>
  rowsModel.value.filter((r) => !isAchievementBandRowBlank(r))
);

const activeNumericRows = computed(() =>
  filledRows.value.filter((r) => {
    const raw = String(r.min_achievement_percent ?? '').trim();
    if (raw === '') return false;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 && r.state === 'active';
  })
);

const sortedThresholdsAsc = computed<number[]>(() => {
  const vals = activeNumericRows.value.map(
    (r) => Math.round(Number(r.min_achievement_percent) * 100) / 100
  );
  return Array.from(new Set(vals)).sort((a, b) => a - b);
});

// Keep derived `computed_range` and `source_scale_code` synchronized on every row
watch(
  [rowsModel, sortedThresholdsAsc],
  () => {
    for (const row of rowsModel.value) {
      const { scale } = resolveAchievementPointMeta(row.rating_scale_point_id);
      const nextScaleCode = scale ? scale.code : '—';
      if (row.source_scale_code !== nextScaleCode) {
        row.source_scale_code = nextScaleCode;
      }

      const rawMin = String(row.min_achievement_percent ?? '').trim();
      const numMin = rawMin === '' ? NaN : Number(rawMin);
      const nextRange =
        row.state === 'inactive' && Number.isFinite(numMin)
          ? `${formatPercentFixed(Math.round(numMin * 100) / 100)} (Inactive)`
          : Number.isFinite(numMin) && numMin >= 0
            ? computeAchievementRangeLabel(numMin, sortedThresholdsAsc.value)
            : '—';
      if (row.computed_range !== nextRange) {
        row.computed_range = nextRange;
      }
    }
  },
  { immediate: true, deep: true }
);

const lowestActiveFloor = computed<number | null>(() =>
  sortedThresholdsAsc.value.length > 0 ? sortedThresholdsAsc.value[0] : null
);

const hasZeroFloor = computed(() => lowestActiveFloor.value === 0);

const floorStatDisplay = computed(() => {
  if (lowestActiveFloor.value === null) return '—';
  return formatPercentFixed(lowestActiveFloor.value);
});

const coverageWarning = computed<{ title: string; description: string } | null>(() => {
  if (filledRows.value.length === 0) return null;
  if (activeNumericRows.value.length < 2) {
    return {
      title: 'Minimum 2 Active Bands Recommended',
      description:
        'Define at least 2 active achievement bands (including a 0.00% floor) so measure readings convert across the full performance range.'
    };
  }
  if (!hasZeroFloor.value && lowestActiveFloor.value !== null) {
    const gapUpper = Math.max(0, Math.round((lowestActiveFloor.value - 0.01) * 100) / 100);
    return {
      title: 'Missing 0.00% Floor',
      description: `Uncovered 0.00% – ${formatPercentFixed(gapUpper)} gap: measure achievements below ${formatPercentFixed(lowestActiveFloor.value)} will not resolve to any level point.`
    };
  }
  return null;
});

const coverageSegments = computed(() =>
  buildCoverageBarSegments(
    activeNumericRows.value.map((r) => {
      const { point } = resolveAchievementPointMeta(r.rating_scale_point_id);
      return {
        key: String(r.id),
        label: point ? point.name : 'Unassigned Point',
        min_achievement_percent: Number(r.min_achievement_percent)
      };
    })
  )
);

// ─── Inline `%` Tester ───────────────────────────────────────────────────────
const samplePercent = ref<string | number>(88);

const sampleEvaluation = computed(() => {
  const raw = String(samplePercent.value ?? '').trim();
  if (raw === '') return null;
  const num = Number(raw);
  return evaluateSampleAchievementPercent(
    filledRows.value
      .filter((r) => String(r.min_achievement_percent ?? '').trim() !== '')
      .map((r) => ({
        rating_scale_point_id: r.rating_scale_point_id,
        min_achievement_percent: Number(r.min_achievement_percent),
        state: r.state
      })),
    num
  );
});

// ─── Jump-Only Required & Uniqueness Validation ──────────────────────────────
function shouldShowRowSaveErrors(row: AchievementBandDraftRow): boolean {
  if (!props.hasAttemptedSave) return false;
  return !isAchievementBandRowBlank(row);
}

function hasFilledColumnAfterPoint(row: AchievementBandDraftRow): boolean {
  return String(row.min_achievement_percent ?? '').trim() !== '';
}

function getPointError(row: Record<string, any>): string | undefined {
  if (isImmutable.value) return undefined;
  const r = row as AchievementBandDraftRow;
  const val = String(r.rating_scale_point_id ?? '').trim();
  if (!val) {
    if (hasFilledColumnAfterPoint(r) || shouldShowRowSaveErrors(r)) {
      return 'Level point is required';
    }
    return undefined;
  }
  const { scale } = resolveAchievementPointMeta(val);
  if (scale && scale.use_lookup_value_id !== 'achievement_level') {
    return 'Must use an achievement_level scale';
  }
  const dupCount = filledRows.value.filter(
    (item) => String(item.rating_scale_point_id ?? '').trim() === val
  ).length;
  if (dupCount > 1) {
    return 'Level point already assigned in this framework';
  }
  return undefined;
}

function getMinAchievementError(row: Record<string, any>): string | undefined {
  if (isImmutable.value) return undefined;
  const r = row as AchievementBandDraftRow;
  const raw = String(r.min_achievement_percent ?? '').trim();
  if (raw === '') {
    if (shouldShowRowSaveErrors(r)) {
      return 'Min achievement % is required';
    }
    return undefined;
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 99999.99) {
    return 'Enter 0.00 to 99,999.99';
  }
  const rounded = Math.round(num * 100) / 100;
  const dupCount = filledRows.value.filter((item) => {
    const itemRaw = String(item.min_achievement_percent ?? '').trim();
    if (itemRaw === '') return false;
    return Math.round(Number(itemRaw) * 100) / 100 === rounded;
  }).length;
  if (dupCount > 1) {
    return 'Duplicate starting percentage';
  }
  return undefined;
}

const bandColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'rating_scale_point_id',
    label: 'Level Point',
    minWidth: '220px',
    type: 'select',
    placeholder: 'Select Point',
    options: pointOptions.value,
    unique: true,
    disabled: () => isImmutable.value,
    error: getPointError
  },
  {
    key: 'min_achievement_percent',
    label: 'Min Achievement (%)',
    minWidth: '150px',
    type: 'number',
    min: 0,
    max: 99999.99,
    step: 1,
    unit: '%',
    disabled: () => isImmutable.value,
    error: getMinAchievementError
  },
  {
    key: 'computed_range',
    label: 'Range',
    minWidth: '190px',
    type: 'readonly'
  },
  {
    key: 'source_scale_code',
    label: 'Source Scale',
    minWidth: '130px',
    type: 'readonly'
  },
  {
    key: 'state',
    label: 'State',
    minWidth: '120px',
    type: 'select',
    placeholder: 'Select State',
    options: stateSelectOptions,
    disabled: () => isImmutable.value
  }
]);

function validateRows(): { valid: boolean; message?: string } {
  for (const row of filledRows.value) {
    const ptErr = getPointError(row);
    const minErr = getMinAchievementError(row);
    if (ptErr || minErr) {
      return {
        valid: false,
        message: 'Please resolve the highlighted errors in Achievement Bands.'
      };
    }
  }
  return { valid: true };
}

defineExpose({
  validateRows,
  filledRows
});
</script>

<template>
  <section class="subtable-card">
    <div class="subtable-header-row">
      <div class="subtable-heading">
        <h3 class="subtable-title">Achievement Bands</h3>
        <p class="subtable-subtitle">
          Converts measure achievement % into level points (e.g., 85%+ → Level 4). StatusBand handles period colors, and RatingLevel labels the final score.
        </p>
      </div>
      <div class="subtable-stats-group">
        <div class="subtable-stat-box">
          <span class="subtable-stat-label">Bands</span>
          <span class="subtable-stat-value tabular-nums">{{ filledRows.length }}</span>
        </div>
        <div class="subtable-stat-box">
          <span class="subtable-stat-label">Floor</span>
          <span class="subtable-stat-value tabular-nums">{{ floorStatDisplay }}</span>
        </div>
        <slot name="header-action" />
      </div>
    </div>

    <!-- SQL Locking Guardrail Notice -->
    <BaseAlert
      v-if="locked"
      type="subtle"
      status="info"
      :title="`Framework Version Locked${frameworkCode ? ` (${frameworkCode} v${frameworkVersion})` : ''}`"
      description="Period scorecards already exist for this framework version. Achievement bands are read-only — create a new framework version to modify thresholds."
    >
      <template #title-badge>
        <BaseBadge color="indigo" size="sm">
          <Lock :size="12" />
          Locked
        </BaseBadge>
      </template>
    </BaseAlert>

    <!-- Coverage Warning (`< 2` Bands or Missing `0.00%` Floor Gap) -->
    <BaseAlert
      v-if="coverageWarning"
      type="subtle"
      status="warning"
      :title="coverageWarning.title"
      :description="coverageWarning.description"
    />

    <!-- Visual `0%–100%+` Horizontal Coverage Bar + Compact `%` Tester -->
    <div v-if="coverageSegments.length > 0" class="coverage-panel">
      <div class="coverage-bar-header">
        <span class="coverage-bar-title">0% – 100%+ Achievement Coverage</span>
        <span class="coverage-bar-hint tabular-nums">
          {{ hasZeroFloor ? 'Full 0.00% floor covered' : 'Floor gap detected' }}
        </span>
      </div>

      <div class="coverage-track" role="list" aria-label="Achievement band coverage segments">
        <div
          v-for="seg in coverageSegments"
          :key="seg.key"
          role="listitem"
          class="coverage-segment"
          :class="`coverage-segment--${seg.tone}`"
          :style="{ width: `${seg.widthPercent}%` }"
          :title="`${seg.label}: ${seg.rangeText}`"
        >
          <span class="coverage-seg-label">{{ seg.label }}</span>
          <span class="coverage-seg-range tabular-nums">{{ seg.rangeText }}</span>
        </div>
      </div>

      <div class="tester-strip">
        <div class="tester-input-group">
          <span class="tester-label">Test Achievement %</span>
          <div class="tester-input-box">
            <FormInput
              v-model="samplePercent"
              type="number"
              :min="0"
              :max="250"
              :step="1"
              placeholder=""
              aria-label="Test Achievement Percentage"
            />
          </div>
        </div>

        <div v-if="sampleEvaluation" class="tester-result">
          <template v-if="sampleEvaluation.matched">
            <span class="tester-result-caption">Awards</span>
            <BaseBadge color="indigo" size="sm" rounded="pill">
              {{ sampleEvaluation.pointLabel }}
              <template v-if="sampleEvaluation.pointValue !== null">
                · {{ sampleEvaluation.pointValue }} {{ sampleEvaluation.pointValue === 1 ? 'pt' : 'pts' }}
              </template>
            </BaseBadge>
            <span class="tester-result-meta tabular-nums">
              <template v-if="sampleEvaluation.scaleCode">{{ sampleEvaluation.scaleCode }} · </template>
              <template v-if="sampleEvaluation.threshold !== null">
                threshold &ge; {{ formatPercentFixed(sampleEvaluation.threshold) }}
              </template>
            </span>
          </template>
          <template v-else>
            <BaseBadge color="warning" size="sm" rounded="pill">
              {{ sampleEvaluation.pointLabel }}
            </BaseBadge>
          </template>
        </div>
      </div>
    </div>

    <DynamicSubTable
      v-model="rowsModel"
      :columns="bandColumns"
      entityName="Achievement Band"
      entityNamePlural="Achievement Bands"
      :defaultInitialRow="!isImmutable"
      :canAddRow="!isImmutable"
      :canDelete="!isImmutable"
      :canDuplicate="!isImmutable"
      :canExpand="!isImmutable"
      :newRowFactory="() => createDefaultAchievementBandRow()"
    >
      <template #expand-modal="{ row, getRowOptions }">
        <div class="modal-form-stack">
          <div class="modal-grid-2">
            <FormSelect
              v-model="row.rating_scale_point_id"
              label="Level Point"
              placeholder="Select Point"
              :options="getRowOptions('rating_scale_point_id')"
              required
              :disabled="isImmutable"
              :error="getPointError(row)"
              :teleport="true"
            />
            <FormInput
              v-model="row.min_achievement_percent"
              type="number"
              :min="0"
              :max="99999.99"
              :step="1"
              label="Min Achievement (%)"
              placeholder=""
              required
              :disabled="isImmutable"
              :error="getMinAchievementError(row)"
            />
            <FormInput
              :model-value="row.computed_range"
              label="Range"
              placeholder=""
              disabled
            />
            <FormInput
              :model-value="row.source_scale_code"
              label="Source Scale"
              placeholder=""
              disabled
            />
            <FormSelect
              v-model="row.state"
              label="State"
              placeholder="Select State"
              :options="stateSelectOptions"
              :disabled="isImmutable"
              :teleport="true"
            />
          </div>
        </div>
      </template>
    </DynamicSubTable>
  </section>
</template>

<style scoped>
.subtable-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl);
  padding: 24px;
  font-family: var(--qmt-font-family-sans);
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
  max-width: 720px;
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

.subtable-stats-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.subtable-stat-box {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-lg);
  padding: 6px 12px;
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

.coverage-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  background-color: var(--alias-color-background-primary);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-xl);
  padding: 14px 16px;
}

.coverage-bar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.coverage-bar-title {
  font-size: var(--qmt-font-size-xs);
  font-weight: 600;
  line-height: 16px;
  color: var(--alias-color-text-secondary);
}

.coverage-bar-hint {
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
  line-height: 16px;
  color: var(--alias-color-text-tertiary);
}

.coverage-track {
  display: flex;
  width: 100%;
  min-height: 46px;
  border-radius: var(--alias-radius-lg);
  border: 1px solid var(--alias-color-border-subtle);
  overflow: hidden;
}

.coverage-segment {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  padding: 6px 10px;
  min-width: 0;
  border-right: 1px solid var(--alias-color-border-subtle);
}

.coverage-segment:last-child {
  border-right: none;
}

.coverage-segment--gap {
  background-color: var(--qmt-badge-error-bg);
  color: var(--qmt-badge-error-fg);
}

.coverage-segment--low {
  background-color: var(--qmt-badge-warning-bg);
  color: var(--qmt-badge-warning-fg);
}

.coverage-segment--mid {
  background-color: var(--qmt-badge-blue-bg);
  color: var(--qmt-badge-blue-fg);
}

.coverage-segment--high {
  background-color: var(--qmt-badge-brand-bg);
  color: var(--qmt-badge-brand-fg);
}

.coverage-segment--top {
  background-color: var(--qmt-badge-success-bg);
  color: var(--qmt-badge-success-fg);
}

.coverage-seg-label {
  font-size: var(--qmt-font-size-xs);
  font-weight: 600;
  line-height: 16px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.coverage-seg-range {
  font-size: var(--qmt-font-size-xs);
  font-weight: 400;
  line-height: 16px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tester-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding-top: 10px;
  border-top: 1px solid var(--alias-color-border-subtle);
}

.tester-input-group {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.tester-label {
  font-size: var(--qmt-font-size-xs);
  font-weight: 600;
  line-height: 16px;
  color: var(--alias-color-text-secondary);
  white-space: nowrap;
}

.tester-input-box {
  width: 120px;
}

.tester-result {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.tester-result-caption {
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
  color: var(--alias-color-text-tertiary);
}

.tester-result-meta {
  font-size: var(--qmt-font-size-xs);
  font-weight: 400;
  color: var(--alias-color-text-tertiary);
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

@media (max-width: 640px) {
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>

