<!--
  Authoritative QMT Table Boolean Checkbox Cell Component
  =====================================================================================================
  WHEN TO USE:
  - Inline boolean cells inside standard data tables (AppDataTable / BaseTable) and dynamic sub-tables.
  - Displays the unified QMT `FormCheckbox` (`16x16` `#0B529C` checked) paired with a crisp
    `Yes` / `No` label (`12.5px` Medium `#404040`) so table columns match the checkbox language
    used in pages and modals.
-->
<script setup lang="ts">
import FormCheckbox from './FormCheckbox.vue';

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    yesLabel?: string;
    noLabel?: string;
    disabled?: boolean;
    ariaLabel?: string;
  }>(),
  {
    yesLabel: 'Yes',
    noLabel: 'No',
    disabled: false,
    ariaLabel: 'Toggle value'
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'change', value: boolean): void;
}>();

const handleCheckboxChange = (val: boolean | (string | number)[]) => {
  if (props.disabled) return;
  const next = Boolean(val);
  emit('update:modelValue', next);
  emit('change', next);
};
</script>

<template>
  <div class="qmt-table-toggle-cell" :class="{ 'is-disabled': disabled }" @click.stop>
    <FormCheckbox
      :model-value="modelValue"
      size="sm"
      :label="modelValue ? yesLabel : noLabel"
      :aria-label="ariaLabel"
      :disabled="disabled"
      @update:model-value="handleCheckboxChange"
    />
  </div>
</template>

<style scoped>
.qmt-table-toggle-cell {
  display: inline-flex;
  align-items: center;
  white-space: nowrap;
}

.qmt-table-toggle-cell.is-disabled {
  opacity: 0.65;
}
</style>

