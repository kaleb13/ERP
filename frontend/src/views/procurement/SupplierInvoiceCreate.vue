<script setup lang="ts">
import { ExternalLink } from 'lucide-vue-next';
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormFileUpload, { type UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import {
  supplierInvoicesStore,
  invoiceTypeOptions,
  submissionChannelOptions,
  getSupplierSelectOptions,
  getBillablePoOptions,
  getContractSelectOptions,
  getCurrencySelectOptions,
  getPaymentTermSelectOptions,
  getWithholdRuleSelectOptions,
  getMeasurementSelectOptions,
  getTaxRateSelectOptions,
  getSupplierMasterRecord,
  resolveUpstreamPoDefaults,
  resolveUpstreamReceiptsDefaults,
  computeDueDateFromTerm,
  computeWithholdingAmount,
  findExactDuplicateInvoice,
  findSuspectedDuplicateInvoice,
  formatCurrency,
  type SupplierInvoiceType,
  type SubmissionChannel,
  type SupplierInvoiceReferenceRecord
} from './invoiceMatchingData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null);
const existingRecord = computed(() =>
  editId.value !== null
    ? supplierInvoicesStore.value.find((i) => i.id === editId.value) ?? null
    : null
);

const activeTab = ref<'details' | 'lines'>('details');
const isSaved = ref(Boolean(existingRecord.value));

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Invoices', to: '/procurement/invoices' },
  {
    label:
      isEditMode.value && existingRecord.value
        ? `Edit ${existingRecord.value.supplier_invoice_number}`
        : 'Register Invoice'
  }
]);

const supplierOptions = computed(() => getSupplierSelectOptions());
const billablePoList = computed(() => getBillablePoOptions());
const billablePoOptions = computed(() => [
  { value: '', label: 'None (Non-PO Invoice)' },
  ...billablePoList.value.map((p) => ({ value: p.value, label: p.label }))
]);
const currencyOptions = computed(() => getCurrencySelectOptions());
const paymentTermOptions = computed(() => getPaymentTermSelectOptions());
const withholdRuleOptions = computed(() => getWithholdRuleSelectOptions());
const measurementOptions = computed(() => getMeasurementSelectOptions());
const taxRateOptions = computed(() => getTaxRateSelectOptions());

const todayStr = new Date().toISOString().slice(0, 10);

function generateNextRefNumber(): string {
  const maxId = supplierInvoicesStore.value.reduce((m, i) => Math.max(m, i.id), 7820);
  return `SIR-${new Date().getFullYear()}-${maxId + 1}`;
}

function createDefaultLineRow(): Record<string, any> {
  return {
    id: Date.now() + Math.floor(Math.random() * 1000),
    description: '',
    invoiced_quantity: 0,
    measurement_id: '',
    unit_price: 0,
    discount_amount: 0,
    tax_rate_id: '',
    purchase_order_line_id: null,
    goods_receipt_line_id: null,
    service_acceptance_line_id: null,
    product_id: null
  };
}

function buildInitialForm() {
  const rec = existingRecord.value;
  if (rec) {
    return {
      reference_number: rec.reference_number,
      supplier_invoice_number: rec.supplier_invoice_number,
      supplier_invoice_date: rec.supplier_invoice_date,
      due_date: rec.due_date || computeDueDateFromTerm(rec.supplier_invoice_date, rec.payment_term_id),
      invoice_type: rec.invoice_type as SupplierInvoiceType,
      channel: rec.channel as SubmissionChannel,
      purchase_order_id: rec.purchase_order_id ? String(rec.purchase_order_id) : '',
      procurement_contract_id: rec.procurement_contract_id ? String(rec.procurement_contract_id) : '',
      supplier_id: String(rec.supplier_id),
      currency_id: String(rec.currency_id),
      exchange_rate: rec.exchange_rate ? String(rec.exchange_rate) : '',
      payment_term_id: rec.payment_term_id ? String(rec.payment_term_id) : '',
      withhold_rule_id: rec.withhold_rule_id ? String(rec.withhold_rule_id) : '',
      fiscal_invoice_number: rec.fiscal_invoice_number || '',
      fiscal_machine_number: rec.fiscal_machine_number || '',
      supplier_tin: rec.supplier_tin || '',
      supplier_vat_number: rec.supplier_vat_number || '',
      is_vat_registered_claimed: rec.is_vat_registered_claimed,
      discount_total: String(rec.discount_total || 0),
      excise_amount: String(rec.excise_amount || 0),
      freight_amount: String(rec.freight_amount || 0),
      other_charges: String(rec.other_charges || 0),
      notes: rec.notes || '',
      document_files: (rec.document_files || []) as UploadedDocumentFile[],
      goods_receipt_ids: rec.goods_receipt_ids || ([] as number[]),
      goods_receipt_numbers: rec.goods_receipt_numbers || ([] as string[]),
      service_acceptance_ids: rec.service_acceptance_ids || ([] as number[]),
      service_acceptance_numbers: rec.service_acceptance_numbers || ([] as string[]),
      lines:
        rec.lines.length > 0
          ? rec.lines.map((l) => ({
              id: l.id,
              description: l.description,
              invoiced_quantity: l.invoiced_quantity,
              measurement_id: String(l.measurement_id || 1),
              unit_price: l.unit_price,
              discount_amount: l.discount_amount || 0,
              tax_rate_id: String(l.tax_rate_id || 1),
              purchase_order_line_id: l.purchase_order_line_id,
              goods_receipt_line_id: l.goods_receipt_line_id ?? null,
              service_acceptance_line_id: l.service_acceptance_line_id ?? null,
              product_id: l.product_id
            }))
          : []
    };
  }

  const qGrnId = route.query.grnId ? Number(route.query.grnId) : null;
  const qSrnId = route.query.srnId ? Number(route.query.srnId) : null;
  const qPoId = route.query.poId ? Number(route.query.poId) : null;

  const receiptPrefill =
    qGrnId || qSrnId
      ? resolveUpstreamReceiptsDefaults({
          grnIds: qGrnId ? [qGrnId] : [],
          srnIds: qSrnId ? [qSrnId] : []
        })
      : null;
  const poPrefill = !receiptPrefill && qPoId ? resolveUpstreamPoDefaults(qPoId) : null;
  const base = receiptPrefill || poPrefill;

  const initialLines = receiptPrefill?.receiptBillableLines.length
    ? receiptPrefill.receiptBillableLines.map((rl, idx) => ({
        id: Date.now() + idx,
        description: rl.description,
        invoiced_quantity: rl.remaining_billable_quantity,
        measurement_id: String(rl.measurement_id || 1),
        unit_price: rl.unit_price,
        discount_amount: 0,
        tax_rate_id: String(rl.tax_rate_id || 1),
        purchase_order_line_id: rl.purchase_order_line_id,
        goods_receipt_line_id: rl.source_type === 'goods_receipt' ? rl.source_line_id : null,
        service_acceptance_line_id: rl.source_type === 'service_acceptance' ? rl.source_line_id : null,
        product_id: rl.product_id
      }))
    : poPrefill?.billableLines.length
      ? poPrefill.billableLines.map((pl, idx) => ({
          id: Date.now() + idx,
          description: pl.description,
          invoiced_quantity: pl.ordered_quantity,
          measurement_id: String(pl.measurement_id || 1),
          unit_price: pl.unit_price,
          discount_amount: 0,
          tax_rate_id: String(pl.tax_rate_id || 1),
          purchase_order_line_id: pl.id,
          goods_receipt_line_id: null,
          service_acceptance_line_id: null,
          product_id: pl.product_id
        }))
      : [];

  return {
    reference_number: generateNextRefNumber(),
    supplier_invoice_number: '',
    supplier_invoice_date: todayStr,
    due_date: base?.payment_term_id ? computeDueDateFromTerm(todayStr, base.payment_term_id) : '',
    invoice_type: 'standard' as SupplierInvoiceType,
    channel: 'internal' as SubmissionChannel,
    purchase_order_id: base ? String(base.po.id) : '',
    procurement_contract_id: base?.contract_id ? String(base.contract_id) : '',
    supplier_id: base ? String(base.po.supplier_id) : '',
    currency_id: base ? String(base.currency_id) : '1',
    exchange_rate: base?.exchange_rate ? String(base.exchange_rate) : '',
    payment_term_id: base?.payment_term_id ? String(base.payment_term_id) : '',
    withhold_rule_id: base?.withhold_rule_id ? String(base.withhold_rule_id) : '',
    fiscal_invoice_number: '',
    fiscal_machine_number: '',
    supplier_tin: base?.supplier?.tin || '',
    supplier_vat_number: base?.supplier?.vat_number || '',
    is_vat_registered_claimed: base?.supplier?.is_vat_registered ?? true,
    discount_total: '0',
    excise_amount: '0',
    freight_amount: '0',
    other_charges: '0',
    notes: '',
    document_files: [] as UploadedDocumentFile[],
    goods_receipt_ids: receiptPrefill?.grnIds || ([] as number[]),
    goods_receipt_numbers: receiptPrefill?.grnNumbers || ([] as string[]),
    service_acceptance_ids: receiptPrefill?.srnIds || ([] as number[]),
    service_acceptance_numbers: receiptPrefill?.srnNumbers || ([] as string[]),
    lines: initialLines
  };
}

const form = ref(buildInitialForm());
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

watch(
  form,
  () => {
    isSaved.value = false;
  },
  { deep: true }
);

const contractOptions = computed(() =>
  getContractSelectOptions(form.value.supplier_id ? Number(form.value.supplier_id) : null)
);

const currentCurrencyCode = computed(() => {
  const opt = currencyOptions.value.find((c) => c.value === form.value.currency_id);
  return opt?.code || 'ETB';
});

const tabOptions = computed<BaseTabItem<'details' | 'lines'>[]>(() => [
  { id: 'details', label: 'Invoice Details' },
  { id: 'lines', label: 'Invoice Lines', count: form.value.lines.length }
]);

const lineColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'description',
    label: 'Description',
    type: 'text',
    minWidth: '240px'
  },
  {
    key: 'invoiced_quantity',
    label: 'Qty',
    type: 'number',
    width: '100px'
  },
  {
    key: 'measurement_id',
    label: 'UOM',
    type: 'select',
    options: measurementOptions.value,
    placeholder: 'Select UOM',
    width: '140px'
  },
  {
    key: 'unit_price',
    label: 'Unit Price',
    type: 'number',
    width: '125px'
  },
  {
    key: 'tax_rate_id',
    label: 'Tax Rate',
    type: 'select',
    options: taxRateOptions.value,
    width: '165px'
  },
  {
    key: 'line_total',
    label: 'Line Total',
    type: 'custom',
    width: '140px'
  }
]);

function getTaxPercent(taxRateId: string | number | null | undefined): number {
  const found = taxRateOptions.value.find((t) => t.value === String(taxRateId));
  return found ? found.percent : 0;
}

function computeLineSubtotal(row: Record<string, any>): number {
  const qty = Number(row.invoiced_quantity || 0);
  const price = Number(row.unit_price || 0);
  const disc = Number(row.discount_amount || 0);
  return Math.max(0, Number((qty * price - disc).toFixed(2)));
}

function computeLineTax(row: Record<string, any>): number {
  const sub = computeLineSubtotal(row);
  const pct = getTaxPercent(row.tax_rate_id);
  return Number(((sub * pct) / 100).toFixed(2));
}

function computeLineTotal(row: Record<string, any>): number {
  return Number((computeLineSubtotal(row) + computeLineTax(row)).toFixed(2));
}

const totals = computed(() => {
  let subtotal = 0;
  let vat = 0;
  for (const l of form.value.lines) {
    subtotal += computeLineSubtotal(l);
    vat += computeLineTax(l);
  }
  const discount = Number(form.value.discount_total || 0);
  const excise = Number(form.value.excise_amount || 0);
  const freight = Number(form.value.freight_amount || 0);
  const other = Number(form.value.other_charges || 0);
  const extraCharges = excise + freight + other;
  const grandTotal = Math.max(0, Number((subtotal - discount + vat + extraCharges).toFixed(2)));
  const withholding = computeWithholdingAmount(
    subtotal,
    form.value.withhold_rule_id ? Number(form.value.withhold_rule_id) : null
  );
  const netPayable = Math.max(0, Number((grandTotal - withholding).toFixed(2)));
  return { subtotal, vat, extraCharges, grandTotal, withholding, netPayable };
});

const exactDuplicate = computed(() =>
  findExactDuplicateInvoice(
    form.value.supplier_id ? Number(form.value.supplier_id) : null,
    form.value.supplier_invoice_number,
    editId.value
  )
);

const suspectedDuplicate = computed(() =>
  findSuspectedDuplicateInvoice(
    form.value.supplier_id ? Number(form.value.supplier_id) : null,
    totals.value.grandTotal,
    form.value.supplier_invoice_date,
    editId.value
  )
);

function onSelectPo(val: string | number | (string | number)[]) {
  const idStr = String(Array.isArray(val) ? val[0] ?? '' : val || '');
  if (!idStr) return;
  const defaults = resolveUpstreamPoDefaults(Number(idStr));
  if (!defaults) return;
  form.value.supplier_id = String(defaults.po.supplier_id);
  form.value.currency_id = String(defaults.currency_id);
  form.value.exchange_rate = defaults.exchange_rate ? String(defaults.exchange_rate) : '';
  form.value.payment_term_id = String(defaults.payment_term_id);
  form.value.withhold_rule_id = defaults.withhold_rule_id ? String(defaults.withhold_rule_id) : '';
  form.value.procurement_contract_id = defaults.contract_id ? String(defaults.contract_id) : '';
  form.value.supplier_tin = defaults.supplier?.tin || '';
  form.value.supplier_vat_number = defaults.supplier?.vat_number || '';
  form.value.is_vat_registered_claimed = defaults.supplier?.is_vat_registered ?? true;
  recomputeDueDate();
  if (defaults.billableLines.length > 0) {
    form.value.lines = defaults.billableLines.map((pl, idx) => ({
      id: Date.now() + idx,
      description: pl.description,
      invoiced_quantity: pl.ordered_quantity,
      measurement_id: String(pl.measurement_id || 1),
      unit_price: pl.unit_price,
      discount_amount: 0,
      tax_rate_id: String(pl.tax_rate_id || 1),
      purchase_order_line_id: pl.id,
      goods_receipt_line_id: null,
      service_acceptance_line_id: null,
      product_id: pl.product_id
    }));
  }
  toast.info(`Populated details and ${defaults.billableLines.length} line(s) from ${defaults.po.order_number}.`);
}

function onSelectSupplier(val: string | number | (string | number)[]) {
  const idStr = String(Array.isArray(val) ? val[0] ?? '' : val || '');
  if (!idStr) return;
  const master = getSupplierMasterRecord(Number(idStr));
  if (!master) return;
  if (!form.value.supplier_tin) form.value.supplier_tin = master.tin || '';
  if (!form.value.supplier_vat_number) form.value.supplier_vat_number = master.vat_number || '';
  form.value.is_vat_registered_claimed = master.is_vat_registered;
}

function recomputeDueDate() {
  form.value.due_date = computeDueDateFromTerm(
    form.value.supplier_invoice_date,
    form.value.payment_term_id ? Number(form.value.payment_term_id) : 3
  );
}

function handleClearForm() {
  form.value = buildInitialForm();
  errors.value = {};
  clearProblems();
  isSaved.value = false;
  toast.info('Form reset to defaults.');
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const next: Record<string, string> = {};
  if (!form.value.invoice_type) next.invoice_type = 'Invoice type is required.';
  if (!form.value.channel) next.channel = 'Submission channel is required.';
  if (!form.value.supplier_id) next.supplier_id = 'Supplier is required.';
  if (!form.value.supplier_invoice_number.trim()) {
    next.supplier_invoice_number = 'Supplier invoice number is required.';
  }
  if (exactDuplicate.value) {
    next.supplier_invoice_number = `Supplier invoice number is a duplicate of ${exactDuplicate.value.reference_number}.`;
  }
  if (!form.value.reference_number.trim()) {
    next.reference_number = 'Internal reference number is required.';
  }
  if (!form.value.supplier_invoice_date) {
    next.supplier_invoice_date = 'Supplier invoice date is required.';
  }
  if (!form.value.currency_id) next.currency_id = 'Currency is required.';
  return next;
}

function goToLine(index: number, key: string) {
  activeTab.value = 'lines';
  focusProblemTarget(...rowTargets('lines', index, key));
}

function collectProblems(): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(), () => (activeTab.value = 'details'));
  form.value.lines.forEach((l: Record<string, any>, idx: number) => {
    const missing: { key: string; label: string }[] = [];
    if (!(Number(l.invoiced_quantity) > 0)) missing.push({ key: 'invoiced_quantity', label: 'a quantity' });
    if (!l.measurement_id) missing.push({ key: 'measurement_id', label: 'a unit of measure' });
    if (missing.length === 0) return;
    problems.push({
      id: `line-${l.id}`,
      text: `Line ${idx + 1}: enter ${missing.map((m) => m.label).join(' and ')}.`,
      go: () => goToLine(idx, missing[0].key)
    });
  });
  return problems;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(collectProblems);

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

function validate(): boolean {
  errors.value = collectErrors();
  if (checkProblems()) return true;
  activeTab.value = Object.keys(errors.value).length > 0 ? 'details' : 'lines';
  return false;
}

function handleSave() {
  if (!validate()) return;

  const targetId =
    isEditMode.value && existingRecord.value
      ? existingRecord.value.id
      : Math.max(7820, ...supplierInvoicesStore.value.map((i) => i.id)) + 1;

  const supMaster = getSupplierMasterRecord(Number(form.value.supplier_id));
  const poFound = billablePoList.value.find((p) => p.value === form.value.purchase_order_id)?.po || null;
  const termOpt = paymentTermOptions.value.find((t) => t.value === form.value.payment_term_id);
  const whtOpt = withholdRuleOptions.value.find((w) => w.value === form.value.withhold_rule_id);
  const contractOpt = contractOptions.value.find((c) => c.value === form.value.procurement_contract_id);

  const mappedLines = form.value.lines.map((l, idx) => {
    const measOpt = measurementOptions.value.find((m) => m.value === String(l.measurement_id));
    const taxPct = getTaxPercent(l.tax_rate_id);
    return {
      id: Number(l.id) || Date.now() + idx,
      line_number: idx + 1,
      description: String(l.description || `Line #${idx + 1}`).trim(),
      invoiced_quantity: Number(l.invoiced_quantity || 0),
      unit_price: Number(l.unit_price || 0),
      discount_amount: Number(l.discount_amount || 0),
      tax_amount: computeLineTax(l),
      line_total: computeLineTotal(l),
      matched_quantity: 0,
      supplier_invoice_reference_id: targetId,
      purchase_order_line_id: l.purchase_order_line_id ? Number(l.purchase_order_line_id) : null,
      goods_receipt_line_id: l.goods_receipt_line_id ? Number(l.goods_receipt_line_id) : null,
      service_acceptance_line_id: l.service_acceptance_line_id
        ? Number(l.service_acceptance_line_id)
        : null,
      product_id: l.product_id ? Number(l.product_id) : null,
      measurement_id: Number(l.measurement_id || 1),
      measurement_unit: measOpt?.code || 'PCS',
      tax_rate_id: Number(l.tax_rate_id || 1),
      tax_rate_percent: taxPct,
      state: 'active' as const
    };
  });

  const payload: SupplierInvoiceReferenceRecord = {
    id: targetId,
    uuid: existingRecord.value?.uuid || `sir-uuid-${targetId}`,
    reference_number: form.value.reference_number.trim() || generateNextRefNumber(),
    supplier_invoice_number: form.value.supplier_invoice_number.trim(),
    supplier_invoice_date: form.value.supplier_invoice_date,
    fiscal_invoice_number: form.value.fiscal_invoice_number.trim() || null,
    fiscal_machine_number: form.value.fiscal_machine_number.trim() || null,
    received_at: existingRecord.value?.received_at || new Date().toISOString().slice(0, 19),
    due_date: form.value.due_date || null,
    subtotal: totals.value.subtotal,
    discount_total: Number(form.value.discount_total || 0),
    vat_amount: totals.value.vat,
    excise_amount: Number(form.value.excise_amount || 0),
    withholding_amount: totals.value.withholding,
    freight_amount: Number(form.value.freight_amount || 0),
    other_charges: Number(form.value.other_charges || 0),
    grand_total: totals.value.grandTotal,
    exchange_rate:
      currentCurrencyCode.value === 'ETB' ? null : Number(form.value.exchange_rate || 1),
    supplier_tin: form.value.supplier_tin.trim() || null,
    supplier_vat_number: form.value.supplier_vat_number.trim() || null,
    is_vat_registered_claimed: form.value.is_vat_registered_claimed,
    notes:
      String(form.value.notes || '')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim() || null,
    invoice_type: form.value.invoice_type,
    channel: form.value.channel,
    purchase_order_id: poFound ? poFound.id : null,
    purchase_order_number: poFound ? poFound.order_number : null,
    procurement_contract_id: form.value.procurement_contract_id
      ? Number(form.value.procurement_contract_id)
      : null,
    procurement_contract_number: contractOpt?.label.split(' — ')[0] || null,
    duplicate_of_id: suspectedDuplicate.value?.id ?? null,
    duplicate_of_number: suspectedDuplicate.value?.supplier_invoice_number ?? null,
    entity_id: 2,
    supplier_id: Number(form.value.supplier_id),
    supplier_name: supMaster?.name || 'Supplier',
    currency_id: Number(form.value.currency_id || 1),
    currency_code: currentCurrencyCode.value,
    payment_term_id: form.value.payment_term_id ? Number(form.value.payment_term_id) : null,
    payment_term_name: termOpt?.label || null,
    withhold_rule_id: form.value.withhold_rule_id ? Number(form.value.withhold_rule_id) : null,
    withhold_rule_name: whtOpt && whtOpt.value ? whtOpt.label : null,
    document_id: existingRecord.value?.document_id || 8800 + targetId,
    document_files: form.value.document_files,
    registered_by: existingRecord.value?.registered_by || 'Abebe Kebede',
    status: existingRecord.value?.status || 'received',
    state: existingRecord.value?.state || 'active',
    goods_receipt_ids: form.value.goods_receipt_ids,
    goods_receipt_numbers: form.value.goods_receipt_numbers,
    service_acceptance_ids: form.value.service_acceptance_ids,
    service_acceptance_numbers: form.value.service_acceptance_numbers,
    audit_history: existingRecord.value?.audit_history || [],
    lines: mappedLines
  };

  if (isEditMode.value && existingRecord.value) {
    const idx = supplierInvoicesStore.value.findIndex((i) => i.id === existingRecord.value!.id);
    if (idx !== -1) supplierInvoicesStore.value[idx] = payload;
    toast.success(`Updated invoice ${payload.supplier_invoice_number}.`);
  } else {
    supplierInvoicesStore.value.unshift(payload);
    toast.success(`Registered invoice ${payload.supplier_invoice_number}.`);
  }

  isSaved.value = true;
  router.push('/procurement/invoices');
}
</script>

<template>
  <div class="create-page">
    <!-- Transparent Top Breadcrumb & Action Bar -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :is-saved="isSaved" :is-draft="false" />
        </template>
      </AppBreadcrumb>
      <div class="top-bar-actions">
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          @clear="handleClearForm"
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

    <!-- Primary Rounded Capsule Tabs -->
    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="tabOptions" type="rounded" />
    </div>

    <!-- TAB 1: INVOICE DETAILS (3-Per-Row Grids Split Across Clean Cards + Collapsibles) -->
    <div v-show="activeTab === 'details'" class="tab-stack">
      <!-- Card 1: Core Invoice Identification, Parties & Schedule -->
      <div class="form-card">
        <!-- Duplicate Detection Alerts (Nested inside Form Card) -->
        <BaseAlert
          v-if="exactDuplicate"
          type="subtle"
          status="error"
          title="Exact Duplicate Invoice Number Detected"
          :description="`Supplier invoice ${exactDuplicate.supplier_invoice_number} is already registered under ${exactDuplicate.reference_number}. Duplicate submission is blocked.`"
        >
          <template #button>
            <AppButton
              variant="secondary-gray"
              size="md"
              @click="router.push(`/procurement/invoices/${exactDuplicate.id}`)"
            >
              Open {{ exactDuplicate.reference_number }}
              <template #icon-right><ExternalLink :size="14" /></template>
            </AppButton>
          </template>
        </BaseAlert>

        <BaseAlert
          v-else-if="suspectedDuplicate"
          type="subtle"
          status="warning"
          title="Potential Duplicate Invoice Flagged"
          :description="`Matches ${suspectedDuplicate.supplier_invoice_number} (${suspectedDuplicate.reference_number}) with identical supplier, invoice date, and total.`"
        />

        <div class="form-grid-3">
          <FormSelect
            v-model="form.invoice_type"
            label="Invoice Type"
            :error="errors.invoice_type"
            data-problem="invoice_type"
            :options="invoiceTypeOptions"
            :required="true"
            :teleport="true"
          />
          <FormSelect
            v-model="form.channel"
            label="Submission Channel"
            :error="errors.channel"
            data-problem="channel"
            :options="submissionChannelOptions"
            :required="true"
            :teleport="true"
          />
          <FormSelect
            v-model="form.purchase_order_id"
            label="Linked Purchase Order"
            :options="billablePoOptions"
            placeholder="Select Purchase Order"
            :teleport="true"
            @update:model-value="onSelectPo"
          />

          <FormSelect
            v-model="form.supplier_id"
            label="Supplier"
            :options="supplierOptions"
            placeholder="Select Supplier"
            :required="true"
            :error="errors.supplier_id"
            data-problem="supplier_id"
            :teleport="true"
            @update:model-value="onSelectSupplier"
          />
          <FormInput
            v-model="form.supplier_invoice_number"
            label="Supplier Invoice Number"
            :required="true"
            :error="errors.supplier_invoice_number"
            data-problem="supplier_invoice_number"
          />
          <FormInput
            v-model="form.reference_number"
            label="Internal Reference Number"
            :error="errors.reference_number"
            data-problem="reference_number"
            :required="true"
          />

          <FormInput
            v-model="form.supplier_invoice_date"
            label="Supplier Invoice Date"
            :error="errors.supplier_invoice_date"
            data-problem="supplier_invoice_date"
            type="date"
            :required="true"
            @update:model-value="recomputeDueDate"
          />
          <FormSelect
            v-model="form.payment_term_id"
            label="Payment Term"
            :options="paymentTermOptions"
            :teleport="true"
            @update:model-value="recomputeDueDate"
          />
          <FormInput v-model="form.due_date" label="Payment Due Date" type="date" />
        </div>
      </div>

      <!-- Card 2: Important Currency, Tax & Fiscal Compliance -->
      <div class="form-card">
        <div class="form-grid-3">
          <FormSelect
            v-model="form.currency_id"
            label="Currency"
            :error="errors.currency_id"
            data-problem="currency_id"
            :options="currencyOptions"
            :required="true"
            :teleport="true"
          />
          <FormInput
            v-if="currentCurrencyCode !== 'ETB'"
            v-model="form.exchange_rate"
            label="Exchange Rate (ETB per unit)"
            type="number"
          />
          <FormSelect
            v-model="form.withhold_rule_id"
            label="Withholding Tax Rule"
            :options="withholdRuleOptions"
            :teleport="true"
          />

          <FormInput
            v-model="form.fiscal_invoice_number"
            label="Fiscal Receipt / FS Number"
          />
          <FormInput
            v-model="form.fiscal_machine_number"
            label="Fiscal Machine (MRC) Number"
          />
          <FormInput
            v-model="form.supplier_tin"
            label="Supplier TIN (Printed on Invoice)"
          />
          <FormInput
            v-model="form.supplier_vat_number"
            label="Supplier VAT Registration #"
          />
        </div>

        <FormCheckbox
          v-model="form.is_vat_registered_claimed"
          label="Invoice Claims VAT Registration"
          description="Verified against the supplier master VAT profile during invoice matching."
        />
      </div>

      <BaseCollapsible title="Contract, Additional Charges & Supporting Files" :default-open="false" radius="lg">
        <div class="collapsible-inner-stack">
          <div class="form-grid-3">
            <FormSelect
              v-model="form.procurement_contract_id"
              label="Linked Procurement Contract"
              :options="contractOptions"
              placeholder="Select Contract"
              :teleport="true"
            />
            <FormInput v-model="form.discount_total" label="Header Discount Amount" type="number" />
            <FormInput v-model="form.excise_amount" label="Excise Tax Amount" type="number" />
            <FormInput v-model="form.freight_amount" label="Freight Charges" type="number" />
            <FormInput v-model="form.other_charges" label="Other Charges" type="number" />
          </div>

          <FormFileUpload
            v-model="form.document_files"
            title="Upload Scanned Fiscal Invoice & Attachments"
            helper-text="PDF, PNG, JPG · Attached to this supplier invoice reference"
            accept=".pdf,.png,.jpg,.jpeg"
            uploaded-by="Abebe Kebede"
          />
        </div>
      </BaseCollapsible>

      <BaseCollapsible title="Invoice Remarks & Verification Notes" :default-open="false" radius="lg">
        <FormRichText v-model="form.notes" placeholder="" :max-length="5000" />
      </BaseCollapsible>
    </div>

    <!-- TAB 2: INVOICE LINES -->
    <div v-show="activeTab === 'lines'" class="tab-stack">
      <div class="subtable-card" data-problem="lines">
        <div class="subtable-summary-bar">
          <div class="subtable-heading">
            <h2 class="subtable-title">Invoice Line Items</h2>
            <p class="subtable-desc">
              Line quantities and unit prices are reconciled against the PO and accepted receipts during matching.
            </p>
          </div>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Grand Total</span>
            <span class="subtable-stat-value tabular-nums">
              <MoneyValue :value="formatCurrency(totals.grandTotal, currentCurrencyCode)" />
            </span>
          </div>
        </div>

        <DynamicSubTable
          v-model="form.lines"
          :columns="lineColumns"
          entity-name="Invoice Line"

          :new-row-factory="createDefaultLineRow"
        >
          <template #cell-line_total="{ row }">
            <span class="tabular-nums cell-secondary-num">
              <MoneyValue :value="formatCurrency(computeLineTotal(row), currentCurrencyCode)" />
            </span>
          </template>

          <template #expand-modal="{ row, onChange }">
            <div class="modal-grid-2">
              <div class="span-2">
                <FormInput
                  :model-value="row.description"
                  label="Item / Service Description"
                  @update:model-value="(v) => onChange('description', String(v))"
                />
              </div>
              <FormInput
                :model-value="row.invoiced_quantity"
                label="Invoiced Quantity"
                type="number"
                @update:model-value="(v) => onChange('invoiced_quantity', v === '' ? 0 : Number(v))"
              />
              <FormSelect
                :model-value="row.measurement_id"
                label="Unit of Measure"
                :options="measurementOptions"
                :teleport="true"
                @update:model-value="(v) => onChange('measurement_id', String(v || ''))"
              />
              <FormInput
                :model-value="row.unit_price"
                label="Unit Price"
                type="number"
                @update:model-value="(v) => onChange('unit_price', v === '' ? 0 : Number(v))"
              />
              <FormInput
                :model-value="row.discount_amount"
                label="Line Discount"
                type="number"
                @update:model-value="(v) => onChange('discount_amount', v === '' ? 0 : Number(v))"
              />
              <FormSelect
                :model-value="row.tax_rate_id"
                label="Tax / VAT Rate"
                :options="taxRateOptions"
                :teleport="true"
                @update:model-value="(v) => onChange('tax_rate_id', String(v || ''))"
              />
            </div>
          </template>
        </DynamicSubTable>
      </div>

      <!-- Live Financial Summary Card -->
      <div class="totals-card">
        <div class="totals-grid">
          <div class="total-cell">
            <span class="total-label">Lines Subtotal</span>
            <span class="total-val tabular-nums">
              <MoneyValue :value="formatCurrency(totals.subtotal, currentCurrencyCode)" />
            </span>
          </div>
          <div class="total-cell">
            <span class="total-label">VAT & Header Charges</span>
            <span class="total-val tabular-nums">
              <MoneyValue :value="formatCurrency(totals.vat + totals.extraCharges, currentCurrencyCode)" />
            </span>
          </div>
          <div class="total-cell">
            <span class="total-label">Withholding Tax</span>
            <span class="total-val tabular-nums">
              <MoneyValue :value="formatCurrency(totals.withholding, currentCurrencyCode)" />
            </span>
          </div>
          <div class="total-cell">
            <span class="total-label">Grand Total (Net Payable)</span>
            <span class="total-val total-anchor tabular-nums">
              <MoneyValue :value="formatCurrency(totals.grandTotal, currentCurrencyCode)" />
            </span>
            <span class="total-sub tabular-nums">
              Net payable: <MoneyValue :value="formatCurrency(totals.netPayable, currentCurrencyCode)" />
            </span>
          </div>
        </div>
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
}

.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  padding: 0;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tabs-row {
  display: flex;
  align-items: center;
}

.tab-stack,
.collapsible-inner-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-card,
.subtable-card,
.totals-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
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

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.span-2 {
  grid-column: span 2;
}

.cell-secondary-num {
  display: inline-flex;
  align-items: center;
  padding: 0 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.totals-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.total-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.total-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.total-val {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.total-anchor {
  color: var(--alias-color-text-brand, #0b529c);
}

.total-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 900px) {
  .totals-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 1024px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .form-grid-3,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
  .span-2 {
    grid-column: span 1;
  }
}
</style>
