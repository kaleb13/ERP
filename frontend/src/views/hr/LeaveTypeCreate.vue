<script setup lang="ts">
import { reactive, ref, onMounted, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  Calendar, Heart, Activity, UserCheck, Users, GraduationCap, Clock, Briefcase, Sun
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect, { type SelectOption } from '../../components/common/forms/FormSelect.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import { useToast } from '../../composables/useToast';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import { createLeaveType } from './leavePolicyData';

const router = useRouter();
const route = useRoute();

const breadcrumbItems = [
  { label: 'Leave Types', to: '/hr/leave-types' },
  { label: 'Create Leave Type' }
];

const { toast } = useToast();
const isSaved = ref(false);
const hasChanges = ref(false);
const isIconPickerOpen = ref(false);
const fieldErrors = reactive<Record<string, string>>({});

const clearFieldError = (key: string) => {
  if (fieldErrors[key]) delete fieldErrors[key];
};

const entityOptions: SelectOption[] = [
  { value: 0, label: 'Platform Global (All Entities)' },
  { value: 3, label: 'Haleta Corporate Headquarters' },
  { value: 7, label: 'Bole Commercial Branch' },
  { value: 9, label: 'Bahir Dar Regional Hub' }
];

const iconLibrary = [
  { name: 'Calendar', label: 'Calendar', comp: Calendar },
  { name: 'Activity', label: 'Medical', comp: Activity },
  { name: 'Heart', label: 'Family', comp: Heart },
  { name: 'UserCheck', label: 'Personal', comp: UserCheck },
  { name: 'Users', label: 'Team / Care', comp: Users },
  { name: 'GraduationCap', label: 'Study', comp: GraduationCap },
  { name: 'Clock', label: 'Time Off', comp: Clock },
  { name: 'Briefcase', label: 'Duty', comp: Briefcase },
  { name: 'Sun', label: 'Holiday', comp: Sun }
];

// Master Form State (Figma 7009:113467)
const form = reactive({
  name: '',
  code: '',
  entity_id: '' as number | '',
  icon_name: 'Calendar',
  is_paid: false,
  affects_attendance: false,
  requires_attachment: false,
  requires_allocation: false,
  description: ''
});

watch(
  form,
  () => {
    hasChanges.value = Boolean(
      form.name ||
        form.code ||
        form.entity_id !== '' ||
        form.description ||
        form.is_paid ||
        form.affects_attendance ||
        form.requires_attachment ||
        form.requires_allocation
    );
  },
  { deep: true }
);

const currentIconComponent = () => {
  return iconLibrary.find((i) => i.name === form.icon_name)?.comp || Calendar;
};

const handleNameBlur = () => {
  if (form.name.trim() && !form.code.trim()) {
    form.code = form.name
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
  }
};

onMounted(() => {
  if (route.query.name) form.name = String(route.query.name);
  if (route.query.code) form.code = String(route.query.code);
  if (route.query.entity_id !== undefined && route.query.entity_id !== '') {
    form.entity_id = Number(route.query.entity_id);
  }
  if (route.query.description) form.description = String(route.query.description);
  if (route.query.is_paid !== undefined) form.is_paid = route.query.is_paid === 'true';
  if (route.query.affects_attendance !== undefined) {
    form.affects_attendance = route.query.affects_attendance === 'true';
  }
  if (route.query.requires_attachment !== undefined) {
    form.requires_attachment = route.query.requires_attachment === 'true';
  }
  if (route.query.requires_allocation !== undefined) {
    form.requires_allocation = route.query.requires_allocation === 'true';
  }
});

const handleClearForm = () => {
  form.name = '';
  form.code = '';
  form.entity_id = '';
  form.icon_name = 'Calendar';
  form.is_paid = false;
  form.affects_attendance = false;
  form.requires_attachment = false;
  form.requires_allocation = false;
  form.description = '';
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  clearProblems();
  isSaved.value = false;
  toast.info('Form cleared.');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!form.name.trim()) errors.name = 'Leave Type Name is required.';
  if (!form.code.trim()) errors.code = 'Leave Type Code is required.';
  return errors;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => fieldProblems(collectErrors()));

const validateForm = (): boolean => {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors());
  return checkProblems();
};

const handleSave = () => {
  if (!validateForm()) return;

  const chosenEnt = entityOptions.find((e) => e.value === form.entity_id);
  const newRec = createLeaveType({
    code: form.code,
    name: form.name,
    entity_id: form.entity_id === '' ? null : Number(form.entity_id),
    entity_name: chosenEnt?.label || '',
    description: form.description,
    is_paid: form.is_paid,
    requires_attachment: form.requires_attachment,
    affects_attendance: form.affects_attendance,
    requires_allocation: form.requires_allocation,
    icon_name: form.icon_name
  });

  isSaved.value = true;
  toast.success(`Leave type "${newRec.name}" saved.`);
  router.push('/hr/leave-types');
};
</script>

<template>
  <div class="create-page">
    <!-- Transparent Canvas Header Bar (Figma 7009:113467) -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="false" />
        </template>
      </AppBreadcrumb>

      <div class="header-actions">
        <FormClearUndoButton size="md" @clear="handleClearForm" />
        <AppButton variant="primary" size="md" @click="handleSave">
          Save
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Save"
      @select="goToProblem"
      @action="handleSave"
      @close="clearProblems"
    />

    <!-- Card 1: Leave Type Fields, Icon Picker & 2x2 Governance Checkboxes (Figma 7009:113467) -->
    <section class="form-card">
      <div class="form-grid-3">
        <FormEntitySelect
          v-model="form.entity_id"
          label="Owning Entity"
          placeholder="Select Entity"
          :options="entityOptions"
          :clearable="true"
          :teleport="true"
        />

        <FormInput
          v-model="form.name"
          label="Leave Type Name"
          required
          :error="fieldErrors.name"
          data-problem="name"
          @blur="handleNameBlur"
          @update:model-value="clearFieldError('name')"
        />

        <FormInput
          v-model="form.code"
          label="Leave Type Code"
          required
          :error="fieldErrors.code"
          data-problem="code"
          @update:model-value="clearFieldError('code')"
        />
      </div>

      <!-- Icon Picker Strip (Figma 7009:113467) -->
      <div class="icon-picker-row">
        <div class="icon-picker-left">
          <span class="icon-preview-box">
            <component :is="currentIconComponent()" :size="18" />
          </span>
          <div class="icon-picker-copy">
            <span class="icon-picker-title">Select an icon</span>
            <span class="icon-picker-sub">Pick from your icon library ({{ form.icon_name }})</span>
          </div>
        </div>
        <button type="button" class="browse-link-btn" @click="isIconPickerOpen = true">
          Browse
        </button>
      </div>

      <!-- 2x2 Side-by-Side Governance Checkboxes (Figma 7009:113467) -->
      <div class="checkbox-grid-2">
        <FormCheckbox
          v-model="form.is_paid"
          label="Paid Leave Compensation"
          description="Employees receive regular basic salary compensation during this absence. Unchecking designates this as unpaid absence."
        />

        <FormCheckbox
          v-model="form.affects_attendance"
          label="Affects Attendance & Shift Rosters"
          description="Writes on_leave status into automated daily attendance ledgers and exempts staff from shift clocking infractions."
        />

        <FormCheckbox
          v-model="form.requires_attachment"
          label="Mandatory Supporting Document / Evidence"
          description="Leave requests under this category must carry formal medical certificate, legal summons, or academic documentation."
        />

        <FormCheckbox
          v-model="form.requires_allocation"
          label="Requires Balance Allocation"
          description="When enabled, employees must be issued an active leave allocation quota before requesting this leave. Disable for incident-based leaves (e.g. Bereavement, Maternity, Paternity) that do not track an upfront yearly balance."
        />
      </div>
    </section>

    <!-- Card 2: Collapsible Leave Type Description (Figma 7009:113467) -->
    <BaseCollapsible title="Leave Type Description" :default-open="false" radius="lg">
      <FormRichText v-model="form.description" :max-length="5000" />
    </BaseCollapsible>

    <!-- Icon Library Picker Modal -->
    <QuickCreateModal
      v-model:show="isIconPickerOpen"
      title="Select Icon"
      save-label="Save"
      @save="isIconPickerOpen = false"
    >
      <div class="icon-library-grid">
        <button
          v-for="item in iconLibrary"
          :key="item.name"
          type="button"
          class="icon-choice-card"
          :class="{ active: form.icon_name === item.name }"
          @click="form.icon_name = item.name; isIconPickerOpen = false"
        >
          <component :is="item.comp" :size="20" />
          <span>{{ item.label }}</span>
        </button>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.create-header-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
  width: 100%;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.form-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 960px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}

.icon-picker-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-xl, 12px);
  background-color: var(--alias-color-background-primary, #fafafa);
}

.icon-picker-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.icon-preview-box {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.icon-picker-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.icon-picker-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.icon-picker-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.browse-link-btn {
  border: none;
  background: transparent;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  padding: 6px 10px;
  border-radius: 6px;
}

.browse-link-btn:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.checkbox-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 20px;
}

@media (max-width: 720px) {
  .checkbox-grid-2 {
    grid-template-columns: 1fr;
  }
}

.icon-library-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.icon-choice-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-xs, 11px);
  cursor: pointer;
}

.icon-choice-card:hover {
  background: var(--alias-color-background-primary, #fafafa);
}

.icon-choice-card.active {
  border-color: var(--alias-color-border-brand, #0b529c);
  background: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  color: var(--alias-color-text-brand-primary, #0b529c);
}
</style>
