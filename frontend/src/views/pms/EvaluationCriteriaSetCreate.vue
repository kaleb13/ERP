<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ClipboardCheck, Layers, Lock, Plus, Trash2 } from 'lucide-vue-next';
import AppBreadcrumb, {
  type BreadcrumbItem
} from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseButton from '../../components/common/ui/BaseButton.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import {
  orderParentChildRows,
  hasChildHierarchyRows,
  getCycleSafeParentOptions,
  normalizeParentKey
} from '../../components/common/tables/hierarchyRows';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  evaluationCriteriaSetsStore,
  evaluationCriteriaStore,
  performanceFrameworksStore,
  pmsEntitiesCatalog,
  evaluationCriteriaUseOptions,
  competencyCatalogOptions,
  getCompatibleScaleOptionsForCriteriaUse,
  getScaleNormalizedScoreBounds,
  getSetCriteriaOrdered,
  createDefaultCriterionDraftRow,
  isCriterionDraftBlank,
  mintCriteriaSetCode,
  nextEvaluationCriteriaSetId,
  nextEvaluationCriterionId,
  type EvaluationCriteriaUse,
  type CompetencyCatalogKey,
  type CriterionDraftRow
} from './evaluationCriteriaSetData';
import { isFrameworkVersionLocked } from './performanceFrameworkData';
import { getCriteriaSetLockInfo } from './pmsReferenceGuards';
import { fieldProblems, focusProblemTarget, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null && Number.isFinite(editId.value));
const existingSet = computed(() =>
  isEditMode.value
    ? evaluationCriteriaSetsStore.value.find((s) => s.id === editId.value) ?? null
    : null
);

const setLockInfo = computed(() =>
  isEditMode.value ? getCriteriaSetLockInfo(existingSet.value) : { locked: false, reason: '' }
);
const isLockedSet = computed(() => setLockInfo.value.locked);

const isSaved = ref(false);
const isHydrating = ref(false);
const hasAttemptedSave = ref(false);
const isDescriptionOpen = ref(false);

type FormTabId = 'details' | 'criteria';
const activeTab = ref<FormTabId>('details');

const form = reactive({
  entity_id: '',
  name: '',
  use_lookup_value_id: '' as EvaluationCriteriaUse | '',
  rating_scale_id: '',
  performance_framework_id: '',
  pass_score: '' as string | number,
  description: ''
});

const fieldErrors = reactive<Record<string, string>>({});

function clearFieldError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

const criteriaRows = ref<CriterionDraftRow[]>([]);

function cloneCriterionRows(rows: CriterionDraftRow[]): CriterionDraftRow[] {
  return rows.map((r) => ({ ...r }));
}

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    criteriaRows: cloneCriterionRows(criteriaRows.value)
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    criteriaRows.value = cloneCriterionRows(snap.criteriaRows);
  },
  onAfterUndo: () => {
    hasAttemptedSave.value = false;
    clearProblems();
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
  hasAttemptedSave.value = false;
  const s = existingSet.value;
  form.entity_id = s.entity_id !== null ? String(s.entity_id) : '';
  form.name = s.name;
  form.use_lookup_value_id = s.use_lookup_value_id;
  form.rating_scale_id = String(s.rating_scale_id);
  form.performance_framework_id =
    s.performance_framework_id !== null ? String(s.performance_framework_id) : '';
  form.pass_score = s.pass_score !== null ? s.pass_score : '';
  form.description = s.description ?? '';
  isDescriptionOpen.value = Boolean(stripRichHtml(form.description));

  const crits = getSetCriteriaOrdered(s.id);
  const locked = getCriteriaSetLockInfo(s).locked;
  criteriaRows.value =
    crits.length > 0
      ? crits.map((c) => ({
          id: c.id,
          uuid: c.uuid,
          parent_id: c.parent_id !== null ? String(c.parent_id) : '',
          name: c.name,
          description: c.description ?? '',
          competency_lookup_value_id: c.competency_lookup_value_id ?? '',
          weight_percent: c.weight_percent,
          state: c.state,
          role_summary: 'Rated leaf'
        }))
      : locked
        ? []
        : [];

  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  isSaved.value = true;
  captureBaseline();
  setTimeout(() => {
    isHydrating.value = false;
  }, 0);
}

watch(existingSet, hydrateForEdit, { immediate: true });

onMounted(() => {
  if (route.query.tab === 'criteria') {
    activeTab.value = 'criteria';
  }
  if (route.query.add === '1' && !isLockedSet.value) {
    const hasEmpty = criteriaRows.value.some((r) => isCriterionDraftBlank(r));
    if (!hasEmpty) {
      criteriaRows.value = [...criteriaRows.value, createDefaultCriterionDraftRow()];
    }
  }
  if (isEditMode.value) return;
  if (route.query.entity_id) form.entity_id = String(route.query.entity_id);
  if (route.query.name) form.name = String(route.query.name);
  if (route.query.use) form.use_lookup_value_id = String(route.query.use) as EvaluationCriteriaUse;
  if (route.query.rating_scale_id) form.rating_scale_id = String(route.query.rating_scale_id);
  if (route.query.performance_framework_id) {
    form.performance_framework_id = String(route.query.performance_framework_id);
  }
  if (route.query.pass_score !== undefined) form.pass_score = String(route.query.pass_score);
});

watch(
  [form, criteriaRows],
  () => {
    if (isHydrating.value || isLockedSet.value) return;
    isSaved.value = false;
  },
  { deep: true }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  if (isEditMode.value && existingSet.value) {
    return [
      { label: 'Criteria Sets', to: '/pms/criteria-sets' },
      { label: existingSet.value.name, to: `/pms/criteria-sets/${existingSet.value.id}` },
      { label: 'Edit Criteria Set' }
    ];
  }
  return [
    { label: 'Criteria Sets', to: '/pms/criteria-sets' },
    { label: 'Create Criteria Set' }
  ];
});

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({
    value: String(e.id),
    label: e.name,
    parentId: e.parent_id !== null && e.parent_id !== undefined ? String(e.parent_id) : null,
    type: e.type
  }))
);

const scaleOptions = computed(() =>
  getCompatibleScaleOptionsForCriteriaUse(
    form.use_lookup_value_id,
    isEditMode.value ? existingSet.value?.rating_scale_id : null
  )
);

const passScoreBounds = computed(() =>
  getScaleNormalizedScoreBounds(form.rating_scale_id)
);

const frameworkSelectOptions = computed(() =>
  performanceFrameworksStore.value
    .filter(
      (f) =>
        f.state === 'active' &&
        (!isFrameworkVersionLocked(f) || String(f.id) === form.performance_framework_id)
    )
    .map((f) => ({ value: String(f.id), label: `${f.name} (v${f.version})` }))
);

// Clear stale rating_scale_id whenever Use changes to an incompatible category
watch(
  () => form.use_lookup_value_id,
  (nextUse) => {
    if (isHydrating.value || isLockedSet.value || !form.rating_scale_id) return;
    const allowed = getCompatibleScaleOptionsForCriteriaUse(nextUse);
    if (!allowed.some((o) => o.value === form.rating_scale_id)) {
      form.rating_scale_id = '';
    }
  }
);

// Validate pass_score immediately if Rating Scale changes
watch(
  () => form.rating_scale_id,
  () => {
    if (isHydrating.value || isLockedSet.value) return;
    const rawPass = String(form.pass_score ?? '').trim();
    if (rawPass === '') {
      clearFieldError('pass_score');
      return;
    }
    const numPass = Number(rawPass);
    const maxPass = passScoreBounds.value.maxScore;
    if (!Number.isFinite(numPass) || numPass <= 0 || numPass > maxPass) {
      fieldErrors.pass_score = `Enter between 0.01 and ${maxPass.toFixed(2)}.`;
    } else {
      clearFieldError('pass_score');
    }
  }
);

const filledCriteria = computed(() =>
  criteriaRows.value.filter((r) => !isCriterionDraftBlank(r))
);

const activeFilledCriteria = computed(() =>
  filledCriteria.value.filter((r) => r.state !== 'inactive')
);

const leafCriteria = computed(() =>
  activeFilledCriteria.value.filter(
    (r) => !hasChildHierarchyRows(r.id, activeFilledCriteria.value)
  )
);

const leafWeightTotal = computed(() => {
  const sum = leafCriteria.value.reduce((acc, r) => acc + (Number(r.weight_percent) || 0), 0);
  return Math.round(sum * 100) / 100;
});

const topLevelCriteriaCards = computed(() => {
  const validIds = new Set(criteriaRows.value.map((r) => String(r.id)));
  return criteriaRows.value.filter((r) => {
    const pk = normalizeParentKey(r.parent_id);
    return !pk || !validIds.has(pk);
  });
});

function getSubCriteriaForParent(parentId: number | string): CriterionDraftRow[] {
  const key = String(parentId);
  return criteriaRows.value.filter((r) => normalizeParentKey(r.parent_id) === key);
}

function isGroupHeaderCard(row: CriterionDraftRow): boolean {
  return getSubCriteriaForParent(row.id).length > 0;
}

watch(
  criteriaRows,
  () => {
    // Auto-rollup every Group Header's weight_percent from its active sub-criteria (`hr_pms-v9.sql` L772)
    for (const row of criteriaRows.value) {
      const children = criteriaRows.value.filter(
        (c) => normalizeParentKey(c.parent_id) === String(row.id) && c.state !== 'inactive'
      );
      if (children.length > 0) {
        const childSum =
          Math.round(
            children.reduce((acc, c) => acc + (Number(c.weight_percent) || 0), 0) * 100
          ) / 100;
        if (Number(row.weight_percent) !== childSum) {
          row.weight_percent = childSum > 0 ? childSum : '';
        }
      }
    }

    const ordered = orderParentChildRows(criteriaRows.value);
    const sameOrder =
      ordered.length === criteriaRows.value.length &&
      ordered.every((item, idx) => item.id === criteriaRows.value[idx]?.id);
    if (!sameOrder) {
      criteriaRows.value = ordered;
    }
  },
  { immediate: true, deep: true }
);

const formTabs = computed<TabItem<FormTabId>[]>(() => [
  { id: 'details', label: 'Details', icon: ClipboardCheck },
  { id: 'criteria', label: 'Criteria', icon: Layers, count: filledCriteria.value.length }
]);

const criteriaAlert = computed<{ title: string; description: string } | null>(() => {
  if (filledCriteria.value.length === 0) return null;

  if (hasAttemptedSave.value && Math.abs(leafWeightTotal.value - 100) >= 0.01) {
    return {
      title: 'Rated Leaf Weights Must Total 100%',
      description: `Leaf criteria currently total ${leafWeightTotal.value.toFixed(2)}%. Adjust leaf weights so rated items equal 100.00%.`
    };
  }
  return null;
});

function getParentOptionsForCard(row: CriterionDraftRow) {
  return [
    { value: '', label: 'Top-Level Criterion' },
    ...getCycleSafeParentOptions(
      row.id,
      criteriaRows.value.filter((c) => !normalizeParentKey(c.parent_id)),
      (r, idx) => String(r.name ?? '').trim() || `Criterion ${idx + 1}`
    )
  ];
}

function addTopLevelCriterion() {
  if (isLockedSet.value) return;
  criteriaRows.value = [...criteriaRows.value, createDefaultCriterionDraftRow()];
}

function handleAddSubCriterion(parentRow: CriterionDraftRow) {
  if (isLockedSet.value) return;
  const sub = createDefaultCriterionDraftRow(String(parentRow.id));
  criteriaRows.value = orderParentChildRows([...criteriaRows.value, sub]);
}

function removeCriterionCard(target: CriterionDraftRow) {
  if (isLockedSet.value) return;
  const key = String(target.id);
  const remaining = criteriaRows.value.filter(
    (r) => String(r.id) !== key && normalizeParentKey(r.parent_id) !== key
  );
  criteriaRows.value =
    remaining.length > 0 ? orderParentChildRows(remaining) : [];
}

function shouldShowCriterionSaveErr(row: CriterionDraftRow): boolean {
  if (!hasAttemptedSave.value) return false;
  if (!isCriterionDraftBlank(row)) return true;
  return filledCriteria.value.length === 0 && criteriaRows.value[0]?.id === row.id;
}

function hasFilledCriterionAfterName(row: CriterionDraftRow): boolean {
  return (
    Boolean(String(row.competency_lookup_value_id ?? '').trim()) ||
    String(row.weight_percent ?? '').trim() !== '' ||
    Boolean(String(row.description ?? '').trim())
  );
}

function getCriterionNameError(row: CriterionDraftRow): string | undefined {
  if (isLockedSet.value) return undefined;
  const clean = String(row.name ?? '').trim();
  if (!clean) {
    if (hasFilledCriterionAfterName(row) || shouldShowCriterionSaveErr(row)) {
      return 'Criterion name is required';
    }
    return undefined;
  }
  const pk = normalizeParentKey(row.parent_id);
  const dupCount = filledCriteria.value.filter(
    (item) =>
      normalizeParentKey(item.parent_id) === pk &&
      String(item.name ?? '').trim().toLowerCase() === clean.toLowerCase()
  ).length;
  if (dupCount > 1) return 'Duplicate sibling criterion name';
  return undefined;
}

function getCriterionWeightError(row: CriterionDraftRow): string | undefined {
  if (isLockedSet.value) return undefined;
  if (isGroupHeaderCard(row)) {
    const filledSubs = getSubCriteriaForParent(row.id).filter(
      (s) => !isCriterionDraftBlank(s)
    );
    if (hasAttemptedSave.value && filledSubs.length === 0) {
      return 'Add at least one rated sub-criterion';
    }
    return undefined;
  }
  const raw = String(row.weight_percent ?? '').trim();
  if (raw === '') {
    if (Boolean(String(row.description ?? '').trim()) || shouldShowCriterionSaveErr(row)) {
      return 'Weight is required';
    }
    return undefined;
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0 || n > 100) return 'Enter 0.01 to 100';
  return undefined;
}

function clearForm() {
  if (isLockedSet.value) return;
  form.entity_id = '';
  form.name = '';
  form.use_lookup_value_id = '';
  form.rating_scale_id = '';
  form.performance_framework_id = '';
  form.pass_score = '';
  form.description = '';
  isDescriptionOpen.value = false;
  criteriaRows.value = [];
  hasAttemptedSave.value = false;
  clearProblems();
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  activeTab.value = 'details';
  isSaved.value = false;
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  const cleanName = form.name.trim();
  if (!cleanName) {
    errors.name = 'Name is required.';
  } else if (
    evaluationCriteriaSetsStore.value.some(
      (s) =>
        s.id !== existingSet.value?.id &&
        s.name.trim().toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    errors.name = 'A criteria set with this name already exists.';
  }
  if (!form.use_lookup_value_id) errors.use = 'Use is required.';
  if (!form.rating_scale_id) errors.scale = 'Rating scale is required.';

  const rawPass = String(form.pass_score ?? '').trim();
  if (rawPass !== '') {
    const p = Number(rawPass);
    const maxPass = passScoreBounds.value.maxScore;
    if (!Number.isFinite(p) || p <= 0 || p > maxPass) {
      errors.pass_score = `Enter between 0.01 and ${maxPass.toFixed(2)}.`;
    }
  }

  if (form.performance_framework_id && !isEditMode.value) {
    const fwRec = performanceFrameworksStore.value.find(
      (f) => f.id === Number(form.performance_framework_id)
    );
    if (fwRec && isFrameworkVersionLocked(fwRec)) {
      errors.framework = 'Selected framework version is locked.';
    }
  }

  return errors;
}

/** The name shown on the row's card, e.g. "Criterion 2" or "Sub-Criterion 2.1". */
function criterionCardLabel(row: CriterionDraftRow): string {
  const topIdx = topLevelCriteriaCards.value.findIndex((r) => r.id === row.id);
  if (topIdx >= 0) return `Criterion ${topIdx + 1}`;
  const parentKey = normalizeParentKey(row.parent_id);
  const parentIdx = topLevelCriteriaCards.value.findIndex((r) => String(r.id) === parentKey);
  const subIdx = getSubCriteriaForParent(parentKey ?? '').findIndex((r) => r.id === row.id);
  return `Sub-Criterion ${parentIdx + 1}.${subIdx + 1}`;
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectProblems(): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(), () => {
    activeTab.value = 'details';
  });
  const add = (id: string, text: string, ...targets: string[]) =>
    problems.push({
      id,
      text,
      go: () => {
        activeTab.value = 'criteria';
        focusProblemTarget(...targets, '[data-problem="criteria"]');
      }
    });

  if (filledCriteria.value.length === 0) {
    add('criteria', 'Add at least one criterion.');
    return problems;
  }

  for (const row of filledCriteria.value) {
    const nameError = getCriterionNameError(row);
    const weightError = getCriterionWeightError(row);
    if (!nameError && !weightError) continue;
    const details = [nameError, weightError]
      .filter((text): text is string => Boolean(text))
      .map((text) => text.charAt(0).toLowerCase() + text.slice(1))
      .join('; ');
    add(
      `criterion-${row.id}`,
      `${criterionCardLabel(row)}: ${details}.`,
      `[data-problem="criterion-${row.id}-${nameError ? 'name' : 'weight'}"]`
    );
  }

  if (Math.abs(leafWeightTotal.value - 100) >= 0.01) {
    add(
      'criteria-total',
      `Rated leaf weights must total 100%, now ${leafWeightTotal.value.toFixed(2)}%.`
    );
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
  activeTab.value = Object.keys(fieldErrors).length > 0 ? 'details' : 'criteria';
  return false;
}

function handleSave() {
  if (isLockedSet.value) {
    toast.error('Locked criteria sets are read-only.');
    return;
  }
  if (!validate()) return;

  const entityId = form.entity_id ? Number(form.entity_id) : null;
  const fwId = form.performance_framework_id ? Number(form.performance_framework_id) : null;
  const rawPass = String(form.pass_score ?? '').trim();
  const passScore = rawPass === '' ? null : Math.round(Number(rawPass) * 100) / 100;
  const descValue = stripRichHtml(form.description) ? form.description : null;
  let savedSetId: number;

  if (isEditMode.value && existingSet.value) {
    existingSet.value.entity_id = entityId;
    existingSet.value.name = form.name.trim();
    existingSet.value.use_lookup_value_id = form.use_lookup_value_id as EvaluationCriteriaUse;
    existingSet.value.rating_scale_id = Number(form.rating_scale_id);
    existingSet.value.performance_framework_id = fwId;
    existingSet.value.pass_score = passScore;
    existingSet.value.description = descValue;
    savedSetId = existingSet.value.id;
  } else {
    savedSetId = nextEvaluationCriteriaSetId();
    const mintedCode = mintCriteriaSetCode(form.name);
    evaluationCriteriaSetsStore.value.unshift({
      id: savedSetId,
      uuid: `ecs-${savedSetId}`,
      code: mintedCode,
      name: form.name.trim(),
      description: descValue,
      use_lookup_value_id: form.use_lookup_value_id as EvaluationCriteriaUse,
      rating_scale_id: Number(form.rating_scale_id),
      performance_framework_id: fwId,
      entity_id: entityId,
      pass_score: passScore,
      status_lookup_value_id: 'PENDING',
      user_id: 1,
      state: 'active'
    });
  }

  evaluationCriteriaStore.value = evaluationCriteriaStore.value.filter(
    (c) => c.evaluation_criteria_set_id !== savedSetId
  );
  const ordered = orderParentChildRows(filledCriteria.value);
  const idMap = new Map<string, number>();
  let nextId = nextEvaluationCriterionId();

  for (const row of ordered) {
    idMap.set(String(row.id), nextId);
    nextId += 1;
  }

  ordered.forEach((row, idx) => {
    const persistedId = idMap.get(String(row.id))!;
    const pk = normalizeParentKey(row.parent_id);
    const persistedParentId = pk && idMap.has(pk) ? idMap.get(pk)! : null;

    evaluationCriteriaStore.value.push({
      id: persistedId,
      uuid: row.uuid || `ec-${savedSetId}-${persistedId}`,
      evaluation_criteria_set_id: savedSetId,
      parent_id: persistedParentId,
      name: String(row.name).trim(),
      description: String(row.description ?? '').trim() || null,
      competency_lookup_value_id: row.competency_lookup_value_id
        ? (row.competency_lookup_value_id as CompetencyCatalogKey)
        : null,
      weight_percent: Math.round(Number(row.weight_percent) * 100) / 100,
      order: idx + 1,
      state: row.state || 'active'
    });
  });

  isSaved.value = true;
  toast.success(
    isEditMode.value ? 'Evaluation criteria set updated.' : 'Evaluation criteria set created.'
  );
  router.push('/pms/criteria-sets');
}
</script>

<template>
  <div class="create-page">
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge v-if="isLockedSet" color="blue" size="sm">
            <template #icon-left><Lock :size="12" /></template>
            Locked Set
          </BaseBadge>
          <SaveStateBadge v-else :isSaved="isSaved" :isDraft="false" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <FormClearUndoButton
          v-if="!isLockedSet"
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <BaseTooltip
          v-if="isLockedSet"
          :text="setLockInfo.reason"
          placement="bottom"
          theme="dark"
        >
          <span>
            <AppButton variant="primary" size="md" disabled>
              Save
            </AppButton>
          </span>
        </BaseTooltip>
        <AppButton v-else variant="primary" size="md" @click="handleSave">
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
          v-if="isLockedSet"
          type="subtle"
          status="info"
          title="Read-Only Criteria Set"
          :description="setLockInfo.reason"
        />

        <div class="form-grid-3">
          <FormEntitySelect
            v-model="form.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            :clearable="true"
            :disabled="isLockedSet"
            :teleport="true"
          />

          <FormInput
            v-model="form.name"
            label="Name"
            placeholder=""
            required
            :disabled="isLockedSet"
            :error="fieldErrors.name"
            data-problem="name"
            @update:model-value="clearFieldError('name')"
          />

          <FormSelect
            v-model="form.use_lookup_value_id"
            label="Use"
            placeholder="Select Use"
            :options="evaluationCriteriaUseOptions"
            required
            :disabled="isLockedSet"
            :error="fieldErrors.use"
            data-problem="use"
            :teleport="true"
            @update:model-value="clearFieldError('use')"
          />

          <FormSelect
            v-model="form.rating_scale_id"
            label="Rating Scale"
            placeholder="Select Scale"
            :options="scaleOptions"
            required
            :disabled="isLockedSet"
            :error="fieldErrors.scale"
            data-problem="scale"
            :teleport="true"
            @update:model-value="clearFieldError('scale')"
          />

          <FormSelect
            v-model="form.performance_framework_id"
            label="Framework"
            placeholder="Select Framework"
            :options="frameworkSelectOptions"
            :clearable="true"
            :disabled="isLockedSet"
            :hint="form.performance_framework_id ? 'Pinned to selected framework version' : 'All frameworks (usable under any rulebook)'"
            :error="fieldErrors.framework"
            data-problem="framework"
            :teleport="true"
            @update:model-value="clearFieldError('framework')"
          />

          <FormInput
            v-model="form.pass_score"
            type="number"
            :min="0.01"
            :max="passScoreBounds.maxScore"
            :step="1"
            label="Pass Score"
            placeholder=""
            :disabled="isLockedSet"
            :hint="form.rating_scale_id ? `0.01 – ${passScoreBounds.maxScore.toFixed(2)} normalized score` : ''"
            :error="fieldErrors.pass_score"
            data-problem="pass_score"
            @update:model-value="clearFieldError('pass_score')"
          />
        </div>
      </section>

      <BaseCollapsible
        v-model="isDescriptionOpen"
        title="Description"
        :default-open="false"
        radius="lg"
      >
        <FormRichText
          v-model="form.description"
          placeholder=""
          :max-length="5000"
          :disabled="isLockedSet"
        />
      </BaseCollapsible>
    </div>

    <!-- Tab 2: Criteria — Clean HR EmployeeCreate Stacked Card Repeater -->
    <section v-else class="repeater-section-card" data-problem="criteria">
      <div class="repeater-section-header">
        <div class="repeater-heading-group">
          <h3 class="repeater-section-title">Criteria</h3>
          <p class="repeater-section-subtitle">
            Only leaf criteria are rated; parent group headers auto-sum their sub-criteria weights without double-counting.
          </p>
        </div>
        <div class="repeater-stats-group">
          <div class="repeater-stat-box">
            <span class="repeater-stat-label">Rated Leaves</span>
            <span class="repeater-stat-value tabular-nums">{{ leafCriteria.length }}</span>
          </div>
          <div class="repeater-stat-box">
            <span class="repeater-stat-label">Leaf Total</span>
            <span class="repeater-stat-value tabular-nums">{{ leafWeightTotal.toFixed(2) }}% / 100%</span>
          </div>
        </div>
      </div>

      <BaseAlert
        v-if="isLockedSet"
        type="subtle"
        status="info"
        title="Read-Only Criteria Set"
        :description="setLockInfo.reason"
      />

      <BaseAlert
        v-if="criteriaAlert"
        type="subtle"
        status="warning"
        :title="criteriaAlert.title"
        :description="criteriaAlert.description"
      />

      <div class="repeater-cards-stack">
        <div
          v-for="(topCard, topIdx) in topLevelCriteriaCards"
          :key="topCard.id"
          class="repeater-item-card"
        >
          <div class="repeater-card-header">
            <div class="repeater-card-badges">
              <span class="repeater-index-pill tabular-nums">
                Criterion {{ topIdx + 1 }}
              </span>
              <BaseBadge
                v-if="isGroupHeaderCard(topCard)"
                color="indigo"
                size="sm"
                rounded="pill"
              >
                Group Header · Only sub-criteria rated
              </BaseBadge>
              <BaseBadge
                v-else
                color="blue"
                size="sm"
                rounded="pill"
              >
                Rated Leaf
              </BaseBadge>
            </div>

            <div v-if="!isLockedSet" class="repeater-card-actions">
              <BaseButton
                type="button"
                variant="secondary-gray"
                size="md"
                @click="handleAddSubCriterion(topCard)"
              >
                <template #icon-left><Plus :size="14" /></template>
                Add Sub-Criterion
              </BaseButton>
              <BaseButton
                v-if="criteriaRows.length > 1"
                type="button"
                variant="tertiary-gray"
                size="md"
                :iconOnly="true"
                title="Remove criterion"
                @click="removeCriterionCard(topCard)"
              >
                <Trash2 :size="15" />
              </BaseButton>
            </div>
          </div>

          <div class="repeater-grid-3">
            <FormInput
              v-model="topCard.name"
              label="Criterion Name"
              placeholder=""
              required
              :disabled="isLockedSet"
              :error="getCriterionNameError(topCard)"
              :data-problem="`criterion-${topCard.id}-name`"
            />

            <FormSelect
              v-model="topCard.parent_id"
              label="Parent Criterion"
              placeholder="Select Parent"
              :options="getParentOptionsForCard(topCard)"
              :disabled="isLockedSet || isGroupHeaderCard(topCard)"
              :teleport="true"
            />

            <FormSelect
              v-model="topCard.competency_lookup_value_id"
              label="Competency"
              placeholder="Select Competency"
              :options="competencyCatalogOptions"
              :clearable="true"
              :disabled="isLockedSet"
              :teleport="true"
            />

            <FormInput
              v-model="topCard.weight_percent"
              type="number"
              :min="0.01"
              :max="100"
              :step="1"
              :label="isGroupHeaderCard(topCard) ? 'Group Rollup Weight (%)' : 'Weight (%)'"
              placeholder=""
              :required="!isGroupHeaderCard(topCard)"
              :read-only="isGroupHeaderCard(topCard)"
              :disabled="isLockedSet"
              :hint="isGroupHeaderCard(topCard) ? 'Auto-summed from sub-criteria' : ''"
              :error="getCriterionWeightError(topCard)"
              :data-problem="`criterion-${topCard.id}-weight`"
            />

            <FormInput
              v-model="topCard.description"
              label="Description"
              placeholder=""
              :disabled="isLockedSet"
            />
          </div>

          <!-- Indented Sub-Criteria Cards Stack -->
          <div
            v-if="getSubCriteriaForParent(topCard.id).length > 0"
            class="repeater-children-stack"
          >
            <div
              v-for="(subCard, subIdx) in getSubCriteriaForParent(topCard.id)"
              :key="subCard.id"
              class="repeater-child-card"
            >
              <div class="repeater-card-header">
                <span class="repeater-index-pill tabular-nums">
                  Sub-Criterion {{ topIdx + 1 }}.{{ subIdx + 1 }}
                </span>

                <div v-if="!isLockedSet" class="repeater-card-actions">
                  <BaseButton
                    type="button"
                    variant="tertiary-gray"
                    size="md"
                    :iconOnly="true"
                    title="Remove sub-criterion"
                    @click="removeCriterionCard(subCard)"
                  >
                    <Trash2 :size="15" />
                  </BaseButton>
                </div>
              </div>

              <div class="repeater-grid-3">
                <FormInput
                  v-model="subCard.name"
                  label="Sub-Criterion Name"
                  placeholder=""
                  required
                  :disabled="isLockedSet"
                  :error="getCriterionNameError(subCard)"
                  :data-problem="`criterion-${subCard.id}-name`"
                />

                <FormSelect
                  v-model="subCard.parent_id"
                  label="Parent Criterion"
                  placeholder="Select Parent"
                  :options="getParentOptionsForCard(subCard)"
                  :disabled="isLockedSet"
                  :teleport="true"
                />

                <FormSelect
                  v-model="subCard.competency_lookup_value_id"
                  label="Competency"
                  placeholder="Select Competency"
                  :options="competencyCatalogOptions"
                  :clearable="true"
                  :disabled="isLockedSet"
                  :teleport="true"
                />

                <FormInput
                  v-model="subCard.weight_percent"
                  type="number"
                  :min="0.01"
                  :max="100"
                  :step="1"
                  label="Weight (%)"
                  placeholder=""
                  required
                  :disabled="isLockedSet"
                  :error="getCriterionWeightError(subCard)"
                  :data-problem="`criterion-${subCard.id}-weight`"
                />

                <FormInput
                  v-model="subCard.description"
                  label="Description"
                  placeholder=""
                  :disabled="isLockedSet"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="!isLockedSet" class="repeater-footer-actions">
        <BaseButton
          type="button"
          variant="secondary-gray"
          size="md"
          @click="addTopLevelCriterion"
        >
          <template #icon-left><Plus :size="15" /></template>
          Add Criterion
        </BaseButton>
      </div>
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
  flex-wrap: wrap;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tab-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-card,
.repeater-section-card {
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
  align-items: start;
}

.repeater-section-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.repeater-heading-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.repeater-section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
}

.repeater-section-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  color: var(--alias-color-text-tertiary);
}

.repeater-stats-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.repeater-stat-box {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-lg);
  padding: 6px 12px;
}

.repeater-stat-label {
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
  color: var(--alias-color-text-tertiary);
}

.repeater-stat-value {
  font-size: var(--qmt-font-size-sm);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
}

/* Stacked Card Repeater (Matching HR EmployeeCreate Address Section) */
.repeater-cards-stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.repeater-item-card {
  display: flex;
  flex-direction: column;
  gap: 18px;
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-xl);
  padding: 22px 24px;
  transition: border-color 0.15s ease;
}

.repeater-item-card:hover {
  border-color: var(--alias-color-border-primary);
}

.repeater-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.repeater-card-badges {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.repeater-index-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  background-color: var(--alias-color-background-info-subtle);
  color: var(--alias-color-text-info);
  font-size: var(--qmt-font-size-xs);
  font-weight: 600;
  line-height: 16px;
}

.repeater-card-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.repeater-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}

.repeater-children-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-left: 20px;
  border-left: 2px solid var(--alias-color-border-subtle);
}

.repeater-child-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  background-color: var(--alias-color-background-primary);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-xl);
  padding: 18px 20px;
}

.repeater-footer-actions {
  display: flex;
  align-items: center;
  justify-content: flex-start;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 960px) {
  .form-grid-3,
  .repeater-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3,
  .repeater-grid-3 {
    grid-template-columns: 1fr;
  }

  .repeater-children-stack {
    padding-left: 12px;
  }
}
</style>
