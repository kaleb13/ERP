<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  Eye,
  Edit2,
  Trash2,
  MoreVertical,
  ToggleLeft,
  ToggleRight,
  ShieldCheck,
  Clock,
  CheckCircle2,
  Banknote,
  ArrowUp,
  ArrowDown,
  CalendarPlus,
  Unlock,
  AlertTriangle
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable from '../../components/common/tables/AppDataTable.vue';
import { type ColumnDef, type SortOption } from '../../components/common/tables/BaseTable.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { getSupplierLogoUrl } from './supplierData';
import {
  supplierGuaranteesStore,
  type SupplierGuaranteeRecord,
  guaranteeTypeOptions,
  guaranteeStatusOptions,
  getGuaranteeRemainingAmount,
  extendSupplierGuarantee,
  releaseSupplierGuarantee,
  forfeitSupplierGuarantee,
  formatCurrency,
  formatDisplayDate,
  formatGuaranteeTypeLabel,
  formatGuaranteeStatusLabel,
  getGuaranteeStatusBadgeColor,
  addDaysIso
} from './contractGuaranteeClaimData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmAction } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenGuaranteeStatusTransition = (g: SupplierGuaranteeRecord) => {
  const reasonRequired = new Set(['forfeited', 'cancelled']);
  openStatusModal({
    entityType: 'Supplier Guarantee',
    entityName: g.guarantee_number,
    current: g.status,
    currentLabel: formatGuaranteeStatusLabel(g.status),
    currentColor: getGuaranteeStatusBadgeColor(g.status),
    options: guaranteeStatusOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: getGuaranteeStatusBadgeColor(opt.value),
      requiresReason: reasonRequired.has(opt.value),
      reasonLabel: `${opt.label} Reason`,
      reasonPlaceholder: `Enter justification for marking ${g.guarantee_number} as ${opt.label}...`
    })),
    onApply: (nextStatus, reason) => {
      g.status = nextStatus as SupplierGuaranteeRecord['status'];
      toast.success(
        `${g.guarantee_number} status updated to ${formatGuaranteeStatusLabel(g.status)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenGuaranteeStateTransition = (g: SupplierGuaranteeRecord) => {
  openStateModal({
    entityType: 'Supplier Guarantee',
    entityName: g.guarantee_number,
    current: g.state,
    onApply: (nextState, reason) => {
      g.state = nextState;
      toast.success(
        `${g.guarantee_number} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Supplier Guarantees' }];

// ─── 4 Bare KPI Metrics on #FAFAFA Canvas ───────────────────────────────────
const activeRecords = computed(() =>
  supplierGuaranteesStore.value.filter((g) => g.state === 'active')
);
const totalCount = computed(() => activeRecords.value.length);
const inForceCount = computed(
  () =>
    activeRecords.value.filter((g) =>
      ['active', 'extended', 'partially_released'].includes(g.status)
    ).length
);
const attentionCount = computed(
  () => activeRecords.value.filter((g) => ['pending', 'expiring'].includes(g.status)).length
);
const releasedCount = computed(
  () => activeRecords.value.filter((g) => g.status === 'released').length
);

// ─── Table State (7 Clean Default Columns; State & Secondary Hidden) ────────
const searchQuery = ref('');
const filterType = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('valid_to');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedIds = ref<number[]>([]);

const stateFilterOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

watch([searchQuery, filterType, filterStatus, filterState], () => {
  currentPage.value = 1;
});

const columns = ref<ColumnDef[]>([
  { key: 'guarantee_number', label: 'Guarantee', visible: true, hideable: false },
  { key: 'supplier_name', label: 'Supplier', visible: true },
  { key: 'guarantee_type', label: 'Type', visible: true },
  { key: 'valid_to', label: 'Valid To', visible: true },
  { key: 'remaining_amount', label: 'Remaining', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'issuer_name', label: 'Issuing Bank', visible: false },
  { key: 'guarantee_amount', label: 'Face Amount', visible: false },
  { key: 'released_amount', label: 'Released', visible: false },
  { key: 'forfeited_amount', label: 'Forfeited', visible: false },
  { key: 'linked_ref', label: 'Secured Document', visible: false },
  { key: 'claim_deadline', label: 'Claim Deadline', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'valid_to', label: 'Valid To' },
  { key: 'guarantee_number', label: 'Guarantee #' },
  { key: 'supplier_name', label: 'Supplier' },
  { key: 'guarantee_amount', label: 'Face Amount' },
  { key: 'remaining_amount', label: 'Remaining' },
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

const filteredRecords = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return supplierGuaranteesStore.value.filter((g) => {
    if (filterType.value && g.guarantee_type !== filterType.value) return false;
    if (filterStatus.value && g.status !== filterStatus.value) return false;
    if (filterState.value && g.state !== filterState.value) return false;
    if (!q) return true;
    return (
      g.guarantee_number.toLowerCase().includes(q) ||
      g.bank_reference.toLowerCase().includes(q) ||
      g.supplier_name.toLowerCase().includes(q) ||
      (g.issuer_name && g.issuer_name.toLowerCase().includes(q)) ||
      (g.procurement_contract_number && g.procurement_contract_number.toLowerCase().includes(q)) ||
      (g.purchase_order_number && g.purchase_order_number.toLowerCase().includes(q))
    );
  });
});

const sortedRecords = computed(() => {
  const arr = [...filteredRecords.value];
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  arr.sort((a, b) => {
    if (sortKey.value === 'guarantee_amount' || sortKey.value === 'remaining_amount') {
      const va = sortKey.value === 'remaining_amount' ? getGuaranteeRemainingAmount(a) : a.guarantee_amount;
      const vb = sortKey.value === 'remaining_amount' ? getGuaranteeRemainingAmount(b) : b.guarantee_amount;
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

const activeFilterCount = computed(
  () => [filterType.value, filterStatus.value, filterState.value].filter(Boolean).length
);

const resetFilters = () => {
  searchQuery.value = '';
  filterType.value = '';
  filterStatus.value = '';
  filterState.value = '';
  currentPage.value = 1;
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

const isAllSelected = computed(
  () =>
    paginatedRecords.value.length > 0 &&
    paginatedRecords.value.every((g) => selectedIds.value.includes(g.id))
);

const isPartiallySelected = computed(
  () =>
    paginatedRecords.value.some((g) => selectedIds.value.includes(g.id)) && !isAllSelected.value
);

const toggleSelectAll = (checked: boolean) => {
  const pageIds = paginatedRecords.value.map((g) => g.id);
  if (checked) {
    selectedIds.value = Array.from(new Set([...selectedIds.value, ...pageIds]));
  } else {
    selectedIds.value = selectedIds.value.filter((id) => !pageIds.includes(id));
  }
};

const selectAllFiltered = () => {
  selectedIds.value = filteredRecords.value.map((g) => g.id);
};

const toggleSelectRow = (id: number) => {
  selectedIds.value = selectedIds.value.includes(id)
    ? selectedIds.value.filter((x) => x !== id)
    : [...selectedIds.value, id];
};

const getSecuredDocumentRef = (g: SupplierGuaranteeRecord): string =>
  g.procurement_contract_number ||
  g.purchase_order_number ||
  g.framework_agreement_number ||
  g.bid_submission_number ||
  '—';

const isInForce = (g: SupplierGuaranteeRecord): boolean =>
  g.state === 'active' && ['active', 'expiring', 'extended', 'partially_released'].includes(g.status);

// ─── Quick Operational Modals (Extend, Release, Forfeit) ────────────────────
const modalTarget = ref<SupplierGuaranteeRecord | null>(null);

const showExtendModal = ref(false);
const extendForm = ref({ new_valid_to: '', new_claim_deadline: '' });

const showReleaseModal = ref(false);
const releaseForm = ref({ amount: 0, reason: '', condition_verified: true });

const showForfeitModal = ref(false);
const forfeitForm = ref({ amount: 0, reason: '' });

const openExtendModal = (g: SupplierGuaranteeRecord) => {
  modalTarget.value = g;
  const nextEnd = addDaysIso(g.valid_to, 90);
  extendForm.value = {
    new_valid_to: nextEnd,
    new_claim_deadline: g.claim_deadline ? addDaysIso(nextEnd, 15) : ''
  };
  showExtendModal.value = true;
};

const handleSaveExtend = () => {
  if (!modalTarget.value) return;
  const res = extendSupplierGuarantee(
    modalTarget.value.id,
    extendForm.value.new_valid_to,
    extendForm.value.new_claim_deadline || null
  );
  if (!res.ok) {
    toast.error(res.error || 'Could not extend guarantee.');
    return;
  }
  showExtendModal.value = false;
  toast.success(`Extended ${modalTarget.value.guarantee_number} to ${formatDisplayDate(extendForm.value.new_valid_to)}.`);
};

const openReleaseModal = (g: SupplierGuaranteeRecord) => {
  modalTarget.value = g;
  releaseForm.value = {
    amount: getGuaranteeRemainingAmount(g),
    reason: '',
    condition_verified: false
  };
  showReleaseModal.value = true;
};

const handleSaveRelease = () => {
  if (!modalTarget.value) return;
  const res = releaseSupplierGuarantee({
    guaranteeId: modalTarget.value.id,
    releaseAmount: Number(releaseForm.value.amount),
    releaseReason: releaseForm.value.reason,
    releaseConditionVerified: releaseForm.value.condition_verified
  });
  if (!res.ok) {
    toast.error(res.error || 'Could not release guarantee.');
    return;
  }
  showReleaseModal.value = false;
  toast.success(`Released ${modalTarget.value.guarantee_number}.`);
};

const openForfeitModal = (g: SupplierGuaranteeRecord) => {
  modalTarget.value = g;
  forfeitForm.value = {
    amount: getGuaranteeRemainingAmount(g),
    reason: ''
  };
  showForfeitModal.value = true;
};

const handleSaveForfeit = () => {
  if (!modalTarget.value) return;
  const res = forfeitSupplierGuarantee({
    guaranteeId: modalTarget.value.id,
    forfeitAmount: Number(forfeitForm.value.amount),
    forfeitureReason: forfeitForm.value.reason
  });
  if (!res.ok) {
    toast.error(res.error || 'Could not forfeit guarantee.');
    return;
  }
  showForfeitModal.value = false;
  toast.warning(`Called & forfeited ${modalTarget.value.guarantee_number}.`);
};

// ─── Row CRUD & Batch Actions ───────────────────────────────────────────────
const handleToggleState = async (g: SupplierGuaranteeRecord) => {
  const deactivating = g.state === 'active';
  const confirmed = await confirmAction({
    tone: deactivating ? 'warning' : 'success',
    title: deactivating ? 'Deactivate guarantee?' : 'Activate guarantee?',
    entityType: 'Supplier Guarantee',
    entityName: `${g.guarantee_number} (${g.bank_reference})`,
    message: deactivating
      ? 'Deactivated guarantees remain archived in audit history.'
      : 'This will restore the guarantee to active tracking.',
    confirmLabel: deactivating ? 'Deactivate' : 'Activate'
  });
  if (!confirmed) return;
  g.state = deactivating ? 'inactive' : 'active';
  toast.success(
    deactivating ? `${g.guarantee_number} marked Inactive.` : `${g.guarantee_number} restored to Active.`
  );
};

const handleDeleteSingle = async (g: SupplierGuaranteeRecord) => {
  if (g.status !== 'pending') {
    toast.error('Only Pending guarantees can be deleted.');
    return;
  }
  const confirmed = await confirmDelete({
    entityType: 'Supplier Guarantee',
    entityName: `${g.guarantee_number} — ${g.supplier_name}`
  });
  if (!confirmed) return;
  supplierGuaranteesStore.value = supplierGuaranteesStore.value.filter((x) => x.id !== g.id);
  selectedIds.value = selectedIds.value.filter((id) => id !== g.id);
  toast.success(`Deleted ${g.guarantee_number}.`);
};

const handleBatchDeactivate = async () => {
  const targets = supplierGuaranteesStore.value.filter(
    (g) => selectedIds.value.includes(g.id) && g.state === 'active'
  );
  if (targets.length === 0) {
    toast.info('Selected guarantees are already inactive.');
    return;
  }
  const confirmed = await confirmAction({
    tone: 'warning',
    title: `Deactivate ${targets.length} guarantee${targets.length === 1 ? '' : 's'}?`,
    entityType: 'Supplier Guarantee',
    entityName: `${targets.length} selected`,
    message: 'Deactivated guarantees remain in audit history.',
    confirmLabel: 'Deactivate'
  });
  if (!confirmed) return;
  targets.forEach((g) => {
    g.state = 'inactive';
  });
  selectedIds.value = [];
  toast.success(`Deactivated ${targets.length} guarantee(s).`);
};

const handleBatchDelete = async () => {
  const locked = supplierGuaranteesStore.value.filter(
    (g) => selectedIds.value.includes(g.id) && g.status !== 'pending'
  );
  if (locked.length > 0) {
    toast.error('Only Pending guarantees can be deleted.');
    return;
  }
  const count = selectedIds.value.length;
  const confirmed = await confirmDelete({ entityType: 'Supplier Guarantee', count });
  if (!confirmed) return;
  supplierGuaranteesStore.value = supplierGuaranteesStore.value.filter(
    (g) => !selectedIds.value.includes(g.id)
  );
  selectedIds.value = [];
  toast.success(`Deleted ${count} guarantee(s).`);
};

const getRowActionItems = (g: SupplierGuaranteeRecord): DropdownMenuItem[] => [
  {
    key: 'view',
    label: 'View',
    icon: Eye,
    onClick: () => router.push(`/procurement/guarantees/${g.id}`)
  },
  {
    key: 'edit',
    label: 'Edit',
    icon: Edit2,
    disabled: g.status !== 'pending' || g.state !== 'active',
    onClick: () => router.push(`/procurement/guarantees/${g.id}/edit`)
  },
  {
    key: 'extend',
    label: 'Extend',
    icon: CalendarPlus,
    disabled: !isInForce(g),
    onClick: () => openExtendModal(g)
  },
  {
    key: 'release',
    label: 'Release',
    icon: Unlock,
    disabled: !isInForce(g),
    onClick: () => openReleaseModal(g)
  },
  {
    key: 'forfeit',
    label: 'Call Bond',
    icon: AlertTriangle,
    destructive: true,
    disabled: !isInForce(g),
    onClick: () => openForfeitModal(g)
  },
  {
    key: 'toggle-state',
    label: g.state === 'active' ? 'Deactivate' : 'Activate',
    icon: g.state === 'active' ? ToggleLeft : ToggleRight,
    onClick: () => handleToggleState(g)
  },
  { key: 'div-del', label: '', divider: true },
  {
    key: 'delete',
    label: 'Delete',
    icon: Trash2,
    destructive: true,
    disabled: g.status !== 'pending',
    onClick: () => handleDeleteSingle(g)
  }
];
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Bare 4 KPI Cards on #FAFAFA canvas -->
    <div class="metrics-grid">
      <MetricCard
        label="Total Guarantees"
        :value="totalCount"
        subtext="Registered bank instruments"
        :icon="ShieldCheck"
        :show-menu="false"
      />
      <MetricCard
        label="In Force"
        :value="inForceCount"
        subtext="Active performance & AP bonds"
        :icon="Banknote"
        :show-menu="false"
      />
      <MetricCard
        label="Needs Attention"
        :value="attentionCount"
        subtext="Pending check or expiring"
        :icon="Clock"
        :show-menu="false"
      />
      <MetricCard
        label="Released"
        :value="releasedCount"
        subtext="Returned after condition met"
        :icon="CheckCircle2"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Supplier Guarantees"
      subtitle="Track bid bonds, performance bonds, advance payment guarantees, validity extensions, releases, and forfeitures."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search guarantee..."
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
          size="sm"
          @click="router.push('/procurement/guarantees/create')"
        >
          <template #icon-left><Plus :size="15" /></template>
          Create Guarantee
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterType"
            label="Guarantee Type"
            placeholder="All Types"
            :options="guaranteeTypeOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="All Statuses"
            :options="guaranteeStatusOptions"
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
              <FormCheckbox
                  :modelValue="isAllSelected"
                  :indeterminate="isPartiallySelected"
                  aria-label="Select all guarantees"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('guarantee_number')" class="th-lead">
              <div class="lead-cell-wrap">

                <button type="button" class="th-sort-btn" @click="toggleSort('guarantee_number')">
                  <span>Guarantee</span>
                  <ArrowUp
                    v-if="sortKey === 'guarantee_number' && sortOrder === 'asc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                  <ArrowDown
                    v-else-if="sortKey === 'guarantee_number' && sortOrder === 'desc'"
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
            <th v-if="isColVisible('guarantee_type')">Type</th>
            <th v-if="isColVisible('valid_to')">
              <button type="button" class="th-sort-btn" @click="toggleSort('valid_to')">
                <span>Valid To</span>
                <ArrowUp
                  v-if="sortKey === 'valid_to' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'valid_to' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('remaining_amount')" class="th-right">
              <button
                type="button"
                class="th-sort-btn th-sort-btn--right"
                @click="toggleSort('remaining_amount')"
              >
                <span>Remaining</span>
                <ArrowUp
                  v-if="sortKey === 'remaining_amount' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'remaining_amount' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('status')">
              <button type="button" class="th-sort-btn" @click="toggleSort('status')">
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
            <th v-if="isColVisible('issuer_name')">Issuing Bank</th>
            <th v-if="isColVisible('guarantee_amount')" class="th-right">Face Amount</th>
            <th v-if="isColVisible('released_amount')" class="th-right">Released</th>
            <th v-if="isColVisible('forfeited_amount')" class="th-right">Forfeited</th>
            <th v-if="isColVisible('linked_ref')">Secured Document</th>
            <th v-if="isColVisible('claim_deadline')">Claim Deadline</th>
            <th v-if="isColVisible('state')">State</th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedRecords.length === 0">
            <td :colspan="visibleColCount + 2" class="empty-row-cell">
              <div class="empty-state-box">
                <ShieldCheck :size="30" class="empty-state-icon" />
                <p class="empty-state-title">No supplier guarantees found</p>
                <p class="empty-state-sub">
                  Adjust your filters or register a new bank bond or guarantee.
                </p>
              </div>
            </td>
          </tr>

          <tr
            v-for="(g, _rowIdx) in paginatedRecords"
            :key="g.id"
            class="erp-row"
            :class="{ 'row-selected': selectedIds.includes(g.id) }"
            @click="router.push(`/procurement/guarantees/${g.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox
                  :modelValue="selectedIds.includes(g.id)"
                  :aria-label="`Select ${g.guarantee_number}`"
                  @update:modelValue="toggleSelectRow(g.id)"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('guarantee_number')" class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <div
                  class="lead-text-stack"
                  @click="router.push(`/procurement/guarantees/${g.id}`)"
                >
                  <span class="cell-primary-title tabular-nums">{{ g.guarantee_number }}</span>
                  <span class="cell-subtext tabular-nums">{{ g.bank_reference }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('supplier_name')">
              <div class="supplier-inline">
                <BaseAvatar
                  :src="getSupplierLogoUrl(g.supplier_id, g.supplier_name)"
                  :name="g.supplier_name"
                  size="xs"
                  status="company"
                  :bordered="true"
                  :placeholder="!getSupplierLogoUrl(g.supplier_id, g.supplier_name)"
                />
                <span class="cell-tertiary-text cell-truncate">{{ g.supplier_name }}</span>
              </div>
            </td>
            <td v-if="isColVisible('guarantee_type')">
              <span class="cell-tertiary-text">{{ formatGuaranteeTypeLabel(g.guarantee_type) }}</span>
            </td>
            <td v-if="isColVisible('valid_to')">
              <span class="cell-tertiary-text tabular-nums">{{ formatDisplayDate(g.valid_to) }}</span>
            </td>
            <td v-if="isColVisible('remaining_amount')" class="td-right">
              <span class="cell-amount-text tabular-nums">
                <MoneyValue :value="formatCurrency(getGuaranteeRemainingAmount(g), g.currency_code)" />
              </span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                clickable
                :color="getGuaranteeStatusBadgeColor(g.status)"
                size="sm"
                title="Click to change guarantee status"
                @click="handleOpenGuaranteeStatusTransition(g)"
              >
                {{ formatGuaranteeStatusLabel(g.status) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('issuer_name')">
              <span class="cell-tertiary-text cell-truncate">{{ g.issuer_name || '—' }}</span>
            </td>
            <td v-if="isColVisible('guarantee_amount')" class="td-right">
              <span class="cell-tertiary-text tabular-nums">
                <MoneyValue :value="formatCurrency(g.guarantee_amount, g.currency_code)" />
              </span>
            </td>
            <td v-if="isColVisible('released_amount')" class="td-right">
              <span class="cell-tertiary-text tabular-nums">
                <MoneyValue :value="formatCurrency(g.released_amount, g.currency_code)" />
              </span>
            </td>
            <td v-if="isColVisible('forfeited_amount')" class="td-right">
              <span class="cell-tertiary-text tabular-nums">
                <MoneyValue :value="formatCurrency(g.forfeited_amount, g.currency_code)" />
              </span>
            </td>
            <td v-if="isColVisible('linked_ref')">
              <span class="cell-tertiary-text tabular-nums">{{ getSecuredDocumentRef(g) }}</span>
            </td>
            <td v-if="isColVisible('claim_deadline')">
              <span class="cell-tertiary-text tabular-nums">
                {{ formatDisplayDate(g.claim_deadline) }}
              </span>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="g.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenGuaranteeStateTransition(g)"
              >
                {{ g.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActionItems(g)" align="right" minWidth="208px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    title="Guarantee Actions"
                    aria-label="Guarantee actions"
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
      @clearSelection="selectedIds = []"
      @close="selectedIds = []"
      @deactivate="handleBatchDeactivate"
      @delete="handleBatchDelete"
    />

    <!-- Extend Validity Modal -->
    <QuickCreateModal
      v-model:show="showExtendModal"
      :title="modalTarget ? `Extend Validity — ${modalTarget.guarantee_number}` : 'Extend Validity'"
      save-label="Save Extension"
      :show-expand-button="false"
      width="md"
      @save="handleSaveExtend"
    >
      <div class="modal-stack">
        <div class="modal-grid-2">
          <FormInput
            v-model="extendForm.new_valid_to"
            type="date"
            label="New Valid To Date"
            :required="true"
          />
          <FormInput
            v-model="extendForm.new_claim_deadline"
            type="date"
            label="New Claim Deadline"
          />
        </div>
      </div>
    </QuickCreateModal>

    <!-- Release Modal -->
    <QuickCreateModal
      v-model:show="showReleaseModal"
      :title="modalTarget ? `Release Guarantee — ${modalTarget.guarantee_number}` : 'Release Guarantee'"
      save-label="Release Guarantee"
      :show-expand-button="false"
      width="md"
      @save="handleSaveRelease"
    >
      <div v-if="modalTarget" class="modal-stack">
        <FormInput
          :model-value="releaseForm.amount"
          type="number"
          :min="0"
          :label="`Release Amount (${modalTarget.currency_code})`"
          :required="true"
          @update:model-value="(v) => (releaseForm.amount = v === '' ? 0 : Number(v))"
        />
        <FormCheckbox
          v-model="releaseForm.condition_verified"
          label="Release Condition Satisfied"
          :description="modalTarget.release_condition || 'Confirm all contractual release requirements have been fulfilled.'"
        />
        <FormTextarea
          v-model="releaseForm.reason"
          label="Release Justification"
          :rows="3"
          :required="true"
        />
      </div>
    </QuickCreateModal>

    <!-- Forfeit Modal -->
    <QuickCreateModal
      v-model:show="showForfeitModal"
      :title="modalTarget ? `Forfeit Bond — ${modalTarget.guarantee_number}` : 'Forfeit Bond'"
      save-label="Confirm Forfeiture"
      :show-expand-button="false"
      width="md"
      @save="handleSaveForfeit"
    >
      <div v-if="modalTarget" class="modal-stack">
        <FormInput
          :model-value="forfeitForm.amount"
          type="number"
          :min="0"
          :label="`Forfeit Amount (${modalTarget.currency_code})`"
          :required="true"
          @update:model-value="(v) => (forfeitForm.amount = v === '' ? 0 : Number(v))"
        />
        <FormTextarea
          v-model="forfeitForm.reason"
          label="Forfeiture Reason"
          :rows="3"
          :required="true"
        />
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.list-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  font-family: var(--qmt-font-family-sans);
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
  min-width: 220px;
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
  max-width: 210px;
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

.modal-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.supplier-inline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 220px;
}
</style>
