<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Layers, GitBranch, MoreVertical, Save, Target, ListTree } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../../components/common/ui/AppButton.vue';
import BaseAlert from '../../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../../components/common/tables/DynamicSubTable.vue';
import FormCheckbox from '../../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../../components/common/forms/FormClearUndoButton.vue';
import FormEntitySelect from '../../../components/common/forms/FormEntitySelect.vue';
import FormInput from '../../../components/common/forms/FormInput.vue';
import FormRichText from '../../../components/common/forms/FormRichText.vue';
import FormSelect from '../../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../../components/common/forms/FormTextarea.vue';
import SaveStateBadge from '../../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../../composables/useEditUndo';
import { useToast } from '../../../composables/useToast';
import { getD1EntityOptions, nextNumericId } from './d1Shared';
import {
  directivesStore,
  frameworksStore,
  perspectivesStore,
  scorecardLevelsStore,
  objectiveLevelsStore,
  frameworkTypeOptions,
  periodTypeOptions,
  annualResultMethodOptions,
  shortServiceRuleOptions,
  weightModeOptions,
  trackingDepthOptions,
  distributionPolicyOptions,
  distributionScopeOptions,
  sliceMatchOptions,
  scoringMethodOptions,
  teamTypeOptions,
  perspectiveRoleOptions,
  perspectiveColourOptions,
  scorecardSubjectOptions,
  planningModeOptions,
  type FrameworkType,
  type PerformancePeriodType,
  type AnnualResultMethod,
  type ShortServiceRule,
  type WeightMode,
  type TrackingDepth,
  type DistributionPolicy,
  type DistributionScope,
  type SliceMatchMode,
  type MeasureScoringMethod
} from './frameworksData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null);
const existing = computed(() =>
  editId.value !== null ? frameworksStore.value.find((f) => f.id === editId.value) || null : null
);
const isLocked = computed(() => Boolean(existing.value?.locked_at));

const activeTab = ref<'details' | 'perspectives' | 'scorecard_levels' | 'objective_levels'>('details');
const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);
const fieldErrors = reactive<Record<string, string>>({});

function defaultForm() {
  return {
    entity_id: '',
    name: '',
    code: '',
    framework_type: '' as FrameworkType | '',
    performance_directive_id: '',
    evaluation_period_type: '' as PerformancePeriodType | '',
    effective_from: '',
    effective_to: '',
    weight_mode: '' as WeightMode | '',
    score_max: '100',
    weight_total: '100',
    tracking_depth: '' as TrackingDepth | '',
    default_scoring_method: '' as MeasureScoringMethod | '',
    annual_result_method: '' as AnnualResultMethod | '',
    distribution_policy: 'none' as DistributionPolicy,
    distribution_scope: '' as DistributionScope | '',
    agreement_due_days: '',
    evaluation_due_days: '',
    achievement_floor_percent: '0',
    achievement_cap_percent: '',
    bonus_cap_percent: '',
    strategic_horizon_years: '',
    min_service_months: '',
    short_service_rule: '' as ShortServiceRule | '',
    slice_match: 'first_match' as SliceMatchMode,
    team_type: '',
    team_min_members: '',
    team_max_members: '',
    max_themes: '',
    min_objectives: '',
    max_objectives: '',
    min_measures: '',
    max_measures: '',
    description: '',
    change_reason: '',
    uses_perspectives: true,
    uses_weights: true,
    uses_team_review: false,
    uses_stakeholder_evaluation: false,
    uses_incentive: false,
    uses_measure_dimensions: false,
    uses_measure_standards: false,
    forbid_self_approval: true,
    uses_capacity_check: false,
    report_accept_note_required: false
  };
}

const form = reactive(defaultForm());

const makeEmptyPerspective = (order = 1) => ({
  code: '',
  name: '',
  description: '',
  role: 'goal',
  order,
  min_weight_percent: '',
  max_weight_percent: '',
  default_weight_percent: '',
  colour: '#0B529C'
});

const makeEmptyScorecardLevel = (order = 1) => ({
  code: '',
  name: '',
  subject_type: 'organization_unit',
  order,
  period_type: 'annual',
  planning_mode: 'negotiated',
  perspectives_locked: false,
  requires_agreement: false,
  requires_self_assessment: false,
  min_objectives: '',
  max_objectives: '',
  min_measures: '',
  max_measures: '',
  min_aligned_objectives: ''
});

const makeEmptyObjectiveLevel = (depth = 1) => ({
  code: '',
  name: '',
  depth,
  carries_measures: true,
  measures_on_parent: false,
  is_cascaded: false,
  requires_assignment: false
});

const perspectivesRows = ref<Array<Record<string, any>>>([makeEmptyPerspective(1)]);
const scorecardLevelRows = ref<Array<Record<string, any>>>([makeEmptyScorecardLevel(1)]);
const objectiveLevelRows = ref<Array<Record<string, any>>>([makeEmptyObjectiveLevel(1)]);

const weightTarget = computed(() => Number(form.weight_total || 100));
const hasNamedPerspective = computed(() => perspectivesRows.value.some((r) => String(r.name || '').trim()));
const perspectiveWeightSum = computed(() =>
  perspectivesRows.value.reduce((sum, r) => sum + Number(r.default_weight_percent || 0), 0)
);

const tabs = computed<BaseTabItem<typeof activeTab.value>[]>(() => [
  { id: 'details', label: 'Details', icon: Target },
  { id: 'perspectives', label: 'Perspectives', icon: Layers, count: perspectivesRows.value.length },
  { id: 'scorecard_levels', label: 'Scorecard Levels', icon: GitBranch, count: scorecardLevelRows.value.length },
  { id: 'objective_levels', label: 'Objective Levels', icon: ListTree, count: objectiveLevelRows.value.length }
]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Frameworks', to: '/pms/frameworks' },
  { label: isEditMode.value ? `Edit ${existing.value?.code || 'Framework'}` : 'Create Framework' }
]);

const topMoreMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    disabled: isLocked.value,
    onClick: () => save(true)
  }
]);

const directiveOptions = computed(() =>
  directivesStore.value.map((d) => ({ value: String(d.id), label: d.name }))
);

const perspectiveCols: DynamicTableColumn[] = [
  { key: 'name', label: 'Name', type: 'text', minWidth: '200px' },
  { key: 'role', label: 'Role', type: 'select', options: perspectiveRoleOptions, width: '140px' },
  { key: 'default_weight_percent', label: 'Default', type: 'number', unit: '%', width: '120px', min: 0, max: 100 },
  { key: 'colour', label: 'Colour', type: 'select', options: perspectiveColourOptions, width: '140px' },
  { key: 'order', label: 'Order', type: 'number', width: '100px', min: 1 }
];

const scorecardLevelCols: DynamicTableColumn[] = [
  { key: 'name', label: 'Name', type: 'text', minWidth: '190px' },
  { key: 'subject_type', label: 'Subject', type: 'select', options: scorecardSubjectOptions, width: '150px' },
  { key: 'period_type', label: 'Period', type: 'select', options: periodTypeOptions, width: '130px' },
  { key: 'planning_mode', label: 'Planning', type: 'select', options: planningModeOptions, width: '140px' },
  { key: 'perspectives_locked', label: 'Locked', type: 'checkbox', width: '100px' }
];

const objectiveLevelCols: DynamicTableColumn[] = [
  { key: 'name', label: 'Name', type: 'text', minWidth: '220px' },
  { key: 'depth', label: 'Depth', type: 'number', width: '110px', min: 1 },
  { key: 'carries_measures', label: 'Measures', type: 'checkbox', width: '110px' },
  { key: 'is_cascaded', label: 'Cascaded', type: 'checkbox', width: '110px' },
  { key: 'requires_assignment', label: 'Assignment', type: 'checkbox', width: '120px' }
];

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    perspectives: JSON.parse(JSON.stringify(perspectivesRows.value)),
    scorecardLevels: JSON.parse(JSON.stringify(scorecardLevelRows.value)),
    objectiveLevels: JSON.parse(JSON.stringify(objectiveLevelRows.value))
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    perspectivesRows.value = snap.perspectives;
    scorecardLevelRows.value = snap.scorecardLevels;
    objectiveLevelRows.value = snap.objectiveLevels;
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

if (existing.value) {
  isHydrating.value = true;
  const f = existing.value;
  Object.assign(form, {
    entity_id: f.entity_id ? String(f.entity_id) : '',
    name: f.name,
    code: f.code,
    framework_type: f.framework_type,
    performance_directive_id: f.performance_directive_id ? String(f.performance_directive_id) : '',
    evaluation_period_type: f.evaluation_period_type,
    effective_from: f.effective_from,
    effective_to: f.effective_to || '',
    weight_mode: f.weight_mode,
    score_max: String(f.score_max),
    weight_total: String(f.weight_total),
    tracking_depth: f.tracking_depth,
    default_scoring_method: f.default_scoring_method || '',
    annual_result_method: f.annual_result_method,
    distribution_policy: f.distribution_policy,
    distribution_scope: f.distribution_scope || '',
    agreement_due_days: f.agreement_due_days !== null ? String(f.agreement_due_days) : '',
    evaluation_due_days: f.evaluation_due_days !== null ? String(f.evaluation_due_days) : '',
    achievement_floor_percent: f.achievement_floor_percent !== null ? String(f.achievement_floor_percent) : '',
    achievement_cap_percent: f.achievement_cap_percent !== null ? String(f.achievement_cap_percent) : '',
    bonus_cap_percent: f.bonus_cap_percent !== null ? String(f.bonus_cap_percent) : '',
    strategic_horizon_years: f.strategic_horizon_years !== null ? String(f.strategic_horizon_years) : '',
    min_service_months: f.min_service_months !== null ? String(f.min_service_months) : '',
    short_service_rule: f.short_service_rule || '',
    slice_match: f.slice_match,
    team_type: f.team_type || '',
    team_min_members: f.team_min_members !== null ? String(f.team_min_members) : '',
    team_max_members: f.team_max_members !== null ? String(f.team_max_members) : '',
    max_themes: f.max_themes !== null ? String(f.max_themes) : '',
    min_objectives: f.min_objectives !== null ? String(f.min_objectives) : '',
    max_objectives: f.max_objectives !== null ? String(f.max_objectives) : '',
    min_measures: f.min_measures !== null ? String(f.min_measures) : '',
    max_measures: f.max_measures !== null ? String(f.max_measures) : '',
    description: f.description,
    change_reason: f.change_reason,
    uses_perspectives: f.uses_perspectives,
    uses_weights: f.uses_weights,
    uses_team_review: f.uses_team_review,
    uses_stakeholder_evaluation: f.uses_stakeholder_evaluation,
    uses_incentive: f.uses_incentive,
    uses_measure_dimensions: f.uses_measure_dimensions,
    uses_measure_standards: f.uses_measure_standards,
    forbid_self_approval: f.forbid_self_approval,
    uses_capacity_check: f.uses_capacity_check,
    report_accept_note_required: f.report_accept_note_required
  });

  const pList = perspectivesStore.value.filter((p) => p.performance_framework_id === f.id);
  if (pList.length) {
    perspectivesRows.value = pList.map((p) => ({
      ...p,
      min_weight_percent: p.min_weight_percent ?? '',
      max_weight_percent: p.max_weight_percent ?? '',
      default_weight_percent: p.default_weight_percent ?? ''
    }));
  }

  const sList = scorecardLevelsStore.value.filter((l) => l.performance_framework_id === f.id);
  if (sList.length) {
    scorecardLevelRows.value = sList.map((l) => ({
      ...l,
      min_objectives: l.min_objectives ?? '',
      max_objectives: l.max_objectives ?? '',
      min_measures: l.min_measures ?? '',
      max_measures: l.max_measures ?? '',
      min_aligned_objectives: l.min_aligned_objectives ?? ''
    }));
  }

  const oList = objectiveLevelsStore.value.filter((l) => l.performance_framework_id === f.id);
  if (oList.length) objectiveLevelRows.value = oList.map((l) => ({ ...l }));

  isDraft.value = f.publication_state === 'draft';
  isSaved.value = true;
  captureBaseline();
  isHydrating.value = false;
}

watch(
  [form, perspectivesRows, scorecardLevelRows, objectiveLevelRows],
  () => {
    if (!isHydrating.value) isSaved.value = false;
  },
  { deep: true }
);

function generateCodeFromName(name: string, fallback: string): string {
  const cleaned = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 22);
  return cleaned || fallback;
}

function clearError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

function clearForm() {
  Object.assign(form, defaultForm());
  perspectivesRows.value = [makeEmptyPerspective(1)];
  scorecardLevelRows.value = [makeEmptyScorecardLevel(1)];
  objectiveLevelRows.value = [makeEmptyObjectiveLevel(1)];
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  isSaved.value = false;
}

function toNumOrNull(val: string | number | null | undefined): number | null {
  if (val === '' || val === null || val === undefined) return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function validate(): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  if (!form.name.trim()) fieldErrors.name = 'Name is required.';
  if (!form.framework_type) fieldErrors.framework_type = 'Type is required.';
  if (!form.evaluation_period_type) fieldErrors.evaluation_period_type = 'Evaluation period is required.';
  if (!form.weight_mode) fieldErrors.weight_mode = 'Weight mode is required.';
  if (!form.tracking_depth) fieldErrors.tracking_depth = 'Tracking depth is required.';
  if (!form.annual_result_method) fieldErrors.annual_result_method = 'Annual method is required.';
  if (!form.effective_from) fieldErrors.effective_from = 'Effective date is required.';
  if (form.distribution_policy !== 'none' && !form.distribution_scope) {
    fieldErrors.distribution_scope = 'Scope is required when policy is active.';
  }
  if (form.uses_team_review && !form.team_type) {
    fieldErrors.team_type = 'Team type is required when team review is enabled.';
  }

  if (Object.keys(fieldErrors).length) {
    activeTab.value = 'details';
    toast.warning('Complete required fields before saving.');
    return false;
  }
  return true;
}

function save(asDraft: boolean) {
  if (isLocked.value) {
    toast.warning('Locked framework versions cannot be edited. Clone a new version instead.');
    return;
  }
  if (!validate()) return;

  if (!asDraft && form.uses_perspectives && form.uses_weights) {
    const validPersp = perspectivesRows.value.filter((p) => p.name?.trim());
    if (validPersp.length && perspectiveWeightSum.value !== weightTarget.value) {
      activeTab.value = 'perspectives';
      toast.warning(`Perspective weights must total ${weightTarget.value}% (currently ${perspectiveWeightSum.value}%).`);
      return;
    }
  }

  const targetId = isEditMode.value && existing.value ? existing.value.id : nextNumericId(frameworksStore.value);
  const record = {
    id: targetId,
    code: form.code.trim() || form.name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 22),
    name: form.name.trim(),
    description: form.description,
    framework_type: form.framework_type as FrameworkType,
    performance_directive_id: toNumOrNull(form.performance_directive_id),
    entity_id: toNumOrNull(form.entity_id),
    cloned_from_id: existing.value?.cloned_from_id ?? null,
    version: existing.value?.version || 1,
    effective_from: form.effective_from,
    effective_to: form.effective_to || null,
    locked_at: existing.value?.locked_at || null,
    change_reason: form.change_reason,
    publication_state: (asDraft ? 'draft' : 'published') as 'draft' | 'published',
    published_at: asDraft ? null : existing.value?.published_at || new Date().toISOString().slice(0, 10),
    published_by_employee_id: asDraft ? null : existing.value?.published_by_employee_id || 201,
    forbid_self_approval: form.forbid_self_approval,
    uses_capacity_check: form.uses_capacity_check,
    achievement_cap_percent: toNumOrNull(form.achievement_cap_percent),
    achievement_floor_percent: toNumOrNull(form.achievement_floor_percent),
    score_max: Number(form.score_max || 100),
    evaluation_period_type: form.evaluation_period_type as PerformancePeriodType,
    strategic_horizon_years: toNumOrNull(form.strategic_horizon_years),
    annual_result_method: form.annual_result_method as AnnualResultMethod,
    agreement_due_days: toNumOrNull(form.agreement_due_days),
    evaluation_due_days: toNumOrNull(form.evaluation_due_days),
    min_service_months: toNumOrNull(form.min_service_months),
    short_service_rule: (form.short_service_rule || null) as ShortServiceRule | null,
    tracking_depth: form.tracking_depth as TrackingDepth,
    uses_perspectives: form.uses_perspectives,
    uses_weights: form.uses_weights,
    uses_team_review: form.uses_team_review,
    team_type: form.uses_team_review ? form.team_type || null : null,
    team_min_members: form.uses_team_review ? toNumOrNull(form.team_min_members) : null,
    team_max_members: form.uses_team_review ? toNumOrNull(form.team_max_members) : null,
    uses_stakeholder_evaluation: form.uses_stakeholder_evaluation,
    distribution_policy: form.distribution_policy,
    distribution_scope: form.distribution_policy !== 'none' ? (form.distribution_scope as DistributionScope) : null,
    uses_incentive: form.uses_incentive,
    uses_measure_dimensions: form.uses_measure_dimensions,
    uses_measure_standards: form.uses_measure_standards,
    slice_match: form.slice_match,
    weight_mode: form.weight_mode as WeightMode,
    weight_total: Number(form.weight_total || 100),
    default_scoring_method: (form.default_scoring_method || null) as MeasureScoringMethod | null,
    bonus_cap_percent: toNumOrNull(form.bonus_cap_percent),
    report_accept_note_required: form.report_accept_note_required,
    max_themes: toNumOrNull(form.max_themes),
    max_objectives: toNumOrNull(form.max_objectives),
    max_measures: toNumOrNull(form.max_measures),
    min_objectives: toNumOrNull(form.min_objectives),
    min_measures: toNumOrNull(form.min_measures),
    is_system: existing.value?.is_system ?? false,
    status: existing.value?.status || 'ACCEPT_FOR_THIS',
    state: 'active' as const
  };

  if (isEditMode.value) {
    const idx = frameworksStore.value.findIndex((f) => f.id === targetId);
    if (idx >= 0) frameworksStore.value[idx] = record;
  } else {
    frameworksStore.value.unshift(record);
  }

  const pBase = nextNumericId(perspectivesStore.value);
  perspectivesStore.value = [
    ...perspectivesStore.value.filter((p) => p.performance_framework_id !== targetId),
    ...perspectivesRows.value
      .filter((r) => r.name?.trim())
      .map((r, i) => ({
        id: r.id || pBase + i,
        performance_framework_id: targetId,
        code: String(r.code || generateCodeFromName(String(r.name), `P${i + 1}`)).toUpperCase(),
        name: String(r.name).trim(),
        description: String(r.description || ''),
        role: r.role || 'goal',
        order: Number(r.order || i + 1),
        min_weight_percent: toNumOrNull(r.min_weight_percent),
        max_weight_percent: toNumOrNull(r.max_weight_percent),
        default_weight_percent: toNumOrNull(r.default_weight_percent),
        colour: String(r.colour || '#0B529C')
      }))
  ];

  const sBase = nextNumericId(scorecardLevelsStore.value);
  scorecardLevelsStore.value = [
    ...scorecardLevelsStore.value.filter((l) => l.performance_framework_id !== targetId),
    ...scorecardLevelRows.value
      .filter((r) => r.name?.trim())
      .map((r, i) => ({
        id: r.id || sBase + i,
        performance_framework_id: targetId,
        code: String(r.code || generateCodeFromName(String(r.name), `LEVEL_${i + 1}`)).toUpperCase(),
        name: String(r.name).trim(),
        subject_type: r.subject_type || 'organization_unit',
        parent_id: toNumOrNull(r.parent_id),
        order: Number(r.order || i + 1),
        period_type: r.period_type || 'annual',
        requires_agreement: Boolean(r.requires_agreement),
        perspectives_locked: Boolean(r.perspectives_locked),
        planning_mode: r.planning_mode || 'negotiated',
        requires_self_assessment: Boolean(r.requires_self_assessment),
        min_objectives: toNumOrNull(r.min_objectives),
        max_objectives: toNumOrNull(r.max_objectives),
        min_measures: toNumOrNull(r.min_measures),
        max_measures: toNumOrNull(r.max_measures),
        min_aligned_objectives: toNumOrNull(r.min_aligned_objectives)
      }))
  ];

  const oBase = nextNumericId(objectiveLevelsStore.value);
  objectiveLevelsStore.value = [
    ...objectiveLevelsStore.value.filter((l) => l.performance_framework_id !== targetId),
    ...objectiveLevelRows.value
      .filter((r) => r.name?.trim())
      .map((r, i) => ({
        id: r.id || oBase + i,
        performance_framework_id: targetId,
        code: String(r.code || generateCodeFromName(String(r.name), `OBJ_L${i + 1}`)).toUpperCase(),
        name: String(r.name).trim(),
        depth: Number(r.depth || i + 1),
        carries_measures: Boolean(r.carries_measures),
        measures_on_parent: Boolean(r.measures_on_parent),
        is_cascaded: Boolean(r.is_cascaded),
        requires_assignment: Boolean(r.requires_assignment)
      }))
  ];

  isDraft.value = asDraft;
  isSaved.value = true;
  toast.success(asDraft ? `Saved "${record.name}" as draft.` : `Published "${record.name}".`);
  router.push('/pms/frameworks');
}
</script>

<template>
  <div class="d1-page">
    <!-- Transparent Top Breadcrumb Bar (3-dot menu holds Save as Draft) -->
    <div class="d1-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraft" />
        </template>
      </AppBreadcrumb>
      <div class="d1-top-actions">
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
          :is-undo="canUndo"
          size="md"
          :disabled="isLocked"
          @clear="clearForm"
          @undo="undoChanges"
        />

        <AppButton variant="primary" size="md" :disabled="isLocked" @click="save(false)">
          Save
        </AppButton>
      </div>
    </div>

    <!-- Primary Tabs OUTSIDE the card on the #FAFAFA canvas -->
    <div class="d1-tabs-row">
      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" :showCount="true" />
    </div>

    <!-- TAB 1: DETAILS -->
    <template v-if="activeTab === 'details'">
      <section class="d1-card">
        <BaseAlert
          v-if="isLocked"
          type="subtle"
          status="info"
          title="Version Locked"
          description="This framework version is locked because a period left draft. Clone a new version from the Frameworks directory to make changes."
        >
          <template #title-badge>
            <BaseBadge color="blue" size="sm">Locked</BaseBadge>
          </template>
        </BaseAlert>

        <div class="d1-form-grid">
          <FormEntitySelect
            v-model="form.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="getD1EntityOptions()"
            :clearable="true"
            :disabled="isLocked"
          />
          <FormInput v-model="form.name" label="Name" required :error="fieldErrors.name" :disabled="isLocked" @update:modelValue="clearError('name')" />
          <FormSelect v-model="form.framework_type" label="Type" placeholder="Select Type" :options="frameworkTypeOptions" required :error="fieldErrors.framework_type" :disabled="isLocked" @update:modelValue="clearError('framework_type')" />
          <FormSelect v-model="form.performance_directive_id" label="Directive" placeholder="Select Directive" :options="directiveOptions" :clearable="true" :disabled="isLocked" />
          <FormSelect v-model="form.evaluation_period_type" label="Evaluation Period" placeholder="Select Period" :options="periodTypeOptions" required :error="fieldErrors.evaluation_period_type" :disabled="isLocked" @update:modelValue="clearError('evaluation_period_type')" />
          <FormInput v-model="form.effective_from" type="date" label="Effective From" required :error="fieldErrors.effective_from" :disabled="isLocked" @update:modelValue="clearError('effective_from')" />
          <FormInput v-model="form.effective_to" type="date" label="Effective To" :disabled="isLocked" />
          <FormSelect v-model="form.weight_mode" label="Weight Mode" placeholder="Select Mode" :options="weightModeOptions" required :error="fieldErrors.weight_mode" :disabled="isLocked" @update:modelValue="clearError('weight_mode')" />
        </div>
      </section>

      <section class="d1-card">
        <div class="d1-form-grid">
          <FormInput v-model="form.score_max" type="number" label="Score Max" :disabled="isLocked" />
          <FormInput v-model="form.weight_total" type="number" label="Weight Total" :disabled="isLocked" />
          <FormSelect v-model="form.tracking_depth" label="Tracking Depth" placeholder="Select Depth" :options="trackingDepthOptions" required :error="fieldErrors.tracking_depth" :disabled="isLocked" @update:modelValue="clearError('tracking_depth')" />
          <FormSelect v-model="form.default_scoring_method" label="Scoring Method" placeholder="Select Method" :options="scoringMethodOptions" :clearable="true" :disabled="isLocked" />
          <FormSelect v-model="form.annual_result_method" label="Annual Method" placeholder="Select Method" :options="annualResultMethodOptions" required :error="fieldErrors.annual_result_method" :disabled="isLocked" @update:modelValue="clearError('annual_result_method')" />
          <FormSelect v-model="form.distribution_policy" label="Distribution Policy" placeholder="Select Policy" :options="distributionPolicyOptions" :disabled="isLocked" />
          <FormSelect
            v-if="form.distribution_policy !== 'none'"
            v-model="form.distribution_scope"
            label="Distribution Scope"
            placeholder="Select Scope"
            :options="distributionScopeOptions"
            required
            :error="fieldErrors.distribution_scope"
            :disabled="isLocked"
            @update:modelValue="clearError('distribution_scope')"
          />
          <FormInput v-model="form.agreement_due_days" type="number" label="Agreement Due Days" :disabled="isLocked" />
          <FormInput v-model="form.evaluation_due_days" type="number" label="Evaluation Due Days" :disabled="isLocked" />
          <FormSelect
            v-if="form.uses_team_review"
            v-model="form.team_type"
            label="Team Type"
            placeholder="Select Type"
            :options="teamTypeOptions"
            required
            :error="fieldErrors.team_type"
            :disabled="isLocked"
            @update:modelValue="clearError('team_type')"
          />
        </div>

        <div class="d1-checkbox-grid">
          <FormCheckbox v-model="form.uses_perspectives" label="Perspectives" description="Group objectives by perspective" :disabled="isLocked" />
          <FormCheckbox v-model="form.uses_weights" label="Weights" description="Balance sibling weights on submit" :disabled="isLocked" />
          <FormCheckbox v-model="form.uses_team_review" label="Team Review" description="Enable peer review cadence" :disabled="isLocked" />
          <FormCheckbox v-model="form.uses_stakeholder_evaluation" label="Stakeholder Rating" description="Include external surveys" :disabled="isLocked" />
          <FormCheckbox v-model="form.uses_incentive" label="Incentives" description="Enable variable-pay plans" :disabled="isLocked" />
          <FormCheckbox v-model="form.uses_measure_dimensions" label="Dimensions" description="Track cost, time, quality" :disabled="isLocked" />
          <FormCheckbox v-model="form.uses_measure_standards" label="Standards" description="Editable per-level standards" :disabled="isLocked" />
          <FormCheckbox v-model="form.forbid_self_approval" label="No Self-Approval" description="Block preparer from approving" :disabled="isLocked" />
          <FormCheckbox v-model="form.uses_capacity_check" label="Capacity Check" description="Verify staff workload on submit" :disabled="isLocked" />
          <FormCheckbox v-model="form.report_accept_note_required" label="Accept Note" description="Require note on report accept" :disabled="isLocked" />
        </div>
      </section>

      <BaseCollapsible title="Thresholds & Caps" chevronPosition="inline" :default-open="false" radius="lg">
        <div class="d1-form-grid">
          <FormInput v-model="form.achievement_floor_percent" type="number" label="Floor (%)" :disabled="isLocked" />
          <FormInput v-model="form.achievement_cap_percent" type="number" label="Cap (%)" :disabled="isLocked" />
          <FormInput v-model="form.bonus_cap_percent" type="number" label="Bonus Cap (%)" :disabled="isLocked" />
          <FormInput v-model="form.strategic_horizon_years" type="number" label="Horizon Years" :disabled="isLocked" />
          <FormInput v-model="form.min_service_months" type="number" label="Min Service Months" :disabled="isLocked" />
          <FormSelect v-model="form.short_service_rule" label="Short-Service Rule" placeholder="Select Rule" :options="shortServiceRuleOptions" :clearable="true" :disabled="isLocked" />
          <FormSelect v-model="form.slice_match" label="Slice Match" placeholder="Select Mode" :options="sliceMatchOptions" :disabled="isLocked" />
          <FormInput v-model="form.team_min_members" type="number" label="Team Min Members" :disabled="isLocked" />
          <FormInput v-model="form.team_max_members" type="number" label="Team Max Members" :disabled="isLocked" />
          <FormInput v-model="form.max_themes" type="number" label="Max Themes" :disabled="isLocked" />
          <FormInput v-model="form.min_objectives" type="number" label="Min Objectives" :disabled="isLocked" />
          <FormInput v-model="form.max_objectives" type="number" label="Max Objectives" :disabled="isLocked" />
          <FormInput v-model="form.min_measures" type="number" label="Min Measures" :disabled="isLocked" />
          <FormInput v-model="form.max_measures" type="number" label="Max Measures" :disabled="isLocked" />
        </div>
      </BaseCollapsible>

      <BaseCollapsible title="Description" chevronPosition="inline" :default-open="false" radius="lg">
        <FormRichText v-model="form.description" placeholder="" :max-length="5000" :disabled="isLocked" />
      </BaseCollapsible>

      <BaseCollapsible v-if="isEditMode" title="Change Reason" chevronPosition="inline" :default-open="false" radius="lg">
        <FormRichText v-model="form.change_reason" placeholder="" :max-length="5000" :disabled="isLocked" />
      </BaseCollapsible>
    </template>

    <!-- TAB 2: PERSPECTIVES -->
    <section v-else-if="activeTab === 'perspectives'" class="d1-card">
      <div class="d1-section-header">
        <div>
          <h2 class="d1-section-title">Perspectives</h2>
          <p class="d1-section-desc">Configure perspectives, roles, default weights, and strategy-map colours.</p>
        </div>
        <div class="d1-stat-box">
          <span class="d1-stat-label">Default Sum</span>
          <span class="d1-stat-value">{{ perspectiveWeightSum }}%</span>
        </div>
      </div>

      <BaseAlert
        v-if="hasNamedPerspective && form.uses_perspectives && form.uses_weights && perspectiveWeightSum !== weightTarget"
        type="subtle"
        status="warning"
        :title="`Weight Balance (${perspectiveWeightSum}% / ${weightTarget}%)`"
        description="Drafts may be saved incomplete, but default perspective weights must reconcile before publishing."
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">
            Gap {{ (weightTarget - perspectiveWeightSum).toFixed(0) }}%
          </BaseBadge>
        </template>
      </BaseAlert>

      <DynamicSubTable
        v-model="perspectivesRows"
        :columns="perspectiveCols"
        entityName="Perspective"
        entityNamePlural="Perspectives"
        :defaultInitialRow="true"
        :newRowFactory="() => makeEmptyPerspective(perspectivesRows.length + 1)"
      >
        <!-- Full row editor: ALL visible + hidden columns -->
        <template #expand-modal="{ row }">
          <div class="d1-modal-grid">
            <FormInput v-model="row.name" label="Name" required />
            <FormSelect v-model="row.role" label="Role" placeholder="Select Role" :options="perspectiveRoleOptions" :teleport="true" />
            <FormInput v-model="row.default_weight_percent" type="number" label="Default Weight (%)" />
            <FormSelect v-model="row.colour" label="Colour" placeholder="Select Colour" :options="perspectiveColourOptions" :teleport="true" />
            <FormInput v-model="row.min_weight_percent" type="number" label="Min Weight (%)" />
            <FormInput v-model="row.max_weight_percent" type="number" label="Max Weight (%)" />
            <FormInput v-model="row.order" type="number" label="Display Order" class="d1-span-2" />
            <FormTextarea v-model="row.description" label="Guiding Question" class="d1-span-2" />
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <!-- TAB 3: SCORECARD LEVELS -->
    <section v-else-if="activeTab === 'scorecard_levels'" class="d1-card">
      <div class="d1-section-header">
        <div>
          <h2 class="d1-section-title">Scorecard Levels</h2>
          <p class="d1-section-desc">Define cascading tiers from entity down to individual employee scorecards.</p>
        </div>
        <div class="d1-stat-box">
          <span class="d1-stat-label">Tiers</span>
          <span class="d1-stat-value">{{ scorecardLevelRows.length }}</span>
        </div>
      </div>
      <DynamicSubTable
        v-model="scorecardLevelRows"
        :columns="scorecardLevelCols"
        entityName="Level"
        entityNamePlural="Levels"
        :defaultInitialRow="true"
        :newRowFactory="() => makeEmptyScorecardLevel(scorecardLevelRows.length + 1)"
      >
        <!-- Full row editor: ALL visible + hidden columns -->
        <template #expand-modal="{ row }">
          <div class="d1-modal-grid">
            <FormInput v-model="row.name" label="Name" required class="d1-span-2" />
            <FormSelect v-model="row.subject_type" label="Subject" placeholder="Select Subject" :options="scorecardSubjectOptions" :teleport="true" />
            <FormSelect v-model="row.period_type" label="Period" placeholder="Select Period" :options="periodTypeOptions" :teleport="true" />
            <FormSelect v-model="row.planning_mode" label="Planning Mode" placeholder="Select Mode" :options="planningModeOptions" :teleport="true" />
            <FormInput v-model="row.order" type="number" label="Order" />
            <FormInput v-model="row.min_objectives" type="number" label="Min Objectives" />
            <FormInput v-model="row.max_objectives" type="number" label="Max Objectives" />
            <FormInput v-model="row.min_measures" type="number" label="Min Measures" />
            <FormInput v-model="row.max_measures" type="number" label="Max Measures" />
            <FormInput v-model="row.min_aligned_objectives" type="number" label="Min Aligned" class="d1-span-2" />
            <FormCheckbox v-model="row.perspectives_locked" label="Perspectives Locked" description="Inherit weights from parent scorecard" />
            <FormCheckbox v-model="row.requires_agreement" label="Requires Agreement" description="Must sign agreement before go-live" />
            <FormCheckbox v-model="row.requires_self_assessment" label="Self Assessment" description="Require findings before submit" class="d1-span-2" />
          </div>
        </template>
      </DynamicSubTable>
    </section>

    <!-- TAB 4: OBJECTIVE LEVELS -->
    <section v-else-if="activeTab === 'objective_levels'" class="d1-card">
      <div class="d1-section-header">
        <div>
          <h2 class="d1-section-title">Objective Levels</h2>
          <p class="d1-section-desc">Name the objective hierarchy tiers and define cascading rules.</p>
        </div>
        <div class="d1-stat-box">
          <span class="d1-stat-label">Depth Tiers</span>
          <span class="d1-stat-value">{{ objectiveLevelRows.length }}</span>
        </div>
      </div>
      <DynamicSubTable
        v-model="objectiveLevelRows"
        :columns="objectiveLevelCols"
        entityName="Objective Level"
        entityNamePlural="Objective Levels"
        :defaultInitialRow="true"
        :newRowFactory="() => makeEmptyObjectiveLevel(objectiveLevelRows.length + 1)"
      >
        <!-- Full row editor: ALL visible + hidden columns -->
        <template #expand-modal="{ row }">
          <div class="d1-modal-grid">
            <FormInput v-model="row.name" label="Name" required />
            <FormInput v-model="row.depth" type="number" label="Depth" />
            <FormCheckbox v-model="row.carries_measures" label="Carries Measures" description="Allow measures to attach at this tier" />
            <FormCheckbox v-model="row.is_cascaded" label="Cascaded" description="Pushed down as-is from parent tier" />
            <FormCheckbox v-model="row.measures_on_parent" label="Measures on Parent" description="Keep own measures after children are added" />
            <FormCheckbox v-model="row.requires_assignment" label="Requires Assignment" description="Needs approved cascade assignment row" />
          </div>
        </template>
      </DynamicSubTable>
    </section>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
