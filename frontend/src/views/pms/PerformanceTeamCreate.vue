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
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useToast } from '../../composables/useToast';
import { todayIso, formatDisplayDate } from '../../utils/dateFormat';
import {
  performanceTeamsStore,
  performanceTeamMembersStore,
  pmsEntitiesCatalog,
  pmsOrgUnitsCatalog,
  pmsEmployeesCatalog,
  performanceTeamTypeOptions,
  performanceTeamRoleOptions,
  getTeamMembers,
  findMembershipsToMove,
  endMembershipForMove,
  generatePerformanceTeamCode,
  nextPerformanceTeamId,
  nextPerformanceTeamMemberId,
  syncPmsTeamsCatalog,
  getEmployeeRefById,
  isCurrentTenure,
  describeTeamSizeIssue,
  type PerformanceTeamMemberRecord,
  type PerformanceTeamType,
  type PerformanceTeamRole
} from './performanceTeamData';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmAction } = useConfirmDelete();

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

const memberRows = ref<MemberDraftRow[]>([]);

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
      : [];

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
  filledMembers.value.filter((r) => isCurrentTenure(r.end_date))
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
  return describeTeamSizeIssue(
    Number(form.entity_id),
    form.team_type,
    activeDraftMembers.value.length
  );
});

function getMemberConflictError(row: Record<string, any>): string | undefined {
  if (!row.employee_id) return undefined;
  // Rejoining is allowed, so the same person may appear again once the earlier membership ended.
  const sameEmployee = memberRows.value.filter((r) => r !== row && r.employee_id === row.employee_id);
  if (isCurrentTenure(row.end_date) && sameEmployee.some((r) => isCurrentTenure(r.end_date))) {
    return 'Already a current member';
  }
  if (row.start_date && sameEmployee.some((r) => r.start_date === row.start_date)) {
    return 'Already listed from this start date';
  }
  return undefined;
}

function getRowMoves(row: Record<string, any>) {
  if (!row.employee_id || !isCurrentTenure(row.end_date)) return [];
  return findMembershipsToMove(Number(row.employee_id), form.team_type, editId.value ?? undefined);
}

function getMemberMoveWarning(row: Record<string, any>): string | undefined {
  const [move] = getRowMoves(row);
  return move ? `Will move from ${move.team.name}` : undefined;
}

function getMemberStartError(row: Record<string, any>): string | undefined {
  if (!row.employee_id) return undefined;
  if (!row.start_date) return 'Start date is required';
  if (form.start_date && row.start_date < form.start_date) return 'Before the team started';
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
    searchable: true,
    placeholder: 'Select Employee',
    error: getMemberConflictError,
    warning: getMemberMoveWarning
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
  clearProblems();
  form.name = '';
  form.entity_id = '';
  form.organization_unit_id = '';
  form.team_type = '';
  form.start_date = '';
  form.end_date = '';
  memberRows.value = [];
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  activeTab.value = 'details';
  isSaved.value = false;
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.name.trim()) errors.name = 'Name is required.';
  if (!form.entity_id) errors.entity_id = 'Entity is required.';
  if (!form.organization_unit_id) errors.organization_unit_id = 'Unit is required.';
  if (!form.team_type) errors.team_type = 'Type is required.';
  if (!form.start_date) errors.start_date = 'Start date is required.';
  if (form.end_date && form.start_date && form.end_date < form.start_date) {
    errors.end_date = 'End date must not precede start date.';
  }

  return errors;
}

/** A move ends the old membership on this row's start date, so it cannot start before that one did. */
function getMemberMoveError(row: MemberDraftRow): string | undefined {
  const early = getRowMoves(row).find((move) => row.start_date < move.member.start_date);
  return early
    ? `start date is before the current membership in ${early.team.name} began`
    : undefined;
}

/** One problem per bad row: names every empty field, else the first rule the row breaks. */
function rowProblem(
  section: 'members',
  id: number | string,
  index: number,
  missing: Array<[isMissing: boolean, key: string, label: string]>,
  broken: Array<[key: string, text: string | undefined]> = []
): ChecklistProblem[] {
  const empty = missing.filter(([isMissing]) => isMissing);
  const rule = broken.find(([, text]) => Boolean(text));
  if (empty.length === 0 && !rule) return [];
  const labels = empty.map(([, , label]) => label).join(', ').replace(/, ([^,]+)$/, ' and $1');
  const key = empty.length > 0 ? empty[0][1] : rule![0];
  const text = empty.length > 0 ? `fill in ${labels}` : rule![1]!.replace(/\.$/, '');
  return [
    {
      id: `${section}-${id}`,
      text: `Line ${index + 1}: ${text}.`,
      go: () => {
        activeTab.value = section;
        focusProblemTarget(...rowTargets(section, index, key));
      }
    }
  ];
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectProblems(): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(), () => {
    activeTab.value = 'details';
  });
  memberRows.value.forEach((r, idx) => {
    if (!r.employee_id) return;
    problems.push(
      ...rowProblem(
        'members',
        r.id,
        idx,
        [[!r.start_date, 'start_date', 'Start Date']],
        [
          ['employee_id', getMemberConflictError(r)?.replace(/^A/, 'a')],
          ['start_date', getMemberStartError(r) ? 'start date is before the team started' : undefined],
          ['end_date', getMemberEndError(r) ? 'end date is before the start date' : undefined],
          ['start_date', getMemberMoveError(r)]
        ]
      )
    );
  });
  return problems;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => collectProblems());

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  form,
  () => {
    const left: Record<string, string> = collectErrors();
    Object.keys(fieldErrors).forEach((key) => {
      if (!left[key]) delete fieldErrors[key];
    });
  },
  { deep: true }
);

function validate(): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors());
  if (checkProblems()) return true;
  activeTab.value = Object.keys(fieldErrors).length > 0 ? 'details' : 'members';
  return false;
}

/** Saved memberships that are no longer in the table (row removed or given to someone else). */
function findRemovedMemberships(): PerformanceTeamMemberRecord[] {
  if (!isEditMode.value || !existingTeam.value) return [];
  return getTeamMembers(existingTeam.value.id).filter(
    (m) => !filledMembers.value.some((r) => r.id === m.id && Number(r.employee_id) === m.employee_id)
  );
}

async function handleSave() {
  if (!validate()) return;

  // Membership is history: someone who has served is ended, not erased.
  const removed = findRemovedMemberships();
  const toEnd = removed.filter((m) => m.start_date < todayIso() && isCurrentTenure(m.end_date));
  if (toEnd.length > 0) {
    const names = toEnd
      .map((m) => getEmployeeRefById(m.employee_id)?.name ?? `Employee #${m.employee_id}`)
      .join(', ');
    const ok = await confirmAction({
      tone: 'warning',
      title: toEnd.length === 1 ? 'End this membership?' : 'End these memberships?',
      entityType: 'Team Members',
      entityName: names,
      message: `Membership will end on ${formatDisplayDate(todayIso())} and stay in the team history.`,
      confirmLabel: 'Save'
    });
    if (!ok) return;
  }

  const moves = filledMembers.value.flatMap((row) =>
    getRowMoves(row).map((move) => ({ ...move, date: row.start_date }))
  );
  if (moves.length > 0) {
    const ok = await confirmAction({
      tone: 'warning',
      title: moves.length === 1 ? 'Move this member?' : 'Move these members?',
      entityType: 'Team Members',
      entityName: moves
        .map((m) => `${getEmployeeRefById(m.member.employee_id)?.name ?? 'Employee'} from ${m.team.name}`)
        .join(', '),
      message: 'Their current membership ends on the start date in this team and stays in its history.',
      confirmLabel: 'Save'
    });
    if (!ok) return;
    for (const m of moves) endMembershipForMove(m.team, m.member, m.date, form.name.trim());
  }

  const entityId = Number(form.entity_id);
  const unitId = Number(form.organization_unit_id);
  const teamType = form.team_type as PerformanceTeamType;
  const stamp = todayIso();
  const leaderRow = filledMembers.value.find((r) => r.role === 'leader' && !r.end_date);
  const actorName = leaderRow
    ? getEmployeeRefById(Number(leaderRow.employee_id))?.name ?? 'HR Coordinator'
    : 'HR Coordinator';

  let savedTeamId: number;

  const teamIsClosed = Boolean(form.end_date) && !isCurrentTenure(form.end_date);

  if (isEditMode.value && existingTeam.value) {
    const wasClosed = !isCurrentTenure(existingTeam.value.end_date);
    if (teamIsClosed) existingTeam.value.state = 'inactive';
    else if (wasClosed) existingTeam.value.state = 'active';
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
      state: teamIsClosed ? 'inactive' : 'active',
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

  // Save PerformanceTeamMember rows: keep ids, keep past memberships.
  const previous = performanceTeamMembersStore.value.filter((m) => m.performance_team_id === savedTeamId);
  const others = performanceTeamMembersStore.value.filter((m) => m.performance_team_id !== savedTeamId);
  let nextMemId = nextPerformanceTeamMemberId();
  const usedIds = new Set<number>();
  const saved: PerformanceTeamMemberRecord[] = filledMembers.value.map((row) => {
    const match = previous.find(
      (m) => m.id === row.id && m.employee_id === Number(row.employee_id) && !usedIds.has(m.id)
    );
    const id = match ? match.id : nextMemId++;
    usedIds.add(id);
    // Nobody stays in a team past its end date.
    const endDate =
      form.end_date && (!row.end_date || row.end_date > form.end_date) ? form.end_date : row.end_date || null;
    return {
      id,
      entity_id: entityId,
      performance_team_id: savedTeamId,
      employee_id: Number(row.employee_id),
      role: (row.role || 'member') as PerformanceTeamRole,
      start_date: row.start_date,
      end_date: endDate,
      state: isCurrentTenure(endDate) ? 'active' : 'inactive'
    };
  });
  // Removed rows: ended ones stay as they are, served ones end today, never-started ones go.
  const history: PerformanceTeamMemberRecord[] = removed
    .filter((m) => !usedIds.has(m.id) && m.start_date < todayIso())
    .map((m) =>
      isCurrentTenure(m.end_date) ? { ...m, end_date: todayIso(), state: 'inactive' as const } : m
    );
  performanceTeamMembersStore.value = [...others, ...saved, ...history];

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

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Save"
      @select="goToProblem"
      @action="handleSave"
      @close="clearProblems"
    />

    <BaseTabs v-model="activeTab" :tabs="formTabs" type="rounded" />

    <section v-if="activeTab === 'details'" class="form-card">
      <div class="form-grid-3">
        <FormEntitySelect
          v-model="form.entity_id"
          :disabled="isEditMode"
          :hint="isEditMode ? 'Fixed, because members and history belong to it.' : ''"
          label="Entity"
          placeholder="Select Entity"
          :options="entityOptions"
          required
          :error="fieldErrors.entity_id"
          data-problem="entity_id"
          :teleport="true"
          @update:model-value="onEntityChanged"
        />

        <FormInput
          v-model="form.name"
          label="Name"
          placeholder=""
          required
          :error="fieldErrors.name"
          data-problem="name"
          @update:model-value="clearFieldError('name')"
        />

        <FormSelect
          v-model="form.organization_unit_id"
          label="Unit"
          placeholder="Select Unit"
          :options="unitOptions"
          required
          :error="fieldErrors.organization_unit_id"
          data-problem="organization_unit_id"
          :teleport="true"
          @update:model-value="clearFieldError('organization_unit_id')"
        />

        <FormSelect
          v-model="form.team_type"
          :disabled="isEditMode"
          :hint="isEditMode ? 'Fixed once the team exists.' : ''"
          label="Type"
          placeholder="Select Type"
          :options="performanceTeamTypeOptions"
          required
          :error="fieldErrors.team_type"
          data-problem="team_type"
          :teleport="true"
          @update:model-value="clearFieldError('team_type')"
        />

        <FormInput
          v-model="form.start_date"
          type="date"
          label="Start Date"
          required
          :error="fieldErrors.start_date"
          data-problem="start_date"
          @update:model-value="clearFieldError('start_date')"
        />

        <FormInput
          v-model="form.end_date"
          type="date"
          label="End Date"
          :error="fieldErrors.end_date"
          data-problem="end_date"
          @update:model-value="clearFieldError('end_date')"
        />
      </div>
    </section>

    <section v-else class="subtable-card" data-problem="members">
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

      <BaseAlert
        v-if="isEditMode"
        type="subtle"
        status="info"
        title="Membership History"
        description="To record someone leaving, set an end date. Removing a row for someone who has already served ends their membership today and keeps the history."
      />

      <DynamicSubTable
        v-model="memberRows"
        :columns="memberColumns"
        entityName="Member"
        entityNamePlural="Members"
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
