<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Eye, ShieldCheck, Trash2, Plus, ArrowUp, ArrowDown, MoreVertical } from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormToggle from '../../components/common/forms/FormToggle.vue';
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { openCalibrationStatusMenu } from './evaluationStatusMenus';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, todayIso } from '../../utils/dateFormat';
import {
  calibrationStateOptions,
  calibrationsStore,
  calibrationUnitLabel,
  isDuplicateCalibration,
  nextCalibrationId,
  nextCalibrationCode,
  seedCalibrationLines,
  distributionPolicyColor,
  getCalibrationPolicy,
  distributionPolicyLabel,
  calibrationStateColor,
  calibrationStateLabel,
  removeCalibration,
  getCalibrationPeriodOptions,
  getCalibrationUnitOptions,
  getCalibrationCommitteeOptions,
  getCalibrationLevelSet,
  countScopeAppraisals,
  type AppraisalCalibration
} from './appraisalCalibrationData';
import {
  getPeriods,
  getUnits,
  getCommittees,
  findPeriod,
  getFrameworkPolicy,
  findCommittee,
  currentEmployeeId
} from './evaluationSharedData';
import { removePmsRecordActivityLogs, recordPmsActivityChange } from './pmsActivityLogData';
import { exceptionEntityOptions } from './evaluationExceptionData';
import { getCalibrationDeleteBlocker } from './pmsReferenceGuards';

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
  { key: 'session', label: 'Session', visible: true, sortable: true, hideable: false },
  { key: 'scope', label: 'Unit / Scope', visible: true, sortable: false },
  { key: 'period', label: 'Period', visible: true, sortable: false },
  { key: 'policy', label: 'Policy', visible: true, sortable: false },
  { key: 'headcount', label: 'Headcount', visible: true, sortable: true },
  { key: 'guide', label: 'Within Guide', visible: true, sortable: false },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'code', label: 'Session Code' },
  { key: 'headcount', label: 'Headcount' },
  { key: 'status', label: 'Status' }
];

const periodFilterOptions = computed(() => [
  { value: '', label: 'All Periods' },
  ...getPeriods().map((period) => ({ value: String(period.id), label: `${period.name} (${period.code})` }))
]);

const statusFilterOptions = [{ value: '', label: 'All Statuses' }, ...calibrationStateOptions];
const activeFilterCount = computed(() => [filterPeriod.value, filterStatus.value].filter(Boolean).length);

function clearFilters() {
  filterPeriod.value = '';
  filterStatus.value = '';
  page.value = 1;
}

const filteredCalibrations = computed(() => {
  const query = search.value.trim().toLowerCase();
  const matches = calibrationsStore.value.filter((calibration) => {
    if (filterPeriod.value && String(calibration.performance_period_id) !== filterPeriod.value) return false;
    if (filterStatus.value && calibration.calibration_state_lookup_value_id !== filterStatus.value) return false;
    if (!query) return true;
    return (
      calibration.code.toLowerCase().includes(query)
      || calibrationUnitLabel(calibration).toLowerCase().includes(query)
    );
  });
  const direction = sortOrder.value === 'asc' ? 1 : -1;
  return [...matches]
    .sort((a, b) => sortKey.value === 'headcount' ? (a.headcount - b.headcount) * direction : sortKey.value === 'status' ? a.calibration_state_lookup_value_id.localeCompare(b.calibration_state_lookup_value_id) * direction : a.code.localeCompare(b.code) * direction);
});

const pagedCalibrations = computed(() => {
  const start = (page.value - 1) * perPage.value;
  return filteredCalibrations.value.slice(start, start + perPage.value);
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
  pagedCalibrations.value.length > 0
  && pagedCalibrations.value.every((calibration) => selectedIds.value.includes(calibration.id))
);
const someSelected = computed(() =>
  pagedCalibrations.value.some((calibration) => selectedIds.value.includes(calibration.id))
  && !allSelected.value
);

function toggleAll(checked: boolean) {
  const pageIds = pagedCalibrations.value.map((calibration) => calibration.id);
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
  organization_unit_id: '',
  committee_id: '',
  headcount: '',
  held_at: ''
});

function openCreate() {
  form.entity_id = '';
  form.performance_period_id = '';
  form.organization_unit_id = '';
  form.committee_id = '';
  form.headcount = '';
  headcountTouched.value = false;
  form.held_at = todayIso();
  Object.keys(errors).forEach((key) => delete errors[key]);
  showCreate.value = true;
}

const periodOptions = computed(() => getCalibrationPeriodOptions(form.entity_id));
const unitOptions = computed(() => getCalibrationUnitOptions(form.entity_id));
const committeeOptions = computed(() => getCalibrationCommitteeOptions(form.entity_id));

const listed = (options: { value: string }[], value: string) => !value || options.some((option) => option.value === value);

/** Drops selections the new entity no longer offers. */
function onEntityChange() {
  if (!listed(periodOptions.value, form.performance_period_id)) form.performance_period_id = '';
  if (!listed(unitOptions.value, form.organization_unit_id)) form.organization_unit_id = '';
  if (!listed(committeeOptions.value, form.committee_id)) form.committee_id = '';
}

/** Appraisals the chosen scope covers; offered as the headcount until the user types one. */
const scopeAppraisalCount = computed(() =>
  form.entity_id && form.performance_period_id
    ? countScopeAppraisals(Number(form.entity_id), Number(form.performance_period_id), form.organization_unit_id ? Number(form.organization_unit_id) : null)
    : null
);
const headcountTouched = ref(false);
watch(scopeAppraisalCount, (count) => {
  if (!headcountTouched.value) form.headcount = count ? String(count) : '';
});

const errorKeyByField: Record<string, string> = { entity_id: 'entity_id', performance_period_id: 'period', headcount: 'headcount' };
watch(form, () => {
  for (const [field, errorKey] of Object.entries(errorKeyByField)) {
    if (form[field as keyof typeof form] && errors[errorKey]) delete errors[errorKey];
  }
});

function submitCreate() {
  Object.keys(errors).forEach((key) => delete errors[key]);
  if (!form.entity_id) {
    errors.entity_id = 'Entity is required.';
  }
  if (!form.performance_period_id) {
    errors.period = 'Period is required.';
  }
  const headcount = Number(form.headcount);
  if (!Number.isInteger(headcount) || headcount < 1) {
    errors.headcount = 'Headcount must be at least 1.';
  }
  if (Object.keys(errors).length > 0) {
    return;
  }
  const performancePeriodId = Number(form.performance_period_id);
  const period = findPeriod(performancePeriodId);
  if (!period || getFrameworkPolicy(period.performance_framework_id).distribution_policy === 'none') {
    errors.period = 'This period\'s framework does not use a rating distribution, so there is nothing to calibrate.';
    return;
  }
  if (!getCalibrationLevelSet(performancePeriodId)) {
    errors.period = 'This period\'s framework has no default rating level set yet.';
    return;
  }
  const organizationUnitId = form.organization_unit_id ? Number(form.organization_unit_id) : null;
  if (isDuplicateCalibration(performancePeriodId, organizationUnitId)) {
    errors.unit = 'A calibration session already exists for this period and unit.';
    return;
  }
  const calibrationId = nextCalibrationId();
  const calibrationCode = nextCalibrationCode(performancePeriodId);
  const record: AppraisalCalibration = {
    id: calibrationId,
    uuid: `cal-${calibrationId}`,
    code: calibrationCode,
    entity_id: Number(form.entity_id),
    performance_period_id: performancePeriodId,
    organization_unit_id: organizationUnitId,
    calibration_state_lookup_value_id: 'draft',
    committee_id: form.committee_id ? Number(form.committee_id) : null,
    held_at: form.held_at || null,
    headcount,
    is_within_guide: true,
    justification: null,
    approved_by_employee_id: null,
    released_at: null,
    released_by_employee_id: null,
    distribution_snapshot: null,
    evidence_attachments: [],
    user_id: currentEmployeeId.value,
    state: 'active'
  };
  calibrationsStore.value.unshift(record);
  seedCalibrationLines(record);
  recordPmsActivityChange({
    entityKind: 'appraisal_calibration',
    recordId: record.id,
    action: `opened calibration session ${calibrationCode}`,
    category: 'edit'
  });
  showCreate.value = false;
  toast.success('Calibration Opened', `${calibrationCode} saved as Draft.`);
}

async function deleteCalibration(calibration: AppraisalCalibration) {
  const blocker = getCalibrationDeleteBlocker(calibration.id);
  if (blocker) {
    toast.error(`Cannot Delete ${calibration.code}`, blocker);
    return;
  }
  if (await confirmDelete({ entityType: 'Calibration Session', entityName: calibration.code })) {
    removeCalibration(calibration.id);
    removePmsRecordActivityLogs('appraisal_calibration', [calibration.id]);
    selectedIds.value = selectedIds.value.filter((selectedId) => selectedId !== calibration.id);
    toast.success('Session Deleted', `${calibration.code} removed.`);
  }
}

async function deleteSelected() {
  const selected = calibrationsStore.value.filter((item) => selectedIds.value.includes(item.id));
  const blocked = selected.filter((item) => getCalibrationDeleteBlocker(item.id));
  if (blocked.length > 0) {
    toast.error(
      'Cannot Delete Selected Sessions',
      blocked.length === 1
        ? `${blocked[0].code}: ${getCalibrationDeleteBlocker(blocked[0].id)}`
        : `${blocked.map((item) => item.code).join(', ')} are frozen or hold calibrated appraisals. Deselect them and try again.`
    );
    return;
  }
  const count = selected.length;
  if (count === 0) return;
  if (!(await confirmDelete({ entityType: count === 1 ? 'Calibration Session' : 'Calibration Sessions', count }))) {
    return;
  }
  const ids = new Set(selected.map((item) => item.id));
  ids.forEach((id) => removeCalibration(id));
  removePmsRecordActivityLogs('appraisal_calibration', ids);
  selectedIds.value = [];
  toast.success(`Deleted ${count} ${count === 1 ? 'calibration session' : 'calibration sessions'}.`);
}

function rowActions(calibration: AppraisalCalibration): DropdownMenuItem[] {
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => router.push(`/pms/calibrations/${calibration.id}`) },
    {
      key: 'integrity',
      label: 'Integrity Checks',
      icon: ShieldCheck,
      onClick: () => router.push('/pms/integrity-checks')
    },
    { key: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', onClick: () => deleteCalibration(calibration) }
  ];
}
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="[{ label: 'Calibration' }]" :noMargin="true" />
    <AppDataTable
      title="Calibration"
      subtitle="Unit rating spreads compared with the distribution guide before results are released."
      v-model:searchQuery="search"
      :columns="columns"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      v-model:currentPage="page"
      v-model:perPage="perPage"
      searchPlaceholder="Search calibration..."
      :sortOptions="sortOptions"
      :totalEntries="filteredCalibrations.length"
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
          Create Calibration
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
                    <span>Session</span>
                    <ArrowUp v-if="sortKey === 'code' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                    <ArrowDown v-else-if="sortKey === 'code' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                  </button>
                </div>
              </th>
              <th v-if="isColumnVisible('scope')">Unit / Scope</th>
              <th v-if="isColumnVisible('period')">Period</th>
              <th v-if="isColumnVisible('policy')">Policy</th>
              <th v-if="isColumnVisible('headcount')">
                <button type="button" class="th-sort-btn" @click="toggleSort('headcount')">
                  <span>Headcount</span>
                  <ArrowUp v-if="sortKey === 'headcount' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'headcount' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColumnVisible('guide')">Within Guide</th>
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
            <tr v-if="pagedCalibrations.length === 0">
              <td colspan="10" class="td-empty">No calibration sessions match your filters.</td>
            </tr>
            <tr
              v-for="(calibration, rowIndex) in pagedCalibrations"
              :key="calibration.id"
              class="tr-clickable"
              :class="{ 'row-selected': selectedIds.includes(calibration.id) }"
              @click="router.push(`/pms/calibrations/${calibration.id}`)"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox :model-value="selectedIds.includes(calibration.id)" size="sm" :aria-label="`Select ${calibration.code}`" @update:model-value="toggleOne(calibration.id, Boolean($event))" />
              </td>
              <td class="td-row-num tabular-nums">{{ (page - 1) * perPage + rowIndex + 1 }}</td>
              <td class="td-lead">
                <div class="lead-cell-wrap">
                  <div class="cell-stack">
                    <span class="cell-primary tabular-nums">{{ calibration.code }}</span>
                    <span class="cell-sub">
                      {{ calibration.held_at ? formatDisplayDate(calibration.held_at) : 'Unscheduled' }}
                      <template v-if="calibration.committee_id">
                        · {{ findCommittee(calibration.committee_id)?.name || '' }}
                      </template>
                    </span>
                  </div>
                </div>
              </td>
              <td v-if="isColumnVisible('scope')" class="td-scope">
                <span class="cell-primary">{{ calibrationUnitLabel(calibration) }}</span>
              </td>
              <td v-if="isColumnVisible('period')">
                <span class="cell-primary tabular-nums">
                  {{ findPeriod(calibration.performance_period_id)?.code || '—' }}
                </span>
              </td>
              <td v-if="isColumnVisible('policy')">
                <BaseBadge
                  :color="distributionPolicyColor(getCalibrationPolicy(calibration))"
                  size="sm"
                >
                  {{ distributionPolicyLabel(getCalibrationPolicy(calibration)) }}
                </BaseBadge>
              </td>
              <td v-if="isColumnVisible('headcount')" class="tabular-nums">
                <span class="cell-primary">{{ calibration.headcount }}</span>
              </td>
              <td v-if="isColumnVisible('guide')" @click.stop>
                <FormToggle
                  :model-value="calibration.is_within_guide"
                  size="sm"
                  disabled
                  :label="calibration.is_within_guide ? 'Yes' : 'No'"
                />
              </td>
              <td v-if="isColumnVisible('status')">
                <BaseBadge
                  clickable
                  title="Click to change status"
                  @click.stop="openCalibrationStatusMenu(calibration, router)"
                  :color="calibrationStateColor(calibration.calibration_state_lookup_value_id)"
                  size="sm"
                >
                  {{ calibrationStateLabel(calibration.calibration_state_lookup_value_id) }}
                </BaseBadge>
              </td>
              <td class="td-actions" @click.stop>
                <BaseDropdownMenu :items="rowActions(calibration)" align="right">
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-action-dots"
                      aria-label="Calibration actions"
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
      :totalCount="filteredCalibrations.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDeactivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @selectAll="selectedIds = filteredCalibrations.map((item) => item.id)"
      @delete="deleteSelected"
      @close="selectedIds = []"
      @clear="selectedIds = []"
    />
    <QuickCreateModal
      v-model:show="showCreate"
      title="Create Calibration Session"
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
          @update:model-value="onEntityChange"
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
          v-model="form.organization_unit_id"
          label="Unit"
          placeholder="Select Unit"
          clearable
          :options="unitOptions"
          :error="errors.unit"
          hint="Leave blank to calibrate the whole organisation."
        />
        <FormSelect
          v-model="form.committee_id"
          label="Calibration Panel"
          placeholder="Select Committee"
          clearable
          :options="committeeOptions"
        />
        <FormInput
          v-model="form.headcount"
          type="number"
          label="Headcount"
          required
          :error="errors.headcount"
          :hint="scopeAppraisalCount !== null ? `${scopeAppraisalCount} appraisal(s) in this period and unit.` : ''"
          @update:model-value="headcountTouched = true"
        />
        <FormInput v-model="form.held_at" type="date" label="Session Date" />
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
.erp-table tbody td.td-scope {
  min-width: 160px;
}

.erp-table .tabular-nums,
.erp-table .cell-code {
  white-space: nowrap;
}
</style>
