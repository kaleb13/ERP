<!--
  Authoritative QMT FormSlider Component (Figma 5562:1306 — Slider)
  ===================================================================
  WHEN TO USE:
  - Pick a single value or min/max range along a bar with optional label, marks, supporting text,
    and configurable value readout (`header` | `tooltip` | `bottom` | `none`).
  - Built directly on `SliderBar` (`5561:179`); `valuePosition="tooltip"` uses QMT `Tooltip`
    tokens (`3345:33314`).
  - Examples: Leave Policy entitlement simulator, RFQ score/threshold range filters, KPI weight bands.
-->
<script setup lang="ts">
import { computed } from 'vue';
import SliderBar, { type SliderSize, type SliderType, type SliderValue } from './SliderBar.vue';

export type SliderValuePosition = 'header' | 'tooltip' | 'bottom' | 'none';
export type SliderMark = number | { value: number; label: string };

interface Props {
  modelValue: SliderValue;
  type?: SliderType;
  size?: SliderSize;
  valuePosition?: SliderValuePosition;
  label?: string;
  showLabel?: boolean;
  showMarks?: boolean;
  marks?: SliderMark[];
  showSupportingText?: boolean;
  supportingText?: string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  formatValue?: (value: number) => string;
  disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  type: 'single',
  size: 'md',
  valuePosition: 'header',
  label: undefined,
  showLabel: true,
  showMarks: false,
  marks: undefined,
  showSupportingText: false,
  supportingText: undefined,
  min: 0,
  max: 100,
  step: 1,
  unit: '%',
  formatValue: undefined,
  disabled: false
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: SliderValue): void;
  (e: 'change', value: SliderValue): void;
}>();

const span = computed(() => Math.max(props.max - props.min, 0.0001));
const thumbDiameter = computed(() => (props.size === 'sm' ? 20 : 24));
const thumbRadius = computed(() => thumbDiameter.value / 2);

const normalized = computed<[number, number]>(() => {
  if (props.type === 'range' && Array.isArray(props.modelValue)) {
    const a = Math.max(props.min, Math.min(props.max, props.modelValue[0]));
    const b = Math.max(props.min, Math.min(props.max, props.modelValue[1]));
    return a <= b ? [a, b] : [b, a];
  }
  const single = Array.isArray(props.modelValue) ? props.modelValue[0] : props.modelValue;
  const clamped = Math.max(props.min, Math.min(props.max, Number.isFinite(single) ? single : props.min));
  return [props.min, clamped];
});

const format = (val: number): string => {
  if (props.formatValue) return props.formatValue(val);
  return props.unit ? `${val}${props.unit}` : `${val}`;
};

const headerValueText = computed(() => {
  if (props.type === 'range') {
    return `${format(normalized.value[0])} – ${format(normalized.value[1])}`;
  }
  return format(normalized.value[1]);
});

const pct = (val: number): number => ((val - props.min) / span.value) * 100;

const markerLeftStyle = (val: number) => ({
  left: `calc(${thumbRadius.value}px + (100% - ${thumbDiameter.value}px) * ${pct(val) / 100})`
});

const resolvedMarks = computed(() => {
  if (props.marks && props.marks.length > 0) {
    return props.marks.map((m) =>
      typeof m === 'number' ? { value: m, label: String(m) } : m
    );
  }
  return [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const v = Math.round(props.min + (props.max - props.min) * ratio);
    return { value: v, label: String(v) };
  });
});

const handleUpdate = (val: SliderValue) => emit('update:modelValue', val);
const handleChange = (val: SliderValue) => emit('change', val);
</script>

<template>
  <div :class="['qmt-slider', `qmt-slider--${size}`, { 'is-disabled': disabled }]">
    <div v-if="showLabel && (label || valuePosition === 'header')" class="qmt-slider__header">
      <span v-if="label" class="qmt-slider__label">{{ label }}</span>
      <span v-if="valuePosition === 'header'" class="qmt-slider__header-value">
        {{ headerValueText }}
      </span>
    </div>

    <!-- Value=Tooltip (Figma 5562:82 / 5562:382 — nests QMT dark Tooltip bubble) -->
    <div v-if="valuePosition === 'tooltip'" class="qmt-slider__bubbles" aria-hidden="true">
      <div
        v-if="type === 'range'"
        class="qmt-slider__bubble"
        :style="markerLeftStyle(normalized[0])"
      >
        <div class="qmt-slider__bubble-box">{{ format(normalized[0]) }}</div>
        <svg class="qmt-slider__bubble-arrow" width="16" height="6" viewBox="0 0 16 6" fill="none">
          <path d="M0 0H16L9.414 5.172C8.622 5.794 7.378 5.794 6.586 5.172L0 0Z" fill="currentColor" />
        </svg>
      </div>
      <div class="qmt-slider__bubble" :style="markerLeftStyle(normalized[1])">
        <div class="qmt-slider__bubble-box">{{ format(normalized[1]) }}</div>
        <svg class="qmt-slider__bubble-arrow" width="16" height="6" viewBox="0 0 16 6" fill="none">
          <path d="M0 0H16L9.414 5.172C8.622 5.794 7.378 5.794 6.586 5.172L0 0Z" fill="currentColor" />
        </svg>
      </div>
    </div>

    <SliderBar
      :model-value="modelValue"
      :type="type"
      :size="size"
      :min="min"
      :max="max"
      :step="step"
      :disabled="disabled"
      :aria-label="label || 'Value'"
      :aria-label-start="label ? `${label} minimum` : 'Minimum value'"
      :aria-label-end="label ? `${label} maximum` : 'Maximum value'"
      @update:model-value="handleUpdate"
      @change="handleChange"
    />

    <!-- Value=Bottom (Figma 5562:194 / 5562:534) -->
    <div v-if="valuePosition === 'bottom'" class="qmt-slider__bottom-values" aria-hidden="true">
      <span
        v-if="type === 'range'"
        class="qmt-slider__bottom-value"
        :style="markerLeftStyle(normalized[0])"
      >
        {{ format(normalized[0]) }}
      </span>
      <span class="qmt-slider__bottom-value" :style="markerLeftStyle(normalized[1])">
        {{ format(normalized[1]) }}
      </span>
    </div>

    <div v-if="showMarks" class="qmt-slider__marks">
      <span v-for="mark in resolvedMarks" :key="`${mark.value}-${mark.label}`">
        {{ mark.label }}
      </span>
    </div>

    <p v-if="showSupportingText && supportingText" class="qmt-slider__supporting">
      {{ supportingText }}
    </p>
  </div>
</template>

<style scoped>
.qmt-slider {
  display: flex;
  flex-direction: column;
  gap: var(--qmt-slider-gap, 8px);
  width: 100%;
  font-family: var(--qmt-font-family-sans);
  letter-spacing: 0;
}

.qmt-slider__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  background: transparent;
}

.qmt-slider__label {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--qmt-slider-label-fg, #404040);
  background: transparent;
}

.qmt-slider__header-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--qmt-slider-value-fg, #404040);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  background: transparent;
}

/* Tooltip Bubbles (reusing Figma 3345:33314 tokens) */
.qmt-slider__bubbles {
  position: relative;
  height: 36px;
  width: 100%;
}

.qmt-slider__bubble {
  position: absolute;
  bottom: 0;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none;
  filter: var(
    --qmt-tooltip-drop-shadow,
    drop-shadow(0px 12px 8px rgba(10, 13, 18, 0.08)) drop-shadow(0px 4px 3px rgba(10, 13, 18, 0.03))
  );
}

.qmt-slider__bubble-box {
  background-color: var(--qmt-tooltip-bg, #171717);
  color: var(--qmt-tooltip-fg, #f5f5f5);
  border-radius: var(--qmt-tooltip-radius, 8px);
  padding: 6px 10px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: var(--qmt-line-height-sm, 18px);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.qmt-slider__bubble-arrow {
  display: block;
  margin-top: -0.5px;
  color: var(--qmt-tooltip-bg, #171717);
}

/* Bottom Values */
.qmt-slider__bottom-values {
  position: relative;
  height: 18px;
  width: 100%;
}

.qmt-slider__bottom-value {
  position: absolute;
  top: 0;
  transform: translateX(-50%);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: var(--qmt-line-height-xs, 16px);
  color: var(--qmt-slider-bottom-value-fg, #404040);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  background: transparent;
}

/* Marks & Supporting Text */
.qmt-slider__marks {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  line-height: var(--qmt-line-height-xs, 16px);
  color: var(--qmt-slider-mark-fg, #737373);
  font-variant-numeric: tabular-nums;
  background: transparent;
}

.qmt-slider__supporting {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  line-height: var(--qmt-line-height-xs, 16px);
  color: var(--qmt-slider-supporting-fg, #737373);
  background: transparent;
}
</style>
