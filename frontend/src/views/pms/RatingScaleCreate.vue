<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Scale, Layers } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  ratingScalesStore,
  ratingScalePointsStore,
  pmsEntitiesCatalog,
  ratingScaleUseOptions,
  lookupValueStatusOptions,
  getScalePoints,
  nextRatingScaleId,
  nextRatingScalePointId,
  type RatingScaleUse,
  type LookupValueStatus
} from './ratingScaleData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null && Number.isFinite(editId.value));
const existingScale = computed(() =>
  isEditMode.value
    ? ratingScalesStore.value.find((s) => s.id === editId.value) ?? null
    : null
);

const isSaved = ref(false);
const isHydrating = ref(false);

type FormTabId = 'details' | 'points';
const activeTab = ref<FormTabId>('details');

const form = reactive({
  code: '',
  name: '',
  use_lookup_value_id: '' as RatingScaleUse | '',
  entity_id: '',
  status_lookup_value_id: 'PENDING' as LookupValueStatus | ''
});

const fieldErrors = reactive<Record<string, string>>({});

function clearFieldError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

interface PointDraftRow {
  id: number;
  name: string;
  value: string | number;
  score_percent: string | number;
  order: string | number;
  description: string;
  state: 'active' | 'inactive';
}

function createDefaultPointRow(order?: number): PointDraftRow {
  const nextOrder =
    typeof order === 'number'
      ? order
      : pointRows.value.length > 0
        ? pointRows.value.length + 1
        : 1;
  return {
    id: Date.now() + Math.random(),
    name: '',
    value: '',
    score_percent: '',
    order: nextOrder,
    description: '',
    state: 'active'
  };
}

const pointRows = ref<PointDraftRow[]>([]);
pointRows.value = [createDefaultPointRow(1)];

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    pointRows: pointRows.value
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    pointRows.value = snap.pointRows;
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

function hydrateForEdit() {
  if (!isEditMode.value || !existingScale.value) {
    isSaved.value = false;
    return;
  }
  isHydrating.value = true;
  const scale = existingScale.value;
  form.code = scale.code;
  form.name = scale.name;
  form.use_lookup_value_id = scale.use_lookup_value_id;
  form.entity_id = scale.entity_id !== null ? String(scale.entity_id) : '';
  form.status_lookup_value_id = scale.status_lookup_value_id;

  const pts = getScalePoints(scale.id);
  pointRows.value =
    pts.length > 0
      ? pts.map((p) => ({
          id: p.id,
          name: p.name,
          value: p.value,
          score_percent: p.score_percent,
          order: p.order,
          description: p.description ?? '',
          state: p.state
        }))
      : [createDefaultPointRow(1)];

  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  isSaved.value = true;
  captureBaseline();
  setTimeout(() => {
    isHydrating.value = false;
  }, 0);
}

watch(existingScale, hydrateForEdit, { immediate: true });

watch(
  [form, pointRows],
  () => {
    if (isHydrating.value) return;
    isSaved.value = false;
  },
  { deep: true }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Rating Scales', to: '/pms/rating-scales' },
  { label: isEditMode.value ? `Edit ${existingScale.value?.code ?? 'Scale'}` : 'Create Scale' }
]);

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

function isRowBlank(row: PointDraftRow): boolean {
  return (
    !String(row.name ?? '').trim() &&
    String(row.value ?? '').trim() === '' &&
    String(row.score_percent ?? '').trim() === '' &&
    !String(row.description ?? '').trim()
  );
}

const filledPoints = computed(() => pointRows.value.filter((r) => !isRowBlank(r)));

const formTabs = computed<TabItem<FormTabId>[]>(() => [
  { id: 'details', label: 'Details', icon: Scale },
  { id: 'points', label: 'Scale Points', icon: Layers, count: filledPoints.value.length }
]);

const topPointValue = computed<string>(() => {
  const nums = filledPoints.value
    .map((r) => Number(r.value))
    .filter((n) => Number.isFinite(n));
  if (nums.length === 0) return '—';
  const max = Math.max(...nums);
  return Number.isInteger(max) ? String(max) : max.toFixed(2);
});

const maxScorePercentWarning = computed(() => {
  const scores = filledPoints.value
    .map((r) => Number(r.score_percent))
    .filter((n) => Number.isFinite(n));
  if (scores.length === 0) return '';
  const maxScore = Math.max(...scores);
  if (maxScore !== 100) {
    return `Highest score percentage is ${maxScore}%. Scales typically map their top point to 100%.`;
  }
  return '';
});

function getPointNameError(row: Record<string, any>): string | undefined {
  if (isRowBlank(row as PointDraftRow)) return undefined;
  if (!String(row.name ?? '').trim()) return 'Name is required';
  return undefined;
}

function getPointValueError(row: Record<string, any>): string | undefined {
  if (isRowBlank(row as PointDraftRow)) return undefined;
  const raw = String(row.value ?? '').trim();
  if (raw === '') return 'Value is required';
  const num = Number(raw);
  if (!Number.isFinite(num)) return 'Enter a valid number';
  const dupCount = filledPoints.value.filter(
    (r) => String(r.value ?? '').trim() !== '' && Number(r.value) === num
  ).length;
  if (dupCount > 1) return 'Duplicate value in scale';
  return undefined;
}

function getPointScoreError(row: Record<string, any>): string | undefined {
  if (isRowBlank(row as PointDraftRow)) return undefined;
  const raw = String(row.score_percent ?? '').trim();
  if (raw === '') return 'Score (%) is required';
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 100) return 'Must be between 0 and 100';
  return undefined;
}

function getPointOrderError(row: Record<string, any>): string | undefined {
  if (isRowBlank(row as PointDraftRow)) return undefined;
  const raw = String(row.order ?? '').trim();
  if (raw === '') return 'Order is required';
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 1) return 'Use integer >= 1';
  return undefined;
}

const pointColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'name',
    label: 'Name',
    minWidth: '180px',
    type: 'text',
    placeholder: '',
    error: getPointNameError
  },
  {
    key: 'value',
    label: 'Value',
    minWidth: '120px',
    type: 'number',
    step: 0.5,
    error: getPointValueError
  },
  {
    key: 'score_percent',
    label: 'Score (%)',
    minWidth: '130px',
    type: 'number',
    min: 0,
    max: 100,
    step: 1,
    unit: '%',
    error: getPointScoreError
  },
  {
    key: 'order',
    label: 'Order',
    minWidth: '100px',
    type: 'number',
    min: 1,
    step: 1,
    error: getPointOrderError
  },
  {
    key: 'description',
    label: 'Description',
    minWidth: '240px',
    type: 'text',
    placeholder: ''
  }
]);

function clearForm() {
  form.code = '';
  form.name = '';
  form.use_lookup_value_id = '';
  form.entity_id = '';
  form.status_lookup_value_id = 'PENDING';
  pointRows.value = [createDefaultPointRow(1)];
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  activeTab.value = 'details';
  isSaved.value = false;
}

function validate(): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);

  const normalizedCode = form.code.trim().toUpperCase();
  if (!normalizedCode) {
    fieldErrors.code = 'Code is required.';
  } else {
    const duplicate = ratingScalesStore.value.some(
      (s) => s.code.toUpperCase() === normalizedCode && s.id !== existingScale.value?.id
    );
    if (duplicate) fieldErrors.code = 'Code already exists.';
  }

  if (!form.name.trim()) fieldErrors.name = 'Name is required.';
  if (!form.use_lookup_value_id) fieldErrors.use_lookup_value_id = 'Use is required.';
  if (!form.status_lookup_value_id) fieldErrors.status_lookup_value_id = 'Status is required.';

  if (Object.keys(fieldErrors).length > 0) {
    activeTab.value = 'details';
    toast.error('Please fix the required fields in Details.');
    return false;
  }

  if (filledPoints.value.length === 0) {
    activeTab.value = 'points';
    toast.error('Add at least one scale point.');
    return false;
  }

  for (const row of filledPoints.value) {
    if (
      getPointNameError(row) ||
      getPointValueError(row) ||
      getPointScoreError(row) ||
      getPointOrderError(row)
    ) {
      activeTab.value = 'points';
      toast.error('Please fix the highlighted errors in Scale Points.');
      return false;
    }
  }

  return true;
}

function handleSave() {
  if (!validate()) return;

  const code = form.code.trim().toUpperCase();
  const entityId = form.entity_id ? Number(form.entity_id) : null;
  let savedScaleId: number;

  if (isEditMode.value && existingScale.value) {
    existingScale.value.code = code;
    existingScale.value.name = form.name.trim();
    existingScale.value.use_lookup_value_id = form.use_lookup_value_id as RatingScaleUse;
    existingScale.value.entity_id = entityId;
    existingScale.value.status_lookup_value_id = form.status_lookup_value_id as LookupValueStatus;
    savedScaleId = existingScale.value.id;
  } else {
    savedScaleId = nextRatingScaleId();
    ratingScalesStore.value.unshift({
      id: savedScaleId,
      code,
      name: form.name.trim(),
      use_lookup_value_id: form.use_lookup_value_id as RatingScaleUse,
      entity_id: entityId,
      status_lookup_value_id: form.status_lookup_value_id as LookupValueStatus,
      state: 'active'
    });
  }

  // Replace RatingScalePoint rows for this scale
  ratingScalePointsStore.value = ratingScalePointsStore.value.filter(
    (p) => p.rating_scale_id !== savedScaleId
  );
  let nextPtId = nextRatingScalePointId();
  for (const row of filledPoints.value) {
    ratingScalePointsStore.value.push({
      id: nextPtId,
      rating_scale_id: savedScaleId,
      name: String(row.name).trim(),
      value: Number(row.value),
      score_percent: Number(row.score_percent),
      description: String(row.description ?? '').trim() || null,
      order: Number(row.order),
      state: row.state || 'active'
    });
    nextPtId += 1;
  }

  isSaved.value = true;
  toast.success(isEditMode.value ? 'Rating scale updated.' : 'Rating scale created.');
  router.push('/pms/rating-scales');
}
</script>

<template>
  <div class="create-page">
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="false" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <FormClearUndoButton
          :is-undo="canUndo"
          size="sm"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="sm" @click="handleSave">
          Save
        </AppButton>
      </div>
    </div>

    <BaseTabs v-model="activeTab" :tabs="formTabs" type="rounded" />

    <div v-if="activeTab === 'details'" class="tab-stack">
      <section class="form-card">
        <div class="form-grid-3">
          <FormInput
            v-model="form.code"
            label="Code"
            placeholder=""
            required
            :error="fieldErrors.code"
            @update:model-value="clearFieldError('code')"
          />

          <FormInput
            v-model="form.name"
            label="Name"
            placeholder=""
            required
            :error="fieldErrors.name"
            @update:model-value="clearFieldError('name')"
          />

          <FormSelect
            v-model="form.use_lookup_value_id"
            label="Use"
            placeholder="Select Use"
            :options="ratingScaleUseOptions"
            required
            :error="fieldErrors.use_lookup_value_id"
            :teleport="true"
            @update:model-value="clearFieldError('use_lookup_value_id')"
          />

          <FormSelect
            v-model="form.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.status_lookup_value_id"
            label="Status"
            placeholder="Select Status"
            :options="lookupValueStatusOptions"
            required
            :error="fieldErrors.status_lookup_value_id"
            :teleport="true"
            @update:model-value="clearFieldError('status_lookup_value_id')"
          />
        </div>
      </section>
    </div>

    <section v-else class="subtable-card">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Scale Points</h3>
          <p class="subtable-subtitle">
            Define each discrete rating point, numeric value, normalized percentage, and anchor description.
          </p>
        </div>
        <div class="subtable-stats-group">
          <div class="subtable-stat-box">
            <span class="subtable-stat-label">Points</span>
            <span class="subtable-stat-value tabular-nums">{{ filledPoints.length }}</span>
          </div>
          <div class="subtable-stat-box">
            <span class="subtable-stat-label">Top Value</span>
            <span class="subtable-stat-value tabular-nums">{{ topPointValue }}</span>
          </div>
        </div>
      </div>

      <BaseAlert
        v-if="maxScorePercentWarning"
        type="subtle"
        status="warning"
        title="Score Normalization"
        :description="maxScorePercentWarning"
      />

      <DynamicSubTable
        v-model="pointRows"
        :columns="pointColumns"
        entityName="Point"
        entityNamePlural="Points"
        :defaultInitialRow="true"
        :newRowFactory="() => createDefaultPointRow()"
      >
        <template #expand-modal="{ row }">
          <div class="modal-form-stack">
            <div class="modal-grid-2">
              <FormInput
                v-model="row.name"
                label="Name"
                placeholder=""
                required
                :error="getPointNameError(row)"
              />
              <FormInput
                v-model="row.order"
                type="number"
                label="Order"
                placeholder=""
                required
                :error="getPointOrderError(row)"
              />
              <FormInput
                v-model="row.value"
                type="number"
                label="Value"
                placeholder=""
                required
                :error="getPointValueError(row)"
              />
              <FormInput
                v-model="row.score_percent"
                type="number"
                label="Score (%)"
                placeholder=""
                required
                :error="getPointScoreError(row)"
              />
            </div>
            <FormTextarea
              v-model="row.description"
              label="Description"
              placeholder=""
              :rows="3"
            />
          </div>
        </template>
      </DynamicSubTable>
    </section>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.create-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.tab-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 960px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}

.subtable-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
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

.subtable-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.subtable-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stats-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.subtable-stat-box {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 6px 12px;
}

.subtable-stat-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 640px) {
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
