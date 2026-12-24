<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  ClipboardList, CheckCircle2, Clock, Banknote,
  Plus, MoreVertical, Eye, Edit2, GitBranch,
  Trash2, Check, X
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { formatDisplayDateRange } from '../../utils/dateFormat';

import {
  procurementPlansStore,
  procurementPlanVersionsStore,
  procurementPlanLinesStore,
  type ProcurementPlanRecord,
  type PlanPeriodType,
  type PlanStatus,
  planPeriodTypeOptions,
  planStatusOptions,
  fiscalYearOptions,
  unitOptions,
  generatePlanNumber,
  getPlanPeriodTypeLabel,
  getPlanStatusLabel,
  getPlanStatusBadgeColor,
  getCurrentPlanVersion,
  getPlanTotalEstimatedAmount,
  formatCurrencyETB
} from './procurementPlanData';

const router = useRouter();
const { toast } = useToast();
const { openStateModal, openStatusModal } = useStatusTransitionModal();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Procurement Plans' }];

// ─── Table State ──────────────────────────────────────────────────────────────
const searchQuery = ref('');
const currentPage = ref(1);
const perPage = ref(10);
const currentSort = ref('plan_number');
const sortOrder = ref<'asc' | 'desc'>('asc');

const filterPeriodType = ref('');
const filterStatus = ref('');
const filterUnitId = ref('');

const selectedIds = ref<number[]>([]);

const sortOptions: SortOption[] = [
  { key: 'plan_number', label: 'Plan Number' },
  { key: 'name', label: 'Plan Name' },
  { key: 'period_start', label: 'Period Start' },
  { key: 'estimated_total', label: 'Planned Amount' }
];

const tableColumns = ref<ColumnDef[]>([
  { key: 'plan_number', label: 'Plan', visible: true, sortable: true, hideable: false },
  { key: 'period_type', label: 'Period Type', visible: true, sortable: false },
  { key: 'period_window', label: 'Coverage Window', visible: true, sortable: true },
  { key: 'procurement_unit', label: 'Procurement Unit', visible: true, sortable: false },
  { key: 'current_version', label: 'Version', visible: true, sortable: false },
  { key: 'estimated_total', label: 'Planned Budget', visible: true, sortable: true },
  { key: 'plan_status', label: 'Plan Status', visible: true, sortable: false },
  { key: 'state', label: 'State', visible: false, sortable: false },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false },
  // Secondary columns (hidden by default in Column Hider):
  { key: 'entity_name', label: 'Entity', visible: false, sortable: false },
  { key: 'fiscal_year', label: 'Fiscal Year', visible: false, sortable: false },
  { key: 'budget_id', label: 'Budget', visible: false, sortable: false }
]);

const isColumnVisible = (key: string) =>
  tableColumns.value.find((c) => c.key === key)?.visible !== false;

const handleToggleColumn = (key: string) => {
  const col = tableColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) {
    col.visible = !col.visible;
  }
};

// ─── Metrics ──────────────────────────────────────────────────────────────────
const totalPlansCount = computed(() => procurementPlansStore.value.length);
const approvedPlansCount = computed(
  () =>
    procurementPlansStore.value.filter((p) => p.plan_status_lookup_value_id === 'approved').length
);
const inReviewPlansCount = computed(
  () =>
    procurementPlansStore.value.filter((p) =>
      ['draft', 'submitted', 'returned', 'revised'].includes(p.plan_status_lookup_value_id)
    ).length
);
const totalPlannedBudget = computed(() =>
  procurementPlansStore.value.reduce((sum, p) => sum + getPlanTotalEstimatedAmount(p.id), 0)
);

// ─── Filtering & Sorting ──────────────────────────────────────────────────────
const activeFilterCount = computed(() => {
  let count = 0;
  if (filterPeriodType.value) count += 1;
  if (filterStatus.value) count += 1;
  if (filterUnitId.value) count += 1;
  return count;
});

const resetFilters = () => {
  filterPeriodType.value = '';
  filterStatus.value = '';
  filterUnitId.value = '';
  searchQuery.value = '';
  currentPage.value = 1;
};

const filteredPlans = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  let rows = procurementPlansStore.value.filter((p) => {
    if (filterPeriodType.value && p.period_type_lookup_value_id !== filterPeriodType.value) {
      return false;
    }
    if (filterStatus.value && p.plan_status_lookup_value_id !== filterStatus.value) {
      return false;
    }
    if (filterUnitId.value) {
      if (filterUnitId.value === 'whole_entity' && p.procurement_unit_id !== null) return false;
      if (
        filterUnitId.value !== 'whole_entity' &&
        String(p.procurement_unit_id ?? '') !== filterUnitId.value
      ) {
        return false;
      }
    }
    if (!q) return true;
    return (
      p.plan_number.toLowerCase().includes(q) ||
      p.name.toLowerCase().includes(q) ||
      p.procurement_unit_name.toLowerCase().includes(q) ||
      p.fiscal_year_id.toLowerCase().includes(q)
    );
  });

  rows = rows.slice().sort((a, b) => {
    let cmp = 0;
    if (currentSort.value === 'estimated_total') {
      cmp = getPlanTotalEstimatedAmount(a.id) - getPlanTotalEstimatedAmount(b.id);
    } else if (currentSort.value === 'period_start') {
      cmp = a.period_start.localeCompare(b.period_start);
    } else if (currentSort.value === 'name') {
      cmp = a.name.localeCompare(b.name);
    } else {
      cmp = a.plan_number.localeCompare(b.plan_number);
    }
    return sortOrder.value === 'asc' ? cmp : -cmp;
  });

  return rows;
});

const paginatedPlans = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredPlans.value.slice(start, start + perPage.value);
});

// ─── Selection ────────────────────────────────────────────────────────────────
const isAllPageSelected = computed(() => {
  if (paginatedPlans.value.length === 0) return false;
  return paginatedPlans.value.every((p) => selectedIds.value.includes(p.id));
});

const toggleSelectAllPage = (checked: boolean) => {
  if (checked) {
    const merged = new Set([...selectedIds.value, ...paginatedPlans.value.map((p) => p.id)]);
    selectedIds.value = Array.from(merged);
  } else {
    const pageSet = new Set(paginatedPlans.value.map((p) => p.id));
    selectedIds.value = selectedIds.value.filter((id) => !pageSet.has(id));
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
  selectedIds.value = filteredPlans.value.map((p) => p.id);
};

// ─── Actions ──────────────────────────────────────────────────────────────────
const showQuickModal = ref(false);
const quickForm = ref({
  name: '',
  period_type_lookup_value_id: 'annual' as PlanPeriodType,
  fiscal_year_id: '',
  period_start: '',
  period_end: ''
});
const quickErrors = ref<{
  name?: string;
  fiscal_year_id?: string; period_start?: string;
  period_end?: string;
}>({});

const openQuickCreate = () => {
  quickForm.value = {
    name: '',
    period_type_lookup_value_id: 'annual',
    fiscal_year_id: '',
    period_start: '',
    period_end: ''
  };
  quickErrors.value = {};
  showQuickModal.value = true;
};

const handleSaveQuick = () => {
  quickErrors.value = {};
  if (!quickForm.value.name.trim()) {
    quickErrors.value.name = 'Plan Name is required.';
  }
  if (!quickForm.value.fiscal_year_id) {
    quickErrors.value.fiscal_year_id = 'Fiscal Year is required.';
  }
  if (!quickForm.value.period_start) {
    quickErrors.value.period_start = 'Period Start is required.';
  }
  if (!quickForm.value.period_end) {
    quickErrors.value.period_end = 'Period End is required.';
  } else if (
    quickForm.value.period_start &&
    quickForm.value.period_end < quickForm.value.period_start
  ) {
    quickErrors.value.period_end = 'Period End must be on or after Period Start.';
  }

  if (Object.keys(quickErrors.value).length > 0) {
    toast.error('Please fill in all required fields.');
    return;
  }

  const nextPlanId = Math.max(0, ...procurementPlansStore.value.map((p) => p.id)) + 1;
  const planNumber = generatePlanNumber(procurementPlansStore.value.map((p) => p.plan_number));
  const today = new Date().toISOString().split('T')[0];

  procurementPlansStore.value.unshift({
    id: nextPlanId,
    uuid: `pp-${nextPlanId}-quick`,
    plan_number: planNumber,
    name: quickForm.value.name.trim(),
    period_start: quickForm.value.period_start,
    period_end: quickForm.value.period_end,
    approved_at: null,
    notes: '',
    period_type_lookup_value_id: quickForm.value.period_type_lookup_value_id,
    procurement_unit_id: null,
    procurement_unit_name: 'Whole Entity (Shared)',
    tenant_id: 1,
    entity_id: 2,
    entity_name: 'Sheraton Ethiopia',
    currency_id: 'ETB',
    fiscal_year_id: quickForm.value.fiscal_year_id,
    budget_id: null,
    budget_name: 'No Linked Budget',
    document_id: `DOC-PP-${nextPlanId}`,
    plan_status_lookup_value_id: 'draft',
    user_id: 10,
    state: 'active'
  });

  const nextVerId = Math.max(0, ...procurementPlanVersionsStore.value.map((v) => v.id)) + 1;
  procurementPlanVersionsStore.value.push({
    id: nextVerId,
    uuid: `ppv-${nextVerId}-v0`,
    procurement_plan_id: nextPlanId,
    version_number: 0,
    reason: null,
    revised_at: today,
    superseded_at: null,
    document_id: `DOC-PP-${nextPlanId}-V0`,
    revised_by: 'Marta Tadesse',
    plan_version_status_lookup_value_id: 'submitted',
    user_id: 10,
    state: 'active'
  });

  showQuickModal.value = false;
  toast.success(`Procurement plan "${planNumber}" created.`);
};

const handleExpandFullForm = () => {
  showQuickModal.value = false;
  router.push({
    path: '/procurement/plans/create',
    query: {
      name: quickForm.value.name || undefined,
      period_type: quickForm.value.period_type_lookup_value_id || undefined,
      fiscal_year_id: quickForm.value.fiscal_year_id || undefined,
      period_start: quickForm.value.period_start || undefined,
      period_end: quickForm.value.period_end || undefined
    }
  });
};

const goToDetail = (plan: ProcurementPlanRecord) => {
  router.push(`/procurement/plans/${plan.id}`);
};

const goToEdit = (plan: ProcurementPlanRecord) => {
  router.push(`/procurement/plans/${plan.id}/edit`);
};

const goToRevise = (plan: ProcurementPlanRecord) => {
  router.push({ path: '/procurement/plans/create', query: { reviseId: String(plan.id) } });
};

const handleToggleState = async (plan: ProcurementPlanRecord) => {
  const nextState = plan.state === 'active' ? 'inactive' : 'active';
  const ok = await (nextState === 'inactive' ? confirmDeactivate : confirmActivate)({
    entityType: 'Procurement Plan',
    entityName: plan.plan_number
  });
  if (!ok) return;
  plan.state = nextState;
  toast.success(
    `${plan.plan_number} marked as ${plan.state === 'active' ? 'Active' : 'Inactive'}.`
  );
};

const handleDelete = async (plan: ProcurementPlanRecord) => {
  const ok = await confirmDelete({
    entityType: 'Procurement Plan',
    entityName: plan.plan_number
  });
  if (!ok) return;
  const versions = procurementPlanVersionsStore.value.filter(
    (v) => v.procurement_plan_id === plan.id
  );
  const versionIds = new Set(versions.map((v) => v.id));
  procurementPlanLinesStore.value = procurementPlanLinesStore.value.filter(
    (l) => !versionIds.has(l.procurement_plan_version_id)
  );
  procurementPlanVersionsStore.value = procurementPlanVersionsStore.value.filter(
    (v) => v.procurement_plan_id !== plan.id
  );
  procurementPlansStore.value = procurementPlansStore.value.filter((p) => p.id !== plan.id);
  selectedIds.value = selectedIds.value.filter((id) => id !== plan.id);
  toast.success(`Procurement plan "${plan.plan_number}" deleted.`);
};

const handleBulkChangeStatus = (status: string) => {
  const set = new Set(selectedIds.value);
  const mapped: PlanStatus =
    status === 'Approved'
      ? 'approved'
      : status === 'Rejected'
        ? 'rejected'
        : status === 'Locked'
          ? 'closed'
          : status === 'Expired'
            ? 'cancelled'
            : 'submitted';
  procurementPlansStore.value.forEach((p) => {
    if (set.has(p.id)) {
      p.plan_status_lookup_value_id = mapped;
      if (mapped === 'approved' && !p.approved_at) {
        p.approved_at = new Date().toISOString().slice(0, 16).replace('T', ' ');
      }
    }
  });
  toast.success(`${selectedIds.value.length} plan(s) updated to ${getPlanStatusLabel(mapped)}.`);
  selectedIds.value = [];
};

const handleBulkDeactivate = async () => {
  const count = selectedIds.value.length;
  if (count === 0) return;
  const single = count === 1 ? procurementPlansStore.value.find((p) => p.id === selectedIds.value[0]) : undefined;
  const ok = await confirmDeactivate({
    entityType: count === 1 ? 'Procurement Plan' : 'Procurement Plans',
    entityName: single ? single.plan_number : `${count} selected procurement plans`,
    count
  });
  if (!ok) return;
  const set = new Set(selectedIds.value);
  procurementPlansStore.value.forEach((p) => {
    if (set.has(p.id)) p.state = 'inactive';
  });
  toast.success(`${count} plan(s) set to Inactive.`);
  selectedIds.value = [];
};

const handleBulkDelete = async () => {
  const set = new Set(selectedIds.value);
  const count = set.size;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Procurement Plan' : 'Procurement Plans',
    entityName:
      count === 1
        ? procurementPlansStore.value.find((p) => p.id === selectedIds.value[0])?.plan_number ?? '1 selected plan'
        : `${count} selected procurement plans`,
    count
  });
  if (!ok) return;
  const versionIds = new Set(
    procurementPlanVersionsStore.value
      .filter((v) => set.has(v.procurement_plan_id))
      .map((v) => v.id)
  );
  procurementPlanLinesStore.value = procurementPlanLinesStore.value.filter(
    (l) => !versionIds.has(l.procurement_plan_version_id)
  );
  procurementPlanVersionsStore.value = procurementPlanVersionsStore.value.filter(
    (v) => !set.has(v.procurement_plan_id)
  );
  procurementPlansStore.value = procurementPlansStore.value.filter((p) => !set.has(p.id));
  toast.success(`${count} procurement plan(s) deleted.`);
  selectedIds.value = [];
};

const getPlanActionItems = (plan: ProcurementPlanRecord): DropdownMenuItem[] => {
  const isMutable = ['draft', 'returned'].includes(plan.plan_status_lookup_value_id);
  const canRevise = ['approved', 'revised'].includes(plan.plan_status_lookup_value_id);

  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => goToDetail(plan)
    }
  ];

  if (isMutable) {
    items.push({
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => goToEdit(plan)
    });
  }

  if (canRevise) {
    items.push({
      key: 'revise',
      label: 'Create Version',
      icon: GitBranch,
      onClick: () => goToRevise(plan)
    });
  }

  items.push(
    {
      key: 'toggle-state',
      label: plan.state === 'active' ? 'Deactivate' : 'Activate',
      icon: plan.state === 'inactive' ? Check : X,
      onClick: () => handleToggleState(plan)
    },
    { key: 'div', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      onClick: () => handleDelete(plan)
    }
  );

  return items;
};

const getFilterUnitOptions = computed(() => [
  { value: '', label: 'All Procurement Units' },
  { value: 'whole_entity', label: 'Whole Entity (Shared)' },
  ...unitOptions.filter((u) => u.value !== '')
]);
</script>

<template>
  <div class="procurement-plans-page">
    <!-- Breadcrumb on transparent canvas -->
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Top Summary KPI Cards -->
    <div class="metrics-grid">
      <MetricCard
        label="Total Procurement Plans"
        :value="totalPlansCount"
        subtext="Annual buying plans"
        :icon="ClipboardList"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Approved Plans"
        :value="approvedPlansCount"
        subtext="Active for drawdown"
        :icon="CheckCircle2"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Draft & In Review"
        :value="inReviewPlansCount"
        subtext="Pending submission"
        :icon="Clock"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Total Planned Value"
        :value="formatCurrencyETB(totalPlannedBudget)"
        subtext="Current plan estimates"
        :icon="Banknote"
        :trailing-icon="true"
        :show-menu="false"
      />
    </div>

    <!-- PROCUREMENT PLANS DIRECTORY -->
    <AppDataTable
      title="Procurement Plans"
      subtitle="Annual and periodic buying plans with versioned revisions, budget alignment, and requisition drawdown tracking."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search plan..."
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
      :totalEntries="filteredPlans.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="md" data-tour="plans-create-btn" @click="openQuickCreate">
          <template #icon-left><Plus :size="15" /></template>
          Create Procurement Plan
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterPeriodType"
            label="Period Type"
            :options="[{ value: '', label: 'All Period Types' }, ...planPeriodTypeOptions]"
            placeholder="Select Type"
            clearable
          />
          <FormSelect
            v-model="filterStatus"
            label="Plan Status"
            :options="[{ value: '', label: 'All Statuses' }, ...planStatusOptions]"
            placeholder="Select Status"
            clearable
          />
          <FormSelect
            v-model="filterUnitId"
            label="Procurement Unit"
            :options="getFilterUnitOptions"
            placeholder="Select Unit"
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
                  :modelValue="isAllPageSelected"
                  @update:modelValue="(v) => toggleSelectAllPage(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th class="th-lead">
              <div class="lead-cell-wrap">

                <span>Plan</span>
              </div>
            </th>
            <th v-if="isColumnVisible('period_type')">Period Type</th>
            <th v-if="isColumnVisible('period_window')">Coverage Window</th>
            <th v-if="isColumnVisible('procurement_unit')">Procurement Unit</th>
            <th v-if="isColumnVisible('current_version')">Current Version</th>
            <th v-if="isColumnVisible('estimated_total')" class="th-right">Planned Budget</th>
            <th v-if="isColumnVisible('plan_status')">Plan Status</th>
            <th v-if="isColumnVisible('state')">State</th>
            <th v-if="isColumnVisible('entity_name')">Entity</th>
            <th v-if="isColumnVisible('fiscal_year')">Fiscal Year</th>
            <th v-if="isColumnVisible('budget_id')">Budget</th>
            <th v-if="isColumnVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedPlans.length === 0">
            <td :colspan="9 + 2" class="empty-row-cell">
              <div class="empty-state-box">
                <ClipboardList :size="32" class="empty-state-icon" />
                <p class="empty-state-title">No procurement plans found</p>
                <p class="empty-state-sub">
                  Adjust your search or filters, or create a new annual/periodic procurement plan.
                </p>
              </div>
            </td>
          </tr>

          <tr
            v-for="(plan, _rowIdx) in paginatedPlans"
            :key="plan.id"
            class="erp-row"
            :class="{ 'row-selected': selectedIds.includes(plan.id) }"
            @click="goToDetail(plan)"
          >
            <!-- Lead Identity Column -->
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                  :modelValue="selectedIds.includes(plan.id)"
                  @update:modelValue="(v) => toggleSelectRow(plan.id, Boolean(v))"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <div class="lead-text-stack" @click="goToDetail(plan)">
                  <span class="cell-primary-title">{{ plan.name }}</span>
                  <span class="cell-subtext">{{ plan.plan_number }} • {{ plan.fiscal_year_id }}</span>
                </div>
              </div>
            </td>

            <td v-if="isColumnVisible('period_type')">
              <BaseBadge size="sm" color="blue">
                {{ getPlanPeriodTypeLabel(plan.period_type_lookup_value_id) }}
              </BaseBadge>
            </td>

            <td v-if="isColumnVisible('period_window')">
              <span class="cell-secondary-text">{{ formatDisplayDateRange(plan.period_start, plan.period_end) }}</span>
            </td>

            <td v-if="isColumnVisible('procurement_unit')">
              <span class="tertiary-plain-text">{{ plan.procurement_unit_name }}</span>
            </td>

            <td v-if="isColumnVisible('current_version')">
              <BaseBadge size="sm" color="indigo">
                v{{ getCurrentPlanVersion(plan.id)?.version_number ?? 0 }}
              </BaseBadge>
            </td>

            <td v-if="isColumnVisible('estimated_total')" class="td-right">
              <span class="cell-amount-text">
                <MoneyValue :value="formatCurrencyETB(getPlanTotalEstimatedAmount(plan.id), plan.currency_id)" />
              </span>
            </td>

            <td v-if="isColumnVisible('plan_status')">
              <BaseBadge
                size="sm"
                :color="getPlanStatusBadgeColor(plan.plan_status_lookup_value_id)"
                clickable
                @click="openStatusModal({
                  preset: 'approval',
                  entityType: 'Procurement Plan',
                  entityName: plan.plan_number,
                  current: plan.plan_status_lookup_value_id,
                  currentLabel: getPlanStatusLabel(plan.plan_status_lookup_value_id),
                  currentColor: getPlanStatusBadgeColor(plan.plan_status_lookup_value_id),
                  onApply: (next) => { plan.plan_status_lookup_value_id = next as any; }
                })"
              >
                {{ getPlanStatusLabel(plan.plan_status_lookup_value_id) }}
              </BaseBadge>
            </td>

            <td v-if="isColumnVisible('state')">
              <BaseBadge
                size="sm"
                :color="plan.state === 'active' ? 'success' : 'gray'"
                clickable
                @click="openStateModal({
                  entityType: 'Procurement Plan',
                  entityName: plan.plan_number,
                  current: plan.state,
                  onApply: (next) => { plan.state = next; }
                })"
              >
                {{ plan.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>

            <td v-if="isColumnVisible('entity_name')">
              <span class="tertiary-plain-text">{{ plan.entity_name }}</span>
            </td>

            <td v-if="isColumnVisible('fiscal_year')">
              <span class="tertiary-plain-text">{{ plan.fiscal_year_id }}</span>
            </td>

            <td v-if="isColumnVisible('budget_id')">
              <span class="tertiary-plain-text">{{ plan.budget_id || '—' }}</span>
            </td>

            <td v-if="isColumnVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getPlanActionItems(plan)" minWidth="200px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    title="Plan Actions"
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

    <!-- Floating Batch Action Bar -->
    <TableFloatingBar
      :show="selectedIds.length > 0"
      :selectedCount="selectedIds.length"
      :totalCount="filteredPlans.length"
      :showDuplicate="false"
      :showEdit="false"
      @selectAll="selectAllFiltered"
      @changeStatus="handleBulkChangeStatus"
      @deactivate="handleBulkDeactivate"
      @delete="handleBulkDelete"
      @clear="selectedIds = []"
    />

    <!-- QUICK CREATE MODAL (5 Essential Fields + Expand Full Form) -->
    <QuickCreateModal
      v-model:show="showQuickModal"
      title="Create Procurement Plan"
      :showExpandButton="true"
      saveLabel="Save"
      width="md"
      @save="handleSaveQuick"
      @expand="handleExpandFullForm"
    >
      <div class="quick-form-body">
        <FormInput
          v-model="quickForm.name"
          label="Plan Name"
          :error="quickErrors.name"
          required
        />

        <div class="modal-form-row">
          <FormSelect
            v-model="quickForm.period_type_lookup_value_id"
            label="Period Type"
            :options="planPeriodTypeOptions"
            placeholder="Select Type"
            required
          />
          <FormSelect
            v-model="quickForm.fiscal_year_id"
            :error="quickErrors.fiscal_year_id"
            label="Fiscal Year"
            :options="fiscalYearOptions"
            placeholder="Select Year"
            required
          />
        </div>

        <div class="modal-form-row">
          <FormInput
            v-model="quickForm.period_start"
            type="date"
            label="Period Start"
            :error="quickErrors.period_start"
            required
          />
          <FormInput
            v-model="quickForm.period_end"
            type="date"
            label="Period End"
            :error="quickErrors.period_end"
            required
          />
        </div>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.procurement-plans-page {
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
  grid-template-columns: repeat(3, 1fr);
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
}

.cell-primary-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-secondary-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.tertiary-plain-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-amount-text {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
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

.quick-form-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-form-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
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
</style>
