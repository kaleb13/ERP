<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { ShieldCheck, User, FileText, Clock } from 'lucide-vue-next';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import { useToast } from '../../composables/useToast';

const router = useRouter();
const route = useRoute();

// ─── Dual Role Persona (Executive Approver vs Department Creator) ───
const userRole = ref<'approver' | 'creator'>('creator');

// ─── Breadcrumb Navigation ───
const breadcrumbItems = computed(() => [
  { label: 'Headcount Budgets', to: '/hr/headcount-planning' },
  { label: userRole.value === 'approver' ? 'Approve Headcount Budgets' : 'Create Headcount Budgets' }
]);

// ─── Lifecycle & Save State ───
const { toast } = useToast();
const isSaved = ref(false);
const isHydrating = ref(true);
const planId = computed(() => {
  const raw = route.query.id || route.params.id;
  return raw ? Number(raw) : null;
});
const isEditMode = computed(() => planId.value !== null);

// ─── Master Form State (Direct 1:1 Mapping to hr_headcount_budgets Schema) ───
// Opening an existing budget (approver view) shows its record; a new one starts empty
const reviewSample = {
  entity_id: 7,
  organization_unit_id: 5,
  fiscal_year: 'FY 2026/27',
  period_start: '2026-08-07', // 07/08/2026
  period_end: '2027-07-07',   // 07/07/2027
  approved_headcount: 5,
  annual_budget_amount: 900000,
  currency_id: 'ETB',
  budget_state: 'draft' as 'draft' | 'approved' | 'active' | 'closed',
  notes: 'Urgent workforce request to establish a dedicated in-house Talent Acquisition and People Operations team to oversee recruitment, staffing, onboarding, employee relations, and workforce planning across regional hospitality branches, ensuring each location has the right talent and operational support to meet business needs.'
};

const isReviewEntry = Boolean(route.query.id || route.params.id || route.query.role === 'approver');

const form = ref(
  isReviewEntry
    ? { ...reviewSample }
    : {
        ...reviewSample,
        entity_id: '' as number | '',
        organization_unit_id: '' as number | '',
        fiscal_year: '',
        period_start: '',
        period_end: '',
        approved_headcount: '' as number | '',
        annual_budget_amount: '' as number | '',
        notes: ''
      }
);

// Submitter Context for Approver Review Banner (Matching Image 5)
const submitterInfo = ref({
  name: 'Almaz Ayana',
  title: 'Head of People & Operation',
  unit: 'People & Culture (HR-PEOPLE)',
  initials: 'AA',
  submitted_at: '12/06/2026 at 15:40 GC',
  fiscal_target: 'FY-2027',
  branch: 'Haleta Addis Ababa Hospitality',
  monthly_cap: '75,000 ETB / mo',
  line_allocations: '5/5 Seats Distributed',
  seat_buffer: '0 Seats',
  justification: 'Urgent workforce request to establish a dedicated in-house Talent Acquisition and People Operations team to oversee recruitment, staffing, onboarding, employee relations, and workforce planning across regional hospitality branches, ensuring each location has the right talent and operational support to meet business needs.'
});

// Derived Monthly Cap Calculation for Creator Mode (annual / 12)
const computedMonthlyCapDisplay = computed(() => {
  const annual = Number(form.value.annual_budget_amount);
  if (!annual || isNaN(annual) || annual === 0) return '---- ETB / mo';
  const monthly = Math.round(annual / 12);
  return `${monthly.toLocaleString()} ${form.value.currency_id} / mo`;
});

// Options for Dropdowns
const entityOptions = [
  { value: 7, label: 'Haleta Addis Ababa Hospitality' },
  { value: 3, label: 'Haleta Technologies Group' },
  { value: 9, label: 'Haleta Logistics & Cargo' }
];

const orgUnitOptions = [
  { value: 5, label: 'People & Culture (HR-PEOPLE)' },
  { value: 3, label: 'Commercial Sales (COMM-SALES)' },
  { value: 2, label: 'Engineering & Technology (ENG-TECH)' },
  { value: 1, label: 'Finance & Compliance (FIN-CORP)' }
];

const currencyOptions = [
  { value: 'ETB', label: 'ETB' },
  { value: 'USD', label: 'USD' },
  { value: 'EUR', label: 'EUR' }
];

// Toast
const showToast = (msg: string) => {
  toast.success(msg);
};

// Actions
const handleClearForm = () => {
  form.value = {
    entity_id: '',
    organization_unit_id: '',
    fiscal_year: '',
    period_start: '',
    period_end: '',
    approved_headcount: '',
    annual_budget_amount: '',
    currency_id: 'ETB',
    budget_state: 'draft',
    notes: ''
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
  if (!form.value.entity_id) errors.entity_id = 'Owning Entity is required.';
  if (!form.value.organization_unit_id) errors.organization_unit_id = 'Organization Unit is required.';
  if (!form.value.period_start) errors.period_start = 'Effective From Date is required.';
  if (!form.value.period_end) errors.period_end = 'Effective Until Date is required.';
  if (!form.value.fiscal_year) errors.fiscal_year = 'Fiscal Year is required.';
  if (!Number(form.value.approved_headcount)) {
    errors.approved_headcount = 'Targeted Headcount Capacity is required.';
  }
  if (!form.value.currency_id) errors.currency_id = 'Currency is required.';
  if (!Number(form.value.annual_budget_amount)) {
    errors.annual_budget_amount = 'Annual Rolled-up Salary Budget is required.';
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
  fieldErrors.value = collectErrors();
  return checkProblems();
};

// An inline error goes away as soon as its input is fixed
watch(
  form,
  () => {
    const current = collectErrors();
    Object.keys(fieldErrors.value).forEach((key) => {
      if (current[key]) fieldErrors.value[key] = current[key];
      else delete fieldErrors.value[key];
    });
  },
  { deep: true }
);

const handleSave = () => {
  if (!validateForm()) return;
  isSaved.value = true;
  form.value.budget_state = 'draft';
  showToast('Headcount budget proposal saved.');
  setTimeout(() => {
    router.push('/hr/headcount-planning');
  }, 1000);
};

const handleApprove = () => {
  form.value.budget_state = 'approved';
  isSaved.value = true;
  showToast('Headcount budget formally sanctioned and approved.');
  setTimeout(() => {
    router.push('/hr/headcount-planning');
  }, 1000);
};

const handleCancel = () => {
  router.push('/hr/headcount-planning');
};

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({ form: form.value }),
  restoreState: (snap) => {
    form.value = snap.form;
  }
});

watch(
  form,
  () => {
    if (!isHydrating.value) {
      isSaved.value = false;
    }
  },
  { deep: true }
);

onMounted(() => {
  isHydrating.value = true;
  if (route.query.role === 'approver') {
    userRole.value = 'approver';
  } else if (route.query.role === 'creator') {
    userRole.value = 'creator';
  } else if (route.query.id || route.params.id) {
    userRole.value = 'approver';
  }
  if (isEditMode.value) {
    isSaved.value = true;
    captureBaseline();
  }
  nextTick(() => {
    isHydrating.value = false;
  });
});
</script>

<template>
  <div class="headcount-create-page">
    <!-- Top Action & Breadcrumb Navigation Bar (Exact to Image 3 & Image 5) -->
    <div class="page-top-action-bar">
      <!-- Breadcrumbs Cluster -->
      <div class="breadcrumb-cluster">
        <AppBreadcrumb :items="breadcrumbItems" noMargin>
          <template #badge>
            <SaveStateBadge
              :isSaved="isSaved"
              :state="userRole === 'creator' ? (isSaved ? 'saved' : 'unsaved') : form.budget_state"
            />
          </template>
        </AppBreadcrumb>
      </div>

      <!-- Right Action Cluster -->
      <div class="top-actions-cluster">
        <!-- Role Persona Switcher (For Interactive Testing between Image 3 & Image 5) -->
        <div class="role-pill-group">
          <button 
            type="button" 
            class="role-pill-btn"
            :class="{ 'role-active': userRole === 'creator' }"
            @click="userRole = 'creator'"
            title="Switch to Creator Mode (Image 3)"
          >
            <User :size="13" />
            <span>Creator</span>
          </button>
          <button 
            type="button" 
            class="role-pill-btn"
            :class="{ 'role-active': userRole === 'approver' }"
            @click="userRole = 'approver'"
            title="Switch to Approver Mode (Image 5)"
          >
            <ShieldCheck :size="13" />
            <span>Approver</span>
          </button>
        </div>

        <!-- Creator Actions (Image 3: "[ ✕ Clear Form ] [ Save ]") -->
        <template v-if="userRole === 'creator'">
          <FormClearUndoButton
            :is-undo="canUndo"
            size="md"
            @clear="handleClearForm"
            @undo="undoChanges"
          />

          <AppButton 
            variant="primary" 
            size="md" 
            @click="handleSave"
          >
            Save
          </AppButton>
        </template>

        <!-- Approver Actions (Image 5: "[ Cancel ] [ Approve ]") -->
        <template v-else>
          <AppButton 
            variant="outline" 
            size="md" 
            @click="handleCancel"
          >
            Cancel
          </AppButton>

          <AppButton 
            variant="primary" 
            size="md" 
            @click="handleApprove"
          >
            Approve
          </AppButton>
        </template>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems && userRole === 'creator'"
      :items="problemItems"
      action-label="Save"
      @select="goToProblem"
      @action="handleSave"
      @close="clearProblems"
    />

    <!-- ═══════════════════════════════════════════════════════════════════ -->
    <!-- MODE A: CREATOR FORM (Exact to Image 3: "Create Headcount Budgets") -->
    <!-- ═══════════════════════════════════════════════════════════════════ -->
    <div v-if="userRole === 'creator'" class="form-master-card">
      <!-- Row 1: Owning Entity (2 cols) -->
      <div class="form-grid-2col">
        <FormEntitySelect
          label="Owning Entity"
          v-model="form.entity_id"
          :error="fieldErrors.entity_id"
          data-problem="entity_id"
          :options="entityOptions"
          placeholder="Select Entity"
        />

        <FormSelect
          label="Organization Unit *"
          v-model="form.organization_unit_id"
          :error="fieldErrors.organization_unit_id"
          data-problem="organization_unit_id"
          :options="orgUnitOptions"
          placeholder="Select Unit"
          required
        />
      </div>

      <!-- Row 2: Effective Dates & Fiscal Year (3 cols) -->
      <div class="form-grid-3col">
        <FormInput
          v-model="form.period_start"
          :error="fieldErrors.period_start"
          data-problem="period_start"
          label="Effective From Date"
          type="date"
          required
        />

        <FormInput
          v-model="form.period_end"
          :error="fieldErrors.period_end"
          data-problem="period_end"
          label="Effective Until Date"
          type="date"
          required
        />

        <FormInput
          v-model="form.fiscal_year"
          :error="fieldErrors.fiscal_year"
          data-problem="fiscal_year"
          label="Fiscal Year"
          type="text"
          hint="This section takes the Fiscal year text Two starting letters FY and mentions the year that the effecting date will be on."
        />
      </div>

      <!-- Row 3: Targeted Headcount Capacity (Seats) * (3 cols grid with col 1 populated) -->
      <div class="form-grid-3col">
        <FormInput
          v-model="form.approved_headcount"
          :error="fieldErrors.approved_headcount"
          data-problem="approved_headcount"
          label="Targeted Headcount Capacity (Seats)"
          type="number"
          :min="0"
          required
        />
        <div></div>
        <div></div>
      </div>

      <!-- Row 4: Currency *, Annual Salary Budget *, Est. Monthly Payroll Cap (3 cols) -->
      <div class="form-grid-3col">
        <FormSelect
          label="Currency *"
          v-model="form.currency_id"
          :error="fieldErrors.currency_id"
          data-problem="currency_id"
          :options="currencyOptions"
          required
        />

        <FormInput
          v-model="form.annual_budget_amount"
          :error="fieldErrors.annual_budget_amount"
          data-problem="annual_budget_amount"
          label="Annual Rolled-up Salary Budget"
          type="number"
          :min="0"
          required
        />

        <div class="form-field-wrap">
          <label class="field-label">Est. Monthly Payroll Cap (Derived)</label>
          <div class="derived-readonly-box tabular-nums">
            {{ computedMonthlyCapDisplay }}
          </div>
        </div>
      </div>

      <!-- Row 5: Capacity Justification with Standard Rich Text Component -->
      <div class="form-field-wrap full-width mt-2">
        <FormRichText
          v-model="form.notes"
          label="Capacity Justification"
          :max-length="5000"
        />
      </div>
    </div>

    <!-- ═══════════════════════════════════════════════════════════════════ -->
    <!-- MODE B: APPROVER VIEW (Exact to Image 5: "Approve Headcount Budgets")-->
    <!-- ═══════════════════════════════════════════════════════════════════ -->
    <div v-else class="approver-view-container">
      <!-- Card 1: Submitter Context & Justification Card (Matching Image 5) -->
      <div class="approver-summary-card">
        <!-- Submitter Top Row -->
        <div class="submitter-row">
          <div class="submitter-identity-cluster">
            <!-- Avatar photo/circle -->
            <div class="submitter-photo-circle">
              <img src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=120&auto=format&fit=crop&q=80" alt="Almaz Ayana" class="submitter-avatar-img" />
            </div>

            <div class="submitter-info-stack">
              <div class="name-and-tags-row">
                <span class="submitter-display-name">{{ submitterInfo.name }}</span>
                <span class="tag-title-gray">{{ submitterInfo.title }}</span>
                <span class="tag-unit-blue">{{ submitterInfo.unit }}</span>
              </div>
              <div class="meta-subtext-line">
                <span>Submitted on {{ submitterInfo.submitted_at }}</span>
                <span class="meta-dot">•</span>
                <span>Fiscal Target: <strong>{{ submitterInfo.fiscal_target }}</strong></span>
                <span class="meta-dot">•</span>
                <span>Branch: <strong>{{ submitterInfo.branch }}</strong></span>
              </div>
            </div>
          </div>

          <!-- Awaiting Executive Approval Status Pill (Far Right) -->
          <div class="status-right-col">
            <span class="awaiting-approval-pill">
              <Clock :size="12" />
              <span>Awaiting Executive Approval</span>
            </span>
          </div>
        </div>

        <!-- Derived Stats Pill Row (Capsule Container from Image 5) -->
        <div class="derived-stats-capsule-box">
          <div class="stat-capsule-item">
            <span class="stat-capsule-text">Derived Monthly Run-Rate Cap: <strong>{{ submitterInfo.monthly_cap }}</strong></span>
          </div>
          <div class="stat-capsule-item">
            <span class="stat-capsule-text">Position Line Allocations: <strong>{{ submitterInfo.line_allocations }}</strong></span>
          </div>
          <div class="stat-capsule-item">
            <span class="stat-capsule-text">unallocated Seat Buffer: <strong>{{ submitterInfo.seat_buffer }}</strong></span>
          </div>
        </div>

        <!-- Capacity Justification Callout Box (Matching Image 5) -->
        <div class="justification-callout-panel">
          <div class="callout-header-row">
            <FileText :size="14" class="text-slate-500" />
            <span class="callout-header-title">Capacity Justification</span>
          </div>
          <p class="callout-body-paragraph">
            {{ submitterInfo.justification }}
          </p>
        </div>
      </div>

      <!-- Card 2: Budget Plan Specifications - Approver Editable (Matching Image 5) -->
      <div class="plan-specifications-card">
        <h3 class="specifications-card-title">Budget Plan Specifications - Approver Editable</h3>

        <!-- Row 1: Effective From Date *, Effective Until Date *, Fiscal Year * -->
        <div class="form-grid-3col">
          <FormInput
            v-model="form.period_start"
            label="Effective From Date"
            type="date"
            required
          />

          <FormInput
            v-model="form.period_end"
            label="Effective Until Date"
            type="date"
            required
          />

          <FormInput
            v-model="form.fiscal_year"
            label="Fiscal Year"
            type="text"
            required
            hint="This section takes the Fiscal year text Two starting letters FY and mentions the year that the effecting date will be on."
          />
        </div>

        <!-- Row 2: Targeted Headcount Capacity (Seats) *, Currency *, Annual Rolled-up Salary Budget * -->
        <div class="form-grid-3col mt-3">
          <FormInput
            v-model="form.approved_headcount"
            label="Targeted Headcount Capacity (Seats)"
            type="number"
            :min="0"
            required
          />

          <FormSelect
            label="Currency *"
            v-model="form.currency_id"
            :options="currencyOptions"
            required
          />

          <FormInput
            v-model="form.annual_budget_amount"
            label="Annual Rolled-up Salary Budget"
            type="number"
            :min="0"
            required
          />
        </div>
      </div>

      <!-- Section 3: Headcount Plan Audit Trail (Matching Image 5) -->
      <div class="audit-trail-section">
        <h3 class="audit-section-heading">Headcount Plan Audit Trail</h3>

        <div class="audit-timeline-container">
          <!-- Step 1: Headcount Planed Submitted -->
          <div class="timeline-step-row">
            <div class="timeline-bullet-col">
              <div class="bullet-dot-black"></div>
              <div class="timeline-line-connector"></div>
            </div>
            <div class="timeline-body-col">
              <div class="timeline-headline">
                <span class="font-bold text-slate-800">Headcount Planed Submitted</span>
                <span class="text-slate-600"> on 12/06/2026 at 15:40 GC</span>
              </div>
              <div class="timeline-sub-detail">
                Initiated by Almaz Ayana (Head of People & Operation)
              </div>
            </div>
          </div>

          <!-- Step 2: Executive Sanction Pending -->
          <div class="timeline-step-row">
            <div class="timeline-bullet-col">
              <div class="bullet-dot-black"></div>
            </div>
            <div class="timeline-body-col">
              <div class="timeline-headline">
                <span class="font-bold text-slate-800">Executive Sanction Pending</span>
                <span class="text-slate-600"> Awaiting Decision</span>
              </div>
              <div class="timeline-sub-detail">
                Awaiting formal review and signature from Corporate Executive Authority.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.headcount-create-page {
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
}

/* Page Top Action Bar (Rule 29: Clean transparent header) */
.page-top-action-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 0 8px 0;
  flex-wrap: wrap;
  gap: 12px;
}

.breadcrumb-cluster {
  display: flex;
  align-items: center;
  gap: 8px;
}

.breadcrumb-root-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--alias-color-text-tertiary, #737373);
  transition: color 0.15s ease;
}

.breadcrumb-root-btn:hover {
  color: var(--alias-color-text-secondary, #404040);
}

.breadcrumb-separator {
  color: var(--alias-color-text-disabled, #a1a1a1);
}

.breadcrumb-link {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  transition: color 0.15s ease;
}

.breadcrumb-link:hover {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.breadcrumb-current {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

/* Right Actions Cluster */
.top-actions-cluster {
  display: flex;
  align-items: center;
  gap: 10px;
}

.role-pill-group {
  display: inline-flex;
  background-color: var(--alias-color-background-hover, #f5f5f5);
  padding: 2px;
  border-radius: 8px;
  gap: 2px;
}

.role-pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  background: transparent;
  border: none;
  cursor: pointer;
}

.role-pill-btn.role-active {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}

.btn-secondary-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 16px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-secondary-action:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.btn-primary-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 20px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  border: none;
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: #ffffff;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-primary-action:hover {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

/* Master Form Card (Image 3) */
.form-master-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
}

/* Form Grids */
.form-grid-2col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

.form-grid-3col {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

@media (max-width: 840px) {
  .form-grid-2col,
  .form-grid-3col {
    grid-template-columns: 1fr;
  }
}

.form-field-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.form-field-wrap.full-width {
  width: 100%;
}

.field-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.required-star {
  color: var(--alias-color-icon-error, #e7000b);
}

.standard-text-input {
  height: 38px;
  padding: 0 12px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  outline: none;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  transition: border-color 0.15s ease;
}

.standard-text-input:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

.field-helper-hint {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 2px 0 0 0;
  line-height: 1.4;
}

/* Date Composite Input with GC Badge */
.date-composite-input {
  position: relative;
  display: flex;
  align-items: center;
  height: 38px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 0 10px;
}

.date-composite-input:focus-within {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

.date-cal-icon {
  color: var(--alias-color-text-tertiary, #a1a1a1);
  margin-right: 6px;
  flex-shrink: 0;
}

.date-field-inner {
  border: none;
  outline: none;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  flex: 1;
  background: transparent;
}

.gc-badge {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  background-color: var(--alias-color-background-hover, #f5f5f5);
  padding: 2px 6px;
  border-radius: 4px;
}

/* Derived Readonly Display Box */
.derived-readonly-box {
  height: 38px;
  display: flex;
  align-items: center;
  padding: 0 12px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* WYSIWYG Editor Styling (Image 3) */
.wysiwyg-container {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  overflow: hidden;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.wysiwyg-toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  flex-wrap: wrap;
}

.toolbar-group {
  display: flex;
  align-items: center;
  gap: 2px;
}

.toolbar-divider {
  width: 1px;
  height: 18px;
  background-color: var(--alias-color-border-primary, #d4d4d4);
  margin: 0 4px;
}

.toolbar-select {
  height: 28px;
  padding: 0 6px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 5px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  outline: none;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.toolbar-btn {
  width: 26px;
  height: 26px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.toolbar-btn:hover {
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  color: var(--alias-color-text-secondary, #404040);
}

.wysiwyg-content {
  min-height: 150px;
  padding: 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1.55;
  outline: none;
}

.wysiwyg-footer {
  padding: 6px 14px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  display: flex;
  justify-content: flex-start;
}

.char-count {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

/* ═══════════════════════════════════════════════════════════════════ */
/* MODE B: APPROVER STYLES (Image 5)                                  */
/* ═══════════════════════════════════════════════════════════════════ */
.approver-view-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* Card 1: Submitter Context & Justification Card */
.approver-summary-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
}

.submitter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
}

.submitter-identity-cluster {
  display: flex;
  align-items: center;
  gap: 12px;
}

.submitter-photo-circle {
  width: 44px;
  height: 44px;
  border-radius: 100px;
  overflow: hidden;
  flex-shrink: 0;
  border: 2px solid var(--alias-color-background-surface-elevated, #ffffff);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.submitter-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.submitter-info-stack {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.name-and-tags-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.submitter-display-name {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.tag-title-gray {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  background-color: var(--alias-color-background-hover, #f5f5f5);
  padding: 2px 8px;
  border-radius: 6px;
}

.tag-unit-blue {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-info, #0069a8);
  background-color: var(--alias-color-background-info-subtle, #dff2fe);
  padding: 2px 8px;
  border-radius: 6px;
  font-weight: 500;
}

.meta-subtext-line {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.meta-dot {
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

.status-right-col {
  display: flex;
  align-items: center;
}

.awaiting-approval-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background-color: var(--alias-color-background-warning-subtle, #fef3c6);
  color: var(--alias-color-text-warning, #bb4d00);
  padding: 4px 12px;
  border-radius: 100px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
}

/* Derived Stats Capsule Box (Image 5) */
.derived-stats-capsule-box {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 8px 16px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  flex-wrap: wrap;
}

.stat-capsule-item {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.stat-capsule-text strong {
  color: var(--alias-color-text-secondary, #404040);
}

/* Capacity Justification Callout Panel (Image 5) */
.justification-callout-panel {
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.callout-header-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.callout-header-title {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.callout-body-paragraph {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.5;
  margin: 0;
}

/* Card 2: Budget Plan Specifications - Approver Editable */
.plan-specifications-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
}

.specifications-card-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}

/* Section 3: Headcount Plan Audit Trail */
.audit-trail-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 4px 4px 16px 4px;
}

.audit-section-heading {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}

.audit-timeline-container {
  display: flex;
  flex-direction: column;
}

.timeline-step-row {
  display: flex;
  align-items: stretch;
  gap: 12px;
}

.timeline-bullet-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 14px;
}

.bullet-dot-black {
  width: 7px;
  height: 7px;
  background-color: var(--alias-color-text-secondary, #404040);
  border-radius: 100px;
  margin-top: 5px;
  flex-shrink: 0;
}

.timeline-line-connector {
  width: 1.5px;
  flex: 1;
  background-color: var(--alias-color-border-primary, #d4d4d4);
  margin: 3px 0;
  min-height: 24px;
}

.timeline-body-col {
  padding-bottom: 14px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.timeline-headline {
  font-size: var(--qmt-font-size-sm, 13px);
}

.timeline-sub-detail {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}
</style>
