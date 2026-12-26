<!-- Splits one measure of a scorecard between units, positions and employees. -->
<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import { useToast } from '../../composables/useToast';
import {
  formatMeasureTargetSummary,
  pmsCommitteesCatalog,
  scorecardMeasureAssignmentsStore,
  scorecardsStore,
  type ScorecardMeasureRecord,
  type ScorecardRecord
} from './scorecardData';
import { strategicPlansStore } from './d1/strategyData';
import {
  createShareRow,
  followShare,
  getShareError,
  holderPlaceholder,
  holdersOfType,
  holderTypeOptions,
  isDividedMeasure,
  matchHolderToType,
  shareHolderOptions,
  toHolderKey,
  toShareRecord,
  toShareRow,
  totalUnitShares,
  type ShareRow
} from './measureShares';

const props = defineProps<{
  show: boolean;
  scorecard: ScorecardRecord;
  measures: ScorecardMeasureRecord[];
  /** The measure to open with; empty lets the user pick one. */
  measureId: number | null;
}>();
const emit = defineEmits<{ (e: 'update:show', value: boolean): void }>();
const { toast } = useToast();

const rows = ref<ShareRow[]>([]);
const tried = ref(false);

const pickedId = ref('');
const measureOptions = computed(() => props.measures.map((m) => ({ value: String(m.id), label: m.name })));
const measure = computed(() => props.measures.find((m) => String(m.id) === pickedId.value) ?? null);

const saved = computed(() =>
  scorecardMeasureAssignmentsStore.value.filter((a) => a.scorecard_measure_id === measure.value?.id)
);
function loadRows() {
  tried.value = false;
  rows.value = saved.value.map((a) => toShareRow(a, measure.value));
}

watch(
  () => props.show,
  (open) => {
    if (!open) return;
    pickedId.value = props.measureId === null ? '' : String(props.measureId);
    loadRows();
  },
  { immediate: true }
);

watch(
  () => rows.value.map((r) => r.contribution_percent).join('|'),
  () => {
    const source = measure.value;
    if (source) rows.value.forEach((r) => followShare(r, source));
  }
);

const divided = computed(() => Boolean(measure.value && isDividedMeasure(measure.value)));

const holderOptions = computed(() =>
  shareHolderOptions(
    props.scorecard,
    saved.value.map((a) => toHolderKey(a))
  )
);

/** A share that already became a measure on another scorecard keeps its holder. */
const isPassedDown = (row: Record<string, any>) =>
  saved.value.some((a) => a.id === row.id && a.cascaded_scorecard_measure_id !== null);

const holderError = (row: Record<string, any>) =>
  tried.value && row.holder_type && !row.holder ? 'Name is required' : undefined;
const holderTypeError = (row: Record<string, any>) =>
  tried.value && !row.holder_type ? 'Shared With is required' : undefined;

const holderOptionsFor = (row: Record<string, any>) =>
  holdersOfType(
    holderOptions.value,
    row,
    rows.value.filter((r) => r.id !== row.id).map((r) => r.holder)
  );

watch(
  () => rows.value.map((r) => r.holder_type).join('|'),
  () => rows.value.forEach(matchHolderToType)
);

const columns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'holder_type',
    label: 'Shared With',
    minWidth: '140px',
    type: 'select',
    options: holderTypeOptions,
    placeholder: 'Select Type',
    disabled: isPassedDown,
    disabledTitle: 'Already on another scorecard',
    error: holderTypeError
  },
  {
    key: 'holder',
    label: 'Name',
    minWidth: '200px',
    type: 'select',
    rowOptions: holderOptionsFor,
    placeholder: holderPlaceholder,
    disabled: (row) => !row.holder_type || isPassedDown(row),
    disabledTitle: (row) => (row.holder_type ? 'Already on another scorecard' : 'Choose Shared With first'),
    error: holderError
  },
  {
    key: 'contribution_percent',
    label: 'Share (%)',
    minWidth: '120px',
    type: 'number',
    min: 0,
    max: 100,
    error: getShareError
  },
  { key: 'target_value', label: 'Target', minWidth: '130px', type: 'number' }
]);

const unitTotal = computed(() => totalUnitShares(rows.value));
const showsUnitTotal = computed(() => divided.value && rows.value.some((r) => r.holder.startsWith('unit:')));
const isOverShared = computed(() => divided.value && unitTotal.value > 100);

const committeeNote = computed(() => {
  const plan = strategicPlansStore.value.find((p) => p.id === props.scorecard.strategic_plan_id);
  const committee = pmsCommitteesCatalog.find((c) => c.id === plan?.committee_id);
  return committee ? `The ${committee.name} approves unit shares.` : '';
});

function submit() {
  tried.value = true;
  const current = measure.value;
  if (!current) return;
  if (isOverShared.value || rows.value.some((r) => !r.holder || getShareError(r))) return;

  const before = new Map(saved.value.map((a) => [a.id, a]));
  let nextId = Math.max(0, ...scorecardMeasureAssignmentsStore.value.map((a) => a.id)) + 1;
  const next = rows.value.map((r) => {
    const old = before.get(r.id);
    return toShareRecord(r, old?.id ?? nextId++, current.id, old);
  });
  // A share that was already waiting counts only when it changed
  const proposed = next.filter((a) => {
    const old = before.get(a.id);
    return !old || JSON.stringify(old) !== JSON.stringify({ ...old, ...a });
  }).length;
  const removed = saved.value.length - next.filter((a) => before.has(a.id)).length;
  emit('update:show', false);
  if (!proposed && !removed) return;

  scorecardMeasureAssignmentsStore.value = [
    ...scorecardMeasureAssignmentsStore.value.filter((a) => a.scorecard_measure_id !== current.id),
    ...next
  ];
  scorecardsStore.value
    .find((s) => s.id === props.scorecard.id)
    ?.logs.unshift({
      id: Date.now(),
      category: 'cascade',
      actor: 'Plan Owner',
      action: proposed
        ? `proposed how to share ${current.name}.`
        : `removed a share of ${current.name}.`,
      changed_at: new Date().toISOString().slice(0, 10)
    });
  toast.success(proposed ? 'Shares sent for approval.' : 'Share removed.');
}
</script>

<template>
  <QuickCreateModal
    :show="show"
    title="Share Measure"
    width="lg"
    saveLabel="Submit"
    :showExpandButton="false"
    @update:show="emit('update:show', $event)"
    @cancel="emit('update:show', false)"
    @save="submit"
  >
    <div class="share-stack">
      <div>
        <FormSelect
          v-model="pickedId"
          label="Measure"
          placeholder="Select Measure"
          :options="measureOptions"
          :error="tried && !measure ? 'Measure is required' : undefined"
          required
          @update:model-value="nextTick(loadRows)"
        />
        <p v-if="measure" class="share-note share-target tabular-nums">
          Target {{ formatMeasureTargetSummary(measure) }}.
          {{
            divided
              ? 'Each share takes its part of this target.'
              : 'Results are not added up, so everyone gets the same target.'
          }}
          {{ committeeNote }}
        </p>
      </div>
      <DynamicSubTable
        v-if="measure"
        v-model="rows"
        :columns="columns"
        entityName="Share"
        entityNamePlural="Shares"
        :canExpand="false"
        :newRowFactory="createShareRow"
        :isRowLocked="isPassedDown"
        rowLockedTitle="Already on another scorecard"
      />
      <p
        v-if="showsUnitTotal"
        class="share-note tabular-nums"
        :class="{ 'is-error': isOverShared }"
        :role="isOverShared ? 'alert' : undefined"
      >
        {{
          isOverShared
            ? `Unit shares total ${unitTotal}%. They can't pass 100%.`
            : `Unit shares total ${unitTotal}% of 100%.`
        }}
      </p>
    </div>
  </QuickCreateModal>
</template>

<style scoped>
.share-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.share-note {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.share-target {
  margin-top: 8px;
}

.share-note.is-error {
  color: var(--alias-color-text-error-primary, #e7000b);
}
</style>
