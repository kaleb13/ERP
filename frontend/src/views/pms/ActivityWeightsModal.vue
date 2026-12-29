<!-- Gives every activity of one scorecard that has no weight its weight, without opening each one. -->
<script setup lang="ts">
import { ref } from 'vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { activitiesWithoutWeight, setActivityWeight, type ScorecardActivityRecord } from './actionPlanData';

interface WeightRow {
  activity: ScorecardActivityRecord;
  weight: string;
  error: string;
}

const { toast } = useToast();
const show = ref(false);
const rows = ref<WeightRow[]>([]);

function open(scorecardId: number) {
  rows.value = activitiesWithoutWeight(scorecardId).map((activity) => ({ activity, weight: '', error: '' }));
  show.value = true;
}

/** Rows left empty are skipped, so the weights can be added bit by bit. */
function save() {
  const filled = rows.value.filter((r) => String(r.weight ?? '') !== '');
  filled.forEach((r) => (r.error = Number(r.weight) > 0 && Number(r.weight) <= 100 ? '' : 'Enter a weight from 1 to 100.'));
  if (!filled.length) rows.value[0].error = 'Enter at least one weight.';
  if (rows.value.some((r) => r.error)) return;
  filled.forEach((r) => setActivityWeight(r.activity, Number(r.weight)));
  toast.success(filled.length === 1 ? 'Weight saved.' : `${filled.length} weights saved.`);
  show.value = false;
}

defineExpose({ open });
</script>

<template>
  <QuickCreateModal v-model:show="show" title="Add Weights" save-label="Save" :show-expand-button="false" @save="save">
    <div class="weight-rows">
      <FormInput
        v-for="row in rows"
        :key="row.activity.id"
        v-model="row.weight"
        type="number"
        :label="`${row.activity.name} (%)`"
        :error="row.error"
        @update:model-value="row.error = ''"
      />
    </div>
  </QuickCreateModal>
</template>

<style scoped>
.weight-rows {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
</style>
