<!--
  Authoritative QMT AppButton Component (Figma 4503:1152)
  ============================================================
  Wrapper around `BaseButton.vue` exposing the exact same props and slots.
  Both `BaseButton` and `AppButton` are valid in views; `BaseButton` is the canonical base implementation.
-->
<script setup lang="ts">
import BaseButton, { type ButtonDotColor, type ButtonSize, type ButtonVariant } from './BaseButton.vue';
import type { BadgeColor } from './BaseBadge.vue';

interface Props {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
  dot?: boolean;
  dotColor?: ButtonDotColor;
  loading?: boolean;
  active?: boolean;
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  title?: string;
  badge?: number | string;
  badgeColor?: BadgeColor;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'primary',
  size: 'md',
  iconOnly: false,
  dot: false,
  dotColor: 'current',
  loading: false,
  active: false,
  disabled: false,
  type: 'button',
  title: undefined,
  badge: undefined,
  badgeColor: undefined
});

const emit = defineEmits<{
  (e: 'click', event: MouseEvent): void;
}>();
</script>

<template>
  <BaseButton
    :variant="props.variant"
    :size="props.size"
    :icon-only="props.iconOnly"
    :dot="props.dot"
    :dot-color="props.dotColor"
    :loading="props.loading"
    :active="props.active"
    :disabled="props.disabled"
    :type="props.type"
    :title="props.title"
    :badge="props.badge"
    :badge-color="props.badgeColor"
    @click="(e) => emit('click', e)"
  >
    <template #icon-left><slot name="icon-left" /></template>
    <slot />
    <template #icon-right><slot name="icon-right" /></template>
  </BaseButton>
</template>
