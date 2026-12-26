<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ChevronDown, ChevronRight } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import { formatDisplayDate } from '../../utils/dateFormat';
import { entityOptions } from './purchaseRequisitionData';
import {
  supplierScorecardsStore,
  supplierImprovementActionsStore,
  performanceActivityLogsStore,
  improvementActionTypeOptions,
  performanceSupplierOptions,
  performanceEmployeeOptions,
  performanceClaimOptions,
  type ImprovementActionType,
  getImprovementActionById,
  getPerformanceSupplierLabel,
  generateImprovementCode
} from './supplierPerformanceData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const todayIso = () => new Date().toISOString().split('T')[0];

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null);
const existing = computed(() => (editId.value ? getImprovementActionById(editId.value) : null));

const isSaved = ref(isEditMode.value);
const isFindingOpen = ref(false);
const isRequiredActionOpen = ref(false);

const form = ref({
  title: existing.value?.title ?? '',
  action_type_lookup_value_id: (existing.value?.action_type_lookup_value_id ?? 'corrective') as ImprovementActionType,
  supplier_id: existing.value?.supplier_id ?? (route.query.supplierId ? String(route.query.supplierId) : ''),
  entity_id: existing.value?.entity_id ?? 'ENT-SA',
  owner_employee_id: existing.value?.owner_employee_id ?? '',
  target_date: existing.value?.target_date ?? '',
  supplier_scorecard_id: existing.value?.supplier_scorecard_id
    ? String(existing.value.supplier_scorecard_id)
    : route.query.scorecardId
      ? String(route.query.scorecardId)
      : '',
  supplier_claim_id: existing.value?.supplier_claim_id ?? '',
  finding: existing.value?.finding ?? '',
  required_action: existing.value?.required_action ?? ''
});

const scorecardOptions = computed(() => [
  { value: '', label: 'None (Not Scorecard-Linked)' },
  ...supplierScorecardsStore.value.map((s) => ({
    value: String(s.id),
    label: `${s.scorecard_number} — ${getPerformanceSupplierLabel(s.supplier_id)} (${s.overall_score.toFixed(1)})`
  }))
]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Improvement Actions', to: '/procurement/improvement-actions' },
  { label: isEditMode.value && existing.value ? `Edit ${existing.value.code}` : 'Create Improvement Action' }
]);

const errors = ref<Record<string, string>>({});

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  captureState: () => ({ form: form.value }),
  restoreState: (snap) => {
    form.value = snap.form;
  },
  onAfterUndo: () => {
    errors.value = {};
  }
});
captureBaseline();
const stripHtml = (val: string) =>
  (val || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

watch(form, () => { isSaved.value = false; }, { deep: true });

const clearForm = () => {
  form.value = {
    title: '',
    action_type_lookup_value_id: 'corrective',
    supplier_id: '',
    entity_id: 'ENT-SA',
    owner_employee_id: '',
    target_date: '',
    supplier_scorecard_id: '',
    supplier_claim_id: '',
    finding: '',
    required_action: ''
  };
  errors.value = {};
  clearProblems();
  isSaved.value = false;
  toast.info('Form cleared.');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = () => {
  const e: Record<string, string> = {};
  if (!form.value.entity_id) e.entity_id = 'Entity is required.';
  if (!form.value.title.trim()) e.title = 'Action name is required.';
  if (!form.value.supplier_id) e.supplier_id = 'Supplier is required.';
  if (!form.value.action_type_lookup_value_id) e.action_type_lookup_value_id = 'Action type is required.';
  if (!form.value.owner_employee_id) e.owner_employee_id = 'Follow-up owner is required.';
  if (!form.value.target_date) e.target_date = 'Target due date is required.';
  if (!stripHtml(form.value.finding)) e.finding = 'Document the performance or compliance finding.';
  if (!stripHtml(form.value.required_action)) e.required_action = 'Specify the required supplier remediation action.';
  return e;
};

const openFieldSection = (key: string) => {
  if (key === 'finding') isFindingOpen.value = true;
  if (key === 'required_action') isRequiredActionOpen.value = true;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => fieldProblems(collectErrors(), openFieldSection));

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  form,
  () => {
    const left = collectErrors();
    errors.value = Object.fromEntries(
      Object.entries(errors.value).filter(([key]) => left[key])
    );
  },
  { deep: true }
);

const handleSave = () => {
  errors.value = collectErrors();
  if (!checkProblems()) {
    Object.keys(errors.value).forEach(openFieldSection);
    return;
  }

  const aId = editId.value ?? Date.now();
  const code = existing.value?.code ?? generateImprovementCode();

  const payload = {
    id: aId,
    uuid: existing.value?.uuid ?? `sia-${aId}`,
    code,
    title: form.value.title.trim(),
    finding: form.value.finding,
    required_action: form.value.required_action,
    target_date: form.value.target_date,
    completed_at: existing.value?.completed_at ?? null,
    verification_note: existing.value?.verification_note ?? '',
    verified_at: existing.value?.verified_at ?? null,
    effectiveness_note: existing.value?.effectiveness_note ?? '',
    effectiveness_verified_at: existing.value?.effectiveness_verified_at ?? null,
    action_type_lookup_value_id: form.value.action_type_lookup_value_id,
    supplier_scorecard_id: form.value.supplier_scorecard_id ? Number(form.value.supplier_scorecard_id) : null,
    supplier_claim_id: form.value.supplier_claim_id || null,
    entity_id: form.value.entity_id,
    supplier_id: form.value.supplier_id,
    owner_employee_id: form.value.owner_employee_id,
    improvement_action_status_lookup_value_id: existing.value?.improvement_action_status_lookup_value_id ?? ('open' as const),
    state: existing.value?.state ?? ('active' as const)
  };

  if (isEditMode.value && existing.value) {
    const idx = supplierImprovementActionsStore.value.findIndex((a) => a.id === editId.value);
    if (idx !== -1) supplierImprovementActionsStore.value[idx] = payload;
  } else {
    supplierImprovementActionsStore.value.unshift(payload);
    performanceActivityLogsStore.value.unshift({
      id: Date.now(),
      entityType: 'action',
      entityId: aId,
      actor: 'Hanna Girma',
      action: `opened Improvement Action ${code} (${payload.title}).`,
      timestamp: formatDisplayDate(todayIso())
    });
  }

  isSaved.value = true;
  toast.success(`${code} saved.`);
  router.push('/procurement/improvement-actions');
};
</script>

<template>
  <div class="create-page">
    <!-- Transparent Canvas Top Bar (NO Save as Draft because IMPROVEMENT_ACTION_STATUS starts at open) -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" />
        </template>
      </AppBreadcrumb>
      <div class="header-actions">
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />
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

    <div class="form-stack">
      <div class="form-card">
        <div class="form-grid-3">
          <FormEntitySelect v-model="form.entity_id" label="Entity" placeholder="Select Entity" :options="entityOptions" :error="errors.entity_id" data-problem="entity_id" required />
          <FormInput v-model="form.title" label="Action Name" :error="errors.title" data-problem="title" required />
          <FormSelect
            v-model="form.supplier_id"
            label="Supplier"
            placeholder="Select Supplier"
            :options="performanceSupplierOptions"
            :error="errors.supplier_id"
            data-problem="supplier_id"
            required
          />
          <FormSelect
            v-model="form.action_type_lookup_value_id"
            label="Action Type"
            :error="errors.action_type_lookup_value_id"
            data-problem="action_type_lookup_value_id"
            placeholder="Select Type"
            :options="improvementActionTypeOptions"
            required
          />
          <FormSelect
            v-model="form.owner_employee_id"
            label="Follow-Up Owner"
            placeholder="Select Owner"
            :options="performanceEmployeeOptions"
            :error="errors.owner_employee_id"
            data-problem="owner_employee_id"
            required
          />
          <FormInput
            v-model="form.target_date"
            type="date"
            label="Target Due Date"
            :error="errors.target_date"
            data-problem="target_date"
            required
          />
          <FormSelect
            v-model="form.supplier_scorecard_id"
            label="Linked Scorecard"
            placeholder="Select Scorecard"
            :options="scorecardOptions"
          />
          <FormSelect
            v-model="form.supplier_claim_id"
            label="Linked Supplier Claim"
            placeholder="Select Claim"
            :options="performanceClaimOptions"
          />
        </div>
      </div>

      <!-- Collapsible Finding Accordion -->
      <div class="accordion-card">
        <div class="card-accordion-header" :class="{ 'is-collapsed': !isFindingOpen }" @click="isFindingOpen = !isFindingOpen">
          <span class="card-accordion-title">Finding (Weakness Identified) <span class="req-star">*</span></span>
          <ChevronDown v-if="isFindingOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isFindingOpen" class="card-accordion-body">
          <FormRichText v-model="form.finding" :max-length="5000" :error="errors.finding" data-problem="finding" />
        </div>
      </div>

      <!-- Collapsible Required Action Accordion -->
      <div class="accordion-card">
        <div class="card-accordion-header" :class="{ 'is-collapsed': !isRequiredActionOpen }" @click="isRequiredActionOpen = !isRequiredActionOpen">
          <span class="card-accordion-title">Required Supplier Action <span class="req-star">*</span></span>
          <ChevronDown v-if="isRequiredActionOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isRequiredActionOpen" class="card-accordion-body">
          <FormRichText v-model="form.required_action" :max-length="5000" :error="errors.required_action" data-problem="required_action" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.create-page { display: flex; flex-direction: column; gap: 20px; }
.create-header-bar { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.header-actions { display: flex; align-items: center; gap: 10px; }
.form-stack { display: flex; flex-direction: column; gap: 20px; }
.form-card { background-color: var(--alias-color-background-surface-elevated, #ffffff); border: 1px solid var(--alias-color-border-subtle, #e5e5e5); border-radius: var(--alias-radius-2xl, 16px); padding: 24px; display: flex; flex-direction: column; gap: 20px; }
.form-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px 20px; }
.accordion-card { background-color: var(--alias-color-background-surface-elevated, #ffffff); border: 1px solid var(--alias-color-border-subtle, #e5e5e5); border-radius: 12px; overflow: hidden; }
.card-accordion-header { padding: 18px 24px; display: flex; align-items: center; justify-content: space-between; cursor: pointer; border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5); }
.card-accordion-header.is-collapsed { border-bottom: none; }
.card-accordion-title { font-size: var(--qmt-font-size-md, 14px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.req-star { color: var(--alias-color-icon-error, #e7000b); }
.header-chevron { color: var(--alias-color-text-tertiary, #737373); }
.card-accordion-body { padding: 20px 24px; }
@media (max-width: 820px) { .form-grid-3 { grid-template-columns: 1fr; } }
</style>
