<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Building2, Users } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { todayIso } from '../../utils/dateFormat';
import {
  performanceTeamsStore,
  performanceTeamMembersStore,
  pmsEntitiesCatalog,
  pmsOrgUnitsCatalog,
  pmsEmployeesCatalog,
  performanceTeamTypeOptions,
  performanceTeamRoleOptions,
  getTeamMembers,
  findConflictingCurrentTeam,
  generatePerformanceTeamCode,
  nextPerformanceTeamId,
  nextPerformanceTeamMemberId,
  syncPmsTeamsCatalog,
  getEmployeeRefById,
  type PerformanceTeamType,
  type PerformanceTeamRole
} from './performanceTeamData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null && Number.isFinite(editId.value));
const existingTeam = computed(() =>
  isEditMode.value
    ? performanceTeamsStore.value.find((t) => t.id === editId.value) ?? null
    : null
);

const isSaved = ref(false);
const isHydrating = ref(false);

type FormTabId = 'details' | 'members';
const activeTab = ref<FormTabId>('details');

const form = reactive({
  name: '',
  entity_id: '',
  organization_unit_id: '',
  team_type: '' as PerformanceTeamType | '',
  start_date: '',
  end_date: ''
});

const fieldErrors = reactive<Record<string, string>>({});

function clearFieldError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

interface MemberDraftRow {
  id: number;
  employee_id: string;
  role: PerformanceTeamRole | '';
  start_date: string;
  end_date: string;
}

function createDefaultMemberRow(): MemberDraftRow {
  return {
    id: Date.now() + Math.random(),
    employee_id: '',
    role: 'member',
    start_date: form.start_date || todayIso(),
    end_date: ''
  };
}

const memberRows = ref<MemberDraftRow[]>([createDefaultMemberRow()]);

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    memberRows: memberRows.value
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    memberRows.value = snap.memberRows;
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

function hydrateForEdit() {
  if (!isEditMode.value || !existingTeam.value) {
    isSaved.value = false;
    return;
  }
  isHydrating.value = true;
  const team = existingTeam.value;
  form.name = team.name;
  form.entity_id = String(team.entity_id);
  form.organization_unit_id = String(team.organization_unit_id);
  form.team_type = team.team_type;
  form.start_date = team.start_date;
  form.end_date = team.end_date ?? '';

  const members = getTeamMembers(team.id);
  memberRows.value =
    members.length > 0
      ? members.map((m) => ({
          id: m.id,
          employee_id: String(m.employee_id),
          role: m.role,
          start_date: m.start_date,
          end_date: m.end_date ?? ''
        }))
      : [createDefaultMemberRow()];

  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  isSaved.value = true;
  captureBaseline();
  setTimeout(() => {
    isHydrating.value = false;
  }, 0);
}

watch(existingTeam, hydrateForEdit, { immediate: true });

watch(
  [form, memberRows],
  () => {
    if (isHydrating.value) return;
    isSaved.value = false;
  },
  { deep: true }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Performance Teams', to: '/pms/teams' },
  { label: isEditMode.value ? `Edit ${existingTeam.value?.code ?? 'Team'}` : 'Create Team' }
]);

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

const unitOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? pmsOrgUnitsCatalog.filter((u) => u.entity_id === entId)
    : pmsOrgUnitsCatalog;
  return list.map((u) => ({ value: String(u.id), label: u.name }));
});

const employeeOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? pmsEmployeesCatalog.filter((e) => e.entity_id === entId)
    : pmsEmployeesCatalog;
  return list.map((e) => ({
    value: String(e.id),
    label: e.name,
    description: e.title,
    avatar: e.avatar,
    avatarName: e.name,
    tooltip: e.code
  }));
});

function onEntityChanged() {
  clearFieldError('entity_id');
  const unitStillValid = unitOptions.value.some((u) => u.value === form.organization_unit_id);
  if (!unitStillValid) form.organization_unit_id = '';
}

const filledMembers = computed(() => memberRows.value.filter((r) => Boolean(r.employee_id)));

const activeDraftMembers = computed(() =>
  filledMembers.value.filter((r) => !r.end_date)
);

const activeLeadersCount = computed(
  () => activeDraftMembers.value.filter((r) => r.role === 'leader').length
);

const compositionWarning = computed(() => {
  if (filledMembers.value.length === 0) return '';
  if (activeDraftMembers.value.length > 0 && activeLeadersCount.value === 0) {
    return 'No active member currently holds the Leader role.';
  }
  if (activeLeadersCount.value > 1) {
    return 'Multiple active members are assigned the Leader role.';
  }
  if (form.team_type === 'change_army_1to5' && activeDraftMembers.value.length > 6) {
    return '1-to-5 peer teams normally consist of at most 6 active members.';
  }
  return '';
});

function getMemberConflictError(row: Record<string, any>): string | undefined {
  if (!row.employee_id || row.end_date || !form.team_type) return undefined;
  const conflict = findConflictingCurrentTeam(
    Number(row.employee_id),
    form.team_type as PerformanceTeamType,
    editId.value ?? undefined
  );
  if (!conflict) return undefined;
  return `Already active in ${conflict.name}`;
}

function getMemberStartError(row: Record<string, any>): string | undefined {
  if (!row.employee_id) return undefined;
  if (!row.start_date) return 'Start date is required';
  return undefined;
}

function getMemberEndError(row: Record<string, any>): string | undefined {
  if (!row.employee_id || !row.end_date || !row.start_date) return undefined;
  if (row.end_date < row.start_date) return 'End date precedes start';
  return undefined;
}

const memberColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'employee_id',
    label: 'Employee',
    minWidth: '240px',
    type: 'select',
    options: employeeOptions.value,
    unique: true,
    searchable: true,
    placeholder: 'Select Employee',
    error: getMemberConflictError
  },
  {
    key: 'role',
    label: 'Role',
    minWidth: '170px',
    type: 'select',
    options: performanceTeamRoleOptions,
    placeholder: 'Select Role'
  },
  {
    key: 'start_date',
    label: 'Start Date',
    minWidth: '180px',
    type: 'date',
    error: getMemberStartError
  },
  {
    key: 'end_date',
    label: 'End Date',
    minWidth: '180px',
    type: 'date',
    error: getMemberEndError
  }
]);

const formTabs = computed<TabItem<FormTabId>[]>(() => [
  { id: 'details', label: 'Details', icon: Building2 },
  { id: 'members', label: 'Members', icon: Users, count: filledMembers.value.length }
]);

function clearForm() {
  form.name = '';
  form.entity_id = '';
  form.organization_unit_id = '';
  form.team_type = '';
  form.start_date = '';
  form.end_date = '';
  memberRows.value = [createDefaultMemberRow()];
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  activeTab.value = 'details';
  isSaved.value = false;
}

function validate(): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);

  if (!form.name.trim()) fieldErrors.name = 'Name is required.';
  if (!form.entity_id) fieldErrors.entity_id = 'Entity is required.';
  if (!form.organization_unit_id) fieldErrors.organization_unit_id = 'Unit is required.';
  if (!form.team_type) fieldErrors.team_type = 'Type is required.';
  if (!form.start_date) fieldErrors.start_date = 'Start date is required.';
  if (form.end_date && form.start_date && form.end_date < form.start_date) {
    fieldErrors.end_date = 'End date must not precede start date.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    activeTab.value = 'details';
    toast.error('Please fix the required fields in Details.');
    return false;
  }

  for (const row of filledMembers.value) {
    if (getMemberConflictError(row) || getMemberStartError(row) || getMemberEndError(row)) {
      activeTab.value = 'members';
      toast.error('Please resolve member assignment errors before saving.');
      return false;
    }
  }

  return true;
}

function handleSave() {
  if (!validate()) return;

  const entityId = Number(form.entity_id);
  const unitId = Number(form.organization_unit_id);
  const teamType = form.team_type as PerformanceTeamType;
  const stamp = todayIso();
  const leaderRow = filledMembers.value.find((r) => r.role === 'leader' && !r.end_date);
  const actorName = leaderRow
    ? getEmployeeRefById(Number(leaderRow.employee_id))?.name ?? 'HR Coordinator'
    : 'HR Coordinator';

  let savedTeamId: number;

  if (isEditMode.value && existingTeam.value) {
    existingTeam.value.name = form.name.trim();
    existingTeam.value.entity_id = entityId;
    existingTeam.value.organization_unit_id = unitId;
    existingTeam.value.team_type = teamType;
    existingTeam.value.start_date = form.start_date;
    existingTeam.value.end_date = form.end_date || null;
    existingTeam.value.logs.unshift({
      id: Date.now(),
      category: 'roster',
      actor: actorName,
      action: `updated details and roster for ${existingTeam.value.name}.`,
      changed_at: stamp
    });
    savedTeamId = existingTeam.value.id;
  } else {
    savedTeamId = nextPerformanceTeamId();
    const code = generatePerformanceTeamCode(entityId, unitId, teamType);
    performanceTeamsStore.value.unshift({
      id: savedTeamId,
      code,
      name: form.name.trim(),
      entity_id: entityId,
      organization_unit_id: unitId,
      team_type: teamType,
      start_date: form.start_date,
      end_date: form.end_date || null,
      state: 'active',
      logs: [
        {
          id: Date.now(),
          category: 'lifecycle',
          actor: actorName,
          action: `created ${form.name.trim()} (${code}).`,
          changed_at: stamp
        }
      ]
    });
  }

  // Replace PerformanceTeamMember rows
  performanceTeamMembersStore.value = performanceTeamMembersStore.value.filter(
    (m) => m.performance_team_id !== savedTeamId
  );
  let nextMemId = nextPerformanceTeamMemberId();
  for (const row of filledMembers.value) {
    performanceTeamMembersStore.value.push({
      id: nextMemId,
      entity_id: entityId,
      performance_team_id: savedTeamId,
      employee_id: Number(row.employee_id),
      role: (row.role || 'member') as PerformanceTeamRole,
      start_date: row.start_date,
      end_date: row.end_date || null,
      state: row.end_date ? 'inactive' : 'active'
    });
    nextMemId += 1;
  }

  syncPmsTeamsCatalog();
  isSaved.value = true;
  toast.success(isEditMode.value ? 'Performance team updated.' : 'Performance team created.');
  router.push('/pms/teams');
}
</script>

<template>
  <div class="create-page">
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
        <AppButton variant="primary" size="md" @click="handleSave">
          Save
        </AppButton>
      </div>
    </div>

    <BaseTabs v-model="activeTab" :tabs="formTabs" type="rounded" />

    <section v-if="activeTab === 'details'" class="form-card">
      <div class="form-grid-3">
        <FormEntitySelect
          v-model="form.entity_id"
          label="Entity"
          placeholder="Select Entity"
          :options="entityOptions"
          required
          :error="fieldErrors.entity_id"
          :teleport="true"
          @update:model-value="onEntityChanged"
        />

        <FormInput
          v-model="form.name"
          label="Name"
          placeholder=""
          required
          :error="fieldErrors.name"
          @update:model-value="clearFieldError('name')"
        />

        <FormSelect
          v-model="form.organization_unit_id"
          label="Unit"
          placeholder="Select Unit"
          :options="unitOptions"
          required
          :error="fieldErrors.organization_unit_id"
          :teleport="true"
          @update:model-value="clearFieldError('organization_unit_id')"
        />

        <FormSelect
          v-model="form.team_type"
          label="Type"
          placeholder="Select Type"
          :options="performanceTeamTypeOptions"
          required
          :error="fieldErrors.team_type"
          :teleport="true"
          @update:model-value="clearFieldError('team_type')"
        />

        <FormInput
          v-model="form.start_date"
          type="date"
          label="Start Date"
          required
          :error="fieldErrors.start_date"
          @update:model-value="clearFieldError('start_date')"
        />

        <FormInput
          v-model="form.end_date"
          type="date"
          label="End Date"
          :error="fieldErrors.end_date"
          @update:model-value="clearFieldError('end_date')"
        />
      </div>
    </section>

    <section v-else class="subtable-card">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Team Members</h3>
          <p class="subtable-subtitle">
            Assign peer team members, leader role, and effective membership dates.
          </p>
        </div>
        <div class="subtable-stat-box">
          <span class="subtable-stat-label">Active</span>
          <span class="subtable-stat-value tabular-nums">{{ activeDraftMembers.length }}</span>
        </div>
      </div>

      <BaseAlert
        v-if="compositionWarning"
        type="subtle"
        status="warning"
        title="Roster Advisory"
        :description="compositionWarning"
      />

      <DynamicSubTable
        v-model="memberRows"
        :columns="memberColumns"
        entityName="Member"
        entityNamePlural="Members"
        :defaultInitialRow="true"
        :newRowFactory="createDefaultMemberRow"
      >
        <template #expand-modal="{ row, getRowOptions }">
          <div class="modal-form-stack">
            <div class="modal-grid-2">
              <FormSelect
                v-model="row.employee_id"
                label="Employee"
                placeholder="Select Employee"
                :options="getRowOptions('employee_id')"
                :error="getMemberConflictError(row)"
                :teleport="true"
              />
              <FormSelect
                v-model="row.role"
                label="Role"
                placeholder="Select Role"
                :options="performanceTeamRoleOptions"
                :teleport="true"
              />
              <FormInput
                v-model="row.start_date"
                type="date"
                label="Start Date"
                required
                :error="getMemberStartError(row)"
              />
              <FormInput
                v-model="row.end_date"
                type="date"
                label="End Date"
                :error="getMemberEndError(row)"
              />
            </div>
          </div>
        </template>
      </DynamicSubTable>
    </section>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.create-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.form-card,
.subtable-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 960px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}

.subtable-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.subtable-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.subtable-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
  letter-spacing: 0;
}

.subtable-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-box {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 6px 12px;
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
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 640px) {
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
