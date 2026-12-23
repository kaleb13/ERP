<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Check,
  CheckCircle2,
  Download,
  Filter,
  MoreVertical,
  PackageCheck,
  Paperclip,
  Printer,
  RotateCcw,
  ShieldAlert,
  X
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, todayIso } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import {
  applyPostedGrnToPo,
  evaluateReceiptTolerance,
  findMatchingReceiptToleranceRule,
  formatCurrency,
  formatFileSize,
  formatGatePassReference,
  generateInventoryGatePass,
  getInspectionResultBadgeColor,
  getInspectionStatusBadgeColor,
  getPurchaseOrderById,
  getReceiptStatusBadgeColor,
  getReturnStatusBadgeColor,
  getToleranceBadgeColor,
  goodsInspectionsStore,
  goodsReceiptsStore,
  promoteOverToleranceLines,
  quarantineLocationOptions,
  rejectionReasonOptions,
  storeLocationOptions,
  stripRichHtml,
  supplierReturnsStore,
  type DocumentFileEntry,
  type GoodsReceiptLineRecord,
  type GoodsReceiptRecord,
  type ReceiptRejectionReason
} from './goodsReceiptData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const receiptId = computed(() => Number(route.params.id));
const receipt = computed(
  () => goodsReceiptsStore.value.find((r) => r.id === receiptId.value) ?? null
);
const linkedPo = computed(() =>
  receipt.value ? getPurchaseOrderById(receipt.value.purchase_order_id) : null
);

// ─── Reactive UI State ────────────────────────────────────────────────────────
const inspectionsOpen = ref(false);
const returnsOpen = ref(false);
const logisticsOpen = ref(false);
const activityFilter = ref<'all' | 'gate' | 'verification' | 'inventory'>('all');

// Right Slide-Over Line Inspector & Allocation Drawer
const showLineDrawer = ref(false);
const inspectedLine = ref<GoodsReceiptLineRecord | null>(null);
const lineEditForm = ref({
  delivered_quantity: 0,
  received_quantity: 0,
  accepted_quantity: 0,
  quarantined_quantity: 0,
  rejected_quantity: 0,
  location_id: '',
  rejection_reason_lookup_value_id: '',
  rejection_reason: '',
  quarantine_location_id: '',
  batch_number: '',
  manufacture_date: '',
  expiry_date: '',
  serial_numbers_text: '',
  storage_note: ''
});

// Small Operational Modals (Tolerance Exception & Reject/Cancel/Re-Tally/QC Hold)
const showExceptionModal = ref(false);
const exceptionDraft = ref('');

const showReasonModal = ref(false);
const reasonMode = ref<'reject' | 'cancel' | 'recheck' | 'qc_hold'>('reject');
const reasonText = ref('');

watch(
  receiptId,
  () => {
    inspectionsOpen.value = false;
    returnsOpen.value = false;
    logisticsOpen.value = false;
    activityFilter.value = 'all';
    showLineDrawer.value = false;
    inspectedLine.value = null;
  },
  { immediate: true }
);

onMounted(() => {
  if (route.query.print === '1' && receipt.value) {
    setTimeout(() => window.print(), 250);
  }
});

// ─── Derived Lifecycle & Financial Calculations ───────────────────────────────
const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Goods Receipts', to: '/procurement/receipts' },
  { label: receipt.value ? receipt.value.receipt_number : 'Goods Receipt' }
]);

const isTerminal = computed(() =>
  Boolean(receipt.value && ['posted', 'rejected', 'cancelled'].includes(receipt.value.status))
);

const linkedInspections = computed(() =>
  receipt.value
    ? goodsInspectionsStore.value.filter((i) => i.goods_receipt_id === receipt.value!.id)
    : []
);

const linkedReturns = computed(() =>
  receipt.value
    ? supplierReturnsStore.value.filter((rtv) => rtv.goods_receipt_id === receipt.value!.id)
    : []
);

const requiresMandatoryInspection = computed(() =>
  Boolean(linkedPo.value?.requires_inspection || receipt.value?.status === 'pending_inspection')
);

const hasApprovedInspection = computed(() =>
  linkedInspections.value.some((i) => i.status === 'approved')
);

const isBlockedByPendingInspection = computed(
  () => requiresMandatoryInspection.value && !hasApprovedInspection.value && !isTerminal.value
);

const totalDelivered = computed(() =>
  (receipt.value?.lines || []).reduce((s, l) => s + Number(l.delivered_quantity || 0), 0)
);
const totalReceived = computed(() =>
  (receipt.value?.lines || []).reduce((s, l) => s + Number(l.received_quantity || 0), 0)
);
const totalAccepted = computed(() =>
  (receipt.value?.lines || []).reduce((s, l) => s + Number(l.accepted_quantity || 0), 0)
);
const totalQuarantined = computed(() =>
  (receipt.value?.lines || []).reduce((s, l) => s + Number(l.quarantined_quantity || 0), 0)
);
const totalRejected = computed(() =>
  (receipt.value?.lines || []).reduce((s, l) => s + Number(l.rejected_quantity || 0), 0)
);

const acceptedValue = computed(() =>
  (receipt.value?.lines || []).reduce(
    (s, l) => s + Number(l.accepted_quantity || 0) * Number(l.unit_price || 0),
    0
  )
);

const currencyCode = computed(() => linkedPo.value?.currency_code || 'ETB');

const hasAllocationErrors = computed(() =>
  (receipt.value?.lines || []).some(
    (l) =>
      Number(l.accepted_quantity || 0) +
        Number(l.quarantined_quantity || 0) +
        Number(l.rejected_quantity || 0) >
      Number(l.received_quantity || 0)
  )
);

const isLineOutOfTolerance = (l: GoodsReceiptLineRecord): boolean =>
  l.tolerance_result === 'over' || l.tolerance_result === 'under';

const hasOutOfToleranceLines = computed(
  () =>
    Boolean(receipt.value?.lines.some((l) => isLineOutOfTolerance(l))) ||
    Boolean(receipt.value && receipt.value.days_variance > 0)
);

const hasDocumentedException = computed(() =>
  Boolean(stripRichHtml(receipt.value?.tolerance_exception_note))
);

const gatePassDisplay = computed(() => {
  if (!receipt.value) return '—';
  const refCode = formatGatePassReference(receipt.value.gate_pass_number, receipt.value.gate_pass_id);
  if (refCode) return refCode;
  if (receipt.value.status === 'rejected' || receipt.value.status === 'cancelled') return '—';
  return 'Pending intake';
});

const formatStatusLabel = (status: string): string => {
  const map: Record<string, string> = {
    draft: 'Draft',
    received: 'Received',
    pending_inspection: 'Pending QC',
    inspected: 'Inspected',
    accepted: 'Accepted',
    partially_accepted: 'Partial',
    posted: 'Posted',
    rejected: 'Rejected',
    cancelled: 'Cancelled',
    quarantined: 'Quarantined',
    returned: 'Returned'
  };
  return (
    map[status] ??
    status
      .split('_')
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join(' ')
  );
};

const formatToleranceLabel = (tol: string): string => {
  const map: Record<string, string> = {
    within: 'Within',
    over: 'Over',
    under: 'Short',
    over_approved: 'Over Approved',
    under_closed: 'Under Closed'
  };
  return map[tol] ?? tol;
};

const formatDaysVariance = (days: number): string => {
  if (!days) return 'On time';
  return days > 0 ? `+${days}d late` : `${Math.abs(days)}d early`;
};

const getLineStatusBadgeColor = (status: GoodsReceiptLineRecord['status']) => {
  switch (status) {
    case 'accepted':
      return 'success';
    case 'partially_accepted':
    case 'received':
      return 'blue';
    case 'quarantined':
      return 'warning';
    case 'rejected':
    case 'returned':
      return 'error';
    default:
      return 'blue';
  }
};

// ─── Gate Pass Generator & Lifecycle Handlers ─────────────────────────────────
const ensureReceiptGatePass = () => {
  const r = receipt.value;
  if (!r) return null;
  if (r.gate_pass_id || r.gate_pass_number) {
    return formatGatePassReference(r.gate_pass_number, r.gate_pass_id);
  }
  const gp = generateInventoryGatePass({
    direction: 'inbound',
    source_type: 'goods_receipt',
    source_id: r.id,
    source_number: r.receipt_number,
    location_id: r.location_id,
    location_name: r.location_name,
    supplier_name: r.supplier_name,
    vehicle_plate: r.vehicle_plate,
    driver_name: r.driver_name,
    waybill_number: r.waybill_number,
    authorized_lines_count: r.lines.length,
    authorized_quantity: totalReceived.value,
    authorized_by: r.received_by_name || 'Receiving Officer'
  });
  r.gate_pass_id = gp.id;
  r.gate_pass_number = gp.gate_pass_number;
  return gp.gate_pass_number;
};

const appendStatusLog = (fromStatus: GoodsReceiptRecord['status'], toStatus: GoodsReceiptRecord['status'], reason: string, actor?: string) => {
  const r = receipt.value;
  if (!r) return;
  if (!r.status_logs) r.status_logs = [];
  r.status_logs.push({
    id: Date.now(),
    goods_receipt_id: r.id,
    from_status: fromStatus,
    to_status: toStatus,
    changed_at: new Date().toISOString(),
    changed_by: actor || r.received_by_name || 'Receiving Officer',
    reason
  });
};

const handleConfirmGateIntake = () => {
  const r = receipt.value;
  if (!r || r.status !== 'draft') return;
  const prev = r.status;
  const gpNumber = ensureReceiptGatePass();
  const nextStatus = linkedPo.value?.requires_inspection ? 'pending_inspection' : 'received';
  r.status = nextStatus;
  if (nextStatus === 'pending_inspection') {
    r.lines.forEach((l) => {
      if (l.quarantined_quantity === 0 && l.received_quantity > l.rejected_quantity) {
        l.quarantined_quantity = l.received_quantity - l.rejected_quantity;
        l.accepted_quantity = 0;
        l.status = 'quarantined';
      }
    });
  }
  appendStatusLog(
    prev,
    nextStatus,
    nextStatus === 'pending_inspection'
      ? `Confirmed gate intake (${gpNumber}); routed to mandatory quality inspection.`
      : `Confirmed gate intake and issued inbound gate pass ${gpNumber}.`
  );
  toast.success(
    nextStatus === 'pending_inspection'
      ? `${r.receipt_number} confirmed and routed to Quality Inspection.`
      : `${r.receipt_number} gate intake confirmed (${gpNumber}).`
  );
};

const handleAcceptReceipt = () => {
  const r = receipt.value;
  if (!r || isTerminal.value) return;
  if (isBlockedByPendingInspection.value) {
    toast.error('Mandatory Quality Inspection must be approved before accepting this receipt.');
    return;
  }
  if (hasAllocationErrors.value) {
    toast.error('Line allocations exceed received quantity. Adjust line counts first.');
    return;
  }
  if (hasOutOfToleranceLines.value && !hasDocumentedException.value) {
    openExceptionModal();
    toast.warning('Document a Tolerance Exception Note before accepting out-of-tolerance lines.');
    return;
  }

  const prev = r.status;
  const promoted = promoteOverToleranceLines(r);
  r.lines.forEach((l) => {
    if (l.accepted_quantity === 0 && l.quarantined_quantity === 0 && l.received_quantity > l.rejected_quantity) {
      l.accepted_quantity = l.received_quantity - l.rejected_quantity;
    }
    l.status =
      l.quarantined_quantity > 0
        ? 'quarantined'
        : l.rejected_quantity > 0 && l.accepted_quantity > 0
          ? 'partially_accepted'
          : l.rejected_quantity > 0
            ? 'rejected'
            : 'accepted';
  });
  const gpNumber = ensureReceiptGatePass();
  r.status = totalRejected.value > 0 || totalQuarantined.value > 0 ? 'partially_accepted' : 'accepted';
  appendStatusLog(
    prev,
    r.status,
    `Endorsed line counts for posting${gpNumber ? ` (${gpNumber})` : ''}.${promoted > 0 ? ` Promoted ${promoted} over-receipt line(s) to Over Approved.` : ''}`
  );
  toast.success(`${r.receipt_number} accepted and ready to post to Inventory.`);
};

const handlePostToInventory = () => {
  const r = receipt.value;
  if (!r || isTerminal.value) return;
  if (isBlockedByPendingInspection.value) {
    toast.error('Mandatory Quality Inspection must be approved before posting.');
    return;
  }
  if (hasAllocationErrors.value) {
    toast.error('Line allocations exceed received quantity.');
    return;
  }
  if (totalAccepted.value <= 0) {
    toast.error('At least one accepted unit is required to post to Inventory.');
    return;
  }
  if (hasOutOfToleranceLines.value && !hasDocumentedException.value) {
    openExceptionModal();
    toast.warning('Document a Tolerance Exception Note before posting out-of-tolerance lines.');
    return;
  }

  const prev = r.status;
  const promoted = promoteOverToleranceLines(r);
  const stockOpId = 33450 + r.id;
  ensureReceiptGatePass();
  r.posted_at = new Date().toISOString();
  r.stock_operation_id = stockOpId;
  r.status = 'posted';
  r.lines.forEach((l) => {
    if (l.accepted_quantity > 0 && !l.product_batch_id) {
      l.product_batch_id = `BAT-${r.id}-${l.line_number}`;
    }
  });
  appendStatusLog(
    prev,
    'posted',
    `Posted StockOperation #${stockOpId} to Inventory ledger.${promoted > 0 ? ` Promoted ${promoted} line(s) to Over Approved.` : ''}`,
    'Inventory System'
  );
  applyPostedGrnToPo(r);
  toast.success(`Posted ${r.receipt_number} as StockOperation #${stockOpId} and synced ${r.purchase_order_number}.`);
};

// ─── Exception & Reason Modals ────────────────────────────────────────────────
const openExceptionModal = () => {
  if (!receipt.value) return;
  exceptionDraft.value = stripRichHtml(receipt.value.tolerance_exception_note);
  showExceptionModal.value = true;
};

const handleSaveException = () => {
  const r = receipt.value;
  if (!r) return;
  if (!exceptionDraft.value.trim()) {
    toast.error('Enter an exception justification before saving.');
    return;
  }
  r.tolerance_exception_note = exceptionDraft.value.trim();
  const promoted = promoteOverToleranceLines(r);
  appendStatusLog(
    r.status,
    r.status,
    `Recorded tolerance exception: ${r.tolerance_exception_note}${promoted > 0 ? ` (${promoted} line(s) approved).` : ''}`
  );
  showExceptionModal.value = false;
  toast.success('Tolerance exception note saved.');
};

const openReasonModal = (mode: 'reject' | 'cancel' | 'recheck' | 'qc_hold') => {
  reasonMode.value = mode;
  reasonText.value = '';
  showReasonModal.value = true;
};

const reasonModalTitle = computed(() => {
  switch (reasonMode.value) {
    case 'reject':
      return 'Reject Goods Receipt';
    case 'cancel':
      return 'Cancel Draft Receipt';
    case 'recheck':
      return 'Return for Re-Tally';
    case 'qc_hold':
      return 'Place on Quality Hold';
  }
});

const handleConfirmReason = () => {
  const r = receipt.value;
  if (!r) return;
  if (!reasonText.value.trim()) {
    toast.error('Please enter a reason before confirming.');
    return;
  }
  const prev = r.status;
  const note = reasonText.value.trim();

  if (reasonMode.value === 'qc_hold') {
    r.status = 'pending_inspection';
    r.lines.forEach((l) => {
      const rem = Math.max(0, l.received_quantity - l.rejected_quantity);
      l.quarantined_quantity = rem;
      l.accepted_quantity = 0;
      if (rem > 0) l.status = 'quarantined';
    });
    appendStatusLog(prev, 'pending_inspection', `Placed on QC hold: ${note}`);
    toast.warning(`${r.receipt_number} placed on QC Hold.`);
  } else if (reasonMode.value === 'recheck') {
    r.status = 'received';
    appendStatusLog(prev, 'received', `Returned for dock re-tally: ${note}`);
    toast.info(`${r.receipt_number} returned for re-tally.`);
  } else if (reasonMode.value === 'reject') {
    r.status = 'rejected';
    appendStatusLog(prev, 'rejected', `Delivery rejected: ${note}`);
    toast.error(`${r.receipt_number} rejected.`);
  } else {
    r.status = 'cancelled';
    appendStatusLog(prev, 'cancelled', `Draft cancelled: ${note}`);
    toast.warning(`${r.receipt_number} cancelled.`);
  }

  showReasonModal.value = false;
};

// ─── Top-Right Operational Bar (At Most 1 Primary Next-Step CTA + Overflow; Zero Floating Edit) ───
const primaryNextAction = computed<{
  label: string;
  icon: typeof Check;
  onClick: () => void;
} | null>(() => {
  const r = receipt.value;
  if (!r || isTerminal.value) return null;

  if (r.status === 'draft') {
    return {
      label: 'Confirm Gate Intake',
      icon: Check,
      onClick: handleConfirmGateIntake
    };
  }
  if (
    ['received', 'inspected', 'pending_inspection'].includes(r.status) &&
    !isBlockedByPendingInspection.value
  ) {
    return {
      label: 'Accept Receipt',
      icon: CheckCircle2,
      onClick: handleAcceptReceipt
    };
  }
  if (['accepted', 'partially_accepted'].includes(r.status)) {
    return {
      label: 'Post to Inventory',
      icon: PackageCheck,
      onClick: handlePostToInventory
    };
  }
  return null;
});

const moreMenuItems = computed<DropdownMenuItem[]>(() => {
  const r = receipt.value;
  if (!r) return [];
  const items: DropdownMenuItem[] = [];

  if (!isTerminal.value && hasOutOfToleranceLines.value) {
    items.push({
      key: 'exception',
      label: hasDocumentedException.value ? 'Edit Exception Note' : 'Record Exception Note',
      icon: ShieldAlert,
      onClick: openExceptionModal
    });
  }

  if (r.status === 'received' || r.status === 'inspected') {
    items.push({
      key: 'qc-hold',
      label: 'Place on QC Hold',
      icon: ShieldAlert,
      onClick: () => openReasonModal('qc_hold')
    });
  }

  if (r.status === 'accepted' || r.status === 'partially_accepted') {
    items.push({
      key: 'recheck',
      label: 'Return for Re-Tally',
      icon: RotateCcw,
      onClick: () => openReasonModal('recheck')
    });
  }

  items.push({
    key: 'print',
    label: 'Print Goods Receipt',
    icon: Printer,
    onClick: () => window.print()
  });

  if (!isTerminal.value) {
    items.push({ key: 'div-term', label: '', divider: true });
    if (r.status === 'draft') {
      items.push({
        key: 'cancel',
        label: 'Cancel Draft',
        icon: X,
        destructive: true,
        onClick: () => openReasonModal('cancel')
      });
    } else {
      items.push({
        key: 'reject',
        label: 'Reject Delivery',
        icon: X,
        destructive: true,
        onClick: () => openReasonModal('reject')
      });
    }
  }

  return items;
});

// ─── Right Slide-Over Line Inspector & Verification Drawer ────────────────────
const openLineDrawer = (line: GoodsReceiptLineRecord) => {
  inspectedLine.value = line;
  lineEditForm.value = {
    delivered_quantity: Number(line.delivered_quantity || 0),
    received_quantity: Number(line.received_quantity || 0),
    accepted_quantity: Number(line.accepted_quantity || 0),
    quarantined_quantity: Number(line.quarantined_quantity || 0),
    rejected_quantity: Number(line.rejected_quantity || 0),
    location_id: String(line.location_id || receipt.value?.location_id || ''),
    rejection_reason_lookup_value_id: line.rejection_reason_lookup_value_id || '',
    rejection_reason: line.rejection_reason || '',
    quarantine_location_id: line.quarantine_location_id ? String(line.quarantine_location_id) : '',
    batch_number: line.batch_number || '',
    manufacture_date: line.manufacture_date || '',
    expiry_date: line.expiry_date || '',
    serial_numbers_text: (line.serial_numbers || []).join(', '),
    storage_note: line.storage_note || ''
  };
  showLineDrawer.value = true;
};

const handleSaveLineDrawer = () => {
  const target = inspectedLine.value;
  const r = receipt.value;
  if (!target || !r || isTerminal.value) return;

  const rec = Number(lineEditForm.value.received_quantity || 0);
  const acc = Number(lineEditForm.value.accepted_quantity || 0);
  const quar = Number(lineEditForm.value.quarantined_quantity || 0);
  const rej = Number(lineEditForm.value.rejected_quantity || 0);

  if (acc + quar + rej > rec) {
    toast.error(`Accepted (${acc}) + Quarantined (${quar}) + Rejected (${rej}) exceeds Received (${rec}).`);
    return;
  }
  if (rej > 0 && !lineEditForm.value.rejection_reason_lookup_value_id) {
    toast.error('Select a Rejection Reason when Rejected Qty > 0.');
    return;
  }
  if (isBlockedByPendingInspection.value && acc > 0) {
    toast.error('Cannot accept stock manually while mandatory Quality Inspection is pending.');
    return;
  }

  target.delivered_quantity = Number(lineEditForm.value.delivered_quantity || 0);
  target.received_quantity = rec;
  target.accepted_quantity = acc;
  target.quarantined_quantity = quar;
  target.rejected_quantity = rej;

  if (lineEditForm.value.location_id) {
    target.location_id = Number(lineEditForm.value.location_id);
    target.location_name =
      storeLocationOptions.find((o) => o.value === lineEditForm.value.location_id)?.label || target.location_name;
  }
  target.rejection_reason_lookup_value_id =
    rej > 0 && lineEditForm.value.rejection_reason_lookup_value_id
      ? (lineEditForm.value.rejection_reason_lookup_value_id as ReceiptRejectionReason)
      : null;
  target.rejection_reason = rej > 0 ? lineEditForm.value.rejection_reason.trim() || null : null;
  target.quarantine_location_id =
    quar > 0 && lineEditForm.value.quarantine_location_id
      ? Number(lineEditForm.value.quarantine_location_id)
      : null;
  target.quarantine_location_name =
    quar > 0 && lineEditForm.value.quarantine_location_id
      ? quarantineLocationOptions.find((q) => q.value === lineEditForm.value.quarantine_location_id)?.label || null
      : null;
  target.batch_number = lineEditForm.value.batch_number.trim() || null;
  target.manufacture_date = lineEditForm.value.manufacture_date || null;
  target.expiry_date = lineEditForm.value.expiry_date || null;
  target.storage_note = lineEditForm.value.storage_note.trim() || null;
  const serials = lineEditForm.value.serial_numbers_text
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  target.serial_numbers = serials.length > 0 ? serials : null;

  const poLine = linkedPo.value?.lines.find((pl) => pl.id === target.purchase_order_line_id);
  const rule = findMatchingReceiptToleranceRule(
    linkedPo.value?.procurement_category_id ?? null,
    r.supplier_id,
    poLine?.product_id ?? null
  );
  const evalRes = evaluateReceiptTolerance(
    rule,
    Number(target.ordered_quantity || target.delivered_quantity || 0),
    rec,
    r.days_variance
  );
  target.tolerance_result = evalRes.toleranceResult;
  target.receipt_tolerance_rule_id = evalRes.ruleId;
  target.status =
    quar > 0
      ? 'quarantined'
      : rej > 0 && acc > 0
        ? 'partially_accepted'
        : rej > 0 && acc === 0
          ? 'rejected'
          : acc > 0
            ? 'accepted'
            : 'received';

  showLineDrawer.value = false;
  toast.success(`Updated count & allocation for ${target.po_line_description}.`);
};

// ─── Document Download Helper ─────────────────────────────────────────────────
const handleDownloadFile = (file: DocumentFileEntry) => {
  if (typeof document === 'undefined') return;
  const link = document.createElement('a');
  if (file.data_url) {
    link.href = file.data_url;
    link.download = file.file_name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }
  const blob = new Blob(
    [`Haleta ERP — ${receipt.value?.receipt_number ?? ''}\nFile: ${file.file_name}\nUploaded: ${file.uploaded_at}`],
    { type: 'text/plain;charset=utf-8' }
  );
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = `${file.file_name}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  toast.success(`Downloaded ${file.file_name}.`);
};

// ─── Collapsed Summaries & Transparent-Canvas Activity Log ────────────────────
const logisticsSummary = computed(() => {
  const r = receipt.value;
  if (!r) return '';
  return [r.driver_name, r.vehicle_plate, r.waybill_number].filter(Boolean).join(' · ') || 'Details';
});

interface ReceiptActivityRow {
  id: string;
  actor: string;
  text: string;
  date: string;
  category: 'gate' | 'verification' | 'inventory';
}

const allActivityEntries = computed<ReceiptActivityRow[]>(() => {
  const r = receipt.value;
  if (!r) return [];
  const logs = [...(r.status_logs || [])].sort((a, b) => b.changed_at.localeCompare(a.changed_at));
  return logs.map((log) => {
    const category: ReceiptActivityRow['category'] =
      log.to_status === 'posted'
        ? 'inventory'
        : log.to_status === 'draft' || log.to_status === 'received'
          ? 'gate'
          : 'verification';
    const transition = log.from_status
      ? `moved ${r.receipt_number} from ${formatStatusLabel(log.from_status)} to ${formatStatusLabel(log.to_status)}`
      : `recorded ${r.receipt_number} as ${formatStatusLabel(log.to_status)}`;
    return {
      id: `log-${log.id}`,
      actor: log.changed_by || 'Receiving Desk',
      text: log.reason ? `${transition} — ${log.reason}` : `${transition}.`,
      date: log.changed_at || todayIso(),
      category
    };
  });
});

const filteredActivityEntries = computed(() => {
  if (activityFilter.value === 'all') return allActivityEntries.value;
  return allActivityEntries.value.filter((e) => e.category === activityFilter.value);
});

const activityFilterMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'all',
    label: activityFilter.value === 'all' ? 'All Activity ✓' : 'All Activity',
    onClick: () => {
      activityFilter.value = 'all';
    }
  },
  {
    key: 'gate',
    label: activityFilter.value === 'gate' ? 'Gate & Dock ✓' : 'Gate & Dock',
    onClick: () => {
      activityFilter.value = 'gate';
    }
  },
  {
    key: 'verification',
    label: activityFilter.value === 'verification' ? 'Verification & QC ✓' : 'Verification & QC',
    onClick: () => {
      activityFilter.value = 'verification';
    }
  },
  {
    key: 'inventory',
    label: activityFilter.value === 'inventory' ? 'Inventory Posting ✓' : 'Inventory Posting',
    onClick: () => {
      activityFilter.value = 'inventory';
    }
  }
]);

const activityMoreMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'reset',
    label: 'Reset Filter',
    disabled: activityFilter.value === 'all',
    onClick: () => {
      activityFilter.value = 'all';
    }
  },
  {
    key: 'print',
    label: 'Print Activity Log',
    icon: Printer,
    onClick: () => window.print()
  }
]);
</script>

<template>
  <div v-if="receipt" class="detail-page">
    <!-- Transparent Top Breadcrumb & Operational Next-Step Bar -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="getReceiptStatusBadgeColor(receipt.status)" size="sm">
            {{ formatStatusLabel(receipt.status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div class="top-actions">
        <BaseDropdownMenu :items="moreMenuItems" align="right" minWidth="210px">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              aria-label="More actions"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <AppButton
          v-if="primaryNextAction"
          variant="primary"
          size="md"
          @click="primaryNextAction.onClick"
        >
          <template #icon-left>
            <component :is="primaryNextAction.icon" :size="15" />
          </template>
          {{ primaryNextAction.label }}
        </AppButton>
      </div>
    </div>

    <!-- CARD 1: Compact Hero, Contextual Nested Alerts & 6-Field Dossier Grid -->
    <section class="detail-card">
      <div class="hero-header">
        <BaseAvatar
          :src="getSupplierLogoUrl(receipt.supplier_id, receipt.supplier_name)"
          :name="receipt.supplier_name"
          size="lg"
          status="company"
          :bordered="true"
          :placeholder="!getSupplierLogoUrl(receipt.supplier_id, receipt.supplier_name)"
        />
        <div class="hero-body">
          <div class="hero-title-row">
            <h1 class="hero-title">{{ receipt.supplier_name }}</h1>
            <BaseBadge v-if="receipt.import_shipment_number" color="indigo" size="sm">
              Import Receipt
            </BaseBadge>
            <BaseBadge v-else-if="requiresMandatoryInspection" color="warning" size="sm">
              QC Required
            </BaseBadge>
          </div>

          <div class="hero-meta-row">
            <span class="tabular-nums">{{ receipt.receipt_number }}</span>
            <button
              type="button"
              class="meta-link tabular-nums"
              @click="router.push(`/procurement/orders/${receipt.purchase_order_id}`)"
            >
              {{ receipt.purchase_order_number }}
            </button>
            <button
              v-if="receipt.delivery_notice_id && receipt.delivery_notice_number"
              type="button"
              class="meta-link tabular-nums"
              @click="router.push(`/procurement/delivery-notices/${receipt.delivery_notice_id}`)"
            >
              {{ receipt.delivery_notice_number }}
            </button>
            <span>{{ receipt.location_name }}</span>
            <span v-if="receipt.stock_operation_id" class="tabular-nums">
              Stock Op #{{ receipt.stock_operation_id }}
            </span>
          </div>
        </div>
      </div>

      <!-- Contextual Nested Alerts (Status-Matched #title-badge + Actionable #button) -->
      <BaseAlert
        v-if="receipt.status === 'rejected' || receipt.status === 'cancelled'"
        type="subtle"
        status="error"
        :title="receipt.status === 'rejected' ? 'Delivery Rejected' : 'Draft Receipt Cancelled'"
        description="This receipt is closed and will not update inventory balances or Purchase Order received quantities."
      >
        <template #title-badge>
          <BaseBadge color="error" size="sm">{{ formatStatusLabel(receipt.status) }}</BaseBadge>
        </template>
      </BaseAlert>

      <BaseAlert
        v-else-if="isBlockedByPendingInspection"
        type="subtle"
        status="warning"
        title="Mandatory Quality Inspection Pending"
        description="This Purchase Order requires an approved Quality Inspection before quarantined units can be accepted or posted to Inventory."
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">QC Hold</BaseBadge>
        </template>
        <template #button>
          <AppButton
            variant="secondary-gray"
            size="md"
            @click="
              router.push({
                path: '/procurement/inspections/create',
                query: { grn: receipt.receipt_number }
              })
            "
          >
            Log Inspection
          </AppButton>
        </template>
      </BaseAlert>

      <BaseAlert
        v-if="!isTerminal && hasAllocationErrors"
        type="subtle"
        status="error"
        title="Line Allocation Mismatch"
        description="Accepted + Quarantined + Rejected quantities exceed the received tally on one or more lines. Click a line below to adjust."
      >
        <template #title-badge>
          <BaseBadge color="error" size="sm">Check Splits</BaseBadge>
        </template>
      </BaseAlert>

      <BaseAlert
        v-else-if="!isTerminal && hasOutOfToleranceLines && !hasDocumentedException"
        type="subtle"
        status="warning"
        title="Tolerance Exception Required"
        description="This receipt has an out-of-tolerance quantity or schedule variance. Record a justification note before accepting or posting."
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">Variance</BaseBadge>
        </template>
        <template #button>
          <AppButton variant="secondary-gray" size="md" @click="openExceptionModal">
            Add Exception Note
          </AppButton>
        </template>
      </BaseAlert>

      <!-- 6-Field Dossier Grid -->
      <div class="kv-grid-3">
        <div class="kv-item">
          <span class="kv-label">Received Date</span>
          <span class="kv-value">{{ formatDisplayDate(receipt.received_at) }}</span>
          <span class="kv-sub">{{ formatDaysVariance(receipt.days_variance) }}</span>
        </div>

        <div class="kv-item">
          <span class="kv-label">Receiving Store</span>
          <span class="kv-value">{{ receipt.location_name }}</span>
          <span v-if="receipt.supplier_delivery_note" class="kv-sub tabular-nums">
            Supplier DN {{ receipt.supplier_delivery_note }}
          </span>
        </div>

        <div class="kv-item">
          <span class="kv-label">Accepted / Received</span>
          <span class="kv-value tabular-nums">
            {{ totalAccepted.toLocaleString() }} / {{ totalReceived.toLocaleString() }}
          </span>
          <span v-if="totalQuarantined > 0 || totalRejected > 0" class="kv-sub">
            {{ totalQuarantined > 0 ? `${totalQuarantined} quarantined` : '' }}{{ totalQuarantined > 0 && totalRejected > 0 ? ' · ' : '' }}{{ totalRejected > 0 ? `${totalRejected} rejected` : '' }}
          </span>
        </div>

        <div class="kv-item">
          <span class="kv-label">Accepted Value</span>
          <span class="kv-value tabular-nums"><MoneyValue :value="formatCurrency(acceptedValue, currencyCode)" /></span>
          <span class="kv-sub">{{ receipt.lines.length }} receipt line(s)</span>
        </div>

        <div class="kv-item">
          <span class="kv-label">Gate Pass &amp; Posting</span>
          <span class="kv-value tabular-nums">{{ gatePassDisplay }}</span>
          <span v-if="receipt.posted_at" class="kv-sub">
            Posted {{ formatDisplayDate(receipt.posted_at) }}
          </span>
        </div>

        <div class="kv-item">
          <span class="kv-label">Receiving Officer</span>
          <span class="kv-value">{{ receipt.received_by_name || '—' }}</span>
          <span v-if="receipt.waybill_number" class="kv-sub tabular-nums">
            Waybill {{ receipt.waybill_number }}
          </span>
        </div>
      </div>
    </section>

    <!-- CARD 2: Primary Edge-to-Edge Receipt Lines Table -->
    <section class="detail-card flush-table-card">
      <div class="table-card-header">
        <h2 class="section-title">Receipt Lines</h2>
        <span class="table-count-note">
          {{ receipt.lines.length }} {{ receipt.lines.length === 1 ? 'line' : 'lines' }} · {{ totalDelivered.toLocaleString() }} delivered
        </span>
      </div>

      <div class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Item / Description</th>
              <th class="th-num">Delivered</th>
              <th class="th-num">Received</th>
              <th class="th-num">Accepted</th>
              <th>Tolerance</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="receipt.lines.length === 0">
              <td colspan="6" class="empty-table-cell">No receipt lines recorded.</td>
            </tr>
            <tr
              v-for="line in receipt.lines"
              :key="line.id"
              class="clickable-row"
              @click="openLineDrawer(line)"
            >
              <td class="td-lead">
                <div class="cell-stack">
                  <span class="cell-primary">{{ line.po_line_description }}</span>
                  <span class="cell-sub tabular-nums">
                    {{ [line.sku, line.batch_number ? `Batch ${line.batch_number}` : ''].filter(Boolean).join(' · ') || `Line #${line.line_number}` }}
                  </span>
                </div>
              </td>
              <td class="td-num cell-nowrap tabular-nums">
                <span class="cell-muted">{{ line.delivered_quantity.toLocaleString() }} {{ line.unit }}</span>
              </td>
              <td class="td-num cell-nowrap tabular-nums cell-strong">
                {{ line.received_quantity.toLocaleString() }} {{ line.unit }}
              </td>
              <td class="td-num cell-nowrap tabular-nums cell-strong">
                {{ line.accepted_quantity.toLocaleString() }} {{ line.unit }}
              </td>
              <td class="cell-nowrap">
                <BaseBadge :color="getToleranceBadgeColor(line.tolerance_result)" size="sm">
                  {{ formatToleranceLabel(line.tolerance_result) }}
                </BaseBadge>
              </td>
              <td class="cell-nowrap">
                <BaseBadge :color="getLineStatusBadgeColor(line.status)" size="sm">
                  {{ formatStatusLabel(line.status) }}
                </BaseBadge>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- COLLAPSIBLE 1: Quality Inspections (Collapsed by Default, Flush Table) -->
    <BaseCollapsible
      v-model="inspectionsOpen"
      title="Quality Inspections"
      :default-open="false"
      flush
      radius="md"
    >
      <template #header-right>
        <span class="collapsible-note">
          {{ linkedInspections.length === 0 ? 'None logged' : `${linkedInspections.length} inspection(s)` }}
        </span>
      </template>

      <div class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Inspection #</th>
              <th>Type</th>
              <th>Inspected Date</th>
              <th>Result</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="linkedInspections.length === 0">
              <td colspan="5" class="empty-table-cell">No quality inspections logged for this receipt yet.</td>
            </tr>
            <tr
              v-for="insp in linkedInspections"
              :key="insp.id"
              class="clickable-row"
              @click="router.push(`/procurement/inspections/${insp.id}`)"
            >
              <td class="td-lead cell-nowrap tabular-nums">
                <span class="cell-primary">{{ insp.inspection_number }}</span>
              </td>
              <td class="cell-nowrap"><span class="cell-muted">{{ formatStatusLabel(insp.inspection_type) }}</span></td>
              <td class="cell-nowrap"><span class="cell-muted">{{ formatDisplayDate(insp.inspected_at) }}</span></td>
              <td class="cell-nowrap">
                <BaseBadge :color="getInspectionResultBadgeColor(insp.overall_result)" size="sm">
                  {{ formatStatusLabel(insp.overall_result) }}
                </BaseBadge>
              </td>
              <td class="cell-nowrap">
                <BaseBadge :color="getInspectionStatusBadgeColor(insp.status)" size="sm">
                  {{ formatStatusLabel(insp.status) }}
                </BaseBadge>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </BaseCollapsible>

    <!-- COLLAPSIBLE 2: Supplier Returns (Collapsed by Default, Flush Table) -->
    <BaseCollapsible
      v-model="returnsOpen"
      title="Supplier Returns"
      :default-open="false"
      flush
      radius="md"
    >
      <template #header-right>
        <span class="collapsible-note">
          {{ linkedReturns.length === 0 ? 'None logged' : `${linkedReturns.length} return(s)` }}
        </span>
      </template>

      <div class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Return #</th>
              <th>Type</th>
              <th>Return Date</th>
              <th class="th-num">Return Value</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="linkedReturns.length === 0">
              <td colspan="5" class="empty-table-cell">No supplier returns linked to this receipt.</td>
            </tr>
            <tr
              v-for="rtv in linkedReturns"
              :key="rtv.id"
              class="clickable-row"
              @click="router.push(`/procurement/returns/${rtv.id}`)"
            >
              <td class="td-lead cell-nowrap tabular-nums">
                <span class="cell-primary">{{ rtv.return_number }}</span>
              </td>
              <td class="cell-nowrap"><span class="cell-muted">{{ formatStatusLabel(rtv.return_type) }}</span></td>
              <td class="cell-nowrap"><span class="cell-muted">{{ formatDisplayDate(rtv.returned_at) }}</span></td>
              <td class="td-num cell-nowrap tabular-nums">
                <MoneyValue :value="formatCurrency(rtv.total_return_value, currencyCode)" />
              </td>
              <td class="cell-nowrap">
                <BaseBadge :color="getReturnStatusBadgeColor(rtv.status)" size="sm">
                  {{ formatStatusLabel(rtv.status) }}
                </BaseBadge>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </BaseCollapsible>

    <!-- COLLAPSIBLE 3: Transport, Gate Pass & Documents (Collapsed by Default) -->
    <BaseCollapsible
      v-model="logisticsOpen"
      title="Transport, Gate Pass & Documents"
      :default-open="false"
      radius="md"
    >
      <template #header-right>
        <span class="collapsible-note">{{ logisticsSummary }}</span>
      </template>

      <div class="logistics-body">
        <div class="kv-grid-3">
          <div class="kv-item">
            <span class="kv-label">Driver Name</span>
            <span class="kv-value">{{ receipt.driver_name || '—' }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Vehicle Plate</span>
            <span class="kv-value tabular-nums">{{ receipt.vehicle_plate || '—' }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Waybill Number</span>
            <span class="kv-value tabular-nums">{{ receipt.waybill_number || '—' }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Supplier Delivery Note</span>
            <span class="kv-value tabular-nums">{{ receipt.supplier_delivery_note || '—' }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Supplier Delivery Date</span>
            <span class="kv-value">
              {{ receipt.supplier_delivery_date ? formatDisplayDate(receipt.supplier_delivery_date) : '—' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Import Shipment</span>
            <span class="kv-value tabular-nums">{{ receipt.import_shipment_number || '—' }}</span>
          </div>
        </div>

        <div v-if="stripRichHtml(receipt.tolerance_exception_note)" class="notes-block">
          <span class="kv-label">Tolerance Exception Justification</span>
          <p class="notes-text">{{ stripRichHtml(receipt.tolerance_exception_note) }}</p>
        </div>

        <div v-if="stripRichHtml(receipt.notes)" class="notes-block">
          <span class="kv-label">Receiver Notes</span>
          <p class="notes-text">{{ stripRichHtml(receipt.notes) }}</p>
        </div>

        <div v-if="(receipt.document_files || []).length > 0" class="docs-list">
          <span class="kv-label">Supporting Documents</span>
          <div
            v-for="file in receipt.document_files"
            :key="file.id"
            class="doc-row"
          >
            <div class="doc-info">
              <Paperclip :size="15" class="doc-icon" />
              <span class="doc-name">{{ file.file_name }}</span>
              <span class="doc-meta">{{ formatFileSize(file.file_size) }}</span>
            </div>
            <AppButton
              variant="secondary-gray"
              size="xs"
              @click="handleDownloadFile(file)"
            >
              <template #icon-left>
                <Download :size="13" />
              </template>
              Download
            </AppButton>
          </div>
        </div>
      </div>
    </BaseCollapsible>

    <!-- CANONICAL TRANSPARENT-CANVAS ACTIVITY LOG (Figma 10679:31692) -->
    <section class="activity-log-section">
      <div class="activity-header-row">
        <h2 class="activity-title">Activity Log</h2>
        <div class="activity-controls">
          <BaseDropdownMenu :items="activityFilterMenuItems" align="right" minWidth="180px">
            <template #trigger="{ toggle }">
              <AppButton
                variant="secondary-gray"
                size="md"
                :iconOnly="true"
                aria-label="Filter activity log"
                @click="toggle"
              >
                <Filter :size="16" />
              </AppButton>
            </template>
          </BaseDropdownMenu>

          <BaseDropdownMenu :items="activityMoreMenuItems" align="right" minWidth="180px">
            <template #trigger="{ toggle }">
              <AppButton
                variant="secondary-gray"
                size="md"
                :iconOnly="true"
                aria-label="Activity log options"
                @click="toggle"
              >
                <MoreVertical :size="16" />
              </AppButton>
            </template>
          </BaseDropdownMenu>
        </div>
      </div>

      <div class="timeline-list">
        <div
          v-for="(entry, idx) in filteredActivityEntries"
          :key="entry.id"
          class="timeline-row"
        >
          <div class="timeline-track">
            <span class="timeline-dot" :class="{ 'is-latest': idx === 0 }" />
            <span
              v-if="idx < filteredActivityEntries.length - 1"
              class="timeline-connector"
            />
          </div>
          <p class="activity-row-text">
            <strong class="activity-actor">{{ entry.actor }}</strong>
            {{ ' ' + entry.text }}
            <span class="activity-date"> — {{ formatDisplayDate(entry.date) }}</span>
          </p>
        </div>
      </div>
    </section>

    <!-- RIGHT SLIDE-OVER LINE INSPECTOR & VERIFICATION DRAWER -->
    <BaseDrawer
      v-model:show="showLineDrawer"
      position="right"
      width="680px"
      :title="inspectedLine?.po_line_description || 'Receipt Line'"
      :subtitle="inspectedLine ? `Line #${inspectedLine.line_number}${inspectedLine.sku ? ` · ${inspectedLine.sku}` : ''}` : ''"
    >
      <template #badge>
        <BaseBadge
          v-if="inspectedLine"
          :color="getLineStatusBadgeColor(inspectedLine.status)"
          size="sm"
        >
          {{ formatStatusLabel(inspectedLine.status) }}
        </BaseBadge>
      </template>

      <div v-if="inspectedLine" class="drawer-body-stack">
        <div class="kv-grid-3">
          <div class="kv-item">
            <span class="kv-label">Ordered Qty</span>
            <span class="kv-value tabular-nums">
              {{ (inspectedLine.ordered_quantity ?? inspectedLine.delivered_quantity).toLocaleString() }} {{ inspectedLine.unit }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Stock Conversion</span>
            <span class="kv-value tabular-nums">
              {{ (inspectedLine.received_quantity * (inspectedLine.conversion_factor || 1)).toLocaleString() }}
              {{ inspectedLine.stock_unit || inspectedLine.unit }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Tolerance Result</span>
            <div>
              <BaseBadge :color="getToleranceBadgeColor(inspectedLine.tolerance_result)" size="sm">
                {{ formatToleranceLabel(inspectedLine.tolerance_result) }}
              </BaseBadge>
            </div>
          </div>
        </div>

        <template v-if="!isTerminal">
          <div class="drawer-grid-2">
            <FormInput
              v-model.number="lineEditForm.delivered_quantity"
              type="number"
              label="Delivered Qty"
            />
            <FormInput
              v-model.number="lineEditForm.received_quantity"
              type="number"
              label="Received Qty"
            />
            <FormInput
              v-model.number="lineEditForm.accepted_quantity"
              type="number"
              label="Accepted Qty"
            />
            <FormInput
              v-model.number="lineEditForm.quarantined_quantity"
              type="number"
              label="Quarantined Qty"
            />
            <FormInput
              v-model.number="lineEditForm.rejected_quantity"
              type="number"
              label="Rejected Qty"
            />
            <FormSelect
              v-model="lineEditForm.location_id"
              label="Line Receiving Store"
              :options="storeLocationOptions"
            />
            <FormSelect
              v-if="Number(lineEditForm.quarantined_quantity || 0) > 0"
              v-model="lineEditForm.quarantine_location_id"
              label="Quarantine Location"
              :options="quarantineLocationOptions"
            />
            <FormSelect
              v-if="Number(lineEditForm.rejected_quantity || 0) > 0"
              v-model="lineEditForm.rejection_reason_lookup_value_id"
              label="Rejection Reason"
              :options="rejectionReasonOptions"
              required
            />
            <FormInput
              v-model="lineEditForm.batch_number"
              label="Batch / Lot #"
            />
            <FormInput
              v-model="lineEditForm.manufacture_date"
              type="date"
              label="Manufacture Date"
            />
            <FormInput
              v-model="lineEditForm.expiry_date"
              type="date"
              label="Expiry Date"
            />
          </div>

          <FormTextarea
            v-if="Number(lineEditForm.rejected_quantity || 0) > 0"
            v-model="lineEditForm.rejection_reason"
            label="Rejection Narrative"
            :rows="2"
          />

          <FormTextarea
            v-model="lineEditForm.serial_numbers_text"
            label="Serial Numbers"
            :rows="2"
          />

          <FormTextarea
            v-model="lineEditForm.storage_note"
            label="Storage & Condition Note"
            :rows="2"
          />
        </template>

        <template v-else>
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Delivered</span>
              <span class="kv-value tabular-nums">{{ inspectedLine.delivered_quantity }} {{ inspectedLine.unit }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Received</span>
              <span class="kv-value tabular-nums">{{ inspectedLine.received_quantity }} {{ inspectedLine.unit }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Accepted</span>
              <span class="kv-value tabular-nums">{{ inspectedLine.accepted_quantity }} {{ inspectedLine.unit }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Quarantined</span>
              <span class="kv-value tabular-nums">{{ inspectedLine.quarantined_quantity }} {{ inspectedLine.unit }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Rejected</span>
              <span class="kv-value tabular-nums">{{ inspectedLine.rejected_quantity }} {{ inspectedLine.unit }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Returned (RTV)</span>
              <span class="kv-value tabular-nums">{{ inspectedLine.returned_quantity }} {{ inspectedLine.unit }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Batch / Stock Lot</span>
              <span class="kv-value tabular-nums">{{ inspectedLine.batch_number || inspectedLine.product_batch_id || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Manufacture Date</span>
              <span class="kv-value">
                {{ inspectedLine.manufacture_date ? formatDisplayDate(inspectedLine.manufacture_date) : '—' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Expiry Date</span>
              <span class="kv-value">
                {{ inspectedLine.expiry_date ? formatDisplayDate(inspectedLine.expiry_date) : '—' }}
              </span>
            </div>
          </div>

          <div v-if="inspectedLine.rejection_reason" class="notes-block">
            <span class="kv-label">Rejection Narrative</span>
            <p class="notes-text">{{ inspectedLine.rejection_reason }}</p>
          </div>

          <div v-if="inspectedLine.serial_numbers && inspectedLine.serial_numbers.length > 0" class="notes-block">
            <span class="kv-label">Serial Numbers</span>
            <p class="notes-text tabular-nums">{{ inspectedLine.serial_numbers.join(', ') }}</p>
          </div>

          <div v-if="inspectedLine.storage_note" class="notes-block">
            <span class="kv-label">Storage & Condition Note</span>
            <p class="notes-text">{{ inspectedLine.storage_note }}</p>
          </div>
        </template>
      </div>

      <template v-if="!isTerminal" #footer>
        <AppButton variant="secondary-gray" size="md" @click="showLineDrawer = false">
          Cancel
        </AppButton>
        <AppButton variant="primary" size="md" @click="handleSaveLineDrawer">
          Save Line Counts
        </AppButton>
      </template>
    </BaseDrawer>

    <!-- Small Modal: Record Tolerance Exception Note -->
    <QuickCreateModal
      v-model="showExceptionModal"
      title="Tolerance Exception Justification"
      :subtitle="`${receipt.receipt_number} — ${receipt.supplier_name}`"
      submit-label="Save Justification"
      :show-expand-button="false"
      @submit="handleSaveException"
    >
      <FormTextarea
        v-model="exceptionDraft"
        label="Exception Justification"
        :rows="3"
        required
      />
    </QuickCreateModal>

    <!-- Small Modal: Reject / Cancel / Re-Tally / QC Hold -->
    <QuickCreateModal
      v-model="showReasonModal"
      :title="reasonModalTitle"
      :subtitle="`${receipt.receipt_number} — ${receipt.supplier_name}`"
      submit-label="Confirm"
      :show-expand-button="false"
      @submit="handleConfirmReason"
    >
      <FormTextarea
        v-model="reasonText"
        label="Reason"
        :rows="3"
        required
      />
    </QuickCreateModal>
  </div>

  <div v-else class="missing-card">
    <p class="missing-text">Goods receipt not found.</p>
    <AppButton variant="secondary-gray" size="md" @click="router.push('/procurement/receipts')">
      Go to Goods Receipts
    </AppButton>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  padding: 0;
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.detail-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.flush-table-card {
  padding: 0;
  gap: 0;
  overflow: hidden;
}

.table-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 24px 14px;
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.table-count-note {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-header {
  display: flex;
  align-items: center;
  gap: 16px;
}

.hero-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.hero-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-xl, 18px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-meta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-link {
  border: none;
  background: transparent;
  padding: 0;
  color: var(--alias-color-text-brand-blue, #0b529c);
  font: inherit;
  font-weight: 500;
  cursor: pointer;
}

.meta-link:hover {
  text-decoration: underline;
}

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px 24px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kv-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.kv-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

.erp-table thead tr {
  background: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-table th {
  height: 36px;
  padding: 0 14px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
}

.erp-table th.th-lead,
.erp-table td.td-lead {
  padding-left: 24px;
}

.erp-table th:last-child,
.erp-table td:last-child {
  padding-right: 24px;
}

.erp-table th.th-num,
.erp-table td.td-num {
  text-align: left;
}

.erp-table tbody tr {
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  transition: background-color 0.12s ease;
}

.erp-table tbody tr:last-child {
  border-bottom: none;
}

.erp-table tbody tr.clickable-row {
  cursor: pointer;
}

.erp-table tbody tr.clickable-row:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
}

.erp-table td {
  padding: 12px 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  vertical-align: middle;
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-strong {
  font-weight: 600;
}

.cell-muted {
  color: var(--alias-color-text-secondary, #404040);
}

.cell-nowrap {
  white-space: nowrap;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.empty-table-cell {
  text-align: center;
  padding: 28px 16px !important;
  color: var(--alias-color-text-tertiary, #737373);
}

.collapsible-note {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.logistics-body {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.notes-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.notes-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.55;
  color: var(--alias-color-text-secondary, #404040);
}

.docs-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.doc-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  background: var(--alias-color-background-primary, #fafafa);
}

.doc-info {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.doc-icon {
  color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.doc-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.doc-meta {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* ─── Canonical Transparent-Canvas Activity Log (Figma 10679:31692) ─── */
.activity-log-section {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 8px 0 24px;
  background: transparent;
}

.activity-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.activity-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}

.timeline-list {
  display: flex;
  flex-direction: column;
}

.timeline-row {
  display: flex;
  align-items: stretch;
  gap: 14px;
}

.timeline-track {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 12px;
  padding-top: 10px;
  flex-shrink: 0;
}

.timeline-dot {
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.timeline-dot.is-latest {
  background: var(--alias-color-icon-secondary, #404040);
}

.timeline-connector {
  width: 1px;
  flex: 1;
  min-height: 18px;
  margin: 8px 0;
  background: var(--alias-color-border-subtle, #e5e5e5);
}

.activity-row-text {
  margin: 0 0 14px;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 400;
  line-height: 26px;
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-actor {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-date {
  color: var(--alias-color-text-tertiary, #737373);
}

.drawer-body-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.drawer-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.missing-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 36px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.missing-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

@media (max-width: 900px) {
  .kv-grid-3,
  .drawer-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
