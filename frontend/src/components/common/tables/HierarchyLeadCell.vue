<!--
  Authoritative QMT HierarchyLeadCell Component
  =============================================
  WHEN TO USE:
  - Lead hierarchy cell inside `<DynamicSubTable #cell-*>` or read-only detail/drawer tables
    for self-referencing `parent_id` `[LINE]` tables (e.g. `EvaluationCriterion` main vs
    sub-criteria, `EvaluationSchemeComponent` grouping blocks vs child ingredients).
  - Renders tree branch indentation (`CornerDownRight`) on child rows, a read-only
    Group Header vs. Rated Leaf / Block hint on parent rows, and an optional 1-click
    `+` sub-row trigger.
-->
<script setup lang="ts">
import { CornerDownRight, FolderTree, Plus } from 'lucide-vue-next';
import BaseBadge, { type BadgeColor } from '../ui/BaseBadge.vue';
import BaseTooltip from '../ui/BaseTooltip.vue';

const props = withDefaults(
  defineProps<{
    modelValue?: string;
    displayText?: string;
    placeholder?: string;
    isChild?: boolean;
    isGroupHeader?: boolean;
    groupHint?: string;
    tagLabel?: string;
    tagColor?: BadgeColor;
    editable?: boolean;
    disabled?: boolean;
    canAddChild?: boolean;
    addChildTooltip?: string;
    error?: string;
  }>(),
  {
    modelValue: '',
    displayText: '',
    placeholder: '',
    isChild: false,
    isGroupHeader: false,
    groupHint: 'Group header — only sub-criteria are rated',
    tagLabel: '',
    tagColor: 'indigo',
    editable: true,
    disabled: false,
    canAddChild: false,
    addChildTooltip: 'Add sub-criterion',
    error: ''
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', val: string): void;
  (e: 'add-child'): void;
}>();

function onInput(event: Event) {
  const target = event.target as HTMLInputElement;
  emit('update:modelValue', target.value);
}
</script>

<template>
  <div
    class="hierarchy-lead-cell"
    :class="{
      'is-child': props.isChild,
      'is-group-header': props.isGroupHeader,
      'has-error': Boolean(props.error)
    }"
  >
    <div class="hierarchy-main-line">
      <CornerDownRight
        v-if="props.isChild"
        :size="14"
        class="hierarchy-branch-icon"
        aria-hidden="true"
      />
      <FolderTree
        v-else-if="props.isGroupHeader"
        :size="14"
        class="hierarchy-group-icon"
        aria-hidden="true"
      />

      <input
        v-if="props.editable"
        type="text"
        :value="props.modelValue"
        :placeholder="props.placeholder"
        :disabled="props.disabled"
        class="hierarchy-input"
        :class="{ 'hierarchy-input--group': props.isGroupHeader }"
        @input="onInput"
      />
      <span
        v-else
        class="hierarchy-readonly-label"
        :class="{ 'hierarchy-readonly-label--group': props.isGroupHeader }"
      >
        {{ props.displayText || props.modelValue || '—' }}
      </span>

      <BaseBadge
        v-if="props.tagLabel"
        :color="props.tagColor"
        size="sm"
        rounded="pill"
      >
        {{ props.tagLabel }}
      </BaseBadge>

      <BaseTooltip
        v-if="props.canAddChild && !props.disabled"
        :text="props.addChildTooltip"
        placement="top"
        theme="dark"
      >
        <button
          type="button"
          class="hierarchy-add-child-btn"
          :aria-label="props.addChildTooltip"
          @click.stop="emit('add-child')"
        >
          <Plus :size="13" />
        </button>
      </BaseTooltip>
    </div>

    <div v-if="props.isGroupHeader && props.groupHint" class="hierarchy-group-hint">
      {{ props.groupHint }}
    </div>

    <div v-if="props.error" class="hierarchy-error-text">
      {{ props.error }}
    </div>
  </div>
</template>

<style scoped>
.hierarchy-lead-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  padding: 6px 10px;
  font-family: var(--qmt-font-family-sans);
}

.hierarchy-lead-cell.is-child {
  padding-left: 24px;
}

.hierarchy-lead-cell.has-error {
  background-color: var(--qmt-badge-error-bg);
}

.hierarchy-main-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.hierarchy-branch-icon {
  color: var(--alias-color-icon-tertiary);
  flex-shrink: 0;
}

.hierarchy-group-icon {
  color: var(--alias-color-icon-brand);
  flex-shrink: 0;
}

.hierarchy-input {
  flex: 1 1 auto;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-secondary);
  padding: 0;
}

.hierarchy-input--group {
  font-weight: 600;
}

.hierarchy-input:disabled {
  color: var(--alias-color-text-tertiary);
  cursor: not-allowed;
}

.hierarchy-readonly-label {
  flex: 1 1 auto;
  min-width: 0;
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-secondary);
}

.hierarchy-readonly-label--group {
  font-weight: 600;
}

.hierarchy-add-child-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: var(--alias-radius-md);
  border: 1px solid var(--alias-color-border-subtle);
  background-color: var(--alias-color-background-surface-elevated);
  color: var(--alias-color-icon-secondary);
  cursor: pointer;
  flex-shrink: 0;
}

.hierarchy-add-child-btn:hover {
  background-color: var(--alias-color-background-hover);
}

.hierarchy-group-hint {
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
  line-height: 16px;
  color: var(--alias-color-text-tertiary);
}

.hierarchy-error-text {
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
  line-height: 16px;
  color: var(--alias-color-text-error);
}
</style>

