<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import BaseDropdownMenu from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import { useRouter, useRoute } from 'vue-router';
import {
  Plus, Check, X, AlertTriangle,
  Filter, Eye, CheckCircle2
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable from '../../components/common/tables/AppDataTable.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import { type ColumnDef } from '../../components/common/tables/BaseTable.vue';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal, type StatusTransitionOption } from '../../composables/useStatusTransitionModal';
import {
  clearanceItemsData,
  separationsData,
  CLEARANCE_STATE_MAP,
  SEPARATION_STATUS_MAP,
  updateClearanceState,
  addClearanceItem,
  type ClearanceItemState,
  type ClearanceItemRecord
} from './separationData';

const router = useRouter();
const route = useRoute();

// ─── Breadcrumb Navigation Standard (AGENTS.md Rule 3) ───
// Exact Sidebar Page Name Only: [Monitor] > Exit Clearance
const breadcrumbItems = [
  { label: 'Exit Clearance' }
];

// ─── Role-Adaptive View Switcher ───
const isAdminView = ref(true);

// ─── Active Tab Filter (UnderlineTabs Standard AGENTS.md Rule 1) ───
type ClearanceTabKey = 'all' | 'pending' | 'flagged' | 'cleared' | 'waived';
const activeTab = ref<ClearanceTabKey>('all');

const searchQuery = ref('');
const selectedDeptFilter = ref<string>('all');
const selectedSeparationFilter = ref<number | 'all'>('all');
const selectedRowIds = ref<number[]>([]);
const { toast } = useToast();
const { openStateModal, openStatusModal } = useStatusTransitionModal();

const clearanceStateOptions: StatusTransitionOption[] = [
  { value: 'pending', label: 'Pending', color: 'warning', description: 'Awaiting departmental check' },
  { value: 'cleared', label: 'Cleared', color: 'success', description: 'No outstanding dues or assets' },
  { value: 'flagged', label: 'Flagged (Deduction)', color: 'error', description: 'Report unreturned asset or deduction', requiresReason: true, reasonLabel: 'Flagged Item / Reason' },
  { value: 'waived', label: 'Waived', color: 'blue', description: 'Waived by authorized officer', requiresReason: true, reasonLabel: 'Waiver Reason' }
];

const handleOpenClearanceStatusTransition = (item: ClearanceItemRecord) => {
  openStatusModal({
    entityType: 'Exit Clearance',
    entityName: `${item.employee_name} (${item.department})`,
    current: item.clearance_state,
    options: clearanceStateOptions,
    onApply: (nextState, reason) => {
      updateClearanceState(item.id, nextState as ClearanceItemState, item.flagged_amount, reason || null);
      toast.success(
        `Clearance for ${item.employee_name} (${item.department}) updated to ${CLEARANCE_STATE_MAP[nextState as ClearanceItemState].label}.`
      );
    }
  });
};

const handleOpenClearanceRecordStateTransition = (item: ClearanceItemRecord) => {
  openStateModal({
    entityType: 'Exit Clearance Item',
    entityName: `${item.employee_name} (${item.department})`,
    current: item.state,
    onApply: (nextState, reason) => {
      item.state = nextState;
      toast.success(
        `Clearance item for ${item.employee_name} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const getClearanceStatusColor = (state: string): 'warning' | 'success' | 'error' | 'blue' | 'indigo' => {
  switch (state) {
    case 'cleared': return 'success';
    case 'pending': return 'warning';
    case 'flagged': return 'error';
    case 'waived': return 'blue';
    default: return 'indigo';
  }
};

const showToast = (msg: string) => {
  toast.success(msg);
};

// ─── Dedicated Clearance Creation Modal State (Rule 4: <= 5 Fields) ───
const isRegisterModalOpen = ref(false);
const registerForm = ref({
  separation_id: '',
  organization_unit_id: '',
  title: '',
  notes: ''
});

const currentFilteredSeparation = computed(() => {
  if (selectedSeparationFilter.value === 'all') return null;
  return separationsData.value.find(s => s.id === selectedSeparationFilter.value);
});

const approvedSeparationOptions = computed(() => {
  return separationsData.value
    .filter(s => s.separation_state !== 'draft' && s.separation_state !== 'cancelled')
    .map(s => ({
      value: String(s.id),
      label: `${s.code} • ${s.employee_name} (${s.employee_code}) - ${s.department}`
    }));
});

const clearingUnitOptions = [
  { value: '5', label: 'Information Technology' },
  { value: '4', label: 'Facilities & Hardware Assets' },
  { value: '2', label: 'Finance & Accounts' },
  { value: '1', label: 'Human Resources' },
  { value: '3', label: 'Plant Operations & Security' },
  { value: '6', label: 'Procurement & Logistics' }
];

const openRegisterModal = (preselectedSepId?: number) => {
  const sepId = preselectedSepId || (selectedSeparationFilter.value !== 'all' ? selectedSeparationFilter.value : undefined);
  registerForm.value = {
    separation_id: sepId ? String(sepId) : '',
    organization_unit_id: '',
    title: '',
    notes: ''
  };
  isRegisterModalOpen.value = true;
};

const handleSaveClearanceItem = () => {
  if (!registerForm.value.separation_id) {
    showToast('Please select an exit case.');
    return;
  }
  if (!registerForm.value.organization_unit_id) {
    toast.warning('Please select an organization unit.');
    return;
  }
  if (!registerForm.value.title.trim()) {
    showToast('Please enter a clearance task / asset title.');
    return;
  }

  const item = addClearanceItem({
    employee_separation_id: parseInt(registerForm.value.separation_id, 10),
    organization_unit_id: parseInt(registerForm.value.organization_unit_id, 10),
    title: registerForm.value.title.trim(),
    notes: registerForm.value.notes.trim() || null
  });

  if (item) {
    showToast(`Clearance item "${item.title}" registered for ${item.separation_code}.`);
    isRegisterModalOpen.value = false;
  }
};

onMounted(() => {
  if (route.query.separation_id) {
    selectedSeparationFilter.value = Number(route.query.separation_id);
    if (route.query.openRegister === 'true') {
      openRegisterModal(Number(route.query.separation_id));
    }
  }
});

// ─── Metric Cards Computed (AGENTS.md Rule 2 & Rule 21) ───
const metrics = computed(() => {
  const pending = clearanceItemsData.value.filter(c => c.clearance_state === 'pending').length;
  const flagged = clearanceItemsData.value.filter(c => c.clearance_state === 'flagged').length;
  const cleared = clearanceItemsData.value.filter(c => c.clearance_state === 'cleared').length;
  const totalFlaggedValue = clearanceItemsData.value
    .filter(c => c.clearance_state === 'flagged' && c.flagged_amount)
    .reduce((sum, c) => sum + (c.flagged_amount || 0), 0)
    .toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return {
    pending,
    flagged,
    cleared,
    totalFlaggedValue: `${totalFlaggedValue} ETB`
  };
});

// ─── Tabs Configuration ───
const underlineTabs = computed<BaseTabItem<ClearanceTabKey>[]>(() => [
  { id: 'all', label: 'All Items', count: clearanceItemsData.value.length },
  { id: 'pending', label: 'Pending Sign-off', count: clearanceItemsData.value.filter(c => c.clearance_state === 'pending').length, badgeVariant: 'warning' },
  { id: 'flagged', label: 'Flagged (Deduction)', count: clearanceItemsData.value.filter(c => c.clearance_state === 'flagged').length, badgeVariant: 'danger' },
  { id: 'cleared', label: 'Cleared', count: clearanceItemsData.value.filter(c => c.clearance_state === 'cleared').length, badgeVariant: 'success' },
  { id: 'waived', label: 'Waived', count: clearanceItemsData.value.filter(c => c.clearance_state === 'waived').length }
]);

// ─── Department Options for Filtering ───
const departmentFilterOptions = [
  { value: 'all', label: 'All Departments' },
  { value: 'Information Technology', label: 'Information Technology' },
  { value: 'Facilities & Hardware Assets', label: 'Facilities & Assets' },
  { value: 'Finance & Payroll', label: 'Finance & Payroll' },
  { value: 'Human Resources', label: 'Human Resources' },
  { value: 'Plant Operations & Security', label: 'Plant Operations' }
];

// ─── Filtered Dataset ───
const filteredItems = computed(() => {
  return clearanceItemsData.value.filter(item => {
    // Separation case filter
    if (selectedSeparationFilter.value !== 'all' && item.employee_separation_id !== selectedSeparationFilter.value) {
      return false;
    }

    // Tab filter
    if (activeTab.value !== 'all' && item.clearance_state !== activeTab.value) return false;

    // Dept filter
    if (selectedDeptFilter.value !== 'all' && item.organization_unit_name !== selectedDeptFilter.value) return false;

    // Search query
    if (searchQuery.value) {
      const q = searchQuery.value.toLowerCase();
      const matchTitle = item.title.toLowerCase().includes(q);
      const matchEmp = item.employee_name.toLowerCase().includes(q);
      const matchCode = item.separation_code.toLowerCase().includes(q);
      const matchDept = item.organization_unit_name.toLowerCase().includes(q);
      if (!matchTitle && !matchEmp && !matchCode && !matchDept) return false;
    }

    return true;
  });
});

// ─── Table Columns (AGENTS.md Rule 9: Atomic Columns) ───
const tableColumns = ref<ColumnDef[]>([
  { key: 'title', label: 'Clearance Item & Case', visible: true },
  { key: 'department', label: 'Clearing Unit', visible: true },
  { key: 'employee', label: 'Departing Employee', visible: true },
  { key: 'clearance_state', label: 'Clearance Status', visible: true },
  { key: 'flagged_amount', label: 'Flagged Deduction (ETB)', visible: true },
  { key: 'cleared_by', label: 'Cleared By', visible: true },
  { key: 'cleared_at', label: 'Clearance Date', visible: true },
  { key: 'state', label: 'State', visible: false }
]);

const handleToggleColumn = (colKey: string) => {
  const col = tableColumns.value.find(c => c.key === colKey);
  if (col) col.visible = !col.visible;
};

// ─── Universal Date Formatter (AGENTS.md Rule 22: MMM D, YYYY) ───
const formatDate = (dateStr?: string | null) => {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return dateStr;
  }
};

// ─── Multi-Selection Logic for Floating Bar (Rule 11) ───
const isAllSelected = computed(() => {
  return filteredItems.value.length > 0 && selectedRowIds.value.length === filteredItems.value.length;
});

const toggleSelectAll = () => {
  if (isAllSelected.value) {
    selectedRowIds.value = [];
  } else {
    selectedRowIds.value = filteredItems.value.map(i => i.id);
  }
};

const toggleSelectRow = (id: number) => {
  const idx = selectedRowIds.value.indexOf(id);
  if (idx > -1) {
    selectedRowIds.value.splice(idx, 1);
  } else {
    selectedRowIds.value.push(id);
  }
};

const handleBatchClear = () => {
  selectedRowIds.value.forEach(id => {
    updateClearanceState(id, 'cleared');
  });
  showToast(`${selectedRowIds.value.length} clearance items marked as cleared.`);
  selectedRowIds.value = [];
};

// ─── Item Level Action Handlers ───
const handleQuickClear = (item: ClearanceItemRecord) => {
  updateClearanceState(item.id, 'cleared');
  showToast(`Item "${item.title}" cleared successfully.`);
};

const handleQuickWaive = (item: ClearanceItemRecord) => {
  updateClearanceState(item.id, 'waived', null, 'Waived per management authorization.');
  showToast(`Item "${item.title}" waived.`);
};

// ─── Flag Modal State (For feeding Final Settlement Line deduction) ───
const isFlagModalOpen = ref(false);
const activeFlagItem = ref<ClearanceItemRecord | null>(null);
const flagForm = ref({
  amount: '' as number | '',
  reason: ''
});

const openFlagModal = (item: ClearanceItemRecord) => {
  activeFlagItem.value = item;
  flagForm.value = {
    amount: item.flagged_amount || '',
    reason: item.clearance_state === 'flagged' ? item.notes || '' : ''
  };
  isFlagModalOpen.value = true;
};

const handleSaveFlag = () => {
  if (!activeFlagItem.value) return;
  if (Number(flagForm.value.amount) <= 0) {
    showToast('Please specify a positive deduction amount.');
    return;
  }

  updateClearanceState(
    activeFlagItem.value.id, 
    'flagged', 
    Number(flagForm.value.amount), 
    flagForm.value.reason
  );

  isFlagModalOpen.value = false;
  showToast(`Flagged ${flagForm.value.amount.toLocaleString()} ETB deduction on ${activeFlagItem.value.separation_code}.`);
};

// ─── Interactive Action Dropdown (AGENTS.md Rule 8) ───
const activeActionMenuId = ref<number | null>(null);

const toggleActionMenu = (id: number) => {
  activeActionMenuId.value = activeActionMenuId.value === id ? null : id;
};

const closeActionMenus = () => {
  activeActionMenuId.value = null;
};

if (typeof window !== 'undefined') {
  window.addEventListener('click', closeActionMenus);
}

// ─── Clickable Metric Cards as Quick Filters ───
const handleMetricClick = (tabKey: ClearanceTabKey) => {
  if (activeTab.value === tabKey && tabKey !== 'all') {
    activeTab.value = 'all';
  } else {
    activeTab.value = tabKey;
  }
};

const currentPage = ref(1);
const perPage = ref(10);
watch(() => filteredItems.value.length, () => {
  currentPage.value = 1;
});
const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredItems.value.slice(start, start + perPage.value);
});
</script>

<template>
  <div class="page-container">
    <!-- Breadcrumb Standard (AGENTS.md Rule 3: Exact Sidebar Page Name Only) -->
    <div class="breadcrumb-header-row">
      <AppBreadcrumb :items="breadcrumbItems" />
    </div>

    <!-- Admin KPI Metrics Grid -->
    <div class="metrics-grid">
      <MetricCard
        label="Pending Clearance Items"
        :value="metrics.pending"
        subtext="Awaiting department handover sign-off"
        :showMenu="false"
      />
      <MetricCard
        label="Flagged for Deduction"
        :value="metrics.flagged"
        subtext="Unreturned assets & financial liabilities"
        :showMenu="false"
      />
      <MetricCard
        label="Total Flagged Value"
        :value="metrics.totalFlaggedValue"
        subtext="Total recoverable liabilities for settlement"
        :showMenu="false"
      />
      <MetricCard
        label="Cleared Handover Items"
        :value="metrics.cleared"
        subtext="Successfully verified & signed off"
        :showMenu="false"
      />
    </div>

    <!-- Primary Tab Group (AGENTS.md Single Tab Rule) -->
    <div class="tabs-toolbar-row">
      <BaseTabs
        v-model="activeTab"
        :tabs="underlineTabs"
        type="rounded"
      />
      
      <div class="dept-filter-box">
        <FormSelect
          v-model="selectedDeptFilter"
          label="Filter Department:"
          :options="departmentFilterOptions"
          placeholder="Select Department"
          clearable
          clear-value="all"
        />
      </div>
    </div>

    <!-- Active Separation Filter Banner -->
    <div v-if="selectedSeparationFilter !== 'all' && currentFilteredSeparation" class="sep-filter-banner">
      <div class="sep-filter-info">
        <span class="sep-filter-title">Filtered by Exit Case:</span>
        <span class="sep-filter-pill">{{ currentFilteredSeparation.code }}</span>
        <span class="sep-filter-emp">{{ currentFilteredSeparation.employee_name }} ({{ currentFilteredSeparation.employee_code }})</span>
        <span class="sep-filter-dept">• {{ currentFilteredSeparation.department }}</span>
      </div>
      <AppButton variant="outline" size="xs" @click="selectedSeparationFilter = 'all'">
        <template #icon-left><X :size="13" /></template>
        Show All Clearances
      </AppButton>
    </div>

    <!-- Master Single Table Card Standard (AGENTS.md Rule 10) -->
    <AppDataTable
      title="Exit Clearance"
      subtitle="Cross-departmental sign-off registry verifying property surrender, software access revocation, and financial settlement deductions."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search clearance item..."
      :columns="tableColumns"
      @toggleColumn="handleToggleColumn"
      :totalEntries="filteredItems.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :showPagination="true"
    >
      <!-- Action button inside AppDataTable header per Rule 10 -->
      <template #actions>
        <AppButton variant="primary" size="md" @click="openRegisterModal()">
  <template #icon-left><Plus :size="15" /></template>
  Create Clearance Item
</AppButton>
      </template>

      <!-- Canonical Table (AGENTS.md Rule 8, 9, 10) -->
      <template #default>
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox size="sm" :model-value="isAllSelected" @update:model-value="toggleSelectAll" aria-label="Select row" />
              </th>
              <th class="th-row-num">#</th>
              <th>Clearance Item &amp; Case</th>
              <th v-if="tableColumns.find(c => c.key === 'department')?.visible">Clearing Unit</th>
              <th v-if="tableColumns.find(c => c.key === 'employee')?.visible">Departing Employee</th>
              <th v-if="tableColumns.find(c => c.key === 'clearance_state')?.visible">Clearance Status</th>
              <th v-if="tableColumns.find(c => c.key === 'flagged_amount')?.visible">Flagged Deduction</th>
              <th v-if="tableColumns.find(c => c.key === 'cleared_by')?.visible">Cleared By</th>
              <th v-if="tableColumns.find(c => c.key === 'cleared_at')?.visible">Clearance Date</th>
              <th v-if="tableColumns.find(c => c.key === 'state')?.visible">State</th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="filteredItems.length === 0">
              <td colspan="10" class="td-empty">No clearance items matching criteria.</td>
            </tr>
            <tr 
              v-for="(item, _rowIdx) in paginatedItems" 
              :key="item.id"
              :class="{ 'row-selected': selectedRowIds.includes(item.id) }"
            >
              <td class="td-checkbox">
                <FormCheckbox size="sm" :model-value="selectedRowIds.includes(item.id)" @update:model-value="toggleSelectRow(item.id)" aria-label="Select row" />
              </td>
              <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>

              <!-- First Column: Item Name in Secondary #404040, Case Code in Tertiary #737373 -->
              <td class="td-primary-info">
                <span class="table-name-primary">{{ item.title }}</span>
                <span class="table-code-subtext">{{ item.separation_code }}</span>
              </td>

              <!-- Clearing Unit (Tertiary #737373, Zero decorative badge per Rule 6) -->
              <td v-if="tableColumns.find(c => c.key === 'department')?.visible" class="td-tertiary">
                {{ item.organization_unit_name }}
              </td>

              <!-- Departing Employee (Rule 8: Zero foreign avatars in middle columns!) -->
              <td v-if="tableColumns.find(c => c.key === 'employee')?.visible" class="td-tertiary">
                {{ item.employee_name }}
              </td>

              <!-- Clearance State Status Pill (Rule 6 & 9) -->
              <td v-if="tableColumns.find(c => c.key === 'clearance_state')?.visible" class="td-state" @click.stop>
                <BaseBadge
                  clickable
                  :color="getClearanceStatusColor(item.clearance_state)"
                  @click="handleOpenClearanceStatusTransition(item)"
                >
                  {{ CLEARANCE_STATE_MAP[item.clearance_state].label }}
                </BaseBadge>
              </td>

              <!-- Flagged Amount -->
              <td v-if="tableColumns.find(c => c.key === 'flagged_amount')?.visible" class="td-tertiary font-numeric">
                <span v-if="item.flagged_amount" class="text-danger">
                  {{ item.flagged_amount.toLocaleString('en-US', { minimumFractionDigits: 2 }) }} ETB
                </span>
                <span v-else>-</span>
              </td>

              <td v-if="tableColumns.find(c => c.key === 'cleared_by')?.visible" class="td-tertiary">
                {{ item.cleared_by_name || '-' }}
              </td>

              <td v-if="tableColumns.find(c => c.key === 'cleared_at')?.visible" class="td-tertiary">
                {{ formatDate(item.cleared_at) }}
              </td>

              <!-- State (Rule 9: Active / Inactive reserved for State) -->
              <td v-if="tableColumns.find(c => c.key === 'state')?.visible">
                <BaseBadge
                  clickable
                  :color="item.state === 'active' ? 'success' : 'gray'"
                  title="Click to change record state"
                  @click="handleOpenClearanceRecordStateTransition(item)"
                >
                  {{ item.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>

              <!-- Standardized 3-Dots Action Dropdown Menu (AGENTS.md Rule 8) -->
              <td class="td-actions" @click.stop>
                <BaseDropdownMenu
                  :items="[
                    ...((item.clearance_state !== 'cleared') ? [{ key: 'act-0', label: 'Sign-off & Clear', icon: Check, onClick: () => { activeActionMenuId = null; handleQuickClear(item); } }] : []),
                    ...((item.clearance_state !== 'flagged') ? [{ key: 'act-1', label: 'Flag for Deduction', icon: AlertTriangle, destructive: true, onClick: () => { activeActionMenuId = null; openFlagModal(item); } }] : []),
                    ...((item.clearance_state !== 'waived' && item.clearance_state !== 'cleared') ? [{ key: 'act-2', label: 'Waive Item', onClick: () => { activeActionMenuId = null; handleQuickWaive(item); } }] : []),
                    { key: 'act-3', label: 'View', icon: Eye, onClick: () => { activeActionMenuId = null; router.push(`/hr/separations/${item.employee_separation_id}`); } }
                  ]"
                  align="right"
                  minWidth="176px"
                >
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-action-dots"
                      aria-label="Actions"
                      @click.stop="toggle"
                    >
                      <MoreVertical :size="16" />
                    </button>
                  </template>
                </BaseDropdownMenu>
              </td>
            </tr>
          </tbody>
        </table>
      </template>
    </AppDataTable>

    <!-- Floating Batch Action Bar Standard (AGENTS.md Rule 11 & Rule 3) -->
    <TableFloatingBar
      :show="selectedRowIds.length > 0"
      :selectedCount="selectedRowIds.length"
      :totalCount="filteredItems.length"
      :showChangeStatus="false"
      :showDuplicate="false"
      :showEdit="false"
      :showDelete="false"
      @selectAll="toggleSelectAll"
      @close="selectedRowIds = []"
    >
      <template #custom-actions>
        <AppButton variant="primary" size="md" @click="handleBatchClear">
          <template #icon-left><CheckCircle2 :size="14" /></template>
          <span>Clear Selected Items</span>
        </AppButton>
      </template>
    </TableFloatingBar>

    <!-- Flag Item Modal (Feeding Final Settlement Deduction Line) -->
    <QuickCreateModal
      v-model:show="isFlagModalOpen"
      title="Flag Clearance Liability / Deduction"
      saveLabel="Save"
      :showExpandButton="false"
      @save="handleSaveFlag"
    >
      <div v-if="activeFlagItem" class="flag-modal-body">
        <div class="active-item-summary">
          <span class="summary-code">{{ activeFlagItem.separation_code }}</span>
          <h4 class="summary-title">{{ activeFlagItem.title }}</h4>
          <p class="summary-emp">{{ activeFlagItem.employee_name }} • {{ activeFlagItem.organization_unit_name }}</p>
        </div>

        <FormInput
          v-model="flagForm.amount"
          type="number"
          label="Recoverable Deduction Amount (ETB)"
          hint="This financial liability will automatically feed as a deduction line into the employee's Final Settlement calculation."
          required
        />
      </div>
    </QuickCreateModal>

    <!-- Register Clearance Item Modal (Rule 4: <= 5 Essential Fields) -->
    <QuickCreateModal
      v-model:show="isRegisterModalOpen"
      title="Create Clearance Item"
      subtitle="Register a departmental sign-off checkpoint or asset recovery task for an approved exit case."
      saveLabel="Save"
      :showExpandButton="false"
      @save="handleSaveClearanceItem"
    >
      <div class="register-clearance-body">
        <FormSelect
          v-model="registerForm.separation_id"
          label="Departing Staff / Exit Case"
          :options="approvedSeparationOptions"
          placeholder="Select"
          required
        />

        <FormSelect
          v-model="registerForm.organization_unit_id"
          label="Clearing Department"
          :options="clearingUnitOptions"
          placeholder="Select"
          required
        />

        <FormInput
          v-model="registerForm.title"
          label="Clearance Task / Asset Title"
          required
        />

        <FormTextarea
          v-model="registerForm.notes"
          label="Handover Instructions & Notes"
          :rows="2"
        />
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.page-container {
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
  min-height: 100vh;
}

.breadcrumb-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.role-switcher-badge {
  display: flex;
  align-items: center;
  gap: 8px;
}

.role-switcher-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.role-pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 12px;
  border-radius: 8px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: all 0.15s ease;
}

.role-pill-btn.is-active {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border-color: var(--alias-color-border-brand-subtle, #bddbfa);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.role-icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
}

.tabs-toolbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: -4px;
}

.dept-filter-box {
  display: flex;
  align-items: center;
  gap: 8px;
}

.dept-filter-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.dept-select {
  height: 32px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  outline: none;
}

.dept-select:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
}

/* ─── Table Cell Proportions (AGENTS.md Rule 8 & 9) ─── */
.erp-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--qmt-font-size-sm, 13px);
}

.erp-table th {
  height: 34px;
  padding: 8px 16px;
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  text-align: left;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-table td {
  height: 38px;
  padding: 8px 16px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.row-selected {
  background-color: var(--alias-color-background-primary, #fafafa) !important;
}

.th-checkbox, .td-checkbox {
  width: 38px;
  text-align: center;
}

.td-primary-info {
  display: flex;
  flex-direction: column;
}

.table-name-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.table-code-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.td-tertiary {
  color: var(--alias-color-text-secondary, #404040);
}

.font-numeric {
  font-variant-numeric: tabular-nums;
}

.text-danger {
  color: var(--alias-color-text-error, #c10007);
  font-weight: 600;
}

.action-dropdown-wrapper {
  position: relative;
  display: inline-block;
}

.btn-action-dots {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-action-dots:hover {
  color: var(--alias-color-text-brand-primary, #0b529c);
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  background-color: var(--alias-color-background-primary, #fafafa);
}

.action-popup-menu {
  position: absolute;
  right: 0;
  top: 32px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
  padding: 4px;
  z-index: 100;
  min-width: 170px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.popup-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  background: none;
  border: none;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  text-align: left;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.popup-item:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.popup-item.item-approve {
  color: var(--alias-color-text-success, #007a55);
}

.popup-item.item-approve:hover {
  background-color: var(--alias-color-background-success-surface, #ecfdf5);
}

.popup-item.item-danger {
  color: var(--alias-color-text-error, #c10007);
}

.popup-item.item-danger:hover {
  background-color: var(--alias-color-background-error-subtle, #ffe2e2);
}

.btn-floating-batch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 14px;
  border-radius: 6px;
  background-color: var(--alias-color-background-success-strong, #009966);
  color: #ffffff;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  border: none;
  cursor: pointer;
}

.flag-modal-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.active-item-summary {
  background-color: var(--alias-color-background-primary, #fafafa);
  padding: 12px 14px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.summary-code {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.summary-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 4px 0 2px;
}

.summary-emp {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 0;
}

.td-empty {
  text-align: center;
  padding: 36px 0;
  color: var(--alias-color-text-tertiary, #737373);
}

.btn-primary-register {
  height: 34px;
  padding: 0 16px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-primary-register:hover {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

/* ─── Separation Case Filter Banner ─── */
.sep-filter-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  border-radius: 8px;
  margin-bottom: 2px;
}

.sep-filter-info {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.sep-filter-title {
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.sep-filter-pill {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  background-color: var(--alias-color-background-brand-blue-subtle, #e1eefd);
  color: var(--alias-color-text-brand-primary, #0b529c);
  padding: 2px 8px;
  border-radius: 4px;
}

.sep-filter-emp {
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.sep-filter-dept {
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-xs, 11px);
}

.btn-clear-filter {
  background: transparent;
  border: 1px solid var(--alias-color-border-brand, #83bff6);
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-clear-filter:hover {
  background-color: var(--alias-color-background-brand-blue-subtle, #e1eefd);
  border-color: var(--alias-color-border-brand, #83bff6);
}

/* ─── Register Modal Body ─── */
.register-clearance-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.form-compact-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.form-compact-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.form-compact-textarea {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 8px 12px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  outline: none;
  font-family: inherit;
  resize: vertical;
}

.form-compact-textarea:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

.bulk-init-panel {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  margin-top: 4px;
}
</style>
