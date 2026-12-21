<!--
  Authoritative QMT SliderBar Component (Figma 5561:179 — Slider base)
  =====================================================================
  WHEN TO USE:
  - Low-level interactive slider bar (track, selected range, single or dual thumbs).
  - Nested inside `FormSlider` (`5562:1306`), or paired directly beside a numeric `FormInput`
    (e.g., RFQ evaluation criterion scoring row).
  - Supports `type="single" | "range"`, `size="md" | "sm"`, keyboard navigation, pointer drag,
    click-on-track, and Hover / Focused / Disabled visual states.
  - NEVER use raw `<input type="range">` anywhere in the ERP.
-->
<script setup lang="ts">
import { computed, ref, onBeforeUnmount } from 'vue';

export type SliderType = 'single' | 'range';
export type SliderSize = 'md' | 'sm';
export type SliderValue = number | [number, number];

interface Props {
  modelValue: SliderValue;
  type?: SliderType;
  size?: SliderSize;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  ariaLabel?: string;
  ariaLabelStart?: string;
  ariaLabelEnd?: string;
}

const props = withDefaults(defineProps<Props>(), {
  type: 'single',
  size: 'md',
  min: 0,
  max: 100,
  step: 1,
  disabled: false,
  ariaLabel: 'Value',
  ariaLabelStart: 'Minimum value',
  ariaLabelEnd: 'Maximum value'
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: SliderValue): void;
  (e: 'change', value: SliderValue): void;
}>();

const trackRef = ref<HTMLElement | null>(null);
const activeThumb = ref<0 | 1 | null>(null);

const span = computed(() => Math.max(props.max - props.min, 0.0001));

const clampAndStep = (raw: number): number => {
  const safeStep = props.step > 0 ? props.step : 1;
  const clamped = Math.max(props.min, Math.min(props.max, raw));
  const stepped = Math.round((clamped - props.min) / safeStep) * safeStep + props.min;
  const decimals = (safeStep.toString().split('.')[1] || '').length;
  return Number(Math.max(props.min, Math.min(props.max, stepped)).toFixed(decimals));
};

const normalizedRange = computed<[number, number]>(() => {
  if (props.type === 'range' && Array.isArray(props.modelValue)) {
    const a = clampAndStep(props.modelValue[0]);
    const b = clampAndStep(props.modelValue[1]);
    return a <= b ? [a, b] : [b, a];
  }
  const single = Array.isArray(props.modelValue) ? props.modelValue[0] : props.modelValue;
  return [props.min, clampAndStep(Number.isFinite(single) ? single : props.min)];
});

const pct = (val: number): number => ((val - props.min) / span.value) * 100;

const startPct = computed(() => (props.type === 'range' ? pct(normalizedRange.value[0]) : 0));
const endPct = computed(() => pct(normalizedRange.value[1]));

const thumbDiameter = computed(() => (props.size === 'sm' ? 20 : 24));
const thumbRadius = computed(() => thumbDiameter.value / 2);

const thumbPositionStyle = (percent: number) => ({
  left: `calc(${thumbRadius.value}px + (100% - ${thumbDiameter.value}px) * ${percent / 100})`
});

const selectedStyle = computed(() => {
  if (props.type === 'range') {
    return {
      left: `calc(${thumbRadius.value}px + (100% - ${thumbDiameter.value}px) * ${startPct.value / 100})`,
      width: `calc((100% - ${thumbDiameter.value}px) * ${(endPct.value - startPct.value) / 100})`
    };
  }
  return {
    left: '0px',
    width: `calc(${thumbRadius.value}px + (100% - ${thumbDiameter.value}px) * ${endPct.value / 100})`
  };
});

const valueFromClientX = (clientX: number): number => {
  if (!trackRef.value) return props.min;
  const rect = trackRef.value.getBoundingClientRect();
  const usable = Math.max(rect.width - thumbDiameter.value, 1);
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left - thumbRadius.value) / usable));
  return clampAndStep(props.min + ratio * (props.max - props.min));
};

const emitValue = (next: SliderValue, commit = false) => {
  emit('update:modelValue', next);
  if (commit) emit('change', next);
};

const updateThumb = (thumbIdx: 0 | 1, nextVal: number, commit = false) => {
  if (props.type === 'range') {
    const [low, high] = normalizedRange.value;
    const nextRange: [number, number] =
      thumbIdx === 0 ? [Math.min(nextVal, high), high] : [low, Math.max(nextVal, low)];
    emitValue(nextRange, commit);
  } else {
    emitValue(nextVal, commit);
  }
};

const handleWindowMove = (event: PointerEvent) => {
  if (activeThumb.value === null || props.disabled) return;
  updateThumb(activeThumb.value, valueFromClientX(event.clientX), false);
};

const handleWindowUp = (event: PointerEvent) => {
  if (activeThumb.value === null) return;
  const idx = activeThumb.value;
  updateThumb(idx, valueFromClientX(event.clientX), true);
  activeThumb.value = null;
  window.removeEventListener('pointermove', handleWindowMove);
  window.removeEventListener('pointerup', handleWindowUp);
  window.removeEventListener('pointercancel', handleWindowUp);
};

const startDrag = (thumbIdx: 0 | 1, event: PointerEvent) => {
  if (props.disabled) return;
  event.preventDefault();
  event.stopPropagation();
  activeThumb.value = thumbIdx;
  (event.currentTarget as HTMLElement)?.focus?.();
  window.addEventListener('pointermove', handleWindowMove);
  window.addEventListener('pointerup', handleWindowUp);
  window.addEventListener('pointercancel', handleWindowUp);
};

const handleTrackPointerDown = (event: PointerEvent) => {
  if (props.disabled) return;
  const nextVal = valueFromClientX(event.clientX);
  let targetIdx: 0 | 1 = 1;
  if (props.type === 'range') {
    const [low, high] = normalizedRange.value;
    targetIdx = Math.abs(nextVal - low) <= Math.abs(nextVal - high) ? 0 : 1;
  }
  updateThumb(targetIdx, nextVal, false);
  activeThumb.value = targetIdx;
  window.addEventListener('pointermove', handleWindowMove);
  window.addEventListener('pointerup', handleWindowUp);
  window.addEventListener('pointercancel', handleWindowUp);
};

const handleKeyDown = (thumbIdx: 0 | 1, event: KeyboardEvent) => {
  if (props.disabled) return;
  const current = props.type === 'range' ? normalizedRange.value[thumbIdx] : normalizedRange.value[1];
  const stepSize = event.shiftKey ? props.step * 10 : props.step;
  let nextVal: number | null = null;

  switch (event.key) {
    case 'ArrowRight':
    case 'ArrowUp':
      nextVal = clampAndStep(current + stepSize);
      break;
    case 'ArrowLeft':
    case 'ArrowDown':
      nextVal = clampAndStep(current - stepSize);
      break;
    case 'PageUp':
      nextVal = clampAndStep(current + props.step * 10);
      break;
    case 'PageDown':
      nextVal = clampAndStep(current - props.step * 10);
      break;
    case 'Home':
      nextVal = props.min;
      break;
    case 'End':
      nextVal = props.max;
      break;
    default:
      return;
  }

  event.preventDefault();
  updateThumb(thumbIdx, nextVal, true);
};

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', handleWindowMove);
  window.removeEventListener('pointerup', handleWindowUp);
  window.removeEventListener('pointercancel', handleWindowUp);
});
</script>

<template>
  <div
    ref="trackRef"
    :class="[
      'qmt-slider-bar',
      `qmt-slider-bar--${size}`,
      { 'is-disabled': disabled, 'is-dragging': activeThumb !== null }
    ]"
    @pointerdown="handleTrackPointerDown"
  >
    <div class="qmt-slider-bar__track" />
    <div class="qmt-slider-bar__selected" :style="selectedStyle" />

    <button
      v-if="type === 'range'"
      type="button"
      role="slider"
      class="qmt-slider-bar__thumb"
      :class="{ 'is-active': activeThumb === 0 }"
      :style="thumbPositionStyle(startPct)"
      :tabindex="disabled ? -1 : 0"
      :disabled="disabled"
      :aria-label="ariaLabelStart"
      :aria-valuemin="min"
      :aria-valuemax="normalizedRange[1]"
      :aria-valuenow="normalizedRange[0]"
      @pointerdown="startDrag(0, $event)"
      @keydown="handleKeyDown(0, $event)"
    />

    <button
      type="button"
      role="slider"
      class="qmt-slider-bar__thumb"
      :class="{ 'is-active': activeThumb === 1 }"
      :style="thumbPositionStyle(endPct)"
      :tabindex="disabled ? -1 : 0"
      :disabled="disabled"
      :aria-label="type === 'range' ? ariaLabelEnd : ariaLabel"
      :aria-valuemin="type === 'range' ? normalizedRange[0] : min"
      :aria-valuemax="max"
      :aria-valuenow="normalizedRange[1]"
      @pointerdown="startDrag(1, $event)"
      @keydown="handleKeyDown(1, $event)"
    />
  </div>
</template>

<style scoped>
.qmt-slider-bar {
  position: relative;
  width: 100%;
  height: 24px;
  display: flex;
  align-items: center;
  touch-action: none;
  user-select: none;
  cursor: pointer;
}

.qmt-slider-bar--sm {
  height: 20px;
}

.qmt-slider-bar.is-disabled {
  cursor: not-allowed;
}

.qmt-slider-bar__track {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 8px;
  transform: translateY(-50%);
  border-radius: var(--qmt-slider-radius, 9999px);
  background-color: var(--qmt-slider-track-bg, #e5e5e5);
}

.qmt-slider-bar--sm .qmt-slider-bar__track {
  height: 6px;
}

.qmt-slider-bar.is-disabled .qmt-slider-bar__track {
  background-color: var(--qmt-slider-track-bg-disabled, #f5f5f5);
}

.qmt-slider-bar__selected {
  position: absolute;
  top: 50%;
  height: 8px;
  transform: translateY(-50%);
  border-radius: var(--qmt-slider-radius, 9999px);
  background-color: var(--qmt-slider-range-bg, #0b529c);
  pointer-events: none;
}

.qmt-slider-bar--sm .qmt-slider-bar__selected {
  height: 6px;
}

.qmt-slider-bar.is-disabled .qmt-slider-bar__selected {
  background-color: var(--qmt-slider-range-bg-disabled, #a1a1a1);
}

.qmt-slider-bar__thumb {
  position: absolute;
  top: 50%;
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: 9999px;
  border: 2px solid var(--qmt-slider-thumb-border, #0b529c);
  background-color: var(--qmt-slider-thumb-bg, #ffffff);
  box-shadow: var(
    --qmt-slider-thumb-shadow,
    0px 4px 8px -2px rgba(10, 13, 18, 0.1),
    0px 2px 4px -2px rgba(10, 13, 18, 0.06)
  );
  transform: translate(-50%, -50%);
  cursor: grab;
  transition: box-shadow 0.14s ease, border-color 0.14s ease, transform 0.12s ease;
  outline: none;
}

.qmt-slider-bar--sm .qmt-slider-bar__thumb {
  width: 20px;
  height: 20px;
}

.qmt-slider-bar__thumb:hover:not(:disabled) {
  box-shadow:
    0 0 0 6px var(--qmt-slider-thumb-hover-ring, rgba(11, 82, 156, 0.12)),
    var(--qmt-slider-thumb-shadow, 0px 4px 8px -2px rgba(10, 13, 18, 0.1), 0px 2px 4px -2px rgba(10, 13, 18, 0.06));
}

.qmt-slider-bar__thumb:focus-visible:not(:disabled),
.qmt-slider-bar__thumb.is-active:not(:disabled) {
  cursor: grabbing;
  box-shadow:
    0 0 0 4px var(--qmt-slider-thumb-focus-ring, rgba(131, 191, 246, 0.45)),
    var(--qmt-slider-thumb-shadow, 0px 4px 8px -2px rgba(10, 13, 18, 0.1), 0px 2px 4px -2px rgba(10, 13, 18, 0.06));
}

.qmt-slider-bar__thumb:disabled {
  cursor: not-allowed;
  border-color: var(--qmt-slider-thumb-border-disabled, #a1a1a1);
  background-color: var(--qmt-slider-thumb-bg-disabled, #f5f5f5);
  box-shadow: none;
}
</style>
