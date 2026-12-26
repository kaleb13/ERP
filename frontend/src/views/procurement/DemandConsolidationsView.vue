<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  Layers, FileClock, CheckCircle2, Send, Plus, MoreVertical, Eye, Edit2, Check, X, XCircle, Trash2, ShoppingCart
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { formatDisplayDateRange } from '../../utils/dateFormat';
import {
  demandConsolidationsStore,
  demandConsolidationLinesStore,
  type DemandConsolidationRecord,
  consolidationBasisOptions,
  consolidationStatusOptions,
  getBasisLabel,
  getConsolidationStatusLabel,
  getConsolidationStatusColor,
  getActiveConsolidationLineCount,
  getConsolidationEstimatedTotal
} from './demandConsolidationData';
import {
  procurementUnitOptions,
  getEntityLabel,
  getUnitLabel,
  getCategoryLabel,
  formatMoney
} from './purchaseRequisitionData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenConsolidationStatusTransition = (row: DemandConsolidationRecord) => {
  openStatusModal({
    entityType: 'Demand Consolidation',
    entityName: row.code,
    current: row.consolidation_status_lookup_value_id,
    currentLabel: getConsolidationStatusLabel(row.consolidation_status_lookup_value_id),
    currentColor: getConsolidationStatusColor(row.consolidation_status_lookup_value_id),
    options: consolidationStatusOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: getConsolidationStatusColor(opt.value as DemandConsolidationRecord['consolidation_status_lookup_value_id']),
      requiresReason: opt.value === 'cancelled',
      reasonLabel: 'Cancellation Reason',
      reasonPlaceholder: `Explain why worksheet ${row.code} is cancelled...`
    })),
    onApply: (nextStatus, reason) => {
      row.consolidation_status_lookup_value_id = nextStatus as DemandConsolidationRecord['consolidation_status_lookup_value_id'];
      toast.success(
        `${row.code} status updated to ${getConsolidationStatusLabel(row.consolidation_status_lookup_value_id)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenConsolidationStateTransition = (row: DemandConsolidationRecord) => {
  openStateModal({
    entityType: 'Demand Consolidation',
    entityName: row.code,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `${row.code} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Demand Consolidation' }];

// ─── Table State ─────────────────────────────────────────────────────────────
const searchQuery = ref('');
const currentPage = ref(1);
const perPage = ref(10);
const currentSort = ref('window_from');
const sortOrder = ref<'asc' | 'desc'>('desc');

const filterBasis = ref('');
const filterStatus = ref('');
const filterUnit = ref('');
const filterState = ref('');
const selectedWorksheetIds = ref<number[]>([]);

const sortOptions: SortOption[] = [
  { key: 'window_from', label: 'Required Window' },
  { key: 'code', label: 'Worksheet Code' },
  { key: 'name', label: 'Worksheet Name' }
];

const worksheetColumns = ref<ColumnDef[]>([
  { key: 'name', label: 'Worksheet Name', visible: true, sortable: true, hideable: false },
  { key: 'basis', label: 'Basis', visible: true, sortable: false },
  { key: 'unit', label: 'Procurement Unit', visible: true, sortable: false },
  { key: 'window', label: 'Required Window', visible: true, sortable: true },
  { key: 'lines_count', label: 'Lines', visible: true, sortable: false },
  { key: 'estimated_total', label: 'Est. Total', visible: true, sortable: false },
  { key: 'status', label: 'Status', visible: true, sortable: false },
  { key: 'state', label: 'State', visible: false, sortable: false },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false },
  // Secondary columns (hidden by default in Column Hider)
  { key: 'entity', label: 'Entity', visible: false, sortable: false },
  { key: 'category', label: 'Category Scope', visible: false, sortable: false },
  { key: 'rfq', label: 'Converted RFQ', visible: false, sortable: false }
]);

const isColVisible = (key: string) =>
  worksheetColumns.value.find((c) => c.key === key)?.visible !== false;

const visibleColumnCount = computed(
  () => worksheetColumns.value.filter((c) => c.visible !== false).length
);

const toggleWorksheetCol = (key: string) => {
  const c = worksheetColumns.value.find((col) => col.key === key);
  if (c && c.hideable !== false) c.visible = !c.visible;
};

// ─── KPI Metrics ─────────────────────────────────────────────────────────────
const totalCount = computed(() => demandConsolidationsStore.value.length);
const draftCount = computed(
  () =>
    demandConsolidationsStore.value.filter(
      (w) => w.consolidation_status_lookup_value_id === 'draft'
    ).length
);
const confirmedCount = computed(
  () =>
    demandConsolidationsStore.value.filter(
      (w) => w.consolidation_status_lookup_value_id === 'confirmed'
    ).length
);
const convertedCount = computed(
  () =>
    demandConsolidationsStore.value.filter(
      (w) => w.consolidation_status_lookup_value_id === 'converted'
    ).length
);

// ─── Filtering & Sorting ─────────────────────────────────────────────────────
const activeFilterCount = computed(() => {
  let c = 0;
  if (filterBasis.value) c++;
  if (filterStatus.value) c++;
  if (filterUnit.value) c++;
  if (filterState.value) c++;
  return c;
});

const resetWorksheetFilters = () => {
  filterBasis.value = '';
  filterStatus.value = '';
  filterUnit.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const filteredWorksheets = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return demandConsolidationsStore.value
    .filter((w) => {
      if (filterBasis.value && w.basis_lookup_value_id !== filterBasis.value) return false;
      if (filterStatus.value && w.consolidation_status_lookup_value_id !== filterStatus.value) return false;
      if (filterUnit.value && w.procurement_unit_id !== filterUnit.value) return false;
      if (filterState.value && w.state !== filterState.value) return false;
      if (q) {
        const hay = [
          w.code,
          w.name,
          getBasisLabel(w.basis_lookup_value_id),
          getUnitLabel(w.procurement_unit_id),
          getEntityLabel(w.entity_id)
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const dir = sortOrder.value === 'asc' ? 1 : -1;
      if (currentSort.value === 'code') return a.code.localeCompare(b.code) * dir;
      if (currentSort.value === 'name') return a.name.localeCompare(b.name) * dir;
      return a.window_from.localeCompare(b.window_from) * dir;
    });
});

const paginatedWorksheets = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredWorksheets.value.slice(start, start + perPage.value);
});

const isAllWorksheetsSelected = computed(
  () =>
    paginatedWorksheets.value.length > 0 &&
    paginatedWorksheets.value.every((w) => selectedWorksheetIds.value.includes(w.id))
);

const toggleAllWorksheets = (checked: boolean) => {
  if (checked) {
    selectedWorksheetIds.value = Array.from(
      new Set([...selectedWorksheetIds.value, ...paginatedWorksheets.value.map((w) => w.id)])
    );
  } else {
    const ids = new Set(paginatedWorksheets.value.map((w) => w.id));
    selectedWorksheetIds.value = selectedWorksheetIds.value.filter((id) => !ids.has(id));
  }
};

const toggleWorksheetRow = (id: number, checked: boolean) => {
  if (checked) {
    if (!selectedWorksheetIds.value.includes(id)) selectedWorksheetIds.value.push(id);
  } else {
    selectedWorksheetIds.value = selectedWorksheetIds.value.filter((x) => x !== id);
  }
};

const selectAllFiltered = () => {
  selectedWorksheetIds.value = filteredWorksheets.value.map((w) => w.id);
};

// ─── Actions ─────────────────────────────────────────────────────────────────
const goToCreate = () => router.push('/procurement/demand-consolidation/create');
const goToDetail = (row: DemandConsolidationRecord) =>
  router.push(`/procurement/demand-consolidation/${row.id}`);
const goToEdit = (row: DemandConsolidationRecord) =>
  router.push(`/procurement/demand-consolidation/${row.id}/edit`);

const isEditable = (row: DemandConsolidationRecord) =>
  row.consolidation_status_lookup_value_id === 'draft';

const handleToggleState = async (row: DemandConsolidationRecord) => {
  const nextState = row.state === 'active' ? 'inactive' : 'active';
  const ok = await (nextState === 'inactive' ? confirmDeactivate : confirmActivate)({
    entityType: 'Consolidation Worksheet',
    entityName: row.code
  });
  if (!ok) return;
  row.state = nextState;
  toast.success(`${row.code} marked as ${row.state === 'active' ? 'Active' : 'Inactive'}.`);
};

const handleDelete = async (row: DemandConsolidationRecord) => {
  const ok = await confirmDelete({
    entityType: 'Consolidation Worksheet',
    entityName: row.code
  });
  if (!ok) return;
  demandConsolidationLinesStore.value = demandConsolidationLinesStore.value.filter(
    (l) => l.demand_consolidation_id !== row.id
  );
  demandConsolidationsStore.value = demandConsolidationsStore.value.filter((w) => w.id !== row.id);
  selectedWorksheetIds.value = selectedWorksheetIds.value.filter((id) => id !== row.id);
  toast.success(`${row.code} deleted.`);
};

const handleBatchDeleteWorksheets = async () => {
  const set = new Set(selectedWorksheetIds.value);
  const count = set.size;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Consolidation Worksheet' : 'Consolidation Worksheets',
    entityName:
      count === 1
        ? demandConsolidationsStore.value.find((w) => w.id === selectedWorksheetIds.value[0])?.code ?? '1 selected worksheet'
        : `${count} selected consolidation worksheets`,
    count
  });
  if (!ok) return;
  demandConsolidationLinesStore.value = demandConsolidationLinesStore.value.filter(
    (l) => !set.has(l.demand_consolidation_id)
  );
  demandConsolidationsStore.value = demandConsolidationsStore.value.filter((w) => !set.has(w.id));
  selectedWorksheetIds.value = [];
  toast.success(`Deleted ${count} consolidation worksheet${count === 1 ? '' : 's'}.`);
};

const handleConfirmWorksheet = (row: DemandConsolidationRecord) => {
  if (getActiveConsolidationLineCount(row.id) === 0) {
    toast.error('Include at least one active requisition line before confirming.');
    return;
  }
  row.consolidation_status_lookup_value_id = 'confirmed';
  toast.success(`${row.code} confirmed and ready for RFQ or PO conversion.`);
};

const handleConvertToPo = (row: DemandConsolidationRecord) => {
  if (getActiveConsolidationLineCount(row.id) === 0) {
    toast.error('Include at least one active requisition line before converting to a PO.');
    return;
  }
  const poNumber = `PO-2026-${String(row.id).slice(-3).padStart(4, '0')}`;
  row.converted_po_number = poNumber;
  row.consolidation_status_lookup_value_id = 'converted';
  toast.success(`${row.code} converted to Purchase Order ${poNumber}.`);
};

const handleConvertToRfq = (row: DemandConsolidationRecord) => {
  if (getActiveConsolidationLineCount(row.id) === 0) {
    toast.error('Include at least one active requisition line before converting to an RFQ.');
    return;
  }
  router.push({
    path: '/procurement/rfqs/create',
    query: { consolidationId: String(row.id) }
  });
};

const handleCancelWorksheet = (row: DemandConsolidationRecord) => {
  const now = new Date();
  const timestamp = `${now.toISOString().split('T')[0]} ${now.toTimeString().slice(0, 5)}`;
  row.consolidation_status_lookup_value_id = 'cancelled';
  demandConsolidationLinesStore.value.forEach((l) => {
    if (l.demand_consolidation_id === row.id && !l.excluded_at) {
      l.excluded_at = timestamp;
      l.exclusion_reason = 'Worksheet cancelled — quantity returned to sourcing pool.';
    }
  });
  toast.warning(`${row.code} cancelled; all included lines were released.`);
};

const getWorksheetActions = (row: DemandConsolidationRecord): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [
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
    }
  ];

  if (row.consolidation_status_lookup_value_id === 'draft') {
    items.push(
      { key: 'div-lifecycle', divider: true },
      {
        key: 'confirm',
        label: 'Confirm',
        icon: CheckCircle2,
        onClick: () => handleConfirmWorksheet(row)
      },
      {
        key: 'cancel',
        label: 'Cancel',
        icon: XCircle,
        destructive: true,
        onClick: () => handleCancelWorksheet(row)
      }
    );
  } else if (row.consolidation_status_lookup_value_id === 'confirmed') {
    items.push(
      { key: 'div-lifecycle', divider: true },
      {
        key: 'convert-rfq',
        label: 'Convert to RFQ',
        icon: Send,
        onClick: () => handleConvertToRfq(row)
      },
      {
        key: 'convert-po',
        label: 'Convert to PO',
        icon: ShoppingCart,
        onClick: () => handleConvertToPo(row)
      },
      {
        key: 'cancel',
        label: 'Cancel',
        icon: XCircle,
        destructive: true,
        onClick: () => handleCancelWorksheet(row)
      }
    );
  }

  items.push(
    { key: 'div-state', divider: true },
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
      disabled: row.consolidation_status_lookup_value_id === 'converted',
      onClick: () => handleDelete(row)
    }
  );
  return items;
};
</script>

<template>
  <div class="dc-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <div class="metrics-grid">
      <MetricCard
        label="Total Worksheets"
        :value="totalCount"
        subtext="All consolidation batches"
        :icon="Layers"
        :show-menu="false"
      />
      <MetricCard
        label="Draft Worksheets"
        :value="draftCount"
        subtext="Open for adding approved PR lines"
        :icon="FileClock"
        :show-menu="false"
      />
      <MetricCard
        label="Confirmed"
        :value="confirmedCount"
        subtext="Locked and ready for RFQ"
        :icon="CheckCircle2"
        :show-menu="false"
      />
      <MetricCard
        label="Converted to RFQ"
        :value="convertedCount"
        subtext="Sourced through tender or RFQ"
        :icon="Send"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Demand Consolidation"
      subtitle="Buyer worksheets that merge approved requisition lines across departments into unified sourcing actions."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search consolidation..."
      :showSearch="true"
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      v-model:currentSort="currentSort"
      v-model:sortOrder="sortOrder"
      :showColumns="true"
      :columns="worksheetColumns"
      :showFullscreen="true"
      :showPagination="true"
      :totalEntries="filteredWorksheets.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      @toggleColumn="toggleWorksheetCol"
      @resetFilter="resetWorksheetFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="goToCreate">
          <template #icon-left><Plus :size="15" /></template>
          Create Consolidation
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterBasis"
            label="Consolidation Basis"
            placeholder="All Bases"
            :options="[{ value: '', label: 'All Bases' }, ...consolidationBasisOptions]"
            clearable
          />
          <FormSelect
            v-model="filterUnit"
            label="Procurement Unit"
            placeholder="All Units"
            :options="[{ value: '', label: 'All Units' }, ...procurementUnitOptions]"
            clearable
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="All Statuses"
            :options="[{ value: '', label: 'All Statuses' }, ...consolidationStatusOptions]"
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
          <AppButton variant="outline" size="md" @click="resetWorksheetFilters">Reset Filters</AppButton>
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox size="sm"
                  :modelValue="isAllWorksheetsSelected"
                  @update:modelValue="(v) => toggleAllWorksheets(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('name')" class="th-lead">
              <div class="lead-cell-wrap">

                <span>Worksheet Name</span>
              </div>
            </th>
            <th v-if="isColVisible('basis')">Basis</th>
            <th v-if="isColVisible('unit')">Procurement Unit</th>
            <th v-if="isColVisible('entity')">Entity</th>
            <th v-if="isColVisible('category')">Category Scope</th>
            <th v-if="isColVisible('window')">Required Window</th>
            <th v-if="isColVisible('lines_count')" class="th-right">Lines</th>
            <th v-if="isColVisible('estimated_total')" class="th-right">Est. Total</th>
            <th v-if="isColVisible('rfq')">Converted RFQ</th>
            <th v-if="isColVisible('status')">Status</th>
            <th v-if="isColVisible('state')">State</th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedWorksheets.length === 0">
            <td :colspan="visibleColumnCount + 2" class="empty-row-cell">
              <div class="empty-state-box">
                <Layers :size="32" class="empty-state-icon" />
                <p class="empty-state-title">No consolidation worksheets found</p>
                <p class="empty-state-sub">
                  Adjust your search or filters, or create a new consolidation worksheet to gather approved requisition lines.
                </p>
              </div>
            </td>
          </tr>

          <tr
            v-for="(row, _rowIdx) in paginatedWorksheets"
            :key="row.id"
            class="erp-row"
            :class="{ 'row-selected': selectedWorksheetIds.includes(row.id) }"
            @click="goToDetail(row)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                  :modelValue="selectedWorksheetIds.includes(row.id)"
                  @update:modelValue="(v) => toggleWorksheetRow(row.id, Boolean(v))"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('name')" class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <div class="lead-text-stack" @click="goToDetail(row)">
                  <span class="cell-primary-title">{{ row.name }}</span>
                  <span class="cell-subtext">{{ row.code }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('basis')">
              <span class="tertiary-plain-text">{{ getBasisLabel(row.basis_lookup_value_id) }}</span>
            </td>
            <td v-if="isColVisible('unit')">
              <span class="tertiary-plain-text">{{ getUnitLabel(row.procurement_unit_id) }}</span>
            </td>
            <td v-if="isColVisible('entity')">
              <span class="tertiary-plain-text">{{ getEntityLabel(row.entity_id) }}</span>
            </td>
            <td v-if="isColVisible('category')">
              <span class="tertiary-plain-text">
                {{ row.procurement_category_id ? getCategoryLabel(row.procurement_category_id) : 'Any Category' }}
              </span>
            </td>
            <td v-if="isColVisible('window')">
              <span class="tertiary-plain-text">{{ formatDisplayDateRange(row.window_from, row.window_to) }}</span>
            </td>
            <td v-if="isColVisible('lines_count')" class="td-right">
              <span class="tertiary-plain-text">{{ getActiveConsolidationLineCount(row.id) }}</span>
            </td>
            <td v-if="isColVisible('estimated_total')" class="td-right">
              <span class="cell-amount-text">
                <MoneyValue :value="formatMoney(getConsolidationEstimatedTotal(row.id), row.currency_id)" />
              </span>
            </td>
            <td v-if="isColVisible('rfq')">
              <span class="tertiary-plain-text">{{ row.converted_rfq_number || '—' }}</span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                clickable
                :color="getConsolidationStatusColor(row.consolidation_status_lookup_value_id)"
                size="sm"
                title="Click to change consolidation status"
                @click="handleOpenConsolidationStatusTransition(row)"
              >
                {{ getConsolidationStatusLabel(row.consolidation_status_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                size="sm"
                :color="row.state === 'active' ? 'success' : 'gray'"
                title="Click to change record state"
                @click="handleOpenConsolidationStateTransition(row)"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getWorksheetActions(row)" minWidth="196px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    title="Worksheet Actions"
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
      :show="selectedWorksheetIds.length > 0"
      :selectedCount="selectedWorksheetIds.length"
      :totalCount="filteredWorksheets.length"
      :showChangeStatus="false"
      :showDuplicate="false"
      :showEdit="false"
      :showMore="false"
      @selectAll="selectAllFiltered"
      @clear="selectedWorksheetIds = []"
      @delete="handleBatchDeleteWorksheets"
    />
  </div>
</template>

<style scoped>
.dc-page {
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
