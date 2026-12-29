<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Layers, Lock, Sliders } from 'lucide-vue-next';
import AppBreadcrumb, {
  type BreadcrumbItem
} from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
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
import DynamicSubTable, {
  type DynamicTableColumn
} from '../../components/common/tables/DynamicSubTable.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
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
  getComponentTypeLabel,
  getEvaluatorSourceLabel,
  createDefaultSchemeComponentDraftRow,
  isSchemeComponentDraftBlank,
  mintEvaluationSchemeCode,
  nextEvaluationSchemeId,
  type EvaluationSubject,
  type EvaluationComponentType,
  type ComponentMissingRule,
  type EvaluatorSource,
  type PerformancePeriodType,
  type SchemeComponentDraftRow
} from './evaluationSchemeData';
import { isFrameworkVersionLocked } from './performanceFrameworkData';
import { recordPmsActivityChange } from './pmsActivityLogData';
import { getSchemeComponentReferenceSummary } from './pmsReferenceGuards';
import { syncChildRows, findRemovedChildRows } from './pmsLineSync';
import { evaluationCriteriaSetsStore } from './evaluationCriteriaSetData';
import { fieldProblems, focusProblemTarget, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmAction } = useConfirmDelete();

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

// ─── Block / sub-row split ───────────────────────────────────────────────────
// A block (a top-level row with sub-rows) owns Component Type and Criteria Set; its sub-rows
// inherit both and own Evaluator Source, Share and the rater fields. Stored records that do
// not fit (saved before this rule, or imported) are flagged and left as stored, never rewritten.

/** Rows nested below a sub-row (3+ levels). Not editable here; saved back exactly as stored. */
const deepRowIds = ref<Set<string>>(new Set());

/**
 * Stored sub-rows whose Component Type or Criteria Set differs from their block's. They are
 * flagged and stay exactly as stored (and editable) until the user aligns them; nothing is
 * aligned on open, so opening and saving a scheme can never wipe a criteria set.
 */
const mismatchedSubRowIds = ref<Set<string>>(new Set());

/** Marks rows nested 3+ levels deep and stored sub-rows that do not match their block. */
function captureStructureGuards() {
  const byId = new Map(componentRows.value.map((r) => [String(r.id), r]));
  const deep = new Set<string>();
  const mismatched = new Set<string>();
  // A block stored without a criteria set takes the one all its sub-rows already share: nothing
  // is lost (the block had none) and those sub-rows then match it instead of being flagged.
  for (const block of componentRows.value) {
    if (normalizeParentKey(block.parent_id) || String(block.evaluation_criteria_set_id ?? '')) continue;
    if (!componentTypeRequiresCriteriaSet(block.component_type_lookup_value_id)) continue;
    const kids = componentRows.value.filter((r) => normalizeParentKey(r.parent_id) === String(block.id));
    const sets = new Set(kids.map((kid) => String(kid.evaluation_criteria_set_id ?? '')));
    const [shared] = [...sets];
    if (
      sets.size === 1 &&
      shared &&
      kids.every((kid) => kid.component_type_lookup_value_id === block.component_type_lookup_value_id)
    ) {
      block.evaluation_criteria_set_id = shared;
    }
  }
  for (const row of componentRows.value) {
    const parent = byId.get(normalizeParentKey(row.parent_id));
    if (!parent) continue;
    if (normalizeParentKey(parent.parent_id) && byId.has(normalizeParentKey(parent.parent_id))) {
      deep.add(String(row.id));
      continue;
    }
    if (
      row.component_type_lookup_value_id !== parent.component_type_lookup_value_id ||
      String(row.evaluation_criteria_set_id ?? '') !== String(parent.evaluation_criteria_set_id ?? '')
    ) {
      mismatched.add(String(row.id));
    }
  }
  deepRowIds.value = deep;
  mismatchedSubRowIds.value = mismatched;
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
    captureStructureGuards();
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

  captureStructureGuards();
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
  () => [form.performance_framework_id, form.entity_id] as const,
  ([nextFw]) => {
    if (isHydrating.value || isLockedScheme.value) return;
    // 1. Reset rating_level_set_id when switching frameworks or owning entity
    if (form.rating_level_set_id) {
      const allowedSets = levelSetOptionsFor(nextFw);
      if (!allowedSets.some((o) => o.value === form.rating_level_set_id)) {
        form.rating_level_set_id = '';
      }
    }
    // 2. Clear any component evaluation_criteria_set_id pinned to a different framework
    for (const row of componentRows.value) {
      if (!row.evaluation_criteria_set_id) continue;
      const allowedCritSets = criteriaSetOptionsFor(nextFw, row.component_type_lookup_value_id);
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

/** Entity that owns the scheme: '' on the form = platform seed (NULL). */
const pickerEntityId = computed<number | null>(() =>
  form.entity_id ? Number(form.entity_id) : null
);

/** Sets already saved on this scheme stay pickable on Edit even if later rejected or re-scoped. */
const savedCriteriaSetIds = computed<number[]>(() =>
  existingScheme.value
    ? getSchemeComponentsOrdered(existingScheme.value.id)
        .map((c) => c.evaluation_criteria_set_id)
        .filter((id): id is number => id !== null)
    : []
);

function levelSetOptionsFor(frameworkId: number | string | null | undefined) {
  return getFrameworkScopedRatingLevelSetOptions(
    frameworkId,
    pickerEntityId.value,
    existingScheme.value?.rating_level_set_id
  );
}

function criteriaSetOptionsFor(
  frameworkId: number | string | null | undefined,
  compType: SchemeComponentDraftRow['component_type_lookup_value_id']
) {
  return getCompatibleCriteriaSetOptions(
    frameworkId,
    compType,
    pickerEntityId.value,
    savedCriteriaSetIds.value
  );
}

const scopedRatingLevelSetOptions = computed(() =>
  levelSetOptionsFor(form.performance_framework_id)
);

function getCriteriaSetOptionsForCard(row: SchemeComponentDraftRow) {
  const options = criteriaSetOptionsFor(form.performance_framework_id, row.component_type_lookup_value_id);
  // A flagged stored sub-row keeps its own set even when the picker would no longer offer it,
  // so it is shown by name instead of as a bare id.
  const current = String(row.evaluation_criteria_set_id ?? '');
  if (current && isMismatchedSubRow(row) && !options.some((o) => o.value === current)) {
    const stored = evaluationCriteriaSetsStore.value.find((s) => String(s.id) === current);
    if (stored) return [...options, { value: current, label: `${stored.name} (${stored.code})` }];
  }
  return options;
}

const supportsPersonalSignature = computed(() =>
  subjectSupportsPersonalSignature(form.subject_lookup_value_id)
);

const existingDefaultForSubject = computed(() =>
  getExistingDefaultSchemeForSubject(
    form.performance_framework_id,
    form.subject_lookup_value_id,
    existingScheme.value?.id,
    pickerEntityId.value
  )
);

const defaultSchemeDescription = computed(() => {
  if (form.is_default && existingDefaultForSubject.value) {
    return `Will replace "${existingDefaultForSubject.value.code}" as the default scheme for this subject and entity. Route other schemes by unit, position, or category in Monitoring Setup.`;
  }
  return 'Used for this subject unless a scheme scope rule in Monitoring Setup picks another scheme.';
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
  return getSchemeRatingLevelSetDisplay(null, form.performance_framework_id).replace(
    'Framework default band set',
    'Framework default'
  );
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

/** Drives the Top-Level Sum pill: neutral while empty, green only when it equals the framework's maximum. */
const topSumGap = computed(() => Math.round((topLevelWeightTotal.value - targetScoreMax.value) * 100) / 100);
const topSumState = computed<'empty' | 'ok' | 'over' | 'under'>(() => {
  if (filledComponents.value.length === 0) return 'empty';
  if (topSumGap.value === 0) return 'ok';
  return topSumGap.value > 0 ? 'over' : 'under';
});
const topSumNote = computed(() => {
  if (topSumState.value === 'over') return `${topSumGap.value.toFixed(2)}% over`;
  if (topSumState.value === 'under') return `${Math.abs(topSumGap.value).toFixed(2)}% short`;
  return '';
});

/** `5 (1 blk)`: every component, with the number of blocks among them (same as the list page). */
const componentCountLabel = computed<number | string>(() => {
  const total = filledComponents.value.length;
  const blocks = filledComponents.value.filter((r) => isGroupingBlockCard(r)).length;
  return blocks > 0 ? `${total} (${blocks} blk)` : total;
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
  // Rows below a sub-row (3+ levels) are outside this form, so they do not turn a sub-row into a block.
  return componentRows.value.filter(
    (r) => normalizeParentKey(r.parent_id) === key && !deepRowIds.value.has(String(r.id))
  );
}

function isGroupingBlockCard(row: SchemeComponentDraftRow): boolean {
  return getBlockChildrenForParent(row.id).length > 0;
}

function getBlockOf(row: SchemeComponentDraftRow): SchemeComponentDraftRow | null {
  const key = normalizeParentKey(row.parent_id);
  if (!key) return null;
  return componentRows.value.find((r) => String(r.id) === key) ?? null;
}

/** A sub-row takes Component Type and Criteria Set from its block (read-only on the sub-row). */
function inheritsFromBlock(row: SchemeComponentDraftRow): boolean {
  return getBlockOf(row) !== null && !isMismatchedSubRow(row);
}

/** A stored sub-row that differs from its block: flagged, kept as stored, editable until aligned. */
function isMismatchedSubRow(row: SchemeComponentDraftRow): boolean {
  return mismatchedSubRowIds.value.has(String(row.id));
}

/** A block splits its weight across raters, so one sub-row is not a split. */
function getBlockSizeIssue(row: SchemeComponentDraftRow): string | undefined {
  if (isLockedScheme.value) return undefined;
  return getBlockChildrenForParent(row.id).length === 1 ? 'Add a 2nd sub-row or remove this one' : undefined;
}

/** A stored block that still carries its own rater settings: they are unused and cleared on Save. */
function getBlockLeftoverWarning(row: SchemeComponentDraftRow): string | undefined {
  if (isLockedScheme.value || !isGroupingBlockCard(row)) return undefined;
  const source = row.evaluator_source_lookup_value_id;
  if (source && source !== 'system') {
    return `Own source (${getEvaluatorSourceLabel(source)}) is unused; Save clears it`;
  }
  return undefined;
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
    // 0. Sub-rows follow their block's Component Type and Criteria Set. A stored sub-row that
    //    differs is left alone until the user aligns it; it then locks like the others.
    for (const row of componentRows.value) {
      const block = getBlockOf(row);
      if (!block || deepRowIds.value.has(String(row.id))) continue;
      const sameType = row.component_type_lookup_value_id === block.component_type_lookup_value_id;
      const sameSet =
        String(row.evaluation_criteria_set_id ?? '') === String(block.evaluation_criteria_set_id ?? '');
      if (mismatchedSubRowIds.value.has(String(row.id))) {
        if (sameType && sameSet) {
          const next = new Set(mismatchedSubRowIds.value);
          next.delete(String(row.id));
          mismatchedSubRowIds.value = next;
        }
        continue;
      }
      if (!sameType) row.component_type_lookup_value_id = block.component_type_lookup_value_id;
      if (!sameSet) row.evaluation_criteria_set_id = block.evaluation_criteria_set_id;
    }

    for (const row of componentRows.value) {
      if (deepRowIds.value.has(String(row.id))) continue;
      // 1. Hide & clear evaluation_criteria_set_id when component_type does not use a criteria set,
      //    or when switching component_type invalidates the selected criteria set's use category.
      //    A flagged (mismatched) stored sub-row is skipped: its criteria set is never cleared for it.
      if (row.component_type_lookup_value_id && !mismatchedSubRowIds.value.has(String(row.id))) {
        if (!componentTypeRequiresCriteriaSet(row.component_type_lookup_value_id)) {
          if (row.evaluation_criteria_set_id !== '') {
            row.evaluation_criteria_set_id = '';
          }
        } else if (row.evaluation_criteria_set_id !== '') {
          const allowedSets = criteriaSetOptionsFor(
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
        // A block has no raters of its own. Leftover settings on a stored block are flagged on
        // the row and cleared on Save, not here.
        if (!row.evaluator_source_lookup_value_id) {
          row.evaluator_source_lookup_value_id = 'system';
        }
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
  { id: 'details', label: 'Evaluation Scheme Detail', icon: Sliders },
  {
    id: 'components',
    label: 'Components',
    icon: Layers,
    count: componentCountLabel.value
  }
]);

const topWeightMismatchAlert = computed<{ title: string; description: string } | null>(() => {
  if (filledComponents.value.length === 0) return null;

  if (deepRowIds.value.size > 0) {
    return {
      title: 'Components Nested Deeper Than 2 Levels',
      description: `${deepRowIds.value.size} stored component(s) sit below a sub-row. This form edits blocks and their sub-rows only, so they are not listed here and are saved back unchanged.`
    };
  }

  if (hasAttemptedSave.value && topSumGap.value !== 0) {
    return {
      title: `Top-Level Sum Must Equal ${targetScoreMax.value.toFixed(2)}%`,
      description: `Top-level components sum to ${topLevelWeightTotal.value.toFixed(2)}%, ${topSumNote.value}. Sub-rows do not count: they share their block's weight.`
    };
  }
  return null;
});

const PARENT_LOCK_HINT = 'Move or remove sub-rows first';

/** The evaluator source a row had before a move turned it into a block, to give back if it stops being one. */
const sourceBeforeBlock = new Map<string, SchemeComponentDraftRow['evaluator_source_lookup_value_id']>();

/** `1 — Plan Achievement`: a block by its type, a plain row by type and evaluator source. */
function parentOptionLabel(row: SchemeComponentDraftRow, number: number): string {
  if (!row.component_type_lookup_value_id) return `${number} — No type yet`;
  const type = getComponentTypeLabel(row.component_type_lookup_value_id);
  const source = row.evaluator_source_lookup_value_id;
  return isGroupingBlockCard(row) || !source || source === 'system'
    ? `${number} — ${type}`
    : `${number} — ${type} (${getEvaluatorSourceLabel(source)})`;
}

/** `None (Top-level)` plus every other top-level row. Two levels only. */
function getParentOptions(row: SchemeComponentDraftRow) {
  const tops = topLevelComponentCards.value;
  return [
    { value: '', label: 'None (Top-level)' },
    ...getCycleSafeParentOptions(row.id, tops, (r) =>
      parentOptionLabel(r, tops.findIndex((top) => top.id === r.id) + 1)
    )
  ];
}

/** A row that has sub-rows cannot become a sub-row itself (that would create a third level). */
function isParentLocked(row: SchemeComponentDraftRow): boolean {
  return getBlockChildrenForParent(row.id).length > 0;
}

/** A new sub-row for the table's add-sub-row button. */
function createBlockChild(parentRow: SchemeComponentDraftRow): SchemeComponentDraftRow {
  const isFirst = getBlockChildrenForParent(parentRow.id).length === 0;
  const child = createDefaultSchemeComponentDraftRow(String(parentRow.id));
  child.component_type_lookup_value_id = parentRow.component_type_lookup_value_id;
  child.evaluation_criteria_set_id = parentRow.evaluation_criteria_set_id;
  if (isFirst) {
    // The block stops being rated itself: its source and rater settings go to the first sub-row,
    // which starts with the whole block (share 100). The block keeps its weight.
    const source = parentRow.evaluator_source_lookup_value_id;
    const handedDown = Boolean(source) && source !== 'system';
    if (handedDown) {
      child.evaluator_source_lookup_value_id = source;
      child.min_evaluators = parentRow.min_evaluators;
      child.is_anonymous = parentRow.is_anonymous;
      child.missing_rule_lookup_value_id = parentRow.missing_rule_lookup_value_id;
    }
    child.weight_percent = 100;
    parentRow.evaluator_source_lookup_value_id = 'system';
    parentRow.min_evaluators = '';
    parentRow.is_anonymous = false;
    parentRow.missing_rule_lookup_value_id = 'block';
    toast.info(
      handedDown
        ? 'Evaluator source and rater settings moved to the first sub-row.'
        : 'This row is now a block: set the evaluator source on each sub-row.'
    );
  }
  return child;
}

/** When a block loses its last sub-row, that sub-row's source and rater settings return to it. */
function handBackToBlock(block: SchemeComponentDraftRow, lastChild: SchemeComponentDraftRow) {
  block.evaluator_source_lookup_value_id = lastChild.evaluator_source_lookup_value_id;
  block.min_evaluators = lastChild.min_evaluators;
  block.is_anonymous = lastChild.is_anonymous;
  block.missing_rule_lookup_value_id = lastChild.missing_rule_lookup_value_id || 'block';
}

/** The table has already removed the rows; a block left without sub-rows is rated itself again. */
function handleRowsRemoved(removed: SchemeComponentDraftRow[]) {
  let handedBack = false;
  for (const block of componentRows.value) {
    const lost = removed.filter((row) => normalizeParentKey(row.parent_id) === String(block.id));
    if (lost.length === 0 || getBlockChildrenForParent(block.id).length > 0) continue;
    handBackToBlock(block, lost[lost.length - 1]);
    handedBack = true;
  }
  if (handedBack) toast.info('Evaluator source and rater settings moved back to the block.');
}

// ─── Components tree table ──────────────────────────────────────────────────

const rowsTable = ref<{ openRow: (index: number) => void } | null>(null);

const isSubRow = (row: SchemeComponentDraftRow) => Boolean(normalizeParentKey(row.parent_id));

/** The table edits blocks and their sub-rows. Rows stored deeper stay out of it and are kept as they are. */
const tableRows = computed<SchemeComponentDraftRow[]>({
  get: () => componentRows.value.filter((row) => !deepRowIds.value.has(String(row.id))),
  set: (rows) => {
    const kept = new Set(rows.map((row) => String(row.id)));
    const deep = componentRows.value.filter(
      (row) => deepRowIds.value.has(String(row.id)) && kept.has(normalizeParentKey(row.parent_id))
    );
    componentRows.value = orderParentChildRows([...rows, ...deep]);
  }
});

/**
 * A sub-row takes its block's type, so its name is that type plus what sets it apart: its evaluator source
 * (`Criteria Rating · Supervisor`). Until a source is picked it shows the type alone.
 */
function getSubRowTypeLabel(row: SchemeComponentDraftRow): string {
  const type = row.component_type_lookup_value_id ? getComponentTypeLabel(row.component_type_lookup_value_id) : '';
  const source = row.evaluator_source_lookup_value_id ? getEvaluatorSourceLabel(row.evaluator_source_lookup_value_id) : '';
  return [type, source].filter(Boolean).join(' · ');
}

const columns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'component_type_lookup_value_id',
    label: 'Component Type',
    type: 'select',
    minWidth: '200px',
    placeholder: 'Select Type',
    options: evaluationComponentTypeOptions,
    rowOptions: (row) =>
      inheritsFromBlock(row as SchemeComponentDraftRow)
        ? [{ value: row.component_type_lookup_value_id, label: getSubRowTypeLabel(row as SchemeComponentDraftRow) }]
        : evaluationComponentTypeOptions,
    disabled: (row) => isLockedScheme.value || inheritsFromBlock(row as SchemeComponentDraftRow),
    disabledTitle: (row) =>
      inheritsFromBlock(row as SchemeComponentDraftRow) ? 'Set on the block' : undefined,
    error: (row) => getCompTypeError(row as SchemeComponentDraftRow)
  },
  ...(tableRows.value.some((row) => componentTypeRequiresCriteriaSet(row.component_type_lookup_value_id))
    ? [
        {
          key: 'evaluation_criteria_set_id',
          label: 'Criteria Set',
          type: 'select' as const,
          minWidth: '190px',
          placeholder: 'Select Set',
          rowOptions: (row: Record<string, any>) => getCriteriaSetOptionsForCard(row as SchemeComponentDraftRow),
          disabled: (row: Record<string, any>) =>
            isLockedScheme.value ||
            !componentTypeRequiresCriteriaSet(row.component_type_lookup_value_id) ||
            inheritsFromBlock(row as SchemeComponentDraftRow),
          disabledTitle: (row: Record<string, any>) =>
            inheritsFromBlock(row as SchemeComponentDraftRow) ? 'Set on the block' : undefined,
          error: (row: Record<string, any>) => getCompCriteriaSetError(row as SchemeComponentDraftRow)
        }
      ]
    : []),
  {
    key: 'parent_id',
    label: 'Parent',
    type: 'custom',
    minWidth: '164px',
    tooltipTitle: 'Parent',
    tooltipDesc: 'None keeps the component at top level. Pick a top-level component to place this one under it as a sub-row of that block.',
    disabled: (row) => isLockedScheme.value || isParentLocked(row as SchemeComponentDraftRow),
    disabledTitle: (row) => (isParentLocked(row as SchemeComponentDraftRow) ? PARENT_LOCK_HINT : undefined)
  },
  {
    key: 'evaluator_source_lookup_value_id',
    label: 'Evaluator Source',
    type: 'select',
    minWidth: '150px',
    placeholder: 'Select Source',
    rowOptions: (row) =>
      isGroupingBlockCard(row as SchemeComponentDraftRow)
        ? [{ value: row.evaluator_source_lookup_value_id, label: 'Set per sub-row' }]
        : evaluatorSourceOptions,
    disabled: (row) => isLockedScheme.value || isGroupingBlockCard(row as SchemeComponentDraftRow),
    error: (row) =>
      isGroupingBlockCard(row as SchemeComponentDraftRow)
        ? hasAttemptedSave.value ? getBlockSizeIssue(row as SchemeComponentDraftRow) : undefined
        : getCompSourceError(row as SchemeComponentDraftRow),
    warning: (row) =>
      isGroupingBlockCard(row as SchemeComponentDraftRow)
        ? getBlockSizeIssue(row as SchemeComponentDraftRow) ??
          getBlockLeftoverWarning(row as SchemeComponentDraftRow)
        : getAnonymityWarning(row as SchemeComponentDraftRow) ??
          getSourceComboWarning(row as SchemeComponentDraftRow)
  },
  ...(tableRows.value.some((row) => rowUsesHumanRaters(row))
    ? [
        {
          key: 'missing_rule_lookup_value_id',
          label: 'Missing Rule',
          type: 'select' as const,
          minWidth: '170px',
          placeholder: 'Select Rule',
          rowOptions: (row: Record<string, any>) =>
            rowUsesHumanRaters(row as SchemeComponentDraftRow) ? componentMissingRuleOptions : [],
          disabled: (row: Record<string, any>) =>
            isLockedScheme.value || !rowUsesHumanRaters(row as SchemeComponentDraftRow),
          error: (row: Record<string, any>) => getCompMissingRuleError(row as SchemeComponentDraftRow)
        }
      ]
    : []),
  {
    key: 'weight_percent',
    label: 'Weight or Share',
    type: 'number',
    minWidth: '152px',
    min: 0.01,
    unit: '%',
    tooltipTitle: 'Weight or Share',
    tooltipDesc: 'Top-level row: its weight toward the total. On a block this is the block weight, split across its sub-rows. Sub-row: its share inside the block; the line below shows its effective share of the result.',
    disabled: () => isLockedScheme.value,
    subtitle: (row) =>
      isSubRow(row as SchemeComponentDraftRow) ? getChildEffectiveShareBadge(row as SchemeComponentDraftRow) : '',
    error: (row) => getCompWeightError(row as SchemeComponentDraftRow)
  }
]);

/**
 * Moves a row between top level and a block by changing `parent_id` only: the row keeps its id,
 * evaluator source, weight (read as a share inside a block) and rater settings. A block keeps its
 * own weight as the block weight; nothing is auto-summed.
 */
async function moveRow(row: SchemeComponentDraftRow, nextParentId: string) {
  if (isLockedScheme.value || isParentLocked(row)) return;
  const fromKey = normalizeParentKey(row.parent_id);
  const toKey = String(nextParentId ?? '');
  if (fromKey === toKey) return;

  const block = toKey ? componentRows.value.find((r) => String(r.id) === toKey) : null;
  // Guards: the target must exist, be another row, and be top-level itself.
  if (toKey && (!block || String(block.id) === String(row.id) || normalizeParentKey(block.parent_id))) return;

  if (block) {
    // Say what the move would overwrite before anything changes.
    const losses: string[] = [];
    const rowType = row.component_type_lookup_value_id;
    const rowSet = String(row.evaluation_criteria_set_id ?? '');
    if (rowType && block.component_type_lookup_value_id && rowType !== block.component_type_lookup_value_id) {
      losses.push(
        `Component Type changes from ${getComponentTypeLabel(rowType)} to ${getComponentTypeLabel(block.component_type_lookup_value_id)}.`
      );
    }
    if (rowSet && rowSet !== String(block.evaluation_criteria_set_id ?? '')) {
      losses.push("Its Criteria Set is replaced by the block's.");
    }
    const blockSource = block.evaluator_source_lookup_value_id;
    const becomesBlock = getBlockChildrenForParent(block.id).length === 0;
    if (becomesBlock && blockSource && blockSource !== 'system' && row.evaluator_source_lookup_value_id) {
      losses.push(
        `${parentOptionLabel(block, 0).replace('0 — ', '')} becomes a block: its own Evaluator Source and rater settings are cleared.`
      );
    }
    if (losses.length > 0) {
      const confirmed = await confirmAction({
        title: 'Move Under This Block?',
        entityType: 'Component',
        entityName: formatComponentDisplayLabel(row),
        message: `A sub-row takes its block's Component Type and Criteria Set. ${losses.join(' ')}`,
        tone: 'warning',
        confirmLabel: 'Move'
      });
      if (!confirmed) return;
    }
    if (becomesBlock) {
      // First sub-row by move: the block gives up its own source and rater settings. Its weight stays.
      if (!row.evaluator_source_lookup_value_id && blockSource !== 'system') {
        row.evaluator_source_lookup_value_id = blockSource;
        row.min_evaluators = block.min_evaluators;
        row.is_anonymous = block.is_anonymous;
        row.missing_rule_lookup_value_id = block.missing_rule_lookup_value_id;
      } else if (blockSource) {
        sourceBeforeBlock.set(String(block.id), blockSource);
      }
      block.evaluator_source_lookup_value_id = 'system';
      block.min_evaluators = '';
      block.is_anonymous = false;
      block.missing_rule_lookup_value_id = 'block';
    }
    // A moved row follows its new block; it is no longer a "stored mismatch" kept as it was.
    if (mismatchedSubRowIds.value.has(String(row.id))) {
      const next = new Set(mismatchedSubRowIds.value);
      next.delete(String(row.id));
      mismatchedSubRowIds.value = next;
    }
  }

  row.parent_id = toKey;

  // A block whose last sub-row left is a plain top-level row again, with its own evaluator source.
  const oldBlock = fromKey ? componentRows.value.find((r) => String(r.id) === fromKey) : null;
  if (oldBlock && getBlockChildrenForParent(oldBlock.id).length === 0) {
    const before = sourceBeforeBlock.get(String(oldBlock.id)) ?? '';
    sourceBeforeBlock.delete(String(oldBlock.id));
    oldBlock.evaluator_source_lookup_value_id = before;
    toast.info(
      'Block Is a Single Row Again',
      before
        ? `${getComponentTypeLabel(oldBlock.component_type_lookup_value_id)} has no sub-rows left. Its evaluator source is ${getEvaluatorSourceLabel(before)} again.`
        : `${getComponentTypeLabel(oldBlock.component_type_lookup_value_id)} has no sub-rows left. Select its evaluator source.`
    );
  }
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
  // An inherited criteria set was not typed on this row, so it does not count as "filled after".
  const hasCrit =
    !inheritsFromBlock(row) && Boolean(String(row.evaluation_criteria_set_id ?? '').trim());
  const hasWeight = String(row.weight_percent ?? '').trim() !== '';
  const hasMin = String(row.min_evaluators ?? '').trim() !== '';
  if (col === 'type') return hasSource || hasCrit || hasWeight || hasMin;
  if (col === 'source') return hasCrit || hasWeight || hasMin;
  return hasWeight || hasMin;
}

function getCompTypeError(row: SchemeComponentDraftRow): string | undefined {
  if (isLockedScheme.value) return undefined;
  if (isMismatchedSubRow(row)) {
    const block = getBlockOf(row);
    if (block && row.component_type_lookup_value_id !== block.component_type_lookup_value_id) {
      return `Must match its block (${getComponentTypeLabel(block.component_type_lookup_value_id)})`;
    }
  }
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
  if (isMismatchedSubRow(row)) {
    const block = getBlockOf(row);
    if (
      block &&
      String(row.evaluation_criteria_set_id ?? '') !== String(block.evaluation_criteria_set_id ?? '')
    ) {
      return "Criteria set must match its block's";
    }
  }
  if (!componentTypeRequiresCriteriaSet(row.component_type_lookup_value_id)) return undefined;
  // A sub-row takes the set from its block, so the block's row carries the error.
  if (inheritsFromBlock(row)) return undefined;
  if (String(row.evaluation_criteria_set_id ?? '').trim()) return undefined;
  if (
    hasFilledCompAfter(row, 'criteria') ||
    shouldShowCompSaveErr(row) ||
    (isGroupingBlockCard(row) && getBlockChildrenForParent(row.id).some((kid) => kid.evaluator_source_lookup_value_id))
  ) {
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
  // Top level: a share of the framework's maximum score. Sub-row: a share inside its block,
  // normalised against its siblings, so any positive value the column (numeric 5,2) can hold.
  const cap = normalizeParentKey(row.parent_id) ? 999.99 : targetScoreMax.value;
  if (!Number.isFinite(n) || n <= 0 || n > cap) return `Enter 0.01 to ${cap.toFixed(2)}`;
  return undefined;
}

/** Fewer than 3 raters lets the subject work out who rated them, so anonymity is not real. */
function getAnonymityWarning(row: SchemeComponentDraftRow): string | undefined {
  if (isLockedScheme.value || !row.is_anonymous || !rowAllowsAnonymity(row)) return undefined;
  const raw = String(row.min_evaluators ?? '').trim();
  if (raw === '') return 'Anonymous: set Min Evaluators to 3 or more';
  if (Number(raw) < 3) return 'Anonymous needs 3 or more evaluators';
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

/** `missing_rule_lookup_value_id` is not nullable in the schema, so a rated row must carry one. */
function getCompMissingRuleError(row: SchemeComponentDraftRow): string | undefined {
  if (isLockedScheme.value || !rowUsesHumanRaters(row)) return undefined;
  return String(row.missing_rule_lookup_value_id ?? '').trim() ? undefined : 'Missing rule is required';
}

/** Criteria are rated by people, so a criteria or stakeholder rating computed by System is unusual. */
function getSourceComboWarning(row: SchemeComponentDraftRow): string | undefined {
  if (isLockedScheme.value || isGroupingBlockCard(row)) return undefined;
  const type = row.component_type_lookup_value_id;
  if (row.evaluator_source_lookup_value_id !== 'system') return undefined;
  if (type !== 'criteria_rating' && type !== 'stakeholder_rating') return undefined;
  return `${getComponentTypeLabel(type)} is rated by people: check System`;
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

/** The number the table shows for the row, e.g. "Component 2" or "Sub-Row 2.1". */
function componentRowLabel(row: SchemeComponentDraftRow): string {
  const tops = topLevelComponentCards.value;
  const topIndex = tops.findIndex((r) => r.id === row.id);
  if (topIndex >= 0) return `${isGroupingBlockCard(row) ? 'Block' : 'Component'} ${topIndex + 1}`;
  const parentKey = normalizeParentKey(row.parent_id);
  const parentIndex = tops.findIndex((r) => String(r.id) === parentKey);
  const subIndex = getBlockChildrenForParent(parentKey).findIndex((r) => r.id === row.id);
  return `Sub-Row ${parentIndex + 1}.${subIndex + 1}`;
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectProblems(): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(), () => {
    activeTab.value = 'details';
  });
  const add = (id: string, text: string, rowIndex = -1, inPopup = false) =>
    problems.push({
      id,
      text,
      go: () => {
        activeTab.value = 'components';
        if (inPopup) nextTick(() => rowsTable.value?.openRow(rowIndex));
        else focusProblemTarget(`[data-problem="components"] [data-row-index="${rowIndex}"]`, '[data-problem="components"]');
      }
    });

  if (filledComponents.value.length === 0) {
    add('components', 'Add at least one component.');
    return problems;
  }

  for (const row of filledComponents.value) {
    if (deepRowIds.value.has(String(row.id))) continue;
    const minError = getCompMinEvaluatorsError(row);
    const cellErrors = [
      getBlockSizeIssue(row),
      getCompTypeError(row),
      getCompCriteriaSetError(row),
      getCompSourceError(row),
      getCompMissingRuleError(row),
      getCompWeightError(row)
    ].filter((text): text is string => Boolean(text));
    if (cellErrors.length === 0 && !minError) continue;
    const details = [...cellErrors, ...(minError ? ['Min evaluators must be a whole number of 1 or more'] : [])]
      .map((text) => text.charAt(0).toLowerCase() + text.slice(1))
      .join('; ');
    // Min Evaluators is optional, so it sits in the row popup rather than in a column.
    add(
      `component-${row.id}`,
      `${componentRowLabel(row)}: ${details}.`,
      tableRows.value.findIndex((r) => r.id === row.id),
      cellErrors.length === 0
    );
  }

  if (topSumGap.value !== 0) {
    add(
      'components-total',
      `Top-level weights must total ${targetScoreMax.value.toFixed(2)}%, now ${topLevelWeightTotal.value.toFixed(2)}%.`
    );
  }

  // A component that evaluations or appraisals already scored cannot be removed.
  if (existingScheme.value) {
    const stored = getSchemeComponentsOrdered(existingScheme.value.id);
    for (const removed of findRemovedChildRows(stored, filledComponents.value)) {
      const refs = getSchemeComponentReferenceSummary(removed.id);
      if (refs) {
        add(`removed-${removed.id}`, `"${formatComponentDisplayLabel(removed)}" cannot be removed. ${refs} Use Undo Change to restore it.`);
      }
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
  const hadChangesOnEdit = isEditMode.value && !isSaved.value;
  let savedSchemeId: number;

  if (form.is_default) {
    for (const other of evaluationSchemesStore.value) {
      // One default per framework + subject + owner: an entity default leaves the platform default alone.
      if (
        other.id !== existingScheme.value?.id &&
        other.performance_framework_id === fwId &&
        other.subject_lookup_value_id === subj &&
        other.entity_id === entityId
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

  // Save components in place: existing rows keep their ids so scorecard-evaluation and
  // appraisal components stay linked; only genuinely new rows get a new id.
  const ordered = orderParentChildRows(filledComponents.value);
  syncChildRows({
    store: evaluationSchemeComponentsStore,
    belongs: (c) => c.evaluation_scheme_id === savedSchemeId,
    drafts: ordered,
    build: (row, id, idx, idMap, existing) => {
      // Rows below a sub-row are outside this form: written back exactly as stored.
      if (existing && deepRowIds.value.has(String(row.id))) return { ...existing };
      const pk = normalizeParentKey(row.parent_id);
      const isBlock = isGroupingBlockCard(row);
      const usesHuman = !isBlock && evaluatorSourceUsesHumanRaters(row.evaluator_source_lookup_value_id);
      const allowsAnon = !isBlock && evaluatorSourceAllowsAnonymity(row.evaluator_source_lookup_value_id);
      const rawMin = String(row.min_evaluators ?? '').trim();
      const needsCriteriaSet = componentTypeRequiresCriteriaSet(row.component_type_lookup_value_id);
      return {
        ...(existing ?? {}),
        id,
        uuid: existing?.uuid ?? row.uuid ?? `esc-${savedSchemeId}-${id}`,
        evaluation_scheme_id: savedSchemeId,
        parent_id: pk && idMap.has(pk) ? idMap.get(pk)! : null,
        component_type_lookup_value_id:
          row.component_type_lookup_value_id as EvaluationComponentType,
        // A block is never rated itself: source `system`, rater fields cleared (below).
        evaluator_source_lookup_value_id: isBlock
          ? 'system'
          : (row.evaluator_source_lookup_value_id as EvaluatorSource) || 'system',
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
      };
    }
  });

  if (hadChangesOnEdit) {
    recordPmsActivityChange({
      entityKind: 'evaluation_scheme',
      recordId: savedSchemeId,
      category: 'edit',
      action: `updated scheme rules and ${ordered.length} evaluator components`
    });
  }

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
          size="sm"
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
            :hint="isEditMode ? '' : 'Code is generated from the name on Save'"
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

    <!-- Tab 2: Components -->
    <section v-else class="repeater-section-card" data-problem="components">
      <div class="repeater-section-header">
        <div class="repeater-heading-group">
          <h3 class="repeater-section-title">Components</h3>
          <p class="repeater-section-subtitle">
            Top-level weights total {{ targetScoreMax.toFixed(2) }}%; sub-rows share their block's weight.
          </p>
        </div>
        <div class="repeater-stats-group">
          <div class="repeater-stat-box">
            <span class="repeater-stat-label">Components</span>
            <span class="repeater-stat-value tabular-nums">{{ componentCountLabel }}</span>
          </div>
          <div class="repeater-stat-box" :class="`repeater-stat-box--${topSumState}`">
            <span class="repeater-stat-label">Top-Level Sum</span>
            <span class="repeater-stat-value tabular-nums">
              {{ topLevelWeightTotal.toFixed(2) }}% / {{ targetScoreMax.toFixed(2) }}%<template v-if="topSumNote"> — {{ topSumNote }}</template>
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
        :status="deepRowIds.size > 0 ? 'warning' : 'error'"
        :title="topWeightMismatchAlert.title"
        :description="topWeightMismatchAlert.description"
      />

      <DynamicSubTable
        ref="rowsTable"
        v-model="tableRows"
        :columns="columns"
        entity-name="Component"
        entity-name-plural="Components"
        :new-row-factory="createDefaultSchemeComponentDraftRow"
        :is-child-row="isSubRow"
        :child-row-factory="isLockedScheme ? undefined : createBlockChild"
        :can-duplicate="false"
        :fixed-rows="isLockedScheme"
        @delete-row="(_index, row) => handleRowsRemoved([row])"
        @batch-delete="(_indices, rows) => handleRowsRemoved(rows)"
      >
        <template #cell-parent_id="{ row }">
          <div class="parent-cell" :title="isParentLocked(row as SchemeComponentDraftRow) ? PARENT_LOCK_HINT : undefined">
            <FormInput
              v-model="row.weight_percent"
              type="number"
              :min="0.01"
              :step="1"
              :label="row.parent_id ? 'Share (%)' : isGroupingBlockCard(row as SchemeComponentDraftRow) ? 'Block Weight (%)' : 'Weight (%)'"
              required
              :disabled="isLockedScheme"
              :hint="
                row.parent_id
                  ? getChildEffectiveShareBadge(row as SchemeComponentDraftRow)
                  : isGroupingBlockCard(row as SchemeComponentDraftRow) ? 'Split across its sub-rows by share' : ''
              "
              :error="getCompWeightError(row as SchemeComponentDraftRow)"
            />

            <!-- Who rates and how: owned by a sub-row, or by a row that has no sub-rows -->
            <template v-if="!isGroupingBlockCard(row as SchemeComponentDraftRow)">
              <FormSelect
                v-model="row.evaluator_source_lookup_value_id"
                label="Evaluator Source"
                placeholder="Select Source"
                :options="evaluatorSourceOptions"
                required
                :disabled="isLockedScheme"
                :error="getCompSourceError(row as SchemeComponentDraftRow)"
                :teleport="true"
              />
              <FormInput
                v-if="rowUsesHumanRaters(row as SchemeComponentDraftRow)"
                v-model="row.min_evaluators"
                type="number"
                :min="1"
                :max="row.evaluator_source_lookup_value_id === 'self' ? 1 : 999"
                :step="1"
                label="Min Evaluators"
                placeholder=""
                :disabled="isLockedScheme"
                :error="getCompMinEvaluatorsError(row as SchemeComponentDraftRow)"
                :hint="getAnonymityWarning(row as SchemeComponentDraftRow) ?? ''"
              />
              <FormSelect
                v-if="rowUsesHumanRaters(row as SchemeComponentDraftRow)"
                v-model="row.missing_rule_lookup_value_id"
                label="Missing Rule"
                placeholder="Select Rule"
                :options="componentMissingRuleOptions"
                required
                :error="getCompMissingRuleError(row as SchemeComponentDraftRow)"
                :hint="
                  String(row.min_evaluators ?? '').trim() !== ''
                    ? `Fallback if fewer than ${row.min_evaluators} rater(s) submit`
                    : ''
                "
                :disabled="isLockedScheme"
                :teleport="true"
              />
              <FormCheckbox
                v-if="rowUsesHumanRaters(row as SchemeComponentDraftRow)"
                v-model="row.is_anonymous"
                class="modal-grid-full"
                label="Anonymous Raters"
                :description="
                  rowAllowsAnonymity(row as SchemeComponentDraftRow)
                    ? 'Conceals individual evaluator identities from the subject while aggregating ratings.'
                    : 'Anonymity applies only to multi-rater or external pools (peer, subordinate, committee, team, stakeholder).'
                "
                :disabled="isLockedScheme || !rowAllowsAnonymity(row as SchemeComponentDraftRow)"
              />
            </template>
            <p v-else class="modal-grid-full block-note">
              Evaluator source, minimum evaluators, missing rule and anonymity are set on each sub-row.
            </p>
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

.repeater-stat-box--ok {
  background-color: var(--alias-color-background-success-subtle);
  border-color: var(--alias-color-border-success);
}

.repeater-stat-box--under {
  background-color: var(--alias-color-background-warning-subtle);
  border-color: var(--alias-color-border-warning);
}

.repeater-stat-box--over {
  background-color: var(--alias-color-background-error-subtle);
  border-color: var(--alias-color-border-error);
}

.repeater-stat-box--ok .repeater-stat-label,
.repeater-stat-box--ok .repeater-stat-value {
  color: var(--alias-color-text-success);
}

.repeater-stat-box--under .repeater-stat-label,
.repeater-stat-box--under .repeater-stat-value {
  color: var(--alias-color-text-warning);
}

.repeater-stat-box--over .repeater-stat-label,
.repeater-stat-box--over .repeater-stat-value {
  color: var(--alias-color-text-error);
}

.parent-cell {
  width: 100%;
  /* Long option labels truncate instead of widening the column past 1366px. */
  max-width: 164px;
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

.modal-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  align-items: start;
}

.modal-grid-full {
  grid-column: 1 / -1;
}

.block-note {
  margin: 0;
  font-size: var(--qmt-font-size-sm);
  line-height: 20px;
  color: var(--alias-color-text-tertiary);
  background: transparent;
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
}
</style>
