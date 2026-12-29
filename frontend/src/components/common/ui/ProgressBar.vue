<!--
  Read-only progress bar with its percentage and an optional caption.
  For a value the user sets, use `SliderBar`; for weights that must reach 100%, `WeightAllocationBar`.
-->
<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    /** Fills the bar from 0 to 100; the text beside it still shows more than 100. */
    value: number;
    ariaLabel: string;
    caption?: string;
  }>(),
  { caption: '' }
);

const shown = computed(() => Math.round(Math.max(0, props.value || 0)));
const percent = computed(() => Math.min(100, shown.value));
</script>

<template>
  <div class="qmt-progress">
    <div class="qmt-progress__row">
      <div
        class="qmt-progress__track"
        role="progressbar"
        :aria-label="ariaLabel"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="percent"
      >
        <div class="qmt-progress__fill" :style="{ width: `${percent}%` }"></div>
      </div>
      <span class="qmt-progress__value">{{ shown }}%</span>
    </div>
    <span v-if="caption" class="qmt-progress__caption">{{ caption }}</span>
  </div>
</template>

<style scoped>
.qmt-progress {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 140px;
  max-width: 240px;
  font-variant-numeric: tabular-nums;
}

.qmt-progress__row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.qmt-progress__track {
  flex: 1;
  height: 6px;
  overflow: hidden;
  border-radius: 9999px;
  background-color: var(--qmt-metric-card-progress-track, #e5e5e5);
}

.qmt-progress__fill {
  height: 100%;
  border-radius: 9999px;
  background-color: var(--qmt-metric-card-progress-fill, #0b529c);
}

.qmt-progress__value {
  min-width: 36px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-progress__caption {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
}
</style>
