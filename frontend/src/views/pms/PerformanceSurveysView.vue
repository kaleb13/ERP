<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  Eye, Plus, Power, Trash2, ArrowUp, ArrowDown, MoreVertical, Edit2,
  CheckCircle2, ClipboardList, Lock, Play
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import { entityName, findPeriod, getPeriods } from './evaluationSharedData';
import {
  createSurvey,
  deleteSurveys,
  emptySurveyForm,
  findCriteriaSet,
  getSurveyCriteriaSetOptions,
  getSurveyGroupOptions,
  getSurveyPeriodOptions,
  getSurveyUnitOptions,
  moveSurveyTo,
  nextSurveyState,
  performanceSurveysStore,
  surveyConductorLabel,
  surveyEntityOptions,
  surveyGroupLabel,
  surveyScopeLabel,
  surveyStateColor,
  surveyStateLabel,
  surveyStateOptions,
  validateSurveyForm,
  type PerformanceSurvey,
  type SurveyState
} from './performanceSurveyData';
import { recordPmsActivityChange, removePmsRecordActivityLogs } from './pmsActivityLogData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();
const search = ref('');
const filterPeriod = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('code');
const sortOrder = ref<'asc' | 'desc'>('desc');
const page = ref(1);
const perPage = ref(10);
const selectedIds = ref<number[]>([]);

const columns = ref<ColumnDef[]>([
  { key: 'name', label: 'Survey', visible: true, sortable: true, hideable: false },
  { key: 'period', label: 'Period', visible: true, sortable: true },
  { key: 'criteria_set', label: 'Criteria Set', visible: true, sortable: true },
  { key: 'responses', label: 'Responses', visible: true, sortable: true },
  { key: 'score', label: 'Score', visible: true, sortable: true },
  { key: 'survey_state', label: 'Status', visible: true, sortable: true },
  { key: 'scope', label: 'Scope', visible: false, sortable: true },
  { key: 'entity', label: 'Entity', visible: false, sortable: true },
  { key: 'group', label: 'Group', visible: false, sortable: true },
  { key: 'conducted_by', label: 'Conducted By', visible: false, sortable: true },
  { key: 'opens_at', label: 'Opens', visible: false, sortable: true },
  { key: 'closes_at', label: 'Closes', visible: false, sortable: true },
  { key: 'period_code', label: 'Period Code', visible: false, sortable: true },
  { key: 'criteria_code', label: 'Criteria Code', visible: false, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true }
]);

const visibleColumns = computed(() => columns.value.filter((column) => column.visible !== false));

const sortOptions: SortOption[] = [
  { key: 'code', label: 'Code' },
  { key: 'name', label: 'Survey' },
  { key: 'responses', label: 'Responses' },
  { key: 'score', label: 'Score' },
  { key: 'survey_state', label: 'Status' }
];

const metrics = computed(() => {
  const surveys = performanceSurveysStore.value;
  const inState = (state: SurveyState) => surveys.filter((survey) => survey.survey_state_lookup_value_id === state);
  const scores = inState('analysed').flatMap((survey) => (survey.result_score === null ? [] : [survey.result_score]));
  const open = inState('open');
  const answered = open.reduce((sum, survey) => sum + (survey.response_count ?? 0), 0);
  return {
    total: surveys.length,
    draft: inState('draft').length,
    open: open.length,
    openResponses: `${answered.toLocaleString()} ${answered === 1 ? 'response' : 'responses'} so far`,
    closed: inState('closed').length,
    analysed: inState('analysed').length,
    averageScore: scores.length
      ? `${(scores.reduce((sum, score) => sum + score, 0) / scores.length).toFixed(2)}% average score`
      : 'No scores yet'
  };
});

/** Single-line text shown in every plain column. */
function cellText(survey: PerformanceSurvey, key: string): string {
  const period = findPeriod(survey.performance_period_id);
  const criteriaSet = findCriteriaSet(survey.evaluation_criteria_set_id);
  switch (key) {
    case 'period': return period?.name ?? '—';
    case 'period_code': return period?.code ?? '—';
    case 'criteria_set': return criteriaSet?.name ?? '—';
    case 'criteria_code': return criteriaSet?.code ?? '—';
    case 'scope': return surveyScopeLabel(survey);
    case 'entity': return entityName(survey.entity_id);
    case 'group': return surveyGroupLabel(survey);
    case 'conducted_by': return surveyConductorLabel(survey);
    case 'opens_at': return formatDisplayDate(survey.opens_at);
    case 'closes_at': return formatDisplayDate(survey.closes_at);
    case 'responses': {
      if (survey.response_count === null) return '—';
      const count = survey.response_count.toLocaleString();
      return survey.population_size ? `${count} / ${survey.population_size.toLocaleString()}` : count;
    }
    case 'score': return survey.result_score !== null ? `${survey.result_score.toFixed(2)}%` : '—';
    default: return '—';
  }
}

const numericColumns = ['responses', 'score', 'opens_at', 'closes_at', 'period_code', 'criteria_code'];

function compareSurveys(a: PerformanceSurvey, b: PerformanceSurvey, key: string): number {
  const order = (survey: PerformanceSurvey) =>
    surveyStateOptions.findIndex((option) => option.value === survey.survey_state_lookup_value_id);
  switch (key) {
    case 'code': return a.code.localeCompare(b.code);
    case 'name': return a.name.localeCompare(b.name);
    case 'responses': return (a.response_count ?? -1) - (b.response_count ?? -1);
    case 'score': return (a.result_score ?? -1) - (b.result_score ?? -1);
    case 'survey_state': return order(a) - order(b);
    case 'state': return a.state.localeCompare(b.state);
    case 'opens_at':
    case 'closes_at': return (a[key] ?? '').localeCompare(b[key] ?? '');
    default: return cellText(a, key).localeCompare(cellText(b, key));
  }
}

const periodFilterOptions = computed(() => [
  { value: '', label: 'All Periods' },
  ...getPeriods().map((period) => ({ value: String(period.id), label: `${period.name} (${period.code})` }))
]);

const statusFilterOptions = [{ value: '', label: 'All Statuses' }, ...surveyStateOptions];

const stateFilterOptions = [
  { value: '', label: 'All States' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

const activeFilterCount = computed(() => [filterPeriod.value, filterStatus.value, filterState.value].filter((item) => !!item).length);

function clearFilters() {
  filterPeriod.value = '';
  filterStatus.value = '';
  filterState.value = '';
  page.value = 1;
}

const filteredSurveys = computed(() => {
  const query = search.value.trim().toLowerCase();
  const matches = performanceSurveysStore.value.filter((performanceSurvey) => {
    if (
      filterPeriod.value && String(performanceSurvey.performance_period_id) !== filterPeriod.value
      || filterStatus.value && performanceSurvey.survey_state_lookup_value_id !== filterStatus.value
      || filterState.value && performanceSurvey.state !== filterState.value
    ) {
      return false;
    }
    if (!query) {
      return true;
    }
    const criteriaSet = findCriteriaSet(performanceSurvey.evaluation_criteria_set_id);
    const period = findPeriod(performanceSurvey.performance_period_id);
    return (
      performanceSurvey.code.toLowerCase().includes(query)
      || performanceSurvey.name.toLowerCase().includes(query)
      || (criteriaSet?.name.toLowerCase().includes(query) ?? false)
      || (period?.code.toLowerCase().includes(query) ?? false)
      || surveyScopeLabel(performanceSurvey).toLowerCase().includes(query)
    );
  });
  const direction = sortOrder.value === 'asc' ? 1 : -1;
  return [...matches].sort((a, b) => compareSurveys(a, b, sortKey.value) * direction);
});

const pagedSurveys = computed(() => {
  const start = (page.value - 1) * perPage.value;
  return filteredSurveys.value.slice(start, start + perPage.value);
});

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
  pagedSurveys.value.length > 0
  && pagedSurveys.value.every((survey) => selectedIds.value.includes(survey.id))
);
const someSelected = computed(() =>
pagedSurveys.value.some((survey) => selectedIds.value.includes(survey.id)) && !allSelected.value
);

function toggleAll(checked: boolean) {
  const value = !!checked;
  const pageIds = pagedSurveys.value.map((survey) => survey.id);
  if (value) {
    const ids = new Set([...selectedIds.value, ...pageIds]);
    selectedIds.value = Array.from(ids);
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

const form = reactive(emptySurveyForm());

function clearErrors() {
  Object.keys(errors).forEach((key) => delete errors[key]);
}

function openCreate() {
  Object.assign(form, emptySurveyForm());
  clearErrors();
  showCreate.value = true;
}

const entityId = computed(() => Number(form.entity_id));
const periodOptions = computed(() => getSurveyPeriodOptions(entityId.value));
const criteriaSetOptions = computed(() => getSurveyCriteriaSetOptions(entityId.value));
const unitOptions = computed(() => getSurveyUnitOptions(entityId.value));
const groupOptions = computed(() => getSurveyGroupOptions(entityId.value));

function onEntityChange() {
  delete errors.entity_id;
  form.performance_period_id = '';
  form.evaluation_criteria_set_id = '';
  form.organization_unit_id = '';
  form.stakeholder_group_id = '';
}

function submitCreate() {
  clearErrors();
  Object.assign(errors, validateSurveyForm(form));
  if (Object.keys(errors).length > 0) return;
  const survey = createSurvey(form);
  recordPmsActivityChange({
    entityKind: 'performance_survey',
    recordId: survey.id,
    action: `created survey ${survey.code}`,
    category: 'edit'
  });
  showCreate.value = false;
  toast.success('Survey Created', `${survey.code} saved as Draft.`);
}

function expandCreate() {
  const query: Record<string, string> = {};
  for (const [key, value] of Object.entries(form)) {
    if (typeof value === 'string' && value.trim()) query[key] = value.trim();
  }
  showCreate.value = false;
  router.push({ path: '/pms/surveys/create', query });
}

function openStatus(survey: PerformanceSurvey, event: MouseEvent) {
  const current = survey.survey_state_lookup_value_id;
  const next = nextSurveyState(current);
  if (!next) {
    toast.info('Survey Frozen', `${survey.code} is already analysed.`);
    return;
  }
  openStatusModal({
    entityType: 'Survey',
    entityName: survey.code,
    current,
    options: surveyStateOptions
      .filter((option) => option.value === current || option.value === next)
      .map((option) => ({
        value: option.value,
        label: option.label,
        color: surveyStateColor(option.value),
        description: option.value === 'analysed' ? 'Freezes the response count and score.' : undefined
      })),
    anchorEl: event.currentTarget as HTMLElement,
    onApply: (value) => {
      if (value === current) return;
      const result = moveSurveyTo(survey, value as SurveyState);
      if (!result.ok) {
        toast.error('Status Not Changed', result.error ?? '');
        return;
      }
      const label = surveyStateLabel(survey.survey_state_lookup_value_id);
      recordPmsActivityChange({
        entityKind: 'performance_survey',
        recordId: survey.id,
        action: `changed survey status to ${label}`,
        category: 'status'
      });
      toast.success('Status Updated', `${survey.code} moved to ${label}.`);
    }
  });
}

function openState(survey: PerformanceSurvey, event: MouseEvent) {
  openStateModal({
    entityType: 'Survey',
    entityName: survey.code,
    current: survey.state,
    anchorEl: event.currentTarget as HTMLElement,
    onApply: ($event) => {
      survey.state = $event;
      recordPmsActivityChange({
        entityKind: 'performance_survey',
        recordId: survey.id,
        action: `changed record state to ${survey.state}`,
        category: 'status'
      });
    }
  });
}

async function toggleState(survey: PerformanceSurvey) {
  if (survey.state === 'active') {
    if (!await confirmDeactivate({ entityType: 'Survey', entityName: survey.name })) {
      return;
    }
    survey.state = 'inactive';
  } else {
    if (!await confirmActivate({ entityType: 'Survey', entityName: survey.name })) {
      return;
    }
    survey.state = 'active';
  }
  recordPmsActivityChange({
    entityKind: 'performance_survey',
    recordId: survey.id,
    action: `${survey.state === 'active' ? 'activated' : 'deactivated'} survey ${survey.code}`,
    category: 'status'
  });
}

async function deleteSurvey(survey: PerformanceSurvey) {
  if (survey.survey_state_lookup_value_id === 'analysed') {
    toast.error('Frozen Survey', 'Analysed surveys carry frozen scores and cannot be deleted.');
    return;
  }
  if (!await confirmDelete({ entityType: 'Survey', entityName: `${survey.name} (${survey.code})` })) {
    return;
  }
  deleteSurveys([survey.id]);
  removePmsRecordActivityLogs('performance_survey', [survey.id]);
  selectedIds.value = selectedIds.value.filter((selectedId) => selectedId !== survey.id);
  toast.success('Survey Deleted', `${survey.code} removed.`);
}

async function deleteSelected() {
  const matches = performanceSurveysStore.value
    .filter((performanceSurvey) => selectedIds.value.includes(performanceSurvey.id) && performanceSurvey.survey_state_lookup_value_id !== 'analysed');
  if (matches.length === 0) {
    toast.warning('Cannot Delete Analysed Surveys', 'Selected surveys are frozen and cannot be deleted.');
    return;
  }
  if (!await confirmDelete({ entityType: 'Surveys', entityName: `${matches.length} selected survey(s)`, count: matches.length })) {
    return;
  }
  const ids = new Set(matches.map((match) => match.id));
  deleteSurveys([...ids]);
  removePmsRecordActivityLogs('performance_survey', ids);
  selectedIds.value = [];
  toast.success('Surveys Deleted', `${ids.size} survey(s) removed.`);
}

function rowActions(survey: PerformanceSurvey): DropdownMenuItem[] {
  const isLocked = survey.survey_state_lookup_value_id === 'analysed';
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => router.push(`/pms/surveys/${survey.id}`) },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: isLocked,
      onClick: () => router.push(`/pms/surveys/${survey.id}/edit`)
    },
    {
      key: 'add-response',
      label: 'Add Response',
      icon: Plus,
      disabled: survey.survey_state_lookup_value_id !== 'open',
      onClick: () => router.push(`/pms/surveys/${survey.id}?recordResponse=1`)
    },
    {
      key: 'toggle-state',
      label: survey.state === 'active' ? 'Deactivate' : 'Activate',
      icon: Power,
      tone: survey.state === 'active' ? 'warning' : 'success',
      onClick: () => toggleState(survey)
    },
    { key: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', disabled: isLocked, onClick: () => deleteSurvey(survey) }
  ];
}
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="[{ label: 'Performance Surveys' }]" :noMargin="true" />
    <div class="metrics-grid">
      <MetricCard
        label="Total Surveys"
        :value="metrics.total"
        :subtext="`${metrics.draft} in draft`"
        :icon="ClipboardList"
        :show-menu="false"
      />
      <MetricCard label="Open" :value="metrics.open" :subtext="metrics.openResponses" :icon="Play" :show-menu="false" />
      <MetricCard label="Closed" :value="metrics.closed" subtext="Awaiting analysis" :icon="Lock" :show-menu="false" />
      <MetricCard
        label="Analysed"
        :value="metrics.analysed"
        :subtext="metrics.averageScore"
        :icon="CheckCircle2"
        :show-menu="false"
      />
    </div>
    <AppDataTable
      title="Performance Surveys"
      subtitle="Stakeholder, customer and employee surveys scored against a criteria set and frozen once analysed."
      v-model:searchQuery="search"
      :columns="columns"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      v-model:currentPage="page"
      v-model:perPage="perPage"
      searchPlaceholder="Search survey..."
      :sortOptions="sortOptions"
      :totalEntries="filteredSurveys.length"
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
          Create Survey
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
          <FormSelect
            v-model="filterState"
            label="State"
            placeholder="Select State"
            :options="stateFilterOptions"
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
                  <button type="button" class="th-sort-btn" @click="toggleSort('name')">
                    <span>Survey</span>
                    <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                    <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                  </button>
                </div>
              </th>
              <th v-for="column in visibleColumns.slice(1)" :key="column.key">
                <button type="button" class="th-sort-btn" @click="toggleSort(column.key)">
                  <span>{{ column.label }}</span>
                  <ArrowUp v-if="sortKey === column.key && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === column.key" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="pagedSurveys.length === 0">
              <td :colspan="visibleColumns.length + 3" class="td-empty">No performance surveys match your filters.</td>
            </tr>
            <tr
              v-for="(survey, rowIndex) in pagedSurveys"
              :key="survey.id"
              class="tr-clickable"
              :class="{ 'row-selected': selectedIds.includes(survey.id) }"
              @click="router.push(`/pms/surveys/${survey.id}`)"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox :model-value="selectedIds.includes(survey.id)" size="sm" :aria-label="`Select ${survey.code}`" @update:model-value="toggleOne(survey.id, Boolean($event))" />
              </td>
              <td class="td-row-num tabular-nums">{{ (page - 1) * perPage + rowIndex + 1 }}</td>
              <td class="td-lead">
                <div class="lead-cell-wrap">
                  <div>
                    <span class="cell-line cell-line--lead col-primary-title" :title="survey.name">{{ survey.name }}</span>
                    <span class="cell-line cell-line--lead col-secondary-desc tabular-nums" :title="survey.code">{{ survey.code }}</span>
                  </div>
                </div>
              </td>
              <template v-for="column in visibleColumns.slice(1)" :key="column.key">
                <td v-if="column.key === 'survey_state'" @click.stop>
                  <BaseBadge
                    :color="surveyStateColor(survey.survey_state_lookup_value_id)"
                    size="sm"
                    clickable
                    @click="openStatus(survey, $event)"
                  >
                    {{ surveyStateLabel(survey.survey_state_lookup_value_id) }}
                  </BaseBadge>
                </td>
                <td v-else-if="column.key === 'state'" @click.stop>
                  <BaseBadge
                    :color="survey.state === 'active' ? 'success' : 'gray'"
                    size="sm"
                    clickable
                    @click="openState(survey, $event)"
                  >
                    {{ survey.state === 'active' ? 'Active' : 'Inactive' }}
                  </BaseBadge>
                </td>
                <td v-else :class="{ 'tabular-nums': numericColumns.includes(column.key) }">
                  <span class="cell-line" :title="cellText(survey, column.key)">{{ cellText(survey, column.key) }}</span>
                </td>
              </template>
              <td class="td-actions" @click.stop>
                <BaseDropdownMenu :items="rowActions(survey)" align="right">
                  <template #trigger="{ toggle }">
                    <button type="button" class="btn-action-dots" aria-label="Survey actions" @click="toggle">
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
      :totalCount="filteredSurveys.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDeactivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @selectAll="selectedIds = filteredSurveys.map((item) => item.id)"
      @delete="deleteSelected"
      @close="selectedIds = []"
      @clear="selectedIds = []"
    />
    <QuickCreateModal
      v-model:show="showCreate"
      title="Create Survey"
      submitLabel="Save"
      :showExpand="true"
      @submit="submitCreate"
      @expand="expandCreate"
    >
      <div class="modal-grid-2">
        <FormEntitySelect
          v-model="form.entity_id"
          :options="surveyEntityOptions"
          @update:model-value="onEntityChange"
          label="Entity"
          placeholder="Select Entity"
          required
          :error="errors.entity_id"
        />
        <FormInput v-model="form.name" label="Title" required :error="errors.name" @update:model-value="delete errors.name" />
        <FormSelect
          v-model="form.performance_period_id"
          label="Period"
          placeholder="Select Period"
          required
          :options="periodOptions"
          :error="errors.performance_period_id"
          @update:model-value="delete errors.performance_period_id"
        />
        <FormSelect
          v-model="form.evaluation_criteria_set_id"
          label="Criteria Set"
          placeholder="Select Criteria"
          required
          :options="criteriaSetOptions"
          :error="errors.evaluation_criteria_set_id"
          @update:model-value="delete errors.evaluation_criteria_set_id"
        />
        <FormSelect
          v-model="form.organization_unit_id"
          label="Unit"
          placeholder="Select Unit"
          clearable
          :options="unitOptions"
          hint="Leave blank for the whole organisation."
        />
        <FormSelect
          v-model="form.stakeholder_group_id"
          label="Group"
          placeholder="Select Group"
          clearable
          :options="groupOptions"
        />
        <FormInput v-model="form.opens_at" type="date" label="Opens" @update:model-value="delete errors.closes_at" />
        <FormInput
          v-model="form.closes_at"
          type="date"
          label="Closes"
          :error="errors.closes_at"
          @update:model-value="delete errors.closes_at"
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

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 1120px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metrics-grid {
    grid-template-columns: 1fr;
  }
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

.cell-line {
  display: block;
  max-width: var(--cell-line-max, 220px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cell-line--lead {
  --cell-line-max: 260px;
}

.tr-clickable {
  cursor: pointer;
}

.td-empty {
  padding: 32px 24px !important;
  color: var(--alias-color-text-tertiary) !important;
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
</style>
