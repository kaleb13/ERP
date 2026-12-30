<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Globe, Users } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import { surveyResponsesStore } from './performanceSurveyData';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { todayIso } from '../../utils/dateFormat';
import {
  stakeholderGroupsStore,
  stakeholderGroupMembersStore,
  pmsEntitiesCatalog,
  stakeholderPartiesCatalog,
  stakeholderGroupTypeOptions,
  stakeholderMemberRoleOptions,
  getGroupMembers,
  isCurrent,
  logGroup,
  segmentsForEntity,
  generateStakeholderGroupCode,
  nextStakeholderGroupId,
  nextStakeholderGroupMemberId,
  syncStakeholderReviewCatalogs,
  type StakeholderGroupType,
  type StakeholderMemberRole
} from './stakeholderGroupData';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null && Number.isFinite(editId.value));
const existingGroup = computed(() =>
  isEditMode.value
    ? stakeholderGroupsStore.value.find((g) => g.id === editId.value) ?? null
    : null
);

const isSaved = ref(false);
const isHydrating = ref(false);

type FormTabId = 'details' | 'members';
const activeTab = ref<FormTabId>('details');

const form = reactive({
  name: '',
  entity_id: '',
  group_type: '' as StakeholderGroupType | '',
  stakeholder_segment_id: '',
  start_date: '',
  end_date: '',
  description: ''
});

const fieldErrors = reactive<Record<string, string>>({});

function clearFieldError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

interface MemberDraftRow {
  id: number;
  party_id: string;
  represents: string;
  role: StakeholderMemberRole | '';
  start_date: string;
  end_date: string;
}

function createDefaultMemberRow(): MemberDraftRow {
  return {
    id: Date.now() + Math.random(),
    party_id: '',
    represents: '',
    role: '',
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

function stripRichHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function hydrateForEdit() {
  if (!isEditMode.value || !existingGroup.value) {
    isSaved.value = false;
    return;
  }
  isHydrating.value = true;
  const group = existingGroup.value;
  form.name = group.name;
  form.entity_id = String(group.entity_id);
  form.group_type = group.group_type;
  form.stakeholder_segment_id = group.stakeholder_segment_id
    ? String(group.stakeholder_segment_id)
    : '';
  form.start_date = group.start_date;
  form.end_date = group.end_date ?? '';
  form.description = group.description ?? '';

  const members = getGroupMembers(group.id);
  memberRows.value =
    members.length > 0
      ? members.map((m) => ({
          id: m.id,
          party_id: String(m.party_id),
          represents: m.represents ?? '',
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

watch(existingGroup, hydrateForEdit, { immediate: true });

watch(
  [form, memberRows],
  () => {
    if (isHydrating.value) return;
    isSaved.value = false;
  },
  { deep: true }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Stakeholder Groups', to: '/pms/stakeholder-groups' },
  { label: isEditMode.value ? `Edit ${existingGroup.value?.code ?? 'Group'}` : 'Create Group' }
]);

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

const segmentOptions = computed(() =>
  segmentsForEntity(Number(form.entity_id)).map((s) => ({ value: String(s.id), label: s.name }))
);
/** Why Segment cannot be changed, shown on hover. */
const segmentLocked = computed(() => {
  if (!form.entity_id) return 'Select the entity first.';
  return segmentOptions.value.length ? '' : "This entity's strategic plans have no segments yet.";
});

const partyOptions = computed(() =>
  stakeholderPartiesCatalog.map((p) => ({
    value: String(p.id),
    label: `${p.name} (${p.party_kind})`
  }))
);

function onEntityChanged() {
  clearFieldError('entity_id');
  const segValid = segmentOptions.value.some((s) => s.value === form.stakeholder_segment_id);
  if (!segValid) form.stakeholder_segment_id = '';
}

const filledMembers = computed(() => memberRows.value.filter((r) => Boolean(r.party_id)));

const activeDraftMembers = computed(() =>
  filledMembers.value.filter((r) => !r.end_date || r.end_date > todayIso())
);

const activeChairsCount = computed(
  () => activeDraftMembers.value.filter((r) => r.role === 'chair').length
);

const rosterAdvisory = computed(() => {
  if (filledMembers.value.length === 0) return '';
  if (activeDraftMembers.value.length > 0 && activeChairsCount.value === 0) {
    return 'No current member is the chair.';
  }
  if (activeChairsCount.value > 1) {
    return 'More than one current member is the chair.';
  }
  return '';
});

function getMemberStartError(row: Record<string, any>): string | undefined {
  if (row.start_date && form.start_date && row.start_date < form.start_date) return 'Starts before the group';
  return undefined;
}

function getMemberEndError(row: Record<string, any>): string | undefined {
  if (!row.end_date) return undefined;
  if (row.start_date && row.end_date < row.start_date) return 'End date precedes start';
  if (form.end_date && row.end_date > form.end_date) return 'Ends after the group';
  return undefined;
}

const memberColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'party_id',
    label: 'Party',
    minWidth: '220px',
    type: 'select',
    options: partyOptions.value,
    unique: true,
    searchable: true,
    placeholder: 'Select Party'
  },
  {
    key: 'represents',
    label: 'Represents',
    minWidth: '210px',
    type: 'text',
    placeholder: ''
  },
  {
    key: 'role',
    label: 'Role',
    minWidth: '150px',
    type: 'select',
    options: stakeholderMemberRoleOptions,
    placeholder: 'Select Role'
  },
  {
    key: 'start_date',
    label: 'Start Date',
    minWidth: '165px',
    type: 'date',
    error: getMemberStartError
  },
  {
    key: 'end_date',
    label: 'End Date',
    minWidth: '165px',
    type: 'date',
    error: getMemberEndError
  }
]);

const formTabs = computed<TabItem<FormTabId>[]>(() => [
  { id: 'details', label: 'Details', icon: Globe },
  { id: 'members', label: 'Members', icon: Users, count: filledMembers.value.length }
]);

function clearForm() {
  clearProblems();
  form.name = '';
  form.entity_id = '';
  form.group_type = '';
  form.stakeholder_segment_id = '';
  form.start_date = '';
  form.end_date = '';
  form.description = '';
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
  if (!form.group_type) errors.group_type = 'Type is required.';
  if (!form.start_date) errors.start_date = 'Start date is required.';
  if (form.end_date && form.start_date && form.end_date < form.start_date) {
    errors.end_date = 'End date must not precede start date.';
  }

  return errors;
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
    problems.push(
      ...rowProblem(
        'members',
        r.id,
        idx,
        [
          [!r.party_id, 'party_id', 'Party'],
          [!r.role, 'role', 'Role'],
          [!r.start_date, 'start_date', 'Start Date']
        ],
        [
          ['start_date', getMemberStartError(r) && 'starts before the group'],
          ['end_date', getMemberEndError(r) && (form.end_date && r.end_date > form.end_date ? 'ends after the group' : 'end date is before the start date')]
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

/** Active until the end date arrives. */
const stateFor = (endDate: string): 'active' | 'inactive' => (!endDate || endDate > todayIso() ? 'active' : 'inactive');

function handleSave() {
  if (!validate()) return;

  const entityId = Number(form.entity_id);
  const groupType = form.group_type as StakeholderGroupType;
  const stamp = todayIso();
  const descriptionValue = stripRichHtml(form.description) ? form.description : null;

  let savedGroupId: number;

  if (isEditMode.value && existingGroup.value) {
    existingGroup.value.name = form.name.trim();
    existingGroup.value.entity_id = entityId;
    existingGroup.value.group_type = groupType;
    existingGroup.value.stakeholder_segment_id = form.stakeholder_segment_id
      ? Number(form.stakeholder_segment_id)
      : null;
    existingGroup.value.start_date = form.start_date;
    existingGroup.value.end_date = form.end_date || null;
    existingGroup.value.description = descriptionValue;
    existingGroup.value.state = stateFor(form.end_date);
    logGroup(existingGroup.value, 'roster', `updated ${existingGroup.value.name}.`);
    savedGroupId = existingGroup.value.id;
  } else {
    savedGroupId = nextStakeholderGroupId();
    const code = generateStakeholderGroupCode(entityId, groupType);
    stakeholderGroupsStore.value.unshift({
      id: savedGroupId,
      code,
      name: form.name.trim(),
      description: descriptionValue,
      entity_id: entityId,
      group_type: groupType,
      stakeholder_segment_id: form.stakeholder_segment_id
        ? Number(form.stakeholder_segment_id)
        : null,
      start_date: form.start_date,
      end_date: form.end_date || null,
      state: stateFor(form.end_date),
      logs: []
    });
    logGroup(stakeholderGroupsStore.value[0], 'lifecycle', `created ${form.name.trim()} (${code}).`);
  }

  // Surveys point at a member, so rows keep their id and someone who answered is ended, not removed
  const before = getGroupMembers(savedGroupId);
  const kept = new Set(memberRows.value.map((r) => r.id));
  const answered = before.filter(
    (m) => !kept.has(m.id) && surveyResponsesStore.value.some((r) => r.stakeholder_group_member_id === m.id)
  );
  stakeholderGroupMembersStore.value = stakeholderGroupMembersStore.value.filter(
    (m) => m.stakeholder_group_id !== savedGroupId
  );
  let nextMemId = Math.max(nextStakeholderGroupMemberId(), ...before.map((m) => m.id + 1));
  answered.forEach((m) => {
    if (isCurrent(m)) Object.assign(m, { end_date: stamp, state: 'inactive' });
    stakeholderGroupMembersStore.value.push(m);
  });
  for (const row of filledMembers.value) {
    stakeholderGroupMembersStore.value.push({
      id: before.some((m) => m.id === row.id) ? row.id : nextMemId++,
      entity_id: entityId,
      stakeholder_group_id: savedGroupId,
      party_id: Number(row.party_id),
      represents: row.represents.trim() || null,
      role: row.role as StakeholderMemberRole,
      start_date: row.start_date,
      end_date: row.end_date || null,
      state: stateFor(row.end_date)
    });
  }

  syncStakeholderReviewCatalogs();
  isSaved.value = true;
  toast.success(isEditMode.value ? 'Stakeholder group updated.' : 'Stakeholder group created.');
  if (answered.length > 0) toast.info('Members who answered a survey were ended, not removed.');
  router.push('/pms/stakeholder-groups');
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

    <div v-if="activeTab === 'details'" class="tab-stack">
      <section class="form-card">
        <div class="form-grid-3">
          <FormEntitySelect
            v-model="form.entity_id"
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
            v-model="form.group_type"
            label="Type"
            placeholder="Select Type"
            :options="stakeholderGroupTypeOptions"
            required
            :error="fieldErrors.group_type"
            data-problem="group_type"
            :teleport="true"
            @update:model-value="clearFieldError('group_type')"
          />

          <BaseTooltip block :text="segmentLocked" :disabled="!segmentLocked">
            <FormSelect
              v-model="form.stakeholder_segment_id"
              label="Segment"
              placeholder="Select Segment"
              :options="segmentOptions"
              :disabled="Boolean(segmentLocked)"
              :clearable="true"
              :teleport="true"
            />
          </BaseTooltip>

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

      <BaseCollapsible title="Mandate" :default-open="false" radius="lg">
        <FormRichText
          v-model="form.description"
          placeholder=""
          :max-length="5000"
        />
      </BaseCollapsible>
    </div>

    <section v-else class="subtable-card" data-problem="members">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Members</h3>
          <p class="subtable-subtitle">
            The outside people and organisations in this group, and who each one speaks for.
          </p>
        </div>
        <div class="subtable-stat-box">
          <span class="subtable-stat-label">Active</span>
          <span class="subtable-stat-value tabular-nums">{{ activeDraftMembers.length }}</span>
        </div>
      </div>

      <BaseAlert
        v-if="rosterAdvisory"
        type="subtle"
        status="warning"
        title="Check the Chair"
        :description="rosterAdvisory"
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
                v-model="row.party_id"
                label="Party"
                required
                placeholder="Select Party"
                :options="getRowOptions('party_id')"
                :teleport="true"
              />
              <FormSelect
                v-model="row.role"
                label="Role"
                required
                placeholder="Select Role"
                :options="stakeholderMemberRoleOptions"
                :teleport="true"
              />
              <FormInput
                v-model="row.represents"
                label="Represents"
                placeholder=""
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

.tab-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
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
