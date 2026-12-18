<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus, Search, CheckCircle2, Clock,
  Check, X, Banknote, Users,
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
import { 
  encashmentsData, 
  staffList, 
  createEncashment, 
  submitApprovalDecision,
  type LeaveEncashmentRecord, 
  type StaffQuotaContext 
} from './leaveEncashmentData';

const router = useRouter();

// ─── Breadcrumb Navigation Standard (AGENTS.md Rule 3: Exact Sidebar Page Name Only) ───
const breadcrumbItems = [
  { label: 'Leave Encashments' }
];

// ─── Shared Reactive Dataset (HR Schema Lines 1785–1812) ───
const encashments = encashmentsData;

// ─── Standard Table Filtering (AGENTS.md Rule 9 & 10) ───
const searchQuery = ref('');
const filterStatus = ref('All');
const filterState = ref('All');

const activeFilterCount = computed(() => {
  let count = 0;
  if (filterStatus.value !== 'All') count++;
  if (filterState.value !== 'All') count++;
  return count;
});

const handleResetFilter = () => {
  filterStatus.value = 'All';
  filterState.value = 'All';
  searchQuery.value = '';
};

// ─── Filtered Datasets ───
const filteredEncashments = computed(() => {
  return encashments.value.filter(item => {
    // Search query matches Employee Name, Code, or Leave Type
    const q = searchQuery.value.toLowerCase().trim();
    if (q) {
      const matchName = item.employee_name.toLowerCase().includes(q);
      const matchCode = item.code.toLowerCase().includes(q);
      const matchEmpCode = item.employee_code.toLowerCase().includes(q);
      const matchType = item.leave_type_name.toLowerCase().includes(q);
      if (!matchName && !matchCode && !matchEmpCode && !matchType) return false;
    }
    // Status Filter (Lifecycle: pending, approved, draft, rejected)
    if (filterStatus.value !== 'All' && item.request_state !== filterStatus.value) return false;
    // State Filter (active, inactive)
    if (filterState.value !== 'All' && item.state !== filterState.value) return false;

    return true;
  });
});

// ─── Table Columns (Rule 9: Table Column Architecture & Single Information Standard) ───
const tableColumns = ref<ColumnDef[]>([
  { key: 'name', label: 'Name', visible: true, sortable: true },
  { key: 'leave_type', label: 'Leave Type', visible: true, sortable: true },
  { key: 'encashed_days', label: 'Days Encashed', visible: true, sortable: true },
  { key: 'daily_rate', label: 'Daily Rate', visible: true, sortable: true },
  { key: 'gross_amount', label: 'Gross Payout', visible: true, sortable: true },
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

// ─── Selection State for Batch Operations (Rule 11) ───
const selectedIds = ref<number[]>([]);

const isAllSelected = computed(() => {
  return filteredEncashments.value.length > 0 && selectedIds.value.length === filteredEncashments.value.length;
});

const toggleSelectAll = () => {
  if (isAllSelected.value) {
    selectedIds.value = [];
  } else {
    selectedIds.value = filteredEncashments.value.map(e => e.id);
  }
};

const toggleSelectRow = (id: number) => {
  const idx = selectedIds.value.indexOf(id);
  if (idx > -1) {
    selectedIds.value.splice(idx, 1);
  } else {
    selectedIds.value.push(id);
  }
};

const handleBatchDelete = () => {
  encashments.value = encashments.value.filter(e => !selectedIds.value.includes(e.id));
  showToast(`Deleted ${selectedIds.value.length} encashment request(s).`);
  selectedIds.value = [];
};

// ─── Staff Options & Active Quota Buckets for Creation ───
const staffSelectOptions = computed<SelectOption[]>(() => {
  return staffList.map(s => ({
    value: s.id,
    label: `${s.name} (${s.code} • ${s.available_days}d available)`
  }));
});

// ─── Quick Create Modal State & Calculation (Figma 7009:113871) ───
const isCreateModalOpen = ref(false);
const quickForm = ref<{
  employee_id: number;
  leave_type_id: number | '';
  requested_days: number;
  reason: string;
}>({
  employee_id: 14,
  leave_type_id: '',
  requested_days: 5.0,
  reason: ''
});

const encashLeaveTypeOptions: SelectOption[] = [
  { value: 1, label: 'Annual Leave' },
  { value: 2, label: 'Sick Leave' }
];

const selectedQuickStaff = computed<StaffQuotaContext>(() => {
  return staffList.find(s => s.id === quickForm.value.employee_id) || staffList[0];
});

const quickDailyRate = computed(() => {
  const staff = selectedQuickStaff.value;
  return Number((staff.basic_salary / staff.payroll_days).toFixed(2));
});

const quickGrossAmount = computed(() => {
  return Number((quickDailyRate.value * (quickForm.value.requested_days || 0)).toFixed(2));
});

const openCreateModal = () => {
  quickForm.value = {
    employee_id: 14,
    leave_type_id: '',
    requested_days: 5.0,
    reason: ''
  };
  isCreateModalOpen.value = true;
};

const closeCreateModal = () => {
  isCreateModalOpen.value = false;
};

const handleExpandToFull = () => {
  isCreateModalOpen.value = false;
  router.push({
    path: '/hr/leave-encashments/create',
    query: {
      employee_id: quickForm.value.employee_id,
      requested_days: quickForm.value.requested_days,
      reason: quickForm.value.reason
    }
  });
};

const handleSubmitQuickCreate = () => {
  const newRow = createEncashment({
    employee_id: quickForm.value.employee_id,
    requested_days: Number(quickForm.value.requested_days),
    reason: quickForm.value.reason,
    isDraft: false
  });

  showToast(`Encashment request ${newRow.code} submitted successfully.`);
  closeCreateModal();
};

// ─── Navigation to Dedicated Detail View (Rule 10 Rule 3) ───
const goToDetail = (id: number) => {
  activeActionMenuId.value = null;
  router.push(`/hr/leave-encashments/${id}`);
};

// ─── Action Menu Handlers ───
const activeActionMenuId = ref<number | null>(null);

const handleApprove = (item: LeaveEncashmentRecord) => {
  submitApprovalDecision(item.id, 'approve', item.requested_days, 'Quick approved from directory table.');
  activeActionMenuId.value = null;
  showToast(`Encashment ${item.code} approved for ${item.currency} ${item.amount.toLocaleString()}.`);
};

const handleReject = (item: LeaveEncashmentRecord) => {
  submitApprovalDecision(item.id, 'reject', 0, 'Quick rejected from directory table.');
  activeActionMenuId.value = null;
  showToast(`Encashment ${item.code} rejected.`);
};

// ─── Toast Feedback ───
const { toast } = useToast();
const { openStatusModal } = useStatusTransitionModal();

const handleOpenEncashmentStatusTransition = (item: LeaveEncashmentRecord) => {
  const currentColor = item.request_state === 'approved' ? 'success' : item.request_state === 'rejected' ? 'error' : 'warning';
  openStatusModal({
    entityType: 'Leave Encashment',
    entityName: `${item.employee_name} (${item.code})`,
    current: item.request_state,
    currentLabel: item.request_state.charAt(0).toUpperCase() + item.request_state.slice(1),
    currentColor,
    preset: 'leave',
    onApply: (nextStatus, reason) => {
      if (nextStatus === 'approved') {
        submitApprovalDecision(item.id, 'approve', item.amount, reason || 'Approved via inline status badge.');
      } else if (nextStatus === 'rejected') {
        submitApprovalDecision(item.id, 'reject', 0, reason || 'Rejected via inline status badge.');
      } else {
        item.request_state = nextStatus as LeaveEncashmentRecord['request_state'];
      }
      toast.success(
        `Encashment ${item.code} status updated to ${nextStatus.charAt(0).toUpperCase() + nextStatus.slice(1)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};
const showToast = (msg: string) => {
  toast.success(msg);
};

const formatCurrency = (val: number) => {
  return (val || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const currentPage = ref(1);
const perPage = ref(10);
watch(() => filteredEncashments.value.length, () => {
  currentPage.value = 1;
});
const paginatedEncashments = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredEncashments.value.slice(start, start + perPage.value);
});
</script>

<template>
  <div class="leave-encashments-page" @click="activeActionMenuId = null">
    <!-- Breadcrumb (Rule 3: [Monitor] > Leave Encashments strictly) -->
    <div class="breadcrumb-bar">
      <AppBreadcrumb :items="breadcrumbItems" />
    </div>

    <!-- ─── 4 UNIFIED METRIC CARDS (Rule 2: MetricCard Standard) ─── -->
    <div class="metrics-grid">
      <!-- Card 1: PENDING APPROVAL -->
      <MetricCard
        label="PENDING APPROVAL"
        :value="encashments.filter(e => e.request_state === 'pending').length + ' Requests'"
        subtext="Awaiting managerial sign-off"
        :icon="Clock"
        :show-menu="false"
      />

      <!-- Card 2: APPROVED THIS FY -->
      <MetricCard
        label="APPROVED THIS FY"
        :value="encashments.filter(e => e.request_state === 'approved').length + ' Encashed'"
        subtext="Days converted into cash payout"
        :icon="CheckCircle2"
        :show-menu="false"
      />

      <!-- Card 3: TOTAL PAYOUT (YTD) -->
      <MetricCard
        label="TOTAL PAYOUT (YTD)"
        :value="'ETB ' + formatCurrency(encashments.filter(e => e.request_state === 'approved').reduce((acc, curr) => acc + curr.amount, 0))"
        subtext="Processed via payroll inputs"
        :icon="Banknote"
        :show-menu="false"
      />

      <!-- Card 4: ELIGIBLE STAFF POOL -->
      <MetricCard
        label="ELIGIBLE STAFF POOL"
        :value="staffList.length + ' Staff'"
        subtext="Unutilized annual quota holders"
        :icon="Users"
        :show-menu="false"
      />
    </div>

    <!-- ─── MASTER UNIFIED DATA TABLE CARD (Rule 10 & Rule 9) ─── -->
    <AppDataTable
      title="Leave Encashments"
      subtitle="Submit and monitor statutory in-service leave encashment requests, verify accrued quota balances, and review managerial authorizations."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search leave encashments..."
      :showSearch="true"
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showColumns="true"
      :columns="tableColumns"
      :show-view-action="false"
      @toggleColumn="handleToggleColumn"
      @resetFilter="handleResetFilter"
      :totalEntries="filteredEncashments.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :showPagination="true"
    >
      <!-- Standard Filter Popover Panel -->
      <template #filter>
        <div class="encashment-filters-row">
          <div class="filter-item">
            <FormSelect
              v-model="filterStatus"
              label="Status:"
              :options="[
                { value: 'All', label: 'All Statuses' },
                { value: 'pending', label: 'Pending' },
                { value: 'approved', label: 'Approved' },
                { value: 'draft', label: 'Draft' },
                { value: 'rejected', label: 'Rejected' }
              ]"
              placeholder="Select Status"
              clearable
              clear-value="All"
            />
          </div>

          <div class="filter-item">
            <FormSelect
              v-model="filterState"
              label="State:"
              :options="[
                { value: 'All', label: 'All States' },
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' }
              ]"
              placeholder="Select State"
              clearable
              clear-value="All"
            />
          </div>
        </div>
      </template>

      <!-- Primary Action in Top Right Slot (Rule 10 & Rule 6) -->
      <template #actions>
        <AppButton variant="primary" size="sm" @click="openCreateModal">
  <template #icon-left><Plus :size="15" /></template>
  Request Encashment
</AppButton>
      </template>

      <!-- Table Content -->
      <template #default>
        <div class="table-container">
          <table class="erp-table">
            <thead>
              <tr>
                <!-- Selection Checkbox -->
                <th class="th-checkbox">
                  <FormCheckbox
                    :model-value="isAllSelected"
                    :indeterminate="selectedIds.length > 0 && !isAllSelected"
                    @update:model-value="toggleSelectAll"
                    aria-label="Select all encashments"
                  />
                </th>
                <th class="th-row-num">#</th>

                <!-- Columns (Figma Node 7009:112878 Standard) -->
                <th v-if="isColVisible('name')" class="th-name">Name</th>
                <th v-if="isColVisible('leave_type')">Leave Type</th>
                <th v-if="isColVisible('encashed_days')">Days Encashed</th>
                <th v-if="isColVisible('daily_rate')">Daily Rate</th>
                <th v-if="isColVisible('gross_amount')">Gross Payout</th>
                <th v-if="isColVisible('status')">Status</th>
                <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
              </tr>
            </thead>

            <tbody>
              <tr 
                v-for="(item, _rowIdx) in paginatedEncashments" 
                :key="item.id"
                class="erp-table-row"
                :class="{ 'row-selected': selectedIds.includes(item.id) }"
                @click="goToDetail(item.id)"
              >
                <!-- Selection Checkbox -->
                <td class="td-checkbox" @click.stop>
                  <FormCheckbox
                    :model-value="selectedIds.includes(item.id)"
                    @update:model-value="toggleSelectRow(item.id)"
                    aria-label="Select encashment row"
                  />
                </td>
                <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>

                <!-- Rule 4: Name Column First with Code as Sub-text -->
                <td v-if="isColVisible('name')" class="td-identity">
                  <div class="identity-cell">
                    <img :src="item.employee_avatar" :alt="item.employee_name" class="table-avatar" />
                    <div class="identity-info">
                      <span class="table-name-primary">{{ item.employee_name }}</span>
                      <span class="table-code-subtext">{{ item.code }}</span>
                    </div>
                  </div>
                </td>

                <!-- Leave Type: Plain text in #737373 (Rule 5 & 6) -->
                <td v-if="isColVisible('leave_type')" class="td-tertiary">
                  {{ item.leave_type_name }}
                </td>

                <!-- Days Encashed: Plain text in #737373 -->
                <td v-if="isColVisible('encashed_days')" class="td-tertiary">
                  {{ (item.approved_days ?? item.requested_days).toFixed(1) }} Days
                </td>

                <!-- Daily Rate: Plain text in #737373 -->
                <td v-if="isColVisible('daily_rate')" class="td-tertiary">
                  ETB {{ formatCurrency(item.daily_rate) }} / day
                </td>

                <!-- Gross Payout: Semi-bold in #404040 -->
                <td v-if="isColVisible('gross_amount')" class="td-amount-bold">
                  ETB {{ formatCurrency(item.amount) }}
                </td>

                <!-- Status Badge (BaseBadge Standard) -->
                <td v-if="isColVisible('status')">
                  <BaseBadge
                    clickable
                    :color="item.request_state === 'approved' ? 'success' : item.request_state === 'rejected' ? 'error' : 'warning'"
                    size="sm"
                    title="Click to change encashment status"
                    @click="handleOpenEncashmentStatusTransition(item)"
                  >
                    {{ item.request_state.charAt(0).toUpperCase() + item.request_state.slice(1) }}
                  </BaseBadge>
                </td>

                <!-- Actions: ⋮ 3-dots button (Rule 8) -->
                <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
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
                        <button type="button" class="action-item" @click="goToDetail(item.id)">
                          <Eye :size="13" />
                          <span>View</span>
                        </button>

                        <template v-if="item.request_state === 'pending'">
                          <button type="button" class="action-item text-green" @click="handleApprove(item)">
                            <Check :size="13" />
                            <span>Approve</span>
                          </button>
                          <button type="button" class="action-item text-red" @click="handleReject(item)">
                            <X :size="13" />
                            <span>Reject</span>
                          </button>
                        </template>
                      </div>
                    </Transition>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </AppDataTable>

    <!-- Floating Batch Action Bar -->
    <TableFloatingBar
      :show="selectedIds.length > 0"
      :count="selectedIds.length"
      :show-change-status="false"
      :show-activate="false"
      :show-duplicate="false"
      :show-edit="false"
      :show-export="false"
      :show-more="false"
      @delete="handleBatchDelete"
      @clear="selectedIds = []"
    />

    <!-- ─── QUICK CREATE MODAL (Figma 7009:113871) ─── -->
    <QuickCreateModal
      :show="isCreateModalOpen"
      title="Create Leave Encashment"
      save-label="Save"
      width="lg"
      :show-expand-button="true"
      @update:show="isCreateModalOpen = $event"
      @cancel="closeCreateModal"
      @save="handleSubmitQuickCreate"
      @expand="handleExpandToFull"
    >
      <div class="quick-form-body">
        <!-- Staff Dossier Banner (Figma 7009:113871) -->
        <div class="quick-staff-banner">
          <div class="quick-staff-left">
            <img :src="selectedQuickStaff.avatar" :alt="selectedQuickStaff.name" class="quick-avatar" />
            <div class="quick-staff-info">
              <span class="quick-staff-name">{{ selectedQuickStaff.name }}</span>
              <span class="quick-staff-role">{{ selectedQuickStaff.code }} - {{ selectedQuickStaff.position }}</span>
            </div>
          </div>
          <div class="quick-staff-right">
            <span class="quick-staff-quota-lbl">Available Balance</span>
            <span class="quick-staff-quota-val tabular-nums">{{ selectedQuickStaff.available_days.toFixed(1) }} Days</span>
          </div>
        </div>

        <!-- Leave Type & Days Grid (Figma 7009:113871) -->
        <div class="form-row-2">
          <FormSelect
            v-model="quickForm.leave_type_id"
            label="Leave Type"
            placeholder="Select Type"
            :options="encashLeaveTypeOptions"
            :required="true"
            :teleport="true"
          />

          <FormInput
            v-model.number="quickForm.requested_days"
            label="Days to Encash"
            type="number"
            min="0.5"
            :max="selectedQuickStaff.available_days"
            step="0.5"
          />
        </div>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.leave-encashments-page {
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
  position: relative;
}

.breadcrumb-bar {
  margin-bottom: 2px;
}

/* Metrics Grid (Rule 2) */
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
}
/* Filter Popover Panel Styles */
.encashment-filters-row {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 12px 16px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}
.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}
.filter-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
}
.filter-select {
  height: 32px;
  padding: 0 10px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 6px;
  outline: none;
  cursor: pointer;
}
.filter-select:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 2px rgba(11, 82, 156, 0.08);
}

/* Primary Button (Rule 6: 8px radius, NOT pill) */
.btn-create-encashment-primary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 16px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.btn-create-encashment-primary:hover {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

/* Table Architecture (Rule 8 & 9) */
.table-container {
  width: 100%;
  overflow: visible;
}
.erp-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  table-layout: auto;
}
.erp-table thead tr {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}
.erp-table th {
  height: 34px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
}
.th-checkbox { width: 40px; padding: 0 12px !important; }
.th-name { min-width: 180px; }
.th-actions { width: 50px; text-align: right; }

.erp-table tbody tr {
  height: 38px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  transition: background-color 0.12s ease;
  cursor: pointer;
}
.erp-table tbody tr:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}
.row-selected {
  background-color: var(--alias-color-background-primary, #fafafa) !important;
}

.erp-table td {
  padding: 8px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.td-checkbox {
  padding: 0 12px !important;
}
.table-checkbox {
  width: 15px;
  height: 15px;
  cursor: pointer;
  accent-color: var(--alias-color-background-brand-blue, #0b529c);
}

/* Identity Cell */
.identity-cell {
  display: flex;
  align-items: center;
  gap: 12px;
}
.table-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}
.identity-info {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.table-name-primary {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}
.table-code-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  font-family: var(--qmt-font-family-sans); font-variant-numeric: tabular-nums;
}

/* Text Hierarchy */
.td-tertiary {
  color: var(--alias-color-text-secondary, #404040) !important;
}
.td-amount-bold {
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

/* Payroll cell */
.payroll-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}
.sync-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: var(--alias-color-background-success-strong, #009966);
}

/* Action Buttons (Figma Standard: Zero Border, Transparent Background) */
.btn-action-dots {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  outline: none !important;
  box-shadow: none !important;
  transition: all 0.15s ease;
}
.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}
.btn-action-dots:focus,
.btn-action-dots:focus-visible,
.btn-action-dots:active {
  outline: none !important;
  box-shadow: none !important;
}

.action-menu-wrapper {
  position: relative;
  display: inline-block;
}

.action-dropdown-popup {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 4px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.08);
  min-width: 180px;
  z-index: 50;
  padding: 4px;
}

.action-item {
  width: 100%;
  height: 32px;
  padding: 0 10px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  background: transparent;
  border: none;
  border-radius: 6px;
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  text-align: left;
}
.action-item:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}
.action-item.text-green { color: var(--alias-color-text-success, #007a55); }
.action-item.text-green:hover { background-color: var(--alias-color-background-success-surface, #ecfdf5); }
.action-item.text-red { color: var(--alias-color-text-error, #c10007); }
.action-item.text-red:hover { background-color: var(--alias-color-background-error-surface, #fef2f2); }

/* Quick Create Modal Form Body */
.quick-form-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.form-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.form-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.quick-staff-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  padding: 12px 16px;
}
.quick-staff-left {
  display: flex;
  align-items: center;
  gap: 12px;
}
.quick-staff-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}
.quick-staff-quota-lbl {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}
.quick-staff-quota-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}
.quick-avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  object-fit: cover;
}
.quick-staff-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.quick-staff-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}
.quick-staff-role {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}
.quick-staff-quota {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.quick-payout-box {
  height: 38px;
  padding: 0 12px;
  border-radius: 8px;
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  display: flex;
  align-items: center;
}
.m-val-bold {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
}

/* Transitions */
.dropdown-fade-enter-active, .dropdown-fade-leave-active { transition: opacity 0.15s ease, transform 0.15s ease; }
.dropdown-fade-enter-from, .dropdown-fade-leave-to { opacity: 0; transform: translateY(-4px); }
</style>
