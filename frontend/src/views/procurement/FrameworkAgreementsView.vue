<script setup lang="ts">
import FormToggle from '../../components/common/forms/FormToggle.vue';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  MoreVertical,
  Pencil,
  Plus,
  ShoppingCart,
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
  agreementStatusOptions,
  agreementTypeOptions,
  computeAgreementUtilization,
  formatCurrency,
  formatNumber,
  frameworkAgreementsStore,
  getAgreementStatusBadgeColor,
  getAgreementStatusLabel,
  getAgreementTypeBadgeColor,
  getAgreementTypeLabel,
  procurementUnitOptions,
  purchaseOrdersStore,
  supplierOptions,
  type FrameworkAgreementRecord
} from './purchaseOrderData';

const router = useRouter();
const { toast } = useToast();
const { openStateModal, openStatusModal } = useStatusTransitionModal();
const { confirmDelete, confirmDeactivate, confirmActivate, confirmAction } = useConfirmDelete();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Framework Agreements' }];

// ─── Search, Filter, Sort & Pagination ────────────────────────────────────────
const searchQuery = ref('');
const filterType = ref('');
const filterSupplier = ref('');
const filterUnit = ref('');
const filterStatus = ref('');
const filterState = ref('');

const sortKey = ref('valid_to');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

// 7 high-signal default visible columns; `State` hidden by default because explicit `Status` exists
const columns = ref<ColumnDef[]>([
  { key: 'agreement', label: 'Agreement', visible: true, hideable: false },
  { key: 'supplier_name', label: 'Supplier', visible: true },
  { key: 'agreement_type', label: 'Type', visible: true },
  { key: 'valid_to', label: 'Effective To', visible: true },
  { key: 'ceiling_amount', label: 'Ceiling Cap', visible: true },
  { key: 'consumed_amount', label: 'Consumed', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'state', label: 'State', visible: false },
  { key: 'valid_from', label: 'Effective From', visible: false },
  { key: 'unit_name', label: 'Procurement Unit', visible: false },
  { key: 'category_name', label: 'Category', visible: false },
  { key: 'auto_renew', label: 'Auto-Renew', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'valid_to', label: 'Effective To' },
  { key: 'valid_from', label: 'Effective From' },
  { key: 'ceiling_amount', label: 'Ceiling Cap' },
  { key: 'agreement_number', label: 'Agreement Number' },
  { key: 'supplier_name', label: 'Supplier' },
  { key: 'status', label: 'Status' }
];

const stateFilterOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

const activeFilterCount = computed(
  () =>
    [filterType.value, filterSupplier.value, filterUnit.value, filterStatus.value, filterState.value].filter(
      Boolean
    ).length
);

const resetFilters = () => {
  filterType.value = '';
  filterSupplier.value = '';
  filterUnit.value = '';
  filterStatus.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const isColVisible = (key: string) => {
  const c = columns.value.find((col) => col.key === key);
  return c ? c.visible !== false : true;
};

const handleToggleColumn = (key: string) => {
  const c = columns.value.find((col) => col.key === key);
  if (c && c.hideable !== false) {
    c.visible = c.visible === false;
  }
};

const toggleColumnSort = (key: string) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
};

// ─── Domain Helpers ───────────────────────────────────────────────────────────
const hasLinkedCallOffs = (agreementId: number): boolean =>
  purchaseOrdersStore.value.some((po) => po.framework_agreement_id === agreementId);

const canDeleteAgreement = (fa: FrameworkAgreementRecord): boolean =>
  fa.status !== 'active' && fa.status !== 'exhausted' && !hasLinkedCallOffs(fa.id);

const getUtilization = (fa: FrameworkAgreementRecord) =>
  computeAgreementUtilization(fa, purchaseOrdersStore.value);

const formatCeilingCell = (fa: FrameworkAgreementRecord): string => {
  if (fa.agreement_type === 'quantity_contract' && fa.ceiling_quantity !== null) {
    return `${formatNumber(fa.ceiling_quantity)} units`;
  }
  if (fa.ceiling_amount !== null) {
    return formatCurrency(fa.ceiling_amount, fa.currency_code);
  }
  return 'Uncapped';
};

const formatConsumedCell = (fa: FrameworkAgreementRecord): string => {
  const util = getUtilization(fa);
  if (fa.agreement_type === 'quantity_contract') {
    return `${formatNumber(util.consumedQuantity)} units`;
  }
  return formatCurrency(util.consumedAmount, fa.currency_code);
};

// ─── Filtered & Sorted List ───────────────────────────────────────────────────
const filteredAgreements = computed(() => {
  let list = [...frameworkAgreementsStore.value];

  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim();
    list = list.filter(
      (fa) =>
        fa.agreement_number.toLowerCase().includes(q) ||
        fa.title.toLowerCase().includes(q) ||
        fa.supplier_name.toLowerCase().includes(q) ||
        fa.unit_name.toLowerCase().includes(q)
    );
  }

  if (filterType.value) list = list.filter((fa) => fa.agreement_type === filterType.value);
  if (filterSupplier.value) list = list.filter((fa) => String(fa.supplier_id) === filterSupplier.value);
  if (filterUnit.value) list = list.filter((fa) => String(fa.procurement_unit_id) === filterUnit.value);
  if (filterStatus.value) list = list.filter((fa) => fa.status === filterStatus.value);
  if (filterState.value) list = list.filter((fa) => fa.state === filterState.value);

  list.sort((a, b) => {
    const dir = sortOrder.value === 'asc' ? 1 : -1;
    if (sortKey.value === 'valid_to') return a.valid_to.localeCompare(b.valid_to) * dir;
    if (sortKey.value === 'valid_from') return a.valid_from.localeCompare(b.valid_from) * dir;
    if (sortKey.value === 'ceiling_amount') return ((a.ceiling_amount ?? 0) - (b.ceiling_amount ?? 0)) * dir;
    if (sortKey.value === 'agreement_number') return a.agreement_number.localeCompare(b.agreement_number) * dir;
    if (sortKey.value === 'supplier_name') return a.supplier_name.localeCompare(b.supplier_name) * dir;
    if (sortKey.value === 'status') return a.status.localeCompare(b.status) * dir;
    return 0;
  });

  return list;
});

const paginatedAgreements = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredAgreements.value.slice(start, start + perPage.value);
});

const visibleColumnCount = computed(
  () => columns.value.filter((c) => c.visible !== false).length + 1
);

// ─── Selection ────────────────────────────────────────────────────────────────
const isAllSelected = computed(
  () =>
    paginatedAgreements.value.length > 0 &&
    paginatedAgreements.value.every((fa) => selectedRowIds.value.includes(fa.id))
);

const isSomeSelected = computed(
  () =>
    paginatedAgreements.value.some((fa) => selectedRowIds.value.includes(fa.id)) &&
    !isAllSelected.value
);

const handleSelectAll = (checked: boolean) => {
  const pageIds = new Set(paginatedAgreements.value.map((fa) => fa.id));
  if (checked) {
    selectedRowIds.value = [...new Set([...selectedRowIds.value, ...pageIds])];
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((id) => !pageIds.has(id));
  }
};

const handleSelectAllFiltered = () => {
  selectedRowIds.value = filteredAgreements.value.map((fa) => fa.id);
};

const handleSelectRow = (id: number, checked: boolean) => {
  if (checked) {
    if (!selectedRowIds.value.includes(id)) selectedRowIds.value.push(id);
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((i) => i !== id);
  }
};

const formatCompactCurrency = (amount: number, currency = 'ETB'): string => {
  if (amount >= 1_000_000) return `${currency} ${(amount / 1_000_000).toFixed(2)}M`;
  if (amount >= 1_000) return `${currency} ${(amount / 1_000).toFixed(1)}K`;
  return formatCurrency(amount, currency);
};

// ─── 4 Operational KPIs (Bare on #FAFAFA Canvas per Above-the-Metrics Rule) ────
const activeAgreementsCount = computed(
  () =>
    frameworkAgreementsStore.value.filter((fa) => fa.status === 'active' || fa.status === 'approved')
      .length
);

const rateContractsCount = computed(
  () => frameworkAgreementsStore.value.filter((fa) => fa.agreement_type === 'rate_contract').length
);

const totalCeilingEtb = computed(() =>
  frameworkAgreementsStore.value.reduce((acc, fa) => acc + (fa.ceiling_amount ?? 0), 0)
);

const totalConsumedEtb = computed(() =>
  frameworkAgreementsStore.value.reduce((acc, fa) => acc + getUtilization(fa).consumedAmount, 0)
);

const consumptionPct = computed(() =>
  totalCeilingEtb.value > 0
    ? Math.min(100, Math.round((totalConsumedEtb.value / totalCeilingEtb.value) * 100))
    : 0
);

const renewalOrCapAttentionCount = computed(
  () =>
    frameworkAgreementsStore.value.filter((fa) => fa.auto_renew || fa.status === 'exhausted').length
);

// ─── Confirmations & Row Actions ──────────────────────────────────────────────
const handleToggleState = async (fa: FrameworkAgreementRecord) => {
  if (fa.state === 'active') {
    const ok = await confirmDeactivate({
      entityType: 'Framework Agreement',
      entityName: `${fa.agreement_number} — ${fa.title}`
    });
    if (!ok) return;
    fa.state = 'inactive';
    toast.success(`${fa.agreement_number} marked Inactive.`);
  } else {
    const ok = await confirmActivate({
      entityType: 'Framework Agreement',
      entityName: `${fa.agreement_number} — ${fa.title}`
    });
    if (!ok) return;
    fa.state = 'active';
    toast.success(`${fa.agreement_number} restored to Active.`);
  }
};

const handleBatchDeactivate = async () => {
  const targets = frameworkAgreementsStore.value.filter((a) => selectedRowIds.value.includes(a.id));
  if (targets.length === 0) return;
  const ok = await confirmDeactivate({
    entityType: targets.length === 1 ? 'Framework Agreement' : 'Framework Agreements',
    entityName:
      targets.length === 1 ? targets[0].agreement_number : `${targets.length} selected agreements`,
    count: targets.length
  });
  if (!ok) return;
  const set = new Set(targets.map((t) => t.id));
  frameworkAgreementsStore.value.forEach((a) => {
    if (set.has(a.id)) a.state = 'inactive';
  });
  selectedRowIds.value = [];
  toast.success(`Deactivated ${targets.length} framework agreement(s).`);
};

const handleDeleteRow = async (fa: FrameworkAgreementRecord) => {
  if (!canDeleteAgreement(fa)) {
    toast.error('Active, exhausted, or call-off-linked agreements cannot be deleted.');
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Framework Agreement',
    entityName: `${fa.agreement_number} — ${fa.title}`
  });
  if (!ok) return;
  frameworkAgreementsStore.value = frameworkAgreementsStore.value.filter((a) => a.id !== fa.id);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== fa.id);
  toast.success(`Deleted ${fa.agreement_number}.`);
};

const handleBatchDelete = async () => {
  const targets = frameworkAgreementsStore.value.filter((a) => selectedRowIds.value.includes(a.id));
  const deletable = targets.filter(canDeleteAgreement);
  if (deletable.length === 0) {
    toast.error('Selected agreements are active, exhausted, or linked to call-off orders.');
    return;
  }
  const ok = await confirmAction({
    tone: 'error',
    title: 'Delete selected agreements?',
    entityType: 'Framework Agreements',
    entityName: `${deletable.length} deletable agreement(s)`,
    message:
      deletable.length < targets.length
        ? `${targets.length - deletable.length} active or call-off-linked agreement(s) will be skipped.`
        : 'This permanently removes the selected draft or inactive agreements.',
    confirmLabel: 'Delete'
  });
  if (!ok) return;
  const deletableIds = new Set(deletable.map((a) => a.id));
  frameworkAgreementsStore.value = frameworkAgreementsStore.value.filter((a) => !deletableIds.has(a.id));
  selectedRowIds.value = selectedRowIds.value.filter((id) => !deletableIds.has(id));
  toast.success(`Deleted ${deletable.length} framework agreement(s).`);
};

const getRowActionItems = (fa: FrameworkAgreementRecord): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/procurement/agreements/${fa.id}`)
    }
  ];

  if (fa.status === 'draft') {
    items.push({
      key: 'edit',
      label: 'Edit',
      icon: Pencil,
      onClick: () => router.push(`/procurement/agreements/${fa.id}/edit`)
    });
  }

  if (fa.status === 'active' && fa.state === 'active') {
    items.push({
      key: 'call-off',
      label: 'Create Call-Off',
      icon: ShoppingCart,
      onClick: () =>
        router.push({ path: '/procurement/orders/create', query: { agreementId: String(fa.id) } })
    });
  }

  items.push({
    key: 'toggle-state',
    label: fa.state === 'active' ? 'Deactivate' : 'Activate',
    icon: fa.state === 'active' ? X : Check,
    onClick: () => handleToggleState(fa)
  });

  if (canDeleteAgreement(fa)) {
    items.push(
      { key: 'div-del', divider: true },
      {
        key: 'delete',
        label: 'Delete',
        icon: Trash2,
        destructive: true,
        onClick: () => handleDeleteRow(fa)
      }
    );
  }

  return items;
};
</script>

<template>
  <div class="directory-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- 4 Operational KPIs Bare on #FAFAFA Canvas -->
    <div class="metrics-grid">
      <MetricCard
        label="Active Agreements"
        :value="activeAgreementsCount"
        :subtext="`${frameworkAgreementsStore.length} total · ${rateContractsCount} rate contracts`"
        :icon="CheckCircle2"
        :show-menu="false"
      />
      <MetricCard
        label="Total Ceiling"
        :value="formatCompactCurrency(totalCeilingEtb, 'ETB')"
        subtext="Across capped value & call-off contracts"
        :icon="FileText"
        :show-menu="false"
      />
      <MetricCard
        label="Consumed Spend"
        :value="formatCompactCurrency(totalConsumedEtb, 'ETB')"
        :show-change="true"
        :change="`${consumptionPct}%`"
        :direction="consumptionPct >= 100 ? 'Down' : 'Up'"
        :sentiment="consumptionPct >= 100 ? 'Negative' : consumptionPct >= 80 ? 'Warning' : 'Positive'"
        change-style="Text"
        comparison="of capped ceiling"
        :icon="BarChart3"
        :show-menu="false"
      />
      <MetricCard
        label="Renewal & Cap Watch"
        :value="renewalOrCapAttentionCount"
        :show-change="true"
        :change="`${frameworkAgreementsStore.length ? Math.round((renewalOrCapAttentionCount / frameworkAgreementsStore.length) * 100) : 0}%`"
        direction="None"
        :sentiment="renewalOrCapAttentionCount > 0 ? 'Warning' : 'Positive'"
        change-style="Text"
        comparison="auto-renew or capped"
        :icon="Clock"
        :show-menu="false"
      />
    </div>

    <!-- Main Directory Table -->
    <AppDataTable
      title="Framework Agreements"
      subtitle="Manage long-term supplier price books, spend ceilings, and call-off utilization."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search agreement..."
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
      :totalEntries="filteredAgreements.length"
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
          @click="router.push('/procurement/agreements/create')"
        >
          <template #icon-left><Plus :size="15" /></template>
          Create Agreement
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterType"
            label="Agreement Type"
            placeholder="All Types"
            :options="[{ value: '', label: 'All Types' }, ...agreementTypeOptions]"
            :teleport="true"
            @update:model-value="currentPage = 1"
            clearable
          />
          <FormSelect
            v-model="filterSupplier"
            label="Supplier"
            placeholder="All Suppliers"
            :options="[{ value: '', label: 'All Suppliers' }, ...supplierOptions]"
            searchable
            :teleport="true"
            @update:model-value="currentPage = 1"
            clearable
          />
          <FormSelect
            v-model="filterUnit"
            label="Procurement Unit"
            placeholder="All Units"
            :options="[{ value: '', label: 'All Units' }, ...procurementUnitOptions]"
            :teleport="true"
            @update:model-value="currentPage = 1"
            clearable
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="All Statuses"
            :options="[{ value: '', label: 'All Statuses' }, ...agreementStatusOptions]"
            :teleport="true"
            @update:model-value="currentPage = 1"
            clearable
          />
          <FormSelect
            v-model="filterState"
            label="Record State"
            placeholder="All States"
            :options="[{ value: '', label: 'All States' }, ...stateFilterOptions]"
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
                  aria-label="Select all agreements on page"
                  @update:model-value="(val) => handleSelectAll(Boolean(val))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th class="th-lead">
              <div class="lead-cell-wrap">

                <button
                  type="button"
                  class="th-sort-btn"
                  @click="toggleColumnSort('agreement_number')"
                >
                  <span>Agreement</span>
                  <ArrowUp v-if="sortKey === 'agreement_number' && sortOrder === 'asc'" :size="13" class="sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'agreement_number' && sortOrder === 'desc'" :size="13" class="sort-icon" />
                </button>
              </div>
            </th>
            <th v-if="isColVisible('supplier_name')" class="th-sortable" @click="toggleColumnSort('supplier_name')">
              <span class="th-sort-wrap">
                Supplier
                <ArrowUp v-if="sortKey === 'supplier_name' && sortOrder === 'asc'" :size="13" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'supplier_name' && sortOrder === 'desc'" :size="13" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('agreement_type')">Type</th>
            <th v-if="isColVisible('valid_from')" class="th-sortable" @click="toggleColumnSort('valid_from')">
              <span class="th-sort-wrap">
                Effective From
                <ArrowUp v-if="sortKey === 'valid_from' && sortOrder === 'asc'" :size="13" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'valid_from' && sortOrder === 'desc'" :size="13" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('valid_to')" class="th-sortable" @click="toggleColumnSort('valid_to')">
              <span class="th-sort-wrap">
                Effective To
                <ArrowUp v-if="sortKey === 'valid_to' && sortOrder === 'asc'" :size="13" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'valid_to' && sortOrder === 'desc'" :size="13" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('ceiling_amount')" class="th-num th-sortable" @click="toggleColumnSort('ceiling_amount')">
              <span class="th-sort-wrap th-sort-wrap--right">
                Ceiling Cap
                <ArrowUp v-if="sortKey === 'ceiling_amount' && sortOrder === 'asc'" :size="13" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'ceiling_amount' && sortOrder === 'desc'" :size="13" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('consumed_amount')" class="th-num">Consumed</th>
            <th v-if="isColVisible('unit_name')">Procurement Unit</th>
            <th v-if="isColVisible('category_name')">Category</th>
            <th v-if="isColVisible('auto_renew')">Auto-Renew</th>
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
          <tr v-if="paginatedAgreements.length === 0">
            <td :colspan="visibleColumnCount + 2" class="empty-table-cell">
              No framework agreements match your current search or filters.
            </td>
          </tr>
          <tr
            v-for="(fa, _rowIdx) in paginatedAgreements"
            :key="fa.id"
            class="clickable-row"
            :class="{ 'row-selected': selectedRowIds.includes(fa.id) }"
            @click="router.push(`/procurement/agreements/${fa.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                    :model-value="selectedRowIds.includes(fa.id)"
                    :aria-label="`Select ${fa.agreement_number}`"
                    @update:model-value="(val) => handleSelectRow(fa.id, Boolean(val))"
                  />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td class="td-lead">
              <div class="lead-cell-wrap">
                
                <div class="cell-stack">
                  <span class="cell-primary">{{ fa.title }}</span>
                  <span class="cell-sub tabular-nums">{{ fa.agreement_number }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('supplier_name')" class="cell-nowrap">
              <div class="supplier-inline">
                <BaseAvatar
                  :src="getSupplierLogoUrl(fa.supplier_id, fa.supplier_name)"
                  :name="fa.supplier_name"
                  size="xs"
                  status="company"
                  :bordered="true"
                  :placeholder="!getSupplierLogoUrl(fa.supplier_id, fa.supplier_name)"
                />
                <span class="cell-primary">{{ fa.supplier_name }}</span>
              </div>
            </td>
            <td v-if="isColVisible('agreement_type')" class="cell-nowrap">
              <BaseBadge :color="getAgreementTypeBadgeColor(fa.agreement_type)" size="sm">
                {{ getAgreementTypeLabel(fa.agreement_type) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('valid_from')" class="cell-nowrap">
              <span class="cell-muted">{{ formatDisplayDate(fa.valid_from) }}</span>
            </td>
            <td v-if="isColVisible('valid_to')" class="cell-nowrap">
              <span class="cell-primary">{{ formatDisplayDate(fa.valid_to) }}</span>
            </td>
            <td v-if="isColVisible('ceiling_amount')" class="td-num cell-nowrap tabular-nums">
              {{ formatCeilingCell(fa) }}
            </td>
            <td v-if="isColVisible('consumed_amount')" class="td-num cell-nowrap tabular-nums">
              {{ formatConsumedCell(fa) }}
            </td>
            <td v-if="isColVisible('unit_name')" class="cell-nowrap">
              <span class="cell-muted">{{ fa.unit_name }}</span>
            </td>
            <td v-if="isColVisible('category_name')" class="cell-nowrap">
              <span class="cell-muted">{{ fa.category_name }}</span>
            </td>
            <td v-if="isColVisible('auto_renew')" class="cell-nowrap">
              <FormToggle :model-value="Boolean(fa.auto_renew)" size="sm" disabled :label="fa.auto_renew ? 'Yes' : 'No'" />
            </td>
            <td v-if="isColVisible('status')" class="cell-nowrap">
              <BaseBadge
                :color="getAgreementStatusBadgeColor(fa.status)"
                size="sm"
                clickable
                @click="openStatusModal({
                  entityType: 'Framework Agreement',
                  entityName: fa.agreement_number,
                  current: fa.status,
                  currentLabel: getAgreementStatusLabel(fa.status),
                  currentColor: getAgreementStatusBadgeColor(fa.status),
                  options: [
                    { value: 'draft', label: 'Draft', color: 'gray', description: 'Agreement setup' },
                    { value: 'active', label: 'Active', color: 'success', description: 'Open for call-off orders' },
                    { value: 'suspended', label: 'Suspended', color: 'warning', description: 'Pause call-offs temporarily', requiresReason: true, reasonLabel: 'Suspension Reason' },
                    { value: 'expired', label: 'Expired', color: 'warning', description: 'Contract term ended' },
                    { value: 'closed', label: 'Closed', color: 'gray', description: 'Close & settle contract', requiresReason: true, reasonLabel: 'Closing Note' }
                  ],
                  onApply: (next) => { fa.status = next as any; }
                })"
              >
                {{ getAgreementStatusLabel(fa.status) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('state')" class="cell-nowrap">
              <BaseBadge
                :color="fa.state === 'active' ? 'success' : 'gray'"
                size="sm"
                clickable
                @click="openStateModal({
                  entityType: 'Framework Agreement',
                  entityName: fa.agreement_number,
                  current: fa.state,
                  onApply: (next) => { fa.state = next; }
                })"
              >
                {{ fa.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActionItems(fa)" align="right" minWidth="190px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    aria-label="Agreement actions"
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
      :totalCount="filteredAgreements.length"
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

.th-num,
.td-num {
  text-align: left;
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

.th-sort-wrap--right {
  justify-content: flex-end;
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
