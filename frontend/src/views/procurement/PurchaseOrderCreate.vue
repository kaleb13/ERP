<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Calendar,
  FileText,
  ListChecks,
  MoreVertical,
  Save
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import {
  purchaseOrdersStore,
  frameworkAgreementsStore,
  awardRecommendationsStore,
  approvedPurchaseRequisitionsForPo,
  orderBasisOptions,
  originOptions,
  incotermOptions,
  paymentTermOptions,
  withholdRuleOptions,
  procurementContractLinkOptions,
  deliveryLocationOptions,
  requestingDepartmentOptions,
  buyerEmployeeOptions,
  currencyCatalogue,
  productCatalogue,
  measurementCatalogue,
  taxRateCatalogue,
  budgetLineOptions,
  getQualifiedSupplierOptions,
  getProcurementUnitOptions,
  getProcurementCategoryOptions,
  getPurchaseMethodOptions,
  getCategoryMetadata,
  getSupplierMetadata,
  getMeasurementById,
  getMeasurementByCode,
  getProductById,
  getTaxRateById,
  getWithholdRuleById,
  computeAgreementUtilization,
  evaluatePurchaseOrderPolicyBreaches,
  recalculatePurchaseOrderTotals,
  appendPoStatusLog,
  formatCurrency,
  type ProcurementOrigin,
  type PurchaseOrderRecord,
  type PurchaseOrderLineRecord,
  type DeliveryScheduleRecord
} from './purchaseOrderData';

const todayIso = () => new Date().toISOString().slice(0, 10);

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null);
const existingOrder = computed(() =>
  editId.value !== null
    ? purchaseOrdersStore.value.find((po) => po.id === editId.value) || null
    : null
);
const isLockedNonDraft = computed(
  () => Boolean(isEditMode.value && existingOrder.value && existingOrder.value.status !== 'draft')
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Purchase Orders', to: '/procurement/orders' },
  {
    label: isEditMode.value
      ? `Edit ${existingOrder.value?.order_number || 'Purchase Order'}`
      : 'Create Purchase Order'
  }
]);

type CreateTab = 'details' | 'lines' | 'schedules';
const activeTab = ref<CreateTab>('details');
const isSaved = ref(Boolean(existingOrder.value));
const isDraftState = ref(Boolean(existingOrder.value && existingOrder.value.status === 'draft'));
const fieldErrors = reactive<Record<string, string>>({});

function clearError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

// ─── Header Form State (Zero Backend-Managed Fields, Zero Synthetic Booleans) ─
const form = reactive({
  entity_name: 'Haleta Hospitality Group HQ',
  order_basis: 'direct_purchase' as
    | 'framework_agreement'
    | 'award_recommendation'
    | 'purchase_requisition'
    | 'replacement_cancelled_po'
    | 'direct_purchase',
  framework_agreement_id: '',
  award_recommendation_id: '',
  purchase_requisition_id: '',
  parent_purchase_order_id: '',
  procurement_contract_id: '',
  supplier_id: '',
  procurement_unit_id: '',
  procurement_category_id: '',
  purchase_method_id: '',
  origin: 'local' as ProcurementOrigin,
  order_date: todayIso(),
  expected_delivery_date: '',
  delivery_location_id: '',
  requesting_organization_unit_id: '',
  buyer_employee_id: '',
  currency_code: 'ETB' as 'ETB' | 'USD' | 'EUR',
  exchange_rate: '',
  incoterm: '',
  payment_term_id: '',
  withhold_rule_id: '',
  advance_percent: '',
  freight_amount: '',
  other_charges: '',
  requires_inspection: false,
  delivery_terms: '',
  payment_terms_text: '',
  warranty_terms: '',
  notes: ''
});

interface EditableLineRow {
  id: number;
  product_id: string;
  description: string;
  specification: string;
  ordered_quantity: number;
  measurement_unit: string;
  unit_price: number;
  discount_percent: number;
  tax_rate_id: string;
  budget_line_code: string;
  required_date: string;
  is_free_of_charge: boolean;
  line_total: number;
}

interface EditableScheduleRow {
  id: number;
  line_ref: string;
  scheduled_quantity: number;
  scheduled_date: string;
  location_id: string;
}

const createDefaultLine = (seq = 1): EditableLineRow => ({
  id: Date.now() + seq,
  product_id: '',
  description: '',
  specification: '',
  ordered_quantity: 0,
  measurement_unit: '',
  unit_price: 0,
  discount_percent: 0,
  tax_rate_id: '',
  budget_line_code: '',
  required_date: '',
  is_free_of_charge: false,
  line_total: 0
});

const createDefaultSchedule = (seq = 1): EditableScheduleRow => ({
  id: Date.now() + 1000 + seq,
  line_ref: '',
  scheduled_quantity: 0,
  scheduled_date: '',
  location_id: form.delivery_location_id || ''
});

const orderLines = ref<EditableLineRow[]>([]);
const deliverySchedules = ref<EditableScheduleRow[]>([]);

const createTabs = computed<BaseTabItem<CreateTab>[]>(() => [
  { id: 'details', label: 'Order Details', icon: FileText },
  { id: 'lines', label: 'Order Lines', icon: ListChecks, count: orderLines.value.length },
  { id: 'schedules', label: 'Delivery Schedule', icon: Calendar, count: deliverySchedules.value.length }
]);

// ─── Select Options ──────────────────────────────────────────────────────────
const supplierOptions = computed(() => getQualifiedSupplierOptions());
const unitOptions = computed(() => getProcurementUnitOptions());
const categoryOptions = computed(() => getProcurementCategoryOptions());
const methodOptions = computed(() => getPurchaseMethodOptions());
const currencyOptions = currencyCatalogue.map((c) => ({
  value: c.code,
  label: c.label
}));
const productOptions = [
  { value: '', label: 'Free-Text Description' },
  ...productCatalogue.map((p) => ({ value: String(p.id), label: `${p.code} — ${p.name}` }))
];
const uomOptions = measurementCatalogue.map((m) => ({ value: m.code, label: m.label }));
const taxRateOptions = taxRateCatalogue.map((t) => ({ value: String(t.id), label: t.label }));

const activeAgreementOptions = computed(() =>
  frameworkAgreementsStore.value
    .filter((fa) => fa.status === 'active' || fa.status === 'approved')
    .map((fa) => ({ value: String(fa.id), label: `${fa.agreement_number} — ${fa.title}` }))
);

const awardOptions = computed(() =>
  awardRecommendationsStore.value.map((a) => ({
    value: String(a.id),
    label: `${a.recommendation_number} — ${a.supplier_name}`
  }))
);

const prLinkOptions = approvedPurchaseRequisitionsForPo.map((pr) => ({
  value: String(pr.id),
  label: `${pr.requisition_number} — ${pr.title}`
}));

const cancelledPoOptions = computed(() =>
  purchaseOrdersStore.value
    .filter((po) => po.status === 'cancelled')
    .map((po) => ({ value: String(po.id), label: `${po.order_number} — ${po.supplier_name}` }))
);

const scheduleLineOptions = computed(() =>
  orderLines.value.map((row, idx) => ({
    value: String(idx + 1),
    label: `Line ${idx + 1}${row.description ? ` — ${row.description}` : ''}`
  }))
);

// ─── Upstream Auto-Population Helpers ────────────────────────────────────────
const selectedAgreement = computed(() =>
  form.framework_agreement_id
    ? frameworkAgreementsStore.value.find((fa) => String(fa.id) === form.framework_agreement_id) ||
      null
    : null
);

const agreementUtil = computed(() =>
  selectedAgreement.value
    ? computeAgreementUtilization(selectedAgreement.value, purchaseOrdersStore.value)
    : null
);

const selectedReplacedOrder = computed(() =>
  form.parent_purchase_order_id
    ? purchaseOrdersStore.value.find((po) => String(po.id) === form.parent_purchase_order_id) ||
      null
    : null
);

const selectedCategoryMeta = computed(() =>
  form.procurement_category_id ? getCategoryMetadata(Number(form.procurement_category_id)) : null
);

const selectedCategoryClassLabel = computed(() => {
  const code = selectedCategoryMeta.value?.class_code;
  if (!code) return '—';
  if (code === 'project') return 'Project';
  if (code === 'capital_asset') return 'Capital Asset';
  if (code === 'non_stock') return 'Non-Stock';
  return code;
});

function applyFrameworkAgreement(idStr: string) {
  const fa = frameworkAgreementsStore.value.find((item) => String(item.id) === idStr);
  if (!fa) return;
  form.supplier_id = String(fa.supplier_id);
  form.procurement_unit_id = String(fa.procurement_unit_id);
  form.procurement_category_id = String(fa.procurement_category_id);
  form.purchase_method_id = '5';
  form.currency_code = fa.currency_code;
  if (fa.payment_term_id) form.payment_term_id = String(fa.payment_term_id);
  if (fa.lines.length > 0) {
    orderLines.value = fa.lines.map((line, i) => ({
      id: Date.now() + i,
      product_id: line.product_id ? String(line.product_id) : '',
      description: line.description,
      specification: '',
      ordered_quantity: line.minimum_quantity || 1,
      measurement_unit: line.measurement_unit || 'pcs',
      unit_price: line.agreed_unit_price,
      discount_percent: 0,
      tax_rate_id: line.tax_rate_id ? String(line.tax_rate_id) : '1',
      budget_line_code: '',
      required_date: '',
      is_free_of_charge: false,
      line_total: 0
    }));
  }
}

function applyAwardRecommendation(idStr: string) {
  const aw = awardRecommendationsStore.value.find((item) => String(item.id) === idStr);
  if (!aw) return;
  form.supplier_id = String(aw.supplier_id);
  form.procurement_unit_id = String(aw.procurement_unit_id);
  form.procurement_category_id = String(aw.procurement_category_id);
  form.currency_code = aw.currency_code;
  if (aw.lines && aw.lines.length > 0) {
    orderLines.value = aw.lines.map((line, i) => ({
      id: Date.now() + i,
      product_id: line.product_id ? String(line.product_id) : '',
      description: line.description,
      specification: '',
      ordered_quantity: line.ordered_quantity,
      measurement_unit:
        getMeasurementByCode(line.measurement_unit)?.code ||
        getMeasurementById(line.measurement_id)?.code ||
        'pcs',
      unit_price: line.unit_price,
      discount_percent: 0,
      tax_rate_id: '1',
      budget_line_code: '',
      required_date: '',
      is_free_of_charge: false,
      line_total: line.line_total || 0
    }));
  }
}

function applyPurchaseRequisition(idStr: string) {
  const pr = approvedPurchaseRequisitionsForPo.find((item) => String(item.id) === idStr);
  if (!pr) return;
  form.procurement_unit_id = String(pr.procurement_unit_id);
  form.procurement_category_id = String(pr.procurement_category_id);
  form.requesting_organization_unit_id = String(pr.requesting_organization_unit_id);
  form.delivery_location_id = String(pr.delivery_location_id);
  form.currency_code = pr.currency_code;
  form.expected_delivery_date = pr.required_date;
  if (pr.lines.length > 0) {
    orderLines.value = pr.lines.map((line, i) => ({
      id: Date.now() + i,
      product_id: line.product_id ? String(line.product_id) : '',
      description: line.description,
      specification: '',
      ordered_quantity: line.quantity,
      measurement_unit: line.measurement_unit || 'pcs',
      unit_price: line.estimated_unit_price,
      discount_percent: 0,
      tax_rate_id: '1',
      budget_line_code: line.budget_line_code || '',
      required_date: pr.required_date,
      is_free_of_charge: false,
      line_total: 0
    }));
  }
}

function applyCancelledPoReplacement(idStr: string) {
  const src = purchaseOrdersStore.value.find((po) => String(po.id) === idStr);
  if (!src) return;
  form.procurement_unit_id = String(src.procurement_unit_id);
  form.procurement_category_id = String(src.procurement_category_id);
  form.purchase_method_id = String(src.purchase_method_id);
  form.currency_code = src.currency_code;
  form.origin = src.origin;
  if (src.delivery_location_id) form.delivery_location_id = String(src.delivery_location_id);
  orderLines.value = src.lines.map((line, i) => ({
    id: Date.now() + i,
    product_id: line.product_id ? String(line.product_id) : '',
    description: line.description,
    specification: line.specification || '',
    ordered_quantity: line.ordered_quantity,
    measurement_unit: line.measurement_unit,
    unit_price: line.unit_price,
    discount_percent: line.discount_percent,
    tax_rate_id: line.tax_rate_id ? String(line.tax_rate_id) : '1',
    budget_line_code: line.budget_line_code || '',
    required_date: line.required_date || '',
    is_free_of_charge: Boolean(line.is_free_of_charge),
    line_total: line.line_total
  }));
}

// ─── Line Financial Calculations ─────────────────────────────────────────────
function computeLineAmounts(row: EditableLineRow) {
  const qty = Math.max(0, Number(row.ordered_quantity || 0));
  const price = row.is_free_of_charge ? 0 : Math.max(0, Number(row.unit_price || 0));
  const gross = qty * price;
  const discPct = row.is_free_of_charge ? 0 : Math.min(100, Math.max(0, Number(row.discount_percent || 0)));
  const discAmt = Number(((gross * discPct) / 100).toFixed(2));
  const preTax = Math.max(0, gross - discAmt);
  const taxRate = getTaxRateById(row.tax_rate_id ? Number(row.tax_rate_id) : null);
  const taxPct = row.is_free_of_charge ? 0 : Number(taxRate?.percent || 0);
  const taxAmt = Number(((preTax * taxPct) / 100).toFixed(2));
  const total = Number((preTax + taxAmt).toFixed(2));
  return { gross, discAmt, preTax, taxPct, taxAmt, total };
}

const totals = computed(() => {
  let subtotal = 0;
  let discount = 0;
  let preTax = 0;
  let tax = 0;
  for (const row of orderLines.value) {
    const c = computeLineAmounts(row);
    subtotal += c.gross;
    discount += c.discAmt;
    preTax += c.preTax;
    tax += c.taxAmt;
  }
  const freight = Math.max(0, Number(form.freight_amount || 0));
  const other = Math.max(0, Number(form.other_charges || 0));
  const grandTotal = Math.max(0, Number((preTax + tax + freight + other).toFixed(2)));
  const rule = form.withhold_rule_id ? getWithholdRuleById(Number(form.withhold_rule_id)) : undefined;
  const whtApplies = rule && (form.currency_code !== 'ETB' || preTax >= rule.minThresholdEtb);
  const withholding = whtApplies ? Number(((preTax * rule.percent) / 100).toFixed(2)) : 0;
  const advPct = Math.min(100, Math.max(0, Number(form.advance_percent || 0)));
  const advanceAmount = advPct > 0 ? Number(((grandTotal * advPct) / 100).toFixed(2)) : 0;
  return { subtotal, discount, tax, withholding, grandTotal, advanceAmount };
});

const livePolicyBreaches = computed(() =>
  evaluatePurchaseOrderPolicyBreaches({
    purchase_method_id: form.purchase_method_id ? Number(form.purchase_method_id) : null,
    supplier_id: form.supplier_id ? Number(form.supplier_id) : null,
    currency_code: form.currency_code,
    exchange_rate: form.exchange_rate ? Number(form.exchange_rate) : null,
    grand_total: totals.value.grandTotal,
    lines: orderLines.value.map((r) => ({
      budget_line_code: r.budget_line_code || null,
      line_total: computeLineAmounts(r).total
    }))
  })
);

function handleProductChange(row: EditableLineRow, val: string | number | null) {
  row.product_id = String(val || '');
  const prod = getProductById(val ? Number(val) : null);
  if (prod) {
    if (!row.description.trim()) row.description = prod.name;
    row.unit_price = prod.default_unit_price;
    row.measurement_unit = getMeasurementById(prod.default_measurement_id)?.code || 'pcs';
    row.tax_rate_id = String(prod.default_tax_rate_id);
  }
}

// ─── DynamicSubTable Scanning Columns (3–5 Core Columns + Expand Modal) ──────
const lineTableColumns: DynamicTableColumn[] = [
  { key: 'description', label: 'Item / Description', type: 'text', minWidth: '240px' },
  { key: 'ordered_quantity', label: 'Qty', type: 'number', width: '100px', min: 1 },
  { key: 'measurement_unit', label: 'UOM', type: 'select', width: '120px', options: uomOptions },
  { key: 'unit_price', label: 'Unit Price', type: 'number', width: '130px', min: 0 },
  { key: 'line_total', label: 'Line Total', type: 'readonly', width: '140px' }
];

const scheduleTableColumns = computed<DynamicTableColumn[]>(() => [
  { key: 'line_ref', label: 'Order Line', type: 'select', minWidth: '240px', options: scheduleLineOptions.value },
  { key: 'scheduled_quantity', label: 'Scheduled Qty', type: 'number', width: '140px', min: 1 },
  { key: 'scheduled_date', label: 'Scheduled Date', type: 'date', width: '165px' },
  { key: 'location_id', label: 'Location', type: 'select', minWidth: '210px', options: deliveryLocationOptions }
]);

// ─── Save / Draft / Clear ────────────────────────────────────────────────────
const draftMenuItems: DropdownMenuItem[] = [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    onClick: () => handleSave(true)
  }
];

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, '').trim();
}

function clearForm() {
  form.order_basis = 'direct_purchase';
  form.framework_agreement_id = '';
  form.award_recommendation_id = '';
  form.purchase_requisition_id = '';
  form.parent_purchase_order_id = '';
  form.procurement_contract_id = '';
  form.supplier_id = '';
  form.procurement_unit_id = '';
  form.procurement_category_id = '';
  form.purchase_method_id = '';
  form.origin = 'local';
  form.order_date = todayIso();
  form.expected_delivery_date = '';
  form.currency_code = 'ETB';
  form.exchange_rate = '';
  form.incoterm = '';
  form.advance_percent = '';
  form.freight_amount = '';
  form.other_charges = '';
  form.requires_inspection = false;
  form.delivery_terms = '';
  form.payment_terms_text = '';
  form.warranty_terms = '';
  form.notes = '';
  orderLines.value = [];
  deliverySchedules.value = [];
  clearProblems();
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  activeTab.value = 'details';
  isSaved.value = false;
  toast.info('Form cleared.');
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(asDraft: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!asDraft && !form.order_basis) errors.order_basis = 'Order basis is required.';
  if (!form.supplier_id) errors.supplier_id = 'Supplier is required.';
  if (!form.procurement_unit_id) errors.procurement_unit_id = 'Procurement unit is required.';
  if (!form.procurement_category_id) errors.procurement_category_id = 'Procurement category is required.';
  if (!form.purchase_method_id) errors.purchase_method_id = 'Purchase method is required.';
  if (!asDraft && !form.origin) errors.origin = 'Procurement origin is required.';
  if (!form.order_date) errors.order_date = 'Order date is required.';
  if (!asDraft && !form.currency_code) errors.currency_code = 'Currency is required.';
  // A draft only needs the rate on foreign orders
  if (form.currency_code !== 'ETB' && !form.exchange_rate && (!asDraft || form.origin === 'foreign')) {
    errors.exchange_rate = 'Exchange rate is required for foreign currency orders.';
  }
  return errors;
}

function collectProblems(asDraft: boolean): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(asDraft), () => (activeTab.value = 'details'));
  const goToLines = (...selectors: string[]) => {
    activeTab.value = 'lines';
    focusProblemTarget(...selectors);
  };
  const hasItem = (l: EditableLineRow) =>
    Boolean(l.description.trim()) && Number(l.ordered_quantity) > 0;

  // On submit an incomplete row is listed on its own below
  if (orderLines.value.length === 0 || (asDraft && !orderLines.value.some(hasItem))) {
    problems.push({
      id: 'lines-none',
      text: 'Add at least one order line with a description and quantity.',
      go: () => goToLines('[data-problem="lines"]')
    });
  }
  orderLines.value.forEach((line, idx) => {
    // A draft may keep rows that are not filled in yet
    if (asDraft && !hasItem(line)) return;
    const missing: { key: string; label: string }[] = [];
    if (!line.description.trim()) missing.push({ key: 'description', label: 'a description' });
    if (!(Number(line.ordered_quantity) > 0)) missing.push({ key: 'ordered_quantity', label: 'a quantity' });
    if (!line.measurement_unit) missing.push({ key: 'measurement_unit', label: 'a UOM' });
    if (missing.length === 0) return;
    const labels = missing.map((m) => m.label).join(', ').replace(/, ([^,]+)$/, ' and $1');
    problems.push({
      id: `line-${line.id}`,
      text: `Line ${idx + 1}: enter ${labels}.`,
      go: () => goToLines(...rowTargets('lines', idx, missing[0].key))
    });
  });
  return problems;
}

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
    Object.keys(fieldErrors).forEach((k) => {
      if (!left[k]) delete fieldErrors[k];
    });
  },
  { deep: true }
);

function validate(asDraft: boolean): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors(asDraft));
  if (checkProblems(asDraft)) return true;
  activeTab.value = Object.keys(fieldErrors).length > 0 ? 'details' : 'lines';
  return false;
}

function handleSave(asDraft = false) {
  if (isLockedNonDraft.value) {
    toast.error('Only Draft purchase orders can be edited directly.');
    return;
  }
  if (!validate(asDraft)) return;

  const supMeta = getSupplierMetadata(Number(form.supplier_id));
  const unitLabel =
    unitOptions.value.find((u) => u.value === form.procurement_unit_id)?.label || 'Procurement Unit';
  const catLabel =
    categoryOptions.value.find((c) => c.value === form.procurement_category_id)?.label || 'Category';
  const methodLabel =
    methodOptions.value.find((m) => m.value === form.purchase_method_id)?.label || 'Direct Purchase';
  const locLabel =
    deliveryLocationOptions.find((l) => l.value === form.delivery_location_id)?.label || '';
  const deptLabel =
    requestingDepartmentOptions.find((d) => d.value === form.requesting_organization_unit_id)
      ?.label || '';
  const buyerLabel =
    buyerEmployeeOptions.find((b) => b.value === form.buyer_employee_id)?.label || '';

  const poId = existingOrder.value
    ? existingOrder.value.id
    : purchaseOrdersStore.value.reduce((m, r) => Math.max(m, r.id), 562) + 1;

  const mappedLines: PurchaseOrderLineRecord[] = orderLines.value
    .filter((r) => r.description.trim() && Number(r.ordered_quantity) > 0)
    .map((r, idx) => {
      const c = computeLineAmounts(r);
      return {
        id: r.id || Date.now() + idx,
        purchase_order_id: poId,
        line_number: idx + 1,
        description: r.description.trim(),
        specification: r.specification.trim() || undefined,
        product_id: r.product_id ? Number(r.product_id) : null,
        measurement_unit: r.measurement_unit || 'pcs',
        ordered_quantity: Number(r.ordered_quantity),
        unit_price: r.is_free_of_charge ? 0 : Number(r.unit_price || 0),
        discount_percent: r.is_free_of_charge ? 0 : Number(r.discount_percent || 0),
        discount_amount: c.discAmt,
        pre_tax_amount: c.preTax,
        tax_rate_id: r.tax_rate_id ? Number(r.tax_rate_id) : null,
        tax_rate_percent: c.taxPct,
        tax_amount: c.taxAmt,
        line_total: c.total,
        received_quantity: 0,
        accepted_quantity: 0,
        rejected_quantity: 0,
        returned_quantity: 0,
        invoiced_quantity: 0,
        cancelled_quantity: 0,
        required_date: r.required_date || form.expected_delivery_date || null,
        is_free_of_charge: r.is_free_of_charge,
        budget_line_code: r.budget_line_code || undefined,
        status: 'open',
        state: 'active'
      };
    });

  const mappedSchedules: DeliveryScheduleRecord[] = deliverySchedules.value
    .filter((s) => Number(s.scheduled_quantity) > 0 && s.scheduled_date)
    .map((s, idx) => {
      const targetLine = mappedLines[Math.max(0, Number(s.line_ref || 1) - 1)] || mappedLines[0];
      return {
        id: s.id || Date.now() + 500 + idx,
        purchase_order_id: poId,
        purchase_order_line_id: targetLine.id,
        line_description: targetLine.description,
        instalment_number: idx + 1,
        scheduled_quantity: Number(s.scheduled_quantity),
        delivered_quantity: 0,
        scheduled_date: s.scheduled_date,
        location_id: s.location_id ? Number(s.location_id) : null,
        location_name:
          deliveryLocationOptions.find((l) => l.value === s.location_id)?.label || locLabel,
        status: 'pending',
        state: 'active'
      };
    });

  const targetStatus = asDraft ? 'draft' : 'pending_approval';

  if (existingOrder.value) {
    const po = existingOrder.value;
    po.order_basis = form.order_basis;
    po.supplier_id = Number(form.supplier_id);
    po.supplier_name = supMeta.name;
    po.procurement_unit_id = Number(form.procurement_unit_id);
    po.unit_name = unitLabel;
    po.procurement_category_id = Number(form.procurement_category_id);
    po.category_name = catLabel;
    po.purchase_method_id = Number(form.purchase_method_id);
    po.purchase_method_name = methodLabel;
    po.origin = form.origin;
    po.order_date = form.order_date;
    po.expected_delivery_date = form.expected_delivery_date || null;
    po.currency_code = form.currency_code;
    po.exchange_rate = form.exchange_rate ? Number(form.exchange_rate) : undefined;
    po.incoterm = form.incoterm || undefined;
    po.payment_term_id = form.payment_term_id ? Number(form.payment_term_id) : null;
    po.withhold_rule_id = form.withhold_rule_id ? Number(form.withhold_rule_id) : null;
    po.advance_percent = form.advance_percent ? Number(form.advance_percent) : 0;
    po.freight_amount = form.freight_amount ? Number(form.freight_amount) : 0;
    po.other_charges = form.other_charges ? Number(form.other_charges) : 0;
    po.requires_inspection = form.requires_inspection;
    po.delivery_location_id = form.delivery_location_id ? Number(form.delivery_location_id) : null;
    po.delivery_location_name = locLabel;
    po.requesting_organization_unit_id = form.requesting_organization_unit_id
      ? Number(form.requesting_organization_unit_id)
      : null;
    po.requesting_department_name = deptLabel;
    po.buyer_employee_id = form.buyer_employee_id ? Number(form.buyer_employee_id) : null;
    po.buyer_name = buyerLabel;
    po.delivery_terms = stripHtml(form.delivery_terms) || undefined;
    po.payment_terms_text = stripHtml(form.payment_terms_text) || undefined;
    po.warranty_terms = stripHtml(form.warranty_terms) || undefined;
    po.notes = stripHtml(form.notes) || undefined;
    po.lines = mappedLines;
    po.delivery_schedules = mappedSchedules;
    po.status = targetStatus;
    recalculatePurchaseOrderTotals(po);
    isDraftState.value = asDraft;
    isSaved.value = true;
    toast.success(`Updated ${po.order_number}.`);
    router.push('/procurement/orders');
    return;
  }

  const orderNumber = `PO-2026-${String(poId).padStart(4, '0')}`;
  const newOrder: PurchaseOrderRecord = {
    id: poId,
    uuid: `po-${poId}`,
    order_number: orderNumber,
    revision_number: 0,
    order_basis: form.order_basis,
    order_date: form.order_date,
    expected_delivery_date: form.expected_delivery_date || null,
    promised_delivery_date: form.expected_delivery_date || null,
    supplier_id: Number(form.supplier_id),
    supplier_name: supMeta.name,
    supplier_code: `SUP-${form.supplier_id}`,
    procurement_unit_id: Number(form.procurement_unit_id),
    unit_name: unitLabel,
    entity_id: 1,
    entity_name: form.entity_name,
    procurement_category_id: Number(form.procurement_category_id),
    category_name: catLabel,
    purchase_method_id: Number(form.purchase_method_id),
    purchase_method_name: methodLabel,
    framework_agreement_id: form.framework_agreement_id
      ? Number(form.framework_agreement_id)
      : null,
    framework_agreement_number: selectedAgreement.value?.agreement_number,
    award_recommendation_id: form.award_recommendation_id
      ? Number(form.award_recommendation_id)
      : null,
    procurement_contract_id: form.procurement_contract_id
      ? Number(form.procurement_contract_id)
      : null,
    parent_purchase_order_id: form.parent_purchase_order_id
      ? Number(form.parent_purchase_order_id)
      : null,
    parent_purchase_order_number: selectedReplacedOrder.value?.order_number,
    origin: form.origin,
    currency_code: form.currency_code,
    exchange_rate: form.exchange_rate ? Number(form.exchange_rate) : undefined,
    incoterm: form.incoterm || undefined,
    payment_term_id: form.payment_term_id ? Number(form.payment_term_id) : null,
    withhold_rule_id: form.withhold_rule_id ? Number(form.withhold_rule_id) : null,
    advance_percent: form.advance_percent ? Number(form.advance_percent) : 0,
    advance_amount: totals.value.advanceAmount,
    freight_amount: form.freight_amount ? Number(form.freight_amount) : 0,
    other_charges: form.other_charges ? Number(form.other_charges) : 0,
    subtotal: totals.value.subtotal,
    discount_total: totals.value.discount,
    tax_total: totals.value.tax,
    withholding_total: totals.value.withholding,
    grand_total: totals.value.grandTotal,
    requires_inspection: form.requires_inspection,
    delivery_location_id: form.delivery_location_id ? Number(form.delivery_location_id) : null,
    delivery_location_name: locLabel,
    requesting_organization_unit_id: form.requesting_organization_unit_id
      ? Number(form.requesting_organization_unit_id)
      : null,
    requesting_department_name: deptLabel,
    buyer_employee_id: form.buyer_employee_id ? Number(form.buyer_employee_id) : null,
    buyer_name: buyerLabel,
    delivery_terms: stripHtml(form.delivery_terms) || undefined,
    payment_terms_text: stripHtml(form.payment_terms_text) || undefined,
    warranty_terms: stripHtml(form.warranty_terms) || undefined,
    notes: stripHtml(form.notes) || undefined,
    status: targetStatus,
    state: 'active',
    lines: mappedLines,
    delivery_schedules: mappedSchedules,
    events: [],
    policy_exceptions: []
  };

  recalculatePurchaseOrderTotals(newOrder);
  purchaseOrdersStore.value.unshift(newOrder);
  appendPoStatusLog({
    purchase_order_id: newOrder.id,
    from_status: null,
    to_status: targetStatus,
    changed_by: 'Marta Tadesse',
    reason: asDraft
      ? 'Purchase Order created as Draft.'
      : 'Purchase Order created and submitted for approval.',
    category: 'lifecycle'
  });

  isDraftState.value = asDraft;
  isSaved.value = true;
  toast.success(
    asDraft
      ? `Saved ${orderNumber} as Draft.`
      : `Created ${orderNumber} and submitted for approval.`
  );
  router.push('/procurement/orders');
}

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft: isDraftState,
  captureState: () => ({
    form: { ...form },
    orderLines: orderLines.value,
    deliverySchedules: deliverySchedules.value
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    orderLines.value = snap.orderLines;
    deliverySchedules.value = snap.deliverySchedules;
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

watch(
  editId,
  () => {
    if (existingOrder.value) {
      const po = existingOrder.value;
      form.order_basis = po.order_basis || 'direct_purchase';
      form.framework_agreement_id = po.framework_agreement_id
        ? String(po.framework_agreement_id)
        : '';
      form.award_recommendation_id = po.award_recommendation_id
        ? String(po.award_recommendation_id)
        : '';
      form.procurement_contract_id = po.procurement_contract_id
        ? String(po.procurement_contract_id)
        : '';
      form.supplier_id = String(po.supplier_id);
      form.procurement_unit_id = String(po.procurement_unit_id);
      form.procurement_category_id = String(po.procurement_category_id);
      form.purchase_method_id = String(po.purchase_method_id);
      form.origin = po.origin;
      form.order_date = po.order_date;
      form.expected_delivery_date = po.expected_delivery_date || '';
      form.delivery_location_id = po.delivery_location_id ? String(po.delivery_location_id) : '';
      form.requesting_organization_unit_id = po.requesting_organization_unit_id
        ? String(po.requesting_organization_unit_id)
        : '12';
      form.buyer_employee_id = po.buyer_employee_id ? String(po.buyer_employee_id) : '';
      form.currency_code = po.currency_code;
      form.exchange_rate = po.exchange_rate ? String(po.exchange_rate) : '';
      form.incoterm = po.incoterm || '';
      form.payment_term_id = po.payment_term_id ? String(po.payment_term_id) : '';
      form.withhold_rule_id = po.withhold_rule_id ? String(po.withhold_rule_id) : '';
      form.advance_percent = po.advance_percent ? String(po.advance_percent) : '';
      form.freight_amount = po.freight_amount ? String(po.freight_amount) : '';
      form.other_charges = po.other_charges ? String(po.other_charges) : '';
      form.requires_inspection = po.requires_inspection;
      form.delivery_terms = po.delivery_terms || '';
      form.payment_terms_text = po.payment_terms_text || '';
      form.warranty_terms = po.warranty_terms || '';
      form.notes = po.notes || '';
      orderLines.value =
        po.lines.length > 0
          ? po.lines.map((l) => ({
              id: l.id,
              product_id: l.product_id ? String(l.product_id) : '',
              description: l.description,
              specification: l.specification || '',
              ordered_quantity: l.ordered_quantity,
              measurement_unit: l.measurement_unit,
              unit_price: l.unit_price,
              discount_percent: l.discount_percent,
              tax_rate_id: l.tax_rate_id ? String(l.tax_rate_id) : '1',
              budget_line_code: l.budget_line_code || '',
              required_date: l.required_date || '',
              is_free_of_charge: Boolean(l.is_free_of_charge),
              line_total: l.line_total
            }))
          : [];
      deliverySchedules.value =
        po.delivery_schedules && po.delivery_schedules.length > 0
          ? po.delivery_schedules.map((s, i) => ({
              id: s.id || Date.now() + i,
              line_ref: '1',
              scheduled_quantity: s.scheduled_quantity,
              scheduled_date: s.scheduled_date,
              location_id: s.location_id ? String(s.location_id) : ''
            }))
          : [];
      isDraftState.value = po.status === 'draft';
      isSaved.value = true;
      captureBaseline();
    } else if (route.query.replacePoId) {
      form.order_basis = 'replacement_cancelled_po';
      form.parent_purchase_order_id = String(route.query.replacePoId);
      applyCancelledPoReplacement(form.parent_purchase_order_id);
    } else if (route.query.agreementId || route.query.framework_agreement_id) {
      const agId = String(route.query.agreementId || route.query.framework_agreement_id);
      form.order_basis = 'framework_agreement';
      form.framework_agreement_id = agId;
      applyFrameworkAgreement(agId);
    }
  },
  { immediate: true }
);

watch([form, orderLines, deliverySchedules], () => {
  isSaved.value = false;
}, { deep: true });
</script>

<template>
  <div class="create-page">
    <!-- Transparent Top Header Bar -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraftState" />
        </template>
      </AppBreadcrumb>

      <div class="header-actions">
        <BaseDropdownMenu v-if="!isLockedNonDraft" :items="draftMenuItems" align="right" minWidth="180px">
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="md" aria-label="More options" @click="toggle">
              <MoreVertical :size="18" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          :disabled="isLockedNonDraft"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="md" :disabled="isLockedNonDraft" @click="handleSave(false)">
          Submit
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : 'Submit'"
      @select="goToProblem"
      @action="handleSave(problemsAsDraft)"
      @close="clearProblems"
    />

    <!-- Primary Capsule Tabs (Tabular 1:N Separation) -->
    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="createTabs" />
    </div>

    <!-- TAB 1: ORDER DETAILS -->
    <template v-if="activeTab === 'details'">
      <section class="form-card">
        <!-- Contextual Alerts Nested Inside Card 1 (Never Floating Bare on Canvas) -->
        <BaseAlert
          v-if="isLockedNonDraft"
          type="subtle"
          status="warning"
          title="Issued / Approved Order Locked"
          description="Non-draft purchase orders must be changed via a formal Purchase Order Amendment from the order detail page."
        />

        <BaseAlert
          v-if="selectedAgreement && agreementUtil"
          type="subtle"
          status="info"
          :title="`Framework Call-Off: ${selectedAgreement.agreement_number}`"
          :description="`Remaining ceiling: ${agreementUtil.remainingAmount !== null ? formatCurrency(agreementUtil.remainingAmount, selectedAgreement.currency_code) : 'Open rate contract'}.`"
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">{{ agreementUtil.primaryPercent }}% Used</BaseBadge>
          </template>
        </BaseAlert>

        <BaseAlert
          v-if="livePolicyBreaches.length > 0"
          type="subtle"
          status="warning"
          :title="`${livePolicyBreaches.length} Policy Threshold Notice(s)`"
          :description="livePolicyBreaches.map((b) => `${b.title}: ${b.description}`).join(' ')"
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">Waiver Needed</BaseBadge>
          </template>
        </BaseAlert>

        <div class="form-grid-3">
          <FormInput :model-value="form.entity_name" label="Operating Entity" disabled />
          <FormSelect
            v-model="form.order_basis"
            label="Order Basis"
            :error="fieldErrors.order_basis"
            data-problem="order_basis"
            placeholder="Select Basis"
            :options="orderBasisOptions"
            :disabled="isLockedNonDraft"
            :teleport="true"
            required
          />
          <FormSelect
            v-if="form.order_basis === 'framework_agreement'"
            v-model="form.framework_agreement_id"
            label="Framework Agreement"
            placeholder="Select Agreement"
            :options="activeAgreementOptions"
            :disabled="isLockedNonDraft"
            searchable
            :teleport="true"
            @update:model-value="(val) => applyFrameworkAgreement(String(val || ''))"
          />
          <FormSelect
            v-else-if="form.order_basis === 'award_recommendation'"
            v-model="form.award_recommendation_id"
            label="Award Recommendation"
            placeholder="Select Award"
            :options="awardOptions"
            :disabled="isLockedNonDraft"
            searchable
            :teleport="true"
            @update:model-value="(val) => applyAwardRecommendation(String(val || ''))"
          />
          <FormSelect
            v-else-if="form.order_basis === 'purchase_requisition'"
            v-model="form.purchase_requisition_id"
            label="Purchase Requisition"
            placeholder="Select Requisition"
            :options="prLinkOptions"
            :disabled="isLockedNonDraft"
            searchable
            :teleport="true"
            @update:model-value="(val) => applyPurchaseRequisition(String(val || ''))"
          />
          <FormSelect
            v-else-if="form.order_basis === 'replacement_cancelled_po'"
            v-model="form.parent_purchase_order_id"
            label="Replaced Cancelled PO"
            placeholder="Select Cancelled PO"
            :options="cancelledPoOptions"
            :disabled="isLockedNonDraft"
            searchable
            :teleport="true"
            @update:model-value="(val) => applyCancelledPoReplacement(String(val || ''))"
          />
          <FormSelect
            v-else
            v-model="form.procurement_contract_id"
            label="Linked Contract"
            placeholder="Select Contract"
            :options="[{ value: '', label: 'None' }, ...procurementContractLinkOptions]"
            :disabled="isLockedNonDraft"
            searchable
            :teleport="true"
          />

          <FormSelect
            v-model="form.supplier_id"
            label="Supplier"
            placeholder="Select Supplier"
            :options="supplierOptions"
            :error="fieldErrors.supplier_id"
            data-problem="supplier_id"
            :disabled="isLockedNonDraft"
            searchable
            :teleport="true"
            required
            @update:model-value="clearError('supplier_id')"
          />
          <FormSelect
            v-model="form.procurement_unit_id"
            label="Procurement Unit"
            placeholder="Select Unit"
            :options="unitOptions"
            :error="fieldErrors.procurement_unit_id"
            data-problem="procurement_unit_id"
            :disabled="isLockedNonDraft"
            :teleport="true"
            required
            @update:model-value="clearError('procurement_unit_id')"
          />
          <FormSelect
            v-model="form.procurement_category_id"
            label="Procurement Category"
            placeholder="Select Category"
            :options="categoryOptions"
            :error="fieldErrors.procurement_category_id"
            data-problem="procurement_category_id"
            :disabled="isLockedNonDraft"
            searchable
            :teleport="true"
            required
            @update:model-value="clearError('procurement_category_id')"
          />

          <FormSelect
            v-model="form.purchase_method_id"
            label="Purchase Method"
            placeholder="Select Method"
            :options="methodOptions"
            :error="fieldErrors.purchase_method_id"
            data-problem="purchase_method_id"
            :disabled="isLockedNonDraft"
            :teleport="true"
            required
            @update:model-value="clearError('purchase_method_id')"
          />
          <FormSelect
            v-model="form.origin"
            label="Procurement Origin"
            :error="fieldErrors.origin"
            data-problem="origin"
            placeholder="Select Origin"
            :options="originOptions"
            :disabled="isLockedNonDraft"
            :teleport="true"
            required
          />
          <FormInput
            :model-value="selectedCategoryClassLabel"
            label="Spend Classification"
            disabled
          />
        </div>
      </section>

      <section class="form-card">
        <div class="form-grid-3">
          <FormInput
            v-model="form.order_date"
            label="Order Date"
            type="date"
            :error="fieldErrors.order_date"
            data-problem="order_date"
            :disabled="isLockedNonDraft"
            required
            @update:model-value="clearError('order_date')"
          />
          <FormInput
            v-model="form.expected_delivery_date"
            label="Expected Delivery Date"
            type="date"
            :disabled="isLockedNonDraft"
          />
          <FormSelect
            v-model="form.delivery_location_id"
            label="Delivery Location"
            placeholder="Select Location"
            :options="deliveryLocationOptions"
            :disabled="isLockedNonDraft"
            :teleport="true"
          />
          <FormSelect
            v-model="form.requesting_organization_unit_id"
            label="Requesting Department"
            placeholder="Select Department"
            :options="requestingDepartmentOptions"
            :disabled="isLockedNonDraft"
            :teleport="true"
          />
          <FormSelect
            v-model="form.buyer_employee_id"
            label="Assigned Buyer"
            placeholder="Select Buyer"
            :options="buyerEmployeeOptions"
            :disabled="isLockedNonDraft"
            :teleport="true"
          />
          <FormSelect
            v-model="form.currency_code"
            label="Currency"
            :error="fieldErrors.currency_code"
            data-problem="currency_code"
            placeholder="Select Currency"
            :options="currencyOptions"
            :disabled="isLockedNonDraft"
            :teleport="true"
            required
          />
          <FormInput
            v-if="form.currency_code !== 'ETB'"
            v-model="form.exchange_rate"
            label="Exchange Rate (to ETB)"
            type="number"
            :error="fieldErrors.exchange_rate"
            data-problem="exchange_rate"
            :disabled="isLockedNonDraft"
            required
            @update:model-value="clearError('exchange_rate')"
          />
          <FormSelect
            v-if="form.origin === 'foreign'"
            v-model="form.incoterm"
            label="Incoterm"
            placeholder="Select Incoterm"
            :options="incotermOptions"
            :disabled="isLockedNonDraft"
            :teleport="true"
          />
          <FormSelect
            v-model="form.payment_term_id"
            label="Payment Term"
            placeholder="Select Payment Term"
            :options="paymentTermOptions"
            :disabled="isLockedNonDraft"
            :teleport="true"
          />
          <FormSelect
            v-model="form.withhold_rule_id"
            label="Withholding Rule"
            placeholder="Select Rule"
            :options="[{ value: '', label: 'None' }, ...withholdRuleOptions]"
            :disabled="isLockedNonDraft"
            :teleport="true"
          />
          <FormInput
            v-model="form.advance_percent"
            label="Advance Payment (%)"
            type="number"
            :disabled="isLockedNonDraft"
          />
          <FormInput
            v-model="form.freight_amount"
            label="Freight Amount"
            type="number"
            :disabled="isLockedNonDraft"
          />
          <FormInput
            v-model="form.other_charges"
            label="Other Charges"
            type="number"
            :disabled="isLockedNonDraft"
          />
        </div>

        <!-- Standalone Real SQL Boolean Column -->
        <div class="controls-checkbox-grid">
          <FormCheckbox
            v-model="form.requires_inspection"
            label="Requires Quality Inspection"
            description="Deliveries on this order must pass quality inspection before receipt acceptance."
            :disabled="isLockedNonDraft"
          />
        </div>

        <!-- Quiet Computed Financial Rollup Bar -->
        <div class="totals-strip">
          <div class="total-cell">
            <span class="total-label">Subtotal</span>
            <span class="total-val"><MoneyValue :value="formatCurrency(totals.subtotal, form.currency_code)" /></span>
          </div>
          <div class="total-cell">
            <span class="total-label">Discount</span>
            <span class="total-val"><MoneyValue :value="formatCurrency(totals.discount, form.currency_code)" /></span>
          </div>
          <div class="total-cell">
            <span class="total-label">Tax</span>
            <span class="total-val"><MoneyValue :value="formatCurrency(totals.tax, form.currency_code)" /></span>
          </div>
          <div class="total-cell">
            <span class="total-label">Withholding (Info)</span>
            <span class="total-val"><MoneyValue :value="formatCurrency(totals.withholding, form.currency_code)" /></span>
          </div>
          <div class="total-cell">
            <span class="total-label">Grand Total</span>
            <span class="total-val total-val--strong">
              <MoneyValue :value="formatCurrency(totals.grandTotal, form.currency_code)" />
            </span>
          </div>
        </div>
      </section>

      <!-- Collapsed-by-Default Rich Text Accordions -->
      <BaseCollapsible title="Delivery Terms" :default-open="false" radius="lg">
        <FormRichText v-model="form.delivery_terms" placeholder="" :disabled="isLockedNonDraft" :max-length="5000" />
      </BaseCollapsible>

      <BaseCollapsible title="Payment Terms" :default-open="false" radius="lg">
        <FormRichText v-model="form.payment_terms_text" placeholder="" :disabled="isLockedNonDraft" :max-length="5000" />
      </BaseCollapsible>

      <BaseCollapsible title="Warranty Terms" :default-open="false" radius="lg">
        <FormRichText v-model="form.warranty_terms" placeholder="" :disabled="isLockedNonDraft" :max-length="5000" />
      </BaseCollapsible>

      <BaseCollapsible title="Order Notes" :default-open="false" radius="lg">
        <FormRichText v-model="form.notes" placeholder="" :disabled="isLockedNonDraft" :max-length="5000" />
      </BaseCollapsible>
    </template>

    <!-- TAB 2: 1:N ORDER LINES (`DynamicSubTable`, + Add Row Only) -->
    <section v-else-if="activeTab === 'lines'" class="form-card" data-problem="lines">
      <div class="card-head-row">
        <div class="card-head">
          <h2 class="card-title">Order Lines</h2>
          <p class="card-subtitle">
            Enter ordered items, quantities, and unit prices. Expand any row for product catalog, tax, budget line, and specifications.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Grand Total</span>
          <span class="subtable-stat-value tabular-nums">
            <MoneyValue :value="formatCurrency(totals.grandTotal, form.currency_code)" />
          </span>
        </div>
      </div>

      <DynamicSubTable
        v-model="orderLines"
        :columns="lineTableColumns"
        entity-name="Order Line"

        :new-row-factory="() => createDefaultLine(orderLines.length + 1)"
        :can-add-row="!isLockedNonDraft"
        :can-delete="!isLockedNonDraft"
        :can-duplicate="!isLockedNonDraft"
      >
        <template #cell-line_total="{ row }">
          <span class="cell-readonly-num">
            <MoneyValue :value="formatCurrency(computeLineAmounts(row as EditableLineRow).total, form.currency_code)" />
          </span>
        </template>

        <template #expand-modal="{ row }">
          <div class="expand-grid-2">
            <FormSelect
              :model-value="(row as EditableLineRow).product_id"
              label="Catalog Product"
              placeholder="Select Product"
              :options="productOptions"
              searchable
              :teleport="true"
              @update:model-value="(val) => handleProductChange(row as EditableLineRow, val)"
            />
            <FormInput
              v-model="(row as EditableLineRow).description"
              label="Item / Description"
              required
            />
            <FormInput
              v-model.number="(row as EditableLineRow).ordered_quantity"
              label="Ordered Quantity"
              type="number"
              required
            />
            <FormSelect
              v-model="(row as EditableLineRow).measurement_unit"
              label="Order UOM"
              placeholder="Select UOM"
              :options="uomOptions"
              :teleport="true"
            />
            <FormInput
              v-model.number="(row as EditableLineRow).unit_price"
              label="Unit Price"
              type="number"
              :disabled="(row as EditableLineRow).is_free_of_charge"
            />
            <FormInput
              v-model.number="(row as EditableLineRow).discount_percent"
              label="Discount (%)"
              type="number"
              :disabled="(row as EditableLineRow).is_free_of_charge"
            />
            <FormSelect
              v-model="(row as EditableLineRow).tax_rate_id"
              label="Tax Rate"
              placeholder="Select Tax Rate"
              :options="taxRateOptions"
              :disabled="(row as EditableLineRow).is_free_of_charge"
              :teleport="true"
            />
            <FormSelect
              v-model="(row as EditableLineRow).budget_line_code"
              label="Budget Line"
              placeholder="Select Budget Line"
              :options="[{ value: '', label: 'None' }, ...budgetLineOptions]"
              searchable
              :teleport="true"
            />
            <FormInput
              v-model="(row as EditableLineRow).required_date"
              label="Required Date"
              type="date"
            />
            <FormInput
              :model-value="formatCurrency(computeLineAmounts(row as EditableLineRow).total, form.currency_code)"
              label="Computed Line Total"
              disabled
            />
          </div>
          <div class="expand-checkbox-row">
            <FormCheckbox
              v-model="(row as EditableLineRow).is_free_of_charge"
              label="Free of Charge"
              description="Samples or bonus goods excluded from supplier invoice matching."
            />
          </div>
          <FormTextarea
            v-model="(row as EditableLineRow).specification"
            label="Technical Specification"
            :rows="3"
          />
        </template>
      </DynamicSubTable>
    </section>

    <!-- TAB 3: 1:N DELIVERY SCHEDULE (`DynamicSubTable`, + Add Row Only) -->
    <section v-else class="form-card">
      <div class="card-head-row">
        <div class="card-head">
          <h2 class="card-title">Delivery Schedule</h2>
          <p class="card-subtitle">
            Optionally split ordered line quantities across phased delivery instalments and locations.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Instalments</span>
          <span class="subtable-stat-value tabular-nums">{{ deliverySchedules.length }}</span>
        </div>
      </div>

      <DynamicSubTable
        v-model="deliverySchedules"
        :columns="scheduleTableColumns"
        entity-name="Delivery Schedule"

        :new-row-factory="() => createDefaultSchedule(deliverySchedules.length + 1)"
        :can-add-row="!isLockedNonDraft"
        :can-delete="!isLockedNonDraft"
        :can-duplicate="!isLockedNonDraft"
      />
    </section>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tabs-row {
  display: flex;
  align-items: center;
}

.form-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.card-head-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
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

.card-head {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.card-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.card-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.controls-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 16px;
  padding-top: 4px;
}

.totals-strip {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
  padding: 16px 20px;
  border-radius: 12px;
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.total-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.total-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.total-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

.total-val--strong {
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.cell-readonly-num {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.expand-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.expand-checkbox-row {
  margin: 14px 0;
}

@media (max-width: 1024px) {
  .form-grid-3,
  .totals-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3,
  .totals-strip,
  .controls-checkbox-grid,
  .expand-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
