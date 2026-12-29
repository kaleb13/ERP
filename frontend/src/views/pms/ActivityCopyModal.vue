<!-- Carries an activity over to a later scorecard, or passes it down to one below. Call `open(activity, kind)`. -->
<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Plus } from 'lucide-vue-next';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { getPeriodRefById, scorecardObjectivesStore, scorecardsStore } from './scorecardData';
import {
  carryOverActivity,
  computeActivityCumulativeActual,
  laterScorecards,
  linkedObjectiveId,
  passActivityDown,
  scorecardsBelow,
  type ScorecardActivityRecord
} from './actionPlanData';

const emit = defineEmits<{ (e: 'passed'): void }>();
const router = useRouter();
const { toast } = useToast();

const activity = ref<ScorecardActivityRecord | null>(null);
const cardCode = (id: number) => scorecardsStore.value.find((s) => s.id === id)?.code ?? '—';

/** Carry Over and Pass Down both copy the activity to another scorecard. */
const copyModal = reactive({
  open: false,
  kind: 'carry' as 'carry' | 'pass',
  scorecard_id: '',
  objective_id: '',
  target_value: '',
  reason: '',
  errors: {} as Record<string, string>
});

const copyCards = computed(() => {
  if (!activity.value) return [];
  return copyModal.kind === 'carry' ? laterScorecards(activity.value) : scorecardsBelow(activity.value);
});
const copyCardOptions = computed(() =>
  copyCards.value.map((s) => ({
    value: String(s.id),
    label: `${s.name} (${getPeriodRefById(s.performance_period_id)?.name ?? s.code})`
  }))
);
const copyObjectives = computed(() =>
  scorecardObjectivesStore.value.filter((o) => String(o.scorecard_id) === copyModal.scorecard_id)
);

function onCopyCardChanged() {
  delete copyModal.errors.scorecard_id;
  delete copyModal.errors.objective_id;
  if (!activity.value) return;
  const own = scorecardObjectivesStore.value.find((o) => o.id === activity.value?.scorecard_objective_id);
  const match =
    copyModal.kind === 'pass'
      ? linkedObjectiveId(activity.value, Number(copyModal.scorecard_id))
      : copyObjectives.value.find((o) => o.name === own?.name)?.id;
  copyModal.objective_id = String(match ?? '');
}

function open(act: ScorecardActivityRecord, kind: 'carry' | 'pass') {
  activity.value = act;
  const { target_value } = act;
  // Only what is left moves on; a lower-is-better target is a limit, so it stays whole
  const left =
    kind === 'carry' && target_value !== null && act.polarity === 'higher_is_better'
      ? Math.max(0, target_value - computeActivityCumulativeActual(act.id))
      : target_value;
  Object.assign(copyModal, {
    kind,
    scorecard_id: '',
    objective_id: '',
    target_value: left === null ? '' : String(left),
    reason: '',
    errors: {},
    open: true
  });
  if (copyCards.value.length === 1) {
    copyModal.scorecard_id = String(copyCards.value[0].id);
    onCopyCardChanged();
  }
}

const needsObjective = computed(() => activity.value?.activity_group === 'objective');

function saveCopy() {
  if (!activity.value) return;
  if (copyCards.value.length === 0) {
    toast.warning('Create the later scorecard first.');
    return;
  }
  const errors: Record<string, string> = {};
  if (!copyModal.scorecard_id) errors.scorecard_id = 'Select a scorecard.';
  if (copyModal.scorecard_id && needsObjective.value && !copyModal.objective_id) errors.objective_id = 'Select an objective.';
  if (copyModal.kind === 'carry' && !copyModal.reason.trim()) errors.reason = 'Say why it was not finished.';
  copyModal.errors = errors;
  if (Object.keys(errors).length) return;
  const options = {
    scorecard_id: Number(copyModal.scorecard_id),
    scorecard_objective_id: Number(copyModal.objective_id) || null,
    target_value: String(copyModal.target_value ?? '') === '' ? null : Number(copyModal.target_value)
  };
  if (copyModal.kind === 'carry') {
    const next = carryOverActivity(activity.value, options, copyModal.reason);
    toast.success(`Carried over to ${cardCode(next.scorecard_id)}.`);
  } else {
    passActivityDown(activity.value, options);
    toast.success(`Passed down to ${cardCode(options.scorecard_id)}.`);
    emit('passed');
  }
  copyModal.open = false;
}

defineExpose({ open, close: () => (copyModal.open = false) });
</script>

<template>
  <QuickCreateModal
    v-model:show="copyModal.open"
    :title="copyModal.kind === 'carry' ? 'Carry Over' : 'Pass Down'"
    save-label="Save"
    :show-expand-button="false"
    width="md"
    @save="saveCopy"
    @cancel="copyModal.open = false"
  >
    <div class="modal-form-stack">
      <BaseAlert
        v-if="copyCards.length === 0"
        type="subtle"
        status="warning"
        title="No Later Scorecard"
        description="The same person or unit needs a scorecard in a later period first."
      >
        <template #button>
          <AppButton variant="secondary-gray" size="sm" @click="router.push('/pms/scorecards/create')">
            Create Scorecard
            <template #icon-left><Plus :size="14" /></template>
          </AppButton>
        </template>
      </BaseAlert>
      <template v-else>
        <FormSelect
          v-model="copyModal.scorecard_id"
          label="Scorecard"
          placeholder="Select Scorecard"
          :options="copyCardOptions"
          :error="copyModal.errors.scorecard_id"
          required
          :teleport="true"
          @update:model-value="onCopyCardChanged"
        />
        <BaseTooltip block text="Select a scorecard first." :disabled="Boolean(copyModal.scorecard_id)">
          <FormSelect
            v-model="copyModal.objective_id"
            label="Objective"
            placeholder="Select Objective"
            :options="copyObjectives.map((o) => ({ value: String(o.id), label: o.name }))"
            :disabled="!copyModal.scorecard_id"
            :error="copyModal.errors.objective_id"
            :required="needsObjective"
            :teleport="true"
          />
        </BaseTooltip>
        <FormInput
          v-model="copyModal.target_value"
          type="number"
          label="Target"
          :hint="copyModal.kind === 'carry' ? 'Starts at what is left to finish.' : 'Their part of the target.'"
        />
        <FormTextarea
          v-if="copyModal.kind === 'carry'"
          v-model="copyModal.reason"
          label="Reason"
          :rows="3"
          :error="copyModal.errors.reason"
          required
        />
      </template>
    </div>
  </QuickCreateModal>
</template>

<style scoped>
.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
</style>
