<!--
  Authoritative QMT BaseCollapsible Component
  ===========================================
  Reusable collapsible card / accordion section aligned 100% with QMT semantic light & dark tokens.
  - Supports both page-level collapsible cards (surface="card", default) and nested drawer
    collapsible sections (surface="subtle" or "card").
  - Supports `flush` body mode for edge-to-edge tables (e.g. Compliance Matrix below Card 3).
  - Chevron aligns consistently (`chevronPosition="inline"` left-aligned after title, or `"right"`).
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import { ChevronDown, ChevronRight } from 'lucide-vue-next';

interface Props {
  modelValue?: boolean;
  defaultOpen?: boolean;
  title: string;
  subtitle?: string;
  surface?: 'card' | 'subtle';
  chevronPosition?: 'inline' | 'right';
  flush?: boolean;
  radius?: 'md' | 'lg';
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  defaultOpen: false,
  subtitle: '',
  surface: 'card',
  chevronPosition: 'inline',
  flush: false,
  radius: 'lg'
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'toggle', value: boolean): void;
}>();

const internalOpen = ref(props.defaultOpen);

const isOpen = computed({
  get: () => (props.modelValue !== undefined ? props.modelValue : internalOpen.value),
  set: (val: boolean) => {
    internalOpen.value = val;
    emit('update:modelValue', val);
    emit('toggle', val);
  }
});

const toggle = () => {
  isOpen.value = !isOpen.value;
};
</script>

<template>
  <div
    class="qmt-collapsible"
    :class="[
      `qmt-collapsible--${props.surface}`,
      `qmt-collapsible--radius-${props.radius}`,
      { 'is-open': isOpen }
    ]"
  >
    <button
      type="button"
      class="qmt-collapsible__header"
      :class="{
        'is-open': isOpen,
        'qmt-collapsible__header--right': props.chevronPosition === 'right'
      }"
      :aria-expanded="isOpen"
      @click="toggle"
    >
      <div class="qmt-collapsible__title-wrap">
        <span class="qmt-collapsible__title">{{ props.title }}</span>
        <ChevronDown
          v-if="props.chevronPosition === 'inline' && isOpen"
          :size="16"
          class="qmt-collapsible__chevron"
        />
        <ChevronRight
          v-else-if="props.chevronPosition === 'inline'"
          :size="16"
          class="qmt-collapsible__chevron"
        />
        <span v-if="props.subtitle" class="qmt-collapsible__subtitle">{{ props.subtitle }}</span>
      </div>

      <div v-if="$slots['header-right'] || props.chevronPosition === 'right'" class="qmt-collapsible__right">
        <slot name="header-right" />
        <ChevronDown
          v-if="props.chevronPosition === 'right' && isOpen"
          :size="16"
          class="qmt-collapsible__chevron"
        />
        <ChevronRight
          v-else-if="props.chevronPosition === 'right'"
          :size="16"
          class="qmt-collapsible__chevron"
        />
      </div>
    </button>

    <div
      v-if="isOpen"
      class="qmt-collapsible__body"
      :class="{ 'qmt-collapsible__body--flush': props.flush }"
    >
      <slot />
    </div>
  </div>
</template>

<style scoped>
.qmt-collapsible {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  overflow: hidden;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.qmt-collapsible--card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.qmt-collapsible--subtle {
  background-color: transparent;
}

.qmt-collapsible--radius-md {
  border-radius: var(--alias-radius-xl, 12px);
}

.qmt-collapsible--radius-lg {
  border-radius: var(--alias-radius-2xl, 16px);
}

.qmt-collapsible__header {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 20px;
  border: none;
  background: transparent;
  cursor: pointer;
  text-align: left;
  font-family: inherit;
  transition: background-color 0.15s ease;
}

.qmt-collapsible--card .qmt-collapsible__header {
  padding: 16px 24px;
}

.qmt-collapsible__header:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.qmt-collapsible__header.is-open {
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.qmt-collapsible__title-wrap {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}

.qmt-collapsible__title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-collapsible__subtitle {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
}

.qmt-collapsible__right {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.qmt-collapsible__chevron {
  color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.qmt-collapsible__body {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.qmt-collapsible--card .qmt-collapsible__body {
  padding: 20px 24px;
}

.qmt-collapsible__body--flush {
  padding: 0 !important;
  gap: 0;
}
</style>
