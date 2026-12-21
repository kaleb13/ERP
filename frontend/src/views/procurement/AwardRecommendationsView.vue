<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  Award, Clock, CheckCircle2, GitBranch, Plus, MoreVertical, Eye, Edit2, Check, X, Send, ShoppingCart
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
import { getSupplierLogoUrl } from './supplierData';
import { formatMoney } from './purchaseRequisitionData';
import {
  awardRecommendationsStore,
  type AwardRecommendationRecord,
  awardBasisOptions,
  awardStatusOptions,
  sourcingCommitteeOptions,
  getRfqById,
  getAwardBasisLabel,
  getAwardBasisColor,
  getAwardStatusLabel,
  getAwardStatusColor,
  getSourcingCommitteeLabel,
  computeAwardTotal,
  isSplitAward,
  getAwardSupplierSummary
} from './sourcingData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenAwardStatusTransition = (row: AwardRecommendationRecord) => {
  const reasonRequired = new Set(['returned', 'rejected', 'cancelled']);
  openStatusModal({
    entityType: 'Award Recommendation',
    entityName: row.recommendation_number,
    current: row.award_status_lookup_value_id,
    currentLabel: getAwardStatusLabel(row.award_status_lookup_value_id),
    currentColor: getAwardStatusColor(row.award_status_lookup_value_id),
    options: awardStatusOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: opt.color,
      requiresReason: reasonRequired.has(opt.value),
      reasonLabel: `${opt.label} Reason`,
      reasonPlaceholder: `Explain why award ${row.recommendation_number} is ${opt.label.toLowerCase()}...`
    })),
    onApply: (nextStatus, reason) => {
      row.award_status_lookup_value_id = nextStatus as AwardRecommendationRecord['award_status_lookup_value_id'];
      toast.success(
        `${row.recommendation_number} updated to ${getAwardStatusLabel(row.award_status_lookup_value_id)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenAwardStateTransition = (row: AwardRecommendationRecord) => {
  openStateModal({
    entityType: 'Award Recommendation',
    entityName: row.recommendation_number,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `${row.recommendation_number} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Award Recommendations' }];

const searchQuery = ref('');
const currentPage = ref(1);
const perPage = ref(10);
const currentSort = ref('recommended_at');
const sortOrder = ref<'asc' | 'desc'>('desc');

const filterBasis = ref('');
const filterStatus = ref('');
const filterCommittee = ref('');
const filterState = ref('');
const selectedIds = ref<number[]>([]);

const sortOptions: SortOption[] = [
  { key: 'recommended_at', label: 'Recommended Date' },
  { key: 'recommendation_number', label: 'Award Number' },
  { key: 'awarded_total', label: 'Awarded Total' }
];

const tableColumns = ref<ColumnDef[]>([
  { key: 'recommendation_number', label: 'Recommendation', visible: true, sortable: true, hideable: false },
  { key: 'supplier', label: 'Winning Supplier', visible: true, sortable: false },
  { key: 'award_basis', label: 'Award Basis', visible: true, sortable: false },
  { key: 'awarded_total', label: 'Awarded Total', visible: true, sortable: true },
  { key: 'recommended_at', label: 'Recommended Date', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: false },
  { key: 'state', label: 'State', visible: false, sortable: false },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false },
  // Secondary columns in Column Hider
  { key: 'committee', label: 'Review Committee', visible: false, sortable: false },
  { key: 'approved_at', label: 'Approved Date', visible: false, sortable: false },
  { key: 'allocation', label: 'Allocation Type', visible: false, sortable: false }
]);

const isColVisible = (key: string) =>
  tableColumns.value.find((c) => c.key === key)?.visible !== false;

const handleToggleColumn = (key: string) => {
  const col = tableColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = col.visible === false;
};

// ─── Standalone Operational KPI Metrics (Directly on #FAFAFA Canvas) ─────────
const kpiTotal = computed(() => awardRecommendationsStore.value.length);
const kpiPending = computed(
  () =>
    awardRecommendationsStore.value.filter((a) =>
      ['draft', 'submitted', 'returned'].includes(a.award_status_lookup_value_id)
    ).length
);
const kpiApproved = computed(
  () =>
    awardRecommendationsStore.value.filter((a) =>
      ['approved', 'converted'].includes(a.award_status_lookup_value_id)
    ).length
);
const kpiSplit = computed(
  () => awardRecommendationsStore.value.filter((a) => isSplitAward(a.id)).length
);

const activeFilterCount = computed(
  () => [filterBasis.value, filterStatus.value, filterCommittee.value, filterState.value].filter(Boolean).length
);

const resetFilters = () => {
  filterBasis.value = '';
  filterStatus.value = '';
  filterCommittee.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = awardRecommendationsStore.value.filter((a) => {
    if (q) {
      const rfqNo = getRfqById(a.rfq_id)?.rfq_number.toLowerCase() ?? '';
      const rfqTitle = getRfqById(a.rfq_id)?.title.toLowerCase() ?? '';
      const sup = getAwardSupplierSummary(a.id).toLowerCase();
      if (!`${a.recommendation_number} ${rfqNo} ${rfqTitle} ${sup}`.toLowerCase().includes(q)) return false;
    }
    if (filterBasis.value && a.award_basis_lookup_value_id !== filterBasis.value) return false;
    if (filterStatus.value && a.award_status_lookup_value_id !== filterStatus.value) return false;
    if (filterCommittee.value && (a.committee_id || '') !== filterCommittee.value) return false;
    if (filterState.value && a.state !== filterState.value) return false;
    return true;
  });

  return [...list].sort((a, b) => {
    let cmp = 0;
    if (currentSort.value === 'awarded_total') cmp = computeAwardTotal(a.id) - computeAwardTotal(b.id);
    else if (currentSort.value === 'recommendation_number')
      cmp = a.recommendation_number.localeCompare(b.recommendation_number);
    else cmp = a.recommended_at.localeCompare(b.recommended_at);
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
  const single = count === 1 ? awardRecommendationsStore.value.find((a) => a.id === selectedIds.value[0]) : undefined;
  const confirmFn = state === 'inactive' ? confirmDeactivate : confirmActivate;
  const ok = await confirmFn({
    entityType: count === 1 ? 'Award Recommendation' : 'Award Recommendations',
    entityName: single ? single.recommendation_number : `${count} selected award recommendations`,
    count
  });
  if (!ok) return;
  awardRecommendationsStore.value.forEach((a) => {
    if (selectedIds.value.includes(a.id)) a.state = state;
  });
  toast.success(`Updated ${count} award recommendation(s) to ${state}.`);
  selectedIds.value = [];
};

const bulkDelete = async () => {
  const count = selectedIds.value.length;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Award Recommendation' : 'Award Recommendations',
    entityName:
      count === 1
        ? awardRecommendationsStore.value.find((a) => a.id === selectedIds.value[0])?.recommendation_number ?? '1 selected recommendation'
        : `${count} selected award recommendations`,
    count
  });
  if (!ok) return;
  awardRecommendationsStore.value = awardRecommendationsStore.value.filter(
    (a) => !selectedIds.value.includes(a.id)
  );
  selectedIds.value = [];
  toast.warning(`Removed ${count} award recommendation(s).`);
};

const getRowActions = (row: AwardRecommendationRecord): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/procurement/awards/${row.id}`)
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: ['approved', 'converted'].includes(row.award_status_lookup_value_id),
      onClick: () => router.push(`/procurement/awards/${row.id}/edit`)
    }
  ];

  if (['draft', 'returned'].includes(row.award_status_lookup_value_id)) {
    items.push(
      { key: 'div-life', divider: true },
      {
        key: 'submit',
        label: 'Submit',
        icon: Send,
        onClick: () => {
          row.award_status_lookup_value_id = 'submitted';
          toast.success(`${row.recommendation_number} submitted for approval.`);
        }
      }
    );
  } else if (row.award_status_lookup_value_id === 'approved') {
    items.push(
      { key: 'div-life', divider: true },
      {
        key: 'convert-po',
        label: 'Convert to PO',
        icon: ShoppingCart,
        onClick: () => router.push(`/procurement/awards/${row.id}`)
      }
    );
  }

  items.push(
    { key: 'div', divider: true },
    {
      key: 'toggle',
      label: row.state === 'active' ? 'Deactivate' : 'Activate',
      icon: row.state === 'active' ? X : Check,
      destructive: row.state === 'active',
      onClick: async () => {
        const nextState = row.state === 'active' ? 'inactive' : 'active';
        const ok = await (nextState === 'inactive' ? confirmDeactivate : confirmActivate)({
          entityType: 'Award Recommendation',
          entityName: row.recommendation_number
        });
        if (!ok) return;
        row.state = nextState;
        toast.info(`${row.recommendation_number} marked ${row.state}.`);
      }
    }
  );
  return items;
};
</script>

<template>
  <div class="awards-view">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Standalone Operational KPI Cards (Directly on #FAFAFA Canvas) -->
    <div class="kpi-grid-4">
      <MetricCard label="Total Recommendations" :value="kpiTotal" subtext="Award decisions register" :icon="Award" :show-menu="false" />
      <MetricCard label="Pending Approval" :value="kpiPending" subtext="Draft, submitted or returned" :icon="Clock" :show-menu="false" />
      <MetricCard label="Approved & Converted" :value="kpiApproved" subtext="Authorized for PO issuance" :icon="CheckCircle2" :show-menu="false" />
      <MetricCard label="Split Awards" :value="kpiSplit" subtext="Multi-supplier line allocations" :icon="GitBranch" :show-menu="false" />
    </div>

    <AppDataTable
      title="Award Recommendations"
      subtitle="Committee-governed award decisions linking evaluated supplier quotations to single or split Purchase Orders."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search award..."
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
        <AppButton variant="primary" size="md" @click="router.push('/procurement/awards/create')">
          <template #icon-left><Plus :size="16" /></template>
          Create Award Recommendation
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect v-model="filterBasis" label="Award Basis" placeholder="All Bases" :options="[{ value: '', label: 'All Bases' }, ...awardBasisOptions]" clearable />
          <FormSelect v-model="filterStatus" label="Status" placeholder="All Statuses" :options="[{ value: '', label: 'All Statuses' }, ...awardStatusOptions]" clearable />
          <FormSelect
            v-model="filterCommittee"
            label="Review Committee"
            placeholder="All Committees"
            :options="[{ value: '', label: 'All Committees' }, ...sourcingCommitteeOptions]"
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
                    <span class="sr-only">Select all award recommendations</span>
                  </FormCheckbox>
              </th>
              <th class="th-row-num">#</th>
              <th>
                <div class="th-name-content">

                  <span>Recommendation</span>
                </div>
              </th>
              <th v-if="isColVisible('supplier')">Winning Supplier</th>
              <th v-if="isColVisible('award_basis')">Award Basis</th>
              <th v-if="isColVisible('awarded_total')" class="th-right">Awarded Total</th>
              <th v-if="isColVisible('recommended_at')">Recommended Date</th>
              <th v-if="isColVisible('committee')">Review Committee</th>
              <th v-if="isColVisible('approved_at')">Approved Date</th>
              <th v-if="isColVisible('allocation')">Allocation</th>
              <th v-if="isColVisible('status')">Status</th>
              <th v-if="isColVisible('state')">State</th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="paginatedItems.length === 0">
              <td colspan="13" class="empty-cell">No award recommendations match your search or filters.</td>
            </tr>
            <tr
              v-for="(row, _rowIdx) in paginatedItems"
              :key="row.id"
              class="erp-row"
              :class="{ 'row-selected': selectedIds.includes(row.id) }"
              @click="router.push(`/procurement/awards/${row.id}`)"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox
                    :model-value="selectedIds.includes(row.id)" size="sm"
                    @update:model-value="(v) => toggleRow(row.id, Boolean(v))"
                  >
                    <span class="sr-only">Select {{ row.recommendation_number }}</span>
                  </FormCheckbox>
              </td>
              <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
              <td>
                <div class="name-cell-content">

                  <div class="cell-stack">
                    <span class="cell-primary">{{ row.recommendation_number }}</span>
                    <span class="cell-sub">{{ getRfqById(row.rfq_id)?.rfq_number }} · {{ getRfqById(row.rfq_id)?.title }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible('supplier')">
                <div class="supplier-inline">
                  <BaseAvatar
                    :src="getSupplierLogoUrl(null, getAwardSupplierSummary(row.id))"
                    :name="getAwardSupplierSummary(row.id)"
                    size="xs"
                    status="company"
                    :bordered="true"
                    :placeholder="!getSupplierLogoUrl(null, getAwardSupplierSummary(row.id))"
                  />
                  <span class="cell-muted">{{ getAwardSupplierSummary(row.id) }}</span>
                </div>
              </td>
              <td v-if="isColVisible('award_basis')">
                <BaseBadge :color="getAwardBasisColor(row.award_basis_lookup_value_id)" size="sm">
                  {{ getAwardBasisLabel(row.award_basis_lookup_value_id) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('awarded_total')" class="td-right">
                <span class="numeric-cell"><MoneyValue :value="formatMoney(computeAwardTotal(row.id), row.currency_id)" /></span>
              </td>
              <td v-if="isColVisible('recommended_at')">
                <span class="cell-muted">{{ formatDisplayDate(row.recommended_at) }}</span>
              </td>
              <td v-if="isColVisible('committee')">
                <span class="cell-muted">{{ getSourcingCommitteeLabel(row.committee_id) }}</span>
              </td>
              <td v-if="isColVisible('approved_at')">
                <span class="cell-muted">{{ row.approved_at ? formatDisplayDate(row.approved_at) : '—' }}</span>
              </td>
              <td v-if="isColVisible('allocation')">
                <BaseBadge :color="isSplitAward(row.id) ? 'purple' : 'blue'" size="sm">
                  {{ isSplitAward(row.id) ? 'Split Award' : 'Single Award' }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('status')">
                <BaseBadge
                  clickable
                  :color="getAwardStatusColor(row.award_status_lookup_value_id)"
                  size="sm"
                  title="Click to change award status"
                  @click="handleOpenAwardStatusTransition(row)"
                >
                  {{ getAwardStatusLabel(row.award_status_lookup_value_id) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('state')">
                <BaseBadge
                  clickable
                  :color="row.state === 'active' ? 'success' : 'gray'"
                  size="sm"
                  title="Click to change record state"
                  @click="handleOpenAwardStateTransition(row)"
                >
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td class="td-actions" @click.stop>
                <BaseDropdownMenu :items="getRowActions(row)" minWidth="195px">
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
.awards-view {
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

.supplier-inline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 220px;
}
</style>
