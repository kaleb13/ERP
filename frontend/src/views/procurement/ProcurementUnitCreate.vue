<!--
  ══════════════════════════════════════════════════════════════════════════════
  HALETA ERP ARCHITECTURAL SPECIFICATION — ENTITY CREATION STANDARD:
  1. SCHEMA RELATIONAL INTEGRITY: ProcurementUnit is an aggregate root with 1:N
     ProcurementUnitMember lines. Both are unified here via <BaseTabs />:
     - Tab 1: Master Parameters (ProcurementUnit)
     - Tab 2: Unit Members & Roles (ProcurementUnitMember via <DynamicSubTable />)
  2. DYNAMIC SUBTABLE: Strictly 3 to 5 mandatory scanning columns. Container MUST
     provide 24px padding (padding: 24px).
  3. CONTROLS: All boolean flags must use <FormCheckbox /> with Title + Description.
  4. TOP BAR: Breadcrumb sits directly on canvas; Save button has ZERO icons.
  ══════════════════════════════════════════════════════════════════════════════
-->
<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  Users, Building2
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import {
  procurementUnitsStore,
  unitMembersStore,
  type ProcurementUnitMode,
  type ProcurementUnitRole,
  type GovernanceStatus,
  type ProcurementUnitMemberRecord,
  unitModeOptions,
  unitRoleOptions,
  employeeOptions,
  departmentOptions,
  locationOptions,
  currencyOptions,
  costCenterOptions,
  entityOptions,
  governanceStatusOptions,
  generateUnitCode
} from './procurementUnitData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const editingId = computed(() => (route.query.editId ? Number(route.query.editId) : null));
const isEditMode = computed(() => editingId.value !== null);
const isSaved = ref(false);
const isHydrating = ref(false);
const fieldErrors = ref<{
  name?: string;
  mode?: string;
  entity_id?: string;
  authority_ceiling?: string;
  status?: string;
}>({});

// ─── Tab Navigation (AGENTS.md & creation-ux.instructions.md Standard) ───
type TabId = 'details' | 'members';
const activeTab = ref<TabId>('details');

const tabs = computed<BaseTabItem<TabId>[]>(() => [
  { id: 'details', label: 'Unit Details', icon: Building2 },
  { id: 'members', label: 'Unit Members', icon: Users, count: membersList.value.length }
]);

const form = ref({
  name: '',
  mode: '' as ProcurementUnitMode | '',
  authority_ceiling: '' as string | number,
  currency_code: 'ETB',
  buys_for_descendants: false,
  entity_id: '2',
  default_location_id: '',
  cost_center_dimension_id: '',
  status: 'acceptForAll' as GovernanceStatus
});

const newMemberFactory = () => {
  return {
    id: Date.now() + Math.random(),
    member_employee_id: '',
    role: 'buyer' as ProcurementUnitRole,
    organization_unit_id: '',
    valid_from: new Date().toISOString().split('T')[0],
    valid_to: ''
  };
};

// ─── Unit Members Sub-Table List (ProcurementUnitMember [LINE]) ───
// Rule: Dynamic tables must never start with an empty state; initialize with at least 1 default row
const membersList = ref<Array<{
  id: number;
  member_employee_id: string;
  role: ProcurementUnitRole;
  organization_unit_id: string;
  valid_from: string;
  valid_to: string;
}>>([]);

// ─── Sub-Table Column Definitions: Strictly Core Mandatory Scanning Columns ───
// Secondary/scope attributes (Validity dates) are configured in the Expand Row Modal (↗)
const memberTableColumns: DynamicTableColumn[] = [
  {
    key: 'member_employee_id',
    label: 'Employee / Person',
    minWidth: '240px',
    type: 'select',
    options: employeeOptions,
    unique: true,
    placeholder: 'Select Employee',
    searchable: true
  },
  {
    key: 'role',
    label: 'Assigned Role',
    minWidth: '200px',
    type: 'select',
    options: unitRoleOptions,
    placeholder: 'Select Role'
  },
  {
    key: 'organization_unit_id',
    label: 'Department Served',
    minWidth: '220px',
    type: 'select',
    options: departmentOptions,
    placeholder: 'Select Department'
  },
  {
    key: 'valid_from',
    label: 'Valid From',
    minWidth: '170px',
    type: 'date'
  },
];

// ─── Breadcrumbs (AGENTS.md Rule 3: Sealed Badge Standard) ───
const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Procurement Units', to: '/procurement/units' },
  { label: editingId.value ? 'Edit Procurement Unit' : 'Create Procurement Unit' }
]);

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({
    form: form.value,
    membersList: membersList.value
  }),
  restoreState: (snap) => {
    form.value = snap.form;
    membersList.value = snap.membersList;
  },
  onAfterUndo: () => {
    fieldErrors.value = {};
  }
});

watch(
  form,
  () => {
    if (!isHydrating.value) isSaved.value = false;
    if (form.value.name.trim()) fieldErrors.value.name = undefined;
    if (form.value.mode) fieldErrors.value.mode = undefined;
    if (form.value.entity_id) fieldErrors.value.entity_id = undefined;
    if (
      form.value.authority_ceiling === '' ||
      (Number.isFinite(Number(form.value.authority_ceiling)) && Number(form.value.authority_ceiling) >= 0)
    ) {
      fieldErrors.value.authority_ceiling = undefined;
    }
    if (governanceStatusOptions.some((option) => option.value === form.value.status)) {
      fieldErrors.value.status = undefined;
    }
  },
  { deep: true }
);

watch(
  membersList,
  () => {
    if (!isHydrating.value) isSaved.value = false;
  },
  { deep: true }
);

onMounted(() => {
  if (editingId.value) {
    const existing = procurementUnitsStore.value.find((u) => u.id === editingId.value);
    if (existing) {
      isHydrating.value = true;
      form.value = {
        name: existing.name,
        mode: existing.mode,
        authority_ceiling: existing.authority_ceiling !== null ? existing.authority_ceiling : '',
        currency_code: existing.currency_code || 'ETB',
        buys_for_descendants: existing.buys_for_descendants,
        entity_id: String(existing.entity_id),
        default_location_id: existing.default_location_id ? String(existing.default_location_id) : '',
        cost_center_dimension_id: existing.cost_center_dimension_id || '',
        status: existing.status
      };

      // Populate existing members for this unit
      const existingMembers = unitMembersStore.value.filter(
        (m) => m.procurement_unit_id === existing.id
      );
      membersList.value = existingMembers.map((m) => ({
        id: m.id,
        member_employee_id: String(m.member_employee_id),
        role: m.role,
        organization_unit_id: m.organization_unit_id ? String(m.organization_unit_id) : '',
        valid_from: m.valid_from,
        valid_to: m.valid_to || ''
      }));

      isSaved.value = true;
      captureBaseline();
      nextTick(() => {
        isHydrating.value = false;
      });
    }
    return;
  }

  // Quick form hydration if passed from query
  if (route.query.name) form.value.name = String(route.query.name);
  if (route.query.mode) form.value.mode = String(route.query.mode) as ProcurementUnitMode;
  if (route.query.authority_ceiling) form.value.authority_ceiling = String(route.query.authority_ceiling);
  if (route.query.currency_code) form.value.currency_code = String(route.query.currency_code);
  if (route.query.buys_for_descendants) form.value.buys_for_descendants = route.query.buys_for_descendants === '1';
  if (route.query.entity_id) form.value.entity_id = String(route.query.entity_id);
  if (route.query.default_location_id) form.value.default_location_id = String(route.query.default_location_id);
  if (route.query.cost_center_dimension_id) form.value.cost_center_dimension_id = String(route.query.cost_center_dimension_id);
  if (route.query.status) form.value.status = String(route.query.status) as GovernanceStatus;
  if (route.query.tab) activeTab.value = String(route.query.tab) as TabId;

});

const clearForm = () => {
  fieldErrors.value = {};
  clearProblems();
  form.value = {
    name: '',
    mode: '',
    authority_ceiling: '',
    currency_code: 'ETB',
    buys_for_descendants: false,
    entity_id: '2',
    default_location_id: '',
    cost_center_dimension_id: '',
    status: 'acceptForAll'
  };
  membersList.value = [];
  activeTab.value = 'details';
  isSaved.value = false;
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (): typeof fieldErrors.value => {
  const errors: typeof fieldErrors.value = {};

  if (!entityOptions.some((option) => option.value === form.value.entity_id)) {
    errors.entity_id = 'Owning entity is required.';
  }
  if (!form.value.name.trim()) errors.name = 'Unit name is required.';
  if (!unitModeOptions.some((option) => option.value === form.value.mode)) {
    errors.mode = 'Procurement unit mode is required.';
  }
  if (
    form.value.authority_ceiling !== '' &&
    (!Number.isFinite(Number(form.value.authority_ceiling)) || Number(form.value.authority_ceiling) < 0)
  ) {
    errors.authority_ceiling = 'Enter a non-negative authority ceiling.';
  }

  return errors;
};

const membersTable = ref<{ openRow: (index: number) => void } | null>(null);

/** Leads to the member's cell, or to its popup for the end date, which has no column. */
const goToMember = (index: number, key: string) => {
  activeTab.value = 'members';
  if (key === 'valid_to') {
    membersTable.value?.openRow(index);
    focusProblemTarget(`[data-problem="member-${key}"]`);
    return;
  }
  focusProblemTarget(...rowTargets('members', index, key));
};

const collectProblems = (): ChecklistProblem[] => {
  const problems = fieldProblems(collectErrors(), () => (activeTab.value = 'details'));
  const memberKeys = new Set<string>();

  membersList.value.forEach((member, idx) => {
    const add = (text: string, key: string) =>
      problems.push({
        id: `member-${member.id}`,
        text: `Member ${idx + 1}: ${text}.`,
        go: () => goToMember(idx, key)
      });
    const key = `${member.member_employee_id}|${member.role}|${member.organization_unit_id}`;
    const isDuplicate = Boolean(member.member_employee_id && member.role) && memberKeys.has(key);
    memberKeys.add(key);

    if (!employeeOptions.some((option) => option.value === member.member_employee_id)) {
      add('select an employee', 'member_employee_id');
    } else if (!unitRoleOptions.some((option) => option.value === member.role)) {
      add('select an assigned role', 'role');
    } else if (isDuplicate) {
      add('this employee already has the same role and department', 'role');
    } else if (!member.valid_from) {
      add('enter the Valid From date', 'valid_from');
    } else if (member.valid_to !== '' && member.valid_to < member.valid_from) {
      add('Valid To cannot be before Valid From', 'valid_to');
    }
  });
  return problems;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(collectProblems);

const handleSave = () => {
  const errors = collectErrors();
  fieldErrors.value = errors;
  if (!checkProblems()) {
    activeTab.value = Object.keys(errors).length > 0 ? 'details' : 'members';
    return;
  }

  const ceilingVal = form.value.authority_ceiling === '' ? null : Number(form.value.authority_ceiling);
  const entityIdVal = Number(form.value.entity_id);
  const locationIdVal = form.value.default_location_id ? Number(form.value.default_location_id) : null;

  let unitId: number;
  const existingMembers = editingId.value
    ? unitMembersStore.value.filter((member) => member.procurement_unit_id === editingId.value)
    : [];

  if (editingId.value) {
    unitId = editingId.value;
    const idx = procurementUnitsStore.value.findIndex((u) => u.id === editingId.value);
    if (idx !== -1) {
      const existing = procurementUnitsStore.value[idx];
      procurementUnitsStore.value[idx] = {
        ...existing,
        name: form.value.name.trim(),
        mode: form.value.mode as ProcurementUnitMode,
        authority_ceiling: ceilingVal,
        currency_code: form.value.currency_code,
        buys_for_descendants: form.value.buys_for_descendants,
        entity_id: entityIdVal,
        default_location_id: locationIdVal,
        cost_center_dimension_id: form.value.cost_center_dimension_id || null,
        status: form.value.status
      };
    }
  } else {
    const existingCodes = procurementUnitsStore.value.map((u) => u.code);
    const nextId = Math.max(0, ...procurementUnitsStore.value.map((u) => u.id)) + 1;
    unitId = nextId;
    const generatedCode = generateUnitCode(form.value.name, existingCodes);

    procurementUnitsStore.value.unshift({
      id: nextId,
      uuid: `pu-uuid-${nextId}`,
      code: generatedCode,
      name: form.value.name.trim(),
      mode: form.value.mode as ProcurementUnitMode,
      authority_ceiling: ceilingVal,
      currency_code: form.value.currency_code,
      buys_for_descendants: form.value.buys_for_descendants,
      entity_id: entityIdVal,
      default_location_id: locationIdVal,
      cost_center_dimension_id: form.value.cost_center_dimension_id || null,
      status: form.value.status,
      state: 'active'
    });
  }

  // Preserve existing member identity/state while applying roster edits.
  let nextMemberId = Math.max(0, ...unitMembersStore.value.map((m) => m.id)) + 1;
  const updatedMembers: ProcurementUnitMemberRecord[] = membersList.value.map((m) => {
    const existingMember = existingMembers.find((member) => member.id === m.id);
    const empOption = employeeOptions.find((e) => e.value === m.member_employee_id);
    const empName = empOption ? empOption.label.split(' (')[0] : `Employee #${m.member_employee_id}`;
    const empCode = empOption && empOption.label.includes('(') ? empOption.label.split('(')[1].split(')')[0] : `EMP-${m.member_employee_id}`;
    const deptOption = departmentOptions.find((d) => d.value === m.organization_unit_id);
    const deptName = deptOption ? deptOption.label : 'All Departments';

    const id = existingMember?.id ?? nextMemberId++;
    return {
      id,
      uuid: existingMember?.uuid ?? `pum-uuid-${id}`,
      procurement_unit_id: unitId,
      member_employee_id: Number(m.member_employee_id),
      employee_name: empName,
      employee_code: empCode,
      role: m.role,
      organization_unit_id: m.organization_unit_id ? Number(m.organization_unit_id) : null,
      department_name: deptName,
      valid_from: m.valid_from,
      valid_to: m.valid_to || null,
      state: existingMember?.state ?? 'active'
    };
  });
  unitMembersStore.value = [
    ...unitMembersStore.value.filter((member) => member.procurement_unit_id !== unitId),
    ...updatedMembers
  ];

  isSaved.value = true;
  toast.success(
    editingId.value ? 'Procurement unit updated' : 'Procurement unit created',
    `"${form.value.name.trim()}" and its assigned members have been saved.`
  );
  router.push('/procurement/units');
};
</script>

<template>
  <div class="unit-create-page">
    
    <!-- ═══ TOP BAR (Rule 29: Zero Background Card, Rule 30: SaveStateBadge, Rule 27: Icon-free Save) ═══ -->
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="false" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <!-- Rule 27: Save button MUST have zero icons -->
        <AppButton variant="primary" size="md" @click="handleSave">
          Save
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Save"
      @select="goToProblem"
      @action="handleSave"
      @close="clearProblems"
    />

    <!-- ═══ TOP TABS: <BaseTabs /> (Primary Capsule Tab Standard) ═══ -->
    <div class="tabs-header-wrap">
      <BaseTabs
        v-model="activeTab"
        :tabs="tabs"
      />
    </div>

    <!-- ══════════════════════════════════════════════════════════════ -->
    <!-- TAB 1: MASTER UNIT DETAILS                                     -->
    <!-- ══════════════════════════════════════════════════════════════ -->
    <div v-show="activeTab === 'details'" class="tab-pane">
      <div class="clean-card form-card-body">
        
        <!-- Row 1: Core Identity -->
        <div class="form-grid-3">
          <FormEntitySelect
            v-model="form.entity_id"
            label="Owning Entity"
            :options="entityOptions"
            placeholder="Select Entity"
            :error="fieldErrors.entity_id"
            data-problem="entity_id"
            required
          />

          <FormInput
            v-model="form.name"
            label="Unit Name"
            :error="fieldErrors.name"
            data-problem="name"
            required
          />

          <FormSelect
            v-model="form.mode"
            label="Procurement Unit Mode"
            :options="unitModeOptions"
            placeholder="Select Mode"
            :error="fieldErrors.mode"
            data-problem="mode"
            required
          />
        </div>

        <!-- Row 2: Authority & Infrastructure Linkage -->
        <div class="form-grid-3">
          <div class="ceiling-amount-group">
            <FormInput
              v-model="form.authority_ceiling"
              label="Authority Ceiling"
              type="number"
              :error="fieldErrors.authority_ceiling"
              data-problem="authority_ceiling"
            />
          </div>

          <FormSelect
            v-model="form.currency_code"
            label="Ceiling Currency"
            :options="currencyOptions"
            placeholder="Select Currency"
          />

          <FormSelect
            v-model="form.default_location_id"
            label="Default Store Location"
            :options="locationOptions"
            placeholder="Select Location"
          />
        </div>

        <!-- Row 3: Dimension -->
        <div class="form-grid-3">
          <FormSelect
            v-model="form.cost_center_dimension_id"
            label="Default Cost Center"
            :options="costCenterOptions"
            placeholder="Select Cost Center"
          />
        </div>

        <!-- Row 4: Policy Checkboxes -->
        <div class="controls-checkbox-grid">
          <FormCheckbox
            v-model="form.buys_for_descendants"
            label="Buys for Child Entities"
            description="Allows this buying desk to place purchase orders on behalf of subsidiary branches and child entities under this entity node."
          />
        </div>

      </div>

    </div>

    <!-- ══════════════════════════════════════════════════════════════ -->
    <!-- TAB 2: UNIT MEMBERS & ROLES SUB-TABLE (ProcurementUnitMember)  -->
    <!-- ══════════════════════════════════════════════════════════════ -->
    <div v-show="activeTab === 'members'" class="tab-pane">
      <div class="clean-card subtable-card" data-problem="members">
        <div class="subtable-card-header">
          <div class="header-text-block">
            <h3 class="section-title">Unit Members &amp; Purchasing Roles</h3>
            <p class="section-subtitle">
              Personnel authorized to request demands, place orders, approve purchase commitments, or receive goods for this unit.
            </p>
          </div>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Members</span>
            <span class="subtable-stat-value tabular-nums">{{ membersList.length }}</span>
          </div>
        </div>

        <div class="subtable-body">
          <DynamicSubTable
            ref="membersTable"
            v-model="membersList"
            :columns="memberTableColumns"
            entity-name="Member"
            entity-name-plural="Members"
            empty-text="No members assigned to this unit yet."
            :can-add-row="true"
            :can-delete="true"
            :new-row-factory="newMemberFactory"
          >
            <!-- Expand Modal Slot (Full Edit Form) -->
            <template #expand-modal="{ row, getRowOptions }">
              <div class="expand-modal-form">
                <FormSelect
                  v-model="row.member_employee_id"
                  label="Employee / Person"
                  :options="getRowOptions('member_employee_id')"
                  placeholder="Select Employee"
                  :searchable="true"
                  required
                />

                <div class="modal-grid-2">
                  <FormSelect
                    v-model="row.role"
                    label="Assigned Role"
                    :options="unitRoleOptions"
                    placeholder="Select Role"
                    required
                  />

                  <FormSelect
                    v-model="row.organization_unit_id"
                    label="Department Served"
                    :options="departmentOptions"
                    placeholder="Select Department"
                  />
                </div>

                <div class="modal-grid-2">
                  <FormInput
                    v-model="row.valid_from"
                    label="Valid From"
                    type="date"
                    required
                  />

                  <FormInput
                    v-model="row.valid_to"
                    label="Valid To"
                    data-problem="member-valid_to"
                    type="date"
                  />
                </div>
              </div>
            </template>
          </DynamicSubTable>
        </div>
      </div>
    </div>

  </div>
</template>

<style scoped>
.unit-create-page {
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
  width: 100%;
  padding: 0;
  box-sizing: border-box;
}

/* ─── Top Bar ─── */
.create-top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  background: transparent;
  padding: 0;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

/* ─── Tabs Header ─── */
.tabs-header-wrap {
  display: flex;
  align-items: center;
}

.tab-pane {
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
  width: 100%;
}

/* ─── Master Form Card ─── */
.clean-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  overflow: hidden;
  box-shadow: 0px 1px 2px 0px rgba(10, 13, 18, 0.05);
}

.form-card-body {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
  width: 100%;
}

@media (max-width: 900px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}

.controls-checkbox-grid {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 4px;
}

/* ─── Sub-Table Section Card ─── */
.subtable-card {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.subtable-card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.section-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 24px;
  margin: 0;
}

.section-subtitle {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 4px 0 0 0;
  line-height: 18px;
}

.cell-wrap {
  width: 100%;
}

/* ─── Expand Row Modal Inside DynamicSubTable ─── */
.expand-modal-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.subtable-stat-outline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  flex-shrink: 0;
}

.subtable-stat-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

@media (max-width: 600px) {
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
