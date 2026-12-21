<script setup lang="ts">
import { ref, computed } from 'vue';
import { ChevronDown, ChevronRight, Tag } from 'lucide-vue-next';
import BaseBadge from '../common/ui/BaseBadge.vue';
import FormCheckbox from '../common/forms/FormCheckbox.vue';

export interface DynamicInfoField {
  key: string;
  label: string;
  token: string;
  category: 'position_org' | 'employee' | 'compensation' | 'dates' | 'recipient';
}

const props = withDefaults(
  defineProps<{
    selectedTokens?: string[];
    initiallyOpen?: boolean;
  }>(),
  {
    selectedTokens: () => [],
    initiallyOpen: true
  }
);

const emit = defineEmits<{
  'toggle-field': [field: DynamicInfoField, checked: boolean];
}>();

const isOpen = ref(props.initiallyOpen);
const activeCategory = ref<DynamicInfoField['category']>('position_org');

const categories: Array<{ id: DynamicInfoField['category']; label: string }> = [
  { id: 'position_org', label: 'Position & Org' },
  { id: 'employee', label: 'Employee' },
  { id: 'compensation', label: 'Compensation' },
  { id: 'dates', label: 'Dates' },
  { id: 'recipient', label: 'Recipient' }
];

const allFields: DynamicInfoField[] = [
  { key: 'job_position', label: 'Job Position', token: '{{job_position}}', category: 'position_org' },
  { key: 'department', label: 'Department / Unit', token: '{{department}}', category: 'position_org' },
  { key: 'job_grade', label: 'Job Grade', token: '{{job_grade}}', category: 'position_org' },
  { key: 'work_location', label: 'Work Location', token: '{{work_location}}', category: 'position_org' },

  { key: 'employee_name', label: 'Full Name', token: '{{employee_name}}', category: 'employee' },
  { key: 'employee_id', label: 'Employee ID', token: '{{employee_id}}', category: 'employee' },
  { key: 'employment_type', label: 'Employment Type', token: '{{employment_type}}', category: 'employee' },
  { key: 'tin', label: 'TIN / Tax ID', token: '{{tin}}', category: 'employee' },

  { key: 'basic_salary', label: 'Basic Salary', token: '{{basic_salary}}', category: 'compensation' },
  { key: 'currency', label: 'Currency', token: '{{currency}}', category: 'compensation' },
  { key: 'allowances_total', label: 'Allowances Total', token: '{{allowances_total}}', category: 'compensation' },
  { key: 'gross_pay', label: 'Gross Monthly Pay', token: '{{gross_pay}}', category: 'compensation' },

  { key: 'hire_date', label: 'Hire Date', token: '{{hire_date}}', category: 'dates' },
  { key: 'effective_date', label: 'Effective Date', token: '{{effective_date}}', category: 'dates' },
  { key: 'issue_date', label: 'Issue Date', token: '{{issue_date}}', category: 'dates' },
  { key: 'last_working_day', label: 'Last Working Day', token: '{{last_working_day}}', category: 'dates' },

  { key: 'recipient_name', label: 'Addressee Name', token: '{{recipient_name}}', category: 'recipient' },
  { key: 'recipient_org', label: 'Recipient Organization', token: '{{recipient_org}}', category: 'recipient' },
  { key: 'recipient_address', label: 'Recipient Address', token: '{{recipient_address}}', category: 'recipient' },
  { key: 'signatory_title', label: 'Signatory Title', token: '{{signatory_title}}', category: 'recipient' }
];

const visibleFields = computed(() =>
  allFields.filter((f) => f.category === activeCategory.value)
);

const isSelected = (token: string) => props.selectedTokens.includes(token);
</script>

<template>
  <div class="dyn-card">
    <!-- Canonical Left-Aligned Chevron Accordion Header (Figma 7528:133271) -->
    <div
      class="dyn-accordion-header"
      :class="{ 'is-collapsed': !isOpen }"
      @click="isOpen = !isOpen"
    >
      <span class="dyn-accordion-title">Dynamic Information Data Fields</span>
      <ChevronDown v-if="isOpen" :size="16" class="dyn-chevron" />
      <ChevronRight v-else :size="16" class="dyn-chevron" />
    </div>

    <div v-show="isOpen" class="dyn-body">
      <div class="dyn-inner-box">
        <div class="dyn-inner-top">
          <span class="dyn-inner-title">Fetch Information</span>
          <BaseBadge size="sm" color="primary">
            <template #icon-left><Tag :size="12" /></template>
            {{ selectedTokens.length }} Selected
          </BaseBadge>
        </div>

        <p class="dyn-helper">
          Click the information fields to insert them into the template body. The selected information will be visible in letters created using this template.
        </p>

        <!-- Category Pill Bar -->
        <div class="dyn-pills-row">
          <button
            v-for="cat in categories"
            :key="cat.id"
            type="button"
            class="dyn-cat-pill"
            :class="{ 'is-active': activeCategory === cat.id }"
            @click="activeCategory = cat.id"
          >
            {{ cat.label }}
          </button>
        </div>

        <!-- Selectable Field Checkboxes -->
        <div class="dyn-fields-row">
          <FormCheckbox
            v-for="f in visibleFields"
            :key="f.key"
            :model-value="isSelected(f.token)"
            :label="f.label"
            @update:model-value="emit('toggle-field', f, Boolean($event))"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dyn-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  overflow: hidden;
}

.dyn-accordion-header {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 6px;
  padding: 16px 20px;
  cursor: pointer;
  user-select: none;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  transition: background-color 0.15s ease;
}

.dyn-accordion-header.is-collapsed {
  border-bottom: none;
}

.dyn-accordion-header:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.dyn-accordion-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.dyn-chevron {
  color: var(--alias-color-text-tertiary, #737373);
  flex-shrink: 0;
}

.dyn-body {
  padding: 16px 20px 20px;
}

.dyn-inner-box {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.dyn-inner-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.dyn-inner-title {
  font-size: var(--qmt-font-size-md, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.dyn-helper {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.45;
}

.dyn-pills-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.dyn-cat-pill {
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.dyn-cat-pill:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.dyn-cat-pill.is-active {
  background-color: var(--alias-color-brand-primary, #0b529c);
  border-color: var(--alias-color-brand-primary, #0b529c);
  color: #ffffff;
  font-weight: 600;
}

.dyn-fields-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 24px;
  padding-top: 4px;
}
</style>
