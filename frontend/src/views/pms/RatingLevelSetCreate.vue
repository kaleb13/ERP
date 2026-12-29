<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Award, Layers, Lock } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormColorPicker from '../../components/common/forms/FormColorPicker.vue';
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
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
  getSetLevels,
  getFrameworkScoreMaxForSet,
  getExistingDefaultSetForFramework,
  nextRatingLevelSetId
} from './ratingLevelSetData';
import { syncChildRows, findRemovedChildRows } from './pmsLineSync';
import {
  performanceFrameworksStore,
  isFrameworkVersionLocked
} from './performanceFrameworkData';
import { getRatingLevelSetLockInfo, getRatingLevelReferenceSummary } from './pmsReferenceGuards';
import { recordPmsActivityChange } from './pmsActivityLogData';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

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

const setLockInfo = computed(() => getRatingLevelSetLockInfo(existingSet.value));
const isLockedSet = computed(() => setLockInfo.value.locked);

const isSaved = ref(false);
const isHydrating = ref(false);
const hasAttemptedSave = ref(false);
const isDescriptionOpen = ref(false);
const useDistributionGuide = ref(false);

type FormTabId = 'details' | 'levels';
const activeTab = ref<FormTabId>('details');

const form = reactive({
  name: '',
  entity_id: '',
  performance_framework_id: '',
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
  state: 'active' | 'inactive';
}

function createDefaultLevelRow(): LevelDraftRow {
  return {
    id: Date.now() + Math.random(),
    code: '',
    name: '',
    min_score: '',
    guide_percent: '',
    is_reward_eligible: false,
    is_underperformance: false,
    description: '',
    colour: '',
    state: 'active'
  };
}

const levelRows = ref<LevelDraftRow[]>([]);
levelRows.value = [];

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    useDistributionGuide: useDistributionGuide.value,
    levelRows: levelRows.value.map((r) => ({ ...r }))
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    useDistributionGuide.value = snap.useDistributionGuide;
    levelRows.value = snap.levelRows.map((r: LevelDraftRow) => ({ ...r }));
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

function handleToggleDistributionGuide(enabled: boolean) {
  if (isLockedSet.value) return;
  useDistributionGuide.value = enabled;
  if (!enabled) {
    // Clear hidden stale guide_percent values so NULL is saved on every band
    for (const row of levelRows.value) {
      row.guide_percent = '';
    }
  }
}

function hydrateForEdit() {
  if (!isEditMode.value || !existingSet.value) {
    isSaved.value = false;
    return;
  }
  isHydrating.value = true;
  hasAttemptedSave.value = false;
  const setRec = existingSet.value;
  const locked = getRatingLevelSetLockInfo(setRec).locked;
  form.name = setRec.name;
  form.entity_id = setRec.entity_id !== null ? String(setRec.entity_id) : '';
  form.performance_framework_id = String(setRec.performance_framework_id);
  form.is_default = setRec.is_default;
  form.description = setRec.description ?? '';
  isDescriptionOpen.value = Boolean(stripRichHtml(form.description));

  const lvls = getSetLevels(setRec.id);
  useDistributionGuide.value = lvls.some((l) => l.guide_percent !== null);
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
          colour: l.colour ?? '',
          state: l.state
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
  if (isEditMode.value) return;
  if (route.query.entity_id !== undefined && route.query.entity_id !== '') {
    form.entity_id = String(route.query.entity_id);
  }
  if (route.query.name) {
    form.name = String(route.query.name);
  }
  if (route.query.performance_framework_id) {
    form.performance_framework_id = String(route.query.performance_framework_id);
  }
  if (route.query.is_default !== undefined) {
    form.is_default = route.query.is_default === 'true';
  }
  if (route.query.tab === 'levels') {
    activeTab.value = 'levels';
  }
});

const prevFlagSnapshot = new Map<number, { reward: boolean; underperf: boolean }>();

watch(
  [form, levelRows, useDistributionGuide],
  () => {
    for (const row of levelRows.value) {
      const prev = prevFlagSnapshot.get(row.id) ?? {
        reward: false,
        underperf: false
      };
      if (row.is_reward_eligible && row.is_underperformance) {
        if (!prev.underperf && row.is_underperformance) {
          row.is_reward_eligible = false;
        } else {
          row.is_underperformance = false;
        }
      }
      prevFlagSnapshot.set(row.id, {
        reward: Boolean(row.is_reward_eligible),
        underperf: Boolean(row.is_underperformance)
      });
    }
    if (isHydrating.value || isLockedSet.value) return;
    isSaved.value = false;
  },
  { deep: true, immediate: true }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Rating Level Sets', to: '/pms/rating-level-sets' },
  { label: isEditMode.value ? 'Edit Set' : 'Create Set' }
]);

const frameworkOptions = computed(() =>
  performanceFrameworksStore.value
    .filter(
      (f) =>
        f.state === 'active' &&
        (!isFrameworkVersionLocked(f) || String(f.id) === form.performance_framework_id)
    )
    .map((f) => ({ value: String(f.id), label: `${f.name} (v${f.version})` }))
);

const targetScoreMax = computed(() =>
  getFrameworkScoreMaxForSet(form.performance_framework_id)
);

const existingDefaultForFramework = computed(() =>
  getExistingDefaultSetForFramework(form.performance_framework_id, existingSet.value?.id)
);

const defaultCheckboxDescription = computed(() => {
  if (!form.performance_framework_id) {
    return 'Used when an evaluation scheme names no specific set for this framework.';
  }
  if (form.is_default && existingDefaultForFramework.value) {
    return `Will replace "${existingDefaultForFramework.value.name} (${existingDefaultForFramework.value.code})" as default band set for this framework version.`;
  }
  if (!form.is_default && !existingDefaultForFramework.value) {
    return 'No default band set is configured for this framework version yet.';
  }
  return 'Used when an evaluation scheme names no specific set for this framework.';
});

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({
    value: String(e.id),
    label: e.name,
    parentId: e.parent_id !== null && e.parent_id !== undefined ? String(e.parent_id) : null,
    type: e.type
  }))
);

function isRowBlank(row: LevelDraftRow): boolean {
  return (
    !String(row.name ?? '').trim() &&
    String(row.min_score ?? '').trim() === '' &&
    String(row.guide_percent ?? '').trim() === '' &&
    !row.is_reward_eligible &&
    !row.is_underperformance &&
    !String(row.colour ?? '').trim() &&
    !String(row.description ?? '').trim()
  );
}

const filledLevels = computed(() => levelRows.value.filter((r) => !isRowBlank(r)));

const formTabs = computed<TabItem<FormTabId>[]>(() => [
  { id: 'details', label: 'Rating Level Set Detail', icon: Award },
  { id: 'levels', label: 'Rating Levels', icon: Layers, count: filledLevels.value.length }
]);

const guideStats = computed(() => {
  if (!useDistributionGuide.value) return { mode: 'none' as const, total: 0 };
  const filled = filledLevels.value;
  const withGuide = filled.filter((r) => String(r.guide_percent ?? '').trim() !== '');
  const total = withGuide.reduce((sum, r) => sum + (Number(r.guide_percent) || 0), 0);
  const rounded = Math.round(total * 100) / 100;
  if (filled.length === 0 || withGuide.length < filled.length) {
    return { mode: 'partial' as const, total: rounded };
  }
  return { mode: rounded === 100 ? ('valid' as const) : ('mismatch' as const), total: rounded };
});

const guideTotalDisplay = computed(() => {
  if (!useDistributionGuide.value) return 'None';
  return `${guideStats.value.total.toFixed(2)}% / 100%`;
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

function shouldShowLevelSaveErrors(row: LevelDraftRow): boolean {
  if (!hasAttemptedSave.value) return false;
  if (!isRowBlank(row)) return true;
  return filledLevels.value.length === 0 && levelRows.value[0]?.id === row.id;
}

function hasFilledLevelColumnAfter(
  row: LevelDraftRow,
  colKey: 'name' | 'min_score'
): boolean {
  const hasMin = String(row.min_score ?? '').trim() !== '';
  const hasGuide = String(row.guide_percent ?? '').trim() !== '';
  const hasFlags = Boolean(row.is_reward_eligible) || Boolean(row.is_underperformance);
  const hasColour = Boolean(String(row.colour ?? '').trim());
  const hasDesc = Boolean(String(row.description ?? '').trim());
  if (colKey === 'name') return hasMin || hasGuide || hasFlags || hasColour || hasDesc;
  return hasGuide || hasFlags || hasColour || hasDesc;
}

function getLevelNameError(row: Record<string, any>): string | undefined {
  if (isLockedSet.value) return undefined;
  const r = row as LevelDraftRow;
  const clean = String(r.name ?? '').trim();
  if (!clean) {
    if (hasFilledLevelColumnAfter(r, 'name') || shouldShowLevelSaveErrors(r)) {
      return 'Name is required';
    }
    return undefined;
  }
  const dupCount = filledLevels.value.filter(
    (item) => String(item.name ?? '').trim().toLowerCase() === clean.toLowerCase()
  ).length;
  if (dupCount > 1) return 'Duplicate name';
  return undefined;
}

function getLevelMinScoreError(row: Record<string, any>): string | undefined {
  if (isLockedSet.value) return undefined;
  const r = row as LevelDraftRow;
  const raw = String(r.min_score ?? '').trim();
  if (raw === '') {
    if (hasFilledLevelColumnAfter(r, 'min_score') || shouldShowLevelSaveErrors(r)) {
      return 'Min score is required';
    }
    return undefined;
  }
  const num = Number(raw);
  const max = targetScoreMax.value;
  if (!Number.isFinite(num) || num < 0 || num > max) return `Enter 0–${max.toFixed(2)}`;
  const rounded = Math.round(num * 100) / 100;
  const dup = filledLevels.value.filter(
    (item) =>
      String(item.min_score ?? '').trim() !== '' &&
      Math.round(Number(item.min_score) * 100) / 100 === rounded
  ).length;
  if (dup > 1) return 'Duplicate min score';
  return undefined;
}

function getLevelGuideError(row: Record<string, any>): string | undefined {
  if (isLockedSet.value || !useDistributionGuide.value) return undefined;
  const r = row as LevelDraftRow;
  const raw = String(r.guide_percent ?? '').trim();
  if (raw === '') {
    if (
      Boolean(r.is_reward_eligible) ||
      Boolean(r.is_underperformance) ||
      shouldShowLevelSaveErrors(r)
    ) {
      return 'Guide (%) is required';
    }
    return undefined;
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 100) return 'Must be 0–100';
  return undefined;
}

const levelColumns = computed<DynamicTableColumn[]>(() => {
  const cols: DynamicTableColumn[] = [
    {
      key: 'name',
      label: 'Name',
      minWidth: '180px',
      type: 'text',
      placeholder: '',
      disabled: isLockedSet.value,
      error: getLevelNameError
    },
    {
      key: 'min_score',
      label: 'Min Score',
      minWidth: '120px',
      type: 'number',
      min: 0,
      max: targetScoreMax.value,
      step: 1,
      disabled: isLockedSet.value,
      error: getLevelMinScoreError
    }
  ];

  if (useDistributionGuide.value) {
    cols.push({
      key: 'guide_percent',
      label: 'Guide (%)',
      minWidth: '120px',
      type: 'number',
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
      disabled: isLockedSet.value,
      error: getLevelGuideError
    });
  }

  cols.push(
    {
      key: 'is_reward_eligible',
      label: 'Reward',
      minWidth: '110px',
      type: 'checkbox',
      disabled: isLockedSet.value,
      modalLabel: 'Reward Eligible',
      modalDescription: 'Evaluations in this band qualify for rewards and recognition.'
    },
    {
      key: 'is_underperformance',
      label: 'Underperf.',
      minWidth: '110px',
      type: 'checkbox',
      disabled: isLockedSet.value,
      modalLabel: 'Underperformance Band',
      modalDescription: 'Starts capacity-building and consequence counters for this band.'
    }
  );

  return cols;
});

function mintSlugCode(rawName: string, fallbackPrefix: string, taken: Set<string>): string {
  const base =
    rawName
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24) || fallbackPrefix;
  if (!taken.has(base)) {
    taken.add(base);
    return base;
  }
  let seq = 2;
  while (taken.has(`${base}_${seq}`)) seq += 1;
  const candidate = `${base}_${seq}`;
  taken.add(candidate);
  return candidate;
}

function clearForm() {
  if (isLockedSet.value) return;
  clearProblems();
  form.name = '';
  form.entity_id = '';
  form.performance_framework_id = '';
  form.is_default = false;
  form.description = '';
  isDescriptionOpen.value = false;
  useDistributionGuide.value = false;
  levelRows.value = [];
  hasAttemptedSave.value = false;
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
    errors.performance_framework_id = 'Framework is required.';
  } else {
    const fwId = Number(form.performance_framework_id);
    const fwRec = performanceFrameworksStore.value.find((f) => f.id === fwId);
    if (!isEditMode.value && fwRec && isFrameworkVersionLocked(fwRec)) {
      errors.performance_framework_id =
        'Selected framework version is locked. Choose a draft version.';
    } else if (cleanName) {
      const duplicate = ratingLevelSetsStore.value.some(
        (s) =>
          s.id !== existingSet.value?.id &&
          s.performance_framework_id === fwId &&
          s.name.trim().toLowerCase() === cleanName.toLowerCase()
      );
      if (duplicate) {
        errors.name = 'A set with this name already exists for this framework.';
      }
    }
  }

  return errors;
}

/** One problem per bad row: names every empty field, else the first rule the row breaks. */
function rowProblem(
  section: 'levels',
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
  const add = (id: string, text: string) =>
    problems.push({
      id,
      text,
      go: () => {
        activeTab.value = 'levels';
        focusProblemTarget('[data-problem="levels"]');
      }
    });
  const isEmpty = (value: unknown) => String(value ?? '').trim() === '';

  if (filledLevels.value.length < 2) add('levels-count', 'Add at least 2 rating levels.');

  levelRows.value.forEach((row, idx) => {
    if (isRowBlank(row)) return;
    problems.push(
      ...rowProblem(
        'levels',
        row.id,
        idx,
        [
          [isEmpty(row.name), 'name', 'Name'],
          [isEmpty(row.min_score), 'min_score', 'Min Score'],
          [useDistributionGuide.value && isEmpty(row.guide_percent), 'guide_percent', 'Guide (%)']
        ],
        [
          ['name', getLevelNameError(row) ? 'another level already has this name' : undefined],
          [
            'min_score',
            getLevelMinScoreError(row)
              ?.replace('Enter', 'min score must be')
              .replace('Duplicate min score', 'another level already has this min score')
          ],
          ['guide_percent', getLevelGuideError(row) ? 'guide must be 0–100%' : undefined]
        ]
      )
    );
  });

  if (filledLevels.value.length > 0 && !hasZeroFloor.value) {
    add('levels-floor', 'Include one level with a Min Score of 0.');
  }
  if (
    useDistributionGuide.value &&
    filledLevels.value.length > 0 &&
    guideStats.value.total !== 100
  ) {
    add('levels-guide', `Guide (%) must total 100%, now ${guideStats.value.total.toFixed(2)}%.`);
  }

  // A level that other records already use cannot be removed.
  if (existingSet.value) {
    for (const removed of findRemovedChildRows(getSetLevels(existingSet.value.id), filledLevels.value)) {
      const refs = getRatingLevelReferenceSummary(removed.id);
      if (!refs) continue;
      problems.push({
        id: `removed-${removed.id}`,
        text: `"${removed.name}" cannot be removed. ${refs} Use Undo Change to restore it.`,
        go: () => {
          activeTab.value = 'levels';
          focusProblemTarget('[data-problem="levels"]');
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
  activeTab.value = Object.keys(fieldErrors).length > 0 ? 'details' : 'levels';
  return false;
}

function handleSave() {
  if (isLockedSet.value) {
    toast.error(setLockInfo.value.reason);
    return;
  }
  if (!validate()) return;

  const fwId = Number(form.performance_framework_id);
  const entityId = form.entity_id ? Number(form.entity_id) : null;
  const descriptionValue = stripRichHtml(form.description) ? form.description : null;
  const hadChangesOnEdit = isEditMode.value && !isSaved.value;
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
    existingSet.value.name = form.name.trim();
    existingSet.value.entity_id = entityId;
    existingSet.value.is_default = form.is_default;
    existingSet.value.description = descriptionValue;
    savedSetId = existingSet.value.id;
  } else {
    savedSetId = nextRatingLevelSetId();
    const takenSetCodes = new Set(
      ratingLevelSetsStore.value
        .filter((s) => s.performance_framework_id === fwId)
        .map((s) => s.code.toUpperCase())
    );
    const code = mintSlugCode(form.name, `RLS_${savedSetId}`, takenSetCodes);
    ratingLevelSetsStore.value.unshift({
      id: savedSetId,
      uuid: `rls-${savedSetId}`,
      performance_framework_id: fwId,
      code,
      name: form.name.trim(),
      description: descriptionValue,
      is_default: form.is_default,
      entity_id: entityId,
      status_lookup_value_id: 'PENDING',
      user_id: 1,
      state: 'active'
    });
  }

  // Save RatingLevel rows in place (order derived automatically: 1 = best / highest min_score).
  // Existing bands keep their ids so outcome rules, evaluations and appraisals stay linked.
  const takenBandCodes = new Set<string>();
  const orderedLevels = [...filledLevels.value].sort(
    (a, b) => Number(b.min_score) - Number(a.min_score)
  );
  syncChildRows({
    store: ratingLevelsStore,
    belongs: (l) => l.rating_level_set_id === savedSetId,
    drafts: orderedLevels,
    build: (row, id, idx, _idMap, existing) => {
      const existingRowCode = String(row.code ?? '').trim().toUpperCase();
      const bandCode =
        existingRowCode && !takenBandCodes.has(existingRowCode)
          ? (takenBandCodes.add(existingRowCode), existingRowCode)
          : mintSlugCode(String(row.name), `BAND_${id}`, takenBandCodes);
      return {
        id,
        uuid: existing?.uuid ?? `rl-${savedSetId}-${id}`,
        rating_level_set_id: savedSetId,
        code: bandCode,
        name: String(row.name).trim(),
        min_score: Math.round(Number(row.min_score) * 100) / 100,
        guide_percent:
          !useDistributionGuide.value || String(row.guide_percent ?? '').trim() === ''
            ? null
            : Math.round(Number(row.guide_percent) * 100) / 100,
        is_reward_eligible: Boolean(row.is_reward_eligible),
        is_underperformance: Boolean(row.is_underperformance),
        description: String(row.description ?? '').trim() || null,
        colour: String(row.colour ?? '').trim() || null,
        order: idx + 1,
        state: row.state || 'active'
      };
    }
  });

  if (hadChangesOnEdit) {
    recordPmsActivityChange({
      entityKind: 'rating_level_set',
      recordId: savedSetId,
      category: 'edit',
      action: `updated band set details and ${orderedLevels.length} rating levels`
    });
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
          title="Locked by Owning Framework Version"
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
            v-model="form.performance_framework_id"
            label="Framework"
            placeholder="Select Framework"
            :options="frameworkOptions"
            required
            :disabled="isLockedSet"
            :hint="form.performance_framework_id ? `Score scale ceiling: ${targetScoreMax.toFixed(2)}` : ''"
            :error="fieldErrors.performance_framework_id"
            data-problem="performance_framework_id"
            :teleport="true"
            @update:model-value="clearFieldError('performance_framework_id')"
          />
        </div>

        <div class="controls-checkbox-grid">
          <FormCheckbox
            v-model="form.is_default"
            size="md"
            label="Default Set"
            :description="defaultCheckboxDescription"
            :disabled="isLockedSet"
          />
          <FormCheckbox
            :model-value="useDistributionGuide"
            size="md"
            label="Use Distribution Guide (%)"
            description="Enables expected population share percentages across all bands (must sum to 100.00%, or remain unchecked so every band saves NULL)."
            :disabled="isLockedSet"
            @update:model-value="(v) => handleToggleDistributionGuide(Boolean(v))"
          />
        </div>
      </section>

      <BaseCollapsible v-model="isDescriptionOpen" title="Description" :default-open="false" radius="lg">
        <FormRichText
          v-model="form.description"
          placeholder=""
          :max-length="5000"
          :disabled="isLockedSet"
        />
      </BaseCollapsible>
    </div>

    <section v-else class="subtable-card" data-problem="levels">
      <BaseAlert
        v-if="isLockedSet"
        type="subtle"
        status="info"
        title="Locked by Owning Framework Version"
        :description="setLockInfo.reason"
      />

      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Rating Levels</h3>
          <p class="subtable-subtitle">
            Define ordered result bands, minimum score cutoffs (0.00–{{ targetScoreMax.toFixed(2) }}), and reward/consequence flags.
          </p>
        </div>
        <div class="subtable-stats-group">
          <div class="subtable-stat-box">
            <span class="subtable-stat-label">Bands</span>
            <span class="subtable-stat-value tabular-nums">{{ filledLevels.length }}</span>
          </div>
          <div v-if="useDistributionGuide" class="subtable-stat-box">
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
        :canAddRow="!isLockedSet"
        :canDelete="!isLockedSet"
        :canDuplicate="!isLockedSet"
        :newRowFactory="() => createDefaultLevelRow()"
      >
        <template #expand-modal="{ row }">
          <div class="modal-form-stack">
            <div class="modal-grid-2">
              <FormInput
                v-model="row.name"
                label="Name"
                placeholder=""
                required
                :disabled="isLockedSet"
                :error="getLevelNameError(row)"
              />
              <FormColorPicker
                v-model="row.colour"
                label="Colour"
                :clearable="true"
                :disabled="isLockedSet"
                :teleport="true"
              />
              <FormInput
                v-model="row.min_score"
                type="number"
                :min="0"
                :max="targetScoreMax"
                :step="1"
                label="Min Score"
                placeholder=""
                required
                :disabled="isLockedSet"
                :error="getLevelMinScoreError(row)"
              />
              <FormInput
                v-if="useDistributionGuide"
                v-model="row.guide_percent"
                type="number"
                :min="0"
                :max="100"
                :step="1"
                label="Guide (%)"
                placeholder=""
                required
                :disabled="isLockedSet"
                :error="getLevelGuideError(row)"
              />
            </div>
            <div class="modal-toggle-row">
              <FormCheckbox
                :model-value="row.is_reward_eligible"
                size="sm"
                label="Reward Eligible"
                description="Qualifies evaluations in this band for rewards."
                :disabled="isLockedSet"
                @update:model-value="(v) => { row.is_reward_eligible = Boolean(v); if (v) row.is_underperformance = false; }"
              />
              <FormCheckbox
                :model-value="row.is_underperformance"
                size="sm"
                label="Underperformance"
                description="Starts capacity-building and consequence counters."
                :disabled="isLockedSet"
                @update:model-value="(v) => { row.is_underperformance = Boolean(v); if (v) row.is_reward_eligible = false; }"
              />
            </div>
            <FormTextarea
              v-model="row.description"
              label="Description"
              placeholder=""
              :disabled="isLockedSet"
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
  align-items: start;
}

.controls-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 16px;
  align-items: start;
}

@media (max-width: 960px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3,
  .controls-checkbox-grid {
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

.modal-toggle-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 16px;
}

@media (max-width: 640px) {
  .modal-grid-2,
  .modal-toggle-row {
    grid-template-columns: 1fr;
  }
}
</style>
