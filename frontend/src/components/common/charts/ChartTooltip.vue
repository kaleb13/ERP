<script setup lang="ts">
export interface ChartTooltipRow {
  label: string;
  value: string;
  color: string;
}

defineProps<{
  visible: boolean;
  title: string;
  rows: ChartTooltipRow[];
  x: number;
  y: number;
  align?: 'left' | 'right' | 'center' | 'side-left' | 'side-right';
}>();
</script>

<template>
  <Transition name="qmt-tooltip-fade">
    <div
      v-if="visible && rows.length > 0"
      class="qmt-chart-tooltip"
      :class="[`qmt-chart-tooltip--${align || 'side-left'}`]"
      :style="{ left: `${x}px`, top: `${y}px` }"
      role="tooltip"
    >
      <div v-if="title" class="qmt-tooltip-title">{{ title }}</div>
      <div class="qmt-tooltip-rows">
        <div v-for="(row, idx) in rows" :key="`${row.label}-${idx}`" class="qmt-tooltip-row">
          <span class="qmt-tooltip-key" :style="{ backgroundColor: row.color }"></span>
          <span class="qmt-tooltip-value">{{ row.value }}</span>
          <span class="qmt-tooltip-name">{{ row.label }}</span>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.qmt-chart-tooltip {
  position: absolute;
  z-index: 20;
  pointer-events: none;
  background-color: var(--qmt-chart-tooltip-bg, var(--alias-color-background-surface-elevated, #ffffff));
  border: 1px solid var(--qmt-chart-tooltip-border, var(--alias-color-border-subtle, #e5e5e5));
  border-radius: var(--qmt-chart-tooltip-radius, 6px);
  padding: var(--qmt-chart-tooltip-padding, 8px 10px);
  min-width: 120px;
  box-shadow:
    0 4px 8px -2px var(--qmt-color-shadow-soft, rgba(10, 13, 18, 0.1)),
    0 2px 4px -2px var(--qmt-color-shadow-subtle, rgba(10, 13, 18, 0.06));
  display: flex;
  flex-direction: column;
  gap: 4px;
  transform: translate(-50%, -100%);
  white-space: nowrap;
  font-family: var(--qmt-font-family-sans);
  letter-spacing: 0;
}

.qmt-chart-tooltip--left {
  transform: translate(0, -100%);
  margin-top: -10px;
}

.qmt-chart-tooltip--right {
  transform: translate(-100%, -100%);
  margin-top: -10px;
}

.qmt-chart-tooltip--center {
  transform: translate(-50%, -100%);
  margin-top: -10px;
}

.qmt-chart-tooltip--side-left {
  transform: translate(calc(-100% - 14px), -50%);
}

.qmt-chart-tooltip--side-right {
  transform: translate(14px, -50%);
}

.qmt-tooltip-title {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 16px;
  font-weight: 400;
  color: var(--qmt-chart-tick-fg, var(--alias-color-text-tertiary, #737373));
}

.qmt-tooltip-rows {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.qmt-tooltip-row {
  display: flex;
  align-items: center;
  gap: var(--qmt-chart-swatch-gap, 8px);
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 18px;
}

.qmt-tooltip-key {
  width: 12px;
  height: 2px;
  border-radius: 1px;
  flex-shrink: 0;
}

.qmt-tooltip-value {
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

.qmt-tooltip-name {
  font-weight: 400;
  color: var(--qmt-chart-label-fg, var(--alias-color-text-secondary, #404040));
}

.qmt-tooltip-fade-enter-active,
.qmt-tooltip-fade-leave-active {
  transition: opacity 120ms cubic-bezier(0.2, 0, 0, 1);
}

.qmt-tooltip-fade-enter-from,
.qmt-tooltip-fade-leave-to {
  opacity: 0;
}
</style>
