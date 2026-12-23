<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Send,
  ArrowUp,
  ArrowDown,
  MoreVertical,
  Eye,
  Receipt,
  GitCompare,
  ToggleLeft,
  ToggleRight,
  Banknote,
  CheckCircle2,
  Clock
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable from '../../components/common/tables/AppDataTable.vue';
import { type ColumnDef, type SortOption } from '../../components/common/tables/BaseTable.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { formatDisplayDate } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import {
  apHandoversStore,
  apHandoverStatusOptions,
  getEligibleMatchesForHandover,
  queueApHandoverFromMatch,
  computeApNetPayable,
  formatCurrency,
  formatApHandoverStatusLabel,
  getApHandoverStatusBadgeColor,
  type ApHandoverRecord
} from './invoiceMatchingData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmAction } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenHandoverStatusTransition = (row: ApHandoverRecord) => {
  const reasonRequired = new Set(['rejected', 'cancelled']);
  openStatusModal({
    entityType: 'AP Handover',
    entityName: row.handover_number,
    current: row.status,
    currentLabel: formatApHandoverStatusLabel(row.status),
    currentColor: getApHandoverStatusBadgeColor(row.status),
    options: apHandoverStatusOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: getApHandoverStatusBadgeColor(opt.value),
      requiresReason: reasonRequired.has(opt.value),
      reasonLabel: `${opt.label} Reason`,
      reasonPlaceholder: `Enter reason for marking ${row.handover_number} as ${opt.label}...`
    })),
    onApply: (nextStatus, reason) => {
      row.status = nextStatus as ApHandoverRecord['status'];
      toast.success(
        `${row.handover_number} status updated to ${formatApHandoverStatusLabel(row.status)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenHandoverStateTransition = (row: ApHandoverRecord) => {
  openStateModal({
    entityType: 'AP Handover',
    entityName: row.handover_number,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `${row.handover_number} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'AP Handovers' }];

// ─── 4 Bare KPI Cards on #FAFAFA Canvas ─────────────────────────────────────
const metrics = computed(() => {
  const active = apHandoversStore.value.filter(
    (h) => h.state === 'active' && h.status !== 'cancelled'
  );
  const preparedCount = active.filter((h) => h.status === 'prepared').length;
  const submittedCount = active.filter((h) => h.status === 'submitted').length;
  const postedOrPaidCount = active.filter((h) =>
    ['posted', 'partially_paid', 'paid'].includes(h.status)
  ).length;
  const actionRequiredCount = active.filter((h) =>
    ['prepared', 'rejected'].includes(h.status)
  ).length;
  const totalNetPayable = active.reduce((sum, h) => sum + computeApNetPayable(h), 0);
  return {
    activeCount: active.length,
    preparedCount,
    submittedCount,
    postedOrPaidCount,
    actionRequiredCount,
    totalNetPayable
  };
});

const formatCompactEtb = (amount: number): string => {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (Math.abs(safe) >= 1_000_000) return `ETB ${(safe / 1_000_000).toFixed(2)}M`;
  if (Math.abs(safe) >= 10_000) return `ETB ${(safe / 1_000).toFixed(1)}K`;
  return formatCurrency(safe, 'ETB');
};

// ─── Table State ────────────────────────────────────────────────────────────
const searchQuery = ref('');
const filterStatus = ref('');
const filterEvidence = ref('');
const filterState = ref('');
const sortKey = ref('handover_number');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedIds = ref<number[]>([]);

const evidenceFilterOptions = [
  { value: 'complete', label: 'Complete Only' },
  { value: 'incomplete', label: 'Incomplete Only' }
];

const stateFilterOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

watch([searchQuery, filterStatus, filterEvidence, filterState], () => {
  currentPage.value = 1;
});

const columns = ref<ColumnDef[]>([
  { key: 'handover_number', label: 'Handover', visible: true, hideable: false },
  { key: 'supplier_name', label: 'Supplier', visible: true },
  { key: 'is_evidence_complete', label: 'Evidence Pack', visible: true },
  { key: 'due_date', label: 'Due Date', visible: true },
  { key: 'net_payable', label: 'Net Payable', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'payable_amount', label: 'Gross Payable', visible: false },
  { key: 'withholding_amount', label: 'Withholding', visible: false },
  { key: 'retention_amount', label: 'Retention', visible: false },
  { key: 'ap_invoice_id', label: 'AP Invoice Ref', visible: false },
  { key: 'posted_at', label: 'Posted Date', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'handover_number', label: 'Handover #' },
  { key: 'supplier_name', label: 'Supplier' },
  { key: 'due_date', label: 'Due Date' },
  { key: 'net_payable', label: 'Net Payable' },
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
  () => [filterStatus.value, filterEvidence.value, filterState.value].filter(Boolean).length
);

const resetFilters = () => {
  searchQuery.value = '';
  filterStatus.value = '';
  filterEvidence.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

// ─── Filtering, Sorting & Pagination ────────────────────────────────────────
const filteredRecords = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return apHandoversStore.value.filter((row) => {
    if (filterStatus.value && row.status !== filterStatus.value) return false;
    if (filterEvidence.value === 'complete' && !row.is_evidence_complete) return false;
    if (filterEvidence.value === 'incomplete' && row.is_evidence_complete) return false;
    if (filterState.value && row.state !== filterState.value) return false;
    if (!q) return true;
    const hay = [
      row.handover_number,
      row.supplier_invoice_number,
      row.match_number,
      row.supplier_name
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
    if (sortKey.value === 'net_payable') {
      return (computeApNetPayable(a) - computeApNetPayable(b)) * dir;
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

const handleBatchDelete = async () => {
  const deletable = apHandoversStore.value.filter(
    (h) => selectedIds.value.includes(h.id) && ['prepared', 'cancelled'].includes(h.status)
  );
  if (deletable.length === 0) {
    toast.warning('Only Prepared or Cancelled handover packs can be deleted.');
    return;
  }
  const confirmed = await confirmDelete({
    entityType: 'AP Handover',
    count: deletable.length,
    message: 'Submitted, posted, or paid handovers synced with Accounting are preserved.'
  });
  if (!confirmed) return;
  const delSet = new Set(deletable.map((d) => d.id));
  apHandoversStore.value = apHandoversStore.value.filter((h) => !delSet.has(h.id));
  selectedIds.value = [];
  toast.success(`Deleted ${deletable.length} AP handover(s).`);
};

const handleToggleState = async (row: ApHandoverRecord) => {
  const deactivating = row.state === 'active';
  const confirmed = await confirmAction({
    tone: deactivating ? 'warning' : 'success',
    title: deactivating ? 'Deactivate handover pack?' : 'Activate handover pack?',
    entityType: 'AP Handover',
    entityName: `${row.handover_number} — ${row.supplier_name}`,
    message: deactivating
      ? 'Inactive handover packs cannot be released to Accounting.'
      : 'Restores this handover pack to active release tracking.',
    confirmLabel: deactivating ? 'Deactivate' : 'Activate'
  });
  if (!confirmed) return;
  row.state = deactivating ? 'inactive' : 'active';
  toast.success(
    deactivating ? `${row.handover_number} marked Inactive.` : `${row.handover_number} restored to Active.`
  );
};

const getRowActionItems = (row: ApHandoverRecord): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/procurement/ap-handovers/${row.id}`)
    },
    {
      key: 'invoice',
      label: 'Open Invoice',
      icon: Receipt,
      onClick: () => router.push(`/procurement/invoices/${row.supplier_invoice_reference_id}`)
    },
    {
      key: 'match',
      label: 'Open Match',
      icon: GitCompare,
      onClick: () => router.push(`/procurement/invoice-matches/${row.invoice_match_id}`)
    }
  ];

  if (['prepared', 'rejected'].includes(row.status)) {
    items.push(
      { key: 'div-st', label: '', divider: true },
      {
        key: 'toggle-state',
        label: row.state === 'active' ? 'Deactivate' : 'Activate',
        icon: row.state === 'active' ? ToggleLeft : ToggleRight,
        onClick: () => handleToggleState(row)
      }
    );
  }

  return items;
};

// ─── Queue AP Handover Modal ────────────────────────────────────────────────
const queueModalOpen = ref(false);
const queueForm = ref({
  matchId: '',
  notes: ''
});

const eligibleMatchOptions = computed(() =>
  getEligibleMatchesForHandover().map((m) => ({
    value: String(m.id),
    label: `${m.match_number} — ${m.supplier_invoice_number} · ${m.supplier_name} (${formatCurrency(m.invoiced_amount, 'ETB')})`
  }))
);

const openQueueModal = () => {
  queueForm.value = {
    matchId: eligibleMatchOptions.value[0]?.value || '',
    notes: ''
  };
  queueModalOpen.value = true;
};

const submitQueueHandover = () => {
  if (!queueForm.value.matchId) {
    queueModalOpen.value = false;
    return;
  }
  const res = queueApHandoverFromMatch(
    Number(queueForm.value.matchId),
    'Abebe Kebede',
    queueForm.value.notes || undefined
  );
  if (res.error || !res.handover) {
    toast.error(res.error || 'Could not create AP Handover.');
    return;
  }
  queueModalOpen.value = false;
  toast.success(`Prepared ${res.handover.handover_number}.`);
  router.push(`/procurement/ap-handovers/${res.handover.id}`);
};
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Bare 4 KPI Cards on #FAFAFA Canvas -->
    <div class="metrics-grid">
      <MetricCard
        label="Total Handovers"
        :value="metrics.activeCount"
        :subtext="`${metrics.preparedCount} prepared · ${metrics.submittedCount} submitted`"
        :icon="Send"
        :show-menu="false"
      />
      <MetricCard
        label="Net Payable Released"
        :value="formatCompactEtb(metrics.totalNetPayable)"
        subtext="Gross payable less WHT & retention"
        :icon="Banknote"
        :show-menu="false"
      />
      <MetricCard
        label="Posted / Paid in AP"
        :value="metrics.postedOrPaidCount"
        subtext="Confirmed by Accounting (AMS sync)"
        :icon="CheckCircle2"
        :show-menu="false"
      />
      <MetricCard
        label="Pending Release"
        :value="metrics.actionRequiredCount"
        subtext="Prepared packs or AP rejections"
        :icon="Clock"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="AP Handovers"
      subtitle="Verify matched evidence packs, release payables to Accounting (AMS), and monitor posting and payment sync."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search handover..."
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
        <AppButton variant="primary" size="md" @click="openQueueModal">
          <template #icon-left><Send :size="15" /></template>
          Prepare AP Handover
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="All Statuses"
            :options="apHandoverStatusOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterEvidence"
            label="Evidence Completeness"
            placeholder="All Evidence States"
            :options="evidenceFilterOptions"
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
                  aria-label="Select all handovers"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('handover_number')" class="th-lead">
              <div class="lead-cell-wrap">

                <button type="button" class="th-sort-btn" @click="toggleSort('handover_number')">
                  <span>Handover</span>
                  <ArrowUp
                    v-if="sortKey === 'handover_number' && sortOrder === 'asc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                  <ArrowDown
                    v-else-if="sortKey === 'handover_number' && sortOrder === 'desc'"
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

            <th v-if="isColVisible('is_evidence_complete')">Evidence Pack</th>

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

            <th v-if="isColVisible('net_payable')" class="th-right">
              <button
                type="button"
                class="th-sort-btn th-sort-btn--right"
                @click="toggleSort('net_payable')"
              >
                <span>Net Payable</span>
                <ArrowUp
                  v-if="sortKey === 'net_payable' && sortOrder === 'asc'"
                  :size="16"
                  class="th-sort-icon"
                />
                <ArrowDown
                  v-else-if="sortKey === 'net_payable' && sortOrder === 'desc'"
                  :size="16"
                  class="th-sort-icon"
                />
              </button>
            </th>

            <th v-if="isColVisible('status')">Status</th>

            <th v-if="isColVisible('payable_amount')" class="th-right">Gross Payable</th>
            <th v-if="isColVisible('withholding_amount')" class="th-right">Withholding</th>
            <th v-if="isColVisible('retention_amount')" class="th-right">Retention</th>
            <th v-if="isColVisible('ap_invoice_id')">AP Invoice Ref</th>
            <th v-if="isColVisible('posted_at')">Posted Date</th>
            <th v-if="isColVisible('state')">State</th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>

        <tbody>
          <tr v-if="paginatedRecords.length === 0">
            <td :colspan="visibleColCount + 2" class="empty-row-cell">
              <div class="empty-state-box">
                <Send :size="28" class="empty-state-icon" />
                <p class="empty-state-title">No AP handovers match your criteria</p>
                <p class="empty-state-sub">Adjust filters or prepare a handover from a cleared match.</p>
              </div>
            </td>
          </tr>

          <tr
            v-for="(row, _rowIdx) in paginatedRecords"
            :key="row.id"
            class="erp-row"
            :class="{ 'row-selected': selectedIds.includes(row.id) }"
            @click="router.push(`/procurement/ap-handovers/${row.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox
                  :modelValue="selectedIds.includes(row.id)"
                  :aria-label="`Select ${row.handover_number}`"
                  @update:modelValue="() => toggleSelectRow(row.id)"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('handover_number')" class="td-lead">
              <div class="lead-cell-wrap">

                <div class="lead-text-stack">
                  <span class="cell-primary-title tabular-nums">{{ row.handover_number }}</span>
                  <span class="cell-subtext tabular-nums">
                    {{ row.supplier_invoice_number }} · {{ row.match_number }}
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

            <td v-if="isColVisible('is_evidence_complete')">
              <BaseBadge :color="row.is_evidence_complete ? 'success' : 'warning'" size="sm">
                {{ row.is_evidence_complete ? 'Complete' : 'Incomplete' }}
              </BaseBadge>
            </td>

            <td v-if="isColVisible('due_date')">
              <span class="cell-tertiary-text tabular-nums">
                {{ row.due_date ? formatDisplayDate(row.due_date) : '—' }}
              </span>
            </td>

            <td v-if="isColVisible('net_payable')" class="td-right">
              <span class="cell-amount-text tabular-nums">
                <MoneyValue :value="formatCurrency(computeApNetPayable(row), row.currency_code)" />
              </span>
            </td>

            <td v-if="isColVisible('status')">
              <BaseBadge
                clickable
                :color="getApHandoverStatusBadgeColor(row.status)"
                size="sm"
                title="Click to change handover status"
                @click="handleOpenHandoverStatusTransition(row)"
              >
                {{ formatApHandoverStatusLabel(row.status) }}
              </BaseBadge>
            </td>

            <td v-if="isColVisible('payable_amount')" class="td-right">
              <span class="cell-tertiary-text tabular-nums">
                <MoneyValue :value="formatCurrency(row.payable_amount, row.currency_code)" />
              </span>
            </td>

            <td v-if="isColVisible('withholding_amount')" class="td-right">
              <span class="cell-tertiary-text tabular-nums">
                <MoneyValue :value="formatCurrency(row.withholding_amount, row.currency_code)" />
              </span>
            </td>

            <td v-if="isColVisible('retention_amount')" class="td-right">
              <span class="cell-tertiary-text tabular-nums">
                <MoneyValue :value="formatCurrency(row.retention_amount, row.currency_code)" />
              </span>
            </td>

            <td v-if="isColVisible('ap_invoice_id')">
              <span class="cell-tertiary-text tabular-nums">
                {{ row.ap_invoice_id ? `AP-${row.ap_invoice_id}` : 'Pending AMS' }}
              </span>
            </td>

            <td v-if="isColVisible('posted_at')">
              <span class="cell-tertiary-text tabular-nums">
                {{ row.posted_at ? formatDisplayDate(row.posted_at.slice(0, 10)) : '—' }}
              </span>
            </td>

            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenHandoverStateTransition(row)"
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
      :showDeactivate="false"
      :showDelete="true"
      @selectAll="selectAllFiltered"
      @clear="selectedIds = []"
      @close="selectedIds = []"
      @delete="handleBatchDelete"
    />

    <!-- Prepare AP Handover Modal -->
    <QuickCreateModal
      v-model:show="queueModalOpen"
      title="Prepare AP Handover"
      save-label="Create Handover Pack"
      :show-expand-button="false"
      width="md"
      @save="submitQueueHandover"
    >
      <div class="modal-stack">
        <BaseAlert
          v-if="eligibleMatchOptions.length === 0"
          type="subtle"
          status="info"
          title="No Cleared Matches Waiting"
          description="All Completed or Approved invoice matches without blocking exceptions already have an AP Handover pack."
        />
        <template v-else>
          <FormSelect
            v-model="queueForm.matchId"
            label="Eligible Invoice Match"
            :options="eligibleMatchOptions"
            placeholder="Select Match"
            :required="true"
            :teleport="true"
          />
          <FormTextarea
            v-model="queueForm.notes"
            label="Handover Notes (Optional)"
            :rows="3"
          />
        </template>
      </div>
    </QuickCreateModal>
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

.modal-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}
</style>
