<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus, Eye, Edit2, Check, X, Trash2, MoreVertical, Send,
  ShoppingCart, Clock, Banknote, PackageCheck, ArrowUp, ArrowDown,
  FileCheck2
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { formatDisplayDate } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import {
  purchaseOrdersStore,
  purchaseOrderStatusOptions,
  originOptions,
  getQualifiedSupplierOptions,
  getProcurementUnitOptions,
  getProcurementCategoryOptions,
  getCategoryMetadata,
  appendPoStatusLog,
  formatCurrency,
  formatCompactCurrency,
  getPoStatusBadgeColor,
  getPoStatusLabel,
  getOriginBadgeColor,
  type PurchaseOrderRecord
} from './purchaseOrderData';

const router = useRouter();
const { toast } = useToast();
const { openStatusModal, openStateModal } = useStatusTransitionModal();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Purchase Orders' }];

// ─── 4 Operational KPI Metrics (Bare on #FAFAFA Canvas directly under Breadcrumb) ───
const activeOrdersCount = computed(
  () =>
    purchaseOrdersStore.value.filter((po) =>
      ['approved', 'issued', 'acknowledged', 'partially_received', 'partially_invoiced'].includes(
        po.status
      )
    ).length
);

const pendingApprovalCount = computed(
  () =>
    purchaseOrdersStore.value.filter(
      (po) => po.status === 'draft' || po.status === 'pending_approval'
    ).length
);

const totalEtbCommitment = computed(() =>
  purchaseOrdersStore.value
    .filter((po) => po.currency_code === 'ETB' && po.status !== 'cancelled')
    .reduce((sum, po) => sum + Number(po.grand_total || 0), 0)
);

const foreignOrdersCount = computed(
  () =>
    purchaseOrdersStore.value.filter(
      (po) => po.currency_code !== 'ETB' && po.status !== 'cancelled'
    ).length
);

const fulfillmentRatePercent = computed(() => {
  let ordered = 0;
  let accepted = 0;
  for (const po of purchaseOrdersStore.value) {
    if (po.status === 'cancelled') continue;
    for (const line of po.lines || []) {
      ordered += Number(line.ordered_quantity || 0);
      accepted += Number(line.accepted_quantity || 0);
    }
  }
  if (ordered <= 0) return 0;
  return Math.min(100, Math.round((accepted / ordered) * 100));
});

// ─── Filters, Search, Sort & Selection ───────────────────────────────────────
const searchQuery = ref('');
const filterSupplier = ref('');
const filterUnit = ref('');
const filterCategory = ref('');
const filterOrigin = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('order_date');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

const supplierFilterOptions = computed(() => getQualifiedSupplierOptions());
const unitFilterOptions = computed(() => getProcurementUnitOptions());
const categoryFilterOptions = computed(() => getProcurementCategoryOptions());

watch(
  [searchQuery, filterSupplier, filterUnit, filterCategory, filterOrigin, filterStatus, filterState],
  () => {
    currentPage.value = 1;
  }
);

// 7 crisp high-signal columns; secondary columns & State hidden by default in Column Hider
const columns = ref<ColumnDef[]>([
  { key: 'order_number', label: 'Purchase Order', visible: true, hideable: false },
  { key: 'supplier_name', label: 'Supplier', visible: true },
  { key: 'order_date', label: 'Order Date', visible: true },
  { key: 'promised_delivery_date', label: 'Promised Date', visible: true },
  { key: 'grand_total', label: 'Total Amount', visible: true },
  { key: 'status', label: 'Status', visible: true },
  // Secondary columns (discoverable via Column Hider)
  { key: 'unit_name', label: 'Procurement Unit', visible: false },
  { key: 'category_name', label: 'Category', visible: false },
  { key: 'origin', label: 'Origin', visible: false },
  { key: 'receipt_mode', label: 'Receipt Mode', visible: false },
  { key: 'framework', label: 'Framework Agreement', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'order_date', label: 'Order Date' },
  { key: 'order_number', label: 'PO Number' },
  { key: 'supplier_name', label: 'Supplier' },
  { key: 'promised_delivery_date', label: 'Promised Date' },
  { key: 'grand_total', label: 'Total Amount' },
  { key: 'status', label: 'Status' }
];

const toggleColumnSort = (key: string) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
};

const activeFilterCount = computed(
  () =>
    [
      filterSupplier.value,
      filterUnit.value,
      filterCategory.value,
      filterOrigin.value,
      filterStatus.value,
      filterState.value
    ].filter(Boolean).length
);

const resetFilters = () => {
  filterSupplier.value = '';
  filterUnit.value = '';
  filterCategory.value = '';
  filterOrigin.value = '';
  filterStatus.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const getPoReceiptModeLabel = (po: PurchaseOrderRecord): string => {
  const cat = getCategoryMetadata(po.procurement_category_id);
  if (cat?.class_code === 'service') return 'Service Receipt';
  if (/service|maintenance|consult|cleaning|security/i.test(po.category_name || '')) {
    return 'Service Receipt';
  }
  return 'Goods Receipt';
};

const filteredOrders = computed(() => {
  let list = [...purchaseOrdersStore.value];
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim();
    list = list.filter(
      (po) =>
        po.order_number.toLowerCase().includes(q) ||
        po.supplier_name.toLowerCase().includes(q) ||
        po.unit_name.toLowerCase().includes(q) ||
        po.category_name.toLowerCase().includes(q) ||
        (po.framework_agreement_number || '').toLowerCase().includes(q)
    );
  }
  if (filterSupplier.value) list = list.filter((po) => String(po.supplier_id) === filterSupplier.value);
  if (filterUnit.value) list = list.filter((po) => String(po.procurement_unit_id) === filterUnit.value);
  if (filterCategory.value) {
    list = list.filter((po) => String(po.procurement_category_id) === filterCategory.value);
  }
  if (filterOrigin.value) list = list.filter((po) => po.origin === filterOrigin.value);
  if (filterStatus.value) list = list.filter((po) => po.status === filterStatus.value);
  if (filterState.value) list = list.filter((po) => po.state === filterState.value);

  list.sort((a, b) => {
    const dir = sortOrder.value === 'asc' ? 1 : -1;
    if (sortKey.value === 'order_number') return a.order_number.localeCompare(b.order_number) * dir;
    if (sortKey.value === 'supplier_name') return a.supplier_name.localeCompare(b.supplier_name) * dir;
    if (sortKey.value === 'promised_delivery_date') {
      return (a.promised_delivery_date || '').localeCompare(b.promised_delivery_date || '') * dir;
    }
    if (sortKey.value === 'grand_total') return (a.grand_total - b.grand_total) * dir;
    if (sortKey.value === 'status') return a.status.localeCompare(b.status) * dir;
    return a.order_date.localeCompare(b.order_date) * dir;
  });
  return list;
});

const paginatedOrders = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredOrders.value.slice(start, start + perPage.value);
});

const visibleColCount = computed(() => columns.value.filter((c) => c.visible !== false).length);

const isColVisible = (key: string) => {
  const c = columns.value.find((col) => col.key === key);
  return c ? c.visible !== false : true;
};

const handleToggleColumn = (key: string) => {
  const c = columns.value.find((col) => col.key === key);
  if (c && c.hideable !== false) c.visible = c.visible === false;
};

const isAllSelected = computed(
  () =>
    paginatedOrders.value.length > 0 &&
    paginatedOrders.value.every((po) => selectedRowIds.value.includes(po.id))
);

const isPartiallySelected = computed(
  () =>
    paginatedOrders.value.some((po) => selectedRowIds.value.includes(po.id)) && !isAllSelected.value
);

const toggleSelectAll = (checked: boolean) => {
  const ids = paginatedOrders.value.map((po) => po.id);
  selectedRowIds.value = checked ? Array.from(new Set([...selectedRowIds.value, ...ids])) : [];
};

const selectAllFiltered = () => {
  selectedRowIds.value = filteredOrders.value.map((po) => po.id);
};

const toggleSelectRow = (id: number) => {
  selectedRowIds.value = selectedRowIds.value.includes(id)
    ? selectedRowIds.value.filter((i) => i !== id)
    : [...selectedRowIds.value, id];
};

// ─── Row Lifecycle & Canonical Confirmations (useConfirmDelete) ──────────────
const handleOpenStateTransition = (po: PurchaseOrderRecord) => {
  openStateModal({
    entityType: 'Purchase Order',
    entityName: po.order_number,
    current: po.state,
    onApply: (nextState, reason) => {
      po.state = nextState;
      toast.success(
        `Purchase Order ${po.order_number} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const submitOrderForApproval = (po: PurchaseOrderRecord) => {
  const from = po.status;
  po.status = 'pending_approval';
  appendPoStatusLog({
    purchase_order_id: po.id,
    from_status: from,
    to_status: 'pending_approval',
    changed_by: 'Marta Tadesse',
    reason: 'Submitted Purchase Order for approval.',
    category: 'lifecycle'
  });
  toast.success(`${po.order_number} submitted for approval.`);
};

const issueOrderToSupplier = (po: PurchaseOrderRecord) => {
  const from = po.status;
  po.status = 'issued';
  po.issued_at = new Date().toISOString();
  appendPoStatusLog({
    purchase_order_id: po.id,
    from_status: from,
    to_status: 'issued',
    changed_by: 'Marta Tadesse',
    reason: 'Issued approved Purchase Order to supplier.',
    category: 'lifecycle'
  });
  toast.success(`${po.order_number} issued to ${po.supplier_name}.`);
};

const handleToggleState = async (po: PurchaseOrderRecord) => {
  const ok =
    po.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Purchase Order',
          entityName: po.order_number
        })
      : await confirmActivate({
          entityType: 'Purchase Order',
          entityName: po.order_number
        });
  if (!ok) return;
  po.state = po.state === 'active' ? 'inactive' : 'active';
  toast.success(`${po.order_number} marked as ${po.state === 'active' ? 'Active' : 'Inactive'}.`);
};

const handleDelete = async (po: PurchaseOrderRecord) => {
  const ok = await confirmDelete({
    entityType: 'Purchase Order',
    entityName: po.order_number
  });
  if (!ok) return;
  purchaseOrdersStore.value = purchaseOrdersStore.value.filter((item) => item.id !== po.id);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== po.id);
  toast.success(`Deleted ${po.order_number}.`);
};

const handleBulkDeactivate = async () => {
  const targets = purchaseOrdersStore.value.filter((po) => selectedRowIds.value.includes(po.id));
  if (targets.length === 0) return;
  const ok = await confirmDeactivate({
    entityType: targets.length === 1 ? 'Purchase Order' : 'Purchase Orders',
    entityName:
      targets.length === 1 ? targets[0].order_number : `${targets.length} selected purchase orders`,
    count: targets.length
  });
  if (!ok) return;
  const set = new Set(targets.map((t) => t.id));
  purchaseOrdersStore.value.forEach((po) => {
    if (set.has(po.id)) po.state = 'inactive';
  });
  selectedRowIds.value = [];
  toast.success(`Deactivated ${targets.length} purchase order(s).`);
};

const handleBulkDelete = async () => {
  const targets = purchaseOrdersStore.value.filter((po) => selectedRowIds.value.includes(po.id));
  const nonDraft = targets.filter((po) => po.status !== 'draft');
  if (nonDraft.length > 0) {
    toast.error('Only Draft purchase orders can be deleted.');
    return;
  }
  if (targets.length === 0) return;
  const ok = await confirmDelete({
    entityType: targets.length === 1 ? 'Purchase Order' : 'Purchase Orders',
    entityName:
      targets.length === 1 ? targets[0].order_number : `${targets.length} draft purchase orders`,
    count: targets.length
  });
  if (!ok) return;
  const delSet = new Set(targets.map((t) => t.id));
  purchaseOrdersStore.value = purchaseOrdersStore.value.filter((po) => !delSet.has(po.id));
  selectedRowIds.value = [];
  toast.success(`Deleted ${delSet.size} draft purchase order(s).`);
};

const getRowActionItems = (po: PurchaseOrderRecord): DropdownMenuItem[] => {
  const isDraft = po.status === 'draft';
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/procurement/orders/${po.id}`)
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: !isDraft || po.state !== 'active',
      onClick: () => router.push(`/procurement/orders/${po.id}/edit`)
    }
  ];

  if (isDraft && po.state === 'active') {
    items.push({
      key: 'submit',
      label: 'Submit',
      icon: FileCheck2,
      onClick: () => submitOrderForApproval(po)
    });
  }
  if (po.status === 'approved' && po.state === 'active') {
    items.push({
      key: 'issue',
      label: 'Issue',
      icon: Send,
      onClick: () => issueOrderToSupplier(po)
    });
  }

  items.push(
    {
      key: 'toggle-state',
      label: po.state === 'active' ? 'Deactivate' : 'Activate',
      icon: po.state === 'active' ? X : Check,
      onClick: () => handleToggleState(po)
    },
    { key: 'div-del', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: !isDraft,
      onClick: () => handleDelete(po)
    }
  );
  return items;
};
</script>

<template>
  <div class="orders-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- 4 Operational KPI Cards (Bare on #FAFAFA Canvas directly under Breadcrumb) -->
    <div class="metrics-grid">
      <MetricCard
        label="Active Orders"
        :value="activeOrdersCount"
        subtext="Issued, acknowledged & receiving"
        :icon="ShoppingCart"
        :show-menu="false"
      />
      <MetricCard
        label="Pending Approval"
        :value="pendingApprovalCount"
        subtext="Drafts & awaiting sign-off"
        :icon="Clock"
        :show-menu="false"
      />
      <MetricCard
        label="Local Commitment"
        :value="formatCompactCurrency(totalEtbCommitment, 'ETB')"
        :subtext="foreignOrdersCount > 0 ? `+ ${foreignOrdersCount} foreign currency order(s)` : 'ETB purchase commitments'"
        :icon="Banknote"
        :show-menu="false"
      />
      <MetricCard
        label="Receipt Fulfillment"
        :value="`${fulfillmentRatePercent}%`"
        subtext="Accepted vs. ordered quantity"
        :icon="PackageCheck"
        :show-menu="false"
      />
    </div>

    <!-- Purchase Orders Directory Table -->
    <AppDataTable
      title="Purchase Orders"
      subtitle="Manage supplier commitments, framework call-offs, amendments, and delivery fulfillment."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search order..."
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
      :totalEntries="filteredOrders.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :showPagination="true"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="router.push('/procurement/orders/create')">
          <template #icon-left><Plus :size="15" /></template>
          Create Purchase Order
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterSupplier"
            label="Supplier"
            placeholder="Select Supplier"
            :options="[{ value: '', label: 'All Suppliers' }, ...supplierFilterOptions]"
            searchable
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterUnit"
            label="Procurement Unit"
            placeholder="Select Unit"
            :options="[{ value: '', label: 'All Units' }, ...unitFilterOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterCategory"
            label="Category"
            placeholder="Select Category"
            :options="[{ value: '', label: 'All Categories' }, ...categoryFilterOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterOrigin"
            label="Origin"
            placeholder="Select Origin"
            :options="[{ value: '', label: 'All Origins' }, ...originOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="Select Status"
            :options="[{ value: '', label: 'All Statuses' }, ...purchaseOrderStatusOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterState"
            label="State"
            placeholder="Select State"
            :options="[
              { value: '', label: 'All States' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' }
            ]"
            :teleport="true"
            clearable
          />
        </div>
        <div v-if="activeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="outline" size="md" @click="resetFilters">
            Reset Filters
          </AppButton>
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox size="sm"
                  :modelValue="isAllSelected"
                  :indeterminate="isPartiallySelected"
                  aria-label="Select all purchase orders"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('order_number')" class="th-lead">
              <div class="lead-cell-wrap">

                <button type="button" class="th-sort-btn" @click="toggleColumnSort('order_number')">
                  <span>Purchase Order</span>
                  <ArrowUp v-if="sortKey === 'order_number' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'order_number' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </div>
            </th>
            <th v-if="isColVisible('supplier_name')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('supplier_name')">
                <span>Supplier</span>
                <ArrowUp v-if="sortKey === 'supplier_name' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'supplier_name' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('order_date')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('order_date')">
                <span>Order Date</span>
                <ArrowUp v-if="sortKey === 'order_date' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'order_date' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('promised_delivery_date')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('promised_delivery_date')">
                <span>Promised Date</span>
                <ArrowUp v-if="sortKey === 'promised_delivery_date' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'promised_delivery_date' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('grand_total')" class="th-right">
              <button type="button" class="th-sort-btn th-sort-btn--right" @click="toggleColumnSort('grand_total')">
                <span>Total Amount</span>
                <ArrowUp v-if="sortKey === 'grand_total' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'grand_total' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('status')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('status')">
                <span>Status</span>
                <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('unit_name')">Procurement Unit</th>
            <th v-if="isColVisible('category_name')">Category</th>
            <th v-if="isColVisible('origin')">Origin</th>
            <th v-if="isColVisible('receipt_mode')">Receipt Mode</th>
            <th v-if="isColVisible('framework')">Framework</th>
            <th v-if="isColVisible('state')">State</th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedOrders.length === 0">
            <td :colspan="visibleColCount + 2" class="empty-row-cell">
              <div class="empty-state-box">
                <ShoppingCart :size="30" class="empty-state-icon" />
                <p class="empty-state-title">No purchase orders found</p>
                <p class="empty-state-sub">
                  Adjust your search or filters, or create a new purchase order.
                </p>
              </div>
            </td>
          </tr>

          <tr
            v-for="(po, _rowIdx) in paginatedOrders"
            :key="po.id"
            class="erp-row"
            :class="{ 'row-selected': selectedRowIds.includes(po.id) }"
            @click="router.push(`/procurement/orders/${po.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                  :modelValue="selectedRowIds.includes(po.id)"
                  :aria-label="`Select ${po.order_number}`"
                  @update:modelValue="toggleSelectRow(po.id)"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('order_number')" class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <div class="lead-text-stack" @click="router.push(`/procurement/orders/${po.id}`)">
                  <span class="cell-primary-title">{{ po.order_number }}</span>
                  <span class="cell-subtext">
                    Rev {{ po.revision_number }} · {{ po.purchase_method_name }}
                  </span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('supplier_name')">
              <div class="supplier-inline">
                <BaseAvatar
                  :src="getSupplierLogoUrl(po.supplier_id, po.supplier_name)"
                  :name="po.supplier_name"
                  size="xs"
                  status="company"
                  :bordered="true"
                  :placeholder="!getSupplierLogoUrl(po.supplier_id, po.supplier_name)"
                />
                <span class="cell-secondary-text cell-truncate">{{ po.supplier_name }}</span>
              </div>
            </td>
            <td v-if="isColVisible('order_date')">
              <span class="tertiary-plain-text">{{ formatDisplayDate(po.order_date) }}</span>
            </td>
            <td v-if="isColVisible('promised_delivery_date')">
              <span class="tertiary-plain-text">
                {{ formatDisplayDate(po.promised_delivery_date || po.expected_delivery_date) }}
              </span>
            </td>
            <td v-if="isColVisible('grand_total')" class="td-right">
              <span class="cell-amount-text">
                <MoneyValue :value="formatCurrency(po.grand_total, po.currency_code)" />
              </span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                :color="getPoStatusBadgeColor(po.status)"
                size="sm"
                clickable
                @click="openStatusModal({
                  preset: 'purchase_order',
                  entityType: 'Purchase Order',
                  entityName: po.order_number,
                  current: po.status,
                  currentLabel: getPoStatusLabel(po.status),
                  currentColor: getPoStatusBadgeColor(po.status),
                  onApply: (next) => { po.status = next as any; }
                })"
              >
                {{ getPoStatusLabel(po.status) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('unit_name')">
              <span class="tertiary-plain-text cell-truncate">{{ po.unit_name }}</span>
            </td>
            <td v-if="isColVisible('category_name')">
              <span class="tertiary-plain-text cell-truncate">{{ po.category_name }}</span>
            </td>
            <td v-if="isColVisible('origin')">
              <BaseBadge :color="getOriginBadgeColor(po.origin)" size="sm">
                {{ po.origin === 'foreign' ? 'Foreign' : 'Local' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('receipt_mode')">
              <span class="tertiary-plain-text">{{ getPoReceiptModeLabel(po) }}</span>
            </td>
            <td v-if="isColVisible('framework')">
              <span class="tertiary-plain-text">
                {{ po.framework_agreement_number || '—' }}
              </span>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="po.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenStateTransition(po)"
              >
                {{ po.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActionItems(po)" align="right" minWidth="204px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    title="Order Actions"
                    aria-label="Order actions"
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
      :totalCount="filteredOrders.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showDeactivate="true"
      :showDelete="true"
      @selectAll="selectAllFiltered"
      @deactivate="handleBulkDeactivate"
      @delete="handleBulkDelete"
      @clear="selectedRowIds = []"
    />
  </div>
</template>

<style scoped>
.orders-page {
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
  gap: 12px;
}

.filter-panel-footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table thead th {
  height: 36px;
  padding: 8px 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  text-align: left;
  white-space: nowrap;
}

.erp-table thead th.th-lead {
  padding-left: 20px;
  min-width: 185px;
}

.erp-table thead th.th-right {
  text-align: left;
}

.erp-table thead th.th-actions {
  text-align: center;
  padding-right: 16px;
  width: 64px;
}

.th-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

.th-sort-btn--right {
  justify-content: flex-end;
}

.th-sort-icon {
  color: var(--alias-color-icon-secondary, #404040);
  flex-shrink: 0;
}

.erp-row {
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
  padding: 12px;
  vertical-align: middle;
}

.erp-table tbody td.td-lead {
  padding-left: 20px;
}

.erp-table tbody td.td-right {
  text-align: left;
}

.erp-table tbody td.td-actions {
  text-align: center;
  padding-right: 16px;
}

.lead-cell-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lead-text-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  cursor: pointer;
}

.cell-primary-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
}

.cell-secondary-text {
  display: block;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.cell-truncate {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cell-amount-text {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.tertiary-plain-text {
  display: block;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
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
  color: var(--alias-color-icon-tertiary, #737373);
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
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metrics-grid,
  .filter-panel-grid {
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
