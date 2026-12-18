<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus, Search, CheckCircle2, Clock,
  Check, Award, Repeat, TrendingUp,
  MoreVertical, Eye
} from 'lucide-vue-next';;
import AppBreadcrumb from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import AppDataTable from '../../components/AppDataTable.vue';
import MetricCard from '../../components/MetricCard.vue';
import QuickCreateModal from '../../components/QuickCreateModal.vue';
import TableFloatingBar from '../../components/TableFloatingBar.vue';
import FormInput from '../../components/FormInput.vue';
import FormSelect, { type SelectOption } from '../../components/FormSelect.vue';
import FormCheckbox from '../../components/FormCheckbox.vue';
import { type ColumnDef } from '../../components/BaseTable.vue';
import BaseBadge from '../../components/BaseBadge.vue';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { formatDisplayDateRange } from '../../utils/dateFormat';

const router = useRouter();

// ─── Breadcrumb Navigation Standard (AGENTS.md Rule 3) ───
const breadcrumbItems = [
  { label: 'Leave Allocations' }
];

// ─── Schema-Aligned Datasets: LeaveAllocation [DIST] (Lines 1632–1661) ───
import { 
  allocationsData, 
  createAllocation,
  type LeaveAllocationRecord 
} from './leaveAllocationData';

const allocations = allocationsData;

// ─── Table Top Filters (Status Filter Dropdown) ───
const filterStatus = ref('all');
const statusFilterOptions: SelectOption[] = [
  { value: 'all', label: 'All Statuses' },
  { value: 'approved', label: 'Active Approved' },
  { value: 'pending', label: 'Pending Review' },
  { value: 'consumed', label: 'Consumed' },
  { value: 'draft', label: 'Draft' }
];

// ─── Filtering & Selection ───
const searchQuery = ref('');
const selectedRowIds = ref<number[]>([]);
const activeActionMenuId = ref<number | null>(null);
const { toast } = useToast();
const { openStatusModal } = useStatusTransitionModal();

const allocationStateOptions: Array<{
  value: LeaveAllocationRecord['allocation_state'];
  label: string;
  color: 'warning' | 'blue' | 'success' | 'error' | 'gray';
  requiresReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
}> = [
  { value: 'draft', label: 'Draft', color: 'warning' },
  { value: 'submitted', label: 'Submitted', color: 'blue' },
  { value: 'approved', label: 'Approved', color: 'success' },
  { value: 'consumed', label: 'Consumed', color: 'gray' },
  { value: 'rejected', label: 'Rejected', color: 'error', requiresReason: true, reasonLabel: 'Rejection Reason', reasonPlaceholder: 'Explain why this allocation is rejected...' }
];

const handleOpenAllocationStatusTransition = (item: LeaveAllocationRecord) => {
  const currentColor = item.allocation_state === 'approved' ? 'success' : item.allocation_state === 'rejected' ? 'error' : item.allocation_state === 'consumed' ? 'gray' : 'warning';
  openStatusModal({
    entityType: 'Leave Allocation',
    entityName: `${item.employee_name} (${item.code})`,
    current: item.allocation_state,
    currentLabel: item.allocation_state.charAt(0).toUpperCase() + item.allocation_state.slice(1),
    currentColor,
    options: allocationStateOptions,
    onApply: (nextStatus, reason) => {
      item.allocation_state = nextStatus as LeaveAllocationRecord['allocation_state'];
      toast.success(
        `${item.code} status updated to ${nextStatus.charAt(0).toUpperCase() + nextStatus.slice(1)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const showToast = (msg: string) => {
  toast.success(msg);
};

const filteredAllocations = computed(() => {
  return allocations.value.filter(item => {
    // Status filter
    if (filterStatus.value === 'approved' && item.allocation_state !== 'approved') return false;
    if (filterStatus.value === 'pending' && item.allocation_state !== 'submitted' && item.allocation_state !== 'draft') return false;
    if (filterStatus.value === 'consumed' && item.allocation_state !== 'consumed') return false;
    if (filterStatus.value === 'draft' && item.allocation_state !== 'draft') return false;

    // Search query
    if (searchQuery.value) {
      const q = searchQuery.value.toLowerCase().trim();
      const matchName = item.employee_name.toLowerCase().includes(q);
      const matchCode = item.employee_code.toLowerCase().includes(q);
      const matchAllocCode = item.code.toLowerCase().includes(q);
      const matchPosition = item.job_position.toLowerCase().includes(q);
      if (!matchName && !matchCode && !matchAllocCode && !matchPosition) return false;
    }

    return true;
  });
});

const isAllSelected = computed(() => {
  return (
    filteredAllocations.value.length > 0 &&
    filteredAllocations.value.every(r => selectedRowIds.value.includes(r.id))
  );
});

const handleToggleSelectAll = (checked: boolean) => {
  if (checked) {
    selectedRowIds.value = filteredAllocations.value.map(r => r.id);
  } else {
    selectedRowIds.value = [];
  }
};

const handleToggleRow = (id: number) => {
  const idx = selectedRowIds.value.indexOf(id);
  if (idx > -1) {
    selectedRowIds.value.splice(idx, 1);
  } else {
    selectedRowIds.value.push(id);
  }
};

// ─── Table Columns (Single Information Architecture per Rule 9) ───
const tableColumns = ref<ColumnDef[]>([
  { key: 'name', label: 'Name', visible: true, sortable: true },
  { key: 'leave_type', label: 'Leave Type', visible: true, sortable: true },
  { key: 'period', label: 'Fiscal Period', visible: true, sortable: true },
  { key: 'allocated_days', label: 'Base Allocated', visible: true, sortable: true },
  { key: 'carried_forward', label: 'Carried Forward', visible: true, sortable: true },
  { key: 'total_entitled', label: 'Total Entitled', visible: true, sortable: true },
  { key: 'available', label: 'Available', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false }
]);

const handleToggleColumn = (colKey: string | { key: string; visible: boolean }) => {
  const k = typeof colKey === 'string' ? colKey : colKey.key;
  const col = tableColumns.value.find(c => c.key === k);
  if (col) col.visible = typeof colKey === 'string' ? !col.visible : colKey.visible;
};

const isColVisible = (key: string) => {
  const col = tableColumns.value.find(c => c.key === key);
  return col ? col.visible !== false : true;
};

// ─── Quick Create Modal State & Handlers (Figma 7009:113927) ───
const isCreateModalOpen = ref(false);
const createForm = ref<{
  employee_id: number | '';
  leave_type_id: number | '';
  period_start: string;
  period_end: string;
  allocated_days: number | '';
  carried_forward_days: number | '';
}>({
  employee_id: '',
  leave_type_id: '',
  period_start: '',
  period_end: '',
  allocated_days: '',
  carried_forward_days: 0
});

const employeeOptions: SelectOption[] = [
  { value: 14, label: 'Abebe Kebede (EMP 0014 • Senior Cashier)' },
  { value: 22, label: 'Almaz Kebede (EMP 0124 • Senior Accountant)' },
  { value: 31, label: 'Dawit Yohannes (EMP 0031 • Logistics Officer)' },
  { value: 44, label: 'Kassahun Belay (EMP 0044 • Branch Head)' },
  { value: 7, label: 'Marta Tadesse (EMP 0007 • Branch Manager)' }
];

const leaveTypeOptions: SelectOption[] = [
  { value: 1, label: 'Annual Leave' },
  { value: 2, label: 'Sick Leave' }
];

const computedTotalEntitled = computed(() => {
  return Number(createForm.value.allocated_days || 0) + Number(createForm.value.carried_forward_days || 0);
});

const openCreateModal = () => {
  isCreateModalOpen.value = true;
};

const closeCreateModal = () => {
  isCreateModalOpen.value = false;
  createForm.value = {
    employee_id: '',
    leave_type_id: '',
    period_start: '',
    period_end: '',
    allocated_days: '',
    carried_forward_days: 0
  };
};

const handleSubmitQuickCreate = () => {
  if (!createForm.value.employee_id || !createForm.value.leave_type_id || !createForm.value.period_start || !createForm.value.allocated_days) {
    toast.warning('Please fill in Employee, Leave Type, Fiscal Period Start, and Base Allocated Days.');
    return;
  }
  const newRow = createAllocation({
    employee_id: Number(createForm.value.employee_id),
    leave_type_id: Number(createForm.value.leave_type_id),
    period_start: createForm.value.period_start,
    period_end: createForm.value.period_end || createForm.value.period_start,
    allocated_days: Number(createForm.value.allocated_days),
    carried_forward_days: Number(createForm.value.carried_forward_days || 0),
    notes: 'Manual annual quota grant from quick create modal.',
    isDraft: false
  });

  showToast(`Leave allocation ${newRow.code} granted successfully.`);
  closeCreateModal();
};

const handleExpandToFull = () => {
  isCreateModalOpen.value = false;
  router.push({
    path: '/hr/leave-allocations/create',
    query: {
      employee_id: createForm.value.employee_id ? String(createForm.value.employee_id) : undefined,
      leave_type_id: createForm.value.leave_type_id ? String(createForm.value.leave_type_id) : undefined,
      period_start: createForm.value.period_start || undefined,
      period_end: createForm.value.period_end || undefined,
      allocated_days: createForm.value.allocated_days !== '' ? String(createForm.value.allocated_days) : undefined,
      carried_forward_days: String(createForm.value.carried_forward_days || 0)
    }
  });
};

const formatDateRange = (start: string, end: string) => {
  return formatDisplayDateRange(start, end);
};

const currentPage = ref(1);
const perPage = ref(10);
watch(() => filteredAllocations.value.length, () => {
  currentPage.value = 1;
});
const paginatedAllocations = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredAllocations.value.slice(start, start + perPage.value);
});
</script>

<template>
  <div class="leave-allocations-page" @click="activeActionMenuId = null">
    <!-- Breadcrumb Standard (Rule 3: [Monitor] > Leave Allocations strictly) -->
    <div class="breadcrumb-bar">
      <AppBreadcrumb :items="breadcrumbItems" />
    </div>

    <!-- ─── 4 METRIC CARDS (Category B Operational Status per Rule 2) ─── -->
    <div class="metrics-grid">
      <!-- Card 1: Total Allocated -->
      <MetricCard
        label="TOTAL ALLOCATED (FY 2026/27)"
        value="1,420 Days"
        subtext="Base quota granted across 64 staff"
        :icon="Award"
        :show-menu="false"
      />

      <!-- Card 2: Carried Forward Days -->
      <MetricCard
        label="CARRIED FORWARD"
        value="248 Days"
        subtext="Prior year rollover (2-yr expiry)"
        :icon="Repeat"
        :show-menu="false"
      />

      <!-- Card 3: Pending Allocations -->
      <MetricCard
        label="PENDING ALLOCATIONS"
        value="4 Grants"
        subtext="Awaiting annual review batch"
        :icon="Clock"
        :show-menu="false"
      />

      <!-- Card 4: Consumed Rate -->
      <MetricCard
        label="CONSUMED RATE"
        value="18.4%"
        subtext="307.5 days utilized or scheduled"
        :icon="TrendingUp"
        :show-menu="false"
      />
    </div>

    <!-- ─── MASTER DATA TABLE CARD (Rule 10: Unified card layout) ─── -->
    <AppDataTable
      title="Leave Allocations"
      subtitle="Manage statutory annual leave grants per Ethiopian fiscal year, compute service-year additions, rollover prior year balances, and track consumption."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search leave allocation..."
      :columns="tableColumns"
      :show-view-action="false"
      @toggleColumn="handleToggleColumn"
      :totalEntries="filteredAllocations.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :showPagination="true"
    >
      <!-- Filters Slot (Table Top Filter Section Standard) -->
      <template #filter-panel>
        <div class="filter-controls-cluster">
          <div class="filter-dropdown-wrap">
            <FormSelect
              v-model="filterStatus"
              :options="statusFilterOptions"
              placeholder="Select Status"
              class="filter-select"
              clearable
              clear-value="all"
            />
          </div>
        </div>
      </template>

      <!-- Primary Action in Top Right Slot (+ Allocate Leave) -->
      <template #actions>
        <AppButton variant="primary" size="sm" @click="openCreateModal">
  <template #icon-left><Plus :size="15" /></template>
  Allocate Leave
</AppButton>
      </template>

      <!-- Table Body (Atomic Columns per Rule 9) -->
      <template #default>
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox
                  :model-value="isAllSelected"
                  :indeterminate="selectedRowIds.length > 0 && !isAllSelected"
                  @update:model-value="handleToggleSelectAll(Boolean($event))"
                  aria-label="Select all leave allocations"
                />
              </th>
              <th class="th-row-num">#</th>
              <th>Name</th>
              <th>Leave Type</th>
              <th>Fiscal Period</th>
              <th>Base Allocated</th>
              <th>Carried Forward</th>
              <th>Total Entitled</th>
              <th>Available</th>
              <th>Status</th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(item, _rowIdx) in paginatedAllocations"
              :key="item.id"
              class="table-row-hover clickable-row"
              :class="{ 'row-selected': selectedRowIds.includes(item.id) }"
              @click="router.push(`/hr/leave-allocations/${item.id}`)"
            >
              <!-- Checkbox -->
              <td class="td-checkbox" @click.stop>
                <FormCheckbox
                  :model-value="selectedRowIds.includes(item.id)"
                  @update:model-value="handleToggleRow(item.id)"
                  aria-label="Select allocation row"
                />
              </td>
              <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>

              <!-- Name Column: Avatar + Full Name in bold + Code/Position underneath -->
              <td class="td-name-cell">
                <div class="employee-identity-block">
                  <img :src="item.employee_avatar" :alt="item.employee_name" class="table-avatar" />
                  <div class="name-subtext-group">
                    <span class="table-name-primary">{{ item.employee_name }}</span>
                    <span class="table-code-subtext">{{ item.employee_code }} • {{ item.job_position }}</span>
                  </div>
                </div>
              </td>

              <!-- Leave Type: Plain text in #737373 -->
              <td class="td-tertiary">
                {{ item.leave_type_name }}
              </td>

              <!-- Fiscal Period: Plain text in #737373 -->
              <td class="td-tertiary">
                {{ formatDateRange(item.period_start, item.period_end) }}
              </td>

              <!-- Base Allocated: Plain text in #737373 -->
              <td class="td-tertiary">
                {{ item.allocated_days.toFixed(1) }} d
              </td>

              <!-- Carried Forward: Plain text in #737373 -->
              <td class="td-tertiary">
                {{ item.carried_forward_days.toFixed(1) }} d
              </td>

              <!-- Total Entitled: #404040 Semi-Bold -->
              <td class="td-entitled-bold">
                {{ item.total_entitled_days.toFixed(1) }} d
              </td>

              <!-- Available Days: Brand blue #0B529C -->
              <td class="td-available-blue">
                {{ item.available_days.toFixed(1) }} d
              </td>

              <!-- Status Badge (BaseBadge Standard) -->
              <td>
                <BaseBadge
                  clickable
                  :color="item.allocation_state === 'approved' ? 'success' : item.allocation_state === 'rejected' ? 'error' : item.allocation_state === 'consumed' ? 'gray' : 'warning'"
                  size="sm"
                  title="Click to change allocation status"
                  @click="handleOpenAllocationStatusTransition(item)"
                >
                  {{ item.allocation_state.charAt(0).toUpperCase() + item.allocation_state.slice(1) }}
                </BaseBadge>
              </td>

              <!-- Actions (⋮ 3-dots button) -->
              <td class="td-actions" @click.stop>
                <div class="action-menu-wrapper">
                  <button
                    type="button"
                    class="btn-action-dots"
                    title="Actions"
                    @click="activeActionMenuId = activeActionMenuId === item.id ? null : item.id"
                  >
                    <MoreVertical :size="15" />
                  </button>

                  <Transition name="dropdown-fade">
                    <div v-if="activeActionMenuId === item.id" class="action-dropdown-popup">
                      <button 
                        type="button" 
                        class="action-item" 
                        @click="router.push(`/hr/leave-allocations/${item.id}`); activeActionMenuId = null"
                      >
                        <Eye :size="13" />
                        <span>View</span>
                      </button>

                      <template v-if="item.allocation_state === 'draft' || item.allocation_state === 'submitted'">
                        <button 
                          type="button" 
                          class="action-item text-green" 
                          @click="item.allocation_state = 'approved'; activeActionMenuId = null; showToast('Allocation approved.');"
                        >
                          <Check :size="13" />
                          <span>Approve</span>
                        </button>
                      </template>
                    </div>
                  </Transition>
                </div>
              </td>
            </tr>

            <!-- Empty State -->
            <tr v-if="filteredAllocations.length === 0">
              <td colspan="11" class="empty-state-cell">
                <span class="empty-text">No leave allocations found for this filter.</span>
              </td>
            </tr>
          </tbody>
        </table>
      </template>
    </AppDataTable>

    <!-- Floating Batch Bar -->
    <TableFloatingBar
      :show="selectedRowIds.length > 0"
      :count="selectedRowIds.length"
      :show-change-status="false"
      :show-activate="false"
      :show-duplicate="false"
      :show-edit="false"
      :show-export="false"
      :show-more="false"
      @delete="selectedRowIds = []"
      @clear="selectedRowIds = []"
    />

    <!-- ─── Quick Create Modal (Figma 7009:113927) ─── -->
    <QuickCreateModal
      :show="isCreateModalOpen"
      title="Allocate Leave"
      save-label="Save"
      width="lg"
      :show-expand-button="true"
      @update:show="isCreateModalOpen = $event"
      @expand="handleExpandToFull"
      @save="handleSubmitQuickCreate"
      @cancel="closeCreateModal"
    >
      <div class="modal-form-content">
        <div class="form-grid-2col">
          <FormSelect
            v-model="createForm.employee_id"
            label="Select Employee"
            :options="employeeOptions"
            placeholder="Select Employee"
            :required="true"
            :teleport="true"
          />
          <FormSelect
            v-model="createForm.leave_type_id"
            label="Leave Type"
            :options="leaveTypeOptions"
            placeholder="Select Type"
            :required="true"
            :teleport="true"
          />
        </div>

        <!-- Fiscal Period Range -->
        <div class="form-grid-2col">
          <FormInput
            v-model="createForm.period_start"
            type="date"
            label="Fiscal Period Start"
            :required="true"
          />
          <FormInput
            v-model="createForm.period_end"
            type="date"
            label="Fiscal Period End"
          />
        </div>

        <!-- Days Inputs -->
        <div class="form-grid-2col">
          <FormInput
            v-model.number="createForm.allocated_days"
            type="number"
            label="Base Allocated Days"
            :min="0"
            :step="0.5"
            :required="true"
          />
          <FormInput
            v-model.number="createForm.carried_forward_days"
            type="number"
            label="Carried Forward Days"
            :min="0"
            :step="0.5"
            hint="Unused quota brought forward from prior fiscal period."
          />
        </div>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.leave-allocations-page {
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
  padding: 0;
  min-height: 100vh;
}

/* Breadcrumbs */
.breadcrumb-bar {
  display: flex;
  align-items: center;
}

/* Metric Cards Grid */
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

@media (max-width: 1100px) {
  .metrics-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 640px) {
  .metrics-grid {
    grid-template-columns: 1fr;
  }
}

.tabs-subview-wrapper {
  margin-top: 4px;
}

/* Primary Allocate Button */
.btn-allocate-primary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  padding: 0 16px;
  height: 36px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  transition: background-color 0.15s;
}

.btn-allocate-primary:hover {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

/* Table styles */
.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  height: 34px;
  padding: 8px 16px;
  text-align: left;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-table td {
  height: 38px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.table-row-hover {
  transition: background-color 0.1s;
}

.table-row-hover:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.th-checkbox, .td-checkbox {
  width: 40px;
  padding-left: 16px;
  padding-right: 8px;
}

.table-checkbox {
  width: 15px;
  height: 15px;
  accent-color: var(--alias-color-background-brand-blue, #0b529c);
  cursor: pointer;
}

/* Name Column with Avatar & Subtitle */
.td-name-cell {
  padding-top: 10px;
  padding-bottom: 10px;
}

.employee-identity-block {
  display: flex;
  align-items: center;
  gap: 12px;
}

.table-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  flex-shrink: 0;
}

.name-subtext-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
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

.td-entitled-bold {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.td-available-blue {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
}

/* Action Dots */
.th-actions, .td-actions {
  width: 50px;
  text-align: right;
  padding-right: 16px;
}

.action-menu-wrapper {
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
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  transition: all 0.15s;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.action-dropdown-popup {
  position: absolute;
  top: 32px;
  right: 0;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
  padding: 4px;
  min-width: 170px;
  z-index: 50;
}

.action-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  border: none;
  background: transparent;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  border-radius: 5px;
  text-align: left;
}

.action-item:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.text-green {
  color: var(--alias-color-text-success, #007a55);
}

.empty-state-cell {
  text-align: center;
  padding: 36px;
}

.empty-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Quick Create Modal Content */
.modal-form-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-row-single {
  display: flex;
  flex-direction: column;
}

.form-grid-2col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

.entitlement-calc-card {
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-left: 4px solid var(--alias-color-background-brand-blue, #0b529c);
  border-radius: 6px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.ecc-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ecc-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.ecc-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 700;
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.ecc-sub {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}
</style>
