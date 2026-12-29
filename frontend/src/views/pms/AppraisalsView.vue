<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Eye, Plus, Trash2, ArrowUp, ArrowDown, MoreVertical, Edit2 } from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { openAppraisalStatusMenu } from './evaluationStatusMenus';
import { useToast } from '../../composables/useToast';
import {
  appraisalStateOptions,
  appraisalsStore,
  getFinalScore,
  isDuplicateAppraisal,
  nextAppraisalId,
  nextAppraisalCode,
  basisFromTreatment,
  seedAppraisalComponents,
  removeAppraisal,
  getAppraisalPeriodOptions,
  getAppraisalEmployeeOptions,
  getAppraisalSchemeOptions,
  isAppraisalOptionListed,
  appraisalSubjectOfScheme,
  evaluationBasisColor,
  evaluationBasisLabel,
  appraisalStateColor,
  appraisalStateLabel,
  appraisalSubjectOptions,
  type AppraisalSubject,
  type Appraisal
} from './appraisalData';
import {
  summariseAppliedCases,
  isEvaluationWindowClosed,
  getActiveExtensions,
  exceptionEntityOptions
} from './evaluationExceptionData';
import {
  getPeriods,
  currentEmployeeId,
  findEmployee,
  findUnit,
  getEmployees,
  findPeriod,
  getFrameworkPolicy,
  findLegacyBatch,
  findRatingLevel
} from './evaluationSharedData';
import { removePmsRecordActivityLogs } from './pmsActivityLogData';
import { getAppraisalDeleteBlocker, getAppraisalLockInfo } from './pmsReferenceGuards';
import { scorecardsStore } from './scorecardData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete } = useConfirmDelete();
const search = ref('');
const filterPeriod = ref('');
const filterStatus = ref('');
const sortKey = ref('code');
const sortOrder = ref<'asc' | 'desc'>('desc');
const page = ref(1);
const perPage = ref(10);
const selectedIds = ref<number[]>([]);

const columns = ref<ColumnDef[]>([
  { key: 'appraisal', label: 'Appraisal', visible: true, sortable: true, hideable: false },
  { key: 'employee', label: 'Employee', visible: true, sortable: false },
  { key: 'period', label: 'Period', visible: true, sortable: false },
  { key: 'basis', label: 'Basis', visible: true, sortable: false },
  { key: 'plan', label: 'Plan', visible: true, sortable: true },
  { key: 'criteria', label: 'Criteria', visible: false, sortable: true },
  { key: 'final_score', label: 'Final Score', visible: true, sortable: true },
  { key: 'band', label: 'Rating Level', visible: true, sortable: false },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'code', label: 'Code' },
  { key: 'plan', label: 'Plan Score' },
  { key: 'final_score', label: 'Final Score' },
  { key: 'status', label: 'Status' }
];

const periodFilterOptions = computed(() => [
  { value: '', label: 'All Periods' },
  ...getPeriods().map((period) => ({ value: String(period.id), label: `${period.name} (${period.code})` }))
]);

const statusFilterOptions = [{ value: '', label: 'All Statuses' }, ...appraisalStateOptions];
const activeFilterCount = computed(() => [filterPeriod.value, filterStatus.value].filter(Boolean).length);

function clearFilters() {
  filterPeriod.value = '';
  filterStatus.value = '';
  page.value = 1;
}

const filteredAppraisals = computed(() => {
  const query = search.value.trim().toLowerCase();
  const matches = appraisalsStore.value.filter((appraisal) => {
    if (
      filterPeriod.value && String(appraisal.performance_period_id) !== filterPeriod.value
      || filterStatus.value && appraisal.appraisal_state_lookup_value_id !== filterStatus.value
    ) {
      return false;
    }
    if (!query) {
      return true;
    }
    const employee = findEmployee(appraisal.employee_id);
    const unit = findUnit(appraisal.organization_unit_id);
    return (
      appraisal.code.toLowerCase().includes(query)
      || (employee?.name.toLowerCase().includes(query) ?? false)
      || (employee?.code.toLowerCase().includes(query) ?? false)
      || (unit?.name.toLowerCase().includes(query) ?? false)
    );
  });
  const direction = sortOrder.value === 'asc' ? 1 : -1;
  return [...matches]
    .sort((a, b) => sortKey.value === 'plan' ? ((a.plan_score ?? -1) - (b.plan_score ?? -1)) * direction : sortKey.value === 'final_score' ? ((getFinalScore(a) ?? -1) - (getFinalScore(b) ?? -1)) * direction : sortKey.value === 'status' ? a.appraisal_state_lookup_value_id.localeCompare(b.appraisal_state_lookup_value_id) * direction : a.code.localeCompare(b.code) * direction);
});

const pagedAppraisals = computed(() => {
  const start = (page.value - 1) * perPage.value;
  return filteredAppraisals.value.slice(start, start + perPage.value);
});

const isColumnVisible = (key: string) =>
  columns.value.find((column) => column.key === key)?.visible !== false;

function toggleColumn(key: string) {
  const column = columns.value.find((item) => item.key === key);
  if (column && column.hideable !== false) column.visible = !column.visible;
}

function toggleSort(key: string) {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
}

const allSelected = computed(() =>
  pagedAppraisals.value.length > 0
  && pagedAppraisals.value.every((appraisal) => selectedIds.value.includes(appraisal.id))
);
const someSelected = computed(() =>
  pagedAppraisals.value.some((appraisal) => selectedIds.value.includes(appraisal.id))
  && !allSelected.value
);

function toggleAll(checked: boolean) {
  const pageIds = pagedAppraisals.value.map((appraisal) => appraisal.id);
  if (checked) {
    selectedIds.value = Array.from(new Set([...selectedIds.value, ...pageIds]));
  } else {
    selectedIds.value = selectedIds.value.filter((selectedId) => !pageIds.includes(selectedId));
  }
}

function toggleOne(id: number, checked: boolean) {
  if (checked) {
    if (!selectedIds.value.includes(id)) {
      selectedIds.value.push(id);
    }
  } else {
    selectedIds.value = selectedIds.value.filter((selectedId) => selectedId !== id);
  }
}

const showCreate = ref(false);
const errors = reactive<Record<string, string>>({});

const form = reactive({
  entity_id: '',
  performance_period_id: '',
  employee_id: '',
  subject_lookup_value_id: 'employee',
  evaluation_scheme_id: '',
  appraiser_employee_id: ''
});

function openCreate() {
  form.entity_id = '';
  form.performance_period_id = '';
  form.employee_id = '';
  form.subject_lookup_value_id = 'employee';
  form.evaluation_scheme_id = '';
  form.appraiser_employee_id = '';
  Object.keys(errors).forEach((key) => delete errors[key]);
  showCreate.value = true;
}

const periodOptions = computed(() => getAppraisalPeriodOptions(form.entity_id));
const employeeOptions = computed(() => getAppraisalEmployeeOptions(form.entity_id));
const schemeOptions = computed(() => getAppraisalSchemeOptions(form.entity_id, form.subject_lookup_value_id));

/** Drops selections the new entity or subject no longer offers. */
function clearUnlisted() {
  if (!isAppraisalOptionListed(periodOptions.value, form.performance_period_id)) form.performance_period_id = '';
  if (!isAppraisalOptionListed(employeeOptions.value, form.employee_id)) form.employee_id = '';
  if (!isAppraisalOptionListed(employeeOptions.value, form.appraiser_employee_id)) form.appraiser_employee_id = '';
  if (!isAppraisalOptionListed(schemeOptions.value, form.evaluation_scheme_id)) form.evaluation_scheme_id = '';
}
watch(() => [form.entity_id, form.subject_lookup_value_id], clearUnlisted);
watch(form, () => {
  if (form.entity_id) delete errors.entity_id;
  if (form.performance_period_id) delete errors.period;
  if (form.employee_id && errors.employee === 'Employee is required.') delete errors.employee;
  if (form.evaluation_scheme_id) delete errors.scheme;
});

function onEmployeeChange(selectedId: string|number|null) {
  const selectedId2 = Number(selectedId);
  // The scheme and appraiser belong to the previous employee's scorecard.
  form.evaluation_scheme_id = '';
  form.appraiser_employee_id = '';
  if (!selectedId2) {
    return;
  }
  const scorecard = scorecardsStore.value
    .find((scorecard) => scorecard.employee_id === selectedId2
      && (!form.performance_period_id || scorecard.performance_period_id === Number(form.performance_period_id)));
  if (scorecard) {
    // The scorecard's scheme decides whether this is an employee or a unit-leader appraisal.
    const subject = appraisalSubjectOfScheme(scorecard.evaluation_scheme_id);
    if (scorecard.evaluation_scheme_id && subject) {
      form.subject_lookup_value_id = subject;
      form.evaluation_scheme_id = String(scorecard.evaluation_scheme_id);
    }
    if (scorecard.supervisor_employee_id) {
      form.appraiser_employee_id = String(scorecard.supervisor_employee_id);
    }
  }
}

function expandCreate() {
  const query: Record<string, string> = {};
  if (form.entity_id) {
    query.entity_id = String(form.entity_id);
  }
  if (form.performance_period_id) {
    query.performance_period_id = form.performance_period_id;
  }
  if (form.employee_id) {
    query.employee_id = form.employee_id;
  }
  if (form.subject_lookup_value_id) {
    query.subject_lookup_value_id = form.subject_lookup_value_id as AppraisalSubject;
  }
  if (form.evaluation_scheme_id) {
    query.evaluation_scheme_id = form.evaluation_scheme_id;
  }
  if (form.appraiser_employee_id) {
    query.appraiser_employee_id = form.appraiser_employee_id;
  }
  showCreate.value = false;
  router.push({ path: '/pms/appraisals/create', query });
}

function submitCreate() {
  Object.keys(errors).forEach((key) => delete errors[key]);
  if (!form.entity_id) {
    errors.entity_id = 'Entity is required.';
  }
  if (!form.performance_period_id) {
    errors.period = 'Period is required.';
  }
  if (!form.employee_id) {
    errors.employee = 'Employee is required.';
  }
  if (!form.evaluation_scheme_id) {
    errors.scheme = 'Scheme is required.';
  }
  if (Object.keys(errors).length > 0) {
    return;
  }
  const performancePeriodId = Number(form.performance_period_id);
  const employeeId = Number(form.employee_id);
  if (isDuplicateAppraisal(performancePeriodId, employeeId)) {
    errors.employee = 'An appraisal already exists for this employee in the selected period.';
    return;
  }
  const employee = findEmployee(employeeId);
  const period = findPeriod(performancePeriodId);
  const policy = getFrameworkPolicy(period?.performance_framework_id);
  const lastAppliedCase = summariseAppliedCases(employeeId, performancePeriodId).lastAppliedCase;
  // Service months come from an applied special case only; with none they are left empty.
  const serviceMonths = lastAppliedCase?.qualifying_service_months ?? null;
  const isWindowClosed = isEvaluationWindowClosed(performancePeriodId);
  const extensions =
    isWindowClosed
      ? getActiveExtensions(performancePeriodId, employee?.organization_unit_id, employeeId)
      : [];
  if (
    serviceMonths !== null && serviceMonths > 0 && serviceMonths < policy.min_service_months
    || lastAppliedCase?.treatment_lookup_value_id === 'carry_forward_previous'
    || isWindowClosed && extensions.length === 0
  ) {
    expandCreate();
    toast.info('Carry-Forward or Extension Required', 'Select the prior carried-forward appraisal or extension authorization on the full form.');
    return;
  }
  const scorecard = scorecardsStore.value
    .find((scorecard) => scorecard.employee_id === employeeId && scorecard.performance_period_id === performancePeriodId);
  if (!employee?.organization_unit_id) {
    errors.employee = 'This employee has no unit, so the appraisal cannot be placed.';
    return;
  }
  if (!period?.performance_framework_id) {
    errors.period = 'This period has no framework, so its result cannot be computed.';
    return;
  }
  if (!isAppraisalOptionListed(schemeOptions.value, form.evaluation_scheme_id)) {
    errors.scheme = 'This scheme does not fit the selected subject.';
    return;
  }
  const appraisalId = nextAppraisalId();
  const appraisalCode = nextAppraisalCode(performancePeriodId);
  const record: Appraisal = {
    id: appraisalId,
    uuid: `apr-${appraisalId}`,
    code: appraisalCode,
    entity_id: Number(form.entity_id),
    performance_period_id: performancePeriodId,
    employee_id: employeeId,
    scorecard_id: scorecard?.id ?? null,
    evaluation_scheme_id: Number(form.evaluation_scheme_id),
    subject_lookup_value_id: form.subject_lookup_value_id as AppraisalSubject,
    organization_unit_id: employee.organization_unit_id,
    job_position_id: employee?.job_position_id ?? null,
    job_grade_id: null,
    appraiser_employee_id: form.appraiser_employee_id ? Number(form.appraiser_employee_id) : scorecard?.supervisor_employee_id ?? null,
    appraisal_state_lookup_value_id: 'not_started',
    evaluation_basis_lookup_value_id: lastAppliedCase ? basisFromTreatment(lastAppliedCase.treatment_lookup_value_id) : 'normal',
    months_in_service: serviceMonths,
    carried_from_appraisal_id: null,
    external_result_note: null,
    plan_score: null,
    criteria_score: null,
    total_score: null,
    calibrated_score: null,
    appraisal_calibration_id: null,
    calibration_note: null,
    rating_level_id: null,
    improvement_note: null,
    appraiser_summary: null,
    employee_agreement_lookup_value_id: null,
    exceptional_accomplishments: null,
    employee_comment: null,
    disagreement_reason: null,
    employee_signed_at: null,
    appraiser_signed_at: null,
    approved_by_employee_id: null,
    approved_at: null,
    evaluation_extension_request_id: extensions[0]?.id ?? null,
    performance_special_case_id: lastAppliedCase?.id ?? null,
    performance_framework_id: period.performance_framework_id,
    performance_form_template_id: scorecard?.performance_form_template_id ?? null,
    is_distribution_exception: false,
    distribution_exception_reason: null,
    distribution_exception_approved_by_employee_id: null,
    distribution_exception_approved_at: null,
    legacy_import_batch_id: null,
    workflow_id: null,
    signed_sheet_attachments: [],
    user_id: currentEmployeeId.value,
    state: 'active'
  };
  appraisalsStore.value.unshift(record);
  seedAppraisalComponents(record);
  showCreate.value = false;
  toast.success('Appraisal Initialized', `${appraisalCode} created.`);
}

async function deleteAppraisal(appraisal: Appraisal) {
  const blocker = getAppraisalDeleteBlocker(appraisal.id);
  if (blocker) {
    toast.error(`Cannot Delete ${appraisal.code}`, blocker);
    return;
  }
  if (await confirmDelete({ entityType: 'Appraisal', entityName: appraisal.code })) {
    removeAppraisal(appraisal.id);
    removePmsRecordActivityLogs('appraisal', [appraisal.id]);
    selectedIds.value = selectedIds.value.filter((selectedId) => selectedId !== appraisal.id);
    toast.success('Appraisal Deleted', `${appraisal.code} removed.`);
  }
}

async function deleteSelected() {
  const selected = appraisalsStore.value.filter((appraisal) => selectedIds.value.includes(appraisal.id));
  const blocked = selected.filter((appraisal) => getAppraisalDeleteBlocker(appraisal.id));
  if (blocked.length > 0) {
    toast.error(
      'Cannot Delete Selected Appraisals',
      blocked.length === 1
        ? `${blocked[0].code}: ${getAppraisalDeleteBlocker(blocked[0].id)}`
        : `${blocked.map((item) => item.code).join(', ')} are signed, imported or used elsewhere. Deselect them and try again.`
    );
    return;
  }
  if (!selected.length) return;
  if (!await confirmDelete({ entityType: 'Appraisals', entityName: `${selected.length} selected appraisal(s)`, count: selected.length })) {
    return;
  }
  const ids = new Set(selected.map((match) => match.id));
  ids.forEach((id) => removeAppraisal(id));
  removePmsRecordActivityLogs('appraisal', ids);
  selectedIds.value = [];
  toast.success('Appraisals Deleted', `${ids.size} appraisal(s) removed.`);
}

function editAppraisal(appraisal: Appraisal) {
  const lock = getAppraisalLockInfo(appraisal.id);
  if (lock.locked) {
    toast.error(`Cannot Edit ${appraisal.code}`, lock.reason);
    return;
  }
  router.push(`/pms/appraisals/${appraisal.id}/edit`);
}

function rowActions(appraisal: Appraisal): DropdownMenuItem[] {
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => router.push(`/pms/appraisals/${appraisal.id}`) },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => editAppraisal(appraisal)
    },
    {
      key: 'add-finding',
      label: 'Add Finding',
      icon: Plus,
      onClick: () => router.push(`/pms/appraisals/${appraisal.id}?tab=findings&addFinding=1`)
    },
    { key: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', onClick: () => deleteAppraisal(appraisal) }
  ];
}
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="[{ label: 'Appraisals' }]" :noMargin="true" />
    <AppDataTable
      title="Appraisals"
      subtitle="Employee and unit-leader appraisals with plan, criteria and final scores per period."
      v-model:searchQuery="search"
      :columns="columns"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      v-model:currentPage="page"
      v-model:perPage="perPage"
      searchPlaceholder="Search appraisal..."
      :sortOptions="sortOptions"
      :totalEntries="filteredAppraisals.length"
      :filterCount="activeFilterCount"
      :showSort="true"
      cellDensity="compact"
      headerColor="gray"
      @toggleColumn="toggleColumn"
      @resetFilter="clearFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="openCreate">
          <template #icon-left><Plus :size="15" /></template>
          Create Appraisal
        </AppButton>
      </template>
      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterPeriod"
            label="Period"
            placeholder="Select Period"
            :options="periodFilterOptions"
            :clearable="true"
            :teleport="true"
            @update:model-value="page = 1"
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="Select Status"
            :options="statusFilterOptions"
            :clearable="true"
            :teleport="true"
            @update:model-value="page = 1"
          />
        </div>
        <div v-if="activeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="secondary-gray" size="sm" @click="clearFilters">Reset Filters</AppButton>
        </div>
      </template>
      <template #default>
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox :model-value="allSelected" :indeterminate="someSelected" size="sm" aria-label="Select all rows on page" @update:model-value="(checked) => toggleAll(Boolean(checked))" />
              </th>
              <th class="th-row-num">#</th>
              <th class="th-lead">
                <div class="lead-cell-wrap">
                  <button type="button" class="th-sort-btn" @click="toggleSort('code')">
                    <span>Appraisal</span>
                    <ArrowUp v-if="sortKey === 'code' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                    <ArrowDown v-else-if="sortKey === 'code' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                  </button>
                </div>
              </th>
              <th v-if="isColumnVisible('employee')">Employee</th>
              <th v-if="isColumnVisible('period')">Period</th>
              <th v-if="isColumnVisible('basis')">Basis</th>
              <th v-if="isColumnVisible('plan')">
                <button type="button" class="th-sort-btn" @click="toggleSort('plan')">
                  <span>Plan</span>
                  <ArrowUp v-if="sortKey === 'plan' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'plan' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColumnVisible('criteria')">Criteria</th>
              <th v-if="isColumnVisible('final_score')">
                <button type="button" class="th-sort-btn" @click="toggleSort('final_score')">
                  <span>Final Score</span>
                  <ArrowUp v-if="sortKey === 'final_score' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'final_score' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColumnVisible('band')">Rating Level</th>
              <th v-if="isColumnVisible('status')">
                <button type="button" class="th-sort-btn" @click="toggleSort('status')">
                  <span>Status</span>
                  <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="pagedAppraisals.length === 0">
              <td colspan="12" class="td-empty">No appraisals match your filters.</td>
            </tr>
            <tr
              v-for="(appraisal, rowIndex) in pagedAppraisals"
              :key="appraisal.id"
              class="tr-clickable"
              :class="{ 'row-selected': selectedIds.includes(appraisal.id) }"
              @click="router.push(`/pms/appraisals/${appraisal.id}`)"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox :model-value="selectedIds.includes(appraisal.id)" size="sm" :aria-label="`Select ${appraisal.code}`" @update:model-value="toggleOne(appraisal.id, Boolean($event))" />
              </td>
              <td class="td-row-num tabular-nums">{{ (page - 1) * perPage + rowIndex + 1 }}</td>
              <td class="td-lead">
                <div class="lead-cell-wrap">
                  <div class="cell-stack">
                    <span class="cell-primary tabular-nums">{{ appraisal.code }}</span>
                    <span class="cell-sub">
                      {{ appraisal.subject_lookup_value_id === 'unit_leader' ? 'Unit Leader' : 'Employee' }}
                      <template v-if="appraisal.legacy_import_batch_id">
                        · {{ findLegacyBatch(appraisal.legacy_import_batch_id)?.code || 'Legacy' }}
                      </template>
                    </span>
                  </div>
                </div>
              </td>
              <td v-if="isColumnVisible('employee')">
                <div class="cell-stack">
                  <span class="cell-primary">{{ findEmployee(appraisal.employee_id)?.name || '—' }}</span>
                  <span class="cell-sub">{{ findUnit(appraisal.organization_unit_id)?.name || '' }}</span>
                </div>
              </td>
              <td v-if="isColumnVisible('period')">
                <span class="cell-primary tabular-nums">
                  {{ findPeriod(appraisal.performance_period_id)?.code || '—' }}
                </span>
              </td>
              <td v-if="isColumnVisible('basis')">
                <BaseBadge
                  :color="evaluationBasisColor(appraisal.evaluation_basis_lookup_value_id)"
                  size="sm"
                >
                  {{ evaluationBasisLabel(appraisal.evaluation_basis_lookup_value_id) }}
                </BaseBadge>
              </td>
              <td v-if="isColumnVisible('plan')" class="tabular-nums">
                {{ appraisal.plan_score !== null ? `${appraisal.plan_score.toFixed(2)}%` : '—' }}
              </td>
              <td v-if="isColumnVisible('criteria')" class="tabular-nums">
                {{ appraisal.criteria_score !== null ? `${appraisal.criteria_score.toFixed(2)}%` : '—' }}
              </td>
              <td v-if="isColumnVisible('final_score')" class="tabular-nums">
                <div class="cell-stack">
                  <span class="cell-primary">
                    {{ getFinalScore(appraisal) !== null ? `${getFinalScore(appraisal)?.toFixed(2)}%` : '—' }}
                  </span>
                  <span
                    v-if="appraisal.calibrated_score !== null && appraisal.total_score !== null"
                    class="cell-sub"
                  >
                    Before: {{ appraisal.total_score.toFixed(2) }}%
                  </span>
                </div>
              </td>
              <td v-if="isColumnVisible('band')">
                <BaseBadge v-if="appraisal.rating_level_id" color="indigo" size="sm">
                  {{ findRatingLevel(appraisal.rating_level_id)?.name || '—' }}
                </BaseBadge>
                <span v-else class="cell-sub">—</span>
              </td>
              <td v-if="isColumnVisible('status')">
                <BaseBadge
                  clickable
                  title="Click to change status"
                  @click.stop="openAppraisalStatusMenu(appraisal, router)"
                  :color="appraisalStateColor(appraisal.appraisal_state_lookup_value_id)"
                  size="sm"
                >
                  {{ appraisalStateLabel(appraisal.appraisal_state_lookup_value_id) }}
                </BaseBadge>
              </td>
              <td class="td-actions" @click.stop>
                <BaseDropdownMenu :items="rowActions(appraisal)" align="right">
                  <template #trigger="{ toggle }">
                    <button type="button" class="btn-action-dots" aria-label="Appraisal actions" @click="toggle">
                      <MoreVertical :size="18" />
                    </button>
                  </template>
                </BaseDropdownMenu>
              </td>
            </tr>
          </tbody>
        </table>
      </template>
    </AppDataTable>
    <TableFloatingBar
      :show="selectedIds.length > 0"
      :selectedCount="selectedIds.length"
      :totalCount="filteredAppraisals.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDeactivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @selectAll="selectedIds = filteredAppraisals.map((item) => item.id)"
      @delete="deleteSelected"
      @close="selectedIds = []"
      @clear="selectedIds = []"
    />
    <QuickCreateModal
      v-model:show="showCreate"
      title="Create Appraisal"
      submitLabel="Save"
      :showExpand="true"
      @submit="submitCreate"
      @expand="expandCreate"
    >
      <div class="modal-grid-2">
        <FormEntitySelect
          v-model="form.entity_id"
          label="Entity"
          placeholder="Select Entity"
          required
          :options="exceptionEntityOptions"
          :error="errors.entity_id"
        />
        <FormSelect
          v-model="form.performance_period_id"
          label="Period"
          placeholder="Select Period"
          required
          :options="periodOptions"
          :error="errors.period"
        />
        <FormSelect
          v-model="form.employee_id"
          @update:model-value="onEmployeeChange"
          label="Employee"
          placeholder="Select Employee"
          required
          :options="employeeOptions"
          :error="errors.employee"
        />
        <FormSelect
          v-model="form.subject_lookup_value_id"
          label="Subject"
          placeholder="Select Subject"
          required
          :options="appraisalSubjectOptions"
        />
        <FormSelect
          v-model="form.evaluation_scheme_id"
          label="Scheme"
          placeholder="Select Scheme"
          required
          :options="schemeOptions"
          :error="errors.scheme"
        />
        <FormSelect
          v-model="form.appraiser_employee_id"
          label="Appraiser"
          placeholder="Select Appraiser"
          clearable
          :options="employeeOptions"
        />
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.list-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
}

.lead-cell-wrap {
  display: inline-flex;
  align-items: center;
  gap: 12px;
}

.th-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

.th-sort-icon {
  color: var(--alias-color-icon-secondary);
}

.filter-panel-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 16px;
  width: 100%;
}

.filter-panel-footer {
  display: flex;
  justify-content: flex-end;
  width: 100%;
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-sm);
  font-weight: 500;
}

.cell-sub {
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-xs);
}

.tr-clickable {
  cursor: pointer;
}

.tr-clickable.row-selected td {
  background-color: var(--alias-color-background-primary);
}

.td-empty {
  text-align: left;
  padding: 32px 24px !important;
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-sm);
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 720px) {
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
/* Nine columns: tighter side padding keeps the table inside a 1366px laptop without scrolling. */
.erp-table thead th:not(.th-lead, .th-checkbox, .th-row-num),
.erp-table tbody td:not(.td-lead, .td-checkbox, .td-row-num) {
  padding-left: 10px !important;
  padding-right: 10px !important;
}

.erp-table .cell-stack,
.erp-table .tabular-nums,
.erp-table .cell-code {
  white-space: nowrap;
}
</style>
