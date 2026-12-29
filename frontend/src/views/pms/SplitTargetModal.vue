<!-- Fills the Targets table in one go: the total shared over every month, week or other interval. -->
<script setup lang="ts">
import { computed, ref } from 'vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import type { MeasureUnitType, TargetBucket } from './scorecardData';
import { listTargetWindows, splitTotal, windowsOverlap, type TargetWindow } from './targetWindows';

export interface TargetPart extends TargetWindow {
  bucket: TargetBucket;
  target: number;
}

const props = defineProps<{
  total: number;
  unit: MeasureUnitType | '';
  buckets: Array<{ value: string; label: string }>;
  period: TargetWindow | null;
  /** The activity's own dates; only intervals that touch them get a target. */
  dates: { start: string; end: string };
  /** Targets with a result stay as they are, and their share is not given out again. */
  reported: Array<TargetWindow & { target: number }>;
  /** Targets without a result, which the split replaces. */
  replaced: number;
}>();
const emit = defineEmits<{ (e: 'split', parts: TargetPart[]): void }>();

const show = ref(false);
const bucket = ref('');
const error = ref('');

/** A rate is aimed for every time; only counted work is shared out. */
const isRate = computed(() => ['percent', 'ratio', 'index', 'rating'].includes(props.unit));
// The prototype has no work calendar, so days would include weekends and holidays
const options = computed(() => props.buckets.filter((b) => b.value !== 'day'));

const parts = computed<TargetPart[]>(() => {
  if (!bucket.value || !props.period) return [];
  const kind = bucket.value as TargetBucket;
  const span = { start: props.dates.start || props.period.start, end: props.dates.end || props.period.end };
  const windows = listTargetWindows(kind, props.period).filter(
    (w) => windowsOverlap(w, span) && !props.reported.some((r) => windowsOverlap(r, w))
  );
  const left = props.total - props.reported.reduce((sum, r) => sum + r.target, 0);
  const shares = isRate.value ? windows.map(() => props.total) : splitTotal(left, windows.length);
  return windows.map((w, i) => ({ ...w, bucket: kind, target: shares[i] })).filter((p) => p.target > 0);
});

const hint = computed(() => {
  if (!bucket.value) return undefined;
  if (!parts.value.length) return 'Nothing is left to split over these dates.';
  const values = parts.value.map((p) => p.target);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const each = low === high ? `${low} each` : `${low} to ${high} each`;
  const swap = props.replaced ? ' Replaces the targets that have no result yet.' : '';
  return `${values.length} ${values.length === 1 ? 'target' : 'targets'}, ${each}.${swap}`;
});

function open() {
  bucket.value = '';
  error.value = '';
  show.value = true;
}

function save() {
  error.value = !bucket.value ? 'Interval is required.' : parts.value.length ? '' : 'Nothing is left to split.';
  if (error.value) return;
  emit('split', parts.value);
  show.value = false;
}

defineExpose({ open });
</script>

<template>
  <QuickCreateModal v-model:show="show" title="Split Target" save-label="Save" :show-expand-button="false" @save="save">
    <FormSelect
      v-model="bucket"
      label="Interval"
      placeholder="Select Interval"
      :options="options"
      :hint="hint"
      :error="error"
      required
      :teleport="true"
      @update:model-value="error = ''"
    />
  </QuickCreateModal>
</template>
