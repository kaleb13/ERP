<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  ClipboardCheck, Clock, AlertCircle, CheckCircle2, Plus, MoreVertical, Eye, Edit2, Check, X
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
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { formatDisplayDate } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import {
  supplierImprovementActionsStore,
  type SupplierImprovementActionRecord,
  improvementActionTypeOptions,
  improvementActionStatusOptions,
  performanceEmployeeOptions,
  getScorecardById,
  getImprovementTypeLabel,
  getImprovementTypeColor,
  getImprovementStatusLabel,
  getImprovementStatusColor,
  getPerformanceSupplierLabel,
  getPerformanceEmployeeLabel
} from './supplierPerformanceData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenActionStatusTransition = (row: SupplierImprovementActionRecord) => {
  const reasonRequired = new Set(['escalated', 'cancelled']);
  openStatusModal({
    entityType: 'Improvement Action',
    entityName: row.title,
    current: row.improvement_action_status_lookup_value_id,
    currentLabel: getImprovementStatusLabel(row.improvement_action_status_lookup_value_id),
    currentColor: getImprovementStatusColor(row.improvement_action_status_lookup_value_id),
    options: improvementActionStatusOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: opt.color,
      requiresReason: reasonRequired.has(opt.value),
      reasonLabel: `${opt.label} Reason`,
      reasonPlaceholder: `Enter reason for marking action as ${opt.label}...`
    })),
    onApply: (nextStatus, reason) => {
      row.improvement_action_status_lookup_value_id = nextStatus as SupplierImprovementActionRecord['improvement_action_status_lookup_value_id'];
      toast.success(
        `Action updated to ${getImprovementStatusLabel(row.improvement_action_status_lookup_value_id)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenActionStateTransition = (row: SupplierImprovementActionRecord) => {
  openStateModal({
    entityType: 'Improvement Action',
    entityName: row.title,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `Improvement action is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Improvement Actions' }];

const searchQuery = ref('');
const currentPage = ref(1);
const perPage = ref(10);
const currentSort = ref('target_date');
const sortOrder = ref<'asc' | 'desc'>('asc');

const filterType = ref('');
const filterStatus = ref('');
const filterOwner = ref('');
const filterState = ref('');
const selectedIds = ref<number[]>([]);

const sortOptions: SortOption[] = [
  { key: 'target_date', label: 'Target Date' },
  { key: 'code', label: 'Action Code' },
  { key: 'title', label: 'Action Title' }
];

const tableColumns = ref<ColumnDef[]>([
  { key: 'title', label: 'Improvement Action', visible: true, sortable: true, hideable: false },
  { key: 'supplier', label: 'Supplier', visible: true, sortable: false },
  { key: 'action_type', label: 'Action Type', visible: true, sortable: false },
  { key: 'source', label: 'Source Ref', visible: true, sortable: false },
  { key: 'owner', label: 'Owner', visible: true, sortable: false },
  { key: 'target_date', label: 'Target Date', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: false },
  { key: 'state', label: 'State', visible: false, sortable: false },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const isColVisible = (key: string) =>
  tableColumns.value.find((c) => c.key === key)?.visible !== false;

const handleToggleColumn = (key: string) => {
  const col = tableColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = col.visible === false;
};

// Standalone Operational KPI Cards (Directly on #FAFAFA Canvas)
const kpiTotal = computed(() => supplierImprovementActionsStore.value.length);
const kpiActive = computed(
  () =>
    supplierImprovementActionsStore.value.filter((a) =>
      ['open', 'in_progress', 'completed'].includes(a.improvement_action_status_lookup_value_id)
    ).length
);
const kpiEscalated = computed(
  () =>
    supplierImprovementActionsStore.value.filter((a) =>
      ['overdue', 'escalated'].includes(a.improvement_action_status_lookup_value_id)
    ).length
);
const kpiVerified = computed(
  () =>
    supplierImprovementActionsStore.value.filter((a) => a.improvement_action_status_lookup_value_id === 'verified').length
);

const activeFilterCount = computed(
  () => [filterType.value, filterStatus.value, filterOwner.value, filterState.value].filter(Boolean).length
);

const resetFilters = () => {
  filterType.value = '';
  filterStatus.value = '';
  filterOwner.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const getSourceRef = (row: SupplierImprovementActionRecord) => {
  if (row.supplier_scorecard_id) {
    return getScorecardById(row.supplier_scorecard_id)?.scorecard_number ?? `SCARD #${row.supplier_scorecard_id}`;
  }
  if (row.supplier_claim_id) return row.supplier_claim_id;
  return 'Direct Audit';
};

const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = supplierImprovementActionsStore.value.filter((item) => {
    if (q) {
      const sup = getPerformanceSupplierLabel(item.supplier_id).toLowerCase();
      if (!`${item.code} ${item.title} ${sup}`.toLowerCase().includes(q)) return false;
    }
    if (filterType.value && item.action_type_lookup_value_id !== filterType.value) return false;
    if (filterStatus.value && item.improvement_action_status_lookup_value_id !== filterStatus.value) return false;
    if (filterOwner.value && item.owner_employee_id !== filterOwner.value) return false;
    if (filterState.value && item.state !== filterState.value) return false;
    return true;
  });

  return [...list].sort((a, b) => {
    let cmp = 0;
    if (currentSort.value === 'code') cmp = a.code.localeCompare(b.code);
    else if (currentSort.value === 'title') cmp = a.title.localeCompare(b.title);
    else cmp = a.target_date.localeCompare(b.target_date);
    return sortOrder.value === 'asc' ? cmp : -cmp;
  });
});

const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredItems.value.slice(start, start + perPage.value);
});

const allSelected = computed(
  () => paginatedItems.value.length > 0 && paginatedItems.value.every((r) => selectedIds.value.includes(r.id))
);
const isPartiallySelected = computed(() => selectedIds.value.length > 0 && !allSelected.value);

const toggleAll = (checked: boolean) => {
  selectedIds.value = checked ? paginatedItems.value.map((r) => r.id) : [];
};

const toggleRow = (id: number, checked: boolean) => {
  if (checked) {
    if (!selectedIds.value.includes(id)) selectedIds.value.push(id);
  } else {
    selectedIds.value = selectedIds.value.filter((x) => x !== id);
  }
};

const bulkSetState = async (state: 'active' | 'inactive') => {
  const count = selectedIds.value.length;
  if (count === 0) return;
  const single = count === 1 ? supplierImprovementActionsStore.value.find((a) => a.id === selectedIds.value[0]) : undefined;
  const ok = await (state === 'inactive' ? confirmDeactivate : confirmActivate)({
    entityType: count === 1 ? 'Improvement Action' : 'Improvement Actions',
    entityName: single ? `${single.code} — ${single.title}` : `${count} selected improvement actions`,
    count
  });
  if (!ok) return;
  supplierImprovementActionsStore.value.forEach((a) => {
    if (selectedIds.value.includes(a.id)) a.state = state;
  });
  toast.success(`Updated ${count} improvement action(s) to ${state}.`);
  selectedIds.value = [];
};

const bulkDelete = async () => {
  const count = selectedIds.value.length;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Improvement Action' : 'Improvement Actions',
    entityName:
      count === 1
        ? supplierImprovementActionsStore.value.find((a) => a.id === selectedIds.value[0])?.title ?? '1 selected action'
        : `${count} selected improvement actions`,
    count
  });
  if (!ok) return;
  supplierImprovementActionsStore.value = supplierImprovementActionsStore.value.filter(
    (a) => !selectedIds.value.includes(a.id)
  );
  selectedIds.value = [];
  toast.warning(`Removed ${count} improvement action(s).`);
};

const getRowActions = (row: SupplierImprovementActionRecord): DropdownMenuItem[] => [
  {
    key: 'view',
    label: 'View',
    icon: Eye,
    onClick: () => router.push(`/procurement/improvement-actions/${row.id}`)
  },
  {
    key: 'edit',
    label: 'Edit',
    icon: Edit2,
    disabled: row.improvement_action_status_lookup_value_id === 'verified',
    onClick: () => router.push(`/procurement/improvement-actions/${row.id}/edit`)
  },
  { key: 'div', divider: true },
  {
    key: 'toggle',
    label: row.state === 'active' ? 'Deactivate' : 'Activate',
    icon: row.state === 'active' ? X : Check,
    destructive: row.state === 'active',
    onClick: async () => {
      const nextState = row.state === 'active' ? 'inactive' : 'active';
      const ok = await (nextState === 'inactive' ? confirmDeactivate : confirmActivate)({
        entityType: 'Improvement Action',
        entityName: `${row.code} — ${row.title}`
      });
      if (!ok) return;
      row.state = nextState;
      toast.info(`${row.code} marked ${row.state}.`);
    }
  }
];
</script>

<template>
  <div class="actions-view">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Standalone Operational KPI Cards (Directly on #FAFAFA Canvas) -->
    <div class="kpi-grid-4">
      <MetricCard label="Total Actions" :value="kpiTotal" subtext="CAPA & warning register" :icon="ClipboardCheck" :show-menu="false" />
      <MetricCard label="Open & In Progress" :value="kpiActive" subtext="Active remediation items" :icon="Clock" :show-menu="false" />
      <MetricCard label="Overdue / Escalated" :value="kpiEscalated" subtext="Past due or escalated review" :icon="AlertCircle" :show-menu="false" />
      <MetricCard label="Verified & Closed" :value="kpiVerified" subtext="Confirmed effective fixes" :icon="CheckCircle2" :show-menu="false" />
    </div>

    <AppDataTable
      title="Improvement Actions"
      subtitle="Corrective, preventive, training, and probation actions raised from supplier scorecards or claims through completion and effectiveness verification."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search action..."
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
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="router.push('/procurement/improvement-actions/create')">
          <template #icon-left><Plus :size="16" /></template>
          Create Improvement Action
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect v-model="filterType" label="Action Type" placeholder="All Types" :options="[{ value: '', label: 'All Types' }, ...improvementActionTypeOptions]" clearable />
          <FormSelect v-model="filterStatus" label="Status" placeholder="All Statuses" :options="[{ value: '', label: 'All Statuses' }, ...improvementActionStatusOptions]" clearable />
          <FormSelect v-model="filterOwner" label="Follow-Up Owner" placeholder="All Owners" :options="[{ value: '', label: 'All Owners' }, ...performanceEmployeeOptions]" clearable />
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
          <AppButton variant="secondary-gray" size="md" @click="resetFilters">Reset Filters</AppButton>
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox :model-value="allSelected" :indeterminate="isPartiallySelected" size="sm" @update:model-value="(v) => toggleAll(Boolean(v))">
                  <span class="sr-only">Select all improvement actions</span>
                </FormCheckbox>
            </th>
            <th class="th-row-num">#</th>
            <th>
              <div class="th-name-content">

                <span>Improvement Action</span>
              </div>
            </th>
            <th v-if="isColVisible('supplier')">Supplier</th>
            <th v-if="isColVisible('action_type')">Action Type</th>
            <th v-if="isColVisible('source')">Source Ref</th>
            <th v-if="isColVisible('owner')">Owner</th>
            <th v-if="isColVisible('target_date')">Target Date</th>
            <th v-if="isColVisible('status')">Status</th>
            <th v-if="isColVisible('state')">State</th>
            <th class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedItems.length === 0">
            <td colspan="11" class="empty-cell">No supplier improvement actions match your search or filters.</td>
          </tr>
          <tr
            v-for="(row, _rowIdx) in paginatedItems"
            :key="row.id"
            class="erp-row"
            :class="{ 'row-selected': selectedIds.includes(row.id) }"
            @click="router.push(`/procurement/improvement-actions/${row.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox :model-value="selectedIds.includes(row.id)" size="sm" @update:model-value="(v) => toggleRow(row.id, Boolean(v))">
                  <span class="sr-only">Select {{ row.code }}</span>
                </FormCheckbox>
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td>
              <div class="name-cell-content">

                <div class="cell-stack">
                  <span class="cell-primary">{{ row.title }}</span>
                  <span class="cell-sub">{{ row.code }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('supplier')">
              <div class="supplier-inline">
                <BaseAvatar
                  :src="getSupplierLogoUrl(row.supplier_id, getPerformanceSupplierLabel(row.supplier_id))"
                  :name="getPerformanceSupplierLabel(row.supplier_id)"
                  size="xs"
                  status="company"
                  :bordered="true"
                  :placeholder="!getSupplierLogoUrl(row.supplier_id, getPerformanceSupplierLabel(row.supplier_id))"
                />
                <span class="cell-muted">{{ getPerformanceSupplierLabel(row.supplier_id) }}</span>
              </div>
            </td>
            <td v-if="isColVisible('action_type')">
              <BaseBadge :color="getImprovementTypeColor(row.action_type_lookup_value_id)" size="sm">
                {{ getImprovementTypeLabel(row.action_type_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('source')"><span class="cell-muted">{{ getSourceRef(row) }}</span></td>
            <td v-if="isColVisible('owner')"><span class="cell-muted">{{ getPerformanceEmployeeLabel(row.owner_employee_id).split(' (')[0] }}</span></td>
            <td v-if="isColVisible('target_date')"><span class="cell-muted">{{ formatDisplayDate(row.target_date) }}</span></td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                clickable
                :color="getImprovementStatusColor(row.improvement_action_status_lookup_value_id)"
                size="sm"
                title="Click to change action status"
                @click="handleOpenActionStatusTransition(row)"
              >
                {{ getImprovementStatusLabel(row.improvement_action_status_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenActionStateTransition(row)"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActions(row)" minWidth="180px">
                <template #trigger="{ toggle }">
                  <button type="button" class="btn-action-dots" title="Actions" @click.stop="toggle">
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
      v-if="selectedIds.length > 0"
      :selectedCount="selectedIds.length"
      :totalCount="filteredItems.length"
      :showChangeStatus="false"
      :showDuplicate="false"
      :showEdit="false"
      @selectAll="() => (selectedIds = filteredItems.map((r) => r.id))"
      @deactivate="bulkSetState('inactive')"
      @delete="bulkDelete"
      @clear="selectedIds = []"
    />
  </div>
</template>

<style scoped>
.actions-view { display: flex; flex-direction: column; gap: 20px; }
.kpi-grid-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.filter-panel-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.filter-panel-footer { display: flex; justify-content: flex-end; margin-top: 12px; }
.erp-table { width: 100%; border-collapse: collapse; }
.erp-table th { padding: 12px 16px; text-align: left; font-size: var(--qmt-font-size-xs, 11px); font-weight: 600; color: var(--alias-color-text-tertiary, #737373); background-color: var(--alias-color-background-primary, #fafafa); border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5); white-space: nowrap; }
.erp-table td { padding: 14px 16px; font-size: var(--qmt-font-size-sm, 13px); color: var(--alias-color-text-secondary, #404040); border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5); vertical-align: middle; }
.erp-row { cursor: pointer; }
.erp-row:hover { background-color: var(--alias-color-background-primary, #fafafa); }
.erp-row:last-child td { border-bottom: none; }
.th-name-content, .name-cell-content { display: flex; align-items: center; gap: 12px; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
.th-actions, .td-actions { width: 64px; text-align: center; }
.cell-stack { display: flex; flex-direction: column; gap: 2px; }
.cell-primary { font-size: var(--qmt-font-size-sm, 13px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.cell-sub { font-size: var(--qmt-font-size-xs, 11px); color: var(--alias-color-text-tertiary, #737373); }
.cell-muted { color: var(--alias-color-text-secondary, #404040); white-space: nowrap; }
.empty-cell { padding: 36px 24px; text-align: center; color: var(--alias-color-text-tertiary, #737373); font-size: var(--qmt-font-size-sm, 13px); }
.btn-action-dots { width: 32px; height: 32px; border: none; border-radius: 8px; background: transparent; color: var(--alias-color-text-tertiary, #737373); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
.btn-action-dots:hover { background-color: var(--alias-color-background-hover, #f5f5f5); color: var(--alias-color-text-secondary, #404040); }
@media (max-width: 1024px) { .kpi-grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) { .kpi-grid-4, .filter-panel-grid { grid-template-columns: 1fr; } }
.supplier-inline { display: inline-flex; align-items: center; gap: 8px; min-width: 0; max-width: 220px; }
</style>
