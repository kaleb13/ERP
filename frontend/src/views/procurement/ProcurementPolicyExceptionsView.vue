<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  ShieldCheck, Clock, CheckCircle2, AlertTriangle, Plus, MoreVertical, Eye, Edit2, Check, X, Trash2
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { formatDisplayDate } from '../../utils/dateFormat';
import {
  policyExceptionsStore,
  type ProcurementPolicyExceptionRecord,
  policyExceptionTypeOptions,
  policyExceptionStatusOptions,
  getExceptionTypeLabel,
  getExceptionTypeColor,
  getExceptionStatusLabel,
  getExceptionStatusColor
} from './policyExceptionData';
import { formatMoney } from './purchaseRequisitionData';

const router = useRouter();
const { toast } = useToast();
const { openStateModal, openStatusModal } = useStatusTransitionModal();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Policy Exceptions' }];

// ─── Table State ─────────────────────────────────────────────────────────────
const searchQuery = ref('');
const currentPage = ref(1);
const perPage = ref(10);
const currentSort = ref('exception_number');
const sortOrder = ref<'asc' | 'desc'>('desc');

const filterType = ref('');
const filterStatus = ref('');
const filterState = ref('');
const selectedIds = ref<number[]>([]);

const sortOptions: SortOption[] = [
  { key: 'exception_number', label: 'Exception Number' },
  { key: 'submitted_at', label: 'Submitted Date' },
  { key: 'requested_amount', label: 'Requested Amount' }
];

const tableColumns = ref<ColumnDef[]>([
  { key: 'exception_number', label: 'Exception', visible: true, sortable: true, hideable: false },
  { key: 'type', label: 'Rule Waived', visible: true, sortable: false },
  { key: 'source', label: 'Source Document', visible: true, sortable: false },
  { key: 'requested', label: 'Requested Amount', visible: true, sortable: true },
  { key: 'available', label: 'Available / Limit', visible: true, sortable: false },
  { key: 'status', label: 'Status', visible: true, sortable: false },
  { key: 'state', label: 'State', visible: false, sortable: false },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false },
  // Secondary columns (hidden by default in Column Hider)
  { key: 'expires_at', label: 'Reusable Until', visible: false, sortable: false },
  { key: 'requester', label: 'Requester', visible: false, sortable: false }
]);

const isColVisible = (key: string) =>
  tableColumns.value.find((c) => c.key === key)?.visible !== false;

const visibleColumnCount = computed(
  () => tableColumns.value.filter((c) => c.visible !== false).length
);

const toggleCol = (key: string) => {
  const c = tableColumns.value.find((col) => col.key === key);
  if (c && c.hideable !== false) c.visible = !c.visible;
};

// ─── KPI Metrics ─────────────────────────────────────────────────────────────
const totalCount = computed(() => policyExceptionsStore.value.length);
const pendingCount = computed(
  () =>
    policyExceptionsStore.value.filter(
      (e) => e.policy_exception_status_lookup_value_id === 'submitted'
    ).length
);
const approvedCount = computed(
  () =>
    policyExceptionsStore.value.filter(
      (e) => e.policy_exception_status_lookup_value_id === 'approved'
    ).length
);
const overBudgetCount = computed(
  () =>
    policyExceptionsStore.value.filter(
      (e) => e.exception_type_lookup_value_id === 'over_budget'
    ).length
);

// ─── Filtering & Sorting ─────────────────────────────────────────────────────
const activeFilterCount = computed(
  () => (filterType.value ? 1 : 0) + (filterStatus.value ? 1 : 0) + (filterState.value ? 1 : 0)
);

const resetFilters = () => {
  filterType.value = '';
  filterStatus.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return policyExceptionsStore.value
    .filter((item) => {
      if (filterType.value && item.exception_type_lookup_value_id !== filterType.value) return false;
      if (filterStatus.value && item.policy_exception_status_lookup_value_id !== filterStatus.value) return false;
      if (filterState.value && item.state !== filterState.value) return false;
      if (q) {
        const hay = [
          item.exception_number,
          item.source_document_number,
          item.source_document_title,
          getExceptionTypeLabel(item.exception_type_lookup_value_id),
          item.requester_name
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const dir = sortOrder.value === 'asc' ? 1 : -1;
      if (currentSort.value === 'requested_amount')
        return ((a.requested_amount ?? 0) - (b.requested_amount ?? 0)) * dir;
      if (currentSort.value === 'submitted_at') return a.submitted_at.localeCompare(b.submitted_at) * dir;
      return a.exception_number.localeCompare(b.exception_number) * dir;
    });
});

const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredItems.value.slice(start, start + perPage.value);
});

const isAllSelected = computed(
  () =>
    paginatedItems.value.length > 0 &&
    paginatedItems.value.every((r) => selectedIds.value.includes(r.id))
);

const toggleSelectAll = (checked: boolean) => {
  if (checked) {
    selectedIds.value = Array.from(
      new Set([...selectedIds.value, ...paginatedItems.value.map((r) => r.id)])
    );
  } else {
    const ids = new Set(paginatedItems.value.map((r) => r.id));
    selectedIds.value = selectedIds.value.filter((id) => !ids.has(id));
  }
};

const toggleRow = (id: number, checked: boolean) => {
  if (checked) {
    if (!selectedIds.value.includes(id)) selectedIds.value.push(id);
  } else {
    selectedIds.value = selectedIds.value.filter((x) => x !== id);
  }
};

const selectAllFiltered = () => {
  selectedIds.value = filteredItems.value.map((r) => r.id);
};

// ─── Actions ─────────────────────────────────────────────────────────────────
const goToDetail = (row: ProcurementPolicyExceptionRecord) =>
  router.push(`/procurement/policy-exceptions/${row.id}`);
const goToEdit = (row: ProcurementPolicyExceptionRecord) =>
  router.push(`/procurement/policy-exceptions/${row.id}/edit`);

const isEditable = (row: ProcurementPolicyExceptionRecord) =>
  ['draft', 'submitted'].includes(row.policy_exception_status_lookup_value_id);

const handleToggleState = async (row: ProcurementPolicyExceptionRecord) => {
  const nextState = row.state === 'active' ? 'inactive' : 'active';
  const ok = await (nextState === 'inactive' ? confirmDeactivate : confirmActivate)({
    entityType: 'Policy Exception',
    entityName: row.exception_number
  });
  if (!ok) return;
  row.state = nextState;
  toast.success(`${row.exception_number} marked as ${row.state === 'active' ? 'Active' : 'Inactive'}.`);
};

const handleDelete = async (row: ProcurementPolicyExceptionRecord) => {
  const ok = await confirmDelete({
    entityType: 'Policy Exception',
    entityName: row.exception_number
  });
  if (!ok) return;
  policyExceptionsStore.value = policyExceptionsStore.value.filter((r) => r.id !== row.id);
  selectedIds.value = selectedIds.value.filter((id) => id !== row.id);
  toast.success(`${row.exception_number} deleted.`);
};

const handleBatchDelete = async () => {
  const count = selectedIds.value.length;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Policy Exception' : 'Policy Exceptions',
    entityName:
      count === 1
        ? policyExceptionsStore.value.find((r) => r.id === selectedIds.value[0])?.exception_number ?? '1 selected exception'
        : `${count} selected policy exceptions`,
    count
  });
  if (!ok) return;
  policyExceptionsStore.value = policyExceptionsStore.value.filter(
    (r) => !selectedIds.value.includes(r.id)
  );
  selectedIds.value = [];
  toast.success(`Deleted ${count} policy exception${count === 1 ? '' : 's'}.`);
};

const getRowActions = (row: ProcurementPolicyExceptionRecord): DropdownMenuItem[] => [
  {
    key: 'view',
    label: 'View',
    icon: Eye,
    onClick: () => goToDetail(row)
  },
  {
    key: 'edit',
    label: 'Edit',
    icon: Edit2,
    disabled: !isEditable(row),
    onClick: () => goToEdit(row)
  },
  {
    key: 'toggle-state',
    label: row.state === 'active' ? 'Deactivate' : 'Activate',
    icon: row.state === 'active' ? X : Check,
    onClick: () => handleToggleState(row)
  },
  { key: 'divider', divider: true },
  {
    key: 'delete',
    label: 'Delete',
    icon: Trash2,
    destructive: true,
    onClick: () => handleDelete(row)
  }
];

// Direct navigation to full creation form (ProcurementPolicyException requires mandatory rich-text justification & source selection)
const goToCreate = () => router.push('/procurement/policy-exceptions/create');
</script>

<template>
  <div class="pex-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <div class="metrics-grid">
      <MetricCard
        label="Total Exceptions"
        :value="totalCount"
        subtext="Policy waivers logged"
        :icon="ShieldCheck"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Pending Approval"
        :value="pendingCount"
        subtext="Awaiting governance"
        :icon="Clock"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Approved Waivers"
        :value="approvedCount"
        subtext="Authorized commitments"
        :icon="CheckCircle2"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Over-Budget Waivers"
        :value="overBudgetCount"
        subtext="Budget limit overrides"
        :icon="AlertTriangle"
        :trailing-icon="true"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Policy Exceptions"
      subtitle="Approved departures from budget ceilings, annual plans, quotation minimums, or supplier qualification rules across requisitions, RFQs, and purchase orders."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search exception..."
      :showSearch="true"
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      v-model:currentSort="currentSort"
      v-model:sortOrder="sortOrder"
      :showColumns="true"
      :columns="tableColumns"
      :showFullscreen="true"
      :showPagination="true"
      :totalEntries="filteredItems.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      @toggleColumn="toggleCol"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="goToCreate">
          <template #icon-left><Plus :size="15" /></template>
          Create Policy Exception
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterType"
            label="Rule Waived"
            placeholder="All Exception Types"
            :options="[{ value: '', label: 'All Exception Types' }, ...policyExceptionTypeOptions]"
            clearable
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="All Statuses"
            :options="[{ value: '', label: 'All Statuses' }, ...policyExceptionStatusOptions]"
            clearable
          />
          <FormSelect
            v-model="filterState"
            label="State"
            placeholder="All States"
            :options="[
              { value: '', label: 'All States' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' }
            ]"
            clearable
          />
        </div>
        <div v-if="activeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="outline" size="md" @click="resetFilters">Reset Filters</AppButton>
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox size="sm"
                  :modelValue="isAllSelected"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('exception_number')" class="th-lead">
              <div class="lead-cell-wrap">

                <span>Exception</span>
              </div>
            </th>
            <th v-if="isColVisible('type')">Rule Waived</th>
            <th v-if="isColVisible('source')">Source Document</th>
            <th v-if="isColVisible('requester')">Requester</th>
            <th v-if="isColVisible('requested')" class="th-right">Requested Amount</th>
            <th v-if="isColVisible('available')" class="th-right">Available / Limit</th>
            <th v-if="isColVisible('expires_at')">Reusable Until</th>
            <th v-if="isColVisible('status')">Status</th>
            <th v-if="isColVisible('state')">State</th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedItems.length === 0">
            <td :colspan="visibleColumnCount + 2" class="empty-row-cell">
              <div class="empty-state-box">
                <ShieldCheck :size="32" class="empty-state-icon" />
                <p class="empty-state-title">No policy exceptions found</p>
                <p class="empty-state-sub">
                  Adjust your search or filters, or create a new policy exception request.
                </p>
              </div>
            </td>
          </tr>

          <tr
            v-for="(row, _rowIdx) in paginatedItems"
            :key="row.id"
            class="erp-row"
            :class="{ 'row-selected': selectedIds.includes(row.id) }"
            @click="goToDetail(row)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                  :modelValue="selectedIds.includes(row.id)"
                  @update:modelValue="(v) => toggleRow(row.id, Boolean(v))"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('exception_number')" class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <div class="lead-text-stack" @click="goToDetail(row)">
                  <span class="cell-primary-title">{{ row.source_document_title }}</span>
                  <span class="cell-subtext">{{ row.exception_number }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('type')">
              <BaseBadge :color="getExceptionTypeColor(row.exception_type_lookup_value_id)" size="sm">
                {{ getExceptionTypeLabel(row.exception_type_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('source')">
              <span class="tertiary-plain-text">{{ row.source_document_number }}</span>
            </td>
            <td v-if="isColVisible('requester')">
              <div class="person-cell">
                <BaseAvatar
                  :src="row.requester_avatar"
                  :name="row.requester_name"
                  :placeholder="!row.requester_avatar"
                  size="xs"
                />
                <span class="tertiary-plain-text">{{ row.requester_name }}</span>
              </div>
            </td>
            <td v-if="isColVisible('requested')" class="td-right">
              <span class="cell-amount-text">
                <MoneyValue :value="row.requested_amount !== null ? formatMoney(row.requested_amount, row.currency_id) : '—'" />
              </span>
            </td>
            <td v-if="isColVisible('available')" class="td-right">
              <span class="tertiary-plain-text">
                <MoneyValue :value="row.available_amount !== null ? formatMoney(row.available_amount, row.currency_id) : '—'" />
              </span>
            </td>
            <td v-if="isColVisible('expires_at')">
              <span class="tertiary-plain-text">
                {{ row.expires_at ? formatDisplayDate(row.expires_at) : 'This document only' }}
              </span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                :color="getExceptionStatusColor(row.policy_exception_status_lookup_value_id)"
                size="sm"
                clickable
                @click="openStatusModal({
                  preset: 'approval',
                  entityType: 'Policy Exception',
                  entityName: row.exception_number,
                  current: row.policy_exception_status_lookup_value_id,
                  currentLabel: getExceptionStatusLabel(row.policy_exception_status_lookup_value_id),
                  currentColor: getExceptionStatusColor(row.policy_exception_status_lookup_value_id),
                  onApply: (next, reason) => {
                    row.policy_exception_status_lookup_value_id = next as any;
                    if (reason) (row as any).decision_note = reason;
                  }
                })"
              >
                {{ getExceptionStatusLabel(row.policy_exception_status_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                size="sm"
                :color="row.state === 'active' ? 'success' : 'gray'"
                clickable
                @click="openStateModal({
                  entityType: 'Policy Exception',
                  entityName: row.exception_number,
                  current: row.state,
                  onApply: (next) => { row.state = next; }
                })"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActions(row)" minWidth="192px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    title="Exception Actions"
                    @click.stop="toggle"
                  >
                    <MoreVertical :size="18" />
                  </button>
                </template>
              </BaseDropdownMenu>
            </td>
          </tr>
        </tbody>
      </table>
    </AppDataTable>

    <TableFloatingBar
      :show="selectedIds.length > 0"
      :selectedCount="selectedIds.length"
      :totalCount="filteredItems.length"
      :showChangeStatus="false"
      :showDuplicate="false"
      :showEdit="false"
      :showMore="false"
      @selectAll="selectAllFiltered"
      @clear="selectedIds = []"
      @delete="handleBatchDelete"
    />
  </div>
</template>

<style scoped>
.pex-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.filter-panel-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  padding: 16px;
}

.filter-panel-footer {
  display: flex;
  justify-content: flex-end;
  padding: 10px 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table thead th {
  height: 44px;
  padding: 0 16px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  text-align: left;
  white-space: nowrap;
}

.erp-table thead th.th-lead {
  padding-left: 24px;
}

.erp-table thead th.th-right {
  text-align: left;
}

.erp-table thead th.th-actions {
  text-align: center;
  padding-right: 24px;
  width: 80px;
}

.erp-row {
  height: 72px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.erp-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-row.row-selected {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-table tbody td {
  padding: 12px 16px;
  vertical-align: middle;
}

.erp-table tbody td.td-lead {
  padding-left: 24px;
}

.erp-table tbody td.td-right {
  text-align: left;
}

.erp-table tbody td.td-actions {
  text-align: center;
  padding-right: 24px;
}

.lead-cell-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.lead-text-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.cell-primary-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.person-cell {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.tertiary-plain-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.cell-amount-text {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  outline: none !important;
  box-shadow: none !important;
  -webkit-tap-highlight-color: transparent !important;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.empty-row-cell {
  padding: 48px 24px !important;
  text-align: center;
}

.empty-state-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.empty-state-icon {
  color: var(--alias-color-text-tertiary, #737373);
  margin-bottom: 4px;
}

.empty-state-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-state-sub {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

@media (max-width: 1120px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .filter-panel-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .metrics-grid {
    grid-template-columns: 1fr;
  }
}
</style>
