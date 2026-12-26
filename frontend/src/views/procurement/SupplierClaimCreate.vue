<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { MoreVertical, Save, FileText, List } from 'lucide-vue-next';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormFileUpload, { type UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import {
  supplierClaimsStore,
  procurementContractsStore,
  type SupplierClaimRecord,
  type SupplierClaimLineRecord,
  type SupplierClaimType,
  supplierClaimTypeOptions,
  escalationLevelOptions,
  getLiveSupplierOptions,
  getLiveCurrencyOptions,
  getLivePurchaseOrderOptions,
  getLiveGoodsReceiptOptions,
  getLiveGoodsInspectionOptions,
  getLiveSupplierReturnOptions,
  getLiveSupplierInvoiceOptions,
  getLiveMeasurementOptions,
  getLiveProductOptions,
  getSupplierProfile,
  generateNextClaimNumber,
  currencyCatalogue,
  measurementCatalogue,
  todayIso,
  addDaysIso,
  formatCurrency
} from './contractGuaranteeClaimData';
import { purchaseOrdersStore } from './purchaseOrderData';
import {
  goodsReceiptsStore,
  goodsInspectionsStore,
  supplierReturnsStore
} from './goodsReceiptData';
import { supplierInvoicesStore } from './invoiceMatchingData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editingId = computed(() => (route.params.id ? Number(route.params.id) : null));
const existingClaim = computed(() =>
  editingId.value ? supplierClaimsStore.value.find((c) => c.id === editingId.value) ?? null : null
);
const isEditMode = computed(() => Boolean(existingClaim.value));
const isLocked = computed(() =>
  Boolean(existingClaim.value && existingClaim.value.status !== 'draft')
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Claims', to: '/procurement/claims' },
  ...(existingClaim.value
    ? [
        {
          label: existingClaim.value.claim_number,
          to: `/procurement/claims/${existingClaim.value.id}`
        },
        { label: 'Edit' }
      ]
    : [{ label: 'Create Supplier Claim' }])
]);

type TabId = 'details' | 'lines';
const activeTab = ref<TabId>('details');
const fieldErrors = ref<Record<string, string>>({});
const isSaved = ref(Boolean(existingClaim.value));
const isDraftState = ref(Boolean(existingClaim.value && existingClaim.value.status === 'draft'));
const isHydrating = ref(false);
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

const createDefaultForm = () => ({
  claim_type: 'quality' as SupplierClaimType,
  supplier_id: '',
  currency_id: '1',
  response_due_at: '',
  escalation_level: '0',
  purchase_order_id: '',
  goods_receipt_id: '',
  goods_inspection_id: '',
  procurement_contract_id: '',
  supplier_return_id: '',
  supplier_invoice_reference_id: '',
  description: ''
});

interface ClaimLineDraft {
  id: number;
  line_number: number;
  description: string;
  product_id: string;
  claimed_quantity: number | null;
  measurement_id: string;
  measurement_unit: string;
  claimed_amount: number;
}

const makeDefaultLine = (num = 1): ClaimLineDraft => ({
  id: Date.now() + num + Math.floor(Math.random() * 1000),
  line_number: num,
  description: '',
  product_id: '',
  claimed_quantity: null,
  measurement_id: '',
  measurement_unit: '',
  claimed_amount: 0
});

const form = ref(createDefaultForm());
// Always initialize with at least 1 default/example row
const lines = ref<ClaimLineDraft[]>([]);
const uploadedFiles = ref<UploadedDocumentFile[]>([]);

const tabOptions = computed<BaseTabItem<TabId>[]>(() => [
  { id: 'details', label: 'Claim Details', icon: FileText },
  { id: 'lines', label: 'Claim Lines', icon: List, count: lines.value.length }
]);

const supplierOptions = computed(() => getLiveSupplierOptions());
const currencyOptions = computed(() => getLiveCurrencyOptions());
const poOptions = computed(() => getLivePurchaseOrderOptions());
const grnOptions = computed(() => getLiveGoodsReceiptOptions());
const inspOptions = computed(() => getLiveGoodsInspectionOptions());
const returnOptions = computed(() => getLiveSupplierReturnOptions());
const invoiceOptions = computed(() => getLiveSupplierInvoiceOptions());
const measurementOptions = computed(() => getLiveMeasurementOptions());
const productOptions = computed(() => getLiveProductOptions());
const contractOptions = computed(() =>
  procurementContractsStore.value
    .filter((c) => c.state === 'active')
    .map((c) => ({ value: String(c.id), label: `${c.contract_number} — ${c.supplier_name}` }))
);

const activeCurrencyCode = computed(
  () => currencyCatalogue.find((c) => String(c.id) === String(form.value.currency_id))?.code || 'ETB'
);

const totalClaimedAmount = computed(() =>
  Number(lines.value.reduce((s, l) => s + Number(l.claimed_amount || 0), 0).toFixed(2))
);

const documentsNote = computed(() => {
  const n = uploadedFiles.value.length;
  return `${n} ${n === 1 ? 'file' : 'files'}`;
});

watch(
  lines,
  (rows) => {
    rows.forEach((r, idx) => {
      r.line_number = idx + 1;
      const m = measurementCatalogue.find((x) => String(x.id) === String(r.measurement_id));
      if (m) r.measurement_unit = m.code;
    });
  },
  { deep: true }
);

watch(
  [form, lines, uploadedFiles],
  () => {
    if (!isHydrating.value) isSaved.value = false;
  },
  { deep: true }
);

const handlePoSelect = (val: string | number | (string | number)[]) => {
  const idStr = String(Array.isArray(val) ? val[0] ?? '' : val || '');
  form.value.purchase_order_id = idStr;
  if (!idStr) return;
  const po = purchaseOrdersStore.value.find((p) => String(p.id) === idStr);
  if (po) {
    form.value.supplier_id = String(po.supplier_id);
    const cur = currencyCatalogue.find((c) => c.code === po.currency_code);
    if (cur) form.value.currency_id = String(cur.id);
  }
};

const handleReturnSelect = (val: string | number | (string | number)[]) => {
  const idStr = String(Array.isArray(val) ? val[0] ?? '' : val || '');
  form.value.supplier_return_id = idStr;
  if (!idStr) return;
  const rtv = supplierReturnsStore.value.find((r) => String(r.id) === idStr);
  if (rtv) {
    if (rtv.supplier_id) form.value.supplier_id = String(rtv.supplier_id);
    if (rtv.purchase_order_id) form.value.purchase_order_id = String(rtv.purchase_order_id);
    form.value.goods_receipt_id = String(rtv.goods_receipt_id);
    if (rtv.lines.length > 0 && !existingClaim.value) {
      lines.value = rtv.lines.map((rl, idx) => ({
        id: Date.now() + idx + 1,
        line_number: idx + 1,
        description: `${rl.item_description} — ${rl.reason}`,
        product_id: '',
        claimed_quantity: rl.returned_quantity,
        measurement_id: '1',
        measurement_unit: rl.unit || 'PCS',
        claimed_amount: Number((rl.returned_quantity * rl.unit_price).toFixed(2))
      }));
    }
  }
};

const lineColumns = computed<DynamicTableColumn[]>(() => [
  { key: 'description', label: 'Claim Item / Charge', type: 'text', minWidth: '240px', disabled: isLocked.value },
  { key: 'claimed_quantity', label: 'Quantity', type: 'number', min: 0, width: '115px', disabled: isLocked.value },
  {
    key: 'measurement_id',
    label: 'Unit',
    type: 'select',
    options: measurementOptions.value,
    width: '130px',
    disabled: isLocked.value
  },
  {
    key: 'claimed_amount',
    label: `Claimed (${activeCurrencyCode.value})`,
    type: 'number',
    min: 0,
    width: '150px',
    disabled: isLocked.value
  }
]);

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft: isDraftState,
  isHydrating,
  captureState: () => ({
    form: form.value,
    lines: lines.value,
    uploadedFiles: uploadedFiles.value
  }),
  restoreState: (snap) => {
    form.value = snap.form;
    lines.value = snap.lines;
    uploadedFiles.value = snap.uploadedFiles;
  },
  onAfterUndo: () => {
    fieldErrors.value = {};
  }
});

const hydrateEdit = () => {
  const c = existingClaim.value;
  if (!c) return;
  isHydrating.value = true;
  form.value = {
    claim_type: c.claim_type,
    supplier_id: String(c.supplier_id),
    currency_id: String(c.currency_id),
    response_due_at: c.response_due_at || '',
    escalation_level: String(c.escalation_level),
    purchase_order_id: c.purchase_order_id ? String(c.purchase_order_id) : '',
    goods_receipt_id: c.goods_receipt_id ? String(c.goods_receipt_id) : '',
    goods_inspection_id: c.goods_inspection_id ? String(c.goods_inspection_id) : '',
    procurement_contract_id: c.procurement_contract_id ? String(c.procurement_contract_id) : '',
    supplier_return_id: c.supplier_return_id ? String(c.supplier_return_id) : '',
    supplier_invoice_reference_id: c.supplier_invoice_reference_id
      ? String(c.supplier_invoice_reference_id)
      : '',
    description: c.description
  };
  lines.value =
    c.lines.length > 0
      ? c.lines.map((l) => ({
          id: l.id,
          line_number: l.line_number,
          description: l.description,
          product_id: l.product_id ? String(l.product_id) : '',
          claimed_quantity: l.claimed_quantity,
          measurement_id: l.measurement_id ? String(l.measurement_id) : '1',
          measurement_unit: l.measurement_unit || 'PCS',
          claimed_amount: l.claimed_amount
        }))
      : [];
  uploadedFiles.value = c.document_files ? c.document_files.map((f) => ({ ...f })) : [];
  isDraftState.value = c.status === 'draft';
  isSaved.value = true;
  captureBaseline();
  nextTick(() => {
    isHydrating.value = false;
  });
};

onMounted(() => {
  if (existingClaim.value) {
    hydrateEdit();
  } else {
    if (route.query.rtvId) handleReturnSelect(String(route.query.rtvId));
    else if (route.query.poId) handlePoSelect(String(route.query.poId));
  }
});

const clearForm = () => {
  if (isLocked.value) return;
  form.value = createDefaultForm();
  lines.value = [];
  uploadedFiles.value = [];
  fieldErrors.value = {};
  clearProblems();
  isSaved.value = false;
  toast.info('Form reset to default values.');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (isDraftOnly: boolean): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!isDraftOnly && !form.value.claim_type) errors.claim_type = 'Claim type is required.';
  if (!form.value.supplier_id) errors.supplier_id = 'Supplier is required.';
  if (!isDraftOnly && !form.value.currency_id) errors.currency_id = 'Currency is required.';
  if (!stripRichHtml(form.value.description)) {
    errors.description = 'Claim description and evidence summary is required.';
  }
  return errors;
};

/** One problem per incomplete row: names every missing field and leads to the first one. */
const rowProblem = (
  id: string,
  rowName: string,
  checks: [isMissing: boolean, key: string, label: string][],
  go: (key: string) => void
): ChecklistProblem[] => {
  const missing = checks.filter(([isMissing]) => isMissing);
  if (missing.length === 0) return [];
  const labels = missing.map(([, , label]) => label).join(', ').replace(/, ([^,]+)$/, ' and $1');
  return [{ id, text: `${rowName}: enter ${labels}.`, go: () => go(missing[0][1]) }];
};

const collectProblems = (isDraftOnly: boolean): ChecklistProblem[] => {
  const problems = fieldProblems(collectErrors(isDraftOnly), () => (activeTab.value = 'details'));
  if (isDraftOnly) return problems;

  const goToLines = (...selectors: string[]) => {
    activeTab.value = 'lines';
    focusProblemTarget(...selectors);
  };
  if (lines.value.length === 0) {
    problems.push({
      id: 'lines-none',
      text: 'Add at least one claim line.',
      go: () => goToLines('[data-problem="lines"]')
    });
  }
  lines.value.forEach((l, idx) => {
    problems.push(
      ...rowProblem(
        `line-${l.id}`,
        `Line ${idx + 1}`,
        [
          [!l.description.trim(), 'description', 'a claim item or charge'],
          [Number(l.claimed_quantity || 0) > 0 && !l.measurement_id, 'measurement_id', 'a unit'],
          [!(Number(l.claimed_amount || 0) > 0), 'claimed_amount', 'a claimed amount above 0']
        ],
        (key) => goToLines(...rowTargets('lines', idx, key))
      )
    );
  });
  return problems;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(collectProblems);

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

const validateForm = (isDraftOnly: boolean): boolean => {
  fieldErrors.value = collectErrors(isDraftOnly);
  if (checkProblems(isDraftOnly)) return true;
  activeTab.value = Object.keys(fieldErrors.value).length > 0 ? 'details' : 'lines';
  return false;
};

const persistClaim = (saveAsDraft: boolean) => {
  if (isLocked.value) {
    toast.error('Only Draft claims can be edited.');
    return;
  }
  if (!validateForm(saveAsDraft)) return;

  const sup = getSupplierProfile(form.value.supplier_id);
  const cur = currencyCatalogue.find((c) => String(c.id) === String(form.value.currency_id));
  const po = form.value.purchase_order_id
    ? purchaseOrdersStore.value.find((x) => String(x.id) === form.value.purchase_order_id)
    : null;
  const grn = form.value.goods_receipt_id
    ? goodsReceiptsStore.value.find((x) => String(x.id) === form.value.goods_receipt_id)
    : null;
  const insp = form.value.goods_inspection_id
    ? goodsInspectionsStore.value.find((x) => String(x.id) === form.value.goods_inspection_id)
    : null;
  const ct = form.value.procurement_contract_id
    ? procurementContractsStore.value.find((x) => String(x.id) === form.value.procurement_contract_id)
    : null;
  const rtv = form.value.supplier_return_id
    ? supplierReturnsStore.value.find((x) => String(x.id) === form.value.supplier_return_id)
    : null;
  const inv = form.value.supplier_invoice_reference_id
    ? supplierInvoicesStore.value.find(
        (x) => String(x.id) === form.value.supplier_invoice_reference_id
      )
    : null;

  const buildLines = (claimId: number): SupplierClaimLineRecord[] =>
    lines.value
      .filter((l) => l.description.trim() || Number(l.claimed_amount || 0) > 0)
      .map((l, idx) => ({
        id: l.id,
        line_number: idx + 1,
        description: l.description.trim() || `Claim Item #${idx + 1}`,
        claimed_quantity: l.claimed_quantity ? Number(l.claimed_quantity) : null,
        claimed_amount: Number(l.claimed_amount || 0),
        agreed_quantity: null,
        agreed_amount: 0,
        supplier_claim_id: claimId,
        purchase_order_line_id: null,
        goods_receipt_line_id: null,
        product_id: l.product_id ? Number(l.product_id) : null,
        measurement_id: l.measurement_id ? Number(l.measurement_id) : null,
        measurement_unit: l.measurement_unit || 'PCS',
        state: 'active'
      }));

  if (existingClaim.value) {
    const rec = existingClaim.value;
    rec.claim_type = form.value.claim_type;
    rec.supplier_id = Number(form.value.supplier_id);
    rec.supplier_name = sup.name;
    rec.currency_id = Number(form.value.currency_id);
    rec.currency_code = cur?.code || 'ETB';
    rec.response_due_at = form.value.response_due_at || null;
    rec.escalation_level = Number(form.value.escalation_level || 0) as 0 | 1 | 2 | 3;
    rec.purchase_order_id = po ? po.id : null;
    rec.purchase_order_number = po ? po.order_number : null;
    rec.goods_receipt_id = grn ? grn.id : null;
    rec.goods_receipt_number = grn ? grn.receipt_number : null;
    rec.goods_inspection_id = insp ? insp.id : null;
    rec.goods_inspection_number = insp ? insp.inspection_number : null;
    rec.procurement_contract_id = ct ? ct.id : null;
    rec.procurement_contract_number = ct ? ct.contract_number : null;
    rec.supplier_return_id = rtv ? rtv.id : null;
    rec.supplier_return_number = rtv ? rtv.return_number : null;
    rec.supplier_invoice_reference_id = inv ? inv.id : null;
    rec.supplier_invoice_number = inv ? inv.supplier_invoice_number : null;
    rec.description = stripRichHtml(form.value.description);
    rec.status = saveAsDraft ? 'draft' : 'raised';
    rec.lines = buildLines(rec.id);
    rec.document_files = uploadedFiles.value.map((f) => ({ ...f }));
    isDraftState.value = saveAsDraft;
    isSaved.value = true;
    toast.success(`Saved ${rec.claim_number}.`);
    router.push('/procurement/claims');
    return;
  }

  const nextId = Math.max(0, ...supplierClaimsStore.value.map((c) => c.id)) + 1;
  const docId = 9800 + nextId;
  const created: SupplierClaimRecord = {
    id: nextId,
    uuid: `clm-uuid-${nextId}`,
    claim_number: generateNextClaimNumber(),
    recovered_amount: 0,
    raised_at: new Date().toISOString().slice(0, 19),
    response_due_at: form.value.response_due_at || null,
    supplier_responded_at: null,
    supplier_response: null,
    resolved_at: null,
    dispute_note: null,
    escalation_level: Number(form.value.escalation_level || 0) as 0 | 1 | 2 | 3,
    description: stripRichHtml(form.value.description),
    resolution_note: null,
    claim_type: form.value.claim_type,
    recovery_method: null,
    purchase_order_id: po ? po.id : null,
    purchase_order_number: po ? po.order_number : null,
    goods_receipt_id: grn ? grn.id : null,
    goods_receipt_number: grn ? grn.receipt_number : null,
    goods_inspection_id: insp ? insp.id : null,
    goods_inspection_number: insp ? insp.inspection_number : null,
    procurement_contract_id: ct ? ct.id : null,
    procurement_contract_number: ct ? ct.contract_number : null,
    supplier_guarantee_id: null,
    supplier_return_id: rtv ? rtv.id : null,
    supplier_return_number: rtv ? rtv.return_number : null,
    supplier_invoice_reference_id: inv ? inv.id : null,
    supplier_invoice_number: inv ? inv.supplier_invoice_number : null,
    entity_id: 2,
    supplier_id: Number(form.value.supplier_id),
    supplier_name: sup.name,
    currency_id: Number(form.value.currency_id),
    currency_code: cur?.code || 'ETB',
    supplier_debit_note_id: null,
    document_id: docId,
    document_files: uploadedFiles.value.map((f) => ({ ...f, document_id: docId })),
    raised_by: 'Abebe Kebede',
    status: saveAsDraft ? 'draft' : 'raised',
    state: 'active',
    lines: buildLines(nextId),
    approvals: [
      {
        step_order: 1,
        step_name: 'Claim Verification & Dispatch',
        approver_name: 'Dawit Bekele',
        approver_role: 'Procurement Manager',
        status: 'pending'
      }
    ]
  };

  supplierClaimsStore.value.unshift(created);
  isDraftState.value = saveAsDraft;
  isSaved.value = true;
  toast.success(
    saveAsDraft ? `Saved ${created.claim_number} as Draft.` : `Raised ${created.claim_number}.`
  );
  router.push('/procurement/claims');
};

const topBarMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    disabled: isLocked.value,
    onClick: () => persistClaim(true)
  }
]);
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
        <BaseDropdownMenu :items="topBarMenuItems" align="right" minWidth="180px">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="More options"
              :disabled="isLocked"
              @click.stop="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          :disabled="isLocked"
          @clear="clearForm"
          @undo="undoChanges"
        />

        <AppButton variant="primary" size="md" :disabled="isLocked" @click="persistClaim(false)">
          Submit
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : 'Submit'"
      @select="goToProblem"
      @action="persistClaim(problemsAsDraft)"
      @close="clearProblems"
    />

    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="tabOptions" type="rounded" />
    </div>

    <!-- TAB 1: CLAIM DETAILS (Zero section title or description) -->
    <div v-show="activeTab === 'details'" class="tab-stack">
      <div class="form-card">
        <BaseAlert
          v-if="isLocked"
          type="subtle"
          status="warning"
          title="Raised Claim Locked"
          description="Claims already raised or settled cannot be edited directly. Use Negotiation or Recovery actions on the detail page."
        />

        <div class="form-grid-3">
          <FormSelect
            v-model="form.claim_type"
            label="Claim Type"
            :error="fieldErrors.claim_type"
            data-problem="claim_type"
            placeholder="Select Claim Type"
            :options="supplierClaimTypeOptions"
            :required="true"
            :disabled="isLocked"
            :teleport="true"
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

          <FormSelect
            :model-value="form.purchase_order_id"
            label="Purchase Order"
            placeholder="Select Purchase Order"
            :options="poOptions"
            :clearable="true"
            :searchable="true"
            :disabled="isLocked"
            :teleport="true"
            @update:model-value="handlePoSelect"
          />
          <FormSelect
            v-model="form.procurement_contract_id"
            label="Contract"
            placeholder="Select Contract"
            :options="contractOptions"
            :clearable="true"
            :searchable="true"
            :disabled="isLocked"
            :teleport="true"
          />
          <FormSelect
            :model-value="form.supplier_return_id"
            label="Supplier Return (RTV)"
            placeholder="Select Return"
            :options="returnOptions"
            :clearable="true"
            :searchable="true"
            :disabled="isLocked"
            :teleport="true"
            @update:model-value="handleReturnSelect"
          />

          <FormSelect
            v-model="form.goods_receipt_id"
            label="Goods Receipt (GRN)"
            placeholder="Select Receipt"
            :options="grnOptions"
            :clearable="true"
            :searchable="true"
            :disabled="isLocked"
            :teleport="true"
          />
          <FormSelect
            v-model="form.goods_inspection_id"
            label="Quality Inspection"
            placeholder="Select Inspection"
            :options="inspOptions"
            :clearable="true"
            :searchable="true"
            :disabled="isLocked"
            :teleport="true"
          />
          <FormSelect
            v-model="form.supplier_invoice_reference_id"
            label="Supplier Invoice"
            placeholder="Select Invoice"
            :options="invoiceOptions"
            :clearable="true"
            :searchable="true"
            :disabled="isLocked"
            :teleport="true"
          />

          <FormInput
            v-model="form.response_due_at"
            type="date"
            label="Supplier Response Due"
            :disabled="isLocked"
          />
          <FormSelect
            v-model="form.escalation_level"
            label="Escalation Level"
            placeholder="Select Level"
            :options="escalationLevelOptions.map((o) => ({ value: String(o.value), label: o.label }))"
            :disabled="isLocked"
            :teleport="true"
          />
        </div>
      </div>

      <div class="form-card">
        <FormRichText
          v-model="form.description"
          label="Claim Description & Evidence Summary"
          required
          placeholder=""
          :max-length="5000"
          :error="fieldErrors.description"
          data-problem="description"
          :disabled="isLocked"
          @update:model-value="clearError('description')"
        />
      </div>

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
          title="Upload Defect Reports, SLA Audits, or LD Calculations"
          helper-text="PDF, PNG, JPG, XLSX · Linked to this claim's core document"
          :disabled="isLocked"
          uploaded-by="Abebe Kebede"
        />
      </BaseCollapsible>
    </div>

    <!-- TAB 2: CLAIM LINES (Always ≥1 Default Row) -->
    <div v-show="activeTab === 'lines'" class="tab-stack">
      <div class="subtable-card" data-problem="lines">
        <div class="subtable-summary-bar">
          <div class="subtable-heading">
            <h2 class="subtable-title">Claim Line Items</h2>
            <p class="subtable-desc">
              Itemize defect, shortage, SLA penalty, or liquidated-damages charges to claim against the supplier.
            </p>
          </div>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Claimed Total</span>
            <span class="subtable-stat-value tabular-nums">
              <MoneyValue :value="formatCurrency(totalClaimedAmount, activeCurrencyCode)" />
            </span>
          </div>
        </div>

        <DynamicSubTable
          v-model="lines"
          :columns="lineColumns"
          entity-name="Claim Line"

          :new-row-factory="() => makeDefaultLine(lines.length + 1)"
          :can-add-row="!isLocked"
          :can-delete="!isLocked"
          :can-duplicate="!isLocked"
        >
          <template #expand-modal="{ row, onChange }">
            <div class="expand-modal-stack">
              <div class="modal-grid-2">
                <FormInput
                  :model-value="row.description"
                  label="Claim Item / Charge Description"
                  :required="true"
                  :disabled="isLocked"
                  @update:model-value="(v) => onChange('description', String(v))"
                />
                <FormSelect
                  :model-value="row.product_id"
                  label="Product (Optional)"
                  placeholder="Select Product"
                  :options="productOptions"
                  :searchable="true"
                  :disabled="isLocked"
                  :teleport="true"
                  @update:model-value="(v) => onChange('product_id', String(v || ''))"
                />
                <FormInput
                  :model-value="row.claimed_quantity ?? ''"
                  type="number"
                  :min="0"
                  label="Claimed Quantity"
                  :disabled="isLocked"
                  @update:model-value="
                    (v) => onChange('claimed_quantity', v === '' ? null : Number(v))
                  "
                />
                <FormSelect
                  :model-value="row.measurement_id"
                  label="Unit of Measure"
                  placeholder="Select Unit"
                  :options="measurementOptions"
                  :disabled="isLocked"
                  :teleport="true"
                  @update:model-value="(v) => onChange('measurement_id', String(v || ''))"
                />
                <FormInput
                  :model-value="row.claimed_amount"
                  type="number"
                  :min="0"
                  :label="`Claimed Amount (${activeCurrencyCode})`"
                  :required="true"
                  :disabled="isLocked"
                  @update:model-value="
                    (v) => onChange('claimed_amount', v === '' ? 0 : Number(v))
                  "
                />
              </div>
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>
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

.tabs-row {
  display: flex;
  align-items: center;
}

.tab-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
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

@media (max-width: 1024px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}

.collapsible-note {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
}

.subtable-summary-bar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.subtable-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.subtable-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.subtable-desc {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-outline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  flex-shrink: 0;
}

.subtable-stat-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.expand-modal-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 640px) {
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}
</style>
