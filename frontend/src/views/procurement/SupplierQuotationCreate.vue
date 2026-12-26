<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Receipt, ListChecks, FileCheck2, ChevronDown, ChevronRight } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormFileUpload from '../../components/common/forms/FormFileUpload.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import { formatDisplayDate } from '../../utils/dateFormat';
import { entityOptions, currencyOptions, productOptions, formatMoney } from './purchaseRequisitionData';
import {
  rfqsStore,
  rfqSuppliersStore,
  rfqSupplierDocumentsStore,
  bidSubmissionsStore,
  supplierQuotationsStore,
  supplierQuotationLinesStore,
  sourcingActivityLogsStore,
  sourcingSupplierOptions,
  incotermOptions,
  paymentTermOptions,
  taxRateOptions,
  brandOptions,
  countryOptions,
  type Incoterm,
  getQuotationById,
  getQuotationLines,
  getRfqById,
  getRfqTenderDetail,
  getRfqLines,
  getRfqRequiredDocs,
  getRfqSuppliers,
  getRfqBidSubmissions,
  getRfqQuotations,
  getRequiredDocTypeLabel,
  getDocReviewLabel,
  getDocReviewColor,
  getSourcingSupplierLabel,
  getSupplierForRfqSupplier,
  generateQuotationNumber
} from './sourcingData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const todayIso = () => new Date().toISOString().split('T')[0];

const addDaysToIso = (iso: string, days: number): string => {
  const base = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) return '';
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().split('T')[0];
};

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null);
const existing = computed(() => (editId.value ? getQuotationById(editId.value) : null));
const reviseFromId = computed(() => (!editId.value && route.query.reviseFromId ? Number(route.query.reviseFromId) : null));
const reviseSource = computed(() => (reviseFromId.value ? getQuotationById(reviseFromId.value) : null));
const seedSource = computed(() => existing.value ?? reviseSource.value);

const isSaved = ref(isEditMode.value);
const activeTab = ref<'details' | 'lines' | 'docs'>('details');
const isDeliveryTermsOpen = ref(false);
const isPaymentTermsOpen = ref(false);
const isWarrantyTermsOpen = ref(false);
const isNotesOpen = ref(false);

const initialRfqId = route.query.rfqId ? String(route.query.rfqId) : '';
const initialSupplierId = route.query.supplierId ? String(route.query.supplierId) : '';
const initialBidSubmissionId = route.query.bidSubmissionId ? String(route.query.bidSubmissionId) : '';
const initialBidSub = initialBidSubmissionId
  ? bidSubmissionsStore.value.find((b) => b.id === Number(initialBidSubmissionId)) ?? null
  : null;

const form = ref({
  rfq_id: seedSource.value ? String(seedSource.value.rfq_id) : initialRfqId,
  rfq_supplier_id: seedSource.value ? String(seedSource.value.rfq_supplier_id) : initialSupplierId,
  bid_submission_id: seedSource.value?.bid_submission_id
    ? String(seedSource.value.bid_submission_id)
    : initialBidSubmissionId,
  entity_id: seedSource.value?.entity_id ?? 'ENT-SA',
  supplier_reference: seedSource.value?.supplier_reference ?? '',
  document_id: existing.value?.document_id ?? '',
  quoted_at: todayIso(),
  valid_until: seedSource.value?.valid_until ?? '',
  currency_id: seedSource.value?.currency_id ?? initialBidSub?.currency_id ?? 'ETB',
  incoterm_lookup_value_id: (seedSource.value?.incoterm_lookup_value_id ?? 'ddp') as Incoterm,
  payment_term_id: seedSource.value?.payment_term_id ?? '',
  lead_time_days: seedSource.value?.lead_time_days !== null && seedSource.value?.lead_time_days !== undefined ? String(seedSource.value.lead_time_days) : '',
  freight_amount: seedSource.value?.freight_amount ?? 0,
  other_charges: seedSource.value?.other_charges ?? 0,
  discount_total: seedSource.value?.discount_total ?? 0,
  tax_total: seedSource.value?.tax_total ?? 0,
  port_of_loading: seedSource.value?.port_of_loading ?? '',
  port_of_discharge: seedSource.value?.port_of_discharge ?? '',
  carrier_name: seedSource.value?.carrier_name ?? '',
  is_alternative_offer: seedSource.value?.is_alternative_offer ?? false,
  revised_from_id: existing.value?.revised_from_id
    ? String(existing.value.revised_from_id)
    : reviseSource.value
      ? String(reviseSource.value.id)
      : '',
  delivery_terms: seedSource.value?.delivery_terms ?? '',
  payment_terms_text: seedSource.value?.payment_terms_text ?? '',
  warranty_terms: seedSource.value?.warranty_terms ?? '',
  notes: seedSource.value?.notes ?? ''
});

interface QuotedLineDraft {
  id: number;
  rfq_line_id: string;
  supplier_item_code: string;
  description: string;
  quoted_quantity: number;
  unit_price: number;
  discount_percent: number;
  tax_rate_id: string;
  lead_time_days: string;
  is_alternative: boolean;
  meets_specification: boolean | null;
  deviation_note: string;
  brand_offered_id: string;
  country_of_origin_id: string;
  product_id: string | null;
  measurement_id: string | null;
}

const initialLines = (): QuotedLineDraft[] => {
  const srcId = editId.value ?? reviseFromId.value;
  if (srcId) {
    return getQuotationLines(srcId).map((l, idx) => ({
      id: editId.value ? l.id : Date.now() + idx,
      rfq_line_id: String(l.rfq_line_id),
      supplier_item_code: l.supplier_item_code ?? '',
      description: l.description,
      quoted_quantity: l.quoted_quantity,
      unit_price: l.unit_price,
      discount_percent: l.discount_percent,
      tax_rate_id: l.tax_rate_id ?? '',
      lead_time_days: l.lead_time_days !== null ? String(l.lead_time_days) : '',
      is_alternative: l.is_alternative,
      meets_specification: l.meets_specification ?? null,
      deviation_note: l.deviation_note,
      brand_offered_id: l.brand_offered_id ?? '',
      country_of_origin_id: l.country_of_origin_id ?? 'ET',
      product_id: l.product_id,
      measurement_id: l.measurement_id
    }));
  }
  return [];
};

const lineRows = ref<QuotedLineDraft[]>(initialLines());

const rfqOptions = computed(() =>
  rfqsStore.value.map((r) => ({ value: String(r.id), label: `${r.rfq_number} — ${r.title}` }))
);

const selectedRfqNum = computed(() => (form.value.rfq_id ? Number(form.value.rfq_id) : 0));
const selectedRfq = computed(() => (selectedRfqNum.value ? getRfqById(selectedRfqNum.value) : null));
const selectedRfqTender = computed(() => (selectedRfqNum.value ? getRfqTenderDetail(selectedRfqNum.value) : null));
const selectedRfqLines = computed(() => (selectedRfqNum.value ? getRfqLines(selectedRfqNum.value) : []));
const selectedRfqRequiredDocs = computed(() => (selectedRfqNum.value ? getRfqRequiredDocs(selectedRfqNum.value) : []));

const isPublicRfq = computed(() => Boolean(selectedRfq.value?.is_public));
const isSealedTender = computed(() => Boolean(selectedRfqTender.value?.is_sealed));
const allowsPartialBid = computed(() => Boolean(selectedRfq.value?.allows_partial_bid));
const allowsAlternativeOffer = computed(() => Boolean(selectedRfq.value?.allows_alternative_offer));

const getRfqLineRecord = (lineId: string | number | null | undefined) =>
  lineId ? selectedRfqLines.value.find((l) => String(l.id) === String(lineId)) ?? null : null;

const rfqSupplierOptions = computed(() => {
  if (!selectedRfqNum.value) return [];
  const linked = getRfqSuppliers(selectedRfqNum.value);
  const invitedOpts = linked.map((s) => ({
    value: String(s.id),
    label: s.invited_at
      ? getSourcingSupplierLabel(s.supplier_id)
      : `${getSourcingSupplierLabel(s.supplier_id)} (Public Notice)`
  }));
  if (!isPublicRfq.value) return invitedOpts;
  const linkedSupplierIds = new Set(linked.map((s) => s.supplier_id));
  const walkInOpts = sourcingSupplierOptions
    .filter((s) => !linkedSupplierIds.has(s.value))
    .map((s) => ({
      value: `new:${s.value}`,
      label: `${s.label} (Walk-In / Public Notice)`
    }));
  return [...invitedOpts, ...walkInOpts];
});

const supplierSelectHint = computed(() => {
  if (!selectedRfq.value) return undefined;
  return isPublicRfq.value
    ? 'Public RFQ — choose an invited bidder or any registered walk-in supplier.'
    : 'Invited RFQ — restricted to invited suppliers on this RFQ.';
});

const bidSubmissionOptions = computed(() => {
  if (!selectedRfqNum.value) return [{ value: '', label: 'None (Direct Quote)' }];
  const isNewWalkIn = form.value.rfq_supplier_id.startsWith('new:');
  const subs = isNewWalkIn
    ? []
    : getRfqBidSubmissions(selectedRfqNum.value).filter(
        (b) => !form.value.rfq_supplier_id || String(b.rfq_supplier_id) === form.value.rfq_supplier_id
      );
  return [
    { value: '', label: isSealedTender.value ? 'Select Opened Envelope' : 'None (Direct Quote)' },
    ...subs.map((b) => ({
      value: String(b.id),
      label: `${b.submission_number} (${b.envelope_type_lookup_value_id} · ${b.bid_submission_status_lookup_value_id})`,
      disabled: isSealedTender.value && b.bid_submission_status_lookup_value_id === 'received'
    }))
  ];
});

const selectedBidSubmission = computed(() =>
  form.value.bid_submission_id
    ? bidSubmissionsStore.value.find((b) => String(b.id) === String(form.value.bid_submission_id)) ?? null
    : null
);

const priorQuotationOptions = computed(() => {
  if (!selectedRfqNum.value) return [];
  return getRfqQuotations(selectedRfqNum.value)
    .filter((q) => q.id !== editId.value)
    .filter((q) => !form.value.rfq_supplier_id || String(q.rfq_supplier_id) === form.value.rfq_supplier_id)
    .map((q) => ({ value: String(q.id), label: `${q.quotation_number} (Rev ${q.revision_number})` }));
});

const rfqLineOptions = computed(() => {
  if (!selectedRfqNum.value) return [];
  return selectedRfqLines.value.map((l) => ({
    value: String(l.id),
    label: `Line #${l.line_number} — ${l.description} (${l.quantity} ${l.measurement_id || ''}${l.allows_partial_quantity ? ', partial qty ok' : ''})`
  }));
});

const quotedRfqLineIds = computed(
  () => new Set(lineRows.value.map((r) => String(r.rfq_line_id)).filter(Boolean))
);

const unquotedRfqLines = computed(() =>
  selectedRfqLines.value.filter((l) => !quotedRfqLineIds.value.has(String(l.id)))
);

const isLineQtyLocked = (row: Record<string, any>): boolean => {
  if (!selectedRfq.value) return false;
  const src = getRfqLineRecord(row.rfq_line_id);
  return src ? !src.allows_partial_quantity : false;
};

const isLineSelectorLocked = (row: Record<string, any>): boolean => {
  if (!selectedRfq.value) return false;
  return !allowsPartialBid.value && !allowsAlternativeOffer.value && Boolean(row.rfq_line_id);
};

const getRowRfqLineOptions = (row: Record<string, any>) => {
  if (!selectedRfq.value || allowsAlternativeOffer.value) return rfqLineOptions.value;
  const currentId = String(row.rfq_line_id || '');
  return rfqLineOptions.value.filter(
    (opt) => opt.value === currentId || !quotedRfqLineIds.value.has(opt.value)
  );
};

const canAddQuotedRow = computed(() => {
  if (!selectedRfq.value) return true;
  if (allowsAlternativeOffer.value) return true;
  return unquotedRfqLines.value.length > 0;
});

const canDeleteQuotedRow = computed(() => {
  if (!selectedRfq.value) return true;
  if (allowsPartialBid.value) return true;
  return allowsAlternativeOffer.value && lineRows.value.length > selectedRfqLines.value.length;
});

const canDuplicateQuotedRow = computed(() => !selectedRfq.value || allowsAlternativeOffer.value);

const rfqRulesSummary = computed(() => {
  if (!selectedRfq.value) return '';
  const parts: string[] = [
    allowsPartialBid.value ? 'Partial lines allowed' : 'All RFQ lines required',
    selectedRfqLines.value.some((l) => l.allows_partial_quantity)
      ? selectedRfqLines.value.every((l) => l.allows_partial_quantity)
        ? 'Partial quantity editable on all lines'
        : 'Partial quantity enabled per line'
      : 'Full line quantities locked',
    allowsAlternativeOffer.value ? 'Alternative offers allowed' : 'No alternative offers'
  ];
  return parts.join(' · ');
});

// Synced Required Bidder Documents (RfqSupplierDocument bound to rfq_supplier_id — zero duplication)
const docDraftMap = ref<Record<number, { attachment: string; reviewStatus: string }>>({});

const hydrateDocDrafts = () => {
  const next: Record<number, { attachment: string; reviewStatus: string }> = {};
  const rsIdNum =
    form.value.rfq_supplier_id && !form.value.rfq_supplier_id.startsWith('new:')
      ? Number(form.value.rfq_supplier_id)
      : 0;
  for (const req of selectedRfqRequiredDocs.value) {
    const existingRec = rsIdNum
      ? rfqSupplierDocumentsStore.value.find(
          (d) => d.rfq_supplier_id === rsIdNum && d.rfq_required_document_id === req.id
        )
      : undefined;
    next[req.id] = {
      attachment: existingRec?.document_attachment_id ?? '',
      reviewStatus: existingRec?.review_result_lookup_value_id ?? 'not_uploaded'
    };
  }
  docDraftMap.value = next;
};

const uploadedDocCount = computed(() =>
  selectedRfqRequiredDocs.value.filter((req) => Boolean(docDraftMap.value[req.id]?.attachment?.trim())).length
);

const seedLinesFromRfq = (rfqIdNum: number) => {
  const srcLines = getRfqLines(rfqIdNum);
  const rfqRec = getRfqById(rfqIdNum);
  if (rfqRec && !isEditMode.value) {
    form.value.entity_id = rfqRec.entity_id;
    form.value.currency_id = rfqRec.currency_id;
    if (rfqRec.payment_term_id) form.value.payment_term_id = rfqRec.payment_term_id;
    if (!rfqRec.allows_alternative_offer) form.value.is_alternative_offer = false;
    if (rfqRec.closing_at && rfqRec.validity_days) {
      form.value.valid_until = addDaysToIso(rfqRec.closing_at, rfqRec.validity_days);
    }
  }
  if (!isEditMode.value && srcLines.length > 0) {
    lineRows.value = srcLines.map((l, idx) => ({
      id: Date.now() + idx,
      rfq_line_id: String(l.id),
      supplier_item_code: '',
      description: l.description,
      quoted_quantity: l.quantity,
      unit_price: 0,
      discount_percent: 0,
      tax_rate_id: '',
      lead_time_days: form.value.lead_time_days,
      is_alternative: false,
      meets_specification: null,
      deviation_note: '',
      brand_offered_id: '',
      country_of_origin_id: '',
      product_id: l.product_id,
      measurement_id: l.measurement_id
    }));
  }
};

watch(
  () => form.value.rfq_id,
  (val) => {
    if (!isEditMode.value && val) {
      const idNum = Number(val);
      const sups = getRfqSuppliers(idNum);
      const validIds = new Set(rfqSupplierOptions.value.map((o) => o.value));
      if (sups.length > 0 && !validIds.has(form.value.rfq_supplier_id)) {
        form.value.rfq_supplier_id = String(sups[0].id);
      }
      seedLinesFromRfq(idNum);
    }
    if (selectedRfqRequiredDocs.value.length === 0 && activeTab.value === 'docs') {
      activeTab.value = 'details';
    }
    hydrateDocDrafts();
  },
  { immediate: !isEditMode.value && !!initialRfqId }
);

watch(
  () => form.value.rfq_supplier_id,
  () => {
    hydrateDocDrafts();
  },
  { immediate: isEditMode.value }
);

const computeLineDiscount = (r: QuotedLineDraft) => {
  const gross = Number(r.quoted_quantity || 0) * Number(r.unit_price || 0);
  return (gross * Number(r.discount_percent || 0)) / 100;
};

const computeLineTax = (r: QuotedLineDraft) => {
  const net = Number(r.quoted_quantity || 0) * Number(r.unit_price || 0) - computeLineDiscount(r);
  const tr = taxRateOptions.find((t) => t.value === r.tax_rate_id);
  const rate = tr && 'rate' in tr ? Number(tr.rate) : 0;
  return net * rate;
};

const computeLineTotal = (r: QuotedLineDraft) =>
  Number(r.quoted_quantity || 0) * Number(r.unit_price || 0) - computeLineDiscount(r) + computeLineTax(r);

const computedSubtotal = computed(() =>
  lineRows.value.reduce((sum, r) => sum + Number(r.quoted_quantity || 0) * Number(r.unit_price || 0), 0)
);

const computedGrandTotal = computed(
  () =>
    computedSubtotal.value -
    Number(form.value.discount_total || 0) +
    Number(form.value.tax_total || 0) +
    Number(form.value.freight_amount || 0) +
    Number(form.value.other_charges || 0)
);

const lineColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'rfq_line_id',
    label: 'RFQ Line',
    type: 'select',
    options: rfqLineOptions.value,
    rowOptions: getRowRfqLineOptions,
    disabled: isLineSelectorLocked,
    disabledTitle: 'All RFQ lines are required (partial bidding & alternative offers are disabled).',
    placeholder: 'Select Line',
    searchable: true,
    minWidth: '260px'
  },
  {
    key: 'quoted_quantity',
    label: 'Quoted Qty',
    type: 'number',
    min: (row) => (isLineQtyLocked(row) ? getRfqLineRecord(row.rfq_line_id)?.quantity ?? 1 : 0.01),
    max: (row) => getRfqLineRecord(row.rfq_line_id)?.quantity,
    disabled: isLineQtyLocked,
    disabledTitle: 'Locked to full RFQ line quantity (partial quantity not allowed on this line).',
    step: 1,
    minWidth: '120px'
  },
  { key: 'unit_price', label: 'Unit Price', type: 'number', min: 0, step: 1, minWidth: '140px' },
  { key: 'discount_percent', label: 'Discount (%)', type: 'number', min: 0, max: 100, step: 1, minWidth: '120px' }
]);

const createDefaultLine = (): QuotedLineDraft => {
  const nextLine = unquotedRfqLines.value[0] ?? selectedRfqLines.value[0] ?? null;
  const isAddingAlt = unquotedRfqLines.value.length === 0 && allowsAlternativeOffer.value;
  return {
    id: Date.now() + Math.floor(Math.random() * 1000),
    rfq_line_id: nextLine ? String(nextLine.id) : '',
    supplier_item_code: '',
    description: nextLine?.description ?? '',
    quoted_quantity: nextLine?.quantity ?? 0,
    unit_price: 0,
    discount_percent: 0,
    tax_rate_id: '',
    lead_time_days: form.value.lead_time_days,
    is_alternative: isAddingAlt,
    meets_specification: null,
    deviation_note: '',
    brand_offered_id: '',
    country_of_origin_id: '',
    product_id: nextLine?.product_id ?? null,
    measurement_id: nextLine?.measurement_id ?? null
  };
};

watch(
  lineRows,
  (rows) => {
    rows.forEach((row) => {
      if (!row.rfq_line_id || !selectedRfqNum.value) return;
      const src = getRfqLineRecord(row.rfq_line_id);
      if (!src) return;
      if (!row.description) {
        row.description = src.description;
        row.product_id = src.product_id;
        row.measurement_id = src.measurement_id;
      }
      if (!src.allows_partial_quantity && Number(row.quoted_quantity) !== Number(src.quantity)) {
        row.quoted_quantity = src.quantity;
      }
      if (!allowsAlternativeOffer.value && row.is_alternative) {
        row.is_alternative = false;
      }
    });
  },
  { deep: true }
);

const formTabs = computed<BaseTabItem<'details' | 'lines' | 'docs'>[]>(() => {
  const tabs: BaseTabItem<'details' | 'lines' | 'docs'>[] = [
    { id: 'details', label: 'Quotation Details', icon: Receipt },
    { id: 'lines', label: 'Quoted Lines', icon: ListChecks, count: lineRows.value.length }
  ];
  if (selectedRfqRequiredDocs.value.length > 0) {
    tabs.push({
      id: 'docs',
      label: 'Required Documents',
      icon: FileCheck2,
      count: `${uploadedDocCount.value}/${selectedRfqRequiredDocs.value.length}`
    });
  }
  return tabs;
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Quotations', to: '/procurement/quotations' },
  { label: isEditMode.value && existing.value ? `Edit ${existing.value.quotation_number}` : 'Create Quotation' }
]);

const errors = ref<Record<string, string>>({});

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  captureState: () => ({
    form: form.value,
    lineRows: lineRows.value,
    docDraftMap: docDraftMap.value
  }),
  restoreState: (snap) => {
    form.value = snap.form;
    lineRows.value = snap.lineRows;
    docDraftMap.value = snap.docDraftMap;
  },
  onAfterUndo: () => {
    errors.value = {};
  }
});
captureBaseline();

watch(
  [form, lineRows],
  () => {
    isSaved.value = false;
  },
  { deep: true }
);

const clearForm = () => {
  form.value = {
    rfq_id: '',
    rfq_supplier_id: '',
    bid_submission_id: '',
    entity_id: 'ENT-SA',
    supplier_reference: '',
    document_id: '',
    quoted_at: todayIso(),
    valid_until: '',
    currency_id: 'ETB',
    incoterm_lookup_value_id: '' as Incoterm,
    payment_term_id: '',
    lead_time_days: '',
    freight_amount: 0,
    other_charges: 0,
    discount_total: 0,
    tax_total: 0,
    port_of_loading: '',
    port_of_discharge: '',
    carrier_name: '',
    is_alternative_offer: false,
    revised_from_id: '',
    delivery_terms: '',
    payment_terms_text: '',
    warranty_terms: '',
    notes: ''
  };
  lineRows.value = [];
  errors.value = {};
  clearProblems();
  isSaved.value = false;
  toast.info('Form cleared.');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = () => {
  const e: Record<string, string> = {};
  if (!form.value.entity_id) e.entity_id = 'Entity is required.';
  if (!form.value.rfq_id) e.rfq_id = 'RFQ / Tender is required.';
  if (!form.value.rfq_supplier_id) e.rfq_supplier_id = 'Participating supplier is required.';
  if (!form.value.quoted_at) e.quoted_at = 'Quoted date is required.';
  if (!form.value.valid_until) e.valid_until = 'Valid until date is required.';
  if (form.value.quoted_at && form.value.valid_until && form.value.valid_until < form.value.quoted_at) {
    e.valid_until = 'Validity date cannot be earlier than the quoted date.';
  }
  if (!form.value.currency_id) e.currency_id = 'Currency is required.';
  if (form.value.revised_from_id) {
    const parentRfqCheck = getRfqById(Number(form.value.rfq_id));
    if (parentRfqCheck?.quotations_finalized_at) {
      e.rfq_id = 'Revisions are only permitted before the RFQ closing / quotation finalisation cutoff.';
    }
  }
  if (isSealedTender.value && selectedBidSubmission.value?.bid_submission_status_lookup_value_id === 'received') {
    e.bid_submission_id = 'Cannot record a priced quotation for an unopened sealed envelope. Open it first.';
  }
  if (!isEditMode.value && form.value.rfq_id && form.value.rfq_supplier_id && !form.value.rfq_supplier_id.startsWith('new:') && !form.value.revised_from_id) {
    const duplicateBase = getRfqQuotations(Number(form.value.rfq_id)).some(
      (q) =>
        String(q.rfq_supplier_id) === String(form.value.rfq_supplier_id) &&
        q.is_alternative_offer === form.value.is_alternative_offer &&
        q.quotation_status_lookup_value_id !== 'superseded'
    );
    if (duplicateBase) {
      e.revised_from_id = allowsAlternativeOffer.value
        ? 'An active offer already exists for this bidder. Pick "Supersedes Quotation" to revise it or mark this as an Alternative Offer.'
        : 'An active offer already exists for this bidder. Select it under "Supersedes Quotation" to submit a revision.';
    }
  }
  return e;
};

const goToTable = (tab: typeof activeTab.value, ...selectors: string[]) => {
  activeTab.value = tab;
  focusProblemTarget(...selectors);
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

const collectProblems = (): ChecklistProblem[] => {
  const problems = fieldProblems(collectErrors(), () => (activeTab.value = 'details'));

  // The checkbox is hidden for such an RFQ, so this leads to the RFQ itself
  if (selectedRfq.value && !allowsAlternativeOffer.value && form.value.is_alternative_offer) {
    problems.push({
      id: 'is_alternative_offer',
      text: 'This RFQ does not permit alternative offers.',
      go: () => goToTable('details', '[data-problem="rfq_id"]')
    });
  }

  if (lineRows.value.length === 0) {
    problems.push({
      id: 'lines-none',
      text: 'Add at least one quoted line.',
      go: () => goToTable('lines', '[data-problem="lines"]')
    });
  } else if (selectedRfq.value && !allowsPartialBid.value && unquotedRfqLines.value.length > 0) {
    problems.push({
      id: 'lines-missing',
      text: `Quote every RFQ line. Missing: ${unquotedRfqLines.value.map((l) => `#${l.line_number}`).join(', ')}.`,
      go: () => goToTable('lines', '[data-problem="lines"]')
    });
  }

  // Enforce the RFQ's partial-quantity rules on each line
  lineRows.value.forEach((r, idx) => {
    const src = getRfqLineRecord(r.rfq_line_id);
    const qty = Number(r.quoted_quantity || 0);
    const isFullOnly = Boolean(src && !src.allows_partial_quantity);
    problems.push(
      ...rowProblem(
        `line-${r.id}`,
        `Line ${idx + 1}`,
        [
          [!r.rfq_line_id, 'rfq_line_id', 'an RFQ line'],
          [isFullOnly && qty !== Number(src?.quantity), 'quoted_quantity', `the full quantity of ${src?.quantity}`],
          [!isFullOnly && qty <= 0, 'quoted_quantity', 'a quoted quantity above 0'],
          [!isFullOnly && Boolean(src) && qty > Number(src?.quantity), 'quoted_quantity', `a quoted quantity up to ${src?.quantity}`],
          [String(r.unit_price ?? '').trim() === '', 'unit_price', 'a unit price']
        ],
        (key) => goToTable('lines', ...rowTargets('lines', idx, key))
      )
    );
  });
  return problems;
};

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

const handleSave = () => {
  errors.value = collectErrors();
  if (!checkProblems()) {
    const hasDetailsProblem = problemItems.value.some((p) => !p.id.startsWith('line'));
    activeTab.value = hasDetailsProblem ? 'details' : 'lines';
    return;
  }

  // Auto-register walk-in supplier on public RFQs (invited_at = null per schema L1399)
  let resolvedRfqSupplierId = Number(form.value.rfq_supplier_id);
  if (form.value.rfq_supplier_id.startsWith('new:')) {
    const supCode = form.value.rfq_supplier_id.slice(4);
    const meta = sourcingSupplierOptions.find((s) => s.value === supCode);
    const newRsId = Math.max(0, ...rfqSuppliersStore.value.map((s) => s.id)) + 1;
    rfqSuppliersStore.value.push({
      id: newRsId,
      uuid: `rfqs-${newRsId}`,
      rfq_id: Number(form.value.rfq_id),
      supplier_id: supCode,
      contact_party_id: meta?.contact ?? null,
      supplier_qualification_id: meta?.qualId ?? null,
      invitation_method_lookup_value_id: 'walk_in',
      invited_at: null,
      acknowledged_at: todayIso(),
      responded_at: todayIso(),
      declined_at: null,
      decline_reason: '',
      qualification_verified_at: null,
      document_fee_reference: null,
      outcome_notified_at: null,
      rfq_supplier_status_lookup_value_id: 'responded',
      state: 'active'
    });
    resolvedRfqSupplierId = newRsId;
  }

  const qId = editId.value ?? Date.now();
  const qNo = existing.value?.quotation_number ?? generateQuotationNumber();
  const prevQuote = form.value.revised_from_id ? getQuotationById(Number(form.value.revised_from_id)) : null;
  const resolvedRevisionNumber = form.value.revised_from_id ? (prevQuote ? prevQuote.revision_number + 1 : 1) : 0;

  const payload = {
    id: qId,
    uuid: existing.value?.uuid ?? `sq-${qId}`,
    quotation_number: qNo,
    supplier_reference: form.value.supplier_reference.trim() || null,
    quoted_at: form.value.quoted_at,
    valid_until: form.value.valid_until,
    subtotal: computedSubtotal.value,
    discount_total: Number(form.value.discount_total || 0),
    tax_total: Number(form.value.tax_total || 0),
    freight_amount: Number(form.value.freight_amount || 0),
    other_charges: Number(form.value.other_charges || 0),
    grand_total: computedGrandTotal.value,
    evaluated_total: existing.value?.evaluated_total ?? null,
    lead_time_days: form.value.lead_time_days ? Number(form.value.lead_time_days) : null,
    delivery_terms: form.value.delivery_terms,
    payment_terms_text: form.value.payment_terms_text,
    warranty_terms: form.value.warranty_terms,
    port_of_loading: form.value.port_of_loading.trim(),
    port_of_discharge: form.value.port_of_discharge.trim(),
    carrier_name: form.value.carrier_name.trim(),
    revision_number: resolvedRevisionNumber,
    is_alternative_offer: form.value.is_alternative_offer,
    non_responsive_reason: existing.value?.non_responsive_reason ?? '',
    total_score: existing.value?.total_score ?? null,
    rank: existing.value?.rank ?? null,
    notes: form.value.notes,
    rfq_id: Number(form.value.rfq_id),
    rfq_supplier_id: resolvedRfqSupplierId,
    bid_submission_id: form.value.bid_submission_id ? Number(form.value.bid_submission_id) : null,
    revised_from_id: form.value.revised_from_id ? Number(form.value.revised_from_id) : null,
    entity_id: form.value.entity_id,
    currency_id: form.value.currency_id,
    payment_term_id: form.value.payment_term_id || null,
    incoterm_lookup_value_id: form.value.incoterm_lookup_value_id || null,
    document_id: form.value.document_id.trim() || existing.value?.document_id || `DOC-${qNo}`,
    quotation_status_lookup_value_id: existing.value?.quotation_status_lookup_value_id ?? ('received' as const),
    state: existing.value?.state ?? ('active' as const)
  };

  if (isEditMode.value && existing.value) {
    const idx = supplierQuotationsStore.value.findIndex((q) => q.id === editId.value);
    if (idx !== -1) supplierQuotationsStore.value[idx] = payload;
  } else {
    supplierQuotationsStore.value.unshift(payload);
    if (payload.revised_from_id) {
      const prior = getQuotationById(payload.revised_from_id);
      if (prior) prior.quotation_status_lookup_value_id = 'superseded';
    }
    // Cascade: mark RfqSupplier as responded and advance issued RFQ -> open
    const rs = rfqSuppliersStore.value.find((s) => s.id === payload.rfq_supplier_id);
    if (rs) {
      rs.responded_at = todayIso();
      if (['invited', 'acknowledged', 'no_response'].includes(rs.rfq_supplier_status_lookup_value_id)) {
        rs.rfq_supplier_status_lookup_value_id = 'responded';
      }
    }
    const parentRfq = getRfqById(payload.rfq_id);
    if (parentRfq && parentRfq.rfq_status_lookup_value_id === 'issued') {
      parentRfq.rfq_status_lookup_value_id = 'open';
    }
    sourcingActivityLogsStore.value.unshift({
      id: Date.now(),
      entityType: 'rfq',
      entityId: payload.rfq_id,
      actor: getSupplierForRfqSupplier(payload.rfq_supplier_id),
      action: `submitted quotation ${qNo} (${formatMoney(payload.grand_total, payload.currency_id)}).`,
      timestamp: formatDisplayDate(todayIso()),
      linkLabel: `Open ${qNo}`,
      linkTo: `/procurement/quotations/${qId}`
    });
  }

  supplierQuotationLinesStore.value = supplierQuotationLinesStore.value.filter(
    (l) => l.supplier_quotation_id !== qId
  );
  lineRows.value.forEach((r, idx) => {
    const disc = computeLineDiscount(r);
    const tax = computeLineTax(r);
    supplierQuotationLinesStore.value.push({
      id: r.id,
      uuid: `sql-${qId}-${idx + 1}`,
      supplier_quotation_id: qId,
      rfq_line_id: Number(r.rfq_line_id),
      line_number: idx + 1,
      supplier_item_code: r.supplier_item_code.trim() || null,
      description: r.description,
      quoted_quantity: Number(r.quoted_quantity || 0),
      unit_price: Number(r.unit_price || 0),
      discount_percent: Number(r.discount_percent || 0),
      discount_amount: disc,
      tax_amount: tax,
      line_total: computeLineTotal(r),
      lead_time_days: r.lead_time_days ? Number(r.lead_time_days) : null,
      is_alternative: r.is_alternative,
      meets_specification: r.meets_specification,
      deviation_note: r.deviation_note.trim(),
      product_id: r.product_id,
      measurement_id: r.measurement_id,
      tax_rate_id: r.tax_rate_id || null,
      brand_offered_id: r.brand_offered_id || null,
      country_of_origin_id: r.country_of_origin_id || null,
      state: 'active'
    });
  });

  // Sync Required Bidder Documents directly to RfqSupplierDocument (shared with RfqDetail & Supplier Portal)
  if (selectedRfqRequiredDocs.value.length > 0) {
    let nextDocId = Math.max(0, ...rfqSupplierDocumentsStore.value.map((d) => d.id)) + 1;
    for (const req of selectedRfqRequiredDocs.value) {
      const att = docDraftMap.value[req.id]?.attachment?.trim() || '';
      const existingDoc = rfqSupplierDocumentsStore.value.find(
        (d) => d.rfq_supplier_id === resolvedRfqSupplierId && d.rfq_required_document_id === req.id
      );
      if (existingDoc) {
        if (att && att !== existingDoc.document_attachment_id) {
          existingDoc.document_attachment_id = att;
          existingDoc.submitted_at = existingDoc.submitted_at || todayIso();
        }
      } else if (att) {
        rfqSupplierDocumentsStore.value.push({
          id: nextDocId++,
          uuid: `rsd-${Date.now()}-${req.id}`,
          rfq_supplier_id: resolvedRfqSupplierId,
          rfq_required_document_id: req.id,
          submitted_at: todayIso(),
          review_result_lookup_value_id: 'pending',
          remark: '',
          document_attachment_id: att,
          checked_by: null,
          state: 'active'
        });
      }
    }
  }

  isSaved.value = true;
  toast.success(`${qNo} saved.`);
  router.push('/procurement/quotations');
};
</script>

<template>
  <div class="create-page">
    <!-- Transparent Canvas Top Bar (NO Save as Draft because QUOTATION_STATUS has no draft) -->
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

    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="formTabs" type="rounded" :showCount="true" />
    </div>

    <!-- TAB 1: Quotation Details -->
    <div v-if="activeTab === 'details'" class="form-stack">
      <div class="form-card">
        <div class="form-grid-3">
          <FormEntitySelect v-model="form.entity_id" label="Entity" placeholder="Select Entity" :options="entityOptions" :error="errors.entity_id" data-problem="entity_id" required />
          <FormSelect
            v-model="form.rfq_id"
            label="RFQ / Tender"
            placeholder="Select RFQ"
            :options="rfqOptions"
            :error="errors.rfq_id"
            data-problem="rfq_id"
            :hint="selectedRfqRequiredDocs.length > 0 ? 'This RFQ asks for files on the Required Documents tab.' : ''"
            hint-tone="info"
            required
          />
          <FormSelect
            v-model="form.rfq_supplier_id"
            label="Participating Supplier"
            placeholder="Select Supplier"
            :options="rfqSupplierOptions"
            :hint="supplierSelectHint"
            :error="errors.rfq_supplier_id"
            data-problem="rfq_supplier_id"
            searchable
            required
          />
          <FormSelect
            v-model="form.bid_submission_id"
            label="Sealed Bid Envelope"
            placeholder="Select Bid Envelope"
            :options="bidSubmissionOptions"
            :error="errors.bid_submission_id"
            data-problem="bid_submission_id"
            :hint="isSealedTender ? 'Only opened sealed envelopes can be linked to priced quotations.' : undefined"
          />
          <FormInput v-model="form.supplier_reference" label="Supplier Reference Number" />
          <FormSelect
            v-model="form.revised_from_id"
            label="Supersedes Quotation"
            placeholder="Select Quotation"
            :options="[{ value: '', label: 'None (Original Offer)' }, ...priorQuotationOptions]"
            :error="errors.revised_from_id"
            data-problem="revised_from_id"
          />
          <FormInput v-model="form.quoted_at" type="date" label="Quoted Date" :error="errors.quoted_at" data-problem="quoted_at" required />
          <FormInput
            v-model="form.valid_until"
            type="date"
            label="Valid Until"
            :hint="selectedRfq?.validity_days ? `Auto-defaulted to ${selectedRfq.validity_days} days after closing.` : undefined"
            :error="errors.valid_until"
            data-problem="valid_until"
            required
          />
          <FormSelect v-model="form.currency_id" label="Currency" placeholder="Select Currency" :options="currencyOptions" :error="errors.currency_id" data-problem="currency_id" required />
          <FormSelect v-model="form.incoterm_lookup_value_id" label="Incoterm" placeholder="Select Incoterm" :options="incotermOptions" />
          <FormSelect v-model="form.payment_term_id" label="Payment Term" placeholder="Select Payment Term" :options="paymentTermOptions" />
          <FormInput v-model="form.lead_time_days" type="number" label="Committed Lead Time (Days)" :min="0" />
        </div>

        <div class="section-divider"></div>
        <div class="form-grid-3">
          <FormInput v-model.number="form.freight_amount" type="number" label="Freight Amount" :min="0" />
          <FormInput v-model.number="form.other_charges" type="number" label="Other Charges" :min="0" />
          <FormInput v-model.number="form.discount_total" type="number" label="Header Discount" :min="0" />
          <FormInput v-model.number="form.tax_total" type="number" label="Header Tax Total" :min="0" />
        </div>

        <div class="section-divider"></div>
        <div class="form-grid-3">
          <FormInput v-model="form.port_of_loading" label="Port of Loading" />
          <FormInput v-model="form.port_of_discharge" label="Port of Discharge" />
          <FormInput v-model="form.carrier_name" label="Carrier Name" />
        </div>

        <div v-if="!selectedRfq || allowsAlternativeOffer" class="policy-checkboxes">
          <FormCheckbox
            v-model="form.is_alternative_offer"
            label="Alternative Offer"
            description="Marks this offer as a supplier-proposed alternative specification."
          />
        </div>
      </div>

      <!-- Collapsible Quotation / Proforma Attachment (QMT Dropzone 3345:4137) -->
      <BaseCollapsible
        title="Quotation Proforma"
        :default-open="false"
        radius="lg"
      >
        <template v-if="form.document_id?.trim()" #header-right>
          <span class="collapsible-file-count">1 file</span>
        </template>
        <FormFileUpload
          v-model:file-ref="form.document_id"
          size="md"
          single
          formats="PDF, DOC, DOCX, PNG, JPG up to 10 MB"
        />
      </BaseCollapsible>

      <!-- Dedicated Collapsible Commercial Terms & Notes Accordions (Default 220px Rich Text height) -->
      <div class="accordion-card">
        <div
          class="card-accordion-header"
          :class="{ 'is-collapsed': !isDeliveryTermsOpen }"
          @click="isDeliveryTermsOpen = !isDeliveryTermsOpen"
        >
          <span class="card-accordion-title">Delivery Terms</span>
          <ChevronDown v-if="isDeliveryTermsOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isDeliveryTermsOpen" class="card-accordion-body">
          <FormRichText v-model="form.delivery_terms" :max-length="5000" />
        </div>
      </div>

      <div class="accordion-card">
        <div
          class="card-accordion-header"
          :class="{ 'is-collapsed': !isPaymentTermsOpen }"
          @click="isPaymentTermsOpen = !isPaymentTermsOpen"
        >
          <span class="card-accordion-title">Payment Terms</span>
          <ChevronDown v-if="isPaymentTermsOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isPaymentTermsOpen" class="card-accordion-body">
          <FormRichText v-model="form.payment_terms_text" :max-length="5000" />
        </div>
      </div>

      <div class="accordion-card">
        <div
          class="card-accordion-header"
          :class="{ 'is-collapsed': !isWarrantyTermsOpen }"
          @click="isWarrantyTermsOpen = !isWarrantyTermsOpen"
        >
          <span class="card-accordion-title">Warranty Terms</span>
          <ChevronDown v-if="isWarrantyTermsOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isWarrantyTermsOpen" class="card-accordion-body">
          <FormRichText v-model="form.warranty_terms" :max-length="5000" />
        </div>
      </div>

      <div class="accordion-card">
        <div
          class="card-accordion-header"
          :class="{ 'is-collapsed': !isNotesOpen }"
          @click="isNotesOpen = !isNotesOpen"
        >
          <span class="card-accordion-title">Buyer Notes</span>
          <ChevronDown v-if="isNotesOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isNotesOpen" class="card-accordion-body">
          <FormRichText v-model="form.notes" :max-length="5000" />
        </div>
      </div>
    </div>

    <!-- TAB 2: Quoted Lines (DynamicSubTable with RFQ Rule Gating) -->
    <div v-else-if="activeTab === 'lines'" class="subtable-card subtable-card--stacked" data-problem="lines">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Quoted Line Items</h3>
          <p class="subtable-subtitle">
            Enter supplier unit prices, offered quantities, lead times, and tax rates per requested RFQ line.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Quoted Total</span>
          <span class="subtable-stat-value tabular-nums">
            <MoneyValue :value="formatMoney(computedGrandTotal, form.currency_id)" />
          </span>
        </div>
      </div>

      <BaseAlert
        v-if="selectedRfq"
        type="subtle"
        status="info"
        :title="`RFQ Line Rules · ${selectedRfq.rfq_number}`"
        :description="`${rfqRulesSummary}${!canAddQuotedRow ? ' — all requested lines are seeded; Add Row is hidden because alternative offers are disabled.' : ''}`"
      />
      <DynamicSubTable
        v-model="lineRows"
        :columns="lineColumns"
        entityName="Quoted Line"
        entityNamePlural="Quoted Lines"
        :canAddRow="canAddQuotedRow"
        :canDelete="canDeleteQuotedRow"
        :canDuplicate="canDuplicateQuotedRow"

        :newRowFactory="createDefaultLine"
      >
        <template #expand-modal="{ row }">
          <div class="modal-grid-2">
            <FormSelect
              v-model="row.rfq_line_id"
              label="RFQ Line"
              placeholder="Select Line"
              :options="getRowRfqLineOptions(row)"
              :disabled="isLineSelectorLocked(row)"
              searchable
              required
            />
            <FormInput v-model="row.supplier_item_code" label="Supplier Item Code" />
            <FormInput
              v-model.number="row.quoted_quantity"
              type="number"
              label="Quoted Quantity"
              :min="isLineQtyLocked(row) ? getRfqLineRecord(row.rfq_line_id)?.quantity ?? 1 : 0.01"
              :max="getRfqLineRecord(row.rfq_line_id)?.quantity"
              :disabled="isLineQtyLocked(row)"
              :hint="
                isLineQtyLocked(row)
                  ? `Locked to full RFQ quantity (${getRfqLineRecord(row.rfq_line_id)?.quantity}).`
                  : getRfqLineRecord(row.rfq_line_id)
                    ? `Partial quantity allowed (max ${getRfqLineRecord(row.rfq_line_id)?.quantity}).`
                    : undefined
              "
              required
            />
            <FormInput v-model.number="row.unit_price" type="number" label="Unit Price" :min="0" required />
            <FormInput v-model.number="row.discount_percent" type="number" label="Line Discount (%)" :min="0" :max="100" />
            <FormSelect v-model="row.tax_rate_id" label="Tax Rate" placeholder="Select Tax Rate" :options="taxRateOptions" />
            <FormSelect
              v-model="row.product_id"
              label="Offered Product"
              placeholder="Select Product"
              :options="productOptions"
              :disabled="!allowsAlternativeOffer || !row.is_alternative"
              :hint="
                !allowsAlternativeOffer
                  ? 'Alternative offers are disabled on this RFQ.'
                  : !row.is_alternative
                    ? 'Enable Alternative Item Offer below to substitute a different product.'
                    : 'Select the alternative catalogue item offered.'
              "
              searchable
            />
            <FormSelect v-model="row.brand_offered_id" label="Brand Offered" placeholder="Select Brand" :options="brandOptions" />
            <FormSelect v-model="row.country_of_origin_id" label="Country of Origin" placeholder="Select Country" :options="countryOptions" />
            <FormInput v-model="row.lead_time_days" type="number" label="Line Lead Time (Days)" :min="0" />
          </div>
          <div class="modal-extra-stack">
            <div v-if="allowsAlternativeOffer" class="policy-checkboxes">
              <FormCheckbox
                v-model="row.is_alternative"
                label="Alternative Item Offer"
                description="Mark this line as an alternative to the requested RFQ specification."
              />
            </div>
            <FormTextarea v-model="row.description" label="Offered Description" :rows="3" />
            <FormTextarea v-model="row.deviation_note" label="Specification Deviation Note" :rows="3" />
          </div>
        </template>
      </DynamicSubTable>
    </div>

    <!-- TAB 3: Synced Required Bidder Documents (RfqSupplierDocument bound to rfq_supplier_id) -->
    <div v-else-if="activeTab === 'docs'" class="form-card">
      <div class="card-heading">
        <h3 class="card-title">Required Bidder Documents</h3>
        <p class="card-subtitle">
          Synced directly to this supplier's RFQ compliance checklist. Documents already uploaded on the Supplier Portal appear here automatically.
        </p>
      </div>

      <div class="docs-checklist-stack">
        <div
          v-for="req in selectedRfqRequiredDocs"
          :key="req.id"
          class="doc-checklist-row"
        >
          <div class="doc-checklist-meta">
            <div class="doc-checklist-title-line">
              <span class="doc-checklist-name">{{ getRequiredDocTypeLabel(req.document_type_lookup_value_id) }}</span>
              <BaseBadge v-if="req.is_knockout" color="error" size="sm">Knockout</BaseBadge>
              <BaseBadge v-else-if="req.is_mandatory" color="indigo" size="sm">Mandatory</BaseBadge>
              <BaseBadge v-else color="blue" size="sm">Optional</BaseBadge>
            </div>
            <p v-if="req.description" class="doc-checklist-desc">{{ req.description }}</p>
          </div>

          <div class="doc-checklist-input">
            <FormFileUpload
              v-if="docDraftMap[req.id]"
              v-model:file-ref="docDraftMap[req.id].attachment"
              size="sm"
              single
              formats="PDF, DOC, DOCX, PNG, JPG up to 10 MB"
            />
          </div>

          <div class="doc-checklist-status">
            <BaseBadge
              v-if="docDraftMap[req.id]?.reviewStatus && docDraftMap[req.id].reviewStatus !== 'not_uploaded'"
              :color="getDocReviewColor(docDraftMap[req.id].reviewStatus as any)"
              size="sm"
            >
              {{ getDocReviewLabel(docDraftMap[req.id].reviewStatus as any) }}
            </BaseBadge>
            <BaseBadge
              v-else-if="docDraftMap[req.id]?.attachment?.trim()"
              color="blue"
              size="sm"
            >
              Ready to Sync
            </BaseBadge>
            <span v-else class="doc-empty-lbl">Not uploaded</span>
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
}

.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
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

.form-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.subtable-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
}

.subtable-card--stacked {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.subtable-header-row {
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

.subtable-subtitle {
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
  font-variant-numeric: tabular-nums;
}

.docs-checklist-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.doc-checklist-row {
  display: grid;
  grid-template-columns: minmax(240px, 1fr) minmax(340px, 440px) auto;
  align-items: center;
  gap: 16px 20px;
  padding: 16px 18px;
  border-radius: 12px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.doc-checklist-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.doc-checklist-title-line {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.collapsible-file-count {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.doc-checklist-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.doc-rule-tag {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.doc-rule-tag--knockout {
  color: var(--alias-color-text-error, #e7000b);
  font-weight: 500;
}

.doc-checklist-desc {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.doc-checklist-status {
  display: flex;
  justify-content: flex-end;
  min-width: 112px;
}

.doc-empty-lbl {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

@media (max-width: 960px) {
  .doc-checklist-row {
    grid-template-columns: 1fr;
    align-items: stretch;
  }

  .doc-checklist-status {
    justify-content: flex-start;
  }
}

.card-heading {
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

.sub-section-title {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.card-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 20px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 20px;
}

.section-divider {
  height: 1px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
}

.policy-checkboxes {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 16px;
}

.accordion-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  overflow: hidden;
}

.card-accordion-header {
  padding: 18px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.card-accordion-header.is-collapsed {
  border-bottom: none;
}

.card-accordion-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.header-chevron {
  color: var(--alias-color-text-tertiary, #737373);
}

.card-accordion-body {
  padding: 20px 24px;
}

.terms-rich-stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.rich-sub-label {
  margin: 0 0 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.modal-extra-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 14px;
}

@media (max-width: 820px) {
  .form-grid-2,
  .form-grid-3,
  .policy-checkboxes,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
