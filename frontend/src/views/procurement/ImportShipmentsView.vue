<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  Ship,
  ArrowUp,
  ArrowDown,
  MoreVertical,
  Eye,
  Edit2,
  Send,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Banknote,
  FileWarning,
  Clock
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
  importShipmentsStore,
  shipmentModeOptions,
  importPaymentModeOptions,
  importShipmentStatusOptions,
  computeShipmentLandedSummary,
  formatImportCurrency,
  formatImportEnum,
  shipmentStatusBadgeColor,
  paymentModeBadgeColor,
  handoverLandedCostToAccounting,
  type ImportShipmentRecord
} from './importShipmentData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmAction } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenShipmentStatusTransition = (row: ImportShipmentRecord) => {
  openStatusModal({
    entityType: 'Import Shipment',
    entityName: row.shipment_number,
    current: row.status,
    currentLabel: formatImportEnum(row.status),
    currentColor: shipmentStatusBadgeColor(row.status),
    options: importShipmentStatusOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: shipmentStatusBadgeColor(opt.value),
      requiresReason: opt.value === 'closed',
      reasonLabel: 'Closure Note',
      reasonPlaceholder: `Enter customs / closure note for ${row.shipment_number}...`
    })),
    onApply: (nextStatus, reason) => {
      row.status = nextStatus as ImportShipmentRecord['status'];
      toast.success(
        `${row.shipment_number} updated to ${formatImportEnum(row.status)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenShipmentStateTransition = (row: ImportShipmentRecord) => {
  openStateModal({
    entityType: 'Import Shipment',
    entityName: row.shipment_number,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `${row.shipment_number} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Import Shipments' }];

// ─── 4 Bare KPI Cards on #FAFAFA Canvas ─────────────────────────────────────
const metrics = computed(() => {
  const active = importShipmentsStore.value.filter(
    (s) => s.state === 'active' && s.status !== 'cancelled'
  );
  const inTransitCount = active.filter((s) =>
    ['shipped', 'in_transit', 'arrived'].includes(s.status)
  ).length;
  const clearanceCount = active.filter((s) => s.status === 'under_clearance').length;

  let totalLandedEtb = 0;
  let blockingDocsCount = 0;
  for (const s of active) {
    const summary = computeShipmentLandedSummary(s);
    totalLandedEtb += summary.totalLandedCostBirr;
    if (!['cleared', 'received', 'costed', 'closed'].includes(s.status)) {
      blockingDocsCount += summary.blockingMandatoryDocs.length;
    }
  }

  const awaitingHandoverCount = active.filter(
    (s) => ['cleared', 'received'].includes(s.status) && s.landed_cost_id === null
  ).length;

  return {
    activeCount: active.length,
    inTransitCount,
    clearanceCount,
    totalLandedEtb,
    blockingDocsCount,
    awaitingHandoverCount
  };
});

const formatCompactEtb = (amount: number): string => {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (Math.abs(safe) >= 1_000_000) return `ETB ${(safe / 1_000_000).toFixed(2)}M`;
  if (Math.abs(safe) >= 10_000) return `ETB ${(safe / 1_000).toFixed(1)}K`;
  return formatImportCurrency(safe, 'ETB');
};

// ─── Table State (7 Clean Default Columns; Secondary SQL Fields & State Hidden) ─
const searchQuery = ref('');
const filterStatus = ref('');
const filterMode = ref('');
const filterPayment = ref('');
const filterState = ref('');
const sortKey = ref('shipment_number');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedIds = ref<number[]>([]);

const stateFilterOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

watch([searchQuery, filterStatus, filterMode, filterPayment, filterState], () => {
  currentPage.value = 1;
});

const columns = ref<ColumnDef[]>([
  { key: 'shipment_number', label: 'Shipment', visible: true, hideable: false },
  { key: 'supplier_name', label: 'Foreign Supplier', visible: true },
  { key: 'shipment_mode', label: 'Mode', visible: true },
  { key: 'estimated_arrival_at', label: 'ETA', visible: true },
  { key: 'landed_cost', label: 'Landed Cost', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'payment_mode', label: 'Payment Mode', visible: false },
  { key: 'incoterm', label: 'Incoterm', visible: false },
  { key: 'letter_of_credit_number', label: 'LC Number', visible: false },
  { key: 'vessel_or_flight', label: 'Vessel / Flight', visible: false },
  { key: 'fob_value', label: 'FOB Value', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'shipment_number', label: 'Shipment #' },
  { key: 'supplier_name', label: 'Foreign Supplier' },
  { key: 'estimated_arrival_at', label: 'ETA' },
  { key: 'landed_cost', label: 'Landed Cost' },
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
    [filterStatus.value, filterMode.value, filterPayment.value, filterState.value].filter(Boolean)
      .length
);

const resetFilters = () => {
  searchQuery.value = '';
  filterStatus.value = '';
  filterMode.value = '';
  filterPayment.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

// ─── Filtering, Sorting & Pagination ────────────────────────────────────────
const filteredRecords = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return importShipmentsStore.value.filter((row) => {
    if (filterStatus.value && row.status !== filterStatus.value) return false;
    if (filterMode.value && row.shipment_mode !== filterMode.value) return false;
    if (filterPayment.value && row.payment_mode !== filterPayment.value) return false;
    if (filterState.value && row.state !== filterState.value) return false;
    if (!q) return true;
    const hay = [
      row.shipment_number,
      row.supplier_name,
      row.letter_of_credit_number || '',
      row.vessel_or_flight || '',
      row.port_of_loading || '',
      row.port_of_discharge || '',
      row.final_destination || ''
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
    if (sortKey.value === 'landed_cost') {
      const va = computeShipmentLandedSummary(a).totalLandedCostBirr;
      const vb = computeShipmentLandedSummary(b).totalLandedCostBirr;
      return (va - vb) * dir;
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

const formatCorridor = (row: ImportShipmentRecord): string => {
  const from = row.port_of_loading || 'Origin';
  const to = row.final_destination || row.port_of_discharge || 'Destination';
  return `${from} → ${to}`;
};

const formatRowLandedCost = (row: ImportShipmentRecord): string => {
  const summary = computeShipmentLandedSummary(row);
  if (summary.totalLandedCostBirr > 0) {
    return formatImportCurrency(summary.totalLandedCostBirr, 'ETB');
  }
  return formatImportCurrency(row.goods_value_fob, row.currency_code);
};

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
  const targets = importShipmentsStore.value.filter(
    (s) => selectedIds.value.includes(s.id) && s.state === 'active'
  );
  if (targets.length === 0) {
    toast.info('Selected shipments are already inactive.');
    return;
  }
  const confirmed = await confirmAction({
    tone: 'warning',
    title: `Deactivate ${targets.length} shipment${targets.length === 1 ? '' : 's'}?`,
    entityType: 'Import Shipment',
    entityName: `${targets.length} selected`,
    message: 'Inactive shipments remain archived and cannot advance milestones.',
    confirmLabel: 'Deactivate'
  });
  if (!confirmed) return;
  targets.forEach((s) => {
    s.state = 'inactive';
  });
  selectedIds.value = [];
  toast.success(`Deactivated ${targets.length} shipment(s).`);
};

const handleBatchDelete = async () => {
  const count = selectedIds.value.length;
  if (count === 0) return;
  const confirmed = await confirmDelete({
    entityType: 'Import Shipment',
    count
  });
  if (!confirmed) return;
  importShipmentsStore.value = importShipmentsStore.value.filter(
    (s) => !selectedIds.value.includes(s.id)
  );
  selectedIds.value = [];
  toast.success(`Deleted ${count} import shipment(s).`);
};

// ─── Row CRUD Actions ───────────────────────────────────────────────────────
const handleQuickHandover = async (row: ImportShipmentRecord) => {
  const confirmed = await confirmAction({
    tone: 'primary',
    title: `Hand over ${row.shipment_number} to Accounting?`,
    entityType: 'Import Shipment',
    entityName: row.shipment_number,
    message: 'Allocatable import charges will be frozen and transmitted to Accounting for stock valuation posting.',
    confirmLabel: 'Hand Over'
  });
  if (!confirmed) return;
  const res = handoverLandedCostToAccounting(row.id);
  if (res.ok) toast.success(res.message);
  else toast.error(res.message);
};

const handleToggleState = async (row: ImportShipmentRecord) => {
  const deactivating = row.state === 'active';
  const confirmed = await confirmAction({
    tone: deactivating ? 'warning' : 'success',
    title: deactivating ? 'Deactivate import shipment?' : 'Activate import shipment?',
    entityType: 'Import Shipment',
    entityName: `${row.shipment_number} — ${row.supplier_name}`,
    message: deactivating
      ? 'Deactivated shipments cannot advance customs milestones.'
      : 'Restores this shipment to active tracking.',
    confirmLabel: deactivating ? 'Deactivate' : 'Activate'
  });
  if (!confirmed) return;
  row.state = deactivating ? 'inactive' : 'active';
  toast.success(
    deactivating ? `${row.shipment_number} marked Inactive.` : `${row.shipment_number} restored to Active.`
  );
};

const handleDeleteRow = async (row: ImportShipmentRecord) => {
  const confirmed = await confirmDelete({
    entityType: 'Import Shipment',
    entityName: `${row.shipment_number} — ${row.supplier_name}`
  });
  if (!confirmed) return;
  importShipmentsStore.value = importShipmentsStore.value.filter((s) => s.id !== row.id);
  selectedIds.value = selectedIds.value.filter((id) => id !== row.id);
  toast.success(`Deleted ${row.shipment_number}.`);
};

const getRowActionItems = (row: ImportShipmentRecord): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/procurement/import-shipments/${row.id}`)
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled:
        row.state !== 'active' ||
        !['planned', 'lc_opened', 'shipped', 'in_transit'].includes(row.status),
      onClick: () => router.push(`/procurement/import-shipments/${row.id}/edit`)
    }
  ];

  if (
    row.state === 'active' &&
    ['cleared', 'received'].includes(row.status) &&
    row.landed_cost_id === null
  ) {
    items.push({
      key: 'handover',
      label: 'Hand Over Cost',
      icon: Send,
      onClick: () => handleQuickHandover(row)
    });
  }

  items.push(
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
  );

  return items;
};
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Bare 4 KPI Cards on #FAFAFA Canvas -->
    <div class="metrics-grid">
      <MetricCard
        label="Active Shipments"
        :value="metrics.activeCount"
        :subtext="`${metrics.inTransitCount} in transit · ${metrics.clearanceCount} in clearance`"
        :icon="Ship"
        :show-menu="false"
      />
      <MetricCard
        label="Total Landed Cost"
        :value="formatCompactEtb(metrics.totalLandedEtb)"
        subtext="FOB + allocatable import charges"
        :icon="Banknote"
        :show-menu="false"
      />
      <MetricCard
        label="Blocking Mandatory Docs"
        :value="metrics.blockingDocsCount"
        subtext="Original docs awaiting verification"
        :icon="FileWarning"
        :show-menu="false"
      />
      <MetricCard
        label="Awaiting Cost Handover"
        :value="metrics.awaitingHandoverCount"
        subtext="Cleared or received, pending Accounting"
        :icon="Clock"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Import Shipments"
      subtitle="Manage international freight shipments, Letters of Credit, customs document compliance, and landed cost handovers."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search shipment..."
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
          @click="router.push('/procurement/import-shipments/create')"
        >
          <template #icon-left><Plus :size="15" /></template>
          Create Import Shipment
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="All Statuses"
            :options="importShipmentStatusOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterMode"
            label="Shipment Mode"
            placeholder="All Modes"
            :options="shipmentModeOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterPayment"
            label="Payment Mode"
            placeholder="All Payment Modes"
            :options="importPaymentModeOptions"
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
                  aria-label="Select all shipments"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('shipment_number')" class="th-lead">
              <div class="lead-cell-wrap">

                <button type="button" class="th-sort-btn" @click="toggleSort('shipment_number')">
                  <span>Shipment</span>
                  <ArrowUp
                    v-if="sortKey === 'shipment_number' && sortOrder === 'asc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                  <ArrowDown
                    v-else-if="sortKey === 'shipment_number' && sortOrder === 'desc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                </button>
              </div>
            </th>

            <th v-if="isColVisible('supplier_name')">
              <button type="button" class="th-sort-btn" @click="toggleSort('supplier_name')">
                <span>Foreign Supplier</span>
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

            <th v-if="isColVisible('shipment_mode')">Mode</th>

            <th v-if="isColVisible('estimated_arrival_at')">
              <button type="button" class="th-sort-btn" @click="toggleSort('estimated_arrival_at')">
                <span>ETA</span>
                <ArrowUp
                  v-if="sortKey === 'estimated_arrival_at' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'estimated_arrival_at' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>

            <th v-if="isColVisible('landed_cost')" class="th-right">
              <button
                type="button"
                class="th-sort-btn th-sort-btn--right"
                @click="toggleSort('landed_cost')"
              >
                <span>Landed Cost</span>
                <ArrowUp
                  v-if="sortKey === 'landed_cost' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'landed_cost' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>

            <th v-if="isColVisible('status')">Status</th>

            <th v-if="isColVisible('payment_mode')">Payment Mode</th>
            <th v-if="isColVisible('incoterm')">Incoterm</th>
            <th v-if="isColVisible('letter_of_credit_number')">LC Number</th>
            <th v-if="isColVisible('vessel_or_flight')">Vessel / Flight</th>
            <th v-if="isColVisible('fob_value')" class="th-right">FOB Value</th>
            <th v-if="isColVisible('state')">State</th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>

        <tbody>
          <tr v-if="paginatedRecords.length === 0">
            <td :colspan="visibleColCount + 2" class="empty-row-cell">
              <div class="empty-state-box">
                <Ship :size="28" class="empty-state-icon" />
                <p class="empty-state-title">No import shipments match your criteria</p>
                <p class="empty-state-sub">Adjust active filters or create a new import shipment.</p>
              </div>
            </td>
          </tr>

          <tr
            v-for="(row, _rowIdx) in paginatedRecords"
            :key="row.id"
            class="erp-row"
            :class="{ 'row-selected': selectedIds.includes(row.id) }"
            @click="router.push(`/procurement/import-shipments/${row.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                  :modelValue="selectedIds.includes(row.id)"
                  :aria-label="`Select ${row.shipment_number}`"
                  @update:modelValue="() => toggleSelectRow(row.id)"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('shipment_number')" class="td-lead">
              <div class="lead-cell-wrap">

                <div class="lead-text-stack">
                  <span class="cell-primary-title tabular-nums">{{ row.shipment_number }}</span>
                  <span class="cell-subtext cell-truncate">{{ formatCorridor(row) }}</span>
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

            <td v-if="isColVisible('shipment_mode')">
              <span class="cell-tertiary-text">{{ formatImportEnum(row.shipment_mode) }}</span>
            </td>

            <td v-if="isColVisible('estimated_arrival_at')">
              <span class="cell-tertiary-text tabular-nums">
                {{ row.estimated_arrival_at ? formatDisplayDate(row.estimated_arrival_at) : '—' }}
              </span>
            </td>

            <td v-if="isColVisible('landed_cost')" class="td-right">
              <span class="cell-amount-text tabular-nums">{{ formatRowLandedCost(row) }}</span>
            </td>

            <td v-if="isColVisible('status')">
              <BaseBadge
                clickable
                :color="shipmentStatusBadgeColor(row.status)"
                size="sm"
                title="Click to change shipment status"
                @click="handleOpenShipmentStatusTransition(row)"
              >
                {{ formatImportEnum(row.status) }}
              </BaseBadge>
            </td>

            <td v-if="isColVisible('payment_mode')">
              <BaseBadge :color="paymentModeBadgeColor(row.payment_mode)" size="sm">
                {{ formatImportEnum(row.payment_mode) }}
              </BaseBadge>
            </td>

            <td v-if="isColVisible('incoterm')">
              <span class="cell-tertiary-text">{{ row.incoterm.toUpperCase() }}</span>
            </td>

            <td v-if="isColVisible('letter_of_credit_number')">
              <span class="cell-tertiary-text tabular-nums">{{ row.letter_of_credit_number || '—' }}</span>
            </td>

            <td v-if="isColVisible('vessel_or_flight')">
              <span class="cell-tertiary-text cell-truncate">{{ row.vessel_or_flight || '—' }}</span>
            </td>

            <td v-if="isColVisible('fob_value')" class="td-right">
              <span class="cell-tertiary-text tabular-nums">
                <MoneyValue :value="formatImportCurrency(row.goods_value_fob, row.currency_code)" />
              </span>
            </td>

            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenShipmentStateTransition(row)"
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
