<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  MoreVertical,
  PackageCheck,
  Pencil,
  Plus,
  Trash2,
  Truck,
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
  deliveryNoticesStore,
  getNoticeStatusBadgeColor,
  noticeStatusOptions,
  storeLocationOptions,
  type DeliveryNoticeRecord
} from './goodsReceiptData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmDeactivate, confirmActivate, confirmAction } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenNoticeStatusTransition = (n: DeliveryNoticeRecord) => {
  const validOptions = noticeStatusOptions.filter((o) => Boolean(o.value));
  openStatusModal({
    entityType: 'Delivery Notice',
    entityName: n.notice_number,
    current: n.status,
    currentLabel: formatStatusLabel(n.status),
    currentColor: getNoticeStatusBadgeColor(n.status),
    options: validOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: getNoticeStatusBadgeColor(opt.value as DeliveryNoticeRecord['status']),
      requiresReason: opt.value === 'cancelled',
      reasonLabel: 'Cancellation Reason',
      reasonPlaceholder: `Explain why delivery notice ${n.notice_number} is cancelled...`
    })),
    onApply: (nextStatus, reason) => {
      n.status = nextStatus as DeliveryNoticeRecord['status'];
      toast.success(
        `${n.notice_number} updated to ${formatStatusLabel(n.status)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenNoticeStateTransition = (n: DeliveryNoticeRecord) => {
  openStateModal({
    entityType: 'Delivery Notice',
    entityName: n.notice_number,
    current: n.state,
    onApply: (nextState, reason) => {
      n.state = nextState;
      toast.success(
        `${n.notice_number} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Delivery Notices' }];

// ─── 4 Operational KPIs (Bare on #FAFAFA Canvas per Above-the-Metrics Rule) ───
const totalNoticesCount = computed(() => deliveryNoticesStore.value.length);
const inTransitCount = computed(
  () =>
    deliveryNoticesStore.value.filter(
      (n) => n.status === 'announced' || n.status === 'in_transit'
    ).length
);
const atGateCount = computed(
  () =>
    deliveryNoticesStore.value.filter(
      (n) => n.status === 'arrived' || n.status === 'receiving' || n.status === 'partially_received'
    ).length
);
const receivedCount = computed(
  () => deliveryNoticesStore.value.filter((n) => n.status === 'received').length
);

// ─── Search, Filter, Sort & Pagination ────────────────────────────────────────
const searchQuery = ref('');
const filterStatus = ref('');
const filterLocation = ref('');
const filterState = ref('');
const sortKey = ref('expected_at');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

// 6 high-signal default columns + Actions; `State` hidden by default alongside explicit `Status`
const columns = ref<ColumnDef[]>([
  { key: 'notice_number', label: 'Delivery Notice', visible: true, hideable: false },
  { key: 'purchase_order', label: 'Purchase Order', visible: true },
  { key: 'supplier_name', label: 'Supplier', visible: true },
  { key: 'location_name', label: 'Receiving Store', visible: true },
  { key: 'expected_at', label: 'Expected Arrival', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'state', label: 'State', visible: false },
  { key: 'dispatched_at', label: 'Dispatched At', visible: false },
  { key: 'supplier_notice_number', label: 'Supplier Ref', visible: false },
  { key: 'driver_name', label: 'Driver', visible: false },
  { key: 'receiving_officer', label: 'Receiving Officer', visible: false },
  { key: 'waybill_number', label: 'Waybill #', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'expected_at', label: 'Expected Arrival' },
  { key: 'notice_number', label: 'Notice Number' },
  { key: 'supplier_name', label: 'Supplier' },
  { key: 'status', label: 'Status' }
];

const statusFilterOptions = computed(() => [
  { value: '', label: 'All Statuses' },
  ...noticeStatusOptions.filter((o) => o.value !== '')
]);

const locationFilterOptions = computed(() => [
  { value: '', label: 'All Stores' },
  ...storeLocationOptions
]);

const stateFilterOptions = [
  { value: '', label: 'All States' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

const activeFilterCount = computed(
  () => [filterStatus.value, filterLocation.value, filterState.value].filter(Boolean).length
);

const resetFilters = () => {
  filterStatus.value = '';
  filterLocation.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const isColVisible = (key: string) => {
  const c = columns.value.find((col) => col.key === key);
  return c ? c.visible !== false : true;
};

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

const formatStatusLabel = (status: string) =>
  status
    .split('_')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');

const filteredNotices = computed(() => {
  let list = [...deliveryNoticesStore.value];

  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim();
    list = list.filter(
      (n) =>
        n.notice_number.toLowerCase().includes(q) ||
        n.purchase_order_number.toLowerCase().includes(q) ||
        n.supplier_name.toLowerCase().includes(q) ||
        n.location_name.toLowerCase().includes(q) ||
        (n.vehicle_plate && n.vehicle_plate.toLowerCase().includes(q)) ||
        (n.driver_name && n.driver_name.toLowerCase().includes(q))
    );
  }

  if (filterStatus.value) list = list.filter((n) => n.status === filterStatus.value);
  if (filterLocation.value) list = list.filter((n) => String(n.location_id) === filterLocation.value);
  if (filterState.value) list = list.filter((n) => n.state === filterState.value);

  list.sort((a, b) => {
    const dir = sortOrder.value === 'asc' ? 1 : -1;
    if (sortKey.value === 'notice_number') return a.notice_number.localeCompare(b.notice_number) * dir;
    if (sortKey.value === 'supplier_name') return a.supplier_name.localeCompare(b.supplier_name) * dir;
    if (sortKey.value === 'status') return a.status.localeCompare(b.status) * dir;
    return (a.expected_at || '').localeCompare(b.expected_at || '') * dir;
  });

  return list;
});

const paginatedNotices = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredNotices.value.slice(start, start + perPage.value);
});

const visibleColumnCount = computed(
  () => columns.value.filter((c) => c.visible !== false).length + 1
);

// ─── Selection ────────────────────────────────────────────────────────────────
const isAllSelected = computed(
  () =>
    paginatedNotices.value.length > 0 &&
    paginatedNotices.value.every((n) => selectedRowIds.value.includes(n.id))
);

const isSomeSelected = computed(
  () =>
    paginatedNotices.value.some((n) => selectedRowIds.value.includes(n.id)) && !isAllSelected.value
);

const handleSelectAll = (checked: boolean) => {
  const pageIds = new Set(paginatedNotices.value.map((n) => n.id));
  if (checked) {
    selectedRowIds.value = [...new Set([...selectedRowIds.value, ...pageIds])];
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((id) => !pageIds.has(id));
  }
};

const handleSelectAllFiltered = () => {
  selectedRowIds.value = filteredNotices.value.map((n) => n.id);
};

const handleSelectRow = (id: number, checked: boolean) => {
  if (checked) {
    if (!selectedRowIds.value.includes(id)) selectedRowIds.value.push(id);
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((i) => i !== id);
  }
};

// ─── Row Actions & Status Modal ───────────────────────────────────────────────
const canEditNotice = (n: DeliveryNoticeRecord) =>
  !['received', 'cancelled', 'no_show'].includes(n.status) && n.state === 'active';

const canDeleteNotice = (n: DeliveryNoticeRecord) =>
  ['announced', 'cancelled', 'no_show'].includes(n.status);

const handleToggleState = async (n: DeliveryNoticeRecord) => {
  if (n.state === 'active') {
    const ok = await confirmDeactivate({
      entityType: 'Delivery Notice',
      entityName: n.notice_number
    });
    if (!ok) return;
    n.state = 'inactive';
    toast.success(`${n.notice_number} marked Inactive.`);
  } else {
    const ok = await confirmActivate({
      entityType: 'Delivery Notice',
      entityName: n.notice_number
    });
    if (!ok) return;
    n.state = 'active';
    toast.success(`${n.notice_number} restored to Active.`);
  }
};

const handleBatchDeactivate = async () => {
  const targets = deliveryNoticesStore.value.filter((n) => selectedRowIds.value.includes(n.id));
  if (targets.length === 0) return;
  const ok = await confirmDeactivate({
    entityType: targets.length === 1 ? 'Delivery Notice' : 'Delivery Notices',
    entityName:
      targets.length === 1 ? targets[0].notice_number : `${targets.length} selected delivery notices`,
    count: targets.length
  });
  if (!ok) return;
  const set = new Set(targets.map((t) => t.id));
  deliveryNoticesStore.value.forEach((n) => {
    if (set.has(n.id)) n.state = 'inactive';
  });
  selectedRowIds.value = [];
  toast.success(`Deactivated ${targets.length} delivery notice(s).`);
};

const handleDeleteRow = async (n: DeliveryNoticeRecord) => {
  if (!canDeleteNotice(n)) {
    toast.error('In-transit or received delivery notices cannot be deleted.');
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Delivery Notice',
    entityName: n.notice_number
  });
  if (!ok) return;
  deliveryNoticesStore.value = deliveryNoticesStore.value.filter((item) => item.id !== n.id);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== n.id);
  toast.success(`Deleted ${n.notice_number}.`);
};

const handleBatchDelete = async () => {
  const targets = deliveryNoticesStore.value.filter((n) => selectedRowIds.value.includes(n.id));
  const deletable = targets.filter(canDeleteNotice);
  if (deletable.length === 0) {
    toast.error('Selected delivery notices are already in transit or received.');
    return;
  }
  const ok = await confirmAction({
    tone: 'error',
    title: 'Delete selected delivery notices?',
    entityType: 'Delivery Notices',
    entityName: `${deletable.length} delivery notice(s)`,
    message:
      deletable.length < targets.length
        ? `${targets.length - deletable.length} active in-transit or received notice(s) will be skipped.`
        : 'This permanently deletes the selected delivery notices.',
    confirmLabel: 'Delete'
  });
  if (!ok) return;
  const delIds = new Set(deletable.map((n) => n.id));
  deliveryNoticesStore.value = deliveryNoticesStore.value.filter((n) => !delIds.has(n.id));
  selectedRowIds.value = selectedRowIds.value.filter((id) => !delIds.has(id));
  toast.success(`Deleted ${deletable.length} delivery notice(s).`);
};

const getRowActionItems = (n: DeliveryNoticeRecord): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/procurement/delivery-notices/${n.id}`)
    }
  ];

  if (canEditNotice(n)) {
    items.push({
      key: 'edit',
      label: 'Edit',
      icon: Pencil,
      onClick: () => router.push(`/procurement/delivery-notices/${n.id}/edit`)
    });
  }

  items.push({
    key: 'toggle-state',
    label: n.state === 'active' ? 'Deactivate' : 'Activate',
    icon: n.state === 'active' ? X : Check,
    onClick: () => handleToggleState(n)
  });

  if (canDeleteNotice(n)) {
    items.push(
      { key: 'div-del', divider: true },
      {
        key: 'delete',
        label: 'Delete',
        icon: Trash2,
        destructive: true,
        onClick: () => handleDeleteRow(n)
      }
    );
  }

  return items;
};
</script>

<template>
  <div class="directory-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- 4 Operational KPI Cards (Exact MetricCard props: label, value, subtext, icon) -->
    <div class="metrics-grid">
      <MetricCard
        label="Total Notices"
        :value="totalNoticesCount"
        subtext="Inbound supplier dispatches"
        :icon="Truck"
        :show-menu="false"
      />
      <MetricCard
        label="Announced & In Transit"
        :value="inTransitCount"
        subtext="En route to receiving stores"
        :icon="Clock"
        :show-menu="false"
      />
      <MetricCard
        label="At Gate / Receiving"
        :value="atGateCount"
        subtext="Arrived or dock count in progress"
        :icon="PackageCheck"
        :show-menu="false"
      />
      <MetricCard
        label="Fully Received"
        :value="receivedCount"
        subtext="Completed gate handovers"
        :icon="CheckCircle2"
        :show-menu="false"
      />
    </div>

    <!-- Delivery Notices Directory Table -->
    <AppDataTable
      title="Delivery Notices"
      subtitle="Track supplier advance shipping notices, gate arrival schedules, and receiving officer assignments."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search notice..."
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
      :totalEntries="filteredNotices.length"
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
          @click="router.push('/procurement/delivery-notices/create')"
        >
          <template #icon-left><Plus :size="15" /></template>
          Create Delivery Notice
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="Select Status"
            :options="statusFilterOptions"
            :teleport="true"
            @update:model-value="currentPage = 1"
            clearable
          />
          <FormSelect
            v-model="filterLocation"
            label="Receiving Store"
            placeholder="Select Store"
            :options="locationFilterOptions"
            :teleport="true"
            @update:model-value="currentPage = 1"
            clearable
          />
          <FormSelect
            v-model="filterState"
            label="Record State"
            placeholder="Select State"
            :options="stateFilterOptions"
            :teleport="true"
            @update:model-value="currentPage = 1"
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
                  :model-value="isAllSelected"
                  :indeterminate="isSomeSelected"
                  aria-label="Select all delivery notices"
                  @update:model-value="(val) => handleSelectAll(Boolean(val))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th class="th-lead">
              <div class="lead-cell-wrap">

                <button
                  type="button"
                  class="th-sort-btn"
                  @click="toggleColumnSort('notice_number')"
                >
                  <span>Delivery Notice</span>
                  <ArrowUp v-if="sortKey === 'notice_number' && sortOrder === 'asc'" :size="13" class="sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'notice_number' && sortOrder === 'desc'" :size="13" class="sort-icon" />
                </button>
              </div>
            </th>
            <th v-if="isColVisible('purchase_order')">Purchase Order</th>
            <th v-if="isColVisible('supplier_name')" class="th-sortable" @click="toggleColumnSort('supplier_name')">
              <span class="th-sort-wrap">
                Supplier
                <ArrowUp v-if="sortKey === 'supplier_name' && sortOrder === 'asc'" :size="13" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'supplier_name' && sortOrder === 'desc'" :size="13" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('location_name')">Receiving Store</th>
            <th v-if="isColVisible('expected_at')" class="th-sortable" @click="toggleColumnSort('expected_at')">
              <span class="th-sort-wrap">
                Expected Arrival
                <ArrowUp v-if="sortKey === 'expected_at' && sortOrder === 'asc'" :size="13" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'expected_at' && sortOrder === 'desc'" :size="13" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('dispatched_at')">Dispatched At</th>
            <th v-if="isColVisible('supplier_notice_number')">Supplier Ref</th>
            <th v-if="isColVisible('driver_name')">Driver</th>
            <th v-if="isColVisible('receiving_officer')">Receiving Officer</th>
            <th v-if="isColVisible('waybill_number')">Waybill #</th>
            <th v-if="isColVisible('status')" class="th-sortable" @click="toggleColumnSort('status')">
              <span class="th-sort-wrap">
                Status
                <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="13" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="13" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('state')">State</th>
            <th class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedNotices.length === 0">
            <td :colspan="visibleColumnCount + 2" class="empty-table-cell">
              No delivery notices match your current search or filters.
            </td>
          </tr>
          <tr
            v-for="(n, _rowIdx) in paginatedNotices"
            :key="n.id"
            class="clickable-row"
            :class="{ 'row-selected': selectedRowIds.includes(n.id) }"
            @click="router.push(`/procurement/delivery-notices/${n.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                    :model-value="selectedRowIds.includes(n.id)"
                    :aria-label="`Select ${n.notice_number}`"
                    @update:model-value="(val) => handleSelectRow(n.id, Boolean(val))"
                  />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td class="td-lead">
              <div class="lead-cell-wrap">
                
                <div class="cell-stack">
                  <span class="cell-primary tabular-nums">{{ n.notice_number }}</span>
                  <span class="cell-sub">
                    {{ n.vehicle_plate ? `Vehicle ${n.vehicle_plate}` : `${n.lines?.length ?? 0} line(s)` }}
                  </span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('purchase_order')" class="cell-nowrap tabular-nums">
              {{ n.purchase_order_number }}
            </td>
            <td v-if="isColVisible('supplier_name')" class="cell-nowrap">
              <div class="supplier-inline">
                <BaseAvatar
                  :src="getSupplierLogoUrl(n.supplier_id, n.supplier_name)"
                  :name="n.supplier_name"
                  size="xs"
                  status="company"
                  :bordered="true"
                  :placeholder="!getSupplierLogoUrl(n.supplier_id, n.supplier_name)"
                />
                <span class="cell-primary">{{ n.supplier_name }}</span>
              </div>
            </td>
            <td v-if="isColVisible('location_name')" class="cell-nowrap">
              <span class="cell-muted">{{ n.location_name }}</span>
            </td>
            <td v-if="isColVisible('expected_at')" class="cell-nowrap">
              <span class="cell-primary">{{ formatDisplayDate(n.expected_at) }}</span>
            </td>
            <td v-if="isColVisible('dispatched_at')" class="cell-nowrap">
              <span class="cell-muted">{{ n.dispatched_at ? formatDisplayDate(n.dispatched_at) : '—' }}</span>
            </td>
            <td v-if="isColVisible('supplier_notice_number')" class="cell-nowrap tabular-nums">
              {{ n.supplier_notice_number || '—' }}
            </td>
            <td v-if="isColVisible('driver_name')" class="cell-nowrap">
              <span class="cell-muted">{{ n.driver_name || '—' }}</span>
            </td>
            <td v-if="isColVisible('receiving_officer')" class="cell-nowrap">
              <span class="cell-muted">{{ n.receiving_officer_name || 'Unassigned' }}</span>
            </td>
            <td v-if="isColVisible('waybill_number')" class="cell-nowrap tabular-nums">
              {{ n.waybill_number || '—' }}
            </td>
            <td v-if="isColVisible('status')" class="cell-nowrap">
              <BaseBadge
                clickable
                :color="getNoticeStatusBadgeColor(n.status)"
                size="sm"
                title="Click to change notice status"
                @click="handleOpenNoticeStatusTransition(n)"
              >
                {{ formatStatusLabel(n.status) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('state')" class="cell-nowrap">
              <BaseBadge
                clickable
                :color="n.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenNoticeStateTransition(n)"
              >
                {{ n.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActionItems(n)" align="right" minWidth="190px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    aria-label="Delivery notice actions"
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
      :totalCount="filteredNotices.length"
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
.directory-page {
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
}

.erp-table th {
  height: 36px;
  padding: 0 16px;
  text-align: left;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table th.th-lead {
  padding-left: 24px;
}

.erp-table td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.erp-table td.td-lead {
  padding-left: 24px;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.th-actions,
.td-actions {
  width: 80px;
  padding-right: 24px !important;
  text-align: center;
}

.lead-cell-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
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

.th-sortable {
  cursor: pointer;
  user-select: none;
}

.th-sort-wrap {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.sort-icon {
  color: var(--alias-color-icon-secondary, #404040);
  flex-shrink: 0;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.clickable-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.clickable-row.row-selected {
  background-color: var(--alias-color-background-primary, #fafafa);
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

.cell-muted {
  color: var(--alias-color-text-secondary, #404040);
}

.cell-nowrap {
  white-space: nowrap;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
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
