<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { MoreVertical, FileText } from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import MoneyValue from '../../components/common/ui/MoneyValue.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect, { type SelectOption } from '../../components/common/forms/FormSelect.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import SubmitOnBehalfCard, { type BehalfEmployeePreview } from '../../components/hr/SubmitOnBehalfCard.vue';
import { useToast } from '../../composables/useToast';
import { fieldProblems, focusProblemTarget, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import { 
  staffList, 
  createEncashment, 
  type StaffQuotaContext 
} from './leaveEncashmentData';

const router = useRouter();
const route = useRoute();

// ─── Breadcrumb Navigation Standard (AGENTS.md Rule 3 & 4) ───
const breadcrumbItems = [
  { label: 'Leave Encashments', to: '/hr/leave-encashments' },
  { label: 'Create Leave Encashment' }
];

const leaveTypeOptions: SelectOption[] = [
  { value: 1, label: 'Annual Leave (Encashable — Policy Rule 2026)' },
  { value: 2, label: 'Sick Leave (Not Encashable — Statutory Leave)' },
  { value: 3, label: 'Maternity Leave (Not Encashable — Statutory Leave)' }
];

// ─── Schema-Aligned Form State (LeaveEncashmentRequest: HR Schema lines 1785–1812) ───
// Strictly contains fields that map directly to the database schema:
// - employee_id (FK Employee)
// - leave_type_id (FK LeaveType)
// - leave_allocation_id (FK LeaveAllocation)
// - requested_days (numeric)
// - daily_rate (numeric - frozen)
// - amount (numeric - requested_days x daily_rate)
// - currency_id (ETB)
// - reason (jsonb)
const form = ref({
  employee_id: 124 as number | '', // Almaz Kebede (EMP-00124) from mockup
  leave_type_id: '' as number | '',
  requested_days: '' as number | '',
  reason: ''
});

const CURRENT_USER_STAFF_ID = 124;
const submitOnBehalf = ref(false);
const isEmployeePickerOpen = ref(false);
const isReasonOpen = ref(false);

watch(submitOnBehalf, (enabled) => {
  if (enabled) {
    form.value.employee_id = '';
  } else {
    form.value.employee_id = CURRENT_USER_STAFF_ID;
  }
});

const staffSelectOptions = computed<SelectOption[]>(() =>
  staffList.map(s => ({
    value: s.id,
    label: `${s.name} (${s.code} — ${s.available_days.toFixed(1)}d available)`
  }))
);

const selectedStaff = computed<StaffQuotaContext>(() => {
  return staffList.find(s => s.id === Number(form.value.employee_id)) || staffList[0];
});

const behalfEmployeePreview = computed<BehalfEmployeePreview | null>(() => {
  if (!form.value.employee_id) return null;
  const staff = staffList.find(s => s.id === Number(form.value.employee_id));
  if (!staff) return null;
  return {
    id: staff.id,
    name: staff.name,
    code: staff.code,
    role: staff.position,
    avatar: staff.avatar
  };
});

// ─── Schema Rate & Payout Calculations (lines 1797–1798) ───
// daily_rate = basic_salary / WorkCalendar.payroll_days_per_month
const computedDailyRate = computed(() => {
  const staff = selectedStaff.value;
  return Number((staff.basic_salary / staff.payroll_days).toFixed(4));
});

// amount = requested_days * daily_rate
const computedGrossAmount = computed(() => {
  return Number((computedDailyRate.value * Number(form.value.requested_days || 0)).toFixed(2));
});

// Real-time remaining balance projection
const remainingAvailableDays = computed(() => {
  const diff = selectedStaff.value.available_days - Number(form.value.requested_days || 0);
  return Number(Math.max(0, diff).toFixed(1));
});

const isExceedingQuota = computed(() => {
  return Number(form.value.requested_days || 0) > selectedStaff.value.available_days;
});

// ─── Top Bar State & Lifecycle (Rule 4 & Rule 30) ───
const { toast } = useToast();
const isSaved = ref(false);
const isDraft = ref(false);
const showMoreDropdown = ref(false);
const fieldErrors = reactive<Record<string, string>>({});

const clearFieldError = (key: string) => {
  if (fieldErrors[key]) delete fieldErrors[key];
};

const showToast = (msg: string) => {
  toast.success(msg);
};

// Sync query parameters if navigated from modal
onMounted(() => {
  if (route.query.employee_id) form.value.employee_id = Number(route.query.employee_id);
  if (route.query.requested_days) form.value.requested_days = Number(route.query.requested_days);
  if (route.query.reason) form.value.reason = String(route.query.reason);
});

// Quick Actions
const setMaxDays = () => {
  form.value.requested_days = selectedStaff.value.available_days;
};

// Form Actions
const handleClearForm = () => {
  form.value.requested_days = '';
  form.value.leave_type_id = '';
  form.value.reason = '';
  isSaved.value = false;
  isDraft.value = false;
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  clearProblems();
  showToast('Form cleared.');
};

const handleSaveDraft = () => {
  showMoreDropdown.value = false;
  const newRecord = createEncashment({
    employee_id: Number(form.value.employee_id || CURRENT_USER_STAFF_ID),
    requested_days: Number(form.value.requested_days) || 0,
    reason: form.value.reason,
    isDraft: true
  });
  isSaved.value = true;
  isDraft.value = true;
  toast.success(`Encashment request ${newRecord.code} saved as draft.`);
  router.push('/hr/leave-encashments');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (submitOnBehalf.value && !form.value.employee_id) errors.employee_id = 'Employee is required.';
  if (!form.value.leave_type_id) errors.leave_type_id = 'Leave Type is required.';
  if (!form.value.requested_days || form.value.requested_days <= 0) {
    errors.requested_days = 'Days to Encash must be greater than zero.';
  } else if (isExceedingQuota.value) {
    errors.requested_days = `Days to Encash cannot exceed the ${selectedStaff.value.available_days} available days.`;
  }
  return errors;
};

/** The employee select sits inside the "submit on behalf" card, after its toggle. */
const goToEmployee = () => {
  focusProblemTarget('[data-problem="employee_id"] .behalf-select-wrap', '[data-problem="employee_id"]');
};

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() =>
  fieldProblems(collectErrors()).map((p) =>
    p.id === 'employee_id' ? { ...p, go: goToEmployee } : p
  )
);

const validateForm = (): boolean => {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors());
  return checkProblems();
};

const handleSave = () => {
  if (!validateForm()) return;

  const newRecord = createEncashment({
    employee_id: Number(form.value.employee_id || CURRENT_USER_STAFF_ID),
    requested_days: Number(form.value.requested_days),
    reason: form.value.reason,
    isDraft: false
  });

  isSaved.value = true;
  isDraft.value = false;
  toast.success(`Leave encashment request ${newRecord.code} submitted.`);
  router.push('/hr/leave-encashments');
};

const formatCurrency = (val: number) => {
  return (val || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
</script>

<template>
  <div class="create-encashment-page" @click="showMoreDropdown = false; isEmployeePickerOpen = false">
    <!-- ─── TOP BAR (AGENTS.md Rule 4, Rule 27 Zero-Icon Save, Rule 30 SaveStateBadge) ─── -->
    <div class="top-bar">
      <div class="top-bar-left">
        <AppBreadcrumb :items="breadcrumbItems" no-margin>
          <template #badge>
            <SaveStateBadge :isSaved="isSaved" :isDraft="isDraft" />
          </template>
        </AppBreadcrumb>
      </div>

      <div class="top-bar-actions">
        <!-- 3-Dots More Menu (Rule 4: Mandatory because LEAVE_REQUEST_STATE supports draft) -->
        <div class="more-menu-wrapper" @click.stop>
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
            <div v-if="showMoreDropdown" class="more-dropdown">
              <button type="button" class="more-dropdown-item" @click="handleSaveDraft">
                <FileText :size="14" />
                <span>Save as Draft</span>
              </button>
            </div>
          </Transition>
        </div>

        <FormClearUndoButton size="md" @clear="handleClearForm" />

        <AppButton
          variant="primary"
          size="md"
          @click="handleSave"
        >
          Request
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Request"
      @select="goToProblem"
      @action="handleSave"
      @close="clearProblems"
    />

    <!-- ─── SUBMIT ON BEHALF + QUOTA SNAPSHOT (Figma 8949:92097) ─── -->
    <SubmitOnBehalfCard
      v-model:enabled="submitOnBehalf"
      :employee-id="form.employee_id"
      :options="staffSelectOptions"
      :employee="behalfEmployeePreview"
      data-problem="employee_id"
      @update:employee-id="form.employee_id = Number($event)"
    >
      <template #metrics>
        <div class="quota-kpi-col">
          <div class="kpi-available-box">
            <span class="kpi-label">Available Balance</span>
            <span class="kpi-available-val">{{ selectedStaff.available_days.toFixed(1) }} Days</span>
          </div>

          <div class="kpi-divider"></div>

          <div class="kpi-columns-group">
            <div class="kpi-column">
              <span class="kpi-column-lbl">Entitled</span>
              <span class="kpi-column-val">{{ selectedStaff.total_entitled_days.toFixed(1) }} d</span>
            </div>
            <div class="kpi-column">
              <span class="kpi-column-lbl">Taken</span>
              <span class="kpi-column-val">{{ selectedStaff.taken_days.toFixed(1) }} d</span>
            </div>
            <div class="kpi-column">
              <span class="kpi-column-lbl">In Review</span>
              <span class="kpi-column-val">{{ (selectedStaff.in_review_days || 0).toFixed(1) }} d</span>
            </div>
          </div>
        </div>
      </template>
    </SubmitOnBehalfCard>

    <!-- ─── FORM CONTENT (STRICTLY SCHEMA-ALIGNED) ─── -->
    <div class="form-cards-stack">
      <!-- Section 1: Encashment Details (Leave Type, Days, Rate, Gross Payout) -->
      <div class="form-card">
        <div class="form-grid-3">
          <FormSelect
            v-model="form.leave_type_id"
            label="Leave Type"
            placeholder="Select Type"
            :options="leaveTypeOptions"
            required
            :error="fieldErrors.leave_type_id"
            data-problem="leave_type_id"
            @update:model-value="clearFieldError('leave_type_id')"
            :teleport="true"
          />

          <FormInput
            v-model.number="form.requested_days"
            label="Days to Encash"
            type="number"
            :min="0.5"
            :max="selectedStaff.available_days"
            :step="0.5"
            required
            :error="fieldErrors.requested_days"
            data-problem="requested_days"
            @update:model-value="clearFieldError('requested_days')"
            :class="{ 'input-field-error': isExceedingQuota }"
          />

          <FormInput
            model-value="Basic salary / Payroll Days per Month"
            label="Daily Rate"
            readonly
            disabled
          />
        </div>

        <!-- Inline Equation Card (Figma 7009:114735) -->
        <div class="equation-pill-box">
          <div class="eq-term">
            <span class="eq-label">Estimated Daily Rate</span>
            <span class="eq-value tabular-nums">
              <MoneyValue :amount="computedDailyRate" currency="ETB" /> <span class="eq-unit">/ day</span>
            </span>
          </div>
          <span class="eq-operator">&times;</span>
          <div class="eq-term">
            <span class="eq-label">Days to Encash</span>
            <span class="eq-value tabular-nums">{{ Number(form.requested_days || 0) }} Days</span>
          </div>
          <span class="eq-operator">=</span>
          <div class="eq-term">
            <span class="eq-label">Estimated Gross Payout</span>
            <span class="eq-value tabular-nums">
              <MoneyValue :amount="computedGrossAmount" currency="ETB" />
            </span>
          </div>
        </div>
      </div>

      <!-- Section 2: Collapsible Encashment Description / Reason (Figma 7009:114735) -->
      <BaseCollapsible title="Encashment Description / Reason" :default-open="false" radius="lg">
        <FormRichText
          v-model="form.reason"
          :max-length="5000"
        />
      </BaseCollapsible>
    </div>
  </div>
</template>

<style scoped>
.create-encashment-page {
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
  position: relative;
  width: 100%;
}

/* ─── Top Bar (AGENTS.md Rule 4 & 27) ─── */
.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0;
  background: transparent;
  border: none;
}
.top-bar-left {
  display: flex;
  align-items: center;
}
.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.more-menu-wrapper {
  position: relative;
}
.btn-icon-more {
  width: 38px;
  height: 38px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-icon-more:hover { background-color: var(--alias-color-background-primary, #fafafa); }

.more-dropdown {
  position: absolute;
  top: 100%;
  left: 0;
  margin-top: 4px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.08);
  min-width: 160px;
  z-index: 50;
  padding: 4px;
}
.more-dropdown-item {
  width: 100%;
  height: 32px;
  padding: 0 10px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  background: transparent;
  border: none;
  border-radius: 6px;
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  text-align: left;
}
.more-dropdown-item:hover { background-color: var(--alias-color-background-primary, #fafafa); }

.btn-secondary-clear {
  height: 38px;
  padding: 0 16px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  border-radius: 8px;
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.btn-secondary-clear:hover { background-color: var(--alias-color-background-primary, #fafafa); }

.btn-primary-save {
  height: 38px;
  padding: 0 22px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  border: none;
  color: #ffffff;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.btn-primary-save:hover:not(:disabled) { background-color: var(--alias-color-background-brand-blue-hover, #0d457f); }
.btn-primary-save:disabled { opacity: 0.6; cursor: not-allowed; }

/* ─── TOP SUMMARY CARD (MINIMAL, ELEGANT, NON-BLOATED) ─── */
.top-summary-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  padding: 16px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}

.requester-col {
  display: flex;
  align-items: center;
  gap: 14px;
}
.requester-avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  object-fit: cover;
  border: 1.5px solid var(--alias-color-border-subtle, #e5e5e5);
}
.requester-details {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.requester-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.requester-name {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}
.requester-subtitle {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Staff Picker */
.staff-picker-wrap {
  position: relative;
}
.btn-switch-text {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-brand-primary, #0b529c);
  background: transparent;
  border: none;
  padding: 0 4px;
  cursor: pointer;
}
.btn-switch-text:hover { text-decoration: underline; }

.staff-picker-dropdown {
  position: absolute;
  top: 100%;
  left: 0;
  margin-top: 6px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.12);
  width: 270px;
  z-index: 60;
  overflow: hidden;
}
.picker-header {
  padding: 8px 12px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  text-transform: uppercase;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}
.picker-list {
  max-height: 200px;
  overflow-y: auto;
}
.picker-item {
  width: 100%;
  padding: 8px 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}
.picker-item:hover { background-color: var(--alias-color-background-hover, #f5f5f5); }
.picker-item.is-active { background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe); }
.picker-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  object-fit: cover;
}
.picker-item-info {
  display: flex;
  flex-direction: column;
}
.picker-item-name {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}
.picker-item-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Quota KPI Col (From Mockup) */
.quota-kpi-col {
  display: flex;
  align-items: center;
  gap: 20px;
}
.kpi-available-box {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.kpi-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  font-weight: 500;
}
.kpi-available-val {
  font-size: var(--qmt-font-size-xl, 18px);
  font-weight: 700;
  color: var(--alias-color-text-secondary, #404040);
}

.kpi-divider {
  width: 1px;
  height: 40px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
}

.kpi-columns-group {
  display: flex;
  align-items: center;
  gap: 18px;
}
.kpi-column {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.kpi-column-lbl {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}
.kpi-column-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

/* ─── Stack Form Sections ─── */
.form-cards-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.card-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.form-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}
.required-mark::after {
  content: ' *';
  color: var(--alias-color-text-error, #c10007);
}

.label-with-action {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.btn-quick-max {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  padding: 1px 7px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-quick-max:hover { background-color: var(--alias-color-background-brand-blue-subtle, #e1eefd); }

.input-field-error :deep(input) {
  border-color: var(--alias-color-border-error-strong, #fb2c36) !important;
  background-color: var(--alias-color-background-error-surface, #fef2f2) !important;
}

.equation-pill-box {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 20px;
  align-self: flex-start;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-xl, 12px);
  padding: 12px 18px;
}
.eq-term {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.eq-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}
.eq-value {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}
.eq-unit {
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}
.eq-operator {
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}
.calculation-result-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 14px 20px;
}
.calc-output-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.calc-lbl {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  font-weight: 500;
}
.calc-val-hero {
  font-size: var(--qmt-font-size-lg, 16px);
  color: var(--alias-color-text-success, #007a55);
}
.calc-val-remaining {
  font-size: var(--qmt-font-size-md, 14px);
}
.calc-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #a1a1a1);
}
.calc-output-divider {
  width: 1px;
  height: 42px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
}

.payroll-feeder-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding: 8px 12px;
  border-radius: 6px;
  line-height: 1.4;
}
.payroll-feeder-hint code {
  font-family: var(--qmt-font-family-sans); font-variant-numeric: tabular-nums;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  padding: 1px 4px;
  border-radius: 3px;
  color: var(--alias-color-text-secondary, #404040);
}

/* ─── Accordion Justification Section ─── */
.accordion-card {
  padding: 0;
  overflow: hidden;
}
.accordion-header {
  padding: 16px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  transition: background-color 0.15s ease;
}
.accordion-header:hover { background-color: var(--alias-color-background-primary, #fafafa); }
.btn-acc-toggle {
  background: transparent;
  border: none;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
}

.accordion-body {
  padding: 0 24px 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}


.justification-editor-box {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  overflow: hidden;
  transition: border-color 0.15s ease;
}
.justification-editor-box:focus-within {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}
.editor-mini-toolbar {
  padding: 6px 10px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}
.toolbar-tools {
  display: flex;
  align-items: center;
  gap: 4px;
}
.toolbar-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  font-weight: 500;
  padding: 0 4px;
}
.toolbar-divider {
  width: 1px;
  height: 14px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  margin: 0 2px;
}
.btn-tool {
  width: 24px;
  height: 24px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.btn-tool:hover { background-color: var(--alias-color-background-hover, #f5f5f5); color: var(--alias-color-text-secondary, #404040); }

.editor-textarea-field {
  width: 100%;
  padding: 10px 12px;
  border: none;
  outline: none;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  font-family: inherit;
  resize: vertical;
  line-height: 1.5;
}

.editor-counter-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 10px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}
.counter-text {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}
.autosave-tag {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #a1a1a1);
  font-family: var(--qmt-font-family-sans); font-variant-numeric: tabular-nums;
}

.dropdown-fade-enter-active, .dropdown-fade-leave-active { transition: opacity 0.15s, transform 0.15s; }
.dropdown-fade-enter-from, .dropdown-fade-leave-to { opacity: 0; transform: translateY(-4px); }

.text-brand { color: var(--alias-color-text-brand-primary, #0b529c); }
.text-green { color: var(--alias-color-text-success, #007a55); }
.text-red { color: var(--alias-color-text-error, #c10007); }
.font-bold { font-weight: 700; }
.font-semibold { font-weight: 600; }
.ml-auto { margin-left: auto; }
</style>
