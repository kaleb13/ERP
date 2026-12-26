<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  Sliders,
  Layers,
  Network,
  GitBranch,
  MoreVertical,
  Save
} from 'lucide-vue-next';
import {
  AppBreadcrumb,
  BaseAlert,
  BaseButton,
  BaseCollapsible,
  BaseDropdownMenu,
  BaseTabs,
  DynamicSubTable,
  FormCheckbox,
  FormCheckboxCard,
  FormClearUndoButton,
  FormColorPicker,
  FormEntitySelect,
  FormInput,
  FormRichText,
  FormSelect,
  FormTextarea,
  SaveStateBadge
} from '../../../components/common';
import type { BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import type { BaseTabItem } from '../../../components/common/navigation/BaseTabs.vue';
import type { DynamicTableColumn } from '../../../components/common/tables/DynamicSubTable.vue';
import type { DropdownMenuItem } from '../../../components/common/overlays/BaseDropdownMenu.vue';
import { useEditUndo } from '../../../composables/useEditUndo';
import { useToast } from '../../../composables/useToast';
import {
  frameworksStore,
  directivesStore,
  perspectivesStore,
  scorecardLevelsStore,
  objectiveLevelsStore,
  pmsEntityOptions,
  ratingScaleOptions,
  hrLeaveCodeOptions,
  lookupValueStatusOptions,
  frameworkTypeOptions,
  periodTypeOptions,
  annualResultMethodOptions,
  shortServiceRuleOptions,
  trackingDepthOptions,
  teamTypeOptions,
  distributionPolicyOptions,
  distributionScopeOptions,
  sliceMatchOptions,
  weightModeOptions,
  scoringMethodOptions,
  perspectiveRoleOptions,
  scorecardSubjectOptions,
  planningModeOptions,
  accountabilityHolderRuleOptions,
  performanceMandateOptions,
  getFrameworkById,
  getFrameworkPerspectives,
  getFrameworkScorecardLevels,
  getFrameworkObjectiveLevels,
  getNextId,
  generateCode,
  type FrameworkType,
  type PerformancePeriodType,
  type AnnualResultMethod,
  type ShortServiceRule,
  type TrackingDepth,
  type PerformanceTeamType,
  type DistributionPolicy,
  type DistributionScope,
  type EvaluationSliceMatch,
  type WeightMode,
  type MeasureScoringMethod,
  type LookupValueStatus,
  type PerspectiveRole,
  type ScorecardSubject,
  type PlanningMode,
  type AccountabilityHolderRule,
  type PerformanceMandateType
} from './pmsFrameworkData';
import { DEFAULT_PERSPECTIVE_COLOUR } from './pmsFrameworkData';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../../composables/useProblemChecklist';
import ProblemChecklist from '../../../components/common/feedback/ProblemChecklist.vue';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const editingId = computed(() => (route.query.editId ? Number(route.query.editId) : null));
const isEditMode = computed(() => editingId.value !== null);
const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);

const moreMenuItems = computed<DropdownMenuItem[]>(() => [
  { key: 'draft', label: 'Save as Draft', icon: Save, onClick: () => handleSave(true) }
]);

type TabId = 'details' | 'perspectives' | 'scorecard_levels' | 'objective_levels';
const activeTab = ref<TabId>('details');

const fieldErrors = ref<Record<string, string>>({});

// ─── Master Form State (PerformanceFramework) ───
const createEmptyForm = () => ({
  entity_id: '' as string,
  name: '',
  framework_type_lookup_value_id: '' as FrameworkType | '',
  performance_directive_id: '' as string,
  effective_from: '',
  effective_to: '',
  status_lookup_value_id: 'ACCEPT_FOR_THIS' as LookupValueStatus,
  criterion_rating_scale_id: '' as string,
  evaluation_period_type_lookup_value_id: '' as PerformancePeriodType | '',
  annual_result_method_lookup_value_id: '' as AnnualResultMethod | '',
  tracking_depth_lookup_value_id: '' as TrackingDepth | '',
  weight_mode_lookup_value_id: '' as WeightMode | '',
  weight_total: 100 as number | string,
  score_max: 100 as number | string,
  default_scoring_method_lookup_value_id: '' as MeasureScoringMethod | '',
  slice_match_lookup_value_id: '' as EvaluationSliceMatch | '',
  achievement_floor_percent: '' as number | string,
  achievement_cap_percent: '' as number | string,
  bonus_cap_percent: '' as number | string,
  strategic_horizon_years: '' as number | string,
  agreement_due_days: '' as number | string,
  evaluation_due_days: '' as number | string,
  min_service_months: '' as number | string,
  short_service_rule_lookup_value_id: '' as ShortServiceRule | '',
  service_deducting_leave_codes: [] as string[],
  distribution_policy_lookup_value_id: 'none' as DistributionPolicy,
  distribution_scope_lookup_value_id: '' as DistributionScope | '',
  max_themes: '' as number | string,
  max_objectives: '' as number | string,
  min_objectives: '' as number | string,
  max_measures: '' as number | string,
  min_measures: '' as number | string,
  // Boolean feature flags & controls
  forbid_self_approval: true,
  uses_capacity_check: false,
  report_accept_note_required: false,
  uses_perspectives: true,
  uses_weights: true,
  uses_team_review: false,
  team_type_lookup_value_id: '' as PerformanceTeamType | '',
  team_min_members: '' as number | string,
  team_max_members: '' as number | string,
  uses_stakeholder_evaluation: false,
  uses_incentive: false,
  uses_measure_dimensions: false,
  uses_measure_standards: false,
  // Optional narratives
  description: '',
  change_reason: ''
});

const form = ref(createEmptyForm());

// ─── Child 1: Perspectives [LINE] ───
interface PerspectiveRow {
  id: number;
  code: string;
  name: string;
  role_lookup_value_id: PerspectiveRole | '';
  order: number;
  min_weight_percent: number | string;
  max_weight_percent: number | string;
  default_weight_percent: number | string;
  colour: string;
  description: string;
  state: boolean;
}

const newPerspectiveFactory = (): PerspectiveRow => ({
  id: Date.now() + Math.random(),
  code: '',
  name: '',
  role_lookup_value_id: 'goal',
  order: perspectivesList.value.length + 1,
  min_weight_percent: '',
  max_weight_percent: '',
  default_weight_percent: '',
  colour: DEFAULT_PERSPECTIVE_COLOUR,
  description: '',
  state: true
});

const perspectivesList = ref<PerspectiveRow[]>([]);

// ─── Child 2: Scorecard Levels [LINE] ───
interface ScorecardLevelRow {
  id: number;
  code: string;
  name: string;
  subject_lookup_value_id: ScorecardSubject | '';
  parent_code: string;
  order: number;
  period_type_lookup_value_id: PerformancePeriodType | '';
  planning_mode_lookup_value_id: PlanningMode | '';
  requires_agreement: boolean;
  agreement_period_type_lookup_value_id: PerformancePeriodType | '';
  agreement_counterparty_rule_lookup_value_id: AccountabilityHolderRule | '';
  agreement_counterparty_scorecard_level_code: string;
  agreement_counterparty_mandate_lookup_value_id: PerformanceMandateType | '';
  perspectives_locked: boolean;
  requires_self_assessment: boolean;
  min_objectives: number | string;
  max_objectives: number | string;
  min_measures: number | string;
  max_measures: number | string;
  min_aligned_objectives: number | string;
  state: boolean;
}

const newScorecardLevelFactory = (): ScorecardLevelRow => ({
  id: Date.now() + Math.random(),
  code: '',
  name: '',
  subject_lookup_value_id: 'organization_unit',
  parent_code: '',
  order: scorecardLevelsList.value.length + 1,
  period_type_lookup_value_id: 'annual',
  planning_mode_lookup_value_id: 'negotiated',
  requires_agreement: false,
  agreement_period_type_lookup_value_id: '',
  agreement_counterparty_rule_lookup_value_id: '',
  agreement_counterparty_scorecard_level_code: '',
  agreement_counterparty_mandate_lookup_value_id: '',
  perspectives_locked: false,
  requires_self_assessment: false,
  min_objectives: '',
  max_objectives: '',
  min_measures: '',
  max_measures: '',
  min_aligned_objectives: '',
  state: true
});

const scorecardLevelsList = ref<ScorecardLevelRow[]>([]);

// ─── Child 3: Objective Levels [LINE] ───
interface ObjectiveLevelRow {
  id: number;
  code: string;
  name: string;
  depth: number;
  carries_measures: boolean;
  measures_on_parent: boolean;
  is_cascaded: boolean;
  requires_assignment: boolean;
  state: boolean;
}

const newObjectiveLevelFactory = (): ObjectiveLevelRow => ({
  id: Date.now() + Math.random(),
  code: '',
  name: '',
  depth: objectiveLevelsList.value.length + 1,
  carries_measures: true,
  measures_on_parent: false,
  is_cascaded: false,
  requires_assignment: false,
  state: true
});

const objectiveLevelsList = ref<ObjectiveLevelRow[]>([]);

// ─── Derived Options & Totals ───
const directiveOptions = computed(() =>
  directivesStore.map((d) => ({
    value: String(d.id),
    label: `${d.name} (${d.code})`
  }))
);

const parentLevelOptionsFor = (currentCode: string) =>
  scorecardLevelsList.value
    .filter((l) => l.code && l.code !== currentCode)
    .map((l) => ({ value: l.code, label: `${l.name || l.code} (${l.code})` }));

const defaultWeightSum = computed(() =>
  perspectivesList.value
    .filter((p) => p.state && p.name.trim())
    .reduce((sum, p) => sum + (Number(p.default_weight_percent) || 0), 0)
);

const targetWeightTotal = computed(() => Number(form.value.weight_total) || 100);

const weightMismatch = computed(
  () =>
    form.value.uses_perspectives &&
    form.value.uses_weights &&
    perspectivesList.value.some((p) => p.name.trim()) &&
    Math.abs(defaultWeightSum.value - targetWeightTotal.value) > 0.01
);

// ─── DynamicSubTable Column Definitions ───
const perspectiveColumns: DynamicTableColumn[] = [
  { key: 'name', label: 'Perspective Name', type: 'text', minWidth: '180px' },
  {
    key: 'role_lookup_value_id',
    label: 'Role',
    type: 'select',
    minWidth: '140px',
    options: perspectiveRoleOptions,
    placeholder: 'Select Role'
  },
  { key: 'order', label: 'Order', type: 'number', min: 1, step: 1, minWidth: '90px' },
  {
    key: 'default_weight_percent',
    label: 'Default Weight',
    type: 'number',
    min: 0,
    max: 100,
    step: 1,
    unit: '%',
    minWidth: '130px'
  },
  { key: 'state', label: 'Active', type: 'checkbox', minWidth: '100px' }
];

const needsCounterpartyLevel = (row: Record<string, any>): boolean =>
  Boolean(row.requires_agreement) &&
  row.agreement_counterparty_rule_lookup_value_id === 'ancestor_level_head';

const scorecardLevelColumns = computed<DynamicTableColumn[]>(() => [
  { key: 'name', label: 'Level Name', type: 'text', minWidth: '160px' },
  { key: 'order', label: 'Cascade Order', type: 'number', min: 1, minWidth: '130px' },
  {
    key: 'subject_lookup_value_id',
    label: 'Subject',
    type: 'select',
    minWidth: '160px',
    options: scorecardSubjectOptions,
    placeholder: 'Select Subject'
  },
  {
    key: 'period_type_lookup_value_id',
    label: 'Period Type',
    type: 'select',
    minWidth: '140px',
    options: periodTypeOptions,
    placeholder: 'Select Period'
  },
  {
    key: 'planning_mode_lookup_value_id',
    label: 'Planning Mode',
    type: 'select',
    minWidth: '160px',
    options: planningModeOptions,
    placeholder: 'Select Mode'
  },
  { key: 'requires_agreement', label: 'Agreement', type: 'checkbox', minWidth: '110px' },
  ...(scorecardLevelsList.value.some(needsCounterpartyLevel)
    ? [
        {
          key: 'agreement_counterparty_scorecard_level_code',
          label: 'Counterparty Level',
          type: 'select' as const,
          minWidth: '190px',
          rowOptions: (row: Record<string, any>) => parentLevelOptionsFor(row.code),
          placeholder: 'Select Level',
          disabled: (row: Record<string, any>) => !needsCounterpartyLevel(row)
        }
      ]
    : []),
]);

const objectiveLevelColumns: DynamicTableColumn[] = [
  { key: 'depth', label: 'Depth', type: 'number', min: 1, step: 1, minWidth: '90px' },
  { key: 'name', label: 'Tier Name', type: 'text', minWidth: '180px' },
  { key: 'carries_measures', label: 'Carries Measures', type: 'checkbox', minWidth: '130px' },
  { key: 'is_cascaded', label: 'Cascaded', type: 'checkbox', minWidth: '110px' },
  { key: 'requires_assignment', label: 'Assignment', type: 'checkbox', minWidth: '120px' }
];

// ─── Tabs & Breadcrumbs ───
const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Performance Frameworks', to: '/pms/frameworks' },
  { label: isEditMode.value ? 'Edit Framework' : 'Create Framework' }
]);

const tabs = computed<BaseTabItem<TabId>[]>(() => [
  { id: 'details', label: 'General Settings', icon: Sliders },
  {
    id: 'perspectives',
    label: 'Perspectives',
    icon: Layers,
    count: form.value.uses_perspectives ? perspectivesList.value.length : 0
  },
  {
    id: 'scorecard_levels',
    label: 'Scorecard Levels',
    icon: Network,
    count: scorecardLevelsList.value.length
  },
  {
    id: 'objective_levels',
    label: 'Objective Levels',
    icon: GitBranch,
    count: objectiveLevelsList.value.length
  }
]);

// ─── Undo / Edit Tracking ───
const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({
    form: JSON.parse(JSON.stringify(form.value)),
    perspectivesList: JSON.parse(JSON.stringify(perspectivesList.value)),
    scorecardLevelsList: JSON.parse(JSON.stringify(scorecardLevelsList.value)),
    objectiveLevelsList: JSON.parse(JSON.stringify(objectiveLevelsList.value))
  }),
  restoreState: (snap) => {
    form.value = snap.form;
    perspectivesList.value = snap.perspectivesList;
    scorecardLevelsList.value = snap.scorecardLevelsList;
    objectiveLevelsList.value = snap.objectiveLevelsList;
  },
  onAfterUndo: () => {
    fieldErrors.value = {};
  }
});

watch(
  [form, perspectivesList, scorecardLevelsList, objectiveLevelsList],
  () => {
    if (!isHydrating.value) {
      isSaved.value = false;
    }
  },
  { deep: true }
);

const clearForm = () => {
  clearProblems();
  form.value = createEmptyForm();
  perspectivesList.value = [];
  scorecardLevelsList.value = [];
  objectiveLevelsList.value = [];
  fieldErrors.value = {};
  isSaved.value = false;
  isDraft.value = false;
};

// ─── Hydration on Edit ───
onMounted(async () => {
  if (!editingId.value) return;
  const existing = getFrameworkById(editingId.value);
  if (!existing) return;

  isHydrating.value = true;
  form.value = {
    entity_id: existing.entity_id ?? '',
    name: existing.name,
    framework_type_lookup_value_id: existing.framework_type_lookup_value_id,
    performance_directive_id: existing.performance_directive_id
      ? String(existing.performance_directive_id)
      : '',
    effective_from: existing.effective_from,
    effective_to: existing.effective_to ?? '',
    status_lookup_value_id: existing.status_lookup_value_id,
    criterion_rating_scale_id: existing.criterion_rating_scale_id,
    evaluation_period_type_lookup_value_id: existing.evaluation_period_type_lookup_value_id,
    annual_result_method_lookup_value_id: existing.annual_result_method_lookup_value_id,
    tracking_depth_lookup_value_id: existing.tracking_depth_lookup_value_id,
    weight_mode_lookup_value_id: existing.weight_mode_lookup_value_id,
    weight_total: existing.weight_total,
    score_max: existing.score_max,
    default_scoring_method_lookup_value_id: existing.default_scoring_method_lookup_value_id ?? '',
    slice_match_lookup_value_id: existing.slice_match_lookup_value_id,
    achievement_floor_percent: existing.achievement_floor_percent ?? '',
    achievement_cap_percent: existing.achievement_cap_percent ?? '',
    bonus_cap_percent: existing.bonus_cap_percent ?? '',
    strategic_horizon_years: existing.strategic_horizon_years ?? '',
    agreement_due_days: existing.agreement_due_days ?? '',
    evaluation_due_days: existing.evaluation_due_days ?? '',
    min_service_months: existing.min_service_months ?? '',
    short_service_rule_lookup_value_id: existing.short_service_rule_lookup_value_id ?? '',
    service_deducting_leave_codes: [...existing.service_deducting_leave_codes],
    distribution_policy_lookup_value_id: existing.distribution_policy_lookup_value_id,
    distribution_scope_lookup_value_id: existing.distribution_scope_lookup_value_id ?? '',
    max_themes: existing.max_themes ?? '',
    max_objectives: existing.max_objectives ?? '',
    min_objectives: existing.min_objectives ?? '',
    max_measures: existing.max_measures ?? '',
    min_measures: existing.min_measures ?? '',
    forbid_self_approval: existing.forbid_self_approval,
    uses_capacity_check: existing.uses_capacity_check,
    report_accept_note_required: existing.report_accept_note_required,
    uses_perspectives: existing.uses_perspectives,
    uses_weights: existing.uses_weights,
    uses_team_review: existing.uses_team_review,
    team_type_lookup_value_id: existing.team_type_lookup_value_id ?? '',
    team_min_members: existing.team_min_members ?? '',
    team_max_members: existing.team_max_members ?? '',
    uses_stakeholder_evaluation: existing.uses_stakeholder_evaluation,
    uses_incentive: existing.uses_incentive,
    uses_measure_dimensions: existing.uses_measure_dimensions,
    uses_measure_standards: existing.uses_measure_standards,
    description: existing.description ?? '',
    change_reason: existing.change_reason ?? ''
  };

  const existingPersp = getFrameworkPerspectives(existing.id);
  perspectivesList.value =
    existingPersp.length > 0
      ? existingPersp.map((p) => ({
          id: p.id,
          code: p.code,
          name: p.name,
          role_lookup_value_id: p.role_lookup_value_id,
          order: p.order,
          min_weight_percent: p.min_weight_percent ?? '',
          max_weight_percent: p.max_weight_percent ?? '',
          default_weight_percent: p.default_weight_percent ?? '',
          colour: p.colour ?? DEFAULT_PERSPECTIVE_COLOUR,
          description: p.description ?? '',
          state: p.state === 1
        }))
      : [newPerspectiveFactory()];

  const existingLevels = getFrameworkScorecardLevels(existing.id);
  const idToCode = new Map(existingLevels.map((l) => [l.id, l.code]));
  scorecardLevelsList.value =
    existingLevels.length > 0
      ? existingLevels.map((l) => ({
          id: l.id,
          code: l.code,
          name: l.name,
          subject_lookup_value_id: l.subject_lookup_value_id,
          parent_code: l.parent_id ? idToCode.get(l.parent_id) || '' : '',
          order: l.order,
          period_type_lookup_value_id: l.period_type_lookup_value_id,
          planning_mode_lookup_value_id: l.planning_mode_lookup_value_id,
          requires_agreement: l.requires_agreement,
          agreement_period_type_lookup_value_id: l.agreement_period_type_lookup_value_id ?? '',
          agreement_counterparty_rule_lookup_value_id:
            l.agreement_counterparty_rule_lookup_value_id ?? '',
          agreement_counterparty_scorecard_level_code: l.agreement_counterparty_scorecard_level_id
            ? idToCode.get(l.agreement_counterparty_scorecard_level_id) || ''
            : '',
          agreement_counterparty_mandate_lookup_value_id:
            l.agreement_counterparty_mandate_lookup_value_id ?? '',
          perspectives_locked: l.perspectives_locked,
          requires_self_assessment: l.requires_self_assessment,
          min_objectives: l.min_objectives ?? '',
          max_objectives: l.max_objectives ?? '',
          min_measures: l.min_measures ?? '',
          max_measures: l.max_measures ?? '',
          min_aligned_objectives: l.min_aligned_objectives ?? '',
          state: l.state === 1
        }))
      : [newScorecardLevelFactory()];

  const existingObj = getFrameworkObjectiveLevels(existing.id);
  objectiveLevelsList.value =
    existingObj.length > 0
      ? existingObj.map((o) => ({
          id: o.id,
          code: o.code,
          name: o.name,
          depth: o.depth,
          carries_measures: o.carries_measures,
          measures_on_parent: o.measures_on_parent,
          is_cascaded: o.is_cascaded,
          requires_assignment: o.requires_assignment,
          state: o.state === 1
        }))
      : [newObjectiveLevelFactory()];

  isSaved.value = true;
  isDraft.value = existing.publication_state_lookup_value_id === 'draft';
  await nextTick();
  captureBaseline();
  isHydrating.value = false;
});

// ─── Validation & Persistence ───
const isBlank = (value: unknown) => String(value ?? '').trim() === '';

const toNumOrNull = (v: number | string | null | undefined): number | null => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
};

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(asDraft: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.value.name.trim()) errors.name = 'Name is required.';
  if (!form.value.framework_type_lookup_value_id) {
    errors.framework_type_lookup_value_id = 'Framework type is required.';
  }
  if (!form.value.effective_from) {
    errors.effective_from = 'Effective from date is required.';
  }
  if (!asDraft) {
    if (!form.value.criterion_rating_scale_id) {
      errors.criterion_rating_scale_id = 'Criterion rating scale is required.';
    }
    if (!form.value.evaluation_period_type_lookup_value_id) {
      errors.evaluation_period_type_lookup_value_id = 'Evaluation rhythm is required.';
    }
    if (!form.value.annual_result_method_lookup_value_id) {
      errors.annual_result_method_lookup_value_id = 'Annual result method is required.';
    }
    if (!form.value.tracking_depth_lookup_value_id) {
      errors.tracking_depth_lookup_value_id = 'Tracking depth is required.';
    }
    if (!form.value.weight_mode_lookup_value_id) {
      errors.weight_mode_lookup_value_id = 'Weight mode is required.';
    }
    if (isBlank(form.value.weight_total)) errors.weight_total = 'Weight total is required.';
    if (isBlank(form.value.score_max)) errors.score_max = 'Score max is required.';
    if (!form.value.slice_match_lookup_value_id) {
      errors.slice_match_lookup_value_id = 'Slice match rule is required.';
    }
    if (form.value.uses_team_review && !form.value.team_type_lookup_value_id) {
      errors.team_type_lookup_value_id = 'Team type is required when team review is enabled.';
    }
    if (!form.value.distribution_policy_lookup_value_id) {
      errors.distribution_policy_lookup_value_id = 'Distribution policy is required.';
    }
    if (
      form.value.distribution_policy_lookup_value_id !== 'none' &&
      !form.value.distribution_scope_lookup_value_id
    ) {
      errors.distribution_scope_lookup_value_id =
        'Distribution scope is required when distribution policy is active.';
    }
  }

  return errors;
}

/** True once a row differs from a freshly added one, so untouched rows are never reported. */
function isRowStarted<T extends object>(row: T, fresh: T): boolean {
  return (Object.keys(fresh) as Array<keyof T>).some(
    (key) =>
      !['id', 'order', 'depth'].includes(String(key)) &&
      String(row[key] ?? '') !== String(fresh[key] ?? '')
  );
}

const scorecardLevelsTable = ref<{ openRow: (index: number) => void } | null>(null);

/** Opens a level's details popup on a field that has no column. */
function openLevel(index: number, ...fields: string[]) {
  activeTab.value = 'scorecard_levels';
  nextTick(() => {
    scorecardLevelsTable.value?.openRow(index);
    focusProblemTarget(...fields.map((field) => `[data-problem="level-${field}"]`));
  });
}

/** One problem per bad row: names every empty field, else the first rule the row breaks. */
function rowProblem(
  section: Exclude<TabId, 'details'>,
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
function collectProblems(asDraft: boolean): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(asDraft), () => {
    activeTab.value = 'details';
  });

  if (!asDraft && form.value.uses_perspectives) {
    const fresh = newPerspectiveFactory();
    perspectivesList.value.forEach((p, idx) => {
      if (!isRowStarted(p, fresh)) return;
      problems.push(
        ...rowProblem('perspectives', p.id, idx, [
          [isBlank(p.name), 'name', 'Perspective Name'],
          [isBlank(p.role_lookup_value_id), 'role_lookup_value_id', 'Role'],
          [isBlank(p.order), 'order', 'Order']
        ])
      );
    });
  }

  const freshLevel = newScorecardLevelFactory();
  scorecardLevelsList.value.forEach((lvl, idx) => {
    if (!asDraft && isRowStarted(lvl, freshLevel)) {
      const inTable = rowProblem('scorecard_levels', lvl.id, idx, [
        [isBlank(lvl.name), 'name', 'Level Name'],
        [isBlank(lvl.subject_lookup_value_id), 'subject_lookup_value_id', 'Subject'],
        [isBlank(lvl.period_type_lookup_value_id), 'period_type_lookup_value_id', 'Period Type'],
        [isBlank(lvl.planning_mode_lookup_value_id), 'planning_mode_lookup_value_id', 'Planning Mode']
      ]);
      if (inTable.length > 0) {
        problems.push(...inTable);
        return;
      }
    }
    // `add` leads into the level's details popup, for fields that have no column.
    if (!lvl.name.trim()) return;
    const add = (text: string, ...fields: string[]) =>
      problems.push({
        id: `scorecard_levels-${lvl.id}`,
        text: `Line ${idx + 1}: ${text}.`,
        go: () => openLevel(idx, ...fields)
      });
    const addToCell = (text: string, key: string) =>
      problems.push({
        id: `scorecard_levels-${lvl.id}`,
        text: `Line ${idx + 1}: ${text}.`,
        go: () => {
          activeTab.value = 'scorecard_levels';
          focusProblemTarget(...rowTargets('scorecard_levels', idx, key));
        }
      });
    // DB CHECK: at most one of counterparty rule / mandate is set, and
    // the counterparty level is required when the rule is ancestor_level_head.
    if (
      lvl.agreement_counterparty_rule_lookup_value_id &&
      lvl.agreement_counterparty_mandate_lookup_value_id
    ) {
      add('set Counterparty Rule or Counterparty Mandate, not both', 'mandate', 'requires_agreement');
    } else if (
      lvl.agreement_counterparty_rule_lookup_value_id === 'ancestor_level_head' &&
      !lvl.agreement_counterparty_scorecard_level_code
    ) {
      if (needsCounterpartyLevel(lvl)) {
        addToCell('fill in Counterparty Level', 'agreement_counterparty_scorecard_level_code');
      } else {
        add('clear Counterparty Rule or turn on Requires Agreement', 'requires_agreement');
      }
    } else if (!asDraft && isBlank(lvl.order)) {
      addToCell('fill in Cascade Order', 'order');
    }
  });

  const freshObjective = newObjectiveLevelFactory();
  const usedDepths = new Set<number>();
  objectiveLevelsList.value.forEach((o, idx) => {
    const isNamed = Boolean(o.name.trim());
    const isDuplicate = isNamed && usedDepths.has(Number(o.depth));
    if (isNamed) usedDepths.add(Number(o.depth));
    const checkEmpty = !asDraft && isRowStarted(o, freshObjective);
    problems.push(
      ...rowProblem(
        'objective_levels',
        o.id,
        idx,
        [
          [checkEmpty && isBlank(o.depth), 'depth', 'Depth'],
          [checkEmpty && !isNamed, 'name', 'Tier Name']
        ],
        [['depth', isDuplicate ? 'Depth must differ from the other levels' : undefined]]
      )
    );
  });
  return problems;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist((asDraft) => collectProblems(asDraft));

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  form,
  () => {
    const left: Record<string, string> = collectErrors(problemsAsDraft.value);
    fieldErrors.value = Object.fromEntries(
      Object.entries(fieldErrors.value).filter(([key]) => left[key])
    );
  },
  { deep: true }
);

const validateForm = (asDraft: boolean): boolean => {
  fieldErrors.value = collectErrors(asDraft);
  if (checkProblems(asDraft)) return true;
  activeTab.value =
    Object.keys(fieldErrors.value).length > 0
      ? 'details'
      : (problemItems.value[0].id.split('-')[0] as TabId);
  return false;
};

const handleSave = (asDraft = false) => {
  if (!validateForm(asDraft)) return;

  const nowDate = new Date().toISOString().split('T')[0];
  let targetId = editingId.value;

  if (isEditMode.value && targetId) {
    const existing = getFrameworkById(targetId);
    if (!existing) return;
    Object.assign(existing, {
      entity_id: form.value.entity_id || null,
      name: form.value.name.trim(),
      description: form.value.description.trim() || null,
      framework_type_lookup_value_id: form.value.framework_type_lookup_value_id as FrameworkType,
      performance_directive_id: form.value.performance_directive_id
        ? Number(form.value.performance_directive_id)
        : null,
      effective_from: form.value.effective_from,
      effective_to: form.value.effective_to || null,
      change_reason: form.value.change_reason.trim() || null,
      publication_state_lookup_value_id: asDraft ? 'draft' : existing.publication_state_lookup_value_id,
      forbid_self_approval: form.value.forbid_self_approval,
      uses_capacity_check: form.value.uses_capacity_check,
      achievement_cap_percent: toNumOrNull(form.value.achievement_cap_percent),
      achievement_floor_percent: toNumOrNull(form.value.achievement_floor_percent),
      score_max: Number(form.value.score_max) || 100,
      criterion_rating_scale_id: form.value.criterion_rating_scale_id || 'FIVE_POINT',
      evaluation_period_type_lookup_value_id:
        (form.value.evaluation_period_type_lookup_value_id as PerformancePeriodType) || 'annual',
      strategic_horizon_years: toNumOrNull(form.value.strategic_horizon_years),
      annual_result_method_lookup_value_id:
        (form.value.annual_result_method_lookup_value_id as AnnualResultMethod) ||
        'average_of_periods',
      agreement_due_days: toNumOrNull(form.value.agreement_due_days),
      evaluation_due_days: toNumOrNull(form.value.evaluation_due_days),
      min_service_months: toNumOrNull(form.value.min_service_months),
      short_service_rule_lookup_value_id:
        (form.value.short_service_rule_lookup_value_id as ShortServiceRule) || null,
      service_deducting_leave_codes: [...form.value.service_deducting_leave_codes],
      tracking_depth_lookup_value_id:
        (form.value.tracking_depth_lookup_value_id as TrackingDepth) || 'month',
      uses_perspectives: form.value.uses_perspectives,
      uses_weights: form.value.uses_weights,
      uses_team_review: form.value.uses_team_review,
      team_type_lookup_value_id: form.value.uses_team_review
        ? ((form.value.team_type_lookup_value_id as PerformanceTeamType) || null)
        : null,
      team_min_members: form.value.uses_team_review
        ? toNumOrNull(form.value.team_min_members)
        : null,
      team_max_members: form.value.uses_team_review
        ? toNumOrNull(form.value.team_max_members)
        : null,
      uses_stakeholder_evaluation: form.value.uses_stakeholder_evaluation,
      distribution_policy_lookup_value_id: form.value.distribution_policy_lookup_value_id,
      distribution_scope_lookup_value_id:
        form.value.distribution_policy_lookup_value_id !== 'none'
          ? ((form.value.distribution_scope_lookup_value_id as DistributionScope) || null)
          : null,
      uses_incentive: form.value.uses_incentive,
      uses_measure_dimensions: form.value.uses_measure_dimensions,
      uses_measure_standards: form.value.uses_measure_standards,
      slice_match_lookup_value_id:
        (form.value.slice_match_lookup_value_id as EvaluationSliceMatch) || 'first_match',
      weight_mode_lookup_value_id:
        (form.value.weight_mode_lookup_value_id as WeightMode) || 'share_of_parent',
      weight_total: Number(form.value.weight_total) || 100,
      default_scoring_method_lookup_value_id:
        (form.value.default_scoring_method_lookup_value_id as MeasureScoringMethod) || null,
      bonus_cap_percent: toNumOrNull(form.value.bonus_cap_percent),
      report_accept_note_required: form.value.report_accept_note_required,
      max_themes: toNumOrNull(form.value.max_themes),
      max_objectives: toNumOrNull(form.value.max_objectives),
      max_measures: toNumOrNull(form.value.max_measures),
      min_objectives: toNumOrNull(form.value.min_objectives),
      min_measures: toNumOrNull(form.value.min_measures),
      status_lookup_value_id: form.value.status_lookup_value_id,
      updated_at: nowDate
    });
  } else {
    targetId = getNextId(frameworksStore);
    frameworksStore.unshift({
      id: targetId,
      uuid: `fw-${Date.now()}`,
      code: generateCode('FW', form.value.name),
      name: form.value.name.trim(),
      description: form.value.description.trim() || null,
      framework_type_lookup_value_id: form.value.framework_type_lookup_value_id as FrameworkType,
      performance_directive_id: form.value.performance_directive_id
        ? Number(form.value.performance_directive_id)
        : null,
      entity_id: form.value.entity_id || null,
      cloned_from_id: null,
      version: 1,
      effective_from: form.value.effective_from,
      effective_to: form.value.effective_to || null,
      locked_at: null,
      change_reason: form.value.change_reason.trim() || null,
      publication_state_lookup_value_id: 'draft',
      published_at: null,
      published_by_employee_id: null,
      publication_workflow_id: null,
      forbid_self_approval: form.value.forbid_self_approval,
      uses_capacity_check: form.value.uses_capacity_check,
      achievement_cap_percent: toNumOrNull(form.value.achievement_cap_percent),
      achievement_floor_percent: toNumOrNull(form.value.achievement_floor_percent),
      score_max: Number(form.value.score_max) || 100,
      criterion_rating_scale_id: form.value.criterion_rating_scale_id || 'FIVE_POINT',
      evaluation_period_type_lookup_value_id:
        (form.value.evaluation_period_type_lookup_value_id as PerformancePeriodType) || 'annual',
      strategic_horizon_years: toNumOrNull(form.value.strategic_horizon_years),
      annual_result_method_lookup_value_id:
        (form.value.annual_result_method_lookup_value_id as AnnualResultMethod) ||
        'average_of_periods',
      agreement_due_days: toNumOrNull(form.value.agreement_due_days),
      evaluation_due_days: toNumOrNull(form.value.evaluation_due_days),
      min_service_months: toNumOrNull(form.value.min_service_months),
      short_service_rule_lookup_value_id:
        (form.value.short_service_rule_lookup_value_id as ShortServiceRule) || null,
      service_deducting_leave_codes: [...form.value.service_deducting_leave_codes],
      tracking_depth_lookup_value_id:
        (form.value.tracking_depth_lookup_value_id as TrackingDepth) || 'month',
      uses_perspectives: form.value.uses_perspectives,
      uses_weights: form.value.uses_weights,
      uses_team_review: form.value.uses_team_review,
      team_type_lookup_value_id: form.value.uses_team_review
        ? ((form.value.team_type_lookup_value_id as PerformanceTeamType) || null)
        : null,
      team_min_members: form.value.uses_team_review
        ? toNumOrNull(form.value.team_min_members)
        : null,
      team_max_members: form.value.uses_team_review
        ? toNumOrNull(form.value.team_max_members)
        : null,
      uses_stakeholder_evaluation: form.value.uses_stakeholder_evaluation,
      distribution_policy_lookup_value_id: form.value.distribution_policy_lookup_value_id,
      distribution_scope_lookup_value_id:
        form.value.distribution_policy_lookup_value_id !== 'none'
          ? ((form.value.distribution_scope_lookup_value_id as DistributionScope) || null)
          : null,
      uses_incentive: form.value.uses_incentive,
      uses_measure_dimensions: form.value.uses_measure_dimensions,
      uses_measure_standards: form.value.uses_measure_standards,
      slice_match_lookup_value_id:
        (form.value.slice_match_lookup_value_id as EvaluationSliceMatch) || 'first_match',
      weight_mode_lookup_value_id:
        (form.value.weight_mode_lookup_value_id as WeightMode) || 'share_of_parent',
      weight_total: Number(form.value.weight_total) || 100,
      default_scoring_method_lookup_value_id:
        (form.value.default_scoring_method_lookup_value_id as MeasureScoringMethod) || null,
      bonus_cap_percent: toNumOrNull(form.value.bonus_cap_percent),
      report_accept_note_required: form.value.report_accept_note_required,
      max_themes: toNumOrNull(form.value.max_themes),
      max_objectives: toNumOrNull(form.value.max_objectives),
      max_measures: toNumOrNull(form.value.max_measures),
      min_objectives: toNumOrNull(form.value.min_objectives),
      min_measures: toNumOrNull(form.value.min_measures),
      is_system: false,
      status_lookup_value_id: form.value.status_lookup_value_id,
      user_id: 14,
      state: 1,
      created_at: nowDate,
      updated_at: nowDate
    });
  }

  // Sync Perspectives [LINE]
  for (let i = perspectivesStore.length - 1; i >= 0; i--) {
    if (perspectivesStore[i].performance_framework_id === targetId) {
      perspectivesStore.splice(i, 1);
    }
  }
  if (form.value.uses_perspectives) {
    perspectivesList.value
      .filter((p) => p.name.trim())
      .forEach((p, idx) => {
        perspectivesStore.push({
          id: getNextId(perspectivesStore),
          uuid: `persp-${Date.now()}-${idx}`,
          performance_framework_id: targetId!,
          code: p.code.trim() || generateCode('PERSP', p.name),
          name: p.name.trim(),
          description: p.description.trim() || null,
          role_lookup_value_id: (p.role_lookup_value_id as PerspectiveRole) || 'enabler',
          order: Number(p.order) || idx + 1,
          min_weight_percent: toNumOrNull(p.min_weight_percent),
          max_weight_percent: toNumOrNull(p.max_weight_percent),
          default_weight_percent: toNumOrNull(p.default_weight_percent),
          colour: p.colour || DEFAULT_PERSPECTIVE_COLOUR,
          state: p.state ? 1 : 0
        });
      });
  }

  // Sync ScorecardLevels [LINE]
  for (let i = scorecardLevelsStore.length - 1; i >= 0; i--) {
    if (scorecardLevelsStore[i].performance_framework_id === targetId) {
      scorecardLevelsStore.splice(i, 1);
    }
  }
  const validLevels = scorecardLevelsList.value.filter((l) => l.name.trim());
  const codeToId = new Map<string, number>();
  const baseLevelId = getNextId(scorecardLevelsStore);
  validLevels.forEach((l, idx) => {
    const code = l.code.trim() || generateCode('LVL', l.name);
    l.code = code;
    codeToId.set(code, baseLevelId + idx);
  });
  validLevels.forEach((l, idx) => {
    scorecardLevelsStore.push({
      id: baseLevelId + idx,
      uuid: `sl-${Date.now()}-${idx}`,
      performance_framework_id: targetId!,
      code: l.code,
      name: l.name.trim(),
      subject_lookup_value_id: (l.subject_lookup_value_id as ScorecardSubject) || 'organization_unit',
      parent_id: l.parent_code ? codeToId.get(l.parent_code) ?? null : null,
      order: Number(l.order) || idx + 1,
      period_type_lookup_value_id: (l.period_type_lookup_value_id as PerformancePeriodType) || 'annual',
      requires_agreement: l.requires_agreement,
      agreement_period_type_lookup_value_id: l.requires_agreement
        ? ((l.agreement_period_type_lookup_value_id as PerformancePeriodType) || null)
        : null,
      agreement_counterparty_rule_lookup_value_id: l.requires_agreement
        ? ((l.agreement_counterparty_rule_lookup_value_id as AccountabilityHolderRule) || null)
        : null,
      agreement_counterparty_scorecard_level_id:
        l.requires_agreement && l.agreement_counterparty_scorecard_level_code
          ? codeToId.get(l.agreement_counterparty_scorecard_level_code) ?? null
          : null,
      agreement_counterparty_mandate_lookup_value_id: l.requires_agreement
        ? ((l.agreement_counterparty_mandate_lookup_value_id as PerformanceMandateType) || null)
        : null,
      perspectives_locked: l.perspectives_locked,
      planning_mode_lookup_value_id: (l.planning_mode_lookup_value_id as PlanningMode) || 'negotiated',
      requires_self_assessment: l.requires_self_assessment,
      max_objectives: toNumOrNull(l.max_objectives),
      max_measures: toNumOrNull(l.max_measures),
      min_objectives: toNumOrNull(l.min_objectives),
      min_measures: toNumOrNull(l.min_measures),
      min_aligned_objectives: toNumOrNull(l.min_aligned_objectives),
      state: l.state ? 1 : 0
    });
  });

  // Sync ObjectiveLevels [LINE]
  for (let i = objectiveLevelsStore.length - 1; i >= 0; i--) {
    if (objectiveLevelsStore[i].performance_framework_id === targetId) {
      objectiveLevelsStore.splice(i, 1);
    }
  }
  objectiveLevelsList.value
    .filter((o) => o.name.trim())
    .forEach((o, idx) => {
      objectiveLevelsStore.push({
        id: getNextId(objectiveLevelsStore),
        uuid: `ol-${Date.now()}-${idx}`,
        performance_framework_id: targetId!,
        code: o.code.trim() || generateCode('OBJ', o.name),
        name: o.name.trim(),
        depth: Number(o.depth) || idx + 1,
        carries_measures: o.carries_measures,
        measures_on_parent: o.measures_on_parent,
        is_cascaded: o.is_cascaded,
        requires_assignment: o.requires_assignment,
        state: o.state ? 1 : 0
      });
    });

  isSaved.value = true;
  isDraft.value = asDraft;
  toast.success(
    asDraft ? 'Draft Saved' : isEditMode.value ? 'Framework Updated' : 'Framework Created',
    `${form.value.name.trim()} saved successfully.`
  );
  router.push('/pms/frameworks');
};
</script>

<template>
  <div class="create-page">
    <div class="top-bar">
      <AppBreadcrumb :items="breadcrumbItems">
        <template #badge>
          <SaveStateBadge :is-saved="isSaved" :is-draft="isDraft" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <BaseDropdownMenu :items="moreMenuItems" align="right">
          <template #trigger="{ toggle }">
            <BaseButton
              variant="secondary-gray"
              size="sm"
              :iconOnly="true"
              aria-label="More options"
              @click.stop="toggle"
            >
              <MoreVertical :size="16" />
            </BaseButton>
          </template>
        </BaseDropdownMenu>

        <FormClearUndoButton
          :can-undo="canUndo"
          @clear="clearForm"
          @undo="undoChanges"
        />

        <BaseButton variant="primary" size="sm" @click="handleSave(false)">
          Save
        </BaseButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : 'Save'"
      @select="goToProblem"
      @action="handleSave(problemsAsDraft)"
      @close="clearProblems"
    />

    <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" />

    <!-- TAB 1: General Settings (PerformanceFramework Master) -->
    <div v-show="activeTab === 'details'" class="tab-stack">
      <!-- 1. Basic Information -->
      <div class="form-card">
        <h2 class="section-card-title">Basic Information</h2>
        <div class="form-grid-2">
          <FormEntitySelect
            v-model="form.entity_id"
            label="Entity"
            :options="pmsEntityOptions"
            clearable
          />
          <FormInput
            v-model="form.name"
            label="Name"
            required
            :error="fieldErrors.name"
            data-problem="name"
          />
          <FormSelect
            v-model="form.framework_type_lookup_value_id"
            label="Type"
            placeholder="Select Type"
            required
            :options="frameworkTypeOptions"
            :error="fieldErrors.framework_type_lookup_value_id"
            data-problem="framework_type_lookup_value_id"
          />
          <FormSelect
            v-model="form.performance_directive_id"
            label="Directive"
            placeholder="Select Directive"
            :options="directiveOptions"
            clearable
            searchable
          />
          <FormInput
            v-model="form.effective_from"
            type="date"
            label="Effective From"
            required
            :error="fieldErrors.effective_from"
            data-problem="effective_from"
          />
          <FormInput
            v-model="form.effective_to"
            type="date"
            label="Effective To"
          />
          <FormSelect
            v-model="form.status_lookup_value_id"
            label="Sharing Status"
            placeholder="Select Status"
            :options="lookupValueStatusOptions"
          />
        </div>
      </div>

      <!-- 2. Evaluation Settings -->
      <div class="form-card">
        <h2 class="section-card-title">Evaluation Settings</h2>
        <div class="form-grid-2">
          <FormSelect
            v-model="form.criterion_rating_scale_id"
            label="Rating Scale"
            placeholder="Select Scale"
            required
            :options="ratingScaleOptions"
            :error="fieldErrors.criterion_rating_scale_id"
            data-problem="criterion_rating_scale_id"
          />
          <FormSelect
            v-model="form.evaluation_period_type_lookup_value_id"
            label="Evaluation Rhythm"
            placeholder="Select Rhythm"
            required
            :options="periodTypeOptions"
            :error="fieldErrors.evaluation_period_type_lookup_value_id"
            data-problem="evaluation_period_type_lookup_value_id"
          />
          <FormSelect
            v-model="form.annual_result_method_lookup_value_id"
            label="Annual Result"
            placeholder="Select Method"
            required
            :options="annualResultMethodOptions"
            :error="fieldErrors.annual_result_method_lookup_value_id"
            data-problem="annual_result_method_lookup_value_id"
          />
          <FormSelect
            v-model="form.tracking_depth_lookup_value_id"
            label="Tracking Depth"
            placeholder="Select Depth"
            required
            :options="trackingDepthOptions"
            :error="fieldErrors.tracking_depth_lookup_value_id"
            data-problem="tracking_depth_lookup_value_id"
          />
          <FormInput
            v-model="form.strategic_horizon_years"
            type="number"
            label="Horizon (Years)"
          />
          <FormInput
            v-model="form.agreement_due_days"
            type="number"
            label="Agreement Due (Days)"
          />
          <FormInput
            v-model="form.evaluation_due_days"
            type="number"
            label="Evaluation Due (Days)"
          />
        </div>
      </div>

      <!-- 3. Scoring & Weighting -->
      <div class="form-card">
        <h2 class="section-card-title">Scoring &amp; Weighting</h2>
        <div class="form-grid-2">
          <FormSelect
            v-model="form.weight_mode_lookup_value_id"
            label="Weight Mode"
            placeholder="Select Mode"
            required
            :options="weightModeOptions"
            :error="fieldErrors.weight_mode_lookup_value_id"
            data-problem="weight_mode_lookup_value_id"
          />
          <FormInput
            v-model="form.weight_total"
            type="number"
            label="Weight Total (%)"
            required
            :error="fieldErrors.weight_total"
            data-problem="weight_total"
          />
          <FormInput
            v-model="form.score_max"
            type="number"
            label="Score Max"
            required
            :error="fieldErrors.score_max"
            data-problem="score_max"
          />
          <FormSelect
            v-model="form.default_scoring_method_lookup_value_id"
            label="Scoring Method"
            placeholder="Select Method"
            :options="scoringMethodOptions"
            clearable
          />
          <FormSelect
            v-model="form.slice_match_lookup_value_id"
            label="Slice Match"
            placeholder="Select Rule"
            required
            :options="sliceMatchOptions"
            :error="fieldErrors.slice_match_lookup_value_id"
            data-problem="slice_match_lookup_value_id"
          />
          <FormInput
            v-model="form.achievement_floor_percent"
            type="number"
            label="Achievement Floor (%)"
          />
          <FormInput
            v-model="form.achievement_cap_percent"
            type="number"
            label="Achievement Cap (%)"
          />
          <FormInput
            v-model="form.bonus_cap_percent"
            type="number"
            label="Bonus Cap (%)"
          />
        </div>
      </div>

      <!-- 4. Service Eligibility (Advanced / Optional) -->
      <BaseCollapsible
        title="Service Eligibility"
        chevron-position="inline"
        :default-open="false"
        radius="lg"
      >
        <div class="form-grid-2">
          <FormInput
            v-model="form.min_service_months"
            type="number"
            label="Min Service (Months)"
          />
          <FormSelect
            v-model="form.short_service_rule_lookup_value_id"
            label="Short Service Rule"
            placeholder="Select Rule"
            :options="shortServiceRuleOptions"
            clearable
          />
          <FormSelect
            v-model="form.service_deducting_leave_codes"
            label="Deducting Leaves"
            placeholder="Select Leave"
            :options="hrLeaveCodeOptions"
            multiple
            clearable
          />
        </div>
      </BaseCollapsible>

      <!-- 5. Distribution Settings -->
      <div class="form-card">
        <h2 class="section-card-title">Distribution Settings</h2>
        <div class="form-grid-2">
          <FormSelect
            v-model="form.distribution_policy_lookup_value_id"
            label="Distribution Policy"
            placeholder="Select Policy"
            required
            :options="distributionPolicyOptions"
            :error="fieldErrors.distribution_policy_lookup_value_id"
            data-problem="distribution_policy_lookup_value_id"
          />
          <FormSelect
            v-if="form.distribution_policy_lookup_value_id !== 'none'"
            v-model="form.distribution_scope_lookup_value_id"
            label="Distribution Scope"
            placeholder="Select Scope"
            required
            :options="distributionScopeOptions"
            :error="fieldErrors.distribution_scope_lookup_value_id"
            data-problem="distribution_scope_lookup_value_id"
          />
        </div>
      </div>

      <!-- 6. Framework Limits (Advanced / Optional) -->
      <BaseCollapsible
        title="Framework Limits"
        chevron-position="inline"
        :default-open="false"
        radius="lg"
      >
        <div class="form-grid-2">
          <FormInput v-model="form.max_themes" type="number" label="Max Themes" />
          <FormInput v-model="form.min_objectives" type="number" label="Min Objectives" />
          <FormInput v-model="form.max_objectives" type="number" label="Max Objectives" />
          <FormInput v-model="form.min_measures" type="number" label="Min Measures" />
          <FormInput v-model="form.max_measures" type="number" label="Max Measures" />
        </div>
      </BaseCollapsible>

      <!-- 7. Framework Features -->
      <div class="form-card">
        <h2 class="section-card-title">Framework Features</h2>
        <div class="controls-checkbox-grid">
          <FormCheckbox
            v-model="form.uses_perspectives"
            label="Use Perspectives"
            description="Group objectives under scorecard perspectives; turn off for a flat KPI list."
          />
          <FormCheckbox
            v-model="form.uses_weights"
            label="Use Weights"
            description="Weight siblings toward weight total; turn off for equal weighting."
          />
          <FormCheckbox
            v-model="form.forbid_self_approval"
            label="Forbid Self-Approval"
            description="Prevent users from approving plans or evaluations they prepared."
          />
          <FormCheckbox
            v-model="form.uses_capacity_check"
            label="Capacity Check"
            description="Check executor plans against job description and capacity before submit."
          />
          <FormCheckbox
            v-model="form.uses_stakeholder_evaluation"
            label="Stakeholder Evaluation"
            description="Allow external stakeholders to contribute a share of organisation results."
          />
          <FormCheckbox
            v-model="form.uses_incentive"
            label="Incentive Plans"
            description="Enable incentive plan gates and award calculations in outcomes."
          />
          <FormCheckbox
            v-model="form.uses_measure_dimensions"
            label="Measure Dimensions"
            description="Require every measurement row to specify cost, time, quality, or quantity."
          />
          <FormCheckbox
            v-model="form.uses_measure_standards"
            label="Measure Standards"
            description="Show editable achievement standards per level on measurement rows."
          />
          <FormCheckbox
            v-model="form.report_accept_note_required"
            label="Require Report Note"
            description="Approvers must write a note when accepting a progress report."
          />
        </div>

        <div class="conditional-cards-grid">
          <FormCheckboxCard
            v-model="form.uses_team_review"
            label="Peer Team Review"
            description="Enable peer-team ratings and weekly team review meetings."
          >
            <div class="form-grid-2">
              <FormSelect
                v-model="form.team_type_lookup_value_id"
                label="Team Type"
                placeholder="Select Team"
                required
                :options="teamTypeOptions"
                :error="fieldErrors.team_type_lookup_value_id"
                data-problem="team_type_lookup_value_id"
              />
              <FormInput
                v-model="form.team_min_members"
                type="number"
                label="Min Members"
              />
              <FormInput
                v-model="form.team_max_members"
                type="number"
                label="Max Members"
              />
            </div>
          </FormCheckboxCard>
        </div>
      </div>

      <!-- Optional Narratives (Collapsed by Default) -->
      <BaseCollapsible title="Description" chevron-position="inline" :default-open="false" radius="md">
        <FormRichText v-model="form.description" placeholder="" :max-length="5000" />
      </BaseCollapsible>

      <BaseCollapsible title="Change Reason" chevron-position="inline" :default-open="false" radius="md">
        <FormRichText v-model="form.change_reason" placeholder="" :max-length="5000" />
      </BaseCollapsible>
    </div>

    <!-- TAB 2: Perspectives [LINE] -->
    <div v-show="activeTab === 'perspectives'" class="tab-stack">
      <div class="subtable-card" data-problem="perspectives">
        <div class="subtable-header">
          <div>
            <h2 class="subtable-title">Perspectives</h2>
            <p class="subtable-desc">
              Configure balanced scorecard perspectives, map ordering, and weight boundaries for this framework version.
            </p>
          </div>
          <div class="stat-pill">
            <span class="stat-pill-label">Default Total</span>
            <span class="stat-pill-value tabular-nums">
              {{ defaultWeightSum.toFixed(0) }}% / {{ targetWeightTotal.toFixed(0) }}%
            </span>
          </div>
        </div>

        <BaseAlert
          v-if="!form.uses_perspectives"
          status="info"
          type="subtle"
          title="Perspectives Disabled"
          description="Use Perspectives is currently turned off in Details. Scorecards will render as a flat KPI list."
          class="subtable-alert"
        />

        <BaseAlert
          v-else-if="weightMismatch"
          status="warning"
          type="subtle"
          title="Default Weight Mismatch"
          :description="`Active default weights sum to ${defaultWeightSum.toFixed(2)}% instead of ${targetWeightTotal.toFixed(2)}%. Drafts may be saved incomplete; balance before publishing.`"
          class="subtable-alert"
        />

        <DynamicSubTable
          v-if="form.uses_perspectives"
          v-model="perspectivesList"
          :columns="perspectiveColumns"
          :new-row-factory="newPerspectiveFactory"
        >
          <template #expand-modal="{ row }">
            <div class="expand-grid-2">
              <FormInput v-model="row.code" label="Code" />
              <FormInput v-model="row.name" label="Name" required />
              <FormSelect
                v-model="row.role_lookup_value_id"
                label="Role"
                placeholder="Select Role"
                :options="perspectiveRoleOptions"
                required
              />
              <FormInput v-model="row.order" type="number" label="Map Order" required />
              <FormInput v-model="row.min_weight_percent" type="number" label="Min Weight (%)" />
              <FormInput v-model="row.max_weight_percent" type="number" label="Max Weight (%)" />
              <FormInput v-model="row.default_weight_percent" type="number" label="Default Weight (%)" />
              <FormColorPicker v-model="row.colour" label="Band Colour" />
            </div>
            <div class="expand-checkbox-row">
              <FormCheckbox
                v-model="row.state"
                label="Active Perspective"
                description="Available when new scorecards are created under this framework."
              />
            </div>
            <FormTextarea v-model="row.description" label="Guiding Question" :rows="3" />
          </template>
        </DynamicSubTable>
      </div>
    </div>

    <!-- TAB 3: Scorecard Levels [LINE] -->
    <div v-show="activeTab === 'scorecard_levels'" class="tab-stack">
      <div class="subtable-card" data-problem="scorecard_levels">
        <div class="subtable-header">
          <div>
            <h2 class="subtable-title">Scorecard Levels</h2>
            <p class="subtable-desc">
              Define cascading tiers (Organisation, Work Process, Individual, Team), agreement rules, and tier-level overrides.
            </p>
          </div>
          <div class="stat-pill">
            <span class="stat-pill-label">Configured Tiers</span>
            <span class="stat-pill-value tabular-nums">{{ scorecardLevelsList.length }}</span>
          </div>
        </div>

        <DynamicSubTable
          ref="scorecardLevelsTable"
          v-model="scorecardLevelsList"
          :columns="scorecardLevelColumns"
          :new-row-factory="newScorecardLevelFactory"
        >
          <template #expand-modal="{ row }">
            <div class="expand-grid-2">
              <FormInput v-model="row.code" label="Code" />
              <FormInput v-model="row.name" label="Level Name" required />
              <FormSelect
                v-model="row.subject_lookup_value_id"
                label="Subject"
                placeholder="Select Subject"
                :options="scorecardSubjectOptions"
                required
              />
              <FormSelect
                v-model="row.parent_code"
                label="Parent Level"
                placeholder="Select Level"
                :options="parentLevelOptionsFor(row.code)"
                clearable
              />
              <FormInput v-model="row.order" type="number" label="Cascade Order" required />
              <FormSelect
                v-model="row.period_type_lookup_value_id"
                label="Period Type"
                placeholder="Select Period"
                :options="periodTypeOptions"
                required
              />
              <FormSelect
                v-model="row.planning_mode_lookup_value_id"
                label="Planning Mode"
                placeholder="Select Mode"
                :options="planningModeOptions"
                required
              />
              <FormSelect
                v-if="row.requires_agreement"
                v-model="row.agreement_period_type_lookup_value_id"
                label="Agreement Rhythm"
                placeholder="Select Rhythm"
                :options="periodTypeOptions"
                clearable
              />
              <FormSelect
                v-if="row.requires_agreement"
                v-model="row.agreement_counterparty_rule_lookup_value_id"
                label="Counterparty Rule"
                placeholder="Select Rule"
                :options="accountabilityHolderRuleOptions"
                clearable
              />
              <FormSelect
                v-if="row.requires_agreement && row.agreement_counterparty_rule_lookup_value_id === 'ancestor_level_head'"
                v-model="row.agreement_counterparty_scorecard_level_code"
                label="Counterparty Level"
                placeholder="Select Level"
                :options="parentLevelOptionsFor(row.code)"
                required
              />
              <FormSelect
                v-if="row.requires_agreement"
                v-model="row.agreement_counterparty_mandate_lookup_value_id"
                data-problem="level-mandate"
                label="Counterparty Mandate"
                placeholder="Select Mandate"
                :options="performanceMandateOptions"
                clearable
              />
              <FormInput v-model="row.min_objectives" type="number" label="Min Objectives" />
              <FormInput v-model="row.max_objectives" type="number" label="Max Objectives" />
              <FormInput v-model="row.min_measures" type="number" label="Min Measures" />
              <FormInput v-model="row.max_measures" type="number" label="Max Measures" />
              <FormInput
                v-model="row.min_aligned_objectives"
                type="number"
                label="Min Aligned Objectives"
              />
            </div>
            <div class="expand-checkbox-grid">
              <FormCheckbox
                v-model="row.requires_agreement"
                data-problem="level-requires_agreement"
                label="Requires Agreement"
                description="Signed PerformanceAgreement needed before plan goes live."
              />
              <FormCheckbox
                v-model="row.perspectives_locked"
                label="Lock Perspectives"
                description="Inherit perspective weights directly from parent scorecard."
              />
              <FormCheckbox
                v-model="row.requires_self_assessment"
                label="Require Self-Assessment"
                description="Block submission until self-assessment findings exist."
              />
              <FormCheckbox
                v-model="row.state"
                label="Active Tier"
                description="Allow scorecards to be built at this level."
              />
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>

    <!-- TAB 4: Objective Levels [LINE] -->
    <div v-show="activeTab === 'objective_levels'" class="tab-stack">
      <div class="subtable-card" data-problem="objective_levels">
        <div class="subtable-header">
          <div>
            <h2 class="subtable-title">Objective Levels</h2>
            <p class="subtable-desc">
              Name each depth of the objective tree and control where measures attach and whether objectives cascade unchanged.
            </p>
          </div>
          <div class="stat-pill">
            <span class="stat-pill-label">Tree Depths</span>
            <span class="stat-pill-value tabular-nums">{{ objectiveLevelsList.length }}</span>
          </div>
        </div>

        <DynamicSubTable
          v-model="objectiveLevelsList"
          :columns="objectiveLevelColumns"
          :new-row-factory="newObjectiveLevelFactory"
        >
          <template #expand-modal="{ row }">
            <div class="expand-grid-2">
              <FormInput v-model="row.code" label="Code" />
              <FormInput v-model="row.name" label="Tier Name" required />
              <FormInput v-model="row.depth" type="number" label="Tree Depth" required />
            </div>
            <div class="expand-checkbox-grid">
              <FormCheckbox
                v-model="row.carries_measures"
                label="Carries Measures"
                description="Measures may attach directly at this objective tier."
              />
              <FormCheckbox
                v-model="row.measures_on_parent"
                label="Measures on Parent"
                description="Keep parent measures scored even after child objectives are added."
              />
              <FormCheckbox
                v-model="row.is_cascaded"
                label="Cascaded Tier"
                description="Pushed down as is; units cannot invent objectives at this tier."
              />
              <FormCheckbox
                v-model="row.requires_assignment"
                label="Requires Assignment"
                description="Requires an approved StrategicObjectiveAssignment below top tier."
              />
              <FormCheckbox
                v-model="row.state"
                label="Active Tier"
                description="Enable this objective tier in plans and scorecards."
              />
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
}

.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tab-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-card,
.subtable-card {
  background: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.section-card-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 20px;
  color: var(--alias-color-text-secondary);
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.controls-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 16px;
  align-items: start;
}

.conditional-cards-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
  align-items: start;
}

.subtable-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.subtable-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
}

.subtable-desc {
  margin: 4px 0 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary);
}

.stat-pill {
  background: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: 8px;
  padding: 6px 12px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}

.stat-pill-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary);
}

.stat-pill-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
}

.subtable-alert {
  margin: 0;
}

.expand-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.expand-checkbox-row {
  margin: 16px 0;
}

.expand-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-top: 16px;
  align-items: start;
}

.dropdown-section {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.dropdown-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border: none;
  background: transparent;
  border-radius: var(--qmt-dropdown-item-radius, 8px);
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-sm, 13px);
  cursor: pointer;
  text-align: left;
}

.dropdown-item:hover {
  background: var(--alias-color-background-hover);
}

@media (max-width: 768px) {
  .form-grid-2,
  .controls-checkbox-grid,
  .expand-grid-2,
  .expand-checkbox-grid {
    grid-template-columns: 1fr;
  }
}
</style>
