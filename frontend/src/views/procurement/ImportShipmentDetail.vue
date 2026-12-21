<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  MoreVertical,
  Plus,
  Filter,
  Printer,
  Edit2,
  ExternalLink,
  Ship,
  CheckCircle2,
  Send,
  FileCheck,
  DollarSign,
  Landmark,
  Lock
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import ApprovalWorkflowRail, {
  type ApprovalWorkflowStep,
  type ApprovalResolutionOption
} from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge, { type BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { getSupplierLogoUrl } from './supplierData';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { formatDisplayDate } from '../../utils/dateFormat';
import { purchaseOrdersStore } from './purchaseOrderData';
import {
  importShipmentsStore,
  computeShipmentLandedSummary,
  getShipmentOrderAllocations,
  formatImportCurrency,
  formatImportEnum,
  shipmentStatusBadgeColor,
  paymentModeBadgeColor,
  documentReviewBadgeColor,
  chargeStatusBadgeColor,
  lcAmendmentStatusBadgeColor,
  documentReviewResultOptions,
  importChargeTypeOptions,
  chargeAllocationBasisOptions,
  editableImportChargeStatusOptions,
  lcAmendmentTypeOptions,
  lcAmendmentStatusOptions,
  clearingAgentOptions,
  insurerOptions,
  inlandTransporterOptions,
  getLiveCurrencyOptions,
  getLiveAgentInvoiceOptions,
  isRecoverableChargeType,
  decideShipmentApproval,
  verifyImportDocument,
  addOrActualizeImportCharge,
  recordLcAmendment,
  approveOrRejectLcAmendment,
  advanceImportShipmentStatus,
  handoverLandedCostToAccounting,
  type ImportDocumentRecord,
  type ImportChargeRecord,
  type ImportLcAmendmentRecord,
  type DocumentReviewResult,
  type ImportChargeType,
  type ChargeAllocationBasis,
  type ImportChargeStatus,
  type LcAmendmentType,
  type LcAmendmentStatus
} from './importShipmentData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmAction } = useConfirmDelete();

const shipment = computed(() => {
  const id = Number(route.params.id);
  return importShipmentsStore.value.find((s) => s.id === id) ?? null;
});

const landedSummary = computed(() =>
  shipment.value
    ? computeShipmentLandedSummary(shipment.value)
    : {
        fobInBirr: 0,
        allocatableChargesBirr: 0,
        recoverableTaxBirr: 0,
        estimatedChargesBirr: 0,
        actualChargesBirr: 0,
        totalChargesBirr: 0,
        totalLandedCostBirr: 0,
        blockingMandatoryDocs: []
      }
);

const orderAllocations = computed(() =>
  shipment.value ? getShipmentOrderAllocations(shipment.value) : []
);

const compliantDocsCount = computed(() =>
  shipment.value
    ? shipment.value.documents.filter(
        (d) => d.review_result === 'compliant' || d.review_result === 'waived'
      ).length
    : 0
);

const hasBlockingDocsAlert = computed(() =>
  Boolean(
    shipment.value &&
      landedSummary.value.blockingMandatoryDocs.length > 0 &&
      !['cleared', 'received', 'costed', 'closed', 'cancelled'].includes(shipment.value.status)
  )
);

const hasHeroAlerts = computed(() =>
  Boolean(
    shipment.value &&
      (shipment.value.status === 'planned' ||
        hasBlockingDocsAlert.value ||
        Boolean(shipment.value.landed_cost_ref))
  )
);

const isApprovalActive = computed(() => shipment.value?.status === 'planned');
const isRailCollapsed = ref(false);
const approvalResolution = ref('approve');
const approvalRemark = ref('');
const approvalRemarkError = ref('');

const approvalResolutionOptions: ApprovalResolutionOption[] = [
  { value: 'approve', label: 'Approve & Open Execution' },
  { value: 'return', label: 'Return for Revision' },
  { value: 'reject', label: 'Cancel Planned Shipment' }
];

const canEditCharges = computed(() =>
  Boolean(
    shipment.value &&
      shipment.value.state === 'active' &&
      !['costed', 'closed', 'cancelled'].includes(shipment.value.status)
  )
);

const hasLivePo = (poId: number): boolean => purchaseOrdersStore.value.some((p) => p.id === poId);

const railSteps = computed<ApprovalWorkflowStep[]>(() => {
  if (!shipment.value) return [];
  let foundPending = false;
  return shipment.value.approvals.map((a) => {
    let state: 'done' | 'active' | 'queued' | 'error' = 'queued';
    if (a.status === 'approved') state = 'done';
    else if (a.status === 'rejected' || a.status === 'returned') state = 'error';
    else if (!foundPending) {
      foundPending = true;
      state = 'active';
    }
    return {
      id: a.step_order,
      title: a.step_name,
      subtitle: `${a.approver_name} · ${a.approver_role}`,
      timestamp: a.decided_at ? formatDisplayDate(a.decided_at.slice(0, 10)) : undefined,
      remarks: a.comment || undefined,
      state
    };
  });
});

const handleApprovalSubmit = () => {
  if (!shipment.value) return;
  approvalRemarkError.value = '';
  const decision =
    approvalResolution.value === 'approve'
      ? 'approved'
      : approvalResolution.value === 'return'
        ? 'returned'
        : 'rejected';
  const res = decideShipmentApproval(shipment.value.id, decision, approvalRemark.value);
  if (res.ok) {
    approvalRemark.value = '';
    toast.success(res.message);
  } else {
    approvalRemarkError.value = res.message;
    toast.error(res.message);
  }
};

// ─── Top-Right Lifecycle Progression CTA ────────────────────────────────────
const primaryLifecycleAction = computed(() => {
  if (!shipment.value) return null;
  switch (shipment.value.status) {
    case 'lc_opened':
      return { label: 'Mark Shipped', nextStatus: 'shipped' as const, icon: Ship };
    case 'shipped':
      return { label: 'Mark In Transit', nextStatus: 'in_transit' as const, icon: Ship };
    case 'in_transit':
      return { label: 'Record Port Arrival', nextStatus: 'arrived' as const, icon: CheckCircle2 };
    case 'arrived':
      return { label: 'Start Clearance', nextStatus: 'under_clearance' as const, icon: FileCheck };
    case 'under_clearance':
      return { label: 'Mark Customs Cleared', nextStatus: 'cleared' as const, icon: CheckCircle2 };
    case 'cleared':
      return { label: 'Confirm Store Receipt', nextStatus: 'received' as const, icon: CheckCircle2 };
    case 'received':
      return { label: 'Hand Over Landed Cost', action: 'handover' as const, icon: Send };
    case 'costed':
      return { label: 'Close Shipment', nextStatus: 'closed' as const, icon: Lock };
    default:
      return null;
  }
});

const handlePrimaryLifecycleAction = async () => {
  if (!shipment.value || !primaryLifecycleAction.value) return;
  if ('action' in primaryLifecycleAction.value && primaryLifecycleAction.value.action === 'handover') {
    const confirmed = await confirmAction({
      tone: 'primary',
      title: `Hand over ${shipment.value.shipment_number} to Accounting?`,
      entityType: 'Import Shipment',
      entityName: shipment.value.shipment_number,
      message: 'Allocatable import charges will be frozen and posted to Accounting for inventory valuation.',
      confirmLabel: 'Hand Over'
    });
    if (!confirmed) return;
    const res = handoverLandedCostToAccounting(shipment.value.id);
    if (res.ok) toast.success(res.message);
    else toast.error(res.message);
    return;
  }
  if ('nextStatus' in primaryLifecycleAction.value) {
    const res = advanceImportShipmentStatus(shipment.value.id, primaryLifecycleAction.value.nextStatus);
    if (res.ok) toast.success(res.message);
    else toast.error(res.message);
  }
};

const handleHandoverShortcut = async () => {
  if (!shipment.value) return;
  const confirmed = await confirmAction({
    tone: 'primary',
    title: `Hand over ${shipment.value.shipment_number} to Accounting?`,
    entityType: 'Import Shipment',
    entityName: shipment.value.shipment_number,
    message: 'Allocatable import charges will be frozen and handed over to Accounting.',
    confirmLabel: 'Hand Over'
  });
  if (!confirmed) return;
  const res = handoverLandedCostToAccounting(shipment.value.id);
  if (res.ok) toast.success(res.message);
  else toast.error(res.message);
};

const overflowMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!shipment.value) return [];
  const items: DropdownMenuItem[] = [];
  if (['planned', 'lc_opened', 'shipped', 'in_transit'].includes(shipment.value.status)) {
    items.push({
      key: 'edit',
      label: 'Edit Shipment',
      icon: Edit2,
      onClick: () => router.push(`/procurement/import-shipments/${shipment.value!.id}/edit`)
    });
  }
  if (canEditCharges.value) {
    items.push({
      key: 'add-charge',
      label: 'Add Import Charge',
      icon: DollarSign,
      onClick: () => openChargeModal(null)
    });
  }
  if (
    shipment.value.payment_mode === 'letter_of_credit' &&
    !['closed', 'cancelled'].includes(shipment.value.status)
  ) {
    items.push({
      key: 'lc-amend',
      label: 'Record LC Amendment',
      icon: Landmark,
      onClick: openLcAmendmentModal
    });
  }
  if (
    ['cleared', 'received'].includes(shipment.value.status) &&
    shipment.value.landed_cost_id === null
  ) {
    items.push({
      key: 'handover',
      label: 'Hand Over Landed Cost',
      icon: Send,
      onClick: () => handleHandoverShortcut()
    });
  }
  items.push({ key: 'div-print', divider: true });
  items.push({
    key: 'print',
    label: 'Print Dossier',
    icon: Printer,
    onClick: () => window.print()
  });
  return items;
});

// ─── Unified Right Slide-Over Inspector Drawer ──────────────────────────────
const drawerOpen = ref(false);
const drawerTitle = ref('');
const drawerBadge = ref<{ label: string; color: BadgeColor } | null>(null);
const drawerPayload = ref<{
  fields: Array<{ label: string; value: string; tabular?: boolean }>;
  remarks?: string | null;
  primaryAction?: { label: string; onClick: () => void };
} | null>(null);

const openDocumentDrawer = (doc: ImportDocumentRecord) => {
  drawerTitle.value = formatImportEnum(doc.document_type);
  drawerBadge.value = {
    label: formatImportEnum(doc.review_result),
    color: documentReviewBadgeColor(doc.review_result)
  };
  drawerPayload.value = {
    fields: [
      { label: 'Reference Number', value: doc.reference_number || '—', tabular: true },
      { label: 'Mandatory for Clearance', value: doc.is_mandatory ? 'Yes (Blocking)' : 'Optional' },
      { label: 'Original Received', value: doc.is_original_received ? 'Yes' : 'Not yet received' },
      { label: 'Issued Date', value: doc.issued_at ? formatDisplayDate(doc.issued_at) : '—', tabular: true },
      { label: 'Expiry Date', value: doc.expires_at ? formatDisplayDate(doc.expires_at) : '—', tabular: true },
      { label: 'Verified By', value: doc.verified_by || 'Pending verification' }
    ],
    remarks: doc.remarks,
    primaryAction:
      shipment.value && !['closed', 'cancelled'].includes(shipment.value.status)
        ? {
            label: 'Verify Document',
            onClick: () => {
              drawerOpen.value = false;
              openVerifyDocModal(doc);
            }
          }
        : undefined
  };
  drawerOpen.value = true;
};

const openChargeDrawer = (ch: ImportChargeRecord) => {
  drawerTitle.value = formatImportEnum(ch.charge_type);
  drawerBadge.value = {
    label: formatImportEnum(ch.status),
    color: chargeStatusBadgeColor(ch.status)
  };
  drawerPayload.value = {
    fields: [
      { label: 'Description', value: ch.description },
      { label: 'Original Amount', value: formatImportCurrency(ch.charge_amount, ch.currency_code), tabular: true },
      { label: 'ETB Base Amount', value: formatImportCurrency(ch.base_amount, 'ETB'), tabular: true },
      { label: 'Cost Treatment', value: ch.is_recoverable ? 'Recoverable VAT (Non-Capitalized)' : 'Capitalized Landed Cost' },
      { label: 'Allocation Basis', value: formatImportEnum(ch.allocation_basis) },
      { label: 'Incurred Date', value: formatDisplayDate(ch.incurred_at), tabular: true },
      { label: 'Reference #', value: ch.reference_number || '—', tabular: true },
      { label: 'Service Provider', value: ch.supplier_name || '—' },
      { label: 'Linked Agent Invoice', value: ch.supplier_invoice_number || '—', tabular: true }
    ],
    remarks: null,
    primaryAction:
      canEditCharges.value && ch.status !== 'allocated'
        ? {
            label: 'Edit Charge',
            onClick: () => {
              drawerOpen.value = false;
              openChargeModal(ch);
            }
          }
        : undefined
  };
  drawerOpen.value = true;
};

const openAmendmentDrawer = (am: ImportLcAmendmentRecord) => {
  drawerTitle.value = `LC Amendment #${am.amendment_number}`;
  drawerBadge.value = {
    label: formatImportEnum(am.status),
    color: lcAmendmentStatusBadgeColor(am.status)
  };
  drawerPayload.value = {
    fields: [
      { label: 'Amendment Type', value: formatImportEnum(am.amendment_type) },
      { label: 'Requested Date', value: formatDisplayDate(am.requested_at), tabular: true },
      { label: 'Bank Reference', value: am.bank_reference || '—', tabular: true },
      { label: 'Bank Charge (ETB)', value: formatImportCurrency(am.bank_charge, 'ETB'), tabular: true },
      { label: 'New Expiry Date', value: am.new_expiry ? formatDisplayDate(am.new_expiry) : 'Unchanged', tabular: true },
      {
        label: 'New Latest Shipment',
        value: am.new_latest_shipment_date ? formatDisplayDate(am.new_latest_shipment_date) : 'Unchanged',
        tabular: true
      }
    ],
    remarks: am.reason
  };
  drawerOpen.value = true;
};

// ─── Modals ─────────────────────────────────────────────────────────────────
const verifyDocModalOpen = ref(false);
const verifyDocForm = ref({
  documentId: 0,
  referenceNumber: '',
  isOriginalReceived: false,
  reviewResult: 'compliant' as DocumentReviewResult,
  remarks: ''
});

function openVerifyDocModal(doc: ImportDocumentRecord) {
  verifyDocForm.value = {
    documentId: doc.id,
    referenceNumber: doc.reference_number || '',
    isOriginalReceived: doc.is_original_received,
    reviewResult: doc.review_result,
    remarks: doc.remarks || ''
  };
  verifyDocModalOpen.value = true;
}

const submitVerifyDoc = () => {
  if (!shipment.value) return;
  const res = verifyImportDocument({
    shipmentId: shipment.value.id,
    documentId: verifyDocForm.value.documentId,
    referenceNumber: verifyDocForm.value.referenceNumber,
    isOriginalReceived: verifyDocForm.value.isOriginalReceived,
    reviewResult: verifyDocForm.value.reviewResult,
    remarks: verifyDocForm.value.remarks
  });
  if (res.ok) {
    toast.success(res.message);
    verifyDocModalOpen.value = false;
  } else {
    toast.error(res.message);
  }
};

const currencyOptions = computed(() => getLiveCurrencyOptions());
const agentInvoiceOptions = computed(() =>
  getLiveAgentInvoiceOptions().map((o) => ({ value: o.value, label: o.label }))
);
const allServiceProviderOptions = [
  ...clearingAgentOptions,
  ...insurerOptions,
  ...inlandTransporterOptions
];

const chargeModalOpen = ref(false);
const chargeForm = ref({
  chargeId: null as number | null,
  chargeType: 'port_handling' as ImportChargeType,
  description: '',
  chargeAmount: '',
  currencyId: '1',
  exchangeRate: '',
  isRecoverable: false,
  isAllocatable: true,
  allocationBasis: 'value' as ChargeAllocationBasis,
  incurredAt: new Date().toISOString().slice(0, 10),
  referenceNumber: '',
  supplierId: '',
  supplierInvoiceReferenceId: '',
  status: 'actual' as ImportChargeStatus
});

function openChargeModal(existing: ImportChargeRecord | null) {
  if (existing) {
    chargeForm.value = {
      chargeId: existing.id,
      chargeType: existing.charge_type,
      description: existing.description,
      chargeAmount: String(existing.charge_amount),
      currencyId: String(existing.currency_id),
      exchangeRate: existing.exchange_rate ? String(existing.exchange_rate) : '',
      isRecoverable: existing.is_recoverable,
      isAllocatable: existing.is_allocatable,
      allocationBasis: existing.allocation_basis,
      incurredAt: existing.incurred_at,
      referenceNumber: existing.reference_number || '',
      supplierId: existing.supplier_id ? String(existing.supplier_id) : '',
      supplierInvoiceReferenceId: existing.supplier_invoice_reference_id
        ? String(existing.supplier_invoice_reference_id)
        : '',
      status: existing.status === 'allocated' ? 'approved' : existing.status
    };
  } else {
    chargeForm.value = {
      chargeId: null,
      chargeType: 'port_handling',
      description: '',
      chargeAmount: '',
      currencyId: '1',
      exchangeRate: shipment.value?.exchange_rate ? String(shipment.value.exchange_rate) : '',
      isRecoverable: false,
      isAllocatable: true,
      allocationBasis: 'value',
      incurredAt: new Date().toISOString().slice(0, 10),
      referenceNumber: '',
      supplierId: shipment.value?.clearing_agent_supplier_id
        ? String(shipment.value.clearing_agent_supplier_id)
        : '',
      supplierInvoiceReferenceId: '',
      status: 'actual'
    };
  }
  chargeModalOpen.value = true;
}

const onModalChargeTypeChange = () => {
  if (isRecoverableChargeType(chargeForm.value.chargeType)) {
    chargeForm.value.isRecoverable = true;
    chargeForm.value.isAllocatable = false;
  }
};

const submitChargeModal = () => {
  if (!shipment.value) return;
  const res = addOrActualizeImportCharge({
    shipmentId: shipment.value.id,
    chargeId: chargeForm.value.chargeId,
    chargeType: chargeForm.value.chargeType,
    description: chargeForm.value.description,
    chargeAmount: Number(chargeForm.value.chargeAmount || 0),
    currencyId: Number(chargeForm.value.currencyId || 1),
    exchangeRate: chargeForm.value.exchangeRate ? Number(chargeForm.value.exchangeRate) : null,
    isRecoverable: chargeForm.value.isRecoverable,
    isAllocatable: chargeForm.value.isAllocatable,
    allocationBasis: chargeForm.value.allocationBasis,
    incurredAt: chargeForm.value.incurredAt,
    referenceNumber: chargeForm.value.referenceNumber,
    supplierId: chargeForm.value.supplierId ? Number(chargeForm.value.supplierId) : null,
    supplierInvoiceReferenceId: chargeForm.value.supplierInvoiceReferenceId
      ? Number(chargeForm.value.supplierInvoiceReferenceId)
      : null,
    status: chargeForm.value.status
  });
  if (res.ok) {
    toast.success(res.message);
    chargeModalOpen.value = false;
  } else {
    toast.error(res.message);
  }
};

const lcModalOpen = ref(false);
const lcForm = ref({
  amendmentType: 'expiry_extension' as LcAmendmentType,
  requestedAt: new Date().toISOString().slice(0, 10),
  bankReference: '',
  newExpiry: '',
  newLatestShipmentDate: '',
  newExpectedArrivalAt: '',
  newAmount: '',
  bankCharge: '0',
  reason: '',
  status: 'requested' as LcAmendmentStatus
});

function openLcAmendmentModal() {
  lcForm.value = {
    amendmentType: 'expiry_extension',
    requestedAt: new Date().toISOString().slice(0, 10),
    bankReference: '',
    newExpiry: '',
    newLatestShipmentDate: '',
    newExpectedArrivalAt: '',
    newAmount: '',
    bankCharge: '0',
    reason: '',
    status: 'requested'
  };
  lcModalOpen.value = true;
}

const submitLcAmendment = () => {
  if (!shipment.value) return;
  const res = recordLcAmendment({
    shipmentId: shipment.value.id,
    amendmentType: lcForm.value.amendmentType,
    requestedAt: lcForm.value.requestedAt,
    bankReference: lcForm.value.bankReference,
    newExpiry: lcForm.value.newExpiry || null,
    newLatestShipmentDate: lcForm.value.newLatestShipmentDate || null,
    newExpectedArrivalAt: lcForm.value.newExpectedArrivalAt || null,
    newAmount: lcForm.value.newAmount ? Number(lcForm.value.newAmount) : null,
    bankCharge: Number(lcForm.value.bankCharge || 0),
    reason: lcForm.value.reason,
    status: lcForm.value.status
  });
  if (res.ok) {
    toast.success(res.message);
    lcModalOpen.value = false;
  } else {
    toast.error(res.message);
  }
};

const handleDecideAmendment = (amendmentId: number, approve: boolean) => {
  if (!shipment.value) return;
  const res = approveOrRejectLcAmendment(shipment.value.id, amendmentId, approve);
  if (res.ok) toast.success(res.message);
  else toast.error(res.message);
};

// ─── Transparent-Canvas Activity Log (Figma 10679:31692) ────────────────────
const activityCategory = ref<'all' | 'workflow' | 'documents' | 'charges'>('all');

interface ActivityItem {
  id: string;
  category: 'workflow' | 'documents' | 'charges';
  actor: string;
  message: string;
  dateLabel: string;
  actionLabel?: string;
  onAction?: () => void;
}

const activityEntries = computed<ActivityItem[]>(() => {
  if (!shipment.value) return [];
  const entries: ActivityItem[] = [];

  if (shipment.value.landed_cost_ref) {
    entries.push({
      id: 'handover',
      category: 'charges',
      actor: 'Accounting Integration',
      message: `posted landed cost handover ${shipment.value.landed_cost_ref} for ${formatImportCurrency(landedSummary.value.allocatableChargesBirr, 'ETB')} allocatable charges`,
      dateLabel: shipment.value.customs_cleared_at
        ? formatDisplayDate(shipment.value.customs_cleared_at)
        : 'Completed'
    });
  }

  for (const am of shipment.value.lc_amendments) {
    entries.push({
      id: `am-${am.id}`,
      category: 'workflow',
      actor: 'Trade Finance Desk',
      message: `recorded LC Amendment #${am.amendment_number} (${formatImportEnum(am.amendment_type)} — ${formatImportEnum(am.status)})`,
      dateLabel: formatDisplayDate(am.requested_at),
      actionLabel: 'Inspect Amendment',
      onAction: () => openAmendmentDrawer(am)
    });
  }

  for (const doc of shipment.value.documents) {
    if (doc.verified_at) {
      entries.push({
        id: `doc-${doc.id}`,
        category: 'documents',
        actor: doc.verified_by || 'Import Desk',
        message: `verified ${formatImportEnum(doc.document_type)} as ${formatImportEnum(doc.review_result)}`,
        dateLabel: formatDisplayDate(doc.verified_at.slice(0, 10)),
        actionLabel: 'View Document',
        onAction: () => openDocumentDrawer(doc)
      });
    }
  }

  for (const ch of shipment.value.charges) {
    entries.push({
      id: `ch-${ch.id}`,
      category: 'charges',
      actor: ch.supplier_name || 'Import Logistics',
      message: `logged ${formatImportEnum(ch.charge_type)} for ${formatImportCurrency(ch.base_amount, 'ETB')} (${formatImportEnum(ch.status)})`,
      dateLabel: formatDisplayDate(ch.incurred_at),
      actionLabel: 'Inspect Charge',
      onAction: () => openChargeDrawer(ch)
    });
  }

  for (const ap of [...shipment.value.approvals].reverse()) {
    entries.push({
      id: `ap-${ap.step_order}`,
      category: 'workflow',
      actor: ap.approver_name,
      message: `${ap.status === 'pending' ? 'assigned to' : `${ap.status}`} ${ap.step_name}`,
      dateLabel: ap.decided_at ? formatDisplayDate(ap.decided_at.slice(0, 10)) : 'Pending'
    });
  }

  return entries;
});

const filteredActivityEntries = computed(() =>
  activityCategory.value === 'all'
    ? activityEntries.value
    : activityEntries.value.filter((e) => e.category === activityCategory.value)
);

const activityFilterMenuItems = computed<DropdownMenuItem[]>(() => [
  { key: 'all', label: 'All Activity', selected: activityCategory.value === 'all', onClick: () => (activityCategory.value = 'all') },
  { key: 'workflow', label: 'Workflow & LC', selected: activityCategory.value === 'workflow', onClick: () => (activityCategory.value = 'workflow') },
  { key: 'documents', label: 'Customs Documents', selected: activityCategory.value === 'documents', onClick: () => (activityCategory.value = 'documents') },
  { key: 'charges', label: 'Import Charges', selected: activityCategory.value === 'charges', onClick: () => (activityCategory.value = 'charges') }
]);

const activityMoreMenuItems: DropdownMenuItem[] = [
  {
    key: 'copy-ref',
    label: 'Copy Shipment Reference',
    onClick: () => {
      if (shipment.value) {
        navigator.clipboard?.writeText(shipment.value.shipment_number);
        toast.info(`Copied ${shipment.value.shipment_number} to clipboard.`);
      }
    }
  }
];
</script>

<template>
  <div v-if="shipment" class="detail-page">
    <!-- Transparent Top Breadcrumb Bar (Status Sealed Inside #badge) -->
    <div class="detail-top-bar">
      <AppBreadcrumb
        :items="[
          { label: 'Import Shipments', to: '/procurement/import-shipments' },
          { label: shipment.shipment_number }
        ]"
        :noMargin="true"
      >
        <template #badge>
          <BaseBadge :color="shipmentStatusBadgeColor(shipment.status)" size="sm">
            {{ formatImportEnum(shipment.status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="!isApprovalActive && shipment.state === 'active'" class="detail-top-actions">
        <BaseDropdownMenu :items="overflowMenuItems" align="right" minWidth="220px">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="sm"
              :iconOnly="true"
              aria-label="More actions"
              @click.stop="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
        <AppButton
          v-if="primaryLifecycleAction"
          variant="primary"
          size="sm"
          @click="handlePrimaryLifecycleAction"
        >
          <template #icon-left><component :is="primaryLifecycleAction.icon" :size="15" /></template>
          {{ primaryLifecycleAction.label }}
        </AppButton>
      </div>
    </div>

    <!-- Main Layout: Archetype 1 Rail while Planned, Full-Width once Active -->
    <div :class="['detail-layout', { 'has-rail': isApprovalActive, 'rail-focused': isRailCollapsed }]">
      <div class="detail-main">
        <!-- Hero Dossier Card (Contextual Alerts Nested Inside Owning Card) -->
        <section class="detail-card">
          <div class="hero-header">
            <BaseAvatar
              :src="getSupplierLogoUrl(shipment.supplier_id, shipment.supplier_name)"
              :name="shipment.supplier_name"
              size="lg"
              status="company"
              :bordered="true"
              :placeholder="!getSupplierLogoUrl(shipment.supplier_id, shipment.supplier_name)"
            />
            <div class="hero-body">
              <div class="hero-title-row">
                <h1 class="hero-title tabular-nums">{{ shipment.shipment_number }}</h1>
                <BaseBadge :color="paymentModeBadgeColor(shipment.payment_mode)" size="sm">
                  {{ formatImportEnum(shipment.payment_mode) }}
                </BaseBadge>
              </div>
              <div class="hero-meta-row">
                <span class="meta-supplier">{{ shipment.supplier_name }}</span>
                <span>
                  {{ shipment.port_of_loading || 'Origin' }} → {{ shipment.port_of_discharge || 'Port' }} → {{ shipment.final_destination || 'Destination' }}
                </span>
              </div>
            </div>
          </div>

          <div v-if="hasHeroAlerts" class="alert-stack">
            <BaseAlert
              v-if="shipment.status === 'planned'"
              type="subtle"
              status="info"
              title="Shipment Plan Pending Authorization"
              description="Review corridor routing, linked POs, and LC details before approving shipment execution."
            >
              <template #title-badge>
                <BaseBadge color="blue" size="sm">Editable</BaseBadge>
              </template>
              <template #button>
                <AppButton
                  variant="secondary-gray"
                  size="sm"
                  @click="router.push(`/procurement/import-shipments/${shipment.id}/edit`)"
                >
                  <template #icon-left><Edit2 :size="14" /></template>
                  Edit Shipment
                </AppButton>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="hasBlockingDocsAlert"
              type="subtle"
              status="warning"
              title="Customs Clearance Blocked by Pending Originals"
              :description="`${landedSummary.blockingMandatoryDocs.length} mandatory document(s) require Original Received and Compliant verification before customs clearance.`"
            >
              <template #title-badge>
                <BaseBadge color="warning" size="sm">
                  {{ landedSummary.blockingMandatoryDocs.length }} Pending
                </BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="shipment.landed_cost_ref"
              type="subtle"
              status="success"
              title="Landed Cost Posted to Accounting"
              :description="`Allocatable import charges were handed over under reference ${shipment.landed_cost_ref}. Charges are now locked.`"
            >
              <template #title-badge>
                <BaseBadge color="success" size="sm">{{ shipment.landed_cost_ref }}</BaseBadge>
              </template>
            </BaseAlert>
          </div>

          <!-- 3-Column Financial & Logistics Metadata Grid -->
          <div class="meta-grid">
            <div class="meta-cell">
              <span class="meta-label">FOB Value ({{ shipment.currency_code }})</span>
              <span class="meta-value tabular-nums">
                <MoneyValue :value="formatImportCurrency(shipment.goods_value_fob, shipment.currency_code)" />
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Allocatable Charges (ETB)</span>
              <span class="meta-value tabular-nums">
                <MoneyValue :value="formatImportCurrency(landedSummary.allocatableChargesBirr, 'ETB')" />
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Total Landed Cost (ETB)</span>
              <span class="meta-value meta-value--brand tabular-nums">
                <MoneyValue :value="formatImportCurrency(landedSummary.totalLandedCostBirr, 'ETB')" />
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Recoverable Import VAT</span>
              <span class="meta-value tabular-nums">
                <MoneyValue :value="formatImportCurrency(landedSummary.recoverableTaxBirr, 'ETB')" />
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Shipment Mode & Incoterm</span>
              <span class="meta-value">
                {{ formatImportEnum(shipment.shipment_mode) }} · {{ shipment.incoterm.toUpperCase() }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Customs FX Rate</span>
              <span class="meta-value tabular-nums">
                {{ shipment.exchange_rate ? `1 ${shipment.currency_code} = ${shipment.exchange_rate.toFixed(2)} ETB` : 'Not frozen' }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Vessel / Flight</span>
              <span class="meta-value">{{ shipment.vessel_or_flight || '—' }}</span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Shipped / ETA</span>
              <span class="meta-value tabular-nums">
                {{ shipment.shipped_at ? formatDisplayDate(shipment.shipped_at) : '—' }} →
                {{ shipment.estimated_arrival_at ? formatDisplayDate(shipment.estimated_arrival_at) : '—' }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Arrival / Clearance</span>
              <span class="meta-value tabular-nums">
                {{
                  shipment.customs_cleared_at
                    ? `Cleared ${formatDisplayDate(shipment.customs_cleared_at)}`
                    : shipment.actual_arrival_at
                      ? `Arrived ${formatDisplayDate(shipment.actual_arrival_at)}`
                      : 'Pending'
                }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Weight & Volume</span>
              <span class="meta-value tabular-nums">
                {{
                  shipment.gross_weight
                    ? `${shipment.gross_weight.toLocaleString('en-US')} kg · ${shipment.volume_cbm ?? 0} CBM`
                    : '—'
                }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Containers / Demurrage</span>
              <span class="meta-value tabular-nums">
                {{
                  shipment.container_numbers.length
                    ? `${shipment.container_numbers.join(', ')} (${shipment.demurrage_days}d)`
                    : `No containers (${shipment.demurrage_days}d)`
                }}
              </span>
            </div>
            <div v-if="shipment.payment_mode === 'letter_of_credit'" class="meta-cell">
              <span class="meta-label">LC Reference & Expiry</span>
              <span class="meta-value tabular-nums">
                {{ shipment.letter_of_credit_number || '—' }}
                <template v-if="shipment.letter_of_credit_expiry">
                  · {{ formatDisplayDate(shipment.letter_of_credit_expiry) }}
                </template>
              </span>
            </div>
          </div>
        </section>

        <!-- Card 2: Linked Purchase Orders (Flush Table) -->
        <section class="detail-card detail-card--flush">
          <div class="card-header-bar">
            <h2 class="card-title">Linked Purchase Orders</h2>
            <span class="card-note tabular-nums">
              {{ orderAllocations.length }} PO{{ orderAllocations.length === 1 ? '' : 's' }} · Proportional FOB Split
            </span>
          </div>
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Purchase Order</th>
                  <th class="th-num">PO FOB Value</th>
                  <th class="th-num">Share (%)</th>
                  <th class="th-num">Allocated Charges (ETB)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="orderAllocations.length === 0">
                  <td colspan="4" class="empty-table-cell">No linked purchase orders recorded.</td>
                </tr>
                <tr v-for="alloc in orderAllocations" :key="alloc.order.id">
                  <td class="td-lead">
                    <div class="lead-stack">
                      <button
                        v-if="hasLivePo(alloc.order.purchase_order_id)"
                        type="button"
                        class="inline-link tabular-nums"
                        @click="router.push(`/procurement/orders/${alloc.order.purchase_order_id}`)"
                      >
                        {{ alloc.order.purchase_order_number }}
                        <ExternalLink :size="13" />
                      </button>
                      <span v-else class="cell-primary tabular-nums">
                        {{ alloc.order.purchase_order_number }}
                      </span>
                      <span class="cell-sub">{{ alloc.order.po_description }}</span>
                    </div>
                  </td>
                  <td class="td-num">
                    <span class="tabular-nums">
                      <MoneyValue :value="formatImportCurrency(alloc.order.po_fob_value, alloc.order.po_currency_code)" />
                    </span>
                  </td>
                  <td class="td-num">
                    <span class="tabular-nums">{{ alloc.sharePercent.toFixed(1) }}%</span>
                  </td>
                  <td class="td-num td-amount">
                    <span class="tabular-nums">
                      <MoneyValue :value="formatImportCurrency(alloc.allocatedChargesBirr, 'ETB')" />
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- Collapsed Flush Collapsible 1: Customs Document Checklist -->
        <BaseCollapsible title="Customs Document Checklist" :default-open="false" flush radius="md">
          <template #header-right>
            <span class="collapsible-note tabular-nums">
              {{ compliantDocsCount }} / {{ shipment.documents.length }} Compliant
            </span>
          </template>
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Document Type</th>
                  <th>Reference #</th>
                  <th>Original</th>
                  <th>Review Status</th>
                  <th class="th-num">Action</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="shipment.documents.length === 0">
                  <td colspan="5" class="empty-table-cell">No customs documents listed.</td>
                </tr>
                <tr
                  v-for="doc in shipment.documents"
                  :key="doc.id"
                  class="erp-row"
                  @click="openDocumentDrawer(doc)"
                >
                  <td class="td-lead">
                    <div class="lead-stack">
                      <span class="cell-primary">{{ formatImportEnum(doc.document_type) }}</span>
                      <span class="cell-sub">
                        {{ doc.is_mandatory ? 'Mandatory for clearance' : 'Optional supporting document' }}
                      </span>
                    </div>
                  </td>
                  <td>
                    <span class="tabular-nums">{{ doc.reference_number || '—' }}</span>
                  </td>
                  <td>
                    <BaseBadge :color="doc.is_original_received ? 'success' : 'warning'" size="sm">
                      {{ doc.is_original_received ? 'Original Received' : 'Pending Original' }}
                    </BaseBadge>
                  </td>
                  <td>
                    <BaseBadge :color="documentReviewBadgeColor(doc.review_result)" size="sm">
                      {{ formatImportEnum(doc.review_result) }}
                    </BaseBadge>
                  </td>
                  <td class="td-num" @click.stop>
                    <AppButton
                      v-if="!['closed', 'cancelled'].includes(shipment.status)"
                      variant="secondary-gray"
                      size="sm"
                      @click="openVerifyDocModal(doc)"
                    >
                      Verify
                    </AppButton>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <!-- Collapsed Flush Collapsible 2: Import Charges & Landed Cost -->
        <BaseCollapsible title="Import Charges & Landed Cost" :default-open="false" flush radius="md">
          <template #header-right>
            <span class="collapsible-note tabular-nums">
              {{ shipment.charges.length }} Charge{{ shipment.charges.length === 1 ? '' : 's' }} ·
              <MoneyValue :value="formatImportCurrency(landedSummary.totalChargesBirr, 'ETB')" />
            </span>
            <AppButton
              v-if="canEditCharges"
              variant="secondary-gray"
              size="sm"
              @click.stop="openChargeModal(null)"
            >
              <template #icon-left><Plus :size="14" /></template>
              Add Charge
            </AppButton>
          </template>
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Charge</th>
                  <th>Treatment</th>
                  <th>Incurred</th>
                  <th class="th-num">ETB Base</th>
                  <th>Status</th>
                  <th class="th-num">Action</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="shipment.charges.length === 0">
                  <td colspan="6" class="empty-table-cell">No import charges recorded yet.</td>
                </tr>
                <tr
                  v-for="ch in shipment.charges"
                  :key="ch.id"
                  class="erp-row"
                  @click="openChargeDrawer(ch)"
                >
                  <td class="td-lead">
                    <div class="lead-stack">
                      <span class="cell-primary">{{ formatImportEnum(ch.charge_type) }}</span>
                      <span class="cell-sub">{{ ch.description }}</span>
                    </div>
                  </td>
                  <td>
                    <BaseBadge :color="ch.is_recoverable ? 'blue' : 'indigo'" size="sm">
                      {{ ch.is_recoverable ? 'Recoverable VAT' : 'Capitalized' }}
                    </BaseBadge>
                  </td>
                  <td>
                    <span class="tabular-nums">{{ formatDisplayDate(ch.incurred_at) }}</span>
                  </td>
                  <td class="td-num td-amount">
                    <span class="tabular-nums"><MoneyValue :value="formatImportCurrency(ch.base_amount, 'ETB')" /></span>
                  </td>
                  <td>
                    <BaseBadge :color="chargeStatusBadgeColor(ch.status)" size="sm">
                      {{ formatImportEnum(ch.status) }}
                    </BaseBadge>
                  </td>
                  <td class="td-num" @click.stop>
                    <AppButton
                      v-if="canEditCharges && ch.status !== 'allocated'"
                      variant="secondary-gray"
                      size="sm"
                      @click="openChargeModal(ch)"
                    >
                      Edit
                    </AppButton>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <!-- Collapsed Flush Collapsible 3: LC Amendments -->
        <BaseCollapsible
          v-if="shipment.payment_mode === 'letter_of_credit' || shipment.lc_amendments.length > 0"
          title="Letter of Credit Amendments"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note tabular-nums">
              {{ shipment.lc_amendments.length }} Amendment{{ shipment.lc_amendments.length === 1 ? '' : 's' }}
            </span>
            <AppButton
              v-if="shipment.payment_mode === 'letter_of_credit' && !['closed', 'cancelled'].includes(shipment.status)"
              variant="secondary-gray"
              size="sm"
              @click.stop="openLcAmendmentModal"
            >
              <template #icon-left><Plus :size="14" /></template>
              Record Amendment
            </AppButton>
          </template>
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Amendment</th>
                  <th>Requested</th>
                  <th class="th-num">Bank Fee (ETB)</th>
                  <th>Status</th>
                  <th class="th-num">Action</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="shipment.lc_amendments.length === 0">
                  <td colspan="5" class="empty-table-cell">No LC amendments recorded.</td>
                </tr>
                <tr
                  v-for="am in shipment.lc_amendments"
                  :key="am.id"
                  class="erp-row"
                  @click="openAmendmentDrawer(am)"
                >
                  <td class="td-lead">
                    <div class="lead-stack">
                      <span class="cell-primary">
                        Amendment #{{ am.amendment_number }} — {{ formatImportEnum(am.amendment_type) }}
                      </span>
                      <span class="cell-sub">{{ am.reason }}</span>
                    </div>
                  </td>
                  <td>
                    <span class="tabular-nums">{{ formatDisplayDate(am.requested_at) }}</span>
                  </td>
                  <td class="td-num td-amount">
                    <span class="tabular-nums"><MoneyValue :value="formatImportCurrency(am.bank_charge, 'ETB')" /></span>
                  </td>
                  <td>
                    <BaseBadge :color="lcAmendmentStatusBadgeColor(am.status)" size="sm">
                      {{ formatImportEnum(am.status) }}
                    </BaseBadge>
                  </td>
                  <td class="td-num" @click.stop>
                    <div v-if="am.status === 'requested'" class="inline-btn-group">
                      <AppButton
                        variant="secondary-gray"
                        size="sm"
                        @click="handleDecideAmendment(am.id, true)"
                      >
                        Approve
                      </AppButton>
                      <AppButton
                        variant="secondary-gray"
                        size="sm"
                        @click="handleDecideAmendment(am.id, false)"
                      >
                        Reject
                      </AppButton>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <!-- Collapsed Secondary Logistics Partners, Insurance & Notes -->
        <BaseCollapsible title="Logistics Partners, Insurance & Notes" :default-open="false" radius="md">
          <div class="collapsible-stack">
            <div class="meta-grid meta-grid--flat">
              <div class="meta-cell">
                <span class="meta-label">Customs Clearing Agent</span>
                <span class="meta-value">{{ shipment.clearing_agent_name || '—' }}</span>
              </div>
              <div class="meta-cell">
                <span class="meta-label">Commission Agent</span>
                <span class="meta-value">{{ shipment.commission_agent_name || '—' }}</span>
              </div>
              <div class="meta-cell">
                <span class="meta-label">Inland Transporter</span>
                <span class="meta-value">{{ shipment.inland_transporter_name || '—' }}</span>
              </div>
              <div class="meta-cell">
                <span class="meta-label">Cargo Insurer</span>
                <span class="meta-value">{{ shipment.insurer_name || '—' }}</span>
              </div>
              <div class="meta-cell">
                <span class="meta-label">Insurance Policy #</span>
                <span class="meta-value tabular-nums">{{ shipment.insurance_policy_number || '—' }}</span>
              </div>
              <div class="meta-cell">
                <span class="meta-label">Insured Value</span>
                <span class="meta-value tabular-nums">
                  <MoneyValue :value="shipment.insured_value ? formatImportCurrency(shipment.insured_value, shipment.currency_code) : '—'" />
                </span>
              </div>
              <div class="meta-cell">
                <span class="meta-label">Issuing Bank Account</span>
                <span class="meta-value">{{ shipment.lc_bank_account_name || '—' }}</span>
              </div>
              <div class="meta-cell">
                <span class="meta-label">Receiving Store</span>
                <span class="meta-value">{{ shipment.location_name || '—' }}</span>
              </div>
              <div class="meta-cell">
                <span class="meta-label">Document Reference</span>
                <span class="meta-value tabular-nums">{{ shipment.document_code || '—' }}</span>
              </div>
            </div>
            <div v-if="shipment.notes" class="prose-block">
              <span class="meta-label">Corridor & Clearance Notes</span>
              <p class="prose-text">{{ shipment.notes }}</p>
            </div>
          </div>
        </BaseCollapsible>

        <!-- Transparent-Canvas Activity Log (Figma 10679:31692) -->
        <section class="activity-section">
          <div class="activity-header">
            <h2 class="activity-title">Activity Log</h2>
            <div class="activity-controls">
              <BaseDropdownMenu :items="activityFilterMenuItems" align="right" minWidth="190px">
                <template #trigger="{ toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="md"
                    :iconOnly="true"
                    aria-label="Filter activity log"
                    @click.stop="toggle"
                  >
                    <Filter :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
              <BaseDropdownMenu :items="activityMoreMenuItems" align="right" minWidth="200px">
                <template #trigger="{ toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="md"
                    :iconOnly="true"
                    aria-label="Activity options"
                    @click.stop="toggle"
                  >
                    <MoreVertical :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
            </div>
          </div>

          <div class="activity-timeline">
            <div
              v-for="(entry, idx) in filteredActivityEntries"
              :key="entry.id"
              class="activity-row"
            >
              <div class="activity-track">
                <span class="activity-dot" :class="{ 'is-current': idx === 0 }" />
                <span v-if="idx < filteredActivityEntries.length - 1" class="activity-line" />
              </div>
              <div class="activity-body">
                <p class="activity-text">
                  <span class="activity-actor">{{ entry.actor }}</span>
                  {{ entry.message }}
                  <span class="activity-date"> — {{ entry.dateLabel }}</span>
                  <AppButton
                    v-if="entry.actionLabel"
                    variant="secondary-gray"
                    size="sm"
                    class="activity-inline-btn"
                    @click="entry.onAction?.()"
                  >
                    {{ entry.actionLabel }}
                  </AppButton>
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <!-- Archetype 1 Approval Workflow Rail (Only when Planned) -->
      <ApprovalWorkflowRail
        v-if="isApprovalActive"
        v-model:collapsed="isRailCollapsed"
        v-model:resolution="approvalResolution"
        v-model:remark="approvalRemark"
        :can-decide="shipment.status === 'planned' && shipment.state === 'active'"
        decision-title="Shipment Authorization"
        decision-description="Authorize LC opening or direct shipment dispatch, return for revision, or cancel this planned shipment."
        :resolution-options="approvalResolutionOptions"
        :remark-error="approvalRemarkError"
        :destructive-resolutions="['reject']"
        steps-title="Authorization Steps"
        :steps="railSteps"
        @submit="handleApprovalSubmit"
      />
    </div>

    <!-- Right Slide-Over Inspector Drawer -->
    <BaseDrawer v-model:show="drawerOpen" position="right" width="680px" :title="drawerTitle">
      <template #badge>
        <BaseBadge v-if="drawerBadge" :color="drawerBadge.color" size="sm">
          {{ drawerBadge.label }}
        </BaseBadge>
      </template>

      <div v-if="drawerPayload" class="drawer-stack">
        <div class="drawer-meta-grid">
          <div v-for="item in drawerPayload.fields" :key="item.label" class="meta-cell">
            <span class="meta-label">{{ item.label }}</span>
            <span class="meta-value" :class="{ 'tabular-nums': item.tabular }">{{ item.value }}</span>
          </div>
        </div>
        <div v-if="drawerPayload.remarks" class="prose-block">
          <span class="meta-label">Remarks / Reason</span>
          <p class="prose-text">{{ drawerPayload.remarks }}</p>
        </div>
      </div>

      <template #footer>
        <AppButton variant="secondary-gray" size="md" @click="drawerOpen = false">
          Close
        </AppButton>
        <AppButton
          v-if="drawerPayload?.primaryAction"
          variant="primary"
          size="md"
          @click="drawerPayload.primaryAction.onClick()"
        >
          {{ drawerPayload.primaryAction.label }}
        </AppButton>
      </template>
    </BaseDrawer>

    <!-- Modal 1: Verify Customs Document -->
    <QuickCreateModal
      v-model:show="verifyDocModalOpen"
      title="Verify Customs Document"
      save-label="Save Verification"
      :show-expand-button="false"
      width="md"
      @save="submitVerifyDoc"
    >
      <div class="modal-stack">
        <FormInput v-model="verifyDocForm.referenceNumber" label="Document Reference Number" />
        <FormSelect
          v-model="verifyDocForm.reviewResult"
          label="Review Result"
          placeholder="Select Result"
          :options="documentReviewResultOptions"
          :teleport="true"
        />
        <FormCheckbox
          v-model="verifyDocForm.isOriginalReceived"
          label="Original Hard-Copy Received"
          description="Confirm the stamped physical document arrived; required to mark Compliant."
        />
        <FormTextarea v-model="verifyDocForm.remarks" label="Verification Remarks" :rows="3" />
      </div>
    </QuickCreateModal>

    <!-- Modal 2: Add / Edit Import Charge -->
    <QuickCreateModal
      v-model:show="chargeModalOpen"
      :title="chargeForm.chargeId ? 'Edit Import Charge' : 'Add Import Charge'"
      save-label="Save Charge"
      :show-expand-button="false"
      width="lg"
      @save="submitChargeModal"
    >
      <div class="modal-grid-2">
        <FormSelect
          v-model="chargeForm.chargeType"
          label="Charge Type"
          placeholder="Select Charge Type"
          :options="importChargeTypeOptions"
          :teleport="true"
          @update:model-value="onModalChargeTypeChange"
        />
        <FormInput v-model="chargeForm.description" label="Description" :required="true" />
        <FormInput v-model="chargeForm.chargeAmount" label="Charge Amount" type="number" :required="true" />
        <FormSelect
          v-model="chargeForm.currencyId"
          label="Currency"
          placeholder="Select Currency"
          :options="currencyOptions"
          :teleport="true"
        />
        <FormInput
          v-if="chargeForm.currencyId !== '1'"
          v-model="chargeForm.exchangeRate"
          label="Exchange Rate (ETB)"
          type="number"
        />
        <FormSelect
          v-model="chargeForm.allocationBasis"
          label="Allocation Basis"
          placeholder="Select Basis"
          :options="chargeAllocationBasisOptions"
          :teleport="true"
        />
        <FormSelect
          v-model="chargeForm.status"
          label="Status"
          placeholder="Select Status"
          :options="editableImportChargeStatusOptions"
          :teleport="true"
        />
        <FormInput v-model="chargeForm.incurredAt" label="Incurred Date" type="date" />
        <FormInput v-model="chargeForm.referenceNumber" label="Reference / Assessment #" />
        <FormSelect
          v-model="chargeForm.supplierId"
          label="Service Provider"
          placeholder="Select Provider"
          :options="allServiceProviderOptions"
          :teleport="true"
        />
        <FormSelect
          v-model="chargeForm.supplierInvoiceReferenceId"
          label="Linked Agent Invoice"
          placeholder="Select Invoice"
          :options="agentInvoiceOptions"
          :teleport="true"
        />
        <div class="span-2 checkbox-pair-field">
          <FormCheckbox
            v-model="chargeForm.isRecoverable"
            label="Recoverable Import VAT"
            description="Claimed as input tax credit and never capitalized into inventory value."
            :disabled="isRecoverableChargeType(chargeForm.chargeType)"
          />
          <FormCheckbox
            v-model="chargeForm.isAllocatable"
            label="Allocatable to Stock Landed Cost"
            description="Include this charge in landed-cost proration across received shipment lines."
            :disabled="chargeForm.isRecoverable || isRecoverableChargeType(chargeForm.chargeType)"
          />
        </div>
      </div>
    </QuickCreateModal>

    <!-- Modal 3: Record LC Amendment -->
    <QuickCreateModal
      v-model:show="lcModalOpen"
      title="Record LC Amendment"
      save-label="Save Amendment"
      :show-expand-button="false"
      width="lg"
      @save="submitLcAmendment"
    >
      <div class="modal-grid-2">
        <FormSelect
          v-model="lcForm.amendmentType"
          label="Amendment Type"
          placeholder="Select Type"
          :options="lcAmendmentTypeOptions"
          :teleport="true"
        />
        <FormSelect
          v-model="lcForm.status"
          label="Bank Status"
          placeholder="Select Status"
          :options="lcAmendmentStatusOptions"
          :teleport="true"
        />
        <FormInput v-model="lcForm.requestedAt" label="Requested Date" type="date" />
        <FormInput v-model="lcForm.bankReference" label="Bank Reference #" />
        <FormInput v-model="lcForm.newExpiry" label="New LC Expiry Date" type="date" />
        <FormInput v-model="lcForm.newLatestShipmentDate" label="New Latest Shipment Date" type="date" />
        <FormInput v-model="lcForm.newExpectedArrivalAt" label="New Expected Arrival" type="date" />
        <FormInput v-model="lcForm.newAmount" label="New LC Amount" type="number" />
        <FormInput v-model="lcForm.bankCharge" label="Bank Amendment Fee (ETB)" type="number" />
        <div class="span-2">
          <FormTextarea v-model="lcForm.reason" label="Amendment Reason" :rows="3" />
        </div>
      </div>
    </QuickCreateModal>
  </div>

  <div v-else class="detail-page">
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="Import Shipment Not Found"
        description="The requested import shipment could not be found in the register."
      >
        <template #button>
          <AppButton variant="secondary-gray" size="sm" @click="router.push('/procurement/import-shipments')">
            Open Import Shipments
          </AppButton>
        </template>
      </BaseAlert>
    </section>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
}

.detail-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  padding: 0;
}

.detail-top-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}

.detail-layout.has-rail {
  grid-template-columns: minmax(0, 1fr) 324px;
}

.detail-layout.has-rail.rail-focused {
  grid-template-columns: minmax(0, 1fr) 68px;
}

.detail-main {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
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
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.card-note,
.collapsible-note {
  font-size: var(--qmt-font-size-xs, 11px);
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
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  line-height: 26px;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-meta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-supplier {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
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

.meta-grid--flat {
  padding-top: 0;
  border-top: none;
}

.drawer-meta-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 20px;
}

.meta-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.meta-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.meta-value--brand {
  color: var(--alias-color-text-brand, #0b529c);
}

.collapsible-stack,
.drawer-stack,
.modal-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.prose-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 14px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.prose-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 22px;
  color: var(--alias-color-text-secondary, #404040);
}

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
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table tbody td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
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
  text-align: left !important;
}

.erp-table thead th:last-child,
.erp-table tbody td:last-child {
  padding-right: 24px;
}

.td-amount {
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040) !important;
}

.lead-stack {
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

.inline-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-brand, #0b529c);
  cursor: pointer;
}

.inline-link:hover {
  text-decoration: underline;
}

.inline-btn-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.empty-table-cell {
  text-align: center;
  color: var(--alias-color-text-tertiary, #737373);
  padding: 28px 16px !important;
  font-size: var(--qmt-font-size-sm, 13px);
}

/* Transparent-Canvas Activity Log (Figma 10679:31692) */
.activity-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 8px;
}

.activity-header {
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
  padding-top: 10px;
}

.activity-dot {
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background-color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.activity-dot.is-current {
  background-color: var(--alias-color-icon-secondary, #404040);
}

.activity-line {
  width: 1px;
  flex: 1;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
  margin: 8px 0;
}

.activity-body {
  flex: 1;
  padding-bottom: 18px;
}

.activity-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-actor {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
}

.activity-date {
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-inline-btn {
  display: inline-flex;
  vertical-align: middle;
  margin-left: 10px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s ease;
}

.activity-row:hover .activity-inline-btn,
.activity-row:focus-within .activity-inline-btn {
  opacity: 1;
  pointer-events: auto;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.span-2 {
  grid-column: span 2;
}

.checkbox-pair-field {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 20px;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 1080px) {
  .detail-layout.has-rail,
  .detail-layout.has-rail.rail-focused {
    grid-template-columns: 1fr;
  }
  .meta-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .meta-grid,
  .drawer-meta-grid,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
  .span-2 {
    grid-column: span 1;
  }
}
</style>
