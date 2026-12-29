<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Eye,
  ShieldCheck,
  Trash2,
  Plus,
  ArrowUp,
  ArrowDown,
  MoreVertical,
  Edit2
} from 'lucide-vue-next';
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
import { openEvaluationStatusMenu } from './evaluationStatusMenus';
import { useToast } from '../../composables/useToast';
import { isEvaluationWindowClosed, getActiveExtensions, exceptionEntityOptions } from './evaluationExceptionData';
import { getPeriods, findPeriod, findLegacyBatch, findRatingLevel, currentEmployeeId } from './evaluationSharedData';
import { removePmsRecordActivityLogs, recordPmsActivityChange } from './pmsActivityLogData';
import { getScorecardEvaluationLockInfo, getScorecardEvaluationDeleteBlocker } from './pmsReferenceGuards';
import {
  evaluationStateOptions,
  scorecardEvaluationsStore,
  describeSubject,
  findScorecard,
  isDuplicateEvaluation,
  getAgreementStatus,
  nextEvaluationId,
  nextEvaluationCode,
  isEmployeeScorecard,
  evaluationStateColor,
  evaluationStateLabel,
  removeEvaluation,
  getPendingComponents,
  getEvaluationScorecardOptions,
  getEvaluationPeriodOptions,
  getEvaluationSchemeOptions,
  isEvaluationOptionListed,
  type ScorecardEvaluation
} from './scorecardEvaluationData';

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
  { key: 'evaluation', label: 'Evaluation', visible: true, sortable: true, hideable: false },
  { key: 'subject', label: 'Subject', visible: true, sortable: false },
  { key: 'period', label: 'Period', visible: true, sortable: false },
  { key: 'plan_score', label: 'Plan Score', visible: true, sortable: true },
  { key: 'total_score', label: 'Total Score', visible: true, sortable: true },
  { key: 'band', label: 'Rating Level', visible: true, sortable: false },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'code', label: 'Code' },
  { key: 'plan_score', label: 'Plan Score' },
  { key: 'total_score', label: 'Total Score' },
  { key: 'status', label: 'Status' }
];

const periodFilterOptions = computed(() => [
  { value: '', label: 'All Periods' },
  ...getPeriods().map((period) => ({ value: String(period.id), label: `${period.name} (${period.code})` }))
]);

const statusFilterOptions = [{ value: '', label: 'All Statuses' }, ...evaluationStateOptions];
const activeFilterCount = computed(() => [filterPeriod.value, filterStatus.value].filter(Boolean).length);

function clearFilters() {
  filterPeriod.value = '';
  filterStatus.value = '';
  page.value = 1;
}

const filteredEvaluations = computed(() => {
  const query = search.value.trim().toLowerCase();
  const matches = scorecardEvaluationsStore.value.filter((scorecardEvaluation) => {
    if (
      filterPeriod.value && String(scorecardEvaluation.performance_period_id) !== filterPeriod.value
      || filterStatus.value && scorecardEvaluation.evaluation_state_lookup_value_id !== filterStatus.value
    ) {
      return false;
    }
    if (!query) {
      return true;
    }
    const subject = describeSubject(scorecardEvaluation);
    const scorecard = findScorecard(scorecardEvaluation.scorecard_id);
    return (
      scorecardEvaluation.code.toLowerCase().includes(query)
      || subject.subjectName.toLowerCase().includes(query)
      || (scorecard?.code.toLowerCase().includes(query) ?? false)
    );
  });
  const direction = sortOrder.value === 'asc' ? 1 : -1;
  return [...matches]
    .sort((a, b) => sortKey.value === 'plan_score' ? ((a.plan_score ?? -1) - (b.plan_score ?? -1)) * direction : sortKey.value === 'total_score' ? ((a.total_score ?? -1) - (b.total_score ?? -1)) * direction : sortKey.value === 'status' ? a.evaluation_state_lookup_value_id.localeCompare(b.evaluation_state_lookup_value_id) * direction : a.code.localeCompare(b.code) * direction);
});

const pagedEvaluations = computed(() => {
  const start = (page.value - 1) * perPage.value;
  return filteredEvaluations.value.slice(start, start + perPage.value);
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
  pagedEvaluations.value.length > 0
  && pagedEvaluations.value.every((evaluation) => selectedIds.value.includes(evaluation.id))
);
const someSelected = computed(() =>
  pagedEvaluations.value.some((evaluation) => selectedIds.value.includes(evaluation.id))
  && !allSelected.value
);

function toggleAll(checked: boolean) {
  const pageIds = pagedEvaluations.value.map((evaluation) => evaluation.id);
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
const form = reactive({ entity_id: '', scorecard_id: '', performance_period_id: '', evaluation_scheme_id: '' });

// A field's error goes away as soon as the field is filled.
const errorKeyByField: Record<string, string> = { entity_id: 'entity_id', scorecard_id: 'scorecard_id', performance_period_id: 'period', evaluation_scheme_id: 'scheme' };
watch(form, () => {
  for (const [field, errorKey] of Object.entries(errorKeyByField)) {
    if (form[field as keyof typeof form] && errors[errorKey]) delete errors[errorKey];
  }
});

function openCreate() {
  form.entity_id = '';
  form.scorecard_id = '';
  form.performance_period_id = '';
  form.evaluation_scheme_id = '';
  Object.keys(errors).forEach((key) => delete errors[key]);
  showCreate.value = true;
}

const scorecardOptions = computed(() => getEvaluationScorecardOptions(form.entity_id));
const periodOptions = computed(() => getEvaluationPeriodOptions(form.entity_id));
const schemeOptions = computed(() => getEvaluationSchemeOptions(form.entity_id, form.scorecard_id));

/** Drops selections the new entity or scorecard no longer offers. */
function clearUnlisted() {
  if (!isEvaluationOptionListed(scorecardOptions.value, form.scorecard_id)) form.scorecard_id = '';
  if (!isEvaluationOptionListed(periodOptions.value, form.performance_period_id)) form.performance_period_id = '';
  if (!isEvaluationOptionListed(schemeOptions.value, form.evaluation_scheme_id)) form.evaluation_scheme_id = '';
}

function onScorecardChange(scorecardId: string|number|null) {
  const scorecard = findScorecard(Number(scorecardId));
  if (scorecard) {
    if (!form.performance_period_id) {
      form.performance_period_id = String(scorecard.performance_period_id);
    }
    if (scorecard.evaluation_scheme_id) {
      form.evaluation_scheme_id = String(scorecard.evaluation_scheme_id);
    }
  }
  clearUnlisted();
}

function expandCreate() {
  const query: Record<string, string> = {};
  if (form.entity_id) {
    query.entity_id = String(form.entity_id);
  }
  if (form.scorecard_id) {
    query.scorecard_id = form.scorecard_id;
  }
  if (form.performance_period_id) {
    query.performance_period_id = form.performance_period_id;
  }
  if (form.evaluation_scheme_id) {
    query.evaluation_scheme_id = form.evaluation_scheme_id;
  }
  showCreate.value = false;
  router.push({ path: '/pms/scorecard-evaluations/create', query });
}

function submitCreate() {
  Object.keys(errors).forEach((key) => delete errors[key]);
  if (!form.entity_id) {
    errors.entity_id = 'Entity is required.';
  }
  if (!form.scorecard_id) {
    errors.scorecard_id = 'Scorecard is required.';
  }
  if (!form.performance_period_id) {
    errors.period = 'Period is required.';
  }
  if (!form.evaluation_scheme_id) {
    errors.scheme = 'Evaluation scheme is required.';
  }
  if (Object.keys(errors).length > 0) {
    return;
  }
  const scorecardId = Number(form.scorecard_id);
  const performancePeriodId = Number(form.performance_period_id);
  if (isDuplicateEvaluation(scorecardId, performancePeriodId)) {
    errors.scorecard_id = 'An evaluation already exists for this scorecard and period.';
    return;
  }
  const scorecard = findScorecard(scorecardId);
  const agreementStatus = getAgreementStatus(scorecardId);
  const isWindowClosed = isEvaluationWindowClosed(performancePeriodId);
  const extensions =
    isWindowClosed
      ? getActiveExtensions(performancePeriodId, scorecard?.organization_unit_id, scorecard?.employee_id)
      : [];
  if (
    agreementStatus.requiresAgreement && !agreementStatus.hasSignedAgreement
    || isWindowClosed && extensions.length === 0
  ) {
    expandCreate();
    toast.info('Governance Authorization Required', 'Complete late-window extension or unsigned-agreement exception details on the full form.');
    return;
  }
  const period = findPeriod(performancePeriodId);
  if (!period?.performance_framework_id) {
    errors.period = 'This period has no framework, so its result cannot be computed.';
    return;
  }
  const evaluationId = nextEvaluationId();
  const evaluationCode = nextEvaluationCode(performancePeriodId);
  const record: ScorecardEvaluation = {
    id: evaluationId,
    uuid: `sev-${evaluationId}`,
    code: evaluationCode,
    entity_id: Number(form.entity_id),
    scorecard_id: scorecardId,
    performance_period_id: performancePeriodId,
    evaluation_scheme_id: Number(form.evaluation_scheme_id),
    evaluation_state_lookup_value_id: 'draft',
    plan_score: null,
    total_score: null,
    rating_level_id: null,
    summary: null,
    verified_by_employee_id: null,
    verified_at: null,
    approved_by_employee_id: null,
    committee_id: null,
    discussed_in_review_id: null,
    evaluation_extension_request_id: extensions[0]?.id ?? null,
    legacy_import_batch_id: null,
    performance_framework_id: period.performance_framework_id,
    performance_form_template_id: scorecard?.performance_form_template_id ?? null,
    agreement_exception_reason: null,
    agreement_exception_approved_by_employee_id: null,
    agreement_exception_approved_at: null,
    workflow_id: null,
    approved_at: null,
    user_id: currentEmployeeId.value,
    state: 'active'
  };
  scorecardEvaluationsStore.value.unshift(record);
  recordPmsActivityChange({
    entityKind: 'scorecard_evaluation',
    recordId: record.id,
    action: `created scorecard evaluation ${evaluationCode}`,
    category: 'edit'
  });
  showCreate.value = false;
  toast.success('Evaluation Created', `${evaluationCode} saved as Draft.`);
}

async function deleteEvaluation(evaluation: ScorecardEvaluation) {
  const blocker = getScorecardEvaluationDeleteBlocker(evaluation.id);
  if (blocker) {
    toast.error(`Cannot Delete ${evaluation.code}`, blocker);
    return;
  }
  if (await confirmDelete({ entityType: 'Scorecard Evaluation', entityName: evaluation.code })) {
    removeEvaluation(evaluation.id);
    removePmsRecordActivityLogs('scorecard_evaluation', [evaluation.id]);
    selectedIds.value = selectedIds.value.filter((selectedId) => selectedId !== evaluation.id);
    toast.success('Evaluation Deleted', `${evaluation.code} removed.`);
  }
}

async function deleteSelected() {
  const selected = scorecardEvaluationsStore.value
    .filter((scorecardEvaluation) => selectedIds.value.includes(scorecardEvaluation.id));
  const blocked = selected.filter((scorecardEvaluation) => getScorecardEvaluationDeleteBlocker(scorecardEvaluation.id));
  if (blocked.length > 0) {
    toast.error(
      'Cannot Delete Selected Evaluations',
      blocked.length === 1
        ? `${blocked[0].code}: ${getScorecardEvaluationDeleteBlocker(blocked[0].id)}`
        : `${blocked.map((item) => item.code).join(', ')} are signed, imported or used by an appraisal. Deselect them and try again.`
    );
    return;
  }
  if (!selected.length) {
    return;
  }
  if (!await confirmDelete({
    entityType: 'Scorecard Evaluations',
    entityName: `${selected.length} selected evaluation(s)`,
    count: selected.length
  })) {
    return;
  }
  const ids = new Set(selected.map((match) => match.id));
  ids.forEach((id) => removeEvaluation(id));
  removePmsRecordActivityLogs('scorecard_evaluation', ids);
  selectedIds.value = [];
  toast.success('Evaluations Deleted', `${ids.size} evaluation(s) removed.`);
}

function editEvaluation(evaluation: ScorecardEvaluation) {
  const lock = getScorecardEvaluationLockInfo(evaluation.id);
  if (lock.locked) {
    toast.error(`Cannot Edit ${evaluation.code}`, lock.reason);
    return;
  }
  router.push(`/pms/scorecard-evaluations/${evaluation.id}/edit`);
}

/** What the Total Score cell says when there is no total yet. */
function totalPlaceholder(evaluation: ScorecardEvaluation): string {
  if (isEmployeeScorecard(findScorecard(evaluation.scorecard_id))) return 'On Appraisal';
  return getPendingComponents(evaluation.id).length > 0 ? 'Awaiting Ratings' : '—';
}

function rowActions(evaluation: ScorecardEvaluation): DropdownMenuItem[] {
  return [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/pms/scorecard-evaluations/${evaluation.id}`)
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => editEvaluation(evaluation)
    },
    {
      key: 'integrity',
      label: 'Integrity Checks',
      icon: ShieldCheck,
      onClick: () => router.push('/pms/integrity-checks')
    },
    { key: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', onClick: () => deleteEvaluation(evaluation) }
  ];
}
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="[{ label: 'Scorecard Evaluations' }]" :noMargin="true" />
    <AppDataTable
      title="Scorecard Evaluations"
      subtitle="Measured scorecard results combined with panel ratings under the evaluation scheme."
      v-model:searchQuery="search"
      :columns="columns"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      v-model:currentPage="page"
      v-model:perPage="perPage"
      searchPlaceholder="Search evaluation..."
      :sortOptions="sortOptions"
      :totalEntries="filteredEvaluations.length"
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
          Create Evaluation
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
                    <span>Evaluation</span>
                    <ArrowUp v-if="sortKey === 'code' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                    <ArrowDown v-else-if="sortKey === 'code' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                  </button>
                </div>
              </th>
              <th v-if="isColumnVisible('subject')">Subject</th>
              <th v-if="isColumnVisible('period')">Period</th>
              <th v-if="isColumnVisible('plan_score')">
                <button type="button" class="th-sort-btn" @click="toggleSort('plan_score')">
                  <span>Plan Score</span>
                  <ArrowUp v-if="sortKey === 'plan_score' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'plan_score' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColumnVisible('total_score')">
                <button type="button" class="th-sort-btn" @click="toggleSort('total_score')">
                  <span>Total Score</span>
                  <ArrowUp v-if="sortKey === 'total_score' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'total_score' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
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
            <tr v-if="pagedEvaluations.length === 0">
              <td colspan="10" class="td-empty">No scorecard evaluations match your filters.</td>
            </tr>
            <tr
              v-for="(evaluation, rowIndex) in pagedEvaluations"
              :key="evaluation.id"
              class="tr-clickable"
              :class="{ 'row-selected': selectedIds.includes(evaluation.id) }"
              @click="router.push(`/pms/scorecard-evaluations/${evaluation.id}`)"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox :model-value="selectedIds.includes(evaluation.id)" size="sm" :aria-label="`Select ${evaluation.code}`" @update:model-value="toggleOne(evaluation.id, Boolean($event))" />
              </td>
              <td class="td-row-num tabular-nums">{{ (page - 1) * perPage + rowIndex + 1 }}</td>
              <td class="td-lead">
                <div class="lead-cell-wrap">
                  <div class="cell-stack">
                    <span class="cell-primary tabular-nums">{{ evaluation.code }}</span>
                    <span class="cell-sub tabular-nums">
                      {{ findScorecard(evaluation.scorecard_id)?.code || '—' }}
                    </span>
                    <span v-if="evaluation.legacy_import_batch_id" class="cell-sub tabular-nums">
                      Imported · {{ findLegacyBatch(evaluation.legacy_import_batch_id)?.code || 'Legacy' }}
                    </span>
                  </div>
                </div>
              </td>
              <td v-if="isColumnVisible('subject')">
                <div class="cell-stack">
                  <span class="cell-primary">{{ describeSubject(evaluation).subjectName }}</span>
                  <span class="cell-sub">{{ describeSubject(evaluation).subjectKindLabel }}</span>
                </div>
              </td>
              <td v-if="isColumnVisible('period')">
                <span class="cell-primary tabular-nums">
                  {{ findPeriod(evaluation.performance_period_id)?.code || '—' }}
                </span>
              </td>
              <td v-if="isColumnVisible('plan_score')" class="tabular-nums">
                <span class="cell-primary">
                  {{ evaluation.plan_score !== null ? `${evaluation.plan_score.toFixed(2)}%` : '—' }}
                </span>
              </td>
              <td v-if="isColumnVisible('total_score')" class="tabular-nums">
                <div class="cell-stack">
                  <span class="cell-primary">
                    {{ evaluation.total_score !== null ? `${evaluation.total_score.toFixed(2)}%` : totalPlaceholder(evaluation) }}
                  </span>
                </div>
              </td>
              <td v-if="isColumnVisible('band')">
                <BaseBadge v-if="evaluation.rating_level_id" color="indigo" size="sm">
                  {{ findRatingLevel(evaluation.rating_level_id)?.name || '—' }}
                </BaseBadge>
                <span v-else class="cell-sub">
                  {{ isEmployeeScorecard(findScorecard(evaluation.scorecard_id)) ? 'On Appraisal' : '—' }}
                </span>
              </td>
              <td v-if="isColumnVisible('status')">
                <BaseBadge
                  clickable
                  title="Click to change status"
                  @click.stop="openEvaluationStatusMenu(evaluation, router)"
                  :color="evaluationStateColor(evaluation.evaluation_state_lookup_value_id)"
                  size="sm"
                >
                  {{ evaluationStateLabel(evaluation.evaluation_state_lookup_value_id) }}
                </BaseBadge>
              </td>
              <td class="td-actions" @click.stop>
                <BaseDropdownMenu :items="rowActions(evaluation)" align="right">
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-action-dots"
                      aria-label="Evaluation actions"
                      @click="toggle"
                    >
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
      :totalCount="filteredEvaluations.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDeactivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @selectAll="selectedIds = filteredEvaluations.map((item) => item.id)"
      @delete="deleteSelected"
      @close="selectedIds = []"
      @clear="selectedIds = []"
    />
    <QuickCreateModal
      v-model:show="showCreate"
      title="Create Scorecard Evaluation"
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
          @update:model-value="clearUnlisted"
        />
        <FormSelect
          v-model="form.scorecard_id"
          @update:model-value="onScorecardChange"
          label="Scorecard"
          placeholder="Select Scorecard"
          required
          :options="scorecardOptions"
          :error="errors.scorecard_id"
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
          v-model="form.evaluation_scheme_id"
          label="Scheme"
          placeholder="Select Scheme"
          required
          :options="schemeOptions"
          :error="errors.scheme"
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
.erp-table .tabular-nums,
.erp-table .cell-code {
  white-space: nowrap;
}
</style>
