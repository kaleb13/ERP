<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  Edit2,
  Eye,
  ExternalLink,
  Download,
  Trash2,
  Upload,
  Filter,
  MoreVertical,
  Printer,
  Receipt,
  SlidersHorizontal
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import BaseAvatar from '../../components/BaseAvatar.vue';
import BaseBadge, { type BadgeColor } from '../../components/BaseBadge.vue';
import BaseAlert from '../../components/BaseAlert.vue';
import BaseCollapsible from '../../components/BaseCollapsible.vue';
import BaseDrawer from '../../components/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/BaseDropdownMenu.vue';
import QuickCreateModal from '../../components/QuickCreateModal.vue';
import FormInput from '../../components/FormInput.vue';
import ApprovalWorkflowRail, {
  type ApprovalWorkflowStep,
  type ApprovalResolutionOption
} from '../../components/ApprovalWorkflowRail.vue';
import { formatDisplayDate, todayIso } from '../../utils/dateFormat';
import {
  supplierReturnsStore,
  supplierReturnTypeOptions,
  type SupplierReturnLineRecord,
  type DocumentFileEntry,
  formatCurrency,
  formatNumber,
  formatFileSize,
  getReturnStatusBadgeColor,
  getPurchaseOrderById,
  applyPostedReturnToGrnAndPo,
  generateInventoryGatePass,
  formatGatePassReference,
  stripRichHtml
} from './goodsReceiptData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const returnId = computed(() => Number(route.params.id));
const rtv = computed(() => supplierReturnsStore.value.find((r) => r.id === returnId.value) ?? null);

const linkedPo = computed(() =>
  rtv.value?.purchase_order_id ? getPurchaseOrderById(rtv.value.purchase_order_id) : null
);
const currencyCode = computed(() => linkedPo.value?.currency_code || 'ETB');

// ─── Reactive UI State (Declared First to Prevent TDZ in Immediate Watchers) ──
const isFocusCollapsed = ref(false);
const selectedResolution = ref('');
const decisionRemark = ref('');
const resolutionError = ref<string | undefined>(undefined);
const remarkError = ref<string | undefined>(undefined);

const logisticsOpen = ref(false);
const documentsOpen = ref(false);
const activityFilter = ref<'all' | 'lifecycle' | 'inventory' | 'settlement'>('all');
const docFileInputRef = ref<HTMLInputElement | null>(null);

const showLineDrawer = ref(false);
const inspectedLine = ref<SupplierReturnLineRecord | null>(null);

const showSettlementModal = ref(false);
const settlementDebitNoteId = ref('');
const settlementLineDrafts = ref<
  Array<{
    id: number;
    line_number: number;
    item_description: string;
    returned_quantity: number;
    unit: string;
    unit_price: number;
    replaced_quantity: number;
    credited_amount: number;
  }>
>([]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Returns', to: '/procurement/returns' },
  { label: rtv.value ? rtv.value.return_number : 'Return Detail' }
]);

const isTerminal = computed(() =>
  Boolean(rtv.value && ['credited', 'replaced', 'closed', 'cancelled'].includes(rtv.value.status))
);

// Archetype 1: ApprovalWorkflowRail active while return lifecycle is open
const showApprovalRail = computed(() => Boolean(rtv.value && !isTerminal.value));

const formatStatusLabel = (status: string): string =>
  status
    .split('_')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');

const formatReturnTypeLabel = (type: string): string => {
  const match = supplierReturnTypeOptions.find((o) => o.value === type);
  return match ? match.label : formatStatusLabel(type);
};

// ─── Totals & Recovery Calculations ─────────────────────────────────────────
const totalReturnedQty = computed(() =>
  rtv.value ? rtv.value.lines.reduce((acc, l) => acc + Number(l.returned_quantity || 0), 0) : 0
);

const totalReplacedQty = computed(() =>
  rtv.value ? rtv.value.lines.reduce((acc, l) => acc + Number(l.replaced_quantity || 0), 0) : 0
);

const totalCreditedAmount = computed(() =>
  rtv.value ? rtv.value.lines.reduce((acc, l) => acc + Number(l.credited_amount || 0), 0) : 0
);

const computedReturnValuation = computed(() =>
  rtv.value
    ? rtv.value.lines.reduce(
        (acc, l) => acc + Number(l.returned_quantity || 0) * Number(l.unit_price || 0),
        0
      )
    : 0
);

const isReplacementOverdue = computed(() =>
  Boolean(
    rtv.value &&
      !isTerminal.value &&
      rtv.value.replacement_due_date &&
      rtv.value.replacement_due_date < todayIso()
  )
);

const recoveryModeBadge = computed<{ label: string; color: BadgeColor }>(() => {
  if (!rtv.value) return { label: 'Stock Return', color: 'blue' };
  if (rtv.value.expects_credit_note && rtv.value.replacement_due_date) {
    return { label: 'Credit / Replacement', color: 'purple' };
  }
  if (rtv.value.expects_credit_note) {
    return { label: 'Credit Note Claim', color: 'indigo' };
  }
  if (rtv.value.replacement_due_date) {
    return { label: 'Replacement Due', color: 'blue' };
  }
  return { label: 'Stock Return', color: 'blue' };
});

const gatePassDisplay = computed(() => {
  if (!rtv.value) return '—';
  const refCode = formatGatePassReference(rtv.value.gate_pass_number, rtv.value.gate_pass_id);
  if (refCode) return refCode;
  if (rtv.value.status === 'cancelled') return '—';
  return 'Pending dispatch';
});

const cancelReasonText = computed(() => {
  if (!rtv.value) return '';
  return (
    [...(rtv.value.status_logs || [])]
      .reverse()
      .find((l) => l.to_status === 'cancelled')?.reason ||
    `${rtv.value.return_number} was cancelled prior to dispatch and is locked.`
  );
});

const logisticsSummaryNote = computed(() => {
  if (!rtv.value) return '';
  const parts: string[] = [];
  if (rtv.value.stock_operation_id) parts.push(`StockOp #${rtv.value.stock_operation_id}`);
  else parts.push('Pending dispatch');
  if (rtv.value.supplier_debit_note_id) parts.push(`Debit #${rtv.value.supplier_debit_note_id}`);
  return parts.join(' · ');
});

const documentsSummaryNote = computed(() => {
  const count = rtv.value?.document_files?.length ?? 0;
  return count === 0 ? 'No files' : `${count} ${count === 1 ? 'file' : 'files'}`;
});

// ─── Top Bar Actions (Finalized State Only) ─────────────────────────────────
const operationalMoreMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!rtv.value || showApprovalRail.value) return [];
  return [
    {
      key: 'print',
      label: 'Print Return Note',
      icon: Printer,
      onClick: () => window.print()
    }
  ];
});

// ─── Gate Pass & Stock Reversal Helpers ─────────────────────────────────────
const ensureReturnGatePass = () => {
  const rec = rtv.value;
  if (!rec) return null;
  if (rec.gate_pass_number || rec.gate_pass_id) {
    const existing = formatGatePassReference(rec.gate_pass_number, rec.gate_pass_id);
    if (existing) {
      rec.gate_pass_id = existing;
      rec.gate_pass_number = existing;
      return existing;
    }
  }
  const gp = generateInventoryGatePass({
    direction: 'outbound',
    source_type: 'supplier_return',
    source_id: rec.id,
    source_number: rec.return_number,
    location_id: rec.location_id,
    location_name: rec.location_name,
    supplier_name: rec.supplier_name,
    authorized_lines_count: rec.lines.length,
    authorized_quantity: totalReturnedQty.value,
    authorized_by: rec.approvals?.[0]?.approver_name || 'Warehouse Supervisor'
  });
  rec.gate_pass_id = gp.gate_pass_number;
  rec.gate_pass_number = gp.gate_pass_number;
  return gp.gate_pass_number;
};

const handleDispatchRtv = (remarkText = '') => {
  const rec = rtv.value;
  if (!rec || rec.status !== 'approved') return;
  const nowIso = new Date().toISOString();
  const prev = rec.status;
  if (!rec.status_logs) rec.status_logs = [];
  if (!rec.approvals) rec.approvals = [];

  const stockOpId = 33700 + rec.id;
  const gatePassId = ensureReturnGatePass() || `GP-2026-${String(rec.id).padStart(4, '0')}`;
  rec.stock_operation_id = stockOpId;
  rec.gate_pass_id = gatePassId;
  rec.gate_pass_number = gatePassId;
  rec.posted_at = nowIso;
  rec.status = 'dispatched';
  if (rec.approvals[1]) {
    rec.approvals[1].decision = 'approved';
    rec.approvals[1].decided_at = nowIso;
    if (remarkText) rec.approvals[1].remark = remarkText;
  }
  rec.status_logs.push({
    id: Date.now(),
    from_status: prev,
    to_status: 'dispatched',
    changed_at: nowIso,
    changed_by: rec.approvals[1]?.approver_name || 'Almaz Mengistu',
    reason:
      remarkText ||
      `Posted PURCHASE_RETURN StockOperation #${stockOpId} and generated Gate Pass ${gatePassId}.`
  });
  applyPostedReturnToGrnAndPo(rec);
  toast.success(
    `Dispatched ${rec.return_number}: StockOperation #${stockOpId} posted and synced with ${rec.goods_receipt_number}.`
  );
};

// ─── Right Slide-Over Line Inspector Drawer ─────────────────────────────────
const openLineInspector = (line: SupplierReturnLineRecord) => {
  inspectedLine.value = line;
  showLineDrawer.value = true;
};

const getLineSettlementBadge = (line: SupplierReturnLineRecord): { label: string; color: BadgeColor } => {
  const lineVal = Number(line.returned_quantity || 0) * Number(line.unit_price || 0);
  if (Number(line.credited_amount || 0) > 0 && Number(line.credited_amount) >= lineVal && lineVal > 0) {
    return { label: 'Credited', color: 'success' };
  }
  if (
    Number(line.replaced_quantity || 0) >= Number(line.returned_quantity || 0) &&
    Number(line.returned_quantity || 0) > 0
  ) {
    return { label: 'Replaced', color: 'success' };
  }
  if (Number(line.credited_amount || 0) > 0 || Number(line.replaced_quantity || 0) > 0) {
    return { label: 'Partial', color: 'blue' };
  }
  return { label: 'Pending', color: 'warning' };
};

const getLineRowActions = (line: SupplierReturnLineRecord): DropdownMenuItem[] => [
  {
    key: 'inspect',
    label: 'Inspect Line',
    icon: Eye,
    onClick: () => openLineInspector(line)
  },
  {
    key: 'open-grn',
    label: 'Open Source GRN',
    icon: ExternalLink,
    onClick: () => {
      if (rtv.value) router.push(`/procurement/receipts/${rtv.value.goods_receipt_id}`);
    }
  }
];

// ─── Supporting Documents Handlers ──────────────────────────────────────────
const canManageDocuments = computed(() => Boolean(rtv.value && rtv.value.status === 'draft'));

const handleDownloadFile = (file: DocumentFileEntry) => {
  if (typeof window === 'undefined') return;
  const href =
    file.data_url ||
    URL.createObjectURL(
      new Blob(
        [
          `Haleta ERP Supporting Document\nReturn: ${rtv.value?.return_number}\nFile: ${file.file_name}\nUploaded By: ${file.uploaded_by}`
        ],
        { type: file.mime_type || 'text/plain' }
      )
    );
  const a = document.createElement('a');
  a.href = href;
  a.download = file.file_name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (!file.data_url) URL.revokeObjectURL(href);
  toast.info(`Downloading ${file.file_name}...`);
};

const triggerDocUpload = () => {
  if (!canManageDocuments.value) return;
  docFileInputRef.value?.click();
};

const handleDocFilePicked = (event: Event) => {
  const rec = rtv.value;
  const input = event.target as HTMLInputElement;
  if (!rec || !input.files || input.files.length === 0) return;
  if (!rec.document_files) rec.document_files = [];
  const docId = rec.document_id || 8000 + rec.id;
  rec.document_id = docId;

  Array.from(input.files).forEach((file, idx) => {
    rec.document_files!.push({
      id: Date.now() + idx,
      document_id: docId,
      file_name: file.name,
      file_size: file.size,
      mime_type: file.type || 'application/octet-stream',
      uploaded_by: 'Meseret Tadesse',
      uploaded_at: new Date().toISOString().slice(0, 10),
      data_url: null
    });
  });
  input.value = '';
  documentsOpen.value = true;
  toast.success('Supporting document attached.');
};

const handleRemoveDocument = (file: DocumentFileEntry) => {
  if (!rtv.value?.document_files || !canManageDocuments.value) return;
  rtv.value.document_files = rtv.value.document_files.filter((f) => f.id !== file.id);
  toast.info(`Removed ${file.file_name}.`);
};

// ─── Custom / Partial Settlement Breakdown Modal (Post-Acknowledgment) ──────
const openSettlementModal = () => {
  if (!rtv.value || rtv.value.status !== 'acknowledged') return;
  settlementDebitNoteId.value = rtv.value.supplier_debit_note_id
    ? String(rtv.value.supplier_debit_note_id)
    : '';
  settlementLineDrafts.value = rtv.value.lines.map((l) => ({
    id: l.id,
    line_number: l.line_number,
    item_description: l.item_description,
    returned_quantity: l.returned_quantity,
    unit: l.unit,
    unit_price: l.unit_price,
    replaced_quantity: Number(l.replaced_quantity || 0),
    credited_amount: Number(l.credited_amount || 0)
  }));
  showSettlementModal.value = true;
};

const getSettlementReplacedError = (d: {
  returned_quantity: number;
  replaced_quantity: number;
}): string => {
  if (d.replaced_quantity < 0) return 'Cannot be negative.';
  if (d.replaced_quantity > d.returned_quantity) {
    return `Exceeds returned qty (${d.returned_quantity}).`;
  }
  return '';
};

const getSettlementCreditedError = (d: {
  returned_quantity: number;
  unit_price: number;
  credited_amount: number;
}): string => {
  if (d.credited_amount < 0) return 'Cannot be negative.';
  const maxVal = Number((d.returned_quantity * d.unit_price).toFixed(2));
  if (maxVal > 0 && d.credited_amount > maxVal) {
    return `Exceeds valuation (${formatCurrency(maxVal, currencyCode.value)}).`;
  }
  return '';
};

const saveSettlementModal = () => {
  if (!rtv.value) return;
  for (const d of settlementLineDrafts.value) {
    const repErr = getSettlementReplacedError(d);
    if (repErr) {
      toast.error(`Line #${d.line_number}: ${repErr}`);
      return;
    }
    const credErr = getSettlementCreditedError(d);
    if (credErr) {
      toast.error(`Line #${d.line_number}: ${credErr}`);
      return;
    }
  }
  settlementLineDrafts.value.forEach((d) => {
    const line = rtv.value!.lines.find((l) => l.id === d.id);
    if (line) {
      line.replaced_quantity = d.replaced_quantity;
      line.credited_amount = d.credited_amount;
    }
  });
  rtv.value.supplier_debit_note_id = settlementDebitNoteId.value.trim()
    ? Number(settlementDebitNoteId.value)
    : null;
  if (!rtv.value.status_logs) rtv.value.status_logs = [];
  rtv.value.status_logs.push({
    id: Date.now(),
    from_status: rtv.value.status,
    to_status: rtv.value.status,
    changed_at: new Date().toISOString(),
    changed_by: 'AP Controller',
    reason: `Recorded settlement breakdown: ${formatNumber(totalReplacedQty.value)} unit(s) replaced, ${formatCurrency(totalCreditedAmount.value, currencyCode.value)} credited${rtv.value.supplier_debit_note_id ? ` (Debit Note #${rtv.value.supplier_debit_note_id})` : ''}.`
  });
  showSettlementModal.value = false;
  toast.success('Updated settlement breakdown.');
};

// ─── ApprovalWorkflowRail Configuration ─────────────────────────────────────
const decisionTitle = computed(() => {
  const st = rtv.value?.status;
  if (st === 'draft') return 'Approve Return Authorization';
  if (st === 'approved') return 'Gate Dispatch & Stock Reversal';
  if (st === 'dispatched') return 'Supplier Acknowledgment';
  return 'Final Settlement';
});

const decisionDescription = computed(() => {
  const st = rtv.value?.status;
  if (st === 'draft') {
    return 'Review returned quantities, classification, and recovery expectation before authorizing gate exit.';
  }
  if (st === 'approved') {
    return 'Release items to the supplier carrier and post an immutable PURCHASE_RETURN StockOperation to Inventory.';
  }
  if (st === 'dispatched') {
    return 'Log supplier confirmation of the returned consignment to unlock credit or replacement settlement.';
  }
  return 'Finalize this return via Supplier Debit Note, full physical replacement, or formal closure.';
});

const resolutionOptions = computed<ApprovalResolutionOption[]>(() => {
  const st = rtv.value?.status;
  if (st === 'draft') {
    return [
      { value: 'approve', label: 'Approve Return for Dispatch', requiresRemark: false },
      {
        value: 'cancel',
        label: 'Cancel Supplier Return',
        requiresRemark: true,
        remarkLabel: 'Cancellation Reason',
        remarkPlaceholder: 'Explain why this return is being cancelled...'
      }
    ];
  }
  if (st === 'approved') {
    return [
      {
        value: 'dispatch',
        label: 'Dispatch & Post Stock Reversal',
        requiresRemark: false
      },
      {
        value: 'cancel',
        label: 'Cancel Prior to Dispatch',
        requiresRemark: true,
        remarkLabel: 'Cancellation Reason',
        remarkPlaceholder: 'Explain why this return is being cancelled before exit...'
      }
    ];
  }
  if (st === 'dispatched') {
    return [
      {
        value: 'acknowledge',
        label: 'Record Supplier Acknowledgment',
        requiresRemark: false
      }
    ];
  }
  if (st === 'acknowledged') {
    return [
      { value: 'credit', label: 'Issue Debit Note & Mark Credited', requiresRemark: false },
      { value: 'replace', label: 'Confirm Full Replacement', requiresRemark: false },
      {
        value: 'close',
        label: 'Close Without Claim',
        requiresRemark: true,
        remarkLabel: 'Closeout Reason',
        remarkPlaceholder: 'Explain why this return is closed without credit or replacement...'
      }
    ];
  }
  return [];
});

watch(
  returnId,
  () => {
    logisticsOpen.value = false;
    documentsOpen.value = false;
    activityFilter.value = 'all';
    decisionRemark.value = '';
    resolutionError.value = undefined;
    remarkError.value = undefined;
    showLineDrawer.value = false;
    showSettlementModal.value = false;
  },
  { immediate: true }
);

watch(
  () => rtv.value?.status,
  () => {
    selectedResolution.value = resolutionOptions.value[0]?.value || '';
    resolutionError.value = undefined;
    remarkError.value = undefined;
  },
  { immediate: true }
);

const submitLabel = computed(() => {
  switch (selectedResolution.value) {
    case 'approve':
      return 'Approve Return';
    case 'dispatch':
      return 'Dispatch & Reverse Stock';
    case 'acknowledge':
      return 'Confirm Acknowledgment';
    case 'credit':
      return 'Mark Credited';
    case 'replace':
      return 'Mark Replaced';
    case 'close':
      return 'Close Return';
    case 'cancel':
      return 'Cancel Return';
    default:
      return 'Submit Decision';
  }
});

const workflowSteps = computed<ApprovalWorkflowStep[]>(() => {
  const r = rtv.value;
  if (!r) return [];
  const approvals = r.approvals || [];
  const step1Done = r.status !== 'draft' && r.status !== 'cancelled';
  const step2Done = Boolean(r.posted_at);
  const step3Done = Boolean(r.supplier_acknowledged_at);
  const step4Done = ['credited', 'replaced', 'closed'].includes(r.status);

  return [
    {
      id: 1,
      title: 'Return Authorization',
      subtitle: approvals[0]
        ? `${approvals[0].approver_name} · ${approvals[0].approver_role}`
        : 'Procurement Supervisor',
      timestamp: approvals[0]?.decided_at ? formatDisplayDate(approvals[0].decided_at) : undefined,
      remarks: approvals[0]?.remark || undefined,
      state: r.status === 'cancelled' ? 'error' : step1Done ? 'done' : 'active'
    },
    {
      id: 2,
      title: 'PURCHASE_RETURN Stock Reversal',
      subtitle: r.stock_operation_id
        ? `StockOperation #${r.stock_operation_id}`
        : approvals[1]
          ? `${approvals[1].approver_name} · ${approvals[1].approver_role}`
          : 'Warehouse Supervisor',
      timestamp: r.posted_at ? formatDisplayDate(r.posted_at) : undefined,
      remarks: approvals[1]?.remark || undefined,
      state:
        r.status === 'cancelled'
          ? 'queued'
          : step2Done
            ? 'done'
            : r.status === 'approved'
              ? 'active'
              : 'queued'
    },
    {
      id: 3,
      title: 'Supplier Acknowledgment',
      subtitle: r.supplier_name,
      timestamp: r.supplier_acknowledged_at
        ? formatDisplayDate(r.supplier_acknowledged_at)
        : undefined,
      state:
        r.status === 'cancelled'
          ? 'queued'
          : step3Done
            ? 'done'
            : r.status === 'dispatched'
              ? 'active'
              : 'queued'
    },
    {
      id: 4,
      title: 'Financial / Replacement Settlement',
      subtitle:
        r.status === 'credited'
          ? `Debit Note #${r.supplier_debit_note_id || 'Issued'}`
          : r.status === 'replaced'
            ? `${formatNumber(totalReplacedQty.value)} unit(s) replaced`
            : 'Procurement & AP Controller',
      state: step4Done ? 'done' : r.status === 'acknowledged' ? 'active' : 'queued'
    }
  ];
});

const handleSubmitDecision = () => {
  const rec = rtv.value;
  if (!rec || isTerminal.value) return;
  resolutionError.value = undefined;
  remarkError.value = undefined;

  const action = selectedResolution.value;
  if (!action) {
    resolutionError.value = 'Select a workflow action before submitting.';
    return;
  }

  const remarkText = decisionRemark.value.trim();
  if ((action === 'cancel' || action === 'close') && !remarkText) {
    remarkError.value =
      action === 'cancel' ? 'Enter a cancellation reason.' : 'Enter a closeout reason.';
    return;
  }

  const nowIso = new Date().toISOString();
  const prev = rec.status;
  if (!rec.status_logs) rec.status_logs = [];
  if (!rec.approvals) rec.approvals = [];

  if (action === 'approve') {
    rec.status = 'approved';
    const gpNumber = ensureReturnGatePass();
    if (rec.approvals[0]) {
      rec.approvals[0].decision = 'approved';
      rec.approvals[0].decided_at = nowIso;
      if (remarkText) rec.approvals[0].remark = remarkText;
    }
    rec.status_logs.push({
      id: Date.now(),
      from_status: prev,
      to_status: 'approved',
      changed_at: nowIso,
      changed_by: rec.approvals[0]?.approver_name || 'Yonas Alemu',
      reason:
        remarkText ||
        `Authorized ${rec.return_number} for gate exit. Outbound Gate Pass ${gpNumber} issued.`
    });
    toast.success(`${rec.return_number} approved — Gate Pass ${gpNumber} issued.`);
  } else if (action === 'dispatch') {
    handleDispatchRtv(remarkText);
  } else if (action === 'acknowledge') {
    rec.supplier_acknowledged_at = nowIso;
    rec.status = 'acknowledged';
    rec.status_logs.push({
      id: Date.now(),
      from_status: prev,
      to_status: 'acknowledged',
      changed_at: nowIso,
      changed_by: rec.supplier_name,
      reason: remarkText || `${rec.supplier_name} confirmed receipt of returned goods.`
    });
    toast.success(`Supplier acknowledgment recorded for ${rec.return_number}.`);
  } else if (action === 'credit') {
    const debitId = rec.supplier_debit_note_id || 5500 + rec.id;
    rec.supplier_debit_note_id = debitId;
    rec.expects_credit_note = true;
    rec.lines.forEach((l) => {
      if (Number(l.credited_amount || 0) === 0) {
        l.credited_amount = Number(l.returned_quantity || 0) * Number(l.unit_price || 0);
      }
    });
    rec.status = 'credited';
    rec.status_logs.push({
      id: Date.now(),
      from_status: prev,
      to_status: 'credited',
      changed_at: nowIso,
      changed_by: 'AP Controller',
      reason:
        remarkText ||
        `Issued Supplier Debit Note #${debitId} for ${formatCurrency(computedReturnValuation.value, currencyCode.value)}.`
    });
    toast.success(`Debit Note #${debitId} issued. ${rec.return_number} marked Credited.`);
  } else if (action === 'replace') {
    rec.lines.forEach((l) => {
      if (Number(l.replaced_quantity || 0) === 0) {
        l.replaced_quantity = l.returned_quantity;
      }
    });
    rec.status = 'replaced';
    rec.status_logs.push({
      id: Date.now(),
      from_status: prev,
      to_status: 'replaced',
      changed_at: nowIso,
      changed_by: 'Receiving Gate',
      reason:
        remarkText ||
        `Supplier delivered ${formatNumber(totalReturnedQty.value)} replacement unit(s).`
    });
    toast.success(`${rec.return_number} settled as Replaced.`);
  } else if (action === 'close') {
    rec.status = 'closed';
    rec.status_logs.push({
      id: Date.now(),
      from_status: prev,
      to_status: 'closed',
      changed_at: nowIso,
      changed_by: 'Procurement Controller',
      reason: remarkText || 'Closed without additional financial claim.'
    });
    toast.info(`${rec.return_number} closed.`);
  } else if (action === 'cancel') {
    rec.status = 'cancelled';
    rec.status_logs.push({
      id: Date.now(),
      from_status: prev,
      to_status: 'cancelled',
      changed_at: nowIso,
      changed_by: 'Procurement Supervisor',
      reason: remarkText
    });
    toast.warning(`${rec.return_number} cancelled.`);
  }

  decisionRemark.value = '';
};

// ─── Transparent-Canvas Activity Log (Figma 10679:31692) ────────────────────
interface ActivityEntry {
  id: string;
  category: 'lifecycle' | 'inventory' | 'settlement';
  actor: string;
  text: string;
  date: string;
}

const activityEntries = computed<ActivityEntry[]>(() => {
  const rec = rtv.value;
  if (!rec) return [];
  const entries: ActivityEntry[] = [];

  for (const log of [...(rec.status_logs || [])].reverse()) {
    const category: ActivityEntry['category'] =
      log.to_status === 'dispatched'
        ? 'inventory'
        : ['credited', 'replaced', 'closed'].includes(log.to_status)
          ? 'settlement'
          : 'lifecycle';
    entries.push({
      id: `log-${log.id}`,
      category,
      actor: log.changed_by || 'System',
      text:
        log.reason ||
        `Moved ${rec.return_number} to ${formatStatusLabel(log.to_status)}.`,
      date: log.changed_at
    });
  }

  for (const ap of [...(rec.approvals || [])].reverse()) {
    if (ap.decision === 'pending') continue;
    entries.push({
      id: `ap-${ap.id}`,
      category: 'lifecycle',
      actor: ap.approver_name,
      text: `${formatStatusLabel(ap.decision)} ${ap.step_name}${ap.remark ? ` — ${ap.remark}` : ''}`,
      date: ap.decided_at || rec.returned_at
    });
  }

  if (entries.length === 0) {
    entries.push({
      id: 'init',
      category: 'lifecycle',
      actor: 'Receiving Officer',
      text: `Recorded ${rec.return_number} in ${formatStatusLabel(rec.status)} status.`,
      date: rec.returned_at
    });
  }
  return entries;
});

const filteredActivityLogs = computed(() =>
  activityFilter.value === 'all'
    ? activityEntries.value
    : activityEntries.value.filter((e) => e.category === activityFilter.value)
);

const activityFilterMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'all',
    label: activityFilter.value === 'all' ? 'All Activity ✓' : 'All Activity',
    onClick: () => {
      activityFilter.value = 'all';
    }
  },
  {
    key: 'lifecycle',
    label: activityFilter.value === 'lifecycle' ? 'Approval & Handover ✓' : 'Approval & Handover',
    onClick: () => {
      activityFilter.value = 'lifecycle';
    }
  },
  {
    key: 'inventory',
    label: activityFilter.value === 'inventory' ? 'Stock Reversal ✓' : 'Stock Reversal',
    onClick: () => {
      activityFilter.value = 'inventory';
    }
  },
  {
    key: 'settlement',
    label: activityFilter.value === 'settlement' ? 'Settlement & Credit ✓' : 'Settlement & Credit',
    onClick: () => {
      activityFilter.value = 'settlement';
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
    key: 'print-log',
    label: 'Print Activity Log',
    icon: Printer,
    onClick: () => window.print()
  }
]);
</script>

<template>
  <div v-if="rtv" class="detail-page">
    <!-- Transparent Breadcrumb Bar (Clean during Workflow; Next-Step CTA once Finalized) -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="getReturnStatusBadgeColor(rtv.status)" size="sm">
            {{ formatStatusLabel(rtv.status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="!showApprovalRail" class="top-actions">
        <BaseDropdownMenu
          v-if="operationalMoreMenuItems.length > 0"
          :items="operationalMoreMenuItems"
          align="right"
          minWidth="200px"
        >
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="sm"
              :iconOnly="true"
              aria-label="More actions"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <AppButton
          variant="primary"
          size="sm"
          @click="router.push(`/procurement/receipts/${rtv.goods_receipt_id}`)"
        >
          <template #icon-left><Receipt :size="15" /></template>
          Open Source GRN
        </AppButton>
      </div>
    </div>

    <!-- Layout: Two-Column Split while Active; Full-Width Dossier once Finalized -->
    <div
      class="detail-layout"
      :class="{
        'detail-layout--split': showApprovalRail,
        'detail-layout--collapsed': showApprovalRail && isFocusCollapsed
      }"
    >
      <div class="dossier-column">
        <!-- CARD 1: Compact Hero, Contextual Alerts & 6-Field Metadata Grid -->
        <section class="detail-card">
          <div class="hero-header">
            <BaseAvatar :name="rtv.supplier_name" size="lg" status="company" />
            <div class="hero-body">
              <div class="hero-title-row">
                <h1 class="hero-title">{{ rtv.supplier_name }}</h1>
                <BaseBadge :color="recoveryModeBadge.color" size="sm">
                  {{ recoveryModeBadge.label }}
                </BaseBadge>
              </div>
              <div class="hero-meta-row">
                <span class="tabular-nums">{{ rtv.return_number }}</span>
                <button
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/receipts/${rtv.goods_receipt_id}`)"
                >
                  {{ rtv.goods_receipt_number }}
                </button>
                <button
                  v-if="rtv.purchase_order_id"
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/orders/${rtv.purchase_order_id}`)"
                >
                  {{ rtv.purchase_order_number }}
                </button>
                <span v-else class="tabular-nums">{{ rtv.purchase_order_number }}</span>
                <button
                  v-if="rtv.goods_inspection_id && rtv.goods_inspection_number"
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/inspections/${rtv.goods_inspection_id}`)"
                >
                  {{ rtv.goods_inspection_number }}
                </button>
                <span>{{ formatReturnTypeLabel(rtv.return_type) }}</span>
              </div>
            </div>
          </div>

          <!-- Contextual Nested Alert Banners -->
          <div
            v-if="
              rtv.status === 'draft' ||
              rtv.status === 'cancelled' ||
              isReplacementOverdue ||
              (rtv.return_type === 'receipt_reversal' && !isTerminal) ||
              rtv.status === 'dispatched' ||
              rtv.status === 'acknowledged'
            "
            class="alert-stack"
          >
            <BaseAlert
              v-if="rtv.status === 'draft'"
              type="subtle"
              status="info"
              title="Draft Return Pending Authorization"
              description="Review returned quantities and classification before approving gate exit in the workflow rail."
            >
              <template #title-badge>
                <BaseBadge color="blue" size="sm">Editable</BaseBadge>
              </template>
              <template #button>
                <AppButton
                  variant="secondary-gray"
                  size="sm"
                  @click="router.push(`/procurement/returns/${rtv.id}/edit`)"
                >
                  <template #icon-left><Edit2 :size="14" /></template>
                  Edit Draft
                </AppButton>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="rtv.status === 'cancelled'"
              type="subtle"
              status="error"
              title="Supplier Return Cancelled"
              :description="cancelReasonText"
            >
              <template #title-badge>
                <BaseBadge color="error" size="sm">Cancelled</BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="isReplacementOverdue"
              type="subtle"
              status="error"
              title="Replacement Overdue"
              :description="`Supplier replacement was due on ${formatDisplayDate(rtv.replacement_due_date!)} and has not yet been settled.`"
            >
              <template #title-badge>
                <BaseBadge color="error" size="sm">Overdue</BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="rtv.return_type === 'receipt_reversal' && !isTerminal"
              type="subtle"
              status="warning"
              title="Posted Receipt Reversal"
              description="Dispatching this return posts an immutable PURCHASE_RETURN StockOperation to Inventory without deleting historical ledger entries."
            >
              <template #title-badge>
                <BaseBadge color="warning" size="sm">Reversal</BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="rtv.status === 'dispatched'"
              type="subtle"
              status="warning"
              :title="`Awaiting Supplier Acknowledgment — StockOp #${rtv.stock_operation_id || '—'}`"
              :description="`Goods exited on ${formatDisplayDate(rtv.posted_at)}. Confirm supplier receipt in the workflow rail to unlock financial or replacement settlement.`"
            >
              <template #title-badge>
                <BaseBadge color="warning" size="sm">In Transit</BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="rtv.status === 'acknowledged'"
              type="subtle"
              status="warning"
              title="Pending Financial or Replacement Settlement"
              :description="`Supplier acknowledged handover on ${formatDisplayDate(rtv.supplier_acknowledged_at)}. Record partial line figures or complete settlement in the workflow rail.`"
            >
              <template #title-badge>
                <BaseBadge color="warning" size="sm">Acknowledged</BaseBadge>
              </template>
              <template #button>
                <AppButton variant="secondary-gray" size="sm" @click="openSettlementModal">
                  <template #icon-left><SlidersHorizontal :size="14" /></template>
                  Record Breakdown
                </AppButton>
              </template>
            </BaseAlert>
          </div>

          <!-- 6-Field Metadata Grid -->
          <div class="meta-grid">
            <div class="meta-cell">
              <span class="meta-label">Returned Date</span>
              <span class="meta-value tabular-nums">{{ formatDisplayDate(rtv.returned_at) }}</span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Total Return Value</span>
              <span class="meta-value tabular-nums">
                {{ formatCurrency(computedReturnValuation, currencyCode) }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Outbound Gate Pass</span>
              <span class="meta-value tabular-nums">{{ gatePassDisplay }}</span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Stock Operation</span>
              <span class="meta-value tabular-nums">
                {{ rtv.stock_operation_id ? `PURCHASE_RETURN #${rtv.stock_operation_id}` : 'Pending' }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Dispatching Store</span>
              <span class="meta-value">{{ rtv.location_name }}</span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">
                {{ rtv.supplier_debit_note_id ? 'Supplier Debit Note' : 'Settled Recovery' }}
              </span>
              <span class="meta-value tabular-nums">
                {{
                  rtv.supplier_debit_note_id
                    ? `#${rtv.supplier_debit_note_id} (${formatCurrency(totalCreditedAmount, currencyCode)})`
                    : totalReplacedQty > 0
                      ? `${formatNumber(totalReplacedQty)} / ${formatNumber(totalReturnedQty)} replaced`
                      : rtv.replacement_due_date
                        ? `Due ${formatDisplayDate(rtv.replacement_due_date)}`
                        : 'Pending'
                }}
              </span>
            </div>
          </div>
        </section>

        <!-- CARD 2: Flush Returned Items Table (Edge-to-Edge) -->
        <section class="detail-card detail-card--flush">
          <div class="card-header-bar">
            <h2 class="card-title">Returned Items</h2>
            <span class="card-note tabular-nums">
              {{ rtv.lines.length }} {{ rtv.lines.length === 1 ? 'line' : 'lines' }} ·
              {{ formatNumber(totalReturnedQty) }} units ·
              {{ formatCurrency(computedReturnValuation, currencyCode) }}
            </span>
          </div>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Item / Batch</th>
                  <th class="th-num">Returned</th>
                  <th class="th-num">Replaced</th>
                  <th class="th-num">Credited</th>
                  <th class="th-num">Line Value</th>
                  <th>Reason</th>
                  <th class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="line in rtv.lines"
                  :key="line.id"
                  class="erp-row"
                  @click="openLineInspector(line)"
                >
                  <td class="td-lead">
                    <div class="lead-stack">
                      <span class="cell-primary">{{ line.item_description }}</span>
                      <span class="cell-sub tabular-nums">
                        Line #{{ line.line_number }}
                        <template v-if="line.batch_number"> · Batch {{ line.batch_number }}</template>
                      </span>
                    </div>
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    {{ formatNumber(line.returned_quantity) }} {{ line.unit }}
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    {{ formatNumber(line.replaced_quantity) }} {{ line.unit }}
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    {{
                      line.credited_amount > 0
                        ? formatCurrency(line.credited_amount, currencyCode)
                        : '—'
                    }}
                  </td>
                  <td class="td-num td-amount cell-nowrap tabular-nums">
                    {{
                      formatCurrency(
                        Number(line.returned_quantity || 0) * Number(line.unit_price || 0),
                        currencyCode
                      )
                    }}
                  </td>
                  <td>
                    <span class="cell-truncate">{{ line.reason || '—' }}</span>
                  </td>
                  <td class="td-actions" @click.stop>
                    <BaseDropdownMenu :items="getLineRowActions(line)" align="right" minWidth="180px">
                      <template #trigger="{ toggle }">
                        <button
                          type="button"
                          class="btn-action-dots"
                          title="Line Actions"
                          aria-label="Line actions"
                          @click.stop="toggle"
                        >
                          <MoreVertical :size="18" />
                        </button>
                      </template>
                    </BaseDropdownMenu>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- COLLAPSIBLE 1: Return Justification & Logistics (Collapsed by Default) -->
        <BaseCollapsible
          v-model="logisticsOpen"
          title="Return Justification & Logistics"
          :default-open="false"
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note tabular-nums">{{ logisticsSummaryNote }}</span>
          </template>

          <div class="collapsible-stack">
            <div class="prose-block">
              <span class="meta-label">Return Justification</span>
              <p class="prose-text">{{ stripRichHtml(rtv.reason) || 'No justification recorded.' }}</p>
            </div>

            <div class="meta-grid">
              <div class="meta-cell">
                <span class="meta-label">Posted At</span>
                <span class="meta-value tabular-nums">
                  {{ rtv.posted_at ? formatDisplayDate(rtv.posted_at) : 'Pending dispatch' }}
                </span>
              </div>
              <div class="meta-cell">
                <span class="meta-label">Supplier Acknowledged</span>
                <span class="meta-value tabular-nums">
                  {{
                    rtv.supplier_acknowledged_at
                      ? formatDisplayDate(rtv.supplier_acknowledged_at)
                      : 'Pending'
                  }}
                </span>
              </div>
              <div class="meta-cell">
                <span class="meta-label">Replacement Due Date</span>
                <span class="meta-value tabular-nums">
                  {{
                    rtv.replacement_due_date
                      ? formatDisplayDate(rtv.replacement_due_date)
                      : 'None expected'
                  }}
                </span>
              </div>
              <div class="meta-cell">
                <span class="meta-label">Expects Credit Note</span>
                <span class="meta-value">{{ rtv.expects_credit_note ? 'Yes' : 'No' }}</span>
              </div>
              <div class="meta-cell">
                <span class="meta-label">Linked Supplier Claim</span>
                <router-link
                  v-if="rtv.supplier_claim_id && rtv.supplier_claim_number"
                  :to="`/procurement/claims/${rtv.supplier_claim_id}`"
                  class="inline-link tabular-nums"
                >
                  {{ rtv.supplier_claim_number }}
                </router-link>
                <span v-else class="meta-value tabular-nums">{{ rtv.supplier_claim_number || '—' }}</span>
              </div>
              <div class="meta-cell">
                <span class="meta-label">Document Reference</span>
                <span class="meta-value tabular-nums">
                  {{ rtv.document_id ? `DOC-${rtv.document_id}` : '—' }}
                </span>
              </div>
            </div>
          </div>
        </BaseCollapsible>

        <!-- COLLAPSIBLE 2: Supporting Documents (Collapsed by Default, Flush Table) -->
        <BaseCollapsible
          v-model="documentsOpen"
          title="Supporting Documents"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <div class="doc-header-right">
              <span class="collapsible-note">{{ documentsSummaryNote }}</span>
              <AppButton
                v-if="canManageDocuments"
                variant="secondary-gray"
                size="sm"
                @click.stop="triggerDocUpload"
              >
                <template #icon-left><Upload :size="14" /></template>
                Attach File
              </AppButton>
            </div>
          </template>

          <input
            ref="docFileInputRef"
            type="file"
            multiple
            class="hidden-file-input"
            @change="handleDocFilePicked"
          />

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">File Name</th>
                  <th>Uploaded By</th>
                  <th>Uploaded</th>
                  <th class="th-num">Size</th>
                  <th class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!rtv.document_files || rtv.document_files.length === 0">
                  <td colspan="5" class="empty-table-cell">No supporting documents attached.</td>
                </tr>
                <tr v-for="file in rtv.document_files" :key="file.id">
                  <td class="td-lead">
                    <span class="cell-primary">{{ file.file_name }}</span>
                  </td>
                  <td>{{ file.uploaded_by }}</td>
                  <td class="tabular-nums">{{ formatDisplayDate(file.uploaded_at) }}</td>
                  <td class="td-num tabular-nums">{{ formatFileSize(file.file_size) }}</td>
                  <td class="td-actions">
                    <BaseDropdownMenu
                      :items="[
                        {
                          key: 'download',
                          label: 'Download',
                          icon: Download,
                          onClick: () => handleDownloadFile(file)
                        },
                        ...(canManageDocuments
                          ? [
                              { key: 'div', label: '', divider: true },
                              {
                                key: 'remove',
                                label: 'Remove',
                                icon: Trash2,
                                destructive: true,
                                onClick: () => handleRemoveDocument(file)
                              }
                            ]
                          : [])
                      ]"
                      align="right"
                      minWidth="160px"
                    >
                      <template #trigger="{ toggle }">
                        <button
                          type="button"
                          class="btn-action-dots"
                          title="Document Actions"
                          aria-label="Document actions"
                          @click.stop="toggle"
                        >
                          <MoreVertical :size="18" />
                        </button>
                      </template>
                    </BaseDropdownMenu>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <!-- Transparent-Canvas Activity Log (Figma 10679:31692) -->
        <section class="activity-section">
          <div class="activity-header">
            <h2 class="activity-title">Activity Log</h2>
            <div class="activity-controls">
              <BaseDropdownMenu :items="activityFilterMenuItems" align="right" minWidth="200px">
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

          <div class="activity-timeline">
            <div
              v-for="(entry, idx) in filteredActivityLogs"
              :key="entry.id"
              class="activity-row"
            >
              <div class="activity-track">
                <span
                  class="activity-dot"
                  :class="idx === 0 ? 'activity-dot--current' : 'activity-dot--previous'"
                />
                <span v-if="idx < filteredActivityLogs.length - 1" class="activity-rail" />
              </div>
              <p class="activity-copy">
                <span class="activity-actor">{{ entry.actor }}</span>
                {{ entry.text }}
                <span class="activity-date tabular-nums">
                  — {{ formatDisplayDate(entry.date) }}
                </span>
              </p>
            </div>
          </div>
        </section>
      </div>

      <!-- Archetype 1 Right ApprovalWorkflowRail (Active Until Finalized) -->
      <aside v-if="showApprovalRail" class="rail-column">
        <ApprovalWorkflowRail
          v-model:collapsed="isFocusCollapsed"
          v-model:selected-resolution="selectedResolution"
          v-model:remark="decisionRemark"
          :steps="workflowSteps"
          :resolution-options="resolutionOptions"
          :decision-title="decisionTitle"
          :decision-description="decisionDescription"
          :submit-label="submitLabel"
          :can-decide="!isTerminal"
          :resolution-error="resolutionError"
          :remark-error="remarkError"
          @submit="handleSubmitDecision"
        />
      </aside>
    </div>

    <!-- Right Slide-Over Drawer: Returned Line Inspector -->
    <BaseDrawer
      v-model:show="showLineDrawer"
      position="right"
      width="680px"
      :title="inspectedLine ? inspectedLine.item_description : 'Return Line Details'"
    >
      <template v-if="inspectedLine" #badge>
        <BaseBadge :color="getLineSettlementBadge(inspectedLine).color" size="sm">
          {{ getLineSettlementBadge(inspectedLine).label }}
        </BaseBadge>
      </template>

      <div v-if="inspectedLine" class="drawer-stack">
        <div class="drawer-metrics-strip">
          <div class="drawer-metric-box">
            <span class="meta-label">Returned Qty</span>
            <span class="drawer-metric-val tabular-nums">
              {{ formatNumber(inspectedLine.returned_quantity) }} {{ inspectedLine.unit }}
            </span>
          </div>
          <div class="drawer-metric-box">
            <span class="meta-label">Replaced Qty</span>
            <span class="drawer-metric-val tabular-nums">
              {{ formatNumber(inspectedLine.replaced_quantity) }} {{ inspectedLine.unit }}
            </span>
          </div>
          <div class="drawer-metric-box">
            <span class="meta-label">Line Return Value</span>
            <span class="drawer-metric-val tabular-nums">
              {{
                formatCurrency(
                  Number(inspectedLine.returned_quantity || 0) *
                    Number(inspectedLine.unit_price || 0),
                  currencyCode
                )
              }}
            </span>
          </div>
        </div>

        <div class="drawer-meta-grid">
          <div class="meta-cell">
            <span class="meta-label">Return Line #</span>
            <span class="meta-value tabular-nums">#{{ inspectedLine.line_number }}</span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Source GRN Line ID</span>
            <span class="meta-value tabular-nums">GRN-L{{ inspectedLine.goods_receipt_line_id }}</span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Unit Price (PO)</span>
            <span class="meta-value tabular-nums">
              {{ formatCurrency(inspectedLine.unit_price, currencyCode) }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Stock Qty Reversed</span>
            <span class="meta-value tabular-nums">
              {{
                formatNumber(
                  Number(inspectedLine.returned_quantity || 0) *
                    Number(inspectedLine.conversion_factor || 1)
                )
              }}
              (×{{ inspectedLine.conversion_factor || 1 }})
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Credited Amount</span>
            <span class="meta-value tabular-nums">
              {{
                inspectedLine.credited_amount > 0
                  ? formatCurrency(inspectedLine.credited_amount, currencyCode)
                  : '—'
              }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Batch / Lot</span>
            <span class="meta-value tabular-nums">
              {{ inspectedLine.batch_number || inspectedLine.product_batch_id || '—' }}
            </span>
          </div>
        </div>

        <div class="prose-block">
          <span class="meta-label">Line Return Reason</span>
          <p class="prose-text">{{ inspectedLine.reason || 'No line reason recorded.' }}</p>
        </div>
      </div>
    </BaseDrawer>

    <!-- Centered Modal: Per-Line Settlement Breakdown (Post-Acknowledgment) -->
    <QuickCreateModal
      v-model:show="showSettlementModal"
      title="Record Settlement Breakdown"
      save-label="Save Breakdown"
      :show-expand-button="false"
      width="lg"
      @save="saveSettlementModal"
    >
      <div class="settlement-modal-stack">
        <FormInput
          v-model="settlementDebitNoteId"
          type="number"
          label="Accounting Supplier Debit Note #"
        />

        <div
          v-for="draft in settlementLineDrafts"
          :key="draft.id"
          class="settlement-line-box"
        >
          <div class="settlement-line-head">
            <span class="cell-primary">{{ draft.item_description }}</span>
            <span class="cell-sub tabular-nums">
              Returned {{ formatNumber(draft.returned_quantity) }} {{ draft.unit }} ·
              {{ formatCurrency(draft.returned_quantity * draft.unit_price, currencyCode) }}
            </span>
          </div>
          <div class="settlement-line-grid">
            <FormInput
              :model-value="draft.replaced_quantity"
              type="number"
              :min="0"
              label="Replaced Quantity"
              :error="getSettlementReplacedError(draft)"
              @update:model-value="(v) => (draft.replaced_quantity = v === '' ? 0 : Number(v))"
            />
            <FormInput
              :model-value="draft.credited_amount"
              type="number"
              :min="0"
              label="Credited Amount"
              :error="getSettlementCreditedError(draft)"
              @update:model-value="(v) => (draft.credited_amount = v === '' ? 0 : Number(v))"
            />
          </div>
        </div>
      </div>
    </QuickCreateModal>
  </div>

  <!-- Not Found Fallback -->
  <div v-else class="detail-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />
    <section class="detail-card">
      <p class="prose-text">Supplier return record not found.</p>
    </section>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  font-family: var(--qmt-font-family-sans, 'Inter', sans-serif);
}

.detail-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  background: transparent;
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}

.detail-layout--split {
  grid-template-columns: minmax(0, 1fr) 360px;
}

.detail-layout--collapsed {
  grid-template-columns: minmax(0, 1fr) 68px;
}

@media (max-width: 1120px) {
  .detail-layout--split,
  .detail-layout--collapsed {
    grid-template-columns: 1fr;
  }
}

.dossier-column {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.rail-column {
  position: sticky;
  top: 20px;
}

.detail-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
}

.detail-card--flush {
  padding: 0;
  gap: 0;
  overflow: hidden;
}

.card-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 20px 24px 16px;
}

.card-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.card-note {
  font-size: 12px;
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-header {
  display: flex;
  align-items: flex-start;
  gap: 16px;
}

.hero-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  flex: 1;
}

.hero-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.hero-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  line-height: 26px;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-meta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 14px;
  font-size: 13px;
  color: var(--alias-color-text-tertiary, #737373);
}

.inline-link {
  border: none;
  background: transparent;
  padding: 0;
  font: inherit;
  font-weight: 500;
  color: var(--alias-color-text-brand, #0b529c);
  cursor: pointer;
}

.inline-link:hover {
  text-decoration: underline;
}

.alert-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.meta-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 24px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

@media (max-width: 760px) {
  .meta-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.meta-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.meta-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

/* Flush Data Tables */
.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table thead th {
  height: 36px;
  padding: 0 16px;
  text-align: left;
  font-size: 12px;
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table tbody td {
  padding: 12px 16px;
  font-size: 13px;
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.erp-row {
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.erp-row:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
}

.th-lead,
.td-lead {
  padding-left: 24px !important;
}

.th-num,
.td-num {
  text-align: right !important;
}

.td-amount {
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040) !important;
}

.th-actions,
.td-actions {
  width: 72px;
  text-align: center !important;
  padding-right: 24px !important;
}

.lead-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-size: 13px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-sub {
  font-size: 12px;
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-nowrap {
  white-space: nowrap;
}

.cell-truncate {
  display: inline-block;
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--alias-color-icon-secondary, #404040);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  outline: none !important;
}

.btn-action-dots:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
}

.collapsible-note {
  font-size: 12px;
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.collapsible-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.prose-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.prose-text {
  margin: 0;
  font-size: 14px;
  line-height: 22px;
  color: var(--alias-color-text-secondary, #404040);
}

.doc-header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.hidden-file-input {
  display: none;
}

.empty-table-cell {
  text-align: center;
  padding: 28px 16px !important;
  color: var(--alias-color-text-tertiary, #737373);
}

/* Transparent-Canvas Activity Log (Figma 10679:31692) */
.activity-section {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding-top: 8px;
  background: transparent;
}

.activity-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.activity-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 28px;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}

.activity-timeline {
  display: flex;
  flex-direction: column;
}

.activity-row {
  display: flex;
  align-items: stretch;
  gap: 14px;
}

.activity-track {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 12px;
  flex-shrink: 0;
  padding-top: 9px;
}

.activity-dot {
  width: 5px;
  height: 5px;
  border-radius: 9999px;
  flex-shrink: 0;
}

.activity-dot--current {
  background: var(--alias-color-icon-secondary, #404040);
}

.activity-dot--previous {
  background: var(--alias-color-icon-tertiary, #737373);
}

.activity-rail {
  width: 1px;
  flex: 1;
  min-height: 20px;
  margin: 8px 0;
  background: var(--alias-color-border-subtle, #e5e5e5);
}

.activity-copy {
  margin: 0;
  padding-bottom: 18px;
  font-size: 16px;
  font-weight: 400;
  line-height: 24px;
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-actor {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-date {
  color: var(--alias-color-text-tertiary, #737373);
}

/* Right Line Drawer & Settlement Modal */
.drawer-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.drawer-metrics-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.drawer-metric-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 14px;
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
}

.drawer-metric-val {
  font-size: 15px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.drawer-meta-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 20px;
  padding: 16px 0;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.settlement-modal-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.settlement-line-box {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px;
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
}

.settlement-line-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.settlement-line-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}
</style>
