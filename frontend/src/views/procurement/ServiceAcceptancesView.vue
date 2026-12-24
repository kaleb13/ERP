<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  Plus,
  Eye,
  Edit2,
  Trash2,
  MoreVertical,
  Check,
  X,
  ArrowUp,
  ArrowDown,
  FileCheck,
  CheckCircle2,
  Clock,
  Banknote,
  FileCheck2
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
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
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import { formatCompactCurrency } from './purchaseOrderData';
import { getSupplierLogoUrl } from './supplierData';
import {
  serviceAcceptancesStore,
  type ServiceAcceptanceRecord,
  type ServiceAcceptanceType,
  type ServiceAcceptanceStatus,
  serviceAcceptanceTypeOptions,
  validateServiceAcceptanceForSubmission,
  formatCurrency,
  getServiceAcceptanceBadgeColor
} from './goodsReceiptData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const serviceAcceptanceStatusList: ServiceAcceptanceStatus[] = ['draft', 'submitted', 'approved', 'returned', 'rejected', 'cancelled'];
const handleOpenAcceptanceStatusTransition = (acc: ServiceAcceptanceRecord) => {
  const reasonRequired = new Set(['returned', 'rejected', 'cancelled']);
  openStatusModal({
    entityType: 'Service Acceptance',
    entityName: acc.acceptance_number,
    current: acc.status,
    currentLabel: formatStatusLabel(acc.status),
    currentColor: getServiceAcceptanceBadgeColor(acc.status),
    options: serviceAcceptanceStatusList.map((st) => ({
      value: st,
      label: formatStatusLabel(st),
      color: getServiceAcceptanceBadgeColor(st),
      requiresReason: reasonRequired.has(st),
      reasonLabel: `${formatStatusLabel(st)} Reason`,
      reasonPlaceholder: `Explain why acceptance ${acc.acceptance_number} is ${formatStatusLabel(st).toLowerCase()}...`
    })),
    onApply: (nextStatus, reason) => {
      acc.status = nextStatus as ServiceAcceptanceStatus;
      toast.success(
        `${acc.acceptance_number} updated to ${formatStatusLabel(acc.status)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenAcceptanceStateTransition = (acc: ServiceAcceptanceRecord) => {
  openStateModal({
    entityType: 'Service Acceptance',
    entityName: acc.acceptance_number,
    current: acc.state,
    onApply: (nextState, reason) => {
      acc.state = nextState;
      toast.success(
        `${acc.acceptance_number} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

if (route.query.view) {
  router.replace(`/procurement/service-acceptances/${route.query.view}`);
}

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Service Acceptances' }];

// ─── 4 Operational KPI Cards (Bare on #FAFAFA Canvas directly under Breadcrumb) ───
const totalAcceptancesCount = computed(() => serviceAcceptancesStore.value.length);
const approvedAcceptancesCount = computed(
  () => serviceAcceptancesStore.value.filter((a) => a.status === 'approved').length
);
const pendingReviewCount = computed(
  () =>
    serviceAcceptancesStore.value.filter((a) =>
      ['draft', 'submitted', 'returned'].includes(a.status)
    ).length
);
const totalNetCertifiedValue = computed(() =>
  serviceAcceptancesStore.value
    .filter((a) => a.status === 'approved' && a.state === 'active')
    .reduce((sum, a) => sum + Number(a.net_amount || 0), 0)
);

// ─── Formatters ───────────────────────────────────────────────────────────────
const formatTypeShortLabel = (t: ServiceAcceptanceType): string => {
  const map: Record<ServiceAcceptanceType, string> = {
    periodic: 'Periodic',
    milestone: 'Milestone',
    full: 'Full',
    partial: 'Partial',
    final: 'Final'
  };
  return map[t] || t;
};

const formatStatusLabel = (s: string): string =>
  s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const isMutableStatus = (status: ServiceAcceptanceStatus): boolean =>
  status === 'draft' || status === 'returned';

// ─── Filters, Search, Sort & Selection ────────────────────────────────────────
const searchQuery = ref('');
const filterType = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('service_period_from');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

watch([searchQuery, filterType, filterStatus, filterState], () => {
  currentPage.value = 1;
});

// 7 crisp default columns; secondary metadata & State hidden by default in Column Hider
const columns = ref<ColumnDef[]>([
  { key: 'acceptance_number', label: 'Acceptance', visible: true, hideable: false },
  { key: 'supplier_name', label: 'Supplier', visible: true },
  { key: 'service_period', label: 'Service Period', visible: true },
  { key: 'acceptance_type', label: 'Type', visible: true },
  { key: 'net_amount', label: 'Net Payable', visible: true },
  { key: 'status', label: 'Status', visible: true },
  // Secondary columns (discoverable via Column Hider)
  { key: 'purchase_order_number', label: 'Purchase Order', visible: false },
  { key: 'procurement_contract_number', label: 'Contract', visible: false },
  { key: 'service_owner_name', label: 'Service Owner', visible: false },
  { key: 'total_accepted_amount', label: 'Gross Amount', visible: false },
  { key: 'total_deduction_amount', label: 'SLA Deductions', visible: false },
  { key: 'is_final_acceptance', label: 'Final / Warranty', visible: false },
  { key: 'accepted_at', label: 'Signed Date', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'service_period_from', label: 'Service Period' },
  { key: 'acceptance_number', label: 'Acceptance Number' },
  { key: 'supplier_name', label: 'Supplier' },
  { key: 'net_amount', label: 'Net Payable' },
  { key: 'status', label: 'Status' }
];

const statusFilterOptions = [
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'approved', label: 'Approved' },
  { value: 'returned', label: 'Returned' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' }
];

const stateFilterOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

const activeFilterCount = computed(
  () => [filterType.value, filterStatus.value, filterState.value].filter(Boolean).length
);

const resetFilters = () => {
  filterType.value = '';
  filterStatus.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const isColVisible = (key: string) => {
  const c = columns.value.find((col) => col.key === key);
  return c ? c.visible !== false : true;
};

const visibleColCount = computed(() => columns.value.filter((c) => c.visible !== false).length);

const handleToggleColumn = (key: string) => {
  const c = columns.value.find((col) => col.key === key);
  if (c && c.hideable !== false) c.visible = c.visible === false;
};

const toggleHeaderSort = (key: string) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
};

const filteredAcceptances = computed(() => {
  let list = [...serviceAcceptancesStore.value];
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim();
    list = list.filter(
      (a) =>
        a.acceptance_number.toLowerCase().includes(q) ||
        a.purchase_order_number.toLowerCase().includes(q) ||
        a.supplier_name.toLowerCase().includes(q) ||
        a.service_owner_name.toLowerCase().includes(q) ||
        (a.procurement_contract_number || '').toLowerCase().includes(q)
    );
  }
  if (filterType.value) list = list.filter((a) => a.acceptance_type === filterType.value);
  if (filterStatus.value) list = list.filter((a) => a.status === filterStatus.value);
  if (filterState.value) list = list.filter((a) => a.state === filterState.value);

  list.sort((a, b) => {
    const dir = sortOrder.value === 'asc' ? 1 : -1;
    if (sortKey.value === 'acceptance_number') {
      return a.acceptance_number.localeCompare(b.acceptance_number) * dir;
    }
    if (sortKey.value === 'supplier_name') {
      return a.supplier_name.localeCompare(b.supplier_name) * dir;
    }
    if (sortKey.value === 'net_amount') {
      return (Number(a.net_amount || 0) - Number(b.net_amount || 0)) * dir;
    }
    if (sortKey.value === 'status') {
      return a.status.localeCompare(b.status) * dir;
    }
    return (a.service_period_from || '').localeCompare(b.service_period_from || '') * dir;
  });
  return list;
});

const paginatedAcceptances = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredAcceptances.value.slice(start, start + perPage.value);
});

const isAllSelected = computed(
  () =>
    paginatedAcceptances.value.length > 0 &&
    paginatedAcceptances.value.every((a) => selectedRowIds.value.includes(a.id))
);
const isPartiallySelected = computed(
  () =>
    paginatedAcceptances.value.some((a) => selectedRowIds.value.includes(a.id)) &&
    !isAllSelected.value
);

const toggleSelectAll = (checked: boolean) => {
  const pageIds = paginatedAcceptances.value.map((a) => a.id);
  selectedRowIds.value = checked
    ? Array.from(new Set([...selectedRowIds.value, ...pageIds]))
    : selectedRowIds.value.filter((id) => !pageIds.includes(id));
};

const toggleSelectRow = (id: number) => {
  selectedRowIds.value = selectedRowIds.value.includes(id)
    ? selectedRowIds.value.filter((item) => item !== id)
    : [...selectedRowIds.value, id];
};

const selectAllFiltered = () => {
  selectedRowIds.value = filteredAcceptances.value.map((a) => a.id);
};

// ─── Row Lifecycle & Canonical Confirmations (useConfirmDelete) ───────────────
const submitAcceptanceForApproval = (rec: ServiceAcceptanceRecord) => {
  if (!isMutableStatus(rec.status)) return;
  const err = validateServiceAcceptanceForSubmission(rec);
  if (err) {
    toast.error(err);
    return;
  }
  const prev = rec.status;
  const nowIso = new Date().toISOString();
  rec.status = 'submitted';
  if (!rec.approvals) rec.approvals = [];
  if (rec.approvals[0]) {
    rec.approvals[0].decision = 'approved';
    rec.approvals[0].decided_at = nowIso.slice(0, 16).replace('T', ' ');
    rec.approvals[0].remark = 'Submitted for Operations Head approval.';
  }
  if (rec.approvals[1] && rec.approvals[1].decision === 'returned') {
    rec.approvals[1].decision = 'pending';
    rec.approvals[1].decided_at = null;
    rec.approvals[1].remark = null;
  }
  if (!rec.status_logs) rec.status_logs = [];
  rec.status_logs.push({
    id: Date.now(),
    from_status: prev,
    to_status: 'submitted',
    changed_at: nowIso,
    changed_by: rec.service_owner_name || 'Service Owner',
    reason: 'Submitted service acceptance certificate for approval.'
  });
  toast.success(`${rec.acceptance_number} submitted for approval.`);
};

const handleToggleState = async (rec: ServiceAcceptanceRecord) => {
  if (rec.state === 'active' && rec.status === 'approved') {
    toast.error(`Cannot deactivate ${rec.acceptance_number}; approved certificates are sealed.`);
    return;
  }
  const ok =
    rec.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Service Acceptance',
          entityName: rec.acceptance_number
        })
      : await confirmActivate({
          entityType: 'Service Acceptance',
          entityName: rec.acceptance_number
        });
  if (!ok) return;
  rec.state = rec.state === 'active' ? 'inactive' : 'active';
  toast.success(
    `${rec.acceptance_number} marked as ${rec.state === 'active' ? 'Active' : 'Inactive'}.`
  );
};

const handleDelete = async (rec: ServiceAcceptanceRecord) => {
  if (!isMutableStatus(rec.status)) {
    toast.error('Only Draft or Returned service acceptances can be deleted.');
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Service Acceptance',
    entityName: rec.acceptance_number
  });
  if (!ok) return;
  serviceAcceptancesStore.value = serviceAcceptancesStore.value.filter((a) => a.id !== rec.id);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== rec.id);
  toast.success(`Deleted ${rec.acceptance_number}.`);
};

const handleBulkDeactivate = async () => {
  const targets = serviceAcceptancesStore.value.filter((a) => selectedRowIds.value.includes(a.id));
  if (targets.length === 0) return;
  if (targets.some((a) => a.status === 'approved')) {
    toast.error('Approved service acceptance certificates cannot be deactivated.');
    return;
  }
  const ok = await confirmDeactivate({
    entityType: targets.length === 1 ? 'Service Acceptance' : 'Service Acceptances',
    entityName:
      targets.length === 1
        ? targets[0].acceptance_number
        : `${targets.length} selected service acceptances`,
    count: targets.length
  });
  if (!ok) return;
  const set = new Set(targets.map((t) => t.id));
  serviceAcceptancesStore.value.forEach((a) => {
    if (set.has(a.id)) a.state = 'inactive';
  });
  selectedRowIds.value = [];
  toast.success(`Deactivated ${targets.length} service acceptance(s).`);
};

const handleBulkDelete = async () => {
  const targets = serviceAcceptancesStore.value.filter((a) => selectedRowIds.value.includes(a.id));
  if (targets.length === 0) return;
  if (targets.some((a) => !isMutableStatus(a.status))) {
    toast.error('Only Draft or Returned service acceptances can be deleted.');
    return;
  }
  const ok = await confirmDelete({
    entityType: targets.length === 1 ? 'Service Acceptance' : 'Service Acceptances',
    entityName:
      targets.length === 1
        ? targets[0].acceptance_number
        : `${targets.length} draft service acceptances`,
    count: targets.length
  });
  if (!ok) return;
  const delSet = new Set(targets.map((t) => t.id));
  serviceAcceptancesStore.value = serviceAcceptancesStore.value.filter((a) => !delSet.has(a.id));
  selectedRowIds.value = [];
  toast.success(`Deleted ${delSet.size} service acceptance(s).`);
};

const getRowActionItems = (rec: ServiceAcceptanceRecord): DropdownMenuItem[] => {
  const mutable = isMutableStatus(rec.status);
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/procurement/service-acceptances/${rec.id}`)
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: !mutable || rec.state !== 'active',
      onClick: () => router.push(`/procurement/service-acceptances/${rec.id}/edit`)
    }
  ];

  if (mutable && rec.state === 'active') {
    items.push({
      key: 'submit',
      label: 'Submit',
      icon: FileCheck2,
      onClick: () => submitAcceptanceForApproval(rec)
    });
  }

  items.push(
    {
      key: 'toggle-state',
      label: rec.state === 'active' ? 'Deactivate' : 'Activate',
      icon: rec.state === 'active' ? X : Check,
      disabled: rec.state === 'active' && rec.status === 'approved',
      onClick: () => handleToggleState(rec)
    },
    { key: 'div-del', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: !mutable,
      onClick: () => handleDelete(rec)
    }
  );
  return items;
};
</script>

<template>
  <div class="acceptances-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- 4 Operational KPI Cards (Bare on #FAFAFA Canvas directly under Breadcrumb) -->
    <div class="metrics-grid">
      <MetricCard
        label="Total Acceptances"
        :value="totalAcceptancesCount"
        subtext="Service certificates logged"
        :icon="FileCheck"
        :show-menu="false"
      />
      <MetricCard
        label="Approved"
        :value="approvedAcceptancesCount"
        subtext="Signed & cleared for AP"
        :icon="CheckCircle2"
        :show-menu="false"
      />
      <MetricCard
        label="Pending Review"
        :value="pendingReviewCount"
        subtext="Draft, submitted & returned"
        :icon="Clock"
        :show-menu="false"
      />
      <MetricCard
        label="Net Certified"
        :value="formatCompactCurrency(totalNetCertifiedValue, 'ETB')"
        subtext="After SLA deductions & retention"
        :icon="Banknote"
        :show-menu="false"
      />
    </div>

    <!-- Service Acceptances Directory Table -->
    <AppDataTable
      title="Service Acceptances"
      subtitle="Certify completed service deliverables, apply SLA penalties, and release approved certificates for AP matching."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search acceptance..."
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
      :totalEntries="filteredAcceptances.length"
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
          @click="router.push('/procurement/service-acceptances/create')"
        >
          <template #icon-left><Plus :size="15" /></template>
          Create Acceptance
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterType"
            label="Acceptance Type"
            placeholder="All Types"
            :options="serviceAcceptanceTypeOptions"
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
                  aria-label="Select all service acceptances"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('acceptance_number')" class="th-lead">
              <div class="lead-cell-wrap">

                <button
                  type="button"
                  class="th-sort-btn"
                  @click="toggleHeaderSort('acceptance_number')"
                >
                  <span>Acceptance</span>
                  <ArrowUp
                    v-if="sortKey === 'acceptance_number' && sortOrder === 'asc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                  <ArrowDown
                    v-else-if="sortKey === 'acceptance_number' && sortOrder === 'desc'"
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
            <th v-if="isColVisible('service_period')">
              <button
                type="button"
                class="th-sort-btn"
                @click="toggleHeaderSort('service_period_from')"
              >
                <span>Service Period</span>
                <ArrowUp
                  v-if="sortKey === 'service_period_from' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'service_period_from' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('acceptance_type')">Type</th>
            <th v-if="isColVisible('net_amount')" class="th-right">
              <button
                type="button"
                class="th-sort-btn th-sort-btn--right"
                @click="toggleHeaderSort('net_amount')"
              >
                <span>Net Payable</span>
                <ArrowUp
                  v-if="sortKey === 'net_amount' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'net_amount' && sortOrder === 'desc'"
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
            <th v-if="isColVisible('procurement_contract_number')">Contract</th>
            <th v-if="isColVisible('service_owner_name')">Service Owner</th>
            <th v-if="isColVisible('total_accepted_amount')" class="th-right">Gross Amount</th>
            <th v-if="isColVisible('total_deduction_amount')" class="th-right">SLA Deductions</th>
            <th v-if="isColVisible('is_final_acceptance')">Final / Warranty</th>
            <th v-if="isColVisible('accepted_at')">Signed Date</th>
            <th v-if="isColVisible('state')">State</th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedAcceptances.length === 0">
            <td :colspan="visibleColCount + 2" class="empty-row-cell">
              <div class="empty-state-box">
                <FileCheck :size="30" class="empty-state-icon" />
                <p class="empty-state-title">No service acceptances found</p>
                <p class="empty-state-sub">
                  Adjust your search or filters, or create a new service acceptance certificate.
                </p>
              </div>
            </td>
          </tr>

          <tr
            v-for="(acc, _rowIdx) in paginatedAcceptances"
            :key="acc.id"
            class="erp-row"
            :class="{ 'row-selected': selectedRowIds.includes(acc.id) }"
            @click="router.push(`/procurement/service-acceptances/${acc.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                  :modelValue="selectedRowIds.includes(acc.id)"
                  :aria-label="`Select ${acc.acceptance_number}`"
                  @update:modelValue="toggleSelectRow(acc.id)"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('acceptance_number')" class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <div
                  class="lead-text-stack"
                  @click="router.push(`/procurement/service-acceptances/${acc.id}`)"
                >
                  <span class="cell-primary-title tabular-nums">
                    {{ acc.acceptance_number }}
                  </span>
                  <span class="cell-subtext tabular-nums">{{ acc.purchase_order_number }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('supplier_name')">
              <div class="supplier-inline">
                <BaseAvatar
                  :src="getSupplierLogoUrl(acc.supplier_id, acc.supplier_name)"
                  :name="acc.supplier_name"
                  size="xs"
                  status="company"
                  :bordered="true"
                  :placeholder="!getSupplierLogoUrl(acc.supplier_id, acc.supplier_name)"
                />
                <span class="cell-tertiary-text cell-truncate">{{ acc.supplier_name }}</span>
              </div>
            </td>
            <td v-if="isColVisible('service_period')">
              <span class="cell-tertiary-text tabular-nums">
                {{ formatDisplayDateRange(acc.service_period_from, acc.service_period_to) }}
              </span>
            </td>
            <td v-if="isColVisible('acceptance_type')">
              <span class="cell-tertiary-text">
                {{ formatTypeShortLabel(acc.acceptance_type) }}
              </span>
            </td>
            <td v-if="isColVisible('net_amount')" class="td-right">
              <span class="cell-amount-text tabular-nums">
                <MoneyValue :value="formatCurrency(acc.net_amount, 'ETB')" />
              </span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                clickable
                :color="getServiceAcceptanceBadgeColor(acc.status)"
                size="sm"
                title="Click to change acceptance status"
                @click="handleOpenAcceptanceStatusTransition(acc)"
              >
                {{ formatStatusLabel(acc.status) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('purchase_order_number')">
              <span class="cell-tertiary-text tabular-nums">{{ acc.purchase_order_number }}</span>
            </td>
            <td v-if="isColVisible('procurement_contract_number')">
              <span class="cell-tertiary-text tabular-nums">
                {{ acc.procurement_contract_number || '—' }}
              </span>
            </td>
            <td v-if="isColVisible('service_owner_name')">
              <span class="cell-tertiary-text cell-truncate">{{ acc.service_owner_name }}</span>
            </td>
            <td v-if="isColVisible('total_accepted_amount')" class="td-right">
              <span class="cell-tertiary-text tabular-nums">
                <MoneyValue :value="formatCurrency(acc.total_accepted_amount, 'ETB')" />
              </span>
            </td>
            <td v-if="isColVisible('total_deduction_amount')" class="td-right">
              <span class="cell-tertiary-text tabular-nums">
                {{
                  acc.total_deduction_amount > 0
                    ? `-${formatCurrency(acc.total_deduction_amount, 'ETB')}`
                    : '—'
                }}
              </span>
            </td>
            <td v-if="isColVisible('is_final_acceptance')">
              <BaseBadge :color="acc.is_final_acceptance ? 'indigo' : 'blue'" size="sm">
                {{ acc.is_final_acceptance ? 'Final' : 'Interim' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('accepted_at')">
              <span class="cell-tertiary-text tabular-nums">
                {{ acc.accepted_at ? formatDisplayDate(acc.accepted_at) : '—' }}
              </span>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="acc.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenAcceptanceStateTransition(acc)"
              >
                {{ acc.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActionItems(acc)" align="right" minWidth="208px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    title="Acceptance Actions"
                    aria-label="Acceptance actions"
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
      :totalCount="filteredAcceptances.length"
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
      @deactivate="handleBulkDeactivate"
      @delete="handleBulkDelete"
    />
  </div>
</template>

<style scoped>
.acceptances-page {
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
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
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
  text-align: left;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  padding: 12px 16px;
  white-space: nowrap;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-table tbody td {
  padding: 13px 16px;
  vertical-align: middle;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-sm, 13px);
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.erp-row {
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.erp-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.row-selected {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.th-lead,
.td-lead {
  padding-left: 24px !important;
}

.th-right,
.td-right {
  text-align: left !important;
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

/* Lead column = Secondary (#404040); standard columns = Tertiary (#737373); net total = Secondary */
.cell-primary-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1.35;
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.35;
}

.cell-tertiary-text {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-amount-text {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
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

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.th-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: transparent;
  border: none;
  padding: 0;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

.th-sort-btn--right {
  margin-left: auto;
}

.th-sort-icon {
  color: var(--alias-color-icon-secondary, #404040);
}

.th-actions,
.td-actions {
  width: 80px;
  text-align: center !important;
  padding-right: 24px !important;
}

.btn-action-dots {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.btn-action-dots:hover {
  background: var(--alias-color-background-tertiary, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.empty-row-cell {
  padding: 40px 24px !important;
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
