<!--
  The short form for one activity: only what a person must decide. Everything else is filled in or left
  for the full form, which opens with what was typed here. Call `open(prefill)`.
-->
<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormCheckboxCard from '../../components/common/forms/FormCheckboxCard.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDateRange } from '../../utils/dateFormat';
import {
  employeeOption,
  getEmployeeRefById,
  pmsEmployeesCatalog,
  pmsInitiativesCatalog,
  scorecardObjectivesStore,
  scorecardsStore,
  SIGNED_IN_EMPLOYEE_ID
} from './scorecardData';
import {
  activityPeriod,
  addActivity,
  addTotalTarget,
  passDownToDoers,
  scorecardActivitiesStore,
  scorecardActivityAssignmentsStore,
  scorecardsOf,
  todayIso,
  type ActivityGroupType,
  type ActivityPrefill
} from './actionPlanData';

const { toast } = useToast();

const show = ref(false);
const prefill = ref<ActivityPrefill>({});
const form = reactive({
  scorecard_id: '',
  objective_id: '',
  initiative_id: '',
  name: '',
  is_continuous: false,
  start_date: '',
  due_date: '',
  target_value: '',
  owner_id: ''
});
const errors = reactive<Record<string, string>>({});

const group = computed<ActivityGroupType>(() => prefill.value.group ?? 'objective');
const cards = computed(() => {
  const mine = scorecardsOf(SIGNED_IN_EMPLOYEE_ID);
  const given = scorecardsStore.value.find((s) => s.id === prefill.value.scorecardId);
  return given && !mine.includes(given) ? [given, ...mine] : mine;
});
const card = computed(() => cards.value.find((s) => String(s.id) === form.scorecard_id));
const objectives = computed(() =>
  scorecardObjectivesStore.value
    .filter((o) => o.scorecard_id === card.value?.id)
    .map((o) => ({ value: String(o.id), label: o.name }))
);
const initiatives = computed(() =>
  pmsInitiativesCatalog
    .filter((i) => i.entity_id === card.value?.entity_id)
    .map((i) => ({ value: String(i.id), label: i.name }))
);
const employees = computed(() => pmsEmployeesCatalog.filter((e) => e.entity_id === card.value?.entity_id).map(employeeOption));
const parentName = computed(() => scorecardActivitiesStore.value.find((a) => a.id === prefill.value.parentId)?.name ?? '');
const period = computed(() => (card.value ? activityPeriod(card.value.id) : null));

/** Today, or the first day of a period that is not running today. */
function startFor(): string {
  const today = todayIso();
  const p = period.value;
  return p && (today < p.start || today > p.end) ? p.start : today;
}

let suggested = '';
function onScorecardChanged() {
  delete errors.scorecard_id;
  form.objective_id = objectives.value.length === 1 ? objectives.value[0].value : '';
  form.initiative_id = '';
  form.owner_id = '';
  if (form.start_date === suggested) form.start_date = suggested = startFor();
}

function open(values: ActivityPrefill = {}) {
  prefill.value = values;
  Object.keys(errors).forEach((k) => delete errors[k]);
  suggested = todayIso();
  Object.assign(form, { name: '', is_continuous: false, start_date: suggested, due_date: '', target_value: '' });
  form.scorecard_id = String(values.scorecardId ?? (cards.value.length === 1 ? cards.value[0].id : ''));
  onScorecardChanged();
  if (values.objectiveId) form.objective_id = String(values.objectiveId);
  if (values.initiativeId) form.initiative_id = String(values.initiativeId);
  show.value = true;
}

/** The full form continues with everything typed here. */
const fullForm = computed(() => ({
  path: '/pms/action-plans/create',
  query: Object.fromEntries(
    Object.entries({
      scorecardId: form.scorecard_id,
      group: group.value,
      objectiveId: form.objective_id,
      initiativeId: form.initiative_id,
      parentId: String(prefill.value.parentId ?? ''),
      name: form.name,
      continuous: form.is_continuous ? '1' : '',
      start: form.start_date,
      due: form.due_date,
      target: String(form.target_value ?? ''),
      ownerId: form.owner_id
    }).filter(([, value]) => value)
  )
}));

function save() {
  Object.keys(errors).forEach((k) => delete errors[k]);
  if (!form.scorecard_id) errors.scorecard_id = 'Select a scorecard.';
  if (group.value === 'objective' && !form.objective_id) errors.objective_id = 'Select an objective.';
  if (group.value === 'initiative' && !form.initiative_id) errors.initiative_id = 'Select an initiative.';
  if (!form.name.trim()) errors.name = 'Enter an activity name.';
  if (!form.is_continuous && form.start_date && form.due_date && form.due_date < form.start_date) errors.due_date = 'Due date must be on or after start date.';
  if (Number(form.target_value || 0) < 0) errors.target_value = 'Enter a target of 0 or more.';
  if (Object.keys(errors).length || !card.value) return;

  const ownerId = card.value.employee_id ?? (Number(form.owner_id) || null);
  const created = addActivity(
    {
      name: form.name.trim(),
      entity_id: card.value.entity_id,
      scorecard_id: card.value.id,
      activity_group: group.value,
      scorecard_objective_id: Number(form.objective_id) || null,
      strategic_initiative_id: Number(form.initiative_id) || null,
      parent_id: prefill.value.parentId ?? null,
      responsible_employee_id: ownerId,
      target_value: String(form.target_value ?? '') === '' ? null : Number(form.target_value),
      is_continuous: form.is_continuous,
      start_date: form.is_continuous ? null : form.start_date || null,
      due_date: form.is_continuous ? null : form.due_date || null
    },
    getEmployeeRefById(SIGNED_IN_EMPLOYEE_ID)?.name ?? ''
  );
  addTotalTarget(created);
  if (!card.value.employee_id && ownerId) {
    scorecardActivityAssignmentsStore.value.push({
      id: Date.now(),
      entity_id: created.entity_id,
      scorecard_activity_id: created.id,
      role: 'responsible',
      employee_id: ownerId,
      job_position_id: null,
      organization_unit_id: null,
      committee_id: null,
      note: null,
      order: 1,
      state: 'active'
    });
    passDownToDoers(created);
  }
  show.value = false;
  toast.success(`Activity created on ${card.value.name}.`);
}

defineExpose({ open, close: () => (show.value = false) });
</script>

<template>
  <QuickCreateModal v-model:show="show" title="Create Activity" save-label="Save" :expand-route="fullForm" @save="save">
    <div class="quick-activity">
      <FormSelect
        v-model="form.scorecard_id"
        label="Scorecard"
        placeholder="Select Scorecard"
        :options="cards.map((s) => ({ value: String(s.id), label: s.name }))"
        :error="errors.scorecard_id"
        required
        :teleport="true"
        @update:model-value="onScorecardChanged"
      />
      <BaseTooltip v-if="group === 'objective'" block text="Select a scorecard first." :disabled="Boolean(card)">
        <FormSelect
          v-model="form.objective_id"
          label="Objective"
          placeholder="Select Objective"
          :options="objectives"
          :disabled="!card"
          :error="errors.objective_id"
          required
          :teleport="true"
          @update:model-value="delete errors.objective_id"
        />
      </BaseTooltip>
      <BaseTooltip v-else-if="group === 'initiative'" block text="Select a scorecard first." :disabled="Boolean(card)">
        <FormSelect
          v-model="form.initiative_id"
          label="Initiative"
          placeholder="Select Initiative"
          :options="initiatives"
          :disabled="!card"
          :error="errors.initiative_id"
          required
          :teleport="true"
          @update:model-value="delete errors.initiative_id"
        />
      </BaseTooltip>
      <FormInput
        v-model="form.name"
        label="Name"
        :hint="parentName ? `A step of ${parentName}.` : ''"
        :error="errors.name"
        required
        @update:model-value="delete errors.name"
      />
      <div class="quick-pair">
        <FormInput v-model="form.target_value" type="number" label="Target" hint="Leave empty if the work is not counted." :min="0" :error="errors.target_value" />
        <!-- A personal scorecard already says who does the work -->
        <FormSelect
          v-if="card && !card.employee_id"
          v-model="form.owner_id"
          label="Owner"
          placeholder="Select Employee"
          :options="employees"
          :clearable="true"
          :teleport="true"
        />
      </div>
      <FormCheckboxCard
        v-model="form.is_continuous"
        label="Continuous"
        description="Runs for the whole scorecard period, so it needs no start or due date."
        :expand-when-checked="false"
      >
        <div class="quick-pair">
          <FormInput v-model="form.start_date" type="date" label="Start Date" />
          <FormInput
            v-model="form.due_date"
            type="date"
            label="Due Date"
            :hint="period ? `The scorecard runs ${formatDisplayDateRange(period.start, period.end)}.` : ''"
            :error="errors.due_date"
            @update:model-value="delete errors.due_date"
          />
        </div>
      </FormCheckboxCard>
    </div>
  </QuickCreateModal>
</template>

<style scoped>
.quick-activity {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.quick-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 16px;
}

/* An input alone in its row takes the whole width */
.quick-pair > :only-child {
  grid-column: 1 / -1;
}

@media (max-width: 480px) {
  .quick-pair {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
