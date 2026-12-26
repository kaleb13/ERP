<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  X, Save, MoreVertical, Clock,
  FileText
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import SubmitOnBehalfCard, { type BehalfEmployeePreview } from '../../components/hr/SubmitOnBehalfCard.vue';
import { useToast } from '../../composables/useToast';
import { fieldProblems, focusProblemTarget, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import { useConfirmModal } from '../../composables/useConfirmDelete';
import { 
  createOvertimeRequest, 
  OVERTIME_TYPE_MAP, 
  type OvertimeType, 
  type OvertimeCompensation,
  type OvertimeRequestState
} from './overtimeData';

const router = useRouter();
const route = useRoute();

// ─── Breadcrumb Navigation Standard (AGENTS.md Rule 3 & 4) ───
const breadcrumbItems = [
  { label: 'Overtime Requests', to: '/hr/overtime-requests' },
  { label: 'Create Overtime Request' }
];

const { toast } = useToast();
const { confirmAction } = useConfirmModal();
const isSaved = ref(false);
const showDraftMenu = ref(false);
const fieldErrors = reactive<Record<string, string>>({});

const clearFieldError = (key: string) => {
  if (fieldErrors[key]) delete fieldErrors[key];
};

const showToast = (msg: string) => {
  toast.success(msg);
};

// ─── Master Form State conforming to Schema Lines 1953–1982 ───
const form = ref({
  employee_id: 14,
  date: new Date().toISOString().slice(0, 10),
  attendance_day_id: null as number | null,
  overtime_type: 'normal_day' as OvertimeType,
  compensation: 'paid' as OvertimeCompensation,
  start_time: '',
  end_time: '',
  requested_minutes: 0,
  reason: ''
});

onMounted(() => {
  if (route.query.employee_id) {
    form.value.employee_id = Number(route.query.employee_id);
  }
  if (route.query.date) {
    form.value.date = String(route.query.date);
  }
  if (route.query.attendance_day_id) {
    form.value.attendance_day_id = Number(route.query.attendance_day_id);
  }
});

// Employee catalogue options
const employeeOptions = [
  { value: 14, label: 'Abebe Kebede (EMP-014) — Senior Accountant • Bole Commercial' },
  { value: 18, label: 'Dawit Yohannes (EMP-018) — Sales Representative • Bole Commercial' },
  { value: 22, label: 'Bethlehem Haile (EMP-022) — Inventory Controller • Bole Commercial' },
  { value: 7,  label: 'Tewodros Kassahun (EMP-007) — Security Guard • Hawassa Plant' },
  { value: 8,  label: 'Mulugeta Belete (EMP-008) — Night Guard Lead • Hawassa Plant' },
  { value: 9,  label: 'Almaz Mengistu (EMP-009) — HR Operations Lead • Addis HQ' },
  { value: 31, label: 'Ephrem Tadesse (EMP-031) — Operations Analyst • Bahir Dar Hub' }
];

// Submit on Behalf toggle (Figma 8949:92097)
const CURRENT_USER_EMPLOYEE_ID = 14;
const submitOnBehalf = ref(false);

watch(submitOnBehalf, (enabled) => {
  if (!enabled) {
    form.value.employee_id = CURRENT_USER_EMPLOYEE_ID;
  }
});

const behalfEmployeePreview = computed<BehalfEmployeePreview>(() => {
  const chosen = employeeOptions.find(e => e.value === form.value.employee_id) || employeeOptions[0];
  const [namePart = 'Abebe Kebede (EMP-014)', rolePart = 'Staff'] = chosen.label.split('—');
  const name = namePart.split('(')[0].trim();
  const code = namePart.includes('(') ? namePart.split('(')[1].replace(')', '').trim() : 'EMP-014';
  const role = rolePart.split('•')[0].trim();
  return { id: chosen.value, name, code, role };
});

// Evidence Attendance Day options (FK AttendanceDay nullable)
const attendanceDayOptions = [
  { value: null, label: 'None (Advance Approval / No Punch Linked)' },
  { value: 810221, label: 'Attendance Day #810221 — 2026-07-29 (Rostered: 08:30 – 17:30)' },
  { value: 810223, label: 'Attendance Day #810223 — 2026-07-27 (Rostered: Night 22:00 – 06:00)' },
  { value: 810225, label: 'Attendance Day #810225 — 2026-07-26 (Weekend Roster)' },
  { value: 810202, label: 'Attendance Day #810202 — 2026-07-20 (Rostered: 08:30 – 17:30)' },
  { value: 810190, label: 'Attendance Day #810190 — 2026-07-13 (Weekend Roster)' }
];

// Overtime type options
const overtimeTypeOptions = [
  { value: 'normal_day', label: 'Normal Working Day (1.25× Base Hourly Rate)' },
  { value: 'night', label: 'Night Shift Work (1.50× Base Hourly Rate)' },
  { value: 'weekend', label: 'Weekly Rest / Weekend Day (2.00× Base Hourly Rate)' },
  { value: 'public_holiday', label: 'Statutory Public Holiday (2.50× Base Hourly Rate)' }
];

// Compensation mode options
const compensationOptions = [
  { value: 'paid', label: 'Monetary Compensation (Disbursed via Payroll Run)' },
  { value: 'compensatory_leave', label: 'Compensatory Leave (Credited to Leave Balance)' }
];

// ─── Reactive Calculation of Hours & Minutes ───
const calculateDuration = () => {
  if (!form.value.start_time || !form.value.end_time) return;
  const [sh, sm] = form.value.start_time.split(':').map(Number);
  const [eh, em] = form.value.end_time.split(':').map(Number);
  let startMinutes = sh * 60 + sm;
  let endMinutes = eh * 60 + em;

  if (endMinutes < startMinutes) {
    // Crosses midnight
    endMinutes += 24 * 60;
  }

  const diff = Math.max(0, endMinutes - startMinutes);
  form.value.requested_minutes = diff;
};

const formattedDurationHours = computed(() => {
  return (form.value.requested_minutes / 60).toFixed(1);
});

const currentRateInfo = computed(() => {
  return OVERTIME_TYPE_MAP[form.value.overtime_type];
});

// ─── Clear Form Action ───
const handleClearForm = async () => {
  const ok = await confirmAction({
    title: 'Clear Overtime Request?',
    entityType: 'Overtime Request Form',
    entityName: 'Unsaved entries',
    message: 'Are you sure you want to clear this overtime request form?',
    tone: 'warning',
    confirmLabel: 'Clear Form'
  });
  if (ok) {
    form.value = {
      employee_id: 14,
      date: new Date().toISOString().slice(0, 10),
      attendance_day_id: null,
      overtime_type: 'normal_day',
      compensation: 'paid',
      start_time: '',
      end_time: '',
      requested_minutes: 0,
      reason: ''
    };
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
    clearProblems();
  }
};

// ─── Save Action (Rule 4 Standard) ───
/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (asDraft: boolean): Record<string, string> => {
  const errors: Record<string, string> = {};
  const hasDuration = form.value.requested_minutes > 0;
  if (!form.value.employee_id) errors.employee_id = 'Employee is required.';
  if (!form.value.date) errors.date = 'Work Date is required.';
  if (!asDraft && !form.value.overtime_type) errors.overtime_type = 'Overtime Type is required.';
  if (!asDraft && !form.value.compensation) errors.compensation = 'Compensation Method is required.';
  if (!asDraft || !hasDuration) {
    if (!form.value.start_time) errors.start_time = 'Start Time is required.';
    if (!form.value.end_time) {
      errors.end_time = 'End Time is required.';
    } else if (form.value.start_time && !hasDuration) {
      errors.end_time = 'End Time must be different from Start Time.';
    }
  }
  if (!asDraft && !form.value.reason.trim()) errors.reason = 'Operational Reason is required.';
  return errors;
};

/** The employee select sits inside the "submit on behalf" card, after its toggle. */
const goToEmployee = () => {
  focusProblemTarget('[data-problem="employee_id"] .behalf-select-wrap', '[data-problem="employee_id"]');
};

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist((asDraft) =>
  fieldProblems(collectErrors(asDraft)).map((p) =>
    p.id === 'employee_id' ? { ...p, go: goToEmployee } : p
  )
);

const validateForm = (asDraft: boolean): boolean => {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors(asDraft));
  return checkProblems(asDraft);
};

const executeSave = (state: OvertimeRequestState = 'pending') => {
  if (!validateForm(state === 'draft')) return;

  const chosenEmp = employeeOptions.find(e => e.value === form.value.employee_id);
  const empParts = chosenEmp?.label.split('—') || [];
  const nameWithCode = empParts[0]?.trim() || 'Abebe Kebede';
  const roleWithBranch = empParts[1]?.trim() || 'Staff';

  const newRecord = createOvertimeRequest({
    employee_id: form.value.employee_id,
    employee_name: nameWithCode.split('(')[0].trim(),
    employee_code: nameWithCode.includes('(') ? nameWithCode.split('(')[1].replace(')', '').trim() : 'EMP-001',
    employee_role: roleWithBranch.split('•')[0].trim(),
    entity_id: 7,
    entity_name: roleWithBranch.split('•')[1]?.trim() || 'Haleta Corporate',
    date: form.value.date,
    attendance_day_id: form.value.attendance_day_id,
    overtime_type: form.value.overtime_type,
    request_state: state,
    start_at: `${form.value.date}T${form.value.start_time}:00Z`,
    end_at: `${form.value.date}T${form.value.end_time}:00Z`,
    requested_minutes: form.value.requested_minutes,
    approved_minutes: state === 'approved' ? form.value.requested_minutes : null,
    compensation: form.value.compensation,
    reason: form.value.reason
  });

  isSaved.value = true;
  showToast(state === 'draft' ? 'Overtime request saved as draft.' : `Overtime request ${newRecord.code} submitted for supervisory approval.`);

  setTimeout(() => {
    router.push('/hr/overtime-requests');
  }, 800);
};
</script>

<template>
  <div class="overtime-create-page">
    <!-- ═══ TOP BAR NAVIGATION (AGENTS.md Rule 4 & Breadcrumb Standard) ═══ -->
    <div class="top-nav-bar">
      <AppBreadcrumb :items="breadcrumbItems">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" />
        </template>
      </AppBreadcrumb>

      <div class="top-actions-cluster">
        <!-- Dynamic 3-Dots More Menu [ ⋮ ] (Draft Support AGENTS.md Rule 4) -->
        <div class="dropdown-wrap">
          <AppButton
            variant="secondary-gray"
            size="md"
            iconOnly
            @click="showDraftMenu = !showDraftMenu"
            title="More actions"
          >
            <MoreVertical :size="16" />
          </AppButton>
          <div v-if="showDraftMenu" class="dropdown-menu">
            <button type="button" class="dropdown-item" @click="executeSave('draft'); showDraftMenu = false;">
              <FileText :size="14" />
              <span>Save as Draft</span>
            </button>
          </div>
        </div>

        <!-- Clear Form Secondary Button -->
        <AppButton 
          variant="outline" 
          size="md" 
          @click="handleClearForm"
        >
          <template #icon-left><X :size="14" /></template>
          Clear Form
        </AppButton>

        <!-- Save Primary Blue Button -->
        <AppButton 
          variant="primary" 
          size="md" 
          @click="executeSave('pending')"
        >
          Request
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : 'Request'"
      @select="goToProblem"
      @action="executeSave(problemsAsDraft ? 'draft' : 'pending')"
      @close="clearProblems"
    />

    <!-- ═══ SUBMIT ON BEHALF CARD (Figma 8949:92097) ═══ -->
    <SubmitOnBehalfCard
      v-model:enabled="submitOnBehalf"
      :employee-id="form.employee_id"
      :options="employeeOptions"
      :employee="behalfEmployeePreview"
      data-problem="employee_id"
      @update:employee-id="form.employee_id = Number($event)"
    />

    <!-- ═══ MASTER CREATION CARD ═══ -->
    <div class="clean-card">
      <div class="card-header-bar">
        <div class="header-titles">
          <h2 class="card-title">Overtime Request Details</h2>
          <p class="card-subtitle">
            Log extra hours performed outside scheduled rosters in adherence to statutory Ethiopian labor proclamations.
          </p>
        </div>
      </div>

      <!-- Statutory Multiplier Information Banner -->
      <div class="statutory-rate-banner">
        <div class="rate-badge">
          <span class="rate-val">{{ currentRateInfo.multiplier }}×</span>
          <span class="rate-unit">Multiplier</span>
        </div>
        <div class="rate-details">
          <h4 class="rate-title">{{ currentRateInfo.label }}</h4>
          <p class="rate-desc">{{ currentRateInfo.description }}</p>
        </div>
      </div>

      <!-- Main Form Grid (3 Columns Responsive) -->
      <div class="form-grid-3col">
        <!-- Work Date -->
        <div class="form-group">
          <label class="form-label required">Work Date</label>
          <FormInput
            type="date"
            v-model="form.date"
            required
            :error="fieldErrors.date"
            data-problem="date"
            @update:model-value="clearFieldError('date')"
          />
        </div>

        <!-- Overtime Type (Schema line 1962: overtime_type_lookup_value_id) -->
        <div class="form-group col-span-2">
          <label class="form-label required">Overtime Type</label>
          <FormSelect
            v-model="form.overtime_type"
            :options="overtimeTypeOptions"
            placeholder="Select"
            required
            :error="fieldErrors.overtime_type"
            data-problem="overtime_type"
            @update:model-value="clearFieldError('overtime_type')"
          />
        </div>

        <!-- Compensation Method (Schema line 1968: compensation_lookup_value_id) -->
        <div class="form-group">
          <label class="form-label required">Compensation Method</label>
          <FormSelect
            v-model="form.compensation"
            :options="compensationOptions"
            placeholder="Select"
            required
            :error="fieldErrors.compensation"
            data-problem="compensation"
            @update:model-value="clearFieldError('compensation')"
          />
        </div>

        <!-- Start Time -->
        <div class="form-group">
          <label class="form-label required">Start Time</label>
          <FormInput
            type="time"
            v-model="form.start_time"
            @change="calculateDuration"
            required
            :error="fieldErrors.start_time"
            data-problem="start_time"
            @update:model-value="() => { clearFieldError('start_time'); clearFieldError('end_time'); }"
          />
        </div>

        <!-- End Time -->
        <div class="form-group">
          <label class="form-label required">End Time</label>
          <FormInput
            type="time"
            v-model="form.end_time"
            @change="calculateDuration"
            required
            :error="fieldErrors.end_time"
            data-problem="end_time"
            @update:model-value="clearFieldError('end_time')"
          />
        </div>

        <!-- Computed Duration (Readonly / Calculated) -->
        <div class="form-group">
          <label class="form-label">Computed Extra Duration</label>
          <div class="duration-display-field">
            <Clock :size="16" class="duration-icon" />
            <span class="duration-val">{{ formattedDurationHours }} hrs</span>
            <span class="duration-sub">({{ form.requested_minutes }} minutes)</span>
          </div>
        </div>

        <!-- Evidence Attendance Day (FK AttendanceDay nullable, Schema line 1961) -->
        <div class="form-group col-span-3">
          <label class="form-label">Evidence Attendance Day</label>
          <FormSelect
            v-model="form.attendance_day_id"
            :options="attendanceDayOptions"
            placeholder="Select"
          />
        </div>

        <!-- Operational Reason (Schema line 1969: reason) -->
        <div class="form-group col-span-3">
          <label class="form-label required">Operational Reason</label>
          <FormTextarea
            v-model="form.reason"
            :rows="3"
            hint="Describe the operational urgency or task (e.g. inventory audit, month-end closing, emergency repairs)."
            required
            :error="fieldErrors.reason"
            data-problem="reason"
            @update:model-value="clearFieldError('reason')"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overtime-create-page {
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
  padding: 0;
  min-height: 100vh;
}

/* ─── Top Bar Navigation (Rule 4 Standard) ─── */
.top-nav-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.top-actions-cluster {
  display: flex;
  align-items: center;
  gap: 10px;
}



.pill-not-saved {
  background-color: var(--alias-color-background-warning-subtle, #fef3c6);
  color: var(--alias-color-text-warning, #bb4d00);
}

.pill-saved {
  background-color: var(--alias-color-background-success-surface, #ecfdf5);
  color: var(--alias-color-text-success, #007a55);
}

/* 3-Dots Dropdown */
.dropdown-wrap {
  position: relative;
}

.btn-icon-more {
  width: 38px;
  height: 38px;
  border-radius: 8px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--alias-color-text-tertiary, #737373);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.btn-icon-more:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-secondary, #404040);
}

.dropdown-menu {
  position: absolute;
  top: 44px;
  left: 0;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
  min-width: 160px;
  padding: 4px;
  z-index: 100;
}

.dropdown-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background: transparent;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  text-align: left;
}

.dropdown-item:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.btn-secondary-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--alias-color-text-secondary, #404040);
  padding: 0 14px;
  height: 38px;
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
}

.btn-secondary-action:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.btn-primary-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background-color: var(--alias-color-brand-primary, #0B529C);
  color: #ffffff;
  padding: 0 16px;
  height: 38px;
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  border: none;
  cursor: pointer;
}

.btn-primary-action:hover {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

/* ─── Card Architecture ─── */
.clean-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
}

.card-header-bar {
  margin-bottom: 20px;
}

.card-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}

.card-subtitle {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 4px 0 0 0;
}

/* Statutory Rate Banner */
.statutory-rate-banner {
  display: flex;
  align-items: center;
  gap: 16px;
  background: var(--alias-color-background-info-surface, #f0f9ff);
  border: 1px solid var(--alias-color-border-info, #74d4ff);
  border-radius: 8px;
  padding: 12px 16px;
  margin-bottom: 24px;
}

.rate-badge {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  padding: 6px 14px;
  border-radius: 6px;
  min-width: 70px;
}

.rate-val {
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 700;
  line-height: 1;
}

.rate-unit {
  font-size: var(--qmt-font-size-xs, 11px);
  text-transform: uppercase;
  letter-spacing: 0;
}

.rate-details {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.rate-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-info, #0069a8);
  margin: 0;
}

.rate-desc {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-info, #0069a8);
  margin: 0;
}

/* Form Grid */
.form-grid-3col {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

@media (max-width: 900px) {
  .form-grid-3col {
    grid-template-columns: 1fr;
  }
  .col-span-2, .col-span-3 {
    grid-column: span 1 !important;
  }
}

.col-span-2 {
  grid-column: span 2;
}

.col-span-3 {
  grid-column: span 3;
}

.form-group {
  display: flex;
  flex-direction: column;
}

.form-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  margin-bottom: 4px;
}

.form-label.required::after {
  content: " *";
  color: var(--alias-color-icon-error, #e7000b);
}

.duration-display-field {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 12px;
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
}

.duration-icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.duration-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.duration-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}
</style>
