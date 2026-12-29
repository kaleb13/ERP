<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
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
import FormCheckboxCard from '../../components/common/forms/FormCheckboxCard.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  fieldProblems,
  focusProblemTarget,
  rowTargets,
  useProblemChecklist,
  type ChecklistProblem
} from '../../composables/useProblemChecklist';
import { todayIso } from '../../utils/dateFormat';
import {
  agreementTypeOptions,
  awardRecommendationOptions,
  awardRecommendationsStore,
  currencyCatalogue,
  frameworkAgreementsStore,
  getCurrencyById,
  getMeasurementByCode,
  getMeasurementById,
  getProcurementCategoryOptions,
  getProcurementUnitOptions,
  getProductById,
  getQualifiedSupplierOptions,
  getSupplierMetadata,
  getTaxRateById,
  measurementCatalogue,
  paymentTermCatalogue,
  procurementContractLinkOptions,
  productCatalogue,
  taxRateCatalogue,
  type AgreementType,
  type FrameworkAgreementLineRecord,
  type FrameworkAgreementRecord
} from './purchaseOrderData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const existingAgreement = computed<FrameworkAgreementRecord | null>(() =>
  editId.value
    ? frameworkAgreementsStore.value.find((a) => a.id === editId.value) ?? null
    : null
);
const isEditMode = computed(() => Boolean(existingAgreement.value));
const isLockedNonDraft = computed(() =>
  Boolean(existingAgreement.value && existingAgreement.value.status !== 'draft')
);
const isSaved = ref(Boolean(existingAgreement.value));
const isDraftState = ref(Boolean(existingAgreement.value && existingAgreement.value.status === 'draft'));

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Framework Agreements', to: '/procurement/agreements' },
  {
    label: isEditMode.value
      ? `Edit ${existingAgreement.value?.agreement_number}`
      : 'Create Framework Agreement'
  }
]);

// ─── Reference Select Options ─────────────────────────────────────────────────
const supplierOptions = computed(() => getQualifiedSupplierOptions());
const unitOptions = computed(() => getProcurementUnitOptions());
const categoryOptions = computed(() => getProcurementCategoryOptions());
const currencyOptions = currencyCatalogue.map((c) => ({ value: String(c.id), label: c.label }));
const paymentTermOptions = paymentTermCatalogue.map((p) => ({ value: String(p.id), label: p.label }));
const uomOptions = measurementCatalogue.map((m) => ({ value: String(m.id), label: m.label }));
const taxRateOptions = taxRateCatalogue.map((t) => ({ value: String(t.id), label: t.label }));
const productOptions = productCatalogue.map((p) => ({
  value: String(p.id),
  label: `${p.code} — ${p.name}`
}));

type AgreementBasis = 'direct' | 'award_recommendation' | 'procurement_contract';
const basisOptions = [
  { value: 'direct', label: 'Direct Agreement' },
  { value: 'award_recommendation', label: 'Award Recommendation' },
  { value: 'procurement_contract', label: 'Signed Procurement Contract' }
];

// ─── Form State (1:1 procurement-v4.sql; zero phantom booleans or backend columns) ───
const activeTab = ref<'details' | 'lines'>('details');

const form = reactive({
  entity_name: 'Sheraton Ethiopia',
  title: '',
  agreement_type: 'value_contract' as AgreementType,
  basis: 'direct' as AgreementBasis,
  award_recommendation_id: '',
  procurement_contract_id: '',
  supplier_id: '',
  procurement_unit_id: '',
  procurement_category_id: '',
  currency_id: '1',
  payment_term_id: '',
  valid_from: todayIso(),
  valid_to: '',
  ceiling_amount: '',
  ceiling_quantity: '',
  minimum_call_off_amount: '',
  maximum_call_off_amount: '',
  // Real SQL boolean columns gating dependent inputs
  price_revision_allowed: false,
  price_revision_note: '',
  auto_renew: false,
  renewal_notice_days: '',
  terms: ''
});

const fieldErrors = reactive<Record<string, string>>({});
const clearError = (key: string) => {
  delete fieldErrors[key];
};

// ─── 1:N Price Book Lines (`FrameworkAgreementLine`) ──────────────────────────
interface EditableAgreementLine {
  id: number;
  product_id: string;
  description: string;
  measurement_id: string;
  agreed_unit_price: number | string;
  committed_quantity: number | string;
  minimum_quantity: number | string;
  maximum_quantity: number | string;
  lead_time_days: number | string;
  tax_rate_id: string;
}

const createDefaultLine = (idx: number): EditableAgreementLine => ({
  id: Date.now() + idx,
  product_id: '',
  description: '',
  measurement_id: '',
  agreed_unit_price: '',
  committed_quantity: '',
  minimum_quantity: '',
  maximum_quantity: '',
  lead_time_days: '',
  tax_rate_id: ''
});

const lines = ref<EditableAgreementLine[]>([]);

const createTabs = computed<BaseTabItem<'details' | 'lines'>[]>(() => [
  { id: 'details', label: 'Agreement Details', icon: FileText },
  { id: 'lines', label: 'Price Book Lines', icon: ListChecks, count: lines.value.length }
]);

// Conditional ceiling inputs per agreement_type (no synthetic checkboxes for nullable columns)
const showCeilingAmount = computed(
  () => form.agreement_type === 'value_contract' || form.agreement_type === 'call_off'
);
const showCeilingQuantity = computed(
  () => form.agreement_type === 'quantity_contract' || form.agreement_type === 'call_off'
);

watch(
  () => form.agreement_type,
  (type) => {
    clearError('ceiling_amount');
    clearError('ceiling_quantity');
    if (type === 'value_contract') form.ceiling_quantity = '';
    if (type === 'quantity_contract') form.ceiling_amount = '';
    if (type === 'rate_contract') {
      form.ceiling_amount = '';
      form.ceiling_quantity = '';
    }
  }
);

watch(
  () => form.price_revision_allowed,
  (allowed) => {
    if (!allowed) form.price_revision_note = '';
  }
);

watch(
  () => form.auto_renew,
  (enabled) => {
    if (!enabled) form.renewal_notice_days = '';
  }
);

// Upstream Award Pre-Fill
const selectedAward = computed(() =>
  form.award_recommendation_id
    ? awardRecommendationsStore.value.find((a) => String(a.id) === form.award_recommendation_id) ??
      null
    : null
);

function applyAwardRecommendation(awardId: string) {
  const aw = awardRecommendationsStore.value.find((a) => String(a.id) === awardId);
  if (!aw) return;
  form.supplier_id = String(aw.supplier_id);
  form.procurement_unit_id = String(aw.procurement_unit_id);
  form.procurement_category_id = String(aw.procurement_category_id);
  if (!form.title.trim()) {
    form.title = `${aw.category_name} — ${aw.supplier_name}`;
  }
  if (aw.lines && aw.lines.length > 0) {
    lines.value = aw.lines.map((al, i) => {
      const mId = String(al.measurement_id ?? getMeasurementByCode(al.measurement_unit)?.id ?? '');
      const matchedTax = taxRateCatalogue.find((t) => t.percent === al.tax_rate_percent);
      return {
        id: Date.now() + i,
        product_id: al.product_id ? String(al.product_id) : '',
        description: al.description,
        measurement_id: mId,
        agreed_unit_price: al.unit_price,
        committed_quantity: al.ordered_quantity,
        minimum_quantity: '',
        maximum_quantity: al.ordered_quantity,
        lead_time_days: '',
        tax_rate_id: String(matchedTax?.id ?? '')
      };
    });
  }
  toast.info(`Loaded supplier and ${aw.lines.length} price book line(s) from ${aw.recommendation_number}.`);
}

function handleProductChange(row: EditableAgreementLine, val: string | number | null) {
  row.product_id = String(val || '');
  const prod = getProductById(val ? Number(val) : null);
  if (!prod) return;
  if (!row.description.trim()) row.description = prod.name;
  row.measurement_id = String(prod.default_measurement_id);
  row.tax_rate_id = String(prod.default_tax_rate_id);
  if (!row.agreed_unit_price) row.agreed_unit_price = prod.default_unit_price;
}

const activeCurrencyCode = computed(() => getCurrencyById(Number(form.currency_id)).code);

const lineColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'product_id',
    label: 'Catalog Product',
    type: 'select',
    minWidth: '210px',
    options: productOptions
  },
  { key: 'description', label: 'Item / Description', type: 'text', minWidth: '220px' },
  { key: 'measurement_id', label: 'UOM', type: 'select', width: '140px', options: uomOptions },
  {
    key: 'agreed_unit_price',
    label: `Agreed Price (${activeCurrencyCode.value})`,
    type: 'number',
    width: '150px',
    min: 0
  },
  { key: 'committed_quantity', label: 'Committed Qty', type: 'number', width: '130px', min: 0 }
]);

// Auto-sync defaults when catalog product is chosen directly inside the DynamicSubTable cell
watch(
  lines,
  (rows) => {
    for (const row of rows) {
      if (row.product_id && !row.description.trim()) {
        const prod = getProductById(Number(row.product_id));
        if (prod) {
          row.description = prod.name;
          row.measurement_id = String(prod.default_measurement_id);
          row.tax_rate_id = String(prod.default_tax_rate_id);
          if (!row.agreed_unit_price) row.agreed_unit_price = prod.default_unit_price;
        }
      }
    }
  },
  { deep: true }
);

// ─── Save / Draft / Clear ─────────────────────────────────────────────────────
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
  form.title = '';
  form.agreement_type = 'value_contract';
  form.basis = 'direct';
  form.award_recommendation_id = '';
  form.procurement_contract_id = '';
  form.supplier_id = '';
  form.procurement_unit_id = '';
  form.procurement_category_id = '';
  form.currency_id = '1';
  form.payment_term_id = '';
  form.valid_from = todayIso();
  form.valid_to = '';
  form.ceiling_amount = '';
  form.ceiling_quantity = '';
  form.minimum_call_off_amount = '';
  form.maximum_call_off_amount = '';
  form.price_revision_allowed = false;
  form.price_revision_note = '';
  form.auto_renew = false;
  form.renewal_notice_days = '';
  form.terms = '';
  lines.value = [];
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  activeTab.value = 'details';
  isSaved.value = false;
  clearProblems();
  toast.info('Form cleared.');
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(asDraft: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.title.trim()) errors.title = 'Agreement name is required.';
  if (!form.agreement_type) errors.agreement_type = 'Agreement type is required.';
  if (!form.supplier_id) errors.supplier_id = 'Supplier is required.';
  if (!form.procurement_unit_id) errors.procurement_unit_id = 'Procurement unit is required.';
  if (!form.procurement_category_id) errors.procurement_category_id = 'Category is required.';
  if (!asDraft && !form.currency_id) errors.currency_id = 'Currency is required.';
  if (!form.valid_from) errors.valid_from = 'Valid from date is required.';
  if (!form.valid_to) errors.valid_to = 'Valid to date is required.';
  if (form.valid_from && form.valid_to && form.valid_to < form.valid_from) {
    errors.valid_to = 'Valid to date must be on or after valid from date.';
  }
  if (form.agreement_type === 'value_contract' && Number(form.ceiling_amount || 0) <= 0) {
    errors.ceiling_amount = 'Value contracts require a positive ceiling amount.';
  }
  if (form.agreement_type === 'quantity_contract' && Number(form.ceiling_quantity || 0) <= 0) {
    errors.ceiling_quantity = 'Quantity contracts require a positive ceiling quantity.';
  }
  return errors;
}

const goToLine = (index: number, key?: string) => () => {
  activeTab.value = 'lines';
  focusProblemTarget(...rowTargets('lines', index, key));
};

function collectProblems(asDraft: boolean): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(asDraft), () => {
    activeTab.value = 'details';
  });

  const isPriced = (l: EditableAgreementLine) =>
    Boolean(l.description.trim()) && Number(l.agreed_unit_price || 0) > 0;
  if (lines.value.length === 0 || (asDraft && !lines.value.some(isPriced))) {
    problems.push({
      id: 'lines',
      text: 'Add at least one price book line with a description and agreed unit price.',
      go: goToLine(0)
    });
  }
  lines.value.forEach((l, idx) => {
    if (!asDraft && !l.description.trim()) {
      problems.push({
        id: `line-${l.id}-description`,
        text: `Line ${idx + 1}: enter an item description.`,
        go: goToLine(idx, 'description')
      });
    }
    if (!l.measurement_id && (!asDraft || isPriced(l))) {
      problems.push({
        id: `line-${l.id}-uom`,
        text: `Line ${idx + 1}: select a unit of measure.`,
        go: goToLine(idx, 'measurement_id')
      });
    }
    if (!asDraft && !(Number(l.agreed_unit_price || 0) > 0)) {
      problems.push({
        id: `line-${l.id}-price`,
        text: `Line ${idx + 1}: enter an agreed price greater than zero.`,
        go: goToLine(idx, 'agreed_unit_price')
      });
    }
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

// An inline error goes away once its field is fixed.
watch(
  () => collectErrors(problemsAsDraft.value),
  (live) => {
    Object.keys(fieldErrors).forEach((key) => {
      if (!live[key]) delete fieldErrors[key];
    });
  }
);

function validate(asDraft: boolean): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors(asDraft));
  return checkProblems(asDraft);
}

function handleSave(asDraft = false) {
  if (isLockedNonDraft.value) {
    toast.error('Only Draft framework agreements can be edited directly.');
    return;
  }
  if (!validate(asDraft)) return;

  const supMeta = getSupplierMetadata(Number(form.supplier_id));
  const unitLabel =
    unitOptions.value.find((u) => u.value === form.procurement_unit_id)?.label || 'Procurement Unit';
  const catLabel =
    categoryOptions.value.find((c) => c.value === form.procurement_category_id)?.label || 'Category';
  const curr = getCurrencyById(Number(form.currency_id));
  const nextId = existingAgreement.value
    ? existingAgreement.value.id
    : frameworkAgreementsStore.value.reduce((m, a) => Math.max(m, a.id), 805) + 1;

  const mappedLines: FrameworkAgreementLineRecord[] = lines.value
    .filter((l) => l.description.trim() && Number(l.agreed_unit_price || 0) > 0)
    .map((l, idx) => {
      const meas = getMeasurementById(l.measurement_id ? Number(l.measurement_id) : null);
      const tax = getTaxRateById(l.tax_rate_id ? Number(l.tax_rate_id) : null);
      return {
        id: l.id || Date.now() + idx,
        framework_agreement_id: nextId,
        line_number: idx + 1,
        description: l.description.trim(),
        agreed_unit_price: Number(l.agreed_unit_price),
        minimum_quantity: l.minimum_quantity !== '' ? Number(l.minimum_quantity) : null,
        maximum_quantity: l.maximum_quantity !== '' ? Number(l.maximum_quantity) : null,
        committed_quantity: l.committed_quantity !== '' ? Number(l.committed_quantity) : null,
        consumed_quantity: 0,
        lead_time_days: l.lead_time_days !== '' ? Number(l.lead_time_days) : null,
        product_id: l.product_id ? Number(l.product_id) : null,
        measurement_id: meas?.id ?? null,
        measurement_unit: meas?.code ?? 'pcs',
        tax_rate_id: tax?.id ?? null,
        tax_rate_percent: tax?.percent ?? 0,
        state: 'active'
      };
    });

  const contractOpt = procurementContractLinkOptions.find(
    (c) => c.value === form.procurement_contract_id
  );

  if (existingAgreement.value) {
    const fa = existingAgreement.value;
    fa.title = form.title.trim();
    fa.agreement_type = form.agreement_type;
    fa.supplier_id = Number(form.supplier_id);
    fa.supplier_name = supMeta.name;
    fa.procurement_unit_id = Number(form.procurement_unit_id);
    fa.unit_name = unitLabel;
    fa.procurement_category_id = Number(form.procurement_category_id);
    fa.category_name = catLabel;
    fa.award_recommendation_id = form.award_recommendation_id
      ? Number(form.award_recommendation_id)
      : null;
    fa.award_recommendation_number = selectedAward.value?.recommendation_number ?? null;
    fa.procurement_contract_id = form.procurement_contract_id
      ? Number(form.procurement_contract_id)
      : null;
    fa.procurement_contract_number = contractOpt ? contractOpt.label.split(' — ')[0] : null;
    fa.currency_id = curr.id;
    fa.currency_code = curr.code;
    fa.payment_term_id = form.payment_term_id ? Number(form.payment_term_id) : null;
    fa.valid_from = form.valid_from;
    fa.valid_to = form.valid_to;
    fa.ceiling_amount =
      showCeilingAmount.value && form.ceiling_amount !== '' ? Number(form.ceiling_amount) : null;
    fa.ceiling_quantity =
      showCeilingQuantity.value && form.ceiling_quantity !== ''
        ? Number(form.ceiling_quantity)
        : null;
    fa.minimum_call_off_amount =
      form.minimum_call_off_amount !== '' ? Number(form.minimum_call_off_amount) : null;
    fa.maximum_call_off_amount =
      form.maximum_call_off_amount !== '' ? Number(form.maximum_call_off_amount) : null;
    fa.price_revision_allowed = form.price_revision_allowed;
    fa.price_revision_note = form.price_revision_allowed
      ? form.price_revision_note.trim() || null
      : null;
    fa.auto_renew = form.auto_renew;
    fa.renewal_notice_days =
      form.auto_renew && form.renewal_notice_days !== '' ? Number(form.renewal_notice_days) : null;
    fa.terms = stripHtml(form.terms) || null;
    fa.lines = mappedLines;
    fa.status = asDraft ? 'draft' : 'approved';
    isDraftState.value = asDraft;
    isSaved.value = true;
    toast.success(`Updated ${fa.agreement_number}.`);
    router.push('/procurement/agreements');
    return;
  }

  const seq = frameworkAgreementsStore.value.length + 10;
  const agreementNumber = `FA-2026-${String(seq).padStart(3, '0')}`;

  const created: FrameworkAgreementRecord = {
    id: nextId,
    uuid: `fa-uuid-${nextId}`,
    agreement_number: agreementNumber,
    title: form.title.trim(),
    valid_from: form.valid_from,
    valid_to: form.valid_to,
    ceiling_amount:
      showCeilingAmount.value && form.ceiling_amount !== '' ? Number(form.ceiling_amount) : null,
    ceiling_quantity:
      showCeilingQuantity.value && form.ceiling_quantity !== ''
        ? Number(form.ceiling_quantity)
        : null,
    minimum_call_off_amount:
      form.minimum_call_off_amount !== '' ? Number(form.minimum_call_off_amount) : null,
    maximum_call_off_amount:
      form.maximum_call_off_amount !== '' ? Number(form.maximum_call_off_amount) : null,
    price_revision_allowed: form.price_revision_allowed,
    price_revision_note: form.price_revision_allowed
      ? form.price_revision_note.trim() || null
      : null,
    auto_renew: form.auto_renew,
    renewal_notice_days:
      form.auto_renew && form.renewal_notice_days !== '' ? Number(form.renewal_notice_days) : null,
    terms: stripHtml(form.terms) || null,
    closed_at: null,
    agreement_type: form.agreement_type,
    procurement_unit_id: Number(form.procurement_unit_id),
    unit_name: unitLabel,
    entity_id: 2,
    entity_name: form.entity_name,
    procurement_category_id: Number(form.procurement_category_id),
    category_name: catLabel,
    award_recommendation_id: form.award_recommendation_id
      ? Number(form.award_recommendation_id)
      : null,
    award_recommendation_number: selectedAward.value?.recommendation_number ?? null,
    procurement_contract_id: form.procurement_contract_id
      ? Number(form.procurement_contract_id)
      : null,
    procurement_contract_number: contractOpt ? contractOpt.label.split(' — ')[0] : null,
    supplier_id: Number(form.supplier_id),
    supplier_name: supMeta.name,
    currency_id: curr.id,
    currency_code: curr.code,
    payment_term_id: form.payment_term_id ? Number(form.payment_term_id) : null,
    document_id: 88000 + nextId,
    status: asDraft ? 'draft' : 'approved',
    state: 'active',
    approvals: [
      {
        id: 1,
        document_id: 88000 + nextId,
        step_order: 1,
        step_name: 'Procurement Directorate Review',
        approver_name: 'Yonas Alemu',
        approver_role: 'Procurement Director',
        decision: asDraft ? 'pending' : 'approved',
        decided_at: asDraft ? null : todayIso(),
        remark: asDraft ? null : 'Approved on submission.'
      }
    ],
    lines: mappedLines
  };

  frameworkAgreementsStore.value.unshift(created);
  isDraftState.value = asDraft;
  isSaved.value = true;
  toast.success(
    asDraft
      ? `Saved ${agreementNumber} as Draft.`
      : `Created ${agreementNumber} ready for activation.`
  );
  router.push('/procurement/agreements');
}

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft: isDraftState,
  captureState: () => ({
    form: { ...form },
    lines: lines.value
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    lines.value = snap.lines;
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

// Hydrate Edit Mode
watch(
  editId,
  () => {
    if (!existingAgreement.value) return;
    const fa = existingAgreement.value;
    form.title = fa.title;
    form.agreement_type = fa.agreement_type;
    form.basis = fa.award_recommendation_id
      ? 'award_recommendation'
      : fa.procurement_contract_id
        ? 'procurement_contract'
        : 'direct';
    form.award_recommendation_id = fa.award_recommendation_id
      ? String(fa.award_recommendation_id)
      : '';
    form.procurement_contract_id = fa.procurement_contract_id
      ? String(fa.procurement_contract_id)
      : '';
    form.supplier_id = String(fa.supplier_id);
    form.procurement_unit_id = String(fa.procurement_unit_id);
    form.procurement_category_id = String(fa.procurement_category_id);
    form.currency_id = String(fa.currency_id || 1);
    form.payment_term_id = fa.payment_term_id ? String(fa.payment_term_id) : '';
    form.valid_from = fa.valid_from;
    form.valid_to = fa.valid_to;
    form.ceiling_amount = fa.ceiling_amount !== null ? String(fa.ceiling_amount) : '';
    form.ceiling_quantity = fa.ceiling_quantity !== null ? String(fa.ceiling_quantity) : '';
    form.minimum_call_off_amount =
      fa.minimum_call_off_amount !== null ? String(fa.minimum_call_off_amount) : '';
    form.maximum_call_off_amount =
      fa.maximum_call_off_amount !== null ? String(fa.maximum_call_off_amount) : '';
    form.price_revision_allowed = fa.price_revision_allowed;
    form.price_revision_note = fa.price_revision_note || '';
    form.auto_renew = fa.auto_renew;
    form.renewal_notice_days =
      fa.renewal_notice_days != null ? String(fa.renewal_notice_days) : '';
    form.terms = fa.terms || '';
    lines.value =
      fa.lines.length > 0
        ? fa.lines.map((l) => ({
            id: l.id,
            product_id: l.product_id ? String(l.product_id) : '',
            description: l.description,
            measurement_id: l.measurement_id
              ? String(l.measurement_id)
              : String(getMeasurementByCode(l.measurement_unit)?.id ?? 4),
            agreed_unit_price: l.agreed_unit_price,
            committed_quantity: l.committed_quantity ?? '',
            minimum_quantity: l.minimum_quantity ?? '',
            maximum_quantity: l.maximum_quantity ?? '',
            lead_time_days: l.lead_time_days ?? '',
            tax_rate_id: l.tax_rate_id ? String(l.tax_rate_id) : ''
          }))
        : [];
    isDraftState.value = fa.status === 'draft';
    isSaved.value = true;
    captureBaseline();
  },
  { immediate: true }
);

watch([form, lines], () => {
  isSaved.value = false;
}, { deep: true });
</script>

<template>
  <div class="create-page">
    <!-- Transparent Top Breadcrumb & Action Bar -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraftState" />
        </template>
      </AppBreadcrumb>

      <div class="header-actions">
        <BaseDropdownMenu
          v-if="!isLockedNonDraft"
          :items="draftMenuItems"
          align="right"
          minWidth="180px"
        >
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
          Save
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : 'Save'"
      @select="goToProblem"
      @action="handleSave(problemsAsDraft)"
      @close="clearProblems"
    />

    <!-- Tabular 1:N Separation -->
    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="createTabs" />
    </div>

    <!-- TAB 1: AGREEMENT DETAILS (Zero Section Titles / Descriptions on Standard Form Cards) -->
    <template v-if="activeTab === 'details'">
      <section class="form-card">
        <BaseAlert
          v-if="isLockedNonDraft"
          type="subtle"
          status="warning"
          title="Approved / Active Agreement Locked"
          description="Only Draft framework agreements can be modified directly."
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">Read-Only</BaseBadge>
          </template>
        </BaseAlert>

        <div class="form-grid-3">
          <!-- Row 1: Entity-First Order (Title -> Operating Entity -> Agreement Type) -->
          <FormInput
            v-model="form.title"
            label="Agreement Name"
            :error="fieldErrors.title"
            data-problem="title"
            :disabled="isLockedNonDraft"
            required
            @update:model-value="clearError('title')"
          />
          <FormInput :model-value="form.entity_name" label="Operating Entity" disabled />
          <FormSelect
            v-model="form.agreement_type"
            label="Agreement Type"
            placeholder="Select Agreement Type"
            :options="agreementTypeOptions"
            :error="fieldErrors.agreement_type"
            data-problem="agreement_type"
            :disabled="isLockedNonDraft"
            :teleport="true"
            required
            @update:model-value="clearError('agreement_type')"
          />

          <!-- Row 2: Sourcing Basis & Parties -->
          <FormSelect
            v-model="form.basis"
            label="Agreement Basis"
            placeholder="Select Basis"
            :options="basisOptions"
            :disabled="isLockedNonDraft"
            :teleport="true"
          />
          <FormSelect
            v-if="form.basis === 'award_recommendation'"
            v-model="form.award_recommendation_id"
            label="Award Recommendation"
            placeholder="Select Award"
            :options="awardRecommendationOptions"
            :disabled="isLockedNonDraft"
            :hint="selectedAward ? `Pre-filled supplier, buying unit, category, and ${selectedAward.lines.length} price book line(s) from ${selectedAward.recommendation_number}.` : ''"
            searchable
            :teleport="true"
            @update:model-value="(val) => applyAwardRecommendation(String(val || ''))"
          />
          <FormSelect
            v-else-if="form.basis === 'procurement_contract'"
            v-model="form.procurement_contract_id"
            label="Signed Contract"
            placeholder="Select Contract"
            :options="procurementContractLinkOptions"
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

          <!-- Row 3: Managing Unit, Category & Currency -->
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
            v-model="form.currency_id"
            :error="fieldErrors.currency_id"
            data-problem="currency_id"
            @update:model-value="clearError('currency_id')"
            label="Currency"
            placeholder="Select Currency"
            :options="currencyOptions"
            :disabled="isLockedNonDraft"
            :teleport="true"
            required
          />
        </div>
      </section>

      <section class="form-card">
        <div class="form-grid-3">
          <FormInput
            v-model="form.valid_from"
            label="Valid From"
            type="date"
            :error="fieldErrors.valid_from"
            data-problem="valid_from"
            :disabled="isLockedNonDraft"
            required
            @update:model-value="clearError('valid_from')"
          />
          <FormInput
            v-model="form.valid_to"
            label="Valid To"
            type="date"
            :error="fieldErrors.valid_to"
            data-problem="valid_to"
            :disabled="isLockedNonDraft"
            required
            @update:model-value="clearError('valid_to')"
          />
          <FormSelect
            v-model="form.payment_term_id"
            label="Default Payment Term"
            placeholder="Select Payment Term"
            :options="[{ value: '', label: 'None' }, ...paymentTermOptions]"
            :disabled="isLockedNonDraft"
            :teleport="true"
          />

          <FormInput
            v-if="showCeilingAmount"
            v-model="form.ceiling_amount"
            :label="`Ceiling Amount (${activeCurrencyCode})`"
            type="number"
            min="0"
            step="0.01"
            :error="fieldErrors.ceiling_amount"
            data-problem="ceiling_amount"
            :required="form.agreement_type === 'value_contract'"
            :disabled="isLockedNonDraft"
            @update:model-value="clearError('ceiling_amount')"
          />
          <FormInput
            v-if="showCeilingQuantity"
            v-model="form.ceiling_quantity"
            label="Ceiling Quantity"
            type="number"
            min="0"
            step="0.01"
            :error="fieldErrors.ceiling_quantity"
            data-problem="ceiling_quantity"
            :required="form.agreement_type === 'quantity_contract'"
            :disabled="isLockedNonDraft"
            @update:model-value="clearError('ceiling_quantity')"
          />
          <FormInput
            v-model="form.minimum_call_off_amount"
            :label="`Min Call-Off (${activeCurrencyCode})`"
            type="number"
            min="0"
            step="0.01"
            :disabled="isLockedNonDraft"
          />
          <FormInput
            v-model="form.maximum_call_off_amount"
            :label="`Max Call-Off (${activeCurrencyCode})`"
            type="number"
            min="0"
            step="0.01"
            :disabled="isLockedNonDraft"
          />
        </div>

        <!-- Real SQL Boolean Flags Gating Dependent Companion Fields -->
        <div class="checkbox-cards-grid">
          <FormCheckboxCard
            v-model="form.price_revision_allowed"
            label="Allow Price Revision"
            description="Agreed unit prices may be adjusted during the term under a defined formula."
            :expand-when-checked="true"
            :disabled="isLockedNonDraft"
          >
            <FormInput
              v-model="form.price_revision_note"
              label="Price Revision Formula / Note"
              :disabled="isLockedNonDraft"
            />
          </FormCheckboxCard>

          <FormCheckboxCard
            v-model="form.auto_renew"
            label="Auto-Renew Agreement"
            description="Automatically extends for another term unless non-renewal notice is given."
            :expand-when-checked="true"
            :disabled="isLockedNonDraft"
          >
            <FormInput
              v-model="form.renewal_notice_days"
              label="Renewal Notice Period (Days)"
              type="number"
              min="1"
              :disabled="isLockedNonDraft"
            />
          </FormCheckboxCard>
        </div>
      </section>

      <!-- Collapsed-by-Default Rich Text Terms Accordion (Title-Only Header) -->
      <BaseCollapsible title="Agreement Terms & Conditions" :default-open="false" radius="lg">
        <FormRichText
          v-model="form.terms"
          placeholder=""
          :disabled="isLockedNonDraft"
          :max-length="5000"
        />
      </BaseCollapsible>
    </template>

    <!-- TAB 2: 1:N PRICE BOOK LINES (`DynamicSubTable`, + Add Row Only) -->
    <section v-else class="form-card" data-problem="lines">
      <div class="dynamic-head-row">
        <div class="dynamic-head">
          <h2 class="dynamic-title">Price Book Lines</h2>
          <p class="dynamic-subtitle">
            Define agreed fixed unit prices and committed volumes for call-off purchase orders. Expand any row for price-break bands, lead times, and tax rates.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Price Lines</span>
          <span class="subtable-stat-value tabular-nums">{{ lines.length }}</span>
        </div>
      </div>

      <DynamicSubTable
        v-model="lines"
        :columns="lineColumns"
        entity-name="Price Book Line"

        :new-row-factory="() => createDefaultLine(lines.length + 1)"
        :can-add-row="!isLockedNonDraft"
        :can-delete="!isLockedNonDraft"
        :can-duplicate="!isLockedNonDraft"
      >
        <template #expand-modal="{ row }">
          <div class="expand-grid-2">
            <FormSelect
              :model-value="(row as EditableAgreementLine).product_id"
              label="Catalog Product"
              placeholder="Select Product"
              :options="productOptions"
              searchable
              :teleport="true"
              @update:model-value="(val) => handleProductChange(row as EditableAgreementLine, val)"
            />
            <FormInput
              v-model="(row as EditableAgreementLine).description"
              label="Item / Description"
              required
            />
            <FormSelect
              v-model="(row as EditableAgreementLine).measurement_id"
              label="Measurement Unit"
              placeholder="Select UOM"
              :options="uomOptions"
              :teleport="true"
            />
            <FormInput
              v-model.number="(row as EditableAgreementLine).agreed_unit_price"
              :label="`Agreed Unit Price (${activeCurrencyCode})`"
              type="number"
              min="0"
              step="0.01"
              required
            />
            <FormInput
              v-model.number="(row as EditableAgreementLine).committed_quantity"
              label="Committed Quantity"
              type="number"
              min="0"
              step="0.01"
            />
            <FormInput
              v-model.number="(row as EditableAgreementLine).lead_time_days"
              label="Lead Time (Days)"
              type="number"
              min="0"
            />
            <FormInput
              v-model.number="(row as EditableAgreementLine).minimum_quantity"
              label="Minimum Quantity (Price Break)"
              type="number"
              min="0"
              step="0.01"
            />
            <FormInput
              v-model.number="(row as EditableAgreementLine).maximum_quantity"
              label="Maximum Quantity (Price Break)"
              type="number"
              min="0"
              step="0.01"
            />
            <FormSelect
              v-model="(row as EditableAgreementLine).tax_rate_id"
              label="Tax Rate"
              placeholder="Select Tax Rate"
              :options="taxRateOptions"
              :teleport="true"
            />
          </div>
        </template>
      </DynamicSubTable>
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

.dynamic-head-row {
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

.dynamic-head {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.dynamic-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.dynamic-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.checkbox-cards-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  align-items: start;
}

.expand-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 1024px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 680px) {
  .form-grid-3,
  .checkbox-cards-grid,
  .expand-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
