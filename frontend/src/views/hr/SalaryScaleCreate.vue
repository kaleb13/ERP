<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  X, Sliders, Plus, Trash2,
  Calendar, Percent, CheckCircle2, ChevronDown,
  ChevronRight, Maximize2, FileSpreadsheet
} from 'lucide-vue-next';;
import IconColumnSolid from '../../components/IconColumnSolid.vue';
import BaseTabs, { type BaseTabItem } from '../../components/BaseTabs.vue';
import FormCheckbox from '../../components/FormCheckbox.vue';
import AppBreadcrumb from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import SaveStateBadge from '../../components/SaveStateBadge.vue';
import FormSelect from '../../components/FormSelect.vue';
import { useToast } from '../../composables/useToast';

const router = useRouter();
const { toast } = useToast();

// â”€â”€â”€ Active Tab State (Capsule Tabs: Salary Scale Detail vs Pay Grade & Steps) â”€â”€â”€
type TabKey = 'scale' | 'grades';
const activeTab = ref<TabKey>('scale');

const tabs: BaseTabItem<TabKey>[] = [
  { id: 'scale', label: 'Salary Scale Detail', icon: Sliders },
  { id: 'grades', label: 'Pay Grade & Steps', icon: FileSpreadsheet }
];

// â”€â”€â”€ Document State â”€â”€â”€
const isSaved = ref(false);
const showAdjustmentModal = ref(false);
const adjustmentPercent = ref(0);

// Step Modal State
const showStepModal = ref(false);
const activeStepData = ref<{
  gradeName: string;
  stepNumber: number;
  amount: number;
  incrementYears: number | null;
  description: string;
} | null>(null);

// â”€â”€â”€ SalaryMatrix Header (Schema lines 1044â€“1064: ZERO phantom fields) â”€â”€â”€
const form = ref({
  entity_id: 'Haleta Addis Ababa',
  currency_code: 'ETB',
  number_of_steps: 3,
  effective_from: '2026-05-04',
  effective_to: '',
  is_default: false
});

// â”€â”€â”€ Types (strictly aligned with schema lines 1066â€“1109) â”€â”€â”€
export interface StepCell {
  step_number: number;
  amount: number;
  increment_years: number | null;
  description: string;
}

export interface GradeCard {
  id: number;
  code: string;
  name: string;
  level: number;
  description: string;
  base_salary: number;
  ceiling_salary: number;
  is_collapsed: boolean;
  steps: StepCell[];
}

// â”€â”€â”€ Dynamic step count helper â”€â”€â”€
const stepCount = computed(() => Math.max(1, Number(form.value.number_of_steps) || 1));

// â”€â”€â”€ Helper: Create steps array â”€â”€â”€
const makeDefaultSteps = (count: number, base: number, ceiling: number): StepCell[] => {
  const steps: StepCell[] = [];
  const inc = count > 1 ? (ceiling - base) / (count - 1) : 0;
  for (let i = 1; i <= count; i++) {
    steps.push({
      step_number: i,
      amount: Math.round(base + (i - 1) * inc),
      increment_years: i === 1 ? null : 2,
      description: i === 1 ? 'Entry Baseline' : ''
    });
  }
  return steps;
};

// â”€â”€â”€ Grade Cards (Initialized matching Image 3) â”€â”€â”€
const gradeRows = ref<GradeCard[]>([
  { 
    id: 1, 
    code: 'C1', 
    name: 'Operational Support', 
    level: 1, 
    description: '', 
    base_salary: 2500, 
    ceiling_salary: 9000, 
    is_collapsed: false,
    steps: [
      { step_number: 1, amount: 2500, increment_years: null, description: 'Entry Baseline' },
      { step_number: 2, amount: 5000, increment_years: 5, description: '' },
      { step_number: 3, amount: 9000, increment_years: 2, description: '' }
    ]
  },
  { 
    id: 2, 
    code: 'C2', 
    name: '', 
    level: 2, 
    description: '', 
    base_salary: 0, 
    ceiling_salary: 0, 
    is_collapsed: false,
    steps: [
      { step_number: 1, amount: 0, increment_years: null, description: 'Entry Baseline' },
      { step_number: 2, amount: 0, increment_years: 2, description: '' },
      { step_number: 3, amount: 0, increment_years: 2, description: '' }
    ]
  }
]);

// â”€â”€â”€ Watch: Resize steps dynamically when number_of_steps changes â”€â”€â”€
watch(() => form.value.number_of_steps, (newVal) => {
  const count = Math.max(1, Number(newVal) || 1);
  gradeRows.value.forEach(row => {
    if (row.steps.length < count) {
      const lastAmt = row.steps.length > 0 ? row.steps[row.steps.length - 1].amount : row.base_salary;
      const remaining = count - row.steps.length;
      const gap = row.ceiling_salary > lastAmt ? (row.ceiling_salary - lastAmt) / (remaining + 1) : 0;
      for (let i = row.steps.length + 1; i <= count; i++) {
        row.steps.push({
          step_number: i,
          amount: Math.round(lastAmt + (i - row.steps.length) * gap),
          increment_years: 2,
          description: ''
        });
      }
    } else if (row.steps.length > count) {
      row.steps = row.steps.slice(0, count);
    }
    row.steps.forEach((s, idx) => { s.step_number = idx + 1; });
  });
});

// â”€â”€â”€ Handlers (Strict Centralized useToast Standard) â”€â”€â”€
const showToast = (msg: string) => {
  toast.success('Salary Scale', msg);
};

const handleAddGradeRow = () => {
  const count = stepCount.value;
  const nextLevel = gradeRows.value.length > 0 ? Math.max(...gradeRows.value.map(r => r.level)) + 1 : 1;
  gradeRows.value.push({
    id: Date.now(),
    code: '',
    name: '',
    level: nextLevel,
    description: '',
    base_salary: 0,
    ceiling_salary: 0,
    is_collapsed: false,
    steps: makeDefaultSteps(count, 0, 0)
  });
  showToast('New pay grade card added.');
};

const removeGradeItem = (index: number) => {
  gradeRows.value.splice(index, 1);
  showToast('Job grade card removed.');
};

const autoDistributeRow = (row: GradeCard) => {
  const count = row.steps.length;
  if (count < 2 || row.base_salary <= 0 || row.ceiling_salary <= 0) {
    return;
  }
  const inc = (row.ceiling_salary - row.base_salary) / (count - 1);
  row.steps.forEach((step, idx) => {
    step.amount = Math.round(row.base_salary + idx * inc);
  });
};

const handleApplyAdjustment = () => {
  const pct = (Number(adjustmentPercent.value) || 0) / 100;
  gradeRows.value.forEach(row => {
    row.base_salary = Math.round(row.base_salary * (1 + pct));
    row.ceiling_salary = Math.round(row.ceiling_salary * (1 + pct));
    row.steps.forEach(s => { s.amount = Math.round(s.amount * (1 + pct)); });
  });
  showAdjustmentModal.value = false;
  showToast(`Applied ${adjustmentPercent.value}% adjustment across all grades.`);
};

const openStepModal = (step: StepCell, row: GradeCard) => {
  activeStepData.value = {
    gradeName: row.name || `Level ${row.level}`,
    stepNumber: step.step_number,
    amount: step.amount,
    incrementYears: step.increment_years,
    description: step.description
  };
  showStepModal.value = true;
};

const saveStepModal = () => {
  if (!activeStepData.value) return;
  gradeRows.value.forEach(row => {
    row.steps.forEach(s => {
      if (s.step_number === activeStepData.value?.stepNumber && (row.name === activeStepData.value?.gradeName || `Level ${row.level}` === activeStepData.value?.gradeName)) {
        s.amount = activeStepData.value.amount;
        s.increment_years = activeStepData.value.incrementYears;
        s.description = activeStepData.value.description;
      }
    });
  });
  showStepModal.value = false;
  showToast('Step details updated.');
};

const clearForm = () => {
  form.value = {
    entity_id: 'Haleta Addis Ababa',
    currency_code: 'ETB',
    number_of_steps: 3,
    effective_from: '2026-05-04',
    effective_to: '',
    is_default: false
  };
  gradeRows.value = [
    { 
      id: 1, 
      code: 'C1', 
      name: '', 
      level: 1, 
      description: '', 
      base_salary: 0, 
      ceiling_salary: 0, 
      is_collapsed: false,
      steps: makeDefaultSteps(3, 0, 0)
    }
  ];
  isSaved.value = false;
  showToast('Form reset to defaults.');
};

const handleSave = () => {
  if (gradeRows.value.length === 0) {
    showToast('Please add at least one job grade card.');
    return;
  }
  isSaved.value = true;
  showToast('Salary scale saved successfully.');
};

// Breadcrumb strictly page names only (Rule: Exact Page Name from Sidebar Only, Zero Section Titles)
const breadcrumbItems = [
  { label: 'Salary Scales', to: '/hr/salary-scales' },
  { label: 'Create Salary Scale' }
];
</script>

<template>
  <div class="scale-create-page">
    <!-- â•â•â• TOP BAR (Clean Breadcrumbs Only - Zero Back Button) â•â•â• -->
    <div class="top-action-bar">
      <div class="top-bar-left">
        <AppBreadcrumb :items="breadcrumbItems">
          <template #badge>
            <SaveStateBadge :isSaved="isSaved" />
          </template>
        </AppBreadcrumb>
      </div>
      <div class="top-bar-right">
        <AppButton 
          variant="outline" 
          size="sm" 
          @click="clearForm"
        >
          <template #icon-left><X :size="14" /></template>
          Clear Form
        </AppButton>
        <AppButton 
          variant="primary" 
          size="sm" 
          @click="handleSave"
        >
          Save
        </AppButton>
      </div>
    </div>

    <!-- â•â•â• PRIMARY TABS (<BaseTabs /> Capsule Pills) â•â•â• -->
    <div class="page-tabs-container">
      <BaseTabs :tabs="tabs" v-model="activeTab" />
    </div>

    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <!-- TAB 1: SALARY SCALE DETAIL (Matching Image 5)                  -->
    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <div v-if="activeTab === 'scale'" class="scale-detail-card clean-card">
      <div class="card-section-title">Salary Scale Detail</div>

      <div class="scale-form-content">
        <!-- Row 1: 3-column parameters grid -->
        <div class="form-grid-3">
          <FormSelect
            v-model="form.entity_id"
            label="Owning Entity"
            :options="[
              { value: 'Haleta Addis Ababa', label: 'Haleta Addis Ababa' },
              { value: 'Grand Hotel', label: 'Grand Hotel' },
              { value: 'Mola Trading', label: 'Mola Trading' }
            ]"
            placeholder="Select Entity"
          />

          <div class="form-field-group">
            <label class="form-field-label">Number of Steps <span class="required-star">*</span></label>
            <input 
              type="number" 
              v-model.number="form.number_of_steps" 
              class="form-input tabular-nums" 
              min="1" 
              max="50"
              required 
            />
          </div>

          <FormSelect
            v-model="form.currency_code"
            label="Currency"
            :options="[
              { value: 'ETB', label: 'ETB' },
              { value: 'USD', label: 'USD' },
              { value: 'EUR', label: 'EUR' },
              { value: 'GBP', label: 'GBP' }
            ]"
            placeholder="Select Currency"
          />
        </div>

        <!-- Row 2: 2-column dates grid with [GC] pill -->
        <div class="form-grid-2">
          <div class="form-field-group">
            <label class="form-field-label">Effective From Date <span class="required-star">*</span></label>
            <div class="date-input-wrap">
              <Calendar :size="14" class="date-icon" />
              <input type="date" v-model="form.effective_from" class="form-input date-input" required />
              <span class="gc-pill-tag">GC</span>
            </div>
          </div>

          <div class="form-field-group">
            <label class="form-field-label">Effective Until</label>
            <div class="date-input-wrap">
              <Calendar :size="14" class="date-icon" />
              <input type="date" v-model="form.effective_to" class="form-input date-input" />
              <span class="gc-pill-tag">GC</span>
            </div>
          </div>
        </div>

        <!-- Row 3: Standalone FormCheckbox with Title & Description -->
        <div class="form-checkbox-row">
          <FormCheckbox
            v-model="form.is_default"
            label="Default Salary Scale"
            description="Designates this compensation grid as the active pay baseline for newly attached job grades in this entity."
          />
        </div>
      </div>
    </div>

    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <!-- TAB 2: PAY GRADE & STEPS (Matching Image 3)                    -->
    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <div v-if="activeTab === 'grades'" class="pay-grades-container">
      <!-- Section Outer Card -->
      <div class="clean-card pay-grades-master-card">
        <div class="pay-grades-header-row">
          <div class="pay-grades-header-text">
            <h2 class="pay-grades-title">Pay Grade &amp; Steps</h2>
            <p class="pay-grades-subtitle">
              Configure pay grade bands with base and ceiling salary guardrails. Each card features its complete step progression below with amounts, wait years, and descriptions directly editable without opening any modal.
            </p>
          </div>
          <div class="pay-grades-header-action">
            <button 
              type="button" 
              class="btn-adjust-all" 
              @click="showAdjustmentModal = true"
            >
              <span>Adjust All</span>
              <Percent :size="13" class="btn-icon-pct" />
            </button>
          </div>
        </div>

        <!-- Stacked Grade Cards Repeater -->
        <div class="grade-cards-repeater">
          <div 
            v-for="(row, idx) in gradeRows" 
            :key="row.id" 
            class="grade-repeater-card"
          >
            <!-- Card Header: Title, Level Badge, Chevron, Delete -->
            <div class="grade-card-bar" @click="row.is_collapsed = !row.is_collapsed">
              <div class="grade-bar-left">
                <span class="grade-bar-name">{{ row.name || '--' }}</span>
                <span class="grade-bar-level-pill">Level {{ row.level }}</span>
                <button type="button" class="btn-bar-toggle" @click.stop="row.is_collapsed = !row.is_collapsed">
                  <ChevronDown v-if="!row.is_collapsed" :size="15" />
                  <ChevronRight v-else :size="15" />
                </button>
              </div>
              <div class="grade-bar-right" @click.stop>
                <button 
                  v-if="gradeRows.length > 1"
                  type="button" 
                  class="btn-card-trash" 
                  @click="removeGradeItem(idx)" 
                  title="Remove Grade Band"
                >
                  <Trash2 :size="14" />
                </button>
              </div>
            </div>

            <!-- Card Body: Form Fields & Steps Table -->
            <div v-if="!row.is_collapsed" class="grade-card-content">
              <!-- 3-Column Inputs: Grade Name, Base Salary, Ceiling Salary -->
              <div class="grade-fields-grid-3">
                <div class="form-field-group">
                  <label class="form-field-label">Grade Name <span class="required-star">*</span></label>
                  <input 
                    type="text" 
                    v-model="row.name" 
                    class="form-input" 
                  />
                </div>

                <div class="form-field-group">
                  <label class="form-field-label">Base Salary</label>
                  <input 
                    type="number" 
                    v-model.number="row.base_salary" 
                    class="form-input tabular-nums" 
                    @change="autoDistributeRow(row)"
                  />
                </div>

                <div class="form-field-group">
                  <label class="form-field-label">Ceiling Salary</label>
                  <input 
                    type="number" 
                    v-model.number="row.ceiling_salary" 
                    class="form-input tabular-nums" 
                    @change="autoDistributeRow(row)"
                  />
                </div>
              </div>

              <!-- Full-Width Input: Grade Description -->
              <div class="form-field-group grade-desc-group">
                <label class="form-field-label">Grade Description</label>
                <input 
                  type="text" 
                  v-model="row.description" 
                  class="form-input" 
                />
              </div>

              <!-- Inline Steps Sub-Table (Rule 11) -->
              <div class="grade-steps-table-wrapper">
                <table class="repeater-steps-table">
                  <thead>
                    <tr>
                      <th class="th-no" style="width: 50px;">No.</th>
                      <th class="th-amount">Monthly Amount</th>
                      <th class="th-wait">Wait Year to Qualify</th>
                      <th class="th-actions" style="width: 44px; text-align: right;">
                        <IconColumnSolid :size="14" class="header-col-icon" />
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(step, sIdx) in row.steps" :key="step.step_number">
                      <td class="td-no">{{ sIdx + 1 }}</td>
                      <td class="td-amount">
                        <div class="step-amount-cell">
                          <input 
                            type="number" 
                            v-model.number="step.amount" 
                            class="step-amount-input tabular-nums"
                          />
                          <span class="step-currency-label">{{ form.currency_code }}</span>
                        </div>
                      </td>
                      <td class="td-wait">
                        <span v-if="step.step_number === 1" class="step-baseline-text">
                          Entry Baseline
                        </span>
                        <div v-else class="step-wait-input-wrap">
                          <input 
                            type="number" 
                            v-model.number="step.increment_years" 
                            class="step-wait-input tabular-nums"
                            min="1"
                            max="10"
                          />
                        </div>
                      </td>
                      <td class="td-actions" style="text-align: right;">
                        <button 
                          type="button" 
                          class="btn-step-expand" 
                          @click="openStepModal(step, row)" 
                          title="Expand Step Details"
                        >
                          <Maximize2 :size="13" />
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
                <div class="table-progress-note">
                  Automatic Progress Path Configuration for this Grade.
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Add Grade Band Action -->
        <div class="add-grade-action-row">
          <button type="button" class="btn-add-grade" @click="handleAddGradeRow">
            <Plus :size="14" />
            <span>Add Grade Band</span>
          </button>
        </div>
      </div>
    </div>

    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <!-- MODAL: APPLY GLOBAL SCALE ADJUSTMENT (Matching Image 2)        -->
    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <div v-if="showAdjustmentModal" class="modal-backdrop" @click="showAdjustmentModal = false">
      <div class="modal-dialog-box" @click.stop>
        <div class="modal-dialog-header">
          <h3 class="modal-dialog-title">Apply Global Scale Adjestment</h3>
          <button type="button" class="btn-modal-close" @click="showAdjustmentModal = false">
            <X :size="16" />
          </button>
        </div>

        <div class="modal-dialog-body">
          <p class="modal-desc-text">
            Apply a percentage increase or decrease across all grade rows and their step amounts. Useful for cost of living adjustments or fiscal-year scale revisions.
          </p>

          <div class="modal-input-group">
            <label class="modal-input-label">Adjustment Percentage (%)</label>
            <input 
              type="number" 
              v-model.number="adjustmentPercent" 
              class="modal-text-input tabular-nums" 
              placeholder="0"
            />
          </div>
        </div>

        <div class="modal-dialog-footer">
          <AppButton variant="primary" size="sm" @click="handleApplyAdjustment">
            Apply Adjustment
          </AppButton>
        </div>
      </div>
    </div>

    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <!-- MODAL: EXPAND STEP ROW MODAL (Rule 11 Expand Modal)            -->
    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <div v-if="showStepModal && activeStepData" class="modal-backdrop" @click="showStepModal = false">
      <div class="modal-dialog-box" @click.stop>
        <div class="modal-dialog-header">
          <h3 class="modal-dialog-title">{{ activeStepData.gradeName }} â€” Step {{ activeStepData.stepNumber }}</h3>
          <button type="button" class="btn-modal-close" @click="showStepModal = false">
            <X :size="16" />
          </button>
        </div>

        <div class="modal-dialog-body">
          <div class="form-grid-2">
            <div class="form-field-group">
              <label class="form-field-label">Monthly Amount ({{ form.currency_code }})</label>
              <input 
                type="number" 
                v-model.number="activeStepData.amount" 
                class="form-input tabular-nums" 
              />
            </div>
            <div class="form-field-group">
              <label class="form-field-label">Wait Years to Qualify</label>
              <input 
                v-if="activeStepData.stepNumber > 1"
                type="number" 
                v-model.number="activeStepData.incrementYears" 
                class="form-input tabular-nums" 
                min="1"
                max="10"
              />
              <input 
                v-else
                type="text" 
                value="Entry Baseline" 
                class="form-input" 
                disabled 
              />
            </div>
          </div>

          <div class="form-field-group mt-3">
            <label class="form-field-label">Progression Description</label>
            <input 
              type="text" 
              v-model="activeStepData.description" 
              class="form-input" 
            />
          </div>
        </div>

        <div class="modal-dialog-footer">
          <AppButton variant="primary" size="sm" @click="saveStepModal">
            Save Details
          </AppButton>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
/* SALARY SCALE CREATE PAGE                     */
/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

.scale-create-page {
  min-height: 100vh;
  padding: 0;
  background-color: var(--alias-color-background-primary, #fafafa);
}

/* â•â•â• TOP ACTION BAR â•â•â• */
.top-action-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.top-bar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}





.top-bar-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-secondary-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 14px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-secondary-action:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.btn-primary-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 18px;
  background: var(--alias-color-background-brand-blue, #0b529c);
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

/* â•â•â• TOAST BANNER â•â•â• */
/* â•â•â• PRIMARY TABS (<BaseTabs /> Capsule Container) â•â•â• */
.page-tabs-container {
  margin-bottom: 18px;
}

/* â•â•â• CARD BASES â•â•â• */
.clean-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
}

/* â•â•â• TAB 1: SALARY SCALE DETAIL (Matching Image 5) â•â•â• */
.scale-detail-card {
  padding: 22px 24px 28px;
}

.card-section-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  margin-bottom: 20px;
}

.scale-form-content {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

@media (max-width: 860px) {
  .form-grid-3,
  .form-grid-2 {
    grid-template-columns: 1fr;
  }
}

.form-field-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.form-field-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.required-star {
  color: var(--alias-color-icon-error, #e7000b);
}

.form-input {
  width: 100%;
  height: 38px;
  padding: 0 12px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.form-input:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
  outline: none;
}

.form-select {
  width: 100%;
  height: 38px;
  padding: 0 12px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  cursor: pointer;
  transition: border-color 0.15s, box-shadow 0.15s;
  appearance: auto;
}
.form-select:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
  outline: none;
}

.date-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}
.date-icon {
  position: absolute;
  left: 10px;
  color: var(--alias-color-text-tertiary, #737373);
  pointer-events: none;
  z-index: 1;
}
.date-input {
  padding: 0 40px 0 32px;
}
.gc-pill-tag {
  position: absolute;
  right: 8px;
  padding: 2px 6px;
  background: var(--alias-color-background-info-subtle, #dff2fe);
  color: var(--alias-color-text-info, #0069a8);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  border-radius: 4px;
  letter-spacing: 0;
}

.form-checkbox-row {
  margin-top: 4px;
}

/* â•â•â• TAB 2: PAY GRADE & STEPS (Matching Image 3) â•â•â• */
.pay-grades-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pay-grades-master-card {
  padding: 22px 24px 28px;
}

.pay-grades-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 22px;
}

.pay-grades-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}

.pay-grades-subtitle {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.5;
  margin: 4px 0 0;
  max-width: 720px;
}

.btn-adjust-all {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 34px;
  padding: 0 14px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.btn-adjust-all:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
  color: var(--alias-color-text-brand-primary, #0b529c);
}
.btn-icon-pct {
  color: var(--alias-color-text-tertiary, #737373);
}

/* Stacked Repeater Cards */
.grade-cards-repeater {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 16px;
}

.grade-repeater-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  padding: 16px 18px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.02);
  transition: border-color 0.15s ease;
}
.grade-repeater-card:hover {
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.grade-card-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  user-select: none;
  padding: 2px 0;
}

.grade-bar-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.grade-bar-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.grade-bar-level-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 10px;
  background-color: var(--alias-color-background-info-subtle, #dff2fe);
  color: var(--alias-color-text-info, #0069a8);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  border-radius: 9999px;
}

.btn-bar-toggle {
  display: inline-flex;
  align-items: center;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
}

.btn-card-trash {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #a1a1a1);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-card-trash:hover {
  color: var(--alias-color-icon-error, #e7000b);
  background-color: var(--alias-color-background-error-subtle, #ffe2e2);
}

.grade-card-content {
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.grade-fields-grid-3 {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr;
  gap: 14px;
}

@media (max-width: 800px) {
  .grade-fields-grid-3 {
    grid-template-columns: 1fr;
  }
}

.grade-desc-group {
  width: 100%;
}

/* Steps Sub-Table */
.grade-steps-table-wrapper {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  overflow: hidden;
}

.repeater-steps-table {
  width: 100%;
  border-collapse: collapse;
}

.repeater-steps-table th {
  height: 34px;
  padding: 6px 14px;
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  text-align: left;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.repeater-steps-table td {
  height: 38px;
  padding: 6px 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.repeater-steps-table tr:last-child td {
  border-bottom: none;
}

.td-no {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.step-amount-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}

.step-amount-input {
  width: 110px;
  height: 30px;
  padding: 0 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 6px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-surface-elevated, #ffffff);
}
.step-amount-input:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  outline: none;
}

.step-currency-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.step-baseline-text {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.step-wait-input-wrap {
  display: flex;
  align-items: center;
}

.step-wait-input {
  width: 60px;
  height: 30px;
  padding: 0 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 6px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-surface-elevated, #ffffff);
}
.step-wait-input:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  outline: none;
}

.header-col-icon {
  color: var(--alias-color-text-tertiary, #737373);
}

.btn-step-expand {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-step-expand:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.table-progress-note {
  padding: 10px 14px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.add-grade-action-row {
  margin-top: 4px;
}

.btn-add-grade {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 14px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-add-grade:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

/* â•â•â• MODAL: APPLY GLOBAL SCALE ADJUSTMENT (Matching Image 2) â•â•â• */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background-color: rgba(15, 23, 42, 0.4);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  z-index: 999;
  padding: var(--qmt-modal-top-offset, clamp(48px, 7vh, 72px)) 24px var(--qmt-modal-bottom-offset, 40px);
}

.modal-dialog-box {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 12px;
  width: 100%;
  max-width: 520px;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1);
  overflow: hidden;
  animation: modalPop 0.18s ease-out;
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  display: flex;
  flex-direction: column;
}

@keyframes modalPop {
  from { transform: scale(0.96); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}

.modal-dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 22px 14px;
}

.modal-dialog-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}

.btn-modal-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-modal-close:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.modal-dialog-body {
  padding: 0 22px 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-desc-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.5;
  margin: 0;
}

.modal-input-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.modal-input-label {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.modal-text-input {
  width: 100%;
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  transition: border-color 0.15s, box-shadow 0.15s;
}
.modal-text-input:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.1);
  outline: none;
}

.modal-dialog-footer {
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  justify-content: flex-end;
}

.btn-modal-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 38px;
  padding: 0 20px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.btn-modal-primary:hover {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

/* Helpers */
.tabular-nums {
  font-variant-numeric: tabular-nums;
}
.mt-3 { margin-top: 12px; }
</style>
