<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  Receipt, CheckCircle2, Award, AlertCircle, Plus, MoreVertical, Eye, Edit2, Check, X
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
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { formatDisplayDate } from '../../utils/dateFormat';
import { currencyOptions, formatMoney } from './purchaseRequisitionData';
import {
  rfqsStore,
  supplierQuotationsStore,
  type SupplierQuotationRecord,
  quotationStatusOptions,
  incotermOptions,
  getRfqById,
  getSupplierForRfqSupplier,
  getSupplierLogoForRfqSupplier,
  getQuotationStatusLabel,
  getQuotationStatusColor,
  getIncotermLabel,
  getPaymentTermLabel
} from './sourcingData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenQuotationStatusTransition = (row: SupplierQuotationRecord) => {
  const reasonRequired = new Set(['non_responsive', 'rejected', 'superseded']);
  openStatusModal({
    entityType: 'Supplier Quotation',
    entityName: row.quotation_number,
    current: row.quotation_status_lookup_value_id,
    currentLabel: getQuotationStatusLabel(row.quotation_status_lookup_value_id),
    currentColor: getQuotationStatusColor(row.quotation_status_lookup_value_id),
    options: quotationStatusOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: opt.color,
      requiresReason: reasonRequired.has(opt.value),
      reasonLabel: `${opt.label} Reason`,
      reasonPlaceholder: `Explain why quotation ${row.quotation_number} is marked ${opt.label}...`
    })),
    onApply: (nextStatus, reason) => {
      row.quotation_status_lookup_value_id = nextStatus as SupplierQuotationRecord['quotation_status_lookup_value_id'];
      if (nextStatus === 'non_responsive') {
        row.non_responsive_reason = reason?.trim() || row.non_responsive_reason || '';
      } else if (nextStatus === 'rejected' && reason?.trim()) {
        row.notes = [row.notes, `Rejected: ${reason.trim()}`].filter(Boolean).join(' · ');
      } else if (['received', 'under_evaluation', 'shortlisted', 'negotiating'].includes(nextStatus)) {
        row.non_responsive_reason = '';
      }
      toast.success(
        `${row.quotation_number} status updated to ${getQuotationStatusLabel(row.quotation_status_lookup_value_id)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenQuotationStateTransition = (row: SupplierQuotationRecord) => {
  openStateModal({
    entityType: 'Supplier Quotation',
    entityName: row.quotation_number,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `${row.quotation_number} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Supplier Quotations' }];

const searchQuery = ref('');
const currentPage = ref(1);
const perPage = ref(10);
const currentSort = ref('quoted_at');
const sortOrder = ref<'asc' | 'desc'>('desc');

const filterRfq = ref('');
const filterStatus = ref('');
const filterIncoterm = ref('');
const filterCurrency = ref('');
const filterState = ref('');
const selectedIds = ref<number[]>([]);

const sortOptions: SortOption[] = [
  { key: 'quoted_at', label: 'Quoted Date' },
  { key: 'quotation_number', label: 'Quotation Number' },
  { key: 'grand_total', label: 'Grand Total' },
  { key: 'total_score', label: 'Evaluation Score' }
];

const tableColumns = ref<ColumnDef[]>([
  { key: 'quotation_number', label: 'Quotation', visible: true, sortable: true, hideable: false },
  { key: 'rfq', label: 'RFQ / Tender', visible: true, sortable: false },
  { key: 'quoted_at', label: 'Quoted Date', visible: true, sortable: true },
  { key: 'grand_total', label: 'Quoted Total', visible: true, sortable: true },
  { key: 'evaluated_total', label: 'Evaluated (ETB)', visible: true, sortable: false },
  { key: 'score', label: 'Score / Rank', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: false },
  { key: 'state', label: 'State', visible: false, sortable: false },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false },
  // Secondary columns in Column Hider
  { key: 'valid_until', label: 'Valid Until', visible: false, sortable: false },
  { key: 'incoterm', label: 'Incoterm', visible: false, sortable: false },
  { key: 'payment_term', label: 'Payment Term', visible: false, sortable: false },
  { key: 'lead_time', label: 'Lead Time', visible: false, sortable: false },
  { key: 'revision', label: 'Revision', visible: false, sortable: false }
]);

const isColVisible = (key: string) =>
  tableColumns.value.find((c) => c.key === key)?.visible !== false;

const handleToggleColumn = (key: string) => {
  const col = tableColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = col.visible === false;
};

// ─── Standalone Operational KPI Metrics (Directly on #FAFAFA Canvas) ─────────
const kpiTotal = computed(() => supplierQuotationsStore.value.length);
const kpiShortlisted = computed(
  () =>
    supplierQuotationsStore.value.filter((q) =>
      ['received', 'under_evaluation', 'shortlisted', 'negotiating'].includes(q.quotation_status_lookup_value_id)
    ).length
);
const kpiAwarded = computed(
  () =>
    supplierQuotationsStore.value.filter((q) =>
      ['awarded', 'partially_awarded'].includes(q.quotation_status_lookup_value_id)
    ).length
);
const kpiRejected = computed(
  () =>
    supplierQuotationsStore.value.filter((q) =>
      ['non_responsive', 'rejected', 'superseded', 'expired'].includes(q.quotation_status_lookup_value_id)
    ).length
);

const rfqFilterOptions = computed(() =>
  rfqsStore.value.map((r) => ({ value: String(r.id), label: `${r.rfq_number} — ${r.title}` }))
);

const activeFilterCount = computed(
  () => [filterRfq.value, filterStatus.value, filterIncoterm.value, filterCurrency.value, filterState.value].filter(Boolean).length
);

const resetFilters = () => {
  filterRfq.value = '';
  filterStatus.value = '';
  filterIncoterm.value = '';
  filterCurrency.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = supplierQuotationsStore.value.filter((item) => {
    if (q) {
      const rfqNo = getRfqById(item.rfq_id)?.rfq_number.toLowerCase() ?? '';
      const supplier = getSupplierForRfqSupplier(item.rfq_supplier_id).toLowerCase();
      const hay = `${item.quotation_number} ${item.supplier_reference ?? ''} ${rfqNo} ${supplier}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filterRfq.value && String(item.rfq_id) !== filterRfq.value) return false;
    if (filterStatus.value && item.quotation_status_lookup_value_id !== filterStatus.value) return false;
    if (filterIncoterm.value && item.incoterm_lookup_value_id !== filterIncoterm.value) return false;
    if (filterCurrency.value && item.currency_id !== filterCurrency.value) return false;
    if (filterState.value && item.state !== filterState.value) return false;
    return true;
  });

  return [...list].sort((a, b) => {
    let cmp = 0;
    if (currentSort.value === 'grand_total') cmp = a.grand_total - b.grand_total;
    else if (currentSort.value === 'total_score') cmp = (a.total_score ?? -1) - (b.total_score ?? -1);
    else if (currentSort.value === 'quotation_number') cmp = a.quotation_number.localeCompare(b.quotation_number);
    else cmp = a.quoted_at.localeCompare(b.quoted_at);
    return sortOrder.value === 'asc' ? cmp : -cmp;
  });
});

const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredItems.value.slice(start, start + perPage.value);
});

const allSelected = computed(
  () =>
    paginatedItems.value.length > 0 &&
    paginatedItems.value.every((r) => selectedIds.value.includes(r.id))
);
const isPartiallySelected = computed(() => selectedIds.value.length > 0 && !allSelected.value);

const toggleAll = (checked: boolean) => {
  selectedIds.value = checked ? paginatedItems.value.map((r) => r.id) : [];
};

const toggleRow = (id: number, checked: boolean) => {
  if (checked) {
    if (!selectedIds.value.includes(id)) selectedIds.value.push(id);
  } else {
    selectedIds.value = selectedIds.value.filter((x) => x !== id);
  }
};

const bulkSetState = async (state: 'active' | 'inactive') => {
  const count = selectedIds.value.length;
  if (count === 0) return;
  const single = count === 1 ? supplierQuotationsStore.value.find((q) => q.id === selectedIds.value[0]) : undefined;
  const ok = await (state === 'inactive' ? confirmDeactivate : confirmActivate)({
    entityType: count === 1 ? 'Supplier Quotation' : 'Supplier Quotations',
    entityName: single ? single.quotation_number : `${count} selected supplier quotations`,
    count
  });
  if (!ok) return;
  supplierQuotationsStore.value.forEach((item) => {
    if (selectedIds.value.includes(item.id)) item.state = state;
  });
  toast.success(`Updated ${count} quotation(s) to ${state}.`);
  selectedIds.value = [];
};

const bulkDelete = async () => {
  const count = selectedIds.value.length;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Supplier Quotation' : 'Supplier Quotations',
    entityName:
      count === 1
        ? supplierQuotationsStore.value.find((q) => q.id === selectedIds.value[0])?.quotation_number ?? '1 selected quotation'
        : `${count} selected supplier quotations`,
    count
  });
  if (!ok) return;
  supplierQuotationsStore.value = supplierQuotationsStore.value.filter((q) => !selectedIds.value.includes(q.id));
  selectedIds.value = [];
  toast.warning(`Removed ${count} quotation(s).`);
};

const getRowActions = (row: SupplierQuotationRecord): DropdownMenuItem[] => [
  {
    key: 'view',
    label: 'View',
    icon: Eye,
    onClick: () => router.push(`/procurement/quotations/${row.id}`)
  },
  {
    key: 'edit',
    label: 'Edit',
    icon: Edit2,
    onClick: () => router.push(`/procurement/quotations/${row.id}/edit`)
  },
  { key: 'div', divider: true },
  {
    key: 'toggle',
    label: row.state === 'active' ? 'Deactivate' : 'Activate',
    icon: row.state === 'active' ? X : Check,
    destructive: row.state === 'active',
    onClick: async () => {
      const nextState = row.state === 'active' ? 'inactive' : 'active';
      const ok = await (nextState === 'inactive' ? confirmDeactivate : confirmActivate)({
        entityType: 'Supplier Quotation',
        entityName: row.quotation_number
      });
      if (!ok) return;
      row.state = nextState;
      toast.info(`${row.quotation_number} marked ${row.state}.`);
    }
  }
];
</script>

<template>
  <div class="quotations-view">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Standalone Operational KPI Cards (Directly on #FAFAFA Canvas) -->
    <div class="kpi-grid-4">
      <MetricCard label="Total Quotations" :value="kpiTotal" subtext="All supplier offers logged" :icon="Receipt" :show-menu="false" />
      <MetricCard label="Active & Shortlisted" :value="kpiShortlisted" subtext="Received, evaluating or negotiating" :icon="CheckCircle2" :show-menu="false" />
      <MetricCard label="Awarded Offers" :value="kpiAwarded" subtext="Full or split award winners" :icon="Award" :show-menu="false" />
      <MetricCard label="Non-Responsive / Rejected" :value="kpiRejected" subtext="Disqualified, superseded or expired" :icon="AlertCircle" :show-menu="false" />
    </div>

    <AppDataTable
      title="Supplier Quotations"
      subtitle="Commercial offers, foreign-currency landed cost normalization, technical compliance, and panel scores across active RFQs and tenders."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search quotation..."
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
        <AppButton variant="primary" size="md" @click="router.push('/procurement/quotations/create')">
          <template #icon-left><Plus :size="16" /></template>
          Record Quotation
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect v-model="filterRfq" label="RFQ / Tender" placeholder="All RFQs" :options="[{ value: '', label: 'All RFQs' }, ...rfqFilterOptions]" clearable />
          <FormSelect v-model="filterStatus" label="Status" placeholder="All Statuses" :options="[{ value: '', label: 'All Statuses' }, ...quotationStatusOptions]" clearable />
          <FormSelect v-model="filterIncoterm" label="Incoterm" placeholder="All Incoterms" :options="[{ value: '', label: 'All Incoterms' }, ...incotermOptions]" clearable />
          <FormSelect v-model="filterCurrency" label="Currency" placeholder="All Currencies" :options="[{ value: '', label: 'All Currencies' }, ...currencyOptions]" clearable />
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
          <AppButton variant="secondary-gray" size="sm" @click="resetFilters">Reset Filters</AppButton>
        </div>
      </template>

      <table class="erp-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox
                    :model-value="allSelected"
                    :indeterminate="isPartiallySelected" size="sm"
                    @update:model-value="(v) => toggleAll(Boolean(v))"
                  >
                    <span class="sr-only">Select all quotations</span>
                  </FormCheckbox>
              </th>
              <th class="th-row-num">#</th>
              <th>
                <div class="th-name-content">

                  <span>Quotation</span>
                </div>
              </th>
              <th v-if="isColVisible('rfq')">RFQ / Tender</th>
              <th v-if="isColVisible('quoted_at')">Quoted Date</th>
              <th v-if="isColVisible('grand_total')" class="th-right">Quoted Total</th>
              <th v-if="isColVisible('evaluated_total')" class="th-right">Evaluated (ETB)</th>
              <th v-if="isColVisible('score')" class="th-right">Score / Rank</th>
              <th v-if="isColVisible('valid_until')">Valid Until</th>
              <th v-if="isColVisible('incoterm')">Incoterm</th>
              <th v-if="isColVisible('payment_term')">Payment Term</th>
              <th v-if="isColVisible('lead_time')">Lead Time</th>
              <th v-if="isColVisible('revision')">Revision</th>
              <th v-if="isColVisible('status')">Status</th>
              <th v-if="isColVisible('state')">State</th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="paginatedItems.length === 0">
              <td colspan="16" class="empty-cell">No supplier quotations match your search or filters.</td>
            </tr>
            <tr
              v-for="(row, _rowIdx) in paginatedItems"
              :key="row.id"
              class="erp-row"
              :class="{ 'row-selected': selectedIds.includes(row.id) }"
              @click="router.push(`/procurement/quotations/${row.id}`)"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox
                    :model-value="selectedIds.includes(row.id)" size="sm"
                    @update:model-value="(v) => toggleRow(row.id, Boolean(v))"
                  >
                    <span class="sr-only">Select {{ row.quotation_number }}</span>
                  </FormCheckbox>
              </td>
              <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
              <td>
                <div class="name-cell-content">
                  <BaseAvatar
                    :src="getSupplierLogoForRfqSupplier(row.rfq_supplier_id)"
                    :name="getSupplierForRfqSupplier(row.rfq_supplier_id)"
                    size="sm"
                    status="company"
                    :bordered="true"
                    :placeholder="!getSupplierLogoForRfqSupplier(row.rfq_supplier_id)"
                  />
                  <div class="cell-stack">
                    <span class="cell-primary">{{ row.quotation_number }}</span>
                    <span class="cell-sub">{{ getSupplierForRfqSupplier(row.rfq_supplier_id) }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible('rfq')">
                <span class="cell-muted">{{ getRfqById(row.rfq_id)?.rfq_number ?? `RFQ #${row.rfq_id}` }}</span>
              </td>
              <td v-if="isColVisible('quoted_at')">
                <span class="cell-muted">{{ formatDisplayDate(row.quoted_at) }}</span>
              </td>
              <td v-if="isColVisible('grand_total')" class="td-right">
                <span class="numeric-cell"><MoneyValue :value="formatMoney(row.grand_total, row.currency_id)" /></span>
              </td>
              <td v-if="isColVisible('evaluated_total')" class="td-right">
                <span class="numeric-cell"><MoneyValue :value="row.evaluated_total !== null ? formatMoney(row.evaluated_total, 'ETB') : '—'" /></span>
              </td>
              <td v-if="isColVisible('score')" class="td-right">
                <span class="numeric-cell">
                  {{ row.total_score !== null ? `${row.total_score.toFixed(1)} (#${row.rank ?? '—'})` : '—' }}
                </span>
              </td>
              <td v-if="isColVisible('valid_until')">
                <span class="cell-muted">{{ formatDisplayDate(row.valid_until) }}</span>
              </td>
              <td v-if="isColVisible('incoterm')">
                <span class="cell-muted">{{ getIncotermLabel(row.incoterm_lookup_value_id) }}</span>
              </td>
              <td v-if="isColVisible('payment_term')">
                <span class="cell-muted">{{ getPaymentTermLabel(row.payment_term_id) }}</span>
              </td>
              <td v-if="isColVisible('lead_time')">
                <span class="cell-muted">{{ row.lead_time_days !== null ? `${row.lead_time_days} days` : '—' }}</span>
              </td>
              <td v-if="isColVisible('revision')">
                <span class="cell-muted">Rev {{ row.revision_number }}</span>
              </td>
              <td v-if="isColVisible('status')">
                <BaseBadge
                  clickable
                  :color="getQuotationStatusColor(row.quotation_status_lookup_value_id)"
                  size="sm"
                  title="Click to change quotation status"
                  @click="handleOpenQuotationStatusTransition(row)"
                >
                  {{ getQuotationStatusLabel(row.quotation_status_lookup_value_id) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('state')">
                <BaseBadge
                  clickable
                  :color="row.state === 'active' ? 'success' : 'gray'"
                  size="sm"
                  title="Click to change record state"
                  @click="handleOpenQuotationStateTransition(row)"
                >
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td class="td-actions" @click.stop>
                <BaseDropdownMenu :items="getRowActions(row)" minWidth="185px">
                  <template #trigger="{ toggle }">
                    <button type="button" class="btn-action-dots" title="Actions" @click.stop="toggle">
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
      v-if="selectedIds.length > 0"
      :selectedCount="selectedIds.length"
      :totalCount="filteredItems.length"
      :showChangeStatus="false"
      :showDuplicate="false"
      :showEdit="false"
      @selectAll="() => (selectedIds = filteredItems.map((r) => r.id))"
      @deactivate="bulkSetState('inactive')"
      @delete="bulkDelete"
      @clear="selectedIds = []"
    />
  </div>
</template>

<style scoped>
.quotations-view {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.kpi-grid-4 {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.filter-panel-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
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

.erp-table th {
  padding: 12px 16px;
  text-align: left;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table td {
  padding: 14px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.erp-row {
  cursor: pointer;
}

.erp-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-row:last-child td {
  border-bottom: none;
}

.th-name-content,
.name-cell-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.th-right,
.td-right {
  text-align: left;
}

.th-actions,
.td-actions {
  width: 64px;
  text-align: center;
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-muted {
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.numeric-cell {
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.empty-cell {
  padding: 36px 24px;
  text-align: center;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-sm, 13px);
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

@media (max-width: 1024px) {
  .kpi-grid-4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .kpi-grid-4,
  .filter-panel-grid {
    grid-template-columns: 1fr;
  }
}
</style>
