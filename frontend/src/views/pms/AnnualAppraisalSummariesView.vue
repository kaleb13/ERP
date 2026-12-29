<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Eye,
  Trash2,
  Plus,
  ArrowUp,
  ArrowDown,
  MoreVertical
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
import { openSignatureStatusMenu } from './evaluationStatusMenus';
import { useToast } from '../../composables/useToast';
import {
  annualSummariesStore,
  isDuplicateAnnualSummary,
  nextAnnualSummaryId,
  computeAnnualScore,
  getAnnualPeriodOptions,
  signatureStatus,
  type AnnualAppraisalSummary
} from './annualSummaryData';
import { getAppraisalEmployeeOptions, isAppraisalOptionListed } from './appraisalData';
import { exceptionEntityOptions } from './evaluationExceptionData';
import { getAnnualSummaryDeleteBlocker } from './pmsReferenceGuards';
import {
  getPeriods,
  findEmployee,
  findPeriod,
  currentEmployeeId,
  resolveRatingLevel,
  findLegacyBatch,
  findRatingLevel
} from './evaluationSharedData';
import {
  recordPmsActivityChange,
  removePmsRecordActivityLogs
} from './pmsActivityLogData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete } = useConfirmDelete();
const search = ref('');
const filterPeriod = ref('');
const sortKey = ref('annual_score');
const sortOrder = ref<'asc' | 'desc'>('desc');
const page = ref(1);
const perPage = ref(10);
const selectedIds = ref<number[]>([]);

const columns = ref<ColumnDef[]>([
  { key: 'summary', label: 'Annual Summary', visible: true, sortable: true, hideable: false },
  { key: 'employee', label: 'Employee', visible: true, sortable: true },
  { key: 'period', label: 'Annual Period', visible: true, sortable: false },
  { key: 'annual_score', label: 'Annual Score', visible: true, sortable: true },
  { key: 'band', label: 'Rating Level', visible: true, sortable: false },
  { key: 'signatures', label: 'Signatures', visible: true, sortable: false },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [{ key: 'code', label: 'Code' }, { key: 'annual_score', label: 'Annual Score' }];
const annualPeriods = computed(() => getPeriods().filter((period) => period.period_type === 'annual'));

const periodFilterOptions = computed(() => [
  { value: '', label: 'All Annual Periods' },
  ...annualPeriods.value.map((annualPeriod) => ({ value: String(annualPeriod.id), label: `${annualPeriod.name} (${annualPeriod.code})` }))
]);

const activeFilterCount = computed(() => filterPeriod.value ? 1 : 0);

function clearFilters() {
  filterPeriod.value = '';
  page.value = 1;
}

const filteredSummaries = computed(() => {
  const query = search.value.trim().toLowerCase();
  const matches = annualSummariesStore.value.filter((annualSummary) => {
    if (filterPeriod.value && String(annualSummary.performance_period_id) !== filterPeriod.value) {
      return false;
    }
    if (!query) {
      return true;
    }
    const employee = findEmployee(annualSummary.employee_id);
    return (
      annualSummary.code.toLowerCase().includes(query)
      || (employee?.name.toLowerCase().includes(query) ?? false)
      || (employee?.code.toLowerCase().includes(query) ?? false)
    );
  });
  const direction = sortOrder.value === 'asc' ? 1 : -1;
  return [...matches]
    .sort((a, b) => sortKey.value === 'annual_score' ? ((a.annual_score ?? -1) - (b.annual_score ?? -1)) * direction : a.code.localeCompare(b.code) * direction);
});

const pagedSummaries = computed(() => {
  const start = (page.value - 1) * perPage.value;
  return filteredSummaries.value.slice(start, start + perPage.value);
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
  pagedSummaries.value.length > 0
  && pagedSummaries.value.every((summary) => selectedIds.value.includes(summary.id))
);
const someSelected = computed(() =>
pagedSummaries.value.some((summary) => selectedIds.value.includes(summary.id)) && !allSelected.value
);

function toggleAll(checked: boolean) {
  const pageIds = pagedSummaries.value.map((summary) => summary.id);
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
const form = reactive({ entity_id: '', performance_period_id: '', employee_id: '', approver_employee_id: '' });

function openCreate() {
  form.entity_id = '';
  form.performance_period_id = '';
  form.employee_id = '';
  form.approver_employee_id = '';
  Object.keys(errors).forEach((key) => delete errors[key]);
  showCreate.value = true;
}

const periodOptions = computed(() => getAnnualPeriodOptions(form.entity_id));
const employeeOptions = computed(() => getAppraisalEmployeeOptions(form.entity_id));

// Selections the new entity no longer offers are dropped.
watch(() => form.entity_id, () => {
  if (!isAppraisalOptionListed(periodOptions.value, form.performance_period_id)) form.performance_period_id = '';
  if (!isAppraisalOptionListed(employeeOptions.value, form.employee_id)) form.employee_id = '';
  if (!isAppraisalOptionListed(employeeOptions.value, form.approver_employee_id)) form.approver_employee_id = '';
});
watch(form, () => {
  if (form.entity_id) delete errors.entity_id;
  if (form.performance_period_id) delete errors.period;
  if (form.employee_id) delete errors.employee;
  if (form.approver_employee_id) delete errors.approver;
});

function submitCreate() {
  Object.keys(errors).forEach((key) => delete errors[key]);
  if (!form.entity_id) {
    errors.entity_id = 'Entity is required.';
  }
  if (!form.performance_period_id) {
    errors.period = 'Annual period is required.';
  }
  if (!form.employee_id) {
    errors.employee = 'Employee is required.';
  }
  if (!form.approver_employee_id) {
    errors.approver = 'Approver is required.';
  } else if (form.approver_employee_id === form.employee_id) {
    errors.approver = 'The approver cannot be the employee being summarised.';
  }
  if (Object.keys(errors).length > 0) {
    return;
  }
  const performancePeriodId = Number(form.performance_period_id);
  const employeeId = Number(form.employee_id);
  if (isDuplicateAnnualSummary(performancePeriodId, employeeId)) {
    errors.employee = 'An annual summary already exists for this employee and annual period.';
    return;
  }
  const period = findPeriod(performancePeriodId);
  if (!period) {
    errors.period = 'Period is required.';
    return;
  }
  const periodKey = period.code.replace(/^PP-/, '');
  const annualSummaryId = nextAnnualSummaryId();
  const code = `AAS-${periodKey}-${String(employeeId).padStart(4, '0')}`;
  const record: AnnualAppraisalSummary = {
    id: annualSummaryId,
    uuid: `aas-${annualSummaryId}`,
    code,
    entity_id: Number(form.entity_id),
    performance_period_id: performancePeriodId,
    employee_id: employeeId,
    legacy_import_batch_id: null,
    annual_score: null,
    rating_level_id: null,
    approver_employee_id: Number(form.approver_employee_id),
    approver_comment: null,
    approver_signed_at: null,
    employee_comment: null,
    employee_signed_at: null,
    signatures_invalidated_by_appeal_note: null,
    user_id: currentEmployeeId.value,
    state: 'active'
  };
  const result = computeAnnualScore(record);
  record.annual_score = result.score;
  const ratingLevel = resolveRatingLevel(record.annual_score, period?.performance_framework_id);
  record.rating_level_id = ratingLevel?.id ?? null;
  annualSummariesStore.value.unshift(record);
  recordPmsActivityChange({
    entityKind: 'annual_summary',
    recordId: record.id,
    action: `created annual summary ${code}`,
    category: 'edit'
  });
  showCreate.value = false;
  if (record.annual_score === null) {
    toast.warning('Annual Summary Created', `${code} has no score yet: no appraisal of the year is scored.`);
  } else {
    toast.success('Annual Summary Created', `${code} scored ${record.annual_score.toFixed(2)}%.`);
  }
}

function openSummary(summary: AnnualAppraisalSummary) {
  router.push(`/pms/annual-summaries/${summary.id}`);
}

async function deleteSummary(summary: AnnualAppraisalSummary) {
  const blocker = getAnnualSummaryDeleteBlocker(summary.id);
  if (blocker) {
    toast.error(`Cannot Delete ${summary.code}`, blocker);
    return;
  }
  if (await confirmDelete({ entityType: 'Annual Summary', entityName: summary.code })) {
    annualSummariesStore.value = annualSummariesStore.value
      .filter((annualSummary) => annualSummary.id !== summary.id);
    removePmsRecordActivityLogs('annual_summary', [summary.id]);
    selectedIds.value = selectedIds.value.filter((selectedId) => selectedId !== summary.id);
    toast.success('Annual Summary Deleted', `${summary.code} removed.`);
  }
}

async function deleteSelected() {
  const selected = annualSummariesStore.value.filter((item) => selectedIds.value.includes(item.id));
  const blocked = selected.filter((item) => getAnnualSummaryDeleteBlocker(item.id));
  if (blocked.length > 0) {
    toast.error(
      'Cannot Delete Selected Summaries',
      blocked.length === 1
        ? `${blocked[0].code}: ${getAnnualSummaryDeleteBlocker(blocked[0].id)}`
        : `${blocked.map((item) => item.code).join(', ')} are signed by both parties or imported. Deselect them and try again.`
    );
    return;
  }
  const count = selected.length;
  if (count === 0) return;
  if (!(await confirmDelete({ entityType: count === 1 ? 'Annual Summary' : 'Annual Summaries', count }))) {
    return;
  }
  const ids = new Set(selected.map((item) => item.id));
  annualSummariesStore.value = annualSummariesStore.value.filter((item) => !ids.has(item.id));
  removePmsRecordActivityLogs('annual_summary', ids);
  selectedIds.value = [];
  toast.success(`Deleted ${count} ${count === 1 ? 'annual summary' : 'annual summaries'}.`);
}

function rowActions(summary: AnnualAppraisalSummary): DropdownMenuItem[] {
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => openSummary(summary) },
    { key: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', onClick: () => deleteSummary(summary) }
  ];
}
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="[{ label: 'Annual Summaries' }]" :noMargin="true" />
    <AppDataTable
      title="Annual Summaries"
      subtitle="Annual results computed from the year's appraisals and signed by both parties."
      v-model:searchQuery="search"
      :columns="columns"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      v-model:currentPage="page"
      v-model:perPage="perPage"
      searchPlaceholder="Search summary..."
      :sortOptions="sortOptions"
      :totalEntries="filteredSummaries.length"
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
          Create Summary
        </AppButton>
      </template>
      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterPeriod"
            label="Annual Period"
            placeholder="Select Period"
            :options="periodFilterOptions"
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
                    <span>Annual Summary</span>
                    <ArrowUp v-if="sortKey === 'code' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                    <ArrowDown v-else-if="sortKey === 'code' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                  </button>
                </div>
              </th>
              <th v-if="isColumnVisible('employee')">Employee</th>
              <th v-if="isColumnVisible('period')">Annual Period</th>
              <th v-if="isColumnVisible('annual_score')">
                <button type="button" class="th-sort-btn" @click="toggleSort('annual_score')">
                  <span>Annual Score</span>
                  <ArrowUp v-if="sortKey === 'annual_score' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'annual_score' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColumnVisible('band')">Rating Level</th>
              <th v-if="isColumnVisible('signatures')">Signatures</th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="pagedSummaries.length === 0">
              <td colspan="9" class="td-empty">No annual appraisal summaries match your filters.</td>
            </tr>
            <tr
              v-for="(summary, rowIndex) in pagedSummaries"
              :key="summary.id"
              class="tr-clickable"
              :class="{ 'row-selected': selectedIds.includes(summary.id) }"
              @click="openSummary(summary)"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox :model-value="selectedIds.includes(summary.id)" size="sm" :aria-label="`Select ${summary.code}`" @update:model-value="toggleOne(summary.id, Boolean($event))" />
              </td>
              <td class="td-row-num tabular-nums">{{ (page - 1) * perPage + rowIndex + 1 }}</td>
              <td class="td-lead">
                <div class="lead-cell-wrap">
                  <div class="cell-stack">
                    <span class="cell-primary tabular-nums">{{ summary.code }}</span>
                    <span v-if="summary.legacy_import_batch_id" class="cell-sub tabular-nums">
                      Imported · {{ findLegacyBatch(summary.legacy_import_batch_id)?.code || '' }}
                    </span>
                  </div>
                </div>
              </td>
              <td v-if="isColumnVisible('employee')">
                <div class="cell-stack">
                  <span class="cell-primary">{{ findEmployee(summary.employee_id)?.name || '—' }}</span>
                  <span class="cell-sub tabular-nums">{{ findEmployee(summary.employee_id)?.code || '' }}</span>
                </div>
              </td>
              <td v-if="isColumnVisible('period')">
                <span class="cell-primary tabular-nums">
                  {{ findPeriod(summary.performance_period_id)?.code || '—' }}
                </span>
              </td>
              <td v-if="isColumnVisible('annual_score')" class="tabular-nums">
                <span class="cell-primary">
                  {{ summary.annual_score !== null ? `${summary.annual_score.toFixed(2)}%` : '—' }}
                </span>
              </td>
              <td v-if="isColumnVisible('band')">
                <BaseBadge v-if="summary.rating_level_id" color="indigo" size="sm">
                  {{ findRatingLevel(summary.rating_level_id)?.name || '—' }}
                </BaseBadge>
                <span v-else class="cell-sub">—</span>
              </td>
              <td v-if="isColumnVisible('signatures')">
                <BaseBadge
                  clickable
                  title="Click to change status"
                  :color="signatureStatus(summary).color"
                  size="sm"
                  @click.stop="openSignatureStatusMenu(summary, () => openSummary(summary))"
                >
                  {{ signatureStatus(summary).label }}
                </BaseBadge>
              </td>
              <td class="td-actions" @click.stop>
                <BaseDropdownMenu :items="rowActions(summary)" align="right">
                  <template #trigger="{ toggle }">
                    <button type="button" class="btn-action-dots" aria-label="Summary actions" @click="toggle">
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
      :totalCount="filteredSummaries.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDeactivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @selectAll="selectedIds = filteredSummaries.map((item) => item.id)"
      @delete="deleteSelected"
      @close="selectedIds = []"
      @clear="selectedIds = []"
    />
    <QuickCreateModal
      v-model:show="showCreate"
      title="Create Annual Summary"
      submitLabel="Save"
      @submit="submitCreate"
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
          label="Annual Period"
          placeholder="Select Period"
          required
          :options="periodOptions"
          :error="errors.period"
        />
        <FormSelect
          v-model="form.employee_id"
          label="Employee"
          placeholder="Select Employee"
          required
          :options="employeeOptions"
          :error="errors.employee"
        />
        <FormSelect
          v-model="form.approver_employee_id"
          label="Approver"
          placeholder="Select Approver"
          required
          :options="employeeOptions"
          :error="errors.approver"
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
  align-items: start;
}

.table-wrap {
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-xl, 12px);
  overflow-x: auto;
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
