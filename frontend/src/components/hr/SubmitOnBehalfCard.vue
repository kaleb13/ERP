<script setup lang="ts">
import { computed } from 'vue';
import BaseAvatar from '../common/ui/BaseAvatar.vue';
import BaseBadge from '../common/ui/BaseBadge.vue';
import FormSelect, { type SelectOption } from '../common/forms/FormSelect.vue';
import FormToggle from '../common/forms/FormToggle.vue';

export interface BehalfEmployeePreview {
  id: number | string;
  name: string;
  code: string;
  role?: string;
  avatar?: string;
}

const props = withDefaults(
  defineProps<{
    enabled: boolean;
    employeeId: number | string | null;
    options: SelectOption[];
    employee?: BehalfEmployeePreview | null;
    title?: string;
    description?: string;
    showPreviewWhenDisabled?: boolean;
  }>(),
  {
    employee: null,
    title: 'Submit on Behalf of Another Employee?',
    description: 'Enable this option to submit the form for another employee, then select the employee.',
    showPreviewWhenDisabled: false
  }
);

const emit = defineEmits<{
  'update:enabled': [value: boolean];
  'update:employeeId': [value: number | string];
}>();

const showPreviewCard = computed(
  () => Boolean(props.employee) && (props.showPreviewWhenDisabled || (props.enabled && Boolean(props.employeeId)))
);
</script>

<template>
  <div class="behalf-card">
    <div class="behalf-header">
      <div class="behalf-heading">
        <h3 class="behalf-title">{{ title }}</h3>
        <p class="behalf-desc">{{ description }}</p>
      </div>
      <div class="behalf-toggle-wrap">
        <FormToggle
          :model-value="enabled"
          :label="enabled ? 'Yes' : 'No'"
          size="md"
          @update:model-value="emit('update:enabled', Boolean($event))"
        />
      </div>
    </div>

    <!-- Conditional Employee Selector Box (Figma 8949:92097) -->
    <div v-if="enabled" class="behalf-inner-box">
      <div class="behalf-select-wrap">
        <FormSelect
          :model-value="employeeId"
          label="Select Employee"
          placeholder="Select Employee"
          :options="options"
          searchable
          required
          @update:model-value="emit('update:employeeId', $event)"
        />
      </div>
    </div>

    <!-- Employee Preview Strip with Optional Leave Balance / Metrics Slot -->
    <div v-if="showPreviewCard && employee" class="behalf-preview-box">
      <div class="behalf-emp-left">
        <BaseAvatar
          :src="employee.avatar"
          :name="employee.name"
          size="md"
        />
        <div class="behalf-emp-meta">
          <span class="behalf-emp-name">{{ employee.name }}</span>
          <div class="behalf-emp-sub-row">
            <span class="behalf-emp-code">{{ employee.code }}</span>
            <span v-if="employee.role" class="behalf-emp-sep">–</span>
            <BaseBadge v-if="employee.role" size="sm" color="blue">
              {{ employee.role }}
            </BaseBadge>
          </div>
        </div>
      </div>

      <div v-if="$slots.metrics" class="behalf-metrics-right">
        <slot name="metrics" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.behalf-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.behalf-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.behalf-toggle-wrap {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
}

.behalf-toggle-wrap :deep(.qmt-toggle-wrapper) {
  align-items: center;
}

.behalf-toggle-wrap :deep(.qmt-toggle-label) {
  min-width: 24px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.behalf-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.behalf-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.behalf-desc {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 14px);
  color: var(--alias-color-text-tertiary, #737373);
}

.behalf-inner-box {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 16px 20px;
  background-color: transparent;
}

.behalf-select-wrap {
  max-width: 380px;
  width: 100%;
}

.behalf-preview-box {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 14px 20px;
  background-color: transparent;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}

.behalf-emp-left {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.behalf-emp-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.behalf-emp-name {
  font-size: var(--qmt-font-size-md, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.behalf-emp-sub-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.behalf-emp-code,
.behalf-emp-sep {
  font-size: var(--qmt-font-size-sm, 14px);
  color: var(--alias-color-text-tertiary, #737373);
}

.behalf-metrics-right {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
</style>
