<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  Eye,
  Edit2,
  CopyPlus,
  Check,
  X,
  Trash2,
  MoreVertical,
  FileText,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowUp,
  ArrowDown
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { formatDisplayDate } from '../../utils/dateFormat';
import { performancePeriodsStore } from './performancePeriodData';
import { getEmployeeRefById, getPeriodRefById } from './scorecardData';
import {
  performanceAgreementsStore,
  agreementStateOptions,
  getAgreementStateLabel,
  getAgreementStateColor,
  getScorecardRefById,
  getFormTemplateRefById,
  resolveAgreementDisplayTitle,
  resolveAgreementCounterpartyLabel,
  type PerformanceAgreementRecord
} from './performanceAgreementData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenAgreementStatusTransition = (row: PerformanceAgreementRecord) => {
  const reasonRequired = new Set(['declined', 'amended', 'void']);
  openStatusModal({
    entityType: 'Performance Agreement',
    entityName: `${resolveAgreementDisplayTitle(row)} (${row.code})`,
    current: row.agreement_state,
    currentLabel: getAgreementStateLabel(row.agreement_state),
    currentColor: getAgreementStateColor(row.agreement_state),
    options: agreementStateOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: getAgreementStateColor(opt.value),
      requiresReason: reasonRequired.has(opt.value),
      reasonLabel: `${opt.label} Reason`,
      reasonPlaceholder: `Enter reason for marking ${row.code} as ${opt.label}...`
    })),
    onApply: (nextStatus, reason) => {
      row.agreement_state = nextStatus as PerformanceAgreementRecord['agreement_state'];
      toast.success(
        `Agreement ${row.code} updated to ${getAgreementStateLabel(row.agreement_state)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenAgreementStateTransition = (row: PerformanceAgreementRecord) => {
  openStateModal({
    entityType: 'Performance Agreement',
    entityName: `${resolveAgreementDisplayTitle(row)} (${row.code})`,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `Agreement ${row.code} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Performance Agreements' }];

// ─── 4 Mandatory Operational KPI Cards (Bare on #FAFAFA Canvas) ──────────────
const kpiActiveAgreements = computed(
  () => performanceAgreementsStore.value.filter((a) => a.state === 'active').length
);

const kpiAwaitingSignatures = computed(
  () =>
    performanceAgreementsStore.value.filter(
      (a) =>
        a.state === 'active' &&
        ['awaiting_subject', 'awaiting_supervisor'].includes(a.agreement_state)
    ).length
);

const kpiSignedContracts = computed(
  () =>
    performanceAgreementsStore.value.filter(
      (a) => a.state === 'active' && a.agreement_state === 'signed'
    ).length
);

const kpiDeclinedOffers = computed(
  () =>
    performanceAgreementsStore.value.filter(
      (a) => a.state === 'active' && a.agreement_state === 'declined'
    ).length
);

// ─── Directory State ─────────────────────────────────────────────────────────
const searchQuery = ref('');
const filterPeriod = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('due_date');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

watch([searchQuery, filterPeriod, filterStatus, filterState], () => {
  currentPage.value = 1;
});

const columns = ref<ColumnDef[]>([
  { key: 'agreement', label: 'Agreement', visible: true, hideable: false },
  { key: 'scorecard', label: 'Scorecard', visible: true },
  { key: 'counterparty', label: 'Supervisor', visible: true },
  { key: 'period', label: 'Period', visible: true },
  { key: 'due_date', label: 'Due Date', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'subject_signed', label: 'Subject Signed', visible: false },
  { key: 'supervisor_signed', label: 'Supervisor Signed', visible: false },
  { key: 'template', label: 'Template', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'due_date', label: 'Due Date' },
  { key: 'code', label: 'Code' },
  { key: 'subject', label: 'Subject' },
  { key: 'status', label: 'Status' }
];

const toggleColumnSort = (key: string) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
};

const activeFilterCount = computed(
  () => [filterPeriod.value, filterStatus.value, filterState.value].filter(Boolean).length
);

const resetFilters = () => {
  filterPeriod.value = '';
  filterStatus.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const periodFilterOptions = computed(() =>
  performancePeriodsStore.value.map((p) => ({
    value: String(p.id),
    label: `${p.name} (${p.code})`
  }))
);

const filteredAgreements = computed(() => {
  let list = [...performanceAgreementsStore.value];

  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim();
    list = list.filter((a) => {
      const subjectName = getEmployeeRefById(a.subject_employee_id)?.name.toLowerCase() || '';
      const counterparty = resolveAgreementCounterpartyLabel(a).toLowerCase();
      const scCode = getScorecardRefById(a.scorecard_id)?.code.toLowerCase() || '';
      return (
        a.code.toLowerCase().includes(q) ||
        subjectName.includes(q) ||
        counterparty.includes(q) ||
        scCode.includes(q)
      );
    });
  }

  if (filterPeriod.value) {
    list = list.filter((a) => String(a.performance_period_id) === filterPeriod.value);
  }
  if (filterStatus.value) {
    list = list.filter((a) => a.agreement_state === filterStatus.value);
  }
  if (filterState.value) {
    list = list.filter((a) => a.state === filterState.value);
  }

  list.sort((a, b) => {
    const dir = sortOrder.value === 'asc' ? 1 : -1;
    if (sortKey.value === 'due_date') return a.due_date.localeCompare(b.due_date) * dir;
    if (sortKey.value === 'subject') {
      const nameA = getEmployeeRefById(a.subject_employee_id)?.name || '';
      const nameB = getEmployeeRefById(b.subject_employee_id)?.name || '';
      return nameA.localeCompare(nameB) * dir;
    }
    if (sortKey.value === 'status') {
      return a.agreement_state.localeCompare(b.agreement_state) * dir;
    }
    return a.code.localeCompare(b.code) * dir;
  });

  return list;
});

const paginatedAgreements = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredAgreements.value.slice(start, start + perPage.value);
});

const visibleColCount = computed(() => columns.value.filter((c) => c.visible !== false).length);

const isColVisible = (key: string) => {
  const c = columns.value.find((col) => col.key === key);
  return c ? c.visible !== false : true;
};

const handleToggleColumn = (key: string) => {
  const c = columns.value.find((col) => col.key === key);
  if (c && c.hideable !== false) c.visible = c.visible === false;
};

const isAllSelected = computed(
  () =>
    paginatedAgreements.value.length > 0 &&
    paginatedAgreements.value.every((a) => selectedRowIds.value.includes(a.id))
);

const isPartiallySelected = computed(
  () =>
    paginatedAgreements.value.some((a) => selectedRowIds.value.includes(a.id)) &&
    !isAllSelected.value
);

const toggleSelectAll = (checked: boolean) => {
  const ids = paginatedAgreements.value.map((a) => a.id);
  selectedRowIds.value = checked ? Array.from(new Set([...selectedRowIds.value, ...ids])) : [];
};

const selectAllFiltered = () => {
  selectedRowIds.value = filteredAgreements.value.map((a) => a.id);
};

const toggleSelectRow = (id: number) => {
  selectedRowIds.value = selectedRowIds.value.includes(id)
    ? selectedRowIds.value.filter((i) => i !== id)
    : [...selectedRowIds.value, id];
};

const isEditableAgreement = (a: PerformanceAgreementRecord) =>
  a.state === 'active' && a.agreement_state === 'draft';

const canAmendAgreement = (a: PerformanceAgreementRecord) =>
  a.state === 'active' && ['signed', 'declined'].includes(a.agreement_state);

const handleToggleState = async (a: PerformanceAgreementRecord) => {
  const ok =
    a.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Performance Agreement',
          entityName: `${resolveAgreementDisplayTitle(a)} (${a.code})`
        })
      : await confirmActivate({
          entityType: 'Performance Agreement',
          entityName: `${resolveAgreementDisplayTitle(a)} (${a.code})`
        });
  if (!ok) return;
  a.state = a.state === 'active' ? 'inactive' : 'active';
  if (a.state === 'inactive') {
    selectedRowIds.value = selectedRowIds.value.filter((id) => id !== a.id);
  }
  toast.success(`${a.code} marked as ${a.state === 'active' ? 'Active' : 'Inactive'}.`);
};

const handleDelete = async (a: PerformanceAgreementRecord) => {
  if (a.agreement_state !== 'draft') {
    toast.error('Only Draft performance agreements can be deleted.');
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Performance Agreement',
    entityName: `${resolveAgreementDisplayTitle(a)} (${a.code})`
  });
  if (!ok) return;
  performanceAgreementsStore.value = performanceAgreementsStore.value.filter(
    (item) => item.id !== a.id
  );
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== a.id);
  toast.success(`Deleted ${a.code}.`);
};

const handleBulkDeactivate = async () => {
  const targets = performanceAgreementsStore.value.filter((a) =>
    selectedRowIds.value.includes(a.id)
  );
  const blocked = targets.filter((a) => a.state === 'active' && a.agreement_state !== 'draft');
  if (blocked.length > 0) {
    toast.error('Issued or signed performance agreements cannot be deactivated.');
    return;
  }
  if (targets.length === 0) return;
  const ok = await confirmDeactivate({
    entityType: targets.length === 1 ? 'Performance Agreement' : 'Performance Agreements',
    entityName: targets.length === 1 ? targets[0].code : `${targets.length} selected agreements`,
    count: targets.length
  });
  if (!ok) return;
  const set = new Set(targets.map((t) => t.id));
  performanceAgreementsStore.value.forEach((item) => {
    if (set.has(item.id)) item.state = 'inactive';
  });
  selectedRowIds.value = [];
  toast.success(`Deactivated ${targets.length} agreement(s).`);
};

const handleBulkDelete = async () => {
  const targets = performanceAgreementsStore.value.filter((a) =>
    selectedRowIds.value.includes(a.id)
  );
  const nonDraft = targets.filter((a) => a.agreement_state !== 'draft');
  if (nonDraft.length > 0) {
    toast.error('Only Draft performance agreements can be deleted.');
    return;
  }
  if (targets.length === 0) return;
  const ok = await confirmDelete({
    entityType: targets.length === 1 ? 'Performance Agreement' : 'Performance Agreements',
    entityName: targets.length === 1 ? targets[0].code : `${targets.length} draft agreements`,
    count: targets.length
  });
  if (!ok) return;
  const delSet = new Set(targets.map((t) => t.id));
  performanceAgreementsStore.value = performanceAgreementsStore.value.filter(
    (item) => !delSet.has(item.id)
  );
  selectedRowIds.value = [];
  toast.success(`Deleted ${delSet.size} draft agreement(s).`);
};

const getRowActionItems = (a: PerformanceAgreementRecord): DropdownMenuItem[] => {
  const isActive = a.state === 'active';
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/pms/agreements/${a.id}`)
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: !isEditableAgreement(a),
      onClick: () => router.push(`/pms/agreements/${a.id}/edit`)
    }
  ];

  if (canAmendAgreement(a)) {
    items.push({
      key: 'amend',
      label: a.agreement_state === 'declined' ? 'Create Offer' : 'Amend',
      icon: CopyPlus,
      onClick: () => router.push(`/pms/agreements/create?amendId=${a.id}`)
    });
  }

  items.push(
    { key: 'div-state', divider: true },
    {
      key: 'toggle-state',
      label: isActive ? 'Deactivate' : 'Activate',
      icon: isActive ? X : Check,
      disabled: isActive && a.agreement_state !== 'draft',
      onClick: () => handleToggleState(a)
    },
    { key: 'div-delete', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: a.agreement_state !== 'draft',
      onClick: () => handleDelete(a)
    }
  );
  return items;
};
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- 4 Mandatory Operational KPI Cards (Bare on #FAFAFA Canvas) -->
    <div class="metrics-grid">
      <MetricCard
        label="Active Agreements"
        :value="kpiActiveAgreements"
        subtext="Contracts across active windows"
        :icon="FileText"
        :show-menu="false"
      />
      <MetricCard
        label="Awaiting Signature"
        :value="kpiAwaitingSignatures"
        subtext="Pending subject or supervisor sign-off"
        :icon="Clock"
        :show-menu="false"
      />
      <MetricCard
        label="Signed Contracts"
        :value="kpiSignedContracts"
        subtext="Counter-signed and executed"
        :icon="CheckCircle2"
        :show-menu="false"
      />
      <MetricCard
        label="Declined Offers"
        :value="kpiDeclinedOffers"
        subtext="Awaiting replacement offer"
        :icon="AlertTriangle"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Performance Agreements"
      subtitle="Signed bilateral performance commitments linking approved scorecards, execution approaches, and supervisor support."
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
        <AppButton variant="primary" size="md" @click="router.push('/pms/agreements/create')">
          <template #icon-left><Plus :size="15" /></template>
          Create Agreement
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterPeriod"
            label="Period"
            placeholder="Select Period"
            :options="[{ value: '', label: 'All Periods' }, ...periodFilterOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="Select Status"
            :options="[{ value: '', label: 'All Statuses' }, ...agreementStateOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterState"
            label="State"
            placeholder="Select State"
            :options="[
              { value: '', label: 'All States' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' }
            ]"
            :teleport="true"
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
                  :modelValue="isAllSelected"
                  :indeterminate="isPartiallySelected"
                  aria-label="Select all agreements"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('agreement')" class="th-lead">
              <div class="lead-cell-wrap">

                <button type="button" class="th-sort-btn" @click="toggleColumnSort('subject')">
                  <span>Agreement</span>
                  <ArrowUp v-if="sortKey === 'subject' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'subject' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </div>
            </th>
            <th v-if="isColVisible('scorecard')">Scorecard</th>
            <th v-if="isColVisible('counterparty')">Supervisor</th>
            <th v-if="isColVisible('period')">Period</th>
            <th v-if="isColVisible('due_date')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('due_date')">
                <span>Due Date</span>
                <ArrowUp v-if="sortKey === 'due_date' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'due_date' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('status')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('status')">
                <span>Status</span>
                <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('subject_signed')">Subject Signed</th>
            <th v-if="isColVisible('supervisor_signed')">Supervisor Signed</th>
            <th v-if="isColVisible('template')">Template</th>
            <th v-if="isColVisible('state')">State</th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedAgreements.length === 0">
            <td :colspan="visibleColCount + 2" class="empty-row-cell">
              <div class="empty-state-box">
                <FileText :size="30" class="empty-state-icon" />
                <p class="empty-state-title">No performance agreements found</p>
                <p class="empty-state-sub">
                  Adjust your search or filters, or create a new performance agreement.
                </p>
              </div>
            </td>
          </tr>

          <tr
            v-for="(row, _rowIdx) in paginatedAgreements"
            :key="row.id"
            class="erp-row"
            :class="{ 'row-selected': selectedRowIds.includes(row.id) }"
            @click="router.push(`/pms/agreements/${row.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                  :modelValue="selectedRowIds.includes(row.id)"
                  :aria-label="`Select ${row.code}`"
                  @update:modelValue="toggleSelectRow(row.id)"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('agreement')" class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <div class="lead-text-stack" @click="router.push(`/pms/agreements/${row.id}`)">
                  <span class="cell-primary-title">
                    {{ getEmployeeRefById(row.subject_employee_id)?.name || row.code }}
                  </span>
                  <span class="cell-subtext tabular-nums">{{ row.code }} · v{{ row.version }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('scorecard')">
              <span class="tertiary-plain-text tabular-nums">
                {{ getScorecardRefById(row.scorecard_id)?.code || '—' }}
              </span>
            </td>
            <td v-if="isColVisible('counterparty')">
              <span class="tertiary-plain-text">
                {{ resolveAgreementCounterpartyLabel(row) }}
              </span>
            </td>
            <td v-if="isColVisible('period')">
              <span class="tertiary-plain-text tabular-nums">
                {{ getPeriodRefById(row.performance_period_id)?.code || '—' }}
              </span>
            </td>
            <td v-if="isColVisible('due_date')">
              <span class="tertiary-plain-text">
                {{ formatDisplayDate(row.due_date) }}
              </span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                clickable
                :color="getAgreementStateColor(row.agreement_state)"
                size="sm"
                title="Click to change agreement status"
                @click="handleOpenAgreementStatusTransition(row)"
              >
                {{ getAgreementStateLabel(row.agreement_state) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('subject_signed')">
              <span class="tertiary-plain-text">
                {{ row.subject_signed_at ? formatDisplayDate(row.subject_signed_at) : '—' }}
              </span>
            </td>
            <td v-if="isColVisible('supervisor_signed')">
              <span class="tertiary-plain-text">
                {{ row.supervisor_signed_at ? formatDisplayDate(row.supervisor_signed_at) : '—' }}
              </span>
            </td>
            <td v-if="isColVisible('template')">
              <span class="tertiary-plain-text">
                {{ getFormTemplateRefById(row.performance_form_template_id)?.code || '—' }}
              </span>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenAgreementStateTransition(row)"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActionItems(row)" align="right" minWidth="204px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    title="Agreement actions"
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
      :showDeactivate="true"
      :showDelete="true"
      @selectAll="selectAllFiltered"
      @deactivate="handleBulkDeactivate"
      @delete="handleBulkDelete"
      @clear="selectedRowIds = []"
    />
  </div>
</template>

<style scoped>
.list-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.filter-panel-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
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

.erp-table thead th {
  height: 36px;
  padding: 8px 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  text-align: left;
  white-space: nowrap;
}

.erp-table thead th.th-lead {
  padding-left: 24px;
  min-width: 240px;
}

.erp-table thead th.th-actions {
  text-align: center;
  padding-right: 24px;
  width: 80px;
}

.th-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

.th-sort-icon {
  color: var(--alias-color-icon-secondary, #404040);
  flex-shrink: 0;
}

.erp-row {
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
  padding: 12px;
  vertical-align: middle;
  text-align: left;
}

.erp-table tbody td.td-lead {
  padding-left: 24px;
}

.erp-table tbody td.td-actions {
  text-align: center;
  padding-right: 24px;
}

.lead-cell-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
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
  font-weight: 500;
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.tertiary-plain-text {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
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

.empty-row-cell {
  padding: 48px 24px !important;
  text-align: center !important;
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
}

@media (max-width: 640px) {
  .metrics-grid,
  .filter-panel-grid {
    grid-template-columns: 1fr;
  }
}
</style>
