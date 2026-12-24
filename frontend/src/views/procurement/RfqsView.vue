<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Megaphone, Clock, CheckCircle2, Award, Plus, MoreVertical, Eye, Edit2, FilePlus2, Copy, Check, X
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormToggle from '../../components/common/forms/FormToggle.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { formatDisplayDate } from '../../utils/dateFormat';
import {
  purchaseMethodOptions,
  procurementUnitOptions,
  categoryOptions,
  getEntityLabel,
  getUnitLabel,
  getCategoryLabel,
  getMethodLabel,
  getBuyerLabel,
  formatMoney
} from './purchaseRequisitionData';
import {
  rfqsStore,
  type RfqRecord,
  rfqStatusOptions,
  getRfqStatusLabel,
  getRfqStatusColor,
  getRfqQuotations,
  getRfqSuppliers,
  getRfqTenderDetail,
  isTenderMethod
} from './sourcingData';

const router = useRouter();
const { toast } = useToast();
const { openStateModal, openStatusModal } = useStatusTransitionModal();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'RFQs & Tenders' }];

// ─── View (same records, drawn as cards or as a table) ──────────────────────
const viewMode = ref<'table' | 'cards'>('cards');

// ─── Table State ─────────────────────────────────────────────────────────────
const searchQuery = ref('');
const currentPage = ref(1);
const perPage = ref(10);
const currentSort = ref('closing_at');
const sortOrder = ref<'asc' | 'desc'>('desc');

const filterMethod = ref('');
const filterStatus = ref('');
const filterUnit = ref('');
const filterCategory = ref('');
const filterState = ref('');
const selectedIds = ref<number[]>([]);

const sortOptions: SortOption[] = [
  { key: 'closing_at', label: 'Closing Date' },
  { key: 'rfq_number', label: 'RFQ Number' },
  { key: 'title', label: 'Title' },
  { key: 'estimated_value', label: 'Estimated Value' }
];

const tableColumns = ref<ColumnDef[]>([
  { key: 'title', label: 'RFQ / Tender', visible: true, sortable: true, hideable: false },
  { key: 'method', label: 'Method', visible: true, sortable: false },
  { key: 'category', label: 'Category', visible: true, sortable: false },
  { key: 'closing_at', label: 'Closing Date', visible: true, sortable: true },
  { key: 'estimated_value', label: 'Estimated Value', visible: true, sortable: true },
  { key: 'responses', label: 'Responses', visible: true, sortable: false },
  { key: 'status', label: 'Status', visible: true, sortable: false },
  { key: 'state', label: 'State', visible: false, sortable: false },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false },
  // Secondary columns in Column Hider
  { key: 'unit', label: 'Procurement Unit', visible: false, sortable: false },
  { key: 'buyer', label: 'Buyer', visible: false, sortable: false },
  { key: 'min_quotes', label: 'Min Quotations', visible: false, sortable: false },
  { key: 'validity_days', label: 'Validity Days', visible: false, sortable: false },
  { key: 'is_public', label: 'Public Notice', visible: false, sortable: false }
]);

const isColVisible = (key: string) =>
  tableColumns.value.find((c) => c.key === key)?.visible !== false;

const handleToggleColumn = (key: string) => {
  const col = tableColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = col.visible === false;
};

// ─── Standalone Operational KPI Metrics (Directly on #FAFAFA Canvas) ─────────
const kpiTotal = computed(() => rfqsStore.value.length);
const kpiOpenIssued = computed(
  () => rfqsStore.value.filter((r) => ['issued', 'open'].includes(r.rfq_status_lookup_value_id)).length
);
const kpiUnderEvaluation = computed(
  () => rfqsStore.value.filter((r) => ['closed', 'under_evaluation'].includes(r.rfq_status_lookup_value_id)).length
);
const kpiAwarded = computed(
  () => rfqsStore.value.filter((r) => r.rfq_status_lookup_value_id === 'awarded').length
);
const kpiPctOpen = computed(() =>
  kpiTotal.value ? Math.round((kpiOpenIssued.value / kpiTotal.value) * 100) : 0
);
const kpiPctEvaluation = computed(() =>
  kpiTotal.value ? Math.round((kpiUnderEvaluation.value / kpiTotal.value) * 100) : 0
);
const kpiPctAwarded = computed(() =>
  kpiTotal.value ? Math.round((kpiAwarded.value / kpiTotal.value) * 100) : 0
);
const kpiActiveCount = computed(
  () => rfqsStore.value.filter((r) => r.state === 'active').length
);
const kpiEstimateCompact = computed(() => {
  const est = rfqsStore.value.reduce((s, r) => s + (Number(r.estimated_value) || 0), 0);
  return est >= 1_000_000 ? `ETB ${(est / 1_000_000).toFixed(1)}M est.` : `ETB ${Math.round(est / 1000)}K est.`;
});

const activeFilterCount = computed(() =>
  [filterMethod.value, filterStatus.value, filterUnit.value, filterCategory.value, filterState.value].filter(Boolean).length
);

const activeFilterChips = computed(() => {
  const chips: { key: string; label: string }[] = [];
  const add = (key: string, name: string, value: string, options: { value: unknown; label: string }[]) => {
    if (value) chips.push({ key, label: `${name}: ${options.find((o) => o.value === value)?.label ?? value}` });
  };
  add('method', 'Method', filterMethod.value, purchaseMethodOptions);
  add('status', 'Status', filterStatus.value, rfqStatusOptions);
  add('unit', 'Unit', filterUnit.value, procurementUnitOptions);
  add('category', 'Category', filterCategory.value, categoryOptions);
  add('state', 'State', filterState.value, [
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' }
  ]);
  return chips;
});

const removeFilter = (key: string) => {
  const refs = { method: filterMethod, status: filterStatus, unit: filterUnit, category: filterCategory, state: filterState };
  refs[key as keyof typeof refs].value = '';
};

// A narrower result set always starts again from page 1
watch([searchQuery, filterMethod, filterStatus, filterUnit, filterCategory, filterState], () => {
  currentPage.value = 1;
});

const resetFilters = () => {
  filterMethod.value = '';
  filterStatus.value = '';
  filterUnit.value = '';
  filterCategory.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = rfqsStore.value.filter((r) => {
    if (q) {
      const hay = [
        r.rfq_number,
        r.title,
        getMethodLabel(r.purchase_method_id),
        getCategoryLabel(r.procurement_category_id),
        getBuyerLabel(r.buyer_employee_id)
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filterMethod.value && r.purchase_method_id !== filterMethod.value) return false;
    if (filterStatus.value && r.rfq_status_lookup_value_id !== filterStatus.value) return false;
    if (filterUnit.value && r.procurement_unit_id !== filterUnit.value) return false;
    if (filterCategory.value && r.procurement_category_id !== filterCategory.value) return false;
    if (filterState.value && r.state !== filterState.value) return false;
    return true;
  });

  return [...list].sort((a, b) => {
    const dir = sortOrder.value === 'asc' ? 1 : -1;
    if (currentSort.value === 'estimated_value') return (a.estimated_value - b.estimated_value) * dir;
    if (currentSort.value === 'rfq_number') return a.rfq_number.localeCompare(b.rfq_number) * dir;
    if (currentSort.value === 'title') return a.title.localeCompare(b.title) * dir;
    return a.closing_at.localeCompare(b.closing_at) * dir;
  });
});

const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredItems.value.slice(start, start + perPage.value);
});

const isAllSelected = computed(
  () => paginatedItems.value.length > 0 && paginatedItems.value.every((r) => selectedIds.value.includes(r.id))
);
const isPartiallySelected = computed(
  () => selectedIds.value.length > 0 && !isAllSelected.value
);

const toggleSelectAll = (checked: boolean) => {
  selectedIds.value = checked ? paginatedItems.value.map((r) => r.id) : [];
};

const toggleSelectRow = (id: number) => {
  const idx = selectedIds.value.indexOf(id);
  if (idx >= 0) selectedIds.value.splice(idx, 1);
  else selectedIds.value.push(id);
};

const getResponseSummary = (rfqId: number) => {
  const quotes = getRfqQuotations(rfqId).length;
  const invited = getRfqSuppliers(rfqId).length;
  return `${quotes} / ${invited} bids`;
};

const getMethodSummary = (row: RfqRecord) => {
  const base = getMethodLabel(row.purchase_method_id);
  const td = getRfqTenderDetail(row.id);
  if (td?.is_two_envelope) return `${base} · Two-Envelope`;
  if (td?.is_sealed) return `${base} · Sealed Bid`;
  return base;
};

const getCardProgress = (row: RfqRecord) => {
  const s = row.rfq_status_lookup_value_id;
  const td = getRfqTenderDetail(row.id);
  const quotes = getRfqQuotations(row.id).filter(
    (q) => !['superseded', 'expired'].includes(q.quotation_status_lookup_value_id)
  ).length;
  const invited = getRfqSuppliers(row.id).length;
  const target = Math.max(invited, row.minimum_quotations, 1);
  const metMin = quotes >= row.minimum_quotations;
  const isPostBidding = ['closed', 'under_evaluation', 'awarded'].includes(s);
  const belowMinWarning = isPostBidding && !metMin && s !== 'awarded';

  let stepNum = 1;
  let stageLabel = 'Setup';
  let pct = 20;

  if (s === 'draft' || s === 'approved') {
    stepNum = 1;
    stageLabel = 'Setup';
    pct = 20;
  } else if (s === 'issued' || s === 'open') {
    stepNum = 2;
    stageLabel = 'Bidding';
    pct = 40;
  } else if (s === 'closed') {
    stepNum = 3;
    stageLabel = td?.is_sealed ? 'Bid Opening' : 'Verification';
    pct = 60;
  } else if (s === 'under_evaluation') {
    stepNum = 4;
    stageLabel = 'Evaluation';
    pct = 80;
  } else if (s === 'awarded') {
    stepNum = 5;
    stageLabel = 'Award';
    pct = 100;
  } else if (s === 'cancelled' || s === 'failed') {
    stepNum = 2;
    stageLabel = s === 'cancelled' ? 'Cancelled' : 'Failed';
    pct = 100;
  }

  const fillClass = 'fill-brand';

  const quotaNote = metMin
    ? `Min ${row.minimum_quotations} met`
    : belowMinWarning
      ? `Below min ${row.minimum_quotations}`
      : `Min ${row.minimum_quotations} required`;

  return {
    stepNum,
    stageLabel,
    pct,
    quotes,
    target,
    metMin,
    belowMinWarning,
    fillClass,
    quotaNote
  };
};

const isEditableRfq = (row: RfqRecord) =>
  ['draft', 'approved'].includes(row.rfq_status_lookup_value_id);

const canRecordQuoteForRfq = (row: RfqRecord) =>
  ['issued', 'open', 'closed'].includes(row.rfq_status_lookup_value_id);

const reissueRfq = (row: RfqRecord) => {
  router.push({ path: '/procurement/rfqs/create', query: { reissueFromId: String(row.id) } });
};

const toggleRowState = async (row: RfqRecord) => {
  const nextState = row.state === 'active' ? 'inactive' : 'active';
  const ok = await (nextState === 'inactive' ? confirmDeactivate : confirmActivate)({
    entityType: 'RFQ / Tender',
    entityName: `${row.rfq_number} — ${row.title}`
  });
  if (!ok) return;
  row.state = nextState;
  toast.info(`${row.rfq_number} marked ${row.state}.`);
};

const getRowActions = (row: RfqRecord): DropdownMenuItem[] => [
  {
    key: 'view',
    label: 'Open Sourcing Workspace',
    icon: Eye,
    onClick: () => router.push(`/procurement/rfqs/${row.id}`)
  },
  {
    key: 'edit',
    label: 'Edit RFQ / Tender',
    icon: Edit2,
    disabled: !isEditableRfq(row),
    onClick: () => router.push(`/procurement/rfqs/${row.id}/edit`)
  },
  {
    key: 'record-quote',
    label: 'Create Quotation',
    icon: FilePlus2,
    disabled: !canRecordQuoteForRfq(row),
    onClick: () => router.push({ path: '/procurement/quotations/create', query: { rfqId: String(row.id) } })
  },
  {
    key: 'reissue',
    label: 'Reissue Sourcing Round',
    icon: Copy,
    onClick: () => reissueRfq(row)
  },
  { key: 'div', divider: true },
  {
    key: 'state',
    label: row.state === 'active' ? 'Deactivate' : 'Activate',
    icon: row.state === 'active' ? X : Check,
    destructive: row.state === 'active',
    onClick: () => toggleRowState(row)
  }
];

const bulkDeactivate = async () => {
  const count = selectedIds.value.length;
  if (count === 0) return;
  const single = count === 1 ? rfqsStore.value.find((r) => r.id === selectedIds.value[0]) : undefined;
  const ok = await confirmDeactivate({
    entityType: count === 1 ? 'RFQ / Tender' : 'RFQs & Tenders',
    entityName: single ? `${single.rfq_number} — ${single.title}` : `${count} selected sourcing events`,
    count
  });
  if (!ok) return;
  const set = new Set(selectedIds.value);
  rfqsStore.value.forEach((r) => {
    if (set.has(r.id)) r.state = 'inactive';
  });
  toast.info(`Deactivated ${count} sourcing event(s).`);
  selectedIds.value = [];
};

const bulkDelete = async () => {
  const draftIds = rfqsStore.value
    .filter((r) => selectedIds.value.includes(r.id) && r.rfq_status_lookup_value_id === 'draft')
    .map((r) => r.id);
  if (draftIds.length === 0) {
    toast.error('Only draft RFQs / Tenders can be deleted.');
    return;
  }
  const ok = await confirmDelete({
    entityType: draftIds.length === 1 ? 'Draft RFQ / Tender' : 'Draft RFQs & Tenders',
    entityName:
      draftIds.length === 1
        ? rfqsStore.value.find((r) => r.id === draftIds[0])?.rfq_number ?? '1 draft sourcing event'
        : `${draftIds.length} draft sourcing events`,
    count: draftIds.length
  });
  if (!ok) return;
  const skipped = selectedIds.value.length - draftIds.length;
  const draftSet = new Set(draftIds);
  rfqsStore.value = rfqsStore.value.filter((r) => !draftSet.has(r.id));
  selectedIds.value = [];
  toast.info(
    skipped > 0
      ? `Removed ${draftIds.length} draft sourcing event(s). Skipped ${skipped} issued/active record(s).`
      : `Removed ${draftIds.length} draft sourcing event${draftIds.length === 1 ? '' : 's'}.`
  );
};
</script>

<template>
  <div class="sourcing-directory-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Operational KPI metrics -->
    <div class="metrics-grid">
      <MetricCard
        label="Total Events"
        :value="kpiTotal"
        :show-change="true"
        :change="`${kpiActiveCount} active`"
        direction="None"
        sentiment="Positive"
        :comparison="kpiEstimateCompact"
        :icon="Megaphone"
        :show-menu="false"
      />
      <MetricCard
        label="Open"
        :value="kpiOpenIssued"
        :show-change="true"
        :change="`${kpiPctOpen}%`"
        direction="None"
        sentiment="Warning"
        change-style="Text"
        comparison="accepting bids"
        :icon="Clock"
        :show-menu="false"
      />
      <MetricCard
        label="Evaluation"
        :value="kpiUnderEvaluation"
        :show-change="true"
        :change="`${kpiPctEvaluation}%`"
        direction="None"
        sentiment="Warning"
        change-style="Text"
        comparison="scoring & review"
        :icon="CheckCircle2"
        :show-menu="false"
      />
      <MetricCard
        label="Awarded"
        :value="kpiAwarded"
        :show-change="true"
        :change="`${kpiPctAwarded}%`"
        direction="Up"
        sentiment="Positive"
        change-style="Text"
        comparison="award completion"
        :icon="Award"
        :show-menu="false"
      />
    </div>

    <!-- One list: title, search, filter, sort and Create stay put; only the body changes with the view -->
    <AppDataTable
      v-model:view="viewMode"
      viewStorageKey="view:rfqs"
      title="RFQs &amp; Tenders"
      subtitle="Track sourcing events from setup and bidding through evaluation and award."
      searchPlaceholder="Search"
      v-model:searchQuery="searchQuery"
      :activeFilters="activeFilterChips"
      @removeFilter="removeFilter"
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      v-model:currentSort="currentSort"
      v-model:sortOrder="sortOrder"
      :showColumns="true"
      :columns="tableColumns"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
      :showFullscreen="true"
      :totalEntries="filteredItems.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :showPagination="true"
    >

      <template #header-extra>
        <AppButton variant="primary" size="md" data-tour="rfqs-create-btn" @click="router.push('/procurement/rfqs/create')">
          <template #icon-left><Plus :size="18" /></template>
          Create RFQ / Tender
        </AppButton>
      </template>

      <template #cards>
        <div v-if="paginatedItems.length === 0" class="cards-empty-state">
          <p class="empty-title">No sourcing events match your search or filters</p>
          <p class="empty-sub">Adjust your search or filters, or create a new RFQ / Tender.</p>
        </div>

        <div v-else class="rfq-cards-grid">
          <div
            v-for="row in paginatedItems"
            :key="row.id"
            class="rfq-card list-card"
            :class="{ 'is-selected': selectedIds.includes(row.id) }"
            @click="router.push(`/procurement/rfqs/${row.id}`)"
          >
            <!-- Card Header: Title + Status Badge on Left, 3-Dot Action Menu alone on Right -->
            <div class="rfq-card-header">
              <div class="rfq-card-select" @click.stop>
                <FormCheckbox
                  :model-value="selectedIds.includes(row.id)"
                  size="sm"
                  :aria-label="`Select ${row.rfq_number}`"
                  @update:model-value="() => toggleSelectRow(row.id)"
                />
              </div>

              <div class="rfq-card-title-block">
                <div class="rfq-card-title-row">
                  <h3 class="rfq-card-title">{{ row.title }}</h3>
                  <BaseBadge :color="getRfqStatusColor(row.rfq_status_lookup_value_id)" size="sm">
                    {{ getRfqStatusLabel(row.rfq_status_lookup_value_id) }}
                  </BaseBadge>
                </div>
                <span class="rfq-card-sub">
                  {{ row.rfq_number }} · {{ getMethodLabel(row.purchase_method_id) }}
                </span>
              </div>

              <div class="rfq-card-header-right" @click.stop>
                <BaseDropdownMenu :items="getRowActions(row)" minWidth="210px">
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-action-dots"
                      title="Actions"
                      @click.stop="toggle"
                    >
                      <MoreVertical :size="16" />
                    </button>
                  </template>
                </BaseDropdownMenu>
              </div>
            </div>

            <!-- Essential Fields Only (3 clean columns, no supplier list) -->
            <div class="rfq-card-info-grid">
              <div class="rfq-info-field">
                <span class="rfq-info-label">Closing Date</span>
                <span class="rfq-info-value">{{ formatDisplayDate(row.closing_at) }}</span>
              </div>
              <div class="rfq-info-field">
                <span class="rfq-info-label">Category</span>
                <span class="rfq-info-value">{{ getCategoryLabel(row.procurement_category_id) }}</span>
              </div>
              <div class="rfq-info-field">
                <span class="rfq-info-label">Estimate</span>
                <span class="rfq-info-value">{{ formatMoney(row.estimated_value, row.currency_id) }}</span>
              </div>
            </div>

            <!-- Single-Color Rounded Progress Bar (Primary Brand Blue Only) -->
            <div class="rfq-card-progress">
              <div class="progress-single-line">
                <span class="progress-stage-text">
                  {{ getCardProgress(row).stageLabel }}
                </span>
                <span class="progress-response-text">
                  {{ getCardProgress(row).pct }}%
                </span>
              </div>

              <div class="response-progress-track">
                <div
                  class="response-progress-fill fill-brand"
                  :style="{ width: `${getCardProgress(row).pct}%` }"
                />
              </div>
            </div>
          </div>
        </div>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterMethod"
            label="Purchase Method"
            placeholder="All Methods"
            :options="[{ value: '', label: 'All Methods' }, ...purchaseMethodOptions.filter((m) => ['RFQ', 'OPEN_TENDER', 'RESTRICTED_TENDER'].includes(m.value))]"
            clearable
          />
          <FormSelect
            v-model="filterStatus"
            label="Workflow Status"
            placeholder="All Statuses"
            :options="[{ value: '', label: 'All Statuses' }, ...rfqStatusOptions]"
            clearable
          />
          <FormSelect
            v-model="filterUnit"
            label="Procurement Unit"
            placeholder="All Units"
            :options="[{ value: '', label: 'All Units' }, ...procurementUnitOptions]"
            clearable
          />
          <FormSelect
            v-model="filterCategory"
            label="Category"
            placeholder="All Categories"
            :options="[{ value: '', label: 'All Categories' }, ...categoryOptions]"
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
          <AppButton variant="secondary-gray" size="md" @click="resetFilters">Reset Filters</AppButton>
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox
                  :model-value="isAllSelected"
                  :indeterminate="isPartiallySelected" size="sm"
                  @update:model-value="(v) => toggleSelectAll(Boolean(v))"
                >
                  <span class="sr-only">Select all RFQs</span>
                </FormCheckbox>
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('title')" class="th-lead">
              <div class="th-name-content">

                <span>RFQ / Tender</span>
              </div>
            </th>
            <th v-if="isColVisible('method')">Method</th>
            <th v-if="isColVisible('category')">Category</th>
            <th v-if="isColVisible('closing_at')">Closing Date</th>
            <th v-if="isColVisible('estimated_value')">Estimated Value</th>
            <th v-if="isColVisible('responses')">Responses</th>
            <th v-if="isColVisible('unit')">Procurement Unit</th>
            <th v-if="isColVisible('buyer')">Buyer</th>
            <th v-if="isColVisible('min_quotes')">Min Quotations</th>
            <th v-if="isColVisible('validity_days')">Validity Days</th>
            <th v-if="isColVisible('is_public')">Public Notice</th>
            <th v-if="isColVisible('status')">Status</th>
            <th v-if="isColVisible('state')">State</th>
            <th class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedItems.length === 0">
            <td colspan="16" class="empty-cell">No sourcing events match the active filters.</td>
          </tr>
          <tr
            v-for="(row, _rowIdx) in paginatedItems"
            :key="row.id"
            class="erp-row"
            :class="{ 'row-selected': selectedIds.includes(row.id) }"
            @click="router.push(`/procurement/rfqs/${row.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox
                  :model-value="selectedIds.includes(row.id)" size="sm"
                  @update:model-value="() => toggleSelectRow(row.id)"
                >
                  <span class="sr-only">Select {{ row.rfq_number }}</span>
                </FormCheckbox>
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('title')" class="td-lead">
              <div class="name-cell-content">

                <div class="name-cell-stack">
                  <span class="table-name-primary">{{ row.title }}</span>
                  <span class="table-code-subtext">{{ row.rfq_number }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('method')">
              <BaseBadge :color="isTenderMethod(row.purchase_method_id) ? 'indigo' : 'blue'" size="sm">
                {{ getMethodLabel(row.purchase_method_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('category')">
              <span class="cell-muted">{{ getCategoryLabel(row.procurement_category_id) }}</span>
            </td>
            <td v-if="isColVisible('closing_at')">
              <span class="cell-muted">{{ formatDisplayDate(row.closing_at) }}</span>
            </td>
            <td v-if="isColVisible('estimated_value')">
              <span class="cell-primary">{{ formatMoney(row.estimated_value, row.currency_id) }}</span>
            </td>
            <td v-if="isColVisible('responses')">
              <span class="cell-muted">{{ getResponseSummary(row.id) }}</span>
            </td>
            <td v-if="isColVisible('unit')">
              <span class="cell-muted">{{ getUnitLabel(row.procurement_unit_id) }}</span>
            </td>
            <td v-if="isColVisible('buyer')">
              <span class="cell-muted">{{ getBuyerLabel(row.buyer_employee_id) }}</span>
            </td>
            <td v-if="isColVisible('min_quotes')">
              <span class="cell-muted">{{ row.minimum_quotations }}</span>
            </td>
            <td v-if="isColVisible('validity_days')">
              <span class="cell-muted">{{ row.validity_days }} days</span>
            </td>
            <td v-if="isColVisible('is_public')" @click.stop>
              <FormToggle
                :model-value="row.is_public"
                size="sm"
                disabled
                :aria-label="`Public notice for ${row.rfq_number}`"
              />
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                :color="getRfqStatusColor(row.rfq_status_lookup_value_id)"
                size="sm"
                clickable
                @click="openStatusModal({
                  preset: 'sourcing',
                  entityType: 'RFQ / Tender',
                  entityName: row.rfq_number,
                  current: row.rfq_status_lookup_value_id,
                  currentLabel: getRfqStatusLabel(row.rfq_status_lookup_value_id),
                  currentColor: getRfqStatusColor(row.rfq_status_lookup_value_id),
                  onApply: (next) => { row.rfq_status_lookup_value_id = next as any; }
                })"
              >
                {{ getRfqStatusLabel(row.rfq_status_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                clickable
                @click="openStateModal({
                  entityType: 'RFQ / Tender',
                  entityName: row.rfq_number,
                  current: row.state,
                  onApply: (next) => { row.state = next; }
                })"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActions(row)" minWidth="210px">
                <template #trigger="{ toggle }">
                  <button type="button" class="btn-action-dots" title="Actions" @click.stop="toggle">
                    <MoreVertical :size="16" />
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
      :showMore="true"
      @selectAll="() => (selectedIds = filteredItems.map((r) => r.id))"
      @deactivate="bulkDeactivate"
      @delete="bulkDelete"
      @clear="() => (selectedIds = [])"
    />
  </div>
</template>

<style scoped>
.sourcing-directory-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

/* ── Card View (Progress Bar + Single Status Badge) ──────────────────────── */
.rfq-cards-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.rfq-card {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  cursor: pointer;
}

.rfq-card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.rfq-card-select {
  flex-shrink: 0;
}

.rfq-card-title-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  flex: 1;
}

.rfq-card-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex-wrap: wrap;
}

.rfq-card-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rfq-card-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rfq-card-header-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.rfq-card-info-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 16px;
}

.rfq-info-field {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.rfq-info-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
}

.rfq-info-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-variant-numeric: tabular-nums;
}

.rfq-card-progress {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding-top: 2px;
}

.progress-single-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.progress-stage-text {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.response-progress-track {
  width: 100%;
  height: 6px;
  border-radius: 9999px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
  overflow: hidden;
}

.response-progress-fill {
  height: 100%;
  border-radius: 9999px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  transition: width 0.25s ease;
}

.response-progress-fill.fill-brand {
  background-color: var(--alias-color-background-brand-blue, #0b529c);
}

.progress-response-text {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.progress-response-text.is-warning-text {
  color: var(--alias-color-icon-warning, #e17100);
  font-weight: 500;
}

.progress-response-text.is-success-text {
  color: var(--alias-color-icon-success, #009966);
  font-weight: 500;
}

.cards-empty-state {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 14px;
  padding: 48px 24px;
  text-align: center;
}

.empty-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-sub {
  margin: 6px 0 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.filter-panel-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 16px;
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
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding: 12px 20px;
  text-align: left;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
}

.erp-table td {
  padding: 14px 20px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
  font-size: var(--qmt-font-size-sm, 13px);
  white-space: nowrap;
}

.erp-row {
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.erp-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.th-name-content,
.name-cell-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.name-cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.table-name-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.table-code-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-primary {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
}

.cell-muted {
  color: var(--alias-color-text-secondary, #404040);
}

.th-actions,
.td-actions {
  width: 72px;
  text-align: center;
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
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.empty-cell {
  text-align: center;
  color: var(--alias-color-text-tertiary, #737373);
  padding: 40px 20px !important;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
}

@media (max-width: 1200px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .filter-panel-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .rfq-cards-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .rfq-card-info-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
