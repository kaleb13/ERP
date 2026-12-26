<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';

import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import SubmitOnBehalfCard, { type BehalfEmployeePreview } from '../../components/hr/SubmitOnBehalfCard.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { fieldProblems, focusProblemTarget, useProblemChecklist } from '../../composables/useProblemChecklist';
import { useToast } from '../../composables/useToast';

import {
  serviceRequestsData,
  createServiceRequest,
  updateServiceRequest,
  type HRServiceRequestRecord,
  type HRServiceRequestCategory,
  type HRServiceRequestState
} from './hrServiceRequestData';

const router = useRouter();
const route = useRoute();

// ─── EDIT MODE DETECTION ──────────────────────────────────────────────────
const editId = computed(() => {
  if (route.params.id) return Number(route.params.id);
  if (route.query.id) return Number(route.query.id);
  return null;
});

const isEditMode = computed(() => editId.value !== null);

// ─── BREADCRUMBS (Rule 3 & 4: Exact Sidebar Page Name > Sub-page) ─────────
const breadcrumbItems = computed(() => [
  { label: 'HR Service Requests', to: '/hr/service-requests' },
  { label: isEditMode.value ? 'Edit Service Request' : 'Create Service Request' }
]);

// ─── SAVE STATE (Rule 30) ─────────────────────────────────────────────────
const { toast } = useToast();
const isSaved = ref(false);
const isHydrating = ref(true);

const showToast = (msg: string) => {
  toast.success(msg);
};

// ─── FORM DATA MODEL (Strict 1:1 Schema Mapping - Intake Facts Only) ─────
const formData = ref<{
  employee_id: number;
  entity_id: number | '';
  category_lookup_value_id: HRServiceRequestCategory;
  subject: string;
  description: string;
}>({
  employee_id: 22,
  entity_id: '',
  category_lookup_value_id: 'letter',
  subject: '',
  description: ''
});

// Employee catalog
const employeeOptions = [
  { value: 22, label: 'Hana Mesfin Tadesse (EMP-0022 - Senior Financial Analyst)' },
  { value: 14, label: 'Solomon Bekele Worku (EMP-0014 - Director of HR)' },
  { value: 31, label: 'Helen Berhanu Haile (EMP-0031 - Talent Acquisition Partner)' },
  { value: 44, label: 'Dawit Tadesse Mengistu (EMP-0044 - Lead Internal Auditor)' },
  { value: 15, label: 'Yared Alemu Kassaye (EMP-0015 - Network Infrastructure Lead)' },
  { value: 12, label: 'Abebe Kebede Wolde (EMP-0012 - Head of Retail)' }
];

// Owning Entity options
const entityOptions = [
  { value: 1, label: 'Haleta Corporate Headquarters' },
  { value: 3, label: 'Haleta Addis Ababa Branch' }
];

// Service Category options (Schema enum: HR_SERVICE_REQUEST_CATEGORY)
const categoryOptions = [
  { value: 'letter', label: 'Official Employee Letter (Certificate, Bank Letter)' },
  { value: 'id_card', label: 'Staff ID & RFID Access Badge Replacement' },
  { value: 'payslip_copy', label: 'Certified Payslip Copy Request' },
  { value: 'data_correction', label: 'Profile & Statutory Data Correction' },
  { value: 'benefit_inquiry', label: 'Benefits & Medical Insurance Inquiry' },
  { value: 'general', label: 'General HR Service Inquiry' }
];

// Selected employee helper + Submit on Behalf toggle (Figma 8949:92097)
const CURRENT_USER_EMPLOYEE_ID = 22;
const submitOnBehalf = ref(false);

watch(submitOnBehalf, (enabled) => {
  if (!enabled) {
    formData.value.employee_id = CURRENT_USER_EMPLOYEE_ID;
  }
});

const selectedEmployee = computed(() => {
  return employeeOptions.find(e => e.value === formData.value.employee_id);
});

const behalfEmployeePreview = computed<BehalfEmployeePreview>(() => {
  const emp = selectedEmployee.value || employeeOptions[0];
  const name = emp.label.split(' (')[0].trim();
  const inside = emp.label.split('(')[1]?.replace(')', '') || '';
  const [code = 'EMP-0022', role = 'Staff Member'] = inside.split(' - ');
  return { id: emp.value, name, code: code.trim(), role: role.trim() };
});

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({
    formData: formData.value,
    submitOnBehalf: submitOnBehalf.value
  }),
  restoreState: (snap) => {
    submitOnBehalf.value = snap.submitOnBehalf;
    formData.value = snap.formData;
  }
});

watch(
  formData,
  () => {
    if (!isHydrating.value) {
      isSaved.value = false;
    }
  },
  { deep: true }
);

// Pre-fill on mounted (supports route query from QuickCreate modal expand)
onMounted(() => {
  isHydrating.value = true;
  // Check route queries from QuickCreateModal expand
  if (route.query.employee_id) formData.value.employee_id = Number(route.query.employee_id);
  if (route.query.entity_id) formData.value.entity_id = Number(route.query.entity_id);
  if (route.query.category) formData.value.category_lookup_value_id = route.query.category as HRServiceRequestCategory;
  if (route.query.subject) formData.value.subject = String(route.query.subject);
  if (route.query.description) formData.value.description = String(route.query.description);

  // Check edit mode
  if (isEditMode.value && editId.value) {
    const item = serviceRequestsData.value.find(r => r.id === editId.value);
    if (item) {
      formData.value.employee_id = item.employee_id;
      formData.value.entity_id = item.entity_id;
      formData.value.category_lookup_value_id = item.category_lookup_value_id;
      formData.value.subject = item.subject;
      formData.value.description = item.description || '';
      isSaved.value = true;
      captureBaseline();
    }
  }
  nextTick(() => {
    isHydrating.value = false;
  });
});

// Clear Form action (Rule 4 & 31)
const handleClearForm = () => {
  formData.value = {
    employee_id: 22,
    entity_id: '',
    category_lookup_value_id: 'letter',
    subject: '',
    description: ''
  };
  isSaved.value = false;
  fieldErrors.value = {};
  clearProblems();
  showToast('Form cleared.');
};

// ─── Problems to fix before saving ───
const fieldErrors = ref<Record<string, string>>({});

const collectErrors = (): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (submitOnBehalf.value && !formData.value.employee_id) errors.employee_id = 'Employee is required.';
  if (!formData.value.entity_id) errors.entity_id = 'Owning Entity is required.';
  if (!formData.value.category_lookup_value_id) {
    errors.category_lookup_value_id = 'Service Category is required.';
  }
  if (!formData.value.subject.trim()) errors.subject = 'Subject Headline is required.';
  return errors;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() =>
  fieldProblems(collectErrors()).map((problem) =>
    // The card holds the on-behalf switch first, so aim past it at the picker
    problem.id === 'employee_id'
      ? { ...problem, go: () => focusProblemTarget('[data-problem="employee_id"] .behalf-select-wrap', '[data-problem="employee_id"]') }
      : problem
  )
);

const validateForm = (): boolean => {
  fieldErrors.value = collectErrors();
  return checkProblems();
};

// An inline error goes away as soon as its input is fixed
watch(
  [formData, submitOnBehalf],
  () => {
    const current = collectErrors();
    Object.keys(fieldErrors.value).forEach((key) => {
      if (current[key]) fieldErrors.value[key] = current[key];
      else delete fieldErrors.value[key];
    });
  },
  { deep: true }
);

// Submit Request action (Intake creates in 'open' state with null assignee)
const handleSubmitRequest = () => {
  if (!validateForm()) return;

  const emp = employeeOptions.find(e => e.value === formData.value.employee_id);
  const empName = emp ? emp.label.split(' (')[0] : 'Employee';
  const empCode = emp ? emp.label.split('(')[1]?.split(' -')[0] || 'EMP-0000' : 'EMP-0000';

  if (isEditMode.value && editId.value) {
    updateServiceRequest(editId.value, {
      employee_id: formData.value.employee_id,
      employee_name: empName,
      employee_code: empCode,
      entity_id: Number(formData.value.entity_id),
      entity_name: formData.value.entity_id === 3 ? 'Haleta Addis Ababa Branch' : 'Haleta Corporate Headquarters',
      category_lookup_value_id: formData.value.category_lookup_value_id,
      subject: formData.value.subject.trim(),
      description: formData.value.description.trim() || null
    });
    isSaved.value = true;
    showToast('Service request updated successfully.');
  } else {
    const newRecord = createServiceRequest({
      employee_id: formData.value.employee_id,
      employee_name: empName,
      employee_code: empCode,
      department: 'Corporate Department',
      position: 'Staff Member',
      tenant_id: 1,
      entity_id: Number(formData.value.entity_id),
      entity_name: formData.value.entity_id === 3 ? 'Haleta Addis Ababa Branch' : 'Haleta Corporate Headquarters',
      category_lookup_value_id: formData.value.category_lookup_value_id,
      subject: formData.value.subject.trim(),
      description: formData.value.description.trim() || null,
      request_state_lookup_value_id: 'open',
      assigned_to_employee_id: null,
      assigned_to_name: null,
      linked_reference: null,
      resolution_note: null,
      resolved_at: null,
      user_id: 7,
      state: 'active'
    });
    isSaved.value = true;
    showToast(`Service request ${newRecord.code} submitted successfully.`);
  }

  setTimeout(() => {
    router.push('/hr/service-requests');
  }, 1000);
};
</script>

<template>
  <div class="service-request-create-page">
    <!-- ─── TOP ACTION BAR (Rule 4) ────────────────────────────────────── -->
    <!-- ─── TOP ACTION BAR (Rule 4 & 29: Zero-background, transparent) ──── -->
    <div class="creation-top-bar">
      <div class="top-bar-left">
        <AppBreadcrumb :items="breadcrumbItems" noMargin>
          <template #badge>
            <SaveStateBadge :isSaved="isSaved" />
          </template>
        </AppBreadcrumb>
      </div>

      <div class="top-bar-actions">
        <!-- Schema has no 'draft' in HR_SERVICE_REQUEST_STATE, so Rule 4 omits 3-dots draft button -->
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          @clear="handleClearForm"
          @undo="undoChanges"
        />

        <!-- Primary Save Button (Rule 4, 27: Plain text "Save", ZERO icons) -->
        <AppButton
          variant="primary"
          size="md"
          @click="handleSubmitRequest"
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
      @action="handleSubmitRequest"
      @close="clearProblems"
    />

    <!-- ─── MASTER CREATION CONTAINER ──────────────────────────────────── -->
    <div class="creation-content-container">
      <!-- Submit on Behalf Card (Figma 8949:92097) -->
      <SubmitOnBehalfCard
        v-model:enabled="submitOnBehalf"
        data-problem="employee_id"
        :employee-id="formData.employee_id"
        :options="employeeOptions"
        :employee="behalfEmployeePreview"
        @update:employee-id="formData.employee_id = Number($event)"
      />

      <!-- Card 1: Service Category & Entity Identification -->
      <div class="clean-card">
        <h3 class="card-title">Service Categorization & Entity</h3>
        <p class="section-help-text">
          Select the branch entity and statutory HR service category for this request.
        </p>

        <div class="form-grid-3">
          <FormEntitySelect
            v-model="formData.entity_id"
            :error="fieldErrors.entity_id"
            data-problem="entity_id"
            label="Owning Entity"
            :options="entityOptions"
            required
          />
          <FormSelect
            v-model="formData.category_lookup_value_id"
            :error="fieldErrors.category_lookup_value_id"
            data-problem="category_lookup_value_id"
            label="Service Category *"
            :options="categoryOptions"
          />
        </div>
      </div>

      <!-- Card 2: Subject & Detailed Ask Context (WYSIWYG Standard Rules 18 & 25) -->
      <div class="clean-card">
        <h3 class="card-title">Request Subject & Details</h3>
        <p class="section-help-text">
          Provide a concise subject headline followed by detailed operational background and context.
        </p>

        <FormInput
          v-model="formData.subject"
          :error="fieldErrors.subject"
          data-problem="subject"
          label="Subject Headline *"
          required
        />

        <FormRichText
          v-model="formData.description"
          label="Detailed Description & Operational Background"
          :max-length="5000"
        />
      </div>

    </div>
  </div>
</template>

<style scoped>
.service-request-create-page {
  padding: 0;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
}

/* Top bar (AGENTS.md Rule 4 & 29: Zero-background, transparent) */
.creation-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.top-bar-left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-clear-form {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 14px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-radius: 8px; /* Rule 6: 8-10px well-rounded rectangle */
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-clear-form:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.btn-primary-save {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 38px;
  padding: 0 22px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  border: none;
  border-radius: 8px; /* Rule 6: 8-10px well-rounded rectangle */
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-primary-save:hover {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

/* ─── STANDARDIZED WYSIWYG RICH TEXT EDITOR (Rules 18 & 25) ──────────────── */
.wysiwyg-box {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.wysiwyg-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  flex-wrap: wrap;
}

.tb-dropdown-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  padding: 4px 6px;
  border-radius: 4px;
  cursor: pointer;
}

.tb-dropdown-btn:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.tb-divider {
  width: 1px;
  height: 16px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  margin: 0 4px;
}

.tb-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  border-radius: 4px;
  font-size: var(--qmt-font-size-sm, 13px);
  cursor: pointer;
  transition: all 0.1s;
}

.tb-icon-btn:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.tb-spacer {
  flex: 1;
}

.wysiwyg-textarea {
  width: 100%;
  min-height: 160px;
  padding: 12px 16px;
  border: none;
  outline: none;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1.6;
  resize: vertical;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  font-family: inherit;
}

.wysiwyg-textarea:focus {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.wysiwyg-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 6px 14px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.char-count-text {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

/* Container */
.creation-content-container {
  max-width: 960px;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Clean card */
.clean-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
}

.card-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040); /* Rule 7 */
}

.section-help-text {
  margin: -10px 0 6px 0;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Grids */
.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

.textarea-wrap {
  margin-top: -4px;
}
</style>
