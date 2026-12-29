<script setup lang="ts">
import { computed, reactive, ref, watch, unref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  BarChart3,
  Calculator,
  ClipboardCheck,
  Users,
  MoreVertical,
  Save
} from 'lucide-vue-next';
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
import SaveStateBadge from '../../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../../composables/useEditUndo';
import { useToast } from '../../../composables/useToast';
import { ratingScalesStore } from '../ratingScaleData';
import {
  d1CommitteesCatalog,
  d1EmployeesCatalog,
  d1PositionsCatalog,
  d1UnitsCatalog,
  getD1EntityOptions,
  nextNumericId,
  stateFilterOptions
} from './d1Shared';
import {
  perspectivesStore,
  scorecardLevelsStore,
  scoringMethodOptions,
  type MeasureScoringMethod
} from './pmsFrameworkData';
import { currencyOptions } from './strategyData';
import {
  measuresStore,
  buildMeasureCode,
  measureAccountabilitiesStore,
  indicatorTypeOptions,
  measureFrequencyOptions,
  measureUnitOptions,
  measureDimensionOptions,
  polarityOptions,
  aggregationOptions,
  collectionMethodOptions,
  dataQualityOptions,
  accountabilityRoleOptions,
  holderTypeOptions,
  holderRuleOptions,
  getAccountabilityHolderType,
  type AccountabilityHolderRule,
  type AccountabilityRole,
  type DataCollectionMethod,
  type MeasureAggregation,
  type MeasureDataQuality,
  type MeasureDimension,
  type MeasureFrequency,
  type MeasureIndicatorType,
  type MeasurePolarity,
  type MeasureRecord,
  type MeasureUnitType
} from './measuresData';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../../composables/useProblemChecklist';
import ProblemChecklist from '../../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null);
const existing = computed(() =>
  editId.value !== null ? measuresStore.value.find((m) => m.id === editId.value) || null : null
);
const isSuperseded = computed(() => Boolean(existing.value?.superseded_by_id));

const activeTab = ref<'definition' | 'scoring' | 'collection' | 'accountability'>('definition');
const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);
const fieldErrors = reactive<Record<string, string>>({});

function defaultForm() {
  return {
    entity_id: '',
    name: '',
    perspective_id: '',
    indicator_type: '' as MeasureIndicatorType | '',
    frequency: '' as MeasureFrequency | '',
    unit: '' as MeasureUnitType | '',
    dimension: '' as MeasureDimension | '',
    currency: 'ETB',
    decimals: '2',
    polarity: '' as MeasurePolarity | '',
    range_min: '',
    range_max: '',
    scoring_method: '' as MeasureScoringMethod | '',
    score_cap_percent: '',
    score_floor_percent: '',
    tolerance_value: '',
    tolerance_percent: '',
    rating_scale_id: '',
    aggregation: '' as MeasureAggregation | '',
    formula: '',
    formula_text: '',
    kpi_id: '',
    data_source: '',
    means_of_verification: '',
    collection_method: '' as DataCollectionMethod | '',
    collection_instruction: '',
    requires_evidence: false,
    evidence_threshold_percent: '',
    availability_lag_days: '',
    data_quality: '' as MeasureDataQuality | '',
    yellow_below_percent: '',
    red_below_percent: '',
    is_proxy: false,
    proxy_for_measure_id: '',
    proxy_note: '',
    is_diagnostic: false,
    is_shared: false,
    effective_from: new Date().toISOString().slice(0, 10),
    effective_to: '',
    description: '',
    change_reason: ''
  };
}

const form = reactive(defaultForm());

const makeEmptyAccountability = (order = 1) => ({
  id: Date.now() + Math.random(),
  role: 'owner',
  holder_type: 'employee',
  employee_id: '',
  job_position_id: '',
  organization_unit_id: '',
  committee_id: '',
  holder_rule: '',
  holder_scorecard_level_id: '',
  requires_signoff: false,
  order,
  is_required: true,
  effective_from: form.effective_from || new Date().toISOString().slice(0, 10),
  effective_to: '',
  state: 'active'
});

const accountabilityRows = ref<Array<Record<string, any>>>([]);

const perspectiveOptions = computed(() =>
  perspectivesStore.map((p) => ({ value: String(p.id), label: p.name }))
);
const ratingScaleOptions = computed(() =>
  ratingScalesStore.value.map((s) => ({ value: String(s.id), label: s.name }))
);
const proxyMeasureOptions = computed(() =>
  measuresStore.value
    .filter((m) => m.id !== editId.value)
    .map((m) => ({ value: String(m.id), label: `${m.name} (${m.code})` }))
);
const employeeOptions = computed(() => d1EmployeesCatalog.map((e) => ({ value: String(e.id), label: e.name })));
const unitOptions = computed(() => d1UnitsCatalog.map((u) => ({ value: String(u.id), label: u.name })));
const positionOptions = computed(() => d1PositionsCatalog.map((p) => ({ value: String(p.id), label: p.name })));
const committeeOptions = computed(() => d1CommitteesCatalog.map((c) => ({ value: String(c.id), label: c.name })));
const scorecardLevelOptions = computed(() =>
  scorecardLevelsStore.map((l) => ({ value: String(l.id), label: `${l.name} (${l.code})` }))
);

const accountabilityCols: DynamicTableColumn[] = [
  { key: 'role', label: 'Role', type: 'select', options: accountabilityRoleOptions, width: '160px' },
  { key: 'holder_type', label: 'Holder Type', type: 'select', options: holderTypeOptions, width: '190px' },
  { key: 'holder', label: 'Holder', type: 'custom', minWidth: '220px' },
  { key: 'order', label: 'Order', type: 'number', width: '100px', min: 1 },
  { key: 'requires_signoff', label: 'Sign-off', type: 'checkbox', width: '110px' }
];

const validatorCount = computed(
  () => accountabilityRows.value.filter((r) => r.role === 'validator' && r.state !== 'inactive' && !r.effective_to).length
);
const verifierCount = computed(
  () => accountabilityRows.value.filter((r) => r.role === 'verifier' && r.state !== 'inactive' && !r.effective_to).length
);

const tabs = computed<BaseTabItem<typeof activeTab.value>[]>(() => [
  { id: 'definition', label: 'Definition', icon: BarChart3 },
  { id: 'scoring', label: 'Scoring & Formula', icon: Calculator },
  { id: 'collection', label: 'Collection & Quality', icon: ClipboardCheck },
  { id: 'accountability', label: 'Accountability', icon: Users, count: accountabilityRows.value.length }
]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Measure Dictionary', to: '/pms/measures' },
  { label: isEditMode.value ? `Edit ${existing.value?.name || 'Measure'}` : 'Create Measure' }
]);

const topMoreMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-inactive',
    label: 'Save as Inactive',
    icon: Save,
    disabled: isSuperseded.value,
    onClick: () => save(true)
  }
]);

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    accountabilities: JSON.parse(JSON.stringify(accountabilityRows.value))
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    accountabilityRows.value = snap.accountabilities;
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

if (existing.value) {
  isHydrating.value = true;
  const m = existing.value;
  Object.assign(form, {
    entity_id: String(m.entity_id),
    name: m.name,
    perspective_id: m.perspective_id ? String(m.perspective_id) : '',
    indicator_type: m.indicator_type,
    frequency: m.frequency,
    unit: m.unit,
    dimension: m.dimension || '',
    currency: m.currency || 'ETB',
    decimals: String(m.decimals),
    polarity: m.polarity,
    range_min: m.range_min !== null ? String(m.range_min) : '',
    range_max: m.range_max !== null ? String(m.range_max) : '',
    scoring_method: m.scoring_method,
    score_cap_percent: m.score_cap_percent !== null ? String(m.score_cap_percent) : '',
    score_floor_percent: m.score_floor_percent !== null ? String(m.score_floor_percent) : '',
    tolerance_value: m.tolerance_value !== null ? String(m.tolerance_value) : '',
    tolerance_percent: m.tolerance_percent !== null ? String(m.tolerance_percent) : '',
    rating_scale_id: m.rating_scale_id ? String(m.rating_scale_id) : '',
    aggregation: m.aggregation,
    formula: m.formula || '',
    formula_text: m.formula_text || '',
    kpi_id: m.kpi_id || '',
    data_source: m.data_source || '',
    means_of_verification: m.means_of_verification || '',
    collection_method: m.collection_method || '',
    collection_instruction: m.collection_instruction || '',
    requires_evidence: m.requires_evidence,
    evidence_threshold_percent: m.evidence_threshold_percent !== null ? String(m.evidence_threshold_percent) : '',
    availability_lag_days: m.availability_lag_days !== null ? String(m.availability_lag_days) : '',
    data_quality: m.data_quality || '',
    yellow_below_percent: m.yellow_below_percent !== null ? String(m.yellow_below_percent) : '',
    red_below_percent: m.red_below_percent !== null ? String(m.red_below_percent) : '',
    is_proxy: m.is_proxy,
    proxy_for_measure_id: m.proxy_for_measure_id ? String(m.proxy_for_measure_id) : '',
    proxy_note: m.proxy_note || '',
    is_diagnostic: m.is_diagnostic,
    is_shared: m.is_shared,
    effective_from: m.effective_from,
    effective_to: m.effective_to || '',
    description: m.description || '',
    change_reason: m.change_reason || ''
  });

  const existingAcc = measureAccountabilitiesStore.value.filter((a) => a.measure_id === m.id);
  accountabilityRows.value = existingAcc.length
    ? existingAcc.map((a) => ({
        id: a.id,
        role: a.role,
        holder_type: getAccountabilityHolderType(a),
        employee_id: a.employee_id ? String(a.employee_id) : '',
        job_position_id: a.job_position_id ? String(a.job_position_id) : '',
        organization_unit_id: a.organization_unit_id ? String(a.organization_unit_id) : '',
        committee_id: a.committee_id ? String(a.committee_id) : '',
        holder_rule: a.holder_rule || '',
        holder_scorecard_level_id: a.holder_scorecard_level_id ? String(a.holder_scorecard_level_id) : '',
        requires_signoff: a.requires_signoff,
        order: a.order,
        is_required: a.is_required,
        effective_from: a.effective_from,
        effective_to: a.effective_to || '',
        state: a.state
      }))
    : [];

  captureBaseline();
  isDraft.value = m.state === 'inactive';
  isHydrating.value = false;
}

function clearError(field: string) {
  delete fieldErrors[field];
}

function clearForm() {
  clearProblems();
  Object.assign(form, defaultForm());
  accountabilityRows.value = [];
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.entity_id) errors.entity_id = 'Entity is required.';
  if (!form.name.trim()) errors.name = 'Measure name is required.';
  if (!form.indicator_type) errors.indicator_type = 'Indicator type is required.';
  if (!form.frequency) errors.frequency = 'Frequency is required.';
  if (!form.unit) errors.unit = 'Unit is required.';
  if (!form.polarity) errors.polarity = 'Polarity is required.';
  if (!form.effective_from) errors.effective_from = 'Effective from date is required.';
  if (!form.scoring_method) errors.scoring_method = 'Scoring method is required.';
  if (!form.aggregation) errors.aggregation = 'Aggregation method is required.';
  if (form.unit === 'currency' && !form.currency) errors.currency = 'Currency is required.';
  return errors;
}

const isBlank = (value: unknown) => String(value ?? '').trim() === '';
const tabOfField = (field: string) =>
  field === 'scoring_method' || field === 'aggregation' ? 'scoring' : 'definition';

/** The one input that names who holds a role, by holder type. */
const holderFields: Record<string, [key: string, label: string]> = {
  employee: ['employee_id', 'Employee'],
  job_position: ['job_position_id', 'Job Position'],
  organization_unit: ['organization_unit_id', 'Organization Unit'],
  committee: ['committee_id', 'Committee']
};

/** Choices for the Holder cell, by holder type. */
const holderOptions = computed<Record<string, any[]>>(() => ({
  employee: unref(employeeOptions),
  job_position: unref(positionOptions),
  organization_unit: unref(unitOptions),
  committee: unref(committeeOptions),
  holder_rule: unref(holderRuleOptions)
}));
const holderKeyOf = (row: Record<string, any>) => holderFields[row.holder_type]?.[0] ?? 'holder_rule';

/** One problem per bad row: names every empty field, else the first rule the row breaks. */
function rowProblem(
  section: 'accountability',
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
function collectProblems(asInactive: boolean): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(), (field) => {
    activeTab.value = tabOfField(field);
  });

  if (!asInactive) {
    accountabilityRows.value.forEach((r, idx) => {
      const inTable = rowProblem('accountability', r.id, idx, [
        [isBlank(r.role), 'role', 'Role'],
        [isBlank(r.holder_type), 'holder_type', 'Holder Type']
      ]);
      const [holderKey, holderLabel] = holderFields[r.holder_type] ?? ['holder_rule', 'Holder Rule'];
      if (inTable.length > 0) {
        problems.push(...inTable);
      } else if (isBlank(r[holderKey])) {
        problems.push({
          id: `accountability-${r.id}`,
          text: `Line ${idx + 1}: fill in ${holderLabel}.`,
          go: () => {
            activeTab.value = 'accountability';
            focusProblemTarget(...rowTargets('accountability', idx, 'holder'));
          }
        });
      }
    });
  }

  const addDuplicate = (role: 'validator' | 'verifier') =>
    problems.push({
      id: `duplicate-${role}`,
      text: `Keep only one current ${role} in the accountability chain.`,
      go: () => {
        activeTab.value = 'accountability';
        const current = accountabilityRows.value.filter(
          (r) => r.role === role && r.state !== 'inactive' && !r.effective_to
        );
        const last = current[current.length - 1];
        focusProblemTarget(
          ...rowTargets('accountability', last ? accountabilityRows.value.indexOf(last) : 0, 'role')
        );
      }
    });
  if (validatorCount.value > 1) addDuplicate('validator');
  if (verifierCount.value > 1) addDuplicate('verifier');
  return problems;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist((asInactive) => collectProblems(asInactive));

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  form,
  () => {
    const left: Record<string, string> = collectErrors();
    Object.keys(fieldErrors).forEach((key) => {
      if (!left[key]) delete fieldErrors[key];
    });
  },
  { deep: true }
);

function validate(asInactive: boolean): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors());
  if (checkProblems(asInactive)) return true;
  const [firstField] = Object.keys(fieldErrors);
  activeTab.value = firstField ? tabOfField(firstField) : 'accountability';
  return false;
}

function save(asInactive: boolean) {
  if (isSuperseded.value) return;
  if (!validate(asInactive)) return;

  const measureId = existing.value ? existing.value.id : nextNumericId(measuresStore.value);
  const autoCode =
    existing.value?.code || buildMeasureCode(form.name, measureId);

  const payload: MeasureRecord = {
    id: measureId,
    code: autoCode,
    name: form.name.trim(),
    description: form.description.trim(),
    entity_id: Number(form.entity_id),
    perspective_id: form.perspective_id ? Number(form.perspective_id) : null,
    indicator_type: form.indicator_type as MeasureIndicatorType,
    frequency: form.frequency as MeasureFrequency,
    unit: form.unit as MeasureUnitType,
    dimension: (form.dimension || null) as MeasureDimension | null,
    currency: form.unit === 'currency' ? form.currency || 'ETB' : null,
    decimals: form.decimals !== '' ? Number(form.decimals) : 2,
    polarity: form.polarity as MeasurePolarity,
    range_min: form.polarity === 'within_range' && form.range_min !== '' ? Number(form.range_min) : null,
    range_max: form.polarity === 'within_range' && form.range_max !== '' ? Number(form.range_max) : null,
    scoring_method: form.scoring_method as MeasureScoringMethod,
    score_cap_percent: form.score_cap_percent !== '' ? Number(form.score_cap_percent) : null,
    score_floor_percent: form.score_floor_percent !== '' ? Number(form.score_floor_percent) : null,
    tolerance_value: form.tolerance_value !== '' ? Number(form.tolerance_value) : null,
    tolerance_percent: form.tolerance_percent !== '' ? Number(form.tolerance_percent) : null,
    rating_scale_id: form.rating_scale_id ? Number(form.rating_scale_id) : null,
    aggregation: form.aggregation as MeasureAggregation,
    formula: form.formula.trim(),
    formula_text: form.formula_text.trim(),
    kpi_id: form.kpi_id.trim(),
    data_source: form.data_source.trim(),
    means_of_verification: form.means_of_verification.trim(),
    collection_method: (form.collection_method || null) as DataCollectionMethod | null,
    collection_instruction: form.collection_instruction.trim(),
    requires_evidence: form.requires_evidence,
    evidence_threshold_percent: form.requires_evidence && form.evidence_threshold_percent !== '' ? Number(form.evidence_threshold_percent) : null,
    availability_lag_days: form.availability_lag_days !== '' ? Number(form.availability_lag_days) : null,
    data_quality: (form.data_quality || null) as MeasureDataQuality | null,
    yellow_below_percent: form.yellow_below_percent !== '' ? Number(form.yellow_below_percent) : null,
    red_below_percent: form.red_below_percent !== '' ? Number(form.red_below_percent) : null,
    is_proxy: form.is_proxy,
    proxy_for_measure_id: form.is_proxy && form.proxy_for_measure_id ? Number(form.proxy_for_measure_id) : null,
    proxy_note: form.is_proxy ? form.proxy_note.trim() : '',
    is_diagnostic: form.is_diagnostic,
    is_shared: form.is_shared,
    effective_from: form.effective_from,
    effective_to: form.effective_to || null,
    superseded_by_id: existing.value?.superseded_by_id ?? null,
    change_reason: form.change_reason.trim(),
    state: asInactive ? 'inactive' : existing.value?.state ?? 'active'
  };

  if (existing.value) {
    const idx = measuresStore.value.findIndex((m) => m.id === measureId);
    if (idx !== -1) measuresStore.value[idx] = payload;
  } else {
    measuresStore.value.unshift(payload);
  }

  const accBase = nextNumericId(measureAccountabilitiesStore.value);
  measureAccountabilitiesStore.value = [
    ...measureAccountabilitiesStore.value.filter((a) => a.measure_id !== measureId),
    ...accountabilityRows.value
      .filter((r) => r.employee_id || r.job_position_id || r.organization_unit_id || r.committee_id || r.holder_rule)
      .map((r, idx) => ({
        id: accBase + idx,
        measure_id: measureId,
        role: (r.role || 'owner') as AccountabilityRole,
        employee_id: r.holder_type === 'employee' && r.employee_id ? Number(r.employee_id) : null,
        job_position_id: r.holder_type === 'job_position' && r.job_position_id ? Number(r.job_position_id) : null,
        organization_unit_id: r.holder_type === 'organization_unit' && r.organization_unit_id ? Number(r.organization_unit_id) : null,
        committee_id: r.holder_type === 'committee' && r.committee_id ? Number(r.committee_id) : null,
        holder_rule: r.holder_type === 'holder_rule' && r.holder_rule ? (r.holder_rule as AccountabilityHolderRule) : null,
        holder_scorecard_level_id:
          r.holder_type === 'holder_rule' && r.holder_rule === 'ancestor_level_head' && r.holder_scorecard_level_id
            ? Number(r.holder_scorecard_level_id)
            : null,
        requires_signoff: Boolean(r.requires_signoff),
        order: Number(r.order || idx + 1),
        is_required: Boolean(r.is_required),
        effective_from: r.effective_from || form.effective_from,
        effective_to: r.effective_to || null,
        state: (r.state === 'inactive' ? 'inactive' : 'active') as 'active' | 'inactive'
      }))
  ];

  isDraft.value = asInactive;
  isSaved.value = true;
  toast.success(asInactive ? `Saved "${payload.name}" as inactive.` : `Saved "${payload.name}".`);
  router.push('/pms/measures');
}
</script>

<template>
  <div class="d1-page">
    <div class="d1-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraft" />
        </template>
      </AppBreadcrumb>
      <div class="d1-top-actions">
        <BaseDropdownMenu :items="topMoreMenuItems" align="right" minWidth="184px">
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="md" :iconOnly="true" aria-label="More save options" @click="toggle">
              <MoreVertical :size="18" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <FormClearUndoButton :is-undo="canUndo" size="md" :disabled="isSuperseded" @clear="clearForm" @undo="undoChanges" />

        <AppButton variant="primary" size="md" :disabled="isSuperseded" @click="save(false)">
          Save
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Inactive' : 'Save'"
      @select="goToProblem"
      @action="save(problemsAsDraft)"
      @close="clearProblems"
    />

    <!-- Primary Tabs OUTSIDE the card on the page canvas -->
    <div class="d1-tabs-row">
      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" :showCount="true" />
    </div>

    <BaseAlert
      v-if="isSuperseded"
      type="subtle"
      status="info"
      title="Definition Superseded"
      description="This historical KPI definition has been replaced by a newer effective-dated version and is read-only."
    >
      <template #title-badge>
        <BaseBadge color="blue" size="sm">Superseded</BaseBadge>
      </template>
    </BaseAlert>

    <!-- TAB 1: DEFINITION -->
    <template v-if="activeTab === 'definition'">
      <section class="d1-card">
        <div class="d1-form-grid">
          <FormEntitySelect
            v-model="form.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="getD1EntityOptions()"
            :ignore-permission-lock="true"
            required
            :error="fieldErrors.entity_id"
            data-problem="entity_id"
            :disabled="isSuperseded"
            @update:modelValue="clearError('entity_id')"
          />
          <FormInput v-model="form.name" label="Name" required :error="fieldErrors.name" data-problem="name" :disabled="isSuperseded" @update:modelValue="clearError('name')" />
          <FormSelect v-model="form.indicator_type" label="Indicator Type" placeholder="Select Type" :options="indicatorTypeOptions" required :error="fieldErrors.indicator_type" data-problem="indicator_type" :disabled="isSuperseded" @update:modelValue="clearError('indicator_type')" />
          <FormSelect v-model="form.frequency" label="Frequency" placeholder="Select Frequency" :options="measureFrequencyOptions" required :error="fieldErrors.frequency" data-problem="frequency" :disabled="isSuperseded" @update:modelValue="clearError('frequency')" />
          <FormSelect v-model="form.unit" label="Unit" placeholder="Select Unit" :options="measureUnitOptions" required :error="fieldErrors.unit" data-problem="unit" :disabled="isSuperseded" @update:modelValue="clearError('unit')" />
          <FormSelect v-if="form.unit === 'currency'" v-model="form.currency" label="Currency" placeholder="Select Currency" :options="currencyOptions" required :error="fieldErrors.currency" data-problem="currency" :disabled="isSuperseded" @update:modelValue="clearError('currency')" />
          <FormSelect v-model="form.dimension" label="Dimension" placeholder="Select Dimension" :options="measureDimensionOptions" clearable :disabled="isSuperseded" />
          <FormSelect v-model="form.polarity" label="Polarity" placeholder="Select Polarity" :options="polarityOptions" required :error="fieldErrors.polarity" data-problem="polarity" :disabled="isSuperseded" @update:modelValue="clearError('polarity')" />
          <FormSelect v-model="form.perspective_id" label="Default Perspective" placeholder="Select Perspective" :options="perspectiveOptions" clearable :disabled="isSuperseded" />
          <FormInput v-model="form.decimals" type="number" label="Display Decimals" :disabled="isSuperseded" />
          <FormInput v-model="form.effective_from" type="date" label="Effective From" required :error="fieldErrors.effective_from" data-problem="effective_from" :disabled="isSuperseded" @update:modelValue="clearError('effective_from')" />
          <FormInput v-model="form.effective_to" type="date" label="Effective To" :disabled="isSuperseded" />
        </div>

        <div class="d1-checkbox-grid">
          <FormCheckbox v-model="form.requires_evidence" label="Requires Evidence" description="Needs attached file to finalize" :disabled="isSuperseded" />
          <FormCheckbox v-model="form.is_proxy" label="Proxy Measure" description="Stands in for an indirect outcome" :disabled="isSuperseded" />
          <FormCheckbox v-model="form.is_diagnostic" label="Diagnostic Only" description="Monitored only, never weighted" :disabled="isSuperseded" />
          <FormCheckbox v-model="form.is_shared" label="Shared Measure" description="Available to sibling entities" :disabled="isSuperseded" />
        </div>

        <div v-if="form.is_proxy" class="d1-form-grid">
          <FormSelect v-model="form.proxy_for_measure_id" label="Proxy For" placeholder="Select Measure" :options="proxyMeasureOptions" clearable :disabled="isSuperseded" />
          <FormInput v-model="form.proxy_note" label="Proxy Rationale" class="d1-span-2" :disabled="isSuperseded" />
        </div>
      </section>

      <BaseCollapsible title="Description" chevronPosition="inline" :default-open="false" radius="lg">
        <FormRichText v-model="form.description" placeholder="" :max-length="5000" :disabled="isSuperseded" />
      </BaseCollapsible>

      <BaseCollapsible v-if="isEditMode" title="Change Reason" chevronPosition="inline" :default-open="false" radius="lg">
        <FormRichText v-model="form.change_reason" placeholder="" :max-length="5000" :disabled="isSuperseded" />
      </BaseCollapsible>
    </template>

    <!-- TAB 2: SCORING & FORMULA -->
    <template v-else-if="activeTab === 'scoring'">
      <section class="d1-card">
        <div class="d1-form-grid">
          <FormSelect v-model="form.scoring_method" label="Scoring Method" placeholder="Select Method" :options="scoringMethodOptions" required :error="fieldErrors.scoring_method" data-problem="scoring_method" :disabled="isSuperseded" @update:modelValue="clearError('scoring_method')" />
          <FormSelect v-model="form.aggregation" label="Aggregation" placeholder="Select Method" :options="aggregationOptions" required :error="fieldErrors.aggregation" data-problem="aggregation" :disabled="isSuperseded" @update:modelValue="clearError('aggregation')" />
          <FormSelect v-model="form.rating_scale_id" label="Rating Scale" placeholder="Select Scale" :options="ratingScaleOptions" clearable :disabled="isSuperseded" />
          <FormInput v-model="form.score_floor_percent" type="number" label="Score Floor (%)" :disabled="isSuperseded" />
          <FormInput v-model="form.score_cap_percent" type="number" label="Score Cap (%)" :disabled="isSuperseded" />
          <FormInput v-model="form.kpi_id" label="Report KPI Code" :disabled="isSuperseded" />
          <FormInput v-if="form.polarity === 'within_range'" v-model="form.range_min" type="number" label="Range Minimum" :disabled="isSuperseded" />
          <FormInput v-if="form.polarity === 'within_range'" v-model="form.range_max" type="number" label="Range Maximum" :disabled="isSuperseded" />
          <FormInput v-model="form.tolerance_value" type="number" label="Tolerance (Own Unit)" :disabled="isSuperseded" />
          <FormInput v-model="form.tolerance_percent" type="number" label="Tolerance (%)" :disabled="isSuperseded" />
          <FormInput v-model="form.yellow_below_percent" type="number" label="Yellow Below (%)" :disabled="isSuperseded" />
          <FormInput v-model="form.red_below_percent" type="number" label="Red Below (%)" :disabled="isSuperseded" />
          <FormInput v-model="form.formula" label="Machine Formula" class="d1-span-full" :disabled="isSuperseded" />
        </div>
      </section>

      <BaseCollapsible title="Formula in Words" chevronPosition="inline" :default-open="false" radius="lg">
        <FormRichText v-model="form.formula_text" placeholder="" :max-length="5000" :disabled="isSuperseded" />
      </BaseCollapsible>
    </template>

    <!-- TAB 3: COLLECTION & QUALITY -->
    <template v-else-if="activeTab === 'collection'">
      <section class="d1-card">
        <div class="d1-form-grid">
          <FormInput v-model="form.data_source" label="Data Source" :disabled="isSuperseded" />
          <FormSelect v-model="form.collection_method" label="Collection Method" placeholder="Select Method" :options="collectionMethodOptions" clearable :disabled="isSuperseded" />
          <FormSelect v-model="form.data_quality" label="Data Quality" placeholder="Select Quality" :options="dataQualityOptions" clearable :disabled="isSuperseded" />
          <FormInput v-model="form.availability_lag_days" type="number" label="Availability Lag (Days)" :disabled="isSuperseded" />
          <FormInput v-if="form.requires_evidence" v-model="form.evidence_threshold_percent" type="number" label="Evidence Threshold (%)" :disabled="isSuperseded" />
        </div>
      </section>

      <BaseCollapsible title="Means of Verification" chevronPosition="inline" :default-open="false" radius="lg">
        <FormRichText v-model="form.means_of_verification" placeholder="" :max-length="5000" :disabled="isSuperseded" />
      </BaseCollapsible>

      <BaseCollapsible title="Collection Instruction" chevronPosition="inline" :default-open="false" radius="lg">
        <FormRichText v-model="form.collection_instruction" placeholder="" :max-length="5000" :disabled="isSuperseded" />
      </BaseCollapsible>
    </template>

    <!-- TAB 4: ACCOUNTABILITY CHAIN -->
    <template v-else>
      <BaseAlert
        v-if="validatorCount > 1 || verifierCount > 1"
        type="subtle"
        status="warning"
        title="Duplicate governance role detected"
        description="A measure may have at most one current validator and one current verifier. Multiple collectors are allowed."
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">Rule Check</BaseBadge>
        </template>
      </BaseAlert>

      <section class="d1-card" data-problem="accountability">
        <div class="d1-section-header">
          <div>
            <h2 class="d1-section-title">Default Accountability Chain</h2>
            <p class="d1-section-desc">Assign owner, collectors, validator, and verifier roles using a person, position, unit, committee, or rule.</p>
          </div>
          <div class="d1-stat-box">
            <span class="d1-stat-label">Roles</span>
            <span class="d1-stat-value">{{ accountabilityRows.length }}</span>
          </div>
        </div>
        <DynamicSubTable
          v-model="accountabilityRows"
          :columns="accountabilityCols"
          entityName="Role"
          entityNamePlural="Roles"
          :newRowFactory="() => makeEmptyAccountability(accountabilityRows.length + 1)"
        >
          <template #cell-holder="{ row, index }">
            <FormSelect
              v-model="row[holderKeyOf(row)]"
              variant="cell"
              placeholder="Select Holder"
              :options="holderOptions[row.holder_type] ?? []"
              :searchable="true"
              :disabled="!row.holder_type"
              :teleport="true"
              :data-cell-row="index"
              data-cell-key="holder"
            />
          </template>
          <template #expand-modal="{ row }">
            <div class="d1-modal-grid">
              <FormSelect v-model="row.role" label="Role" placeholder="Select Role" :options="accountabilityRoleOptions" :teleport="true" required />
              <FormSelect v-model="row.holder_type" label="Holder Type" placeholder="Select Type" :options="holderTypeOptions" :teleport="true" required />
              <FormSelect v-if="row.holder_type === 'employee'" v-model="row.employee_id" label="Employee" placeholder="Select Employee" :options="employeeOptions" :teleport="true" required class="d1-span-2" />
              <FormSelect v-else-if="row.holder_type === 'job_position'" v-model="row.job_position_id" label="Job Position" placeholder="Select Position" :options="positionOptions" :teleport="true" required class="d1-span-2" />
              <FormSelect v-else-if="row.holder_type === 'organization_unit'" v-model="row.organization_unit_id" label="Organization Unit" placeholder="Select Unit" :options="unitOptions" :teleport="true" required class="d1-span-2" />
              <FormSelect v-else-if="row.holder_type === 'committee'" v-model="row.committee_id" label="Committee" placeholder="Select Committee" :options="committeeOptions" :teleport="true" required class="d1-span-2" />
              <template v-else>
                <FormSelect v-model="row.holder_rule" label="Holder Rule" placeholder="Select Rule" :options="holderRuleOptions" :teleport="true" required />
                <FormSelect v-if="row.holder_rule === 'ancestor_level_head'" v-model="row.holder_scorecard_level_id" label="Ancestor Tier" placeholder="Select Tier" :options="scorecardLevelOptions" :teleport="true" clearable />
              </template>
              <FormInput v-model="row.order" type="number" label="Chain Order" />
              <FormSelect v-model="row.state" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" />
              <FormInput v-model="row.effective_from" type="date" label="Effective From" />
              <FormInput v-model="row.effective_to" type="date" label="Effective To" />
              <FormCheckbox v-model="row.requires_signoff" label="Requires Sign-off" description="Must sign the result before it counts" />
              <FormCheckbox v-model="row.is_required" label="Required Holder" description="Missing holder blocks finalization" />
            </div>
          </template>
        </DynamicSubTable>
      </section>
    </template>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
