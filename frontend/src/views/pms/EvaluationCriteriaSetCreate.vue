<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ClipboardCheck, Layers, Lock } from 'lucide-vue-next';
import AppBreadcrumb, {
  type BreadcrumbItem
} from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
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
import DynamicSubTable, {
  type DynamicTableColumn
} from '../../components/common/tables/DynamicSubTable.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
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
  type EvaluationCriteriaUse,
  type CompetencyCatalogKey,
  type CriterionDraftRow
} from './evaluationCriteriaSetData';
import { isFrameworkVersionLocked } from './performanceFrameworkData';
import {
  getCriteriaSetLockInfo,
  getCriterionReferenceSummary,
  getCriteriaSetScaleChangeBlocker
} from './pmsReferenceGuards';
import { syncChildRows, findRemovedChildRows } from './pmsLineSync';
import { recordPmsActivityChange } from './pmsActivityLogData';
import { fieldProblems, focusProblemTarget, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmAction } = useConfirmDelete();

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
    isEditMode.value ? existingSet.value?.rating_scale_id : null,
    form.entity_id ? Number(form.entity_id) : null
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
  () => [form.use_lookup_value_id, form.entity_id] as const,
  ([nextUse]) => {
    if (isHydrating.value || isLockedSet.value || !form.rating_scale_id) return;
    // Use the same list the picker shows, so a scale of another entity is dropped too.
    const allowed = getCompatibleScaleOptionsForCriteriaUse(
      nextUse,
      isEditMode.value ? existingSet.value?.rating_scale_id : null,
      form.entity_id ? Number(form.entity_id) : null
    );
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

/**
 * A row counts once it has content, sits under a parent, or has sub-rows of its own. A blank sub-row
 * therefore keeps its parent a group and is flagged on Save; only a blank top-level row is ignored.
 */
function isCriterionInPlay(row: CriterionDraftRow): boolean {
  return (
    !isCriterionDraftBlank(row) || Boolean(normalizeParentKey(row.parent_id)) || isGroupHeaderCard(row)
  );
}

const filledCriteria = computed(() => criteriaRows.value.filter((r) => isCriterionInPlay(r)));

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

/** Drives the Leaf Total pill: neutral while the table is empty, green only at exactly 100.00%. */
const leafTotalGap = computed(() => Math.round((leafWeightTotal.value - 100) * 100) / 100);
const leafTotalState = computed<'empty' | 'ok' | 'over' | 'under'>(() => {
  if (filledCriteria.value.length === 0) return 'empty';
  if (leafTotalGap.value === 0) return 'ok';
  return leafTotalGap.value > 0 ? 'over' : 'under';
});
const leafTotalNote = computed(() => {
  if (leafTotalState.value === 'over') return `${leafTotalGap.value.toFixed(2)}% over`;
  if (leafTotalState.value === 'under') return `${Math.abs(leafTotalGap.value).toFixed(2)}% short`;
  return '';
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

/** One definition of "group" for the lock, the rollup and the 100% total: any active sub-row, blank or not. */
function getActiveSubCriteria(parentId: number | string): CriterionDraftRow[] {
  return getSubCriteriaForParent(parentId).filter((r) => r.state !== 'inactive');
}

function isGroupHeaderCard(row: CriterionDraftRow): boolean {
  return getActiveSubCriteria(row.id).length > 0;
}

/** Sub-rows whose weight came from the parent, so it is not read as "typed past the name". */
const carriedWeightIds = new Set<number>();

function criterionLabel(row: CriterionDraftRow): string {
  return String(row.name ?? '').trim() || 'This criterion';
}

function hasWeight(row: CriterionDraftRow): boolean {
  return String(row.weight_percent ?? '').trim() !== '' && Number(row.weight_percent) > 0;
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
  { id: 'details', label: 'Criteria Set Detail', icon: ClipboardCheck },
  { id: 'criteria', label: 'Criteria', icon: Layers, count: filledCriteria.value.length }
]);

const criteriaAlert = computed<{ title: string; description: string } | null>(() => {
  if (filledCriteria.value.length === 0) return null;

  if (hasAttemptedSave.value && leafTotalGap.value !== 0) {
    return {
      title: 'Leaf Total Must Equal 100.00%',
      description: `Rated leaf criteria total ${leafWeightTotal.value.toFixed(2)}%, ${leafTotalNote.value}. Adjust leaf weights until the total is exactly 100.00%.`
    };
  }
  return null;
});

const PARENT_LOCK_HINT = 'Move or remove sub-criteria first';

/** `None (Top-level)` plus every other top-level row, labelled by its number and name. Two levels only. */
function getParentOptions(row: CriterionDraftRow) {
  const tops = topLevelCriteriaCards.value;
  return [
    { value: '', label: 'None (Top-level)' },
    ...getCycleSafeParentOptions(row.id, tops, (r) => {
      const number = tops.findIndex((top) => top.id === r.id) + 1;
      const name = String(r.name ?? '').trim();
      return name ? `${number} — ${name}` : `${number} — Unnamed criterion`;
    })
  ];
}

/** A row that has sub-rows cannot become a sub-row itself (that would create a third level). */
function isParentLocked(row: CriterionDraftRow): boolean {
  return getSubCriteriaForParent(row.id).length > 0;
}

/** A new sub-row for the table's add-sub-row button. */
function createSubCriterion(parentRow: CriterionDraftRow): CriterionDraftRow {
  const sub = createDefaultCriterionDraftRow(String(parentRow.id));
  sub.competency_lookup_value_id = parentRow.competency_lookup_value_id;
  // A criterion is weighted itself or through its sub-rows, never both: the first sub-row takes over
  // what was typed on the parent, so the set total does not change. Later sub-rows start blank.
  if (!isGroupHeaderCard(parentRow) && hasWeight(parentRow)) {
    sub.weight_percent = parentRow.weight_percent;
    carriedWeightIds.add(sub.id);
    toast.info(
      'Weight Moved to Sub-Row',
      `${criterionLabel(parentRow)} now shows the sum of its sub-rows. Its ${Number(parentRow.weight_percent).toFixed(2)}% moved to the first sub-row.`
    );
  }
  return sub;
}

const isSubCriterion = (row: CriterionDraftRow) => Boolean(normalizeParentKey(row.parent_id));

// ─── Criteria tree table ────────────────────────────────────────────────────

const competencyCellOptions = [{ value: '', label: 'No Competency' }, ...competencyCatalogOptions];

const columns: DynamicTableColumn[] = [
  {
    key: 'name',
    label: 'Name',
    type: 'text',
    minWidth: '240px',
    disabled: () => isLockedSet.value,
    error: (row) => getCriterionNameError(row as CriterionDraftRow)
  },
  {
    key: 'parent_id',
    label: 'Parent',
    type: 'custom',
    minWidth: '180px',
    tooltipTitle: 'Parent',
    tooltipDesc: 'None keeps the criterion at top level. Pick a top-level criterion to place this one under it.',
    disabled: (row) => isLockedSet.value || isParentLocked(row as CriterionDraftRow),
    disabledTitle: (row) => (isParentLocked(row as CriterionDraftRow) ? PARENT_LOCK_HINT : undefined)
  },
  {
    key: 'competency_lookup_value_id',
    label: 'Competency',
    type: 'select',
    minWidth: '190px',
    tooltipTitle: 'Competency',
    tooltipDesc: 'Only rated leaf criteria feed talent and training. A parent\'s competency does not pass to its sub-criteria.',
    placeholder: 'Select Competency',
    options: competencyCellOptions,
    disabled: () => isLockedSet.value
  },
  {
    key: 'weight_percent',
    label: 'Weight',
    type: 'number',
    minWidth: '150px',
    min: 0.01,
    max: 100,
    unit: '%',
    disabled: (row) => isLockedSet.value || isGroupHeaderCard(row as CriterionDraftRow),
    subtitle: (row) => (isGroupHeaderCard(row as CriterionDraftRow) ? 'Sum of sub-rows' : ''),
    error: (row) => getCriterionWeightError(row as CriterionDraftRow)
  }
];

/** A parent whose last sub-row was deleted is weighted itself again. */
function noteFreedParents(removed: CriterionDraftRow[]) {
  const parentKeys = new Set(removed.map((row) => normalizeParentKey(row.parent_id)).filter(Boolean));
  for (const row of criteriaRows.value) {
    if (!parentKeys.has(String(row.id)) || isGroupHeaderCard(row)) continue;
    toast.info(
      'Weight Editable Again',
      hasWeight(row)
        ? `${criterionLabel(row)} has no sub-rows left. It keeps ${Number(row.weight_percent).toFixed(2)}% as its own weight.`
        : `${criterionLabel(row)} has no sub-rows left. Enter its weight.`
    );
  }
}

/**
 * Moves a row between top level and a parent by changing `parent_id` only: the row keeps its id, name,
 * competency, weight and description. The watcher then renumbers the rows and refreshes the parent's sum.
 */
async function moveRow(row: CriterionDraftRow, nextParentId: string) {
  if (isLockedSet.value || isParentLocked(row)) return;
  const fromKey = normalizeParentKey(row.parent_id) ?? '';
  const toKey = String(nextParentId ?? '');
  if (fromKey === toKey) return;

  const target = toKey ? criteriaRows.value.find((r) => String(r.id) === toKey) : null;
  // Guards: the target must exist, be another row, and be top-level itself.
  if (toKey && (!target || String(target.id) === String(row.id) || normalizeParentKey(target.parent_id))) return;

  if (target && !isGroupHeaderCard(target) && hasWeight(target)) {
    const confirmed = await confirmAction({
      title: 'Replace Weight With Sum?',
      entityType: 'Criterion',
      entityName: criterionLabel(target),
      message: `${criterionLabel(target)} has ${Number(target.weight_percent).toFixed(2)}% of its own. As a parent it shows the sum of its sub-criteria, so that weight is replaced.`,
      tone: 'warning',
      confirmLabel: 'Move'
    });
    if (!confirmed) return;
  }

  row.parent_id = toKey;

  // The old parent's weight was only the sum of its sub-rows; with none left it must be entered again.
  const oldParent = fromKey ? criteriaRows.value.find((r) => String(r.id) === fromKey) : null;
  if (oldParent && getSubCriteriaForParent(oldParent.id).length === 0) {
    oldParent.weight_percent = '';
    toast.info('Weight Editable Again', `${criterionLabel(oldParent)} has no sub-rows left. Enter its weight.`);
  }
}

function shouldShowCriterionSaveErr(row: CriterionDraftRow): boolean {
  if (!hasAttemptedSave.value) return false;
  if (isCriterionInPlay(row)) return true;
  return filledCriteria.value.length === 0 && criteriaRows.value[0]?.id === row.id;
}

function hasFilledCriterionAfterName(row: CriterionDraftRow): boolean {
  // A competency copied from the parent is not something the user typed past the name.
  const parent = criteriaRows.value.find((r) => String(r.id) === normalizeParentKey(row.parent_id));
  const ownCompetency =
    Boolean(String(row.competency_lookup_value_id ?? '').trim()) &&
    row.competency_lookup_value_id !== parent?.competency_lookup_value_id;
  return (
    ownCompetency ||
    (String(row.weight_percent ?? '').trim() !== '' && !carriedWeightIds.has(row.id)) ||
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
  // A group's weight is the sum of its sub-rows; a blank sub-row is flagged on that sub-row.
  if (isGroupHeaderCard(row)) return undefined;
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
  if (!form.use_lookup_value_id) errors.use = 'Purpose is required.';
  if (!form.rating_scale_id) {
    errors.scale = 'Rating scale is required.';
  } else if (existingSet.value && Number(form.rating_scale_id) !== existingSet.value.rating_scale_id) {
    // Stored answers are points of the current scale, so an answered set keeps its scale.
    const blocker = getCriteriaSetScaleChangeBlocker(existingSet.value.id);
    if (blocker) errors.scale = blocker;
  }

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

/** The number the table shows for the row, e.g. "Criterion 2" or "Sub-Criterion 2.1". */
function criterionRowLabel(row: CriterionDraftRow): string {
  const tops = topLevelCriteriaCards.value;
  const topIndex = tops.findIndex((r) => r.id === row.id);
  if (topIndex >= 0) return `Criterion ${topIndex + 1}`;
  const parentKey = normalizeParentKey(row.parent_id);
  const parentIndex = tops.findIndex((r) => String(r.id) === parentKey);
  const subIndex = getSubCriteriaForParent(parentKey).findIndex((r) => r.id === row.id);
  return `Sub-Criterion ${parentIndex + 1}.${subIndex + 1}`;
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectProblems(): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(), () => {
    activeTab.value = 'details';
  });
  const add = (id: string, text: string, rowIndex = -1) =>
    problems.push({
      id,
      text,
      go: () => {
        activeTab.value = 'criteria';
        focusProblemTarget(`[data-problem="criteria"] [data-row-index="${rowIndex}"]`, '[data-problem="criteria"]');
      }
    });

  if (filledCriteria.value.length === 0) {
    add('criteria', 'Add at least one criterion.');
    return problems;
  }

  filledCriteria.value.forEach((row) => {
    const details = [getCriterionNameError(row), getCriterionWeightError(row)]
      .filter((text): text is string => Boolean(text))
      .map((text) => text.charAt(0).toLowerCase() + text.slice(1))
      .join('; ');
    if (details) add(`criterion-${row.id}`, `${criterionRowLabel(row)}: ${details}.`, criteriaRows.value.indexOf(row));
  });

  if (leafTotalGap.value !== 0) {
    add('criteria-total', `Rated leaf weights must total 100%, now ${leafWeightTotal.value.toFixed(2)}%.`);
  }

  // A criterion that survey answers or appraisal ratings already use cannot be removed.
  if (existingSet.value) {
    const stored = evaluationCriteriaStore.value.filter(
      (c) => c.evaluation_criteria_set_id === existingSet.value!.id
    );
    for (const removed of findRemovedChildRows(stored, filledCriteria.value)) {
      const refs = getCriterionReferenceSummary(removed.id);
      if (refs) add(`removed-${removed.id}`, `"${removed.name}" cannot be removed. ${refs} Use Undo Change to restore it.`);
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
  const hadChangesOnEdit = isEditMode.value && !isSaved.value;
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

  // Save criteria in place: existing rows keep their ids so survey answers and appraisal
  // ratings stay linked; only genuinely new rows get a new id.
  const ordered = orderParentChildRows(filledCriteria.value);
  syncChildRows({
    store: evaluationCriteriaStore,
    belongs: (c) => c.evaluation_criteria_set_id === savedSetId,
    drafts: ordered,
    build: (row, id, idx, idMap, existing) => {
      const pk = normalizeParentKey(row.parent_id);
      return {
        ...(existing ?? {}),
        id,
        uuid: existing?.uuid ?? row.uuid ?? `ec-${savedSetId}-${id}`,
        evaluation_criteria_set_id: savedSetId,
        parent_id: pk && idMap.has(pk) ? idMap.get(pk)! : null,
        name: String(row.name).trim(),
        description: String(row.description ?? '').trim() || null,
        competency_lookup_value_id: row.competency_lookup_value_id
          ? (row.competency_lookup_value_id as CompetencyCatalogKey)
          : null,
        weight_percent: Math.round(Number(row.weight_percent) * 100) / 100,
        order: idx + 1,
        state: row.state || 'active'
      };
    }
  });

  if (hadChangesOnEdit) {
    recordPmsActivityChange({
      entityKind: 'criteria_set',
      recordId: savedSetId,
      category: 'edit',
      action: `updated criteria set details and ${ordered.length} criteria`
    });
  }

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
          size="sm"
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
            label="Purpose"
            placeholder="Select Purpose"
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

    <!-- Tab 2: Criteria -->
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
          <div class="repeater-stat-box" :class="`repeater-stat-box--${leafTotalState}`">
            <span class="repeater-stat-label">Leaf Total</span>
            <span class="repeater-stat-value tabular-nums">
              {{ leafWeightTotal.toFixed(2) }}% / 100%<template v-if="leafTotalNote"> — {{ leafTotalNote }}</template>
            </span>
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
        status="error"
        :title="criteriaAlert.title"
        :description="criteriaAlert.description"
      />

      <DynamicSubTable
        v-model="criteriaRows"
        :columns="columns"
        entity-name="Criterion"
        entity-name-plural="Criteria"
        :new-row-factory="createDefaultCriterionDraftRow"
        :is-child-row="isSubCriterion"
        :child-row-factory="isLockedSet ? undefined : createSubCriterion"
        child-label="Sub-criterion"
        :can-duplicate="false"
        :fixed-rows="isLockedSet"
        @delete-row="(_index, row) => noteFreedParents([row])"
        @batch-delete="(_indices, rows) => noteFreedParents(rows)"
      >
        <template #cell-parent_id="{ row }">
          <div class="parent-cell" :title="isParentLocked(row as CriterionDraftRow) ? PARENT_LOCK_HINT : undefined">
            <FormTextarea
              class="modal-grid-full"
              v-model="row.description"
              label="Description"
              :rows="5"
              :disabled="isLockedSet"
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

.parent-cell {
  width: 100%;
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

.tabular-nums {
  font-variant-numeric: tabular-nums;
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
</style>
