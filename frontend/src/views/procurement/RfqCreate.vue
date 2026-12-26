<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  FileText, ListChecks, Users, Scale, FileCheck2, Megaphone, MoreVertical, Save, ChevronDown, ChevronRight, Download
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormCheckboxCard from '../../components/common/forms/FormCheckboxCard.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import { formatDisplayDate } from '../../utils/dateFormat';
import { thresholdBandsStore } from './procurementMethodData';
import {
  entityOptions,
  procurementUnitOptions,
  categoryOptions,
  buyerOptions,
  currencyOptions,
  locationOptions,
  productOptions,
  productCatalog,
  uomOptions,
  planLineOptions,
  getRequisitionById,
  getRequisitionLines,
  getLineOpenQuantity,
  getCategoryLabel,
  formatMoney
} from './purchaseRequisitionData';
import {
  demandConsolidationsStore,
  getResolvedConsolidationLines
} from './demandConsolidationData';
import {
  rfqsStore,
  rfqTenderDetailsStore,
  rfqLinesStore,
  rfqSuppliersStore,
  rfqEvaluationCriteriaStore,
  rfqRequiredDocumentsStore,
  rfqPublicationsStore,
  rfqSupplierDocumentsStore,
  sourcingActivityLogsStore,
  evaluationCriteriaStore,
  sourcingSupplierOptions,
  paymentTermOptions,
  invitationMethodOptions,
  publicationChannelOptions,
  requiredDocumentTypeOptions,
  bidEnvelopeTypeOptions,
  type RfqInvitationMethod,
  type TenderPublicationChannel,
  type SupplierDocumentType,
  type BidEnvelopeType,
  isTenderMethod,
  getRfqById,
  getRfqTenderDetail,
  getRfqLines,
  getRfqSuppliers,
  getRfqCriteria,
  getRfqRequiredDocs,
  getRfqPublications,
  applyRfqSourcingConversion,
  generateRfqNumber
} from './sourcingData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const todayIso = () => new Date().toISOString().split('T')[0];
const nowDateTimeLocal = () => `${todayIso()}T09:00`;

const toDateTimeLocal = (val: string | null | undefined, defaultTime = '17:00'): string => {
  if (!val) return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(trimmed)) return trimmed.slice(0, 16);
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(trimmed)) return trimmed.replace(' ', 'T').slice(0, 16);
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return `${trimmed}T${defaultTime}`;
  return trimmed;
};

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null);
const existingRfq = computed(() => (editId.value ? getRfqById(editId.value) : null));
const existingTender = computed(() => (editId.value ? getRfqTenderDetail(editId.value) : null));
const isDraftState = computed(
  () => !existingRfq.value || existingRfq.value.rfq_status_lookup_value_id === 'draft'
);

onMounted(() => {
  if (
    isEditMode.value &&
    existingRfq.value &&
    !['draft', 'approved'].includes(existingRfq.value.rfq_status_lookup_value_id)
  ) {
    toast.warning(
      `${existingRfq.value.rfq_number} is already ${existingRfq.value.rfq_status_lookup_value_id.replace(/_/g, ' ')} — evaluation criteria and terms are locked after issue.`
    );
    router.replace(`/procurement/rfqs/${existingRfq.value.id}`);
  }
});

const isSaved = ref(isEditMode.value);
const activeTab = ref<'details' | 'lines' | 'suppliers' | 'rubric' | 'docs' | 'publications'>('details');

const isScopeOpen = ref(false);
const isTermsOpen = ref(false);
const isPaymentTermsOpen = ref(false);
const isNotesOpen = ref(false);
const isOptionsOpen = ref(false);
const isEligibilityOpen = ref(false);

const sourcingMethodOptions = [
  { value: 'RFQ', label: 'Request for Quotation (RFQ)' },
  { value: 'OPEN_TENDER', label: 'Open National Tender' },
  { value: 'RESTRICTED_TENDER', label: 'Restricted Tender' }
];

const consolidationOptions = computed(() => [
  { value: '', label: 'None (Direct Sourcing)' },
  ...demandConsolidationsStore.value.map((dc) => ({
    value: String(dc.id),
    label: `${dc.code} — ${dc.name}`
  }))
]);

const initialConsolidationId = route.query.consolidationId ? String(route.query.consolidationId) : '';
const initialPrId = route.query.prId ? Number(route.query.prId) : null;
const reissueFromId = route.query.reissueFromId ? Number(route.query.reissueFromId) : null;

const sourceConsolidation = initialConsolidationId
  ? demandConsolidationsStore.value.find((w) => w.id === Number(initialConsolidationId)) ?? null
  : null;
const sourcePr = initialPrId ? getRequisitionById(initialPrId) : null;
const sourceReissueRfq = reissueFromId ? getRfqById(reissueFromId) : null;
const sourceReissueTender = reissueFromId ? getRfqTenderDetail(reissueFromId) : null;

// ─── Tab 1: Master Rfq Form ──────────────────────────────────────────────────
const form = ref({
  title:
    existingRfq.value?.title ??
    (sourceReissueRfq ? `${sourceReissueRfq.title} (Re-issue)` : ''),
  purchase_method_id:
    existingRfq.value?.purchase_method_id ??
    sourceReissueRfq?.purchase_method_id ??
    (sourcePr?.purchase_method_id && ['RFQ', 'OPEN_TENDER', 'RESTRICTED_TENDER'].includes(sourcePr.purchase_method_id)
      ? sourcePr.purchase_method_id
      : 'RFQ'),
  procurement_unit_id:
    existingRfq.value?.procurement_unit_id ??
    sourceReissueRfq?.procurement_unit_id ??
    sourceConsolidation?.procurement_unit_id ??
    sourcePr?.procurement_unit_id ??
    '',
  procurement_category_id:
    existingRfq.value?.procurement_category_id ??
    sourceReissueRfq?.procurement_category_id ??
    sourceConsolidation?.procurement_category_id ??
    sourcePr?.procurement_category_id ??
    '',
  entity_id:
    existingRfq.value?.entity_id ??
    sourceReissueRfq?.entity_id ??
    sourceConsolidation?.entity_id ??
    sourcePr?.entity_id ??
    'ENT-SA',
  buyer_employee_id:
    existingRfq.value?.buyer_employee_id ??
    sourceReissueRfq?.buyer_employee_id ??
    sourcePr?.assigned_buyer_employee_id ??
    '',
  currency_id:
    existingRfq.value?.currency_id ??
    sourceReissueRfq?.currency_id ??
    sourceConsolidation?.currency_id ??
    sourcePr?.currency_id ??
    'ETB',
  payment_term_id: existingRfq.value?.payment_term_id ?? sourceReissueRfq?.payment_term_id ?? '',
  delivery_location_id:
    existingRfq.value?.delivery_location_id ??
    sourceReissueRfq?.delivery_location_id ??
    sourcePr?.delivery_location_id ??
    '',
  demand_consolidation_id: existingRfq.value?.demand_consolidation_id
    ? String(existingRfq.value.demand_consolidation_id)
    : initialConsolidationId,
  publish_at: existingRfq.value?.publish_at
    ? toDateTimeLocal(existingRfq.value.publish_at, '09:00')
    : nowDateTimeLocal(),
  closing_at: existingRfq.value?.closing_at
    ? toDateTimeLocal(existingRfq.value.closing_at, '17:00')
    : '',
  clarification_deadline_at: existingRfq.value?.clarification_deadline_at
    ? toDateTimeLocal(existingRfq.value.clarification_deadline_at, '17:00')
    : '',
  validity_days: existingRfq.value?.validity_days ?? sourceReissueRfq?.validity_days ?? ('' as unknown as number),
  minimum_quotations: existingRfq.value?.minimum_quotations ?? sourceReissueRfq?.minimum_quotations ?? ('' as unknown as number),
  contact_information: existingRfq.value?.contact_information ?? sourceReissueRfq?.contact_information ?? '',
  allows_partial_bid: existingRfq.value?.allows_partial_bid ?? sourceReissueRfq?.allows_partial_bid ?? false,
  allows_alternative_offer: existingRfq.value?.allows_alternative_offer ?? sourceReissueRfq?.allows_alternative_offer ?? false,
  is_public: existingRfq.value?.is_public ?? sourceReissueRfq?.is_public ?? false,
  scope_description: existingRfq.value?.scope_description ?? sourceReissueRfq?.scope_description ?? '',
  delivery_terms: existingRfq.value?.delivery_terms ?? sourceReissueRfq?.delivery_terms ?? '',
  payment_terms_text: existingRfq.value?.payment_terms_text ?? sourceReissueRfq?.payment_terms_text ?? '',
  notes: existingRfq.value?.notes ?? ''
});

if (!isEditMode.value && !form.value.title) {
  if (sourceConsolidation) form.value.title = `${sourceConsolidation.name} — RFQ`;
  else if (sourcePr) form.value.title = sourcePr.title;
}

// ─── 1:1 RfqTenderDetail Sidecar Form ────────────────────────────────────────
const tenderForm = ref({
  is_sealed: existingTender.value?.is_sealed ?? sourceReissueTender?.is_sealed ?? true,
  is_two_envelope: existingTender.value?.is_two_envelope ?? sourceReissueTender?.is_two_envelope ?? true,
  opening_at: existingTender.value?.opening_at
    ? toDateTimeLocal(existingTender.value.opening_at, '10:00')
    : '',
  opening_location: existingTender.value?.opening_location ?? sourceReissueTender?.opening_location ?? '',
  bid_bond_required: existingTender.value?.bid_bond_required ?? sourceReissueTender?.bid_bond_required ?? false,
  bid_bond_percent: existingTender.value?.bid_bond_percent ?? sourceReissueTender?.bid_bond_percent ?? ('' as unknown as number),
  bid_bond_amount: existingTender.value?.bid_bond_amount ?? sourceReissueTender?.bid_bond_amount ?? 0,
  bid_bond_validity_days: existingTender.value?.bid_bond_validity_days ?? sourceReissueTender?.bid_bond_validity_days ?? ('' as unknown as number),
  performance_bond_percent: (existingTender.value?.performance_bond_percent ?? sourceReissueTender?.performance_bond_percent ?? '') as number | '',
  document_fee: (existingTender.value?.document_fee ?? sourceReissueTender?.document_fee ?? '') as number | '',
  eligibility_criteria: existingTender.value?.eligibility_criteria ?? sourceReissueTender?.eligibility_criteria ?? ''
});

const showTenderSidecar = computed(() => isTenderMethod(form.value.purchase_method_id));

watch(
  () => form.value.purchase_method_id,
  (m) => {
    if (!isEditMode.value) {
      form.value.is_public = m === 'OPEN_TENDER';
    }
  }
);

// ─── Tab 2: RfqLine DynamicSubTable ──────────────────────────────────────────
interface RfqLineDraft {
  id: number;
  product_id: string;
  _lastProd?: string;
  source_pr_line_id?: number | null;
  description: string;
  specification: string;
  quantity: number;
  measurement_id: string;
  estimated_unit_price: number;
  required_date: string;
  allows_partial_quantity: boolean;
  procurement_category_id: string;
  procurement_plan_version_line_id: string;
}

const createDefaultLine = (): RfqLineDraft => ({
  id: Date.now() + Math.floor(Math.random() * 1000),
  product_id: '',
  _lastProd: '',
  source_pr_line_id: null,
  description: '',
  specification: '',
  quantity: 0,
  measurement_id: '',
  estimated_unit_price: 0,
  required_date: '',
  allows_partial_quantity: false,
  procurement_category_id: '',
  procurement_plan_version_line_id: ''
});

const buildLinesFromConsolidation = (dcId: number): RfqLineDraft[] => {
  const active = getResolvedConsolidationLines(dcId).filter((r) => !r.line.excluded_at);
  if (active.length === 0) return [];
  // Merge lines sharing the same product_id, keeping distinct lines otherwise
  const merged = new Map<string, RfqLineDraft>();
  active.forEach((r, idx) => {
    const prodKey = r.prLine?.product_id || `FREE-${r.line.id}`;
    const existing = merged.get(prodKey);
    if (existing && r.prLine?.product_id) {
      existing.quantity += r.line.consolidated_quantity;
    } else {
      merged.set(prodKey, {
        id: Date.now() + idx + 1,
        product_id: r.prLine?.product_id ?? '',
        _lastProd: r.prLine?.product_id ?? '',
        source_pr_line_id: null,
        description: r.item_description,
        specification: r.prLine?.specification ?? '',
        quantity: r.line.consolidated_quantity,
        measurement_id: r.uom || 'pcs',
        estimated_unit_price: r.unit_price_estimate,
        required_date: r.required_date,
        allows_partial_quantity: false,
        procurement_category_id: r.prLine?.procurement_category_id ?? '',
        procurement_plan_version_line_id: r.prLine?.procurement_plan_version_line_id ?? ''
      });
    }
  });
  return Array.from(merged.values());
};

const buildInitialRfqLines = (): RfqLineDraft[] => {
  if (editId.value && getRfqLines(editId.value).length > 0) {
    return getRfqLines(editId.value).map((l) => ({
      id: l.id,
      product_id: l.product_id ?? '',
      _lastProd: l.product_id ?? '',
      source_pr_line_id: null,
      description: l.description,
      specification: l.specification,
      quantity: l.quantity,
      measurement_id: l.measurement_id ?? 'pcs',
      estimated_unit_price: l.estimated_unit_price ?? 0,
      required_date: l.required_date ?? '',
      allows_partial_quantity: l.allows_partial_quantity,
      procurement_category_id: l.procurement_category_id ?? '',
      procurement_plan_version_line_id: l.procurement_plan_version_line_id ?? ''
    }));
  }
  if (reissueFromId && getRfqLines(reissueFromId).length > 0) {
    return getRfqLines(reissueFromId).map((l, idx) => ({
      id: Date.now() + idx + 1,
      product_id: l.product_id ?? '',
      _lastProd: l.product_id ?? '',
      source_pr_line_id: null,
      description: l.description,
      specification: l.specification,
      quantity: l.quantity,
      measurement_id: l.measurement_id ?? 'pcs',
      estimated_unit_price: l.estimated_unit_price ?? 0,
      required_date: l.required_date ?? '',
      allows_partial_quantity: l.allows_partial_quantity,
      procurement_category_id: l.procurement_category_id ?? '',
      procurement_plan_version_line_id: l.procurement_plan_version_line_id ?? ''
    }));
  }
  if (sourceConsolidation) {
    const dcLines = buildLinesFromConsolidation(sourceConsolidation.id);
    if (dcLines.length > 0) return dcLines;
  }
  if (sourcePr) {
    const openPrLines = getRequisitionLines(sourcePr.id).filter((l) => getLineOpenQuantity(l) > 0);
    if (openPrLines.length > 0) {
      return openPrLines.map((l, idx) => ({
        id: Date.now() + idx + 1,
        product_id: l.product_id ?? '',
        _lastProd: l.product_id ?? '',
        source_pr_line_id: l.id,
        description: l.description,
        specification: l.specification,
        quantity: getLineOpenQuantity(l),
        measurement_id: l.measurement_id ?? 'pcs',
        estimated_unit_price: l.estimated_unit_price,
        required_date: l.required_date ?? sourcePr.required_date ?? '',
        allows_partial_quantity: false,
        procurement_category_id: l.procurement_category_id,
        procurement_plan_version_line_id: l.procurement_plan_version_line_id ?? ''
      }));
    }
  }
  return [];
};

const rfqLines = ref<RfqLineDraft[]>(buildInitialRfqLines());

watch(
  () => form.value.demand_consolidation_id,
  (val) => {
    if (isEditMode.value || !val) return;
    const dc = demandConsolidationsStore.value.find((w) => w.id === Number(val));
    if (dc) {
      form.value.entity_id = dc.entity_id;
      form.value.procurement_unit_id = dc.procurement_unit_id;
      if (dc.procurement_category_id) form.value.procurement_category_id = dc.procurement_category_id;
      form.value.currency_id = dc.currency_id;
      if (!form.value.title.trim()) form.value.title = `${dc.name} — RFQ`;
      const loaded = buildLinesFromConsolidation(dc.id);
      if (loaded.length > 0) rfqLines.value = loaded;
    }
  }
);

watch(
  rfqLines,
  (rows) => {
    rows.forEach((row) => {
      if (row.product_id !== row._lastProd) {
        row._lastProd = row.product_id;
        const cat = productCatalog.find((p) => p.value === row.product_id);
        if (cat) {
          row.description = cat.description;
          row.measurement_id = cat.uom;
          row.estimated_unit_price = cat.unit_price;
          row.procurement_category_id = cat.category_id;
        }
      }
    });
  },
  { deep: true }
);

const lineColumns: DynamicTableColumn[] = [
  { key: 'product_id', label: 'Item / Product', type: 'select', options: productOptions, placeholder: 'Select Product', searchable: true, minWidth: '240px' },
  { key: 'quantity', label: 'Quantity', type: 'number', min: 1, step: 1, minWidth: '120px' },
  { key: 'measurement_id', label: 'UOM', type: 'select', options: uomOptions, placeholder: 'Select UOM', minWidth: '110px' },
  { key: 'estimated_unit_price', label: 'Est. Unit Price', type: 'number', min: 0, step: 1, minWidth: '140px' }
];

const totalEstimatedValue = computed(() =>
  rfqLines.value.reduce((sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.estimated_unit_price) || 0), 0)
);

// ─── Live Pre-Submit Threshold & Supplier Eligibility Checks ────────────────
const methodThresholdAlert = computed<{
  title: string;
  badge: string;
  description: string;
} | null>(() => {
  const amount = totalEstimatedValue.value;
  const methodCode = form.value.purchase_method_id;
  if (!methodCode || amount <= 0) return null;

  const bands = thresholdBandsStore.value.filter(
    (b) => b.state === 'active' && b.method_code === methodCode
  );
  if (bands.length === 0) return null;

  const fitsAnyBand = bands.some(
    (b) => amount >= b.minimum_amount && (b.maximum_amount === null || amount <= b.maximum_amount)
  );
  if (fitsAnyBand) return null;

  const primaryBand = bands[0];
  const recommended = thresholdBandsStore.value.find(
    (b) =>
      b.state === 'active' &&
      b.is_mandatory &&
      amount >= b.minimum_amount &&
      (b.maximum_amount === null || amount <= b.maximum_amount)
  );
  const rangeText =
    primaryBand.maximum_amount !== null
      ? `${formatMoney(primaryBand.minimum_amount, form.value.currency_id)} – ${formatMoney(primaryBand.maximum_amount, form.value.currency_id)}`
      : `above ${formatMoney(primaryBand.minimum_amount, form.value.currency_id)}`;
  const recText = recommended ? ` Policy requires ${recommended.method_name} for this amount.` : '';

  return {
    title: 'Estimated Value Outside Purchase Method Threshold',
    badge: 'Threshold Override',
    description: `Internal estimate (${formatMoney(amount, form.value.currency_id)}) falls outside ${primaryBand.method_name}'s configured band (${rangeText}).${recText} Issuing without changing method will require a Threshold Override Policy Exception.`
  };
});

// ─── Tab 3: RfqSupplier DynamicSubTable ──────────────────────────────────────
interface RfqSupplierDraft {
  id: number;
  supplier_id: string;
  _lastSup?: string;
  invitation_method_lookup_value_id: RfqInvitationMethod;
  contact_party_id: string;
  supplier_qualification_id: string;
  document_fee_reference: string;
}

const createDefaultSupplier = (): RfqSupplierDraft => ({
  id: Date.now() + Math.floor(Math.random() * 1000),
  supplier_id: '',
  _lastSup: '',
  invitation_method_lookup_value_id: 'portal',
  contact_party_id: '',
  supplier_qualification_id: '',
  document_fee_reference: ''
});

const rfqSuppliers = ref<RfqSupplierDraft[]>(
  editId.value && getRfqSuppliers(editId.value).length > 0
    ? getRfqSuppliers(editId.value).map((s) => ({
        id: s.id,
        supplier_id: s.supplier_id,
        _lastSup: s.supplier_id,
        invitation_method_lookup_value_id: s.invitation_method_lookup_value_id,
        contact_party_id: s.contact_party_id ?? '',
        supplier_qualification_id: s.supplier_qualification_id ?? '',
        document_fee_reference: s.document_fee_reference ?? ''
      }))
    : reissueFromId && getRfqSuppliers(reissueFromId).length > 0
      ? getRfqSuppliers(reissueFromId).map((s, idx) => ({
          id: Date.now() + 200 + idx,
          supplier_id: s.supplier_id,
          _lastSup: s.supplier_id,
          invitation_method_lookup_value_id: s.invitation_method_lookup_value_id,
          contact_party_id: s.contact_party_id ?? '',
          supplier_qualification_id: s.supplier_qualification_id ?? '',
          document_fee_reference: ''
        }))
      : []
);

watch(
  rfqSuppliers,
  (rows) => {
    rows.forEach((row) => {
      if (row.supplier_id !== row._lastSup) {
        row._lastSup = row.supplier_id;
        const sup = sourcingSupplierOptions.find((s) => s.value === row.supplier_id);
        if (sup) {
          row.contact_party_id = sup.contact;
          row.supplier_qualification_id = sup.qualId;
        }
      }
    });
  },
  { deep: true }
);

const supplierColumns: DynamicTableColumn[] = [
  {
    key: 'supplier_id',
    label: 'Qualified Supplier',
    type: 'select',
    options: sourcingSupplierOptions,
    unique: true,
    warning: (row) =>
      row.supplier_id && !String(row.supplier_qualification_id || '').trim()
        ? 'Unqualified supplier — waiver required'
        : undefined,
    placeholder: 'Select Supplier',
    searchable: true,
    minWidth: '260px'
  },
  { key: 'invitation_method_lookup_value_id', label: 'Invitation Method', type: 'select', options: invitationMethodOptions, placeholder: 'Select Method', minWidth: '170px' },
  { key: 'document_fee_reference', label: 'Doc Fee Receipt', type: 'text', minWidth: '160px' }
];

const uniqueInvitedSupplierIds = computed(() => {
  const ids = new Set<string>();
  rfqSuppliers.value.forEach((s) => {
    if (s.supplier_id) ids.add(s.supplier_id);
  });
  return Array.from(ids);
});

const duplicateSupplierRows = computed(() => {
  const seen = new Set<string>();
  const dupes: number[] = [];
  rfqSuppliers.value.forEach((s, idx) => {
    if (!s.supplier_id) return;
    if (seen.has(s.supplier_id)) dupes.push(idx + 1);
    else seen.add(s.supplier_id);
  });
  return dupes;
});

const belowMinimumInvited = computed(
  () =>
    !form.value.is_public &&
    Number(form.value.minimum_quotations) > 0 &&
    uniqueInvitedSupplierIds.value.length < Number(form.value.minimum_quotations)
);

const unqualifiedSupplierRows = computed(() =>
  rfqSuppliers.value
    .map((s, idx) => ({
      rowNum: idx + 1,
      supplierId: s.supplier_id,
      qualId: s.supplier_qualification_id
    }))
    .filter((x) => x.supplierId && !x.qualId.trim())
);

// ─── Tab 4: RfqEvaluationCriterion DynamicSubTable ───────────────────────────
interface RfqCriterionDraft {
  id: number;
  evaluation_criterion_id: string;
  _lastCrit?: string;
  weight_percent: number;
  maximum_score: number;
  minimum_pass_score: number | null;
  is_knockout: boolean;
  display_order: number;
}

const criterionOptions = computed(() =>
  evaluationCriteriaStore.value
    .filter((c) => c.state === 'active')
    .map((c) => ({ value: String(c.id), label: `${c.code} — ${c.name}` }))
);

const createDefaultCriterion = (order = 1): RfqCriterionDraft => ({
  id: Date.now() + Math.floor(Math.random() * 1000),
  evaluation_criterion_id: '',
  _lastCrit: '',
  weight_percent: 0,
  maximum_score: 100,
  minimum_pass_score: 0,
  is_knockout: true,
  display_order: order
});

const rfqCriteria = ref<RfqCriterionDraft[]>(
  editId.value && getRfqCriteria(editId.value).length > 0
    ? getRfqCriteria(editId.value).map((c) => ({
        id: c.id,
        evaluation_criterion_id: String(c.evaluation_criterion_id),
        _lastCrit: String(c.evaluation_criterion_id),
        weight_percent: c.weight_percent,
        maximum_score: c.maximum_score,
        minimum_pass_score: c.minimum_pass_score,
        is_knockout: c.is_knockout,
        display_order: c.display_order
      }))
    : reissueFromId && getRfqCriteria(reissueFromId).length > 0
      ? getRfqCriteria(reissueFromId).map((c, idx) => ({
          id: Date.now() + 300 + idx,
          evaluation_criterion_id: String(c.evaluation_criterion_id),
          _lastCrit: String(c.evaluation_criterion_id),
          weight_percent: c.weight_percent,
          maximum_score: c.maximum_score,
          minimum_pass_score: c.minimum_pass_score,
          is_knockout: c.is_knockout,
          display_order: c.display_order
        }))
      : []
);

watch(
  rfqCriteria,
  (rows) => {
    rows.forEach((row) => {
      if (row.evaluation_criterion_id !== row._lastCrit) {
        row._lastCrit = row.evaluation_criterion_id;
        const tpl = evaluationCriteriaStore.value.find((c) => String(c.id) === row.evaluation_criterion_id);
        if (tpl) {
          row.weight_percent = tpl.weight_percent;
          row.maximum_score = tpl.maximum_score;
          row.minimum_pass_score = tpl.minimum_pass_score;
          row.is_knockout = tpl.is_knockout;
        }
      }
    });
  },
  { deep: true }
);

const rubricWeightTotal = computed(() =>
  rfqCriteria.value.reduce((sum, c) => sum + (Number(c.weight_percent) || 0), 0)
);

const loadCategoryDefaultCriteria = () => {
  const selectedCategoryId = form.value.procurement_category_id || null;
  const matchingTemplates = evaluationCriteriaStore.value
    .filter(
      (c) =>
        c.state === 'active' &&
        (c.procurement_category_id === null ||
          (selectedCategoryId !== null && c.procurement_category_id === selectedCategoryId))
    )
    .sort((a, b) => a.display_order - b.display_order);

  if (matchingTemplates.length === 0) {
    toast.warning('No active evaluation criteria templates found for the selected category.');
    return;
  }

  const baseId = Date.now();
  rfqCriteria.value = matchingTemplates.map((tpl, idx) => ({
    id: baseId + idx + 1,
    evaluation_criterion_id: String(tpl.id),
    _lastCrit: String(tpl.id),
    weight_percent: tpl.weight_percent,
    maximum_score: tpl.maximum_score,
    minimum_pass_score: tpl.minimum_pass_score,
    is_knockout: tpl.is_knockout,
    display_order: idx + 1
  }));
  isSaved.value = false;

  const total = matchingTemplates.reduce((sum, t) => sum + (Number(t.weight_percent) || 0), 0);
  const scopeLabel = selectedCategoryId ? getCategoryLabel(selectedCategoryId) : 'All Spend Categories';
  toast.success(
    `Loaded ${matchingTemplates.length} default criteria for ${scopeLabel} (${total}% total weight).`
  );
};

const rubricColumns = computed<DynamicTableColumn[]>(() => [
  { key: 'evaluation_criterion_id', label: 'Evaluation Criterion', type: 'select', options: criterionOptions.value, unique: true, placeholder: 'Select Criterion', searchable: true, minWidth: '250px' },
  { key: 'weight_percent', label: 'Weight (%)', type: 'number', min: 0, max: 100, step: 1, minWidth: '120px' },
  { key: 'maximum_score', label: 'Max Score', type: 'number', min: 1, step: 1, minWidth: '120px' },
  { key: 'is_knockout', label: 'Knockout', type: 'checkbox', minWidth: '120px' }
]);

// ─── Tab 5: RfqRequiredDocument DynamicSubTable ──────────────────────────────
interface RfqDocDraft {
  id: number;
  document_type_lookup_value_id: SupplierDocumentType;
  envelope_type_lookup_value_id: BidEnvelopeType | '';
  is_mandatory: boolean;
  is_knockout: boolean;
  display_order: number;
  description: string;
}

const defaultDocEnvelope = (): BidEnvelopeType | '' => {
  if (!showTenderSidecar.value || !tenderForm.value.is_sealed) return '';
  return tenderForm.value.is_two_envelope ? 'technical' : 'single';
};

const docEnvelopeOptions = computed(() => {
  if (!showTenderSidecar.value || !tenderForm.value.is_sealed) {
    return [{ value: '', label: 'Unsealed / Any' }];
  }
  if (tenderForm.value.is_two_envelope) {
    return bidEnvelopeTypeOptions.filter((o) => o.value !== 'single');
  }
  return bidEnvelopeTypeOptions.filter((o) => o.value === 'single');
});

const createDefaultDoc = (order = 1): RfqDocDraft => ({
  id: Date.now() + Math.floor(Math.random() * 1000),
  document_type_lookup_value_id: '' as SupplierDocumentType,
  envelope_type_lookup_value_id: defaultDocEnvelope(),
  is_mandatory: true,
  is_knockout: true,
  display_order: order,
  description: ''
});

const rfqDocs = ref<RfqDocDraft[]>(
  editId.value && getRfqRequiredDocs(editId.value).length > 0
    ? getRfqRequiredDocs(editId.value).map((d) => ({
        id: d.id,
        document_type_lookup_value_id: d.document_type_lookup_value_id,
        envelope_type_lookup_value_id: d.envelope_type_lookup_value_id ?? '',
        is_mandatory: d.is_mandatory,
        is_knockout: d.is_knockout,
        display_order: d.display_order,
        description: d.description
      }))
    : reissueFromId && getRfqRequiredDocs(reissueFromId).length > 0
      ? getRfqRequiredDocs(reissueFromId).map((d, idx) => ({
          id: Date.now() + 400 + idx,
          document_type_lookup_value_id: d.document_type_lookup_value_id,
          envelope_type_lookup_value_id: d.envelope_type_lookup_value_id ?? '',
          is_mandatory: d.is_mandatory,
          is_knockout: d.is_knockout,
          display_order: d.display_order,
          description: d.description
        }))
      : []
);

const docColumns = computed<DynamicTableColumn[]>(() => [
  { key: 'document_type_lookup_value_id', label: 'Document Type', type: 'select', options: requiredDocumentTypeOptions, unique: true, placeholder: 'Select Document', searchable: true, minWidth: '240px' },
  { key: 'envelope_type_lookup_value_id', label: 'Envelope', type: 'select', options: docEnvelopeOptions.value, placeholder: 'Select Envelope', minWidth: '160px' },
  { key: 'is_mandatory', label: 'Mandatory', type: 'checkbox', minWidth: '120px' },
  { key: 'is_knockout', label: 'Knockout', type: 'checkbox', minWidth: '120px' }
]);

watch(
  [showTenderSidecar, () => tenderForm.value.is_sealed, () => tenderForm.value.is_two_envelope],
  ([isTender, isSealed]) => {
    if (!isSealed && tenderForm.value.is_two_envelope) {
      tenderForm.value.is_two_envelope = false;
    }
    const allowed = new Set(docEnvelopeOptions.value.map((o) => o.value));
    const fallback = defaultDocEnvelope();
    rfqDocs.value.forEach((row) => {
      if (!isTender || !isSealed) {
        row.envelope_type_lookup_value_id = '';
      } else if (!allowed.has(row.envelope_type_lookup_value_id)) {
        row.envelope_type_lookup_value_id = fallback;
      }
    });
  }
);

// ─── Tab 6: RfqPublication DynamicSubTable ───────────────────────────────────
interface RfqPubDraft {
  id: number;
  channel_lookup_value_id: TenderPublicationChannel;
  publication_reference: string;
  scheduled_at: string;
  advertisement_cost: number;
  announcement_text: string;
}

const createDefaultPub = (): RfqPubDraft => ({
  id: Date.now() + Math.floor(Math.random() * 1000),
  channel_lookup_value_id: 'supplier_portal',
  publication_reference: '',
  scheduled_at: todayIso(),
  advertisement_cost: 0,
  announcement_text: ''
});

const rfqPublications = ref<RfqPubDraft[]>(
  editId.value && getRfqPublications(editId.value).length > 0
    ? getRfqPublications(editId.value).map((p) => ({
        id: p.id,
        channel_lookup_value_id: p.channel_lookup_value_id,
        publication_reference: p.publication_reference ?? '',
        scheduled_at: p.scheduled_at ? p.scheduled_at.slice(0, 10) : todayIso(),
        advertisement_cost: p.advertisement_cost ?? 0,
        announcement_text: p.announcement_text
      }))
    : reissueFromId && getRfqPublications(reissueFromId).length > 0
      ? getRfqPublications(reissueFromId).map((p, idx) => ({
          id: Date.now() + 500 + idx,
          channel_lookup_value_id: p.channel_lookup_value_id,
          publication_reference: '',
          scheduled_at: todayIso(),
          advertisement_cost: p.advertisement_cost ?? 0,
          announcement_text: p.announcement_text
        }))
      : []
);

const pubColumns: DynamicTableColumn[] = [
  { key: 'channel_lookup_value_id', label: 'Publication Channel', type: 'select', options: publicationChannelOptions, unique: true, placeholder: 'Select Channel', minWidth: '210px' },
  { key: 'publication_reference', label: 'Publication Reference', type: 'text', minWidth: '210px' },
  { key: 'scheduled_at', label: 'Scheduled Date', type: 'date', minWidth: '150px' },
  { key: 'advertisement_cost', label: 'Ad Cost', type: 'number', min: 0, step: 1, minWidth: '130px' }
];

watch([form, tenderForm, rfqLines, rfqSuppliers, rfqCriteria, rfqDocs, rfqPublications], () => {
  isSaved.value = false;
}, { deep: true });

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  captureState: () => ({
    form: form.value,
    tenderForm: tenderForm.value,
    rfqLines: rfqLines.value,
    rfqSuppliers: rfqSuppliers.value,
    rfqCriteria: rfqCriteria.value,
    rfqDocs: rfqDocs.value,
    rfqPublications: rfqPublications.value
  }),
  restoreState: (snap) => {
    form.value = snap.form;
    tenderForm.value = snap.tenderForm;
    rfqLines.value = snap.rfqLines;
    rfqSuppliers.value = snap.rfqSuppliers;
    rfqCriteria.value = snap.rfqCriteria;
    rfqDocs.value = snap.rfqDocs;
    rfqPublications.value = snap.rfqPublications;
  }
});
captureBaseline();

// ─── Navigation & Actions ────────────────────────────────────────────────────
const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'RFQs & Tenders', to: '/procurement/rfqs' },
  { label: isEditMode.value ? `Edit ${existingRfq.value?.rfq_number ?? ''}` : 'Create RFQ / Tender' }
]);

const formTabs = computed<BaseTabItem<typeof activeTab.value>[]>(() => [
  { id: 'details', label: 'Tender Details', icon: FileText },
  { id: 'lines', label: 'RFQ Lines', icon: ListChecks, count: rfqLines.value.length },
  {
    id: 'suppliers',
    label: 'RFQ Suppliers',
    icon: Users,
    // Shows progress toward the minimum (e.g. "2 of 3") until it is met
    count: belowMinimumInvited.value
      ? `${uniqueInvitedSupplierIds.value.length} of ${form.value.minimum_quotations}`
      : rfqSuppliers.value.length,
    countColor: belowMinimumInvited.value ? ('warning' as const) : undefined
  },
  { id: 'rubric', label: 'Evaluation Criteria', icon: Scale, count: rfqCriteria.value.length },
  { id: 'docs', label: 'Required Documents', icon: FileCheck2, count: rfqDocs.value.length },
  { id: 'publications', label: 'Publications', icon: Megaphone, count: rfqPublications.value.length }
]);

const topBarMenuItems = computed<DropdownMenuItem[]>(() => [
  { key: 'draft', label: 'Save as Draft', icon: Save, onClick: () => handleSave(true) }
]);

const fieldErrors = ref<Record<string, string>>({});

const clearForm = () => {
  form.value.title = '';
  form.value.closing_at = '';
  form.value.clarification_deadline_at = '';
  form.value.publish_at = nowDateTimeLocal();
  form.value.scope_description = '';
  form.value.delivery_terms = '';
  form.value.payment_terms_text = '';
  form.value.notes = '';
  form.value.minimum_quotations = '' as unknown as number;
  form.value.validity_days = '' as unknown as number;
  rfqLines.value = [];
  fieldErrors.value = {};
  clearProblems();
  isSaved.value = false;
  toast.info('Form cleared.');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (isDraft: boolean): Record<string, string> => {
  const errs: Record<string, string> = {};
  if (!isDraft && !form.value.entity_id) errs.entity_id = 'Entity is required.';
  if (!form.value.title.trim()) errs.title = 'Sourcing name is required.';
  if (!form.value.procurement_category_id) errs.procurement_category_id = 'Procurement category is required.';
  if (!isDraft && !form.value.purchase_method_id) errs.purchase_method_id = 'Purchase method is required.';
  if (!isDraft && !form.value.currency_id) errs.currency_id = 'Currency is required.';
  if (!isDraft && !form.value.procurement_unit_id) errs.procurement_unit_id = 'Procurement unit is required.';
  if (!isDraft && !form.value.buyer_employee_id) errs.buyer_employee_id = 'Assigned buyer is required.';
  if (!isDraft && !Number(form.value.validity_days)) errs.validity_days = 'Quote validity is required.';
  if (!isDraft && String(form.value.minimum_quotations) === '') errs.minimum_quotations = 'Minimum quotations is required.';
  if (!isDraft && !form.value.closing_at) errs.closing_at = 'Submission closing date & time is required.';
  if (form.value.publish_at && form.value.closing_at && form.value.closing_at < form.value.publish_at) {
    errs.closing_at = 'Closing timestamp must be after the publish timestamp.';
  }
  if (!isDraft && showTenderSidecar.value && !tenderForm.value.opening_at) {
    errs.opening_at = 'Bid opening date & time is required for tenders.';
  } else if (
    showTenderSidecar.value &&
    tenderForm.value.opening_at &&
    form.value.closing_at &&
    tenderForm.value.opening_at < form.value.closing_at
  ) {
    errs.opening_at = 'Public opening must be on or after the closing timestamp.';
  }
  if (!isDraft && showTenderSidecar.value && !tenderForm.value.opening_location.trim()) {
    errs.opening_location = 'Bid opening location is required for tenders.';
  }
  return errs;
};

const isBlank = (value: unknown) => String(value ?? '').trim() === '';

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

const goToTable = (tab: typeof activeTab.value, ...selectors: string[]) => {
  activeTab.value = tab;
  focusProblemTarget(...selectors);
};

const collectProblems = (isDraft: boolean): ChecklistProblem[] => {
  const problems = fieldProblems(collectErrors(isDraft), () => (activeTab.value = 'details'));
  if (isDraft) return problems;

  rfqLines.value.forEach((row, idx) => {
    problems.push(
      ...rowProblem(
        `lines-${row.id}`,
        `RFQ line ${idx + 1}`,
        [
          [!(Number(row.quantity) > 0), 'quantity', 'a quantity']
        ],
        (key) => goToTable('lines', ...rowTargets('lines', idx, key))
      )
    );
  });
  rfqSuppliers.value.forEach((row, idx) => {
    problems.push(
      ...rowProblem(
        `suppliers-${row.id}`,
        `RFQ supplier ${idx + 1}`,
        [
          [!row.supplier_id, 'supplier_id', 'a supplier'],
          [!row.invitation_method_lookup_value_id, 'invitation_method_lookup_value_id', 'an invitation method']
        ],
        (key) => goToTable('suppliers', ...rowTargets('suppliers', idx, key))
      )
    );
  });
  rfqCriteria.value.forEach((row, idx) => {
    problems.push(
      ...rowProblem(
        `rubric-${row.id}`,
        `Evaluation criterion ${idx + 1}`,
        [
          [!row.evaluation_criterion_id, 'evaluation_criterion_id', 'a criterion'],
          [isBlank(row.weight_percent), 'weight_percent', 'a weight'],
          [isBlank(row.maximum_score), 'maximum_score', 'a maximum score']
        ],
        (key) => goToTable('rubric', ...rowTargets('rubric', idx, key))
      )
    );
  });
  if (rfqCriteria.value.length > 0 && rubricWeightTotal.value !== 100) {
    problems.push({
      id: 'rubric-total',
      text: `Evaluation criteria weights total ${rubricWeightTotal.value}%, not 100%.`,
      go: () => goToTable('rubric', '[data-problem="rubric"]')
    });
  }
  rfqDocs.value.forEach((row, idx) => {
    problems.push(
      ...rowProblem(
        `docs-${row.id}`,
        `Required document ${idx + 1}`,
        [
          [!row.document_type_lookup_value_id, 'document_type_lookup_value_id', 'a document type']
        ],
        (key) => goToTable('docs', ...rowTargets('docs', idx, key))
      )
    );
  });
  rfqPublications.value.forEach((row, idx) => {
    problems.push(
      ...rowProblem(
        `publications-${row.id}`,
        `Publication ${idx + 1}`,
        [
          [!row.channel_lookup_value_id, 'channel_lookup_value_id', 'a publication channel']
        ],
        (key) => goToTable('publications', ...rowTargets('publications', idx, key))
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
  [form, tenderForm],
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
  if (!checkProblems(isDraft)) {
    if (Object.keys(fieldErrors.value).length > 0) activeTab.value = 'details';
    return;
  }

  const targetId = existingRfq.value ? existingRfq.value.id : Date.now();
  const rfqNum = existingRfq.value ? existingRfq.value.rfq_number : generateRfqNumber();
  const nextStatus = isDraft ? 'draft' : 'issued';

  const payload = {
    id: targetId,
    uuid: existingRfq.value?.uuid ?? `rfq-${targetId}`,
    rfq_number: rfqNum,
    title: form.value.title.trim(),
    scope_description: form.value.scope_description,
    contact_information: form.value.contact_information,
    publish_at: form.value.publish_at || null,
    issued_at: isDraft ? existingRfq.value?.issued_at ?? null : todayIso(),
    closing_at: form.value.closing_at || todayIso(),
    clarification_deadline_at: form.value.clarification_deadline_at || null,
    validity_days: Number(form.value.validity_days) || 0,
    estimated_value: totalEstimatedValue.value,
    minimum_quotations: Number(form.value.minimum_quotations) || 0,
    allows_partial_bid: form.value.allows_partial_bid,
    allows_alternative_offer: form.value.allows_alternative_offer,
    is_public: form.value.is_public,
    delivery_terms: form.value.delivery_terms,
    payment_terms_text: form.value.payment_terms_text,
    quotations_finalized_at: existingRfq.value?.quotations_finalized_at ?? null,
    below_minimum_reason: existingRfq.value?.below_minimum_reason ?? '',
    cancelled_at: null,
    notes: form.value.notes,
    procurement_unit_id: form.value.procurement_unit_id,
    procurement_category_id: form.value.procurement_category_id,
    purchase_method_id: form.value.purchase_method_id,
    demand_consolidation_id: form.value.demand_consolidation_id ? Number(form.value.demand_consolidation_id) : null,
    reissued_from_rfq_id: existingRfq.value?.reissued_from_rfq_id ?? reissueFromId ?? null,
    entity_id: form.value.entity_id,
    currency_id: form.value.currency_id,
    delivery_location_id: form.value.delivery_location_id || null,
    payment_term_id: form.value.payment_term_id || null,
    buyer_employee_id: form.value.buyer_employee_id,
    document_id: existingRfq.value?.document_id ?? `DOC-${rfqNum}`,
    rfq_status_lookup_value_id: nextStatus as any,
    state: 'active' as const
  };

  if (existingRfq.value) {
    Object.assign(existingRfq.value, payload);
  } else {
    rfqsStore.value.unshift(payload);
  }

  // Persist 1:1 RfqTenderDetail when Tender method
  rfqTenderDetailsStore.value = rfqTenderDetailsStore.value.filter((d) => d.rfq_id !== targetId);
  if (showTenderSidecar.value) {
    rfqTenderDetailsStore.value.push({
      id: Date.now() + 10,
      uuid: `rtd-${targetId}`,
      rfq_id: targetId,
      is_sealed: tenderForm.value.is_sealed,
      is_two_envelope: tenderForm.value.is_two_envelope,
      opening_at: tenderForm.value.opening_at || `${payload.closing_at.slice(0, 10)}T10:00`,
      opening_location: tenderForm.value.opening_location || 'Procurement Boardroom',
      bid_bond_required: tenderForm.value.bid_bond_required,
      bid_bond_percent: tenderForm.value.bid_bond_required ? Number(tenderForm.value.bid_bond_percent) || null : null,
      bid_bond_amount: tenderForm.value.bid_bond_required ? Number(tenderForm.value.bid_bond_amount) || null : null,
      bid_bond_validity_days: tenderForm.value.bid_bond_required ? Number(tenderForm.value.bid_bond_validity_days) || null : null,
      performance_bond_percent:
        tenderForm.value.performance_bond_percent === '' || tenderForm.value.performance_bond_percent === null
          ? null
          : Number(tenderForm.value.performance_bond_percent),
      document_fee:
        tenderForm.value.document_fee === '' || tenderForm.value.document_fee === null
          ? null
          : Number(tenderForm.value.document_fee),
      eligibility_criteria: tenderForm.value.eligibility_criteria,
      state: 'active'
    });
  }

  // Persist 1:N child tables
  rfqLinesStore.value = [
    ...rfqLinesStore.value.filter((l) => l.rfq_id !== targetId),
    ...rfqLines.value.map((l, idx) => ({
      id: l.id,
      uuid: `rfql-${targetId}-${idx + 1}`,
      rfq_id: targetId,
      line_number: idx + 1,
      product_id: l.product_id || null,
      description: l.description || 'Sourced Line Item',
      specification: l.specification,
      quantity: Number(l.quantity) || 1,
      estimated_unit_price: Number(l.estimated_unit_price) || 0,
      estimated_amount: (Number(l.quantity) || 1) * (Number(l.estimated_unit_price) || 0),
      required_date: l.required_date || null,
      allows_partial_quantity: l.allows_partial_quantity,
      procurement_category_id: l.procurement_category_id || form.value.procurement_category_id,
      procurement_plan_version_line_id: l.procurement_plan_version_line_id || null,
      measurement_id: l.measurement_id || 'pcs',
      rfq_line_status_lookup_value_id: 'open' as const,
      state: 'active' as const
    }))
  ];

  rfqSuppliersStore.value = [
    ...rfqSuppliersStore.value.filter((s) => s.rfq_id !== targetId),
    ...rfqSuppliers.value
      .filter((s) => s.supplier_id)
      .map((s, idx) => ({
        id: s.id,
        uuid: `rs-${targetId}-${idx + 1}`,
        rfq_id: targetId,
        supplier_id: s.supplier_id,
        contact_party_id: s.contact_party_id || null,
        supplier_qualification_id: s.supplier_qualification_id || null,
        invitation_method_lookup_value_id: s.invitation_method_lookup_value_id,
        invited_at: isDraft ? null : todayIso(),
        acknowledged_at: null,
        responded_at: null,
        declined_at: null,
        decline_reason: '',
        qualification_verified_at: todayIso(),
        document_fee_reference: s.document_fee_reference || null,
        outcome_notified_at: null,
        rfq_supplier_status_lookup_value_id: 'invited' as const,
        state: 'active' as const
      }))
  ];

  rfqEvaluationCriteriaStore.value = [
    ...rfqEvaluationCriteriaStore.value.filter((c) => c.rfq_id !== targetId),
    ...rfqCriteria.value
      .filter((c) => c.evaluation_criterion_id)
      .map((c, idx) => ({
        id: c.id,
        uuid: `rec-${targetId}-${idx + 1}`,
        rfq_id: targetId,
        evaluation_criterion_id: Number(c.evaluation_criterion_id),
        weight_percent: Number(c.weight_percent) || 0,
        maximum_score: Number(c.maximum_score) || 100,
        minimum_pass_score:
          c.minimum_pass_score === null || c.minimum_pass_score === undefined || (c.minimum_pass_score as any) === ''
            ? null
            : Number(c.minimum_pass_score),
        is_knockout: c.is_knockout,
        display_order: c.display_order || idx + 1,
        state: 'active' as const
      }))
  ];

  rfqRequiredDocumentsStore.value = [
    ...rfqRequiredDocumentsStore.value.filter((d) => d.rfq_id !== targetId),
    ...rfqDocs.value.map((d, idx) => ({
      id: d.id,
      uuid: `rrd-${targetId}-${idx + 1}`,
      rfq_id: targetId,
      document_type_lookup_value_id: d.document_type_lookup_value_id,
      envelope_type_lookup_value_id: d.envelope_type_lookup_value_id || null,
      description: d.description,
      is_mandatory: d.is_mandatory,
      is_knockout: d.is_knockout,
      display_order: d.display_order || idx + 1,
      state: 'active' as const
    }))
  ];

  rfqPublicationsStore.value = [
    ...rfqPublicationsStore.value.filter((p) => p.rfq_id !== targetId),
    ...rfqPublications.value.map((p, idx) => ({
      id: p.id,
      uuid: `pub-${targetId}-${idx + 1}`,
      rfq_id: targetId,
      channel_lookup_value_id: p.channel_lookup_value_id,
      announcement_text: p.announcement_text,
      publication_reference: p.publication_reference || null,
      scheduled_at: p.scheduled_at || todayIso(),
      published_at: isDraft ? null : todayIso(),
      withdrawn_at: null,
      advertisement_cost: Number(p.advertisement_cost) || null,
      document_id: null,
      published_by: isDraft ? null : 'Hanna Girma',
      state: 'active' as const
    }))
  ];

  // Initialize pending compliance checklist rows when issuing
  if (!isDraft && !isEditMode.value) {
    const createdSuppliers = getRfqSuppliers(targetId);
    const createdDocs = getRfqRequiredDocs(targetId);
    createdSuppliers.forEach((rs) => {
      createdDocs.forEach((doc) => {
        rfqSupplierDocumentsStore.value.push({
          id: Date.now() + Math.floor(Math.random() * 100000),
          uuid: `rsd-${rs.id}-${doc.id}`,
          rfq_supplier_id: rs.id,
          rfq_required_document_id: doc.id,
          submitted_at: null,
          review_result_lookup_value_id: 'pending',
          remark: '',
          document_attachment_id: null,
          checked_by: null,
          state: 'active'
        });
      });
    });
  }

  // Cascade conversion to upstream DemandConsolidation & PurchaseRequisitionLines (SQL #4 -> #5)
  if (!isEditMode.value) {
    applyRfqSourcingConversion({
      rfqId: targetId,
      rfqNumber: rfqNum,
      consolidationId: payload.demand_consolidation_id,
      prLineBindings: rfqLines.value
        .filter((l) => l.source_pr_line_id)
        .map((l) => ({
          prLineId: l.source_pr_line_id!,
          rfqLineId: l.id,
          quantity: Number(l.quantity) || 1
        }))
    });

    sourcingActivityLogsStore.value.unshift({
      id: Date.now(),
      entityType: 'rfq',
      entityId: targetId,
      actor: 'Hanna Girma',
      action: isDraft
        ? `saved draft sourcing event ${rfqNum}.`
        : `issued ${rfqNum} to ${rfqSuppliers.value.length} invited supplier(s).`,
      timestamp: formatDisplayDate(todayIso())
    });
  }

  isSaved.value = true;
  toast.success(isDraft ? `${rfqNum} saved as draft.` : `${rfqNum} issued to invited suppliers.`);
  router.push('/procurement/rfqs');
};
</script>

<template>
  <div class="rfq-create-page">
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraftState" />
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

        <AppButton variant="primary" size="md" data-tour="rfq-submit" @click="handleSave(false)">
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

    <div class="tabs-header-wrap" data-tour="rfq-tabs">
      <BaseTabs v-model="activeTab" :tabs="formTabs" />
    </div>

    <!-- TAB 1: RFQ & TENDER DETAILS -->
    <div v-show="activeTab === 'details'" class="tab-panel-stack">
      <!-- Card 1: what every sourcing event needs -->
      <div class="clean-card form-card-body" data-tour="rfq-core-details">
        <div class="form-grid-3">
          <FormEntitySelect v-model="form.entity_id" label="Entity" placeholder="Select Entity" :options="entityOptions" :error="fieldErrors.entity_id" data-problem="entity_id" required />
          <FormInput v-model="form.title" label="Sourcing Name" :error="fieldErrors.title" data-problem="title" required />
          <FormSelect
            v-model="form.procurement_category_id"
            label="Procurement Category"
            placeholder="Select Category"
            :options="categoryOptions"
            :error="fieldErrors.procurement_category_id"
            data-problem="procurement_category_id"
            required
          />
        </div>

        <div class="form-grid-3">
          <FormSelect
            v-model="form.purchase_method_id"
            label="Purchase Method"
            :error="fieldErrors.purchase_method_id"
            data-problem="purchase_method_id"
            placeholder="Select Method"
            :options="sourcingMethodOptions"
            :hint="showTenderSidecar ? 'Add the tender details and Bidder Eligibility Criteria below.' : ''"
            hint-tone="info"
            required
          />
          <FormInput v-model="form.closing_at" type="datetime-local" label="Submission Closing Date & Time" :error="fieldErrors.closing_at" data-problem="closing_at" required />
          <FormInput v-model.number="form.minimum_quotations" type="number" label="Minimum Quotations" :min="0" :error="fieldErrors.minimum_quotations" data-problem="minimum_quotations" required />
        </div>

        <!-- 1:1 RfqTenderDetail fields, shown only for Open / Restricted Tenders -->
        <div v-if="showTenderSidecar" class="method-section">
          <span class="method-section-title">Tender Requirements</span>

          <div class="form-grid-3">
            <FormInput v-model="tenderForm.opening_at" type="datetime-local" label="Public Opening Date & Time" :error="fieldErrors.opening_at" data-problem="opening_at" required />
            <FormInput v-model="tenderForm.opening_location" label="Bid Opening Location" :error="fieldErrors.opening_location" data-problem="opening_location" required />
            <FormInput v-model="tenderForm.performance_bond_percent" type="number" label="Performance Bond (%)" :min="0" :max="100" />
          </div>

          <div class="form-grid-3">
            <FormInput v-model="tenderForm.document_fee" type="number" label="Tender Document Fee" :min="0" />
          </div>

          <div class="policy-checkboxes-grid">
            <FormCheckbox
              v-model="tenderForm.is_sealed"
              label="Sealed Bid Control"
              description="Keep financial prices locked in BidSubmission receipts until committee opening."
            />
            <FormCheckbox
              v-model="tenderForm.is_two_envelope"
              :disabled="!tenderForm.is_sealed"
              label="Two-Envelope Tender"
              description="Open and score technical proposals before unsealing financial envelopes."
            />
            <FormCheckbox
              v-model="form.is_public"
              label="Public Tender Notice"
              description="Advertise openly across public channels instead of invited suppliers only."
            />
          </div>

          <FormCheckboxCard
            v-model="tenderForm.bid_bond_required"
            :expand-when-checked="true"
            label="Require Bid Bond Security"
            description="Bidders must lodge a bank guarantee or CPO with their sealed submission."
          >
            <div class="form-grid-3">
              <FormInput v-model.number="tenderForm.bid_bond_percent" type="number" label="Bid Bond (%)" :min="0" :max="100" :step="0.5" />
              <FormInput v-model.number="tenderForm.bid_bond_amount" type="number" label="Fixed Bond Amount" :min="0" />
              <FormInput v-model.number="tenderForm.bid_bond_validity_days" type="number" label="Bond Validity (Days)" :min="1" />
            </div>
          </FormCheckboxCard>
        </div>
      </div>

      <!-- Card 2: usually pre-filled -->
      <div class="clean-card form-card-body">
        <div class="form-grid-3">
          <FormInput v-model="form.publish_at" type="datetime-local" label="Publish Date & Time" />
          <FormSelect v-model="form.currency_id" label="Currency" placeholder="Select Currency" :options="currencyOptions" :error="fieldErrors.currency_id" data-problem="currency_id" required />
          <FormInput v-model.number="form.validity_days" type="number" label="Quote Validity (Days)" :min="1" :error="fieldErrors.validity_days" data-problem="validity_days" required />
        </div>

        <div class="form-grid-3">
          <FormSelect
            v-model="form.procurement_unit_id"
            :error="fieldErrors.procurement_unit_id"
            data-problem="procurement_unit_id"
            label="Procurement Unit"
            placeholder="Select Unit"
            :options="procurementUnitOptions"
            required
          />
          <FormSelect v-model="form.buyer_employee_id" label="Assigned Buyer" placeholder="Select Buyer" :options="buyerOptions" :error="fieldErrors.buyer_employee_id" data-problem="buyer_employee_id" required />
          <FormSelect v-model="form.payment_term_id" label="Payment Term" placeholder="Select Term" :options="paymentTermOptions" />
        </div>

        <div class="form-grid-3">
          <FormSelect v-model="form.delivery_location_id" label="Delivery Location" placeholder="Select Location" :options="locationOptions" />
          <FormSelect v-model="form.demand_consolidation_id" label="Demand Consolidation" placeholder="Select Worksheet" :options="consolidationOptions" />
        </div>
      </div>

      <!-- Optional, rarely used -->
      <div class="clean-card accordion-card">
        <div class="card-accordion-header" :class="{ 'is-collapsed': !isOptionsOpen }" @click="isOptionsOpen = !isOptionsOpen">
          <span class="card-accordion-title">More Options</span>
          <ChevronDown v-if="isOptionsOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isOptionsOpen" class="card-accordion-body">
          <div class="options-stack">
            <div class="form-grid-3">
              <FormInput v-model="form.clarification_deadline_at" type="datetime-local" label="Clarification Deadline" />
              <FormInput v-model="form.contact_information" label="Notice Contact Information" />
            </div>

            <div class="policy-checkboxes-grid">
              <FormCheckbox
                v-model="form.allows_partial_bid"
                label="Allow Partial Bids"
                description="Bidders may submit quotations for a subset of sourcing lines."
              />
              <FormCheckbox
                v-model="form.allows_alternative_offer"
                label="Allow Alternative Offers"
                description="Bidders may submit secondary technical or commercial alternatives."
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Dedicated Collapsible Rich Text Accordions (Zero placeholder, zero label) -->
      <div class="clean-card accordion-card">
        <div class="card-accordion-header" :class="{ 'is-collapsed': !isScopeOpen }" @click="isScopeOpen = !isScopeOpen">
          <span class="card-accordion-title">Scope Description</span>
          <ChevronDown v-if="isScopeOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isScopeOpen" class="card-accordion-body">
          <FormRichText v-model="form.scope_description" :max-length="5000" />
        </div>
      </div>

      <div v-if="showTenderSidecar" class="clean-card accordion-card">
        <div class="card-accordion-header" :class="{ 'is-collapsed': !isEligibilityOpen }" @click="isEligibilityOpen = !isEligibilityOpen">
          <span class="card-accordion-title">Bidder Eligibility Criteria</span>
          <ChevronDown v-if="isEligibilityOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isEligibilityOpen" class="card-accordion-body">
          <FormRichText v-model="tenderForm.eligibility_criteria" :max-length="5000" />
        </div>
      </div>

      <div class="clean-card accordion-card">
        <div class="card-accordion-header" :class="{ 'is-collapsed': !isTermsOpen }" @click="isTermsOpen = !isTermsOpen">
          <span class="card-accordion-title">Delivery Terms</span>
          <ChevronDown v-if="isTermsOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isTermsOpen" class="card-accordion-body">
          <FormRichText v-model="form.delivery_terms" :max-length="5000" />
        </div>
      </div>

      <div class="clean-card accordion-card">
        <div class="card-accordion-header" :class="{ 'is-collapsed': !isPaymentTermsOpen }" @click="isPaymentTermsOpen = !isPaymentTermsOpen">
          <span class="card-accordion-title">Payment Terms</span>
          <ChevronDown v-if="isPaymentTermsOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isPaymentTermsOpen" class="card-accordion-body">
          <FormRichText v-model="form.payment_terms_text" :max-length="5000" />
        </div>
      </div>

      <div class="clean-card accordion-card">
        <div class="card-accordion-header" :class="{ 'is-collapsed': !isNotesOpen }" @click="isNotesOpen = !isNotesOpen">
          <span class="card-accordion-title">Internal Notes</span>
          <ChevronDown v-if="isNotesOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isNotesOpen" class="card-accordion-body">
          <FormRichText v-model="form.notes" :max-length="5000" />
        </div>
      </div>
    </div>

    <!-- TAB 2: RFQ LINES (RfqLine) -->
    <div v-show="activeTab === 'lines'" class="tab-panel-stack">
      <div class="clean-card subtable-card-container" data-problem="lines">
        <div class="subtable-summary-bar">
          <div>
            <h3 class="subtable-heading">RFQ Lines</h3>
            <p class="subtable-subheading">Internal estimates are hidden from suppliers on public notices and the supplier portal.</p>
          </div>
          <div class="total-badge-box">
            <span class="total-label">Internal Estimate:</span>
            <span class="total-value"><MoneyValue :value="formatMoney(totalEstimatedValue, form.currency_id)" /></span>
            <BaseBadge v-if="methodThresholdAlert" color="warning" size="sm">
              Threshold Mismatch
            </BaseBadge>
          </div>
        </div>

        <BaseAlert
          v-if="methodThresholdAlert"
          type="subtle"
          status="warning"
          :title="methodThresholdAlert.title"
          :description="methodThresholdAlert.description"
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">{{ methodThresholdAlert.badge }}</BaseBadge>
          </template>
        </BaseAlert>

        <DynamicSubTable
          data-tour="rfq-lines"
          v-model="rfqLines"
          :columns="lineColumns"
          entityName="RFQ Line"
          entityNamePlural="RFQ Lines"

          :newRowFactory="createDefaultLine"
        >
          <template #expand-modal="{ row }">
            <div class="modal-expand-grid">
              <div class="form-grid-2">
                <FormSelect v-model="row.product_id" label="Product" placeholder="Select Product" :options="productOptions" searchable />
                <FormSelect v-model="row.procurement_category_id" label="Procurement Category" placeholder="Select Category" :options="categoryOptions" />
              </div>
              <div class="form-grid-2">
                <FormInput v-model.number="row.quantity" type="number" label="Quantity" :min="1" required />
                <FormSelect v-model="row.measurement_id" label="Unit of Measure" placeholder="Select UOM" :options="uomOptions" />
              </div>
              <div class="form-grid-2">
                <FormInput v-model.number="row.estimated_unit_price" type="number" label="Estimated Unit Price" :min="0" />
                <FormInput :model-value="formatMoney((Number(row.quantity) || 0) * (Number(row.estimated_unit_price) || 0), form.currency_id)" label="Estimated Line Amount" disabled />
              </div>
              <div class="form-grid-2">
                <FormInput v-model="row.required_date" type="date" label="Required Date" />
                <FormSelect v-model="row.procurement_plan_version_line_id" label="Procurement Plan Line" placeholder="Select Plan Line" :options="planLineOptions" />
              </div>
              <FormCheckbox
                v-model="row.allows_partial_quantity"
                label="Allow Partial Quantity"
                description="Bidders may offer a lower quantity than requested for split awards."
              />
              <FormTextarea v-model="row.description" label="Item Description" :rows="3" />
              <FormTextarea v-model="row.specification" label="Technical Specification" :rows="3" />
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>

    <!-- TAB 3: RFQ SUPPLIERS (RfqSupplier) -->
    <div v-show="activeTab === 'suppliers'" class="tab-panel-stack">
      <div class="clean-card subtable-card-container" data-problem="suppliers">
        <div class="subtable-summary-bar">
          <div>
            <h3 class="subtable-heading">RFQ Suppliers</h3>
            <p class="subtable-subheading">Supplier qualification eligibility is verified before invitation dispatch.</p>
          </div>
          <div v-if="!form.is_public && Number(form.minimum_quotations) > 0" class="total-badge-box">
            <span class="total-label">Minimum Required:</span>
            <span class="total-value">{{ uniqueInvitedSupplierIds.length }} / {{ form.minimum_quotations }}</span>
            <BaseBadge :color="belowMinimumInvited ? 'warning' : 'success'" size="sm">
              {{ belowMinimumInvited ? 'Below Minimum' : 'Met' }}
            </BaseBadge>
          </div>
        </div>

        <div v-if="rfqSuppliers.length > 0 && belowMinimumInvited" class="live-alert-stack">
          <BaseAlert
            type="subtle"
            status="warning"
            title="Invited Suppliers Below Minimum Quotations"
            :description="`Only ${uniqueInvitedSupplierIds.length} unique supplier${uniqueInvitedSupplierIds.length === 1 ? '' : 's'} invited against a minimum requirement of ${form.minimum_quotations}. Add more suppliers${showTenderSidecar ? ' or enable Public Tender Notice' : ''}, otherwise awarding will require a Below Minimum Quotations Policy Exception.`"
          >
            <template #title-badge>
              <BaseBadge color="warning" size="sm">
                {{ uniqueInvitedSupplierIds.length }} of {{ form.minimum_quotations }}
              </BaseBadge>
            </template>
          </BaseAlert>
        </div>

        <DynamicSubTable
          data-tour="rfq-suppliers"
          v-model="rfqSuppliers"
          :columns="supplierColumns"
          entityName="Invited Supplier"
          entityNamePlural="Invited Suppliers"

          :newRowFactory="createDefaultSupplier"
        >
          <template #expand-modal="{ row, getRowOptions }">
            <div class="modal-expand-grid">
              <div class="form-grid-2">
                <FormSelect
                  v-model="row.supplier_id"
                  label="Supplier"
                  placeholder="Select Supplier"
                  :options="getRowOptions('supplier_id')"
                  :hint="row.supplier_id && !String(row.supplier_qualification_id || '').trim() ? 'Unqualified supplier — inviting requires a policy waiver.' : ''"
                  searchable
                  required
                />
                <FormSelect v-model="row.invitation_method_lookup_value_id" label="Invitation Method" placeholder="Select Method" :options="invitationMethodOptions" required />
              </div>
              <div class="form-grid-2">
                <FormInput v-model="row.contact_party_id" label="Supplier Contact Person" />
                <FormInput v-model="row.document_fee_reference" label="Document Fee Receipt Reference" />
              </div>
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>

    <!-- TAB 4: EVALUATION CRITERIA (RfqEvaluationCriterion) -->
    <div v-show="activeTab === 'rubric'" class="tab-panel-stack">
      <div class="clean-card subtable-card-container" data-problem="rubric">
        <div class="subtable-summary-bar">
          <div>
            <h3 class="subtable-heading">Evaluation Criteria</h3>
            <p class="subtable-subheading">Copied from Evaluation Criteria templates. Override weights, pass floors, or knockout gates per RFQ; weights must total 100% before issue.</p>
          </div>
          <div class="subtable-summary-right">
            <AppButton variant="secondary-gray" size="md" data-tour="rfq-load-defaults" @click="loadCategoryDefaultCriteria">
              <template #icon-left><Download :size="14" /></template>
              Load Category Defaults
            </AppButton>
            <div class="total-badge-box">
              <span class="total-label">Total Weight:</span>
              <span class="total-value">{{ rubricWeightTotal }}%</span>
            </div>
          </div>
        </div>

        <BaseAlert
          v-if="rfqCriteria.length > 0 && rubricWeightTotal !== 100"
          type="subtle"
          status="warning"
          title="Evaluation Criteria Weights Must Total 100%"
          :description="`Current evaluation criteria weights total ${rubricWeightTotal}%. Adjust criterion weights to reach 100% before issuing.`"
        />

        <DynamicSubTable
          v-model="rfqCriteria"
          :columns="rubricColumns"
          entityName="Evaluation Criterion"
          entityNamePlural="Evaluation Criteria"

          :newRowFactory="() => createDefaultCriterion(rfqCriteria.length + 1)"
        >
          <template #expand-modal="{ row, getRowOptions }">
            <div class="modal-expand-grid">
              <div class="form-grid-2">
                <FormSelect v-model="row.evaluation_criterion_id" label="Evaluation Criterion" placeholder="Select Criterion" :options="getRowOptions('evaluation_criterion_id')" searchable required />
                <FormInput v-model.number="row.display_order" type="number" label="Display Order" :min="1" />
              </div>
              <div class="form-grid-2">
                <FormInput v-model.number="row.weight_percent" type="number" label="Weight (%)" :min="0" :max="100" required />
                <FormInput v-model.number="row.maximum_score" type="number" label="Maximum Score" :min="1" required />
              </div>
              <div class="form-grid-2">
                <FormInput
                  :model-value="row.minimum_pass_score ?? ''"
                  type="number"
                  label="Minimum Pass Score"
                  :min="0"
                  :max="row.maximum_score"
                  @update:model-value="row.minimum_pass_score = $event === '' ? null : Number($event)"
                />
              </div>
              <FormCheckbox
                v-model="row.is_knockout"
                label="Knockout Criterion"
                description="Failing the minimum pass score eliminates the bid from financial ranking."
              />
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>

    <!-- TAB 5: REQUIRED DOCUMENTS (RfqRequiredDocument) -->
    <div v-show="activeTab === 'docs'" class="tab-panel-stack">
      <div class="clean-card subtable-card-container" data-problem="docs">
        <div class="subtable-summary-bar">
          <div>
            <h3 class="subtable-heading">Required Bidder Documents</h3>
            <p class="subtable-subheading">Defines the statutory responsiveness checklist verified during bid opening and evaluation.</p>
          </div>
          <div class="total-badge-box">
            <span class="total-label">Documents:</span>
            <span class="total-value">{{ rfqDocs.length }}</span>
          </div>
        </div>

        <DynamicSubTable
          v-model="rfqDocs"
          :columns="docColumns"
          entityName="Required Document"
          entityNamePlural="Required Documents"

          :newRowFactory="() => createDefaultDoc(rfqDocs.length + 1)"
        >
          <template #expand-modal="{ row, getRowOptions }">
            <div class="modal-expand-grid">
              <div class="form-grid-2">
                <FormSelect v-model="row.document_type_lookup_value_id" label="Document Type" placeholder="Select Document" :options="getRowOptions('document_type_lookup_value_id')" searchable required />
                <FormSelect v-model="row.envelope_type_lookup_value_id" label="Target Envelope" placeholder="Select Envelope" :options="docEnvelopeOptions" />
              </div>
              <div class="form-grid-2">
                <FormInput v-model.number="row.display_order" type="number" label="Checklist Order" :min="1" />
              </div>
              <div class="policy-checkboxes-grid">
                <FormCheckbox v-model="row.is_mandatory" label="Mandatory Submission" description="Every bidder must provide this document." />
                <FormCheckbox v-model="row.is_knockout" label="Knockout Document" description="Missing or non-compliant document marks the offer non-responsive." />
              </div>
              <FormTextarea v-model="row.description" label="Submission Requirement Description" :rows="3" />
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>

    <!-- TAB 6: PUBLICATIONS (RfqPublication) -->
    <div v-show="activeTab === 'publications'" class="tab-panel-stack">
      <div class="clean-card subtable-card-container" data-problem="publications">
        <div class="subtable-summary-bar">
          <div>
            <h3 class="subtable-heading">Publication Channels</h3>
            <p class="subtable-subheading">Track bid announcements across portals, newspapers, and notice boards with advertising costs.</p>
          </div>
          <div class="total-badge-box">
            <span class="total-label">Channels:</span>
            <span class="total-value">{{ rfqPublications.length }}</span>
          </div>
        </div>

        <DynamicSubTable
          v-model="rfqPublications"
          :columns="pubColumns"
          entityName="Publication"
          entityNamePlural="Publications"

          :newRowFactory="createDefaultPub"
        >
          <template #expand-modal="{ row, getRowOptions }">
            <div class="modal-expand-grid">
              <div class="form-grid-2">
                <FormSelect v-model="row.channel_lookup_value_id" label="Channel" placeholder="Select Channel" :options="getRowOptions('channel_lookup_value_id')" required />
                <FormInput v-model="row.publication_reference" label="Publication Reference" />
              </div>
              <div class="form-grid-2">
                <FormInput v-model="row.scheduled_at" type="date" label="Scheduled Publish Date" />
                <FormInput v-model.number="row.advertisement_cost" type="number" label="Advertisement Cost" :min="0" />
              </div>
              <FormTextarea v-model="row.announcement_text" label="Published Announcement Text" :rows="4" />
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>
  </div>
</template>

<style scoped>
.rfq-create-page {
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
  padding: 0;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tabs-header-wrap {
  display: flex;
  align-items: center;
}

.tab-panel-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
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
  gap: 16px;
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.method-section,
.options-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.method-section {
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding-top: 20px;
}

.method-section-title {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
}

.policy-checkboxes-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 16px;
}

.checkbox-cards-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}

.accordion-card {
  overflow: hidden;
  border-radius: 12px;
}

.card-accordion-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 16px 24px;
  cursor: pointer;
  user-select: none;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.card-accordion-header.is-collapsed {
  border-bottom: none;
}

.card-accordion-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.header-chevron {
  color: var(--alias-color-text-tertiary, #737373);
}

.card-accordion-body {
  padding: 20px 24px 24px;
}

.subtable-card-container {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.live-alert-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.subtable-summary-bar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.subtable-summary-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
  flex-wrap: wrap;
}

.subtable-heading {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.subtable-subheading {
  margin: 4px 0 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.total-badge-box {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
}

.total-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.total-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

.modal-expand-grid {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

@media (max-width: 1024px) {
  .form-grid-3,
  .policy-checkboxes-grid,
  .checkbox-cards-grid {
    grid-template-columns: 1fr;
  }
}
</style>
