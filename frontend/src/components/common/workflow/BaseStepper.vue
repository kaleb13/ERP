<!--
  Authoritative QMT BaseStepper Component
  ==============================================================
  Full-width horizontal workflow stepper harmonized with ApprovalWorkflowRail:
  - 34px circular markers (`done` = Brand Blue #0B529C Check, `active` = Amber #FE9A00 Clock,
    `queued`/locked = Neutral #E5E5E5 Lock, `error` = Red #E7000B X), each centered directly
    over its own text label.
  - Step 1 text aligns cleanly to the left edge and the final step's text aligns cleanly to the
    right edge, with ResizeObserver-measured 2px horizontal dual linear-gradient connectors
    joining adjacent circles pixel-perfectly.
  - Focused hover & selected feedback on circle and label only (no full-column highlight box).
  - Uses the authoritative QMT `BaseTooltip` component on locked/upcoming steps (never native `title`).
-->
<script setup lang="ts" generic="T extends string | number">
import { ref, watch, nextTick, onMounted, onUnmounted } from 'vue';
import { Check, Clock, Lock, X } from 'lucide-vue-next';
import BaseTooltip from '../ui/BaseTooltip.vue';

export type StepperStepState = 'done' | 'active' | 'queued' | 'error';

export interface BaseStepperItem<IdType = string | number> {
  id: IdType;
  label: string;
  subtitle?: string;
  state: StepperStepState;
  disabled?: boolean;
  tooltip?: string;
}

const props = withDefaults(
  defineProps<{
    steps: BaseStepperItem<T>[];
    /** Currently inspected stage id (interactive mode). */
    modelValue?: T;
    /** `interactive` (34px vertical circles), `inline` (sleek horizontal numbered circles — Figma 11558:84605), or `compact` (22px). */
    variant?: 'compact' | 'interactive' | 'inline';
  }>(),
  {
    modelValue: undefined,
    variant: 'interactive'
  }
);

const emit = defineEmits<{
  'update:modelValue': [value: T];
  'step-click': [step: BaseStepperItem<T>];
}>();

const STEP_COLOR: Record<StepperStepState, string> = {
  done: 'var(--color-brand-blue-primary, #0b529c)',
  active: 'var(--color-warning-500, #fe9a00)',
  queued: 'var(--color-border-primary, #d4d4d4)',
  error: 'var(--color-error-500, #e7000b)'
};

const INLINE_STEP_COLOR: Record<StepperStepState, string> = {
  done: 'var(--color-brand-blue-primary, #0b529c)',
  active: 'var(--color-brand-blue-primary, #0b529c)',
  queued: 'var(--color-border-subtle, #e5e5e5)',
  error: 'var(--color-error-500, #e7000b)'
};

const inlineConnectorStyle = (index: number) => {
  const from = props.steps[index]?.state ?? 'queued';
  const to = props.steps[index + 1]?.state ?? 'queued';
  const fromColor = INLINE_STEP_COLOR[from];
  const toColor = INLINE_STEP_COLOR[to];
  return {
    background:
      fromColor === toColor
        ? fromColor
        : `linear-gradient(90deg, ${fromColor} 0%, ${toColor} 100%)`
  };
};

const stepperRef = ref<HTMLElement | null>(null);
const connectorRects = ref<Array<{ left: number; width: number; top: number }>>([]);

const updateConnectors = () => {
  if (!stepperRef.value) return;
  const circles = Array.from(
    stepperRef.value.querySelectorAll('.qmt-stepper__circle')
  ) as HTMLElement[];
  if (circles.length < 2) {
    connectorRects.value = [];
    return;
  }

  const rootRect = stepperRef.value.getBoundingClientRect();
  const rects: Array<{ left: number; width: number; top: number }> = [];

  for (let i = 0; i < circles.length - 1; i++) {
    const a = circles[i].getBoundingClientRect();
    const b = circles[i + 1].getBoundingClientRect();
    const startX = a.right - rootRect.left;
    const endX = b.left - rootRect.left;
    const midY = a.top - rootRect.top + a.height / 2 - 1;
    rects.push({
      left: Math.round(startX),
      width: Math.max(0, Math.round(endX - startX)),
      top: Math.round(midY)
    });
  }

  connectorRects.value = rects;
};

let resizeObserver: ResizeObserver | null = null;

onMounted(() => {
  nextTick(() => {
    updateConnectors();
    if (stepperRef.value && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => updateConnectors());
      resizeObserver.observe(stepperRef.value);
    }
  });
});

watch(
  () => [props.steps, props.variant],
  () => {
    nextTick(() => updateConnectors());
  },
  { deep: true }
);

onUnmounted(() => {
  if (resizeObserver) resizeObserver.disconnect();
});

const connectorStyle = (index: number) => {
  const from = props.steps[index]?.state ?? 'queued';
  const to = props.steps[index + 1]?.state ?? 'queued';
  const palette = props.variant === 'compact' ? INLINE_STEP_COLOR : STEP_COLOR;
  const fromColor = palette[from];
  const toColor = palette[to];
  const background =
    fromColor === toColor
      ? fromColor
      : `linear-gradient(90deg, ${fromColor} 0%, ${toColor} 100%)`;
  const rect = connectorRects.value[index];
  if (!rect) return { display: 'none' };
  return {
    left: `${rect.left}px`,
    width: `${rect.width}px`,
    top: `${rect.top}px`,
    background
  };
};

const isClickableVariant = (v: string) => v === 'interactive' || v === 'inline';

const isStepLocked = (step: BaseStepperItem<T>) =>
  Boolean(step.disabled) || (isClickableVariant(props.variant) && step.state === 'queued');

const handleSelect = (step: BaseStepperItem<T>) => {
  if (!isClickableVariant(props.variant) || isStepLocked(step)) return;
  emit('update:modelValue', step.id);
  emit('step-click', step);
};
</script>

<template>
  <!-- ═══ INLINE VARIANT (Figma 11558:84605: Check for Done, Numbered Circle for Active & Disabled) ═══ -->
  <div
    v-if="variant === 'inline'"
    class="qmt-stepper qmt-stepper--inline"
    role="list"
    aria-label="Workflow progress"
  >
    <template v-for="(step, idx) in steps" :key="step.id">
      <div
        role="listitem"
        :class="[
          'qmt-inline-step',
          `is-${step.state}`,
          {
            'is-selected': modelValue === step.id,
            'is-locked': isStepLocked(step)
          }
        ]"
      >
        <BaseTooltip
          :text="step.tooltip"
          :disabled="!step.tooltip"
          placement="top"
          theme="dark"
          :arrow="true"
          :delay="80"
        >
          <button
            type="button"
            class="qmt-inline-step__btn"
            :aria-disabled="isStepLocked(step) ? 'true' : undefined"
            :aria-current="modelValue === step.id ? 'step' : undefined"
            @click="handleSelect(step)"
          >
            <span class="qmt-inline-step__circle" aria-hidden="true">
              <Check
                v-if="step.state === 'done'"
                :size="14"
                :stroke-width="2.6"
                class="qmt-stepper__icon-white"
              />
              <X
                v-else-if="step.state === 'error'"
                :size="14"
                :stroke-width="2.6"
                class="qmt-stepper__icon-white"
              />
              <span v-else class="qmt-inline-step__num">{{ idx + 1 }}</span>
            </span>
            <span class="qmt-inline-step__label">{{ step.label }}</span>
          </button>
        </BaseTooltip>
      </div>
      <span
        v-if="idx < steps.length - 1"
        class="qmt-inline-connector"
        :style="inlineConnectorStyle(idx)"
        aria-hidden="true"
      />
    </template>
  </div>

  <div
    v-else
    ref="stepperRef"
    :class="['qmt-stepper', `qmt-stepper--${variant}`]"
    role="list"
    aria-label="Workflow progress"
  >
    <!-- Measured Edge-to-Edge Dual Linear-Gradient Connector Lines Between Adjacent Circles -->
    <span
      v-for="idx in Math.max(0, steps.length - 1)"
      :key="`seg-${idx - 1}`"
      class="qmt-stepper__connector"
      :style="connectorStyle(idx - 1)"
      aria-hidden="true"
    />

    <!-- Steps: Every Circle Centered Over Its Text, Distributed Full Width -->
    <div
      v-for="(step, idx) in steps"
      :key="step.id"
      role="listitem"
      :class="[
        'qmt-stepper__item',
        `is-${step.state}`,
        {
          'is-first': idx === 0,
          'is-last': idx === steps.length - 1,
          'is-selected': variant === 'interactive' && modelValue === step.id,
          'is-locked': isStepLocked(step)
        }
      ]"
    >
      <BaseTooltip
        :text="step.tooltip"
        :disabled="!step.tooltip"
        placement="top"
        theme="dark"
        :arrow="true"
        :delay="80"
      >
        <component
          :is="variant === 'interactive' ? 'button' : 'div'"
          :type="variant === 'interactive' ? 'button' : undefined"
          :aria-disabled="variant === 'interactive' && isStepLocked(step) ? 'true' : undefined"
          :aria-current="variant === 'interactive' && modelValue === step.id ? 'step' : undefined"
          class="qmt-stepper__trigger"
          @click="handleSelect(step)"
        >
          <span class="qmt-stepper__circle" aria-hidden="true">
            <Check
              v-if="step.state === 'done'"
              :size="variant === 'compact' ? 12 : 15"
              :stroke-width="2.6"
              class="qmt-stepper__icon-white"
            />
            <X
              v-else-if="step.state === 'error'"
              :size="variant === 'compact' ? 12 : 15"
              :stroke-width="2.6"
              class="qmt-stepper__icon-white"
            />
            <span v-else-if="variant === 'compact'" class="qmt-stepper__mini-num">{{ idx + 1 }}</span>
            <Clock
              v-else-if="step.state === 'active'"
              :size="15"
              :stroke-width="2.2"
              class="qmt-stepper__icon-white"
            />
            <Lock
              v-else-if="isStepLocked(step)"
              :size="14"
              :stroke-width="2.1"
              class="qmt-stepper__icon-muted"
            />
            <Clock
              v-else
              :size="15"
              :stroke-width="2.1"
              class="qmt-stepper__icon-muted"
            />
          </span>

          <div class="qmt-stepper__text">
            <span class="qmt-stepper__label">{{ step.label }}</span>
            <span v-if="step.subtitle" class="qmt-stepper__sub">
              {{ step.subtitle }}
            </span>
          </div>

          <span
            v-if="variant === 'interactive' && modelValue === step.id"
            class="qmt-stepper__active-bar"
            aria-hidden="true"
          />
        </component>
      </BaseTooltip>
    </div>
  </div>
</template>

<style scoped>
/* ═══ INLINE VARIANT (Figma 11558:84605) ═══ */
.qmt-stepper--inline {
  display: flex;
  align-items: center;
  width: 100%;
  gap: 12px;
}

.qmt-inline-step {
  flex-shrink: 0;
}

.qmt-inline-step__btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: none;
  background: transparent;
  padding: 4px 2px;
  cursor: pointer;
  transition: opacity 0.15s ease;
}

.qmt-inline-step.is-locked .qmt-inline-step__btn {
  cursor: not-allowed;
}

.qmt-inline-step__circle {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  box-sizing: border-box;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.qmt-inline-step.is-done .qmt-inline-step__circle {
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: var(--alias-color-generic-white, #ffffff);
}

.qmt-inline-step.is-active .qmt-inline-step__circle,
.qmt-inline-step.is-selected:not(.is-done):not(.is-error) .qmt-inline-step__circle {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1.6px solid var(--alias-color-border-brand, #83bff6);
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 400;
}

.qmt-inline-step.is-queued .qmt-inline-step__circle {
  background-color: var(--alias-color-background-secondary, #f5f5f5);
  border: 1.6px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--alias-color-text-disabled, #a1a1a1);
}

.qmt-inline-step.is-error .qmt-inline-step__circle {
  background-color: var(--alias-color-background-error-strong, #e7000b);
  color: var(--alias-color-generic-white, #ffffff);
}

.qmt-inline-step__label {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--alias-color-text-disabled, #a1a1a1);
  white-space: nowrap;
}

.qmt-inline-step.is-done .qmt-inline-step__label {
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-inline-step.is-active .qmt-inline-step__label,
.qmt-inline-step.is-selected .qmt-inline-step__label {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
}

.qmt-inline-connector {
  flex: 1;
  min-width: 24px;
  height: 2px;
  border-radius: 999px;
  align-self: center;
  transition: background 0.2s ease;
}

.qmt-stepper {
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  box-sizing: border-box;
  background: transparent;
}

.qmt-stepper.qmt-stepper--inline {
  align-items: center;
}

/* ── Measured Horizontal Dual Linear-Gradient Connectors ─────────────────── */
.qmt-stepper__connector {
  position: absolute;
  height: 2px;
  z-index: 0;
  pointer-events: none;
  transition: background 0.2s ease;
}

/* ── Step Column: Always Centered (Circle Aligned Directly Above Text) ───── */
.qmt-stepper__item {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 0 0 auto;
}

.qmt-stepper__item :deep(.qmt-tooltip-target-wrapper) {
  z-index: 1;
}

/* Keep right-edge tooltip cleanly inside viewport */
.qmt-stepper__item.is-last :deep(.qmt-tooltip-bubble--top) {
  left: auto;
  right: 0;
  transform: none;
}

.qmt-stepper__item.is-last :deep(.qmt-tooltip-bubble--top .qmt-tooltip-arrow) {
  left: auto;
  right: 52px;
  transform: none;
}

/* ── Trigger (Transparent — Focused Circle + Label Hover Only) ───────────── */
.qmt-stepper__trigger {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  border: none;
  background: transparent;
  font-family: inherit;
  padding: 4px 2px 6px;
  box-sizing: border-box;
  outline: none;
}

.qmt-stepper--interactive .qmt-stepper__trigger {
  gap: 8px;
  cursor: pointer;
}

.qmt-stepper--compact .qmt-stepper__trigger {
  gap: 6px;
  padding: 0;
}

.qmt-stepper--interactive .qmt-stepper__item.is-locked .qmt-stepper__trigger {
  cursor: not-allowed;
}

/* ── Refined 34px Circular Markers (Harmonized with ApprovalWorkflowRail) ── */
.qmt-stepper__circle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  flex-shrink: 0;
  box-sizing: border-box;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.qmt-stepper--interactive .qmt-stepper__circle {
  width: 34px;
  height: 34px;
}

.qmt-stepper--compact .qmt-stepper__circle {
  width: 24px;
  height: 24px;
}

.qmt-stepper__mini-num {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  line-height: 1;
}

.qmt-stepper__item.is-done .qmt-stepper__circle {
  background-color: var(--color-brand-blue-primary, #0b529c);
}

.qmt-stepper__item.is-active .qmt-stepper__circle {
  background-color: var(--color-warning-500, #fe9a00);
}

.qmt-stepper--compact .qmt-stepper__item.is-active .qmt-stepper__circle {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1.5px solid var(--alias-color-border-brand, #83bff6);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.qmt-stepper__item.is-error .qmt-stepper__circle {
  background-color: var(--alias-color-background-error-strong, #e7000b);
}

.qmt-stepper__item.is-queued .qmt-stepper__circle {
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
}

.qmt-stepper--compact .qmt-stepper__item.is-queued .qmt-stepper__circle {
  background-color: var(--alias-color-background-secondary, #f5f5f5);
  border: 1.5px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--alias-color-text-disabled, #a1a1a1);
}

.qmt-stepper__icon-white {
  color: var(--alias-color-text-inverse, #ffffff);
}

.qmt-stepper__icon-muted {
  color: var(--alias-color-text-tertiary, #737373);
}

/* ── Focused Circle + Text Bump Hover (No Section Highlight Box) ─────────── */
.qmt-stepper--interactive .qmt-stepper__item:not(.is-locked) .qmt-stepper__trigger:hover .qmt-stepper__circle,
.qmt-stepper--interactive .qmt-stepper__item:not(.is-locked) .qmt-stepper__trigger:focus-visible .qmt-stepper__circle {
  transform: scale(1.12) translateY(-1px);
}

.qmt-stepper--interactive .qmt-stepper__item.is-done .qmt-stepper__trigger:hover .qmt-stepper__circle,
.qmt-stepper--interactive .qmt-stepper__item.is-done .qmt-stepper__trigger:focus-visible .qmt-stepper__circle {
  box-shadow: 0 0 0 4px rgba(11, 82, 156, 0.16);
}

.qmt-stepper--interactive .qmt-stepper__item.is-active .qmt-stepper__trigger:hover .qmt-stepper__circle,
.qmt-stepper--interactive .qmt-stepper__item.is-active .qmt-stepper__trigger:focus-visible .qmt-stepper__circle {
  box-shadow: 0 0 0 4px rgba(254, 154, 0, 0.24);
}

.qmt-stepper--interactive .qmt-stepper__item.is-error .qmt-stepper__trigger:hover .qmt-stepper__circle,
.qmt-stepper--interactive .qmt-stepper__item.is-error .qmt-stepper__trigger:focus-visible .qmt-stepper__circle {
  box-shadow: 0 0 0 4px rgba(231, 0, 11, 0.18);
}

.qmt-stepper--interactive .qmt-stepper__item:not(.is-locked) .qmt-stepper__trigger:hover .qmt-stepper__text,
.qmt-stepper--interactive .qmt-stepper__item:not(.is-locked) .qmt-stepper__trigger:focus-visible .qmt-stepper__text {
  transform: translateY(-1px) scale(1.04);
}

/* ── Selected (Currently Inspected) Circle Focus Ring ────────────────────── */
.qmt-stepper--interactive .qmt-stepper__item.is-selected.is-done .qmt-stepper__circle {
  box-shadow: 0 0 0 4px rgba(11, 82, 156, 0.22);
}

.qmt-stepper--interactive .qmt-stepper__item.is-selected.is-active .qmt-stepper__circle {
  box-shadow: 0 0 0 4px rgba(254, 154, 0, 0.28);
}

.qmt-stepper--interactive .qmt-stepper__item.is-selected.is-error .qmt-stepper__circle {
  box-shadow: 0 0 0 4px rgba(231, 0, 11, 0.22);
}

/* ── Centered Labels & Subtle Active Bar ─────────────────────────────────── */
.qmt-stepper__text {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 0;
  transition: transform 0.18s ease;
}

.qmt-stepper__label {
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  transition: color 0.15s ease;
}

.qmt-stepper--compact .qmt-stepper__label {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 1.3;
}

.qmt-stepper--compact .qmt-stepper__item.is-active .qmt-stepper__label {
  color: var(--alias-color-brand-primary, #0b529c);
}

.qmt-stepper--compact .qmt-stepper__sub {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 1.3;
}

.qmt-stepper--interactive .qmt-stepper__label {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.3;
}

.qmt-stepper__item.is-done .qmt-stepper__label {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
}

.qmt-stepper__item.is-active .qmt-stepper__label {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 600;
}

.qmt-stepper__item.is-selected.is-done .qmt-stepper__label {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
}

.qmt-stepper__item.is-selected.is-active .qmt-stepper__label {
  color: var(--alias-color-icon-warning, #e17100);
  font-weight: 600;
}

.qmt-stepper__item.is-error .qmt-stepper__label {
  color: var(--alias-color-icon-error, #e7000b);
  font-weight: 600;
}

.qmt-stepper__item.is-queued .qmt-stepper__label {
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

.qmt-stepper__sub {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 1.3;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
}

.qmt-stepper__item.is-queued .qmt-stepper__sub {
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

.qmt-stepper__active-bar {
  width: 24px;
  height: 2.5px;
  border-radius: 9999px;
  margin-top: 2px;
  background-color: var(--color-brand-blue-primary, #0b529c);
}

.qmt-stepper__item.is-active .qmt-stepper__active-bar {
  background-color: var(--color-warning-500, #fe9a00);
}

.qmt-stepper__item.is-error .qmt-stepper__active-bar {
  background-color: var(--color-error-500, #e7000b);
}

@media (max-width: 820px) {
  .qmt-stepper--interactive {
    overflow-x: auto;
    min-width: 640px;
    padding-bottom: 4px;
  }
}
</style>
