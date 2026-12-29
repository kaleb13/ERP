<!-- Reports one target of an activity, or corrects a locked one. Call `open(activity, target)`. -->
<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import { performancePeriodsStore } from './performancePeriodData';
import { SIGNED_IN_EMPLOYEE_ID, employeeOption, getEmployeeRefById, pmsEmployeesCatalog, scorecardsStore } from './scorecardData';
import {
  activityAchievement,
  getBucketLabel,
  isAddedUp,
  resolveActivityOwnerLabel,
  rollUpActuals,
  todayIso,
  type ScorecardActivityRecord,
  type ScorecardActivityTargetRecord
} from './actionPlanData';

const { toast } = useToast();

const activity = ref<ScorecardActivityRecord | null>(null);
const scorecard = computed(() => scorecardsStore.value.find((s) => s.id === activity.value?.scorecard_id) ?? null);

const form = reactive<{
  open: boolean;
  isLockedCorrection: boolean;
  targetRow: ScorecardActivityTargetRecord | null;
  actual_value: string;
  problems: string;
  solutions: string;
  correction_reason: string;
  approved_by: string;
  errors: Record<string, string>;
}>({
  open: false,
  isLockedCorrection: false,
  targetRow: null,
  actual_value: '',
  problems: '',
  solutions: '',
  correction_reason: '',
  approved_by: '',
  errors: {}
});

const reporterId = computed(() => SIGNED_IN_EMPLOYEE_ID);

/** After the period or scorecard is closed, somebody else must authorise a correction. */
const isAfterClose = computed(() => {
  const period = performancePeriodsStore.value.find((p) => p.id === scorecard.value?.performance_period_id);
  return period?.period_state === 'closed' || scorecard.value?.scorecard_state === 'closed';
});
const approverOptions = computed(() =>
  pmsEmployeesCatalog
    .filter((e) => e.entity_id === activity.value?.entity_id && e.id !== reporterId.value)
    .map(employeeOption)
);

/** Set when the activity is being marked Done: runs after Save or Skip. */
const finish = ref<(() => void) | null>(null);
function complete() {
  form.open = false;
  finish.value?.();
  finish.value = null;
}

function open(of: ScorecardActivityRecord, row: ScorecardActivityTargetRecord, then?: () => void) {
  if (isAddedUp(row)) {
    toast.info('This result adds up from the activities passed down. Report it there.');
    return;
  }
  activity.value = of;
  finish.value = then ?? null;
  form.targetRow = row;
  form.isLockedCorrection = Boolean(row.locked_at);
  form.actual_value = row.actual_value !== null ? String(row.actual_value) : '';
  form.problems = row.problems || '';
  form.solutions = row.solutions || '';
  form.correction_reason = '';
  form.approved_by = '';
  form.errors = {};
  form.open = true;
}

function save() {
  if (!activity.value || !form.targetRow) return;
  form.errors = {};

  if (form.actual_value === '' || Number.isNaN(Number(form.actual_value))) {
    form.errors.actual_value = 'Enter the result as a number.';
    return;
  }
  if (form.isLockedCorrection && !form.correction_reason.trim()) {
    form.errors.correction_reason =
      'Say why this locked result is changed.';
    return;
  }

  if (form.isLockedCorrection && isAfterClose.value && !form.approved_by) {
    form.errors.approved_by = 'Select who approved this correction.';
    return;
  }

  const row = form.targetRow;
  const newActual = Number(form.actual_value);
  const previousActual = row.actual_value;
  const stamp = todayIso();
  const actorId = reporterId.value;
  const actorName = getEmployeeRefById(actorId)?.name || resolveActivityOwnerLabel(activity.value);

  row.actual_value = newActual;
  row.achievement_percent = activityAchievement(newActual, row.target_value, activity.value.polarity);
  row.problems = form.problems.trim() || null;
  row.solutions = form.solutions.trim() || null;

  if (form.isLockedCorrection) {
    row.correction_reason = form.correction_reason.trim();
    row.corrected_by_employee_id = actorId;
    row.correction_approved_by_employee_id = Number(form.approved_by) || null;
    row.corrected_at = stamp;

    activity.value.logs.unshift({
      id: Date.now(),
      category: 'correction',
      actor: actorName,
      action: `corrected the locked ${getBucketLabel(row.bucket)} target (${formatDisplayDate(
        row.bucket_start
      )}) from ${previousActual ?? '—'} to ${newActual} (${row.correction_reason}).`,
      changed_at: stamp
    });
    toast.success('Correction saved.');
  } else {
    row.reported_at = stamp;
    row.reported_by_employee_id = actorId;
    if (activity.value.activity_state === 'planned') {
      activity.value.activity_state = 'in_progress';
    }

    activity.value.logs.unshift({
      id: Date.now(),
      category: 'bucket',
      actor: actorName,
      action: `reported the ${getBucketLabel(row.bucket)} result (${newActual}${
        row.target_value !== null ? ` / ${row.target_value}` : ''
      }).`,
      changed_at: stamp
    });
    if (!finish.value) toast.success('Progress saved.');
  }
  rollUpActuals(activity.value.id);
  complete();
}

defineExpose({ open });
</script>

<template>
  <QuickCreateModal
    v-if="form.targetRow"
    v-model:show="form.open"
    :title="form.isLockedCorrection ? 'Correct Result' : 'Report Result'"
    save-label="Save"
    :show-expand-button="false"
    width="md"
    @save="save"
    @cancel="form.open = false"
  >
    <template v-if="finish" #footer-left>
      <AppButton variant="secondary-gray" size="md" @click="complete">Skip</AppButton>
    </template>
    <div class="modal-form-stack">
      <BaseAlert
        v-if="form.isLockedCorrection"
        type="subtle"
        status="warning"
        title="Locked Result"
        :description="`Locked on ${formatDisplayDate(
          form.targetRow.locked_at || ''
        )}. To change it, give a reason. The change is kept in the activity log.`"
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">Audit Tracked</BaseBadge>
        </template>
      </BaseAlert>

      <FormInput :model-value="activity?.name ?? ''" label="Activity" disabled />
      <div class="modal-grid-2">
        <FormInput
          :model-value="`${getBucketLabel(form.targetRow.bucket)} (${formatDisplayDateRange(
            form.targetRow.bucket_start,
            form.targetRow.bucket_end
          )})`"
          label="Interval"
          disabled
        />
        <FormInput
          :model-value="
            form.targetRow.target_value !== null
              ? String(form.targetRow.target_value)
              : '—'
          "
          label="Target"
          disabled
        />
      </div>

      <FormInput
        v-model="form.actual_value"
        type="number"
        label="Result"
        :hint="finish ? 'The activity is marked Done after you save or skip.' : ''"
        :error="form.errors.actual_value"
        required
      />

      <FormTextarea
        v-model="form.problems"
        label="Problems"
        :rows="2"
      />

      <FormTextarea
        v-model="form.solutions"
        label="Solutions"
        :rows="2"
      />

      <FormTextarea
        v-if="form.isLockedCorrection"
        v-model="form.correction_reason"
        label="Reason"
        :rows="2"
        :error="form.errors.correction_reason"
        required
      />

      <FormSelect
        v-if="form.isLockedCorrection"
        v-model="form.approved_by"
        label="Approved By"
        placeholder="Select Employee"
        :options="approverOptions"
        :error="form.errors.approved_by"
        :hint="isAfterClose ? 'The period is closed, so someone must approve this change.' : ''"
        :required="isAfterClose"
        :clearable="true"
        :teleport="true"
      />
    </div>
  </QuickCreateModal>
</template>

<style scoped>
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

@media (max-width: 960px) {
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
