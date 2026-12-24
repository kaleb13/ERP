<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  Eye,
  MoreVertical,
  PackageCheck,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  X
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { formatDisplayDate } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import {
  formatCurrency,
  formatGatePassReference,
  getReceiptStatusBadgeColor,
  goodsReceiptsStore,
  receiptStatusOptions,
  storeLocationOptions,
  type GoodsReceiptRecord
} from './goodsReceiptData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmDeactivate, confirmActivate, confirmAction } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenReceiptStatusTransition = (row: GoodsReceiptRecord) => {
  const validOptions = receiptStatusOptions.filter((o) => Boolean(o.value));
  const reasonRequired = new Set(['rejected', 'cancelled']);
  openStatusModal({
    entityType: 'Goods Receipt',
    entityName: row.receipt_number,
    current: row.status,
    currentLabel: formatStatusLabel(row.status),
    currentColor: getReceiptStatusBadgeColor(row.status),
    options: validOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: getReceiptStatusBadgeColor(opt.value as GoodsReceiptRecord['status']),
      requiresReason: reasonRequired.has(opt.value),
      reasonLabel: `${opt.label} Reason`,
      reasonPlaceholder: `Explain why goods receipt ${row.receipt_number} is marked ${opt.label}...`
    })),
    onApply: (nextStatus, reason) => {
      row.status = nextStatus as GoodsReceiptRecord['status'];
      toast.success(
        `${row.receipt_number} status updated to ${formatStatusLabel(row.status)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenReceiptStateTransition = (row: GoodsReceiptRecord) => {
  openStateModal({
    entityType: 'Goods Receipt',
    entityName: row.receipt_number,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `${row.receipt_number} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Goods Receipts' }];

// ─── 4 Operational KPIs (Bare on #FAFAFA Canvas) ──────────────────────────────
const hasReceiptVarianceOrHold = (r: GoodsReceiptRecord): boolean =>
  r.days_variance !== 0 ||
  r.lines.some(
    (l) =>
      l.tolerance_result === 'over' ||
      l.tolerance_result === 'under' ||
      l.quarantined_quantity > 0 ||
      l.rejected_quantity > 0
  );

const totalReceiptsCount = computed(() => goodsReceiptsStore.value.length);
const activeReceiptsCount = computed(
  () => goodsReceiptsStore.value.filter((r) => r.state === 'active').length
);
const postedCount = computed(
  () => goodsReceiptsStore.value.filter((r) => r.status === 'posted').length
);
const pendingVerificationCount = computed(
  () =>
    goodsReceiptsStore.value.filter((r) =>
      ['draft', 'received', 'pending_inspection', 'inspected', 'accepted', 'partially_accepted'].includes(
        r.status
      )
    ).length
);
const flaggedCount = computed(
  () => goodsReceiptsStore.value.filter((r) => hasReceiptVarianceOrHold(r)).length
);

// ─── Search, Filter, Sort & Pagination ────────────────────────────────────────
const searchQuery = ref('');
const filterStatus = ref('');
const filterLocation = ref('');
const filterTolerance = ref('');
const filterState = ref('');
const sortKey = ref('received_at');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

const columns = ref<ColumnDef[]>([
  { key: 'receipt_number', label: 'Goods Receipt', visible: true, hideable: false },
  { key: 'purchase_order', label: 'Purchase Order', visible: true },
  { key: 'supplier_name', label: 'Supplier', visible: true },
  { key: 'location_name', label: 'Receiving Store', visible: true },
  { key: 'received_at', label: 'Received Date', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'state', label: 'State', visible: false },
  { key: 'delivery_notice', label: 'Delivery Notice', visible: false },
  { key: 'gate_pass', label: 'Gate Pass', visible: false },
  { key: 'received_by', label: 'Receiving Officer', visible: false },
  { key: 'waybill_number', label: 'Waybill #', visible: false },
  { key: 'days_variance', label: 'Days Variance', visible: false },
  { key: 'stock_operation_id', label: 'Stock Op #', visible: false },
  { key: 'posted_at', label: 'Posted Date', visible: false },
  { key: 'driver_name', label: 'Driver', visible: false },
  { key: 'accepted_value', label: 'Accepted Value', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'received_at', label: 'Received Date' },
  { key: 'receipt_number', label: 'Receipt Number' },
  { key: 'supplier_name', label: 'Supplier' },
  { key: 'status', label: 'Status' }
];

const statusFilterOptions = computed(() => [
  { value: '', label: 'All Statuses' },
  ...receiptStatusOptions.filter((o) => o.value !== '')
]);

const locationFilterOptions = computed(() => [
  { value: '', label: 'All Stores' },
  ...storeLocationOptions
]);

const toleranceFilterOptions = [
  { value: '', label: 'All Tolerance States' },
  { value: 'flagged', label: 'Variance / QC Flagged' },
  { value: 'clean', label: 'Within Tolerance' }
];

const stateFilterOptions = [
  { value: '', label: 'All States' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

const activeFilterCount = computed(
  () =>
    [filterStatus.value, filterLocation.value, filterTolerance.value, filterState.value].filter(Boolean)
      .length
);

const resetFilters = () => {
  filterStatus.value = '';
  filterLocation.value = '';
  filterTolerance.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const isColVisible = (key: string) => {
  const c = columns.value.find((col) => col.key === key);
  return c ? c.visible !== false : true;
};

const visibleColumnCount = computed(
  () => columns.value.filter((col) => col.visible !== false).length
);

const handleToggleColumn = (key: string) => {
  const c = columns.value.find((col) => col.key === key);
  if (c && c.hideable !== false) c.visible = c.visible === false;
};

const toggleColumnSort = (key: string) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
};

const formatStatusLabel = (status: string): string => {
  const map: Record<string, string> = {
    draft: 'Draft',
    received: 'Received',
    pending_inspection: 'Pending QC',
    inspected: 'Inspected',
    accepted: 'Accepted',
    partially_accepted: 'Partial',
    posted: 'Posted',
    rejected: 'Rejected',
    cancelled: 'Cancelled'
  };
  return (
    map[status] ??
    status
      .split('_')
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join(' ')
  );
};

const getAcceptedValue = (r: GoodsReceiptRecord): number =>
  r.lines.reduce((sum, l) => sum + Number(l.accepted_quantity || 0) * Number(l.unit_price || 0), 0);

const formatDaysVariance = (days: number): string => {
  if (!days) return 'On time';
  return days > 0 ? `+${days}d late` : `${Math.abs(days)}d early`;
};

const filteredReceipts = computed(() => {
  let list = [...goodsReceiptsStore.value];

  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim();
    list = list.filter(
      (r) =>
        r.receipt_number.toLowerCase().includes(q) ||
        r.purchase_order_number.toLowerCase().includes(q) ||
        r.supplier_name.toLowerCase().includes(q) ||
        r.location_name.toLowerCase().includes(q) ||
        (r.supplier_delivery_note && r.supplier_delivery_note.toLowerCase().includes(q)) ||
        (r.delivery_notice_number && r.delivery_notice_number.toLowerCase().includes(q)) ||
        (r.waybill_number && r.waybill_number.toLowerCase().includes(q)) ||
        (r.received_by_name && r.received_by_name.toLowerCase().includes(q))
    );
  }

  if (filterStatus.value) list = list.filter((r) => r.status === filterStatus.value);
  if (filterLocation.value) list = list.filter((r) => String(r.location_id) === filterLocation.value);
  if (filterTolerance.value === 'flagged') {
    list = list.filter((r) => hasReceiptVarianceOrHold(r));
  } else if (filterTolerance.value === 'clean') {
    list = list.filter((r) => !hasReceiptVarianceOrHold(r));
  }
  if (filterState.value) list = list.filter((r) => r.state === filterState.value);

  list.sort((a, b) => {
    const dir = sortOrder.value === 'asc' ? 1 : -1;
    const key = sortKey.value as keyof GoodsReceiptRecord;
    const av = String(a[key] ?? '').toLowerCase();
    const bv = String(b[key] ?? '').toLowerCase();
    return av.localeCompare(bv) * dir;
  });

  return list;
});

const paginatedReceipts = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredReceipts.value.slice(start, start + perPage.value);
});

// ─── Selection & Batch Actions ────────────────────────────────────────────────
const isAllPageSelected = computed(() => {
  const pageIds = paginatedReceipts.value.map((r) => r.id);
  return pageIds.length > 0 && pageIds.every((id) => selectedRowIds.value.includes(id));
});

const toggleSelectAll = (checked: boolean) => {
  const pageIds = paginatedReceipts.value.map((r) => r.id);
  if (checked) {
    selectedRowIds.value = Array.from(new Set([...selectedRowIds.value, ...pageIds]));
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((id) => !pageIds.includes(id));
  }
};

const handleSelectAllFiltered = () => {
  selectedRowIds.value = filteredReceipts.value.map((r) => r.id);
};

const toggleSelectRow = (id: number, checked: boolean) => {
  if (checked) {
    if (!selectedRowIds.value.includes(id)) selectedRowIds.value.push(id);
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((x) => x !== id);
  }
};

const canDeleteReceipt = (r: GoodsReceiptRecord) =>
  r.status === 'draft' || r.status === 'cancelled';

const handleToggleState = async (row: GoodsReceiptRecord) => {
  if (row.state === 'active') {
    const ok = await confirmDeactivate({
      entityType: 'Goods Receipt',
      entityName: row.receipt_number
    });
    if (!ok) return;
    row.state = 'inactive';
    toast.info(`${row.receipt_number} marked Inactive.`);
  } else {
    const ok = await confirmActivate({
      entityType: 'Goods Receipt',
      entityName: row.receipt_number
    });
    if (!ok) return;
    row.state = 'active';
    toast.success(`${row.receipt_number} restored to Active.`);
  }
};

const handleDeleteRow = async (row: GoodsReceiptRecord) => {
  if (!canDeleteReceipt(row)) {
    toast.warning('Only Draft or Cancelled goods receipts can be deleted.');
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Goods Receipt',
    entityName: row.receipt_number
  });
  if (!ok) return;
  goodsReceiptsStore.value = goodsReceiptsStore.value.filter((r) => r.id !== row.id);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  toast.success(`Deleted ${row.receipt_number}.`);
};

const handleBatchDeactivate = async () => {
  const targets = goodsReceiptsStore.value.filter((r) => selectedRowIds.value.includes(r.id));
  if (targets.length === 0) return;
  const ok = await confirmDeactivate({
    entityType: targets.length === 1 ? 'Goods Receipt' : 'Goods Receipts',
    entityName:
      targets.length === 1 ? targets[0].receipt_number : `${targets.length} selected goods receipts`,
    count: targets.length
  });
  if (!ok) return;
  const set = new Set(targets.map((t) => t.id));
  goodsReceiptsStore.value.forEach((r) => {
    if (set.has(r.id)) r.state = 'inactive';
  });
  selectedRowIds.value = [];
  toast.success(`Deactivated ${targets.length} goods receipt(s).`);
};

const handleBatchDelete = async () => {
  const targets = goodsReceiptsStore.value.filter((r) => selectedRowIds.value.includes(r.id));
  const deletable = targets.filter(canDeleteReceipt);
  if (deletable.length === 0) {
    toast.warning('Only Draft or Cancelled goods receipts can be deleted.');
    return;
  }
  const ok = await confirmAction({
    mode: 'delete',
    tone: 'error',
    entityType: deletable.length === 1 ? 'Goods Receipt' : 'Goods Receipts',
    entityName:
      deletable.length === 1
        ? deletable[0].receipt_number
        : `${deletable.length} draft/cancelled receipt(s)`,
    count: deletable.length,
    message:
      deletable.length < targets.length
        ? `${targets.length - deletable.length} verified or posted receipt(s) will be preserved.`
        : undefined
  });
  if (!ok) return;
  const delIds = new Set(deletable.map((d) => d.id));
  goodsReceiptsStore.value = goodsReceiptsStore.value.filter((r) => !delIds.has(r.id));
  selectedRowIds.value = selectedRowIds.value.filter((id) => !delIds.has(id));
  toast.success(`Deleted ${deletable.length} goods receipt(s).`);
};

// ─── Row Kebab Actions (Workspace Standard: View, Edit, State, Delete Only) ──
const getRowMenuItems = (row: GoodsReceiptRecord): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/procurement/receipts/${row.id}`)
    }
  ];

  if (row.status === 'draft') {
    items.push({
      key: 'edit',
      label: 'Edit',
      icon: Pencil,
      onClick: () => router.push(`/procurement/receipts/${row.id}/edit`)
    });
  }

  items.push({
    key: 'toggle-state',
    label: row.state === 'active' ? 'Deactivate' : 'Activate',
    icon: row.state === 'active' ? X : Check,
    onClick: () => handleToggleState(row)
  });

  if (canDeleteReceipt(row)) {
    items.push(
      { key: 'div-del', divider: true },
      {
        key: 'delete',
        label: 'Delete',
        icon: Trash2,
        destructive: true,
        onClick: () => handleDeleteRow(row)
      }
    );
  }

  return items;
};
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <section class="metrics-grid">
      <MetricCard
        label="Total Receipts"
        :value="totalReceiptsCount"
        :subtext="`${activeReceiptsCount} active receipts`"
        :icon="Receipt"
        :show-menu="false"
      />
      <MetricCard
        label="Posted to Stock"
        :value="postedCount"
        subtext="Synced to inventory ledger"
        :icon="PackageCheck"
        :show-menu="false"
      />
      <MetricCard
        label="Pending Verification"
        :value="pendingVerificationCount"
        subtext="In dock or QC queue"
        :icon="Clock"
        :show-menu="false"
      />
      <MetricCard
        label="Variance / QC Flags"
        :value="flaggedCount"
        subtext="Tolerance, hold, or rejection"
        :icon="AlertTriangle"
        :show-menu="false"
      />
    </section>

    <AppDataTable
      title="Goods Receipts"
      subtitle="Physical dock tallies, tolerance checks, and inventory posting receipts"
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search receipt..."
      :showSearch="true"
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      :showColumns="true"
      :columns="columns"
      :showFullscreen="true"
      cellDensity="compact"
      headerColor="gray"
      :totalEntries="filteredReceipts.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :showPagination="true"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterStatus"
            label="Receipt Status"
            :options="statusFilterOptions"
            :teleport="true"
            @update:modelValue="currentPage = 1"
            clearable
          />
          <FormSelect
            v-model="filterLocation"
            label="Receiving Store"
            :options="locationFilterOptions"
            :teleport="true"
            @update:modelValue="currentPage = 1"
            clearable
          />
          <FormSelect
            v-model="filterTolerance"
            label="Tolerance & QC"
            :options="toleranceFilterOptions"
            :teleport="true"
            @update:modelValue="currentPage = 1"
            clearable
          />
          <FormSelect
            v-model="filterState"
            label="Record State"
            :options="stateFilterOptions"
            :teleport="true"
            @update:modelValue="currentPage = 1"
            clearable
          />
        </div>
        <div v-if="activeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="outline" size="md" @click="resetFilters">Reset Filters</AppButton>
        </div>
      </template>

      <template #actions>
        <AppButton
          variant="primary"
          size="md"
          @click="router.push('/procurement/receipts/create')"
        >
          <template #icon-left>
            <Plus :size="15" />
          </template>
          Create Goods Receipt
        </AppButton>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox size="sm"
                  :modelValue="isAllPageSelected"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th class="th-lead">
              <div class="lead-cell-wrap">

                <button
                  type="button"
                  class="th-sort-btn"
                  @click="toggleColumnSort('receipt_number')"
                >
                  <span>Goods Receipt</span>
                  <ArrowUp v-if="sortKey === 'receipt_number' && sortOrder === 'asc'" :size="13" class="sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'receipt_number' && sortOrder === 'desc'" :size="13" class="sort-icon" />
                </button>
              </div>
            </th>
            <th v-if="isColVisible('purchase_order')">Purchase Order</th>
            <th v-if="isColVisible('supplier_name')" class="th-sortable" @click="toggleColumnSort('supplier_name')">
              <span class="th-inner">
                Supplier
                <ArrowUp v-if="sortKey === 'supplier_name' && sortOrder === 'asc'" :size="13" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'supplier_name' && sortOrder === 'desc'" :size="13" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('location_name')">Receiving Store</th>
            <th v-if="isColVisible('received_at')" class="th-sortable" @click="toggleColumnSort('received_at')">
              <span class="th-inner">
                Received Date
                <ArrowUp v-if="sortKey === 'received_at' && sortOrder === 'asc'" :size="13" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'received_at' && sortOrder === 'desc'" :size="13" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('status')" class="th-sortable" @click="toggleColumnSort('status')">
              <span class="th-inner">
                Status
                <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="13" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="13" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('state')">State</th>
            <th v-if="isColVisible('delivery_notice')">Delivery Notice</th>
            <th v-if="isColVisible('gate_pass')">Gate Pass</th>
            <th v-if="isColVisible('received_by')">Receiving Officer</th>
            <th v-if="isColVisible('waybill_number')">Waybill #</th>
            <th v-if="isColVisible('days_variance')">Days Variance</th>
            <th v-if="isColVisible('stock_operation_id')">Stock Op #</th>
            <th v-if="isColVisible('posted_at')">Posted Date</th>
            <th v-if="isColVisible('driver_name')">Driver</th>
            <th v-if="isColVisible('accepted_value')" class="th-num">Accepted Value</th>
            <th class="th-actions">Actions</th>
          </tr>
        </thead>

        <tbody>
          <tr v-if="paginatedReceipts.length === 0">
            <td :colspan="visibleColumnCount + 2" class="empty-table-cell">
              No goods receipts match your current search or filter criteria.
            </td>
          </tr>

          <tr
            v-for="(row, _rowIdx) in paginatedReceipts"
            :key="row.id"
            class="clickable-row"
            :class="{
              'row-inactive': row.state === 'inactive',
              'row-selected': selectedRowIds.includes(row.id)
            }"
            @click="router.push(`/procurement/receipts/${row.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                    :modelValue="selectedRowIds.includes(row.id)"
                    @update:modelValue="(checked) => toggleSelectRow(row.id, Boolean(checked))"
                  />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td class="td-lead">
              <div class="lead-cell-wrap">
                
                <div class="cell-stack">
                  <span class="cell-primary tabular-nums">{{ row.receipt_number }}</span>
                  <span class="cell-sub tabular-nums">
                    {{ row.supplier_delivery_note || row.delivery_notice_number || `${row.lines.length} line(s)` }}
                  </span>
                </div>
              </div>
            </td>

            <td v-if="isColVisible('purchase_order')" class="cell-nowrap tabular-nums" @click.stop>
              <button
                type="button"
                class="link-btn"
                @click="router.push(`/procurement/orders/${row.purchase_order_id}`)"
              >
                {{ row.purchase_order_number }}
              </button>
            </td>

            <td v-if="isColVisible('supplier_name')" class="cell-nowrap">
              <div class="supplier-inline">
                <BaseAvatar
                  :src="getSupplierLogoUrl(row.supplier_id, row.supplier_name)"
                  :name="row.supplier_name"
                  size="xs"
                  status="company"
                  :bordered="true"
                  :placeholder="!getSupplierLogoUrl(row.supplier_id, row.supplier_name)"
                />
                <span class="cell-text">{{ row.supplier_name }}</span>
              </div>
            </td>

            <td v-if="isColVisible('location_name')" class="cell-nowrap">
              <span class="cell-muted">{{ row.location_name }}</span>
            </td>

            <td v-if="isColVisible('received_at')" class="cell-nowrap">
              <span class="cell-text">{{ formatDisplayDate(row.received_at) }}</span>
            </td>

            <td v-if="isColVisible('status')" class="cell-nowrap">
              <BaseBadge
                clickable
                :color="getReceiptStatusBadgeColor(row.status)"
                size="sm"
                title="Click to change receipt status"
                @click="handleOpenReceiptStatusTransition(row)"
              >
                {{ formatStatusLabel(row.status) }}
              </BaseBadge>
            </td>

            <td v-if="isColVisible('state')" class="cell-nowrap">
              <BaseBadge
                clickable
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenReceiptStateTransition(row)"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>

            <td v-if="isColVisible('delivery_notice')" class="cell-nowrap tabular-nums" @click.stop>
              <button
                v-if="row.delivery_notice_id && row.delivery_notice_number"
                type="button"
                class="link-btn"
                @click="router.push(`/procurement/delivery-notices/${row.delivery_notice_id}`)"
              >
                {{ row.delivery_notice_number }}
              </button>
              <span v-else class="cell-muted">—</span>
            </td>

            <td v-if="isColVisible('gate_pass')" class="cell-nowrap tabular-nums">
              <span class="cell-muted">
                {{ formatGatePassReference(row.gate_pass_number, row.gate_pass_id) || '—' }}
              </span>
            </td>

            <td v-if="isColVisible('received_by')" class="cell-nowrap">
              <span class="cell-muted">{{ row.received_by_name || '—' }}</span>
            </td>

            <td v-if="isColVisible('waybill_number')" class="cell-nowrap tabular-nums">
              <span class="cell-muted">{{ row.waybill_number || '—' }}</span>
            </td>

            <td v-if="isColVisible('days_variance')" class="cell-nowrap">
              <span :class="row.days_variance > 0 ? 'variance-late' : 'cell-muted'">
                {{ formatDaysVariance(row.days_variance) }}
              </span>
            </td>

            <td v-if="isColVisible('stock_operation_id')" class="cell-nowrap tabular-nums">
              <span class="cell-muted">
                {{ row.stock_operation_id ? `OP-${row.stock_operation_id}` : '—' }}
              </span>
            </td>

            <td v-if="isColVisible('posted_at')" class="cell-nowrap">
              <span class="cell-muted">
                {{ row.posted_at ? formatDisplayDate(row.posted_at) : '—' }}
              </span>
            </td>

            <td v-if="isColVisible('driver_name')" class="cell-nowrap">
              <span class="cell-muted">{{ row.driver_name || '—' }}</span>
            </td>

            <td v-if="isColVisible('accepted_value')" class="td-num cell-nowrap tabular-nums">
              <span class="cell-text"><MoneyValue :value="formatCurrency(getAcceptedValue(row), 'ETB')" /></span>
            </td>

            <td class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowMenuItems(row)" align="right" minWidth="190px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    aria-label="Goods receipt actions"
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
      :totalCount="filteredReceipts.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @selectAll="handleSelectAllFiltered"
      @clear="selectedRowIds = []"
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
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

.erp-table thead th {
  height: 36px;
  padding: 0 16px;
  background: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
}

.erp-table thead th.th-lead {
  padding-left: 24px;
}

.erp-table thead th.th-actions {
  width: 80px;
  text-align: center;
  padding-right: 24px;
}

.erp-table th.th-num,
.erp-table td.td-num {
  text-align: left;
}

.erp-table th.th-sortable {
  cursor: pointer;
  user-select: none;
}

.th-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: none;
  background: transparent;
  padding: 0;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

.th-inner {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.sort-icon {
  color: var(--alias-color-icon-secondary, #404040);
}

.erp-table tbody tr {
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  transition: background-color 0.15s ease;
}

.erp-table tbody tr:last-child {
  border-bottom: none;
}

.erp-table tbody tr.clickable-row {
  cursor: pointer;
}

.erp-table tbody tr.clickable-row:hover {
  background: var(--alias-color-background-primary, #fafafa);
}

.erp-table tbody tr.row-selected {
  background: var(--alias-color-background-primary, #fafafa);
}

.erp-table tbody tr.row-inactive {
  opacity: 0.6;
}

.erp-table tbody td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  vertical-align: middle;
}

.erp-table tbody td.td-lead {
  padding-left: 24px;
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

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.cell-muted {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.variance-late {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-warning, #e17100);
  font-weight: 500;
}

.cell-nowrap {
  white-space: nowrap;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.link-btn {
  border: none;
  background: transparent;
  padding: 0;
  color: var(--alias-color-text-brand-primary, #0b529c);
  font: inherit;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
}

.link-btn:hover {
  text-decoration: underline;
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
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
  color: var(--alias-color-icon-secondary, #404040);
}

.empty-table-cell {
  text-align: center;
  padding: 40px 24px !important;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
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

.supplier-inline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 220px;
}
</style>
