<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  Eye,
  Edit2,
  Trash2,
  ArrowLeftRight,
  MoreVertical,
  Receipt,
  ToggleLeft,
  ToggleRight,
  ArrowUp,
  ArrowDown,
  Truck,
  CheckCircle2,
  Banknote
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable from '../../components/common/tables/AppDataTable.vue';
import { type ColumnDef, type SortOption } from '../../components/common/tables/BaseTable.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import { formatDisplayDate } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import {
  supplierReturnsStore,
  type SupplierReturnRecord,
  supplierReturnTypeOptions,
  storeLocationOptions,
  formatCurrency,
  getReturnStatusBadgeColor
} from './goodsReceiptData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmAction } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const returnStatusList = ['draft', 'approved', 'dispatched', 'acknowledged', 'replaced', 'credited', 'closed', 'cancelled'] as const;
const handleOpenReturnStatusTransition = (rtv: SupplierReturnRecord) => {
  const reasonRequired = new Set(['closed', 'cancelled']);
  openStatusModal({
    entityType: 'Supplier Return',
    entityName: rtv.return_number,
    current: rtv.status,
    currentLabel: formatStatusLabel(rtv.status),
    currentColor: getReturnStatusBadgeColor(rtv.status),
    options: returnStatusList.map((st) => ({
      value: st,
      label: formatStatusLabel(st),
      color: getReturnStatusBadgeColor(st),
      requiresReason: reasonRequired.has(st),
      reasonLabel: `${formatStatusLabel(st)} Reason`,
      reasonPlaceholder: `Enter reason for marking return ${rtv.return_number} as ${formatStatusLabel(st)}...`
    })),
    onApply: (nextStatus, reason) => {
      rtv.status = nextStatus as SupplierReturnRecord['status'];
      toast.success(
        `${rtv.return_number} status updated to ${formatStatusLabel(rtv.status)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenReturnStateTransition = (rtv: SupplierReturnRecord) => {
  openStateModal({
    entityType: 'Supplier Return',
    entityName: rtv.return_number,
    current: rtv.state,
    onApply: (nextState, reason) => {
      rtv.state = nextState;
      toast.success(
        `${rtv.return_number} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Supplier Returns' }];

// ─── KPI Metrics (Bare on #FAFAFA canvas — no top tabs) ─────────────────────
const totalReturnsCount = computed(() => supplierReturnsStore.value.length);

const inFlightCount = computed(
  () =>
    supplierReturnsStore.value.filter((r) =>
      ['draft', 'approved', 'dispatched', 'acknowledged'].includes(r.status)
    ).length
);

const settledCount = computed(
  () =>
    supplierReturnsStore.value.filter((r) =>
      ['credited', 'replaced', 'closed'].includes(r.status)
    ).length
);

const totalReturnValue = computed(() =>
  supplierReturnsStore.value.reduce((sum, r) => sum + Number(r.total_return_value || 0), 0)
);

const formatCompactEtb = (amount: number): string => {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (Math.abs(safe) >= 1_000_000) return `ETB ${(safe / 1_000_000).toFixed(2)}M`;
  if (Math.abs(safe) >= 10_000) return `ETB ${(safe / 1_000).toFixed(1)}K`;
  return formatCurrency(safe, 'ETB');
};

// ─── Search, Filter, Sort & Pagination State ────────────────────────────────
const searchQuery = ref('');
const filterType = ref('');
const filterLocation = ref('');
const filterStatus = ref('');
const filterState = ref('');

const sortKey = ref('returned_at');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

const statusFilterOptions = [
  { value: 'draft', label: 'Draft' },
  { value: 'approved', label: 'Approved' },
  { value: 'dispatched', label: 'Dispatched' },
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'replaced', label: 'Replaced' },
  { value: 'credited', label: 'Credited' },
  { value: 'closed', label: 'Closed' },
  { value: 'cancelled', label: 'Cancelled' }
];

const stateFilterOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

// ─── 7 Clean Default Columns; Secondary SQL Fields & State in Column Hider ──
const columns = ref<ColumnDef[]>([
  { key: 'return_number', label: 'Return', visible: true, hideable: false },
  { key: 'supplier_name', label: 'Supplier', visible: true },
  { key: 'return_type', label: 'Type', visible: true },
  { key: 'returned_at', label: 'Returned', visible: true },
  { key: 'total_return_value', label: 'Return Value', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'purchase_order_number', label: 'Purchase Order', visible: false },
  { key: 'goods_inspection_number', label: 'Inspection Ref', visible: false },
  { key: 'supplier_claim_number', label: 'Supplier Claim', visible: false },
  { key: 'location_name', label: 'Store Location', visible: false },
  { key: 'gate_pass_number', label: 'Gate Pass', visible: false },
  { key: 'expects_credit_note', label: 'Recovery Mode', visible: false },
  { key: 'stock_operation_id', label: 'Stock Op #', visible: false },
  { key: 'supplier_debit_note_id', label: 'Debit Note #', visible: false },
  { key: 'replacement_due_date', label: 'Replacement Due', visible: false },
  { key: 'posted_at', label: 'Posted Date', visible: false },
  { key: 'supplier_acknowledged_at', label: 'Acknowledged', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'returned_at', label: 'Returned Date' },
  { key: 'return_number', label: 'Return #' },
  { key: 'supplier_name', label: 'Supplier' },
  { key: 'total_return_value', label: 'Return Value' },
  { key: 'status', label: 'Status' }
];

const toggleHeaderSort = (key: string) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
};

const activeFilterCount = computed(
  () =>
    [filterType.value, filterLocation.value, filterStatus.value, filterState.value].filter(Boolean)
      .length
);

const resetFilters = () => {
  searchQuery.value = '';
  filterType.value = '';
  filterLocation.value = '';
  filterStatus.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

watch([searchQuery, filterType, filterLocation, filterStatus, filterState], () => {
  currentPage.value = 1;
});

// ─── Short Display Formatters ───────────────────────────────────────────────
const formatStatusLabel = (status: string): string =>
  status
    .split('_')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');

const formatTypeShortLabel = (type: string): string => {
  const map: Record<string, string> = {
    quality: 'Quality',
    over_delivery: 'Over-Delivery',
    wrong_item: 'Wrong Item',
    damaged: 'Damaged',
    expired: 'Expired',
    recall: 'Recall',
    receipt_reversal: 'Receipt Reversal'
  };
  return map[type] ?? formatStatusLabel(type);
};

// ─── Filtered, Sorted & Paginated Rows ──────────────────────────────────────
const filteredReturns = computed(() => {
  let list = [...supplierReturnsStore.value];

  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim();
    list = list.filter(
      (rtv) =>
        rtv.return_number.toLowerCase().includes(q) ||
        rtv.goods_receipt_number.toLowerCase().includes(q) ||
        rtv.purchase_order_number.toLowerCase().includes(q) ||
        rtv.supplier_name.toLowerCase().includes(q) ||
        (rtv.goods_inspection_number && rtv.goods_inspection_number.toLowerCase().includes(q)) ||
        (rtv.supplier_claim_number && rtv.supplier_claim_number.toLowerCase().includes(q)) ||
        (rtv.gate_pass_number && rtv.gate_pass_number.toLowerCase().includes(q)) ||
        rtv.reason.toLowerCase().includes(q)
    );
  }

  if (filterType.value) list = list.filter((rtv) => rtv.return_type === filterType.value);
  if (filterLocation.value)
    list = list.filter((rtv) => String(rtv.location_id) === filterLocation.value);
  if (filterStatus.value) list = list.filter((rtv) => rtv.status === filterStatus.value);
  if (filterState.value) list = list.filter((rtv) => rtv.state === filterState.value);

  list.sort((a: any, b: any) => {
    const valA = a[sortKey.value] ?? '';
    const valB = b[sortKey.value] ?? '';
    if (typeof valA === 'number' && typeof valB === 'number') {
      return sortOrder.value === 'asc' ? valA - valB : valB - valA;
    }
    const cmp = String(valA).localeCompare(String(valB));
    return sortOrder.value === 'asc' ? cmp : -cmp;
  });

  return list;
});

const paginatedReturns = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredReturns.value.slice(start, start + perPage.value);
});

// ─── Column Visibility & Selection Helpers ──────────────────────────────────
const isColVisible = (key: string) => {
  const col = columns.value.find((c) => c.key === key);
  return col ? col.visible !== false : true;
};

const visibleColCount = computed(() => columns.value.filter((c) => c.visible !== false).length);

const handleToggleColumn = (key: string) => {
  const col = columns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = col.visible === false;
};

const isAllSelected = computed(
  () =>
    paginatedReturns.value.length > 0 &&
    paginatedReturns.value.every((rtv) => selectedRowIds.value.includes(rtv.id))
);

const isPartiallySelected = computed(
  () =>
    paginatedReturns.value.some((rtv) => selectedRowIds.value.includes(rtv.id)) &&
    !isAllSelected.value
);

const toggleSelectAll = (checked: boolean) => {
  const pageIds = paginatedReturns.value.map((rtv) => rtv.id);
  if (checked) {
    selectedRowIds.value = Array.from(new Set([...selectedRowIds.value, ...pageIds]));
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((id) => !pageIds.includes(id));
  }
};

const selectAllFiltered = () => {
  selectedRowIds.value = filteredReturns.value.map((rtv) => rtv.id);
};

const toggleSelectRow = (id: number) => {
  selectedRowIds.value = selectedRowIds.value.includes(id)
    ? selectedRowIds.value.filter((item) => item !== id)
    : [...selectedRowIds.value, id];
};

// ─── Locks, Confirmations & Clean Row Kebab Actions ─────────────────────────
const isReturnDeleteLocked = (rtv: SupplierReturnRecord) =>
  Boolean(rtv.posted_at) ||
  ['approved', 'dispatched', 'acknowledged', 'credited', 'replaced', 'closed'].includes(rtv.status);

const isReturnDeactivateLocked = (rtv: SupplierReturnRecord) =>
  rtv.state === 'active' &&
  (Boolean(rtv.posted_at) || ['credited', 'replaced', 'closed'].includes(rtv.status));

const handleToggleState = async (rtv: SupplierReturnRecord) => {
  const deactivating = rtv.state === 'active';
  const confirmed = await confirmAction({
    tone: deactivating ? 'warning' : 'success',
    title: deactivating ? 'Deactivate supplier return?' : 'Activate supplier return?',
    entityType: 'Supplier Return',
    entityName: `${rtv.return_number} — ${rtv.supplier_name}`,
    message: deactivating
      ? 'Deactivated returns remain in audit history but are excluded from active workflows.'
      : 'This will restore the supplier return to active state.',
    confirmLabel: deactivating ? 'Deactivate' : 'Activate'
  });
  if (!confirmed) return;
  rtv.state = deactivating ? 'inactive' : 'active';
  toast.success(
    deactivating ? `${rtv.return_number} marked Inactive.` : `${rtv.return_number} restored to Active.`
  );
};

const handleDeleteSingle = async (rtv: SupplierReturnRecord) => {
  if (isReturnDeleteLocked(rtv)) {
    toast.error('Approved, dispatched, or settled supplier returns cannot be deleted.');
    return;
  }
  const confirmed = await confirmDelete({
    entityType: 'Supplier Return',
    entityName: `${rtv.return_number} — ${rtv.supplier_name}`
  });
  if (!confirmed) return;
  supplierReturnsStore.value = supplierReturnsStore.value.filter((item) => item.id !== rtv.id);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== rtv.id);
  toast.success(`Deleted ${rtv.return_number}.`);
};

const handleBatchDeactivate = async () => {
  const targets = supplierReturnsStore.value.filter(
    (rtv) => selectedRowIds.value.includes(rtv.id) && rtv.state === 'active'
  );
  if (targets.length === 0) {
    toast.info('Selected returns are already inactive.');
    return;
  }
  if (targets.some((rtv) => isReturnDeactivateLocked(rtv))) {
    toast.error('Posted or settled supplier returns cannot be deactivated.');
    return;
  }
  const confirmed = await confirmAction({
    tone: 'warning',
    title: `Deactivate ${targets.length} supplier return${targets.length === 1 ? '' : 's'}?`,
    entityType: 'Supplier Return',
    entityName: `${targets.length} selected`,
    message: 'Deactivated records remain archived for audit history.',
    confirmLabel: 'Deactivate'
  });
  if (!confirmed) return;
  targets.forEach((rtv) => {
    rtv.state = 'inactive';
  });
  selectedRowIds.value = [];
  toast.success(`Deactivated ${targets.length} supplier return(s).`);
};

const handleBatchDelete = async () => {
  const locked = supplierReturnsStore.value.filter(
    (rtv) => selectedRowIds.value.includes(rtv.id) && isReturnDeleteLocked(rtv)
  );
  if (locked.length > 0) {
    toast.error('Approved, dispatched, or settled supplier returns cannot be deleted.');
    return;
  }
  const count = selectedRowIds.value.length;
  const confirmed = await confirmDelete({
    entityType: 'Supplier Return',
    count
  });
  if (!confirmed) return;
  supplierReturnsStore.value = supplierReturnsStore.value.filter(
    (rtv) => !selectedRowIds.value.includes(rtv.id)
  );
  selectedRowIds.value = [];
  toast.success(`Deleted ${count} supplier return(s).`);
};

const getRowActionItems = (rtv: SupplierReturnRecord): DropdownMenuItem[] => [
  {
    key: 'view',
    label: 'View',
    icon: Eye,
    onClick: () => router.push(`/procurement/returns/${rtv.id}`)
  },
  {
    key: 'edit',
    label: 'Edit',
    icon: Edit2,
    disabled: rtv.status !== 'draft',
    onClick: () => router.push(`/procurement/returns/${rtv.id}/edit`)
  },
  {
    key: 'open-grn',
    label: 'Open GRN',
    icon: Receipt,
    onClick: () => router.push(`/procurement/receipts/${rtv.goods_receipt_id}`)
  },
  {
    key: 'toggle-state',
    label: rtv.state === 'active' ? 'Deactivate' : 'Activate',
    icon: rtv.state === 'active' ? ToggleLeft : ToggleRight,
    disabled: isReturnDeactivateLocked(rtv),
    onClick: () => handleToggleState(rtv)
  },
  { key: 'div-del', label: '', divider: true },
  {
    key: 'delete',
    label: 'Delete',
    icon: Trash2,
    destructive: true,
    disabled: isReturnDeleteLocked(rtv),
    onClick: () => handleDeleteSingle(rtv)
  }
];
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Bare 4 KPI Cards on #FAFAFA canvas -->
    <div class="metrics-grid">
      <MetricCard
        label="Total Returns"
        :value="totalReturnsCount"
        subtext="Recorded RTV notes"
        :icon="ArrowLeftRight"
        :show-menu="false"
      />
      <MetricCard
        label="In-Flight Dispatches"
        :value="inFlightCount"
        subtext="Pending exit or receipt"
        :icon="Truck"
        :show-menu="false"
      />
      <MetricCard
        label="Settled Returns"
        :value="settledCount"
        subtext="Credited, replaced, or closed"
        :icon="CheckCircle2"
        :show-menu="false"
      />
      <MetricCard
        label="Total Return Value"
        :value="formatCompactEtb(totalReturnValue)"
        subtext="Cumulative returned valuation"
        :icon="Banknote"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Supplier Returns"
      subtitle="Manage Return-to-Vendor dispatches, post stock reversals to Inventory, and track supplier replacements or credit notes."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search return..."
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      :showColumns="true"
      :columns="columns"
      :showFullscreen="true"
      :totalEntries="filteredReturns.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :showPagination="true"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton
          variant="primary"
          size="md"
          @click="router.push('/procurement/returns/create')"
        >
          <template #icon-left><Plus :size="15" /></template>
          Create Supplier Return
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterType"
            label="Return Type"
            placeholder="All Types"
            :options="supplierReturnTypeOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterLocation"
            label="Store Location"
            placeholder="All Stores"
            :options="storeLocationOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="All Statuses"
            :options="statusFilterOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterState"
            label="State"
            placeholder="All States"
            :options="stateFilterOptions"
            :clearable="true"
            :teleport="true"
          />
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox size="sm"
                  :modelValue="isAllSelected"
                  :indeterminate="isPartiallySelected"
                  aria-label="Select all supplier returns"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('return_number')" class="th-lead">
              <div class="lead-cell-wrap">

                <button
                  type="button"
                  class="th-sort-btn"
                  @click="toggleHeaderSort('return_number')"
                >
                  <span>Return</span>
                  <ArrowUp
                    v-if="sortKey === 'return_number' && sortOrder === 'asc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                  <ArrowDown
                    v-else-if="sortKey === 'return_number' && sortOrder === 'desc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                </button>
              </div>
            </th>
            <th v-if="isColVisible('supplier_name')">
              <button type="button" class="th-sort-btn" @click="toggleHeaderSort('supplier_name')">
                <span>Supplier</span>
                <ArrowUp
                  v-if="sortKey === 'supplier_name' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'supplier_name' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('return_type')">Type</th>
            <th v-if="isColVisible('returned_at')">
              <button type="button" class="th-sort-btn" @click="toggleHeaderSort('returned_at')">
                <span>Returned</span>
                <ArrowUp
                  v-if="sortKey === 'returned_at' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'returned_at' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('total_return_value')" class="th-right">
              <button
                type="button"
                class="th-sort-btn th-sort-btn--right"
                @click="toggleHeaderSort('total_return_value')"
              >
                <span>Return Value</span>
                <ArrowUp
                  v-if="sortKey === 'total_return_value' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'total_return_value' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('status')">
              <button type="button" class="th-sort-btn" @click="toggleHeaderSort('status')">
                <span>Status</span>
                <ArrowUp
                  v-if="sortKey === 'status' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'status' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('purchase_order_number')">Purchase Order</th>
            <th v-if="isColVisible('goods_inspection_number')">Inspection Ref</th>
            <th v-if="isColVisible('supplier_claim_number')">Supplier Claim</th>
            <th v-if="isColVisible('location_name')">Store Location</th>
            <th v-if="isColVisible('gate_pass_number')">Gate Pass</th>
            <th v-if="isColVisible('expects_credit_note')">Recovery Mode</th>
            <th v-if="isColVisible('stock_operation_id')">Stock Op #</th>
            <th v-if="isColVisible('supplier_debit_note_id')">Debit Note #</th>
            <th v-if="isColVisible('replacement_due_date')">Replacement Due</th>
            <th v-if="isColVisible('posted_at')">Posted Date</th>
            <th v-if="isColVisible('supplier_acknowledged_at')">Acknowledged</th>
            <th v-if="isColVisible('state')">State</th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedReturns.length === 0">
            <td :colspan="visibleColCount + 2" class="empty-row-cell">
              <div class="empty-state-box">
                <ArrowLeftRight :size="30" class="empty-state-icon" />
                <p class="empty-state-title">No supplier returns found</p>
                <p class="empty-state-sub">
                  Adjust your search or filters, or create a new Return-to-Vendor note.
                </p>
              </div>
            </td>
          </tr>

          <tr
            v-for="(rtv, _rowIdx) in paginatedReturns"
            :key="rtv.id"
            class="erp-row"
            :class="{ 'row-selected': selectedRowIds.includes(rtv.id) }"
            @click="router.push(`/procurement/returns/${rtv.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                  :modelValue="selectedRowIds.includes(rtv.id)"
                  :aria-label="`Select ${rtv.return_number}`"
                  @update:modelValue="toggleSelectRow(rtv.id)"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('return_number')" class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <div
                  class="lead-text-stack"
                  @click="router.push(`/procurement/returns/${rtv.id}`)"
                >
                  <span class="cell-primary-title tabular-nums">{{ rtv.return_number }}</span>
                  <span class="cell-subtext tabular-nums">
                    {{ rtv.goods_receipt_number }} · {{ rtv.purchase_order_number }}
                  </span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('supplier_name')">
              <div class="supplier-inline">
                <BaseAvatar
                  :src="getSupplierLogoUrl(rtv.supplier_id, rtv.supplier_name)"
                  :name="rtv.supplier_name"
                  size="xs"
                  status="company"
                  :bordered="true"
                  :placeholder="!getSupplierLogoUrl(rtv.supplier_id, rtv.supplier_name)"
                />
                <span class="cell-tertiary-text cell-truncate">{{ rtv.supplier_name }}</span>
              </div>
            </td>
            <td v-if="isColVisible('return_type')">
              <span class="cell-tertiary-text">{{ formatTypeShortLabel(rtv.return_type) }}</span>
            </td>
            <td v-if="isColVisible('returned_at')">
              <span class="cell-tertiary-text tabular-nums">
                {{ formatDisplayDate(rtv.returned_at) }}
              </span>
            </td>
            <td v-if="isColVisible('total_return_value')" class="td-right">
              <span class="cell-amount-text tabular-nums">
                <MoneyValue :value="formatCurrency(rtv.total_return_value, 'ETB')" />
              </span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                clickable
                :color="getReturnStatusBadgeColor(rtv.status)"
                size="sm"
                title="Click to change return status"
                @click="handleOpenReturnStatusTransition(rtv)"
              >
                {{ formatStatusLabel(rtv.status) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('purchase_order_number')">
              <span class="cell-tertiary-text tabular-nums">{{ rtv.purchase_order_number }}</span>
            </td>
            <td v-if="isColVisible('goods_inspection_number')">
              <span class="cell-tertiary-text tabular-nums">
                {{ rtv.goods_inspection_number || '—' }}
              </span>
            </td>
            <td v-if="isColVisible('supplier_claim_number')">
              <span class="cell-tertiary-text tabular-nums">
                {{ rtv.supplier_claim_number || '—' }}
              </span>
            </td>
            <td v-if="isColVisible('location_name')">
              <span class="cell-tertiary-text cell-truncate">{{ rtv.location_name }}</span>
            </td>
            <td v-if="isColVisible('gate_pass_number')">
              <span class="cell-tertiary-text tabular-nums">
                {{ rtv.gate_pass_number || rtv.gate_pass_id || '—' }}
              </span>
            </td>
            <td v-if="isColVisible('expects_credit_note')">
              <span class="cell-tertiary-text">
                {{
                  rtv.expects_credit_note
                    ? 'Credit Note'
                    : rtv.replacement_due_date
                      ? 'Replacement'
                      : 'Stock Only'
                }}
              </span>
            </td>
            <td v-if="isColVisible('stock_operation_id')">
              <span class="cell-tertiary-text tabular-nums">
                {{ rtv.stock_operation_id ? `#${rtv.stock_operation_id}` : 'Pending' }}
              </span>
            </td>
            <td v-if="isColVisible('supplier_debit_note_id')">
              <span class="cell-tertiary-text tabular-nums">
                {{ rtv.supplier_debit_note_id ? `#${rtv.supplier_debit_note_id}` : '—' }}
              </span>
            </td>
            <td v-if="isColVisible('replacement_due_date')">
              <span class="cell-tertiary-text tabular-nums">
                {{ rtv.replacement_due_date ? formatDisplayDate(rtv.replacement_due_date) : '—' }}
              </span>
            </td>
            <td v-if="isColVisible('posted_at')">
              <span class="cell-tertiary-text tabular-nums">
                {{ rtv.posted_at ? formatDisplayDate(rtv.posted_at) : 'Pending' }}
              </span>
            </td>
            <td v-if="isColVisible('supplier_acknowledged_at')">
              <span class="cell-tertiary-text tabular-nums">
                {{
                  rtv.supplier_acknowledged_at
                    ? formatDisplayDate(rtv.supplier_acknowledged_at)
                    : 'Pending'
                }}
              </span>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="rtv.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenReturnStateTransition(rtv)"
              >
                {{ rtv.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActionItems(rtv)" align="right" minWidth="200px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    title="Return Actions"
                    aria-label="Return actions"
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
      :show="selectedRowIds.length > 0"
      :selectedCount="selectedRowIds.length"
      :totalCount="filteredReturns.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      :showDeactivate="true"
      :showDelete="true"
      @selectAll="selectAllFiltered"
      @clearSelection="selectedRowIds = []"
      @close="selectedRowIds = []"
      @deactivate="handleBatchDeactivate"
      @delete="handleBatchDelete"
    />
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

.filter-panel-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-end;
}

.filter-panel-grid > * {
  flex: 1 1 200px;
  min-width: 180px;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
  font-family: var(--qmt-font-family-sans);
}

.erp-table thead th {
  height: 36px;
  padding: 0 16px;
  text-align: left;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table tbody td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
  white-space: nowrap;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.erp-row {
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.erp-row:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
}

.erp-row.row-selected {
  background: var(--alias-color-background-primary, #fafafa);
}

.th-lead,
.td-lead {
  padding-left: 24px !important;
  min-width: 240px;
}

.th-right,
.td-right {
  text-align: left !important;
}

.th-actions,
.td-actions {
  width: 80px;
  text-align: center !important;
  padding-right: 24px !important;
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
  cursor: pointer;
}

/* Lead column primary = Secondary (#404040); subtext & standard columns = Tertiary (#737373) */
.cell-primary-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-tertiary-text {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-amount-text {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-truncate {
  display: inline-block;
  max-width: 210px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.th-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: transparent;
  border: none;
  padding: 0;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

.th-sort-btn--right {
  justify-content: flex-end;
  width: 100%;
}

.th-sort-icon {
  color: var(--alias-color-icon-secondary, #404040);
  flex-shrink: 0;
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--alias-color-icon-secondary, #404040);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  outline: none !important;
  transition: background-color 0.15s ease;
}

.btn-action-dots:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
}

.empty-row-cell {
  padding: 44px 24px !important;
  text-align: center;
}

.empty-state-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.empty-state-icon {
  color: var(--alias-color-icon-tertiary, #737373);
  margin-bottom: 4px;
}

.empty-state-title {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-state-sub {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.supplier-inline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 220px;
}
</style>
