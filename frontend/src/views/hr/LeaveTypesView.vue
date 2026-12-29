<script setup lang="ts">
import FormToggle from '../../components/common/forms/FormToggle.vue';
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus, MoreVertical, ShieldCheck,
  AlertCircle, Trash2, Calendar,
  Activity, Heart, UserCheck, Users, GraduationCap, Clock
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseDropdownMenu from '../../components/common/overlays/BaseDropdownMenu.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect, { type SelectOption } from '../../components/common/forms/FormSelect.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import { type ColumnDef } from '../../components/common/tables/BaseTable.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import {
  leaveTypesData,
  createLeaveType,
  type LeaveTypeRecord
} from './leavePolicyData';

const router = useRouter();

// ─── Breadcrumb Navigation Standard (Exact Sidebar Page Name Only) ───
const breadcrumbItems = [
  { label: 'Leave Types' }
];

const leaveTypes = leaveTypesData;
const searchQuery = ref('');
const isQuickCreateOpen = ref(false);
const activeActionMenuId = ref<number | null>(null);
const { toast } = useToast();
const { openStateModal } = useStatusTransitionModal();
const currentSort = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Name' },
  { key: 'requires_attachment', label: 'Document Required' },
  { key: 'affects_attendance', label: 'Affects Attendance' },
  { key: 'state', label: 'State' }
];

const openTypeStatePicker = (item: LeaveTypeRecord) => {
  activeActionMenuId.value = null;
  openStateModal({
    entityType: 'Leave Type',
    entityName: `${item.name} (${item.code})`,
    current: item.state,
    onApply: (next) => {
      item.state = next;
      showToast(`Leave type "${item.name}" marked as ${next}.`);
    }
  });
};

const showToast = (msg: string) => {
  toast.success(msg);
};

const entityOptions: SelectOption[] = [
  { value: 0, label: 'Platform Global (All Entities)' },
  { value: 3, label: 'Haleta Corporate Headquarters' },
  { value: 7, label: 'Bole Commercial Branch' },
  { value: 9, label: 'Bahir Dar Regional Hub' }
];

const iconComponentMap: Record<string, any> = {
  Calendar,
  Activity,
  Heart,
  UserCheck,
  Users,
  GraduationCap,
  Clock
};

// ─── Quick Create Form State (Figma 7009:113898) ───
const quickForm = ref({
  name: '',
  code: '',
  entity_id: '' as number | '',
  is_paid: false,
  affects_attendance: false,
  requires_attachment: false,
  requires_allocation: false
});

const resetQuickForm = () => {
  quickForm.value = {
    name: '',
    code: '',
    entity_id: '',
    is_paid: false,
    affects_attendance: false,
    requires_attachment: false,
    requires_allocation: false
  };
};

// ─── Table Columns Architecture (Figma 7009:113363) ───
const tableColumns = ref<ColumnDef[]>([
  { key: 'name', label: 'Name', visible: true, sortable: true },
  { key: 'requires_attachment', label: 'Document Required', visible: true, sortable: true },
  { key: 'affects_attendance', label: 'Affects Attendance', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', width: '64px', align: 'center', visible: true }
]);

const handleToggleColumn = (colKey: string) => {
  const col = tableColumns.value.find((c) => c.key === colKey);
  if (col) col.visible = col.visible === false;
};

const isColVisible = (colKey: string) =>
  tableColumns.value.find((c) => c.key === colKey)?.visible !== false;

const filteredTypes = computed(() => {
  const list = !searchQuery.value
    ? leaveTypes.value
    : (() => {
        const q = searchQuery.value.toLowerCase().trim();
        return leaveTypes.value.filter(t =>
          t.name.toLowerCase().includes(q) ||
          t.code.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q)
        );
      })();

  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    if (currentSort.value === 'requires_attachment' || currentSort.value === 'affects_attendance') {
      return ((a[currentSort.value] ? 1 : 0) - (b[currentSort.value] ? 1 : 0)) * dir;
    }
    const valA = String((a as Record<string, any>)[currentSort.value] || '');
    const valB = String((b as Record<string, any>)[currentSort.value] || '');
    return valA.localeCompare(valB) * dir;
  });
});

// ─── Selection for Batch Operations ───
const selectedIds = ref<number[]>([]);

const isAllSelected = computed(() => {
  return filteredTypes.value.length > 0 && selectedIds.value.length === filteredTypes.value.length;
});

const toggleSelectAll = () => {
  if (isAllSelected.value) {
    selectedIds.value = [];
  } else {
    selectedIds.value = filteredTypes.value.map(t => t.id);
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
  leaveTypes.value = leaveTypes.value.filter(t => !selectedIds.value.includes(t.id));
  showToast(`Deleted ${selectedIds.value.length} leave category(ies).`);
  selectedIds.value = [];
};

// ─── Create Handler ───
const handleQuickSave = () => {
  if (!quickForm.value.name.trim()) {
    toast.warning('Please enter a leave type name.');
    return;
  }

  const derivedCode = (quickForm.value.code || quickForm.value.name)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const chosenEnt = entityOptions.find(e => e.value === quickForm.value.entity_id);

  const newRec = createLeaveType({
    code: derivedCode,
    name: quickForm.value.name,
    entity_id: quickForm.value.entity_id === '' ? null : Number(quickForm.value.entity_id),
    entity_name: chosenEnt?.label || '',
    is_paid: quickForm.value.is_paid,
    requires_attachment: quickForm.value.requires_attachment,
    affects_attendance: quickForm.value.affects_attendance,
    requires_allocation: quickForm.value.requires_allocation
  });

  showToast(`Leave type "${newRec.name}" created.`);
  isQuickCreateOpen.value = false;
  resetQuickForm();
};

const handleExpandToFull = () => {
  const q: Record<string, string> = {};
  if (quickForm.value.name) q.name = quickForm.value.name;
  if (quickForm.value.entity_id !== '') q.entity_id = String(quickForm.value.entity_id);
  q.is_paid = String(quickForm.value.is_paid);
  q.affects_attendance = String(quickForm.value.affects_attendance);
  q.requires_attachment = String(quickForm.value.requires_attachment);
  q.requires_allocation = String(quickForm.value.requires_allocation);
  isQuickCreateOpen.value = false;
  router.push({ path: '/hr/leave-types/create', query: q });
};

const handleDeleteType = (id: number) => {
  const idx = leaveTypes.value.findIndex(t => t.id === id);
  if (idx > -1) {
    const deleted = leaveTypes.value.splice(idx, 1)[0];
    showToast(`Leave type "${deleted.name}" removed.`);
  }
  activeActionMenuId.value = null;
};

const currentPage = ref(1);
const perPage = ref(10);
watch(() => filteredTypes.value.length, () => {
  currentPage.value = 1;
});
const paginatedTypes = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredTypes.value.slice(start, start + perPage.value);
});
</script>

<template>
  <div class="leave-types-page" @click="activeActionMenuId = null">
    <!-- Breadcrumb Standard (Rule 3: [Monitor] > Leave Type strictly) -->
    <div class="breadcrumb-bar">
      <AppBreadcrumb :items="breadcrumbItems" />
    </div>

    <!-- ─── Unified Data Table Card (Figma 7009:113363) ─── -->
    <AppDataTable
      title="Leave Type Catalog"
      subtitle="Master catalog of statutory and enterprise leave types governing paid compensation, documentation, and attendance impact."
      :total-records="filteredTypes.length"
      :columns="tableColumns"
      :data="filteredTypes"
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search type..."
      :showSort="true"
      :sortOptions="sortOptions"
      v-model:currentSort="currentSort"
      v-model:sortOrder="sortOrder"
      :totalEntries="filteredTypes.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :showPagination="true"
      @toggleColumn="handleToggleColumn"
    >
      <!-- Top-Right Actions Slot -->
      <template #actions>
        <AppButton variant="primary" size="md" @click="isQuickCreateOpen = true">
          <template #icon-left><Plus :size="15" /></template>
          Create Leave Type
        </AppButton>
      </template>

      <!-- Data Table Body -->
      <template #default>
        <div class="table-responsive">
          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-checkbox" width="40">
                  <FormCheckbox size="sm"
                    :model-value="isAllSelected"
                    :indeterminate="selectedIds.length > 0 && !isAllSelected"
                    @update:model-value="toggleSelectAll"
                    aria-label="Select all leave types"
                  />
                </th>
                <th class="th-row-num">#</th>
                <th v-for="col in tableColumns.filter(c => c.visible !== false)" :key="col.key" :class="{ 'th-actions': col.key === 'actions' }" :style="{ width: col.width }">
                  {{ col.label }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, _rowIdx) in paginatedTypes" :key="item.id" class="erp-row" :class="{ 'row-selected': selectedIds.includes(item.id) }">
                <!-- Checkbox -->
                <td class="td-checkbox" @click.stop>
                  <FormCheckbox size="sm"
                    :model-value="selectedIds.includes(item.id)"
                    @update:model-value="toggleSelectRow(item.id)"
                    aria-label="Select row"
                  />
                </td>
                <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>

                <!-- Name & Code + Icon Bubble (Figma 7009:113363) -->
                <td v-if="isColVisible('name')" class="td-name-col">
                  <div class="type-identity-wrap">
                    <span class="type-icon-circle">
                      <component :is="iconComponentMap[item.icon_name || 'Calendar'] || Calendar" :size="15" />
                    </span>
                    <div class="name-column-wrap">
                      <span class="table-name-primary">{{ item.name }}</span>
                      <span class="table-code-subtext">{{ item.code }}</span>
                    </div>
                  </div>
                </td>

                <!-- Document Required -->
                <td v-if="isColVisible('requires_attachment')" class="td-cell-text">
                  <FormToggle :model-value="Boolean(item.requires_attachment)" size="sm" disabled :label="item.requires_attachment ? 'Yes' : 'No'" />
                </td>

                <!-- Affects Attendance -->
                <td v-if="isColVisible('affects_attendance')" class="td-cell-text">
                  <FormToggle :model-value="Boolean(item.affects_attendance)" size="sm" disabled :label="item.affects_attendance ? 'Yes' : 'No'" />
                </td>

                <!-- State Column -->
                <td v-if="isColVisible('state')" @click.stop>
                  <BaseBadge
                    clickable
                    :color="item.state === 'active' ? 'success' : 'gray'"
                    @click="openTypeStatePicker(item)"
                  >
                    {{ item.state === 'active' ? 'Active' : 'Inactive' }}
                  </BaseBadge>
                </td>

                <!-- Row Action (⋮ 3-dots button) -->
                <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
                  <BaseDropdownMenu
                    :items="[
                      { key: 'toggle-state', label: item.state === 'active' ? 'Deactivate' : 'Activate', icon: ShieldCheck, onClick: () => openTypeStatePicker(item) },
                      { key: 'delete', label: 'Delete', icon: Trash2, destructive: true, onClick: () => handleDeleteType(item.id) }
                    ]"
                    align="right"
                    minWidth="168px"
                  >
                    <template #trigger="{ toggle }">
                      <button type="button" class="btn-action-dots" aria-label="Actions" @click.stop="toggle">
                        <MoreVertical :size="16" />
                      </button>
                    </template>
                  </BaseDropdownMenu>
                </td>
              </tr>

              <!-- Empty State -->
              <tr v-if="filteredTypes.length === 0">
                <td colspan="7" class="empty-table-cell">
                  <div class="empty-state-wrap">
                    <AlertCircle :size="32" class="empty-icon" />
                    <p class="empty-title">No Leave Types Found</p>
                    <p class="empty-desc">Register standard leave categories (Annual, Sick, Maternity, etc.) in the catalog.</p>
                    <AppButton variant="primary" size="md" @click="isQuickCreateOpen = true">
                      <template #icon-left><Plus :size="15" /></template>
                      Create Leave Type
                    </AppButton>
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
      :selected-count="selectedIds.length"
      :show-change-status="false"
      :show-activate="false"
      :show-duplicate="false"
      :show-edit="false"
      :show-export="false"
      :show-more="false"
      @delete="handleBatchDelete"
      @clear="selectedIds = []"
    />

    <!-- ─── QuickCreateModal (Figma 7009:113898) ─── -->
    <QuickCreateModal
      v-model:show="isQuickCreateOpen"
      title="Create Leave Type"
      width="lg"
      :showExpandButton="true"
      @save="handleQuickSave"
      @cancel="resetQuickForm"
      @expand="handleExpandToFull"
    >
      <div class="quick-form-stack">
        <div class="form-row-2">
          <FormEntitySelect
            v-model="quickForm.entity_id"
            label="Owning Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormInput
            v-model="quickForm.name"
            label="Leave Type Name"
            required
            @keyup.enter="handleQuickSave"
          />
        </div>

        <FormCheckbox
          v-model="quickForm.is_paid"
          label="Paid Leave Compensation"
          description="Employees receive regular basic salary compensation during this absence. Unchecking designates this as unpaid absence."
        />

        <FormCheckbox
          v-model="quickForm.affects_attendance"
          label="Affects Attendance & Shift Rosters"
          description="Writes on_leave status into automated daily attendance ledgers and exempts staff from shift clocking infractions."
        />

        <FormCheckbox
          v-model="quickForm.requires_attachment"
          label="Mandatory Supporting Document / Evidence"
          description="Leave requests under this category must carry formal medical certificate, legal summons, or academic documentation."
        />

        <FormCheckbox
          v-model="quickForm.requires_allocation"
          label="Requires Balance Allocation"
          description="When enabled, employees must be issued an active leave allocation quota before requesting this leave. Disable for incident-based leaves (e.g. Bereavement, Maternity, Paternity) that do not track an upfront yearly balance."
        />
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.leave-types-page {
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
  padding: 0;
  min-height: 100vh;
}

.breadcrumb-bar {
  display: flex;
  align-items: center;
}

/* Primary Button in Table Toolbar (Rule 6: 8px-10px radius) */
.btn-primary-action {
  height: 38px;
  padding: 0 16px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  border: none;
  color: #ffffff;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.btn-primary-action:hover { 
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f); 
}

/* ─── Table Cell Standards (AGENTS.md Rule 8 & 9) ─── */
.table-responsive {
  width: 100%;
  overflow-x: auto;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}
.erp-table th {
  height: 34px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  background-color: var(--alias-color-background-primary, #fafafa);
  text-align: left;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}
.erp-table td {
  height: 48px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.th-checkbox,
.td-checkbox {
  width: 40px;
  text-align: center;
  padding-left: 14px !important;
  padding-right: 8px !important;
}

.table-checkbox {
  width: 15px;
  height: 15px;
  border-radius: 4px;
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  accent-color: var(--alias-color-background-brand-blue, #0b529c);
  cursor: pointer;
}

.type-identity-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}
.type-icon-circle {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.name-column-wrap {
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

.td-cell-text {
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
}

/* Actions Menu */
.td-actions {
  text-align: center;
  width: 48px;
}
.action-menu-wrapper {
  position: relative;
  display: inline-block;
}
.btn-action-dots {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: none;
  background-color: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.12s ease;
}
.btn-action-dots:hover { 
  background-color: var(--alias-color-background-hover, #f5f5f5); 
  color: var(--alias-color-text-secondary, #404040); 
}

.dropdown-action-menu {
  position: absolute;
  right: 0;
  top: 100%;
  margin-top: 4px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.08);
  min-width: 160px;
  z-index: 50;
  padding: 4px;
}

.dropdown-item {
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
.dropdown-item:hover { 
  background-color: var(--alias-color-background-primary, #fafafa); 
}
.dropdown-item.text-danger {
  color: var(--alias-color-text-error, #c10007);
}
.dropdown-item.text-danger:hover {
  background-color: var(--alias-color-background-error-surface, #fef2f2);
}

.dropdown-divider {
  height: 1px;
  background-color: var(--alias-color-background-hover, #f5f5f5);
  margin: 4px 0;
}

/* Quick Create Modal Form */
.quick-form-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.form-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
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
.required-mark::after { content: ' *'; color: var(--alias-color-text-error, #c10007); }
.checkbox-wrapper {
  padding-top: 2px;
}

.dropdown-fade-enter-active, .dropdown-fade-leave-active { transition: opacity 0.15s, transform 0.15s; }
.dropdown-fade-enter-from, .dropdown-fade-leave-to { opacity: 0; transform: translateY(-4px); }

/* Empty State */
.empty-table-cell {
  padding: 48px 16px !important;
  text-align: center;
}
.empty-state-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  max-width: 420px;
  margin: 0 auto;
}
.empty-icon {
  color: var(--alias-color-text-tertiary, #a1a1a1);
  margin-bottom: 6px;
}
.empty-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}
.empty-desc {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 0;
}
.empty-btn {
  margin-top: 10px;
}
</style>
