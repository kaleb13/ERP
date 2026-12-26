<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import { useRouter } from 'vue-router';
import { RotateCcw, Send } from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import { useToast } from '../../composables/useToast';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const router = useRouter();
const { toast } = useToast();

// ─── Breadcrumbs ───
const breadcrumbItems = [
  { label: 'Shift Swaps', to: '/hr/shift-swaps' },
  { label: 'Create Shift Swaps' }
];

const isSaved = ref(false);
const isSubmitting = ref(false);
const fieldErrors = reactive<Record<string, string>>({});

const clearFieldError = (key: string) => {
  if (fieldErrors[key]) delete fieldErrors[key];
};

// ─── Form Model Aligned with HR_Schema_final-v4.sql lines 1425–1450 ───
const form = ref({
  requester_id: '14',
  requester_shift_id: '',
  counterpart_id: '',
  counterpart_shift_id: '',
  reason: '',
});

// ─── Mock Data for Selection ───
interface EmployeeOption {
  id: string;
  name: string;
  role: string;
  avatar: string;
  branch: string;
}

interface ShiftOption {
  id: string;
  employee_id: string;
  date: string;
  shiftName: string;
  shiftTime: string;
  label: string;
}

const employees: EmployeeOption[] = [
  { id: '14', name: 'Abebe Kebede', role: 'Head of Sales & Retail', avatar: 'AK', branch: 'Bole Commercial Branch' },
  { id: '18', name: 'Dawit Yohannes', role: 'Senior Cashier & Merchandiser', avatar: 'DY', branch: 'Bole Commercial Branch' },
  { id: '7',  name: 'Tewodros Kassahun', role: 'Plant Security Officer', avatar: 'TK', branch: 'Bole Commercial Branch' },
  { id: '15', name: 'Sara Tefera', role: 'Retail Shift Supervisor', avatar: 'ST', branch: 'Bole Commercial Branch' },
  { id: '22', name: 'Almaz Ayana', role: 'Chief Executive Officer', avatar: 'AA', branch: 'Executive Office' },
];

const allShifts: ShiftOption[] = [
  { id: 'shift-1', employee_id: '14', date: 'Wed, Jul 29', shiftName: 'Retail Morning', shiftTime: '07:00 – 15:00', label: 'Wed, Jul 29 — Retail Morning (07:00 – 15:00)' },
  { id: 'shift-2', employee_id: '14', date: 'Fri, Jul 31', shiftName: 'Retail Morning', shiftTime: '07:00 – 15:00', label: 'Fri, Jul 31 — Retail Morning (07:00 – 15:00)' },
  { id: 'shift-3', employee_id: '18', date: 'Wed, Jul 29', shiftName: 'Retail Evening', shiftTime: '14:30 – 22:30', label: 'Wed, Jul 29 — Retail Evening (14:30 – 22:30)' },
  { id: 'shift-4', employee_id: '18', date: 'Fri, Jul 31', shiftName: 'Retail Evening', shiftTime: '14:30 – 22:30', label: 'Fri, Jul 31 — Retail Evening (14:30 – 22:30)' },
  { id: 'shift-5', employee_id: '7',  date: 'Thu, Jul 30', shiftName: 'Night Guard', shiftTime: '22:00 – 06:00', label: 'Thu, Jul 30 — Night Guard (22:00 – 06:00)' },
  { id: 'shift-6', employee_id: '15', date: 'Mon, Aug 03', shiftName: 'Supervisor Shift', shiftTime: '08:00 – 17:00', label: 'Mon, Aug 03 — Supervisor Shift (08:00 – 17:00)' },
  { id: 'shift-7', employee_id: '22', date: 'Fri, Jul 31', shiftName: 'Executive Roster', shiftTime: '09:00 – 17:00', label: 'Fri, Jul 31 — Executive Roster (09:00 – 17:00)' },
];

// Available shifts for requester
const availableRequesterShifts = computed(() => {
  return allShifts.filter(s => s.employee_id === form.value.requester_id);
});

// Counterpart colleagues (all employees except selected requester)
const availableCounterparts = computed(() => {
  return employees.filter(e => e.id !== form.value.requester_id);
});

// Available shifts for selected counterpart
const availableCounterpartShifts = computed(() => {
  if (!form.value.counterpart_id) return [];
  return allShifts.filter(s => s.employee_id === form.value.counterpart_id);
});

// When requester changes, reset the shift and reset counterpart if same
const onRequesterChange = () => {
  form.value.requester_shift_id = '';
  if (form.value.counterpart_id === form.value.requester_id) {
    form.value.counterpart_id = '';
    form.value.counterpart_shift_id = '';
  }
};

// When counterpart changes, reset counterpart shift
const onCounterpartChange = () => {
  clearFieldError('counterpart_shift_id');
  form.value.counterpart_shift_id = '';
};

const requesterOptions = computed(() =>
  employees.map(emp => ({ value: emp.id, label: `${emp.name} — ${emp.role}` }))
);

const requesterShiftOptions = computed(() =>
  availableRequesterShifts.value.map(s => ({ value: s.id, label: s.label }))
);

const counterpartOptions = computed(() => [
  { value: '', label: '(None — Create Open Giveaway Cover)' },
  ...availableCounterparts.value.map(c => ({ value: c.id, label: `${c.name} — ${c.role}` }))
]);

const counterpartShiftOptions = computed(() => [
  { value: '', label: form.value.counterpart_id ? 'Select Shift' : 'No reciprocal slot required' },
  ...availableCounterpartShifts.value.map(s => ({ value: s.id, label: s.label }))
]);

// ─── Clear Form ───
const handleClearForm = () => {
  form.value = {
    requester_id: '14',
    requester_shift_id: '',
    counterpart_id: '',
    counterpart_shift_id: '',
    reason: '',
  };
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  clearProblems();
  toast.info('Form Cleared', 'Form cleared.');
};

// ─── Submit Shift Swap Request ───
/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!form.value.requester_id) errors.requester_id = 'Requesting Employee is required.';
  if (!form.value.requester_shift_id) {
    errors.requester_shift_id = 'Assigned Shift To Give Away is required.';
  }
  if (form.value.counterpart_id && !form.value.counterpart_shift_id) {
    errors.counterpart_shift_id =
      'Select a Colleague Shift in Return, or clear the Counterpart Colleague.';
  }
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

const handleRequest = () => {
  if (!validateForm()) return;

  isSubmitting.value = true;

  setTimeout(() => {
    isSubmitting.value = false;
    isSaved.value = true;
    toast.success('Shift Swap Created', 'Shift swap request successfully created!');

    setTimeout(() => {
      router.push('/hr/shift-swaps');
    }, 1200);
  }, 600);
};
</script>

<template>
  <div class="shift-swap-create-page">
    <!-- Top Bar with Breadcrumbs & Action Buttons (Figma Node 6328:117787) -->
    <div class="create-header-bar">
      <div class="header-left">
        <AppBreadcrumb :items="breadcrumbItems" noMargin>
          <template #badge>
            <SaveStateBadge :isSaved="isSaved" :isDraft="!isSaved" />
          </template>
        </AppBreadcrumb>
      </div>

      <div class="header-actions">
        <!-- Clear Form Button -->
        <AppButton 
          variant="outline" 
          size="md"
          @click="handleClearForm"
        >
          <template #icon-left><RotateCcw :size="14" /></template>
          <span>Clear Form</span>
        </AppButton>

        <!-- Request Button (Primary Brand Blue #0B529C) -->
        <AppButton 
          variant="primary" 
          size="md"
          :disabled="isSubmitting"
          @click="handleRequest"
        >
          <template #icon-left><Send :size="14" /></template>
          <span>{{ isSubmitting ? 'Submitting...' : 'Request' }}</span>
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Request"
      @select="goToProblem"
      @action="handleRequest"
      @close="clearProblems"
    />

    <!-- Main Content Container -->
    <div class="create-form-canvas">
      <!-- Card 1: Shift Swap Configuration (Figma Node 6328:117787) -->
      <div class="qmt-form-card">
        <div class="card-section-header">
          <div class="section-title-wrap">
            <h3 class="section-title">Shift Swap Details</h3>
            <p class="section-subtitle">
              Configure peer-to-peer reciprocal exchange or create an open giveaway shift cover.
            </p>
          </div>
        </div>

        <div class="form-grid-layout">
          <!-- Row 1: Requesting Employee & Assigned Shift To Give Away -->
          <div class="form-row">
            <FormSelect
              v-model="form.requester_id"
              label="Requesting Employee"
              required
              :options="requesterOptions"
              placeholder="Select Employee"
              :error="fieldErrors.requester_id"
              data-problem="requester_id"
              @update:model-value="() => { clearFieldError('requester_id'); onRequesterChange(); }"
            />

            <FormSelect
              v-model="form.requester_shift_id"
              label="Assigned Shift To Give Away"
              required
              :options="requesterShiftOptions"
              placeholder="Select Shift"
              :error="fieldErrors.requester_shift_id"
              data-problem="requester_shift_id"
              @update:model-value="clearFieldError('requester_shift_id')"
            />
          </div>

          <!-- Row 2: Counterpart Colleague & Colleague Shift in Return -->
          <div class="form-row">
            <div class="form-field-group">
              <FormSelect
                v-model="form.counterpart_id"
                label="Counterpart Colleague"
                :options="counterpartOptions"
                placeholder="Select Colleague"
                hint="If you don't select a counter party the system will create a give away shift swap request and it will be a one way cover open to any colleague."
                @update:model-value="() => onCounterpartChange()"
              />
            </div>

            <div class="form-field-group">
              <FormSelect
                v-model="form.counterpart_shift_id"
                label="Colleague Shift in Return"
                :disabled="!form.counterpart_id"
                :options="counterpartShiftOptions"
                placeholder="Select Shift"
                :error="fieldErrors.counterpart_shift_id"
                data-problem="counterpart_shift_id"
                @update:model-value="clearFieldError('counterpart_shift_id')"
                :hint="!form.counterpart_id ? 'One-way shift cover: recipient earns coverage without sacrificing a scheduled shift slot.' : undefined"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Card 2: Reason for Swap (Figma Node 6328:118988 / 8779:68714 Rich Text) -->
      <div class="qmt-form-card">
        <div class="card-section-header">
          <div class="section-title-wrap">
            <h3 class="section-title">Reason for swap</h3>
            <p class="section-subtitle">
              Detail the operational justification, personal circumstance, or coverage arrangement for audit tracking.
            </p>
          </div>
        </div>

        <div class="editor-section-body">
          <FormRichText
            v-model="form.reason"
            minHeight="180px"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.shift-swap-create-page {
  display: flex;
  flex-direction: column;
  gap: 24px;
  width: 100%;
  padding-bottom: 60px;
  min-height: 100vh;
}

/* Header Bar */
.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 0 4px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

/* Canvas & Cards (Figma: rounded 16px, subtle border #e5e5e5, white surface) */
.create-form-canvas {
  display: flex;
  flex-direction: column;
  gap: 24px;
  width: 100%;
}

.qmt-form-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  box-shadow: 0 1px 2px rgba(10, 13, 18, 0.03);
}

.card-section-header {
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding-bottom: 16px;
}

.section-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}

.section-subtitle {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
  margin: 4px 0 0 0;
}

/* Form Grid */
.form-grid-layout {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
}

@media (max-width: 768px) {
  .form-row {
    grid-template-columns: 1fr;
  }
}

.form-field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}

.field-label {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  display: flex;
  align-items: center;
  gap: 2px;
}

.required-star {
  color: var(--alias-color-icon-error, #e7000b);
}

.select-wrapper {
  position: relative;
  width: 100%;
}

.qmt-native-select {
  width: 100%;
  height: 42px;
  padding: 0 14px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-radius: var(--alias-radius-lg, 8px);
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  outline: none;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(10, 13, 18, 0.05);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
  appearance: auto;
}

.qmt-native-select:focus {
  border-color: var(--alias-color-brand-blue-primary, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.1);
}

.qmt-native-select:disabled {
  background-color: var(--alias-color-background-secondary, #f5f5f5);
  color: var(--alias-color-text-tertiary, #737373);
  cursor: not-allowed;
  opacity: 0.8;
}

.field-helper-text {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
  margin: 2px 0 0 0;
}

.field-helper-text-muted {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
  font-style: italic;
  margin: 2px 0 0 0;
}

.editor-section-body {
  width: 100%;
}
</style>
