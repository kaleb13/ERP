<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import BaseDropdownMenu from '../../components/common/overlays/BaseDropdownMenu.vue';
import { useRouter } from 'vue-router';
import {
  Plus, ArrowDown, ArrowUp, MoreVertical, Eye, Edit2, Check, Trash2, Building2, Users
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';

const { openStateModal, openStatusModal } = useStatusTransitionModal();
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { formatDisplayDate } from '../../utils/dateFormat';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable from '../../components/common/tables/AppDataTable.vue';
import { type ColumnDef, type SortOption } from '../../components/common/tables/BaseTable.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import BaseBadge, { type BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import AvatarGroup from '../../components/common/ui/AvatarGroup.vue';
import {
  procurementUnitsStore,
  unitMembersStore,
  type ProcurementUnitRecord,
  type ProcurementUnitMemberRecord,
  type ProcurementUnitMode,
  type ProcurementUnitRole,
  type GovernanceStatus,
  unitModeOptions,
  unitRoleOptions,
  employeeOptions,
  departmentOptions,
  entityOptions,
  governanceStatusOptions,
  getUnitModeLabel,
  getUnitRoleLabel,
  getGovernanceStatusLabel,
  getEntityName,
  getLocationName,
  getEmployeeAvatar,
  generateUnitCode
} from './procurementUnitData';
import { matchesEntityFilterSelection } from '../../components/common/forms/treeSelectModel';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();

const getGovernanceBadgeColor = (status: GovernanceStatus): BadgeColor => {
  if (status === 'acceptForAll') return 'success';
  if (status === 'acceptForThis') return 'primary';
  if (status === 'pending') return 'warning';
  if (status === 'reject') return 'error';
  return 'gray';
};

// ─── View & Selection State ───
const searchQuery = ref('');
const filterMode = ref('');
const filterEntity = ref<string[]>([]);
const filterScope = ref('');
const filterStatus = ref('');
const filterState = ref('');
const currentSort = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);

const selectedRowIds = ref<number[]>([]);
const activeActionMenuId = ref<number | null>(null);
const inspectingUnit = ref<ProcurementUnitRecord | null>(null);

// ─── Member Modal State inside Detail View ───
const showAddMemberModal = ref(false);
const editingMemberId = ref<number | null>(null);
const memberFormErrors = ref<{
  employee?: string;
  role?: string;
  valid_from?: string;
}>({});
const memberForm = ref({
  member_employee_id: '88',
  role: 'buyer' as ProcurementUnitRole,
  organization_unit_id: '',
  valid_from: new Date().toISOString().split('T')[0],
  valid_to: ''
});

// ─── Quick Create / Edit Modal State ───
const showQuickModal = ref(false);
const editingUnitId = ref<number | null>(null);
const quickFieldErrors = ref<{
  name?: string;
  mode?: string;
  entity_id?: string;
}>({});
const quickForm = ref({
  name: '',
  mode: '' as ProcurementUnitMode | '',
  entity_id: '2'
});

// ─── Toast Feedback Helper (Strict useToast Standard) ───
const showLocalToast = (msg: string, variant: 'success' | 'error' = 'success') => {
  if (variant === 'error') {
    toast.error('Procurement Units', msg);
  } else {
    toast.success('Procurement Units', msg);
  }
};

// ─── Breadcrumb Navigation (AGENTS.md Rule 3) ───
const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  if (inspectingUnit.value) {
    return [
      {
        label: 'Procurement Units',
        to: '/procurement/units',
        onClick: () => {
          inspectingUnit.value = null;
        }
      },
      { label: inspectingUnit.value.name }
    ];
  }
  return [{ label: 'Procurement Units' }];
});

// ─── Atomic Columns & Column Hider (AGENTS.md Table Architecture) ───
const tableColumns = ref<ColumnDef[]>([
  { key: 'name', label: 'Unit Name', visible: true, sortable: true, hideable: false },
  { key: 'mode', label: 'Operating Mode', visible: true, sortable: true },
  { key: 'authority_ceiling', label: 'Authority Ceiling', visible: true, sortable: true },
  { key: 'entity', label: 'Owning Entity', visible: false, sortable: false },
  { key: 'buys_for_descendants', label: 'Descendant Scope', visible: false, sortable: true },
  { key: 'default_location', label: 'Default Location', visible: false, sortable: false },
  { key: 'cost_center', label: 'Cost Center', visible: false, sortable: false },
  { key: 'members_count', label: 'Active Members', visible: true, sortable: false },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Unit Name' },
  { key: 'mode', label: 'Operating Mode' },
  { key: 'authority_ceiling', label: 'Authority Ceiling' },
  { key: 'buys_for_descendants', label: 'Descendant Scope' },
  { key: 'status', label: 'Status' },
  { key: 'state', label: 'State' }
];

const isColumnVisible = (key: string) => {
  const col = tableColumns.value.find((c) => c.key === key);
  return col ? col.visible !== false : true;
};

const visibleColumnCount = computed(
  () => tableColumns.value.filter((column) => column.visible !== false).length
);

const handleToggleColumn = (key: string) => {
  const col = tableColumns.value.find((c) => c.key === key);
  if (col) {
    col.visible = col.visible === false;
  }
};

// ─── Members Association Helpers ───
const getUnitMembers = (unitId: number): ProcurementUnitMemberRecord[] => {
  return unitMembersStore.value.filter((m) => m.procurement_unit_id === unitId);
};

const getActiveMembersCount = (unitId: number): number => {
  return unitMembersStore.value.filter(
    (m) => m.procurement_unit_id === unitId && m.state === 'active'
  ).length;
};

const getActiveMemberAvatars = (unitId: number) => {
  const seenEmployees = new Set<number>();
  return unitMembersStore.value
    .filter((m) => {
      if (m.procurement_unit_id !== unitId || m.state !== 'active') return false;
      if (seenEmployees.has(m.member_employee_id)) return false;
      seenEmployees.add(m.member_employee_id);
      return true;
    })
    .map((m) => ({
      id: m.id,
      name: m.employee_name,
      role: getUnitRoleLabel(m.role),
      src: m.avatar || getEmployeeAvatar(m.member_employee_id)
    }));
};

// ─── Filters & Sorting ───
const activeFilterCount = computed(() => {
  let count = 0;
  if (filterMode.value) count++;
  if (filterEntity.value.length > 0) count++;
  if (filterScope.value) count++;
  if (filterStatus.value) count++;
  if (filterState.value) count++;
  return count;
});

const resetFilters = () => {
  filterMode.value = '';
  filterEntity.value = [];
  filterScope.value = '';
  filterStatus.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

watch(
  [searchQuery, filterMode, filterEntity, filterScope, filterStatus, filterState],
  () => {
    currentPage.value = 1;
  }
);

const filteredUnits = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  let rows = [...procurementUnitsStore.value];

  if (q) {
    rows = rows.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.code.toLowerCase().includes(q) ||
        getEntityName(u.entity_id).toLowerCase().includes(q)
    );
  }

  if (filterMode.value) {
    rows = rows.filter((u) => u.mode === filterMode.value);
  }
  if (filterEntity.value.length > 0) {
    rows = rows.filter((u) =>
      matchesEntityFilterSelection(entityOptions, filterEntity.value, u.entity_id)
    );
  }
  if (filterScope.value === 'descendants') {
    rows = rows.filter((u) => u.buys_for_descendants === true);
  } else if (filterScope.value === 'unit_only') {
    rows = rows.filter((u) => u.buys_for_descendants === false);
  }
  if (filterStatus.value) {
    rows = rows.filter((u) => u.status === filterStatus.value);
  }
  if (filterState.value) {
    rows = rows.filter((u) => u.state === filterState.value);
  }

  rows.sort((a, b) => {
    let valA: string | number = '';
    let valB: string | number = '';
    switch (currentSort.value) {
      case 'name':
        valA = a.name.toLowerCase();
        valB = b.name.toLowerCase();
        break;
      case 'mode':
        valA = a.mode;
        valB = b.mode;
        break;
      case 'authority_ceiling':
        valA = a.authority_ceiling ?? Number.MAX_SAFE_INTEGER;
        valB = b.authority_ceiling ?? Number.MAX_SAFE_INTEGER;
        break;
      case 'buys_for_descendants':
        valA = a.buys_for_descendants ? 1 : 0;
        valB = b.buys_for_descendants ? 1 : 0;
        break;
      case 'status':
        valA = a.status;
        valB = b.status;
        break;
      case 'state':
        valA = a.state;
        valB = b.state;
        break;
    }
    if (valA < valB) return sortOrder.value === 'asc' ? -1 : 1;
    if (valA > valB) return sortOrder.value === 'asc' ? 1 : -1;
    return 0;
  });

  return rows;
});

const paginatedUnits = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredUnits.value.slice(start, start + perPage.value);
});

const handleSortColumn = (key: string) => {
  if (currentSort.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    currentSort.value = key;
    sortOrder.value = 'asc';
  }
};

// ─── Selection (Lead Checkbox in Identity Column) ───
const isAllSelected = computed(() => {
  const pageIds = paginatedUnits.value.map((u) => u.id);
  if (pageIds.length === 0) return false;
  return pageIds.every((id) => selectedRowIds.value.includes(id));
});

const isPartiallySelected = computed(() => {
  const pageIds = paginatedUnits.value.map((u) => u.id);
  const selectedOnPage = pageIds.filter((id) => selectedRowIds.value.includes(id));
  return selectedOnPage.length > 0 && selectedOnPage.length < pageIds.length;
});

const toggleSelectAll = (checked: boolean) => {
  const pageIds = paginatedUnits.value.map((u) => u.id);
  if (checked) {
    const combined = new Set([...selectedRowIds.value, ...pageIds]);
    selectedRowIds.value = Array.from(combined);
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((id) => !pageIds.includes(id));
  }
};

const toggleSelectRow = (id: number) => {
  if (selectedRowIds.value.includes(id)) {
    selectedRowIds.value = selectedRowIds.value.filter((i) => i !== id);
  } else {
    selectedRowIds.value.push(id);
  }
};

const selectAllFilteredUnits = () => {
  selectedRowIds.value = filteredUnits.value.map((u) => u.id);
};

// ─── Currency / Amount Formatter ───
const formatCeiling = (ceiling: number | null, currency: string): string => {
  if (ceiling === null || ceiling === undefined) return 'Unlimited (No Cap)';
  return `${Number(ceiling).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
};

// ─── Quick Create / Edit Actions ───
const openCreateModal = () => {
  editingUnitId.value = null;
  quickFieldErrors.value = {};
  quickForm.value = {
    name: '',
    mode: 'centralised',
    entity_id: '2'
  };
  showQuickModal.value = true;
};

const openEditModal = (item: ProcurementUnitRecord) => {
  closeActionMenu();
  router.push({ path: '/procurement/units/create', query: { editId: String(item.id) } });
};

const handleSaveQuick = () => {
  const errors: typeof quickFieldErrors.value = {};
  const missingLabels: string[] = [];

  if (!quickForm.value.name.trim()) {
    errors.name = 'Unit Name is required.';
    missingLabels.push('Unit Name');
  }
  if (!unitModeOptions.some((option) => option.value === quickForm.value.mode)) {
    errors.mode = 'Operating Mode is required.';
    missingLabels.push('Operating Mode');
  }
  if (!entityOptions.some((option) => option.value === quickForm.value.entity_id)) {
    errors.entity_id = 'Owning Legal Entity is required.';
    missingLabels.push('Owning Legal Entity');
  }

  quickFieldErrors.value = errors;

  if (missingLabels.length > 0) {
    toast.error(
      'Please fill in all required fields',
      `Missing: ${missingLabels.join(', ')}.`
    );
    return;
  }

  const entityVal = Number(quickForm.value.entity_id);

  if (editingUnitId.value) {
    const idx = procurementUnitsStore.value.findIndex((u) => u.id === editingUnitId.value);
    if (idx !== -1) {
      const existing = procurementUnitsStore.value[idx];
      procurementUnitsStore.value[idx] = {
        ...existing,
        name: quickForm.value.name.trim(),
        mode: quickForm.value.mode as ProcurementUnitMode,
        entity_id: entityVal
      };
      if (inspectingUnit.value?.id === existing.id) {
        inspectingUnit.value = procurementUnitsStore.value[idx];
      }
      showLocalToast(`Updated "${quickForm.value.name.trim()}".`);
    }
  } else {
    const existingCodes = procurementUnitsStore.value.map((u) => u.code);
    const nextId = Math.max(0, ...procurementUnitsStore.value.map((u) => u.id)) + 1;
    const generatedCode = generateUnitCode(quickForm.value.name, existingCodes);

    const newUnit: ProcurementUnitRecord = {
      id: nextId,
      uuid: `pu-uuid-${nextId}`,
      code: generatedCode,
      name: quickForm.value.name.trim(),
      mode: quickForm.value.mode as ProcurementUnitMode,
      authority_ceiling: null,
      currency_code: 'ETB',
      buys_for_descendants: false,
      entity_id: entityVal,
      default_location_id: null,
      cost_center_dimension_id: null,
      status: 'acceptForAll',
      state: 'active'
    };

    procurementUnitsStore.value.unshift(newUnit);
    showLocalToast(`Created procurement unit "${quickForm.value.name.trim()}".`);
  }

  showQuickModal.value = false;
};

const handleExpandFullForm = () => {
  showQuickModal.value = false;
  router.push({
    path: '/procurement/units/create',
    query: {
      name: quickForm.value.name || undefined,
      mode: quickForm.value.mode || undefined,
      entity_id: quickForm.value.entity_id || undefined
    }
  });
};

// ─── Row Actions & Detail View ───
const toggleActionMenu = (id: number) => {
  activeActionMenuId.value = activeActionMenuId.value === id ? null : id;
};

const closeActionMenu = () => {
  activeActionMenuId.value = null;
};

const openDetailView = (item: ProcurementUnitRecord) => {
  inspectingUnit.value = item;
  activeActionMenuId.value = null;
};

const handleToggleState = async (item: ProcurementUnitRecord) => {
  closeActionMenu();
  const nextState = item.state === 'active' ? 'inactive' : 'active';
  const ok = await (nextState === 'inactive' ? confirmDeactivate : confirmActivate)({
    entityType: 'Procurement Unit',
    entityName: `${item.name} (${item.code})`
  });
  if (!ok) return;
  item.state = nextState;
  showLocalToast(`Marked "${item.name}" as ${item.state === 'active' ? 'Active' : 'Inactive'}.`);
};

const handleBatchDeactivate = async () => {
  const count = selectedRowIds.value.length;
  if (count === 0) return;
  const single = count === 1 ? procurementUnitsStore.value.find((u) => u.id === selectedRowIds.value[0]) : undefined;
  const ok = await confirmDeactivate({
    entityType: count === 1 ? 'Procurement Unit' : 'Procurement Units',
    entityName: single ? `${single.name} (${single.code})` : `${count} selected procurement units`,
    count
  });
  if (!ok) return;
  selectedRowIds.value.forEach((id) => {
    const unit = procurementUnitsStore.value.find((u) => u.id === id);
    if (unit) unit.state = 'inactive';
  });
  selectedRowIds.value = [];
  showLocalToast(`Deactivated ${count} selected unit${count === 1 ? '' : 's'}.`);
};

const handleDelete = async (item: ProcurementUnitRecord) => {
  closeActionMenu();
  const members = unitMembersStore.value.filter((m) => m.procurement_unit_id === item.id);
  if (members.length > 0) {
    showLocalToast(`Cannot delete "${item.name}" while member records are assigned to it.`, 'error');
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Procurement Unit',
    entityName: `${item.name} (${item.code})`
  });
  if (!ok) return;
  procurementUnitsStore.value = procurementUnitsStore.value.filter((u) => u.id !== item.id);
  selectedRowIds.value = selectedRowIds.value.filter((i) => i !== item.id);
  if (inspectingUnit.value?.id === item.id) {
    inspectingUnit.value = null;
  }
  showLocalToast(`Deleted "${item.name}".`);
};

const handleBatchDelete = async () => {
  const selectedSet = new Set(selectedRowIds.value);
  const blocked = procurementUnitsStore.value.some(
    (u) => selectedSet.has(u.id) && unitMembersStore.value.some((m) => m.procurement_unit_id === u.id)
  );
  if (blocked) {
    showLocalToast('Some selected units have member records. Remove those members before deleting.', 'error');
    return;
  }
  const count = selectedRowIds.value.length;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Procurement Unit' : 'Procurement Units',
    entityName:
      count === 1
        ? (() => {
            const unit = procurementUnitsStore.value.find((u) => u.id === selectedRowIds.value[0]);
            return unit ? `${unit.name} (${unit.code})` : '1 selected unit';
          })()
        : `${count} selected procurement units`,
    count
  });
  if (!ok) return;
  procurementUnitsStore.value = procurementUnitsStore.value.filter((u) => !selectedSet.has(u.id));
  showLocalToast(`Deleted ${count} selected units.`);
  selectedRowIds.value = [];
};

// ─── Member Roster Management in Detail View ───
const openAddMemberModal = () => {
  editingMemberId.value = null;
  memberFormErrors.value = {};
  memberForm.value = {
    member_employee_id: '88',
    role: 'buyer',
    organization_unit_id: '',
    valid_from: new Date().toISOString().split('T')[0],
    valid_to: ''
  };
  showAddMemberModal.value = true;
};

const openEditMemberModal = (member: ProcurementUnitMemberRecord) => {
  editingMemberId.value = member.id;
  memberFormErrors.value = {};
  memberForm.value = {
    member_employee_id: String(member.member_employee_id),
    role: member.role,
    organization_unit_id: member.organization_unit_id ? String(member.organization_unit_id) : '',
    valid_from: member.valid_from,
    valid_to: member.valid_to || ''
  };
  showAddMemberModal.value = true;
};

const handleSaveMember = () => {
  if (!inspectingUnit.value) return;

  const errors: typeof memberFormErrors.value = {};
  if (!employeeOptions.some((option) => option.value === memberForm.value.member_employee_id)) {
    errors.employee = 'Select an employee.';
  }
  if (!unitRoleOptions.some((option) => option.value === memberForm.value.role)) {
    errors.role = 'Select an assigned role.';
  }
  if (!memberForm.value.valid_from) errors.valid_from = 'Valid From is required.';
  if (
    memberForm.value.valid_to &&
    memberForm.value.valid_from &&
    memberForm.value.valid_to < memberForm.value.valid_from
  ) {
    errors.valid_from = 'Valid To must be on or after Valid From.';
  }
  memberFormErrors.value = errors;
  if (Object.keys(errors).length > 0) {
    toast.error('Check the member details', 'Complete the required fields and correct the validity dates.');
    return;
  }

  const empId = Number(memberForm.value.member_employee_id);
  const empOption = employeeOptions.find((e) => e.value === memberForm.value.member_employee_id);
  const empName = empOption ? empOption.label.split(' (')[0] : `Employee #${empId}`;
  const empCode = empOption && empOption.label.includes('(') ? empOption.label.split('(')[1].split(')')[0] : `EMP-${empId}`;

  const deptId = memberForm.value.organization_unit_id ? Number(memberForm.value.organization_unit_id) : null;
  const deptName = deptId ? (departmentOptions.find((d) => d.value === String(deptId))?.label ?? `Dept #${deptId}`) : 'All Departments';

  const duplicateAssignment = unitMembersStore.value.some((member) => (
    member.procurement_unit_id === inspectingUnit.value?.id &&
    member.id !== editingMemberId.value &&
    member.member_employee_id === empId &&
    member.role === memberForm.value.role &&
    member.organization_unit_id === deptId
  ));
  if (duplicateAssignment) {
    toast.error('Member assignment already exists', 'This employee already has this role for the selected department in the unit.');
    return;
  }

  if (editingMemberId.value) {
    const idx = unitMembersStore.value.findIndex((m) => m.id === editingMemberId.value);
    if (idx !== -1) {
      unitMembersStore.value[idx] = {
        ...unitMembersStore.value[idx],
        member_employee_id: empId,
        employee_name: empName,
        employee_code: empCode,
        avatar: getEmployeeAvatar(empId),
        role: memberForm.value.role,
        organization_unit_id: deptId,
        department_name: deptName,
        valid_from: memberForm.value.valid_from,
        valid_to: memberForm.value.valid_to || null
      };
      showLocalToast(`Updated member "${empName}".`);
    }
  } else {
    const nextMemberId = Math.max(0, ...unitMembersStore.value.map((m) => m.id)) + 1;
    unitMembersStore.value.push({
      id: nextMemberId,
      uuid: `pum-uuid-${nextMemberId}`,
      procurement_unit_id: inspectingUnit.value.id,
      member_employee_id: empId,
      employee_name: empName,
      employee_code: empCode,
      avatar: getEmployeeAvatar(empId),
      role: memberForm.value.role,
      organization_unit_id: deptId,
      department_name: deptName,
      valid_from: memberForm.value.valid_from,
      valid_to: memberForm.value.valid_to || null,
      state: 'active'
    });
    showLocalToast(`Added member "${empName}" to unit.`);
  }

  showAddMemberModal.value = false;
};

const handleToggleMemberState = async (member: ProcurementUnitMemberRecord) => {
  const nextState = member.state === 'active' ? 'inactive' : 'active';
  const ok = await (nextState === 'inactive' ? confirmDeactivate : confirmActivate)({
    entityType: 'Unit Member',
    entityName: `${member.employee_name} — ${inspectingUnit.value?.name ?? 'Procurement Unit'}`
  });
  if (!ok) return;
  member.state = nextState;
  showLocalToast(`Marked member "${member.employee_name}" as ${member.state === 'active' ? 'Active' : 'Inactive'}.`);
};

const handleDeleteMember = async (member: ProcurementUnitMemberRecord) => {
  const ok = await confirmDelete({
    title: 'Confirm removal?',
    entityType: 'Unit Member',
    entityName: `${member.employee_name} — ${inspectingUnit.value?.name ?? 'Procurement Unit'}`,
    confirmLabel: 'Remove'
  });
  if (!ok) return;
  unitMembersStore.value = unitMembersStore.value.filter((m) => m.id !== member.id);
  showLocalToast(`Removed "${member.employee_name}" from unit.`);
};

// ─── Click Outside Listener ───
const handleGlobalClick = (e: MouseEvent) => {
  const target = e.target as HTMLElement;
  if (!target.closest('.action-menu-container')) {
    closeActionMenu();
  }
};

onMounted(() => {
  window.addEventListener('click', handleGlobalClick);
});

onUnmounted(() => {
  window.removeEventListener('click', handleGlobalClick);
});
</script>

<template>
  <div class="procurement-units-page">
    <!-- ═══ BREADCRUMB NAVIGATION (Rule 3: Exact Page Name Only) ═══ -->
    <div class="breadcrumb-container">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge
            v-if="inspectingUnit"
            size="sm"
            :color="getGovernanceBadgeColor(inspectingUnit.status)"
          >
            {{ getGovernanceStatusLabel(inspectingUnit.status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>
    </div>

    <!-- ══════════════════════════════════════════════════════════════ -->
    <!-- ISOLATED DETAIL VIEW (AGENTS.md Rule 10.3 & Rule 10.5)         -->
    <!-- ══════════════════════════════════════════════════════════════ -->
    <div v-if="inspectingUnit" class="detail-view-wrapper">
      <!-- Unit Profile Summary Card -->
      <div class="detail-card">
        <div class="detail-header-row">
          <div>
            <h2 class="detail-title">{{ inspectingUnit.name }}</h2>
            <span class="detail-code">{{ inspectingUnit.code }} · {{ getUnitModeLabel(inspectingUnit.mode) }}</span>
          </div>
        </div>

        <div class="detail-divider"></div>

        <div class="detail-meta-grid">
          <div class="meta-item">
            <span class="meta-label">Authority Ceiling</span>
            <span class="meta-value">{{ formatCeiling(inspectingUnit.authority_ceiling, inspectingUnit.currency_code) }}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Descendant Buying Scope</span>
            <span class="meta-value">{{ inspectingUnit.buys_for_descendants ? 'Child Entities Included' : 'Unit Only (Self)' }}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Owning Legal Entity</span>
            <span class="meta-value">{{ getEntityName(inspectingUnit.entity_id) }}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Default Warehouse / Store</span>
            <span class="meta-value">{{ getLocationName(inspectingUnit.default_location_id) }}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Default Cost Center</span>
            <span class="meta-value">{{ inspectingUnit.cost_center_dimension_id || '—' }}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Active Members</span>
            <span class="meta-value">{{ getActiveMembersCount(inspectingUnit.id) }} members assigned</span>
          </div>
        </div>
      </div>

      <!-- Unit Members Sub-Table Card (Flush Edge-to-Edge Table) -->
      <div class="detail-card detail-card--flush-table">
        <div class="detail-header-row">
          <div class="title-with-badge">
            <h3 class="section-title">Unit Members & Assigned Roles</h3>
            <span class="tertiary-plain-text">
              {{ getUnitMembers(inspectingUnit.id).length }} members
            </span>
          </div>
        </div>

        <div class="table-scroll-flush">
          <table class="erp-table members-subtable">
          <thead>
            <tr>
              <th>Employee / Buyer</th>
              <th>Assigned Role</th>
              <th>Department Served</th>
              <th>Valid From</th>
              <th>Valid To</th>
              <th>State</th>
              <th class="col-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="getUnitMembers(inspectingUnit.id).length === 0">
              <td colspan="7" class="empty-state-cell">
                <div class="empty-state-container">
                  <Users :size="28" class="empty-state-icon" />
                  <p class="empty-state-title">No members assigned to this unit</p>
                  <p class="empty-state-subtext">Edit this procurement unit to assign buyers, approvers, or receivers.</p>
                </div>
              </td>
            </tr>
            <tr
              v-for="member in getUnitMembers(inspectingUnit.id)"
              :key="member.id"
              class="subtable-row"
            >
              <td>
                <div class="member-identity-cell">
                  <BaseAvatar
                    :src="member.avatar || getEmployeeAvatar(member.member_employee_id)"
                    :name="member.employee_name"
                    size="sm"
                  />
                  <div class="name-cell-stack">
                    <span class="table-name-primary">{{ member.employee_name }}</span>
                    <span class="table-code-subtext">{{ member.employee_code }}</span>
                  </div>
                </div>
              </td>
              <td>
                <span class="tertiary-plain-text">{{ getUnitRoleLabel(member.role) }}</span>
              </td>
              <td>
                <span class="tertiary-plain-text">{{ member.department_name }}</span>
              </td>
              <td>
                <span class="tertiary-plain-text">{{ formatDisplayDate(member.valid_from) }}</span>
              </td>
              <td>
                <span class="tertiary-plain-text">{{ formatDisplayDate(member.valid_to, 'Indefinite') }}</span>
              </td>
              <td @click.stop>
                <BaseBadge
                  clickable
                  size="sm"
                  :color="member.state === 'active' ? 'success' : 'gray'"
                  @click="openStateModal({
                    entityType: 'Unit Member',
                    entityName: `${member.employee_name}`,
                    current: member.state,
                    onApply: (next) => { member.state = next; }
                  })"
                >
                  {{ member.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td class="col-actions">
                <div class="subtable-actions">
                  <button
                    type="button"
                    class="btn-icon-subtle"
                    :title="member.state === 'active' ? 'Deactivate' : 'Activate'"
                    @click="handleToggleMemberState(member)"
                  >
                    <Check :size="13" />
                  </button>
                  <button
                    type="button"
                    class="btn-icon-subtle btn-danger-subtle"
                    title="Remove Member"
                    @click="handleDeleteMember(member)"
                  >
                    <Trash2 :size="13" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
          </table>
        </div>
      </div>

    </div>

    <!-- ══════════════════════════════════════════════════════════════ -->
    <!-- DIRECTORY VIEW: SINGLE TABLE CARD (AGENTS.md Rule 10.1 & 21)   -->
    <!-- ══════════════════════════════════════════════════════════════ -->
    <template v-else>
      <AppDataTable
        title="Procurement Units"
        subtitle="Centralised buying hubs, branch buying desks, and decentralised units managing spend authority ceilings and role rosters."
        v-model:searchQuery="searchQuery"
        searchPlaceholder="Search unit..."
        :showSearch="true"
        :showFilter="true"
        :showFullscreen="true"
        :filterCount="activeFilterCount"
        :showSort="true"
        :sortOptions="sortOptions"
        v-model:currentSort="currentSort"
        v-model:sortOrder="sortOrder"
        :showColumns="true"
        :columns="tableColumns"
        :totalEntries="filteredUnits.length"
        :showPagination="true"
        v-model:currentPage="currentPage"
        v-model:perPage="perPage"
        @toggleColumn="handleToggleColumn"
        @resetFilter="resetFilters"
      >
        <!-- Primary Action inside Toolbar (Rule 10.2 & Rule 31) -->
        <template #actions>
          <AppButton variant="primary" size="md" @click="openCreateModal">
            <template #icon-left>
              <Plus :size="15" />
            </template>
            Create Unit
          </AppButton>
        </template>

        <!-- Filter Panel -->
        <template #filter-panel>
          <div class="filter-panel-grid">
            <FormSelect
              label="Operating Mode"
              v-model="filterMode"
              :options="[{ value: '', label: 'All Modes' }, ...unitModeOptions]"
              placeholder="Select"
              clearable
            />
            <FormEntitySelect
              label="Owning Entity"
              v-model="filterEntity"
              multiple
              :options="entityOptions"
              placeholder="All Entities"
              :ignore-permission-lock="true"
              clearable
            />
            <FormSelect
              label="Descendant Scope"
              v-model="filterScope"
              :options="[
                { value: '', label: 'All Scopes' },
                { value: 'descendants', label: 'Child Entities Included' },
                { value: 'unit_only', label: 'Unit Only (Self)' }
              ]"
              placeholder="Select"
              clearable
            />
            <FormSelect
              label="Governance Status"
              v-model="filterStatus"
              :options="[{ value: '', label: 'All Statuses' }, ...governanceStatusOptions]"
              placeholder="Select"
              clearable
            />
            <FormSelect
              label="Lifecycle State"
              v-model="filterState"
              :options="[
                { value: '', label: 'All States' },
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' }
              ]"
              placeholder="Select"
              clearable
            />
          </div>
          <div v-if="activeFilterCount > 0" class="filter-panel-footer">
            <AppButton variant="outline" size="md" @click="resetFilters">
              Reset Filters
            </AppButton>
          </div>
        </template>

        <!-- Table Content (Lead Checkbox in Identity Column) -->
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox
                    :model-value="isAllSelected"
                    :indeterminate="isPartiallySelected" size="sm"
                    @update:model-value="(v) => toggleSelectAll(Boolean(v))"
                  >
                    <span class="sr-only">Select all units on this page</span>
                  </FormCheckbox>
              </th>
              <th class="th-row-num">#</th>
              <th
                v-if="isColumnVisible('name')"
                class="sortable"
                @click="handleSortColumn('name')"
              >
                <div class="th-content name-header-content">

                  <span>Unit Name</span>
                  <component :is="sortOrder === 'asc' ? ArrowUp : ArrowDown" v-if="currentSort === 'name'" :size="16" class="sort-icon active-sort" />
                </div>
              </th>

              <th
                v-if="isColumnVisible('mode')"
                class="sortable"
                @click="handleSortColumn('mode')"
              >
                <div class="th-content">
                  <span>Operating Mode</span>
                  <component :is="sortOrder === 'asc' ? ArrowUp : ArrowDown" v-if="currentSort === 'mode'" :size="16" class="sort-icon active-sort" />
                </div>
              </th>

              <th
                v-if="isColumnVisible('authority_ceiling')"
                class="sortable"
                @click="handleSortColumn('authority_ceiling')"
              >
                <div class="th-content">
                  <span>Authority Ceiling</span>
                  <component :is="sortOrder === 'asc' ? ArrowUp : ArrowDown" v-if="currentSort === 'authority_ceiling'" :size="16" class="sort-icon active-sort" />
                </div>
              </th>

              <th
                v-if="isColumnVisible('buys_for_descendants')"
                class="sortable"
                @click="handleSortColumn('buys_for_descendants')"
              >
                <div class="th-content">
                  <span>Descendant Scope</span>
                  <component :is="sortOrder === 'asc' ? ArrowUp : ArrowDown" v-if="currentSort === 'buys_for_descendants'" :size="16" class="sort-icon active-sort" />
                </div>
              </th>

              <th v-if="isColumnVisible('entity')">
                <div class="th-content"><span>Owning Entity</span></div>
              </th>

              <th v-if="isColumnVisible('default_location')">
                <div class="th-content"><span>Default Location</span></div>
              </th>

              <th v-if="isColumnVisible('cost_center')">
                <div class="th-content"><span>Cost Center</span></div>
              </th>

              <th v-if="isColumnVisible('members_count')">
                <div class="th-content"><span>Active Members</span></div>
              </th>

              <th
                v-if="isColumnVisible('status')"
                class="sortable"
                @click="handleSortColumn('status')"
              >
                <div class="th-content">
                  <span>Status</span>
                  <component :is="sortOrder === 'asc' ? ArrowUp : ArrowDown" v-if="currentSort === 'status'" :size="16" class="sort-icon active-sort" />
                </div>
              </th>

              <th
                v-if="isColumnVisible('state')"
                class="sortable"
                @click="handleSortColumn('state')"
              >
                <div class="th-content">
                  <span>State</span>
                  <component :is="sortOrder === 'asc' ? ArrowUp : ArrowDown" v-if="currentSort === 'state'" :size="16" class="sort-icon active-sort" />
                </div>
              </th>

              <th v-if="isColumnVisible('actions')" class="col-actions">Actions</th>
            </tr>
          </thead>

          <tbody>
            <tr v-if="paginatedUnits.length === 0">
              <td :colspan="visibleColumnCount + 2" class="empty-state-cell">
                <div class="empty-state-container">
                  <Building2 :size="32" class="empty-state-icon" />
                  <p class="empty-state-title">No procurement units found</p>
                  <p class="empty-state-subtext">Adjust your search or filters, or create a new unit.</p>
                </div>
              </td>
            </tr>

            <tr
              v-for="(item, _rowIdx) in paginatedUnits"
              :key="item.id"
              class="erp-row"
              :class="{ 'row-selected': selectedRowIds.includes(item.id) }"
              @click="openDetailView(item)"
            >
              <!-- Name & Code with Lead Checkbox -->
              <td class="td-checkbox" @click.stop>
                <FormCheckbox
                    :model-value="selectedRowIds.includes(item.id)" size="sm"
                    @update:model-value="() => toggleSelectRow(item.id)"
                  >
                    <span class="sr-only">Select {{ item.name }}</span>
                  </FormCheckbox>
              </td>
              <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
              <td v-if="isColumnVisible('name')" class="td-name">
                <div class="name-cell-content">

                  <div class="name-cell-stack">
                    <span class="table-name-primary">{{ item.name }}</span>
                    <span class="table-code-subtext">{{ item.code }}</span>
                  </div>
                </div>
              </td>

              <!-- Operating Mode Badge -->
              <td v-if="isColumnVisible('mode')">
                <span class="tertiary-plain-text">{{ getUnitModeLabel(item.mode) }}</span>
              </td>

              <!-- Authority Ceiling -->
              <td v-if="isColumnVisible('authority_ceiling')">
                <span class="tertiary-plain-text">
                  {{ formatCeiling(item.authority_ceiling, item.currency_code) }}
                </span>
              </td>

              <!-- Descendant Scope -->
              <td v-if="isColumnVisible('buys_for_descendants')">
                <span class="tertiary-plain-text">
                  {{ item.buys_for_descendants ? 'Child Entities Included' : 'Unit Only (Self)' }}
                </span>
              </td>

              <!-- Owning Entity -->
              <td v-if="isColumnVisible('entity')">
                <span class="tertiary-plain-text">{{ getEntityName(item.entity_id) }}</span>
              </td>

              <!-- Default Location -->
              <td v-if="isColumnVisible('default_location')">
                <span class="tertiary-plain-text">{{ getLocationName(item.default_location_id) }}</span>
              </td>

              <!-- Cost Center -->
              <td v-if="isColumnVisible('cost_center')">
                <span class="tertiary-plain-text">{{ item.cost_center_dimension_id || '—' }}</span>
              </td>

              <!-- Active Members Roster (QMT Table cell / Avatar group 3345:77322) -->
              <td v-if="isColumnVisible('members_count')">
                <AvatarGroup
                  v-if="getActiveMemberAvatars(item.id).length > 0"
                  :items="getActiveMemberAvatars(item.id)"
                  size="xs"
                  :max="5"
                  :show-roster-menu="true"
                  :roster-title="item.name"
                />
                <span v-else class="tertiary-plain-text">—</span>
              </td>

              <!-- Governance Status -->
              <td v-if="isColumnVisible('status')" @click.stop>
                <BaseBadge
                  clickable
                  size="sm"
                  :color="getGovernanceBadgeColor(item.status)"
                  @click="openStatusModal({
                    entityType: 'Procurement Unit',
                    entityName: `${item.name} (${item.code})`,
                    current: item.status,
                    preset: 'governance',
                    onApply: (next) => { item.status = next as GovernanceStatus; }
                  })"
                >
                  {{ getGovernanceStatusLabel(item.status) }}
                </BaseBadge>
              </td>

              <!-- State -->
              <td v-if="isColumnVisible('state')" @click.stop>
                <BaseBadge
                  clickable
                  size="sm"
                  :color="item.state === 'active' ? 'success' : 'gray'"
                  @click="openStateModal({
                    entityType: 'Procurement Unit',
                    entityName: `${item.name} (${item.code})`,
                    current: item.state,
                    onApply: (next) => { item.state = next; }
                  })"
                >
                  {{ item.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>

              <!-- Actions Dropdown -->
              <td v-if="isColumnVisible('actions')" class="col-actions" @click.stop>
                <BaseDropdownMenu
                  :items="[
                    { key: 'act-0', label: 'View', icon: Eye, onClick: () => { openDetailView(item); } },
                    { key: 'act-1', label: 'Edit', icon: Edit2, onClick: () => { openEditModal(item); } },
                    { key: 'act-2', label: item.state === 'active' ? 'Deactivate' : 'Activate', icon: Check, onClick: () => { handleToggleState(item); } },
                    { key: 'act-3', label: 'Delete', icon: Trash2, destructive: true, onClick: () => { handleDelete(item); } }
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
      </AppDataTable>

      <!-- Floating Batch Action Bar -->
      <TableFloatingBar
        :show="selectedRowIds.length > 0"
        :selected-count="selectedRowIds.length"
        :total-count="filteredUnits.length"
        :show-change-status="false"
        :show-duplicate="false"
        :show-edit="false"
        :show-export="false"
        @deactivate="handleBatchDeactivate"
        @delete="handleBatchDelete"
        @selectAll="selectAllFilteredUnits"
        @clear="selectedRowIds = []"
      />
    </template>

    <!-- ══════════════════════════════════════════════════════════════ -->
    <!-- QUICK CREATE / EDIT MODAL                                      -->
    <!-- ══════════════════════════════════════════════════════════════ -->
    <QuickCreateModal
      v-model:show="showQuickModal"
      :title="editingUnitId ? 'Edit Procurement Unit' : 'Create Procurement Unit'"
      :showExpandButton="!editingUnitId"
      saveLabel="Save"
      width="md"
      @save="handleSaveQuick"
      @expand="handleExpandFullForm"
    >
      <div class="quick-form-body">
        <FormEntitySelect
          v-model="quickForm.entity_id"
          label="Owning Legal Entity"
          :options="entityOptions"
          placeholder="Select Entity"
          :error="quickFieldErrors.entity_id"
          required
        />

        <div class="modal-grid-2">
          <FormInput
            v-model="quickForm.name"
            label="Unit Name"
            :error="quickFieldErrors.name"
            required
          />

          <FormSelect
            v-model="quickForm.mode"
            label="Operating Mode"
            :options="unitModeOptions"
            placeholder="Select Mode"
            :error="quickFieldErrors.mode"
            required
          />
        </div>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.procurement-units-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.breadcrumb-container {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

/* Filter Panel */
.filter-panel-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 14px;
}

.filter-panel-footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

/* Table Standards (Rule 8, 9, 28) */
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
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  text-align: left;
  white-space: nowrap;
}

.erp-table th.sortable {
  cursor: pointer;
  user-select: none;
}

.erp-table th.sortable:hover {
  color: var(--alias-color-text-secondary, #404040);
}

.th-content {
  display: inline-flex !important;
  align-items: center !important;
  gap: 5px !important;
  white-space: nowrap !important;
  vertical-align: middle !important;
}

.name-header-content,
.name-cell-content {
  gap: 12px;
}

.name-cell-content {
  display: flex;
  align-items: center;
  min-width: 0;
}

.sort-icon {
  color: var(--alias-color-icon-secondary, #404040);
  flex-shrink: 0;
}

.erp-table td {
  height: 38px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.erp-row {
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.erp-row:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.row-selected {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.member-identity-cell {
  display: flex;
  align-items: center;
  gap: 12px;
}

.name-cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.table-name-primary {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
  font-size: var(--qmt-font-size-sm, 13px);
}

.table-code-subtext {
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-xs, 11px);
  font-family: var(--qmt-font-family-sans); font-variant-numeric: tabular-nums;
}

.tertiary-plain-text {
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
}

/* Action Dropdown */
.col-actions {
  width: 64px;
  text-align: right;
}

.action-menu-container {
  position: relative;
  display: inline-flex;
  justify-content: flex-end;
}

.btn-action-dots {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.btn-action-dots:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.action-dropdown {
  position: absolute;
  right: 0;
  top: 32px;
  min-width: 170px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.08);
  padding: 4px;
  z-index: 40;
}

.dropdown-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  background: transparent;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  text-align: left;
}

.dropdown-item:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
}

.dropdown-icon {
  color: var(--alias-color-text-tertiary, #737373);
}

.dropdown-divider {
  height: 1px;
  background: var(--alias-color-background-hover, #f5f5f5);
  margin: 4px 0;
}

.dropdown-item-danger {
  color: var(--alias-color-icon-error, #e7000b);
}

.dropdown-item-danger .dropdown-icon {
  color: var(--alias-color-icon-error, #e7000b);
}

.dropdown-item-danger:hover {
  background: var(--alias-color-background-error-surface, #fef2f2);
}

/* Empty State */
.empty-state-cell {
  padding: 48px 16px !important;
  text-align: center;
}

.empty-state-container {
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
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}

.empty-state-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 0;
}

/* Quick Form Body */
.quick-form-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.modal-checkbox-stack {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  padding-top: 6px;
}

/* Detail View */
.detail-view-wrapper {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.detail-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.detail-card--flush-table {
  padding: 0;
  gap: 0;
  overflow: hidden;
}

.detail-card--flush-table .detail-header-row {
  padding: 20px 24px 16px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.table-scroll-flush {
  width: 100%;
  overflow-x: auto;
}

.detail-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.title-with-badge {
  display: flex;
  align-items: center;
  gap: 10px;
}

.detail-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.detail-code {
  display: inline-block;
  margin-top: 2px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  font-family: var(--qmt-font-family-sans); font-variant-numeric: tabular-nums;
}

.detail-badges {
  display: flex;
  align-items: center;
  gap: 8px;
}

.detail-divider {
  height: 1px;
  background: var(--alias-color-background-hover, #f5f5f5);
}

.detail-meta-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.meta-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.meta-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

/* Sub-table in detail view */
.members-subtable {
  margin-top: 0;
}

.members-subtable th:first-child,
.members-subtable td:first-child {
  padding-left: 24px;
}

.members-subtable th:last-child,
.members-subtable td:last-child {
  padding-right: 24px;
}

.members-subtable tbody tr:last-child td {
  border-bottom: none;
}

.subtable-row:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.subtable-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
}

.btn-icon-subtle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  transition: all 0.15s;
}

.btn-icon-subtle:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.btn-danger-subtle:hover {
  background-color: var(--alias-color-background-error-surface, #fef2f2);
  color: var(--alias-color-icon-error, #e7000b);
}

</style>
