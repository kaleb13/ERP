<!--
  ProblemChecklist
  ================
  The list of things to fix after a failed Save or Submit. It floats bottom-right, above the
  help button. Each problem is a link to its input; a fixed one is struck through with a check.
  Pair it with `useProblemChecklist()`, which reviews the form again as the user edits.
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import { AlertCircle, Check, CheckCircle2, ChevronDown, ChevronRight, ChevronUp, X } from 'lucide-vue-next';
import BaseButton from '../ui/BaseButton.vue';

interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

const props = withDefaults(
  defineProps<{
    items: ChecklistItem[];
    /** Label of the button shown once everything is fixed; it repeats the action that failed. */
    actionLabel?: string;
  }>(),
  { actionLabel: 'Submit' }
);

const emit = defineEmits<{
  (e: 'select', id: string): void;
  (e: 'action'): void;
  (e: 'close'): void;
}>();

const isCollapsed = ref(false);
const fixedCount = computed(() => props.items.filter((i) => i.done).length);
const allFixed = computed(() => props.items.length > 0 && fixedCount.value === props.items.length);

const title = computed(() => {
  if (allFixed.value) return 'All Fixed';
  const left = props.items.length - fixedCount.value;
  return `${left} ${left === 1 ? 'Problem' : 'Problems'} to Fix`;
});
</script>

<template>
  <section class="problem-checklist" :class="{ 'is-fixed': allFixed }" aria-label="Problems to fix">
    <header class="problem-checklist__header">
      <button
        type="button"
        class="problem-checklist__toggle"
        :aria-expanded="!isCollapsed"
        @click="isCollapsed = !isCollapsed"
      >
        <CheckCircle2 v-if="allFixed" :size="16" class="problem-checklist__state-icon" />
        <AlertCircle v-else :size="16" class="problem-checklist__state-icon" />
        <span class="problem-checklist__title">{{ title }}</span>
        <span v-if="fixedCount > 0 && !allFixed" class="problem-checklist__progress">
          {{ fixedCount }} of {{ items.length }} fixed
        </span>
        <ChevronUp v-if="isCollapsed" :size="16" class="problem-checklist__chevron" />
        <ChevronDown v-else :size="16" class="problem-checklist__chevron" />
      </button>
      <button type="button" class="problem-checklist__close" aria-label="Close" @click="emit('close')">
        <X :size="16" />
      </button>
    </header>

    <div v-if="!isCollapsed" class="problem-checklist__body">
      <ul class="problem-checklist__list">
        <li v-for="item in items" :key="item.id">
          <button
            type="button"
            class="problem-checklist__item"
            :class="{ 'is-done': item.done }"
            :disabled="item.done"
            @click="emit('select', item.id)"
          >
            <span class="problem-checklist__text">{{ item.text }}</span>
            <Check v-if="item.done" :size="14" class="problem-checklist__check" aria-label="Fixed" />
            <ChevronRight v-else :size="14" class="problem-checklist__go" aria-hidden="true" />
          </button>
        </li>
      </ul>

      <div v-if="allFixed" class="problem-checklist__footer">
        <span class="problem-checklist__done-text">Everything is fixed. You can continue now.</span>
        <BaseButton type="button" variant="primary" size="sm" @click="emit('action')">
          {{ actionLabel }}
        </BaseButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Sits above the floating help button (22px + 42px + 12px gap) */
.problem-checklist {
  position: fixed;
  right: 22px;
  bottom: 76px;
  z-index: 940;
  width: 340px;
  max-width: calc(100vw - 44px);
  max-height: min(60vh, 440px);
  display: flex;
  flex-direction: column;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-xl, 12px);
  box-shadow:
    0 12px 28px -6px rgba(10, 13, 18, 0.16),
    0 4px 8px -2px rgba(10, 13, 18, 0.06);
  font-family: var(--qmt-font-family-sans);
  overflow: hidden;
}

.problem-checklist__header {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 8px 6px 4px;
  background-color: var(--alias-color-background-primary, #fafafa);
}

.problem-checklist__toggle {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border: none;
  border-radius: var(--alias-radius-md, 8px);
  background: transparent;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

.problem-checklist__state-icon {
  flex-shrink: 0;
  color: var(--alias-color-icon-error, #e7000b);
}

.is-fixed .problem-checklist__state-icon {
  color: var(--alias-color-icon-success, #009966);
}

.problem-checklist__title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.problem-checklist__progress {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.problem-checklist__chevron {
  margin-left: auto;
  flex-shrink: 0;
  color: var(--alias-color-icon-tertiary, #737373);
}

.problem-checklist__close {
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: var(--alias-radius-md, 8px);
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
}

.problem-checklist__toggle:hover,
.problem-checklist__close:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.problem-checklist__body {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.problem-checklist__list {
  list-style: none;
  margin: 0;
  padding: 6px;
  overflow-y: auto;
}

.problem-checklist__item {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border: none;
  border-radius: var(--alias-radius-md, 8px);
  background: transparent;
  font-family: inherit;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--alias-color-text-secondary, #404040);
  text-align: left;
  cursor: pointer;
}

.problem-checklist__item:hover:not(:disabled) {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.problem-checklist__item:focus-visible,
.problem-checklist__toggle:focus-visible,
.problem-checklist__close:focus-visible {
  outline: 2px solid var(--alias-color-border-brand, #83bff6);
  outline-offset: -2px;
}

.problem-checklist__text {
  flex: 1;
  min-width: 0;
}

.problem-checklist__item.is-done {
  cursor: default;
  color: var(--alias-color-text-tertiary, #737373);
}

.problem-checklist__item.is-done .problem-checklist__text {
  text-decoration: line-through;
}

.problem-checklist__check,
.problem-checklist__go {
  flex-shrink: 0;
  margin-top: 2px;
}

.problem-checklist__check {
  color: var(--alias-color-icon-success, #009966);
}

.problem-checklist__go {
  color: var(--alias-color-icon-tertiary, #737373);
}

.problem-checklist__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
}

.problem-checklist__done-text {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--alias-color-text-secondary, #404040);
}
</style>

<style>
/* Briefly outlines the input a checklist item led to */
.problem-target-flash {
  outline: 2px solid var(--alias-color-border-brand, #83bff6);
  outline-offset: 3px;
  border-radius: var(--alias-radius-md, 8px);
  transition: outline-color 0.3s ease;
}
</style>
