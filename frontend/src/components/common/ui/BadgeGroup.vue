<!--
  Authoritative QMT BadgeGroup Component (Figma 5221:28673)
  ==============================================================
  WHEN TO USE (SCENARIOS & PLACES):
  - Compound notifications and longer informational badges across the platform:
    e.g., System notices, feature announcements, live metric highlights, sync summaries,
    and inventory notices (e.g. `StockSummary.vue`).
  - Houses an inner `BaseBadge` pill, descriptive message text, and an optional action arrow (`ArrowRight`).
  - Can be interactive (`clickable: true` or `:to="..."`).

  WHEN NOT TO USE:
  - DO NOT use for standard single-status table cells or state indicators (use `BaseBadge.vue` instead).
  - DO NOT use as form input labels or breadcrumb badges.
-->
<script setup lang="ts">
import { computed } from 'vue';
import { ArrowRight } from 'lucide-vue-next';
import BaseBadge, { type BadgeColor } from './BaseBadge.vue';

export type BadgeGroupPosition = 'leading' | 'trailing';
export type BadgeGroupType = 'pill-color' | 'modern';
export type BadgeGroupSize = 'md' | 'lg';

const props = withDefaults(
  defineProps<{
    /** Position of the embedded badge tag ('leading' or 'trailing') */
    badgePosition?: BadgeGroupPosition;
    /** Text for the inner badge pill */
    badgeLabel?: string;
    /** Message text shown beside the badge */
    message?: string;
    /** Color scheme corresponding to QMT Badge tokens */
    color?: BadgeColor;
    /** Style variant: 'pill-color' (default) or 'modern' (with subtle shadow) */
    type?: BadgeGroupType;
    /** Size: 'md' (30px height) or 'lg' (32px height) */
    size?: BadgeGroupSize;
    /** Show trailing action arrow */
    arrow?: boolean;
    /** Optional router link target */
    to?: string | object;
    /** Clickable interactive mode */
    clickable?: boolean;
    /** Optional status dot on inner badge */
    dot?: boolean;
  }>(),
  {
    badgePosition: 'leading',
    badgeLabel: '',
    message: '',
    color: 'gray',
    type: 'pill-color',
    size: 'md',
    arrow: true,
    to: undefined,
    clickable: false,
    dot: false
  }
);

const emit = defineEmits<{
  (e: 'click', event: MouseEvent): void;
}>();

const resolvedColor = computed(() => (props.color === 'brand' ? 'primary' : props.color));

const rootTag = computed(() => {
  if (props.to) return 'router-link';
  if (props.clickable) return 'button';
  return 'div';
});

const isInteractive = computed(() => Boolean(props.to || props.clickable));

const groupClasses = computed(() => [
  'qmt-badge-group',
  `qmt-badge-group--size-${props.size}`,
  `qmt-badge-group--color-${resolvedColor.value}`,
  `qmt-badge-group--type-${props.type}`,
  `qmt-badge-group--pos-${props.badgePosition}`,
  {
    'is-interactive': isInteractive.value
  }
]);

const handleClick = (e: MouseEvent) => {
  if (isInteractive.value) {
    emit('click', e);
  }
};
</script>

<template>
  <component
    :is="rootTag"
    :to="to"
    :class="groupClasses"
    :type="rootTag === 'button' ? 'button' : undefined"
    @click="handleClick"
  >
    <!-- LEADING BADGE (Figma Node 5221:28673 Standard) -->
    <template v-if="badgePosition === 'leading'">
      <BaseBadge
        v-if="badgeLabel || $slots.badge"
        size="sm"
        type="pill-color"
        :color="color"
        :dot="dot || type === 'modern'"
        class="qmt-badge-group__inner-badge"
      >
        <slot name="badge">{{ badgeLabel }}</slot>
      </BaseBadge>

      <span class="qmt-badge-group__message">
        <slot>{{ message }}</slot>
      </span>

      <span v-if="arrow" class="qmt-badge-group__arrow" aria-hidden="true">
        <slot name="arrow">
          <ArrowRight :size="14" />
        </slot>
      </span>
    </template>

    <!-- TRAILING BADGE -->
    <template v-else>
      <span class="qmt-badge-group__message">
        <slot>{{ message }}</slot>
      </span>

      <BaseBadge
        v-if="badgeLabel || $slots.badge"
        size="sm"
        type="pill-color"
        :color="color"
        :dot="dot || type === 'modern'"
        class="qmt-badge-group__inner-badge"
      >
        <slot name="badge">{{ badgeLabel }}</slot>
        <template v-if="arrow" #icon-right>
          <ArrowRight :size="12" />
        </template>
      </BaseBadge>
    </template>
  </component>
</template>

<style scoped>
/* ════════════════════════════════════════════════════════════════════════════ */
/* QMT BADGE GROUP (Figma Node 5221:28673 / Symbol 5221:3640)                   */
/* ════════════════════════════════════════════════════════════════════════════ */
.qmt-badge-group {
  display: inline-flex;
  align-items: center;
  border-radius: 9999px;
  box-sizing: border-box;
  text-decoration: none;
  font-family: inherit;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-secondary, #404040);
  transition: all 0.15s ease-in-out;
  cursor: default;
  user-select: none;
}

.qmt-badge-group.is-interactive {
  cursor: pointer;
}

/* Sizes (Figma Node 5221:28673) */
.qmt-badge-group--size-md {
  height: 30px;
  padding: 4px 8px 4px 4px;
  gap: 8px;
}

.qmt-badge-group--size-lg {
  height: 32px;
  padding: 4px 10px 4px 4px;
  gap: 10px;
}

.qmt-badge-group--pos-trailing.qmt-badge-group--size-md {
  padding: 4px 4px 4px 8px;
}

.qmt-badge-group--pos-trailing.qmt-badge-group--size-lg {
  padding: 4px 4px 4px 10px;
}

/* Inner Badge Base (Figma Node 5221:28673: Always a 100% fully rounded pill 9999px) */
.qmt-badge-group__inner-badge,
:deep(.qmt-badge-group__inner-badge) {
  flex-shrink: 0;
  border-radius: 9999px !important;
}

/* Message Text */
.qmt-badge-group__message {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: var(--qmt-line-height-xs, 16px);
  font-weight: 500;
  white-space: nowrap;
}

/* Action Arrow */
.qmt-badge-group__arrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: transform 0.15s ease, color 0.15s ease;
}

.qmt-badge-group.is-interactive:hover .qmt-badge-group__arrow {
  transform: translateX(2px);
}

/* ─── Color Themes: Pill Color (Type = 'pill-color') ─── */
/* Figma Node 5221:28673: Inner pill is solid #FFFFFF with 1px semantic colored outline matching outer border (no drop shadow) */
.qmt-badge-group--type-pill-color :deep(.qmt-badge-group__inner-badge) {
  background-color: var(--alias-color-background-surface-elevated, #ffffff) !important;
  box-shadow: none;
  border-width: 1px !important;
  border-style: solid !important;
  border-radius: 9999px !important;
}

/* Gray (5221:3560) */
.qmt-badge-group--color-gray {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-subtle, #e5e5e5);
}
.qmt-badge-group--color-gray.is-interactive:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}
.qmt-badge-group--color-gray .qmt-badge-group__message {
  color: var(--alias-color-text-secondary, #404040);
}
.qmt-badge-group--color-gray .qmt-badge-group__arrow {
  color: var(--alias-color-text-tertiary, #737373);
}
.qmt-badge-group--type-pill-color.qmt-badge-group--color-gray :deep(.qmt-badge-group__inner-badge) {
  color: var(--alias-color-text-secondary, #404040) !important;
  border-color: var(--alias-color-border-subtle, #e5e5e5) !important;
}

/* Primary / Brand Blue (5221:3580) */
.qmt-badge-group--color-primary,
.qmt-badge-group--color-brand {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border-color: var(--alias-color-border-brand-subtle, #bddbfa);
}
.qmt-badge-group--color-primary.is-interactive:hover,
.qmt-badge-group--color-brand.is-interactive:hover {
  background-color: var(--alias-color-background-brand-blue-subtle, #e1eefd);
  border-color: var(--alias-color-border-brand, #83bff6);
}
.qmt-badge-group--color-primary .qmt-badge-group__message,
.qmt-badge-group--color-brand .qmt-badge-group__message {
  color: var(--alias-color-text-brand-primary, #0b529c);
}
.qmt-badge-group--color-primary .qmt-badge-group__arrow,
.qmt-badge-group--color-brand .qmt-badge-group__arrow {
  color: var(--alias-color-text-brand-primary, #0b529c);
}
.qmt-badge-group--type-pill-color.qmt-badge-group--color-primary :deep(.qmt-badge-group__inner-badge),
.qmt-badge-group--type-pill-color.qmt-badge-group--color-brand :deep(.qmt-badge-group__inner-badge) {
  color: var(--alias-color-text-brand-primary, #0b529c) !important;
  border-color: var(--alias-color-border-brand-subtle, #bddbfa) !important;
}

/* Success Green (5221:3640) */
.qmt-badge-group--color-success {
  background-color: var(--alias-color-background-success-surface, #ecfdf5);
  border-color: var(--alias-color-border-success, #5ee9b5);
}
.qmt-badge-group--color-success.is-interactive:hover {
  background-color: var(--alias-color-background-success-subtle, #d0fae5);
  border-color: var(--alias-color-border-success-strong, #00bc7d);
}
.qmt-badge-group--color-success .qmt-badge-group__message {
  color: var(--alias-color-text-success, #007a55);
}
.qmt-badge-group--color-success .qmt-badge-group__arrow {
  color: var(--alias-color-icon-success, #009966);
}
.qmt-badge-group--type-pill-color.qmt-badge-group--color-success :deep(.qmt-badge-group__inner-badge) {
  color: var(--alias-color-text-success, #007a55) !important;
  border-color: var(--alias-color-border-success, #5ee9b5) !important;
}

/* Warning Amber (5221:3620) */
.qmt-badge-group--color-warning {
  background-color: var(--alias-color-background-warning-surface, #fffbeb);
  border-color: var(--alias-color-border-warning, #ffd230);
}
.qmt-badge-group--color-warning.is-interactive:hover {
  background-color: var(--alias-color-background-warning-subtle, #fef3c6);
  border-color: var(--alias-color-border-warning, #ffd230);
}
.qmt-badge-group--color-warning .qmt-badge-group__message {
  color: var(--alias-color-text-warning, #bb4d00);
}
.qmt-badge-group--color-warning .qmt-badge-group__arrow {
  color: var(--alias-color-text-warning, #bb4d00);
}
.qmt-badge-group--type-pill-color.qmt-badge-group--color-warning :deep(.qmt-badge-group__inner-badge) {
  color: var(--alias-color-text-warning, #bb4d00) !important;
  border-color: var(--alias-color-border-warning, #ffd230) !important;
}

/* Error Red (5221:3600) */
.qmt-badge-group--color-error {
  background-color: var(--alias-color-background-error-surface, #fef2f2);
  border-color: var(--alias-color-border-error, #ffa2a2);
}
.qmt-badge-group--color-error.is-interactive:hover {
  background-color: var(--alias-color-background-error-subtle, #ffe2e2);
  border-color: var(--alias-color-border-error-strong, #fb2c36);
}
.qmt-badge-group--color-error .qmt-badge-group__message {
  color: var(--alias-color-text-error, #c10007);
}
.qmt-badge-group--color-error .qmt-badge-group__arrow {
  color: var(--alias-color-icon-error, #e7000b);
}
.qmt-badge-group--type-pill-color.qmt-badge-group--color-error :deep(.qmt-badge-group__inner-badge) {
  color: var(--alias-color-text-error, #c10007) !important;
  border-color: var(--alias-color-border-error, #ffa2a2) !important;
}

/* ─── Modern Variant (Figma 5221:3660 - 5221:3794, 5221:28413) ─── */
.qmt-badge-group--type-modern {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-color: var(--alias-color-border-primary, #d4d4d4);
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.05);
}
.qmt-badge-group--type-modern.is-interactive:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}
.qmt-badge-group--type-modern .qmt-badge-group__message {
  color: var(--alias-color-text-secondary, #404040);
}
.qmt-badge-group--type-modern .qmt-badge-group__arrow {
  color: var(--alias-color-text-tertiary, #737373);
}
.qmt-badge-group--type-modern :deep(.qmt-badge-group__inner-badge) {
  background-color: var(--alias-color-background-surface-elevated, #ffffff) !important;
  border: 1px solid var(--alias-color-border-primary, #d4d4d4) !important;
  color: var(--alias-color-text-secondary, #404040) !important;
  border-radius: 9999px !important;
}
</style>
