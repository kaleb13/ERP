<script setup lang="ts">
import { reactive, ref, computed, onMounted, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { MoreVertical, FileText } from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect, { type SelectOption } from '../../components/common/forms/FormSelect.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import { useToast } from '../../composables/useToast';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import {
  staffMembers,
  createAllocation,
  type AllocationStaffMember
} from './leaveAllocationData';
import { leaveTypesData, leavePoliciesData } from './leavePolicyData';

const router = useRouter();
const route = useRoute();

const breadcrumbItems = [
  { label: 'Leave Allocations', to: '/hr/leave-allocations' },
  { label: 'Create Leave Allocation' }
];

const { toast } = useToast();
const isSaved = ref(false);
const isDraft = ref(false);
const showMoreDropdown = ref(false);
const fieldErrors = reactive<Record<string, string>>({});

const clearFieldError = (key: string) => {
  if (fieldErrors[key]) delete fieldErrors[key];
};

const employeeOptions = computed<SelectOption[]>(() =>
  staffMembers.map((e) => ({
    value: e.id,
    label: `${e.name} (${e.code} • ${e.position})`
  }))
);

const leaveTypeOptions = computed<SelectOption[]>(() =>
  leaveTypesData.value.map((lt) => ({
    value: lt.id,
    label: `${lt.name} (${lt.code})`
  }))
);

// Master Form State (Figma 7009:113679 — Unfilled on open)
const form = reactive<{
  employee_id: number | '';
  leave_type_id: number | '';
  leave_policy_rule_id: number | '';
  period_start: string;
  period_end: string;
  allocated_days: number | '';
  carried_forward_days: number;
  notes: string;
}>({
  employee_id: '',
  leave_type_id: '',
  leave_policy_rule_id: '',
  period_start: '',
  period_end: '',
  allocated_days: '',
  carried_forward_days: 0,
  notes: ''
});

const selectedStaff = computed<AllocationStaffMember | undefined>(() =>
  form.employee_id ? staffMembers.find((s) => s.id === Number(form.employee_id)) : undefined
);

const availablePolicyRules = computed(() => {
  const rulesList: { value: number; label: string; days: number; extraPerYear: number; maxDays: number }[] = [];
  leavePoliciesData.value.forEach((pol) => {
    pol.rules.forEach((r) => {
      if (!form.leave_type_id || r.leave_type_id === Number(form.leave_type_id)) {
        rulesList.push({
          value: r.id,
          label: `${pol.code} • ${r.leave_type_name} (${r.days_per_year}d + ${r.extra_days_per_service_year}d/yr)`,
          days: r.days_per_year,
          extraPerYear: r.extra_days_per_service_year,
          maxDays: r.max_days
        });
      }
    });
  });
  return rulesList;
});

const policyRuleSelectOptions = computed<SelectOption[]>(() =>
  availablePolicyRules.value.map((r) => ({ value: r.value, label: r.label }))
);

const applyPolicyCalculation = () => {
  const rule = availablePolicyRules.value.find((r) => r.value === Number(form.leave_policy_rule_id));
  if (!rule) return;
  const serviceYears = selectedStaff.value?.service_years || 0;
  const extra = Math.floor(serviceYears / 2) * (rule.extraPerYear || 0);
  const computedDays = Math.min(rule.days + extra, rule.maxDays || rule.days);
  form.allocated_days = computedDays;
};

watch(
  () => form.leave_type_id,
  (val) => {
    if (!val) return;
    clearFieldError('leave_type_id');
    const matching = availablePolicyRules.value;
    if (matching.length > 0 && !matching.some((m) => m.value === Number(form.leave_policy_rule_id))) {
      form.leave_policy_rule_id = '';
    }
  }
);

watch(
  () => form.employee_id,
  () => {
    clearFieldError('employee_id');
    applyPolicyCalculation();
  }
);

watch(
  () => form.leave_policy_rule_id,
  () => {
    clearFieldError('leave_policy_rule_id');
    applyPolicyCalculation();
  }
);

onMounted(() => {
  if (route.query.employee_id) form.employee_id = Number(route.query.employee_id);
  if (route.query.leave_type_id) form.leave_type_id = Number(route.query.leave_type_id);
  if (route.query.period_start) form.period_start = String(route.query.period_start);
  if (route.query.period_end) form.period_end = String(route.query.period_end);
  if (route.query.allocated_days) form.allocated_days = Number(route.query.allocated_days);
  if (route.query.carried_forward_days) form.carried_forward_days = Number(route.query.carried_forward_days);
});

const handleClearForm = () => {
  form.employee_id = '';
  form.leave_type_id = '';
  form.leave_policy_rule_id = '';
  form.period_start = '';
  form.period_end = '';
  form.allocated_days = '';
  form.carried_forward_days = 0;
  form.notes = '';
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  clearProblems();
  isSaved.value = false;
  toast.info('Form cleared.');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (asDraft: boolean): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!form.employee_id) errors.employee_id = 'Employee is required.';
  if (!form.leave_type_id) errors.leave_type_id = 'Leave Type is required.';
  if (asDraft) return errors;

  if (!form.leave_policy_rule_id) {
    errors.leave_policy_rule_id = 'Applicable Leave Policy Rule is required.';
  }
  if (!form.period_start) errors.period_start = 'Fiscal Period Start is required.';
  if (form.allocated_days === '' || Number(form.allocated_days) <= 0) {
    errors.allocated_days = 'Base Allocated Days must be greater than zero.';
  }
  return errors;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist((asDraft) => fieldProblems(collectErrors(asDraft)));

const validateForm = (asDraft: boolean): boolean => {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors(asDraft));
  return checkProblems(asDraft);
};

const handleSaveDraft = () => {
  showMoreDropdown.value = false;
  if (!validateForm(true)) return;
  const empId = Number(form.employee_id);
  const ltId = Number(form.leave_type_id);
  const chosenRule = availablePolicyRules.value.find((r) => r.value === Number(form.leave_policy_rule_id));
  const record = createAllocation({
    employee_id: empId,
    leave_type_id: ltId,
    leave_policy_rule_id: form.leave_policy_rule_id ? Number(form.leave_policy_rule_id) : null,
    policy_rule_label: chosenRule?.label || 'Draft Allocation',
    period_start: form.period_start || new Date().toISOString().slice(0, 10),
    period_end: form.period_end || form.period_start || new Date().toISOString().slice(0, 10),
    allocated_days: Number(form.allocated_days || 0),
    carried_forward_days: Number(form.carried_forward_days || 0),
    notes: form.notes,
    isDraft: true
  });
  isSaved.value = true;
  isDraft.value = true;
  toast.success(`Allocation ${record.code} saved as Draft.`);
  router.push('/hr/leave-allocations');
};

const handleSubmit = () => {
  if (!validateForm(false)) return;

  const chosenRule = availablePolicyRules.value.find((r) => r.value === Number(form.leave_policy_rule_id));
  const record = createAllocation({
    employee_id: Number(form.employee_id),
    leave_type_id: Number(form.leave_type_id),
    leave_policy_rule_id: Number(form.leave_policy_rule_id),
    policy_rule_label: chosenRule?.label || 'Policy Linked Grant',
    period_start: form.period_start,
    period_end: form.period_end || form.period_start,
    allocated_days: Number(form.allocated_days),
    carried_forward_days: Number(form.carried_forward_days || 0),
    notes: form.notes,
    isDraft: false
  });

  isSaved.value = true;
  isDraft.value = false;
  toast.success(`Leave allocation ${record.code} granted.`);
  router.push('/hr/leave-allocations');
};
</script>

<template>
  <div class="create-page" @click="showMoreDropdown = false">
    <!-- Transparent Canvas Header Bar (Figma 7009:113679) -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" noMargin>
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraft" />
        </template>
      </AppBreadcrumb>

      <div class="header-actions">
        <div class="header-more-menu-wrapper" @click.stop>
          <AppButton
            variant="secondary-gray"
            size="md"
            iconOnly
            title="More Options"
            @click="showMoreDropdown = !showMoreDropdown"
          >
            <MoreVertical :size="16" />
          </AppButton>

          <Transition name="dropdown-fade">
            <div v-if="showMoreDropdown" class="header-more-dropdown">
              <button type="button" class="more-menu-item" @click="handleSaveDraft">
                <FileText :size="14" class="menu-item-icon" />
                <span>Save as Draft</span>
              </button>
            </div>
          </Transition>
        </div>

        <FormClearUndoButton size="md" @clear="handleClearForm" />

        <AppButton variant="primary" size="md" @click="handleSubmit">
          Save
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : 'Save'"
      @select="goToProblem"
      @action="problemsAsDraft ? handleSaveDraft() : handleSubmit()"
      @close="clearProblems"
    />

    <!-- Card 1: Core Allocation Fields (Figma 7009:113679) -->
    <section class="form-card">
      <div class="form-grid-3">
        <FormSelect
          v-model="form.employee_id"
          label="Select Employee"
          placeholder="Select Employee"
          :options="employeeOptions"
          :searchable="true"
          required
          :error="fieldErrors.employee_id"
          data-problem="employee_id"
          :teleport="true"
        />

        <FormSelect
          v-model="form.leave_type_id"
          label="Leave Type"
          placeholder="Select Type"
          :options="leaveTypeOptions"
          required
          :error="fieldErrors.leave_type_id"
          data-problem="leave_type_id"
          :teleport="true"
        />

        <FormSelect
          v-model="form.leave_policy_rule_id"
          label="Applicable Leave Policy Rule"
          placeholder="Select Rule"
          :options="policyRuleSelectOptions"
          required
          :error="fieldErrors.leave_policy_rule_id"
          data-problem="leave_policy_rule_id"
          :teleport="true"
        />

        <FormInput
          v-model="form.period_start"
          type="date"
          label="Fiscal Period Start"
          required
          :error="fieldErrors.period_start"
          data-problem="period_start"
          @update:model-value="clearFieldError('period_start')"
        />

        <FormInput
          v-model="form.period_end"
          type="date"
          label="Fiscal Period End"
        />

        <FormInput
          v-model.number="form.allocated_days"
          type="number"
          label="Base Allocated Days"
          :min="0"
          :step="0.5"
          required
          :error="fieldErrors.allocated_days"
          data-problem="allocated_days"
          @update:model-value="clearFieldError('allocated_days')"
        />

        <FormInput
          v-model.number="form.carried_forward_days"
          type="number"
          label="Carried Forward Days"
          :min="0"
          :step="0.5"
          hint="Unused quota brought forward from prior fiscal period."
        />
      </div>
    </section>

    <!-- Card 2: Collapsible Leave Allocation Reason (Figma 7009:113679) -->
    <BaseCollapsible title="Leave Allocation Reason" :default-open="false" radius="lg">
      <FormRichText v-model="form.notes" :max-length="5000" />
    </BaseCollapsible>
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

.header-more-menu-wrapper {
  position: relative;
}

.header-more-dropdown {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  padding: 6px;
  min-width: 160px;
  z-index: 50;
}

.more-menu-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: none;
  background: transparent;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border-radius: 8px;
  cursor: pointer;
  text-align: left;
}

.more-menu-item:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.form-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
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

.dropdown-fade-enter-active,
.dropdown-fade-leave-active {
  transition: all 0.15s ease;
}
.dropdown-fade-enter-from,
.dropdown-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
