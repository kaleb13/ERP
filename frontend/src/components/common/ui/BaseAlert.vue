<!--
  Authoritative QMT Alert Banner Component (Figma 10777:60848 / 10777:61788)
  ==========================================================================
  WHEN TO USE:
  - Persistent in-context page banners for operational warnings, compliance flags,
    policy mandates, maintenance notices, or inline validation summaries.
  - Supports Type: 'subtle' (tinted surface) | 'outline' (white surface + semantic border)
    and Status: 'default' | 'info' | 'success' | 'warning' | 'error'.
  - Supports optional #title-badge, #badges, #actions, and right-aligned #button
    (matching Figma `Show Button#11052:0`) slots.

  WHEN NOT TO USE:
  - DO NOT use for temporary feedback/confirmation messages (use useToast() / BaseToaster).
-->
<script setup lang="ts">
import { computed } from 'vue';
import { Info, CheckCircle2, AlertTriangle, AlertCircle, X } from 'lucide-vue-next';

export type AlertType = 'subtle' | 'outline';
export type AlertStatus = 'default' | 'info' | 'success' | 'warning' | 'error';

const props = withDefaults(
  defineProps<{
    type?: AlertType;
    status?: AlertStatus;
    title?: string;
    description?: string;
    showIcon?: boolean;
    closable?: boolean;
  }>(),
  {
    type: 'subtle',
    status: 'default',
    title: '',
    description: '',
    showIcon: true,
    closable: false
  }
);

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const defaultIconComponent = computed(() => {
  switch (props.status) {
    case 'success':
      return CheckCircle2;
    case 'warning':
      return AlertTriangle;
    case 'error':
      return AlertCircle;
    default:
      return Info;
  }
});
</script>

<template>
  <div
    class="qmt-alert"
    :class="[`qmt-alert--type-${type}`, `qmt-alert--status-${status}`]"
    role="alert"
  >
    <div v-if="showIcon" class="qmt-alert__icon" aria-hidden="true">
      <slot name="icon">
        <component :is="defaultIconComponent" :size="20" />
      </slot>
    </div>

    <div class="qmt-alert__content">
      <div v-if="title || description || $slots.title || $slots.default" class="qmt-alert__text">
        <div v-if="title || $slots.title" class="qmt-alert__title-row">
          <span class="qmt-alert__title">
            <slot name="title">{{ title }}</slot>
          </span>
          <slot name="title-badge" />
        </div>
        <p v-if="description || $slots.default" class="qmt-alert__description">
          <slot>{{ description }}</slot>
        </p>
      </div>

      <div v-if="$slots.badges" class="qmt-alert__badges">
        <slot name="badges" />
      </div>

      <div v-if="$slots.actions" class="qmt-alert__actions">
        <slot name="actions" />
      </div>
    </div>

    <div v-if="$slots.button" class="qmt-alert__trailing-button">
      <slot name="button" />
    </div>

    <button
      v-if="closable"
      type="button"
      class="qmt-alert__close"
      aria-label="Dismiss alert"
      @click="emit('close')"
    >
      <X :size="16" />
    </button>
  </div>
</template>

<style scoped>
.qmt-alert {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  background-color: var(--alias-color-background-hover, #f5f5f5);
  box-sizing: border-box;
}

/* Inside colored alerts, currency prefixes adopt the alert's semantic text color instead of tertiary gray. */
.qmt-alert--status-info,
.qmt-alert--status-success,
.qmt-alert--status-warning,
.qmt-alert--status-error {
  --qmt-money-currency-color: inherit;
  --qmt-money-currency-opacity: 0.82;
}

.qmt-alert__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 1px;
}

.qmt-alert__content {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
  min-width: 0;
}

.qmt-alert__text {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.qmt-alert__title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

/* The info badge shares the info banner's exact surface, so here it steps one shade darker, as warning does. */
.qmt-alert--status-info {
  --qmt-badge-blue-bg: var(--primitive-color-sky-100, #dff2fe);
}

:global([data-theme='dark'] .qmt-alert--status-info) {
  --qmt-badge-blue-bg: var(--primitive-color-sky-900, #024a70);
}

.qmt-alert__title {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-line-height-sm, 18px);
  font-weight: 600;
}

.qmt-alert__description {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-line-height-sm, 18px);
  font-weight: 400;
}

.qmt-alert__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.qmt-alert__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.qmt-alert__trailing-button {
  display: inline-flex;
  align-items: center;
  align-self: center;
  flex-shrink: 0;
  margin-left: 4px;
}

.qmt-alert__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  flex-shrink: 0;
}

.qmt-alert__close:hover {
  background-color: var(--alias-color-background-hover, rgba(0, 0, 0, 0.05));
  color: var(--alias-color-text-secondary, #404040);
}

/* ─── Subtle Variants (Figma 10777:60849 - 10777:60917) ─── */
.qmt-alert--type-subtle.qmt-alert--status-default {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}
.qmt-alert--type-subtle.qmt-alert--status-default .qmt-alert__icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
}
.qmt-alert--type-subtle.qmt-alert--status-default .qmt-alert__title,
.qmt-alert--type-subtle.qmt-alert--status-default .qmt-alert__description {
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-alert--type-subtle.qmt-alert--status-info {
  background-color: var(--alias-color-background-info-surface, #f0f9ff);
  border-color: var(--alias-color-border-info, #74d4ff);
}
.qmt-alert--type-subtle.qmt-alert--status-info .qmt-alert__icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
}
.qmt-alert--type-subtle.qmt-alert--status-info .qmt-alert__title,
.qmt-alert--type-subtle.qmt-alert--status-info .qmt-alert__description {
  color: var(--alias-color-text-info, #0069a8);
}

.qmt-alert--type-subtle.qmt-alert--status-success {
  background-color: var(--alias-color-background-success-surface, #ecfdf5);
  border-color: var(--alias-color-border-success, #5ee9b5);
}
.qmt-alert--type-subtle.qmt-alert--status-success .qmt-alert__icon {
  color: var(--alias-color-icon-success, #009966);
}
.qmt-alert--type-subtle.qmt-alert--status-success .qmt-alert__title,
.qmt-alert--type-subtle.qmt-alert--status-success .qmt-alert__description {
  color: var(--alias-color-text-success, #007a55);
}

.qmt-alert--type-subtle.qmt-alert--status-warning {
  background-color: var(--alias-color-background-warning-surface, #fffbeb);
  border-color: var(--alias-color-border-warning, #ffd230);
}
.qmt-alert--type-subtle.qmt-alert--status-warning .qmt-alert__icon {
  color: var(--alias-color-icon-warning, #e17100);
}
.qmt-alert--type-subtle.qmt-alert--status-warning .qmt-alert__title,
.qmt-alert--type-subtle.qmt-alert--status-warning .qmt-alert__description {
  color: var(--alias-color-text-warning, #bb4d00);
}

.qmt-alert--type-subtle.qmt-alert--status-error {
  background-color: var(--alias-color-background-error-surface, #fef2f2);
  border-color: var(--alias-color-border-error, #ffa2a2);
}
.qmt-alert--type-subtle.qmt-alert--status-error .qmt-alert__icon {
  color: var(--alias-color-icon-error, #e7000b);
}
.qmt-alert--type-subtle.qmt-alert--status-error .qmt-alert__title,
.qmt-alert--type-subtle.qmt-alert--status-error .qmt-alert__description {
  color: var(--alias-color-text-error, #c10007);
}

/* ─── Outline Variants (Figma 10777:60934 - 10777:61006) ─── */
.qmt-alert--type-outline {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}
.qmt-alert--type-outline .qmt-alert__title,
.qmt-alert--type-outline .qmt-alert__description {
  color: var(--alias-color-text-secondary, #404040);
}
.qmt-alert--type-outline.qmt-alert--status-default {
  border-color: var(--alias-color-border-subtle, #e5e5e5);
}
.qmt-alert--type-outline.qmt-alert--status-default .qmt-alert__icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
}
.qmt-alert--type-outline.qmt-alert--status-info {
  border-color: var(--alias-color-border-info-strong, #00a6f4);
}
.qmt-alert--type-outline.qmt-alert--status-info .qmt-alert__icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
}
.qmt-alert--type-outline.qmt-alert--status-success {
  border-color: var(--alias-color-border-success, #5ee9b5);
}
.qmt-alert--type-outline.qmt-alert--status-success .qmt-alert__icon {
  color: var(--alias-color-icon-success, #009966);
}
.qmt-alert--type-outline.qmt-alert--status-warning {
  border-color: var(--alias-color-border-warning, #ffd230);
}
.qmt-alert--type-outline.qmt-alert--status-warning .qmt-alert__icon {
  color: var(--alias-color-icon-warning, #e17100);
}
.qmt-alert--type-outline.qmt-alert--status-error {
  border-color: var(--alias-color-border-error, #ffa2a2);
}
.qmt-alert--type-outline.qmt-alert--status-error .qmt-alert__icon {
  color: var(--alias-color-icon-error, #e7000b);
}
</style>
