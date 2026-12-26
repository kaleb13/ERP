<!--
  Fixes a plan after a goal above it changed, without leaving the scorecard:
  the parent's target sits beside this plan's own, and saving clears the flag.
-->
<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { ExternalLink } from 'lucide-vue-next';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import { useToast } from '../../composables/useToast';
import {
  formatMeasureTargetSummary,
  getScorecardMeasures,
  getScorecardObjectives,
  isScorecardEditable,
  scorecardMeasureRowsStore,
  scorecardMeasureTargetsStore,
  scorecardMeasuresStore,
  scorecardsStore,
  type ScorecardRecord
} from './scorecardData';

const props = defineProps<{ show: boolean; scorecard: ScorecardRecord }>();
const emit = defineEmits<{ (e: 'update:show', value: boolean): void }>();
const { toast } = useToast();

const targets = reactive<Record<number, string | number>>({});
const errors = ref<Record<number, string>>({});

const parentCard = computed(() =>
  scorecardsStore.value.find((s) => s.id === props.scorecard.parent_id)
);

const groups = computed(() => {
  const measures = getScorecardMeasures(props.scorecard.id);
  return getScorecardObjectives(props.scorecard.id)
    .filter((o) => o.realignment_required)
    .map((objective) => ({
      objective,
      // Only a single-number target can be changed here; ranges and components need the full form
      rows: measures
        .filter((m) => m.scorecard_objective_id === objective.id && m.target_value !== null)
        .map((measure) => {
          const parent = scorecardMeasuresStore.value.find(
            (m) => m.id === measure.parent_scorecard_measure_id
          );
          return {
            measure,
            parentTarget: parent ? formatMeasureTargetSummary(parent) : 'Not linked',
            hasDates: scorecardMeasureTargetsStore.value.some((t) => t.scorecard_measure_id === measure.id)
          };
        })
    }));
});

const rows = computed(() => groups.value.flatMap((g) => g.rows));

watch(
  () => props.show,
  (open) => {
    if (!open) return;
    errors.value = {};
    rows.value.forEach(({ measure }) => {
      targets[measure.id] = measure.target_value ?? '';
    });
  },
  { immediate: true }
);

function save() {
  errors.value = {};
  rows.value.forEach(({ measure }) => {
    const value = targets[measure.id];
    if (value === '' || value === null || !Number.isFinite(Number(value))) {
      errors.value[measure.id] = 'Your Target is required';
    }
  });
  if (Object.keys(errors.value).length) return;

  const changes: string[] = [];
  rows.value.forEach(({ measure }) => {
    const next = Number(targets[measure.id]);
    const saved = scorecardMeasureRowsStore.value.find((m) => m.id === measure.id);
    if (!saved || saved.target_value === next) return;
    changes.push(`${measure.name} from ${saved.target_value} to ${next}`);
    saved.target_value = next;
  });
  groups.value.forEach(({ objective }) => {
    objective.realignment_required = false;
    objective.realignment_note = null;
  });

  const card = scorecardsStore.value.find((s) => s.id === props.scorecard.id)!;
  // A reviewed plan whose target changed has to be reviewed again
  if (changes.length && card.scorecard_state === 'reviewed') card.scorecard_state = 'submitted';
  card.logs.unshift({
    id: Date.now(),
    category: 'cascade',
    actor: 'Plan Owner',
    action: changes.length
      ? `changed the target of ${changes.join(', ')} to follow the scorecard above.`
      : 'checked the targets against the scorecard above and kept them.',
    changed_at: new Date().toISOString().slice(0, 10)
  });
  emit('update:show', false);
  toast.success(changes.length ? 'Targets updated.' : 'Targets kept as they are.');
}
</script>

<template>
  <QuickCreateModal
    :show="show"
    title="Update Targets"
    width="lg"
    expandLabel="Open Full Form"
    :showExpandButton="isScorecardEditable(scorecard.scorecard_state)"
    :expandRoute="`/pms/scorecards/${scorecard.id}/edit`"
    @update:show="emit('update:show', $event)"
    @cancel="emit('update:show', false)"
    @save="save"
  >
    <div class="realign-stack">
      <section v-for="group in groups" :key="group.objective.id" class="realign-group">
        <div>
          <h3 class="realign-title">{{ group.objective.name }}</h3>
          <p class="realign-note">{{ group.objective.realignment_note }}</p>
        </div>
        <div v-for="row in group.rows" :key="row.measure.id" class="realign-row">
          <span class="realign-measure">{{ row.measure.name }}</span>
          <div class="realign-grid">
            <FormInput :model-value="row.parentTarget" label="Parent Target" disabled />
            <FormInput
              v-model="targets[row.measure.id]"
              type="number"
              label="Your Target"
              required
              :error="errors[row.measure.id]"
              :hint="
                row.hasDates
                  ? 'This measure also has target dates. Check that they still match.'
                  : 'Change it, or keep it if it still fits.'
              "
            />
          </div>
        </div>
        <p v-if="!group.rows.length" class="realign-note">
          This objective has no single number to change. Saving marks it as checked.
        </p>
      </section>
      <router-link
        v-if="parentCard"
        :to="`/pms/scorecards/${parentCard.id}`"
        target="_blank"
        class="realign-link"
      >
        Open Parent Scorecard <ExternalLink :size="14" />
      </router-link>
    </div>
  </QuickCreateModal>
</template>

<style scoped>
.realign-stack,
.realign-group {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.realign-title,
.realign-note {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.realign-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.realign-row {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.realign-measure {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.realign-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 20px;
}

.realign-link {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 6px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
  text-decoration: none;
}

.realign-link:hover {
  text-decoration: underline;
}

@media (max-width: 640px) {
  .realign-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
