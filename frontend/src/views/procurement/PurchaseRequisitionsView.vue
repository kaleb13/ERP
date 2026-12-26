<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  FileText, Clock, CheckCircle2,
  AlertTriangle, Plus, MoreVertical, Eye, Edit2, Layers, ClipboardList, Check, X, Trash2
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
  purchaseRequisitionsStore,
  purchaseRequisitionLinesStore,
  type PurchaseRequisitionRecord,
  requisitionTypeOptions,
  requisitionStatusOptions,
  requisitionUrgencyOptions,
  departmentOptions,
  getEmployeeProfile,
  getRequisitionLines,
  getLineOpenQuantity,
  isRequisitionOverBudget,
  isRequisitionUnplanned,
  getRequisitionTypeLabel,
  getRequisitionSourceLabel,
  getUrgencyLabel,
  getUrgencyBadgeColor,
  getOriginLabel,
  getDepartmentLabel,
  getUnitLabel,
  getCategoryLabel,
  getMethodLabel,
  getBuyerLabel,
  getLocationLabel,
  getRequisitionStatusLabel,
  getRequisitionStatusColor,
  formatMoney
} from './purchaseRequisitionData';

import { getOpenPlanningNeedLineCountForPr } from './planningNeedBridge';

const router = useRouter();
const { toast } = useToast();
const { openStateModal, openStatusModal } = useStatusTransitionModal();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Purchase Requisitions' }];

// ─── Table State ─────────────────────────────────────────────────────────────
const searchQuery = ref('');
const currentPage = ref(1);
const perPage = ref(10);
const currentSort = ref('required_date');
const sortOrder = ref<'asc' | 'desc'>('desc');

const filterType = ref('');
const filterStatus = ref('');
const filterUrgency = ref('');
const filterDepartment = ref('');
const filterState = ref('');

const selectedIds = ref<number[]>([]);

const sortOptions: SortOption[] = [
  { key: 'required_date', label: 'Required Date' },
  { key: 'requisition_number', label: 'Requisition Number' },
  { key: 'title', label: 'Name' },
  { key: 'estimated_total', label: 'Estimated Total' }
];

const tableColumns = ref<ColumnDef[]>([
  { key: 'title', label: 'Requisition Name', visible: true, sortable: true, hideable: false },
  { key: 'type', label: 'Type', visible: true, sortable: false },
  { key: 'urgency', label: 'Urgency', visible: true, sortable: false },
  { key: 'department', label: 'Department', visible: true, sortable: false },
  { key: 'required_date', label: 'Required Date', visible: true, sortable: true },
  { key: 'estimated_total', label: 'Estimated Total', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: false },
  { key: 'state', label: 'State', visible: false, sortable: false },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false },
  // Secondary columns (hidden by default in Column Hider)
  { key: 'requester', label: 'Requester', visible: false, sortable: false },
  { key: 'source', label: 'Source', visible: false, sortable: false },
  { key: 'origin', label: 'Origin', visible: false, sortable: false },
  { key: 'category', label: 'Category', visible: false, sortable: false },
  { key: 'unit', label: 'Procurement Unit', visible: false, sortable: false },
  { key: 'method', label: 'Purchase Method', visible: false, sortable: false },
  { key: 'buyer', label: 'Assigned Buyer', visible: false, sortable: false },
  { key: 'location', label: 'Delivery Location', visible: false, sortable: false },
  { key: 'approved_total', label: 'Approved Total', visible: false, sortable: false }
]);

const isColVisible = (key: string) =>
  tableColumns.value.find((c) => c.key === key)?.visible !== false;

const visibleColumnCount = computed(
  () => tableColumns.value.filter((c) => c.visible !== false).length
);

const handleToggleColumn = (key: string) => {
  const col = tableColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = !col.visible;
};

// ─── KPI Metrics ─────────────────────────────────────────────────────────────
const totalCount = computed(() => purchaseRequisitionsStore.value.length);
const pendingCount = computed(
  () =>
    purchaseRequisitionsStore.value.filter((r) =>
      ['submitted', 'under_review', 'returned', 'on_hold'].includes(r.requisition_status_lookup_value_id)
    ).length
);
const readyToSourceCount = computed(
  () =>
    purchaseRequisitionsStore.value.filter(
      (r) =>
        r.type_lookup_value_id === 'purchase' &&
        ['approved', 'partially_converted'].includes(r.requisition_status_lookup_value_id)
    ).length
);
const policyAlertCount = computed(
  () =>
    purchaseRequisitionsStore.value.filter(
      (r) => isRequisitionOverBudget(r.id) || isRequisitionUnplanned(r.id)
    ).length
);
const overBudgetOnlyCount = computed(
  () => purchaseRequisitionsStore.value.filter((r) => isRequisitionOverBudget(r.id)).length
);
const activeReqCount = computed(
  () => purchaseRequisitionsStore.value.filter((r) => r.state === 'active').length
);

// ─── Filtering & Sorting ─────────────────────────────────────────────────────
const activeFilterCount = computed(() => {
  let c = 0;
  if (filterType.value) c++;
  if (filterStatus.value) c++;
  if (filterUrgency.value) c++;
  if (filterDepartment.value) c++;
  if (filterState.value) c++;
  return c;
});

const resetFilters = () => {
  filterType.value = '';
  filterStatus.value = '';
  filterUrgency.value = '';
  filterDepartment.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return purchaseRequisitionsStore.value
    .filter((r) => {
      if (filterType.value && r.type_lookup_value_id !== filterType.value) return false;
      if (filterStatus.value && r.requisition_status_lookup_value_id !== filterStatus.value) return false;
      if (filterUrgency.value && r.urgency_lookup_value_id !== filterUrgency.value) return false;
      if (filterDepartment.value && r.organization_unit_id !== filterDepartment.value) return false;
      if (filterState.value && r.state !== filterState.value) return false;
      if (q) {
        const requesterName = getEmployeeProfile(r.requester_employee_id).label;
        const hay = [
          r.requisition_number,
          r.title,
          getDepartmentLabel(r.organization_unit_id),
          getCategoryLabel(r.procurement_category_id),
          requesterName
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const dir = sortOrder.value === 'asc' ? 1 : -1;
      if (currentSort.value === 'estimated_total') return (a.estimated_total - b.estimated_total) * dir;
      if (currentSort.value === 'requisition_number')
        return a.requisition_number.localeCompare(b.requisition_number) * dir;
      if (currentSort.value === 'title') return a.title.localeCompare(b.title) * dir;
      return a.required_date.localeCompare(b.required_date) * dir;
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
    const pageIds = new Set(paginatedItems.value.map((r) => r.id));
    selectedIds.value = selectedIds.value.filter((id) => !pageIds.has(id));
  }
};

const toggleSelectRow = (id: number, checked: boolean) => {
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
const goToCreate = () => router.push('/procurement/requisitions/create');
const goToDetail = (row: PurchaseRequisitionRecord) =>
  router.push(`/procurement/requisitions/${row.id}`);
const goToEdit = (row: PurchaseRequisitionRecord) =>
  router.push(`/procurement/requisitions/${row.id}/edit`);

const isEditable = (row: PurchaseRequisitionRecord) =>
  ['draft', 'returned', 'submitted', 'under_review'].includes(row.requisition_status_lookup_value_id);

const getOpenLineIdsForRequisition = (row: PurchaseRequisitionRecord) => {
  if (
    row.type_lookup_value_id !== 'purchase' ||
    !['approved', 'partially_converted'].includes(row.requisition_status_lookup_value_id)
  ) {
    return [];
  }
  return getRequisitionLines(row.id)
    .filter((l) => getLineOpenQuantity(l) > 0)
    .map((l) => l.id);
};

const handleToggleState = async (row: PurchaseRequisitionRecord) => {
  const nextState = row.state === 'active' ? 'inactive' : 'active';
  const ok = await (nextState === 'inactive' ? confirmDeactivate : confirmActivate)({
    entityType: 'Purchase Requisition',
    entityName: row.requisition_number
  });
  if (!ok) return;
  row.state = nextState;
  toast.success(`${row.requisition_number} marked as ${row.state === 'active' ? 'Active' : 'Inactive'}.`);
};

const handleDelete = async (row: PurchaseRequisitionRecord) => {
  const ok = await confirmDelete({
    entityType: 'Purchase Requisition',
    entityName: row.requisition_number
  });
  if (!ok) return;
  purchaseRequisitionLinesStore.value = purchaseRequisitionLinesStore.value.filter(
    (l) => l.purchase_requisition_id !== row.id
  );
  purchaseRequisitionsStore.value = purchaseRequisitionsStore.value.filter((r) => r.id !== row.id);
  selectedIds.value = selectedIds.value.filter((id) => id !== row.id);
  toast.success(`${row.requisition_number} deleted.`);
};

const handleBatchDelete = async () => {
  const set = new Set(selectedIds.value);
  const count = set.size;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Purchase Requisition' : 'Purchase Requisitions',
    entityName:
      count === 1
        ? purchaseRequisitionsStore.value.find((r) => r.id === selectedIds.value[0])?.requisition_number ?? '1 selected requisition'
        : `${count} selected purchase requisitions`,
    count
  });
  if (!ok) return;
  purchaseRequisitionLinesStore.value = purchaseRequisitionLinesStore.value.filter(
    (l) => !set.has(l.purchase_requisition_id)
  );
  purchaseRequisitionsStore.value = purchaseRequisitionsStore.value.filter((r) => !set.has(r.id));
  selectedIds.value = [];
  toast.success(`${count} requisition${count === 1 ? '' : 's'} deleted.`);
};

const getRowActions = (row: PurchaseRequisitionRecord): DropdownMenuItem[] => {
  const openLineIds = getOpenLineIdsForRequisition(row);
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

  if (openLineIds.length > 0) {
    items.push({
      key: 'consolidate',
      label: 'Consolidate',
      icon: Layers,
      onClick: () =>
        router.push({
          path: '/procurement/demand-consolidation/create',
          query: { lines: openLineIds.join(',') }
        })
    });
  }

  if (getOpenPlanningNeedLineCountForPr(row.id) > 0) {
    items.push({
      key: 'add-to-plan',
      label: 'Add to Plan',
      icon: ClipboardList,
      onClick: () =>
        router.push({
          path: '/procurement/plans/create',
          query: { fromPlanningNeedId: String(row.id) }
        })
    });
  }

  items.push(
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
  );

  return items;
};
</script>

<template>
  <div class="pr-directory-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <div class="metrics-grid">
      <MetricCard
        label="Total Requisitions"
        :value="totalCount"
        :show-change="true"
        :change="String(activeReqCount)"
        direction="None"
        sentiment="Positive"
        comparison="active · FY 2026/27"
        :icon="FileText"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Pending Review"
        :value="pendingCount"
        :show-change="true"
        :change="`${Math.round((pendingCount / Math.max(1, totalCount)) * 100)}%`"
        direction="None"
        sentiment="Warning"
        change-style="Text"
        comparison="awaiting decision"
        :icon="Clock"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Ready for Sourcing"
        :value="readyToSourceCount"
        :show-change="true"
        :change="`${Math.round((readyToSourceCount / Math.max(1, totalCount)) * 100)}%`"
        direction="Up"
        sentiment="Positive"
        change-style="Text"
        comparison="cleared for RFQ"
        :icon="CheckCircle2"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Policy Exceptions Flagged"
        :value="policyAlertCount"
        :show-change="true"
        :change="String(overBudgetOnlyCount)"
        direction="None"
        sentiment="Negative"
        change-style="Text"
        :comparison="`over-budget · ${policyAlertCount - overBudgetOnlyCount} unplanned`"
        :icon="AlertTriangle"
        :trailing-icon="true"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Purchase Requisitions"
      subtitle="Department purchase requests and annual planning needs feeding demand consolidation, RFQs, and direct purchase orders."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search requisition..."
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
        <AppButton variant="primary" size="md" @click="goToCreate">
          <template #icon-left><Plus :size="15" /></template>
          Create Requisition
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterType"
            label="Requisition Type"
            placeholder="All Types"
            :options="[{ value: '', label: 'All Types' }, ...requisitionTypeOptions]"
            clearable
          />
          <FormSelect
            v-model="filterStatus"
            label="Requisition Status"
            placeholder="All Statuses"
            :options="[{ value: '', label: 'All Statuses' }, ...requisitionStatusOptions]"
            clearable
          />
          <FormSelect
            v-model="filterUrgency"
            label="Urgency"
            placeholder="All Urgencies"
            :options="[{ value: '', label: 'All Urgencies' }, ...requisitionUrgencyOptions]"
            clearable
          />
          <FormSelect
            v-model="filterDepartment"
            label="Department"
            placeholder="All Departments"
            :options="[{ value: '', label: 'All Departments' }, ...departmentOptions]"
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
            <th v-if="isColVisible('title')" class="th-lead">
              <div class="lead-cell-wrap">

                <span>Requisition Name</span>
              </div>
            </th>
            <th v-if="isColVisible('type')">Type</th>
            <th v-if="isColVisible('urgency')">Urgency</th>
            <th v-if="isColVisible('requester')">Requester</th>
            <th v-if="isColVisible('source')">Source</th>
            <th v-if="isColVisible('origin')">Origin</th>
            <th v-if="isColVisible('department')">Department</th>
            <th v-if="isColVisible('category')">Category</th>
            <th v-if="isColVisible('unit')">Procurement Unit</th>
            <th v-if="isColVisible('method')">Purchase Method</th>
            <th v-if="isColVisible('buyer')">Assigned Buyer</th>
            <th v-if="isColVisible('location')">Delivery Location</th>
            <th v-if="isColVisible('required_date')">Required Date</th>
            <th v-if="isColVisible('estimated_total')" class="th-right">Estimated Total</th>
            <th v-if="isColVisible('approved_total')" class="th-right">Approved Total</th>
            <th v-if="isColVisible('status')">Status</th>
            <th v-if="isColVisible('state')">State</th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedItems.length === 0">
            <td :colspan="visibleColumnCount + 2" class="empty-row-cell">
              <div class="empty-state-box">
                <FileText :size="32" class="empty-state-icon" />
                <p class="empty-state-title">No purchase requisitions found</p>
                <p class="empty-state-sub">
                  Adjust your search or filters, or create a new purchase requisition.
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
                  @update:modelValue="(v) => toggleSelectRow(row.id, Boolean(v))"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('title')" class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <div class="lead-text-stack" @click="goToDetail(row)">
                  <span class="cell-primary-title">{{ row.title }}</span>
                  <span class="cell-subtext">{{ row.requisition_number }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('type')">
              <span class="tertiary-plain-text">{{ getRequisitionTypeLabel(row.type_lookup_value_id) }}</span>
            </td>
            <td v-if="isColVisible('urgency')">
              <BaseBadge :color="getUrgencyBadgeColor(row.urgency_lookup_value_id)" size="sm">
                {{ getUrgencyLabel(row.urgency_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('requester')">
              <div class="person-cell">
                <BaseAvatar
                  :src="getEmployeeProfile(row.requester_employee_id).avatar"
                  :name="getEmployeeProfile(row.requester_employee_id).label"
                  :placeholder="!getEmployeeProfile(row.requester_employee_id).avatar"
                  size="xs"
                />
                <span class="tertiary-plain-text">{{ getEmployeeProfile(row.requester_employee_id).label }}</span>
              </div>
            </td>
            <td v-if="isColVisible('source')">
              <span class="tertiary-plain-text">{{ getRequisitionSourceLabel(row.source_lookup_value_id) }}</span>
            </td>
            <td v-if="isColVisible('origin')">
              <span class="tertiary-plain-text">{{ getOriginLabel(row.origin_lookup_value_id) }}</span>
            </td>
            <td v-if="isColVisible('department')">
              <span class="tertiary-plain-text">{{ getDepartmentLabel(row.organization_unit_id) }}</span>
            </td>
            <td v-if="isColVisible('category')">
              <span class="tertiary-plain-text">{{ getCategoryLabel(row.procurement_category_id) }}</span>
            </td>
            <td v-if="isColVisible('unit')">
              <span class="tertiary-plain-text">{{ getUnitLabel(row.procurement_unit_id) }}</span>
            </td>
            <td v-if="isColVisible('method')">
              <span class="tertiary-plain-text">{{ getMethodLabel(row.purchase_method_id) }}</span>
            </td>
            <td v-if="isColVisible('buyer')">
              <div v-if="row.assigned_buyer_employee_id" class="person-cell">
                <BaseAvatar
                  :src="getEmployeeProfile(row.assigned_buyer_employee_id).avatar"
                  :name="getBuyerLabel(row.assigned_buyer_employee_id)"
                  :placeholder="!getEmployeeProfile(row.assigned_buyer_employee_id).avatar"
                  size="xs"
                />
                <span class="tertiary-plain-text">{{ getBuyerLabel(row.assigned_buyer_employee_id) }}</span>
              </div>
              <span v-else class="tertiary-plain-text">Unassigned</span>
            </td>
            <td v-if="isColVisible('location')">
              <span class="tertiary-plain-text">{{ getLocationLabel(row.delivery_location_id) }}</span>
            </td>
            <td v-if="isColVisible('required_date')">
              <span class="tertiary-plain-text">{{ formatDisplayDate(row.required_date) }}</span>
            </td>
            <td v-if="isColVisible('estimated_total')" class="td-right">
              <span class="cell-amount-text"><MoneyValue :value="formatMoney(row.estimated_total, row.currency_id)" /></span>
            </td>
            <td v-if="isColVisible('approved_total')" class="td-right">
              <span class="tertiary-plain-text">
                <MoneyValue :value="row.approved_total > 0 ? formatMoney(row.approved_total, row.currency_id) : '—'" />
              </span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                :color="getRequisitionStatusColor(row.requisition_status_lookup_value_id)"
                size="sm"
                clickable
                @click="openStatusModal({
                  preset: 'approval',
                  entityType: 'Purchase Requisition',
                  entityName: row.requisition_number,
                  current: row.requisition_status_lookup_value_id,
                  currentLabel: getRequisitionStatusLabel(row.requisition_status_lookup_value_id),
                  currentColor: getRequisitionStatusColor(row.requisition_status_lookup_value_id),
                  onApply: (next, reason) => {
                    row.requisition_status_lookup_value_id = next as any;
                    if (reason) row.notes = reason;
                  }
                })"
              >
                {{ getRequisitionStatusLabel(row.requisition_status_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                size="sm"
                :color="row.state === 'active' ? 'success' : 'gray'"
                clickable
                @click="openStateModal({
                  entityType: 'Purchase Requisition',
                  entityName: row.requisition_number,
                  current: row.state,
                  onApply: (next) => { row.state = next; }
                })"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActions(row)" minWidth="204px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    title="Requisition Actions"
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
.pr-directory-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.tabs-bar-wrap {
  display: flex;
  align-items: center;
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
