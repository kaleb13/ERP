<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Award, Layers } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormColorPicker from '../../components/common/forms/FormColorPicker.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  ratingLevelSetsStore,
  ratingLevelsStore,
  pmsEntitiesCatalog,
  pmsFrameworksCatalog,
  lookupValueStatusOptions,
  getSetLevels,
  nextRatingLevelSetId,
  nextRatingLevelId,
  type LookupValueStatus
} from './ratingLevelSetData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null && Number.isFinite(editId.value));
const existingSet = computed(() =>
  isEditMode.value
    ? ratingLevelSetsStore.value.find((s) => s.id === editId.value) ?? null
    : null
);

const isSaved = ref(false);
const isHydrating = ref(false);

type FormTabId = 'details' | 'levels';
const activeTab = ref<FormTabId>('details');

const form = reactive({
  performance_framework_id: '',
  code: '',
  name: '',
  entity_id: '',
  status_lookup_value_id: 'PENDING' as LookupValueStatus | '',
  is_default: false,
  description: ''
});

const fieldErrors = reactive<Record<string, string>>({});

function clearFieldError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

interface LevelDraftRow {
  id: number;
  code: string;
  name: string;
  min_score: string | number;
  guide_percent: string | number;
  is_reward_eligible: boolean;
  is_underperformance: boolean;
  description: string;
  colour: string;
  order: string | number;
  state: 'active' | 'inactive';
}

function createDefaultLevelRow(order?: number): LevelDraftRow {
  const nextOrder =
    typeof order === 'number'
      ? order
      : levelRows.value.length > 0
        ? levelRows.value.length + 1
        : 1;
  return {
    id: Date.now() + Math.random(),
    code: '',
    name: '',
    min_score: '',
    guide_percent: '',
    is_reward_eligible: false,
    is_underperformance: false,
    description: '',
    colour: '#0B529C',
    order: nextOrder,
    state: 'active'
  };
}

const levelRows = ref<LevelDraftRow[]>([]);
levelRows.value = [createDefaultLevelRow(1)];

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    levelRows: levelRows.value
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    levelRows.value = snap.levelRows;
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

function stripRichHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function hydrateForEdit() {
  if (!isEditMode.value || !existingSet.value) {
    isSaved.value = false;
    return;
  }
  isHydrating.value = true;
  const setRec = existingSet.value;
  form.performance_framework_id = String(setRec.performance_framework_id);
  form.code = setRec.code;
  form.name = setRec.name;
  form.entity_id = setRec.entity_id !== null ? String(setRec.entity_id) : '';
  form.status_lookup_value_id = setRec.status_lookup_value_id;
  form.is_default = setRec.is_default;
  form.description = setRec.description ?? '';

  const lvls = getSetLevels(setRec.id);
  levelRows.value =
    lvls.length > 0
      ? lvls.map((l) => ({
          id: l.id,
          code: l.code,
          name: l.name,
          min_score: l.min_score,
          guide_percent: l.guide_percent !== null ? l.guide_percent : '',
          is_reward_eligible: l.is_reward_eligible,
          is_underperformance: l.is_underperformance,
          description: l.description ?? '',
          colour: l.colour ?? '#0B529C',
          order: l.order,
          state: l.state
        }))
      : [createDefaultLevelRow(1)];

  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  isSaved.value = true;
  captureBaseline();
  setTimeout(() => {
    isHydrating.value = false;
  }, 0);
}

watch(existingSet, hydrateForEdit, { immediate: true });

watch(
  [form, levelRows],
  () => {
    if (isHydrating.value) return;
    isSaved.value = false;
  },
  { deep: true }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Rating Level Sets', to: '/pms/rating-level-sets' },
  { label: isEditMode.value ? `Edit ${existingSet.value?.code ?? 'Set'}` : 'Create Set' }
]);

const frameworkOptions = computed(() =>
  pmsFrameworksCatalog.value.map((f) => ({ value: String(f.id), label: f.name }))
);

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

function isRowBlank(row: LevelDraftRow): boolean {
  return (
    !String(row.code ?? '').trim() &&
    !String(row.name ?? '').trim() &&
    String(row.min_score ?? '').trim() === '' &&
    String(row.guide_percent ?? '').trim() === '' &&
    !String(row.description ?? '').trim()
  );
}

const filledLevels = computed(() => levelRows.value.filter((r) => !isRowBlank(r)));

const formTabs = computed<TabItem<FormTabId>[]>(() => [
  { id: 'details', label: 'Details', icon: Award },
  { id: 'levels', label: 'Rating Levels', icon: Layers, count: filledLevels.value.length }
]);

const guideStats = computed(() => {
  const filled = filledLevels.value;
  const withGuide = filled.filter((r) => String(r.guide_percent ?? '').trim() !== '');
  if (withGuide.length === 0) return { mode: 'none' as const, total: 0 };
  const total = withGuide.reduce((sum, r) => sum + (Number(r.guide_percent) || 0), 0);
  const rounded = Math.round(total * 100) / 100;
  if (withGuide.length < filled.length) {
    return { mode: 'partial' as const, total: rounded };
  }
  return { mode: rounded === 100 ? ('valid' as const) : ('mismatch' as const), total: rounded };
});

const guideTotalDisplay = computed(() => {
  if (guideStats.value.mode === 'none') return 'None';
  return `${Number.isInteger(guideStats.value.total) ? guideStats.value.total : guideStats.value.total.toFixed(2)}%`;
});

const hasZeroFloor = computed(() =>
  filledLevels.value.some(
    (r) => String(r.min_score ?? '').trim() !== '' && Number(r.min_score) === 0
  )
);

const bandsAlert = computed<{ status: 'warning' | 'error'; title: string; description: string } | null>(() => {
  if (filledLevels.value.length === 0) return null;
  if (filledLevels.value.length < 2) {
    return {
      status: 'warning',
      title: 'Minimum Bands Required',
      description: 'A rating level set needs 2 or more bands before its framework version leaves draft.'
    };
  }
  if (!hasZeroFloor.value) {
    return {
      status: 'warning',
      title: 'Missing 0.00 Floor',
      description: 'Include at least one band with Min Score = 0.00 so every score resolves to a label.'
    };
  }
  if (guideStats.value.mode === 'partial') {
    return {
      status: 'warning',
      title: 'Incomplete Guide Shares',
      description: 'Guide (%) must be blank on every band or filled on all bands and sum to 100.00%.'
    };
  }
  if (guideStats.value.mode === 'mismatch') {
    return {
      status: 'warning',
      title: 'Guide Shares Must Total 100%',
      description: `Current guide share total is ${guideTotalDisplay.value}. Adjust shares to equal 100.00% or leave all blank.`
    };
  }
  return null;
});

function getLevelCodeError(row: Record<string, any>): string | undefined {
  if (isRowBlank(row as LevelDraftRow)) return undefined;
  const code = String(row.code ?? '').trim().toUpperCase();
  if (!code) return 'Code is required';
  const dup = filledLevels.value.filter(
    (r) => String(r.code ?? '').trim().toUpperCase() === code
  ).length;
  if (dup > 1) return 'Duplicate code in set';
  return undefined;
}

function getLevelNameError(row: Record<string, any>): string | undefined {
  if (isRowBlank(row as LevelDraftRow)) return undefined;
  if (!String(row.name ?? '').trim()) return 'Name is required';
  return undefined;
}

function getLevelMinScoreError(row: Record<string, any>): string | undefined {
  if (isRowBlank(row as LevelDraftRow)) return undefined;
  const raw = String(row.min_score ?? '').trim();
  if (raw === '') return 'Min score is required';
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return 'Enter >= 0';
  const dup = filledLevels.value.filter(
    (r) => String(r.min_score ?? '').trim() !== '' && Number(r.min_score) === num
  ).length;
  if (dup > 1) return 'Duplicate min score';
  return undefined;
}

function getLevelGuideError(row: Record<string, any>): string | undefined {
  if (isRowBlank(row as LevelDraftRow)) return undefined;
  const raw = String(row.guide_percent ?? '').trim();
  if (raw === '') return undefined;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 100) return 'Must be 0–100';
  return undefined;
}

function getLevelOrderError(row: Record<string, any>): string | undefined {
  if (isRowBlank(row as LevelDraftRow)) return undefined;
  const raw = String(row.order ?? '').trim();
  if (raw === '') return 'Order is required';
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 1) return 'Use integer >= 1';
  return undefined;
}

const levelColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'code',
    label: 'Code',
    minWidth: '140px',
    type: 'text',
    placeholder: '',
    error: getLevelCodeError
  },
  {
    key: 'name',
    label: 'Name',
    minWidth: '160px',
    type: 'text',
    placeholder: '',
    error: getLevelNameError
  },
  {
    key: 'min_score',
    label: 'Min Score',
    minWidth: '120px',
    type: 'number',
    min: 0,
    step: 1,
    error: getLevelMinScoreError
  },
  {
    key: 'guide_percent',
    label: 'Guide (%)',
    minWidth: '120px',
    type: 'number',
    min: 0,
    max: 100,
    step: 1,
    unit: '%',
    error: getLevelGuideError
  },
  {
    key: 'is_reward_eligible',
    label: 'Reward',
    minWidth: '110px',
    type: 'checkbox',
    modalLabel: 'Reward Eligible',
    modalDescription: 'Evaluations in this band qualify for rewards and recognition.'
  },
  {
    key: 'is_underperformance',
    label: 'Underperf.',
    minWidth: '110px',
    type: 'checkbox',
    modalLabel: 'Underperformance Band',
    modalDescription: 'Starts capacity-building and consequence counters for this band.'
  }
]);

function clearForm() {
  form.performance_framework_id = '';
  form.code = '';
  form.name = '';
  form.entity_id = '';
  form.status_lookup_value_id = 'PENDING';
  form.is_default = false;
  form.description = '';
  levelRows.value = [createDefaultLevelRow(1)];
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  activeTab.value = 'details';
  isSaved.value = false;
}

function validate(): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);

  if (!form.performance_framework_id) {
    fieldErrors.performance_framework_id = 'Framework is required.';
  }

  const normalizedCode = form.code.trim().toUpperCase();
  if (!normalizedCode) {
    fieldErrors.code = 'Code is required.';
  } else if (form.performance_framework_id) {
    const fwId = Number(form.performance_framework_id);
    const duplicate = ratingLevelSetsStore.value.some(
      (s) =>
        s.performance_framework_id === fwId &&
        s.code.toUpperCase() === normalizedCode &&
        s.id !== existingSet.value?.id
    );
    if (duplicate) fieldErrors.code = 'Code already exists in this framework.';
  }

  if (!form.name.trim()) fieldErrors.name = 'Name is required.';
  if (!form.status_lookup_value_id) fieldErrors.status_lookup_value_id = 'Status is required.';

  if (Object.keys(fieldErrors).length > 0) {
    activeTab.value = 'details';
    toast.error('Please fix the required fields in Details.');
    return false;
  }

  if (filledLevels.value.length === 0) {
    activeTab.value = 'levels';
    toast.error('Add at least one rating level band.');
    return false;
  }

  for (const row of filledLevels.value) {
    if (
      getLevelCodeError(row) ||
      getLevelNameError(row) ||
      getLevelMinScoreError(row) ||
      getLevelGuideError(row) ||
      getLevelOrderError(row)
    ) {
      activeTab.value = 'levels';
      toast.error('Please fix the highlighted errors in Rating Levels.');
      return false;
    }
  }

  return true;
}

function handleSave() {
  if (!validate()) return;

  const fwId = Number(form.performance_framework_id);
  const code = form.code.trim().toUpperCase();
  const entityId = form.entity_id ? Number(form.entity_id) : null;
  const descriptionValue = stripRichHtml(form.description) ? form.description : null;
  let savedSetId: number;

  // Enforce single default per framework version
  if (form.is_default) {
    for (const other of ratingLevelSetsStore.value) {
      if (other.performance_framework_id === fwId && other.id !== existingSet.value?.id) {
        other.is_default = false;
      }
    }
  }

  if (isEditMode.value && existingSet.value) {
    existingSet.value.performance_framework_id = fwId;
    existingSet.value.code = code;
    existingSet.value.name = form.name.trim();
    existingSet.value.entity_id = entityId;
    existingSet.value.status_lookup_value_id = form.status_lookup_value_id as LookupValueStatus;
    existingSet.value.is_default = form.is_default;
    existingSet.value.description = descriptionValue;
    savedSetId = existingSet.value.id;
  } else {
    savedSetId = nextRatingLevelSetId();
    ratingLevelSetsStore.value.unshift({
      id: savedSetId,
      performance_framework_id: fwId,
      code,
      name: form.name.trim(),
      description: descriptionValue,
      is_default: form.is_default,
      entity_id: entityId,
      status_lookup_value_id: form.status_lookup_value_id as LookupValueStatus,
      state: 'active'
    });
  }

  // Replace RatingLevel rows
  ratingLevelsStore.value = ratingLevelsStore.value.filter(
    (l) => l.rating_level_set_id !== savedSetId
  );
  let nextLvlId = nextRatingLevelId();
  for (const row of filledLevels.value) {
    ratingLevelsStore.value.push({
      id: nextLvlId,
      rating_level_set_id: savedSetId,
      code: String(row.code).trim().toUpperCase(),
      name: String(row.name).trim(),
      min_score: Number(row.min_score),
      guide_percent: String(row.guide_percent ?? '').trim() === '' ? null : Number(row.guide_percent),
      is_reward_eligible: Boolean(row.is_reward_eligible),
      is_underperformance: Boolean(row.is_underperformance),
      description: String(row.description ?? '').trim() || null,
      colour: String(row.colour ?? '').trim() || null,
      order: Number(row.order) || 1,
      state: row.state || 'active'
    });
    nextLvlId += 1;
  }

  isSaved.value = true;
  toast.success(isEditMode.value ? 'Rating level set updated.' : 'Rating level set created.');
  router.push('/pms/rating-level-sets');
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
          <FormSelect
            v-model="form.performance_framework_id"
            label="Framework"
            placeholder="Select Framework"
            :options="frameworkOptions"
            required
            :error="fieldErrors.performance_framework_id"
            :teleport="true"
            @update:model-value="clearFieldError('performance_framework_id')"
          />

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

        <div class="form-toggle-row">
          <FormCheckbox
            v-model="form.is_default"
            size="md"
            label="Default Set"
            description="Used when an evaluation scheme names no specific set for this framework."
          />
        </div>
      </section>

      <BaseCollapsible title="Description" :default-open="false" radius="lg">
        <FormRichText
          v-model="form.description"
          placeholder=""
          :max-length="5000"
        />
      </BaseCollapsible>
    </div>

    <section v-else class="subtable-card">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Rating Levels</h3>
          <p class="subtable-subtitle">
            Define ordered result bands, minimum score cutoffs, optional guide percentages, and reward/consequence flags.
          </p>
        </div>
        <div class="subtable-stats-group">
          <div class="subtable-stat-box">
            <span class="subtable-stat-label">Bands</span>
            <span class="subtable-stat-value tabular-nums">{{ filledLevels.length }}</span>
          </div>
          <div class="subtable-stat-box">
            <span class="subtable-stat-label">Guide Total</span>
            <span class="subtable-stat-value tabular-nums">{{ guideTotalDisplay }}</span>
          </div>
        </div>
      </div>

      <BaseAlert
        v-if="bandsAlert"
        type="subtle"
        :status="bandsAlert.status"
        :title="bandsAlert.title"
        :description="bandsAlert.description"
      />

      <DynamicSubTable
        v-model="levelRows"
        :columns="levelColumns"
        entityName="Band"
        entityNamePlural="Bands"
        :defaultInitialRow="true"
        :newRowFactory="() => createDefaultLevelRow()"
      >
        <template #expand-modal="{ row }">
          <div class="modal-form-stack">
            <div class="modal-grid-2">
              <FormInput
                v-model="row.code"
                label="Code"
                placeholder=""
                required
                :error="getLevelCodeError(row)"
              />
              <FormInput
                v-model="row.name"
                label="Name"
                placeholder=""
                required
                :error="getLevelNameError(row)"
              />
              <FormInput
                v-model="row.min_score"
                type="number"
                label="Min Score"
                placeholder=""
                required
                :error="getLevelMinScoreError(row)"
              />
              <FormInput
                v-model="row.guide_percent"
                type="number"
                label="Guide (%)"
                placeholder=""
                :error="getLevelGuideError(row)"
              />
              <FormInput
                v-model="row.order"
                type="number"
                label="Order"
                placeholder=""
                required
                :error="getLevelOrderError(row)"
              />
              <FormColorPicker
                v-model="row.colour"
                label="Colour"
              />
            </div>
            <div class="modal-toggle-row">
              <FormCheckbox
                v-model="row.is_reward_eligible"
                size="sm"
                label="Reward Eligible"
                description="Qualifies evaluations in this band for rewards."
              />
              <FormCheckbox
                v-model="row.is_underperformance"
                size="sm"
                label="Underperformance"
                description="Starts capacity-building and consequence counters."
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
  align-items: start;
}

.form-toggle-row {
  margin-top: 20px;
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

.modal-toggle-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 640px) {
  .modal-grid-2,
  .modal-toggle-row {
    grid-template-columns: 1fr;
  }
}
</style>
