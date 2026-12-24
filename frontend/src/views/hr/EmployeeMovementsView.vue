<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus, MoreVertical,
  CheckCircle2, Eye, Check, X,
  Clock, GitPullRequest, Briefcase
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable from '../../components/common/tables/AppDataTable.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { type ColumnDef } from '../../components/common/tables/BaseTable.vue';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';

const router = useRouter();

// ─── Breadcrumb (Image 3: "[Monitor] > Employee Movement") ───
const breadcrumbItems = [
  { label: 'Employee Movement' }
];

// ─── Table Columns (Matching Figma 6624:99272) ───
const tableColumns = ref<ColumnDef[]>([
  { key: 'select', label: '', width: '40px', sortable: false, visible: true },
  { key: 'name', label: 'Name', sortable: true, visible: true },
  { key: 'movement_type', label: 'Movement Type', sortable: true, visible: true },
  { key: 'transition', label: 'Transition Detail', sortable: false, visible: true },
  { key: 'effective_date', label: 'Effective Date', sortable: true, visible: true },
  { key: 'status', label: 'Status', sortable: true, visible: true },
  { key: 'actions', label: 'Actions', width: '60px', sortable: false, visible: true }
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

// ─── Datasets Aligned with Image 3 ───
export interface MovementDirectoryRecord {
  id: number;
  code: string;
  employee_id: number;
  name: string;
  emp_code: string;
  avatar: string;
  movement_type: string;
  from_position: string;
  to_position: string;
  effective_date: string;
  status: 'pending' | 'approved' | 'rejected' | 'effected';
  require_guarantee_refresh?: boolean;
}

const movements = ref<MovementDirectoryRecord[]>([
  {
    id: 1,
    code: 'MOV-2026-0012',
    employee_id: 12,
    name: 'Abebe Kebede',
    emp_code: 'EMP 0012',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    movement_type: 'Lateral Transfer',
    from_position: 'Inventory Controller',
    to_position: 'Inventory Controller',
    effective_date: 'Jul 8, 2026',
    status: 'rejected',
    require_guarantee_refresh: false
  },
  {
    id: 2,
    code: 'MOV-2026-0018',
    employee_id: 18,
    name: 'Kidst Tesfaye',
    emp_code: 'EMP 0018',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    movement_type: 'Promotion',
    from_position: 'HQ Security',
    to_position: 'Plant Security Guard',
    effective_date: 'Jul 8, 2026',
    status: 'pending'
  },
  {
    id: 3,
    code: 'MOV-2026-0812',
    employee_id: 812,
    name: 'Mihret Abera',
    emp_code: 'EMP 0812',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
    movement_type: 'Hire',
    from_position: 'Inventory Controller',
    to_position: 'Inventory Controller',
    effective_date: 'Jul 8, 2026',
    status: 'effected'
  },
  {
    id: 4,
    code: 'MOV-2026-0124',
    employee_id: 124,
    name: 'Almaz Kebede',
    emp_code: 'EMP 00124',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    movement_type: 'Promotion',
    from_position: 'Junior Accountant',
    to_position: 'Senior Accountant',
    effective_date: 'Oct 12, 2026',
    status: 'pending',
    require_guarantee_refresh: true
  }
]);

// ─── Filter & Search State ───
const searchQuery = ref('');
const statusFilter = ref<'all' | 'pending' | 'approved' | 'effected' | 'rejected'>('all');
const selectedRowIds = ref<number[]>([]);
const { toast } = useToast();
const { openStatusModal } = useStatusTransitionModal();

const handleOpenStatusTransition = (item: typeof movements.value[number]) => {
  openStatusModal({
    entityType: 'Employee Movement',
    entityName: `${item.name} (${item.emp_code})`,
    current: item.status,
    currentLabel: item.status.charAt(0).toUpperCase() + item.status.slice(1),
    currentColor: getStatusColor(item.status),
    preset: 'movement',
    onApply: (nextStatus, reason) => {
      item.status = nextStatus as typeof item.status;
      toast.success(
        `${item.name} movement status updated to ${nextStatus.charAt(0).toUpperCase() + nextStatus.slice(1)}${reason ? ` (${reason})` : ''}`
      );
    }
  });
};

const movementMetrics = computed(() => {
  const pendingCount = movements.value.filter(m => m.status === 'pending').length;
  const approvedCount = movements.value.filter(m => m.status === 'approved').length;
  const effectedCount = movements.value.filter(m => m.status === 'effected').length;
  return {
    awaitingAction: pendingCount,
    allPending: pendingCount,
    readyToEffect: approvedCount,
    total: movements.value.length,
    effectedCount
  };
});

const getStatusColor = (status: string): 'success' | 'indigo' | 'error' | 'warning' | 'blue' => {
  switch (status) {
    case 'approved': return 'success';
    case 'effected': return 'indigo';
    case 'rejected': return 'error';
    case 'pending': return 'warning';
    default: return 'blue';
  }
};

const showToast = (msg: string) => {
  toast.success(msg);
};

const filteredMovements = computed(() => {
  let rows = movements.value;
  if (statusFilter.value !== 'all') {
    rows = rows.filter(m => m.status === statusFilter.value);
  }
  if (!searchQuery.value) return rows;
  const q = searchQuery.value.toLowerCase().trim();
  return rows.filter(m =>
    m.name.toLowerCase().includes(q) ||
    m.emp_code.toLowerCase().includes(q) ||
    m.movement_type.toLowerCase().includes(q) ||
    m.to_position.toLowerCase().includes(q)
  );
});

// Selection Logic
const isAllSelected = computed(() => {
  return (
    filteredMovements.value.length > 0 &&
    filteredMovements.value.every(m => selectedRowIds.value.includes(m.id))
  );
});

const handleToggleSelectAll = (checked: boolean) => {
  if (checked) {
    selectedRowIds.value = filteredMovements.value.map(m => m.id);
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

const handleNavigateCreate = () => {
  router.push('/hr/movements/create');
};

const getRowActionItems = (record: MovementDirectoryRecord): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => handleInspectDetails(record.id)
    }
  ];
  if (record.status === 'pending') {
    items.push(
      { key: 'approve', label: 'Approve', icon: Check, onClick: () => handleApprove(record) },
      { key: 'div', divider: true },
      { key: 'reject', label: 'Reject', icon: X, destructive: true, onClick: () => handleReject(record) }
    );
  }
  return items;
};

// Row Actions
const handleInspectDetails = (id: number) => {
  router.push(`/hr/movements/${id}`);
};

const handleApprove = (record: MovementDirectoryRecord) => {
  record.status = 'approved';
  showToast(`Movement ${record.code} approved.`);
};

const handleReject = (record: MovementDirectoryRecord) => {
  record.status = 'rejected';
  showToast(`Movement ${record.code} rejected.`);
};

// Batch Actions
const handleBatchDelete = () => {
  movements.value = movements.value.filter(m => !selectedRowIds.value.includes(m.id));
  showToast(`Removed ${selectedRowIds.value.length} records.`);
  selectedRowIds.value = [];
};

const currentPage = ref(1);
const perPage = ref(10);
watch(() => filteredMovements.value.length, () => {
  currentPage.value = 1;
});
const paginatedMovements = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredMovements.value.slice(start, start + perPage.value);
});
</script>

<template>
  <div class="movement-directory-page">
    <!-- Breadcrumb Standard (Transparent Canvas) -->
    <div class="breadcrumb-container">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />
    </div>

    <!-- Top KPI Metrics Grid (Matching Figma 6624:99382) -->
    <div class="metrics-grid">
      <MetricCard
        label="Awaiting Action"
        :value="`${movementMetrics.awaitingAction} Pending`"
        :subtext="`${Math.round((movementMetrics.awaitingAction / Math.max(1, movementMetrics.total)) * 100)}% of movements`"
        :icon="Clock"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="All Pending Queue"
        :value="`${movementMetrics.allPending} In Review`"
        :subtext="(movementMetrics.total - movementMetrics.allPending) + ' resolved'"
        :icon="GitPullRequest"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="Ready to Effect"
        :value="`${movementMetrics.readyToEffect} Approved`"
        :subtext="movementMetrics.effectedCount + ' effected'"
        :icon="CheckCircle2"
        :trailing-icon="true"
        :show-menu="false"
      />
      <MetricCard
        label="All Lifecycle Records"
        :value="`${movementMetrics.total} Total`"
        :subtext="movementMetrics.effectedCount + ' completed · ' + movementMetrics.allPending + ' active'"
        :icon="Briefcase"
        :trailing-icon="true"
        :show-menu="false"
      />
    </div>

    <!-- Master Unified Table Card (Matching Figma 6624:99382) -->
    <AppDataTable
      title="Employee Movement"
      subtitle="Manage lifecycle employee promotions, lateral transfers, grade step increments, secondments, and active employment assignments across facilities."
      :columns="tableColumns"
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search movement..."
      @toggleColumn="handleToggleColumn"
      :totalEntries="filteredMovements.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :showPagination="true"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="handleNavigateCreate">
  <template #icon-left><Plus :size="15" /></template>
  Create Movement
</AppButton>
      </template>

      <template #default>
        <div class="table-responsive-wrapper">
          <table class="erp-table">
            <thead>
              <tr>
                <th v-if="isColVisible('select')" class="th-checkbox">
                  <FormCheckbox size="sm"
                    :modelValue="isAllSelected"
                    @update:modelValue="(v) => handleToggleSelectAll(Boolean(v))"
                  />
                </th>
                <th v-if="isColVisible('select')" class="th-row-num">#</th>
                <th v-if="isColVisible('name')">Name</th>
                <th v-if="isColVisible('movement_type')">Movement Type</th>
                <th v-if="isColVisible('transition')">Transition Detail</th>
                <th v-if="isColVisible('effective_date')">Effective Date</th>
                <th v-if="isColVisible('status')">Status</th>
                <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(item, _rowIdx) in paginatedMovements"
                :key="item.id"
                class="table-row-hover"
                :class="{ 'row-selected': selectedRowIds.includes(item.id) }"
                @click="handleInspectDetails(item.id)"
              >
                <!-- Checkbox -->
                <td v-if="isColVisible('select')" class="td-checkbox" @click.stop>
                  <FormCheckbox size="sm"
                    :modelValue="selectedRowIds.includes(item.id)"
                    @update:modelValue="() => handleToggleRow(item.id)"
                  />
                </td>
                <td v-if="isColVisible('select')" class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>

                <!-- Name (Avatar + Bold Name + EMP code subtext underneath) -->
                <td v-if="isColVisible('name')">
                  <div class="name-cell-group">
                    <img :src="item.avatar" :alt="item.name" class="table-avatar-img" />
                    <div class="name-meta-col">
                      <span class="table-emp-name">{{ item.name }}</span>
                      <span class="table-emp-code">{{ item.emp_code }}</span>
                    </div>
                  </div>
                </td>

                <!-- Movement Type (Single-line tertiary text) -->
                <td v-if="isColVisible('movement_type')" class="td-tertiary">
                  <span>{{ item.movement_type }}</span>
                </td>

                <!-- Transition Detail: e.g. Inventory Controller ➔ Inventory Controller -->
                <td v-if="isColVisible('transition')" class="td-tertiary">
                  <span class="transition-detail-text">
                    {{ item.from_position }} &rarr; {{ item.to_position }}
                  </span>
                </td>

                <!-- Effective Date -->
                <td v-if="isColVisible('effective_date')" class="td-tertiary">
                  {{ item.effective_date }}
                </td>

                <!-- Status (Status Pill: Rejected, Pending, Effected, Approved) -->
                <td v-if="isColVisible('status')">
                  <BaseBadge
                    clickable
                    :color="getStatusColor(item.status)"
                    title="Click to change movement status"
                    @click="handleOpenStatusTransition(item)"
                  >
                    {{ item.status.charAt(0).toUpperCase() + item.status.slice(1) }}
                  </BaseBadge>
                </td>

                <!-- Actions (⋮ 3-dots BaseDropdownMenu) -->
                <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
                  <BaseDropdownMenu :items="getRowActionItems(item)" minWidth="180px">
                    <template #trigger="{ toggle }">
                      <button
                        type="button"
                        class="btn-action-dots"
                        title="Actions"
                        @click.stop="toggle"
                      >
                        <MoreVertical :size="15" />
                      </button>
                    </template>
                  </BaseDropdownMenu>
                </td>
              </tr>

              <!-- Empty State -->
              <tr v-if="filteredMovements.length === 0">
                <td colspan="8" class="empty-state-cell">
                  <span class="empty-text">No movement records found matching your search.</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </AppDataTable>

    <!-- Floating Batch Action Bar -->
    <TableFloatingBar
      :show="selectedRowIds.length > 0"
      :selected-count="selectedRowIds.length"
      :total-count="filteredMovements.length"
      @delete="handleBatchDelete"
      @close="selectedRowIds = []"
    />
  </div>
</template>

<style scoped>
.movement-directory-page {
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
  padding: 0;
  min-height: 100vh;
}

.breadcrumb-container {
  display: flex;
  align-items: center;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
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

/* Master Unified Table Card (Matching Image 3) */
.master-table-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.02);
}

.card-title-row {
  padding: 20px 24px 14px 24px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.table-card-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.table-card-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.45;
}

/* Toolbar Row */
.table-toolbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px 16px 24px;
  gap: 16px;
}

@media (max-width: 900px) {
  .table-toolbar-row {
    flex-direction: column;
    align-items: stretch;
  }
}

.search-input-wrapper {
  position: relative;
  width: 280px;
}

@media (max-width: 900px) {
  .search-input-wrapper {
    width: 100%;
  }
}

.search-icon {
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

.search-text-input {
  width: 100%;
  height: 36px;
  padding: 0 12px 0 32px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  outline: none;
  transition: border-color 0.15s;
}

.search-text-input:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

.toolbar-actions-block {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.btn-toolbar-secondary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: all 0.15s;
}

.btn-toolbar-secondary:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.btn-toolbar-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: all 0.15s;
}

.btn-toolbar-icon:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.btn-create-primary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 16px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  border: none;
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: #ffffff;
  cursor: pointer;
  transition: background-color 0.15s;
}

.btn-create-primary:hover {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

/* Table */
.table-responsive-wrapper {
  width: 100%;
  overflow-x: auto;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  height: 38px;
  padding: 8px 18px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  text-align: left;
}

.erp-table td {
  height: 44px;
  padding: 10px 18px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.table-row-hover:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  cursor: pointer;
}

.th-checkbox, .td-checkbox {
  width: 44px;
  text-align: center;
  padding: 8px 12px !important;
}

.table-checkbox {
  width: 15px;
  height: 15px;
  border-radius: 4px;
  accent-color: var(--alias-color-background-brand-blue, #0b529c);
  cursor: pointer;
}

/* Name Cell */
.name-cell-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

.table-avatar-img {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.name-meta-col {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.table-emp-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.table-emp-code {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.td-tertiary {
  color: var(--alias-color-text-secondary, #404040) !important;
}

.transition-detail-text {
  color: var(--alias-color-text-tertiary, #737373);
}

.movement-type-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.table-surety-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  background-color: var(--alias-color-background-warning-surface, #fffbeb);
  color: var(--alias-color-text-warning, #bb4d00);
  border: 1px solid var(--alias-color-border-warning, #ffd230);
  padding: 1px 6px;
  border-radius: 4px;
}

/* Actions */
.th-actions, .td-actions {
  text-align: right;
  width: 60px;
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
  background: transparent;
  border: none;
  border-radius: 6px;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  transition: all 0.15s;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.action-popup-menu {
  position: absolute;
  top: 32px;
  right: 0;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
  min-width: 140px;
  z-index: 50;
  padding: 4px;
}

.popup-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 12px;
  background: none;
  border: none;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  border-radius: 6px;
  text-align: left;
}

.popup-item:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.item-approve { color: var(--alias-color-text-success, #007a55); }
.item-approve:hover { background-color: var(--alias-color-background-success-surface, #ecfdf5); }

.item-reject { color: var(--alias-color-text-error, #c10007); }
.item-reject:hover { background-color: var(--alias-color-background-error-surface, #fef2f2); }

/* Empty state */
.empty-state-cell {
  text-align: center;
  padding: 36px !important;
}

.empty-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Pagination Footer (Matching Image 3) */
.table-pagination-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

@media (max-width: 768px) {
  .table-pagination-footer {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }
}

.pagination-controls-right {
  display: flex;
  align-items: center;
  gap: 18px;
}

.per-page-selector {
  display: flex;
  align-items: center;
  gap: 8px;
}

.per-page-box {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
}

.pagination-nav-buttons {
  display: flex;
  align-items: center;
  gap: 4px;
}

.btn-page-step {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 10px;
  background: transparent;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
}

.btn-page-step:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-page-number {
  min-width: 30px;
  height: 32px;
  padding: 0 6px;
  background: transparent;
  border: none;
  border-radius: 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
}

.btn-page-number.active {
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  font-weight: 600;
}

.page-ellipsis {
  padding: 0 4px;
  color: var(--alias-color-text-tertiary, #a1a1a1);
}
</style>
