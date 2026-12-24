<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  Receipt,
  ArrowUp,
  ArrowDown,
  MoreVertical,
  Eye,
  Edit2,
  GitCompare,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Banknote,
  AlertTriangle,
  Send
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable from '../../components/common/tables/AppDataTable.vue';
import { type ColumnDef, type SortOption } from '../../components/common/tables/BaseTable.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { formatDisplayDate } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import {
  supplierInvoicesStore,
  invoiceStatusOptions,
  invoiceTypeOptions,
  submissionChannelOptions,
  formatCurrency,
  formatInvoiceTypeLabel,
  formatInvoiceStatusLabel,
  formatChannelLabel,
  getInvoiceStatusBadgeColor,
  getInvoiceTypeBadgeColor,
  computeInvoicePayableAmount,
  executeInvoiceMatchEngine,
  type SupplierInvoiceReferenceRecord
} from './invoiceMatchingData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmAction } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenInvoiceStatusTransition = (row: SupplierInvoiceReferenceRecord) => {
  const reasonRequired = new Set(['returned_to_supplier', 'rejected', 'cancelled', 'exception']);
  openStatusModal({
    entityType: 'Supplier Invoice',
    entityName: row.reference_number,
    current: row.status,
    currentLabel: formatInvoiceStatusLabel(row.status),
    currentColor: getInvoiceStatusBadgeColor(row.status),
    options: invoiceStatusOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: getInvoiceStatusBadgeColor(opt.value),
      requiresReason: reasonRequired.has(opt.value),
      reasonLabel: `${opt.label} Reason`,
      reasonPlaceholder: `Explain why invoice ${row.reference_number} is marked ${opt.label}...`
    })),
    onApply: (nextStatus, reason) => {
      row.status = nextStatus as SupplierInvoiceReferenceRecord['status'];
      toast.success(
        `${row.reference_number} updated to ${formatInvoiceStatusLabel(row.status)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenInvoiceStateTransition = (row: SupplierInvoiceReferenceRecord) => {
  openStateModal({
    entityType: 'Supplier Invoice',
    entityName: row.reference_number,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `${row.reference_number} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Supplier Invoices' }];

// ─── 4 Bare KPI Cards on #FAFAFA Canvas ─────────────────────────────────────
const metrics = computed(() => {
  const active = supplierInvoicesStore.value.filter(
    (i) => i.state === 'active' && !['cancelled', 'rejected'].includes(i.status)
  );
  const receivedCount = active.filter((i) => i.status === 'received').length;
  const matchedCount = active.filter((i) => ['matched', 'approved'].includes(i.status)).length;
  const exceptionCount = active.filter((i) => i.status === 'exception').length;
  const handedOverCount = active.filter((i) => i.status === 'handed_over').length;
  const totalValue = active.reduce((sum, i) => {
    const sign = i.invoice_type === 'credit_note' ? -1 : 1;
    const fx = i.currency_code === 'ETB' ? 1 : Number(i.exchange_rate || 1);
    return sum + sign * i.grand_total * fx;
  }, 0);
  return {
    activeCount: active.length,
    receivedCount,
    matchedCount,
    exceptionCount,
    handedOverCount,
    totalValue
  };
});

const formatCompactEtb = (amount: number): string => {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (Math.abs(safe) >= 1_000_000) return `ETB ${(safe / 1_000_000).toFixed(2)}M`;
  if (Math.abs(safe) >= 10_000) return `ETB ${(safe / 1_000).toFixed(1)}K`;
  return formatCurrency(safe, 'ETB');
};

// ─── Table State (7 Clean Default Columns; Secondary SQL Fields & State Hidden) ─
const searchQuery = ref('');
const filterStatus = ref('');
const filterType = ref('');
const filterChannel = ref('');
const filterState = ref('');
const sortKey = ref('supplier_invoice_date');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedIds = ref<number[]>([]);

const stateFilterOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

watch([searchQuery, filterStatus, filterType, filterChannel, filterState], () => {
  currentPage.value = 1;
});

const columns = ref<ColumnDef[]>([
  { key: 'supplier_invoice_number', label: 'Invoice', visible: true, hideable: false },
  { key: 'supplier_name', label: 'Supplier', visible: true },
  { key: 'invoice_type', label: 'Type', visible: true },
  { key: 'due_date', label: 'Due Date', visible: true },
  { key: 'grand_total', label: 'Grand Total', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'channel', label: 'Channel', visible: false },
  { key: 'fiscal_invoice_number', label: 'Fiscal #', visible: false },
  { key: 'supplier_invoice_date', label: 'Invoice Date', visible: false },
  { key: 'withholding_amount', label: 'Withholding', visible: false },
  { key: 'net_payable', label: 'Net Payable', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'supplier_invoice_date', label: 'Invoice Date' },
  { key: 'supplier_invoice_number', label: 'Invoice #' },
  { key: 'supplier_name', label: 'Supplier' },
  { key: 'due_date', label: 'Due Date' },
  { key: 'grand_total', label: 'Grand Total' },
  { key: 'status', label: 'Status' }
];

const toggleSort = (key: string) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
};

const isColVisible = (key: string) => {
  const col = columns.value.find((c) => c.key === key);
  return col ? col.visible !== false : true;
};

const visibleColCount = computed(() => columns.value.filter((c) => c.visible !== false).length);

const handleToggleCol = (key: string) => {
  const col = columns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = col.visible === false;
};

const activeFilterCount = computed(
  () =>
    [filterStatus.value, filterType.value, filterChannel.value, filterState.value].filter(Boolean)
      .length
);

const resetFilters = () => {
  searchQuery.value = '';
  filterStatus.value = '';
  filterType.value = '';
  filterChannel.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

// ─── Filtering, Sorting & Pagination ────────────────────────────────────────
const filteredRecords = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return supplierInvoicesStore.value.filter((row) => {
    if (filterStatus.value && row.status !== filterStatus.value) return false;
    if (filterType.value && row.invoice_type !== filterType.value) return false;
    if (filterChannel.value && row.channel !== filterChannel.value) return false;
    if (filterState.value && row.state !== filterState.value) return false;
    if (!q) return true;
    const hay = [
      row.supplier_invoice_number,
      row.reference_number,
      row.supplier_name,
      row.purchase_order_number || '',
      row.fiscal_invoice_number || ''
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });
});

const sortedRecords = computed(() => {
  const arr = [...filteredRecords.value];
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  arr.sort((a, b) => {
    if (sortKey.value === 'grand_total') {
      return (a.grand_total - b.grand_total) * dir;
    }
    const va = String((a as unknown as Record<string, unknown>)[sortKey.value] || '');
    const vb = String((b as unknown as Record<string, unknown>)[sortKey.value] || '');
    return va.localeCompare(vb) * dir;
  });
  return arr;
});

const paginatedRecords = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return sortedRecords.value.slice(start, start + perPage.value);
});

// ─── Selection & Batch Actions ──────────────────────────────────────────────
const isAllSelected = computed(
  () =>
    paginatedRecords.value.length > 0 &&
    paginatedRecords.value.every((r) => selectedIds.value.includes(r.id))
);

const isPartiallySelected = computed(
  () =>
    paginatedRecords.value.some((r) => selectedIds.value.includes(r.id)) && !isAllSelected.value
);

const toggleSelectAll = (checked: boolean) => {
  const pageIds = paginatedRecords.value.map((r) => r.id);
  if (checked) {
    selectedIds.value = Array.from(new Set([...selectedIds.value, ...pageIds]));
  } else {
    selectedIds.value = selectedIds.value.filter((id) => !pageIds.includes(id));
  }
};

const selectAllFiltered = () => {
  selectedIds.value = filteredRecords.value.map((r) => r.id);
};

const toggleSelectRow = (id: number) => {
  selectedIds.value = selectedIds.value.includes(id)
    ? selectedIds.value.filter((x) => x !== id)
    : [...selectedIds.value, id];
};

const handleBatchDeactivate = async () => {
  const targets = supplierInvoicesStore.value.filter(
    (i) => selectedIds.value.includes(i.id) && i.state === 'active'
  );
  if (targets.length === 0) {
    toast.info('Selected invoices are already inactive.');
    return;
  }
  const confirmed = await confirmAction({
    tone: 'warning',
    title: `Deactivate ${targets.length} invoice${targets.length === 1 ? '' : 's'}?`,
    entityType: 'Supplier Invoice',
    entityName: `${targets.length} selected`,
    message: 'Inactive invoices cannot be matched or handed over to AP.',
    confirmLabel: 'Deactivate'
  });
  if (!confirmed) return;
  targets.forEach((i) => {
    i.state = 'inactive';
  });
  selectedIds.value = [];
  toast.success(`Deactivated ${targets.length} invoice(s).`);
};

const handleBatchDelete = async () => {
  const count = selectedIds.value.length;
  if (count === 0) return;
  const confirmed = await confirmDelete({ entityType: 'Supplier Invoice', count });
  if (!confirmed) return;
  supplierInvoicesStore.value = supplierInvoicesStore.value.filter(
    (i) => !selectedIds.value.includes(i.id)
  );
  selectedIds.value = [];
  toast.success(`Deleted ${count} supplier invoice(s).`);
};

// ─── Row CRUD Actions ───────────────────────────────────────────────────────
const handleQuickRunMatch = (row: SupplierInvoiceReferenceRecord) => {
  const res = executeInvoiceMatchEngine({ invoiceId: row.id });
  if ('error' in res) {
    toast.error(res.error);
    return;
  }
  toast.success(`Match run ${res.match.match_number} created.`);
  router.push(`/procurement/invoice-matches/${res.match.id}`);
};

const handleToggleState = async (row: SupplierInvoiceReferenceRecord) => {
  const deactivating = row.state === 'active';
  const confirmed = await confirmAction({
    tone: deactivating ? 'warning' : 'success',
    title: deactivating ? 'Deactivate supplier invoice?' : 'Activate supplier invoice?',
    entityType: 'Supplier Invoice',
    entityName: `${row.supplier_invoice_number} — ${row.supplier_name}`,
    message: deactivating
      ? 'Inactive invoices cannot be matched or handed over to AP.'
      : 'Restores this invoice to active matching operations.',
    confirmLabel: deactivating ? 'Deactivate' : 'Activate'
  });
  if (!confirmed) return;
  row.state = deactivating ? 'inactive' : 'active';
  toast.success(
    deactivating
      ? `${row.supplier_invoice_number} marked Inactive.`
      : `${row.supplier_invoice_number} restored to Active.`
  );
};

const handleDeleteRow = async (row: SupplierInvoiceReferenceRecord) => {
  const confirmed = await confirmDelete({
    entityType: 'Supplier Invoice',
    entityName: `${row.supplier_invoice_number} — ${row.supplier_name}`
  });
  if (!confirmed) return;
  supplierInvoicesStore.value = supplierInvoicesStore.value.filter((i) => i.id !== row.id);
  selectedIds.value = selectedIds.value.filter((id) => id !== row.id);
  toast.success(`Deleted ${row.supplier_invoice_number}.`);
};

const getRowActionItems = (row: SupplierInvoiceReferenceRecord): DropdownMenuItem[] => {
  const canEditOrMatch = row.state === 'active' && ['received', 'exception'].includes(row.status);
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/procurement/invoices/${row.id}`)
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: !canEditOrMatch,
      onClick: () => router.push(`/procurement/invoices/${row.id}/edit`)
    },
    {
      key: 'match',
      label: 'Run Match',
      icon: GitCompare,
      disabled: !canEditOrMatch,
      onClick: () => handleQuickRunMatch(row)
    },
    {
      key: 'toggle-state',
      label: row.state === 'active' ? 'Deactivate' : 'Activate',
      icon: row.state === 'active' ? ToggleLeft : ToggleRight,
      onClick: () => handleToggleState(row)
    },
    { key: 'div-del', label: '', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      onClick: () => handleDeleteRow(row)
    }
  ];
  return items;
};
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Bare 4 KPI Cards on #FAFAFA Canvas -->
    <div class="metrics-grid">
      <MetricCard
        label="Active Invoices"
        :value="metrics.activeCount"
        :subtext="`${metrics.receivedCount} awaiting match · ${metrics.matchedCount} matched`"
        :icon="Receipt"
        :show-menu="false"
      />
      <MetricCard
        label="Total Invoiced Value"
        :value="formatCompactEtb(metrics.totalValue)"
        subtext="Active supplier invoice references"
        :icon="Banknote"
        :show-menu="false"
      />
      <MetricCard
        label="Flagged Exceptions"
        :value="metrics.exceptionCount"
        subtext="Invoices requiring variance resolution"
        :icon="AlertTriangle"
        :show-menu="false"
      />
      <MetricCard
        label="Handed Over to AP"
        :value="metrics.handedOverCount"
        subtext="Released to Accounting payable queue"
        :icon="Send"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Supplier Invoices"
      subtitle="Register supplier fiscal invoices, verify tax identifiers, and trigger 2-way, 3-way, or 4-way matching."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search invoice..."
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      :showColumns="true"
      :columns="columns"
      :showFullscreen="true"
      :totalEntries="sortedRecords.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :showPagination="true"
      @toggleColumn="handleToggleCol"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton
          variant="primary"
          size="md"
          @click="router.push('/procurement/invoices/create')"
        >
          <template #icon-left><Plus :size="15" /></template>
          Create Invoice
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="All Statuses"
            :options="invoiceStatusOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterType"
            label="Invoice Type"
            placeholder="All Types"
            :options="invoiceTypeOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterChannel"
            label="Submission Channel"
            placeholder="All Channels"
            :options="submissionChannelOptions"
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
                  aria-label="Select all invoices"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('supplier_invoice_number')" class="th-lead">
              <div class="lead-cell-wrap">

                <button
                  type="button"
                  class="th-sort-btn"
                  @click="toggleSort('supplier_invoice_number')"
                >
                  <span>Invoice</span>
                  <ArrowUp
                    v-if="sortKey === 'supplier_invoice_number' && sortOrder === 'asc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                  <ArrowDown
                    v-else-if="sortKey === 'supplier_invoice_number' && sortOrder === 'desc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                </button>
              </div>
            </th>

            <th v-if="isColVisible('supplier_name')">
              <button type="button" class="th-sort-btn" @click="toggleSort('supplier_name')">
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

            <th v-if="isColVisible('invoice_type')">Type</th>

            <th v-if="isColVisible('due_date')">
              <button type="button" class="th-sort-btn" @click="toggleSort('due_date')">
                <span>Due Date</span>
                <ArrowUp
                  v-if="sortKey === 'due_date' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'due_date' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>

            <th v-if="isColVisible('grand_total')" class="th-right">
              <button
                type="button"
                class="th-sort-btn th-sort-btn--right"
                @click="toggleSort('grand_total')"
              >
                <span>Grand Total</span>
                <ArrowUp
                  v-if="sortKey === 'grand_total' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'grand_total' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>

            <th v-if="isColVisible('status')">Status</th>

            <th v-if="isColVisible('channel')">Channel</th>
            <th v-if="isColVisible('fiscal_invoice_number')">Fiscal #</th>
            <th v-if="isColVisible('supplier_invoice_date')">Invoice Date</th>
            <th v-if="isColVisible('withholding_amount')" class="th-right">Withholding</th>
            <th v-if="isColVisible('net_payable')" class="th-right">Net Payable</th>
            <th v-if="isColVisible('state')">State</th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>

        <tbody>
          <tr v-if="paginatedRecords.length === 0">
            <td :colspan="visibleColCount + 2" class="empty-row-cell">
              <div class="empty-state-box">
                <Receipt :size="28" class="empty-state-icon" />
                <p class="empty-state-title">No supplier invoices match your criteria</p>
                <p class="empty-state-sub">Adjust active filters or register a new supplier invoice.</p>
              </div>
            </td>
          </tr>

          <tr
            v-for="(row, _rowIdx) in paginatedRecords"
            :key="row.id"
            class="erp-row"
            :class="{ 'row-selected': selectedIds.includes(row.id) }"
            @click="router.push(`/procurement/invoices/${row.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                  :modelValue="selectedIds.includes(row.id)"
                  :aria-label="`Select ${row.supplier_invoice_number}`"
                  @update:modelValue="() => toggleSelectRow(row.id)"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('supplier_invoice_number')" class="td-lead">
              <div class="lead-cell-wrap">

                <div class="lead-text-stack">
                  <span class="cell-primary-title tabular-nums">{{ row.supplier_invoice_number }}</span>
                  <span class="cell-subtext tabular-nums">
                    {{ row.reference_number }} · {{ row.purchase_order_number || 'Non-PO' }}
                  </span>
                </div>
              </div>
            </td>

            <td v-if="isColVisible('supplier_name')">
              <div class="supplier-inline">
                <BaseAvatar
                  :src="getSupplierLogoUrl(row.supplier_id, row.supplier_name)"
                  :name="row.supplier_name"
                  size="xs"
                  status="company"
                  :bordered="true"
                  :placeholder="!getSupplierLogoUrl(row.supplier_id, row.supplier_name)"
                />
                <span class="cell-tertiary-text cell-truncate">{{ row.supplier_name }}</span>
              </div>
            </td>

            <td v-if="isColVisible('invoice_type')">
              <BaseBadge :color="getInvoiceTypeBadgeColor(row.invoice_type)" size="sm">
                {{ formatInvoiceTypeLabel(row.invoice_type) }}
              </BaseBadge>
            </td>

            <td v-if="isColVisible('due_date')">
              <span class="cell-tertiary-text tabular-nums">
                {{ row.due_date ? formatDisplayDate(row.due_date) : '—' }}
              </span>
            </td>

            <td v-if="isColVisible('grand_total')" class="td-right">
              <span class="cell-amount-text tabular-nums">
                <MoneyValue :value="formatCurrency(row.grand_total, row.currency_code)" />
              </span>
            </td>

            <td v-if="isColVisible('status')">
              <BaseBadge
                clickable
                :color="getInvoiceStatusBadgeColor(row.status)"
                size="sm"
                title="Click to change invoice status"
                @click="handleOpenInvoiceStatusTransition(row)"
              >
                {{ formatInvoiceStatusLabel(row.status) }}
              </BaseBadge>
            </td>

            <td v-if="isColVisible('channel')">
              <span class="cell-tertiary-text">{{ formatChannelLabel(row.channel) }}</span>
            </td>

            <td v-if="isColVisible('fiscal_invoice_number')">
              <span class="cell-tertiary-text tabular-nums">{{ row.fiscal_invoice_number || '—' }}</span>
            </td>

            <td v-if="isColVisible('supplier_invoice_date')">
              <span class="cell-tertiary-text tabular-nums">
                {{ formatDisplayDate(row.supplier_invoice_date) }}
              </span>
            </td>

            <td v-if="isColVisible('withholding_amount')" class="td-right">
              <span class="cell-tertiary-text tabular-nums">
                <MoneyValue :value="formatCurrency(row.withholding_amount, row.currency_code)" />
              </span>
            </td>

            <td v-if="isColVisible('net_payable')" class="td-right">
              <span class="cell-tertiary-text tabular-nums">
                <MoneyValue :value="formatCurrency(computeInvoicePayableAmount(row), row.currency_code)" />
              </span>
            </td>

            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenInvoiceStateTransition(row)"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>

            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActionItems(row)" align="right" minWidth="210px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    aria-label="Row actions"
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
      :totalCount="filteredRecords.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      :showDeactivate="true"
      :showDelete="true"
      @selectAll="selectAllFiltered"
      @clear="selectedIds = []"
      @close="selectedIds = []"
      @deactivate="handleBatchDeactivate"
      @delete="handleBatchDelete"
    />
  </div>
</template>

<style scoped>
.list-page {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 1080px) {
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
  min-width: 230px;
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
}

.supplier-inline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.cell-primary-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-tertiary-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.cell-amount-text {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-truncate {
  display: inline-block;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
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

.tabular-nums {
  font-variant-numeric: tabular-nums;
}
</style>
