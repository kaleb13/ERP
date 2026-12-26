<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Layers, Lock, Plus, Sliders, Trash2 } from 'lucide-vue-next';
import AppBreadcrumb, {
  type BreadcrumbItem
} from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseButton from '../../components/common/ui/BaseButton.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import {
  orderParentChildRows,
  hasChildHierarchyRows,
  getCycleSafeParentOptions,
  normalizeParentKey,
  computeTwoLevelEffectiveShare
} from '../../components/common/tables/hierarchyRows';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  evaluationSchemesStore,
  evaluationSchemeComponentsStore,
  performanceFrameworksStore,
  pmsEntitiesCatalog,
  periodTypeOptions,
  evaluatorSourceOptions,
  evaluationSubjectOptions,
  evaluationComponentTypeOptions,
  componentMissingRuleOptions,
  componentTypeRequiresCriteriaSet,
  subjectSupportsPersonalSignature,
  evaluatorSourceUsesHumanRaters,
  evaluatorSourceAllowsAnonymity,
  getExistingDefaultSchemeForSubject,
  getSchemeFrameworkScoreMax,
  getSchemePeriodDisplay,
  getSchemeRatingLevelSetDisplay,
  isEvaluationSchemeLocked,
  getFrameworkScopedRatingLevelSetOptions,
  getCompatibleCriteriaSetOptions,
  getSchemeComponentsOrdered,
  formatComponentDisplayLabel,
  createDefaultSchemeComponentDraftRow,
  isSchemeComponentDraftBlank,
  mintEvaluationSchemeCode,
  nextEvaluationSchemeId,
  nextEvaluationSchemeComponentId,
  type EvaluationSubject,
  type EvaluationComponentType,
  type ComponentMissingRule,
  type EvaluatorSource,
  type PerformancePeriodType,
  type SchemeComponentDraftRow
} from './evaluationSchemeData';
import { isFrameworkVersionLocked } from './performanceFrameworkData';
import { fieldProblems, focusProblemTarget, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null && Number.isFinite(editId.value));
const existingScheme = computed(() =>
  isEditMode.value
    ? evaluationSchemesStore.value.find((s) => s.id === editId.value) ?? null
    : null
);

const isLockedScheme = computed(() => {
  if (isEditMode.value && existingScheme.value) {
    return isEvaluationSchemeLocked(existingScheme.value);
  }
  return false;
});

const isSaved = ref(false);
const isHydrating = ref(false);
const hasAttemptedSave = ref(false);

type FormTabId = 'details' | 'components';
const activeTab = ref<FormTabId>('details');

const form = reactive({
  entity_id: '',
  name: '',
  performance_framework_id: '',
  subject_lookup_value_id: '' as EvaluationSubject | '',
  evaluation_period_type_lookup_value_id: '' as PerformancePeriodType | '',
  rating_level_set_id: '',
  is_default: false,
  requires_subject_signature: true
});

const fieldErrors = reactive<Record<string, string>>({});

function clearFieldError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

const componentRows = ref<SchemeComponentDraftRow[]>([]);

function cloneComponentRows(rows: SchemeComponentDraftRow[]): SchemeComponentDraftRow[] {
  return rows.map((r) => ({ ...r }));
}

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    componentRows: cloneComponentRows(componentRows.value)
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    componentRows.value = cloneComponentRows(snap.componentRows);
  },
  onAfterUndo: () => {
    hasAttemptedSave.value = false;
    clearProblems();
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

function hydrateForEdit() {
  if (!isEditMode.value || !existingScheme.value) {
    isSaved.value = false;
    return;
  }
  isHydrating.value = true;
  hasAttemptedSave.value = false;
  const s = existingScheme.value;
  form.entity_id = s.entity_id !== null ? String(s.entity_id) : '';
  form.name = s.name;
  form.performance_framework_id = String(s.performance_framework_id);
  form.subject_lookup_value_id = s.subject_lookup_value_id;
  form.evaluation_period_type_lookup_value_id = s.evaluation_period_type_lookup_value_id ?? '';
  form.rating_level_set_id = s.rating_level_set_id !== null ? String(s.rating_level_set_id) : '';
  form.is_default = s.is_default;
  form.requires_subject_signature = s.requires_subject_signature;

  const comps = getSchemeComponentsOrdered(s.id);
  const locked = isEvaluationSchemeLocked(s);
  componentRows.value =
    comps.length > 0
      ? comps.map((c) => ({
          id: c.id,
          uuid: c.uuid,
          parent_id: c.parent_id !== null ? String(c.parent_id) : '',
          component_type_lookup_value_id: c.component_type_lookup_value_id,
          evaluator_source_lookup_value_id: c.evaluator_source_lookup_value_id,
          evaluation_criteria_set_id:
            c.evaluation_criteria_set_id !== null ? String(c.evaluation_criteria_set_id) : '',
          weight_percent: c.weight_percent,
          min_evaluators: c.min_evaluators !== null ? c.min_evaluators : '',
          is_anonymous: c.is_anonymous,
          missing_rule_lookup_value_id: c.missing_rule_lookup_value_id,
          state: c.state,
          effective_share_summary: '—',
          rater_policy_summary: '—'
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

watch(existingScheme, hydrateForEdit, { immediate: true });

onMounted(() => {
  if (route.query.tab === 'components') {
    activeTab.value = 'components';
  }
  if (route.query.add === '1' && !isLockedScheme.value) {
    const hasEmptyRow = componentRows.value.some((r) => isSchemeComponentDraftBlank(r));
    if (!hasEmptyRow) {
      componentRows.value = [...componentRows.value, createDefaultSchemeComponentDraftRow()];
    }
  }
  if (isEditMode.value) return;
  if (route.query.entity_id) form.entity_id = String(route.query.entity_id);
  if (route.query.name) form.name = String(route.query.name);
  if (route.query.performance_framework_id) {
    form.performance_framework_id = String(route.query.performance_framework_id);
  }
  if (route.query.subject) {
    form.subject_lookup_value_id = String(route.query.subject) as EvaluationSubject;
  }
  if (route.query.is_default !== undefined) {
    form.is_default = route.query.is_default === 'true';
  }
  if (route.query.requires_subject_signature !== undefined) {
    form.requires_subject_signature = route.query.requires_subject_signature !== 'false';
  }
});

watch(
  () => form.performance_framework_id,
  (nextFw) => {
    if (isHydrating.value || isLockedScheme.value) return;
    // 1. Reset rating_level_set_id when switching frameworks
    if (form.rating_level_set_id) {
      const allowedSets = getFrameworkScopedRatingLevelSetOptions(nextFw);
      if (!allowedSets.some((o) => o.value === form.rating_level_set_id)) {
        form.rating_level_set_id = '';
      }
    }
    // 2. Clear any component evaluation_criteria_set_id pinned to a different framework
    for (const row of componentRows.value) {
      if (!row.evaluation_criteria_set_id) continue;
      const allowedCritSets = getCompatibleCriteriaSetOptions(
        nextFw,
        row.component_type_lookup_value_id
      );
      if (!allowedCritSets.some((o) => o.value === row.evaluation_criteria_set_id)) {
        row.evaluation_criteria_set_id = '';
      }
    }
  }
);

watch(
  () => form.subject_lookup_value_id,
  (nextSubj) => {
    if (isHydrating.value || isLockedScheme.value || !nextSubj) return;
    if (!subjectSupportsPersonalSignature(nextSubj)) {
      form.requires_subject_signature = false;
    } else if (!isEditMode.value) {
      form.requires_subject_signature = true;
    }
  }
);

watch(
  [form, componentRows],
  () => {
    if (isHydrating.value || isLockedScheme.value) return;
    isSaved.value = false;
  },
  { deep: true }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  if (isEditMode.value && existingScheme.value) {
    return [
      { label: 'Evaluation Schemes', to: '/pms/evaluation-schemes' },
      { label: existingScheme.value.name, to: `/pms/evaluation-schemes/${existingScheme.value.id}` },
      { label: 'Edit Evaluation Scheme' }
    ];
  }
  return [
    { label: 'Evaluation Schemes', to: '/pms/evaluation-schemes' },
    { label: 'Create Evaluation Scheme' }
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

const frameworkOptions = computed(() =>
  performanceFrameworksStore.value
    .filter(
      (f) =>
        f.state === 'active' &&
        (!isFrameworkVersionLocked(f) || String(f.id) === form.performance_framework_id)
    )
    .map((f) => ({ value: String(f.id), label: `${f.name} (v${f.version})` }))
);

const scopedRatingLevelSetOptions = computed(() =>
  getFrameworkScopedRatingLevelSetOptions(form.performance_framework_id)
);

function getCriteriaSetOptionsForCard(row: SchemeComponentDraftRow) {
  return getCompatibleCriteriaSetOptions(
    form.performance_framework_id,
    row.component_type_lookup_value_id
  );
}

const supportsPersonalSignature = computed(() =>
  subjectSupportsPersonalSignature(form.subject_lookup_value_id)
);

const existingDefaultForSubject = computed(() =>
  getExistingDefaultSchemeForSubject(
    form.performance_framework_id,
    form.subject_lookup_value_id,
    existingScheme.value?.id
  )
);

const defaultSchemeDescription = computed(() => {
  if (form.is_default && existingDefaultForSubject.value) {
    return `Will replace "${existingDefaultForSubject.value.code}" as default scheme for this subject. Use EvaluationSchemeScope to route non-default schemes by unit, position, or category.`;
  }
  return 'Selected automatically for this subject unless an EvaluationSchemeScope rule overrides it.';
});

const signatureCheckboxDescription = computed(() => {
  if (form.subject_lookup_value_id && !supportsPersonalSignature.value) {
    return 'Applies only to Employee and Unit Leader personal appraisals; institutional subjects approve via ScorecardEvaluation.';
  }
  return 'Evaluated person must sign to agree or record a disagreement reason before appraisal closure and appeal clocks begin.';
});

const periodFieldHint = computed(() => {
  if (form.evaluation_period_type_lookup_value_id) return '';
  return getSchemePeriodDisplay(null, form.performance_framework_id);
});

const ratingLevelSetFieldHint = computed(() => {
  if (!form.performance_framework_id) return 'Select Framework first';
  if (form.rating_level_set_id) return '';
  return getSchemeRatingLevelSetDisplay(null, form.performance_framework_id);
});

const targetScoreMax = computed(() =>
  getSchemeFrameworkScoreMax(form.performance_framework_id)
);

const filledComponents = computed(() =>
  componentRows.value.filter((r) => !isSchemeComponentDraftBlank(r))
);

const activeFilledComponents = computed(() =>
  filledComponents.value.filter((r) => r.state !== 'inactive')
);

const topLevelActiveComponents = computed(() =>
  activeFilledComponents.value.filter((r) => !normalizeParentKey(r.parent_id))
);

const topLevelWeightTotal = computed(() => {
  const sum = topLevelActiveComponents.value.reduce(
    (acc, r) => acc + (Number(r.weight_percent) || 0),
    0
  );
  return Math.round(sum * 100) / 100;
});

const topLevelComponentCards = computed(() => {
  const validIds = new Set(componentRows.value.map((r) => String(r.id)));
  return componentRows.value.filter((r) => {
    const pk = normalizeParentKey(r.parent_id);
    return !pk || !validIds.has(pk);
  });
});

function getBlockChildrenForParent(parentId: number | string): SchemeComponentDraftRow[] {
  const key = String(parentId);
  return componentRows.value.filter((r) => normalizeParentKey(r.parent_id) === key);
}

function isGroupingBlockCard(row: SchemeComponentDraftRow): boolean {
  return getBlockChildrenForParent(row.id).length > 0;
}

function getChildEffectiveShareBadge(row: SchemeComponentDraftRow): string {
  const eff = computeTwoLevelEffectiveShare(row, activeFilledComponents.value);
  if (eff === null || eff <= 0) return '';
  return `Effective Share: ${eff.toFixed(2)}%`;
}

function rowUsesHumanRaters(row: SchemeComponentDraftRow): boolean {
  if (isGroupingBlockCard(row)) return false;
  return evaluatorSourceUsesHumanRaters(row.evaluator_source_lookup_value_id);
}

function rowAllowsAnonymity(row: SchemeComponentDraftRow): boolean {
  if (isGroupingBlockCard(row)) return false;
  return evaluatorSourceAllowsAnonymity(row.evaluator_source_lookup_value_id);
}

watch(
  componentRows,
  () => {
    for (const row of componentRows.value) {
      // 1. Hide & clear evaluation_criteria_set_id when component_type does not use a criteria set,
      //    or when switching component_type invalidates the selected criteria set's use category.
      if (row.component_type_lookup_value_id) {
        if (!componentTypeRequiresCriteriaSet(row.component_type_lookup_value_id)) {
          if (row.evaluation_criteria_set_id !== '') {
            row.evaluation_criteria_set_id = '';
          }
        } else if (row.evaluation_criteria_set_id !== '') {
          const allowedSets = getCompatibleCriteriaSetOptions(
            form.performance_framework_id,
            row.component_type_lookup_value_id
          );
          if (!allowedSets.some((o) => o.value === row.evaluation_criteria_set_id)) {
            row.evaluation_criteria_set_id = '';
          }
        }
      }

      // 2. Grouping blocks & system-computed components carry no human rater pool -> clear hidden fields
      const isBlock = getBlockChildrenForParent(row.id).length > 0;
      if (isBlock) {
        if (!row.evaluator_source_lookup_value_id) {
          row.evaluator_source_lookup_value_id = 'system';
        }
        if (row.min_evaluators !== '') row.min_evaluators = '';
        if (row.is_anonymous) row.is_anonymous = false;
      } else if (row.evaluator_source_lookup_value_id === 'system') {
        if (row.min_evaluators !== '') row.min_evaluators = '';
        if (row.is_anonymous) row.is_anonymous = false;
        if (row.missing_rule_lookup_value_id !== 'block') {
          row.missing_rule_lookup_value_id = 'block';
        }
      } else {
        // 3. Self & immediate supervisor raters cannot be anonymous
        if (
          row.evaluator_source_lookup_value_id &&
          !evaluatorSourceAllowsAnonymity(row.evaluator_source_lookup_value_id) &&
          row.is_anonymous
        ) {
          row.is_anonymous = false;
        }
        // Self-evaluation has at most 1 rater (the subject)
        if (
          row.evaluator_source_lookup_value_id === 'self' &&
          String(row.min_evaluators ?? '').trim() !== '' &&
          Number(row.min_evaluators) > 1
        ) {
          row.min_evaluators = 1;
        }
      }
    }

    const ordered = orderParentChildRows(componentRows.value);
    const sameOrder =
      ordered.length === componentRows.value.length &&
      ordered.every((item, idx) => item.id === componentRows.value[idx]?.id);
    if (!sameOrder) {
      componentRows.value = ordered;
    }
  },
  { immediate: true, deep: true }
);

const formTabs = computed<TabItem<FormTabId>[]>(() => [
  { id: 'details', label: 'Details', icon: Sliders },
  {
    id: 'components',
    label: 'Components',
    icon: Layers,
    count: filledComponents.value.length
  }
]);

const topWeightMismatchAlert = computed<{ title: string; description: string } | null>(() => {
  if (filledComponents.value.length === 0) return null;

  for (const block of topLevelActiveComponents.value) {
    if (!hasChildHierarchyRows(block.id, activeFilledComponents.value)) continue;
    const activeKids = activeFilledComponents.value.filter(
      (k) => normalizeParentKey(k.parent_id) === String(block.id)
    );
    if (activeKids.length < 2) {
      return {
        title: 'Grouping Block Needs 2+ Child Components',
        description: 'A grouping block distributes its share across multiple rater components; add at least 2 child components or keep it as a standalone top-level component.'
      };
    }
  }

  if (hasAttemptedSave.value && Math.abs(topLevelWeightTotal.value - targetScoreMax.value) >= 0.01) {
    return {
      title: `Top-Level Weights Must Sum to ${targetScoreMax.value.toFixed(2)}%`,
      description: `Top-level components currently sum to ${topLevelWeightTotal.value.toFixed(2)}%.`
    };
  }
  return null;
});

function getParentBlockOptionsForCard(row: SchemeComponentDraftRow) {
  return [
    { value: '', label: 'Top-Level Component' },
    ...getCycleSafeParentOptions(
      row.id,
      componentRows.value.filter((r) => !normalizeParentKey(r.parent_id)),
      (r, idx) =>
        r.component_type_lookup_value_id
          ? `Block: ${formatComponentDisplayLabel(r)}`
          : `Component ${idx + 1}`
    )
  ];
}

function addTopLevelComponent() {
  if (isLockedScheme.value) return;
  componentRows.value = [...componentRows.value, createDefaultSchemeComponentDraftRow()];
}

function handleAddBlockChild(parentRow: SchemeComponentDraftRow) {
  if (isLockedScheme.value) return;
  const child = createDefaultSchemeComponentDraftRow(String(parentRow.id));
  if (parentRow.component_type_lookup_value_id) {
    child.component_type_lookup_value_id = parentRow.component_type_lookup_value_id;
  }
  if (parentRow.evaluation_criteria_set_id) {
    child.evaluation_criteria_set_id = parentRow.evaluation_criteria_set_id;
  }
  componentRows.value = orderParentChildRows([...componentRows.value, child]);
}

function removeComponentCard(target: SchemeComponentDraftRow) {
  if (isLockedScheme.value) return;
  const key = String(target.id);
  const remaining = componentRows.value.filter(
    (r) => String(r.id) !== key && normalizeParentKey(r.parent_id) !== key
  );
  componentRows.value =
    remaining.length > 0
      ? orderParentChildRows(remaining)
      : [];
}

function shouldShowCompSaveErr(row: SchemeComponentDraftRow): boolean {
  if (!hasAttemptedSave.value) return false;
  if (!isSchemeComponentDraftBlank(row)) return true;
  return filledComponents.value.length === 0 && componentRows.value[0]?.id === row.id;
}

function hasFilledCompAfter(
  row: SchemeComponentDraftRow,
  col: 'type' | 'source' | 'criteria'
): boolean {
  const hasSource = Boolean(String(row.evaluator_source_lookup_value_id ?? '').trim());
  const hasCrit = Boolean(String(row.evaluation_criteria_set_id ?? '').trim());
  const hasWeight = String(row.weight_percent ?? '').trim() !== '';
  const hasMin = String(row.min_evaluators ?? '').trim() !== '';
  if (col === 'type') return hasSource || hasCrit || hasWeight || hasMin;
  if (col === 'source') return hasCrit || hasWeight || hasMin;
  return hasWeight || hasMin;
}

function getCompTypeError(row: SchemeComponentDraftRow): string | undefined {
  if (isLockedScheme.value) return undefined;
  if (row.component_type_lookup_value_id) return undefined;
  if (hasFilledCompAfter(row, 'type') || shouldShowCompSaveErr(row)) {
    return 'Component type is required';
  }
  return undefined;
}

function getCompSourceError(row: SchemeComponentDraftRow): string | undefined {
  if (isLockedScheme.value) return undefined;
  if (row.evaluator_source_lookup_value_id) {
    // Prevent duplicate identical sibling component slices within the same parent scope
    const pk = normalizeParentKey(row.parent_id);
    const keySig = `${pk}|${row.component_type_lookup_value_id}|${row.evaluator_source_lookup_value_id}|${row.evaluation_criteria_set_id}`;
    if (
      row.component_type_lookup_value_id &&
      !isGroupingBlockCard(row) &&
      filledComponents.value.filter((other) => {
        if (isGroupingBlockCard(other)) return false;
        const otherSig = `${normalizeParentKey(other.parent_id)}|${other.component_type_lookup_value_id}|${other.evaluator_source_lookup_value_id}|${other.evaluation_criteria_set_id}`;
        return otherSig === keySig;
      }).length > 1
    ) {
      return 'Duplicate component + evaluator slice';
    }
    return undefined;
  }
  if (hasFilledCompAfter(row, 'source') || shouldShowCompSaveErr(row)) {
    return 'Evaluator source is required';
  }
  return undefined;
}

function getCompCriteriaSetError(row: SchemeComponentDraftRow): string | undefined {
  if (isLockedScheme.value) return undefined;
  if (!componentTypeRequiresCriteriaSet(row.component_type_lookup_value_id)) return undefined;
  if (hasChildHierarchyRows(row.id, activeFilledComponents.value)) return undefined;
  if (String(row.evaluation_criteria_set_id ?? '').trim()) return undefined;
  if (hasFilledCompAfter(row, 'criteria') || shouldShowCompSaveErr(row)) {
    return 'Criteria set is required';
  }
  return undefined;
}

function getCompWeightError(row: SchemeComponentDraftRow): string | undefined {
  if (isLockedScheme.value) return undefined;
  const raw = String(row.weight_percent ?? '').trim();
  if (raw === '') {
    if (String(row.min_evaluators ?? '').trim() !== '' || shouldShowCompSaveErr(row)) {
      return 'Weight is required';
    }
    return undefined;
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0 || n > 999.99) return 'Enter > 0';
  return undefined;
}

function getCompMinEvaluatorsError(row: SchemeComponentDraftRow): string | undefined {
  if (isLockedScheme.value) return undefined;
  const raw = String(row.min_evaluators ?? '').trim();
  if (raw === '') return undefined;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return 'Enter integer >= 1';
  return undefined;
}

function getCompMissingRuleError(row: SchemeComponentDraftRow): string | undefined {
  if (isLockedScheme.value || !rowUsesHumanRaters(row)) return undefined;
  if (String(row.min_evaluators ?? '').trim() === '' || row.missing_rule_lookup_value_id) {
    return undefined;
  }
  return 'Missing rule is required';
}

function clearForm() {
  if (isLockedScheme.value) return;
  form.entity_id = '';
  form.name = '';
  form.performance_framework_id = '';
  form.subject_lookup_value_id = '';
  form.evaluation_period_type_lookup_value_id = '';
  form.rating_level_set_id = '';
  form.is_default = false;
  form.requires_subject_signature = true;
  componentRows.value = [];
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
  if (!cleanName) errors.name = 'Name is required.';

  if (!form.performance_framework_id) {
    errors.framework = 'Framework is required.';
  } else {
    const fwCheck = Number(form.performance_framework_id);
    const fwRec = performanceFrameworksStore.value.find((f) => f.id === fwCheck);
    if (!isEditMode.value && fwRec && isFrameworkVersionLocked(fwRec)) {
      errors.framework = 'Selected framework version is locked.';
    } else if (
      cleanName &&
      evaluationSchemesStore.value.some(
        (s) =>
          s.id !== existingScheme.value?.id &&
          s.performance_framework_id === fwCheck &&
          s.name.trim().toLowerCase() === cleanName.toLowerCase()
      )
    ) {
      errors.name = 'A scheme with this name already exists in this framework.';
    }
  }
  if (!form.subject_lookup_value_id) errors.subject = 'Subject is required.';

  return errors;
}

/** The name shown on the row's card, e.g. "Block 1", "Component 2" or "Component 1.2". */
function componentCardLabel(row: SchemeComponentDraftRow): string {
  const topIdx = topLevelComponentCards.value.findIndex((r) => r.id === row.id);
  if (topIdx >= 0) return `${isGroupingBlockCard(row) ? 'Block' : 'Component'} ${topIdx + 1}`;
  const parentKey = normalizeParentKey(row.parent_id);
  const parentIdx = topLevelComponentCards.value.findIndex((r) => String(r.id) === parentKey);
  const childIdx = getBlockChildrenForParent(parentKey).findIndex((r) => r.id === row.id);
  return `Component ${parentIdx + 1}.${childIdx + 1}`;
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
        activeTab.value = 'components';
        focusProblemTarget(...targets, '[data-problem="components"]');
      }
    });

  if (filledComponents.value.length === 0) {
    add('components', 'Add at least one component.');
    return problems;
  }

  for (const row of filledComponents.value) {
    const bad = (
      [
        ['type', getCompTypeError(row)],
        ['source', getCompSourceError(row)],
        ['criteria', getCompCriteriaSetError(row)],
        ['weight', getCompWeightError(row)],
        ['min', getCompMinEvaluatorsError(row)],
        ['missing-rule', getCompMissingRuleError(row)]
      ] as Array<[string, string | undefined]>
    ).filter((entry): entry is [string, string] => Boolean(entry[1]));
    if (bad.length === 0) continue;
    const details = bad
      .map(([key, text]) => {
        if (key === 'weight' && text.startsWith('Enter')) return 'enter a weight above 0';
        if (key === 'min') return 'min evaluators must be a whole number of 1 or more';
        return text.charAt(0).toLowerCase() + text.slice(1);
      })
      .join('; ');
    add(
      `component-${row.id}`,
      `${componentCardLabel(row)}: ${details}.`,
      ...bad.map(([key]) => `[data-problem="component-${row.id}-${key}"]`)
    );
  }

  for (const block of topLevelActiveComponents.value) {
    if (!hasChildHierarchyRows(block.id, activeFilledComponents.value)) continue;
    const activeKids = activeFilledComponents.value.filter(
      (k) => normalizeParentKey(k.parent_id) === String(block.id)
    );
    if (activeKids.length < 2) {
      add(
        `block-${block.id}`,
        `${componentCardLabel(block)}: add at least 2 child components.`,
        `[data-problem="component-${block.id}-type"]`
      );
    }
  }

  if (Math.abs(topLevelWeightTotal.value - targetScoreMax.value) >= 0.01) {
    add(
      'components-total',
      `Top-level weights must total ${targetScoreMax.value.toFixed(2)}%, now ${topLevelWeightTotal.value.toFixed(2)}%.`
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
  activeTab.value = Object.keys(fieldErrors).length > 0 ? 'details' : 'components';
  return false;
}

function handleSave() {
  if (isLockedScheme.value) {
    toast.error('Schemes belonging to a locked framework version are read-only.');
    return;
  }
  if (!validate()) return;

  const fwId = Number(form.performance_framework_id);
  const subj = form.subject_lookup_value_id as EvaluationSubject;
  const effectiveSigns =
    subjectSupportsPersonalSignature(subj) && form.requires_subject_signature;
  const entityId = form.entity_id ? Number(form.entity_id) : null;
  const periodType = form.evaluation_period_type_lookup_value_id
    ? (form.evaluation_period_type_lookup_value_id as PerformancePeriodType)
    : null;
  const rlsId = form.rating_level_set_id ? Number(form.rating_level_set_id) : null;
  let savedSchemeId: number;

  if (form.is_default) {
    for (const other of evaluationSchemesStore.value) {
      if (
        other.id !== existingScheme.value?.id &&
        other.performance_framework_id === fwId &&
        other.subject_lookup_value_id === subj
      ) {
        other.is_default = false;
      }
    }
  }

  if (isEditMode.value && existingScheme.value) {
    existingScheme.value.entity_id = entityId;
    existingScheme.value.performance_framework_id = fwId;
    existingScheme.value.name = form.name.trim();
    existingScheme.value.subject_lookup_value_id = subj;
    existingScheme.value.evaluation_period_type_lookup_value_id = periodType;
    existingScheme.value.rating_level_set_id = rlsId;
    existingScheme.value.is_default = form.is_default;
    existingScheme.value.requires_subject_signature = effectiveSigns;
    savedSchemeId = existingScheme.value.id;
  } else {
    savedSchemeId = nextEvaluationSchemeId();
    const mintedCode = mintEvaluationSchemeCode(form.name, fwId);
    evaluationSchemesStore.value.unshift({
      id: savedSchemeId,
      uuid: `es-${savedSchemeId}`,
      performance_framework_id: fwId,
      code: mintedCode,
      name: form.name.trim(),
      subject_lookup_value_id: subj,
      entity_id: entityId,
      is_default: form.is_default,
      requires_subject_signature: effectiveSigns,
      evaluation_period_type_lookup_value_id: periodType,
      rating_level_set_id: rlsId,
      status_lookup_value_id: 'PENDING',
      user_id: 1,
      state: 'active'
    });
  }

  evaluationSchemeComponentsStore.value = evaluationSchemeComponentsStore.value.filter(
    (c) => c.evaluation_scheme_id !== savedSchemeId
  );
  const ordered = orderParentChildRows(filledComponents.value);
  const idMap = new Map<string, number>();
  let nextId = nextEvaluationSchemeComponentId();

  for (const row of ordered) {
    idMap.set(String(row.id), nextId);
    nextId += 1;
  }

  ordered.forEach((row, idx) => {
    const persistedId = idMap.get(String(row.id))!;
    const pk = normalizeParentKey(row.parent_id);
    const persistedParentId = pk && idMap.has(pk) ? idMap.get(pk)! : null;
    const isBlock = filledComponents.value.some(
      (other) => normalizeParentKey(other.parent_id) === String(row.id)
    );
    const usesHuman = !isBlock && evaluatorSourceUsesHumanRaters(row.evaluator_source_lookup_value_id);
    const allowsAnon = !isBlock && evaluatorSourceAllowsAnonymity(row.evaluator_source_lookup_value_id);
    const rawMin = String(row.min_evaluators ?? '').trim();
    const needsCriteriaSet = componentTypeRequiresCriteriaSet(row.component_type_lookup_value_id);

    evaluationSchemeComponentsStore.value.push({
      id: persistedId,
      uuid: row.uuid || `esc-${savedSchemeId}-${persistedId}`,
      evaluation_scheme_id: savedSchemeId,
      parent_id: persistedParentId,
      component_type_lookup_value_id:
        row.component_type_lookup_value_id as EvaluationComponentType,
      evaluator_source_lookup_value_id:
        (row.evaluator_source_lookup_value_id as EvaluatorSource) || 'system',
      evaluation_criteria_set_id:
        needsCriteriaSet && row.evaluation_criteria_set_id
          ? Number(row.evaluation_criteria_set_id)
          : null,
      weight_percent: Math.round(Number(row.weight_percent) * 100) / 100,
      min_evaluators: usesHuman && rawMin !== '' ? Number(rawMin) : null,
      is_anonymous: allowsAnon ? Boolean(row.is_anonymous) : false,
      missing_rule_lookup_value_id: usesHuman
        ? ((row.missing_rule_lookup_value_id as ComponentMissingRule) || 'block')
        : 'block',
      order: idx + 1,
      state: row.state || 'active'
    });
  });

  isSaved.value = true;
  toast.success(
    isEditMode.value ? 'Evaluation scheme updated.' : 'Evaluation scheme created.'
  );
  router.push('/pms/evaluation-schemes');
}
</script>

<template>
  <div class="create-page">
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge v-if="isLockedScheme" color="blue" size="sm">
            <template #icon-left><Lock :size="12" /></template>
            Locked Scheme
          </BaseBadge>
          <SaveStateBadge v-else :isSaved="isSaved" :isDraft="false" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <FormClearUndoButton
          v-if="!isLockedScheme"
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <BaseTooltip
          v-if="isLockedScheme"
          text="Owning framework version is locked — issue a new framework version to modify schemes."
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
          v-if="isLockedScheme"
          type="subtle"
          status="info"
          title="Locked by Owning Framework Version"
          description="Period scorecards already exist on this scheme's framework version. Issue a new framework version to modify scheme rules or component shares."
        />

        <div class="form-grid-3">
          <FormEntitySelect
            v-model="form.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            :clearable="true"
            :disabled="isLockedScheme"
            :teleport="true"
          />

          <FormInput
            v-model="form.name"
            label="Name"
            placeholder=""
            required
            :disabled="isLockedScheme"
            :error="fieldErrors.name"
            data-problem="name"
            @update:model-value="clearFieldError('name')"
          />

          <FormSelect
            v-model="form.performance_framework_id"
            label="Framework"
            placeholder="Select Framework"
            :options="frameworkOptions"
            required
            :disabled="isLockedScheme"
            :error="fieldErrors.framework"
            data-problem="framework"
            :teleport="true"
            @update:model-value="clearFieldError('framework')"
          />

          <FormSelect
            v-model="form.subject_lookup_value_id"
            label="Subject"
            placeholder="Select Subject"
            :options="evaluationSubjectOptions"
            required
            :disabled="isLockedScheme"
            :error="fieldErrors.subject"
            data-problem="subject"
            :teleport="true"
            @update:model-value="clearFieldError('subject')"
          />

          <FormSelect
            v-model="form.evaluation_period_type_lookup_value_id"
            label="Period"
            placeholder="Select Period"
            :options="periodTypeOptions"
            :clearable="true"
            :disabled="isLockedScheme"
            :hint="periodFieldHint"
            :teleport="true"
          />

          <FormSelect
            v-model="form.rating_level_set_id"
            label="Rating Level Set"
            placeholder="Select Set"
            :options="scopedRatingLevelSetOptions"
            :clearable="true"
            :disabled="isLockedScheme || !form.performance_framework_id"
            :hint="ratingLevelSetFieldHint"
            :teleport="true"
          />
        </div>

        <div class="checkbox-grid-2">
          <FormCheckbox
            v-model="form.is_default"
            label="Default Scheme"
            :description="defaultSchemeDescription"
            :disabled="isLockedScheme"
          />
          <FormCheckbox
            v-model="form.requires_subject_signature"
            label="Requires Signature"
            :description="signatureCheckboxDescription"
            :disabled="isLockedScheme || (Boolean(form.subject_lookup_value_id) && !supportsPersonalSignature)"
          />
        </div>
      </section>
    </div>

    <!-- Tab 2: Components — Clean HR EmployeeCreate Stacked Card Repeater -->
    <section v-else class="repeater-section-card" data-problem="components">
      <div class="repeater-section-header">
        <div class="repeater-heading-group">
          <h3 class="repeater-section-title">Components</h3>
          <p class="repeater-section-subtitle">
            Top-level components sum to framework score_max ({{ targetScoreMax.toFixed(2) }}%); child rows inside a grouping block split block weight proportionally.
          </p>
        </div>
        <div class="repeater-stats-group">
          <div class="repeater-stat-box">
            <span class="repeater-stat-label">Components</span>
            <span class="repeater-stat-value tabular-nums">{{ filledComponents.length }}</span>
          </div>
          <div class="repeater-stat-box">
            <span class="repeater-stat-label">Top-Level Sum</span>
            <span class="repeater-stat-value tabular-nums">
              {{ topLevelWeightTotal.toFixed(2) }}% / {{ targetScoreMax.toFixed(2) }}%
            </span>
          </div>
        </div>
      </div>

      <BaseAlert
        v-if="isLockedScheme"
        type="subtle"
        status="info"
        title="Locked by Owning Framework Version"
        description="Period scorecards already exist on this scheme's framework version. Issue a new framework version to modify components."
      />

      <BaseAlert
        v-if="topWeightMismatchAlert"
        type="subtle"
        status="warning"
        :title="topWeightMismatchAlert.title"
        :description="topWeightMismatchAlert.description"
      />

      <div class="repeater-cards-stack">
        <div
          v-for="(topCard, topIdx) in topLevelComponentCards"
          :key="topCard.id"
          class="repeater-item-card"
        >
          <div class="repeater-card-header">
            <div class="repeater-card-badges">
              <span class="repeater-index-pill tabular-nums">
                {{ isGroupingBlockCard(topCard) ? `Block ${topIdx + 1}` : `Component ${topIdx + 1}` }}
              </span>
              <BaseBadge
                v-if="isGroupingBlockCard(topCard)"
                color="indigo"
                size="sm"
                rounded="pill"
              >
                Grouping Block
              </BaseBadge>
            </div>

            <div v-if="!isLockedScheme" class="repeater-card-actions">
              <BaseButton
                type="button"
                variant="secondary-gray"
                size="md"
                @click="handleAddBlockChild(topCard)"
              >
                <template #icon-left><Plus :size="14" /></template>
                Add Block Child
              </BaseButton>
              <BaseButton
                v-if="componentRows.length > 1"
                type="button"
                variant="tertiary-gray"
                size="md"
                :iconOnly="true"
                title="Remove component"
                @click="removeComponentCard(topCard)"
              >
                <Trash2 :size="15" />
              </BaseButton>
            </div>
          </div>

          <div class="repeater-grid-3">
            <FormSelect
              v-model="topCard.parent_id"
              label="Parent Block"
              placeholder="Select Block"
              :options="getParentBlockOptionsForCard(topCard)"
              :disabled="isLockedScheme || isGroupingBlockCard(topCard)"
              :teleport="true"
            />

            <FormSelect
              v-model="topCard.component_type_lookup_value_id"
              label="Component Type"
              placeholder="Select Type"
              :options="evaluationComponentTypeOptions"
              required
              :disabled="isLockedScheme"
              :error="getCompTypeError(topCard)"
              :data-problem="`component-${topCard.id}-type`"
              :teleport="true"
            />

            <FormSelect
              v-if="!isGroupingBlockCard(topCard)"
              v-model="topCard.evaluator_source_lookup_value_id"
              label="Evaluator Source"
              placeholder="Select Source"
              :options="evaluatorSourceOptions"
              required
              :disabled="isLockedScheme"
              :error="getCompSourceError(topCard)"
              :data-problem="`component-${topCard.id}-source`"
              :teleport="true"
            />

            <FormSelect
              v-if="componentTypeRequiresCriteriaSet(topCard.component_type_lookup_value_id)"
              v-model="topCard.evaluation_criteria_set_id"
              label="Criteria Set"
              placeholder="Select Set"
              :options="getCriteriaSetOptionsForCard(topCard)"
              :required="!isGroupingBlockCard(topCard)"
              :disabled="isLockedScheme"
              :error="getCompCriteriaSetError(topCard)"
              :data-problem="`component-${topCard.id}-criteria`"
              :teleport="true"
            />

            <FormInput
              v-model="topCard.weight_percent"
              type="number"
              :min="0.01"
              :max="targetScoreMax"
              :step="1"
              :label="isGroupingBlockCard(topCard) ? 'Block Share (%)' : 'Weight (%)'"
              placeholder=""
              required
              :disabled="isLockedScheme"
              :error="getCompWeightError(topCard)"
              :data-problem="`component-${topCard.id}-weight`"
            />

            <FormInput
              v-if="rowUsesHumanRaters(topCard)"
              v-model="topCard.min_evaluators"
              type="number"
              :min="1"
              :max="topCard.evaluator_source_lookup_value_id === 'self' ? 1 : 999"
              :step="1"
              label="Min Evaluators"
              placeholder=""
              :disabled="isLockedScheme"
              :error="getCompMinEvaluatorsError(topCard)"
              :data-problem="`component-${topCard.id}-min`"
            />

            <FormSelect
              v-if="rowUsesHumanRaters(topCard)"
              v-model="topCard.missing_rule_lookup_value_id"
              label="Missing Rule"
              placeholder="Select Rule"
              :options="componentMissingRuleOptions"
              :required="String(topCard.min_evaluators ?? '').trim() !== ''"
              :error="getCompMissingRuleError(topCard)"
              :data-problem="`component-${topCard.id}-missing-rule`"
              :hint="
                String(topCard.min_evaluators ?? '').trim() !== ''
                  ? `Fallback if fewer than ${topCard.min_evaluators} rater(s) submit`
                  : ''
              "
              :disabled="isLockedScheme"
              :teleport="true"
            />
          </div>

          <FormCheckbox
            v-if="rowUsesHumanRaters(topCard)"
            v-model="topCard.is_anonymous"
            label="Anonymous Raters"
            :description="
              rowAllowsAnonymity(topCard)
                ? 'Conceals individual evaluator identities from the subject while aggregating ratings.'
                : 'Anonymity applies only to multi-rater or external pools (peer, subordinate, committee, team, stakeholder).'
            "
            :disabled="isLockedScheme || !rowAllowsAnonymity(topCard)"
          />

          <!-- Indented Block Child Cards Stack -->
          <div
            v-if="getBlockChildrenForParent(topCard.id).length > 0"
            class="repeater-children-stack"
          >
            <div
              v-for="(childCard, childIdx) in getBlockChildrenForParent(topCard.id)"
              :key="childCard.id"
              class="repeater-child-card"
            >
              <div class="repeater-card-header">
                <div class="repeater-card-badges">
                  <span class="repeater-index-pill tabular-nums">
                    Component {{ topIdx + 1 }}.{{ childIdx + 1 }}
                  </span>
                  <BaseBadge
                    v-if="getChildEffectiveShareBadge(childCard)"
                    color="blue"
                    size="sm"
                    rounded="pill"
                  >
                    {{ getChildEffectiveShareBadge(childCard) }}
                  </BaseBadge>
                </div>

                <div v-if="!isLockedScheme" class="repeater-card-actions">
                  <BaseButton
                    type="button"
                    variant="tertiary-gray"
                    size="md"
                    :iconOnly="true"
                    title="Remove block child"
                    @click="removeComponentCard(childCard)"
                  >
                    <Trash2 :size="15" />
                  </BaseButton>
                </div>
              </div>

              <div class="repeater-grid-3">
                <FormSelect
                  v-model="childCard.parent_id"
                  label="Parent Block"
                  placeholder="Select Block"
                  :options="getParentBlockOptionsForCard(childCard)"
                  :disabled="isLockedScheme"
                  :teleport="true"
                />

                <FormSelect
                  v-model="childCard.component_type_lookup_value_id"
                  label="Component Type"
                  placeholder="Select Type"
                  :options="evaluationComponentTypeOptions"
                  required
                  :disabled="isLockedScheme"
                  :error="getCompTypeError(childCard)"
                  :data-problem="`component-${childCard.id}-type`"
                  :teleport="true"
                />

                <FormSelect
                  v-model="childCard.evaluator_source_lookup_value_id"
                  label="Evaluator Source"
                  placeholder="Select Source"
                  :options="evaluatorSourceOptions"
                  required
                  :disabled="isLockedScheme"
                  :error="getCompSourceError(childCard)"
                  :data-problem="`component-${childCard.id}-source`"
                  :teleport="true"
                />

                <FormSelect
                  v-if="componentTypeRequiresCriteriaSet(childCard.component_type_lookup_value_id)"
                  v-model="childCard.evaluation_criteria_set_id"
                  label="Criteria Set"
                  placeholder="Select Set"
                  :options="getCriteriaSetOptionsForCard(childCard)"
                  required
                  :disabled="isLockedScheme"
                  :error="getCompCriteriaSetError(childCard)"
                  :data-problem="`component-${childCard.id}-criteria`"
                  :teleport="true"
                />

                <FormInput
                  v-model="childCard.weight_percent"
                  type="number"
                  :min="0.01"
                  :max="999.99"
                  :step="1"
                  label="Share in Block"
                  placeholder=""
                  required
                  :disabled="isLockedScheme"
                  :error="getCompWeightError(childCard)"
                  :data-problem="`component-${childCard.id}-weight`"
                />

                <FormInput
                  v-if="rowUsesHumanRaters(childCard)"
                  v-model="childCard.min_evaluators"
                  type="number"
                  :min="1"
                  :max="childCard.evaluator_source_lookup_value_id === 'self' ? 1 : 999"
                  :step="1"
                  label="Min Evaluators"
                  placeholder=""
                  :disabled="isLockedScheme"
                  :error="getCompMinEvaluatorsError(childCard)"
                  :data-problem="`component-${childCard.id}-min`"
                />

                <FormSelect
                  v-if="rowUsesHumanRaters(childCard)"
                  v-model="childCard.missing_rule_lookup_value_id"
                  label="Missing Rule"
                  placeholder="Select Rule"
                  :options="componentMissingRuleOptions"
                  :required="String(childCard.min_evaluators ?? '').trim() !== ''"
                  :error="getCompMissingRuleError(childCard)"
                  :data-problem="`component-${childCard.id}-missing-rule`"
                  :hint="
                    String(childCard.min_evaluators ?? '').trim() !== ''
                      ? `Fallback if fewer than ${childCard.min_evaluators} rater(s) submit`
                      : ''
                  "
                  :disabled="isLockedScheme"
                  :teleport="true"
                />
              </div>

              <FormCheckbox
                v-if="rowUsesHumanRaters(childCard)"
                v-model="childCard.is_anonymous"
                label="Anonymous Raters"
                :description="
                  rowAllowsAnonymity(childCard)
                    ? 'Conceals individual evaluator identities from the subject while aggregating ratings.'
                    : 'Anonymity applies only to multi-rater or external pools (peer, subordinate, committee, team, stakeholder).'
                "
                :disabled="isLockedScheme || !rowAllowsAnonymity(childCard)"
              />
            </div>
          </div>
        </div>
      </div>

      <div v-if="!isLockedScheme" class="repeater-footer-actions">
        <BaseButton
          type="button"
          variant="secondary-gray"
          size="md"
          @click="addTopLevelComponent"
        >
          <template #icon-left><Plus :size="15" /></template>
          Add Component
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

.checkbox-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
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
  .repeater-grid-3,
  .checkbox-grid-2 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3,
  .repeater-grid-3,
  .checkbox-grid-2 {
    grid-template-columns: 1fr;
  }

  .repeater-children-stack {
    padding-left: 12px;
  }
}
</style>
