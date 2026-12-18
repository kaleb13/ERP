<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus, CheckCircle2, XCircle, Search,
  Eye, X
} from 'lucide-vue-next';;
import AppBreadcrumb from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import AppDataTable from '../../components/AppDataTable.vue';
import MetricCard from '../../components/MetricCard.vue';
import BaseTabs, { type BaseTabItem } from '../../components/BaseTabs.vue';
import BaseBadge from '../../components/BaseBadge.vue';
import FormSelect from '../../components/FormSelect.vue';
import FormCheckbox from '../../components/FormCheckbox.vue';
import TableFloatingBar from '../../components/TableFloatingBar.vue';
import { type ColumnDef } from '../../components/BaseTable.vue';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { 
  overtimeRequestsData, 
  OVERTIME_TYPE_MAP, 
  updateOvertimeStatus,
  type OvertimeRequestRecord, 
  type OvertimeRequestState,
  type OvertimeCompensation
} from './overtimeData';

const router = useRouter();

// ─── Breadcrumb Navigation Standard (AGENTS.md Rule 3) ───
// Exact Sidebar Page Name Only: [Monitor] > Overtime Requests
const breadcrumbItems = [
  { label: 'Overtime Requests' }
];

// ─── Active Tab Filter (UnderlineTabs Standard AGENTS.md Rule 1) ───
type TabKey = 'all' | 'pending' | 'approved' | 'compensatory' | 'rejected';
const activeTab = ref<TabKey>('all');

const searchQuery = ref('');
const selectedTypeFilter = ref<string>('all');
const { toast } = useToast();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const overtimeStatusOptions: Array<{
  value: OvertimeRequestState;
  label: string;
  color: 'blue' | 'warning' | 'success' | 'error';
  requiresReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
}> = [
  { value: 'draft', label: 'Draft', color: 'blue' },
  { value: 'pending', label: 'Pending', color: 'warning' },
  { value: 'approved', label: 'Approved', color: 'success' },
  { value: 'rejected', label: 'Rejected', color: 'error', requiresReason: true, reasonLabel: 'Rejection Reason', reasonPlaceholder: 'Explain why this overtime request is rejected...' },
  { value: 'cancelled', label: 'Cancelled', color: 'error', requiresReason: true, reasonLabel: 'Cancellation Reason', reasonPlaceholder: 'Explain why this overtime request is cancelled...' }
];

const handleOpenOvertimeStatusTransition = (item: OvertimeRequestRecord) => {
  openStatusModal({
    entityType: 'Overtime Request',
    entityName: `${item.employee_name} (${item.code})`,
    current: item.request_state,
    currentLabel: item.request_state.toUpperCase(),
    currentColor: getOvertimeStatusColor(item.request_state),
    options: overtimeStatusOptions,
    onApply: (nextStatus, reason) => {
      updateOvertimeStatus(item.id, nextStatus as OvertimeRequestState, reason);
      toast.success(
        `Overtime ${item.code} updated to ${nextStatus.toUpperCase()}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenOvertimeStateTransition = (item: OvertimeRequestRecord) => {
  openStateModal({
    entityType: 'Overtime Request',
    entityName: `${item.employee_name} (${item.code})`,
    current: item.state,
    onApply: (nextState, reason) => {
      item.state = nextState;
      toast.success(
        `${item.code} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const getOvertimeStatusColor = (state: string): 'warning' | 'success' | 'error' | 'blue' => {
  switch (state) {
    case 'approved': return 'success';
    case 'pending': return 'warning';
    case 'rejected':
    case 'cancelled':
      return 'error';
    default: return 'blue';
  }
};

const showToast = (msg: string) => {
  toast.success(msg);
};

// ─── Metric Cards Computed (AGENTS.md Rule 2) ───
const metrics = computed(() => {
  const pending = overtimeRequestsData.value.filter(r => r.request_state === 'pending').length;
  const approved = overtimeRequestsData.value.filter(r => r.request_state === 'approved').length;
  const compRest = overtimeRequestsData.value.filter(r => r.compensation === 'compensatory_leave' && r.request_state === 'approved').length;
  const totalApprovedMinutes = overtimeRequestsData.value
    .filter(r => r.request_state === 'approved')
    .reduce((sum, r) => sum + (r.approved_minutes || 0), 0);
  const totalHours = (totalApprovedMinutes / 60).toFixed(1);

  return {
    pending,
    approved,
    compRest,
    totalHours
  };
});

// ─── Tabs Configuration ───
const underlineTabs = computed<BaseTabItem<TabKey>[]>(() => [
  { id: 'all', label: 'All Requests', count: overtimeRequestsData.value.length },
  { id: 'pending', label: 'Pending Approval', count: overtimeRequestsData.value.filter(r => r.request_state === 'pending').length, badgeVariant: 'warning' },
  { id: 'approved', label: 'Approved (Payroll Ready)', count: overtimeRequestsData.value.filter(r => r.request_state === 'approved').length, badgeVariant: 'success' },
  { id: 'compensatory', label: 'Compensatory Rest Credits', count: overtimeRequestsData.value.filter(r => r.compensation === 'compensatory_leave').length },
  { id: 'rejected', label: 'Rejected / Cancelled', count: overtimeRequestsData.value.filter(r => r.request_state === 'rejected' || r.request_state === 'cancelled').length }
]);

// ─── Filtered Dataset ───
const filteredRequests = computed(() => {
  return overtimeRequestsData.value.filter(r => {
    // Tab filter
    if (activeTab.value === 'pending' && r.request_state !== 'pending') return false;
    if (activeTab.value === 'approved' && r.request_state !== 'approved') return false;
    if (activeTab.value === 'compensatory' && r.compensation !== 'compensatory_leave') return false;
    if (activeTab.value === 'rejected' && r.request_state !== 'rejected' && r.request_state !== 'cancelled') return false;

    // Type filter
    if (selectedTypeFilter.value !== 'all' && r.overtime_type !== selectedTypeFilter.value) return false;

    // Search query
    if (searchQuery.value) {
      const q = searchQuery.value.toLowerCase();
      const matchName = r.employee_name.toLowerCase().includes(q);
      const matchCode = r.code.toLowerCase().includes(q);
      const matchRole = r.employee_role.toLowerCase().includes(q);
      if (!matchName && !matchCode && !matchRole) return false;
    }

    return true;
  });
});

// ─── Table Columns (AGENTS.md Rule 9: Atomic Columns) ───
const tableColumns = ref<ColumnDef[]>([
  { key: 'employee', label: 'Employee', visible: true },
  { key: 'date', label: 'Work Date', visible: true },
  { key: 'overtime_type', label: 'Overtime Type', visible: true },
  { key: 'requested_hours', label: 'Requested Time', visible: true },
  { key: 'approved_hours', label: 'Approved Time', visible: true },
  { key: 'compensation', label: 'Compensation', visible: true },
  { key: 'status', label: 'Approval Status', visible: true },
  { key: 'attendance_day', label: 'Attendance Day', visible: false },
  { key: 'location', label: 'Facility', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true }
]);

const handleToggleColumn = (colKey: string) => {
  const col = tableColumns.value.find(c => c.key === colKey);
  if (col) col.visible = !col.visible;
};

// ─── Selection State ───
const selectedRowIds = ref<number[]>([]);
const isAllSelected = computed(() => {
  return filteredRequests.value.length > 0 && selectedRowIds.value.length === filteredRequests.value.length;
});

const handleToggleSelectAll = (checked: boolean) => {
  if (checked) {
    selectedRowIds.value = filteredRequests.value.map(r => r.id);
  } else {
    selectedRowIds.value = [];
  }
};

const handleToggleRow = (id: number) => {
  const idx = selectedRowIds.value.indexOf(id);
  if (idx > -1) selectedRowIds.value.splice(idx, 1);
  else selectedRowIds.value.push(id);
};

const handleBatchDelete = () => {
  selectedRowIds.value = [];
};

// ─── Inspection & Approval Modal ───
const inspectingRequest = ref<OvertimeRequestRecord | null>(null);
const approvalForm = ref({
  approved_minutes: 0,
  compensation: 'paid' as OvertimeCompensation
});

const openInspectionModal = (req: OvertimeRequestRecord) => {
  inspectingRequest.value = req;
  approvalForm.value = {
    approved_minutes: req.approved_minutes ?? req.requested_minutes,
    compensation: req.compensation
  };
};

const handleApprove = () => {
  if (!inspectingRequest.value) return;
  updateOvertimeStatus(
    inspectingRequest.value.id,
    'approved',
    approvalForm.value.approved_minutes,
    approvalForm.value.compensation
  );
  showToast(`Overtime request ${inspectingRequest.value.code} approved (${(approvalForm.value.approved_minutes / 60).toFixed(1)}h).`);
  inspectingRequest.value = null;
};

const handleReject = () => {
  if (!inspectingRequest.value) return;
  updateOvertimeStatus(inspectingRequest.value.id, 'rejected');
  showToast(`Overtime request ${inspectingRequest.value.code} rejected.`);
  inspectingRequest.value = null;
};

const formatMinutesToHours = (minutes: number | null | undefined): string => {
  if (minutes === null || minutes === undefined) return '—';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (mins === 0) return `${hrs}h 00m`;
  return `${hrs}h ${mins}m`;
};

const currentPage = ref(1);
const perPage = ref(10);
watch(() => filteredRequests.value.length, () => {
  currentPage.value = 1;
});
const paginatedRequests = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredRequests.value.slice(start, start + perPage.value);
});
</script>

<template>
  <div class="overtime-page">
    <!-- Breadcrumb Standard -->
    <div class="breadcrumb-container">
      <AppBreadcrumb :items="breadcrumbItems" />
    </div>

    <!-- KPI / Metric Cards (AGENTS.md Rule 2 Standard) -->
    <div class="metrics-grid">
      <MetricCard
        label="Pending OT Approvals"
        :value="String(metrics.pending)"
        subtext="Requires supervisory authorization"
      />
      <MetricCard
        label="Approved OT Requests"
        :value="String(metrics.approved)"
        subtext="Processed for current payroll run"
      />
      <MetricCard
        label="Total Approved OT Hours"
        :value="`${metrics.totalHours} hrs`"
        subtext="Net extra duty hours"
      />
      <MetricCard
        label="Compensatory Rest Credits"
        :value="String(metrics.compRest)"
        subtext="Credited to leave balances"
      />
    </div>

    <!-- Sub-Section Tabs (AGENTS.md Single Tab Rule) -->
    <div class="tabs-header-wrap">
      <BaseTabs
        v-model="activeTab"
        :tabs="underlineTabs"
        type="rounded"
      />
    </div>

    <!-- Unified Table Card (AGENTS.md Rule 10 Standard) -->
    <AppDataTable
      title="Overtime Authorizations"
      subtitle="Manage extra-hours duty requests, statutory Ethiopian rate multipliers (1.25×–2.5×), and compensatory rest credits."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search overtime request..."
      :columns="tableColumns"
      @toggleColumn="handleToggleColumn"
      :totalEntries="filteredRequests.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :showPagination="true"
    >
      <!-- Action Toolbar (Rule 10: Primary Action in #actions Slot) -->
      <template #actions>
        <AppButton variant="primary" size="sm" @click="router.push('/hr/overtime-requests/create')">
          <template #icon-left><Plus :size="15" /></template>
          Log Overtime Request
        </AppButton>
      </template>

      <!-- Custom Filter Controls -->
      <template #custom-filters>
        <div class="filter-controls-row">
          <!-- Search input -->
          <div class="search-input-wrap">
            <Search :size="14" class="search-icon" />
            <input
              type="text"
              v-model="searchQuery"
              placeholder="Search overtime request..."
              class="table-search-input"
            />
          </div>

          <!-- Type filter dropdown -->
          <div class="filter-select-wrap">
            <FormSelect
              v-model="selectedTypeFilter"
              :options="[
                { value: 'all', label: 'All Overtime Types' },
                { value: 'normal_day', label: 'Normal Working Day (1.25×)' },
                { value: 'night', label: 'Night Shift Work (1.50×)' },
                { value: 'weekend', label: 'Weekly Rest / Weekend (2.00×)' },
                { value: 'public_holiday', label: 'Statutory Public Holiday (2.50×)' }
              ]"
              placeholder="Select Overtime Type"
              clearable
              clear-value="all"
            />
          </div>
        </div>
      </template>

      <!-- Table Body -->
      <template #default>
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox
                  :model-value="isAllSelected"
                  :indeterminate="selectedRowIds.length > 0 && !isAllSelected"
                  @update:model-value="handleToggleSelectAll(Boolean($event))"
                />
              </th>
              <th class="th-row-num">#</th>
              <th v-if="tableColumns.find(c => c.key === 'employee')?.visible">Employee</th>
              <th v-if="tableColumns.find(c => c.key === 'date')?.visible">Work Date</th>
              <th v-if="tableColumns.find(c => c.key === 'overtime_type')?.visible">Overtime Type</th>
              <th v-if="tableColumns.find(c => c.key === 'requested_hours')?.visible">Requested Time</th>
              <th v-if="tableColumns.find(c => c.key === 'approved_hours')?.visible">Approved Time</th>
              <th v-if="tableColumns.find(c => c.key === 'compensation')?.visible">Compensation</th>
              <th v-if="tableColumns.find(c => c.key === 'status')?.visible">Approval Status</th>
              <th v-if="tableColumns.find(c => c.key === 'attendance_day')?.visible">Attendance Day</th>
              <th v-if="tableColumns.find(c => c.key === 'location')?.visible">Facility</th>
              <th v-if="tableColumns.find(c => c.key === 'state')?.visible">State</th>
              <th v-if="tableColumns.find(c => c.key === 'actions')?.visible" class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <!-- Empty State -->
            <tr v-if="filteredRequests.length === 0">
              <td colspan="12" class="td-empty-state">
                No overtime requests found for this filter view.
              </td>
            </tr>

            <!-- Data Rows (AGENTS.md Rule 9 Standard) -->
            <tr
              v-for="(item, _rowIdx) in paginatedRequests"
              :key="item.id"
              :class="{ 'row-selected': selectedRowIds.includes(item.id) }"
              @click="openInspectionModal(item)"
            >
              <!-- Checkbox -->
              <td class="td-checkbox" @click.stop>
                <FormCheckbox
                  :model-value="selectedRowIds.includes(item.id)"
                  @update:model-value="handleToggleRow(item.id)"
                />
              </td>
              <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>

              <!-- Name & Code Column (Rule 4 & 9: Secondary Color for Name, Code underneath) -->
              <td v-if="tableColumns.find(c => c.key === 'employee')?.visible">
                <div class="identity-cell">
                  <div class="avatar-squircle">
                    {{ item.employee_name.split(' ').map(n => n[0]).join('') }}
                  </div>
                  <div class="identity-info">
                    <span class="table-name-primary">{{ item.employee_name }}</span>
                    <span class="table-code-subtext">{{ item.code }} &bull; {{ item.employee_role }}</span>
                  </div>
                </div>
              </td>

              <!-- Date (Rule 5 & 9: Tertiary Color #737373) -->
              <td v-if="tableColumns.find(c => c.key === 'date')?.visible" class="td-tertiary">
                {{ item.date }}
              </td>

              <!-- Overtime Type (Plain text with multiplier, Rule 6 anti-badge) -->
              <td v-if="tableColumns.find(c => c.key === 'overtime_type')?.visible" class="td-tertiary">
                <span class="type-title">{{ OVERTIME_TYPE_MAP[item.overtime_type]?.label }}</span>
              </td>

              <!-- Requested Hours (Tertiary text) -->
              <td v-if="tableColumns.find(c => c.key === 'requested_hours')?.visible" class="td-tertiary font-mono">
                {{ formatMinutesToHours(item.requested_minutes) }}
              </td>

              <!-- Approved Hours (Tertiary text) -->
              <td v-if="tableColumns.find(c => c.key === 'approved_hours')?.visible" class="td-tertiary font-mono">
                {{ formatMinutesToHours(item.approved_minutes) }}
              </td>

              <!-- Compensation Mode (Rule 6: Plain text) -->
              <td v-if="tableColumns.find(c => c.key === 'compensation')?.visible" class="td-tertiary">
                <span v-if="item.compensation === 'paid'" class="comp-text">
                  Monetary Payout (100% Rate)
                </span>
                <span v-else class="comp-text">
                  Compensatory Leave
                </span>
              </td>

              <!-- Status (Rule 9: Badges strictly for lifecycle state) -->
              <td v-if="tableColumns.find(c => c.key === 'status')?.visible">
                <BaseBadge
                  clickable
                  :color="getOvertimeStatusColor(item.request_state)"
                  title="Click to change overtime status"
                  @click="handleOpenOvertimeStatusTransition(item)"
                >
                  {{ item.request_state.toUpperCase() }}
                </BaseBadge>
              </td>

              <!-- Attendance Day (FK AttendanceDay nullable, Schema line 1961) -->
              <td v-if="tableColumns.find(c => c.key === 'attendance_day')?.visible" class="td-tertiary">
                {{ item.attendance_day_id ? `#${item.attendance_day_id}` : '—' }}
              </td>

              <!-- Location (Optional Hidden by Default) -->
              <td v-if="tableColumns.find(c => c.key === 'location')?.visible" class="td-tertiary">
                {{ item.entity_name }}
              </td>

              <!-- State (Rule 9: Active / Inactive reserved for State) -->
              <td v-if="tableColumns.find(c => c.key === 'state')?.visible">
                <BaseBadge
                  clickable
                  :color="item.state === 'active' ? 'success' : 'gray'"
                  title="Click to change record state"
                  @click="handleOpenOvertimeStateTransition(item)"
                >
                  {{ item.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>

              <!-- Action Menu (Rule 8: 28x28 Action Button) -->
              <td v-if="tableColumns.find(c => c.key === 'actions')?.visible" class="td-actions" @click.stop>
                <button
                  type="button"
                  class="btn-action-dots"
                  title="Inspect & Review Overtime"
                  @click="openInspectionModal(item)"
                >
                  <Eye :size="14" />
                </button>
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
      :total="filteredRequests.length"
      @delete="handleBatchDelete"
      @close="selectedRowIds = []"
      @clear="selectedRowIds = []"
    />

    <!-- ═══ Overtime Inspection & Approval Modal ═══ -->
    <div v-if="inspectingRequest" class="modal-backdrop" @click="inspectingRequest = null">
      <div class="details-modal-box" @click.stop>
        <div class="modal-header">
          <span class="modal-title">Overtime Request Authorization &bull; {{ inspectingRequest.code }}</span>
          <button type="button" class="btn-close-modal" @click="inspectingRequest = null">
            <X :size="16" />
          </button>
        </div>

        <div class="modal-content-grid">
          <div class="info-group">
            <span class="info-label">Employee</span>
            <span class="info-val-bold">{{ inspectingRequest.employee_name }}</span>
            <span class="info-sub">{{ inspectingRequest.employee_code }} &bull; {{ inspectingRequest.employee_role }}</span>
          </div>

          <div class="info-group">
            <span class="info-label">Work Date &amp; Overtime Type</span>
            <span class="info-val">{{ inspectingRequest.date }}</span>
            <span class="info-sub">{{ OVERTIME_TYPE_MAP[inspectingRequest.overtime_type]?.label }}</span>
          </div>

          <div class="info-group">
            <span class="info-label">Evidence Attendance Day</span>
            <span class="info-val">
              {{ inspectingRequest.attendance_day_id ? `Attendance Day #${inspectingRequest.attendance_day_id}` : 'None (Pre-approved / Advance)' }}
            </span>
            <span class="info-sub">{{ inspectingRequest.attendance_day_id ? 'Linked to validated daily punch log' : 'Pre-approved extra duty hours' }}</span>
          </div>

          <div class="info-group">
            <span class="info-label">Statutory Multiplier</span>
            <span class="info-val font-bold text-blue-700">
              {{ OVERTIME_TYPE_MAP[inspectingRequest.overtime_type]?.multiplier }}× Base Hourly Rate
            </span>
            <span class="info-sub">Ethiopian Labour Proclamation statutory schedule</span>
          </div>

          <div class="info-group">
            <span class="info-label">Current Approval Lifecycle</span>
            <BaseBadge class="mt-1" :color="getOvertimeStatusColor(inspectingRequest.request_state)">
              {{ inspectingRequest.request_state.toUpperCase() }}
            </BaseBadge>
          </div>

          <div class="info-group">
            <span class="info-label">Compensation Method</span>
            <span class="info-val">
              {{ inspectingRequest.compensation === 'paid' ? 'Monetary Payout' : 'Compensatory Leave' }}
            </span>
            <span class="info-sub">
              {{ inspectingRequest.compensation === 'paid' ? 'Disbursed via PayrollInput' : 'Credits LeaveTransaction balance' }}
            </span>
          </div>

          <div class="info-group" v-if="inspectingRequest.approver_name">
            <span class="info-label">Authorized / Reviewed By</span>
            <span class="info-val">{{ inspectingRequest.approver_name }}</span>
            <span class="info-sub" v-if="inspectingRequest.approved_at">{{ inspectingRequest.approved_at.slice(0, 10) }}</span>
          </div>

          <div class="info-group full-width">
            <span class="info-label">Operational Reason</span>
            <p class="info-justification">{{ inspectingRequest.reason || 'No justification entered.' }}</p>
          </div>

          <!-- Review & Modification Controls (If Pending or Draft) -->
          <div v-if="inspectingRequest.request_state === 'pending' || inspectingRequest.request_state === 'draft'" class="review-box full-width">
            <h4 class="review-box-title">Supervisor Authorization Adjustments</h4>
            <div class="review-grid">
              <div class="form-group">
                <label class="form-label">Authorized Overtime (Minutes)</label>
                <input
                  type="number"
                  step="15"
                  v-model.number="approvalForm.approved_minutes"
                  class="modal-input"
                  min="0"
                  :max="inspectingRequest.requested_minutes"
                />
                <span class="input-hint">Approver may trim minutes (Requested: {{ inspectingRequest.requested_minutes }} mins / {{ (inspectingRequest.requested_minutes / 60).toFixed(1) }}h)</span>
              </div>

              <div class="form-group">
                <FormSelect
                  v-model="approvalForm.compensation"
                  label="Compensation Method"
                  :options="[
                    { value: 'paid', label: 'Monetary Payout (Transferred to PayrollInput)' },
                    { value: 'compensatory_leave', label: 'Compensatory Rest (Credits LeaveTransaction)' }
                  ]"
                  placeholder="Select Compensation"
                  hint="Choose monetary payroll bonus or additional compensatory rest day"
                />
              </div>
            </div>
          </div>
        </div>

        <div class="modal-footer-row">
          <AppButton variant="outline" size="sm" @click="inspectingRequest = null">
            Cancel
          </AppButton>

          <template v-if="inspectingRequest.request_state === 'pending' || inspectingRequest.request_state === 'draft'">
            <AppButton variant="destructive" size="sm" @click="handleReject">
              <template #icon-left><XCircle :size="14" /></template>
              <span>Reject Request</span>
            </AppButton>
            <AppButton variant="primary" size="sm" @click="handleApprove">
              <template #icon-left><CheckCircle2 :size="14" /></template>
              <span>Approve Overtime</span>
            </AppButton>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overtime-page {
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
  padding: 0;
  background-color: var(--alias-color-bg-canvas, #f8fafc);
  min-height: 100vh;
}

.breadcrumb-container {
  display: flex;
  align-items: center;
}

/* Metrics Grid (Rule 2 Standard) */
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 1024px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metrics-grid {
    grid-template-columns: 1fr;
  }
}

/* Sub-Section Tabs Header */
.tabs-header-wrap {
  margin-top: 4px;
  margin-bottom: -4px;
}

/* Buttons */
.btn-primary-action {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  background-color: var(--alias-color-brand-primary, #0B529C);
  color: #ffffff;
  padding: 0 16px;
  height: 38px;
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  border: none;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-primary-action:hover {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

/* Filter Controls Row */
.filter-controls-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.search-input-wrap {
  position: relative;
  width: 260px;
}

.search-icon {
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

.table-search-input {
  width: 100%;
  height: 38px;
  padding: 0 12px 0 32px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  background-color: var(--alias-color-background-primary, #fafafa);
  outline: none;
  transition: all 0.15s ease;
}

.table-search-input:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

.filter-select {
  height: 38px;
  padding: 0 12px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  outline: none;
  cursor: pointer;
}

.filter-select:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
}

/* ERP Table Standards (Rule 8 & Rule 9) */
.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  height: 34px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  background-color: var(--alias-color-background-primary, #fafafa);
  text-align: left;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-table td {
  height: 44px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-table tr:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  cursor: pointer;
}

.th-checkbox, .td-checkbox {
  width: 44px;
  text-align: center !important;
  padding-left: 14px !important;
  padding-right: 14px !important;
}

.table-checkbox {
  width: 16px;
  height: 16px;
  accent-color: #0B529C;
  cursor: pointer;
  border-radius: 4px;
}

.identity-cell {
  display: flex;
  align-items: center;
  gap: 12px;
}

.avatar-squircle {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background-color: var(--alias-color-background-info-subtle, #dff2fe);
  color: var(--alias-color-text-info, #0069a8);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
}

.identity-info {
  display: flex;
  flex-direction: column;
}

.table-name-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040); /* Rule 9 Secondary Color */
}

.table-code-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.td-tertiary {
  color: var(--alias-color-text-tertiary, #737373) !important; /* Rule 9 Tertiary Color for non-name columns */
}

.type-title {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.comp-text {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.th-actions, .td-actions {
  width: 50px;
  text-align: right;
}

.btn-action-dots {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-secondary, #404040);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.td-empty-state {
  text-align: center;
  padding: 40px !important;
  color: var(--alias-color-text-tertiary, #a1a1a1);
  font-size: var(--qmt-font-size-sm, 13px);
}

/* ─── Inspection & Review Modal ─── */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background-color: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(2px);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.details-modal-box {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 12px;
  width: 100%;
  max-width: 620px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.modal-header {
  padding: 16px 20px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.modal-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.btn-close-modal {
  background: transparent;
  border: none;
  color: var(--alias-color-text-tertiary, #a1a1a1);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
}

.btn-close-modal:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.modal-content-grid {
  padding: 20px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  max-height: 70vh;
  overflow-y: auto;
}

.info-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.info-group.full-width {
  grid-column: span 2;
}

.info-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.info-val-bold {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.info-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.info-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

.info-justification {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 10px 12px;
  margin-top: 4px;
  line-height: 1.45;
}

.review-box {
  background: var(--alias-color-background-info-surface, #f0f9ff);
  border: 1px solid var(--alias-color-border-info, #74d4ff);
  border-radius: 8px;
  padding: 14px 16px;
}

.review-box-title {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-info, #0069a8);
  margin-bottom: 12px;
}

.review-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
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

.modal-input, .modal-select {
  height: 38px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  outline: none;
}

.modal-input:focus, .modal-select:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
}

.input-hint {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.35;
}

.modal-footer-row {
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-primary, #fafafa);
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}

.btn-modal-dismiss {
  height: 38px;
  padding: 0 16px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
}

.btn-reject {
  height: 38px;
  padding: 0 16px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-error, #ffa2a2);
  background: var(--alias-color-background-error-surface, #fef2f2);
  color: var(--alias-color-text-error, #c10007);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn-reject:hover {
  background: var(--alias-color-background-error-subtle, #ffe2e2);
}

.btn-approve {
  height: 38px;
  padding: 0 18px;
  border-radius: 8px;
  border: none;
  background: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn-approve:hover {
  background: var(--alias-color-background-brand-blue-hover, #0d457f);
}
</style>
