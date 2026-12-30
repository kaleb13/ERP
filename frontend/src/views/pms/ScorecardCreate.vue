<script setup lang="ts">
import { ref, reactive, computed, watch, nextTick, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Target,
  Layers,
  ClipboardList,
  Award,
  ListChecks,
  MoreVertical,
  Save,
  Plus,
  Trash2,
  ExternalLink
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseButton from '../../components/common/ui/BaseButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import {
  frequencyBucket,
  bucketFitsPeriod,
  nextTargetWindow,
  windowLengthIssue,
  windowsOverlap,
  type TargetWindow,
  listTargetWindows
} from './targetWindows';
import { MEASURE_SIGNERS, getPlacedSigner, savePlacedSigner, sharedSigners } from './measureActualData';
import { findRangeGaps, type RangeGaps } from './standardRanges';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import {
  useProblemChecklist,
  fieldProblems,
  focusProblemTarget,
  rowTargets,
  type ChecklistProblem
} from '../../composables/useProblemChecklist';
import { getFrameworkAchievementBands } from './achievementBandData';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { formatDisplayDateRange } from '../../utils/dateFormat';
import {
  performancePeriodsStore,
  pmsEntitiesCatalog,
  getEntityById,
  getPeriodFramework
} from './performancePeriodData';
import {
  employeeOption,
  scorecardsStore,
  scorecardPerspectivesStore,
  scorecardObjectivesStore,
  scorecardMeasureRowsStore,
  toStoredScorecardMeasure,
  operatorFromPolarity,
  scorecardApprovalsStore,
  scorecardMeasureTargetsStore,
  scorecardMeasureAssignmentsStore,
  scorecardMeasureStandardsStore,
  scorecardObjectiveLinksStore,
  alignmentTypeOptions,
  type ScorecardAlignmentType,
  type ScorecardMeasureRecord,
  pmsOrgUnitsCatalog,
  pmsEmployeesCatalog,
  pmsCommitteesCatalog,
  pmsTeamsCatalog,
  pmsInitiativesCatalog,
  pmsThemesCatalog,
  pmsEvaluationSchemesCatalog,
  getUsableFormTemplates,
  objectiveOriginOptions,
  rollupMethodOptions,
  measureUnitOptions,
  measurePolarityOptions,
  measureScoringOptions,
  measureFrequencyOptions,
  rollupRelationOptions,
  getScorecardLevelById,
  getScorecardPerspectives,
  getScorecardObjectives,
  getScorecardMeasures,
  getPerspectiveRangeError,
  generateScorecardCode,
  findScorecardsForSubject,
  scorecardLevelRefs,
  scorecardPerspectiveRefs,
  objectiveLevelIdFor,
  getScorecardStateLabel,
  isScorecardEditable,
  findNewerVersion,
  retireReturnedVersion,
  carryOverScorecardChildren,
  removeScorecardChildren,
  type ScorecardObjectiveOrigin,
  type RollupMethod,
  type MeasureUnitType,
  type MeasurePolarity,
  type MeasureScoringMethod,
  type MeasureFrequency,
  type MeasureRollupRelation,
  type TargetBucket,
  type TargetOperator,
  type MeasureDimension,
  type MeasureAggregation,
  measureDimensionOptions,
  measureAggregationOptions,
  targetOperatorOptions,
  measureRequiresEvidence
} from './scorecardData';
import {
  freeObjectiveCode,
  levelLimits,
  maximumText,
  minimumText,
  perspectiveIdOf,
  requiredObjectives,
  sameObjectiveName
} from './scorecardLevelRules';
import {
  absoluteWeight,
  describeWeightGap,
  findWeightGaps,
  sumWeights,
  weightRulesFor
} from './scorecardWeights';
import { strategicObjectivesStore, currencyOptions } from './d1/strategyData';
import { frameworksStore } from './d1/pmsFrameworkData';
import {
  addSharedMeasure,
  indicatorTypeOptions,
  measuresStore,
  type MeasureIndicatorType
} from './d1/measuresData';
import {
  createShareRow,
  followShare,
  getShareError,
  holderPlaceholder,
  holdersOfType,
  holderTypeOptions,
  isDividedMeasure,
  matchHolderToType,
  shareHolderOptions,
  toShareRecord,
  toShareRow,
  totalUnitShares,
  type ShareRow
} from './measureShares';
import { ratingScalesStore, getActiveScalePoints } from './ratingScaleData';
import { getSchemeComponentsOrdered, getComponentTypeLabel } from './evaluationSchemeData';

const todayIso = () => new Date().toISOString().slice(0, 10);

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const reviseId = computed(() => (route.query.reviseId ? Number(route.query.reviseId) : null));
const isEditMode = computed(() => editId.value !== null);
const isReviseMode = computed(() => reviseId.value !== null);

const sourceScorecard = computed(() => {
  const id = editId.value ?? reviseId.value;
  return id !== null ? scorecardsStore.value.find((s) => s.id === id) || null : null;
});

type TabId = 'details' | 'perspectives' | 'objectives' | 'measures' | 'standards';
const activeTab = ref<TabId>('details');

const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);

const fieldErrors = reactive<Record<string, string>>({});
function clearFieldError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

function stripRichHtml(html: string | null | undefined): string {
  return (html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

const form = reactive({
  name: '',
  entity_id: '',
  performance_period_id: '',
  scorecard_level_id: '',
  parent_id: '',
  organization_unit_id: '',
  employee_id: '',
  performance_team_id: '',
  committee_id: '',
  strategic_initiative_id: '',
  strategic_theme_id: '',
  supervisor_employee_id: '',
  evaluation_scheme_id: '',
  performance_form_template_id: '',
  monitoring_modality: '',
  revision_reason: ''
});

interface PerspectiveDraftRow {
  id: number;
  perspective_id: string;
  weight_percent: number | '';
}

interface ObjectiveDraftRow {
  /** Set on rows that sit under a parent objective. */
  is_child?: boolean;
  id: number;
  perspective_id: string;
  code: string;
  name: string;
  weight_percent: number | '';
  origin: ScorecardObjectiveOrigin;
  rollup_method: RollupMethod;
  assigned_by_employee_id: string;
  committee_id: string;
  evaluation_scheme_component_id: string;
  is_mandatory: boolean;
  statement: string;
  strategic_objective_id: string;
  origin_approved_by_employee_id: string;
  origin_approved_at: string;
  /** The objective in the Parent Scorecard this one helps. */
  parent_goal_id: string;
  alignment: ScorecardAlignmentType | '';
  contribution_percent: number | '';
  /** Further goals above that it also helps. Rare, so they are added in the row's popup. */
  other_goals: OtherGoalRow[];
}

interface OtherGoalRow {
  id: number;
  parent_goal_id: string;
  alignment: ScorecardAlignmentType | '';
  contribution_percent: number | '';
}

interface MeasureDraftRow {
  id: number;
  objective_code: string;
  /** A measure's id from the Measures page, 'custom' for one added on this scorecard, or empty. */
  measure_choice: string;
  /** Added on this scorecard; joins the Measures page on save. Older one-off measures stay here only. */
  is_new_measure: boolean;
  /** Only the Measures page keeps this, so only a new measure asks for it. */
  indicator_type: MeasureIndicatorType | '';
  measure_id: string;
  /** The measure in the Parent Scorecard this one came from. */
  parent_measure_id: string;
  name: string;
  unit: MeasureUnitType | '';
  polarity: MeasurePolarity | '';
  scoring_method: MeasureScoringMethod | '';
  frequency: MeasureFrequency | '';
  weight_percent: number | '';
  baseline_value: number | '';
  target_value: number | '';
  threshold_value: number | '';
  stretch_value: number | '';
  rollup_relation: MeasureRollupRelation;
  requires_evidence: boolean;
  is_bonus: boolean;
  remark: string;
  description: string;
  dimension: MeasureDimension | '';
  aggregation: MeasureAggregation | '';
  currency_id: string;
  rating_scale_id: string;
  score_cap_percent: number | '';
  score_floor_percent: number | '';
  /** Draft id of the composite row this component belongs to. */
  component_of: string;
  target_operator: TargetOperator | '';
  target_value_max: number | '';
  target_text: string;
  tolerance_value: number | '';
  tolerance_percent: number | '';
  range_min: number | '';
  range_max: number | '';
  data_source: string;
  /** Who confirms its results: an employee's id, MEASURE_SIGNERS, or empty for nobody. */
  signed_by: string;
}

/** ScorecardMeasureTarget and ScorecardMeasureStandard rows point at a measure row by its draft id. */
interface TargetDraftRow {
  id: number;
  measure_row_id: string;
  bucket: TargetBucket | '';
  bucket_start: string;
  bucket_end: string;
  target_value: number | '';
  target_operator: TargetOperator | '';
  is_cumulative: boolean;
  /** `start|end`; one pick in the Dates column sets both. */
  window: string;
}

interface MeasureShareRow extends ShareRow {
  measure_row_id: string;
}

interface StandardDraftRow {
  id: number;
  measure_row_id: string;
  rating_scale_point_id: string;
  level_name: string;
  min_value: number | '';
  max_value: number | '';
  standard_text: string;
}

const selectedPeriod = computed(
  () =>
    performancePeriodsStore.value.find((p) => String(p.id) === form.performance_period_id) ||
    performancePeriodsStore.value[0]
);

const pinnedFramework = computed(() =>
  getPeriodFramework(selectedPeriod.value?.performance_framework_id || 1)
);

const usesPerspectives = computed(() => pinnedFramework.value.uses_perspectives);

const weightRules = computed(() => weightRulesFor(pinnedFramework.value.id));

const selectedLevel = computed(() =>
  form.scorecard_level_id ? getScorecardLevelById(Number(form.scorecard_level_id)) : null
);

const availablePerspectives = computed(() =>
  scorecardPerspectiveRefs().filter((p) => p.performance_framework_id === pinnedFramework.value?.id)
);

const createDefaultPerspectiveRow = (): PerspectiveDraftRow => {
  return {
    id: Date.now() + Math.random(),
    perspective_id: '',
    weight_percent: ''
  };
};

/** Next free number, so a code is never reused after a row is removed (measures link by code). */
function nextCodeNumber(prefix: string, taken: Array<{ code: string }>): number {
  return 1 + taken.reduce((max, r) => {
    const n = r.code.startsWith(prefix) ? Number(r.code.slice(prefix.length)) : 0;
    return Math.max(max, Number.isFinite(n) ? n : 0);
  }, 0);
}

const createDefaultObjectiveRow = (): ObjectiveDraftRow => {
  const nextNum = nextCodeNumber('OBJ-', objectiveRows.value);
  return {
    id: Date.now() + Math.random(),
    perspective_id: '',
    code: `OBJ-${nextNum}`,
    name: '',
    weight_percent: '',
    origin: 'planned',
    rollup_method: 'average',
    assigned_by_employee_id: '',
    committee_id: '',
    evaluation_scheme_component_id: '',
    is_mandatory: false,
    statement: '',
    strategic_objective_id: '',
    origin_approved_by_employee_id: '',
    origin_approved_at: '',
    parent_goal_id: '',
    alignment: '',
    contribution_percent: '',
    other_goals: []
  };
};

const createDefaultMeasureRow = (): MeasureDraftRow => {
  return {
    id: Date.now() + Math.random(),
    objective_code: '',
    measure_choice: '',
    is_new_measure: false,
    indicator_type: '',
    measure_id: '',
    parent_measure_id: '',
    name: '',
    unit: '',
    polarity: '',
    scoring_method: '',
    frequency: '',
    weight_percent: '',
    baseline_value: '',
    target_value: '',
    threshold_value: '',
    stretch_value: '',
    rollup_relation: 'cascaded',
    requires_evidence: true,
    is_bonus: false,
    remark: '',
    description: '',
    dimension: '',
    aggregation: '',
    currency_id: '',
    rating_scale_id: '',
    score_cap_percent: '',
    score_floor_percent: '',
    component_of: '',
    target_operator: '',
    target_value_max: '',
    target_text: '',
    tolerance_value: '',
    tolerance_percent: '',
    range_min: '',
    range_max: '',
    data_source: '',
    signed_by: ''
  };
};

interface ChildObjectiveSection {
  id: number;
  parent_code: string;
  isOpen?: boolean;
  rows: ObjectiveDraftRow[];
}

const createDefaultChildObjectiveRow = (
  parentCode: string,
  existingRows: ObjectiveDraftRow[] = []
): ObjectiveDraftRow => {
  const nextNum = nextCodeNumber(parentCode ? `${parentCode}.` : 'SUB-', existingRows);
  return {
    is_child: true,
    id: Date.now() + Math.random(),
    perspective_id: '',
    code: parentCode ? `${parentCode}.${nextNum}` : `SUB-${nextNum}`,
    name: '',
    weight_percent: '',
    origin: 'planned',
    rollup_method: 'average',
    assigned_by_employee_id: '',
    committee_id: '',
    evaluation_scheme_component_id: '',
    is_mandatory: false,
    statement: '',
    strategic_objective_id: '',
    origin_approved_by_employee_id: '',
    origin_approved_at: '',
    parent_goal_id: '',
    alignment: '',
    contribution_percent: '',
    other_goals: []
  };
};

const perspectiveRows = ref<PerspectiveDraftRow[]>([]);
const objectiveRows = ref<ObjectiveDraftRow[]>([]);
const childSections = ref<ChildObjectiveSection[]>([]);
const measureRows = ref<MeasureDraftRow[]>([]);
const targetRows = ref<TargetDraftRow[]>([]);
/** Targets are optional, so the section starts closed. */
const targetsOpen = ref(false);
/** Shares are optional too. */
const shareRows = ref<MeasureShareRow[]>([]);
const sharesOpen = ref(false);
const standardRows = ref<StandardDraftRow[]>([]);

const createDefaultTargetRow = (): TargetDraftRow => ({
  id: Date.now() + Math.random(),
  measure_row_id: '',
  bucket: '',
  bucket_start: '',
  bucket_end: '',
  target_value: '',
  target_operator: '',
  is_cumulative: false,
  window: ''
});

const createMeasureShareRow = (): MeasureShareRow => ({ ...createShareRow(), measure_row_id: '' });

const createDefaultStandardRow = (): StandardDraftRow => ({
  id: Date.now() + Math.random(),
  measure_row_id: '',
  rating_scale_point_id: '',
  level_name: '',
  min_value: '',
  max_value: '',
  standard_text: ''
});

// Targets, shares and standards go with their measure when it is removed
watch(
  () => measureRows.value.map((m) => String(m.id)).join('|'),
  () => {
    const ids = new Set(measureRows.value.map((m) => String(m.id)));
    const kept = (r: { measure_row_id: string }) => !r.measure_row_id || ids.has(r.measure_row_id);
    if (!targetRows.value.every(kept)) targetRows.value = targetRows.value.filter(kept);
    if (!shareRows.value.every(kept)) shareRows.value = shareRows.value.filter(kept);
    if (!standardRows.value.every(kept)) standardRows.value = standardRows.value.filter(kept);
    measureRows.value.forEach((m) => {
      if (m.component_of && !ids.has(m.component_of)) m.component_of = '';
    });
  }
);

const parentObjectiveOptions = computed(() =>
  objectiveRows.value
    .filter((o) => o.code.trim())
    .map((o) => ({
      value: o.code.trim(),
      label: o.name.trim() || 'Untitled Objective'
    }))
);

const totalChildObjectives = computed(() =>
  childSections.value.reduce((sum, s) => sum + s.rows.length, 0)
);

const cloneChildSections = (): ChildObjectiveSection[] =>
  childSections.value.map((s) => ({
    id: s.id,
    parent_code: s.parent_code,
    isOpen: s.isOpen,
    rows: s.rows.map((r) => ({ ...r }))
  }));

watch(parentObjectiveOptions, (opts) => {
  const validCodes = new Set(opts.map((o) => o.value));
  childSections.value.forEach((section) => {
    if (section.parent_code && !validCodes.has(section.parent_code)) {
      section.parent_code = '';
    }
  });
});

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    perspectiveRows: perspectiveRows.value,
    objectiveRows: objectiveRows.value,
    childSections: cloneChildSections(),
    measureRows: measureRows.value,
    targetRows: targetRows.value,
    shareRows: shareRows.value,
    standardRows: standardRows.value
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    perspectiveRows.value = snap.perspectiveRows;
    objectiveRows.value = snap.objectiveRows;
    childSections.value = snap.childSections;
    measureRows.value = snap.measureRows;
    targetRows.value = snap.targetRows;
    shareRows.value = snap.shareRows;
    standardRows.value = snap.standardRows;
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

const tabs = computed<BaseTabItem<TabId>[]>(() => {
  const list: BaseTabItem<TabId>[] = [
    { id: 'details', label: 'Details', icon: Target }
  ];
  if (usesPerspectives.value) {
    list.push({
      id: 'perspectives',
      label: 'Perspectives',
      icon: Layers,
      count: perspectiveRows.value.length
    });
  }
  list.push(
    {
      id: 'objectives',
      label: 'Objectives',
      icon: ClipboardList,
      ...tabProgress(objectiveCount.value, limits.value.objectives.min)
    },
    {
      id: 'measures',
      label: 'Measures',
      icon: Award,
      ...tabProgress(measureRows.value.length, limits.value.measures.min)
    }
  );
  if (showsStandards.value) {
    list.push({ id: 'standards', label: 'Standards', icon: ListChecks, count: bandedMeasureOptions.value.length });
  }
  return list;
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  const label = isReviseMode.value
    ? `Create Version (${sourceScorecard.value?.code || 'Scorecard'})`
    : isEditMode.value
    ? `Edit ${sourceScorecard.value?.code || 'Scorecard'}`
    : 'Create Scorecard';
  return [{ label: 'Scorecards', to: '/pms/scorecards' }, { label }];
});

// ─── Select Options ──────────────────────────────────────────────────────────

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

const periodOptions = computed(() =>
  performancePeriodsStore.value
    .filter((p) => !form.entity_id || String(p.entity_id) === form.entity_id)
    .map((p) => ({ value: String(p.id), label: `${p.name} (${p.code})` }))
);

const levelOptions = computed(() =>
  scorecardLevelRefs()
    .filter(
      (l) =>
        !form.performance_period_id ||
        l.performance_framework_id === pinnedFramework.value.id
    )
    .map((l) => ({ value: String(l.id), label: l.name }))
);

/** A plan sits under one from the level directly above, in the same period or a period that contains it. */
const parentScorecardOptions = computed(() => {
  const parentLevelId = selectedLevel.value?.parent_id;
  const periodIds = new Set<number>();
  let period = performancePeriodsStore.value.find((p) => String(p.id) === form.performance_period_id);
  while (period && !periodIds.has(period.id)) {
    periodIds.add(period.id);
    const above: number | null = period.parent_id;
    period = performancePeriodsStore.value.find((p) => p.id === above);
  }
  // A saved link stays visible even if it no longer fits, so editing never drops it silently.
  const savedParentId = scorecardsStore.value.find((s) => s.id === editId.value)?.parent_id;
  return scorecardsStore.value
    .filter(
      (s) =>
        s.id !== editId.value &&
        (!form.entity_id || String(s.entity_id) === form.entity_id) &&
        (s.id === savedParentId ||
          (s.scorecard_level_id === parentLevelId &&
            periodIds.has(s.performance_period_id) &&
            s.scorecard_state !== 'cancelled'))
    )
    .map((s) => ({ value: String(s.id), label: `${s.name} (${s.code})` }));
});

/** Why the list is empty, so the user knows what to do. */
const parentHint = computed(() => {
  if (!form.performance_period_id || !selectedLevel.value) return 'Select a period and level first.';
  if (parentScorecardOptions.value.length > 0) return '';
  return selectedLevel.value.parent_id
    ? 'No scorecard at the level above for this period yet.'
    : 'This is the top level, so it has no parent.';
});

// Say what a choice filled in or opened on another tab
const periodHint = computed(() =>
  form.performance_period_id && usesPerspectives.value && !copiesParentPerspectives.value
    ? 'Its framework sets the starting rows on the Perspectives tab.'
    : ''
);

const levelHint = computed(() => {
  if (!selectedLevel.value) return '';
  if (usesPerspectives.value && copiesParentPerspectives.value) {
    return 'Perspectives are copied from the Parent Scorecard.';
  }
  return selectedLevel.value.parent_id ? '' : 'Objective details now include Strategic Objective.';
});

const schemeHint = computed(() =>
  schemeComponentOptions.value.length > 0 ? 'Objective details now include Scheme Component.' : ''
);

const orgUnitOptions = computed(() =>
  pmsOrgUnitsCatalog
    .filter((u) => !form.entity_id || String(u.entity_id) === form.entity_id)
    .map((u) => ({ value: String(u.id), label: `${u.name} (${u.code})` }))
);

const employeeOptions = computed(() =>
  pmsEmployeesCatalog
    .filter((e) => !form.entity_id || String(e.entity_id) === form.entity_id)
    .map(employeeOption)
);

const supervisorOptions = computed(() =>
  pmsEmployeesCatalog
    .filter((e) => !form.entity_id || String(e.entity_id) === form.entity_id)
    .map(employeeOption)
);

const teamOptions = computed(() =>
  pmsTeamsCatalog
    .filter((t) => !form.entity_id || String(t.entity_id) === form.entity_id)
    .map((t) => ({ value: String(t.id), label: `${t.name} (${t.code})` }))
);

const committeeOptions = computed(() =>
  pmsCommitteesCatalog
    .filter((c) => !form.entity_id || String(c.entity_id) === form.entity_id)
    .map((c) => ({ value: String(c.id), label: `${c.name} (${c.code})` }))
);

const initiativeOptions = computed(() =>
  pmsInitiativesCatalog
    .filter((i) => !form.entity_id || String(i.entity_id) === form.entity_id)
    .map((i) => ({ value: String(i.id), label: `${i.name} (${i.code})` }))
);

const themeOptions = computed(() =>
  pmsThemesCatalog
    .filter((t) => !form.entity_id || String(t.entity_id) === form.entity_id)
    .map((t) => ({ value: String(t.id), label: `${t.name} (${t.code})` }))
);

const schemeOptions = computed(() =>
  pmsEvaluationSchemesCatalog
    .filter(
      (s) =>
        !form.performance_period_id ||
        s.performance_framework_id === pinnedFramework.value.id
    )
    .map((s) => ({ value: String(s.id), label: `${s.name} (${s.code})` }))
);

const schemeComponentOptions = computed(() => {
  if (!form.evaluation_scheme_id) return [];
  return getSchemeComponentsOrdered(Number(form.evaluation_scheme_id)).map((c) => ({
    value: String(c.id),
    label: `${getComponentTypeLabel(c.component_type_lookup_value_id)} (${c.weight_percent}%)`
  }));
});

const templateOptions = computed(() =>
  getUsableFormTemplates(
    ['plan'],
    form.performance_period_id ? pinnedFramework.value.id : null,
    Number(form.performance_form_template_id) || null
  )
    .map((t) => ({ value: String(t.id), label: `${t.name} (${t.code})` }))
);

const perspectiveSelectOptions = computed(() =>
  availablePerspectives.value.map((p) => ({
    value: String(p.id),
    label:
      p.min_weight_percent !== null && p.max_weight_percent !== null
        ? `${p.name} (${p.min_weight_percent}%–${p.max_weight_percent}%)`
        : p.name
  }))
);

/** An objective may only sit under a perspective that is on this scorecard. */
const objectivePerspectiveOptions = computed(() => {
  const onScorecard = new Set(perspectiveRows.value.map((p) => String(p.perspective_id)));
  return perspectiveSelectOptions.value.filter((o) => onScorecard.has(o.value));
});

/** Says so instead of dropping the link silently on save. */
function getObjectivePerspectiveError(row: Record<string, any>): string | undefined {
  if (!row.perspective_id) return undefined;
  return objectivePerspectiveOptions.value.some((o) => o.value === String(row.perspective_id))
    ? undefined
    : 'Not on the Perspectives tab';
}

const objectiveCodeOptions = computed(() => {
  const opts: Array<{ value: string; label: string }> = [];
  objectiveRows.value.forEach((o, idx) => {
    const code = o.code.trim() || `OBJ-${idx + 1}`;
    const parentLabel = o.name.trim() || 'Untitled Objective';
    opts.push({
      value: code,
      label: parentLabel
    });
    const section = childSections.value.find((s) => s.parent_code === code);
    if (section) {
      section.rows.forEach((c, cIdx) => {
        const childCode = c.code.trim() || `${code}.${cIdx + 1}`;
        opts.push({
          value: childCode,
          label: `${parentLabel} › ${c.name.trim() || 'Untitled Child'}`
        });
      });
    }
  });
  return opts;
});

const CUSTOM_MEASURE = 'custom';
const isCustomMeasure = (row: Record<string, any>) => row.measure_choice === CUSTOM_MEASURE;

/** Current measures this entity may place; diagnostic ones are only monitored, never weighted. */
const placeableMeasures = computed(() =>
  measuresStore.value.filter(
    (m) =>
      m.state === 'active' &&
      !m.effective_to &&
      !m.is_diagnostic &&
      (m.is_shared || String(m.entity_id) === form.entity_id)
  )
);

const findDictionaryMeasure = (id: string) => measuresStore.value.find((m) => String(m.id) === id);

/** Measures not yet used under the same objective. A chosen row keeps its measure and shows its own name. */
function measureChoiceOptions(row: Record<string, any>) {
  const used = new Set(
    measureRows.value
      .filter((m) => m.id !== row.id && m.measure_id && m.objective_code === row.objective_code)
      .map((m) => m.measure_id)
  );
  const options = placeableMeasures.value
    .filter((m) => String(m.id) !== row.measure_choice && !used.has(String(m.id)))
    .map((m) => ({ value: String(m.id), label: m.name, description: m.code }));
  if (!row.measure_choice) return options;

  const chosen = findDictionaryMeasure(row.measure_choice);
  const label = String(row.name ?? '').trim() || chosen?.name || 'New Measure';
  return [{ value: row.measure_choice, label, description: chosen?.code ?? (row.is_new_measure ? 'New measure' : 'Only on this scorecard') }, ...options];
}

/** Starts a new measure from the searched-for name. */
function createMeasureFromSearch(row: Record<string, any>, name: string) {
  if (row.measure_id) {
    Object.assign(row, {
      unit: '', polarity: '', frequency: '', scoring_method: '', aggregation: '', currency_id: '',
      rating_scale_id: '', score_cap_percent: '', range_min: '', range_max: ''
    });
  }
  row.measure_id = '';
  row.measure_choice = CUSTOM_MEASURE;
  row.is_new_measure = true;
  row.indicator_type = '';
  row.name = name;
}

/** Says what a dictionary measure already decides, so nobody has to enter it. */
function measureChoiceHint(row: Record<string, any>): string | undefined {
  if (isCustomMeasure(row)) {
    return row.is_new_measure && !row.component_of
      ? 'New. Saving also adds it to the Measures page.'
      : 'Only on this scorecard.';
  }
  if (!row.measure_id) return undefined;
  const label = (options: Array<{ value: string; label: string }>, value: string) =>
    options.find((o) => o.value === value)?.label ?? '';
  return [
    label(measureUnitOptions, row.unit),
    label(measurePolarityOptions, row.polarity),
    label(measureFrequencyOptions, row.frequency)
  ]
    .filter(Boolean)
    .join(' · ');
}

// ─── DynamicSubTable Column Definitions (3–5 Left-Aligned Scanning Columns) ──

/** Locked tiers inherit their weights, so there is nothing for the author to correct. */
function getRangeViolation(row: Record<string, any>): string | undefined {
  if (selectedLevel.value?.perspectives_locked || !row.perspective_id) return undefined;
  return getPerspectiveRangeError(Number(row.perspective_id), row.weight_percent);
}

/** No weight column when the framework counts every row equally. */
const usesColumn = (col: DynamicTableColumn) => weightRules.value.on || col.key !== 'weight_percent';

const perspectiveColumns = computed(() =>
  ([
  {
    key: 'perspective_id',
    label: 'Perspective',
    minWidth: '280px',
    type: 'select',
    options: perspectiveSelectOptions.value,
    placeholder: 'Select Perspective',
    unique: true
  },
  {
    key: 'weight_percent',
    label: 'Weight (%)',
    minWidth: '160px',
    type: 'number',
    min: 0,
    max: 100,
    step: 0.5,
    unit: '%',
    disabled: () => Boolean(selectedLevel.value?.perspectives_locked),
    error: getRangeViolation
  }
] as DynamicTableColumn[]).filter(usesColumn)
);

const objectiveColumns = computed<DynamicTableColumn[]>(() => {
  const cols: DynamicTableColumn[] = [
    {
      key: 'name',
      label: 'Objective Name',
      minWidth: '280px',
      type: 'text',
      disabled: isLevelObjective,
      disabledTitle: 'Every scorecard at this level has this objective.',
      subtitle: objectiveNote,
      subtitleWarning: objectiveNoteWarning
    }
  ];
  if (usesPerspectives.value) {
    cols.push({
      key: 'perspective_id',
      label: 'Perspective',
      minWidth: '200px',
      type: 'select',
      options: objectivePerspectiveOptions.value,
      error: getObjectivePerspectiveError,
      placeholder: 'Select Perspective'
    });
  }
  if (form.parent_id) {
    cols.push({
      key: 'parent_goal_id',
      label: 'Parent Goal',
      minWidth: '220px',
      type: 'select',
      options: parentGoalOptions.value,
      searchable: true,
      placeholder: 'Select Goal'
    });
    // Needed only once a goal is picked, so it stays away until then
    if (objectiveTreeRows.value.some((row) => row.parent_goal_id)) {
      cols.push({
        key: 'alignment',
        label: 'Alignment',
        minWidth: '160px',
        type: 'select',
        options: alignmentTypeOptions,
        placeholder: 'Select Alignment',
        disabled: (row) => !row.parent_goal_id
      });
    }
  }
  cols.push(
    {
      key: 'weight_percent',
      label: 'Weight (%)',
      minWidth: '170px',
      type: 'number',
      min: 0,
      max: 100,
      step: 0.5,
      unit: '%',
      subtitle: childWeightNote,
      subtitleWarning: childWeightWarning
    },
    {
      key: 'is_mandatory',
      label: 'Mandatory',
      minWidth: '120px',
      type: 'checkbox',
      modalLabel: 'Mandatory Objective',
      disabled: isLevelObjective,
      disabledTitle: 'Every scorecard at this level has this objective.',
      modalDescription: 'Every scorecard at this level gets this objective once this one is approved.'
    }
  );
  return cols.filter(usesColumn);
});

/** The table shows one flat list; each parent is followed by its children. */
const objectiveTreeRows = computed<any[]>({
  get: () =>
    objectiveRows.value.flatMap((parent) => [
      parent,
      ...(childSections.value.find((s) => s.parent_code === parent.code.trim())?.rows ?? [])
    ]),
  set: (rows) => {
    const parents: any[] = [];
    const sections: ChildObjectiveSection[] = [];
    rows.forEach((row) => {
      if (!row.is_child) {
        parents.push(row);
        return;
      }
      const code = parents[parents.length - 1]?.code.trim();
      if (!code) return;
      let section = sections.find((s) => s.parent_code === code);
      if (!section) {
        const id = childSections.value.find((s) => s.parent_code === code)?.id ?? Date.now() + Math.random();
        section = { id, parent_code: code, rows: [] };
        sections.push(section);
      }
      section.rows.push(row);
    });
    objectiveRows.value = parents;
    childSections.value = sections;
  }
});

const isChildObjective = (row: any) => Boolean(row?.is_child);

/** What every scorecard at this level must have in this period. */
const levelObjectives = computed(() =>
  form.performance_period_id && form.scorecard_level_id
    ? requiredObjectives(Number(form.performance_period_id), Number(form.scorecard_level_id))
    : []
);

/** The row that holds each of them; it keeps its name and cannot be removed. */
const levelRowIds = computed(
  () =>
    new Set(
      levelObjectives.value
        .map((o) => objectiveTreeRows.value.find((row) => sameObjectiveName(String(row.name ?? ''), o.name))?.id)
        .filter((id) => id !== undefined)
    )
);
const isLevelObjective = (row: any) => levelRowIds.value.has(row.id);

/** Rows this form added for the level, so choosing another level takes them away again. */
const addedForLevel = new Set<number>();

function syncLevelObjectives() {
  const needed = levelObjectives.value;
  const kept = objectiveRows.value.filter(
    (row) => !addedForLevel.has(row.id) || needed.some((o) => sameObjectiveName(o.name, row.name))
  );
  const missing = needed.filter(
    (o) => !objectiveTreeRows.value.some((row) => sameObjectiveName(String(row.name ?? ''), o.name))
  );
  if (kept.length === objectiveRows.value.length && !missing.length) return;
  const codes = [...kept, ...childSections.value.flatMap((s) => s.rows)].map((o) => o.code);
  objectiveRows.value = [
    ...kept,
    ...missing.map((o) => {
      const code = freeObjectiveCode(o.code, codes);
      codes.push(code);
      const row: ObjectiveDraftRow = {
        ...createDefaultObjectiveRow(),
        code,
        name: o.name,
        statement: o.statement,
        perspective_id: String(perspectiveIdOf(o) ?? ''),
        origin: o.origin,
        rollup_method: o.rollup_method,
        assigned_by_employee_id: o.assigned_by_employee_id ? String(o.assigned_by_employee_id) : '',
        committee_id: o.committee_id ? String(o.committee_id) : '',
        strategic_objective_id: o.strategic_objective_id ? String(o.strategic_objective_id) : '',
        is_mandatory: true
      };
      addedForLevel.add(row.id);
      return row;
    })
  ];
}

const limits = computed(() =>
  levelLimits(pinnedFramework.value.id, form.scorecard_level_id ? Number(form.scorecard_level_id) : null)
);
const objectiveCount = computed(() => objectiveRows.value.length + totalChildObjectives.value);
/** Until a level is chosen its limits are not known, so the tabs show plain counts. */
const tabProgress = (count: number, min: number) =>
  form.scorecard_level_id && count < min
    ? { count: `${count} of ${min}`, countColor: 'warning' as const }
    : { count };

/** Objectives already saved as mandatory cannot be removed. */
const savedMandatoryIds = computed(
  () =>
    new Set(
      (editId.value ? getScorecardObjectives(editId.value) : [])
        .filter((o) => o.is_mandatory)
        .map((o) => o.id)
    )
);

/** A parent is locked too, because removing it would remove its mandatory child. */
function isObjectiveRowLocked(row: any): boolean {
  if (savedMandatoryIds.value.has(row.id) || isLevelObjective(row)) return true;
  if (row.is_child) return false;
  const section = childSections.value.find((s) => s.parent_code === row.code.trim());
  return Boolean(section?.rows.some((child) => savedMandatoryIds.value.has(child.id) || isLevelObjective(child)));
}

const createChildObjective = (parent: any, siblings: any[]) => ({
  ...createDefaultChildObjectiveRow(parent.code.trim(), siblings),
  perspective_id: parent.perspective_id
});

/** Under a parent's name: what its children add up to. */
const childWeightNote = (row: any): string => {
  if (row.is_child || !weightRules.value.on) return '';
  const rows = childSections.value.find((s) => s.parent_code === row.code.trim())?.rows ?? [];
  if (rows.length === 0) return '';
  const total = sumWeights(rows.map((r) => ({ weight: r.weight_percent })));
  const expected = weightRules.value.mode === 'share_of_total' ? Number(row.weight_percent) || 0 : 100;
  return `Children ${total} / ${expected}%`;
};

/** Why a parent's children do not add up; shown under the parent's weight. */
const childWeightWarning = (row: any): string => {
  if (row.is_child) return '';
  const gap = weightGaps.value.find((g) => g.kind === 'children' && g.objective === row.code.trim());
  if (!gap) return '';
  const off = Number((gap.expected - gap.total).toFixed(2));
  return `Child weights are ${Math.abs(off)}% ${off > 0 ? 'short of' : 'over'} ${gap.expected}%.`;
};

/** Measures placed on each objective, by objective code. */
const measureCountByObjective = computed(() => {
  const counts = new Map<string, number>();
  measureRows.value.forEach((m) => {
    if (m.objective_code) counts.set(m.objective_code, (counts.get(m.objective_code) ?? 0) + 1);
  });
  return counts;
});

const hasChildObjectives = (row: any): boolean =>
  !row.is_child && (childSections.value.find((s) => s.parent_code === row.code.trim())?.rows.length ?? 0) > 0;

const measureCountLabel = (count: number) => `${count} ${count === 1 ? 'measure' : 'measures'}`;

/** Line under an objective: children total on a parent, measure count on the objective that is measured. */
const objectiveNote = (row: any): string => {
  const count = measureCountByObjective.value.get(row.code.trim()) ?? 0;
  if (hasChildObjectives(row)) return count ? measureCountLabel(count) : '';
  if (!String(row.name ?? '').trim()) return '';
  return count ? measureCountLabel(count) : 'No measure yet';
};

/** A parent is measured through its children; any other objective needs a measure of its own. */
const objectiveNoteWarning = (row: any): string => {
  if (hasChildObjectives(row)) return '';
  // Stays quiet until the Measures table has rows
  if (!String(row.name ?? '').trim() || measureRows.value.length === 0) return '';
  return measureCountByObjective.value.has(row.code.trim())
    ? ''
    : 'Add a measure for this objective on the Measures tab.';
};

/** The alert above the table covers the parent objectives only. */
const objectiveWeightIssues = computed(() => {
  return weightGaps.value.filter((g) => g.kind === 'objectives').map(describeWeightGap);
});

/** A measure must say which objective it measures; it is never attached to one by guess. */
function getMeasureObjectiveError(row: Record<string, any>): string | undefined {
  if (!String(row.name ?? '').trim()) return undefined;
  return objectiveCodeOptions.value.some((o) => o.value === row.objective_code)
    ? undefined
    : 'Select an objective';
}

/** Short unit shown beside a measure's numbers. */
const measureUnitTag = (row: Record<string, any>): string => {
  switch (row.unit) {
    case 'percent': return '%';
    case 'currency': return String(row.currency_id || '');
    case 'days': return 'days';
    case 'hours': return 'hrs';
    case 'ratio': return 'x';
    case 'milestone': return 'MS';
    default: return '';
  }
};

/** The columns hold every required value; these need one more that another choice opened in the row's details. */
const needsOwnRules = (row: Record<string, any>) => isCustomMeasure(row) && !row.component_of;

/** New measures that go to the Measures page; components only exist inside their composite. */
const joinsMeasuresPage = (row: Record<string, any>) => needsOwnRules(row) && Boolean(row.is_new_measure);

const isRepeatedMeasure = (row: Record<string, any>) => {
  const name = String(row.name ?? '').trim().toLowerCase();
  return (
    isCustomMeasure(row) &&
    Boolean(name && row.objective_code) &&
    measureRows.value.some(
      (m) =>
        m.id !== row.id &&
        m.objective_code === row.objective_code &&
        m.component_of === row.component_of &&
        m.name.trim().toLowerCase() === name
    )
  );
};

function getMeasureChoiceError(row: Record<string, any>): string | undefined {
  if (!isCustomMeasure(row)) return undefined;
  if (!String(row.name ?? '').trim()) return 'Search a name to add it';
  return isRepeatedMeasure(row) ? 'Already under this objective' : undefined;
}

/**
 * Adds finished new measures to the Measures page and returns each row's measure id.
 * The same new measure under two objectives becomes one record. Unfinished draft rows wait.
 */
function addNewMeasures(): Map<number, number> {
  const idByRow = new Map<number, number>();
  const idByDefinition = new Map<string, number>();
  measureRows.value.forEach((m) => {
    const complete =
      m.name.trim() && m.indicator_type && m.unit && m.polarity && m.frequency && m.aggregation && m.scoring_method;
    if (!joinsMeasuresPage(m) || !complete) return;
    if (missesCurrency(m) || missesRange(m) || missesScale(m)) return;
    const key = [
      m.name.trim().toLowerCase(), m.indicator_type, m.unit, m.currency_id, m.polarity, m.aggregation
    ].join('|');
    const id =
      idByDefinition.get(key) ??
      addSharedMeasure({
        name: m.name.trim(),
        description: m.description.trim(),
        entity_id: Number(form.entity_id),
        indicator_type: m.indicator_type as MeasureIndicatorType,
        frequency: m.frequency as MeasureFrequency,
        unit: m.unit as MeasureUnitType,
        dimension: m.dimension || null,
        currency: m.unit === 'currency' ? m.currency_id : null,
        polarity: m.polarity as MeasurePolarity,
        range_min: usesRange(m) ? numberOrNull(m.range_min) : null,
        range_max: usesRange(m) ? numberOrNull(m.range_max) : null,
        scoring_method: savedScoringMethod(m) as MeasureScoringMethod,
        score_cap_percent: numberOrNull(m.score_cap_percent),
        score_floor_percent: numberOrNull(m.score_floor_percent),
        tolerance_value: usesTolerance(m) ? numberOrNull(m.tolerance_value) : null,
        tolerance_percent: usesTolerance(m) ? numberOrNull(m.tolerance_percent) : null,
        rating_scale_id:
          m.scoring_method === 'qualitative' && m.rating_scale_id ? Number(m.rating_scale_id) : null,
        aggregation: m.aggregation as MeasureAggregation,
        data_source: m.data_source.trim(),
        requires_evidence: m.requires_evidence
      });
    idByDefinition.set(key, id);
    idByRow.set(m.id, id);
  });
  return idByRow;
}

/** Required values another choice opens. Their columns appear once a row needs them. */
const missesCurrency = (row: Record<string, any>) =>
  needsOwnRules(row) && row.unit === 'currency' && !row.currency_id;
const missesRange = (row: Record<string, any>) =>
  needsOwnRules(row) &&
  row.polarity === 'within_range' &&
  (!hasValue(row.range_min) || !hasValue(row.range_max));
const missesScale = (row: Record<string, any>) =>
  needsOwnRules(row) && row.scoring_method === 'qualitative' && !row.rating_scale_id;

const measureColumns = computed(() =>
  ([
  {
    key: 'objective_code',
    label: 'Objective',
    minWidth: '200px',
    type: 'select',
    options: objectiveCodeOptions.value,
    placeholder: 'Select Objective',
    error: getMeasureObjectiveError
  },
  {
    key: 'measure_choice',
    label: 'Measure',
    minWidth: '240px',
    type: 'select',
    rowOptions: measureChoiceOptions,
    searchable: true,
    searchPlaceholder: 'Search or add new...',
    placeholder: 'Select Measure',
    onCreate: createMeasureFromSearch,
    error: getMeasureChoiceError
  },
  // A picked measure fills these; its definition stays read-only here
  {
    key: 'indicator_type',
    label: 'Type',
    minWidth: '130px',
    type: 'select',
    options: indicatorTypeOptions,
    placeholder: 'Select Type',
    disabled: (row) => !joinsMeasuresPage(row)
  },
  {
    key: 'unit',
    label: 'Unit',
    minWidth: '140px',
    type: 'select',
    options: measureUnitOptions,
    placeholder: 'Select Unit',
    disabled: (row) => Boolean(row.measure_id)
  },
  ...(measureRows.value.some((m) => m.unit === 'currency')
    ? [
        {
          key: 'currency_id',
          label: 'Currency',
          minWidth: '140px',
          type: 'select' as const,
          options: currencyOptions,
          placeholder: 'Select Currency',
          disabled: (row: Record<string, any>) => row.unit !== 'currency' || Boolean(row.measure_id)
        }
      ]
    : []),
  {
    key: 'polarity',
    label: 'Polarity',
    minWidth: '170px',
    type: 'select',
    options: measurePolarityOptions,
    placeholder: 'Select Polarity',
    disabled: (row) => Boolean(row.measure_id)
  },
  ...(measureRows.value.some(usesRange)
    ? [
        {
          key: 'range_min',
          label: 'Range Min',
          minWidth: '130px',
          type: 'number' as const,
          disabled: (row: Record<string, any>) => !usesRange(row)
        },
        {
          key: 'range_max',
          label: 'Range Max',
          minWidth: '130px',
          type: 'number' as const,
          disabled: (row: Record<string, any>) => !usesRange(row),
          error: (row: Record<string, any>) =>
            usesRange(row) && hasValue(row.range_min) && hasValue(row.range_max) &&
            Number(row.range_min) > Number(row.range_max)
              ? 'Must not be below the minimum'
              : undefined
        }
      ]
    : []),
  {
    key: 'frequency',
    label: 'Frequency',
    minWidth: '150px',
    type: 'select',
    rowOptions: frequencyOptionsFor,
    placeholder: 'Select Frequency'
  },
  {
    key: 'aggregation',
    label: 'Aggregation',
    minWidth: '160px',
    type: 'select',
    options: measureAggregationOptions,
    placeholder: 'Select Aggregation',
    disabled: (row) => Boolean(row.measure_id)
  },
  {
    key: 'scoring_method',
    label: 'Method',
    minWidth: '160px',
    type: 'select',
    rowOptions: scoringOptionsFor,
    placeholder: 'Select Method',
    error: getMethodError
  },
  ...(measureRows.value.some((m) => m.scoring_method === 'qualitative')
    ? [
        {
          key: 'rating_scale_id',
          label: 'Rating Scale',
          minWidth: '170px',
          type: 'select' as const,
          options: qualitativeScaleOptions.value,
          placeholder: 'Select Scale',
          disabled: (row: Record<string, any>) => row.scoring_method !== 'qualitative'
        }
      ]
    : []),
  {
    key: 'target_value',
    label: 'Target',
    minWidth: '130px',
    type: 'number',
    step: 0.5,
    disabled: (row) => isCompositeRow(String(row.id)),
    unit: measureUnitTag
  },
  {
    key: 'weight_percent',
    label: 'Weight (%)',
    minWidth: '130px',
    type: 'number',
    min: 0,
    max: 100,
    step: 0.5,
    unit: '%',
    disabled: (row) => Boolean(row.component_of)
  },
  {
    key: 'signed_by',
    label: 'Signed By',
    minWidth: '200px',
    type: 'select',
    rowOptions: signerOptions,
    searchable: true,
    placeholder: 'Select Signer',
    disabled: (row) => isCompositeRow(String(row.id))
  }
] as DynamicTableColumn[]).filter(usesColumn)
);

/** The measure's own signers first, then people who may confirm its results; nobody confirms their own. */
function signerOptions(row: Record<string, any>) {
  const shared = sharedSigners(row.measure_id ? Number(row.measure_id) : null);
  return [
    ...(shared ? [{ value: MEASURE_SIGNERS, label: shared }] : []),
    ...employeeOptions.value.filter((e) => e.value !== form.employee_id || e.value === row.signed_by)
  ];
}

function signerHint(row: Record<string, any>) {
  if (row.signed_by === MEASURE_SIGNERS) return 'Set on the measure. Pick someone else for this scorecard only.';
  return row.signed_by
    ? 'Confirms each result before it counts.'
    : 'Optional. With nobody here, a result is final once saved.';
}

// ─── Composites, Methods & Strategic Links ───────────────────────────────────

/** A row that other rows are components of: it has no baseline or targets of its own. */
const isCompositeRow = (rowId: string) => measureRows.value.some((m) => m.component_of === rowId);

/** One level only, inside the same objective. */
function componentParentOptions(row: Record<string, any>) {
  if (isCompositeRow(String(row.id))) return [];
  return measureRows.value
    .filter(
      (m) =>
        m.id !== row.id &&
        !m.component_of &&
        m.name.trim() &&
        m.objective_code === row.objective_code
    )
    .map((m) => ({ value: String(m.id), label: m.name.trim() }));
}

const qualitativeScaleOptions = computed(() =>
  ratingScalesStore.value
    .filter((s) => s.use_lookup_value_id === 'qualitative_measure' || s.use_lookup_value_id === 'criterion')
    .filter((s) => s.state === 'active')
    .map((s) => ({ value: String(s.id), label: s.name }))
);

const usesTolerance = (row: Record<string, any>) =>
  row.scoring_method === 'exact_target' || row.scoring_method === 'range_tolerance';

const usesRange = (row: Record<string, any>) =>
  row.polarity === 'within_range' || row.scoring_method === 'range_tolerance';

/** Only the top scorecard's objectives are drawn straight from the strategic plan. */
const showsStrategicLink = (row: Record<string, any>) =>
  Boolean(row.strategic_objective_id) || (selectedLevel.value?.parent_id ?? null) === null;

const strategicObjectiveOptions = computed(() =>
  strategicObjectivesStore.value
    .filter(
      (o) => o.state === 'active' && o.strategic_plan_id === selectedPeriod.value?.strategic_plan_id
    )
    .map((o) => ({ value: String(o.id), label: `${o.code} · ${o.name}` }))
);

// ─── Links to the Parent Scorecard ───────────────────────────────────────────

const parentGoalOptions = computed(() =>
  form.parent_id
    ? getScorecardObjectives(Number(form.parent_id)).map((o) => ({ value: String(o.id), label: o.name }))
    : []
);

const parentMeasures = computed(() =>
  form.parent_id ? getScorecardMeasures(Number(form.parent_id)).filter((m) => !m.component_of_id) : []
);

/** Every goal above that a measure's objective helps. */
const goalsOfMeasure = (row: Record<string, any>): string[] => {
  const objective = objectiveTreeRows.value.find((o) => o.code.trim() === row.objective_code);
  return objective
    ? [objective.parent_goal_id, ...objective.other_goals.map((g: OtherGoalRow) => g.parent_goal_id)].filter(Boolean)
    : [];
};

/** Results are added up or averaged into the parent, so both must count the same thing, in the same direction. */
const countsLike = (row: Record<string, any>, parent: ScorecardMeasureRecord): boolean =>
  (!row.unit || row.unit === parent.unit) &&
  (!row.polarity || row.polarity === parent.polarity) &&
  (!row.currency_id || !parent.currency_id || String(row.currency_id) === String(parent.currency_id));

/** The matching measures of the goals this measure's objective helps, or of all goals when it has none. */
function parentMeasureOptions(row: Record<string, any>) {
  const goals = goalsOfMeasure(row);
  return parentMeasures.value
    .filter(
      (m) =>
        String(m.id) === row.parent_measure_id ||
        ((goals.length === 0 || goals.includes(String(m.scorecard_objective_id))) && countsLike(row, m))
    )
    .map((m) => ({ value: String(m.id), label: m.name }));
}

const otherGoalColumns = (row: Record<string, any>): DynamicTableColumn[] => [
  {
    key: 'parent_goal_id',
    label: 'Parent Goal',
    minWidth: '220px',
    type: 'select',
    options: parentGoalOptions.value.filter((o) => o.value !== row.parent_goal_id),
    searchable: true,
    unique: true,
    placeholder: 'Select Goal'
  },
  {
    key: 'alignment',
    label: 'Alignment',
    minWidth: '160px',
    type: 'select',
    options: alignmentTypeOptions,
    placeholder: 'Select Alignment'
  },
  {
    key: 'contribution_percent',
    label: 'Share (%)',
    minWidth: '130px',
    type: 'number',
    min: 0,
    max: 100,
    disabled: (goal) => goal.alignment !== 'contributory',
    disabledTitle: 'Only a contributory goal has a share.'
  }
];

const createOtherGoal = (): OtherGoalRow => ({
  id: Date.now() + Math.floor(Math.random() * 1000),
  parent_goal_id: '',
  alignment: '',
  contribution_percent: ''
});

const alignmentHints: Record<string, string> = {
  identical: 'This is the same goal, passed down.',
  contributory: 'This delivers a part of the parent goal.',
  influencing: 'This helps the parent goal indirectly.'
};

function savedParentGoal(
  objectiveId: number
): Pick<ObjectiveDraftRow, 'parent_goal_id' | 'alignment' | 'contribution_percent' | 'other_goals'> {
  const [first, ...others] = scorecardObjectiveLinksStore.value
    .filter((l) => l.scorecard_objective_id === objectiveId)
    .map((l) => ({
      id: l.id,
      parent_goal_id: String(l.parent_scorecard_objective_id),
      alignment: l.alignment,
      contribution_percent: l.contribution_percent ?? ('' as const)
    }));
  return {
    parent_goal_id: first?.parent_goal_id ?? '',
    alignment: first?.alignment ?? '',
    contribution_percent: first?.contribution_percent ?? '',
    other_goals: others
  };
}

const nextIdAfter = (rows: Array<{ id: number }>) => Math.max(0, ...rows.map((r) => r.id)) + 1;

/** Writes the goals each saved objective helps: the main one first, then the others. */
function saveParentGoals(objIdByCode: Map<string, number>) {
  const goals = new Set(parentGoalOptions.value.map((o) => o.value));
  objectiveTreeRows.value.forEach((row) => {
    const objectiveId = objIdByCode.get(row.code.trim());
    if (!objectiveId) return;
    const store = scorecardObjectiveLinksStore.value;
    const before = store.filter((l) => l.scorecard_objective_id === objectiveId);
    let nextId = nextIdAfter(store);
    const seen = new Set<string>();
    const links = [row, ...row.other_goals]
      .filter((g) => goals.has(g.parent_goal_id) && !seen.has(g.parent_goal_id) && seen.add(g.parent_goal_id))
      .map((g) => {
        const old = before.find((l) => String(l.parent_scorecard_objective_id) === g.parent_goal_id);
        return {
          id: old?.id ?? nextId++,
          scorecard_objective_id: objectiveId,
          parent_scorecard_objective_id: Number(g.parent_goal_id),
          alignment: (g.alignment || 'contributory') as ScorecardAlignmentType,
          contribution_percent: g.alignment === 'contributory' ? numberOrNull(g.contribution_percent) : null,
          rollup_method: old?.rollup_method ?? row.rollup_method,
          note: old?.note ?? null
        };
      });
    scorecardObjectiveLinksStore.value = [...store.filter((l) => l.scorecard_objective_id !== objectiveId), ...links];
  });
}

const needsOriginApproval = (row: Record<string, any>) =>
  row.origin === 'unplanned_assignment' || row.origin === 'committee_work';

// ─── Time-phased Targets & Rating Standards ──────────────────────────────────

/** Ordered finest first, so a bucket's position can be compared with the result frequency. */
const bucketOptions: Array<{ value: TargetBucket; label: string }> = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'half_month', label: 'Half-Month' },
  { value: 'month', label: 'Month' },
  { value: 'quarter', label: 'Quarter' },
  { value: 'half_year', label: 'Half-Year' },
  { value: 'year', label: 'Annual' }
];

const bucketRank = (bucket: TargetBucket) => bucketOptions.findIndex((b) => b.value === bucket);

const findMeasureRow = (rowId: string) => measureRows.value.find((m) => String(m.id) === rowId);

const namedMeasureOptions = computed(() =>
  measureRows.value
    .filter((m) => m.name.trim() && !isCompositeRow(String(m.id)))
    .map((m) => ({ value: String(m.id), label: m.name.trim() }))
);

const periodWindow = computed<TargetWindow | null>(() => {
  const period = selectedPeriod.value;
  return period?.period_start && period.period_end
    ? { start: period.period_start, end: period.period_end }
    : null;
});

const isFinerThanReading = (row: Record<string, any>, bucket: TargetBucket): boolean => {
  const frequency = findMeasureRow(row.measure_row_id)?.frequency;
  return frequency ? bucketRank(bucket) < bucketRank(frequencyBucket[frequency]) : false;
};

const isLongerThanPeriod = (bucket: TargetBucket): boolean =>
  periodWindow.value !== null && !bucketFitsPeriod(bucket, periodWindow.value);

/** No finer than the measure's results and no longer than the period. */
const bucketOptionsFor = (row: Record<string, any>) =>
  bucketOptions.filter((b) => !isFinerThanReading(row, b.value) && !isLongerThanPeriod(b.value));

/** Dated windows other rows hold for the same measure and bucket. */
const listedWindowsFor = (row: Record<string, any>): TargetWindow[] =>
  targetRows.value
    .filter(
      (t) =>
        t.id !== row.id &&
        t.measure_row_id === row.measure_row_id &&
        t.bucket === row.bucket &&
        t.bucket_start &&
        t.bucket_end
    )
    .map((t) => ({ start: t.bucket_start, end: t.bucket_end }));

const targetPick = (t: TargetDraftRow) => `${t.measure_row_id}|${t.bucket}`;
const targetDates = (t: TargetDraftRow) => `${t.bucket_start}|${t.bucket_end}`;

/** Starts the interval at how often the measure is read; a longer pick that still fits is kept. */
function defaultTargetBucket(row: Record<string, any>) {
  if (row.bucket && !isFinerThanReading(row, row.bucket)) return;
  const frequency = measureRows.value.find((m) => String(m.id) === row.measure_row_id)?.frequency;
  const bucket = frequency ? frequencyBucket[frequency] : '';
  row.bucket = bucket && !isLongerThanPeriod(bucket) ? bucket : '';
}

/** Fills the interval, then its next open window, once a measure is picked. */
function fillTargetDates(row: Record<string, any>) {
  if (row.measure_row_id) defaultTargetBucket(row);
  if (!row.measure_row_id || !row.bucket || !periodWindow.value) return;
  const next = nextTargetWindow(row.bucket, periodWindow.value, listedWindowsFor(row));
  row.bucket_start = next?.start ?? '';
  row.bucket_end = next?.end ?? '';
  row.window = next ? `${next.start}|${next.end}` : '';
}

/** Copies a pick in the Dates list to the two dates that are saved. */
function applyTargetWindow(row: Record<string, any>) {
  const [start = '', end = ''] = String(row.window || '').split('|');
  row.bucket_start = start;
  row.bucket_end = end;
}

// Picks made in the table fill here; the row popup edits its own copy, so it fills directly.
// Loaded, duplicated and undone rows keep the dates they came with.
let seenTargets = new Map<number, { pick: string; dates: string; window: string }>();
watch(
  () => targetRows.value.map((t) => `${t.id}|${targetPick(t)}|${targetDates(t)}|${t.window}`).join('\n'),
  () => {
    for (const t of targetRows.value) {
      const seen = seenTargets.get(t.id);
      if (!seen || seen.dates !== targetDates(t)) continue;
      if (seen.pick !== targetPick(t)) fillTargetDates(t);
      else if (seen.window !== t.window) applyTargetWindow(t);
    }
    seenTargets = new Map(
      targetRows.value.map((t) => [t.id, { pick: targetPick(t), dates: targetDates(t), window: t.window }])
    );
  }
);

const usesStandards = computed(() =>
  Boolean(frameworksStore.find((f) => f.id === pinnedFramework.value.id)?.uses_measure_standards)
);

const isBandedMeasure = (rowId: string) =>
  usesStandards.value &&
  !isCompositeRow(rowId) &&
  findMeasureRow(rowId)?.scoring_method === 'banded_level';

const bandedMeasureOptions = computed(() =>
  namedMeasureOptions.value.filter((o) => isBandedMeasure(o.value))
);

/** Without standards, a Banded measure is graded by the framework's achievement bands. */
const hasAchievementBands = computed(() =>
  getFrameworkAchievementBands(pinnedFramework.value.id).some((b) => b.state === 'active')
);

const canUseBanded = computed(() => usesStandards.value || hasAchievementBands.value);

/** Banded is offered only when the framework can turn a result into a level. */
/**
 * Linear and Capped Linear are one choice here: a score cap makes it capped on save.
 * Range Tolerance only makes sense for a Within Range measure.
 */
const scoringOptionsFor = (row: Record<string, any>) => {
  const current = row.scoring_method;
  return measureScoringOptions
    .filter((o) => {
      if (o.value === current) return true;
      if (o.value === 'capped_linear') return false;
      if (o.value === 'linear') return current !== 'capped_linear';
      if (o.value === 'range_tolerance') return row.polarity === 'within_range';
      return o.value !== 'banded_level' || canUseBanded.value;
    })
    .map((o) => (o.value === 'capped_linear' ? { ...o, label: 'Linear' } : o));
};

const isLinear = (row: Record<string, any>) =>
  row.scoring_method === 'linear' || row.scoring_method === 'capped_linear';

/** A dictionary measure without its own cap here keeps the dictionary's. */
const savedScoringMethod = (m: MeasureDraftRow): MeasureScoringMethod | '' => {
  if (!isLinear(m)) return m.scoring_method;
  if (hasValue(m.score_cap_percent)) return 'capped_linear';
  return m.measure_id ? m.scoring_method : 'linear';
};

/** A dictionary measure may be read less often than defined, never more often. */
const frequencyOptionsFor = (row: Record<string, any>) => {
  const own = findDictionaryMeasure(row.measure_id)?.frequency;
  if (!own) return measureFrequencyOptions;
  return measureFrequencyOptions.filter(
    (f) => f.value === row.frequency || bucketRank(frequencyBucket[f.value]) >= bucketRank(frequencyBucket[own])
  );
};

const getMethodError = (row: Record<string, any>): string | undefined =>
  row.scoring_method === 'banded_level' && !canUseBanded.value
    ? 'This framework has no levels for Banded'
    : undefined;

/** The Standards tab exists only while a measure is Banded. */
const showsStandards = computed(() => bandedMeasureOptions.value.length > 0);

watch(showsStandards, (shown) => {
  if (!shown && activeTab.value === 'standards') activeTab.value = 'measures';
});

/** Says what choosing Banded opened, since the Standards tab sits outside the popup. */
const getMethodHint = (row: Record<string, any>): string | undefined => {
  if (row.scoring_method !== 'banded_level') return undefined;
  if (usesStandards.value) return 'Set its levels in the Standards tab.';
  return hasAchievementBands.value ? "Levels come from the framework's achievement bands." : undefined;
};

const achievementPoints = computed(() =>
  ratingScalesStore.value
    .filter((s) => s.use_lookup_value_id === 'achievement_level' && s.state === 'active')
    .flatMap((s) => getActiveScalePoints(s.id))
);

const levelPointOptions = computed(() =>
  achievementPoints.value.map((p) => ({ value: String(p.id), label: p.name }))
);

function getBucketError(row: Record<string, any>): string | undefined {
  if (!row.bucket) return undefined;
  if (isFinerThanReading(row, row.bucket)) return 'Finer than the result frequency';
  if (isLongerThanPeriod(row.bucket)) return 'Longer than the period';
  if (
    row.measure_row_id &&
    !row.bucket_start &&
    !row.bucket_end &&
    periodWindow.value &&
    !nextTargetWindow(row.bucket, periodWindow.value, listedWindowsFor(row))
  ) {
    return 'Every window is already listed';
  }
  const repeated = targetRows.value.some(
    (t) =>
      t.id !== row.id &&
      t.measure_row_id === row.measure_row_id &&
      t.bucket === row.bucket &&
      t.bucket_start === row.bucket_start
  );
  return repeated && row.bucket_start ? 'This window is already listed' : undefined;
}

function getStartError(row: Record<string, any>): string | undefined {
  const start = selectedPeriod.value?.period_start;
  if (!row.bucket_start) return undefined;
  if (start && row.bucket_start < start) return 'Before the period starts';
  if (!row.measure_row_id || !row.bucket || !row.bucket_end || row.bucket_end < row.bucket_start) return undefined;
  const window = { start: row.bucket_start, end: row.bucket_end };
  // The same start date is already reported on the bucket
  return listedWindowsFor(row).some((w) => w.start !== window.start && windowsOverlap(w, window))
    ? 'Overlaps another window'
    : undefined;
}

function getEndError(row: Record<string, any>): string | undefined {
  if (!row.bucket_end) return undefined;
  if (row.bucket_start && row.bucket_end < row.bucket_start) return 'Before the start date';
  const end = selectedPeriod.value?.period_end;
  if (end && row.bucket_end > end) return 'After the period ends';
  if (!row.bucket || !row.bucket_start) return undefined;
  const issue = windowLengthIssue(row.bucket, { start: row.bucket_start, end: row.bucket_end }, end);
  if (!issue) return undefined;
  const bucket = bucketOptions.find((b) => b.value === row.bucket)?.label.toLowerCase();
  return `Too ${issue} for ${bucket}`;
}

const hasValue = (v: number | '' | null) => v !== '' && v !== null;

function getRangeError(row: Record<string, any>): string | undefined {
  const bounded = hasValue(row.min_value) || hasValue(row.max_value);
  if (!bounded) return undefined;
  const low = hasValue(row.min_value) ? Number(row.min_value) : -Infinity;
  const high = hasValue(row.max_value) ? Number(row.max_value) : Infinity;
  if (low > high) return 'Below the minimum';
  const overlaps = standardRows.value.some(
    (s) =>
      s.id !== row.id &&
      s.measure_row_id === row.measure_row_id &&
      (hasValue(s.min_value) || hasValue(s.max_value)) &&
      low <= (hasValue(s.max_value) ? Number(s.max_value) : Infinity) &&
      high >= (hasValue(s.min_value) ? Number(s.min_value) : -Infinity)
  );
  return overlaps ? 'Overlaps another level' : undefined;
}

const getWindowError = (row: Record<string, any>) => getStartError(row) || getEndError(row);

/** Every window of the interval inside the period that no other row holds, plus the row's own dates. */
function targetWindowOptions(row: Record<string, any>) {
  const taken = new Set(listedWindowsFor(row).map((w) => w.start));
  const windows =
    row.bucket && periodWindow.value
      ? listTargetWindows(row.bucket, periodWindow.value).filter((w) => !taken.has(w.start))
      : [];
  const options = windows.map((w) => ({
    value: `${w.start}|${w.end}`,
    label: formatDisplayDateRange(w.start, w.end)
  }));
  if (row.window && !options.some((o) => o.value === row.window)) {
    const [start, end] = String(row.window).split('|');
    options.unshift({ value: row.window, label: formatDisplayDateRange(start, end) });
  }
  return options;
}

// ─── Shared With: who takes a part of a measure ──────────────────────────────

// Shares follow their measure's target and way of adding up while the plan is being written
watch(
  () =>
    shareRows.value
      .map((s) => {
        const m = findMeasureRow(s.measure_row_id);
        return `${s.id}|${s.contribution_percent}|${m?.target_value}|${m?.aggregation}`;
      })
      .join('\n'),
  () =>
    shareRows.value.forEach((s) => {
      const m = findMeasureRow(s.measure_row_id);
      if (m) followShare(s, m);
    })
);

const shareHolders = computed(() =>
  shareHolderOptions(
    {
      entity_id: Number(form.entity_id),
      organization_unit_id: Number(form.organization_unit_id) || null,
      employee_id: Number(form.employee_id) || null
    },
    shareRows.value.map((s) => s.holder)
  )
);

/** Each unit, position or person takes a measure once. */
function holderOptionsFor(row: Record<string, any>) {
  const taken = shareRows.value
    .filter((s) => s.id !== row.id && row.measure_row_id && s.measure_row_id === row.measure_row_id)
    .map((s) => s.holder);
  return holdersOfType(shareHolders.value, row, taken);
}

watch(
  () => shareRows.value.map((s) => s.holder_type).join('|'),
  () => shareRows.value.forEach(matchHolderToType)
);

function getHolderError(row: Record<string, any>): string | undefined {
  if (!row.holder) return undefined;
  if (row.holder === `unit:${form.organization_unit_id}` || row.holder === `employee:${form.employee_id}`) {
    return "This scorecard is already theirs";
  }
  return shareRows.value.some(
    (s) => s.id !== row.id && s.measure_row_id === row.measure_row_id && s.holder === row.holder
  )
    ? 'Already has a share of this measure'
    : undefined;
}

function getShareRowError(row: Record<string, any>): string | undefined {
  const error = getShareError(row);
  const measure = findMeasureRow(row.measure_row_id);
  if (error || !measure || !isDividedMeasure(measure) || !row.holder.startsWith('unit:')) return error;
  const total = totalUnitShares(shareRows.value.filter((s) => s.measure_row_id === row.measure_row_id));
  return total > 100 ? `Units total ${total}%, over 100%` : undefined;
}

/** A share that already became a measure on another scorecard keeps its measure and holder. */
const isSharePassedDown = (row: Record<string, any>) =>
  scorecardMeasureAssignmentsStore.value.some(
    (a) => a.id === row.id && a.cascaded_scorecard_measure_id !== null
  );

const shareColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'measure_row_id',
    label: 'Measure',
    minWidth: '230px',
    type: 'select',
    options: namedMeasureOptions.value,
    placeholder: 'Select Measure',
    disabled: isSharePassedDown,
    disabledTitle: 'Already on another scorecard'
  },
  {
    key: 'holder_type',
    label: 'Shared With',
    minWidth: '140px',
    type: 'select',
    options: holderTypeOptions,
    placeholder: 'Select Type',
    disabled: isSharePassedDown,
    disabledTitle: 'Already on another scorecard'
  },
  {
    key: 'holder',
    label: 'Name',
    minWidth: '210px',
    type: 'select',
    rowOptions: holderOptionsFor,
    placeholder: holderPlaceholder,
    disabled: (row) => !row.holder_type || isSharePassedDown(row),
    disabledTitle: (row) => (row.holder_type ? 'Already on another scorecard' : 'Choose Shared With first'),
    error: getHolderError
  },
  {
    key: 'contribution_percent',
    label: 'Share (%)',
    minWidth: '130px',
    type: 'number',
    min: 0,
    max: 100,
    error: getShareRowError
  },
  {
    key: 'target_value',
    label: 'Target',
    minWidth: '130px',
    type: 'number',
    unit: (row) => {
      const measure = findMeasureRow(row.measure_row_id);
      return measure ? measureUnitTag(measure) : '';
    }
  }
]);

const targetColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'measure_row_id',
    label: 'Measure',
    minWidth: '230px',
    type: 'select',
    options: namedMeasureOptions.value,
    placeholder: 'Select Measure'
  },
  {
    key: 'bucket',
    label: 'Interval',
    minWidth: '150px',
    type: 'select',
    options: bucketOptions,
    rowOptions: bucketOptionsFor,
    placeholder: 'Select Interval',
    error: getBucketError
  },
  {
    key: 'window',
    label: 'Dates',
    minWidth: '230px',
    type: 'select',
    rowOptions: targetWindowOptions,
    placeholder: 'Select Dates',
    error: getWindowError
  },
  { key: 'target_value', label: 'Target', minWidth: '130px', type: 'number', step: 0.5 }
]);

const hasCriteria = (s: StandardDraftRow) =>
  hasValue(s.min_value) || hasValue(s.max_value) || Boolean(s.standard_text.trim());

const standardsOf = (measureRowId: string) =>
  standardRows.value.filter((s) => s.measure_row_id === measureRowId);

/**
 * Every Banded measure lists all its levels, in the scale's order. Rows of a measure that stops
 * being Banded stay out of sight and unsaved, so switching back brings them back.
 */
function listEveryLevel() {
  const missing = bandedMeasureOptions.value.flatMap(({ value }) => {
    const listed = new Set(standardsOf(value).map((s) => s.rating_scale_point_id));
    return levelPointOptions.value
      .filter((level) => !listed.has(level.value))
      .map((level) => ({
        ...createDefaultStandardRow(),
        measure_row_id: value,
        rating_scale_point_id: level.value,
        level_name: level.label
      }));
  });
  if (missing.length === 0) return;
  const position = new Map(levelPointOptions.value.map((level, i) => [level.value, i]));
  const at = (s: StandardDraftRow) => position.get(s.rating_scale_point_id) ?? position.size;
  standardRows.value = [...standardRows.value, ...missing].sort((a, b) => at(a) - at(b));
}
watch(() => bandedMeasureOptions.value.map((o) => o.value).join('|'), listEveryLevel);

const standardsOpen = ref<Record<string, boolean>>({});

/** One collapsible section per Banded measure; the first starts open. */
const standardSections = computed(() =>
  bandedMeasureOptions.value.map(({ value, label }, index) => {
    const rows = standardsOf(value);
    const filled = rows.filter(hasCriteria).length;
    const twin = bandedMeasureOptions.value.some((o) => o.value !== value && o.label === label);
    const objective = objectiveCodeOptions.value.find(
      (o) => o.value === findMeasureRow(value)?.objective_code
    )?.label;
    return {
      id: value,
      title: twin && objective ? `${label} (${objective})` : label,
      rows,
      open: standardsOpen.value[value] ?? index === 0,
      hasError: rows.some((s) => getRangeError(s)),
      status:
        filled === 0 && hasAchievementBands.value
          ? "Uses the framework's bands"
          : `${filled} of ${rows.length} filled`
    };
  })
);

function setStandards(measureRowId: string, rows: StandardDraftRow[]) {
  standardRows.value = [...standardRows.value.filter((s) => s.measure_row_id !== measureRowId), ...rows];
}

/** Gaps show once every level of a measure has a range, so they stay quiet while typing. */
const standardGaps = computed<RangeGaps>(() => {
  const all: RangeGaps = { below: new Map(), above: new Map() };
  for (const measure of bandedMeasureOptions.value) {
    const rows = standardRows.value.filter((s) => s.measure_row_id === measure.value);
    if (rows.length < levelPointOptions.value.length) continue;
    if (rows.some((s) => !hasValue(s.min_value) && !hasValue(s.max_value))) continue;
    const gaps = findRangeGaps(
      rows.map((s) => ({ id: s.id, min: numberOrNull(s.min_value), max: numberOrNull(s.max_value) })),
      findMeasureRow(measure.value)?.unit ?? ''
    );
    gaps.below.forEach((text, id) => all.below.set(id, text));
    gaps.above.forEach((text, id) => all.above.set(id, text));
  }
  return all;
});

/** Min and Max are in the measure's own unit. */
const standardUnitTag = (row: Record<string, any>): string => {
  const measure = findMeasureRow(row.measure_row_id);
  return measure ? measureUnitTag(measure) : '';
};

const standardColumns = computed<DynamicTableColumn[]>(() => [
  { key: 'level_name', label: 'Level', minWidth: '160px', type: 'readonly' },
  {
    key: 'min_value',
    label: 'Min',
    minWidth: '150px',
    type: 'number',
    step: 0.5,
    unit: standardUnitTag,
    warning: (row) => standardGaps.value.below.get(row.id)
  },
  {
    key: 'max_value',
    label: 'Max',
    minWidth: '150px',
    type: 'number',
    step: 0.5,
    error: getRangeError,
    unit: standardUnitTag,
    warning: (row) => standardGaps.value.above.get(row.id)
  },
  { key: 'standard_text', label: 'Criteria', minWidth: '240px', type: 'text' }
]);

/** Threshold, target and stretch must run in the direction the polarity says is better. */
function isOutOfOrder(m: MeasureDraftRow): boolean {
  if (m.polarity === 'within_range' || !hasValue(m.target_value)) return false;
  const sign = m.polarity === 'lower_is_better' ? -1 : 1;
  const target = Number(m.target_value) * sign;
  return (
    (hasValue(m.threshold_value) && Number(m.threshold_value) * sign > target) ||
    (hasValue(m.stretch_value) && Number(m.stretch_value) * sign < target)
  );
}

// ─── Weight Totals (Rule 7: Live Balance Meter; Submit Requires 100%) ────────

const totalPerspectiveWeight = computed(() =>
  Number(
    perspectiveRows.value.reduce((sum, r) => sum + (Number(r.weight_percent) || 0), 0).toFixed(2)
  )
);

const perspectiveWeightsOff = computed(
  () => weightRules.value.on && Math.abs(totalPerspectiveWeight.value - weightRules.value.total) > 0.01
);

const totalObjectiveWeight = computed(() =>
  Number(
    objectiveRows.value.reduce((sum, r) => sum + (Number(r.weight_percent) || 0), 0).toFixed(2)
  )
);

const weighedMeasures = computed(() =>
  measureRows.value
    .filter((r) => !r.is_bonus && !r.component_of && r.objective_code)
    .map((r) => ({ objective: r.objective_code.trim(), weight: r.weight_percent }))
);

/** Every group whose weights do not add up, by the framework's own rule. */
const weightGaps = computed(() =>
  findWeightGaps(
    weightRules.value,
    [
      ...objectiveRows.value.map((o) => ({
        key: o.code.trim(),
        parent: null,
        name: o.name.trim() || o.code.trim(),
        weight: o.weight_percent
      })),
      ...childSections.value.flatMap((s) =>
        s.rows.map((c) => ({
          key: c.code.trim(),
          parent: s.parent_code.trim(),
          name: c.name.trim() || c.code.trim(),
          weight: c.weight_percent
        }))
      )
    ],
    weighedMeasures.value
  )
);

const measureWeightHelp = computed(() => {
  if (!weightRules.value.on) return 'Every measure counts equally.';
  return weightRules.value.mode === 'share_of_total'
    ? "Weights under an objective add up to that objective's weight."
    : 'Weights under each objective add up to 100%.';
});

const measureWeightGaps = computed(() => weightGaps.value.filter((g) => g.kind === 'measures'));

function seedDefaultPerspectivesForFramework() {
  const list = availablePerspectives.value;
  if (list.length === 0) {
    perspectiveRows.value = [];
    return;
  }
  perspectiveRows.value = list.map((p, idx) => ({
    id: Date.now() + idx,
    perspective_id: String(p.id),
    weight_percent: p.default_weight_percent
  }));
}

/** A locked level copies the perspectives and weights of the scorecard directly above. */
const copiesParentPerspectives = computed(
  () => Boolean(selectedLevel.value?.perspectives_locked && selectedLevel.value?.parent_id)
);
/** True while the rows on screen are a locked copy, so leaving that level restores the defaults. */
let holdsParentCopy = false;

function syncPerspectivesWithLevel() {
  if (!usesPerspectives.value) return;
  if (copiesParentPerspectives.value) {
    const parentRows = form.parent_id ? getScorecardPerspectives(Number(form.parent_id)) : [];
    perspectiveRows.value = parentRows.map((p, idx) => ({
      id: Date.now() + idx,
      perspective_id: String(p.perspective_id),
      weight_percent: p.weight_percent
    }));
    holdsParentCopy = true;
  } else if (holdsParentCopy || perspectiveRows.value.length === 0) {
    seedDefaultPerspectivesForFramework();
    holdsParentCopy = false;
  }
}

// Create opens with empty tables; perspectives are derived once a period is picked
function seedDefaultNewRows() {
  perspectiveRows.value = [];
  objectiveRows.value = [];
  measureRows.value = [];
  targetRows.value = [];
  shareRows.value = [];
  standardRows.value = [];
}

function onEntityChanged() {
  // Units and people belong to one entity; positions are shared
  shareRows.value.forEach((s) => {
    if (!s.holder.startsWith('position:')) s.holder = '';
  });
  clearFieldError('entity_id');
  form.performance_period_id = '';
  form.scorecard_level_id = '';
  form.parent_id = '';
  form.organization_unit_id = '';
  form.employee_id = '';
  form.performance_team_id = '';
  form.committee_id = '';
  form.strategic_initiative_id = '';
  form.strategic_theme_id = '';
  form.supervisor_employee_id = '';
}

function onPeriodChanged() {
  clearFieldError('performance_period_id');
  form.scorecard_level_id = '';
  form.parent_id = '';
  form.evaluation_scheme_id = '';
  form.performance_form_template_id = '';
  if (!isEditMode.value && !isReviseMode.value) {
    seedDefaultPerspectivesForFramework();
  }
}

function onEmployeeSubjectChanged(val: string | number | null) {
  clearFieldError('subject');
  const emp = pmsEmployeesCatalog.find((e) => String(e.id) === String(val || ''));
  if (emp) {
    form.organization_unit_id = String(emp.organization_unit_id);
  }
}

/** Brings a row in line with its Measure pick; does nothing when it already is. */
/** Share of the whole scorecard held by a top-level objective. */
const topAbsolute = (row: { weight_percent: number | '' }) =>
  absoluteWeight(weightRules.value, row.weight_percent, weightRules.value.total, objectiveRows.value.length);

/** The shared measure already asks for proof, so this scorecard cannot drop it. */
const mustHaveEvidence = (row: Record<string, any>) =>
  measureRequiresEvidence(row.measure_id ? Number(row.measure_id) : null);

function applyMeasureChoice(row: MeasureDraftRow) {
  const dict = findDictionaryMeasure(row.measure_choice);
  const nextId = dict ? String(dict.id) : '';
  if (row.measure_id === nextId && (row.measure_choice || !row.name)) return;
  if (sharedSigners(dict?.id ?? null)) row.signed_by = MEASURE_SIGNERS;
  else if (row.signed_by === MEASURE_SIGNERS) row.signed_by = '';
  const wasCustom = !row.measure_id;
  row.measure_id = nextId;
  if (!dict) {
    row.name = '';
    return;
  }
  row.name = dict.name;
  row.unit = dict.unit;
  row.polarity = dict.polarity;
  row.frequency = dict.frequency;
  row.scoring_method = dict.scoring_method;
  row.aggregation = dict.aggregation;
  row.indicator_type = dict.indicator_type;
  row.currency_id = dict.currency ?? '';
  row.range_min = dict.range_min ?? '';
  row.range_max = dict.range_max ?? '';
  row.rating_scale_id = dict.rating_scale_id ? String(dict.rating_scale_id) : '';
  row.requires_evidence = dict.requires_evidence;
  // Blank keeps the measure's own cap
  if (wasCustom) row.score_cap_percent = '';
}

// Picks made in the table land here; the row popup edits its own copy, so it applies them directly.
watch(
  () => measureRows.value.map((m) => `${m.id}|${m.measure_choice}`).join('\n'),
  () => measureRows.value.forEach(applyMeasureChoice)
);

// Another Parent Scorecard has other goals and measures, so picks that no longer fit are cleared
watch(
  () =>
    [
      form.parent_id,
      ...objectiveTreeRows.value.map(
        (o) =>
          `${o.id}|${o.parent_goal_id}|${o.alignment}|${o.other_goals.map((g: OtherGoalRow) => `${g.parent_goal_id}:${g.alignment}`)}`
      )
    ].join('\n'),
  () => {
    const goals = new Set(parentGoalOptions.value.map((o) => o.value));
    objectiveTreeRows.value.forEach((o) => {
      if (o.parent_goal_id && !goals.has(o.parent_goal_id)) o.parent_goal_id = '';
      const others = o.other_goals.filter(
        (g: OtherGoalRow) => !g.parent_goal_id || (goals.has(g.parent_goal_id) && g.parent_goal_id !== o.parent_goal_id)
      );
      // Without a main goal, the next one takes its place
      const next = o.parent_goal_id ? null : others.find((g: OtherGoalRow) => g.parent_goal_id);
      if (next) {
        o.parent_goal_id = next.parent_goal_id;
        o.alignment = next.alignment;
        o.contribution_percent = next.contribution_percent;
      }
      const kept = o.parent_goal_id ? others.filter((g: OtherGoalRow) => g !== next) : [];
      if (kept.length !== o.other_goals.length) o.other_goals = kept;
      o.other_goals.forEach((g: OtherGoalRow) => {
        if (g.alignment !== 'contributory' && g.contribution_percent !== '') g.contribution_percent = '';
      });
      if (!o.parent_goal_id && o.alignment) o.alignment = '';
      if (o.alignment !== 'contributory' && o.contribution_percent !== '') o.contribution_percent = '';
    });
    const ids = new Set(parentMeasures.value.map((m) => String(m.id)));
    measureRows.value.forEach((m) => {
      if (m.parent_measure_id && !ids.has(m.parent_measure_id)) m.parent_measure_id = '';
    });
  }
);

// The same shared measure under the goal above is the obvious parent, so it is filled in
watch(
  () => new Map(measureRows.value.map((m) => [m.id, `${m.measure_id}|${goalsOfMeasure(m)}`])),
  (now, before) => {
    measureRows.value.forEach((m) => {
      if (!before.has(m.id) || before.get(m.id) === now.get(m.id)) return;
      if (m.parent_measure_id || !m.measure_id || goalsOfMeasure(m).length === 0) return;
      const same = parentMeasures.value.filter(
        (x) => String(x.measure_id) === m.measure_id && goalsOfMeasure(m).includes(String(x.scorecard_objective_id)) && countsLike(m, x)
      );
      if (same.length === 1) m.parent_measure_id = String(same[0].id);
    });
  }
);

// A new unit or direction no longer fits the parent measure picked before
watch(
  () => new Map(measureRows.value.map((m) => [m.id, `${m.unit}|${m.polarity}|${m.currency_id}`])),
  (now, before) => {
    if (isHydrating.value) return;
    measureRows.value.forEach((m) => {
      if (!m.parent_measure_id || !before.has(m.id) || before.get(m.id) === now.get(m.id)) return;
      const parent = parentMeasures.value.find((x) => String(x.id) === m.parent_measure_id);
      if (parent && !countsLike(m, parent)) m.parent_measure_id = '';
    });
  }
);

watch(() => [form.performance_period_id, form.scorecard_level_id], syncLevelObjectives);

function hydrateForm() {
  isHydrating.value = true;
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);

  if (sourceScorecard.value) {
    const s = sourceScorecard.value;
    form.name = s.name;
    form.entity_id = String(s.entity_id);
    form.performance_period_id = String(s.performance_period_id);
    form.scorecard_level_id = String(s.scorecard_level_id);
    form.parent_id = s.parent_id ? String(s.parent_id) : '';
    form.organization_unit_id = s.organization_unit_id ? String(s.organization_unit_id) : '';
    form.employee_id = s.employee_id ? String(s.employee_id) : '';
    form.performance_team_id = s.performance_team_id ? String(s.performance_team_id) : '';
    form.committee_id = s.committee_id ? String(s.committee_id) : '';
    form.strategic_initiative_id = s.strategic_initiative_id
      ? String(s.strategic_initiative_id)
      : '';
    form.strategic_theme_id = s.strategic_theme_id ? String(s.strategic_theme_id) : '';
    form.supervisor_employee_id = s.supervisor_employee_id
      ? String(s.supervisor_employee_id)
      : '';
    form.evaluation_scheme_id = s.evaluation_scheme_id ? String(s.evaluation_scheme_id) : '';
    form.performance_form_template_id = s.performance_form_template_id
      ? String(s.performance_form_template_id)
      : '';
    form.monitoring_modality = s.monitoring_modality || '';
    form.revision_reason = isReviseMode.value ? '' : s.revision_reason || '';

    const persps = getScorecardPerspectives(s.id);
    perspectiveRows.value =
      persps.length > 0
        ? persps.map((p) => ({
            id: p.id,
            perspective_id: String(p.perspective_id),
            weight_percent: p.weight_percent
          }))
        : [];

    const objs = getScorecardObjectives(s.id);
    const perspIdByCardPersp = new Map(persps.map((p) => [p.id, String(p.perspective_id)]));
    const topObjs = objs.filter((o) => o.parent_id === null);
    const topCodeById = new Map(topObjs.map((o) => [o.id, o.code]));
    objectiveRows.value =
      topObjs.length > 0
        ? topObjs.map((o) => ({
            id: o.id,
            perspective_id: o.scorecard_perspective_id
              ? perspIdByCardPersp.get(o.scorecard_perspective_id) || ''
              : '',
            code: o.code,
            name: o.name,
            weight_percent: o.weight_percent,
            origin: o.origin,
            rollup_method: o.rollup_method || 'average',
            assigned_by_employee_id: o.assigned_by_employee_id ? String(o.assigned_by_employee_id) : '',
            committee_id: o.committee_id ? String(o.committee_id) : '',
            evaluation_scheme_component_id: o.evaluation_scheme_component_id
              ? String(o.evaluation_scheme_component_id)
              : '',
            is_mandatory: o.is_mandatory,
            statement: o.statement,
            strategic_objective_id: o.strategic_objective_id ? String(o.strategic_objective_id) : '',
            origin_approved_by_employee_id: o.origin_approved_by_employee_id
              ? String(o.origin_approved_by_employee_id)
              : '',
            origin_approved_at: o.origin_approved_at ?? '',
            ...savedParentGoal(o.id)
          }))
        : [];

    const groupedChildren: Record<string, ObjectiveDraftRow[]> = {};
    objs
      .filter((o) => o.parent_id !== null)
      .forEach((o) => {
        const parentCode = o.parent_id ? topCodeById.get(o.parent_id) : undefined;
        if (!parentCode) return;
        if (!groupedChildren[parentCode]) groupedChildren[parentCode] = [];
        groupedChildren[parentCode].push({
          is_child: true,
          id: o.id,
          perspective_id: o.scorecard_perspective_id
            ? perspIdByCardPersp.get(o.scorecard_perspective_id) || ''
            : '',
          code: o.code,
          name: o.name,
          weight_percent: o.weight_percent,
          origin: o.origin,
          rollup_method: o.rollup_method || 'average',
          assigned_by_employee_id: o.assigned_by_employee_id ? String(o.assigned_by_employee_id) : '',
          committee_id: o.committee_id ? String(o.committee_id) : '',
          evaluation_scheme_component_id: o.evaluation_scheme_component_id
            ? String(o.evaluation_scheme_component_id)
            : '',
          is_mandatory: o.is_mandatory,
          statement: o.statement,
          strategic_objective_id: o.strategic_objective_id ? String(o.strategic_objective_id) : '',
          origin_approved_by_employee_id: o.origin_approved_by_employee_id
            ? String(o.origin_approved_by_employee_id)
            : '',
          origin_approved_at: o.origin_approved_at ?? '',
          ...savedParentGoal(o.id)
        });
      });
    childSections.value = Object.entries(groupedChildren).map(([parentCode, rows], idx) => ({
      id: Date.now() + idx + 1,
      parent_code: parentCode,
      rows
    }));

    const objCodeById = new Map(objs.map((o) => [o.id, o.code]));
    const meas = getScorecardMeasures(s.id);
    measureRows.value =
      meas.length > 0
        ? meas
            .map((m) => ({ m, picked: findDictionaryMeasure(String(m.measure_id ?? '')) }))
            .map(({ m, picked }) => ({
            id: m.id,
            objective_code: objCodeById.get(m.scorecard_objective_id) || '',
            measure_choice: m.measure_id ? String(m.measure_id) : CUSTOM_MEASURE,
            is_new_measure: !m.measure_id && s.scorecard_state === 'draft',
            indicator_type: picked?.indicator_type ?? '',
            measure_id: m.measure_id ? String(m.measure_id) : '',
            parent_measure_id: String(m.parent_scorecard_measure_id ?? ''),
            name: m.name,
            unit: m.unit,
            polarity: m.polarity,
            scoring_method: m.scoring_method,
            frequency: m.frequency,
            weight_percent: m.weight_percent,
            baseline_value: m.baseline_value ?? 0,
            target_value: m.target_value ?? '',
            description: m.description,
            dimension: m.dimension ?? '',
            aggregation: m.aggregation ?? '',
            currency_id: m.currency_id ?? '',
            rating_scale_id: String(m.rating_scale_id ?? ''),
            score_cap_percent: m.score_cap_percent ?? '',
            score_floor_percent: m.score_floor_percent ?? '',
            component_of: m.component_of_id ? String(m.component_of_id) : '',
            target_operator:
              m.target_operator === operatorFromPolarity(m.polarity) ? '' : (m.target_operator ?? ''),
            target_value_max: m.target_value_max ?? '',
            target_text: m.target_text ?? '',
            tolerance_value: m.tolerance_value ?? '',
            tolerance_percent: m.tolerance_percent ?? '',
            range_min: m.range_min ?? '',
            range_max: m.range_max ?? '',
            data_source: m.data_source ?? '',
            signed_by: getPlacedSigner(m),
            threshold_value: m.threshold_value ?? '',
            stretch_value: m.stretch_value ?? '',
            rollup_relation: m.rollup_relation,
            requires_evidence: m.requires_evidence,
            is_bonus: m.is_bonus,
            remark: m.remark || ''
          }))
        : [];

    const measureIds = new Set(meas.map((m) => m.id));
    targetRows.value = scorecardMeasureTargetsStore.value
      .filter((t) => measureIds.has(t.scorecard_measure_id))
      .map((t) => ({
        id: t.id,
        measure_row_id: String(t.scorecard_measure_id),
        bucket: t.bucket,
        bucket_start: t.bucket_start,
        bucket_end: t.bucket_end,
        target_value: t.target_value,
        target_operator: t.target_operator ?? '',
        is_cumulative: t.is_cumulative,
        window: `${t.bucket_start}|${t.bucket_end}`
      }));
    shareRows.value = scorecardMeasureAssignmentsStore.value
      .filter((a) => measureIds.has(a.scorecard_measure_id))
      .map((a) => ({
        ...toShareRow(a, findMeasureRow(String(a.scorecard_measure_id))),
        measure_row_id: String(a.scorecard_measure_id)
      }));
    standardRows.value = scorecardMeasureStandardsStore.value
      .filter((r) => measureIds.has(r.scorecard_measure_id))
      .sort((a, b) => a.order - b.order)
      .map((r) => ({ r, point: achievementPoints.value.find((p) => p.value === r.level_points) }))
      .map(({ r, point }) => ({
        id: r.id,
        measure_row_id: String(r.scorecard_measure_id),
        rating_scale_point_id: String(point?.id ?? ''),
        level_name: point?.name ?? r.level_label,
        min_value: r.min_value ?? '',
        max_value: r.max_value ?? '',
        standard_text: r.standard_text ?? ''
      }));
    standardsOpen.value = {};
    listEveryLevel();

    if (isReviseMode.value) {
      isDraft.value = false;
      isSaved.value = false;
    } else {
      isDraft.value = s.scorecard_state === 'draft';
      isSaved.value = true;
      captureBaseline();
    }
  } else {
    form.name = '';
    form.entity_id = '';
    form.performance_period_id = '';
    form.scorecard_level_id = '';
    form.parent_id = '';
    form.organization_unit_id = '';
    form.employee_id = '';
    form.performance_team_id = '';
    form.committee_id = '';
    form.strategic_initiative_id = '';
    form.strategic_theme_id = '';
    form.supervisor_employee_id = '';
    form.evaluation_scheme_id = '';
    form.performance_form_template_id = '';
    form.monitoring_modality = '';
    form.revision_reason = '';
    seedDefaultNewRows();
    childSections.value = [];
    isDraft.value = false;
    isSaved.value = false;
  }

  addedForLevel.clear();
  syncLevelObjectives();

  nextTick(() => {
    isHydrating.value = false;
  });
}

watch([editId, reviseId], hydrateForm, { immediate: true });

// Row menu shortcuts: a new row on the right tab, or a new scorecard for the chosen period
onMounted(async () => {
  const { add, periodId, measureId } = route.query;
  if (add === 'share') {
    await nextTick();
    openShareSection(measureId ? String(measureId) : '');
    return;
  }
  if (add === 'objective' || add === 'measure') {
    await nextTick();
    activeTab.value = add === 'objective' ? 'objectives' : 'measures';
    if (add === 'objective') objectiveRows.value = [...objectiveRows.value, createDefaultObjectiveRow()];
    else if (objectiveRows.value.length) measureRows.value = [...measureRows.value, createDefaultMeasureRow()];
  } else if (periodId && !sourceScorecard.value) {
    const period = performancePeriodsStore.value.find((x) => x.id === Number(periodId));
    if (!period) return;
    form.entity_id = String(period.entity_id);
    onEntityChanged();
    form.performance_period_id = String(period.id);
    onPeriodChanged();
  }
});

/** A link or a typed address must not open a plan that can no longer be changed. */
function guardSource() {
  const source = sourceScorecard.value;
  if (!source || (!isEditMode.value && reviseId.value === null)) return;
  const newer = findNewerVersion(source);
  if (newer) {
    toast.info(`Version ${newer.version} of ${source.code} already exists. Opened it instead.`);
    router.replace(`/pms/scorecards/${newer.id}`);
    return;
  }
  const canRevise = ['agreed', 'locked', 'in_progress'].includes(source.scorecard_state);
  if (isEditMode.value ? isScorecardEditable(source.scorecard_state) : canRevise) return;
  toast.info(
    canRevise
      ? `${source.code} is ${getScorecardStateLabel(source.scorecard_state)}. Use Create Version to change it.`
      : `${source.code} is ${getScorecardStateLabel(source.scorecard_state)} and cannot be changed.`
  );
  router.replace(`/pms/scorecards/${source.id}`);
}

watch([editId, reviseId], guardSource, { immediate: true });

watch(
  [form, perspectiveRows, objectiveRows, childSections, measureRows, targetRows, shareRows, standardRows],
  () => {
    if (!isHydrating.value) {
      isSaved.value = false;
    }
  },
  { deep: true }
);

function clearForm() {
  clearProblems();
  isHydrating.value = true;
  form.name = '';
  form.entity_id = '';
  form.performance_period_id = '';
  form.scorecard_level_id = '';
  form.parent_id = '';
  form.organization_unit_id = '';
  form.employee_id = '';
  form.performance_team_id = '';
  form.committee_id = '';
  form.strategic_initiative_id = '';
  form.strategic_theme_id = '';
  form.supervisor_employee_id = '';
  form.evaluation_scheme_id = '';
  form.performance_form_template_id = '';
  form.monitoring_modality = '';
  form.revision_reason = '';
  seedDefaultNewRows();
  childSections.value = [];
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  activeTab.value = 'details';
  isSaved.value = false;
  isDraft.value = false;
  nextTick(() => {
    isHydrating.value = false;
  });
  toast.info('Form cleared.');
}

const topMoreMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    onClick: () => persistScorecard(true)
  }
]);

const sameSubjectCards = computed(() => {
  const subject = selectedLevel.value?.subject;
  if (!subject) return [];
  const subjectIds: Record<string, string> = {
    organization_unit: form.organization_unit_id,
    employee: form.employee_id,
    team: form.performance_team_id,
    committee: form.committee_id,
    initiative: form.strategic_initiative_id,
    strategic_theme: form.strategic_theme_id
  };
  return findScorecardsForSubject(
    Number(form.performance_period_id),
    Number(form.scorecard_level_id),
    subject,
    Number(subjectIds[subject]) || null
  );
});

/** A live plan already covering this subject. Versions of the plan being worked on do not count. */
const duplicateCard = computed(
  () =>
    sameSubjectCards.value.find(
      (card) => card.scorecard_state !== 'cancelled' && card.code !== sourceScorecard.value?.code
    ) ?? null
);

// ─── Problems found on Save or Submit, listed in the checklist card ─────────
const measuresTable = ref<{ openRow: (index: number) => void } | null>(null);
const measureAdvancedOpen = ref(false);

function goToField(tab: TabId, ...selectors: string[]) {
  activeTab.value = tab;
  focusProblemTarget(...selectors);
}

/** Opens Shared With on this measure's share, or on a new row when there is none. */
function openShareSection(measureRowId: string) {
  activeTab.value = 'measures';
  sharesOpen.value = true;
  if (!namedMeasureOptions.value.length) return;
  let index = measureRowId ? shareRows.value.findIndex((s) => s.measure_row_id === measureRowId) : -1;
  if (index < 0) {
    index = shareRows.value.length;
    shareRows.value = [...shareRows.value, { ...createMeasureShareRow(), measure_row_id: measureRowId }];
  }
  goToField('measures', ...rowTargets('shares', index, measureRowId ? 'holder_type' : 'measure_row_id'));
}

function goToStandard(measureRowId: string, index: number) {
  standardsOpen.value[measureRowId] = true;
  goToField('standards', ...rowTargets(`standards-${measureRowId}`, index, 'min_value'));
}

/** Opens the measure's details popup on the field that needs attention. */
function openMeasure(m: MeasureDraftRow, field: string, advanced = false) {
  activeTab.value = 'measures';
  const index = measureRows.value.findIndex((r) => r.id === m.id);
  const key = field === 'choice' ? 'measure_choice' : field;
  if (measureColumns.value.some((col) => col.key === key)) {
    goToField('measures', ...rowTargets('measures', index, key));
    return;
  }
  if (advanced) measureAdvancedOpen.value = true;
  nextTick(() => {
    measuresTable.value?.openRow(index);
    focusProblemTarget(`[data-problem="measure-${field}"]`);
  });
}

function findDetailErrors(asDraft: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.entity_id) errors.entity_id = 'Operating entity is required.';
  if (!form.name.trim()) errors.name = 'Scorecard name is required.';
  if (!form.performance_period_id) errors.performance_period_id = 'Performance period is required.';
  if (!form.scorecard_level_id) errors.scorecard_level_id = 'Scorecard level is required.';

  const subj = selectedLevel.value?.subject;
  if (subj === 'organization_unit' && !form.organization_unit_id) {
    errors.subject = 'Select an organization unit.';
  } else if (subj === 'employee' && !form.employee_id) {
    errors.subject = 'Select an employee.';
  } else if (subj === 'team' && !form.performance_team_id) {
    errors.subject = 'Select a performance team.';
  } else if (subj === 'committee' && !form.committee_id) {
    errors.subject = 'Select a committee.';
  } else if (subj === 'initiative' && !form.strategic_initiative_id) {
    errors.subject = 'Select a strategic initiative.';
  } else if (subj === 'strategic_theme' && !form.strategic_theme_id) {
    errors.subject = 'Select a strategic theme.';
  }

  if (isReviseMode.value && !asDraft && !stripRichHtml(form.revision_reason)) {
    errors.revision_reason = 'Revision reason is required when submitting a mid-period revision.';
  }
  return errors;
}

/** Everything that stops a save, in tab order. Drafts skip the completeness checks. */
function collectProblems(asDraft: boolean): ChecklistProblem[] {
  const problems: ChecklistProblem[] = [];
  const add = (id: string, text: string, go: () => void) => problems.push({ id, text, go });

  // Details
  problems.push(...fieldProblems(findDetailErrors(asDraft), () => (activeTab.value = 'details')));
  if (duplicateCard.value) {
    add('details-duplicate', `${duplicateCard.value.code} already covers this subject for the period.`, () =>
      goToField('details', '[data-problem="duplicate"]', '[data-problem="scorecard_level_id"]')
    );
  }

  if (!asDraft) {
    // Perspectives
    if (usesPerspectives.value && copiesParentPerspectives.value && perspectiveRows.value.length === 0) {
      if (form.parent_id) {
        add('perspectives-parent-empty', 'The Parent Scorecard has no perspectives to copy.', () =>
          goToField('perspectives', '[data-problem="perspectives"]')
        );
      } else {
        add('details-parent', 'Select a Parent Scorecard. This level copies its perspectives.', () =>
          goToField('details', '[data-problem="parent_id"]')
        );
      }
    }
    if (usesPerspectives.value) {
      perspectiveRows.value.forEach((p, idx) => {
        const go = () => goToField('perspectives', ...rowTargets('perspectives', idx, 'weight_percent'));
        if (!p.perspective_id) {
          add(`perspective-${p.id}-pick`, `Perspective row ${idx + 1}: choose a perspective.`, go);
        }
        const violation = getRangeViolation(p);
        if (violation) add(`perspective-${p.id}-range`, `${violation}.`, go);
      });
      if (perspectiveWeightsOff.value) {
        add('perspectives-total', `Perspective weights total ${totalPerspectiveWeight.value}%, not ${weightRules.value.total}%.`, () =>
          goToField('perspectives', '[data-problem="perspectives"]')
        );
      }
    }

    // Objectives
    const tooFew = minimumText(
      objectiveTreeRows.value.filter((o) => String(o.name ?? '').trim()).length,
      limits.value.objectives,
      'objective'
    );
    if (tooFew) add('objectives-min', tooFew, () => goToField('objectives', '[data-problem="objectives"]'));
    objectiveTreeRows.value.forEach((o, index) => {
      if (!isLevelObjective(o) || !weightRules.value.on || Number(o.weight_percent)) return;
      add(`objective-${o.id}-weight`, `${o.name}: set its weight.`, () =>
        goToField('objectives', ...rowTargets('objectives', index, 'weight_percent'))
      );
    });
    objectiveTreeRows.value.forEach((o, index) => {
      if (!o.parent_goal_id || o.alignment) return;
      add(`objective-${o.id}-alignment`, `${o.name.trim() || `Objective row ${index + 1}`}: choose an alignment.`, () =>
        goToField('objectives', ...rowTargets('objectives', index, 'alignment'))
      );
    });
    objectiveTreeRows.value.forEach((o, index) => {
      if (!o.other_goals.some((g: OtherGoalRow) => g.parent_goal_id && !g.alignment)) return;
      add(`objective-${o.id}-other-alignment`, `${o.name.trim() || `Objective row ${index + 1}`}: open the row and choose an alignment for each other goal.`, () =>
        goToField('objectives', ...rowTargets('objectives', index, 'parent_goal_id'))
      );
    });
    const linksNeeded = selectedLevel.value?.min_aligned_objectives ?? 0;
    const linked = objectiveTreeRows.value.filter((o) => o.parent_goal_id).length;
    if (linked < linksNeeded && !form.parent_id && parentScorecardOptions.value.length > 0) {
      add('details-parent-goals', 'Select a Parent Scorecard. This level links its objectives to one.', () =>
        goToField('details', '[data-problem="parent_id"]')
      );
    } else if (linked < linksNeeded && parentGoalOptions.value.length > 0) {
      add('objectives-parent-goals', `Choose a Parent Goal for at least ${linksNeeded} objectives. ${linked} chosen.`, () => {
        const index = objectiveTreeRows.value.findIndex((o) => !o.parent_goal_id);
        goToField('objectives', ...rowTargets('objectives', index, 'parent_goal_id'));
      });
    }
    weightGaps.value.forEach((gap) => {
      add(`weights-${gap.kind}-${gap.objective ?? 'top'}`, describeWeightGap(gap), () => {
        if (gap.kind === 'objectives') return goToField('objectives', '[data-problem="objectives"]');
        if (gap.kind === 'measures') return goToField('measures', '[data-problem="measures"]');
        const index = objectiveTreeRows.value.findIndex((o) => !o.is_child && o.code.trim() === gap.objective);
        goToField('objectives', ...rowTargets('objectives', index, 'weight_percent'));
      });
    });
  }

  // Measures
  const tooFewMeasures = asDraft
    ? ''
    : minimumText(measureRows.value.filter((m) => m.name.trim()).length, limits.value.measures, 'measure');
  if (tooFewMeasures) {
    add('measures-min', tooFewMeasures, () => goToField('measures', '[data-problem="measures"]'));
  }
  measureRows.value.forEach((m, idx) => {
    const name = m.name.trim() || `Measure row ${idx + 1}`;
    const rowId = String(m.id);
    const at = (key: string, text: string, field: string, advanced = false) =>
      add(`measure-${rowId}-${key}`, `${name}: ${text}.`, () => openMeasure(m, field, advanced));

    if (!asDraft && !m.measure_choice) at('choice', 'choose a measure', 'choice');
    if (!asDraft && isCustomMeasure(m) && !m.name.trim()) at('name', 'enter its name', 'name');
    if (isRepeatedMeasure(m)) at('repeated', 'already under this objective', 'choice');
    if (!asDraft && joinsMeasuresPage(m) && !m.indicator_type) at('type', 'choose a type', 'indicator_type');
    if (getMeasureObjectiveError(m)) at('objective', 'choose an objective', 'objective_code');
    // A component may leave these blank and inherit its composite's
    if (!m.component_of && m.name.trim()) {
      if (!m.unit) at('unit', 'choose a unit', 'unit');
      if (!m.polarity) at('polarity', 'choose a polarity', 'polarity');
      if (!m.scoring_method) at('method', 'choose a method', 'scoring_method');
      if (!m.frequency) at('frequency', 'choose a frequency', 'frequency');
    }
    if (hasValue(m.tolerance_value) && hasValue(m.tolerance_percent)) {
      at('tolerance', 'enter a tolerance value or a tolerance percent, not both', 'tolerance_value');
    }
    if (hasValue(m.range_min) && hasValue(m.range_max) && Number(m.range_min) > Number(m.range_max)) {
      at('range-order', 'the range minimum is above the maximum', 'range_min');
    }
    if (hasValue(m.target_value_max) && Number(m.target_value_max) < Number(m.target_value)) {
      at('upper-order', 'the upper target is below the target', 'target_value_max', true);
    }
    const parent = m.component_of ? findMeasureRow(m.component_of) : undefined;
    if (parent && parent.objective_code !== m.objective_code) {
      at('component-objective', 'a component must sit under the same objective as its composite', 'objective_code');
    }
    if (m.target_operator === 'between' && !hasValue(m.target_value_max)) {
      at('upper', 'enter the upper target', 'target_value_max', true);
    }
    if (asDraft || !m.name.trim()) return;

    if (isCompositeRow(rowId)) {
      if (measureRows.value.filter((part) => part.component_of === rowId).length < 2) {
        at('components', 'a composite needs at least two components', 'name');
      }
      return;
    }
    // Ad-hoc rows carry their own rules; dictionary rows take them from the dictionary
    if (!m.measure_id && !m.component_of) {
      if (!m.aggregation) at('aggregation', 'choose how results roll up', 'aggregation');
      if (m.unit === 'currency' && !m.currency_id) at('currency', 'choose a currency', 'currency_id');
      if (m.scoring_method === 'qualitative' && !m.rating_scale_id) {
        at('scale', 'choose a rating scale', 'rating_scale_id');
      }
      if (m.polarity === 'within_range' && (!hasValue(m.range_min) || !hasValue(m.range_max))) {
        at('range', 'enter the range minimum and maximum', hasValue(m.range_min) ? 'range_max' : 'range_min');
      }
    }
    if (getMethodError(m)) at('banded', 'this framework has no levels for Banded', 'scoring_method');
    if (!hasValue(m.target_value) && !m.target_text.trim() && !(usesRange(m) && hasValue(m.range_min))) {
      at('target', 'enter a target', 'target_value');
    }
    if (isOutOfOrder(m)) at('order', 'check threshold, target and stretch', 'threshold_value', true);

    if (isBandedMeasure(rowId)) {
      const rows = standardsOf(rowId);
      const usesBands = !rows.some(hasCriteria) && hasAchievementBands.value;
      if (!usesBands && rows.filter(hasCriteria).length < levelPointOptions.value.length) {
        add(
          `standards-${rowId}-levels`,
          hasAchievementBands.value
            ? `${name}: complete every level, or clear them all to use the framework's bands.`
            : `${name}: set a range or criteria for every level.`,
          () => goToStandard(rowId, rows.findIndex((s) => !hasCriteria(s)))
        );
      }
    }
  });

  // Targets
  targetRows.value.forEach((t, idx) => {
    const go = () => {
      targetsOpen.value = true;
      goToField('measures', ...rowTargets('targets', idx, 'target_value'));
    };
    const label = `Target row ${idx + 1}`;
    if (!t.measure_row_id || !t.bucket || !t.bucket_start || !t.bucket_end || !hasValue(t.target_value)) {
      add(`target-${t.id}-fields`, `${label}: complete the measure, interval, dates and target.`, go);
      return;
    }
    if (isCompositeRow(t.measure_row_id)) {
      add(`target-${t.id}-composite`, `${label}: a composite has no targets; set them on its components.`, go);
      return;
    }
    const error = getBucketError(t) || getStartError(t) || getEndError(t);
    if (error) add(`target-${t.id}-error`, `${label}: ${error.toLowerCase()}.`, go);
  });

  // Shares
  shareRows.value.forEach((s, idx) => {
    const go = (key: string) => () => {
      sharesOpen.value = true;
      goToField('measures', ...rowTargets('shares', idx, key));
    };
    const label = `Share row ${idx + 1}`;
    if (!s.measure_row_id || !s.holder) {
      add(
        `share-${s.id}-fields`,
        `${label}: choose the measure and who it is shared with.`,
        go(!s.measure_row_id ? 'measure_row_id' : s.holder_type ? 'holder' : 'holder_type')
      );
      return;
    }
    const holderError = getHolderError(s);
    const shareError = getShareRowError(s);
    if (holderError) add(`share-${s.id}-holder`, `${label}: ${holderError.toLowerCase()}.`, go('holder'));
    if (shareError) add(`share-${s.id}-share`, `${label}: ${shareError.toLowerCase()}.`, go('contribution_percent'));
  });

  // Standards
  standardSections.value.forEach(({ id, title, rows }) =>
    rows.forEach((st, idx) => {
      const error = getRangeError(st);
      if (error) {
        add(`standard-${st.id}-error`, `${title}, ${st.level_name}: ${error.toLowerCase()}.`, () =>
          goToStandard(id, idx)
        );
      }
    })
  );

  return problems;
}

const {
  items: problemItems,
  isOpen: hasProblemList,
  asDraft: checklistAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(collectProblems);

function validateHeader(asDraft: boolean): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, findDetailErrors(asDraft));

  if (checkProblems(asDraft)) return true;
  if (Object.keys(fieldErrors).length > 0) activeTab.value = 'details';
  return false;
}

function objectiveExtras(o: ObjectiveDraftRow) {
  const approved = needsOriginApproval(o);
  return {
    strategic_objective_id: o.strategic_objective_id ? Number(o.strategic_objective_id) : null,
    origin_approved_by_employee_id:
      approved && o.origin_approved_by_employee_id ? Number(o.origin_approved_by_employee_id) : null,
    origin_approved_at: approved && o.origin_approved_at ? o.origin_approved_at : null
  };
}

const numberOrNull = (v: number | '' | null) => (hasValue(v) ? Number(v) : null);

function persistScorecard(asDraft: boolean) {
  if (!validateHeader(asDraft)) return;

  const subj = selectedLevel.value?.subject;
  const emp = subj === 'employee'
    ? pmsEmployeesCatalog.find((e) => String(e.id) === form.employee_id) || null
    : null;
  const team = subj === 'team'
    ? pmsTeamsCatalog.find((t) => String(t.id) === form.performance_team_id) || null
    : null;

  const resolvedOrgUnitId =
    subj === 'organization_unit'
      ? Number(form.organization_unit_id)
      : subj === 'employee'
      ? emp?.organization_unit_id ?? null
      : subj === 'team'
      ? team?.organization_unit_id ?? null
      : null;

  const targetState = asDraft ? 'draft' : 'submitted';
  let cardId: number;
  let cardCode: string;

  if (isEditMode.value && sourceScorecard.value && sourceScorecard.value.scorecard_state !== 'returned') {
    const existing = sourceScorecard.value;
    cardId = existing.id;
    cardCode = existing.code;
    existing.name = form.name.trim();
    existing.entity_id = Number(form.entity_id);
    existing.performance_period_id = Number(form.performance_period_id);
    existing.scorecard_level_id = Number(form.scorecard_level_id);
    existing.parent_id = form.parent_id ? Number(form.parent_id) : null;
    existing.organization_unit_id = resolvedOrgUnitId;
    existing.employee_id = subj === 'employee' ? Number(form.employee_id) : null;
    existing.job_position_id = emp?.job_position_id ?? null;
    existing.performance_team_id = subj === 'team' ? Number(form.performance_team_id) : null;
    existing.committee_id = subj === 'committee' ? Number(form.committee_id) : null;
    existing.strategic_initiative_id =
      subj === 'initiative' ? Number(form.strategic_initiative_id) : null;
    existing.strategic_theme_id =
      subj === 'strategic_theme' ? Number(form.strategic_theme_id) : null;
    existing.supervisor_employee_id = form.supervisor_employee_id
      ? Number(form.supervisor_employee_id)
      : null;
    existing.evaluation_scheme_id = form.evaluation_scheme_id
      ? Number(form.evaluation_scheme_id)
      : null;
    existing.performance_form_template_id = form.performance_form_template_id
      ? Number(form.performance_form_template_id)
      : null;
    existing.monitoring_modality = stripRichHtml(form.monitoring_modality) || null;
    existing.scorecard_state = targetState;
    existing.revision_reason = stripRichHtml(form.revision_reason) || existing.revision_reason;
    existing.logs.unshift({
      id: Date.now(),
      category: 'workflow',
      actor: 'Marta Tadesse',
      action: asDraft ? `saved draft changes on ${cardCode}.` : `submitted ${cardCode} for approval.`,
      changed_at: todayIso()
    });
  } else {
    // New scorecard OR new version (returned plan resubmitted or mid-period revision per SQL lines 2080-2081)
    cardId = Math.max(0, ...scorecardsStore.value.map((s) => s.id)) + 1;
    const isNewVersion = isReviseMode.value || sourceScorecard.value?.scorecard_state === 'returned';
    cardCode = isNewVersion && sourceScorecard.value
      ? sourceScorecard.value.code
      : generateScorecardCode(Number(form.performance_period_id));
    // A cancelled plan keeps its version number, so its replacement takes the next one.
    const nextVersion =
      Math.max(
        isNewVersion && sourceScorecard.value ? sourceScorecard.value.version : 0,
        ...sameSubjectCards.value.map((card) => card.version)
      ) + 1;

    scorecardsStore.value.unshift({
      id: cardId,
      code: cardCode,
      name: form.name.trim(),
      entity_id: Number(form.entity_id),
      performance_period_id: Number(form.performance_period_id),
      scorecard_level_id: Number(form.scorecard_level_id),
      strategic_plan_id: selectedPeriod.value?.strategic_plan_id ?? null,
      parent_id: form.parent_id ? Number(form.parent_id) : null,
      organization_unit_id: resolvedOrgUnitId,
      committee_id: subj === 'committee' ? Number(form.committee_id) : null,
      performance_team_id: subj === 'team' ? Number(form.performance_team_id) : null,
      strategic_initiative_id: subj === 'initiative' ? Number(form.strategic_initiative_id) : null,
      strategic_theme_id: subj === 'strategic_theme' ? Number(form.strategic_theme_id) : null,
      employee_id: subj === 'employee' ? Number(form.employee_id) : null,
      job_position_id: emp?.job_position_id ?? null,
      supervisor_employee_id: form.supervisor_employee_id
        ? Number(form.supervisor_employee_id)
        : null,
      evaluation_scheme_id: form.evaluation_scheme_id
        ? Number(form.evaluation_scheme_id)
        : null,
      scorecard_state: targetState,
      version: nextVersion,
      revised_from_id: isNewVersion && sourceScorecard.value ? sourceScorecard.value.id : null,
      revision_reason: isReviseMode.value ? stripRichHtml(form.revision_reason) || null : null,
      performance_form_template_id: form.performance_form_template_id
        ? Number(form.performance_form_template_id)
        : null,
      plan_adequacy: 'not_checked',
      adequacy_note: null,
      adequacy_checked_at: null,
      adequacy_checked_by_employee_id: null,
      monitoring_modality: stripRichHtml(form.monitoring_modality) || null,
      locked_at: null,
      locked_by_employee_id: null,
      reviewed_by_employee_id: null,
      reviewed_at: null,
      returned_reason: null,
      approved_by_employee_id: null,
      approved_at: null,
      state: 'active',
      logs: [
        {
          id: Date.now(),
          category: isNewVersion ? 'revision' : 'workflow',
          actor: 'Marta Tadesse',
          action: asDraft
            ? `saved ${cardCode} (v${nextVersion}) as Draft.`
            : `submitted ${cardCode} (v${nextVersion}) for adequacy check and approval.`,
          changed_at: todayIso()
        }
      ]
    });
  }

  const savedCard = scorecardsStore.value.find((c) => c.id === cardId);
  if (!asDraft && savedCard) retireReturnedVersion(savedCard);

  // Rows are updated in place so values this form does not show (threshold, stretch,
  // description, targets, links) survive a save.
  const sourceCardId = sourceScorecard.value?.id ?? null;
  const keepIds = sourceCardId === cardId;
  const previousPersps = sourceCardId ? [...getScorecardPerspectives(sourceCardId)] : [];
  const previousObjs = sourceCardId ? [...getScorecardObjectives(sourceCardId)] : [];
  const previousMeas = sourceCardId ? [...getScorecardMeasures(sourceCardId)] : [];
  const objectiveIdMap = new Map<number, number>();
  const measureIdMap = new Map<number, number>();
  let nextPerspId = nextIdAfter(scorecardPerspectivesStore.value);
  let nextObjId = nextIdAfter(scorecardObjectivesStore.value);
  let nextMeasId = nextIdAfter(scorecardMeasureRowsStore.value);

  // Persist child Perspectives
  scorecardPerspectivesStore.value = scorecardPerspectivesStore.value.filter(
    (p) => p.scorecard_id !== cardId
  );
  const perspRecordIdByRefId = new Map<string, number>();
  if (usesPerspectives.value) {
    perspectiveRows.value.filter((p) => p.perspective_id).forEach((p, idx) => {
      const prev = previousPersps.find((x) => x.id === p.id);
      const recId = keepIds && prev ? prev.id : nextPerspId++;
      perspRecordIdByRefId.set(p.perspective_id, recId);
      scorecardPerspectivesStore.value.push({
        id: recId,
        scorecard_id: cardId,
        perspective_id: Number(p.perspective_id),
        weight_percent: Number(p.weight_percent) || 0,
        order: idx + 1
      });
    });
  }

  // Persist child Objectives & Measures
  const oldObjIds = new Set(
    scorecardObjectivesStore.value.filter((o) => o.scorecard_id === cardId).map((o) => o.id)
  );
  scorecardMeasureRowsStore.value = scorecardMeasureRowsStore.value.filter(
    (m) => !oldObjIds.has(m.scorecard_objective_id)
  );
  scorecardObjectivesStore.value = scorecardObjectivesStore.value.filter(
    (o) => o.scorecard_id !== cardId
  );

  const objIdByCode = new Map<string, number>();
  objectiveRows.value
    .filter((o) => o.name.trim() || asDraft)
    .forEach((o, idx) => {
      const prev = previousObjs.find((x) => x.id === o.id);
      const recId = keepIds && prev ? prev.id : nextObjId++;
      if (prev) objectiveIdMap.set(prev.id, recId);
      const code = o.code.trim() || `OBJ-${idx + 1}`;
      objIdByCode.set(code, recId);
      scorecardObjectivesStore.value.push({
        id: recId,
        scorecard_id: cardId,
        scorecard_perspective_id: o.perspective_id
          ? perspRecordIdByRefId.get(o.perspective_id) ?? null
          : null,
        parent_id: null,
        objective_level_id: prev?.objective_level_id ?? objectiveLevelIdFor(pinnedFramework.value.id, 1),
        code,
        name: o.name.trim() || `Draft Objective ${idx + 1}`,
        statement: o.statement.trim(),
        weight_percent: Number(o.weight_percent) || 0,
        absolute_weight_percent: topAbsolute(o),
        rollup_method: o.rollup_method || 'average',
        realignment_required: prev?.realignment_required ?? false,
        realignment_note: prev?.realignment_note ?? null,
        origin: o.origin,
        assigned_by_employee_id:
          o.origin === 'unplanned_assignment' && o.assigned_by_employee_id
            ? Number(o.assigned_by_employee_id)
            : null,
        committee_id:
          o.origin === 'committee_work' && o.committee_id ? Number(o.committee_id) : null,
        evaluation_scheme_component_id: o.evaluation_scheme_component_id
          ? Number(o.evaluation_scheme_component_id)
          : null,
        is_mandatory: o.is_mandatory,
        ...objectiveExtras(o),
        order: idx + 1
      });
    });

  // Persist child objectives from each parent section card
  childSections.value.forEach((section) => {
    const parentCode = section.parent_code.trim();
    if (!parentCode) return;
    const parentRecId = objIdByCode.get(parentCode);
    if (!parentRecId) return;
    const parentRow = objectiveRows.value.find((o) => o.code.trim() === parentCode);
    const parentAbsolute = parentRow ? topAbsolute(parentRow) : 0;
    section.rows
      .filter((c) => c.name.trim() || asDraft)
      .forEach((c, cIdx) => {
        const prev = previousObjs.find((x) => x.id === c.id);
        const recId = keepIds && prev ? prev.id : nextObjId++;
        if (prev) objectiveIdMap.set(prev.id, recId);
        const childCode = c.code.trim() || `${parentCode}.${cIdx + 1}`;
        const childWeight = Number(c.weight_percent) || 0;
        const childAbsolute = absoluteWeight(weightRules.value, childWeight, parentAbsolute, section.rows.length);
        objIdByCode.set(childCode, recId);
        scorecardObjectivesStore.value.push({
          id: recId,
          scorecard_id: cardId,
          scorecard_perspective_id: c.perspective_id
            ? perspRecordIdByRefId.get(c.perspective_id) ?? null
            : null,
          parent_id: parentRecId,
          objective_level_id: prev?.objective_level_id ?? objectiveLevelIdFor(pinnedFramework.value.id, 2),
          code: childCode,
          name: c.name.trim() || `Draft Child Objective ${cIdx + 1}`,
          statement: c.statement.trim(),
          weight_percent: childWeight,
          absolute_weight_percent: childAbsolute,
          rollup_method: c.rollup_method || 'average',
          realignment_required: prev?.realignment_required ?? false,
          realignment_note: prev?.realignment_note ?? null,
          origin: c.origin,
          assigned_by_employee_id:
            c.origin === 'unplanned_assignment' && c.assigned_by_employee_id
              ? Number(c.assigned_by_employee_id)
              : null,
          committee_id:
            c.origin === 'committee_work' && c.committee_id ? Number(c.committee_id) : null,
          evaluation_scheme_component_id: c.evaluation_scheme_component_id
            ? Number(c.evaluation_scheme_component_id)
            : null,
          is_mandatory: c.is_mandatory,
          ...objectiveExtras(c),
          order: cIdx + 1
        });
      });
  });

  const fallbackObjId = Array.from(objIdByCode.values())[0] || nextObjId;
  const recIdByRowId = new Map<string, number>();
  const newMeasureIds = addNewMeasures();
  measureRows.value
    .filter((m) => m.name.trim() || asDraft)
    .forEach((m, idx) => {
      const prev = previousMeas.find((x) => x.id === m.id);
      const recId = keepIds && prev ? prev.id : nextMeasId++;
      if (prev) measureIdMap.set(prev.id, recId);
      recIdByRowId.set(String(m.id), recId);
      savePlacedSigner(prev?.id ?? null, recId, isCompositeRow(String(m.id)) ? '' : m.signed_by);
      const measureId = newMeasureIds.get(m.id) ?? (m.measure_id ? Number(m.measure_id) : null);
      const composite = isCompositeRow(String(m.id));
      const parent = m.component_of ? findMeasureRow(m.component_of) : undefined;
      scorecardMeasureRowsStore.value.push(toStoredScorecardMeasure({
        id: recId,
        scorecard_objective_id: objIdByCode.get(m.objective_code) ?? fallbackObjId,
        measure_id: measureId,
        name: m.name.trim() || `Draft Indicator ${idx + 1}`,
        description: m.description.trim(),
        unit: (m.unit || parent?.unit) as MeasureUnitType,
        polarity: (m.polarity || parent?.polarity) as MeasurePolarity,
        scoring_method: (savedScoringMethod(m) || parent?.scoring_method) as MeasureScoringMethod,
        frequency: (m.frequency || parent?.frequency) as MeasureFrequency,
        parent_scorecard_measure_id: m.parent_measure_id ? Number(m.parent_measure_id) : null,
        weight_percent: m.component_of ? 0 : Number(m.weight_percent) || 0,
        absolute_weight_percent:
          m.component_of || m.is_bonus
            ? null
            : absoluteWeight(
                weightRules.value,
                m.weight_percent,
                scorecardObjectivesStore.value.find((o) => o.id === objIdByCode.get(m.objective_code))
                  ?.absolute_weight_percent ?? 0,
                weighedMeasures.value.filter((x) => x.objective === m.objective_code.trim()).length
              ),
        baseline_value:
          composite || (prev?.baseline_value === null && !Number(m.baseline_value))
            ? null
            : Number(m.baseline_value) || 0,
        target_operator: m.target_operator || null,
        target_value: composite ? null : numberOrNull(m.target_value),
        target_value_max:
          !composite && m.target_operator === 'between' ? numberOrNull(m.target_value_max) : null,
        threshold_value: composite ? null : numberOrNull(m.threshold_value),
        stretch_value: composite ? null : numberOrNull(m.stretch_value),
        target_text: composite ? null : m.target_text.trim() || null,
        dimension: m.dimension || null,
        aggregation: m.aggregation || null,
        currency_id: m.unit === 'currency' ? m.currency_id || null : null,
        rating_scale_id:
          m.scoring_method === 'qualitative' && m.rating_scale_id ? Number(m.rating_scale_id) : null,
        score_cap_percent: numberOrNull(m.score_cap_percent),
        score_floor_percent: numberOrNull(m.score_floor_percent),
        tolerance_value: usesTolerance(m) ? numberOrNull(m.tolerance_value) : null,
        tolerance_percent: usesTolerance(m) ? numberOrNull(m.tolerance_percent) : null,
        range_min: usesRange(m) ? numberOrNull(m.range_min) : null,
        range_max: usesRange(m) ? numberOrNull(m.range_max) : null,
        data_source: m.data_source.trim() || null,
        component_of_id: null,
        rollup_relation: m.rollup_relation,
        excluded_from_rollup:
          prev && prev.rollup_relation === m.rollup_relation
            ? prev.excluded_from_rollup
            : m.rollup_relation === 'supporting',
        requires_evidence: m.requires_evidence || mustHaveEvidence(m),
        is_bonus: m.is_bonus,
        remark: m.remark.trim() || null,
        order: idx + 1
      }));
    });

  // Components point at their composite once every row has its saved id
  measureRows.value.forEach((m) => {
    const recId = recIdByRowId.get(String(m.id));
    const record = scorecardMeasureRowsStore.value.find((r) => r.id === recId);
    if (record && m.component_of) record.component_of_id = recIdByRowId.get(m.component_of) ?? null;
  });

  if (keepIds) {
    const gone = <T extends { id: number }>(rows: T[], kept: Map<number, number>) =>
      new Set(rows.filter((r) => !kept.has(r.id)).map((r) => r.id));
    removeScorecardChildren(gone(previousObjs, objectiveIdMap), gone(previousMeas, measureIdMap));
  } else {
    carryOverScorecardChildren(objectiveIdMap, measureIdMap);
  }
  saveParentGoals(objIdByCode);

  // The form is the source of truth for targets and standards of the rows it saved
  const savedMeasureIds = new Set(recIdByRowId.values());
  const otherTargets = scorecardMeasureTargetsStore.value.filter(
    (t) => !savedMeasureIds.has(t.scorecard_measure_id)
  );
  let nextTargetId = nextIdAfter(scorecardMeasureTargetsStore.value);
  scorecardMeasureTargetsStore.value = [
    ...otherTargets,
    ...targetRows.value
      .filter((t) => recIdByRowId.has(t.measure_row_id))
      .map((t) => ({
        id: nextTargetId++,
        scorecard_measure_id: recIdByRowId.get(t.measure_row_id) as number,
        bucket: t.bucket as TargetBucket,
        bucket_start: t.bucket_start,
        bucket_end: t.bucket_end,
        target_value: Number(t.target_value),
        target_operator: t.target_operator || null,
        is_cumulative: t.is_cumulative
      }))
  ];
  const assignments = scorecardMeasureAssignmentsStore.value;
  let nextShareId = nextIdAfter(assignments);
  scorecardMeasureAssignmentsStore.value = [
    ...assignments.filter((a) => !savedMeasureIds.has(a.scorecard_measure_id)),
    ...shareRows.value
      .filter((s) => recIdByRowId.has(s.measure_row_id) && s.holder)
      .map((s) => {
        const measureId = recIdByRowId.get(s.measure_row_id) as number;
        const old = assignments.find((a) => a.id === s.id);
        const sameMeasure = old && measureIdMap.get(old.scorecard_measure_id) === measureId;
        return toShareRecord(s, old && keepIds ? old.id : nextShareId++, measureId, sameMeasure ? old : undefined);
      })
  ];
  const otherStandards = scorecardMeasureStandardsStore.value.filter(
    (r) => !savedMeasureIds.has(r.scorecard_measure_id)
  );
  let nextStandardId = nextIdAfter(scorecardMeasureStandardsStore.value);
  scorecardMeasureStandardsStore.value = [
    ...otherStandards,
    ...standardRows.value
      .filter((s) => recIdByRowId.has(s.measure_row_id) && s.rating_scale_point_id)
      .filter((s) => isBandedMeasure(s.measure_row_id) && hasCriteria(s))
      .map((s) => {
        const point = achievementPoints.value.find((p) => String(p.id) === s.rating_scale_point_id);
        return {
          id: nextStandardId++,
          scorecard_measure_id: recIdByRowId.get(s.measure_row_id) as number,
          level_label: point?.name ?? '',
          level_points: point?.value ?? 0,
          rating_scale_point_id: point?.id ?? null,
          min_value: hasValue(s.min_value) ? Number(s.min_value) : null,
          max_value: hasValue(s.max_value) ? Number(s.max_value) : null,
          standard_text: s.standard_text.trim() || null,
          order: point?.order ?? 1
        };
      })
  ];

  // Seed pending workflow approval step when submitted
  if (!asDraft) {
    scorecardApprovalsStore.value = scorecardApprovalsStore.value.filter(
      (a) => a.scorecard_id !== cardId
    );
    const sup = pmsEmployeesCatalog.find((e) => String(e.id) === form.supervisor_employee_id);
    scorecardApprovalsStore.value.push({
      id: Date.now(),
      scorecard_id: cardId,
      step_order: 1,
      step_name: 'Supervisor Adequacy & Plan Approval',
      approver_name: sup ? sup.name : 'Plan Approval Committee',
      approver_role: sup ? sup.title : 'Approving Authority',
      approval_state: 'pending',
      approved_at: null,
      remarks: null
    });
  }

  isHydrating.value = true;
  isDraft.value = asDraft;
  isSaved.value = true;
  nextTick(() => {
    isHydrating.value = false;
  });

  toast.success(
    asDraft ? `Saved ${cardCode} as Draft.` : `Submitted ${cardCode} for approval.`
  );
  router.push('/pms/scorecards');
}
</script>

<template>
  <div class="create-page">
    <!-- Transparent Canvas Top Bar -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraft" />
        </template>
      </AppBreadcrumb>

      <div class="header-actions">
        <BaseDropdownMenu :items="topMoreMenuItems" align="right" minWidth="184px">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="More save options"
              @click="toggle"
            >
              <MoreVertical :size="18" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <FormClearUndoButton
          v-if="!isReviseMode"
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />

        <AppButton variant="primary" size="md" @click="persistScorecard(false)">
          Submit
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblemList"
      :items="problemItems"
      :action-label="checklistAsDraft ? 'Save as Draft' : 'Submit'"
      @select="goToProblem"
      @action="persistScorecard(checklistAsDraft)"
      @close="clearProblems"
    />

    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" :showCount="true" />
    </div>

    <!-- TAB 1: SCORECARD DETAILS (Zero Section Titles, Strict 3-Column Grid) -->
    <div v-if="activeTab === 'details'" class="form-stack">
      <section class="form-card">
        <BaseAlert
          v-if="isReviseMode && sourceScorecard"
          type="subtle"
          status="info"
          :title="`Create Version v${sourceScorecard.version + 1} (${sourceScorecard.code})`"
          description="The current version stays in effect until this one is locked. Its history is kept."
        >
          <template #title-badge>
            <BaseBadge color="blue" size="sm">Version v{{ sourceScorecard.version + 1 }}</BaseBadge>
          </template>
        </BaseAlert>

        <BaseAlert
          v-if="duplicateCard"
          data-problem="duplicate"
          type="subtle"
          status="warning"
          title="Scorecard Already Exists"
          :description="`${duplicateCard.code} (${duplicateCard.name}) already covers this level and subject for the period.`"
        >
          <template #button>
            <AppButton
              variant="secondary-gray"
              size="md"
              @click="router.push(`/pms/scorecards/${duplicateCard.id}`)"
            >
              Open Scorecard
              <template #icon-right><ExternalLink :size="14" /></template>
            </AppButton>
          </template>
        </BaseAlert>

        <div class="form-grid-3">
          <!-- Row 1: Entity-First Cascading Order -->
          <FormEntitySelect
            v-model="form.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            :error="fieldErrors.entity_id"
            data-problem="entity_id"
            :teleport="true"
            required
            @update:model-value="onEntityChanged"
          />

          <FormInput
            v-model="form.name"
            label="Name"
            :error="fieldErrors.name"
            data-problem="name"
            required
            @update:model-value="clearFieldError('name')"
          />

          <FormSelect
            v-model="form.performance_period_id"
            label="Period"
            placeholder="Select Period"
            :options="periodOptions"
            :error="fieldErrors.performance_period_id"
            data-problem="performance_period_id"
            :hint="periodHint"
            hint-tone="info"
            :teleport="true"
            required
            @update:model-value="onPeriodChanged"
          />

          <!-- Row 2: Scorecard Level, Dynamic Subject Picker (All 6 Subjects), Parent -->
          <FormSelect
            v-model="form.scorecard_level_id"
            label="Level"
            placeholder="Select Level"
            :options="levelOptions"
            :error="fieldErrors.scorecard_level_id"
            data-problem="scorecard_level_id"
            :hint="levelHint"
            hint-tone="info"
            :teleport="true"
            required
            @update:model-value="form.parent_id = ''; syncPerspectivesWithLevel(); clearFieldError('scorecard_level_id'); clearFieldError('subject')"
          />

          <FormSelect
            v-if="!selectedLevel"
            model-value=""
            label="Subject"
            placeholder="Select Subject"
            :options="[]"
            disabled
          />
          <FormInput
            v-else-if="selectedLevel.subject === 'entity'"
            :model-value="getEntityById(Number(form.entity_id))?.name || 'Selected Entity'"
            label="Subject"
            disabled
          />
          <FormSelect
            v-else-if="selectedLevel.subject === 'organization_unit'"
            v-model="form.organization_unit_id"
            label="Unit"
            placeholder="Select Unit"
            :options="orgUnitOptions"
            :error="fieldErrors.subject"
            data-problem="subject"
            :teleport="true"
            required
            @update:model-value="clearFieldError('subject')"
          />
          <FormSelect
            v-else-if="selectedLevel.subject === 'employee'"
            v-model="form.employee_id"
            label="Employee"
            placeholder="Select Employee"
            :options="employeeOptions"
            :error="fieldErrors.subject"
            data-problem="subject"
            :searchable="true"
            :teleport="true"
            required
            @update:model-value="onEmployeeSubjectChanged"
          />
          <FormSelect
            v-else-if="selectedLevel.subject === 'team'"
            v-model="form.performance_team_id"
            label="Team"
            placeholder="Select Team"
            :options="teamOptions"
            :error="fieldErrors.subject"
            data-problem="subject"
            :teleport="true"
            required
            @update:model-value="clearFieldError('subject')"
          />
          <FormSelect
            v-else-if="selectedLevel.subject === 'committee'"
            v-model="form.committee_id"
            label="Committee"
            placeholder="Select Committee"
            :options="committeeOptions"
            :error="fieldErrors.subject"
            data-problem="subject"
            :teleport="true"
            required
            @update:model-value="clearFieldError('subject')"
          />
          <FormSelect
            v-else-if="selectedLevel.subject === 'initiative'"
            v-model="form.strategic_initiative_id"
            label="Initiative"
            placeholder="Select Initiative"
            :options="initiativeOptions"
            :error="fieldErrors.subject"
            data-problem="subject"
            :teleport="true"
            required
            @update:model-value="clearFieldError('subject')"
          />
          <FormSelect
            v-else
            v-model="form.strategic_theme_id"
            label="Theme"
            placeholder="Select Theme"
            :options="themeOptions"
            :error="fieldErrors.subject"
            data-problem="subject"
            :teleport="true"
            required
            @update:model-value="clearFieldError('subject')"
          />

          <FormSelect
            v-model="form.parent_id"
            @update:model-value="syncPerspectivesWithLevel"
            label="Parent Scorecard"
            data-problem="parent_id"
            placeholder="Select Scorecard"
            :options="parentScorecardOptions"
            :disabled="parentScorecardOptions.length === 0"
            :hint="parentHint"
            :clearable="true"
            :teleport="true"
          />

          <!-- Row 3: Governance & Print Template -->
          <FormSelect
            v-model="form.supervisor_employee_id"
            label="Supervisor"
            placeholder="Select Supervisor"
            :options="supervisorOptions"
            :searchable="true"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.evaluation_scheme_id"
            label="Evaluation Scheme"
            placeholder="Select Scheme"
            :options="schemeOptions"
            :hint="schemeHint"
            hint-tone="info"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.performance_form_template_id"
            label="Template"
            placeholder="Select Template"
            :options="templateOptions"
            :clearable="true"
            :teleport="true"
          />
        </div>
      </section>

      <!-- Mid-Period Revision Reason (Required only when isReviseMode) -->
      <section v-if="isReviseMode" class="form-card">
        <FormRichText
          v-model="form.revision_reason"
          label="Revision Reason"
          required
          :error="fieldErrors.revision_reason"
          data-problem="revision_reason"
          placeholder=""
          :max-length="5000"
          @update:model-value="clearFieldError('revision_reason')"
        />
      </section>

      <!-- Collapsed-by-Default Monitoring Narrative -->
      <BaseCollapsible title="Monitoring" :default-open="false" radius="lg">
        <FormRichText
          v-model="form.monitoring_modality"
          placeholder=""
          :max-length="5000"
        />
      </BaseCollapsible>
    </div>

    <!-- TAB 2: PERSPECTIVES (ScorecardPerspective DynamicSubTable) -->
    <section v-else-if="activeTab === 'perspectives'" class="subtable-card" data-problem="perspectives">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Perspectives</h3>
          <p class="subtable-subtitle">
            Allocate weights across the pinned framework perspectives within their statutory ranges.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Total Weight</span>
          <span class="subtable-stat-value tabular-nums">{{ weightRules.on ? `${totalPerspectiveWeight}%` : 'Equal' }}</span>
        </div>
      </div>

      <BaseAlert
        v-if="perspectiveRows.length > 0 && perspectiveWeightsOff"
        type="subtle"
        status="warning"
        :title="`Perspective Weight Gap (${totalPerspectiveWeight}% / ${weightRules.total}%)`"
        description="Drafts may be saved with incomplete weights, but perspective weights must add up before submitting."
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">
            Gap {{ (weightRules.total - totalPerspectiveWeight).toFixed(1) }}%
          </BaseBadge>
        </template>
      </BaseAlert>

      <BaseAlert
        v-else-if="selectedLevel?.perspectives_locked"
        type="subtle"
        status="info"
        title="Locked Perspective Weights"
        :description="
          !copiesParentPerspectives
            ? 'This level uses the framework\'s weights.'
            : !form.parent_id
              ? 'Select a Parent Scorecard on the Details tab to copy its perspectives.'
              : perspectiveRows.length === 0
                ? 'The Parent Scorecard has no perspectives to copy.'
                : 'Copied from the Parent Scorecard.'
        "
      >
        <template #title-badge>
          <BaseBadge color="blue" size="sm">Locked Tier</BaseBadge>
        </template>
      </BaseAlert>

      <DynamicSubTable
        v-model="perspectiveRows"
        :columns="perspectiveColumns"
        entityName="Perspective"
        entityNamePlural="Perspectives"
        :canAddRow="!selectedLevel?.perspectives_locked"
        :canDelete="!selectedLevel?.perspectives_locked"
        :newRowFactory="createDefaultPerspectiveRow"
      >
        <template #expand-modal="{ row, getRowOptions }">
          <div class="modal-grid-2">
            <FormSelect
              v-model="row.perspective_id"
              label="Perspective"
              placeholder="Select Perspective"
              :options="getRowOptions('perspective_id')"
              :disabled="Boolean(selectedLevel?.perspectives_locked)"
              :teleport="true"
              required
            />
            <FormInput
              v-if="weightRules.on"
              v-model="row.weight_percent"
              type="number"
              label="Weight (%)"
              :disabled="Boolean(selectedLevel?.perspectives_locked)"
              required
            />
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <!-- TAB 3: OBJECTIVES (Top-level Objectives + Optional Child Objectives) -->
    <div v-else-if="activeTab === 'objectives'" class="form-stack" data-problem="objectives">
      <section class="subtable-card">
        <div class="subtable-header-row">
          <div class="subtable-heading">
            <h3 class="subtable-title">Objectives</h3>
            <p class="subtable-subtitle">
              Add objectives, then use + on a row to add child objectives under it. Tick rows to delete them.
            </p>
          </div>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Total Weight</span>
            <span class="subtable-stat-value tabular-nums">{{ weightRules.on ? `${totalObjectiveWeight}%` : 'Equal' }}</span>
          </div>
        </div>

        <BaseAlert
          v-if="objectiveWeightIssues.length > 0"
          type="subtle"
          status="warning"
          title="Weights Do Not Add Up"
          :description="`${objectiveWeightIssues.join(' ')} You can save a draft, but fix this before you submit.`"
        />

        <BaseAlert
          v-if="form.scorecard_level_id && maximumText(objectiveCount, limits.objectives, 'objective')"
          type="subtle"
          status="warning"
          title="Many Objectives"
          :description="maximumText(objectiveCount, limits.objectives, 'objective')"
        />

        <DynamicSubTable
          v-model="objectiveTreeRows"
          :columns="objectiveColumns"
          entityName="Objective"
          entityNamePlural="Objectives"
          :newRowFactory="createDefaultObjectiveRow"
          :is-child-row="isChildObjective"
          :is-row-locked="isObjectiveRowLocked"
          row-locked-title="A mandatory objective cannot be removed."
          :child-row-factory="createChildObjective"
          child-label="Child objective"
        >
          <template #expand-modal="{ row }">
            <div class="modal-form-stack">
              <div class="modal-grid-2">
                <FormInput v-model="row.name" label="Objective Name" :disabled="isLevelObjective(row)" required />
                <FormSelect
                  v-if="usesPerspectives"
                  v-model="row.perspective_id"
                  label="Perspective"
                  placeholder="Select Perspective"
                  :options="objectivePerspectiveOptions"
                  :error="getObjectivePerspectiveError(row)"
                  :hint="objectivePerspectiveOptions.length ? '' : 'Add perspectives on the Perspectives tab first.'"
                  :teleport="true"
                />
                <template v-if="form.parent_id">
                  <FormSelect
                    v-model="row.parent_goal_id"
                    label="Parent Goal"
                    placeholder="Select Goal"
                    :options="parentGoalOptions"
                    hint="The goal in the Parent Scorecard that this objective helps."
                    :searchable="true"
                    :clearable="true"
                    :teleport="true"
                  />
                  <FormSelect
                    v-if="row.parent_goal_id"
                    v-model="row.alignment"
                    label="Alignment"
                    placeholder="Select Alignment"
                    :options="alignmentTypeOptions"
                    :hint="alignmentHints[row.alignment] || 'How this objective helps the parent goal.'"
                    required
                    :teleport="true"
                  />
                  <FormInput
                    v-if="row.parent_goal_id && row.alignment === 'contributory'"
                    v-model="row.contribution_percent"
                    type="number"
                    label="Share (%)"
                    hint="How much of the parent goal this objective delivers."
                  />
                </template>
                <FormSelect
                  v-model="row.origin"
                  label="Origin"
                  placeholder="Select Origin"
                  :options="objectiveOriginOptions"
                  :teleport="true"
                />
                <FormSelect
                  v-if="row.origin === 'unplanned_assignment'"
                  v-model="row.assigned_by_employee_id"
                  label="Assigned By"
                  placeholder="Select Employee"
                  :options="employeeOptions"
                  :searchable="true"
                  :clearable="true"
                  :teleport="true"
                />
                <FormSelect
                  v-if="row.origin === 'committee_work'"
                  v-model="row.committee_id"
                  label="Committee"
                  placeholder="Select Committee"
                  :options="committeeOptions"
                  :clearable="true"
                  :teleport="true"
                />
                <template v-if="needsOriginApproval(row)">
                  <FormSelect
                    v-model="row.origin_approved_by_employee_id"
                    label="Weight Approved By"
                    placeholder="Select Employee"
                    :options="employeeOptions"
                    :searchable="true"
                    :clearable="true"
                    :teleport="true"
                    hint="This objective counts only once a chair or official approves its weight."
                  />
                  <FormInput v-model="row.origin_approved_at" type="date" label="Approved On" />
                </template>
                <FormSelect
                  v-if="showsStrategicLink(row)"
                  v-model="row.strategic_objective_id"
                  label="Strategic Objective"
                  placeholder="Select Objective"
                  :options="strategicObjectiveOptions"
                  :searchable="true"
                  :clearable="true"
                  :teleport="true"
                />
                <FormSelect
                  v-model="row.rollup_method"
                  label="Rollup Method"
                  placeholder="Select Method"
                  :options="rollupMethodOptions"
                  :teleport="true"
                />
                <FormSelect
                  v-if="schemeComponentOptions.length > 0"
                  v-model="row.evaluation_scheme_component_id"
                  label="Scheme Component"
                  placeholder="Select Component"
                  :options="schemeComponentOptions"
                  :clearable="true"
                  :teleport="true"
                />
                <FormInput
                  v-if="weightRules.on"
                  v-model="row.weight_percent"
                  type="number"
                  label="Weight (%)"
                  required
                />
              </div>

              <div v-if="row.parent_goal_id && parentGoalOptions.length > 1" class="modal-form-stack">
                <div class="subtable-heading">
                  <h3 class="subtable-title">Other Parent Goals</h3>
                  <p class="subtable-subtitle">Add these only when the objective helps more than one goal above.</p>
                </div>
                <DynamicSubTable
                  v-model="row.other_goals"
                  :columns="otherGoalColumns(row)"
                  entityName="Goal"
                  entityNamePlural="Goals"
                  :newRowFactory="createOtherGoal"
                  :canExpand="false"
                />
              </div>

              <FormCheckbox
                v-model="row.is_mandatory"
                label="Mandatory Objective"
                :disabled="isLevelObjective(row)"
                :description="
                  isLevelObjective(row)
                    ? 'Every scorecard at this level has this objective, so it cannot be removed.'
                    : 'Once this scorecard is approved, every scorecard at this level in this period gets this objective. It cannot be removed after saving.'
                "
              />

              <FormTextarea
                v-model="row.statement"
                label="Statement"
                :rows="3"
              />
            </div>
          </template>
        </DynamicSubTable>
      </section>
    </div>

    <!-- TAB 4: MEASURES & TARGETS (ScorecardMeasure and its Targets) -->
    <div v-else-if="activeTab === 'measures'" class="form-stack">
    <section class="subtable-card" data-problem="measures">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Measures</h3>
          <p class="subtable-subtitle">
            Pick what shows each objective is met, then set its target{{ weightRules.on ? ' and weight' : '' }}.
            {{ measureWeightHelp }}
          </p>
        </div>
      </div>

      <BaseAlert
        v-if="measureWeightGaps.length > 0"
        type="subtle"
        status="warning"
        title="Measure Weights Do Not Add Up"
        :description="`${measureWeightGaps.map(describeWeightGap).join(' ')} Bonus measures are not counted.`"
      />

      <BaseAlert
        v-if="objectiveRows.length === 0"
        type="subtle"
        status="info"
        title="Add an Objective First"
        description="Every measure belongs to an objective."
      >
        <template #button>
          <BaseButton type="button" variant="secondary-gray" size="sm" @click="activeTab = 'objectives'">
            Go to Objectives
          </BaseButton>
        </template>
      </BaseAlert>

      <BaseAlert
        v-if="form.scorecard_level_id && maximumText(measureRows.length, limits.measures, 'measure')"
        type="subtle"
        status="warning"
        title="Many Measures"
        :description="maximumText(measureRows.length, limits.measures, 'measure')"
      />

      <DynamicSubTable
        ref="measuresTable"
        v-model="measureRows"
        :canAddRow="objectiveRows.length > 0"
        :columns="measureColumns"
        entityName="Measure"
        entityNamePlural="Measures"
        :newRowFactory="createDefaultMeasureRow"
      >
        <template #expand-modal="{ row }">
          <div class="modal-form-stack">
            <div class="modal-grid-2">
              <FormSelect
                v-model="row.objective_code"
                label="Objective"
                placeholder="Select Objective"
                :options="objectiveCodeOptions"
                :teleport="true"
                data-problem="measure-objective_code"
                required
              />
              <FormSelect
                v-model="row.measure_choice"
                label="Measure"
                placeholder="Select Measure"
                :options="measureChoiceOptions(row)"
                :searchable="true"
                search-placeholder="Search or add new..."
                create-label="Add"
                @create="(name: string) => createMeasureFromSearch(row, name)"
                :hint="measureChoiceHint(row)"
                hint-tone="info"
                data-problem="measure-choice"
                required
                @update:model-value="applyMeasureChoice(row as MeasureDraftRow)"
                :teleport="true"
              />
              <!-- A dictionary measure brings these with it -->
              <template v-if="isCustomMeasure(row)">
                <FormInput v-model="row.name" label="Measure Name" data-problem="measure-name" required />
                <FormSelect
                  v-if="joinsMeasuresPage(row)"
                  v-model="row.indicator_type"
                  label="Type"
                  placeholder="Select Type"
                  :options="indicatorTypeOptions"
                  hint="Lag shows a result. Lead shows what drives it."
                  data-problem="measure-indicator_type"
                  required
                  :teleport="true"
                />
                <FormSelect
                  v-model="row.unit"
                  label="Unit"
                  placeholder="Select Unit"
                  :options="measureUnitOptions"
                  data-problem="measure-unit"
                  :required="!row.component_of"
                  :teleport="true"
                />
                <FormSelect
                  v-model="row.currency_id"
                  label="Currency"
                  placeholder="Select Currency"
                  :options="currencyOptions"
                  v-if="row.unit === 'currency'"
                  data-problem="measure-currency_id"
                  required
                  :teleport="true"
                />
                <FormSelect
                  v-model="row.polarity"
                  label="Polarity"
                  placeholder="Select Polarity"
                  :options="measurePolarityOptions"
                  data-problem="measure-polarity"
                  :required="!row.component_of"
                  :teleport="true"
                />
              </template>
              <template v-if="usesRange(row)">
                <FormInput v-model="row.range_min" type="number" label="Range Minimum" data-problem="measure-range_min" :required="isCustomMeasure(row) && !row.component_of" />
                <FormInput v-model="row.range_max" type="number" label="Range Maximum" :required="isCustomMeasure(row) && !row.component_of" />
              </template>
              <FormSelect
                v-model="row.frequency"
                label="Frequency"
                placeholder="Select Frequency"
                :options="frequencyOptionsFor(row)"
                :hint="row.measure_id ? 'May be less often than the measure sets, never more often.' : undefined"
                data-problem="measure-frequency"
                :required="!row.component_of"
                :teleport="true"
              />
              <template v-if="isCustomMeasure(row)">
                <FormSelect
                  v-model="row.aggregation"
                  label="Aggregation"
                  placeholder="Select Aggregation"
                  :options="measureAggregationOptions"
                  hint="How the results become one number for the period."
                  data-problem="measure-aggregation"
                  :required="!row.component_of"
                  :teleport="true"
                />
              </template>
              <FormSelect
                v-model="row.scoring_method"
                label="Method"
                placeholder="Select Method"
                :options="scoringOptionsFor(row)"
                :error="getMethodError(row)"
                :hint="getMethodHint(row)"
                hint-tone="info"
                data-problem="measure-scoring_method"
                :required="!row.component_of"
                :teleport="true"
              />
              <!-- Shown by Method -->
              <FormSelect
                v-model="row.rating_scale_id"
                label="Rating Scale"
                placeholder="Select Scale"
                :options="qualitativeScaleOptions"
                v-if="row.scoring_method === 'qualitative'"
                data-problem="measure-rating_scale_id"
                :required="isCustomMeasure(row) && !row.component_of"
                :teleport="true"
              />
              <FormInput
                v-if="isLinear(row)"
                v-model="row.score_cap_percent"
                type="number"
                label="Score Cap (%)"
                :hint="row.measure_id ? 'Leave empty to keep the measure\'s own cap.' : 'Optional. The highest score this measure can earn.'"
              />
              <template v-if="row.scoring_method === 'tiered'">
                <FormInput v-model="row.threshold_value" type="number" label="Threshold" data-problem="measure-threshold_value" />
                <FormInput v-model="row.stretch_value" type="number" label="Stretch" />
              </template>
              <template v-if="usesTolerance(row)">
                <FormInput v-model="row.tolerance_value" type="number" label="Tolerance" :disabled="hasValue(row.tolerance_percent) && !hasValue(row.tolerance_value)" data-problem="measure-tolerance_value" />
                <FormInput v-model="row.tolerance_percent" type="number" label="Tolerance (%)" :disabled="hasValue(row.tolerance_value) && !hasValue(row.tolerance_percent)" />
              </template>
              <!-- One goal, as a number or in words, so the two always share a row -->
              <div v-if="!isCompositeRow(String(row.id))" class="modal-grid-2 measure-goal">
                <FormInput v-model="row.target_value" type="number" label="Target" data-problem="measure-target_value" />
                <FormInput
                  v-model="row.target_text"
                  label="Target Text"
                  hint="Use this when the goal is not a number, such as a policy being approved."
                />
              </div>
              <FormInput
                v-if="!row.component_of && weightRules.on"
                v-model="row.weight_percent"
                type="number"
                label="Weight (%)"
                required
              />
              <FormSelect
                v-if="!isCompositeRow(String(row.id))"
                v-model="row.signed_by"
                label="Signed By"
                placeholder="Select Signer"
                :options="signerOptions(row)"
                :hint="signerHint(row)"
                :searchable="true"
                :clearable="row.signed_by !== MEASURE_SIGNERS"
                :teleport="true"
              />
              <template v-if="form.parent_id">
                <FormSelect
                  v-model="row.parent_measure_id"
                  label="Parent Measure"
                  placeholder="Select Measure"
                  :options="parentMeasureOptions(row)"
                  hint="Only measures with the same unit and direction are listed."
                  :searchable="true"
                  :clearable="true"
                  :teleport="true"
                />
                <FormSelect
                  v-model="row.rollup_relation"
                  label="Rollup"
                  placeholder="Select Relation"
                  :options="rollupRelationOptions"
                  :teleport="true"
                />
              </template>
            </div>

            <!-- Rarely changed settings stay folded away -->
            <BaseCollapsible v-model="measureAdvancedOpen" title="Advanced" surface="subtle" radius="md">
              <div class="modal-grid-2">
                <FormSelect
                  v-model="row.dimension"
                  label="Dimension"
                  placeholder="Select Dimension"
                  :options="measureDimensionOptions"
                  :clearable="true"
                  :teleport="true"
                />
                <FormSelect
                  v-model="row.component_of"
                  label="Component Of"
                  placeholder="Select Measure"
                  :options="componentParentOptions(row)"
                  v-if="componentParentOptions(row).length > 0"
                  :clearable="true"
                  :teleport="true"
                />
                <template v-if="!isCompositeRow(String(row.id))">
                  <FormInput v-model="row.baseline_value" type="number" label="Baseline" />
                  <!-- The polarity already says which side of the target is good; older rows may still carry an operator -->
                  <FormSelect
                    v-model="row.target_operator"
                    label="Operator"
                    placeholder="Select Operator"
                    :options="targetOperatorOptions"
                    v-if="row.target_operator"
                    :clearable="true"
                    hint="Clear it to follow the polarity."
                    :teleport="true"
                  />
                  <FormInput
                    v-if="row.target_operator === 'between'"
                    v-model="row.target_value_max"
                    type="number"
                    label="Upper Target"
                    data-problem="measure-target_value_max"
                    required
                  />
                  <!-- Only Tiered scores with these; older rows keep theirs visible -->
                  <template v-if="row.scoring_method !== 'tiered' && (hasValue(row.threshold_value) || hasValue(row.stretch_value))">
                    <FormInput v-model="row.threshold_value" type="number" label="Threshold" data-problem="measure-threshold_value" />
                    <FormInput v-model="row.stretch_value" type="number" label="Stretch" />
                  </template>
                </template>
                <FormInput v-if="!isLinear(row)" v-model="row.score_cap_percent" type="number" label="Score Cap (%)" />
                <FormInput v-model="row.score_floor_percent" type="number" label="Score Floor (%)" />
                <FormInput v-model="row.data_source" label="Data Source" />
              </div>

              <div class="modal-checkbox-grid">
                <FormCheckbox
                  v-model="row.requires_evidence"
                  label="Requires Evidence"
                  :disabled="mustHaveEvidence(row)"
                  :description="
                    mustHaveEvidence(row)
                      ? 'This measure always needs proof, so it cannot be turned off here.'
                      : 'Each result needs proof attached before sign-off.'
                  "
                />
                <FormCheckbox
                  v-model="row.is_bonus"
                  label="Bonus Measure"
                  description="Its weight is not counted in the total. It adds capped bonus points."
                />
              </div>

              <FormTextarea v-model="row.description" label="Description" :rows="2" />
              <FormTextarea v-model="row.remark" label="Remark" :rows="2" />
            </BaseCollapsible>
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <BaseCollapsible v-model="targetsOpen" title="Targets" radius="lg" data-problem="targets">
      <template v-if="targetRows.length > 0" #header-right>
        <BaseBadge color="blue" size="sm">{{ targetRows.length }}</BaseBadge>
      </template>

      <BaseAlert
        v-if="namedMeasureOptions.length === 0 && targetRows.length === 0"
        type="subtle"
        status="info"
        title="Add a Measure First"
        description="A target splits a measure's goal by quarter, month, or another window."
      />
      <DynamicSubTable
        v-else
        v-model="targetRows"
        :columns="targetColumns"
        entityName="Target"
        entityNamePlural="Targets"
        :canAddRow="namedMeasureOptions.length > 0"
        :newRowFactory="createDefaultTargetRow"
      >
        <template #expand-modal="{ row, getRowOptions }">
          <div class="modal-form-stack">
            <div class="modal-grid-2">
              <FormSelect
                v-model="row.measure_row_id"
                label="Measure"
                placeholder="Select Measure"
                :options="namedMeasureOptions"
                @update:model-value="fillTargetDates(row)"
                :teleport="true"
                required
              />
              <FormSelect
                v-model="row.bucket"
                label="Interval"
                placeholder="Select Interval"
                :options="getRowOptions('bucket')"
                :error="getBucketError(row)"
                @update:model-value="fillTargetDates(row)"
                :teleport="true"
                required
              />
              <FormSelect
                v-model="row.window"
                label="Dates"
                placeholder="Select Dates"
                :options="targetWindowOptions(row)"
                :error="getWindowError(row)"
                @update:model-value="applyTargetWindow(row)"
                :teleport="true"
                required
              />
              <FormInput v-model="row.target_value" type="number" label="Target" required />
              <FormSelect
                v-if="row.target_operator"
                v-model="row.target_operator"
                label="Operator"
                placeholder="Select Operator"
                :options="targetOperatorOptions"
                :clearable="true"
                :teleport="true"
                hint="Leave empty to follow the measure."
              />
            </div>
            <FormCheckbox
              v-model="row.is_cumulative"
              label="Running Total"
              description="Tick this if the target is the total so far, counted from the first day of the period: 25, 50, 75, 100. Leave it off if each target covers its own dates only: 25, 25, 25, 25."
            />
          </div>
        </template>
      </DynamicSubTable>
    </BaseCollapsible>

    <BaseCollapsible v-model="sharesOpen" title="Shared With" radius="lg" data-problem="shares">
      <template v-if="shareRows.length > 0" #header-right>
        <BaseBadge color="blue" size="sm">{{ shareRows.length }}</BaseBadge>
      </template>

      <BaseAlert
        v-if="namedMeasureOptions.length === 0 && shareRows.length === 0"
        type="subtle"
        status="info"
        title="Add a Measure First"
        description="A share gives a team or person their part of a measure, such as 700 of 1,000 licences."
      />
      <template v-else>
        <p class="shares-note">
          Give a team or person their part of a measure, such as 700 of 1,000 licences. Shares are approved
          on the scorecard's page after you save.
        </p>
        <DynamicSubTable
          v-model="shareRows"
          :columns="shareColumns"
          entityName="Share"
          entityNamePlural="Shares"
          :canAddRow="namedMeasureOptions.length > 0"
          :canExpand="false"
          :newRowFactory="createMeasureShareRow"
          :isRowLocked="isSharePassedDown"
          rowLockedTitle="Already on another scorecard"
        />
      </template>
    </BaseCollapsible>
    </div>

    <!-- TAB 5: STANDARDS (only while a measure is Banded) -->
    <section v-else class="subtable-card" data-problem="standards">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Standards</h3>
          <p class="subtable-subtitle">
            Set the value range or criteria that earns each level of a Banded measure.
          </p>
        </div>
      </div>

      <BaseCollapsible
        v-for="section in standardSections"
        :key="section.id"
        :model-value="section.open"
        :title="section.title"
        surface="subtle"
        radius="md"
        :data-problem="`standards-${section.id}`"
        @update:model-value="standardsOpen[section.id] = $event"
      >
        <template #header-right>
          <BaseBadge v-if="section.hasError" color="error" size="sm">Check Ranges</BaseBadge>
          <span v-else class="standards-status tabular-nums">{{ section.status }}</span>
        </template>
        <DynamicSubTable
          :model-value="section.rows"
          :columns="standardColumns"
          entityName="Level"
          entityNamePlural="Levels"
          fixed-rows
          @update:model-value="setStandards(section.id, $event)"
        >
          <template #expand-modal="{ row }">
            <div class="modal-form-stack">
              <FormInput :model-value="row.level_name" label="Level" disabled />
              <div class="modal-grid-2">
                <FormInput
                  v-model="row.min_value"
                  type="number"
                  label="Min"
                  hint="Lowest result that earns this level. Leave empty for no lower limit."
                />
                <FormInput
                  v-model="row.max_value"
                  type="number"
                  label="Max"
                  :error="getRangeError(row)"
                  hint="Highest result that earns this level. Leave empty for no upper limit."
                />
              </div>
              <FormTextarea v-model="row.standard_text" label="Criteria" :rows="4" />
            </div>
          </template>
        </DynamicSubTable>
      </BaseCollapsible>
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

.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tabs-row {
  display: flex;
  align-items: center;
}

.form-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-card,
.subtable-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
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
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.subtable-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

/* Unified Top-Right White Outlined Stat Pill */
.subtable-stat-outline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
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

.add-child-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 16px 24px;
}

.tooltip-trigger-wrap {
  display: inline-flex;
  cursor: not-allowed;
}

.child-section-header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-delete-child-section {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  transition: color 0.15s ease, background-color 0.15s ease;
}

.btn-delete-child-section:hover {
  color: var(--alias-color-icon-error, #e7000b);
  background-color: var(--alias-color-background-error-subtle, #ffe2e2);
}

.child-picker-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.child-picker-item {
  padding: 2px 0;
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.shares-note {
  margin: 0 0 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.standards-status {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.measure-goal {
  grid-column: 1 / -1;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.modal-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 16px;
}

@media (max-width: 900px) {
  .form-grid-3,
  .modal-grid-2,
  .modal-checkbox-grid {
    grid-template-columns: 1fr;
  }
}
</style>
