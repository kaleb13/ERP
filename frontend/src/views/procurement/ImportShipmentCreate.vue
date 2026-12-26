<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import {
  importShipmentsStore,
  shipmentModeOptions,
  importPaymentModeOptions,
  incotermOptions,
  importDocumentTypeOptions,
  documentReviewResultOptions,
  importChargeTypeOptions,
  chargeAllocationBasisOptions,
  editableImportChargeStatusOptions,
  clearingAgentOptions,
  commissionAgentOptions,
  insurerOptions,
  inlandTransporterOptions,
  lcBankAccountOptions,
  destinationLocationOptions,
  getLiveForeignSupplierOptions,
  getLiveCurrencyOptions,
  getLiveImportPoCatalog,
  generateNextShipmentNumber,
  formatImportCurrency,
  isRecoverableChargeType,
  isAirOrCourierMode,
  type ImportShipmentRecord,
  type ShipmentMode,
  type ImportPaymentMode,
  type Incoterm,
  type ImportDocumentType,
  type DocumentReviewResult,
  type ImportChargeType,
  type ChargeAllocationBasis,
  type ImportChargeStatus
} from './importShipmentData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null);
const existingRecord = computed(() =>
  editId.value !== null
    ? importShipmentsStore.value.find((s) => s.id === editId.value) ?? null
    : null
);

const activeTab = ref<'details' | 'orders' | 'documents' | 'charges'>('details');
const isSaved = ref(Boolean(existingRecord.value));
const isDraftState = ref(Boolean(existingRecord.value && existingRecord.value.status === 'planned'));

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Import Shipments', to: '/procurement/import-shipments' },
  {
    label:
      isEditMode.value && existingRecord.value
        ? `Edit ${existingRecord.value.shipment_number}`
        : 'New Import Shipment'
  }
]);

const foreignSupplierOptions = computed(() => getLiveForeignSupplierOptions());
const currencyOptions = computed(() => getLiveCurrencyOptions());
const importPoCatalog = computed(() => getLiveImportPoCatalog());
const importPoSelectOptions = computed(() =>
  importPoCatalog.value.map((p) => ({
    value: String(p.purchase_order_id),
    label: p.label
  }))
);

const todayStr = new Date().toISOString().slice(0, 10);

function createDefaultOrderRow(): Record<string, any> {
  return {
    id: Date.now() + Math.floor(Math.random() * 1000),
    purchase_order_id: '',
    purchase_order_number: '',
    po_fob_value: 0,
    po_currency_code: 'USD',
    po_description: ''
  };
}

function createDefaultDocumentRow(): Record<string, any> {
  return {
    id: Date.now() + Math.floor(Math.random() * 1000),
    document_type: '',
    reference_number: '',
    issued_at: todayStr,
    expires_at: '',
    is_mandatory: true,
    is_original_received: false,
    review_result: 'pending',
    remarks: ''
  };
}

function createDefaultChargeRow(): Record<string, any> {
  return {
    id: Date.now() + Math.floor(Math.random() * 1000),
    charge_type: '',
    description: '',
    charge_amount: 0,
    currency_id: '1',
    allocation_basis: 'value',
    is_recoverable: false,
    is_allocatable: true,
    incurred_at: todayStr,
    reference_number: '',
    status: 'estimated'
  };
}

function buildInitialForm() {
  const rec = existingRecord.value;
  if (rec) {
    return {
      shipment_number: rec.shipment_number,
      supplier_id: String(rec.supplier_id),
      shipment_mode: rec.shipment_mode as ShipmentMode,
      payment_mode: rec.payment_mode as ImportPaymentMode,
      incoterm: rec.incoterm as Incoterm,
      currency_id: String(rec.currency_id),
      goods_value_fob: String(rec.goods_value_fob),
      exchange_rate: rec.exchange_rate !== null ? String(rec.exchange_rate) : '',
      port_of_loading: rec.port_of_loading || '',
      port_of_discharge: rec.port_of_discharge || '',
      final_destination: rec.final_destination || '',
      location_id: rec.location_id ? String(rec.location_id) : '101',
      vessel_or_flight: rec.vessel_or_flight || '',
      container_numbers_text: rec.container_numbers.join(', '),
      shipped_at: rec.shipped_at || '',
      estimated_arrival_at: rec.estimated_arrival_at || '',
      gross_weight: rec.gross_weight !== null ? String(rec.gross_weight) : '',
      net_weight: rec.net_weight !== null ? String(rec.net_weight) : '',
      volume_cbm: rec.volume_cbm !== null ? String(rec.volume_cbm) : '',
      demurrage_days: String(rec.demurrage_days || 0),
      letter_of_credit_number: rec.letter_of_credit_number || '',
      letter_of_credit_date: rec.letter_of_credit_date || '',
      letter_of_credit_expiry: rec.letter_of_credit_expiry || '',
      letter_of_credit_amount:
        rec.letter_of_credit_amount !== null ? String(rec.letter_of_credit_amount) : '',
      latest_shipment_date: rec.latest_shipment_date || '',
      lc_bank_account_id: rec.lc_bank_account_id ? String(rec.lc_bank_account_id) : '',
      clearing_agent_supplier_id: rec.clearing_agent_supplier_id
        ? String(rec.clearing_agent_supplier_id)
        : '',
      commission_agent_supplier_id: rec.commission_agent_supplier_id
        ? String(rec.commission_agent_supplier_id)
        : '',
      inland_transporter_supplier_id: rec.inland_transporter_supplier_id
        ? String(rec.inland_transporter_supplier_id)
        : '',
      insurer_supplier_id: rec.insurer_supplier_id ? String(rec.insurer_supplier_id) : '',
      insurance_policy_number: rec.insurance_policy_number || '',
      insured_value: rec.insured_value !== null ? String(rec.insured_value) : '',
      notes: rec.notes || '',
      orders:
        rec.orders.length > 0
          ? rec.orders.map((o) => ({
              id: o.id,
              purchase_order_id: String(o.purchase_order_id),
              purchase_order_number: o.purchase_order_number,
              po_fob_value: o.po_fob_value,
              po_currency_code: o.po_currency_code,
              po_description: o.po_description
            }))
          : [],
      documents:
        rec.documents.length > 0
          ? rec.documents.map((d) => ({
              id: d.id,
              document_type: d.document_type,
              reference_number: d.reference_number || '',
              issued_at: d.issued_at || '',
              expires_at: d.expires_at || '',
              is_mandatory: d.is_mandatory,
              is_original_received: d.is_original_received,
              review_result: d.review_result,
              remarks: d.remarks || ''
            }))
          : [],
      charges:
        rec.charges.length > 0
          ? rec.charges.map((c) => ({
              id: c.id,
              charge_type: c.charge_type,
              description: c.description,
              charge_amount: c.charge_amount,
              currency_id: String(c.currency_id),
              allocation_basis: c.allocation_basis,
              is_recoverable: c.is_recoverable,
              is_allocatable: c.is_allocatable,
              incurred_at: c.incurred_at,
              reference_number: c.reference_number || '',
              status: c.status === 'allocated' ? 'approved' : c.status
            }))
          : []
    };
  }

  return {
    shipment_number: generateNextShipmentNumber(),
    supplier_id: '',
    shipment_mode: 'sea' as ShipmentMode,
    payment_mode: 'letter_of_credit' as ImportPaymentMode,
    incoterm: 'fob' as Incoterm,
    currency_id: '2',
    goods_value_fob: '',
    exchange_rate: '',
    port_of_loading: '',
    port_of_discharge: '',
    final_destination: '',
    location_id: '',
    vessel_or_flight: '',
    container_numbers_text: '',
    shipped_at: '',
    estimated_arrival_at: '',
    gross_weight: '',
    net_weight: '',
    volume_cbm: '',
    demurrage_days: '0',
    letter_of_credit_number: '',
    letter_of_credit_date: todayStr,
    letter_of_credit_expiry: '',
    letter_of_credit_amount: '',
    latest_shipment_date: '',
    lc_bank_account_id: '',
    clearing_agent_supplier_id: '',
    commission_agent_supplier_id: '',
    inland_transporter_supplier_id: '',
    insurer_supplier_id: '',
    insurance_policy_number: '',
    insured_value: '',
    notes: '',
    orders: [],
    documents: [],
    charges: []
  };
}

const form = ref(buildInitialForm());
const errors = ref<Record<string, string>>({});

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft: isDraftState,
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

const currentCurrencyCode = computed(() => {
  const opt = currencyOptions.value.find((c) => c.value === form.value.currency_id);
  return opt?.code || 'USD';
});

const tabOptions = computed<BaseTabItem<'details' | 'orders' | 'documents' | 'charges'>[]>(() => [
  { id: 'details', label: 'Shipment Details' },
  { id: 'orders', label: 'Linked POs', count: form.value.orders.length },
  { id: 'documents', label: 'Customs Documents', count: form.value.documents.length },
  { id: 'charges', label: 'Import Charges', count: form.value.charges.length }
]);

const totalChargesEtb = computed(() =>
  form.value.charges.reduce((sum, r) => sum + computeRowBaseAmount(r), 0)
);

// ─── DynamicSubTable Columns (3–5 Core Scanning Columns) ────────────────────
const orderColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'purchase_order_id',
    label: 'Purchase Order',
    type: 'select',
    options: importPoSelectOptions.value,
    unique: true,
    placeholder: 'Select Purchase Order',
    minWidth: '260px'
  },
  {
    key: 'po_description',
    label: 'Cargo Description',
    type: 'text',
    minWidth: '220px'
  },
  {
    key: 'po_fob_value',
    label: 'FOB Value',
    type: 'number',
    width: '150px'
  }
]);

const documentColumns: DynamicTableColumn[] = [
  {
    key: 'document_type',
    label: 'Document Type',
    type: 'select',
    options: importDocumentTypeOptions,
    unique: true,
    minWidth: '200px'
  },
  {
    key: 'reference_number',
    label: 'Reference #',
    type: 'text',
    width: '160px'
  },
  {
    key: 'is_mandatory',
    label: 'Mandatory',
    type: 'checkbox',
    align: 'center',
    width: '100px'
  },
  {
    key: 'is_original_received',
    label: 'Original',
    type: 'checkbox',
    align: 'center',
    width: '100px'
  },
  {
    key: 'review_result',
    label: 'Review',
    type: 'select',
    options: documentReviewResultOptions,
    width: '150px'
  }
];

const chargeColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'charge_type',
    label: 'Charge Type',
    type: 'select',
    options: importChargeTypeOptions,
    minWidth: '190px'
  },
  {
    key: 'description',
    label: 'Description',
    type: 'text',
    minWidth: '200px'
  },
  {
    key: 'charge_amount',
    label: 'Amount',
    type: 'number',
    width: '130px'
  },
  {
    key: 'base_amount',
    label: 'ETB Base',
    type: 'custom',
    width: '140px'
  },
  {
    key: 'status',
    label: 'Status',
    type: 'select',
    options: editableImportChargeStatusOptions,
    width: '130px'
  }
]);

function syncOrderRowMetadata() {
  let totalFob = 0;
  for (const row of form.value.orders) {
    const po = importPoCatalog.value.find(
      (p) => String(p.purchase_order_id) === String(row.purchase_order_id)
    );
    if (po) {
      row.purchase_order_number = po.purchase_order_number;
      row.po_currency_code = po.currency_code;
      if (!row.po_description) row.po_description = po.description;
      if (!Number(row.po_fob_value)) row.po_fob_value = po.fob_value;
    }
    totalFob += Number(row.po_fob_value || 0);
  }
  if (totalFob > 0) {
    form.value.goods_value_fob = String(Number(totalFob.toFixed(2)));
  }
}

function syncChargeRowCalculations() {
  for (const row of form.value.charges) {
    if (isRecoverableChargeType(String(row.charge_type || ''))) {
      row.is_recoverable = true;
      row.is_allocatable = false;
    } else if (row.is_recoverable) {
      row.is_allocatable = false;
    }
  }
}

function computeRowBaseAmount(row: Record<string, any>): number {
  const amt = Number(row.charge_amount || 0);
  const curOpt = currencyOptions.value.find((c) => c.value === String(row.currency_id));
  const code = curOpt?.code || 'ETB';
  if (code === 'ETB') return amt;
  const fx = Number(form.value.exchange_rate || 1);
  return Number((amt * (fx > 0 ? fx : 1)).toFixed(2));
}

function handleClearForm() {
  form.value = buildInitialForm();
  errors.value = {};
  clearProblems();
  isSaved.value = false;
  isDraftState.value = false;
  toast.info('Form reset to default values.');
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const next: Record<string, string> = {};
  if (!form.value.shipment_number.trim()) {
    next.shipment_number = 'Shipment number is required.';
  }
  if (!form.value.supplier_id) {
    next.supplier_id = 'Select a foreign supplier.';
  }
  if (!form.value.shipment_mode) next.shipment_mode = 'Shipment mode is required.';
  if (!form.value.payment_mode) next.payment_mode = 'Payment mode is required.';
  if (!form.value.incoterm) next.incoterm = 'Incoterm is required.';
  if (!form.value.currency_id) next.currency_id = 'Shipment currency is required.';
  if (Number(form.value.goods_value_fob || 0) <= 0) {
    next.goods_value_fob = 'Goods FOB value must be greater than zero.';
  }
  if (
    form.value.payment_mode === 'letter_of_credit' &&
    !form.value.letter_of_credit_number.trim()
  ) {
    next.letter_of_credit_number = 'LC number is required for Letter of Credit shipments.';
  }
  return next;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() =>
  fieldProblems(collectErrors(), () => {
    activeTab.value = 'details';
  })
);

// An inline error goes away once its field is fixed.
watch(
  () => collectErrors(),
  (live) => {
    Object.keys(errors.value).forEach((key) => {
      if (!live[key]) delete errors.value[key];
    });
  }
);

function validate(): boolean {
  errors.value = collectErrors();
  return checkProblems();
}

function handleSave() {
  if (!validate()) return;

  const supOpt = foreignSupplierOptions.value.find((s) => s.value === form.value.supplier_id);
  const locOpt = destinationLocationOptions.find((l) => l.value === form.value.location_id);
  const bankOpt = lcBankAccountOptions.find((b) => b.value === form.value.lc_bank_account_id);
  const clearOpt = clearingAgentOptions.find(
    (c) => c.value === form.value.clearing_agent_supplier_id
  );
  const commOpt = commissionAgentOptions.find(
    (c) => c.value === form.value.commission_agent_supplier_id
  );
  const insOpt = insurerOptions.find((i) => i.value === form.value.insurer_supplier_id);
  const transOpt = inlandTransporterOptions.find(
    (t) => t.value === form.value.inland_transporter_supplier_id
  );

  const containers = form.value.container_numbers_text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const targetId =
    isEditMode.value && existingRecord.value
      ? existingRecord.value.id
      : Math.max(0, ...importShipmentsStore.value.map((s) => s.id)) + 1;

  const mappedOrders = form.value.orders
    .filter((o) => o.purchase_order_id)
    .map((o, idx) => {
      const po = importPoCatalog.value.find(
        (p) => String(p.purchase_order_id) === String(o.purchase_order_id)
      );
      return {
        id: Number(o.id) || Date.now() + idx,
        import_shipment_id: targetId,
        purchase_order_id: Number(o.purchase_order_id),
        purchase_order_number:
          po?.purchase_order_number || o.purchase_order_number || `PO-${o.purchase_order_id}`,
        po_fob_value: Number(o.po_fob_value || 0),
        po_currency_code: po?.currency_code || currentCurrencyCode.value,
        po_description: String(o.po_description || po?.description || 'Imported Goods'),
        state: 'active' as const
      };
    });

  const mappedDocs = form.value.documents
    .filter((d) => d.document_type)
    .map((d, idx) => ({
      id: Number(d.id) || Date.now() + 100 + idx,
      reference_number: String(d.reference_number || '').trim() || null,
      issued_at: d.issued_at || null,
      expires_at: d.expires_at || null,
      received_at: d.is_original_received ? todayStr : null,
      is_mandatory: Boolean(d.is_mandatory),
      is_original_received: Boolean(d.is_original_received),
      verified_at: d.review_result === 'compliant' ? new Date().toISOString() : null,
      remarks: String(d.remarks || '').trim() || null,
      document_type: d.document_type as ImportDocumentType,
      review_result: (d.review_result || 'pending') as DocumentReviewResult,
      import_shipment_id: targetId,
      document_attachment_id: null,
      document_attachment_name: null,
      verified_by: d.review_result === 'compliant' ? 'Marta Tadesse (Procurement Director)' : null,
      state: 'active' as const
    }));

  const mappedCharges = form.value.charges
    .filter((c) => Number(c.charge_amount || 0) > 0 || String(c.description || '').trim())
    .map((c, idx) => {
      const curOpt = currencyOptions.value.find((o) => o.value === String(c.currency_id));
      const curCode = curOpt?.code || 'ETB';
      const recoverable =
        Boolean(c.is_recoverable) || isRecoverableChargeType(String(c.charge_type));
      const allocatable = recoverable ? false : Boolean(c.is_allocatable);
      const baseAmount = computeRowBaseAmount(c);
      return {
        id: Number(c.id) || Date.now() + 200 + idx,
        description: String(c.description || 'Import Charge').trim(),
        charge_amount: Number(c.charge_amount || 0),
        charge_currency_amount:
          curCode === currentCurrencyCode.value ? Number(c.charge_amount || 0) : null,
        exchange_rate: curCode === 'ETB' ? null : Number(form.value.exchange_rate || 1),
        base_amount: baseAmount,
        is_recoverable: recoverable,
        is_allocatable: allocatable,
        incurred_at: c.incurred_at || todayStr,
        reference_number: String(c.reference_number || '').trim() || null,
        charge_type: (c.charge_type || 'other') as ImportChargeType,
        allocation_basis: (c.allocation_basis || 'value') as ChargeAllocationBasis,
        import_shipment_id: targetId,
        purchase_order_id: mappedOrders.length === 1 ? mappedOrders[0].purchase_order_id : null,
        purchase_order_number:
          mappedOrders.length === 1 ? mappedOrders[0].purchase_order_number : null,
        supplier_invoice_reference_id: null,
        supplier_invoice_number: null,
        supplier_id: clearOpt ? Number(clearOpt.value) : null,
        supplier_name: clearOpt?.label || null,
        currency_id: Number(c.currency_id || 1),
        currency_code: curCode,
        tax_rate_id: null,
        tax_rate_label: null,
        landed_cost_allocation_line_id: null,
        document_attachment_id: null,
        status: (c.status || 'estimated') as ImportChargeStatus,
        state: 'active' as const
      };
    });

  const payload: ImportShipmentRecord = {
    id: targetId,
    uuid: existingRecord.value?.uuid || `imp-uuid-${targetId}`,
    shipment_number: form.value.shipment_number.trim(),
    letter_of_credit_number:
      form.value.payment_mode === 'letter_of_credit'
        ? form.value.letter_of_credit_number.trim() || null
        : null,
    letter_of_credit_date:
      form.value.payment_mode === 'letter_of_credit'
        ? form.value.letter_of_credit_date || null
        : null,
    letter_of_credit_expiry:
      form.value.payment_mode === 'letter_of_credit'
        ? form.value.letter_of_credit_expiry || null
        : null,
    letter_of_credit_amount:
      form.value.payment_mode === 'letter_of_credit' && form.value.letter_of_credit_amount
        ? Number(form.value.letter_of_credit_amount)
        : null,
    latest_shipment_date:
      form.value.payment_mode === 'letter_of_credit'
        ? form.value.latest_shipment_date || null
        : null,
    insurance_policy_number: form.value.insurance_policy_number.trim() || null,
    insured_value: form.value.insured_value ? Number(form.value.insured_value) : null,
    container_numbers: containers,
    vessel_or_flight: form.value.vessel_or_flight.trim() || null,
    port_of_loading: form.value.port_of_loading.trim() || null,
    port_of_discharge: form.value.port_of_discharge.trim() || null,
    final_destination: form.value.final_destination.trim() || null,
    shipped_at: form.value.shipped_at || null,
    estimated_arrival_at: form.value.estimated_arrival_at || null,
    actual_arrival_at: existingRecord.value?.actual_arrival_at || null,
    customs_cleared_at: existingRecord.value?.customs_cleared_at || null,
    gross_weight: form.value.gross_weight ? Number(form.value.gross_weight) : null,
    net_weight: form.value.net_weight ? Number(form.value.net_weight) : null,
    volume_cbm: form.value.volume_cbm ? Number(form.value.volume_cbm) : null,
    goods_value_fob: Number(form.value.goods_value_fob || 0),
    exchange_rate: form.value.exchange_rate ? Number(form.value.exchange_rate) : null,
    demurrage_days: Number(form.value.demurrage_days || 0),
    notes:
      String(form.value.notes || '')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim() || null,
    shipment_mode: form.value.shipment_mode,
    payment_mode: form.value.payment_mode,
    incoterm: form.value.incoterm,
    entity_id: 1,
    entity_name: 'Haleta Hospitality Group HQ',
    supplier_id: Number(form.value.supplier_id),
    supplier_name: supOpt?.label || 'Foreign Supplier',
    clearing_agent_supplier_id: clearOpt ? Number(clearOpt.value) : null,
    clearing_agent_name: clearOpt?.label || null,
    commission_agent_supplier_id: commOpt ? Number(commOpt.value) : null,
    commission_agent_name: commOpt?.label || null,
    insurer_supplier_id: insOpt ? Number(insOpt.value) : null,
    insurer_name: insOpt?.label || null,
    inland_transporter_supplier_id: transOpt ? Number(transOpt.value) : null,
    inland_transporter_name: transOpt?.label || null,
    currency_id: Number(form.value.currency_id || 2),
    currency_code: currentCurrencyCode.value,
    lc_bank_account_id: bankOpt ? Number(bankOpt.value) : null,
    lc_bank_account_name: bankOpt?.label || null,
    location_id: locOpt ? Number(locOpt.value) : null,
    location_name: locOpt?.label || null,
    landed_cost_id: existingRecord.value?.landed_cost_id || null,
    landed_cost_ref: existingRecord.value?.landed_cost_ref || null,
    document_id: existingRecord.value?.document_id || 9500 + targetId,
    document_code:
      existingRecord.value?.document_code || `DOC-IMP-${String(targetId).padStart(3, '0')}`,
    status: existingRecord.value?.status || 'planned',
    orders: mappedOrders,
    documents: mappedDocs,
    charges: mappedCharges,
    lc_amendments: existingRecord.value?.lc_amendments || [],
    approvals: existingRecord.value?.approvals || [
      {
        step_order: 1,
        step_name: 'Import Shipment Plan & LC Opening Approval',
        approver_name: 'Marta Tadesse',
        approver_role: 'Procurement Director',
        status: 'pending',
        comment: 'Pending authorization to proceed with shipment execution.'
      }
    ],
    state: existingRecord.value?.state || 'active'
  };

  if (isEditMode.value && existingRecord.value) {
    const idx = importShipmentsStore.value.findIndex((s) => s.id === existingRecord.value!.id);
    if (idx !== -1) importShipmentsStore.value[idx] = payload;
    toast.success(`Updated ${payload.shipment_number}.`);
  } else {
    importShipmentsStore.value.unshift(payload);
    toast.success(`Created import shipment ${payload.shipment_number}.`);
  }

  isSaved.value = true;
  isDraftState.value = payload.status === 'planned';
  router.push('/procurement/import-shipments');
}
</script>

<template>
  <div class="create-page">
    <!-- Transparent Top Breadcrumb & Action Bar -->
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
          @clear="handleClearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="md" @click="handleSave">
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

    <!-- Primary Rounded Capsule Tabs -->
    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="tabOptions" type="rounded" />
    </div>

    <!-- TAB 1: SHIPMENT DETAILS (3-Per-Row Grids Split Across Clean Cards + Collapsibles) -->
    <div v-show="activeTab === 'details'" class="tab-stack">
      <!-- Card 1: Core Shipment & Commercial Setup -->
      <div class="form-card">
        <div class="form-grid-3">
          <FormInput
            v-model="form.shipment_number"
            label="Shipment Number"
            :required="true"
            :error="errors.shipment_number"
            data-problem="shipment_number"
          />
          <FormSelect
            v-model="form.supplier_id"
            label="Foreign Supplier"
            :options="foreignSupplierOptions"
            placeholder="Select Supplier"
            :required="true"
            :error="errors.supplier_id"
            data-problem="supplier_id"
            :teleport="true"
          />
          <FormSelect
            v-model="form.shipment_mode"
            :error="errors.shipment_mode"
            data-problem="shipment_mode"
            label="Shipment Mode"
            :options="shipmentModeOptions"
            :required="true"
            :teleport="true"
          />

          <FormSelect
            v-model="form.payment_mode"
            :error="errors.payment_mode"
            data-problem="payment_mode"
            label="Payment Mode"
            :options="importPaymentModeOptions"
            :hint="form.payment_mode === 'letter_of_credit' ? 'Add the Letter of Credit details below.' : ''"
            hint-tone="info"
            :required="true"
            :teleport="true"
          />
          <FormSelect
            v-model="form.incoterm"
            :error="errors.incoterm"
            data-problem="incoterm"
            label="Incoterm"
            :options="incotermOptions"
            :required="true"
            :teleport="true"
          />
          <FormSelect
            v-model="form.currency_id"
            :error="errors.currency_id"
            data-problem="currency_id"
            label="Shipment Currency"
            :options="currencyOptions"
            :required="true"
            :teleport="true"
          />

          <FormInput
            v-model="form.goods_value_fob"
            label="Goods FOB Value"
            type="number"
            :required="true"
            :error="errors.goods_value_fob"
            data-problem="goods_value_fob"
          />
          <FormInput
            v-model="form.exchange_rate"
            label="Customs FX Rate (ETB per unit)"
            type="number"
          />
          <FormSelect
            v-model="form.location_id"
            label="Receiving Warehouse / Store"
            :options="destinationLocationOptions"
            placeholder="Select Warehouse"
            :teleport="true"
          />
        </div>
      </div>

      <!-- Card 2: Important Transit Corridor & Arrival Schedule -->
      <div class="form-card">
        <div class="form-grid-3">
          <FormInput
            v-model="form.port_of_loading"
            label="Port of Loading"
          />
          <FormInput
            v-model="form.port_of_discharge"
            label="Port of Discharge"
          />
          <FormInput
            v-model="form.final_destination"
            label="Final Destination / Dry Port"
          />

          <FormInput
            v-model="form.vessel_or_flight"
            :label="isAirOrCourierMode(form.shipment_mode) ? 'Flight / Airway Carrier' : 'Vessel / Voyage'"
          />
          <FormInput v-model="form.shipped_at" label="Shipped Date" type="date" />
          <FormInput v-model="form.estimated_arrival_at" label="Estimated Arrival (ETA)" type="date" />
        </div>
      </div>

      <!-- Card 3: Conditional Letter of Credit Banking Details -->
      <div v-if="form.payment_mode === 'letter_of_credit'" class="form-card">
        <div class="form-grid-3">
          <FormInput
            v-model="form.letter_of_credit_number"
            label="Letter of Credit (LC) Number"
            :required="true"
            :error="errors.letter_of_credit_number"
            data-problem="letter_of_credit_number"
          />
          <FormSelect
            v-model="form.lc_bank_account_id"
            label="Issuing Bank LC Account"
            :options="lcBankAccountOptions"
            placeholder="Select Bank Account"
            :teleport="true"
          />
          <FormInput
            v-model="form.letter_of_credit_amount"
            label="LC Amount (Shipment Currency)"
            type="number"
          />

          <FormInput v-model="form.letter_of_credit_date" label="LC Opening Date" type="date" />
          <FormInput v-model="form.letter_of_credit_expiry" label="LC Expiry Date" type="date" />
          <FormInput v-model="form.latest_shipment_date" label="Latest Shipment Date" type="date" />
        </div>
      </div>

      <!-- Optional Secondary Sections (Collapsed by Default) -->
      <BaseCollapsible title="Cargo Measurements & Containers" :default-open="false" radius="lg">
        <div class="form-grid-3">
          <FormInput
            v-model="form.container_numbers_text"
            label="Container Numbers (comma separated)"
          />
          <FormInput v-model="form.gross_weight" label="Gross Weight (kg)" type="number" />
          <FormInput v-model="form.net_weight" label="Net Weight (kg)" type="number" />
          <FormInput v-model="form.volume_cbm" label="Volume (CBM)" type="number" />
          <FormInput v-model="form.demurrage_days" label="Demurrage Days" type="number" />
        </div>
      </BaseCollapsible>

      <BaseCollapsible title="Logistics Partners & Marine Insurance" :default-open="false" radius="lg">
        <div class="form-grid-3">
          <FormSelect
            v-model="form.clearing_agent_supplier_id"
            label="Customs Clearing Agent"
            :options="clearingAgentOptions"
            placeholder="Select Clearing Agent"
            :teleport="true"
          />
          <FormSelect
            v-model="form.commission_agent_supplier_id"
            label="Commission Agent"
            :options="commissionAgentOptions"
            placeholder="Select Commission Agent"
            :teleport="true"
          />
          <FormSelect
            v-model="form.inland_transporter_supplier_id"
            label="Inland Transporter"
            :options="inlandTransporterOptions"
            placeholder="Select Transporter"
            :teleport="true"
          />
          <FormSelect
            v-model="form.insurer_supplier_id"
            label="Cargo Insurer"
            :options="insurerOptions"
            placeholder="Select Insurer"
            :teleport="true"
          />
          <FormInput
            v-model="form.insurance_policy_number"
            label="Insurance Policy Number"
          />
          <FormInput
            v-model="form.insured_value"
            label="Insured Value (Shipment Currency)"
            type="number"
          />
        </div>
      </BaseCollapsible>

      <BaseCollapsible title="Shipment Notes & Corridor Instructions" :default-open="false" radius="lg">
        <FormRichText v-model="form.notes" placeholder="" :max-length="5000" />
      </BaseCollapsible>
    </div>

    <!-- TAB 2: LINKED PURCHASE ORDERS -->
    <div v-show="activeTab === 'orders'" class="tab-stack">
      <div class="subtable-card">
        <div class="subtable-summary-bar">
          <div class="subtable-heading">
            <h2 class="subtable-title">Linked Purchase Orders</h2>
            <p class="subtable-desc">
              Foreign purchase orders carried on this shipment for proportional landed-cost allocation.
            </p>
          </div>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">FOB Total</span>
            <span class="subtable-stat-value tabular-nums">
              <MoneyValue :value="formatImportCurrency(Number(form.goods_value_fob || 0), currentCurrencyCode)" />
            </span>
          </div>
        </div>

        <DynamicSubTable
          v-model="form.orders"
          :columns="orderColumns"
          entity-name="Linked PO"

          :new-row-factory="createDefaultOrderRow"
          @update:model-value="syncOrderRowMetadata"
        >
          <template #expand-modal="{ row, onChange, getRowOptions }">
            <div class="modal-grid-2">
              <FormSelect
                :model-value="row.purchase_order_id"
                label="Purchase Order"
                :options="getRowOptions('purchase_order_id')"
                placeholder="Select Purchase Order"
                :teleport="true"
                @update:model-value="(v) => {
                  onChange('purchase_order_id', String(v || ''));
                  const po = importPoCatalog.find((p) => String(p.purchase_order_id) === String(v));
                  if (po) {
                    onChange('purchase_order_number', po.purchase_order_number);
                    onChange('po_fob_value', po.fob_value);
                    onChange('po_currency_code', po.currency_code);
                    onChange('po_description', po.description);
                  }
                }"
              />
              <FormInput
                :model-value="row.po_fob_value"
                label="FOB Value on Shipment"
                type="number"
                @update:model-value="(v) => onChange('po_fob_value', v === '' ? 0 : Number(v))"
              />
              <div class="span-2">
                <FormInput
                  :model-value="row.po_description"
                  label="Cargo / Line Description"
                  @update:model-value="(v) => onChange('po_description', String(v))"
                />
              </div>
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>

    <!-- TAB 3: CUSTOMS DOCUMENTS -->
    <div v-show="activeTab === 'documents'" class="tab-stack">
      <div class="subtable-card">
        <div class="subtable-summary-bar">
          <div class="subtable-heading">
            <h2 class="subtable-title">Customs &amp; Compliance Documents</h2>
            <p class="subtable-desc">
              Mandatory originals must be verified compliant before customs clearance.
            </p>
          </div>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Documents</span>
            <span class="subtable-stat-value tabular-nums">
              {{ form.documents.length }}
            </span>
          </div>
        </div>

        <DynamicSubTable
          v-model="form.documents"
          :columns="documentColumns"
          entity-name="Document"

          :new-row-factory="createDefaultDocumentRow"
        >
          <template #expand-modal="{ row, onChange, getRowOptions }">
            <div class="modal-grid-2">
              <FormSelect
                :model-value="row.document_type"
                label="Document Type"
                :options="getRowOptions('document_type')"
                :teleport="true"
                @update:model-value="(v) => onChange('document_type', String(v || 'bank_permit'))"
              />
              <FormInput
                :model-value="row.reference_number"
                label="Document Reference #"
                @update:model-value="(v) => onChange('reference_number', String(v))"
              />
              <FormInput
                :model-value="row.issued_at"
                label="Issued Date"
                type="date"
                @update:model-value="(v) => onChange('issued_at', String(v))"
              />
              <FormInput
                :model-value="row.expires_at"
                label="Expiry Date"
                type="date"
                @update:model-value="(v) => onChange('expires_at', String(v))"
              />
              <FormSelect
                :model-value="row.review_result"
                label="Review Status"
                :options="documentReviewResultOptions"
                :teleport="true"
                @update:model-value="(v) => onChange('review_result', String(v || 'pending'))"
              />
              <div class="checkbox-pair-field">
                <FormCheckbox
                  :model-value="Boolean(row.is_mandatory)"
                  label="Mandatory for Customs"
                  description="Required before shipment customs clearance can be finalized."
                  @update:model-value="(v) => onChange('is_mandatory', Boolean(v))"
                />
                <FormCheckbox
                  :model-value="Boolean(row.is_original_received)"
                  label="Original Received"
                  description="Confirm the stamped hard-copy document has been received."
                  @update:model-value="(v) => onChange('is_original_received', Boolean(v))"
                />
              </div>
              <div class="span-2">
                <FormTextarea
                  :model-value="row.remarks"
                  label="Remarks"
                  :rows="2"
                  @update:model-value="(v) => onChange('remarks', String(v))"
                />
              </div>
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>

    <!-- TAB 4: IMPORT CHARGES -->
    <div v-show="activeTab === 'charges'" class="tab-stack">
      <div class="subtable-card">
        <div class="subtable-summary-bar">
          <div class="subtable-heading">
            <h2 class="subtable-title">Import &amp; Landed-Cost Charges</h2>
            <p class="subtable-desc">
              Freight, duties, port handling, and recoverable import VAT excluded from stock capitalization.
            </p>
          </div>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Total Charges</span>
            <span class="subtable-stat-value tabular-nums">
              <MoneyValue :value="formatImportCurrency(totalChargesEtb, 'ETB')" />
            </span>
          </div>
        </div>

        <DynamicSubTable
          v-model="form.charges"
          :columns="chargeColumns"
          entity-name="Import Charge"

          :new-row-factory="createDefaultChargeRow"
          @update:model-value="syncChargeRowCalculations"
        >
          <template #cell-base_amount="{ row }">
            <span class="tabular-nums cell-secondary-num">
              <MoneyValue :value="formatImportCurrency(computeRowBaseAmount(row), 'ETB')" />
            </span>
          </template>

          <template #expand-modal="{ row, onChange }">
            <div class="modal-grid-2">
              <FormSelect
                :model-value="row.charge_type"
                label="Charge Type"
                :options="importChargeTypeOptions"
                :teleport="true"
                @update:model-value="(v) => {
                  const ct = String(v || 'other');
                  onChange('charge_type', ct);
                  if (isRecoverableChargeType(ct)) {
                    onChange('is_recoverable', true);
                    onChange('is_allocatable', false);
                  }
                }"
              />
              <FormInput
                :model-value="row.description"
                label="Description"
                @update:model-value="(v) => onChange('description', String(v))"
              />
              <FormInput
                :model-value="row.charge_amount"
                label="Charge Amount"
                type="number"
                @update:model-value="(v) => onChange('charge_amount', v === '' ? 0 : Number(v))"
              />
              <FormSelect
                :model-value="row.currency_id"
                label="Currency"
                :options="currencyOptions"
                :teleport="true"
                @update:model-value="(v) => onChange('currency_id', String(v || '1'))"
              />
              <FormSelect
                :model-value="row.allocation_basis"
                label="Allocation Basis"
                :options="chargeAllocationBasisOptions"
                :teleport="true"
                @update:model-value="(v) => onChange('allocation_basis', String(v || 'value'))"
              />
              <FormSelect
                :model-value="row.status"
                label="Charge Status"
                :options="editableImportChargeStatusOptions"
                :teleport="true"
                @update:model-value="(v) => onChange('status', String(v || 'estimated'))"
              />
              <FormInput
                :model-value="row.incurred_at"
                label="Incurred Date"
                type="date"
                @update:model-value="(v) => onChange('incurred_at', String(v))"
              />
              <FormInput
                :model-value="row.reference_number"
                label="Reference / Assessment #"
                @update:model-value="(v) => onChange('reference_number', String(v))"
              />
              <div class="span-2 checkbox-pair-field">
                <FormCheckbox
                  :model-value="Boolean(row.is_recoverable)"
                  label="Recoverable Import VAT"
                  description="Posted as recoverable input tax and excluded from capitalized stock cost."
                  :disabled="isRecoverableChargeType(String(row.charge_type || ''))"
                  @update:model-value="(v) => {
                    onChange('is_recoverable', Boolean(v));
                    if (v) onChange('is_allocatable', false);
                  }"
                />
                <FormCheckbox
                  :model-value="Boolean(row.is_allocatable)"
                  label="Allocatable to Stock Landed Cost"
                  description="Prorate this charge across received shipment items on stock capitalization."
                  :disabled="Boolean(row.is_recoverable) || isRecoverableChargeType(String(row.charge_type || ''))"
                  @update:model-value="(v) => onChange('is_allocatable', Boolean(v))"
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

.tab-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-card,
.subtable-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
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

.checkbox-pair-field {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 20px;
  padding-top: 8px;
}

.cell-secondary-num {
  display: inline-flex;
  align-items: center;
  padding: 0 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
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
