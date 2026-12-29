<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Layers, Lock, RefreshCw, Scale } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseButton from '../../components/common/ui/BaseButton.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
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
  computeNormalizedScorePercent,
  getScalePoints,
  nextRatingScaleId,
  type RatingScaleUse
} from './ratingScaleData';
import {
  getRatingScaleLockInfo,
  getRatingScaleReferenceInfo,
  getScalePointReferenceSummary,
  validateRatingScaleUseChange
} from './pmsReferenceGuards';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import { syncChildRows, findRemovedChildRows } from './pmsLineSync';
import { recordPmsActivityChange } from './pmsActivityLogData';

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

const scaleLockInfo = computed(() =>
  existingScale.value ? getRatingScaleLockInfo(existingScale.value.id) : { locked: false, reason: '' }
);
const isLockedScale = computed(() => scaleLockInfo.value.locked);

const scaleReferenceInfo = computed(() =>
  existingScale.value
    ? getRatingScaleReferenceInfo(existingScale.value.id)
    : { referenced: false, summary: '', usedByAchievementBands: false, usedByCriteriaSets: false }
);

const isSaved = ref(false);
const isHydrating = ref(false);
const hasAttemptedSave = ref(false);

type FormTabId = 'details' | 'points';
const activeTab = ref<FormTabId>('details');

const form = reactive({
  name: '',
  entity_id: '',
  use_lookup_value_id: '' as RatingScaleUse | ''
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
  description: string;
  state: 'active' | 'inactive';
}

function createDefaultPointRow(): PointDraftRow {
  return {
    id: Date.now() + Math.random(),
    name: '',
    value: '',
    score_percent: '',
    description: '',
    state: 'active'
  };
}

const pointRows = ref<PointDraftRow[]>([]);
pointRows.value = [];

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
    hasAttemptedSave.value = false;
    clearProblems();
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

function hydrateForEdit() {
  if (!isEditMode.value || !existingScale.value) {
    isSaved.value = false;
    return;
  }
  isHydrating.value = true;
  hasAttemptedSave.value = false;
  const scale = existingScale.value;
  form.name = scale.name;
  form.entity_id = scale.entity_id !== null ? String(scale.entity_id) : '';
  form.use_lookup_value_id = scale.use_lookup_value_id;

  const pts = getScalePoints(scale.id);
  pointRows.value =
    pts.length > 0
      ? pts.map((p) => ({
          id: p.id,
          name: p.name,
          value: p.value,
          score_percent: p.score_percent,
          description: p.description ?? '',
          state: p.state
        }))
      : [];

  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  isSaved.value = true;
  captureBaseline();
  setTimeout(() => {
    isHydrating.value = false;
  }, 0);
}

watch(existingScale, hydrateForEdit, { immediate: true });

onMounted(() => {
  if (isEditMode.value) return;
  if (route.query.entity_id !== undefined && route.query.entity_id !== '') {
    form.entity_id = String(route.query.entity_id);
  }
  if (route.query.name) {
    form.name = String(route.query.name);
  }
  if (route.query.use_lookup_value_id) {
    form.use_lookup_value_id = String(route.query.use_lookup_value_id) as RatingScaleUse;
  }
  if (route.query.tab === 'points') {
    activeTab.value = 'points';
  }
});

watch(
  [form, pointRows],
  () => {
    if (isHydrating.value || isLockedScale.value) return;
    isSaved.value = false;
  },
  { deep: true }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Rating Scales', to: '/pms/rating-scales' },
  { label: isEditMode.value ? `Edit ${existingScale.value?.code ?? 'Scale'}` : 'Create Scale' }
]);

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({
    value: String(e.id),
    label: e.name,
    parentId: e.parent_id !== null && e.parent_id !== undefined ? String(e.parent_id) : null,
    type: e.type
  }))
);

const useFieldHint = computed(() => {
  if (scaleReferenceInfo.value.usedByAchievementBands) {
    return 'Locked to Achievement Level while referenced by framework achievement bands.';
  }
  return '';
});

function handleUseChange(nextVal: string | number) {
  clearFieldError('use_lookup_value_id');
  if (existingScale.value && nextVal) {
    const err = validateRatingScaleUseChange(
      existingScale.value.id,
      String(nextVal) as RatingScaleUse
    );
    if (err) {
      fieldErrors.use_lookup_value_id = err;
    }
  }
}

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
  { id: 'details', label: 'Rating Scale Detail', icon: Scale },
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
  if (filledPoints.value.length > 0 && filledPoints.value.length < 2) {
    return 'A discrete rating scale requires at least 2 points.';
  }
  const scores = filledPoints.value
    .map((r) => Number(r.score_percent))
    .filter((n) => Number.isFinite(n));
  if (scores.length === 0) return '';
  const maxScore = Math.max(...scores);
  if (maxScore !== 100) {
    return `Highest score percentage is ${maxScore}%. The top point must be worth 100.00%. Click "Auto-Normalize %" to fix it.`;
  }
  return '';
});

/** The filled row holding the highest point value: the scale's top (`hr_pms-v9.sql` L387). */
const topPointRow = computed<PointDraftRow | null>(() => {
  const numeric = filledPoints.value.filter(
    (r) => String(r.value ?? '').trim() !== '' && Number.isFinite(Number(r.value))
  );
  if (numeric.length === 0) return null;
  return numeric.reduce((top, r) => (Number(r.value) > Number(top.value) ? r : top));
});

function handleAutoNormalizeScores() {
  if (isLockedScale.value) return;
  const numericValues = filledPoints.value
    .map((r) => Number(r.value))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (numericValues.length === 0) {
    toast.error('Enter positive numeric point values first.');
    return;
  }
  const maxVal = Math.max(...numericValues);
  for (const row of pointRows.value) {
    const num = Number(row.value);
    if (String(row.value ?? '').trim() !== '' && Number.isFinite(num) && num > 0) {
      row.score_percent = computeNormalizedScorePercent(num, maxVal);
    }
  }
  toast.success('Normalized point score percentages to 0–100%.');
}

function shouldShowRowSaveErrors(row: PointDraftRow): boolean {
  if (!hasAttemptedSave.value) return false;
  if (!isRowBlank(row)) return true;
  return filledPoints.value.length === 0 && pointRows.value[0]?.id === row.id;
}

function hasFilledPointColumnAfter(
  row: PointDraftRow,
  colKey: 'name' | 'value' | 'score_percent'
): boolean {
  const hasValue = String(row.value ?? '').trim() !== '';
  const hasScore = String(row.score_percent ?? '').trim() !== '';
  const hasDesc = Boolean(String(row.description ?? '').trim());
  if (colKey === 'name') return hasValue || hasScore || hasDesc;
  if (colKey === 'value') return hasScore || hasDesc;
  return hasDesc;
}

function getPointNameError(row: Record<string, any>): string | undefined {
  if (isLockedScale.value) return undefined;
  const r = row as PointDraftRow;
  const clean = String(r.name ?? '').trim();
  if (!clean) {
    if (hasFilledPointColumnAfter(r, 'name') || shouldShowRowSaveErrors(r)) {
      return 'Name is required';
    }
    return undefined;
  }
  const dupCount = filledPoints.value.filter(
    (item) => String(item.name ?? '').trim().toLowerCase() === clean.toLowerCase()
  ).length;
  if (dupCount > 1) return 'Duplicate name';
  return undefined;
}

function getPointValueError(row: Record<string, any>): string | undefined {
  if (isLockedScale.value) return undefined;
  const r = row as PointDraftRow;
  const raw = String(r.value ?? '').trim();
  if (raw === '') {
    if (hasFilledPointColumnAfter(r, 'value') || shouldShowRowSaveErrors(r)) {
      return 'Value is required';
    }
    return undefined;
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0 || num > 9999.99) return 'Enter 0.01–9,999.99';
  const rounded = Math.round(num * 100) / 100;
  const dupCount = filledPoints.value.filter(
    (item) =>
      String(item.value ?? '').trim() !== '' &&
      Math.round(Number(item.value) * 100) / 100 === rounded
  ).length;
  if (dupCount > 1) return 'Duplicate value in scale';
  return undefined;
}

function getPointScoreError(row: Record<string, any>): string | undefined {
  if (isLockedScale.value) return undefined;
  const r = row as PointDraftRow;
  const raw = String(r.score_percent ?? '').trim();
  if (raw === '') {
    if (hasFilledPointColumnAfter(r, 'score_percent') || shouldShowRowSaveErrors(r)) {
      return 'Score (%) is required';
    }
    return undefined;
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 100) return 'Must be between 0 and 100';

  // A higher point value can never be worth less than a lower one.
  const ownValue = Number(r.value);
  if (String(r.value ?? '').trim() !== '' && Number.isFinite(ownValue)) {
    const inverted = filledPoints.value.some((other) => {
      if (other.id === r.id) return false;
      if (String(other.value ?? '').trim() === '' || String(other.score_percent ?? '').trim() === '') {
        return false;
      }
      const otherValue = Number(other.value);
      const otherScore = Number(other.score_percent);
      if (!Number.isFinite(otherValue) || !Number.isFinite(otherScore)) return false;
      return (otherValue > ownValue && otherScore < num) || (otherValue < ownValue && otherScore > num);
    });
    if (inverted) return 'Score must rise with value';
  }

  // The top point is the scale's 100%; flagged on Save so typing top-down is not interrupted.
  if (hasAttemptedSave.value && topPointRow.value?.id === r.id && num !== 100) {
    return 'Top point must be 100';
  }
  return undefined;
}

const pointColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'name',
    label: 'Name',
    minWidth: '180px',
    type: 'text',
    placeholder: '',
    disabled: isLockedScale.value,
    error: getPointNameError
  },
  {
    key: 'value',
    label: 'Value',
    minWidth: '120px',
    type: 'number',
    min: 0.01,
    max: 9999.99,
    step: 0.5,
    disabled: isLockedScale.value,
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
    disabled: isLockedScale.value,
    error: getPointScoreError
  },
  {
    key: 'description',
    label: 'Description',
    minWidth: '260px',
    type: 'text',
    placeholder: '',
    disabled: isLockedScale.value
  }
]);

function mintScaleCode(name: string, fallbackId: number): string {
  const base =
    name
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24) || `SCALE_${fallbackId}`;
  const taken = new Set(ratingScalesStore.value.map((s) => s.code.toUpperCase()));
  if (!taken.has(base)) return base;
  let seq = 2;
  while (taken.has(`${base}_${seq}`)) seq += 1;
  return `${base}_${seq}`;
}

function clearForm() {
  if (isLockedScale.value) return;
  clearProblems();
  form.name = '';
  form.entity_id = '';
  form.use_lookup_value_id = '';
  pointRows.value = [];
  hasAttemptedSave.value = false;
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  activeTab.value = 'details';
  isSaved.value = false;
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  const cleanName = form.name.trim();
  const entityId = form.entity_id ? Number(form.entity_id) : null;

  if (!cleanName) {
    errors.name = 'Name is required.';
  } else if (
    ratingScalesStore.value.some(
      (s) =>
        s.id !== existingScale.value?.id &&
        s.entity_id === entityId &&
        s.name.trim().toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    errors.name = 'A scale with this name already exists in this scope.';
  }

  if (!form.use_lookup_value_id) {
    errors.use_lookup_value_id = 'Purpose is required.';
  } else if (existingScale.value) {
    const useErr = validateRatingScaleUseChange(
      existingScale.value.id,
      form.use_lookup_value_id as RatingScaleUse
    );
    if (useErr) errors.use_lookup_value_id = useErr;
  }

  return errors;
}

/** One problem per bad row: names every empty field, else the first rule the row breaks. */
function rowProblem(
  section: 'points',
  id: number | string,
  index: number,
  missing: Array<[isMissing: boolean, key: string, label: string]>,
  broken: Array<[key: string, text: string | undefined]> = []
): ChecklistProblem[] {
  const empty = missing.filter(([isMissing]) => isMissing);
  const rule = broken.find(([, text]) => Boolean(text));
  if (empty.length === 0 && !rule) return [];
  const labels = empty.map(([, , label]) => label).join(', ').replace(/, ([^,]+)$/, ' and $1');
  const key = empty.length > 0 ? empty[0][1] : rule![0];
  const text = empty.length > 0 ? `fill in ${labels}` : rule![1]!.replace(/\.$/, '');
  return [
    {
      id: `${section}-${id}`,
      text: `Line ${index + 1}: ${text}.`,
      go: () => {
        activeTab.value = section;
        focusProblemTarget(...rowTargets(section, index, key));
      }
    }
  ];
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectProblems(): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(), () => {
    activeTab.value = 'details';
  });
  const isEmpty = (value: unknown) => String(value ?? '').trim() === '';

  if (filledPoints.value.length < 2) {
    problems.push({
      id: 'points-count',
      text: 'Add at least 2 scale points.',
      go: () => {
        activeTab.value = 'points';
        focusProblemTarget('[data-problem="points"]');
      }
    });
  }

  pointRows.value.forEach((row, idx) => {
    if (isRowBlank(row)) return;
    problems.push(
      ...rowProblem(
        'points',
        row.id,
        idx,
        [
          [isEmpty(row.name), 'name', 'Name'],
          [isEmpty(row.value), 'value', 'Value'],
          [isEmpty(row.score_percent), 'score_percent', 'Score (%)']
        ],
        [
          ['name', getPointNameError(row) ? 'another point already has this name' : undefined],
          [
            'value',
            getPointValueError(row)
              ?.replace('Enter', 'value must be')
              .replace('Duplicate value in scale', 'another point already has this value')
          ],
          ['score_percent', getPointScoreError(row) ? 'score must be 0–100%' : undefined]
        ]
      )
    );
  });

  // A point that other records already use cannot be removed.
  if (existingScale.value) {
    for (const removed of findRemovedChildRows(getScalePoints(existingScale.value.id), filledPoints.value)) {
      const refs = getScalePointReferenceSummary(removed.id);
      if (!refs) continue;
      problems.push({
        id: `removed-${removed.id}`,
        text: `"${removed.name}" cannot be removed. ${refs} Use Undo Change to restore it.`,
        go: () => {
          activeTab.value = 'points';
          focusProblemTarget('[data-problem="points"]');
        }
      });
    }
  }
  return problems;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => collectProblems());

function validate(): boolean {
  hasAttemptedSave.value = true;
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors());
  if (checkProblems()) return true;
  activeTab.value = Object.keys(fieldErrors).length > 0 ? 'details' : 'points';
  return false;
}

function handleSave() {
  if (isLockedScale.value) {
    toast.error(scaleLockInfo.value.reason);
    return;
  }
  if (!validate()) return;

  const entityId = form.entity_id ? Number(form.entity_id) : null;
  const hadChangesOnEdit = isEditMode.value && !isSaved.value;
  let savedScaleId: number;

  if (isEditMode.value && existingScale.value) {
    existingScale.value.name = form.name.trim();
    existingScale.value.use_lookup_value_id = form.use_lookup_value_id as RatingScaleUse;
    existingScale.value.entity_id = entityId;
    savedScaleId = existingScale.value.id;
  } else {
    savedScaleId = nextRatingScaleId();
    const code = mintScaleCode(form.name, savedScaleId);
    ratingScalesStore.value.unshift({
      id: savedScaleId,
      uuid: `rs-${savedScaleId}`,
      code,
      name: form.name.trim(),
      use_lookup_value_id: form.use_lookup_value_id as RatingScaleUse,
      entity_id: entityId,
      status_lookup_value_id: 'PENDING',
      user_id: 1,
      state: 'active'
    });
  }

  // Save RatingScalePoint rows in place (sorted descending by value so order 1 = top point).
  // Existing points keep their ids so achievement bands, answers and ratings stay linked.
  const sortedFilled = [...filledPoints.value].sort(
    (a, b) => Number(b.value) - Number(a.value)
  );
  syncChildRows({
    store: ratingScalePointsStore,
    belongs: (p) => p.rating_scale_id === savedScaleId,
    drafts: sortedFilled,
    build: (row, id, idx, _idMap, existing) => ({
      ...(existing ?? {}),
      id,
      uuid: existing?.uuid ?? `rsp-${savedScaleId}-${id}`,
      rating_scale_id: savedScaleId,
      name: String(row.name).trim(),
      value: Math.round(Number(row.value) * 100) / 100,
      score_percent: Math.round(Number(row.score_percent) * 100) / 100,
      description: String(row.description ?? '').trim() || null,
      order: idx + 1,
      state: row.state || 'active'
    })
  });

  if (hadChangesOnEdit) {
    recordPmsActivityChange({
      entityKind: 'rating_scale',
      recordId: savedScaleId,
      category: 'edit',
      action: `updated scale details and ${sortedFilled.length} scale points`
    });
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
          <BaseBadge v-if="isLockedScale" color="blue" size="sm">
            <template #icon-left><Lock :size="12" /></template>
            Locked Scale
          </BaseBadge>
          <SaveStateBadge v-else :isSaved="isSaved" :isDraft="false" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <FormClearUndoButton
          v-if="!isLockedScale"
          :is-undo="canUndo"
          size="sm"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <BaseTooltip
          v-if="isLockedScale"
          :text="scaleLockInfo.reason"
          placement="bottom"
          theme="dark"
        >
          <span>
            <AppButton variant="primary" size="sm" disabled>
              Save
            </AppButton>
          </span>
        </BaseTooltip>
        <AppButton v-else variant="primary" size="sm" @click="handleSave">
          Save
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Save"
      @select="goToProblem"
      @action="handleSave"
      @close="clearProblems"
    />

    <BaseTabs v-model="activeTab" :tabs="formTabs" type="rounded" />

    <div v-if="activeTab === 'details'" class="tab-stack">
      <section class="form-card">
        <BaseAlert
          v-if="isLockedScale"
          type="subtle"
          status="info"
          title="Read-Only Rating Scale"
          :description="scaleLockInfo.reason"
        />

        <div class="form-grid-3">
          <FormEntitySelect
            v-model="form.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            :clearable="true"
            :disabled="isLockedScale"
            :teleport="true"
          />

          <FormInput
            v-model="form.name"
            label="Name"
            placeholder=""
            required
            :disabled="isLockedScale"
            :error="fieldErrors.name"
            data-problem="name"
            @update:model-value="clearFieldError('name')"
          />

          <FormSelect
            v-model="form.use_lookup_value_id"
            label="Purpose"
            placeholder="Select Purpose"
            :options="ratingScaleUseOptions"
            required
            :disabled="isLockedScale || scaleReferenceInfo.usedByAchievementBands"
            :hint="useFieldHint"
            :error="fieldErrors.use_lookup_value_id"
            data-problem="use_lookup_value_id"
            :teleport="true"
            @update:model-value="handleUseChange"
          />
        </div>
      </section>
    </div>

    <section v-else class="subtable-card" data-problem="points">
      <BaseAlert
        v-if="isLockedScale"
        type="subtle"
        status="info"
        title="Read-Only Scale Points"
        :description="scaleLockInfo.reason"
      />

      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Scale Points</h3>
          <p class="subtable-subtitle">
            Define each discrete rating point, numeric value, normalized 0–100 percentage, and anchor description.
          </p>
        </div>
        <div class="subtable-stats-group">
          <BaseButton
            v-if="!isLockedScale && filledPoints.length > 0"
            type="button"
            variant="secondary-gray"
            size="sm"
            @click="handleAutoNormalizeScores"
          >
            <template #icon-left><RefreshCw :size="14" /></template>
            Auto-Normalize %
          </BaseButton>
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
        :canAddRow="!isLockedScale"
        :canDelete="!isLockedScale"
        :canDuplicate="!isLockedScale"
        :newRowFactory="() => createDefaultPointRow()"
      >
        <template #expand-modal="{ row }">
          <div class="modal-form-stack">
            <FormInput
              v-model="row.name"
              label="Name"
              placeholder=""
              required
              :disabled="isLockedScale"
              :error="getPointNameError(row)"
            />
            <div class="modal-grid-2">
              <FormInput
                v-model="row.value"
                type="number"
                :min="0.01"
                :max="9999.99"
                :step="0.5"
                label="Value"
                placeholder=""
                required
                :disabled="isLockedScale"
                :error="getPointValueError(row)"
              />
              <FormInput
                v-model="row.score_percent"
                type="number"
                :min="0"
                :max="100"
                :step="1"
                label="Score (%)"
                placeholder=""
                required
                :disabled="isLockedScale"
                :error="getPointScoreError(row)"
              />
            </div>
            <FormTextarea
              v-model="row.description"
              label="Description"
              placeholder=""
              :disabled="isLockedScale"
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
  display: flex;
  flex-direction: column;
  gap: 20px;
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl);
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

.subtable-title {
  margin: 0;
  font-size: var(--qmt-font-size-md);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
}

.subtable-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  color: var(--alias-color-text-tertiary);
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
