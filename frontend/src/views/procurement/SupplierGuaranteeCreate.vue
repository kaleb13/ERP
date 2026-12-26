<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormFileUpload, { type UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import {
  supplierGuaranteesStore,
  procurementContractsStore,
  type SupplierGuaranteeRecord,
  type GuaranteeType,
  guaranteeTypeOptions,
  bidSubmissionOptions,
  getLiveSupplierOptions,
  getLiveCurrencyOptions,
  getLivePurchaseOrderOptions,
  getLiveFrameworkAgreementOptions,
  getContractCurrentValue,
  getSupplierProfile,
  generateNextGuaranteeNumber,
  currencyCatalogue,
  todayIso,
  addDaysIso
} from './contractGuaranteeClaimData';
import { purchaseOrdersStore, frameworkAgreementsStore } from './purchaseOrderData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editingId = computed(() => (route.params.id ? Number(route.params.id) : null));
const existingGuarantee = computed(() =>
  editingId.value
    ? supplierGuaranteesStore.value.find((g) => g.id === editingId.value) ?? null
    : null
);
const isEditMode = computed(() => Boolean(existingGuarantee.value));
const isLocked = computed(() =>
  Boolean(existingGuarantee.value && existingGuarantee.value.status !== 'pending')
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Guarantees', to: '/procurement/guarantees' },
  ...(existingGuarantee.value
    ? [
        {
          label: existingGuarantee.value.guarantee_number,
          to: `/procurement/guarantees/${existingGuarantee.value.id}`
        },
        { label: 'Edit' }
      ]
    : [{ label: 'Create Guarantee' }])
]);

const createEmptyForm = () => ({
  guarantee_type: 'performance_bond' as GuaranteeType,
  bank_reference: '',
  issuer_name: '',
  procurement_contract_id: '',
  purchase_order_id: '',
  framework_agreement_id: '',
  bid_submission_id: '',
  supplier_id: '',
  currency_id: '1',
  guarantee_percent: 0,
  guarantee_amount: 0,
  issued_at: todayIso(),
  valid_from: todayIso(),
  valid_to: '',
  claim_deadline: '',
  warranty_start_at: '',
  warranty_end_at: '',
  release_condition: ''
});

const createDefaultForm = () => {
  if (existingGuarantee.value) {
    const g = existingGuarantee.value;
    return {
      guarantee_type: g.guarantee_type as GuaranteeType,
      bank_reference: g.bank_reference,
      issuer_name: g.issuer_name || '',
      procurement_contract_id: g.procurement_contract_id ? String(g.procurement_contract_id) : '',
      purchase_order_id: g.purchase_order_id ? String(g.purchase_order_id) : '',
      framework_agreement_id: g.framework_agreement_id ? String(g.framework_agreement_id) : '',
      bid_submission_id: g.bid_submission_id ? String(g.bid_submission_id) : '',
      supplier_id: String(g.supplier_id),
      currency_id: String(g.currency_id),
      guarantee_percent: g.guarantee_percent ?? 0,
      guarantee_amount: g.guarantee_amount,
      issued_at: g.issued_at,
      valid_from: g.valid_from,
      valid_to: g.valid_to,
      claim_deadline: g.claim_deadline || '',
      warranty_start_at: g.warranty_start_at || '',
      warranty_end_at: g.warranty_end_at || '',
      release_condition: g.release_condition || ''
    };
  }
  return {
    guarantee_type: 'performance_bond' as GuaranteeType,
    bank_reference: '',
    issuer_name: '',
    procurement_contract_id: '',
    purchase_order_id: '',
    framework_agreement_id: '',
    bid_submission_id: '',
    supplier_id: '',
    currency_id: '1',
    guarantee_percent: 0,
    guarantee_amount: 0,
    issued_at: todayIso(),
    valid_from: todayIso(),
    valid_to: '',
    claim_deadline: '',
    warranty_start_at: '',
    warranty_end_at: '',
    release_condition: ''
  };
};

const form = ref(createDefaultForm());
const uploadedFiles = ref<UploadedDocumentFile[]>(
  existingGuarantee.value?.document_files
    ? existingGuarantee.value.document_files.map((f) => ({ ...f }))
    : []
);
const fieldErrors = ref<Record<string, string>>({});
const isSaved = ref(Boolean(existingGuarantee.value));
const isDraftState = ref(Boolean(existingGuarantee.value && existingGuarantee.value.status === 'pending'));
const isWarrantyOpen = ref(false);
const isDocumentsOpen = ref(false);

const stripRichHtml = (html: string | null | undefined): string =>
  String(html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const clearError = (key: string) => {
  if (fieldErrors.value[key]) delete fieldErrors.value[key];
};

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft: isDraftState,
  captureState: () => ({
    form: form.value,
    uploadedFiles: uploadedFiles.value
  }),
  restoreState: (snap) => {
    form.value = snap.form;
    uploadedFiles.value = snap.uploadedFiles;
  },
  onAfterUndo: () => {
    fieldErrors.value = {};
  }
});
captureBaseline();

watch(
  [form, uploadedFiles],
  () => {
    isSaved.value = false;
  },
  { deep: true }
);

const supplierOptions = computed(() => getLiveSupplierOptions());
const currencyOptions = computed(() => getLiveCurrencyOptions());
const contractOptions = computed(() =>
  procurementContractsStore.value
    .filter((c) => c.state === 'active' && c.status !== 'cancelled')
    .map((c) => ({ value: String(c.id), label: `${c.contract_number} — ${c.supplier_name}` }))
);
const poOptions = computed(() => getLivePurchaseOrderOptions());
const agreementOptions = computed(() => getLiveFrameworkAgreementOptions());

const activeCurrencyCode = computed(
  () => currencyCatalogue.find((c) => String(c.id) === String(form.value.currency_id))?.code || 'ETB'
);

const securedBaseValue = computed(() => {
  if (form.value.procurement_contract_id) {
    const c = procurementContractsStore.value.find(
      (x) => String(x.id) === form.value.procurement_contract_id
    );
    return c ? getContractCurrentValue(c) : 0;
  }
  if (form.value.purchase_order_id) {
    const po = purchaseOrdersStore.value.find((x) => String(x.id) === form.value.purchase_order_id);
    return po ? po.grand_total : 0;
  }
  if (form.value.framework_agreement_id) {
    const fa = frameworkAgreementsStore.value.find(
      (x) => String(x.id) === form.value.framework_agreement_id
    );
    return fa ? Number(fa.ceiling_amount || 0) : 0;
  }
  return 0;
});

const handleContractSelect = (val: string | number | (string | number)[]) => {
  const idStr = String(Array.isArray(val) ? val[0] ?? '' : val || '');
  form.value.procurement_contract_id = idStr;
  if (!idStr) return;
  const c = procurementContractsStore.value.find((x) => String(x.id) === idStr);
  if (c) {
    form.value.supplier_id = String(c.supplier_id);
    form.value.currency_id = String(c.currency_id);
    if (form.value.guarantee_percent > 0) {
      form.value.guarantee_amount = Number(
        ((getContractCurrentValue(c) * form.value.guarantee_percent) / 100).toFixed(2)
      );
    }
  }
};

const handlePoSelect = (val: string | number | (string | number)[]) => {
  const idStr = String(Array.isArray(val) ? val[0] ?? '' : val || '');
  form.value.purchase_order_id = idStr;
  if (!idStr) return;
  const po = purchaseOrdersStore.value.find((x) => String(x.id) === idStr);
  if (po) {
    form.value.supplier_id = String(po.supplier_id);
    const cur = currencyCatalogue.find((c) => c.code === po.currency_code);
    if (cur) form.value.currency_id = String(cur.id);
    if (form.value.guarantee_percent > 0) {
      form.value.guarantee_amount = Number(
        ((po.grand_total * form.value.guarantee_percent) / 100).toFixed(2)
      );
    }
  }
};

const handleBidSelect = (val: string | number | (string | number)[]) => {
  const idStr = String(Array.isArray(val) ? val[0] ?? '' : val || '');
  form.value.bid_submission_id = idStr;
  if (!idStr) return;
  const bid = bidSubmissionOptions.find((b) => b.value === idStr);
  if (bid) {
    form.value.supplier_id = String(bid.supplier_id);
    form.value.currency_id = String(bid.currency_id);
  }
};

const handlePercentInput = (val: string | number) => {
  const pct = Math.max(0, Math.min(100, Number(val || 0)));
  form.value.guarantee_percent = pct;
  if (securedBaseValue.value > 0) {
    form.value.guarantee_amount = Number(((securedBaseValue.value * pct) / 100).toFixed(2));
  }
};

const handleAmountInput = (val: string | number) => {
  const amt = Math.max(0, Number(val || 0));
  form.value.guarantee_amount = amt;
  clearError('guarantee_amount');
  if (securedBaseValue.value > 0) {
    form.value.guarantee_percent = Number(((amt / securedBaseValue.value) * 100).toFixed(2));
  }
};

const clearForm = () => {
  if (isLocked.value) return;
  form.value = createEmptyForm();
  uploadedFiles.value = [];
  fieldErrors.value = {};
  clearProblems();
  isSaved.value = false;
  toast.info('Form reset to default values.');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!form.value.guarantee_type) errors.guarantee_type = 'Guarantee type is required.';
  if (!form.value.bank_reference.trim()) errors.bank_reference = 'Bank reference is required.';
  if (!form.value.supplier_id) errors.supplier_id = 'Supplier is required.';
  if (!form.value.currency_id) errors.currency_id = 'Currency is required.';
  if (!Number.isFinite(Number(form.value.guarantee_amount)) || Number(form.value.guarantee_amount) <= 0) {
    errors.guarantee_amount = 'Guarantee amount must be greater than 0.';
  }
  if (!form.value.valid_from) errors.valid_from = 'Valid From date is required.';
  if (!form.value.valid_to) {
    errors.valid_to = 'Valid To date is required.';
  } else if (form.value.valid_from && form.value.valid_to < form.value.valid_from) {
    errors.valid_to = 'Valid To must be on or after Valid From.';
  }
  if (!form.value.issued_at) errors.issued_at = 'Issued date is required.';
  if (form.value.claim_deadline && form.value.valid_to && form.value.claim_deadline < form.value.valid_to) {
    errors.claim_deadline = 'Claim deadline must be on or after Valid To.';
  }
  if (!stripRichHtml(form.value.release_condition)) {
    errors.release_condition = 'Release condition is required.';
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

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  form,
  () => {
    const left = collectErrors();
    fieldErrors.value = Object.fromEntries(
      Object.entries(fieldErrors.value).filter(([key]) => left[key])
    );
  },
  { deep: true }
);

const validateForm = (): boolean => {
  fieldErrors.value = collectErrors();
  return checkProblems();
};

const handleSave = () => {
  if (isLocked.value) {
    toast.error('Only Pending guarantees can be edited.');
    return;
  }
  if (!validateForm()) return;

  const sup = getSupplierProfile(form.value.supplier_id);
  const cur = currencyCatalogue.find((c) => String(c.id) === String(form.value.currency_id));
  const contractObj = form.value.procurement_contract_id
    ? procurementContractsStore.value.find((c) => String(c.id) === form.value.procurement_contract_id)
    : null;
  const poObj = form.value.purchase_order_id
    ? purchaseOrdersStore.value.find((p) => String(p.id) === form.value.purchase_order_id)
    : null;
  const faObj = form.value.framework_agreement_id
    ? frameworkAgreementsStore.value.find((f) => String(f.id) === form.value.framework_agreement_id)
    : null;
  const bidObj = form.value.bid_submission_id
    ? bidSubmissionOptions.find((b) => b.value === form.value.bid_submission_id)
    : null;

  if (existingGuarantee.value) {
    const rec = existingGuarantee.value;
    rec.guarantee_type = form.value.guarantee_type;
    rec.bank_reference = form.value.bank_reference.trim();
    rec.issuer_name = form.value.issuer_name.trim() || null;
    rec.procurement_contract_id = contractObj ? contractObj.id : null;
    rec.procurement_contract_number = contractObj ? contractObj.contract_number : null;
    rec.purchase_order_id = poObj ? poObj.id : null;
    rec.purchase_order_number = poObj ? poObj.order_number : null;
    rec.framework_agreement_id = faObj ? faObj.id : null;
    rec.framework_agreement_number = faObj ? faObj.agreement_number : null;
    rec.bid_submission_id = bidObj ? Number(bidObj.value) : null;
    rec.bid_submission_number = bidObj ? bidObj.label.split(' — ')[0].trim() : null;
    rec.supplier_id = Number(form.value.supplier_id);
    rec.supplier_name = sup.name;
    rec.currency_id = Number(form.value.currency_id);
    rec.currency_code = cur?.code || 'ETB';
    rec.guarantee_percent = Number(form.value.guarantee_percent || 0) || null;
    rec.guarantee_amount = Number(form.value.guarantee_amount);
    rec.issued_at = form.value.issued_at;
    rec.valid_from = form.value.valid_from;
    rec.valid_to = form.value.valid_to;
    rec.claim_deadline = form.value.claim_deadline || null;
    rec.warranty_start_at = form.value.warranty_start_at || null;
    rec.warranty_end_at = form.value.warranty_end_at || null;
    rec.release_condition = stripRichHtml(form.value.release_condition);
    rec.document_files = uploadedFiles.value.map((f) => ({ ...f }));
    isSaved.value = true;
    isDraftState.value = rec.status === 'pending';
    toast.success(`Updated ${rec.guarantee_number}.`);
    router.push('/procurement/guarantees');
    return;
  }

  const nextId = Math.max(0, ...supplierGuaranteesStore.value.map((g) => g.id)) + 1;
  const docId = 9700 + nextId;
  const created: SupplierGuaranteeRecord = {
    id: nextId,
    uuid: `sg-uuid-${nextId}`,
    guarantee_number: generateNextGuaranteeNumber(),
    bank_reference: form.value.bank_reference.trim(),
    issuer_name: form.value.issuer_name.trim() || null,
    guarantee_amount: Number(form.value.guarantee_amount),
    guarantee_percent: Number(form.value.guarantee_percent || 0) || null,
    issued_at: form.value.issued_at,
    valid_from: form.value.valid_from,
    valid_to: form.value.valid_to,
    claim_deadline: form.value.claim_deadline || null,
    extension_count: 0,
    released_amount: 0,
    release_condition: stripRichHtml(form.value.release_condition),
    released_at: null,
    release_reason: null,
    forfeited_amount: 0,
    forfeited_at: null,
    forfeiture_reason: null,
    warranty_start_at: form.value.warranty_start_at || null,
    warranty_end_at: form.value.warranty_end_at || null,
    guarantee_type: form.value.guarantee_type,
    procurement_contract_id: contractObj ? contractObj.id : null,
    procurement_contract_number: contractObj ? contractObj.contract_number : null,
    purchase_order_id: poObj ? poObj.id : null,
    purchase_order_number: poObj ? poObj.order_number : null,
    framework_agreement_id: faObj ? faObj.id : null,
    framework_agreement_number: faObj ? faObj.agreement_number : null,
    bid_submission_id: bidObj ? Number(bidObj.value) : null,
    bid_submission_number: bidObj ? bidObj.label.split(' — ')[0].trim() : null,
    entity_id: 2,
    supplier_id: Number(form.value.supplier_id),
    supplier_name: sup.name,
    currency_id: Number(form.value.currency_id),
    currency_code: cur?.code || 'ETB',
    bank_guarantee_id: null,
    document_id: docId,
    document_files: uploadedFiles.value.map((f) => ({ ...f, document_id: docId })),
    released_by: null,
    status: 'pending',
    state: 'active',
    approvals: [
      {
        step_order: 1,
        step_name: 'Bank Guarantee Verification',
        approver_name: 'Tigist Haile',
        approver_role: 'Finance Treasury Officer',
        status: 'pending'
      }
    ]
  };

  supplierGuaranteesStore.value.unshift(created);
  isSaved.value = true;
  isDraftState.value = true;
  toast.success(`Registered ${created.guarantee_number} for bank verification.`);
  router.push('/procurement/guarantees');
};

const documentsNote = computed(() => {
  const n = uploadedFiles.value.length;
  return `${n} ${n === 1 ? 'file' : 'files'}`;
});
</script>

<template>
  <div class="create-page">
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :is-saved="isSaved" :is-draft="isDraftState" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          :disabled="isLocked"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="md" :disabled="isLocked" @click="handleSave">
          {{ isEditMode ? 'Save' : 'Submit' }}
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="isEditMode ? 'Save' : 'Submit'"
      @select="goToProblem"
      @action="handleSave"
      @close="clearProblems"
    />

    <!-- Card 1: Core Instrument Identity, Value & Validity (3-Per-Row) -->
    <div class="form-card">
      <BaseAlert
        v-if="isLocked"
        type="subtle"
        status="warning"
        title="Verified Guarantee Locked"
        description="Instruments already verified or settled cannot be edited directly. Use Extend, Release, or Forfeit on the detail page."
      />

      <div class="form-grid-3">
        <FormSelect
          v-model="form.guarantee_type"
          label="Guarantee Type"
          :error="fieldErrors.guarantee_type"
          data-problem="guarantee_type"
          placeholder="Select Guarantee Type"
          :options="guaranteeTypeOptions"
          :required="true"
          :disabled="isLocked"
          :teleport="true"
        />
        <FormInput
          v-model="form.bank_reference"
          label="Bank Reference #"
          :error="fieldErrors.bank_reference"
          data-problem="bank_reference"
          :required="true"
          :disabled="isLocked"
          @update:model-value="clearError('bank_reference')"
        />
        <FormInput
          v-model="form.issuer_name"
          label="Issuing Bank / Insurer"
          :disabled="isLocked"
        />

        <FormSelect
          v-model="form.supplier_id"
          label="Supplier"
          placeholder="Select Supplier"
          :options="supplierOptions"
          :searchable="true"
          :error="fieldErrors.supplier_id"
          data-problem="supplier_id"
          :required="true"
          :disabled="isLocked"
          :teleport="true"
          @update:model-value="clearError('supplier_id')"
        />
        <FormSelect
          v-model="form.currency_id"
          label="Currency"
          :error="fieldErrors.currency_id"
          data-problem="currency_id"
          placeholder="Select Currency"
          :options="currencyOptions"
          :required="true"
          :disabled="isLocked"
          :teleport="true"
        />
        <FormInput
          :model-value="form.guarantee_amount"
          type="number"
          :min="0"
          :label="`Guarantee Amount (${activeCurrencyCode})`"
          :error="fieldErrors.guarantee_amount"
          data-problem="guarantee_amount"
          :required="true"
          :disabled="isLocked"
          @update:model-value="handleAmountInput"
        />

        <FormInput
          v-model="form.valid_from"
          type="date"
          label="Valid From"
          :error="fieldErrors.valid_from"
          data-problem="valid_from"
          :required="true"
          :disabled="isLocked"
          @update:model-value="clearError('valid_from')"
        />
        <FormInput
          v-model="form.valid_to"
          type="date"
          label="Valid To"
          :error="fieldErrors.valid_to"
          data-problem="valid_to"
          :required="true"
          :disabled="isLocked"
          @update:model-value="clearError('valid_to')"
        />
        <FormInput
          v-model="form.issued_at"
          type="date"
          label="Issued Date"
          :error="fieldErrors.issued_at"
          data-problem="issued_at"
          :required="true"
          :disabled="isLocked"
          @update:model-value="clearError('issued_at')"
        />
      </div>
    </div>

    <!-- Card 2: Secured Obligation & Coverage Parameters (3-Per-Row) -->
    <div class="form-card">
      <div class="form-grid-3">
        <FormSelect
          :model-value="form.procurement_contract_id"
          label="Secured Contract"
          placeholder="Select Contract"
          :options="contractOptions"
          :clearable="true"
          :searchable="true"
          :disabled="isLocked"
          :teleport="true"
          @update:model-value="handleContractSelect"
        />
        <FormSelect
          :model-value="form.purchase_order_id"
          label="Secured Purchase Order"
          placeholder="Select Purchase Order"
          :options="poOptions"
          :clearable="true"
          :searchable="true"
          :disabled="isLocked"
          :teleport="true"
          @update:model-value="handlePoSelect"
        />
        <FormSelect
          v-model="form.framework_agreement_id"
          label="Secured Framework Agreement"
          placeholder="Select Agreement"
          :options="agreementOptions"
          :clearable="true"
          :searchable="true"
          :disabled="isLocked"
          :teleport="true"
        />

        <FormSelect
          :model-value="form.bid_submission_id"
          label="Secured Bid Submission"
          placeholder="Select Bid (Bid Bonds)"
          :options="bidSubmissionOptions"
          :clearable="true"
          :disabled="isLocked"
          :teleport="true"
          @update:model-value="handleBidSelect"
        />
        <FormInput
          :model-value="form.guarantee_percent"
          type="number"
          :min="0"
          :max="100"
          label="Guarantee Share (%)"
          :disabled="isLocked"
          @update:model-value="handlePercentInput"
        />
        <FormInput
          v-model="form.claim_deadline"
          type="date"
          label="Claim Deadline"
          :error="fieldErrors.claim_deadline"
          data-problem="claim_deadline"
          :disabled="isLocked"
          @update:model-value="clearError('claim_deadline')"
        />
      </div>
    </div>

    <!-- Release Condition (Required Rich Text) -->
    <div class="form-card">
      <FormRichText
        v-model="form.release_condition"
        label="Release Condition"
        required
        placeholder=""
        :max-length="5000"
        :error="fieldErrors.release_condition"
        data-problem="release_condition"
        :disabled="isLocked"
        @update:model-value="clearError('release_condition')"
      />
    </div>

    <!-- Collapsed by Default: Warranty Coverage Dates -->
    <BaseCollapsible
      v-model="isWarrantyOpen"
      title="Warranty Coverage Window"
      :default-open="false"
      radius="lg"
    >
      <div class="form-grid-3">
        <FormInput
          v-model="form.warranty_start_at"
          type="date"
          label="Warranty Start Date"
          :disabled="isLocked"
        />
        <FormInput
          v-model="form.warranty_end_at"
          type="date"
          label="Warranty End Date"
          :disabled="isLocked"
        />
      </div>
    </BaseCollapsible>

    <!-- Collapsed by Default: Scanned Instrument Documents -->
    <BaseCollapsible
      v-model="isDocumentsOpen"
      title="Supporting Documents"
      :default-open="false"
      radius="lg"
    >
      <template v-if="uploadedFiles.length > 0" #header-right>
        <span class="collapsible-note">{{ documentsNote }}</span>
      </template>

      <FormFileUpload
        v-model="uploadedFiles"
        title="Upload Scanned Bank Guarantee or Swift Confirmation"
        helper-text="PDF, PNG, JPG · Attached to this guarantee's core document"
        :disabled="isLocked"
        uploaded-by="Abebe Kebede"
      />
    </BaseCollapsible>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  font-family: var(--qmt-font-family-sans);
}

.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  background: transparent;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.form-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 1024px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3,
  .form-grid-2 {
    grid-template-columns: 1fr;
  }
}

.collapsible-note {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}
</style>
