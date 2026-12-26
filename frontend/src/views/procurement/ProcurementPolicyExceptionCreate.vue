<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { MoreVertical, ChevronDown, ChevronRight, Save } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import {
  policyExceptionsStore,
  type PolicyExceptionType,
  type ExceptionSourceKind,
  policyExceptionTypeOptions,
  exceptionSourceKindOptions,
  generateExceptionNumber
} from './policyExceptionData';
import {
  purchaseRequisitionsStore,
  getRequisitionLines,
  getEmployeeProfile,
  entityOptions,
  currencyOptions,
  budgetLineOptions,
  suggestedSupplierOptions
} from './purchaseRequisitionData';
import { rfqsStore } from './sourcingData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null);
const existing = computed(() =>
  editId.value !== null
    ? policyExceptionsStore.value.find((r) => r.id === editId.value) ?? null
    : null
);

const isSaved = ref(isEditMode.value);
const isJustificationOpen = ref(false);

const stripHtml = (val: string) =>
  (val || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const initialSourceKind: ExceptionSourceKind =
  existing.value?.source_kind ??
  (route.query.rfqId
    ? 'rfq'
    : ((route.query.sourceKind as ExceptionSourceKind) || 'requisition'));

const form = ref({
  exception_type_lookup_value_id: (existing.value?.exception_type_lookup_value_id ??
    (route.query.type as PolicyExceptionType) ??
    'over_budget') as PolicyExceptionType,
  source_kind: initialSourceKind,
  purchase_requisition_id: existing.value?.purchase_requisition_id
    ? String(existing.value.purchase_requisition_id)
    : String(route.query.prId || ''),
  rfq_id: existing.value?.rfq_id
    ? String(existing.value.rfq_id)
    : String(route.query.rfqId || ''),
  source_document_number: existing.value?.source_document_number ?? '',
  entity_id: existing.value?.entity_id ?? 'ENT-SA',
  requested_amount:
    existing.value?.requested_amount ??
    (route.query.requested ? Number(route.query.requested) : ('' as unknown as number)),
  available_amount:
    existing.value?.available_amount ??
    (route.query.available ? Number(route.query.available) : ('' as unknown as number)),
  currency_id: existing.value?.currency_id ?? 'ETB',
  budget_line_id: existing.value?.budget_line_id ?? '',
  supplier_id: existing.value?.supplier_id ?? '',
  expires_at: existing.value?.expires_at ?? '',
  justification: existing.value?.justification ?? ''
});

watch(
  () => form.value.purchase_requisition_id,
  (prIdStr) => {
    if (form.value.source_kind !== 'requisition') return;
    const pr = purchaseRequisitionsStore.value.find((p) => p.id === Number(prIdStr));
    if (pr) {
      form.value.entity_id = pr.entity_id;
      form.value.currency_id = pr.currency_id;
      const prLines = getRequisitionLines(pr.id);
      const breachedOrFirstLine =
        prLines.find((l) => l.budget_available_at_request !== null && l.estimated_amount > l.budget_available_at_request) ??
        prLines.find((l) => l.budget_line_id);
      if (breachedOrFirstLine?.budget_line_id) {
        form.value.budget_line_id = breachedOrFirstLine.budget_line_id;
      }
    }
  },
  { immediate: initialSourceKind === 'requisition' && !!route.query.prId }
);

watch(
  () => form.value.rfq_id,
  (rfqIdStr) => {
    if (form.value.source_kind !== 'rfq') return;
    const rfq = rfqsStore.value.find((r) => r.id === Number(rfqIdStr));
    if (rfq) {
      form.value.entity_id = rfq.entity_id;
      form.value.currency_id = rfq.currency_id;
      form.value.requested_amount = rfq.estimated_value;
    }
  },
  { immediate: initialSourceKind === 'rfq' && !!route.query.rfqId }
);

watch(
  form,
  () => {
    isSaved.value = false;
  },
  { deep: true }
);

const fieldErrors = ref<Record<string, string>>({});

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  captureState: () => ({ form: form.value }),
  restoreState: (snap) => {
    form.value = snap.form;
  },
  onAfterUndo: () => {
    fieldErrors.value = {};
  }
});
captureBaseline();

const requisitionOptions = computed(() =>
  purchaseRequisitionsStore.value.map((pr) => ({
    value: String(pr.id),
    label: `${pr.requisition_number} — ${pr.title}`
  }))
);

const rfqOptions = computed(() =>
  rfqsStore.value.map((r) => ({
    value: String(r.id),
    label: `${r.rfq_number} — ${r.title}`
  }))
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Policy Exceptions', to: '/procurement/policy-exceptions' },
  {
    label: isEditMode.value
      ? `Edit ${existing.value?.exception_number ?? ''}`
      : 'Create Policy Exception'
  }
]);

const topBarMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    onClick: () => handleSave(true)
  }
]);

const clearForm = () => {
  form.value.justification = '';
  form.value.requested_amount = '' as unknown as number;
  form.value.available_amount = '' as unknown as number;
  form.value.expires_at = '';
  fieldErrors.value = {};
  clearProblems();
  isSaved.value = false;
  toast.info('Form cleared.');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (isDraft: boolean): Record<string, string> => {
  const errs: Record<string, string> = {};
  if (!form.value.exception_type_lookup_value_id) errs.type = 'Rule waived is required.';
  if (!form.value.entity_id) errs.entity_id = 'Entity is required.';
  if (!isDraft && !form.value.source_kind) errs.source_kind = 'Source document type is required.';
  if (form.value.source_kind === 'requisition' && !form.value.purchase_requisition_id) {
    errs.source_doc = 'Purchase requisition is required.';
  } else if (form.value.source_kind === 'rfq' && !form.value.rfq_id) {
    errs.source_doc = 'RFQ / Tender is required.';
  } else if (form.value.source_kind === 'purchase_order' && !form.value.source_document_number.trim()) {
    errs.source_doc = 'Source document number is required.';
  }
  if (Number(form.value.requested_amount) < 0) errs.requested_amount = 'Requested amount cannot be negative.';
  if (Number(form.value.available_amount) < 0) errs.available_amount = 'Available amount cannot be negative.';
  if (!isDraft && !stripHtml(form.value.justification)) {
    errs.justification = 'Justification is required.';
  }
  return errs;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(
  (isDraft) =>
    fieldProblems(collectErrors(isDraft), (field) => {
      if (field === 'justification') isJustificationOpen.value = true;
    })
);

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  form,
  () => {
    const left = collectErrors(problemsAsDraft.value);
    fieldErrors.value = Object.fromEntries(
      Object.entries(fieldErrors.value).filter(([key]) => left[key])
    );
  },
  { deep: true }
);

const handleSave = (isDraft = false) => {
  fieldErrors.value = collectErrors(isDraft);
  if (fieldErrors.value.justification) isJustificationOpen.value = true;
  if (!checkProblems(isDraft)) return;

  const pr =
    form.value.source_kind === 'requisition'
      ? purchaseRequisitionsStore.value.find((p) => p.id === Number(form.value.purchase_requisition_id))
      : null;
  const rfq =
    form.value.source_kind === 'rfq'
      ? rfqsStore.value.find((r) => r.id === Number(form.value.rfq_id))
      : null;

  const status = isDraft ? 'draft' : 'submitted';
  const expiresAt = form.value.expires_at || null;
  const now = new Date();
  const timestamp = `${now.toISOString().split('T')[0]} ${now.toTimeString().slice(0, 5)}`;
  const reqProfile = getEmployeeProfile(pr?.requester_employee_id ?? rfq?.buyer_employee_id ?? 'EMP-104');
  const resolvedDocNo =
    pr?.requisition_number ?? rfq?.rfq_number ?? form.value.source_document_number.trim();
  const resolvedDocTitle = pr?.title ?? rfq?.title ?? 'Linked Procurement Document';

  if (isEditMode.value && existing.value) {
    Object.assign(existing.value, {
      exception_type_lookup_value_id: form.value.exception_type_lookup_value_id,
      source_kind: form.value.source_kind,
      purchase_requisition_id: pr?.id ?? null,
      rfq_id: rfq?.id ?? null,
      source_document_number: resolvedDocNo,
      source_document_title: resolvedDocTitle,
      requested_amount: Number(form.value.requested_amount) || null,
      available_amount: Number(form.value.available_amount) || null,
      currency_id: form.value.currency_id,
      entity_id: form.value.entity_id || pr?.entity_id || rfq?.entity_id || 'ENT-SA',
      budget_line_id: form.value.budget_line_id || null,
      supplier_id: form.value.supplier_id || null,
      expires_at: expiresAt,
      justification: form.value.justification,
      policy_exception_status_lookup_value_id: status
    });
    isSaved.value = true;
    toast.success(`${existing.value.exception_number} updated.`);
    router.push('/procurement/policy-exceptions');
    return;
  }

  const newId = Date.now();
  const num = generateExceptionNumber();
  policyExceptionsStore.value.unshift({
    id: newId,
    uuid: `pex-${newId}`,
    exception_number: num,
    exception_type_lookup_value_id: form.value.exception_type_lookup_value_id,
    source_kind: form.value.source_kind,
    purchase_requisition_id: pr?.id ?? null,
    rfq_id: rfq?.id ?? null,
    purchase_order_id: form.value.source_kind === 'purchase_order' ? 5001 : null,
    source_document_number: resolvedDocNo,
    source_document_title: resolvedDocTitle,
    requested_amount: Number(form.value.requested_amount) || null,
    available_amount: Number(form.value.available_amount) || null,
    currency_id: form.value.currency_id,
    justification: form.value.justification,
    expires_at: expiresAt,
    supplier_id: form.value.supplier_id || null,
    budget_line_id: form.value.budget_line_id || null,
    entity_id: form.value.entity_id || pr?.entity_id || rfq?.entity_id || 'ENT-SA',
    requester_name: reqProfile.label,
    requester_role: reqProfile.role,
    requester_avatar: reqProfile.avatar,
    submitted_at: timestamp,
    approved_at: null,
    decision_note: '',
    policy_exception_status_lookup_value_id: status,
    state: 'active'
  });

  isSaved.value = true;
  toast.success(isDraft ? `${num} saved as draft.` : `${num} submitted for approval.`);
  router.push('/procurement/policy-exceptions');
};
</script>

<template>
  <div class="pex-create-page">
    <!-- Top Bar directly on transparent canvas -->
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="false" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <BaseDropdownMenu :items="topBarMenuItems" minWidth="180px">
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="md" title="More actions" @click.stop="toggle">
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />

        <AppButton variant="primary" size="md" @click="handleSave(false)">
          Request
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : 'Request'"
      @select="goToProblem"
      @action="handleSave(problemsAsDraft)"
      @close="clearProblems"
    />

    <!-- Master Policy Exception Parameters Card -->
    <div class="clean-card form-card-body">
      <div class="form-grid-3">
        <FormEntitySelect
          v-model="form.entity_id"
          label="Entity"
          placeholder="Select Entity"
          :options="entityOptions"
          :error="fieldErrors.entity_id"
          data-problem="entity_id"
          required
        />
        <FormSelect
          v-model="form.exception_type_lookup_value_id"
          label="Rule Waived"
          placeholder="Select Rule"
          :options="policyExceptionTypeOptions"
          :error="fieldErrors.type"
          data-problem="type"
          required
        />
        <FormSelect
          v-model="form.source_kind"
          label="Source Document Type"
          placeholder="Select Source"
          :options="exceptionSourceKindOptions"
          :error="fieldErrors.source_kind"
          data-problem="source_kind"
          required
        />
      </div>

      <div class="form-grid-3">
        <FormSelect
          v-if="form.source_kind === 'requisition'"
          v-model="form.purchase_requisition_id"
          label="Purchase Requisition"
          placeholder="Select Requisition"
          :options="requisitionOptions"
          :error="fieldErrors.source_doc"
          data-problem="source_doc"
          required
        />
        <FormSelect
          v-else-if="form.source_kind === 'rfq'"
          v-model="form.rfq_id"
          label="RFQ / Tender"
          placeholder="Select RFQ"
          :options="rfqOptions"
          :error="fieldErrors.source_doc"
          data-problem="source_doc"
          required
        />
        <FormInput
          v-else
          v-model="form.source_document_number"
          label="Source Document Number"
          :error="fieldErrors.source_doc"
          data-problem="source_doc"
          required
        />
        <FormSelect
          v-model="form.budget_line_id"
          label="Budget Line"
          placeholder="Select Budget Line"
          :options="[{ value: '', label: 'Not Applicable' }, ...budgetLineOptions]"
        />
        <FormSelect
          v-model="form.supplier_id"
          label="Supplier"
          placeholder="Select Supplier"
          :options="suggestedSupplierOptions"
        />
      </div>

      <div class="card-row-divider"></div>

      <div class="form-grid-3">
        <FormSelect
          v-model="form.currency_id"
          label="Currency"
          placeholder="Select Currency"
          :options="currencyOptions"
        />
        <FormInput
          v-model.number="form.requested_amount"
          type="number"
          label="Requested Amount"
          :min="0"
          :step="1"
          :error="fieldErrors.requested_amount"
          data-problem="requested_amount"
        />
        <FormInput
          v-model.number="form.available_amount"
          type="number"
          label="Available / Allowed Amount"
          :min="0"
          :step="1"
          :error="fieldErrors.available_amount"
          data-problem="available_amount"
        />
      </div>

      <div class="form-grid-3">
        <FormInput
          v-model="form.expires_at"
          type="date"
          label="Expiry Date"
          :error="fieldErrors.expires_at"
          data-problem="expires_at"
        />
      </div>
    </div>

    <!-- Dedicated Collapsible Rich Text Card: Justification -->
    <div class="clean-card accordion-card">
      <div
        class="card-accordion-header"
        :class="{ 'is-collapsed': !isJustificationOpen }"
        @click="isJustificationOpen = !isJustificationOpen"
      >
        <span class="card-accordion-title">Justification</span>
        <ChevronDown v-if="isJustificationOpen" :size="16" class="header-chevron" />
        <ChevronRight v-else :size="16" class="header-chevron" />
      </div>
      <div v-show="isJustificationOpen" class="card-accordion-body">
        <FormRichText
          v-model="form.justification"
          :error="fieldErrors.justification"
          data-problem="justification"
          :max-length="5000"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.pex-create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.create-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.clean-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  overflow: hidden;
}

.form-card-body {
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

.card-row-divider {
  height: 1px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  width: 100%;
}

.checkbox-cards-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}

/* Collapsible Accordion Card */
.accordion-card {
  overflow: hidden;
  border-radius: 12px;
}

.card-accordion-header {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 4px;
  padding: 16px 24px;
  cursor: pointer;
  user-select: none;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  transition: background-color 0.15s ease;
}

.card-accordion-header.is-collapsed {
  border-bottom: none;
}

.card-accordion-header:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.card-accordion-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.header-chevron {
  color: var(--alias-color-text-tertiary, #737373);
  flex-shrink: 0;
}

.card-accordion-body {
  padding: 20px 24px 24px;
  border-radius: inherit;
}

@media (max-width: 960px) {
  .form-grid-3,
  .checkbox-cards-grid {
    grid-template-columns: 1fr;
  }
}
</style>
