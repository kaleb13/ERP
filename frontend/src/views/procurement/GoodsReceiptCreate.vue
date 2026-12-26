<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { FileText, List, MoreVertical, Save } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormFileUpload from '../../components/common/forms/FormFileUpload.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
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
import {
  computeDaysVariance,
  evaluateReceiptTolerance,
  findImportShipmentForPo,
  findMatchingReceiptToleranceRule,
  getDeliveryNoticeById,
  getEligibleDeliveryNoticeOptions,
  getImportShipmentById,
  getImportShipmentOptionsForPo,
  getPurchaseOrderById,
  getReceivableGoodsPoOptions,
  getReceivingStaffById,
  goodsReceiptsStore,
  nowDateTimeLocal,
  quarantineLocationOptions,
  receivingStaffOptions,
  rejectionReasonOptions,
  storeLocationOptions,
  stripRichHtml,
  toDateTimeLocalInput,
  type DocumentFileEntry,
  type GoodsReceiptLineRecord,
  type GoodsReceiptRecord,
  type GoodsReceiptStatus,
  type ReceiptRejectionReason
} from './goodsReceiptData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editingId = computed(() => (route.params.id ? Number(route.params.id) : null));
const existingReceipt = computed(() =>
  editingId.value ? goodsReceiptsStore.value.find((r) => r.id === editingId.value) ?? null : null
);
const isEditMode = computed(() => Boolean(existingReceipt.value));
const isLockedReceipt = computed(() =>
  Boolean(existingReceipt.value && existingReceipt.value.status !== 'draft')
);

const isSaved = ref(Boolean(existingReceipt.value));
const isDraftState = ref(Boolean(existingReceipt.value && existingReceipt.value.status === 'draft'));
const activeTab = ref<'details' | 'lines'>('details');
const docsOpen = ref(false);
const notesOpen = ref(false);
const uploadedFiles = ref<DocumentFileEntry[]>([]);
const fieldErrors = ref<Record<string, string>>({});

interface ReceiptFormLine {
  id: number;
  purchase_order_line_id: string;
  po_line_description: string;
  sku: string;
  ordered_quantity: number;
  remaining_po_balance: number;
  announced_quantity: number | null;
  measurement_id: number | null;
  unit: string;
  stock_measurement_id: number | null;
  stock_unit: string;
  conversion_factor: number;
  delivered_quantity: number;
  received_quantity: number;
  accepted_quantity: number;
  quarantined_quantity: number;
  rejected_quantity: number;
  variance_display: string;
  unit_price: number;
  rejection_reason_lookup_value_id: string;
  rejection_reason: string;
  quarantine_location_id: string;
  delivery_schedule_id: string;
  delivery_notice_line_id: number | null;
  location_id: string;
  batch_number: string;
  manufacture_date: string;
  expiry_date: string;
  serial_numbers_text: string;
  storage_note: string;
}

const form = reactive({
  entity_name: 'Haleta Hospitality Group — Main Hotel',
  delivery_notice_id: '',
  purchase_order_id: '',
  location_id: '',
  received_at: nowDateTimeLocal(),
  received_by: '',
  supplier_delivery_note: '',
  supplier_delivery_date: '',
  import_shipment_id: '',
  waybill_number: '',
  vehicle_plate: '',
  driver_name: '',
  tolerance_exception_note: '',
  notes: ''
});

const formatLineVariance = (refQty: number, recQty: number): string => {
  const diff = Number(recQty || 0) - Number(refQty || 0);
  if (diff === 0) return '0';
  return diff > 0 ? `+${diff}` : String(diff);
};

const makeEmptyLineRow = (): ReceiptFormLine => ({
  id: Date.now() + Math.floor(Math.random() * 1000),
  purchase_order_line_id: '',
  po_line_description: '',
  sku: '',
  ordered_quantity: 0,
  remaining_po_balance: 0,
  announced_quantity: null,
  measurement_id: null,
  unit: 'pcs',
  stock_measurement_id: null,
  stock_unit: 'pcs',
  conversion_factor: 1,
  delivered_quantity: 0,
  received_quantity: 0,
  accepted_quantity: 0,
  quarantined_quantity: 0,
  rejected_quantity: 0,
  variance_display: '0',
  unit_price: 0,
  rejection_reason_lookup_value_id: '',
  rejection_reason: '',
  quarantine_location_id: '',
  delivery_schedule_id: '',
  delivery_notice_line_id: null,
  location_id: form.location_id || '',
  batch_number: '',
  manufacture_date: '',
  expiry_date: '',
  serial_numbers_text: '',
  storage_note: ''
});

const linesList = ref<ReceiptFormLine[]>([]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Goods Receipts', to: '/procurement/receipts' },
  {
    label: isEditMode.value
      ? `Edit ${existingReceipt.value?.receipt_number ?? ''}`
      : 'Create Goods Receipt'
  }
]);

const createTabs = computed<BaseTabItem<'details' | 'lines'>[]>(() => [
  { id: 'details', label: 'Receipt Details', icon: FileText },
  { id: 'lines', label: 'Receipt Lines', icon: List, count: linesList.value.length }
]);

// ─── Linked Options & Live Tolerance Engine ───────────────────────────────────
const isDeliveryNoticeSelected = computed(() => Boolean(form.delivery_notice_id));

const selectedNotice = computed(() =>
  form.delivery_notice_id ? getDeliveryNoticeById(form.delivery_notice_id) : null
);

const selectedPO = computed(() =>
  form.purchase_order_id ? getPurchaseOrderById(Number(form.purchase_order_id)) : null
);

const deliveryNoticeOptions = computed(() =>
  getEligibleDeliveryNoticeOptions({
    purchaseOrderId: form.purchase_order_id && !form.delivery_notice_id ? Number(form.purchase_order_id) : null,
    includeNoticeId: existingReceipt.value?.delivery_notice_id ?? null,
    filterByPo: Boolean(form.purchase_order_id && !form.delivery_notice_id)
  })
);

const poOptions = computed(() =>
  getReceivableGoodsPoOptions(
    existingReceipt.value?.purchase_order_id ?? selectedNotice.value?.purchase_order_id ?? null
  )
);

const importShipmentOptions = computed(() =>
  getImportShipmentOptionsForPo(selectedPO.value?.id ?? null)
);

const showImportShipmentField = computed(
  () => selectedPO.value?.origin === 'foreign' || Boolean(form.import_shipment_id)
);

const poLineOptions = computed(() => {
  const po = selectedPO.value;
  if (!po) return [];
  return po.lines.map((pl) => ({
    value: String(pl.id),
    label: `${pl.description} (${pl.ordered_quantity} ${pl.measurement_unit || 'pcs'})`
  }));
});

const deliveryScheduleOptions = computed(() => {
  const schedules = selectedPO.value?.delivery_schedules || [];
  return [
    { value: '', label: 'None (Unscheduled)' },
    ...schedules.map((ds) => ({
      value: String(ds.id),
      label: `Instalment #${ds.instalment_number} — ${ds.scheduled_date}`
    }))
  ];
});

const computedDaysVariance = computed(() =>
  computeDaysVariance(form.received_at, selectedPO.value?.expected_delivery_date ?? null)
);

const daysVarianceDisplay = computed(() => {
  const d = computedDaysVariance.value;
  if (!selectedPO.value?.expected_delivery_date) return '—';
  if (d === 0) return '0 days (On time)';
  return d > 0 ? `+${d} day(s) late` : `${Math.abs(d)} day(s) early`;
});

const evaluateDraftLine = (row: ReceiptFormLine) => {
  const po = selectedPO.value;
  const poLine = po?.lines.find((pl) => String(pl.id) === String(row.purchase_order_line_id));
  const rule = findMatchingReceiptToleranceRule(
    po?.procurement_category_id ?? null,
    po?.supplier_id ?? null,
    poLine?.product_id ?? null
  );
  const baseQty = Number(row.ordered_quantity || row.delivered_quantity || 0);
  return evaluateReceiptTolerance(rule, baseQty, Number(row.received_quantity || 0), computedDaysVariance.value);
};

const outOfToleranceLines = computed(() =>
  linesList.value.filter((l) => l.purchase_order_line_id && evaluateDraftLine(l).isOutOfTolerance)
);

const hasOutOfTolerance = computed(() => outOfToleranceLines.value.length > 0);
const hasBlockedTolerance = computed(() =>
  outOfToleranceLines.value.some((l) => evaluateDraftLine(l).isBlocked)
);

// ─── Bi-Directional Hydration (Delivery Notice <-> PO) ────────────────────────
const isHydrating = ref(false);

const buildLinesFromPO = (poId: number) => {
  const po = getPurchaseOrderById(poId);
  if (!po || po.lines.length === 0) {
    linesList.value = [];
    return;
  }
  linesList.value = po.lines.map((pl, idx) => {
    const remaining = Math.max(0, Number(pl.ordered_quantity || 0) - Number(pl.received_quantity || 0));
    const defaultQty = remaining > 0 ? remaining : Number(pl.ordered_quantity || 0);
    return {
      id: Date.now() + idx,
      purchase_order_line_id: String(pl.id),
      po_line_description: pl.description,
      sku: pl.product_id ? `PRD-${pl.product_id}` : `PO-L${pl.line_number}`,
      ordered_quantity: Number(pl.ordered_quantity || 0),
      remaining_po_balance: remaining,
      announced_quantity: null,
      measurement_id: pl.measurement_id ?? null,
      unit: pl.measurement_unit || 'pcs',
      stock_measurement_id: pl.stock_measurement_id ?? pl.measurement_id ?? null,
      stock_unit: pl.stock_measurement_unit || pl.measurement_unit || 'pcs',
      conversion_factor: Number(pl.conversion_factor || 1),
      delivered_quantity: defaultQty,
      received_quantity: defaultQty,
      accepted_quantity: po.requires_inspection ? 0 : defaultQty,
      quarantined_quantity: po.requires_inspection ? defaultQty : 0,
      rejected_quantity: 0,
      variance_display: '0',
      unit_price: Number(pl.unit_price || 0),
      rejection_reason_lookup_value_id: '',
      rejection_reason: '',
      quarantine_location_id: '',
      delivery_schedule_id: '',
      delivery_notice_line_id: null,
      location_id: po.delivery_location_id ? String(po.delivery_location_id) : form.location_id,
      batch_number: '',
      manufacture_date: '',
      expiry_date: '',
      serial_numbers_text: '',
      storage_note: ''
    };
  });
};

const hydrateFromPO = (poIdStr: string) => {
  if (!poIdStr) {
    form.location_id = '';
    form.import_shipment_id = '';
    linesList.value = [];
    return;
  }
  const po = getPurchaseOrderById(Number(poIdStr));
  if (!po) return;
  if (po.delivery_location_id) form.location_id = String(po.delivery_location_id);
  const shipment = po.origin === 'foreign' ? findImportShipmentForPo(po.id) : null;
  form.import_shipment_id = shipment ? String(shipment.id) : '';
  buildLinesFromPO(po.id);
};

const hydrateFromDeliveryNotice = (noticeIdStr: string, silent = false) => {
  const notice = getDeliveryNoticeById(noticeIdStr);
  if (!notice) return;
  isHydrating.value = true;
  try {
    const po = getPurchaseOrderById(notice.purchase_order_id);
    const poShipment = po?.origin === 'foreign' ? findImportShipmentForPo(po.id) : null;
    const shipmentId = notice.import_shipment_id ?? poShipment?.id ?? null;

    form.delivery_notice_id = String(notice.id);
    form.purchase_order_id = String(notice.purchase_order_id);
    form.import_shipment_id = shipmentId ? String(shipmentId) : '';
    form.location_id = String(notice.location_id);
    form.received_by = notice.receiving_officer_employee_id
      ? String(notice.receiving_officer_employee_id)
      : '91';
    form.supplier_delivery_note = notice.supplier_notice_number || '';
    form.supplier_delivery_date = notice.dispatched_at ? notice.dispatched_at.slice(0, 10) : '';
    form.waybill_number = notice.waybill_number || '';
    form.vehicle_plate = notice.vehicle_plate || '';
    form.driver_name = notice.driver_name || '';
    form.received_at = nowDateTimeLocal();
    form.notes = notice.notes || '';

    const noticeLines = notice.lines || [];
    if (noticeLines.length > 0) {
      linesList.value = noticeLines.map((l, idx) => {
        const poLine =
          po?.lines.find((pl) => pl.id === l.purchase_order_line_id) ?? po?.lines[idx];
        const orderedQty = Number(poLine?.ordered_quantity || l.announced_quantity || 0);
        const remaining = poLine
          ? Math.max(0, Number(poLine.ordered_quantity || 0) - Number(poLine.received_quantity || 0))
          : orderedQty;
        const announced = Number(l.announced_quantity || 0);
        return {
          id: Date.now() + idx,
          purchase_order_line_id: String(poLine?.id ?? l.purchase_order_line_id),
          po_line_description: poLine?.description || l.po_line_description || `PO Line #${l.purchase_order_line_id}`,
          sku: poLine?.product_id ? `PRD-${poLine.product_id}` : '',
          ordered_quantity: orderedQty,
          remaining_po_balance: remaining,
          announced_quantity: announced,
          measurement_id: poLine?.measurement_id ?? null,
          unit: poLine?.measurement_unit || l.unit || 'pcs',
          stock_measurement_id: poLine?.stock_measurement_id ?? poLine?.measurement_id ?? null,
          stock_unit: poLine?.stock_measurement_unit || poLine?.measurement_unit || l.unit || 'pcs',
          conversion_factor: Number(poLine?.conversion_factor || 1),
          delivered_quantity: announced,
          received_quantity: announced,
          accepted_quantity: po?.requires_inspection ? 0 : announced,
          quarantined_quantity: po?.requires_inspection ? announced : 0,
          rejected_quantity: 0,
          variance_display: '0',
          unit_price: Number(poLine?.unit_price || 0),
          rejection_reason_lookup_value_id: '',
          rejection_reason: '',
          quarantine_location_id: '',
          delivery_schedule_id: l.delivery_schedule_id ? String(l.delivery_schedule_id) : '',
          delivery_notice_line_id: l.id,
          location_id: String(notice.location_id),
          batch_number: l.batch_number || '',
          manufacture_date: '',
          expiry_date: l.expiry_date || '',
          serial_numbers_text: '',
          storage_note: ''
        };
      });
    } else if (po) {
      buildLinesFromPO(po.id);
    }

    if (!silent) {
      toast.info(`Loaded ${notice.notice_number} logistics and ${noticeLines.length} line(s).`);
    }
  } finally {
    isHydrating.value = false;
  }
};

const clearDeliveryNoticeSelection = () => {
  isHydrating.value = true;
  try {
    form.supplier_delivery_note = '';
    form.supplier_delivery_date = '';
    form.waybill_number = '';
    form.vehicle_plate = '';
    form.driver_name = '';
    form.received_by = '';
    form.notes = '';
    if (form.purchase_order_id) {
      hydrateFromPO(form.purchase_order_id);
    } else {
      form.location_id = '';
      form.import_shipment_id = '';
      linesList.value = [];
    }
  } finally {
    isHydrating.value = false;
  }
};

// Initial Hydration (Edit Mode or Deep-Link Query)
if (existingReceipt.value) {
  isHydrating.value = true;
  const r = existingReceipt.value;
  const linkedDn = r.delivery_notice_id ? getDeliveryNoticeById(r.delivery_notice_id) : null;
  const po = getPurchaseOrderById(r.purchase_order_id);
  form.delivery_notice_id = r.delivery_notice_id ? String(r.delivery_notice_id) : '';
  form.purchase_order_id = String(r.purchase_order_id);
  form.location_id = String(r.location_id);
  form.received_at = r.received_at ? toDateTimeLocalInput(r.received_at) : nowDateTimeLocal();
  form.received_by = r.received_by ? String(r.received_by) : '';
  form.supplier_delivery_note = r.supplier_delivery_note || '';
  form.supplier_delivery_date = r.supplier_delivery_date ? r.supplier_delivery_date.slice(0, 10) : '';
  form.import_shipment_id = r.import_shipment_id ? String(r.import_shipment_id) : '';
  form.waybill_number = r.waybill_number || '';
  form.vehicle_plate = r.vehicle_plate || '';
  form.driver_name = r.driver_name || '';
  form.tolerance_exception_note = r.tolerance_exception_note || '';
  form.notes = r.notes || '';
  uploadedFiles.value = r.document_files ? r.document_files.map((f) => ({ ...f })) : [];
  if (r.lines.length > 0) {
    linesList.value = r.lines.map((l) => {
      const poLine = po?.lines.find((pl) => pl.id === l.purchase_order_line_id);
      const dnLine = linkedDn?.lines?.find(
        (dl) => dl.id === l.delivery_notice_line_id || dl.purchase_order_line_id === l.purchase_order_line_id
      );
      const remaining = poLine
        ? Math.max(0, Number(poLine.ordered_quantity || 0) - Number(poLine.received_quantity || 0))
        : 0;
      const announced = dnLine ? Number(dnLine.announced_quantity || 0) : null;
      const refQty = announced ?? Number(l.delivered_quantity || 0);
      return {
        id: l.id,
        purchase_order_line_id: String(l.purchase_order_line_id),
        po_line_description: l.po_line_description,
        sku: l.sku || '',
        ordered_quantity: Number(l.ordered_quantity || l.delivered_quantity || 0),
        remaining_po_balance: remaining,
        announced_quantity: announced,
        measurement_id: l.measurement_id ?? null,
        unit: l.unit,
        stock_measurement_id: l.stock_measurement_id ?? l.measurement_id ?? null,
        stock_unit: l.stock_unit || l.unit,
        conversion_factor: Number(l.conversion_factor || 1),
        delivered_quantity: Number(l.delivered_quantity || 0),
        received_quantity: Number(l.received_quantity || 0),
        accepted_quantity: Number(l.accepted_quantity || 0),
        quarantined_quantity: Number(l.quarantined_quantity || 0),
        rejected_quantity: Number(l.rejected_quantity || 0),
        variance_display: formatLineVariance(refQty, Number(l.received_quantity || 0)),
        unit_price: Number(l.unit_price || 0),
        rejection_reason_lookup_value_id: l.rejection_reason_lookup_value_id || '',
        rejection_reason: l.rejection_reason || '',
        quarantine_location_id: l.quarantine_location_id ? String(l.quarantine_location_id) : '',
        delivery_schedule_id: l.delivery_schedule_id ? String(l.delivery_schedule_id) : '',
        delivery_notice_line_id: l.delivery_notice_line_id ?? null,
        location_id: String(l.location_id || r.location_id || ''),
        batch_number: l.batch_number || '',
        manufacture_date: l.manufacture_date || '',
        expiry_date: l.expiry_date || '',
        serial_numbers_text: (l.serial_numbers || []).join(', '),
        storage_note: l.storage_note || ''
      };
    });
  }
  isHydrating.value = false;
} else if (route.query.deliveryNoticeId || route.query.noticeId) {
  hydrateFromDeliveryNotice(String(route.query.deliveryNoticeId || route.query.noticeId), true);
} else if (route.query.poId) {
  isHydrating.value = true;
  form.purchase_order_id = String(route.query.poId);
  hydrateFromPO(String(route.query.poId));
  isHydrating.value = false;
}

watch(
  () => form.delivery_notice_id,
  (val, prev) => {
    if (isHydrating.value || val === prev) return;
    if (!val) {
      clearDeliveryNoticeSelection();
      return;
    }
    hydrateFromDeliveryNotice(val);
  }
);

watch(
  () => form.purchase_order_id,
  (val, prev) => {
    if (isHydrating.value || val === prev) return;
    if (form.delivery_notice_id) {
      const linked = getDeliveryNoticeById(form.delivery_notice_id);
      if (linked && String(linked.purchase_order_id) === val) return;
    }
    hydrateFromPO(val);
  }
);

watch(
  linesList,
  (rows) => {
    const poLines = selectedPO.value?.lines || [];
    rows.forEach((row) => {
      if (Number(row.rejected_quantity || 0) <= 0) {
        if (row.rejection_reason_lookup_value_id) row.rejection_reason_lookup_value_id = '';
        if (row.rejection_reason) row.rejection_reason = '';
      }
      if (Number(row.quarantined_quantity || 0) <= 0 && row.quarantine_location_id) {
        row.quarantine_location_id = '';
      }
      const refQty =
        isDeliveryNoticeSelected.value && row.announced_quantity !== null
          ? row.announced_quantity
          : row.delivered_quantity;
      const nextVar = formatLineVariance(refQty, row.received_quantity);
      if (row.variance_display !== nextVar) row.variance_display = nextVar;

      if (!row.purchase_order_line_id) return;
      const pl = poLines.find((x) => String(x.id) === String(row.purchase_order_line_id));
      if (pl && (row.po_line_description !== pl.description || row.unit !== (pl.measurement_unit || 'pcs'))) {
        row.po_line_description = pl.description;
        row.sku = pl.product_id ? `PRD-${pl.product_id}` : `PO-L${pl.line_number}`;
        row.ordered_quantity = Number(pl.ordered_quantity || 0);
        row.remaining_po_balance = Math.max(
          0,
          Number(pl.ordered_quantity || 0) - Number(pl.received_quantity || 0)
        );
        row.measurement_id = pl.measurement_id ?? null;
        row.unit = pl.measurement_unit || 'pcs';
        row.stock_measurement_id = pl.stock_measurement_id ?? pl.measurement_id ?? null;
        row.stock_unit = pl.stock_measurement_unit || pl.measurement_unit || 'pcs';
        row.conversion_factor = Number(pl.conversion_factor || 1);
        row.unit_price = Number(pl.unit_price || 0);
      }
    });
  },
  { deep: true }
);

watch([form, linesList, uploadedFiles], () => {
  if (!isHydrating.value) isSaved.value = false;
}, { deep: true });

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft: isDraftState,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    linesList: linesList.value,
    uploadedFiles: uploadedFiles.value
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    linesList.value = snap.linesList;
    uploadedFiles.value = snap.uploadedFiles;
  },
  onAfterUndo: () => {
    fieldErrors.value = {};
  }
});
captureBaseline();

// ─── 5 Scanning Columns in DynamicSubTable (+ #expand-modal for Secondary Fields) ───
const lineColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'purchase_order_line_id',
    label: 'PO Line',
    type: 'select',
    options: poLineOptions.value,
    unique: true,
    placeholder: 'Select PO Line',
    disabled: isLockedReceipt.value || isDeliveryNoticeSelected.value,
    minWidth: '220px'
  },
  isDeliveryNoticeSelected.value
    ? {
        key: 'announced_quantity',
        label: 'Announced Qty',
        type: 'readonly',
        width: '125px'
      }
    : {
        key: 'delivered_quantity',
        label: 'Delivered Qty',
        type: 'number',
        min: 0,
        disabled: isLockedReceipt.value,
        width: '125px'
      },
  {
    key: 'received_quantity',
    label: 'Received Qty',
    type: 'number',
    min: 0,
    disabled: isLockedReceipt.value,
    width: '125px'
  },
  {
    key: 'accepted_quantity',
    label: 'Accepted Qty',
    type: 'number',
    min: 0,
    disabled: isLockedReceipt.value,
    width: '125px'
  },
  // A rejected or quarantined quantity brings its own columns, because it needs a reason or a place
  ...(linesList.value.some((l) => Number(l.rejected_quantity || 0) > 0)
    ? [
        {
          key: 'rejected_quantity',
          label: 'Rejected Qty',
          type: 'number' as const,
          min: 0,
          disabled: isLockedReceipt.value,
          width: '130px'
        },
        {
          key: 'rejection_reason_lookup_value_id',
          label: 'Rejection Reason',
          type: 'select' as const,
          options: rejectionReasonOptions,
          placeholder: 'Select Reason',
          disabled: (row: Record<string, any>) => isLockedReceipt.value || !(Number(row.rejected_quantity || 0) > 0),
          minWidth: '190px'
        }
      ]
    : []),
  ...(linesList.value.some((l) => Number(l.quarantined_quantity || 0) > 0)
    ? [
        {
          key: 'quarantined_quantity',
          label: 'Quarantined Qty',
          type: 'number' as const,
          min: 0,
          disabled: isLockedReceipt.value,
          width: '130px'
        },
        {
          key: 'quarantine_location_id',
          label: 'Quarantine Location',
          type: 'select' as const,
          options: quarantineLocationOptions,
          placeholder: 'Select Location',
          disabled: (row: Record<string, any>) => isLockedReceipt.value || !(Number(row.quarantined_quantity || 0) > 0),
          minWidth: '190px'
        }
      ]
    : []),
  {
    key: 'variance_display',
    label: 'Variance',
    type: 'readonly',
    width: '100px'
  }
]);

// ─── Top Bar Actions, Validation & Save ───────────────────────────────────────
const topMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    disabled: isLockedReceipt.value,
    onClick: () => handleSave('draft')
  }
]);

const handleClearForm = () => {
  if (isLockedReceipt.value) return;
  isHydrating.value = true;
  form.delivery_notice_id = '';
  form.purchase_order_id = '';
  form.location_id = '';
  form.received_at = nowDateTimeLocal();
  form.received_by = '';
  form.supplier_delivery_note = '';
  form.supplier_delivery_date = '';
  form.import_shipment_id = '';
  form.waybill_number = '';
  form.vehicle_plate = '';
  form.driver_name = '';
  form.tolerance_exception_note = '';
  form.notes = '';
  fieldErrors.value = {};
  clearProblems();
  linesList.value = [];
  uploadedFiles.value = [];
  isSaved.value = false;
  isHydrating.value = false;
  toast.info('Goods receipt form cleared.');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (asDraft: boolean): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!form.purchase_order_id) errors.purchase_order_id = 'Select a purchase order.';
  if (!form.location_id) errors.location_id = 'Select a receiving store.';
  if (!form.received_at) errors.received_at = 'Received date & time is required.';
  if (!asDraft && !form.received_by) errors.received_by = 'Receiving officer is required.';

  if (
    !asDraft &&
    hasOutOfTolerance.value &&
    !stripRichHtml(form.tolerance_exception_note)
  ) {
    errors.tolerance_exception_note =
      'Enter a tolerance exception note before recording an out-of-tolerance receipt.';
  }
  return errors;
};

const goToLine = (index: number, key?: string) => () => {
  activeTab.value = 'lines';
  focusProblemTarget(...rowTargets('lines', index, key));
};

const collectProblems = (asDraft: boolean): ChecklistProblem[] => {
  const problems = fieldProblems(collectErrors(asDraft), () => {
    activeTab.value = 'details';
  });

  if (linesList.value.length === 0) {
    problems.push({ id: 'lines', text: 'Add at least one receipt line.', go: goToLine(0) });
  }
  linesList.value.forEach((l, idx) => {
    const add = (field: string, text: string, go: () => void) =>
      problems.push({ id: `line-${l.id}-${field}`, text: `Line ${idx + 1}: ${text}`, go });
    const rec = Number(l.received_quantity || 0);
    const acc = Number(l.accepted_quantity || 0);
    const quar = Number(l.quarantined_quantity || 0);
    const rej = Number(l.rejected_quantity || 0);
    if (!l.purchase_order_line_id) {
      add('po-line', 'select a PO line.', goToLine(idx, 'purchase_order_line_id'));
    }
    if (acc + quar + rej > rec) {
      add(
        'split',
        `accepted, quarantined and rejected together cannot exceed received (${rec}).`,
        goToLine(idx, 'accepted_quantity')
      );
    }
    if (!asDraft && quar > 0 && !l.quarantine_location_id) {
      add('quarantine', 'select a quarantine location.', goToLine(idx, 'quarantine_location_id'));
    }
    if (rej > 0 && !l.rejection_reason_lookup_value_id) {
      add('rejection', 'select a rejection reason.', goToLine(idx, 'rejection_reason_lookup_value_id'));
    }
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

// An inline error goes away once its field is fixed.
watch(
  () => collectErrors(problemsAsDraft.value),
  (live) => {
    Object.keys(fieldErrors.value).forEach((key) => {
      if (!live[key]) delete fieldErrors.value[key];
    });
  }
);

const validateForm = (asDraft: boolean): boolean => {
  fieldErrors.value = collectErrors(asDraft);
  return checkProblems(asDraft);
};

const handleSave = (requestedStatus: 'draft' | 'received') => {
  if (isLockedReceipt.value) {
    toast.error('Non-draft goods receipts cannot be edited here.');
    return;
  }
  if (!validateForm(requestedStatus === 'draft')) return;
  const po = selectedPO.value;
  if (!po) return;

  const finalStatus: GoodsReceiptStatus =
    requestedStatus === 'draft'
      ? 'draft'
      : po.requires_inspection
        ? 'pending_inspection'
        : 'received';

  const locLabel =
    storeLocationOptions.find((l) => l.value === form.location_id)?.label ||
    po.delivery_location_name ||
    'Main Store 40';
  const linkedNotice = form.delivery_notice_id ? getDeliveryNoticeById(form.delivery_notice_id) : null;
  const staff = getReceivingStaffById(form.received_by);
  const receivedById = staff?.id ?? 91;
  const receivedByName = staff?.name ?? 'Meseret Tadesse';
  const shipment = form.import_shipment_id
    ? getImportShipmentById(Number(form.import_shipment_id))
    : null;

  const nextId = existingReceipt.value
    ? existingReceipt.value.id
    : Math.max(9970, ...goodsReceiptsStore.value.map((r) => r.id)) + 1;
  const receiptNumber = existingReceipt.value
    ? existingReceipt.value.receipt_number
    : `GRN-${nextId}`;

  const builtLines: GoodsReceiptLineRecord[] = linesList.value.map((l, idx) => {
    const rec = Number(l.received_quantity || 0);
    const rej = Number(l.rejected_quantity || 0);
    const acc = Number(l.accepted_quantity || 0);
    let quar = Number(l.quarantined_quantity || 0);
    if (finalStatus === 'pending_inspection' && quar === 0 && acc === 0 && rec > rej) {
      quar = rec - rej;
    }
    const evalRes = evaluateDraftLine(l);
    const lineLocId = l.location_id ? Number(l.location_id) : Number(form.location_id);
    const lineLocLabel =
      storeLocationOptions.find((o) => o.value === String(lineLocId))?.label || locLabel;
    const serials = l.serial_numbers_text
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const lineStatus =
      quar > 0
        ? 'quarantined'
        : rej > 0 && rej === rec
          ? 'rejected'
          : acc > 0 && rej > 0
            ? 'partially_accepted'
            : acc > 0 && acc === rec
              ? 'accepted'
              : 'received';

    return {
      id: l.id || Date.now() + idx,
      goods_receipt_id: nextId,
      line_number: idx + 1,
      purchase_order_line_id: Number(l.purchase_order_line_id),
      po_line_description: l.po_line_description || `PO Line #${l.purchase_order_line_id}`,
      sku: l.sku || undefined,
      ordered_quantity: Number(l.ordered_quantity || l.delivered_quantity || 0),
      measurement_id: l.measurement_id,
      unit: l.unit || 'pcs',
      stock_measurement_id: l.stock_measurement_id,
      stock_unit: l.stock_unit || l.unit || 'pcs',
      conversion_factor: Number(l.conversion_factor || 1),
      delivered_quantity: Number(
        l.delivered_quantity ?? (isDeliveryNoticeSelected.value && l.announced_quantity !== null ? l.announced_quantity : 0)
      ),
      received_quantity: rec,
      accepted_quantity: acc,
      rejected_quantity: rej,
      quarantined_quantity: quar,
      returned_quantity: existingReceipt.value?.lines.find((el) => el.id === l.id)?.returned_quantity ?? 0,
      unit_price: Number(l.unit_price || 0),
      tolerance_result: evalRes.toleranceResult,
      receipt_tolerance_rule_id: evalRes.ruleId,
      rejection_reason_lookup_value_id:
        rej > 0 && l.rejection_reason_lookup_value_id
          ? (l.rejection_reason_lookup_value_id as ReceiptRejectionReason)
          : null,
      rejection_reason: rej > 0 ? l.rejection_reason.trim() || null : null,
      quarantine_location_id: quar > 0 && l.quarantine_location_id ? Number(l.quarantine_location_id) : null,
      quarantine_location_name:
        quar > 0 && l.quarantine_location_id
          ? quarantineLocationOptions.find((q) => q.value === l.quarantine_location_id)?.label || null
          : null,
      delivery_schedule_id: l.delivery_schedule_id ? Number(l.delivery_schedule_id) : null,
      delivery_notice_line_id: l.delivery_notice_line_id ?? null,
      batch_number: l.batch_number.trim() || null,
      serial_numbers: serials.length > 0 ? serials : null,
      manufacture_date: l.manufacture_date || null,
      expiry_date: l.expiry_date || null,
      storage_note: l.storage_note.trim() || null,
      location_id: lineLocId,
      location_name: lineLocLabel,
      status: lineStatus,
      state: 'active'
    };
  });

  const docId = existingReceipt.value?.document_id ?? 70000 + nextId;
  const mappedFiles = uploadedFiles.value.map((f) => ({ ...f, document_id: docId }));
  const cleanNotes = stripRichHtml(form.notes) || null;
  const cleanToleranceNote = stripRichHtml(form.tolerance_exception_note) || null;

  if (existingReceipt.value) {
    const r = existingReceipt.value;
    const prevStatus = r.status;
    r.purchase_order_id = po.id;
    r.purchase_order_number = po.order_number;
    r.supplier_id = po.supplier_id;
    r.supplier_name = po.supplier_name;
    r.location_id = Number(form.location_id);
    r.location_name = locLabel;
    r.received_at = form.received_at;
    r.received_by = receivedById;
    r.received_by_name = receivedByName;
    r.supplier_delivery_note = form.supplier_delivery_note.trim() || null;
    r.supplier_delivery_date = form.supplier_delivery_date || null;
    r.waybill_number = form.waybill_number.trim() || null;
    r.vehicle_plate = form.vehicle_plate.trim() || null;
    r.driver_name = form.driver_name.trim() || null;
    r.days_variance = computedDaysVariance.value;
    r.delivery_notice_id = linkedNotice?.id ?? null;
    r.delivery_notice_number = linkedNotice?.notice_number ?? null;
    r.import_shipment_id = shipment?.id ?? null;
    r.import_shipment_number = shipment?.shipment_number ?? null;
    r.tolerance_exception_note = cleanToleranceNote;
    r.notes = cleanNotes;
    r.document_id = docId;
    r.document_files = mappedFiles;
    r.status = finalStatus;
    r.lines = builtLines;
    if (!r.status_logs) r.status_logs = [];
    if (prevStatus !== finalStatus) {
      r.status_logs.push({
        id: Date.now(),
        goods_receipt_id: r.id,
        from_status: prevStatus,
        to_status: finalStatus,
        changed_at: new Date().toISOString(),
        changed_by: receivedByName,
        reason:
          finalStatus === 'pending_inspection'
            ? 'Gate tally submitted; routed to mandatory QC inspection.'
            : 'Gate tally submitted.'
      });
    }
    if (linkedNotice && finalStatus !== 'draft' && ['announced', 'in_transit', 'arrived'].includes(linkedNotice.status)) {
      linkedNotice.status = 'receiving';
    }
    isDraftState.value = finalStatus === 'draft';
    isSaved.value = true;
    toast.success(`Updated ${r.receipt_number}.`);
    router.push('/procurement/receipts');
    return;
  }

  const created: GoodsReceiptRecord = {
    id: nextId,
    uuid: `grn-uuid-${nextId}`,
    entity_id: 1,
    document_id: docId,
    document_files: mappedFiles,
    receipt_number: receiptNumber,
    received_at: form.received_at,
    supplier_delivery_note: form.supplier_delivery_note.trim() || null,
    supplier_delivery_date: form.supplier_delivery_date || null,
    waybill_number: form.waybill_number.trim() || null,
    vehicle_plate: form.vehicle_plate.trim() || null,
    driver_name: form.driver_name.trim() || null,
    days_variance: computedDaysVariance.value,
    tolerance_exception_note: cleanToleranceNote,
    posted_at: null,
    stock_operation_id: null,
    notes: cleanNotes,
    purchase_order_id: po.id,
    purchase_order_number: po.order_number,
    supplier_id: po.supplier_id,
    supplier_name: po.supplier_name,
    delivery_notice_id: linkedNotice?.id ?? null,
    delivery_notice_number: linkedNotice?.notice_number ?? null,
    import_shipment_id: shipment?.id ?? null,
    import_shipment_number: shipment?.shipment_number ?? null,
    location_id: Number(form.location_id),
    location_name: locLabel,
    gate_pass_id: linkedNotice?.gate_pass_id ?? null,
    gate_pass_number: linkedNotice?.gate_pass_number ?? null,
    received_by: receivedById,
    received_by_name: receivedByName,
    status: finalStatus,
    lines: builtLines,
    status_logs: [
      {
        id: Date.now(),
        goods_receipt_id: nextId,
        from_status: null,
        to_status: finalStatus,
        changed_at: new Date().toISOString(),
        changed_by: receivedByName,
        reason:
          finalStatus === 'draft'
            ? 'Created draft goods receipt at gate.'
            : finalStatus === 'pending_inspection'
              ? 'Logged gate arrival; routed to mandatory QC inspection.'
              : 'Logged physical gate count.'
      }
    ],
    state: 'active'
  };

  goodsReceiptsStore.value.unshift(created);
  if (linkedNotice && finalStatus !== 'draft' && ['announced', 'in_transit', 'arrived'].includes(linkedNotice.status)) {
    linkedNotice.status = 'receiving';
  }
  isDraftState.value = finalStatus === 'draft';
  isSaved.value = true;
  toast.success(
    finalStatus === 'draft'
      ? `Saved ${receiptNumber} as Draft.`
      : `Created Goods Receipt ${receiptNumber}.`
  );
  router.push('/procurement/receipts');
};

const getExpandedStockQty = (row: ReceiptFormLine): string => {
  const qty = Number(row.received_quantity || 0) * Number(row.conversion_factor || 1);
  return `${qty} ${row.stock_unit || row.unit || 'pcs'}`;
};
</script>

<template>
  <div class="create-page">
    <!-- Transparent Top Breadcrumb & Save Bar -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :is-saved="isSaved" :is-draft="isDraftState" />
        </template>
      </AppBreadcrumb>

      <div class="header-actions">
        <BaseDropdownMenu :items="topMenuItems" align="right" minWidth="180px">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              aria-label="Draft actions"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          :disabled="isLockedReceipt"
          @clear="handleClearForm"
          @undo="undoChanges"
        />

        <AppButton
          variant="primary"
          size="md"
          :disabled="isLockedReceipt"
          @click="handleSave('received')"
        >
          Submit
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : 'Submit'"
      @select="goToProblem"
      @action="handleSave(problemsAsDraft ? 'draft' : 'received')"
      @close="clearProblems"
    />

    <!-- Tier 3 Tabular 1:N Tabs (Native Count Pill + Leading Icons) -->
    <div class="tabs-bar">
      <BaseTabs v-model="activeTab" :tabs="createTabs" />
    </div>

    <!-- TAB 1: Receipt Details (Zero Section Titles / Descriptions on Standard Form Cards) -->
    <template v-if="activeTab === 'details'">
      <section class="form-card">
        <BaseAlert
          v-if="isLockedReceipt"
          type="subtle"
          status="warning"
          title="Read-Only Goods Receipt"
          description="Only Draft receipts can be edited here. Verify line splits or post from the detail view."
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">Locked</BaseBadge>
          </template>
        </BaseAlert>

        <BaseAlert
          v-if="hasOutOfTolerance"
          type="subtle"
          :status="hasBlockedTolerance ? 'error' : 'warning'"
          title="Receipt Tolerance Variance Detected"
          :description="`${outOfToleranceLines.length} line(s) exceed configured quantity or delivery grace thresholds. Document a Tolerance Exception Note below before submitting.`"
        >
          <template #title-badge>
            <BaseBadge :color="hasBlockedTolerance ? 'error' : 'warning'" size="sm">
              {{ hasBlockedTolerance ? 'Blocked' : 'Out of Tolerance' }}
            </BaseBadge>
          </template>
        </BaseAlert>

        <div class="grid-3">
          <FormInput
            v-model="form.entity_name"
            label="Operating Entity"
            disabled
          />
          <FormSelect
            v-model="form.delivery_notice_id"
            label="Delivery Notice (ASN)"
            :options="deliveryNoticeOptions"
            :disabled="isLockedReceipt"
            :hint="selectedNotice ? `Pre-filled logistics and ${linesList.length} line(s) for ${selectedNotice.purchase_order_number}. Clear to receive directly against a PO.` : ''"
          />
          <FormSelect
            v-model="form.purchase_order_id"
            label="Purchase Order"
            :options="poOptions"
            placeholder="Select Purchase Order"
            required
            :disabled="isLockedReceipt || isDeliveryNoticeSelected"
            :error="fieldErrors.purchase_order_id"
            data-problem="purchase_order_id"
          />
        </div>

        <div class="grid-3">
          <FormSelect
            v-model="form.location_id"
            label="Receiving Store"
            :options="storeLocationOptions"
            placeholder="Select Store Location"
            required
            :disabled="isLockedReceipt"
            :error="fieldErrors.location_id"
            data-problem="location_id"
          />
          <FormInput
            v-model="form.received_at"
            type="datetime-local"
            label="Received Date & Time"
            required
            :disabled="isLockedReceipt"
            :error="fieldErrors.received_at"
            data-problem="received_at"
          />
          <FormInput
            :modelValue="daysVarianceDisplay"
            label="Schedule Variance"
            disabled
          />
        </div>

        <div class="grid-3">
          <FormSelect
            v-model="form.received_by"
            label="Receiving Officer"
            :options="receivingStaffOptions"
            :error="fieldErrors.received_by"
            data-problem="received_by"
            :disabled="isLockedReceipt"
          />
          <FormInput
            v-model="form.supplier_delivery_note"
            label="Supplier Delivery Note"
            :disabled="isLockedReceipt"
          />
          <FormInput
            v-model="form.supplier_delivery_date"
            type="date"
            label="Supplier Delivery Date"
            :disabled="isLockedReceipt"
          />
        </div>

        <div v-if="showImportShipmentField" class="grid-3">
          <FormSelect
            v-model="form.import_shipment_id"
            label="Import Shipment"
            :options="importShipmentOptions"
            :disabled="isLockedReceipt"
          />
        </div>
      </section>

      <section class="form-card">
        <div class="grid-3">
          <FormInput
            v-model="form.waybill_number"
            label="Waybill Number"
            :disabled="isLockedReceipt"
          />
          <FormInput
            v-model="form.vehicle_plate"
            label="Vehicle Plate"
            :disabled="isLockedReceipt"
          />
          <FormInput
            v-model="form.driver_name"
            label="Driver Name"
            :disabled="isLockedReceipt"
          />
        </div>
      </section>

      <section v-if="hasOutOfTolerance" class="form-card">
        <FormRichText
          v-model="form.tolerance_exception_note"
          label="Tolerance Exception Note"
          required
          placeholder=""
          :max-length="5000"
          :disabled="isLockedReceipt"
          :error="fieldErrors.tolerance_exception_note"
          data-problem="tolerance_exception_note"
          @update:model-value="delete fieldErrors.tolerance_exception_note"
        />
      </section>
      <BaseCollapsible
        v-else-if="form.tolerance_exception_note"
        title="Tolerance Exception Note"
        :default-open="false"
        radius="lg"
      >
        <FormRichText
          v-model="form.tolerance_exception_note"
          placeholder=""
          :max-length="5000"
          :disabled="isLockedReceipt"
          :error="fieldErrors.tolerance_exception_note"
          data-problem="tolerance_exception_note"
          @update:model-value="delete fieldErrors.tolerance_exception_note"
        />
      </BaseCollapsible>

      <!-- Collapsed-by-Default Optional Sections -->
      <BaseCollapsible
        v-model="docsOpen"
        title="Supporting Documents"
        :default-open="false"
        radius="lg"
      >
        <template v-if="uploadedFiles.length > 0" #header-right>
          <span class="collapsible-note">
            {{ uploadedFiles.length }} {{ uploadedFiles.length === 1 ? 'file' : 'files' }}
          </span>
        </template>
        <FormFileUpload
          v-model="uploadedFiles"
          :disabled="isLockedReceipt"
          uploaded-by="Meseret Tadesse"
        />
      </BaseCollapsible>

      <BaseCollapsible
        v-model="notesOpen"
        title="Receiver Notes"
        :default-open="false"
        radius="lg"
      >
        <FormRichText
          v-model="form.notes"
          placeholder=""
          :max-length="5000"
          :disabled="isLockedReceipt"
        />
      </BaseCollapsible>
    </template>

    <!-- TAB 2: Receipt Lines (5 Scanning Columns + #expand-modal) -->
    <section v-else class="form-card" data-problem="lines">
      <div class="dynamic-head-row">
        <div class="dynamic-head">
          <h2 class="dynamic-title">Receipt Line Items</h2>
          <p class="dynamic-subtitle">
            Record delivered, received, accepted, quarantined, and rejected quantities per PO line. Expand any row for batch, serial, and storage details.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Receipt Lines</span>
          <span class="subtable-stat-value tabular-nums">{{ linesList.length }}</span>
        </div>
      </div>

      <DynamicSubTable
        v-model="linesList"
        :columns="lineColumns"
        entity-name="Row"
        entity-name-plural="Rows"
        :can-add-row="!isLockedReceipt && !isDeliveryNoticeSelected"
        :can-delete="!isLockedReceipt"
        :can-duplicate="!isLockedReceipt && !isDeliveryNoticeSelected"
        :can-expand="true"

        :new-row-factory="makeEmptyLineRow"
      >
        <template #expand-modal="{ row, getRowOptions }">
          <div class="expand-grid">
            <FormSelect
              v-model="row.purchase_order_line_id"
              label="PO Line"
              :options="getRowOptions('purchase_order_line_id')"
              placeholder="Select PO Line"
              :disabled="isLockedReceipt || isDeliveryNoticeSelected"
            />
            <FormInput :modelValue="row.unit" label="Unit" disabled />

            <FormInput
              :modelValue="`${row.ordered_quantity} / ${row.remaining_po_balance} ${row.unit}`"
              label="Ordered / Remaining PO"
              disabled
            />
            <FormInput
              :modelValue="getExpandedStockQty(row)"
              label="Stock Quantity"
              disabled
            />

            <FormInput
              v-model.number="row.delivered_quantity"
              type="number"
              label="Delivered Quantity"
              :disabled="isLockedReceipt"
            />
            <FormInput
              v-model.number="row.received_quantity"
              type="number"
              label="Received Quantity"
              :disabled="isLockedReceipt"
            />

            <FormInput
              v-model.number="row.accepted_quantity"
              type="number"
              label="Accepted Quantity"
              :disabled="isLockedReceipt"
            />
            <FormInput
              v-model.number="row.quarantined_quantity"
              type="number"
              label="Quarantined Quantity"
              :disabled="isLockedReceipt"
            />

            <FormInput
              v-model.number="row.rejected_quantity"
              type="number"
              label="Rejected Quantity"
              :disabled="isLockedReceipt"
            />
            <FormSelect
              v-model="row.location_id"
              label="Line Receiving Store"
              :options="storeLocationOptions"
              :disabled="isLockedReceipt"
            />

            <FormSelect
              v-model="row.delivery_schedule_id"
              label="Delivery Schedule"
              :options="deliveryScheduleOptions"
              :disabled="isLockedReceipt"
            />
            <FormSelect
              v-if="Number(row.quarantined_quantity || 0) > 0"
              v-model="row.quarantine_location_id"
              label="Quarantine Location"
              :options="quarantineLocationOptions"
              placeholder="Select Quarantine Area"
              :disabled="isLockedReceipt"
            />

            <FormSelect
              v-if="Number(row.rejected_quantity || 0) > 0"
              v-model="row.rejection_reason_lookup_value_id"
              label="Rejection Reason"
              :options="rejectionReasonOptions"
              placeholder="Select Reason"
              required
              :disabled="isLockedReceipt"
            />
            <FormInput
              v-model="row.batch_number"
              label="Batch / Lot #"
              :disabled="isLockedReceipt"
            />

            <FormInput
              v-model="row.manufacture_date"
              type="date"
              label="Manufacture Date"
              :disabled="isLockedReceipt"
            />
            <FormInput
              v-model="row.expiry_date"
              type="date"
              label="Expiry Date"
              :disabled="isLockedReceipt"
            />

            <div v-if="Number(row.rejected_quantity || 0) > 0" class="expand-span-2">
              <FormTextarea
                v-model="row.rejection_reason"
                label="Rejection Narrative"
                :rows="2"
                :disabled="isLockedReceipt"
              />
            </div>

            <div class="expand-span-2">
              <FormTextarea
                v-model="row.serial_numbers_text"
                label="Serial Numbers"
                :rows="2"
                :disabled="isLockedReceipt"
              />
            </div>

            <div class="expand-span-2">
              <FormTextarea
                v-model="row.storage_note"
                label="Storage & Condition Note"
                :rows="2"
                :disabled="isLockedReceipt"
              />
            </div>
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
  padding: 0;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tabs-bar {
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

.grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.collapsible-note {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.expand-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.expand-span-2 {
  grid-column: span 2;
}

@media (max-width: 900px) {
  .grid-3,
  .expand-grid {
    grid-template-columns: 1fr;
  }

  .expand-span-2 {
    grid-column: span 1;
  }
}
</style>
