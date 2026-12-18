<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus, Search, MoreVertical, CheckCircle2,
  FileText, X, Eye, Check,
  LifeBuoy
} from 'lucide-vue-next';;

import AppBreadcrumb from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import MetricCard from '../../components/MetricCard.vue';
import BaseBadge from '../../components/BaseBadge.vue';
import AppDataTable from '../../components/AppDataTable.vue';
import TableFloatingBar from '../../components/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import QuickCreateModal from '../../components/QuickCreateModal.vue';
import FormInput from '../../components/FormInput.vue';
import FormSelect from '../../components/FormSelect.vue';
import FormTextarea from '../../components/FormTextarea.vue';

import {
  serviceRequestsData,
  createServiceRequest,
  updateServiceRequest,
  assignServiceRequest,
  resolveServiceRequest,
  updateServiceRequestState,
  deleteServiceRequest,
  type HRServiceRequestRecord,
  type HRServiceRequestCategory,
  type HRServiceRequestState
} from './hrServiceRequestData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete } = useConfirmDelete();
const { openStatusModal } = useStatusTransitionModal();

const requestStateList: HRServiceRequestState[] = ['open', 'assigned', 'in_progress', 'resolved', 'closed', 'cancelled'];
const handleOpenRequestStatusTransition = (item: HRServiceRequestRecord) => {
  const reasonRequired = new Set(['closed', 'cancelled']);
  openStatusModal({
    entityType: 'HR Service Request',
    entityName: `${item.subject} (${item.code})`,
    current: item.request_state_lookup_value_id,
    currentLabel: formatRequestState(item.request_state_lookup_value_id),
    currentColor: getRequestStateColor(item.request_state_lookup_value_id),
    options: requestStateList.map((st) => ({
      value: st,
      label: formatRequestState(st),
      color: getRequestStateColor(st),
      requiresReason: reasonRequired.has(st),
      reasonLabel: `${formatRequestState(st)} Reason`,
      reasonPlaceholder: `Enter resolution or reason for marking ${item.code} as ${formatRequestState(st)}...`
    })),
    onApply: (nextStatus, reason) => {
      updateServiceRequestState(item.id, nextStatus as HRServiceRequestState);
      toast.success(
        `${item.code} updated to ${formatRequestState(nextStatus as HRServiceRequestState)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleBulkDeleteRequests = async () => {
  const count = selectedIds.value.length;
  if (count === 0) return;
  const single = count === 1 ? serviceRequestsData.value.find(r => r.id === selectedIds.value[0]) : undefined;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'HR Service Request' : 'HR Service Requests',
    entityName: single ? `${single.code} — ${single.subject}` : `${count} selected service requests`,
    count
  });
  if (!ok) return;
  selectedIds.value.forEach(id => deleteServiceRequest(id));
  toast.success(`Deleted ${count} service request${count === 1 ? '' : 's'}.`);
  selectedIds.value = [];
};

const handleBulkExportRequests = () => {
  const count = selectedIds.value.length;
  toast.success(`Exported ${count} service request${count === 1 ? '' : 's'}.`);
  selectedIds.value = [];
};

// ─── BREADCRUMBS (Rule 3: Exact Sidebar Page Name Only) ───────────────────
const breadcrumbs = [
  { label: 'HR Service Requests' }
];

// ─── KPI METRICS (Rule 2) ─────────────────────────────────────────────────
const totalRequests = computed(() => serviceRequestsData.value.length);
const openRequests = computed(() =>
  serviceRequestsData.value.filter(r => r.request_state_lookup_value_id === 'open').length
);
const inProgressRequests = computed(() =>
  serviceRequestsData.value.filter(r => ['assigned', 'in_progress'].includes(r.request_state_lookup_value_id)).length
);
const resolvedClosedRequests = computed(() =>
  serviceRequestsData.value.filter(r => ['resolved', 'closed'].includes(r.request_state_lookup_value_id)).length
);

// ─── SECONDARY TABS (Rule 1: UnderlineTabs for Sub-views) ─────────────────
type TabId = 'all' | 'open' | 'in_progress' | 'resolved' | 'closed';
const activeTab = ref<TabId>('all');

const statusTabs = computed<UnderlineTabItem<TabId>[]>(() => [
  { id: 'all', label: 'All Requests', count: serviceRequestsData.value.length },
  { id: 'open', label: 'Open', count: openRequests.value, badgeVariant: 'primary' },
  { id: 'in_progress', label: 'In Progress', count: inProgressRequests.value, badgeVariant: 'warning' },
  { id: 'resolved', label: 'Resolved', count: serviceRequestsData.value.filter(r => r.request_state_lookup_value_id === 'resolved').length, badgeVariant: 'success' },
  { id: 'closed', label: 'Closed', count: serviceRequestsData.value.filter(r => r.request_state_lookup_value_id === 'closed').length }
]);

// ─── SEARCH & FILTERING ──────────────────────────────────────────────────
const searchQuery = ref('');

const filteredRequests = computed(() => {
  return serviceRequestsData.value.filter(r => {
    // Tab filtering
    if (activeTab.value === 'open' && r.request_state_lookup_value_id !== 'open') return false;
    if (activeTab.value === 'in_progress' && !['assigned', 'in_progress'].includes(r.request_state_lookup_value_id)) return false;
    if (activeTab.value === 'resolved' && r.request_state_lookup_value_id !== 'resolved') return false;
    if (activeTab.value === 'closed' && r.request_state_lookup_value_id !== 'closed') return false;

    // Search query filtering
    if (searchQuery.value.trim()) {
      const q = searchQuery.value.toLowerCase();
      const matchSubject = r.subject.toLowerCase().includes(q);
      const matchCode = r.code.toLowerCase().includes(q);
      const matchEmp = r.employee_name.toLowerCase().includes(q);
      const matchEmpCode = r.employee_code.toLowerCase().includes(q);
      const matchHandler = (r.assigned_to_name || '').toLowerCase().includes(q);
      if (!matchSubject && !matchCode && !matchEmp && !matchEmpCode && !matchHandler) return false;
    }
    return true;
  });
});

// ─── SELECTION ───────────────────────────────────────────────────────────
const selectedIds = ref<number[]>([]);
const isAllSelected = computed(() => {
  return (
    filteredRequests.value.length > 0 &&
    filteredRequests.value.every(r => selectedIds.value.includes(r.id))
  );
});

const toggleSelectAll = () => {
  if (isAllSelected.value) {
    selectedIds.value = [];
  } else {
    selectedIds.value = filteredRequests.value.map(r => r.id);
  }
};

const toggleSelectRow = (id: number) => {
  const idx = selectedIds.value.indexOf(id);
  if (idx !== -1) {
    selectedIds.value.splice(idx, 1);
  } else {
    selectedIds.value.push(id);
  }
};

import { type ColumnDef } from '../../components/BaseTable.vue';

// ─── TABLE COLUMNS (Exact Match to Figma Design 7528:132644) ────────────
const tableColumns = ref<ColumnDef[]>([
  { key: 'subject', label: 'Name', visible: true },
  { key: 'audience', label: 'Audience', visible: true },
  { key: 'category', label: 'Service Category', visible: true },
  { key: 'assigned_to', label: 'Assigned Handler', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'actions', label: 'Actions', visible: true }
]);

const handleToggleColumn = (colKey: string) => {
  const col = tableColumns.value.find(c => c.key === colKey);
  if (col) col.visible = !col.visible;
};

const isColumnVisible = (key: string) => {
  const col = tableColumns.value.find(c => c.key === key);
  return col ? (col.visible !== false) : true;
};

const getRequestStateColor = (stateId: string): 'blue' | 'warning' | 'success' | 'gray' | 'error' => {
  switch (stateId) {
    case 'resolved': return 'success';
    case 'open': return 'blue';
    case 'assigned':
    case 'in_progress':
      return 'warning';
    case 'closed': return 'gray';
    case 'cancelled': return 'error';
    default: return 'gray';
  }
};

// ─── QUICK CREATE MODAL (AGENTS.md Rule 4: <= 5 Required Fields Standard) ─
const showQuickCreate = ref(false);

const quickForm = ref<{
  employee_id: number;
  entity_id: number;
  category: HRServiceRequestCategory;
  subject: string;
  description: string;
}>({
  employee_id: 22,
  entity_id: 1,
  category: 'letter',
  subject: '',
  description: ''
});

const employeeOptions = [
  { value: 22, label: 'Hana Mesfin Tadesse (EMP-0022 - Finance)' },
  { value: 14, label: 'Solomon Bekele Worku (EMP-0014 - HR)' },
  { value: 31, label: 'Helen Berhanu Haile (EMP-0031 - Talent)' },
  { value: 44, label: 'Dawit Tadesse Mengistu (EMP-0044 - Audit)' },
  { value: 15, label: 'Yared Alemu Kassaye (EMP-0015 - IT)' },
  { value: 12, label: 'Abebe Kebede Wolde (EMP-0012 - Retail)' }
];

const categoryOptions = [
  { value: 'letter', label: 'Official Employee Letter' },
  { value: 'id_card', label: 'Staff ID & RFID Card' },
  { value: 'payslip_copy', label: 'Certified Payslip Copy' },
  { value: 'data_correction', label: 'Profile Data Correction' },
  { value: 'benefit_inquiry', label: 'Benefits & Medical Insurance' },
  { value: 'general', label: 'General HR Inquiry' }
];

const entityOptions = [
  { value: 1, label: 'Haleta Corporate Headquarters' },
  { value: 3, label: 'Haleta Addis Ababa Branch' }
];

const handleOpenQuickCreate = () => {
  quickForm.value = {
    employee_id: 22,
    entity_id: 1,
    category: 'letter',
    subject: '',
    description: ''
  };
  showQuickCreate.value = true;
};

const handleSaveQuickCreate = () => {
  if (!quickForm.value.subject.trim()) {
    alert('Please enter a request subject.');
    return;
  }

  const emp = employeeOptions.find(e => e.value === quickForm.value.employee_id);
  const empName = emp ? emp.label.split(' (')[0] : 'Employee';
  const empCode = emp ? emp.label.split('(')[1]?.split(' -')[0] || 'EMP-0000' : 'EMP-0000';

  createServiceRequest({
    employee_id: quickForm.value.employee_id,
    employee_name: empName,
    employee_code: empCode,
    department: 'Corporate Department',
    position: 'Staff Member',
    tenant_id: 1,
    entity_id: quickForm.value.entity_id,
    entity_name: quickForm.value.entity_id === 3 ? 'Haleta Addis Ababa Branch' : 'Haleta Corporate Headquarters',
    category_lookup_value_id: quickForm.value.category,
    subject: quickForm.value.subject.trim(),
    description: quickForm.value.description.trim() || null,
    request_state_lookup_value_id: 'open',
    assigned_to_employee_id: null,
    assigned_to_name: null,
    linked_reference: null,
    resolution_note: null,
    resolved_at: null,
    user_id: 7,
    state: 'active'
  });

  showQuickCreate.value = false;
};

// Expand to full form (Rule 4)
const handleExpandFullForm = () => {
  showQuickCreate.value = false;
  router.push({
    path: '/hr/service-requests/create',
    query: {
      employee_id: quickForm.value.employee_id.toString(),
      entity_id: quickForm.value.entity_id.toString(),
      category: quickForm.value.category,
      subject: quickForm.value.subject,
      description: quickForm.value.description
    }
  });
};

// ─── FORMATTERS & HELPERS ─────────────────────────────────────────────────
const formatCategory = (cat: HRServiceRequestCategory) => {
  switch (cat) {
    case 'letter': return 'Letter Request';
    case 'id_card': return 'Staff ID Card';
    case 'payslip_copy': return 'Payslip Copy';
    case 'data_correction': return 'Profile Data Correction';
    case 'benefit_inquiry': return 'Benefit Inquiry';
    case 'general': return 'General Inquiry';
    default: return cat;
  }
};

const formatRequestState = (state: HRServiceRequestState) => {
  switch (state) {
    case 'open': return 'Open';
    case 'assigned': return 'Assigned';
    case 'in_progress': return 'In Progress';
    case 'resolved': return 'Resolved';
    case 'closed': return 'Closed';
    case 'cancelled': return 'Cancelled';
    default: return state;
  }
};

// Universal Date Formatting Standard (Rule 22: MMM D, YYYY)
const formatDate = (dateStr: string | null | undefined) => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

// ─── DETAIL & FULFILLMENT MODAL ───────────────────────────────────────────
const selectedRequest = ref<HRServiceRequestRecord | null>(null);
const showDetailModal = ref(false);
const detailResolutionNote = ref('');
const detailAssigneeId = ref<number>(14);

const openDetailModal = (item: HRServiceRequestRecord) => {
  selectedRequest.value = item;
  detailResolutionNote.value = item.resolution_note || '';
  detailAssigneeId.value = item.assigned_to_employee_id || 14;
  showDetailModal.value = true;
};

const closeDetailModal = () => {
  showDetailModal.value = false;
  selectedRequest.value = null;
};

const handleAssignInModal = () => {
  if (!selectedRequest.value) return;
  const handler = employeeOptions.find(e => e.value === detailAssigneeId.value);
  const handlerName = handler ? handler.label.split(' (')[0] : 'Solomon Bekele Worku';
  assignServiceRequest(selectedRequest.value.id, detailAssigneeId.value, handlerName);
};

const handleResolveInModal = () => {
  if (!selectedRequest.value) return;
  if (!detailResolutionNote.value.trim()) {
    alert('Please enter a resolution note.');
    return;
  }

  // If category is letter, simulate linking to letter #67 per schema example line 2251
  if (selectedRequest.value.category_lookup_value_id === 'letter' && !selectedRequest.value.linked_reference) {
    resolveServiceRequest(
      selectedRequest.value.id,
      detailResolutionNote.value.trim(),
      67,
      'LTR-2026-0067'
    );
  } else {
    resolveServiceRequest(selectedRequest.value.id, detailResolutionNote.value.trim());
  }
  closeDetailModal();
};

const handleCloseInModal = () => {
  if (!selectedRequest.value) return;
  updateServiceRequestState(selectedRequest.value.id, 'closed');
  closeDetailModal();
};

// ─── ACTION MENU POPUP ───────────────────────────────────────────────────
const openActionMenuId = ref<number | null>(null);

const toggleActionMenu = (id: number, event: MouseEvent) => {
  event.stopPropagation();
  openActionMenuId.value = openActionMenuId.value === id ? null : id;
};

const closeActionMenu = () => {
  openActionMenuId.value = null;
};

const handleDirectResolve = (item: HRServiceRequestRecord) => {
  closeActionMenu();
  openDetailModal(item);
};

const handleCancelRequest = (item: HRServiceRequestRecord) => {
  closeActionMenu();
  if (confirm(`Cancel service request ${item.code}?`)) {
    updateServiceRequestState(item.id, 'cancelled');
  }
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
  <div class="service-requests-page" @click="closeActionMenu">
    <!-- Breadcrumb (Rule 3) -->
    <div class="page-breadcrumb">
      <AppBreadcrumb :items="breadcrumbs" />
    </div>

    <!-- KPI Metric Cards -->
    <div class="metrics-grid">
      <MetricCard
        label="TOTAL REQUESTS"
        :value="totalRequests"
        subtext="All employee service tickets logged"
      />
      <MetricCard
        label="OPEN & UNASSIGNED"
        :value="openRequests"
        subtext="Pending first triage review"
      />
      <MetricCard
        label="IN PROGRESS"
        :value="inProgressRequests"
        subtext="Assigned & active HR fulfillment"
      />
      <MetricCard
        label="RESOLVED & CLOSED"
        :value="resolvedClosedRequests"
        subtext="Successfully completed tickets"
      />
    </div>

    <!-- Unified Table Card (Rule 10 & Figma Screen 7528:132644) -->
    <div class="table-card-wrapper">
      <AppDataTable
        title="HR Service Requests"
        subtitle="Manage employee helpdesk tickets, document issuing requests, profile corrections, and benefits inquiries."
        v-model:searchQuery="searchQuery"
        searchPlaceholder="Search service request..."
        :columns="tableColumns"
        @toggle-column="handleToggleColumn"
        :totalEntries="filteredRequests.length"
        v-model:currentPage="currentPage"
        v-model:perPage="perPage"
        :showPagination="true"
      >
        <!-- Table Toolbar Actions Slot -->
        <template #actions>
          <AppButton variant="primary" size="sm" @click="handleOpenQuickCreate">
  <template #icon-left><Plus :size="15" /></template>
  Create Service Request
</AppButton>
        </template>

        <!-- Search Bar -->
        <template #search>
          <div class="table-search-box">
            <Search :size="14" class="search-icon" />
            <input
              v-model="searchQuery"
              type="text"
              class="search-input"
              placeholder="Search service request..."
            />
          </div>
        </template>

        <!-- Data Table (Rules 8, 9 & Figma Columns: Name, Audience, Category, Handler, Status, Actions) -->
        <template #default>
          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-checkbox">
                  <input
                    type="checkbox"
                    :checked="isAllSelected"
                    class="table-checkbox"
                    @change="toggleSelectAll"
                  />
                </th>
                <th class="th-row-num">#</th>
                <th v-if="isColumnVisible('subject')">Name</th>
                <th v-if="isColumnVisible('audience')">Audience</th>
                <th v-if="isColumnVisible('category')">Service Category</th>
                <th v-if="isColumnVisible('assigned_to')">Assigned Handler</th>
                <th v-if="isColumnVisible('status')">Status</th>
                <th v-if="isColumnVisible('actions')" class="th-actions"></th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(item, _rowIdx) in paginatedRequests"
                :key="item.id"
                class="erp-table-row"
                :class="{ 'row-selected': selectedIds.includes(item.id) }"
              >
                <!-- Checkbox -->
                <td class="td-checkbox">
                  <input
                    type="checkbox"
                    :checked="selectedIds.includes(item.id)"
                    class="table-checkbox"
                    @change="toggleSelectRow(item.id)"
                  />
                </td>
                <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>

                <!-- Subject & Code (Figma Standard: Subject on top, Code below) -->
                <td v-if="isColumnVisible('subject')" class="td-subject">
                  <div class="subject-cell-wrapper" @click="openDetailModal(item)">
                    <span class="table-name-primary">{{ item.subject }}</span>
                    <span class="table-code-subtext">{{ item.code }}</span>
                  </div>
                </td>

                <!-- Audience / Requester Scope -->
                <td v-if="isColumnVisible('audience')" class="td-audience">
                  <span class="tertiary-text">{{ item.department || 'All Employees' }}</span>
                </td>

                <!-- Category (Rule 6: Anti-Badge Standard, plain text in tertiary color) -->
                <td v-if="isColumnVisible('category')" class="td-category">
                  <span class="tertiary-text">{{ formatCategory(item.category_lookup_value_id) }}</span>
                </td>

                <!-- Assigned Handler (Rule 8: Plain text in tertiary color) -->
                <td v-if="isColumnVisible('assigned_to')" class="td-handler">
                  <span class="tertiary-text">{{ item.assigned_to_name || '— (Unassigned)' }}</span>
                </td>

                <!-- Status (Figma Status Pill) -->
                <td v-if="isColumnVisible('status')">
                  <BaseBadge
                    clickable
                    :color="getRequestStateColor(item.request_state_lookup_value_id)"
                    title="Click to change request status"
                    @click="handleOpenRequestStatusTransition(item)"
                  >
                    {{ formatRequestState(item.request_state_lookup_value_id) }}
                  </BaseBadge>
                </td>

                <!-- Actions Menu -->
                <td v-if="isColumnVisible('actions')" class="td-actions">
                  <div class="action-dropdown-wrap">
                    <button
                      type="button"
                      class="btn-action-dots"
                      @click="toggleActionMenu(item.id, $event)"
                    >
                      <MoreVertical :size="15" />
                    </button>

                    <div
                      v-if="openActionMenuId === item.id"
                      class="action-menu-dropdown"
                      @click.stop
                    >
                      <button
                        type="button"
                        class="menu-item"
                        @click="openDetailModal(item); closeActionMenu()"
                      >
                        <Eye :size="13" />
                        <span>View Ticket Details</span>
                      </button>
                      <button
                        v-if="['open', 'assigned', 'in_progress'].includes(item.request_state_lookup_value_id)"
                        type="button"
                        class="menu-item"
                        @click="handleDirectResolve(item)"
                      >
                        <Check :size="13" />
                        <span>Resolve Ticket</span>
                      </button>
                      <button
                        v-if="item.request_state_lookup_value_id === 'resolved'"
                        type="button"
                        class="menu-item"
                        @click="updateServiceRequestState(item.id, 'closed'); closeActionMenu()"
                      >
                        <CheckCircle2 :size="13" />
                        <span>Close Ticket</span>
                      </button>
                      <button
                        v-if="item.request_state_lookup_value_id !== 'cancelled'"
                        type="button"
                        class="menu-item menu-item-danger"
                        @click="handleCancelRequest(item)"
                      >
                        <X :size="13" />
                        <span>Cancel Request</span>
                      </button>
                    </div>
                  </div>
                </td>
              </tr>

              <!-- Empty State -->
              <tr v-if="filteredRequests.length === 0">
                <td colspan="10" class="td-empty">
                  <LifeBuoy :size="32" class="empty-icon" />
                  <p class="empty-title">No service requests found</p>
                  <p class="empty-sub">There are no tickets matching the current filter criteria.</p>
                </td>
              </tr>
            </tbody>
          </table>
        </template>
      </AppDataTable>
    </div>

    <!-- ─── QUICK CREATE MODAL (AGENTS.md Rule 4 & 15: <= 5 Essential Fields, Zero Textareas) ── -->
    <QuickCreateModal
      v-model:show="showQuickCreate"
      title="Create HR Service Request"
      @save="handleSaveQuickCreate"
      @expand="handleExpandFullForm"
    >
      <div class="quick-modal-body">
        <FormSelect
          v-model="quickForm.employee_id"
          label="Requester Employee *"
          :options="employeeOptions"
        />

        <div class="form-grid-2">
          <FormSelect
            v-model="quickForm.category"
            label="Service Category *"
            :options="categoryOptions"
          />
          <FormSelect
            v-model="quickForm.entity_id"
            label="Owning Entity *"
            :options="entityOptions"
          />
        </div>

        <FormInput
          v-model="quickForm.subject"
          label="Request Subject *"
          required
        />
      </div>
    </QuickCreateModal>

    <!-- ─── TICKET DETAIL & FULFILLMENT MODAL ─────────────────────────────── -->
    <div v-if="showDetailModal && selectedRequest" class="detail-backdrop" @click.self="closeDetailModal">
      <div class="detail-modal-card">
        <!-- Modal Header -->
        <div class="detail-header">
          <div>
            <div class="ticket-badge-row">
              <span class="ticket-code-pill">{{ selectedRequest.code }}</span>
              <BaseBadge :color="getRequestStateColor(selectedRequest.request_state_lookup_value_id)">
                {{ formatRequestState(selectedRequest.request_state_lookup_value_id) }}
              </BaseBadge>
            </div>
            <h3 class="detail-subject-title">{{ selectedRequest.subject }}</h3>
          </div>
          <button type="button" class="btn-close-modal" @click="closeDetailModal">
            <X :size="18" />
          </button>
        </div>

        <!-- Modal Body Content -->
        <div class="detail-body-scroll">
          <!-- Requester Card -->
          <div class="info-block-card">
            <h4 class="block-title">Requester Information</h4>
            <div class="requester-grid">
              <div>
                <span class="field-label">Employee</span>
                <p class="field-val">{{ selectedRequest.employee_name }} ({{ selectedRequest.employee_code }})</p>
              </div>
              <div>
                <span class="field-label">Department & Role</span>
                <p class="field-val">{{ selectedRequest.department }} • {{ selectedRequest.position }}</p>
              </div>
              <div>
                <span class="field-label">Category</span>
                <p class="field-val">{{ formatCategory(selectedRequest.category_lookup_value_id) }}</p>
              </div>
              <div>
                <span class="field-label">Logged Date</span>
                <p class="field-val">{{ formatDate(selectedRequest.created_at) }}</p>
              </div>
            </div>
          </div>

          <!-- Description -->
          <div class="info-block-card">
            <h4 class="block-title">Request Context</h4>
            <p class="desc-text">{{ selectedRequest.description || 'No detailed description provided.' }}</p>
          </div>

          <!-- Assignment & Handler -->
          <div class="info-block-card">
            <h4 class="block-title">Handler Assignment</h4>
            <div class="assignment-row">
              <div class="select-handler-wrap">
                <FormSelect
                  v-model="detailAssigneeId"
                  label="Assigned HR Specialist"
                  :options="employeeOptions"
                />
              </div>
              <button
                type="button"
                class="btn-reassign"
                @click="handleAssignInModal"
              >
                Assign Handler
              </button>
            </div>
          </div>

          <!-- Letter Category Fulfillment Banner -->
          <div v-if="selectedRequest.category_lookup_value_id === 'letter'" class="letter-fulfillment-box">
            <FileText :size="18" class="letter-box-icon" />
            <div class="letter-box-text">
              <span class="letter-box-title">Letter Category Fulfillment</span>
              <p class="letter-box-desc">
                Per schema note, letter tickets are fulfilled by issuing an <code>EmployeeLetter</code> and linking its ID. Resolving this ticket will cross-link it to Employee Letter #67 (<code>LTR-2026-0067</code>).
              </p>
            </div>
          </div>

          <!-- Resolution Note (when resolving or resolved) -->
          <div class="info-block-card">
            <h4 class="block-title">Resolution Notes & Findings</h4>
            <FormTextarea
              v-model="detailResolutionNote"
              label="Resolution Note *"
              rows="3"
            />
            <p v-if="selectedRequest.resolved_at" class="resolved-timestamp">
              Resolved at: {{ new Date(selectedRequest.resolved_at).toLocaleString('en-GB') }}
            </p>
          </div>
        </div>

        <!-- Modal Footer Actions -->
        <div class="detail-footer">
          <AppButton variant="outline" size="sm" @click="closeDetailModal">
            Close
          </AppButton>
          <div class="footer-right-actions">
            <AppButton
              v-if="['open', 'assigned', 'in_progress'].includes(selectedRequest.request_state_lookup_value_id)"
              variant="primary"
              size="sm"
              @click="handleResolveInModal"
            >
              <template #icon-left><Check :size="14" /></template>
              <span>Mark as Resolved</span>
            </AppButton>
            <AppButton
              v-if="selectedRequest.request_state_lookup_value_id === 'resolved'"
              variant="primary"
              size="sm"
              @click="handleCloseInModal"
            >
              <template #icon-left><CheckCircle2 :size="14" /></template>
              <span>Close Ticket</span>
            </AppButton>
          </div>
        </div>
      </div>
    </div>

    <TableFloatingBar
      :show="selectedIds.length > 0"
      :selected-count="selectedIds.length"
      :total-count="filteredRequests.length"
      :show-change-status="false"
      :show-duplicate="false"
      :show-edit="false"
      :show-deactivate="false"
      @selectAll="() => (selectedIds = filteredRequests.map(r => r.id))"
      @delete="handleBulkDeleteRequests"
      @export="handleBulkExportRequests"
      @clear="selectedIds = []"
    />
  </div>
</template>

<style scoped>
.service-requests-page {
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
  padding: 0;
  background-color: var(--alias-color-background-primary, #fafafa);
  min-height: 100vh;
}

.page-breadcrumb {
  margin-bottom: -4px;
}

/* Metrics Grid (Rule 2 & Figma Layout) */
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

/* Table Card Wrapper (Rule 10) */
.table-card-wrapper {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 12px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  overflow: hidden;
}

/* Table Toolbar Buttons */
.btn-primary-add {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 16px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  border: none;
  border-radius: 8px; /* Rule 6: 8-10px well-rounded rectangle */
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-primary-add:hover {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

.table-search-box {
  position: relative;
  width: 320px;
}

.search-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--alias-color-text-tertiary, #a1a1a1);
  pointer-events: none;
}

.search-input {
  width: 100%;
  height: 36px;
  padding: 0 12px 0 34px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  outline: none;
  transition: border-color 0.15s ease;
}

.search-input:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

/* Table Styles (Rule 8, 9) */
.erp-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

.erp-table th {
  height: 34px;
  padding: 8px 16px;
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-table td {
  height: 38px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-table-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.row-selected {
  background-color: var(--alias-color-background-primary, #fafafa) !important;
}

.th-checkbox,
.td-checkbox {
  width: 36px;
  padding-right: 0 !important;
  text-align: center;
}

.table-checkbox {
  cursor: pointer;
  width: 15px;
  height: 15px;
  accent-color: #0B529C;
}

/* Name/Subject column (Rule 9: Secondary color #404040 for Name, Tertiary for others) */
.subject-cell-wrapper {
  display: flex;
  flex-direction: column;
  cursor: pointer;
}

.table-name-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040); /* Rule 9: Secondary Color for Name/Subject */
}

.table-code-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin-top: 2px;
}

.table-name-tertiary {
  display: block;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040); /* Rule 5/9: Tertiary for right columns */
}

.table-sub-tertiary {
  display: block;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

.tertiary-text {
  color: var(--alias-color-text-tertiary, #737373); /* Rule 5/9 */
  font-size: var(--qmt-font-size-xs, 11px);
}

/* Linked Fulfillment cell */
.linked-badge-cell {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
}

.link-icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

/* Action Dropdown Menu */
.th-actions,
.td-actions {
  width: 44px;
  text-align: right;
  padding-right: 12px !important;
}

.action-dropdown-wrap {
  position: relative;
  display: inline-block;
}

.btn-action-dots {
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  border-radius: 6px;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.action-menu-dropdown {
  position: absolute;
  right: 0;
  top: 100%;
  margin-top: 4px;
  width: 175px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  padding: 4px;
  z-index: 50;
}

.menu-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  background: transparent;
  border: none;
  border-radius: 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.menu-item:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.menu-item-danger {
  color: var(--alias-color-icon-error, #e7000b);
}

.menu-item-danger:hover {
  background-color: var(--alias-color-background-error-surface, #fef2f2);
  color: var(--alias-color-text-error, #c10007);
}

/* Empty State */
.td-empty {
  text-align: center;
  padding: 48px 16px !important;
}

.empty-icon {
  margin: 0 auto 12px;
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

.empty-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0 0 4px 0;
}

.empty-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 0;
}

/* Quick Create Form Grid */
.quick-modal-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

/* Detail Modal Styles */
.detail-backdrop {
  position: fixed;
  inset: 0;
  background-color: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  backdrop-filter: blur(2px);
}

.detail-modal-card {
  width: 680px;
  max-width: 95vw;
  max-height: 90vh;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 12px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.detail-header {
  padding: 18px 24px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.ticket-badge-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.ticket-code-pill {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  padding: 2px 8px;
  border-radius: 6px;
}

.detail-subject-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.btn-close-modal {
  background: transparent;
  border: none;
  color: var(--alias-color-text-tertiary, #a1a1a1);
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
}

.btn-close-modal:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.detail-body-scroll {
  padding: 20px 24px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.info-block-card {
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 14px 16px;
}

.block-title {
  margin: 0 0 10px 0;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--alias-color-text-tertiary, #737373);
}

.requester-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.field-label {
  display: block;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #a1a1a1);
  margin-bottom: 2px;
}

.field-val {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.desc-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1.5;
}

.assignment-row {
  display: flex;
  align-items: flex-end;
  gap: 12px;
}

.select-handler-wrap {
  flex: 1;
}

.btn-reassign {
  height: 38px;
  padding: 0 14px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-radius: 8px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
  cursor: pointer;
}

.btn-reassign:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.letter-fulfillment-box {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  border-radius: 8px;
  padding: 12px 16px;
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.letter-box-icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
  margin-top: 2px;
  flex-shrink: 0;
}

.letter-box-title {
  display: block;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
  margin-bottom: 2px;
}

.letter-box-desc {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  color: #1e3a8a;
  line-height: 1.45;
}

.resolved-timestamp {
  margin: 8px 0 0 0;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-success, #007a55);
  font-style: italic;
}

.detail-footer {
  padding: 14px 24px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.btn-cancel {
  height: 38px;
  padding: 0 16px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
}

.footer-right-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-resolve-primary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 16px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
}

.btn-resolve-primary:hover {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

.btn-close-ticket {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 16px;
  background-color: #10b981;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
}

.btn-close-ticket:hover {
  background-color: #059669;
}
</style>
