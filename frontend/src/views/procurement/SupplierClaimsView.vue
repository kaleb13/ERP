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
  AlertCircle,
  Scale,
  CheckCircle2,
  Banknote,
  ArrowUp,
  ArrowDown,
  MessageSquare,
  Wallet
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
  supplierClaimsStore,
  type SupplierClaimRecord,
  type ClaimRecoveryMethod,
  supplierClaimTypeOptions,
  supplierClaimStatusOptions,
  claimRecoveryMethodOptions,
  escalationLevelOptions,
  getClaimTotalAmount,
  getClaimAgreedAmount,
  getLiveActiveGuaranteesForSupplier,
  logSupplierClaimNegotiation,
  recordSupplierClaimRecovery,
  formatCurrency,
  formatDisplayDate,
  formatClaimTypeLabel,
  formatClaimStatusLabel,
  formatRecoveryMethodLabel,
  formatEscalationLabel,
  getClaimStatusBadgeColor
} from './contractGuaranteeClaimData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmAction } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenClaimStatusTransition = (c: SupplierClaimRecord) => {
  const reasonRequired = new Set(['disputed', 'rejected', 'written_off']);
  openStatusModal({
    entityType: 'Supplier Claim',
    entityName: c.claim_number,
    current: c.status,
    currentLabel: formatClaimStatusLabel(c.status),
    currentColor: getClaimStatusBadgeColor(c.status),
    options: supplierClaimStatusOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: getClaimStatusBadgeColor(opt.value),
      requiresReason: reasonRequired.has(opt.value),
      reasonLabel: `${opt.label} Reason`,
      reasonPlaceholder: `Explain why claim ${c.claim_number} is marked ${opt.label}...`
    })),
    onApply: (nextStatus, reason) => {
      c.status = nextStatus as SupplierClaimRecord['status'];
      toast.success(
        `${c.claim_number} status updated to ${formatClaimStatusLabel(c.status)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenClaimStateTransition = (c: SupplierClaimRecord) => {
  openStateModal({
    entityType: 'Supplier Claim',
    entityName: c.claim_number,
    current: c.state,
    onApply: (nextState, reason) => {
      c.state = nextState;
      toast.success(
        `${c.claim_number} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Supplier Claims' }];

// ─── 4 Bare KPI Cards on #FAFAFA Canvas ─────────────────────────────────────
const activeClaims = computed(() =>
  supplierClaimsStore.value.filter((c) => c.state === 'active')
);
const totalCount = computed(() => activeClaims.value.length);
const openCount = computed(
  () =>
    activeClaims.value.filter((c) =>
      ['draft', 'raised', 'acknowledged', 'under_review', 'agreed', 'partially_recovered'].includes(
        c.status
      )
    ).length
);
const disputedCount = computed(
  () => activeClaims.value.filter((c) => c.status === 'disputed' || c.escalation_level >= 2).length
);
const recoveredCount = computed(
  () => activeClaims.value.filter((c) => ['recovered', 'closed'].includes(c.status)).length
);

// ─── Table State (7 Clean Default Columns; State & Secondary Hidden) ────────
const searchQuery = ref('');
const filterType = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('raised_at');
const sortOrder = ref<'asc' | 'desc'>('desc');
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
  { key: 'claim_number', label: 'Claim', visible: true, hideable: false },
  { key: 'supplier_name', label: 'Supplier', visible: true },
  { key: 'claim_type', label: 'Type', visible: true },
  { key: 'claimed_total', label: 'Claimed', visible: true },
  { key: 'recovered_amount', label: 'Recovered', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'agreed_total', label: 'Agreed', visible: false },
  { key: 'recovery_method', label: 'Recovery Method', visible: false },
  { key: 'escalation_level', label: 'Escalation', visible: false },
  { key: 'raised_at', label: 'Raised Date', visible: false },
  { key: 'response_due_at', label: 'Response Due', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'raised_at', label: 'Raised Date' },
  { key: 'claim_number', label: 'Claim #' },
  { key: 'supplier_name', label: 'Supplier' },
  { key: 'claimed_total', label: 'Claimed Amount' },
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

const filteredClaims = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return supplierClaimsStore.value.filter((c) => {
    if (filterType.value && c.claim_type !== filterType.value) return false;
    if (filterStatus.value && c.status !== filterStatus.value) return false;
    if (filterState.value && c.state !== filterState.value) return false;
    if (!q) return true;
    return (
      c.claim_number.toLowerCase().includes(q) ||
      c.supplier_name.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q) ||
      (c.purchase_order_number && c.purchase_order_number.toLowerCase().includes(q)) ||
      (c.procurement_contract_number && c.procurement_contract_number.toLowerCase().includes(q))
    );
  });
});

const sortedClaims = computed(() => {
  const arr = [...filteredClaims.value];
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  arr.sort((a, b) => {
    if (sortKey.value === 'claimed_total') {
      return (getClaimTotalAmount(a) - getClaimTotalAmount(b)) * dir;
    }
    if (sortKey.value === 'recovered_amount') {
      return (a.recovered_amount - b.recovered_amount) * dir;
    }
    const va = String((a as unknown as Record<string, unknown>)[sortKey.value] || '');
    const vb = String((b as unknown as Record<string, unknown>)[sortKey.value] || '');
    return va.localeCompare(vb) * dir;
  });
  return arr;
});

const paginatedClaims = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return sortedClaims.value.slice(start, start + perPage.value);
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
    paginatedClaims.value.length > 0 &&
    paginatedClaims.value.every((c) => selectedIds.value.includes(c.id))
);

const isPartiallySelected = computed(
  () => paginatedClaims.value.some((c) => selectedIds.value.includes(c.id)) && !isAllSelected.value
);

const toggleSelectAll = (checked: boolean) => {
  const pageIds = paginatedClaims.value.map((c) => c.id);
  if (checked) {
    selectedIds.value = Array.from(new Set([...selectedIds.value, ...pageIds]));
  } else {
    selectedIds.value = selectedIds.value.filter((id) => !pageIds.includes(id));
  }
};

const selectAllFiltered = () => {
  selectedIds.value = filteredClaims.value.map((c) => c.id);
};

const toggleSelectRow = (id: number) => {
  selectedIds.value = selectedIds.value.includes(id)
    ? selectedIds.value.filter((x) => x !== id)
    : [...selectedIds.value, id];
};

const getSourceDocSubtitle = (c: SupplierClaimRecord): string =>
  c.procurement_contract_number ||
  c.purchase_order_number ||
  c.goods_receipt_number ||
  c.supplier_return_number ||
  formatDisplayDate(c.raised_at);

// ─── Operational Modals (Negotiation & Recovery) ────────────────────────────
const modalTarget = ref<SupplierClaimRecord | null>(null);

const showNegotiateModal = ref(false);
const negotiateForm = ref({
  agreed_amount: 0,
  supplier_response: '',
  mark_disputed: false,
  dispute_note: '',
  escalation_level: 0 as 0 | 1 | 2 | 3
});

const showRecoveryModal = ref(false);
const recoveryForm = ref({
  recovery_method: 'credit_note' as ClaimRecoveryMethod,
  recovery_amount: 0,
  resolution_note: '',
  supplier_guarantee_id: ''
});

const activeGuaranteeOptions = computed(() =>
  modalTarget.value ? getLiveActiveGuaranteesForSupplier(modalTarget.value.supplier_id) : []
);

const canNegotiate = (c: SupplierClaimRecord) =>
  c.state === 'active' &&
  ['raised', 'acknowledged', 'under_review', 'disputed', 'agreed'].includes(c.status);

const canRecover = (c: SupplierClaimRecord) =>
  c.state === 'active' &&
  ['agreed', 'partially_recovered', 'under_review', 'disputed'].includes(c.status);

const openNegotiateModal = (c: SupplierClaimRecord) => {
  modalTarget.value = c;
  negotiateForm.value = {
    agreed_amount: getClaimAgreedAmount(c) || getClaimTotalAmount(c),
    supplier_response: c.supplier_response || '',
    mark_disputed: c.status === 'disputed',
    dispute_note: c.dispute_note || '',
    escalation_level: c.escalation_level
  };
  showNegotiateModal.value = true;
};

const handleSaveNegotiation = () => {
  if (!modalTarget.value) return;
  const res = logSupplierClaimNegotiation({
    claimId: modalTarget.value.id,
    agreedAmount: Number(negotiateForm.value.agreed_amount),
    supplierResponse: negotiateForm.value.supplier_response,
    markDisputed: negotiateForm.value.mark_disputed,
    disputeNote: negotiateForm.value.dispute_note,
    escalationLevel: Number(negotiateForm.value.escalation_level) as 0 | 1 | 2 | 3
  });
  if (!res.ok) {
    toast.error(res.error || 'Could not log negotiation.');
    return;
  }
  showNegotiateModal.value = false;
  toast.success(`Updated negotiation on ${modalTarget.value.claim_number}.`);
};

const openRecoveryModal = (c: SupplierClaimRecord) => {
  modalTarget.value = c;
  const agreed = getClaimAgreedAmount(c);
  recoveryForm.value = {
    recovery_method: c.recovery_method || 'credit_note',
    recovery_amount: Math.max(0, Number((agreed - c.recovered_amount).toFixed(2))),
    resolution_note: '',
    supplier_guarantee_id: c.supplier_guarantee_id ? String(c.supplier_guarantee_id) : ''
  };
  showRecoveryModal.value = true;
};

const handleSaveRecovery = () => {
  if (!modalTarget.value) return;
  const res = recordSupplierClaimRecovery({
    claimId: modalTarget.value.id,
    recoveryAmount: Number(recoveryForm.value.recovery_amount),
    recoveryMethod: recoveryForm.value.recovery_method,
    resolutionNote: recoveryForm.value.resolution_note,
    supplierGuaranteeId: recoveryForm.value.supplier_guarantee_id
      ? Number(recoveryForm.value.supplier_guarantee_id)
      : null
  });
  if (!res.ok) {
    toast.error(res.error || 'Could not record recovery.');
    return;
  }
  showRecoveryModal.value = false;
  toast.success(`Recorded recovery on ${modalTarget.value.claim_number}.`);
};

// ─── Row CRUD & Batch Actions ───────────────────────────────────────────────
const handleToggleState = async (c: SupplierClaimRecord) => {
  const deactivating = c.state === 'active';
  const confirmed = await confirmAction({
    tone: deactivating ? 'warning' : 'success',
    title: deactivating ? 'Deactivate supplier claim?' : 'Activate supplier claim?',
    entityType: 'Supplier Claim',
    entityName: `${c.claim_number} — ${c.supplier_name}`,
    message: deactivating
      ? 'Deactivated claims remain in audit history.'
      : 'This will restore the claim to active tracking.',
    confirmLabel: deactivating ? 'Deactivate' : 'Activate'
  });
  if (!confirmed) return;
  c.state = deactivating ? 'inactive' : 'active';
  toast.success(
    deactivating ? `${c.claim_number} marked Inactive.` : `${c.claim_number} restored to Active.`
  );
};

const handleDeleteSingle = async (c: SupplierClaimRecord) => {
  if (c.status !== 'draft') {
    toast.error('Only Draft supplier claims can be deleted.');
    return;
  }
  const confirmed = await confirmDelete({
    entityType: 'Supplier Claim',
    entityName: `${c.claim_number} — ${c.supplier_name}`
  });
  if (!confirmed) return;
  supplierClaimsStore.value = supplierClaimsStore.value.filter((x) => x.id !== c.id);
  selectedIds.value = selectedIds.value.filter((id) => id !== c.id);
  toast.success(`Deleted ${c.claim_number}.`);
};

const handleBatchDeactivate = async () => {
  const targets = supplierClaimsStore.value.filter(
    (c) => selectedIds.value.includes(c.id) && c.state === 'active'
  );
  if (targets.length === 0) {
    toast.info('Selected claims are already inactive.');
    return;
  }
  const confirmed = await confirmAction({
    tone: 'warning',
    title: `Deactivate ${targets.length} claim${targets.length === 1 ? '' : 's'}?`,
    entityType: 'Supplier Claim',
    entityName: `${targets.length} selected`,
    message: 'Deactivated claims remain in audit history.',
    confirmLabel: 'Deactivate'
  });
  if (!confirmed) return;
  targets.forEach((c) => {
    c.state = 'inactive';
  });
  selectedIds.value = [];
  toast.success(`Deactivated ${targets.length} claim(s).`);
};

const handleBatchDelete = async () => {
  const locked = supplierClaimsStore.value.filter(
    (c) => selectedIds.value.includes(c.id) && c.status !== 'draft'
  );
  if (locked.length > 0) {
    toast.error('Only Draft supplier claims can be deleted.');
    return;
  }
  const count = selectedIds.value.length;
  const confirmed = await confirmDelete({ entityType: 'Supplier Claim', count });
  if (!confirmed) return;
  supplierClaimsStore.value = supplierClaimsStore.value.filter(
    (c) => !selectedIds.value.includes(c.id)
  );
  selectedIds.value = [];
  toast.success(`Deleted ${count} claim(s).`);
};

const getRowActionItems = (c: SupplierClaimRecord): DropdownMenuItem[] => [
  {
    key: 'view',
    label: 'View',
    icon: Eye,
    onClick: () => router.push(`/procurement/claims/${c.id}`)
  },
  {
    key: 'edit',
    label: 'Edit',
    icon: Edit2,
    disabled: c.status !== 'draft' || c.state !== 'active',
    onClick: () => router.push(`/procurement/claims/${c.id}/edit`)
  },
  {
    key: 'negotiate',
    label: 'Create Negotiation',
    icon: MessageSquare,
    disabled: !canNegotiate(c),
    onClick: () => openNegotiateModal(c)
  },
  {
    key: 'recover',
    label: 'Create Recovery',
    icon: Wallet,
    disabled: !canRecover(c),
    onClick: () => openRecoveryModal(c)
  },
  {
    key: 'toggle-state',
    label: c.state === 'active' ? 'Deactivate' : 'Activate',
    icon: c.state === 'active' ? ToggleLeft : ToggleRight,
    onClick: () => handleToggleState(c)
  },
  { key: 'div-del', label: '', divider: true },
  {
    key: 'delete',
    label: 'Delete',
    icon: Trash2,
    destructive: true,
    disabled: c.status !== 'draft',
    onClick: () => handleDeleteSingle(c)
  }
];
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Bare 4 KPI Cards on #FAFAFA canvas -->
    <div class="metrics-grid">
      <MetricCard
        label="Total Claims"
        :value="totalCount"
        subtext="Formal supplier demands"
        :icon="Scale"
        :show-menu="false"
      />
      <MetricCard
        label="Open Claims"
        :value="openCount"
        subtext="In review or negotiation"
        :icon="AlertCircle"
        :show-menu="false"
      />
      <MetricCard
        label="Disputed / Escalated"
        :value="disputedCount"
        subtext="Contested or escalated L2+"
        :icon="Banknote"
        :show-menu="false"
      />
      <MetricCard
        label="Recovered / Closed"
        :value="recoveredCount"
        subtext="Settled via credit or offset"
        :icon="CheckCircle2"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Supplier Claims"
      subtitle="Raise formal quality, shortage, SLA, and liquidated damages claims against suppliers and track negotiated recovery."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search claim..."
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      :showColumns="true"
      :columns="columns"
      :showFullscreen="true"
      :totalEntries="sortedClaims.length"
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
          @click="router.push('/procurement/claims/create')"
        >
          <template #icon-left><Plus :size="15" /></template>
          Create Supplier Claim
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterType"
            label="Claim Type"
            placeholder="All Types"
            :options="supplierClaimTypeOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="All Statuses"
            :options="supplierClaimStatusOptions"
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
                  aria-label="Select all claims"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('claim_number')" class="th-lead">
              <div class="lead-cell-wrap">

                <button type="button" class="th-sort-btn" @click="toggleSort('claim_number')">
                  <span>Claim</span>
                  <ArrowUp
                    v-if="sortKey === 'claim_number' && sortOrder === 'asc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                  <ArrowDown
                    v-else-if="sortKey === 'claim_number' && sortOrder === 'desc'"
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
            <th v-if="isColVisible('claim_type')">Type</th>
            <th v-if="isColVisible('claimed_total')" class="th-right">
              <button
                type="button"
                class="th-sort-btn th-sort-btn--right"
                @click="toggleSort('claimed_total')"
              >
                <span>Claimed</span>
                <ArrowUp
                  v-if="sortKey === 'claimed_total' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'claimed_total' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>
            <th v-if="isColVisible('recovered_amount')" class="th-right">Recovered</th>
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
            <th v-if="isColVisible('agreed_total')" class="th-right">Agreed</th>
            <th v-if="isColVisible('recovery_method')">Recovery Method</th>
            <th v-if="isColVisible('escalation_level')">Escalation</th>
            <th v-if="isColVisible('raised_at')">Raised Date</th>
            <th v-if="isColVisible('response_due_at')">Response Due</th>
            <th v-if="isColVisible('state')">State</th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedClaims.length === 0">
            <td :colspan="visibleColCount + 2" class="empty-row-cell">
              <div class="empty-state-box">
                <Scale :size="30" class="empty-state-icon" />
                <p class="empty-state-title">No supplier claims found</p>
                <p class="empty-state-sub">
                  Adjust your filters or raise a new supplier claim.
                </p>
              </div>
            </td>
          </tr>

          <tr
            v-for="(c, _rowIdx) in paginatedClaims"
            :key="c.id"
            class="erp-row"
            :class="{ 'row-selected': selectedIds.includes(c.id) }"
            @click="router.push(`/procurement/claims/${c.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                  :modelValue="selectedIds.includes(c.id)"
                  :aria-label="`Select ${c.claim_number}`"
                  @update:modelValue="toggleSelectRow(c.id)"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('claim_number')" class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <div
                  class="lead-text-stack"
                  @click="router.push(`/procurement/claims/${c.id}`)"
                >
                  <span class="cell-primary-title tabular-nums">{{ c.claim_number }}</span>
                  <span class="cell-subtext tabular-nums">{{ getSourceDocSubtitle(c) }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('supplier_name')">
              <div class="supplier-inline">
                <BaseAvatar
                  :src="getSupplierLogoUrl(c.supplier_id, c.supplier_name)"
                  :name="c.supplier_name"
                  size="xs"
                  status="company"
                  :bordered="true"
                  :placeholder="!getSupplierLogoUrl(c.supplier_id, c.supplier_name)"
                />
                <span class="cell-tertiary-text cell-truncate">{{ c.supplier_name }}</span>
              </div>
            </td>
            <td v-if="isColVisible('claim_type')">
              <span class="cell-tertiary-text">{{ formatClaimTypeLabel(c.claim_type) }}</span>
            </td>
            <td v-if="isColVisible('claimed_total')" class="td-right">
              <span class="cell-amount-text tabular-nums">
                <MoneyValue :value="formatCurrency(getClaimTotalAmount(c), c.currency_code)" />
              </span>
            </td>
            <td v-if="isColVisible('recovered_amount')" class="td-right">
              <span class="cell-tertiary-text tabular-nums">
                <MoneyValue :value="formatCurrency(c.recovered_amount, c.currency_code)" />
              </span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                clickable
                :color="getClaimStatusBadgeColor(c.status)"
                size="sm"
                title="Click to change claim status"
                @click="handleOpenClaimStatusTransition(c)"
              >
                {{ formatClaimStatusLabel(c.status) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('agreed_total')" class="td-right">
              <span class="cell-tertiary-text tabular-nums">
                <MoneyValue :value="formatCurrency(getClaimAgreedAmount(c), c.currency_code)" />
              </span>
            </td>
            <td v-if="isColVisible('recovery_method')">
              <span class="cell-tertiary-text">
                {{ formatRecoveryMethodLabel(c.recovery_method) }}
              </span>
            </td>
            <td v-if="isColVisible('escalation_level')">
              <span class="cell-tertiary-text">
                {{ formatEscalationLabel(c.escalation_level) }}
              </span>
            </td>
            <td v-if="isColVisible('raised_at')">
              <span class="cell-tertiary-text tabular-nums">
                {{ formatDisplayDate(c.raised_at) }}
              </span>
            </td>
            <td v-if="isColVisible('response_due_at')">
              <span class="cell-tertiary-text tabular-nums">
                {{ formatDisplayDate(c.response_due_at) }}
              </span>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="c.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenClaimStateTransition(c)"
              >
                {{ c.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActionItems(c)" align="right" minWidth="200px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    title="Claim Actions"
                    aria-label="Claim actions"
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
      :totalCount="filteredClaims.length"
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

    <!-- Log Negotiation Modal -->
    <QuickCreateModal
      v-model:show="showNegotiateModal"
      :title="modalTarget ? `Create Negotiation — ${modalTarget.claim_number}` : 'Create Negotiation'"
      save-label="Save"
      :show-expand-button="false"
      width="md"
      @save="handleSaveNegotiation"
    >
      <div v-if="modalTarget" class="modal-stack">
        <div class="modal-grid-2">
          <FormInput
            :model-value="negotiateForm.agreed_amount"
            type="number"
            :min="0"
            :label="`Agreed Amount (${modalTarget.currency_code})`"
            @update:model-value="(v) => (negotiateForm.agreed_amount = v === '' ? 0 : Number(v))"
          />
          <FormSelect
            :model-value="String(negotiateForm.escalation_level)"
            label="Escalation Level"
            placeholder="Select Level"
            :options="escalationLevelOptions.map((o) => ({ value: String(o.value), label: o.label }))"
            :teleport="true"
            @update:model-value="
              (v) => (negotiateForm.escalation_level = Number(v || 0) as 0 | 1 | 2 | 3)
            "
          />
        </div>
        <FormTextarea
          v-model="negotiateForm.supplier_response"
          label="Supplier Response Summary"
          :rows="3"
          :required="true"
        />
        <FormCheckbox
          v-model="negotiateForm.mark_disputed"
          label="Flag as Disputed"
          description="Escalate this claim as contested and require a formal dispute note."
        />
        <FormTextarea
          v-if="negotiateForm.mark_disputed"
          v-model="negotiateForm.dispute_note"
          label="Dispute Note"
          :rows="2"
          :required="true"
        />
      </div>
    </QuickCreateModal>

    <!-- Record Recovery Modal -->
    <QuickCreateModal
      v-model:show="showRecoveryModal"
      :title="modalTarget ? `Create Recovery — ${modalTarget.claim_number}` : 'Create Recovery'"
      save-label="Save"
      :show-expand-button="false"
      width="md"
      @save="handleSaveRecovery"
    >
      <div v-if="modalTarget" class="modal-stack">
        <div class="modal-grid-2">
          <FormSelect
            v-model="recoveryForm.recovery_method"
            label="Recovery Method"
            placeholder="Select Method"
            :options="claimRecoveryMethodOptions"
            :required="true"
            :teleport="true"
          />
          <FormInput
            v-if="recoveryForm.recovery_method !== 'write_off'"
            :model-value="recoveryForm.recovery_amount"
            type="number"
            :min="0"
            :label="`Recovery Amount (${modalTarget.currency_code})`"
            :required="true"
            @update:model-value="(v) => (recoveryForm.recovery_amount = v === '' ? 0 : Number(v))"
          />
        </div>
        <FormSelect
          v-if="recoveryForm.recovery_method === 'bond_forfeiture'"
          v-model="recoveryForm.supplier_guarantee_id"
          label="Active Guarantee to Call"
          placeholder="Select Guarantee"
          :options="activeGuaranteeOptions"
          :required="true"
          :teleport="true"
        />
        <FormTextarea
          v-model="recoveryForm.resolution_note"
          label="Resolution / Settlement Note"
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
