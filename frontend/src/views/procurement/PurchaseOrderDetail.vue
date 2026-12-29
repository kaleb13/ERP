<script setup lang="ts">
import FormToggle from '../../components/common/forms/FormToggle.vue';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Calendar,
  Check,
  ExternalLink,
  FileEdit,
  Filter,
  GitPullRequest,
  Lock,
  MoreVertical,
  Printer,
  RefreshCw,
  Send,
  X
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import ApprovalWorkflowRail, {
  type ApprovalResolutionOption,
  type ApprovalWorkflowStep
} from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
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
import { formatDisplayDate, todayIso } from '../../utils/dateFormat';
import { procurementCategoriesStore } from './procurementCategoryData';
import {
  appendPoStatusLog,
  deliveryLocationOptions,
  formatCurrency,
  formatNumber,
  getBlockingPolicyBreachesForPo,
  getOriginBadgeColor,
  getPaymentTermById,
  getPoAmendments,
  getPoStatusBadgeColor,
  getPoStatusLabel,
  getPoStatusLogs,
  getProductById,
  poAmendmentsStore,
  poAmendmentTypeOptions,
  poEventTypeOptions,
  purchaseOrdersStore,
  type PoAmendmentStatus,
  type PoAmendmentType,
  type PolicyBreachDetection,
  type PurchaseOrderAmendmentRecord,
  type PurchaseOrderEventLineRecord,
  type PurchaseOrderEventRecord,
  type PurchaseOrderLineRecord,
  type PurchaseOrderRecord,
  type PurchaseOrderStatus
} from './purchaseOrderData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const poId = computed(() => Number(route.params.id));
const order = computed<PurchaseOrderRecord | null>(
  () => purchaseOrdersStore.value.find((p) => p.id === poId.value) ?? null
);

// ─── Reactive UI State ────────────────────────────────────────────────────────
const isFocusCollapsed = ref(false);
const approvalResolution = ref('');
const approvalRemark = ref('');
const approvalResolutionError = ref<string | undefined>(undefined);
const isSubmittingDecision = ref(false);

const schedulesOpen = ref(false);
const amendmentsOpen = ref(false);
const eventsOpen = ref(false);
const termsOpen = ref(false);
const activityFilter = ref<'all' | 'lifecycle' | 'amendment' | 'event'>('all');

// Right Slide-Over Line Inspector Drawer
const inspectedLine = ref<PurchaseOrderLineRecord | null>(null);
const showLineDrawer = ref(false);
const openLineDrawer = (line: PurchaseOrderLineRecord) => {
  inspectedLine.value = line;
  showLineDrawer.value = true;
};

// Action Modals
const showAckModal = ref(false);
const ackForm = ref({
  promised_delivery_date: '',
  supplier_reference: ''
});

const showAmendmentModal = ref(false);
const amendForm = ref({
  amendment_type: 'date' as PoAmendmentType,
  total_after: '',
  revised_promised_date: '',
  requires_supplier_consent: true,
  supplier_consented_at: '',
  reason: ''
});

const showScheduleModal = ref(false);
const scheduleForm = ref({
  line_id: '',
  scheduled_quantity: '',
  scheduled_date: '',
  location_id: '',
  revised_date: '',
  revision_reason: ''
});

const showEventModal = ref(false);
const eventForm = ref({
  event_type: 'accepted' as PurchaseOrderEventRecord['event_type'],
  event_date: todayIso(),
  location_text: '',
  revised_expected_at: '',
  follow_up_at: '',
  purchase_order_line_id: '',
  delivery_schedule_id: '',
  comment: '',
  line_id: '',
  proposed_quantity: '',
  proposed_unit_price: '',
  proposed_delivery_date: '',
  proposed_terms: ''
});

const showShortCloseModal = ref(false);
const shortCloseReason = ref('');

const showCancelModal = ref(false);
const cancelReason = ref('');

// Reset local state when navigating between PO records
watch(
  poId,
  () => {
    approvalResolution.value = '';
    approvalRemark.value = '';
    approvalResolutionError.value = undefined;
    schedulesOpen.value = false;
    amendmentsOpen.value = false;
    eventsOpen.value = false;
    termsOpen.value = false;
    activityFilter.value = 'all';
    showLineDrawer.value = false;
    inspectedLine.value = null;
  },
  { immediate: true }
);

onMounted(() => {
  if (route.query.print === '1' && order.value) {
    setTimeout(() => window.print(), 250);
  }
});

// ─── Breadcrumb & Derived Metadata ────────────────────────────────────────────
const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Purchase Orders', to: '/procurement/orders' },
  { label: order.value ? order.value.order_number : 'Order Detail' }
]);

const paymentTermLabel = computed(() => {
  if (!order.value) return '—';
  if (order.value.payment_term_id) {
    return getPaymentTermById(order.value.payment_term_id)?.label ?? order.value.payment_terms_text ?? '—';
  }
  return order.value.payment_terms_text || '—';
});

const isServicePo = computed(() => {
  if (!order.value) return false;
  const cat = procurementCategoriesStore.value.find(
    (c) =>
      c.id === order.value!.procurement_category_id ||
      c.name.toLowerCase() === (order.value!.category_name || '').toLowerCase()
  );
  if (cat) {
    return (
      cat.receipt_mode === 'service_acceptance' ||
      cat.class_code === 'service' ||
      cat.class_code === 'project'
    );
  }
  return /service|maintenance|cleaning|laundry|consulting/i.test(order.value.category_name || '');
});

// ─── Lifecycle Flags & Approval Split Rule ────────────────────────────────────
// Archetype 1 split applies strictly while pending submission/approval; once approved onward,
// the dossier expands cleanly to 100% full width as an operational commitment workspace.
const showApprovalRail = computed(() =>
  Boolean(order.value && ['draft', 'pending_approval'].includes(order.value.status))
);

const isTerminal = computed(() =>
  Boolean(order.value && ['closed', 'short_closed', 'cancelled'].includes(order.value.status))
);

const isPostIssueOperational = computed(() =>
  Boolean(
    order.value &&
      ['issued', 'acknowledged', 'partially_received', 'fully_received', 'partially_invoiced'].includes(
        order.value.status
      )
  )
);

const canCloseOrShortClose = computed(() =>
  Boolean(
    order.value &&
      ['acknowledged', 'partially_received', 'fully_received', 'partially_invoiced'].includes(
        order.value.status
      )
  )
);

const canCancelPostApproval = computed(() =>
  Boolean(order.value && ['approved', 'issued', 'acknowledged'].includes(order.value.status))
);

const hasUnsettledAdvance = computed(() =>
  Boolean(order.value && (order.value.advance_amount || 0) > 0 && !order.value.supplier_prepayment_id)
);

// ─── Computed Fulfillment Rollups ─────────────────────────────────────────────
const totalOrderedQty = computed(() =>
  (order.value?.lines || []).reduce((acc, l) => acc + Number(l.ordered_quantity || 0), 0)
);
const totalAcceptedQty = computed(() =>
  (order.value?.lines || []).reduce((acc, l) => acc + Number(l.accepted_quantity || 0), 0)
);
const totalInvoicedQty = computed(() =>
  (order.value?.lines || []).reduce((acc, l) => acc + Number(l.invoiced_quantity || 0), 0)
);
const rolledReceivedAmount = computed(() =>
  (order.value?.lines || []).reduce(
    (acc, l) => acc + Number(l.received_quantity || 0) * Number(l.unit_price || 0),
    0
  )
);
const rolledInvoicedAmount = computed(() =>
  (order.value?.lines || []).reduce(
    (acc, l) => acc + Number(l.invoiced_quantity || 0) * Number(l.unit_price || 0),
    0
  )
);
const rolledReturnedAmount = computed(() =>
  (order.value?.lines || []).reduce(
    (acc, l) => acc + Number(l.returned_quantity || 0) * Number(l.unit_price || 0),
    0
  )
);

const fulfillmentPercent = computed(() =>
  totalOrderedQty.value > 0
    ? Math.min(100, Math.round((totalAcceptedQty.value / totalOrderedQty.value) * 100))
    : 0
);
const invoicedPercent = computed(() =>
  totalAcceptedQty.value > 0
    ? Math.min(100, Math.round((totalInvoicedQty.value / totalAcceptedQty.value) * 100))
    : 0
);

const showFulfillmentStrip = computed(() =>
  Boolean(
    order.value &&
      totalOrderedQty.value > 0 &&
      !['draft', 'pending_approval', 'cancelled'].includes(order.value.status)
  )
);

// ─── Reactive Policy Breaches & Counter-Proposals ─────────────────────────────
const blockingPolicyBreaches = computed<PolicyBreachDetection[]>(() => {
  if (!order.value) return [];
  if (!['draft', 'pending_approval', 'approved'].includes(order.value.status)) return [];
  return getBlockingPolicyBreachesForPo(order.value, todayIso());
});

const blockingPolicyAlertTitle = computed(() => {
  if (blockingPolicyBreaches.value.length === 0) return '';
  if (blockingPolicyBreaches.value.length === 1) return blockingPolicyBreaches.value[0].title;
  return `${blockingPolicyBreaches.value.length} Policy Exceptions Required`;
});

const blockingPolicyAlertDescription = computed(() => {
  if (blockingPolicyBreaches.value.length === 0) return '';
  if (blockingPolicyBreaches.value.length === 1) {
    const desc = blockingPolicyBreaches.value[0].description;
    return desc.includes('to proceed') ? desc : `${desc} Obtain an approved waiver in Policy Exceptions to proceed.`;
  }
  return `${blockingPolicyBreaches.value.map((b) => b.title).join('; ')}. Obtain approved waivers in Policy Exceptions to proceed.`;
});

const pendingCounterProposalsCount = computed(() => {
  if (!order.value) return 0;
  const allEventLines = [
    ...(order.value.event_lines || []),
    ...(order.value.events || []).flatMap((e) => e.event_lines || [])
  ];
  const seen = new Set<number>();
  return allEventLines.filter((el) => {
    if (seen.has(el.id)) return false;
    seen.add(el.id);
    return el.status === 'submitted' || el.status === 'under_review';
  }).length;
});

// ─── Shared Stores: Amendments & Activity Log ─────────────────────────────────
const orderAmendments = computed<PurchaseOrderAmendmentRecord[]>(() =>
  order.value ? getPoAmendments(order.value.id) : []
);

const showAmendmentsSection = computed(() =>
  Boolean(order.value && (order.value.status !== 'draft' || orderAmendments.value.length > 0))
);

const showEventsSection = computed(() =>
  Boolean(
    order.value &&
      (!['draft', 'pending_approval', 'approved'].includes(order.value.status) ||
        (order.value.events?.length ?? 0) > 0)
  )
);

const orderStatusLogs = computed(() => {
  if (!order.value) return [];
  const logs = getPoStatusLogs(order.value.id);
  if (logs.length > 0) return logs;
  return [
    {
      id: 1,
      purchase_order_id: order.value.id,
      from_status: null,
      to_status: order.value.status,
      changed_at: order.value.order_date,
      changed_by: order.value.buyer_name || 'Procurement Buyer',
      reason: `Purchase order ${order.value.order_number} recorded in ${getPoStatusLabel(order.value.status)} status.`,
      category: 'lifecycle' as const
    }
  ];
});

const filteredActivityLogs = computed(() => {
  if (activityFilter.value === 'all') return orderStatusLogs.value;
  return orderStatusLogs.value.filter((l) => l.category === activityFilter.value);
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
    key: 'lifecycle',
    label: activityFilter.value === 'lifecycle' ? 'Lifecycle ✓' : 'Lifecycle',
    onClick: () => {
      activityFilter.value = 'lifecycle';
    }
  },
  {
    key: 'amendment',
    label: activityFilter.value === 'amendment' ? 'Amendments ✓' : 'Amendments',
    onClick: () => {
      activityFilter.value = 'amendment';
    }
  },
  {
    key: 'event',
    label: activityFilter.value === 'event' ? 'Supplier Events ✓' : 'Supplier Events',
    onClick: () => {
      activityFilter.value = 'event';
    }
  }
]);

const activityMoreMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'reset-filter',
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
const formatEnumText = (val: string): string =>
  val.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const stripHtml = (val?: string | null): string => {
  if (!val) return '';
  return val.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
};

const getLineStatusColor = (status: string): BadgeColor => {
  if (status === 'fully_received' || status === 'closed') return 'success';
  if (status === 'partially_received') return 'blue';
  if (status === 'short_closed' || status === 'cancelled') return 'error';
  return 'indigo';
};

const getScheduleStatusColor = (status: string): BadgeColor => {
  if (status === 'delivered') return 'success';
  if (status === 'partially_delivered') return 'blue';
  if (status === 'cancelled' || status === 'overdue') return 'error';
  return 'warning';
};

const getAmendmentStatusColor = (status: PoAmendmentStatus): BadgeColor => {
  if (status === 'applied' || status === 'approved') return 'success';
  if (status === 'rejected' || status === 'cancelled') return 'error';
  if (status === 'submitted') return 'warning';
  return 'purple';
};

const getEventTypeBadgeColor = (eventType: PurchaseOrderEventRecord['event_type']): BadgeColor => {
  if (eventType === 'accepted' || eventType === 'arrived') return 'success';
  if (['dispatched', 'in_transit', 'ready_for_dispatch', 'in_production'].includes(eventType)) {
    return 'blue';
  }
  if (['accepted_with_changes', 'query', 'under_customs', 'at_port'].includes(eventType)) {
    return 'indigo';
  }
  if (eventType === 'delayed') return 'warning';
  if (eventType === 'rejected') return 'error';
  return 'purple';
};

// Collapsed section count / summary hints
const schedulesSummary = computed(() => {
  const list = order.value?.delivery_schedules ?? [];
  if (list.length === 0) return 'Single delivery';
  const delivered = list.filter((s) => s.status === 'delivered').length;
  return `${delivered} of ${list.length} delivered`;
});

const amendmentsSummary = computed(() => {
  if (!order.value) return '';
  if (orderAmendments.value.length === 0) return `Rev ${order.value.revision_number}`;
  const pending = orderAmendments.value.filter(
    (a) => a.status === 'submitted' || a.status === 'approved'
  ).length;
  return pending > 0
    ? `Rev ${order.value.revision_number} · ${pending} open`
    : `Rev ${order.value.revision_number} · ${orderAmendments.value.length} total`;
});

const eventsSummary = computed(() => {
  const list = order.value?.events ?? [];
  if (list.length === 0) return 'No events logged';
  return pendingCounterProposalsCount.value > 0
    ? `${pendingCounterProposalsCount.value} counter-proposal pending`
    : `${list.length} ${list.length === 1 ? 'event' : 'events'}`;
});

const termsSummary = computed(() => {
  if (!order.value) return '';
  return [
    paymentTermLabel.value,
    order.value.requires_inspection ? 'QC Required' : 'Direct Receipt'
  ].join(' · ');
});

// ─── Top-Right Operational Bar (Operational Stages Only — Zero Floating CRUD Edit) ───
const handleIssueToSupplier = () => {
  const po = order.value;
  if (!po || po.status !== 'approved') return;
  if (blockingPolicyBreaches.value.length > 0) {
    toast.error(
      `Cannot issue ${po.order_number}: resolve ${blockingPolicyBreaches.value[0].title} in Policy Exceptions first.`
    );
    return;
  }
  po.status = 'issued';
  po.issued_at = todayIso();
  if (!po.budget_commitment_id) {
    po.budget_commitment_id = `BC-${po.order_number.slice(-4)}`;
  }
  appendPoStatusLog({
    purchase_order_id: po.id,
    from_status: 'approved',
    to_status: 'issued',
    changed_by: po.buyer_name || 'Procurement Buyer',
    reason: `Issued official purchase order ${po.order_number} to ${po.supplier_name}.`,
    category: 'lifecycle'
  });
  toast.success(`${po.order_number} issued to ${po.supplier_name}.`);
};

const handleCloseOrder = () => {
  const po = order.value;
  if (!po || !canCloseOrShortClose.value) return;
  if (hasUnsettledAdvance.value) {
    toast.error(
      `Cannot close ${po.order_number}: settle advance prepayment (${formatCurrency(po.advance_amount || 0, po.currency_code)}) first.`
    );
    return;
  }
  const prev = po.status;
  po.status = 'closed';
  po.closed_at = todayIso();
  appendPoStatusLog({
    purchase_order_id: po.id,
    from_status: prev,
    to_status: 'closed',
    changed_by: po.buyer_name || 'Procurement Buyer',
    reason: `Closed ${po.order_number} upon fulfillment and invoice reconciliation.`,
    category: 'lifecycle'
  });
  toast.success(`${po.order_number} closed.`);
};

const primaryOperationalAction = computed<{
  label: string;
  icon: typeof Send;
  onClick: () => void;
} | null>(() => {
  const po = order.value;
  if (!po || showApprovalRail.value || isTerminal.value) return null;
  if (po.status === 'approved') {
    return {
      label: 'Submit',
      icon: Send,
      onClick: handleIssueToSupplier
    };
  }
  if (po.status === 'issued') {
    return {
      label: 'Record Acknowledgement',
      icon: Check,
      onClick: openAckModal
    };
  }
  if (po.status === 'fully_received' && !hasUnsettledAdvance.value) {
    return {
      label: 'Submit',
      icon: Lock,
      onClick: handleCloseOrder
    };
  }
  return null;
});

const operationalMoreMenuItems = computed<DropdownMenuItem[]>(() => {
  const po = order.value;
  if (!po || showApprovalRail.value) return [];

  const items: DropdownMenuItem[] = [];

  if (isPostIssueOperational.value) {
    items.push(
      {
        key: 'amend',
        label: 'Create Amendment',
        icon: FileEdit,
        onClick: openAmendmentModal
      },
      {
        key: 'schedule',
        label: 'Create Delivery Schedule',
        icon: Calendar,
        onClick: openScheduleModal
      },
      {
        key: 'event',
        label: 'Create Supplier Event',
        icon: GitPullRequest,
        onClick: openEventModal
      },
      {
        key: 'replace',
        label: 'Cancel & Replace PO',
        icon: RefreshCw,
        onClick: () =>
          router.push({ path: '/procurement/orders/create', query: { replacePoId: String(po.id) } })
      }
    );
  } else if (po.status === 'approved') {
    items.push({
      key: 'schedule',
      label: 'Create Delivery Schedule',
      icon: Calendar,
      onClick: openScheduleModal
    });
  }

  if (items.length > 0) {
    items.push({ key: 'div-print', label: '', divider: true });
  }
  items.push({
    key: 'print',
    label: 'Print Purchase Order',
    icon: Printer,
    onClick: () => window.print()
  });

  if (canCloseOrShortClose.value || canCancelPostApproval.value) {
    items.push({ key: 'div-term', label: '', divider: true });
    if (canCloseOrShortClose.value && po.status !== 'fully_received') {
      items.push({
        key: 'close',
        label: 'Submit',
        icon: Lock,
        onClick: handleCloseOrder
      });
    }
    if (canCloseOrShortClose.value) {
      items.push({
        key: 'short-close',
        label: 'Short-Close Order',
        icon: Lock,
        destructive: true,
        onClick: openShortCloseModal
      });
    }
    if (canCancelPostApproval.value) {
      items.push({
        key: 'cancel',
        label: 'Cancel Purchase Order',
        icon: X,
        destructive: true,
        onClick: openCancelModal
      });
    }
  }

  return items;
});

// ─── ApprovalWorkflowRail Configuration (Draft & Pending Approval) ────────────
const approvalResolutionOptions = computed<ApprovalResolutionOption[]>(() => {
  const po = order.value;
  if (!po) return [];
  if (po.status === 'draft') {
    return [
      { value: 'pending_approval', label: 'Submit' },
      { value: 'cancel_modal', label: 'Cancel Draft Order' }
    ];
  }
  if (po.status === 'pending_approval') {
    return [
      { value: 'approved', label: 'Approve Purchase Order' },
      { value: 'draft', label: 'Return to Draft' },
      { value: 'cancel_modal', label: 'Reject & Cancel Order' }
    ];
  }
  return [];
});

const railDecisionTitle = computed(() =>
  order.value?.status === 'draft' ? 'Order Submission' : 'Approver Decision'
);

const railDecisionDescription = computed(() => {
  const po = order.value;
  if (!po) return '';
  if (blockingPolicyBreaches.value.length > 0) {
    return `Blocked by ${blockingPolicyBreaches.value.length} policy breach(es). Approve the waiver in Policy Exceptions to unlock progression.`;
  }
  if (po.status === 'draft') {
    return `Submit ${po.order_number} into the procurement approval workflow.`;
  }
  return `Review commercial totals and authorize ${po.order_number} for supplier issuance.`;
});

const workflowSteps = computed<ApprovalWorkflowStep[]>(() => {
  const po = order.value;
  if (!po) return [];
  const s = po.status;
  const steps: ApprovalWorkflowStep[] = [
    {
      id: 'draft',
      title: 'Order Drafted & Scoped',
      subtitle: `${po.unit_name} · ${po.lines.length} lines`,
      timestamp: formatDisplayDate(po.order_date),
      state: 'done'
    }
  ];

  const approvals = po.approvals ?? [];
  if (approvals.length > 0) {
    approvals.forEach((ap, idx) => {
      let state: ApprovalWorkflowStep['state'] = 'queued';
      if (ap.decision === 'approved') state = 'done';
      else if (ap.decision === 'rejected' || ap.decision === 'returned') state = 'error';
      else if (s === 'pending_approval' && (idx === 0 || approvals[idx - 1]?.decision === 'approved')) {
        state = 'active';
      }
      steps.push({
        id: `ap-${ap.id}`,
        title: ap.step_name,
        subtitle: `${ap.approver_name} · ${ap.approver_role}`,
        timestamp: ap.decided_at ? formatDisplayDate(ap.decided_at) : undefined,
        remarks: ap.remark ?? undefined,
        state
      });
    });
  } else {
    steps.push({
      id: 'approval',
      title: 'Directorate Approval Sign-Off',
      subtitle: po.purchase_method_name,
      state: s === 'pending_approval' ? 'active' : 'queued'
    });
  }

  steps.push({
    id: 'issue',
    title: 'Issue to Supplier',
    subtitle: po.supplier_name,
    state: 'queued'
  });

  return steps;
});

const handleSubmitDecision = () => {
  const po = order.value;
  if (!po) return;
  approvalResolutionError.value = undefined;
  if (!approvalResolution.value) {
    approvalResolutionError.value = 'Please select a resolution.';
    toast.error('Select a resolution before submitting.');
    return;
  }

  const chosen = approvalResolution.value;
  if (chosen === 'cancel_modal') {
    cancelReason.value = approvalRemark.value.trim();
    showCancelModal.value = true;
    return;
  }

  if (['pending_approval', 'approved'].includes(chosen) && blockingPolicyBreaches.value.length > 0) {
    toast.error(
      `Blocked by ${blockingPolicyBreaches.value[0].title}. Approve the Policy Exception first.`
    );
    return;
  }

  isSubmittingDecision.value = true;
  const remark = approvalRemark.value.trim() || null;
  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const prev = po.status;
  const nextStatus = chosen as PurchaseOrderStatus;

  setTimeout(() => {
    isSubmittingDecision.value = false;
    po.status = nextStatus;
    if (nextStatus === 'approved' && po.approvals) {
      po.approvals.forEach((ap) => {
        if (ap.decision === 'pending') {
          ap.decision = 'approved';
          ap.decided_at = nowStr;
          ap.remark = remark ?? 'Approved via Purchase Order workflow.';
        }
      });
    }
    if (nextStatus === 'draft' && po.approvals?.[0]) {
      po.approvals[0].decision = 'returned';
      po.approvals[0].decided_at = nowStr;
      po.approvals[0].remark = remark ?? 'Returned to draft for revision.';
    }
    appendPoStatusLog({
      purchase_order_id: po.id,
      from_status: prev,
      to_status: nextStatus,
      changed_by:
        nextStatus === 'approved'
          ? po.approvals?.[0]?.approver_name || 'Procurement Approver'
          : po.buyer_name || 'Procurement Buyer',
      reason: remark ?? `Transitioned ${po.order_number} to ${getPoStatusLabel(nextStatus)}.`,
      category: 'lifecycle'
    });
    approvalResolution.value = '';
    approvalRemark.value = '';
    toast.success(`${po.order_number} moved to ${getPoStatusLabel(nextStatus)}.`);
  }, 150);
};

// ─── Alert Action Handlers ────────────────────────────────────────────────────
const handleMarkAdvanceSettled = () => {
  if (!order.value) return;
  order.value.supplier_prepayment_id = `SP-2026-${order.value.id}`;
  appendPoStatusLog({
    purchase_order_id: order.value.id,
    from_status: order.value.status,
    to_status: order.value.status,
    changed_by: 'Accounting Prepayment Ledger',
    reason: `Confirmed advance prepayment of ${formatCurrency(order.value.advance_amount || 0, order.value.currency_code)} settled.`,
    category: 'lifecycle'
  });
  toast.success('Advance prepayment marked as settled — closure gate unlocked.');
};

// ─── Modal Handlers ───────────────────────────────────────────────────────────
function openAckModal() {
  if (!order.value) return;
  ackForm.value = {
    promised_delivery_date:
      order.value.promised_delivery_date || order.value.expected_delivery_date || todayIso(),
    supplier_reference: order.value.supplier_reference || ''
  };
  showAckModal.value = true;
}

function handleConfirmAck() {
  const po = order.value;
  if (!po) return;
  if (!ackForm.value.promised_delivery_date) {
    toast.error('Promised delivery date is required.');
    return;
  }
  const prev = po.status;
  po.status = 'acknowledged';
  po.acknowledged_at = todayIso();
  po.promised_delivery_date = ackForm.value.promised_delivery_date;
  if (ackForm.value.supplier_reference.trim()) {
    po.supplier_reference = ackForm.value.supplier_reference.trim();
  }
  appendPoStatusLog({
    purchase_order_id: po.id,
    from_status: prev,
    to_status: 'acknowledged',
    changed_by: po.buyer_name || 'Procurement Buyer',
    reason: `Supplier acknowledged order (Promised: ${formatDisplayDate(po.promised_delivery_date)}${po.supplier_reference ? `, Ref: ${po.supplier_reference}` : ''}).`,
    category: 'lifecycle'
  });
  showAckModal.value = false;
  toast.success(`${po.order_number} marked Acknowledged.`);
}

// Amendment Modal
const amendPreviewVariance = computed(() => {
  const before = order.value?.grand_total ?? 0;
  const after = Number(amendForm.value.total_after || before);
  const diff = Number((after - before).toFixed(2));
  const pct = before > 0 ? Number(((diff / before) * 100).toFixed(2)) : 0;
  return { before, after, diff, pct };
});

function openAmendmentModal() {
  if (!order.value || !isPostIssueOperational.value) {
    toast.warning('Amendments are only allowed on issued purchase orders.');
    return;
  }
  amendForm.value = {
    amendment_type: 'date',
    total_after: String(order.value.grand_total),
    revised_promised_date: order.value.promised_delivery_date || '',
    requires_supplier_consent: true,
    supplier_consented_at: '',
    reason: ''
  };
  showAmendmentModal.value = true;
}

watch(
  () => route.query.openAmend,
  (val) => {
    if (val === '1' && isPostIssueOperational.value) {
      openAmendmentModal();
    }
  },
  { immediate: true }
);

function handleSaveAmendment() {
  const po = order.value;
  if (!po) return;
  if (amendForm.value.amendment_type === 'supplier') {
    toast.warning('Supplier changes require cancelling and replacing this purchase order.');
    return;
  }
  if (!amendForm.value.reason.trim()) {
    toast.error('Amendment justification is required.');
    return;
  }
  const { before, after, diff, pct } = amendPreviewVariance.value;
  const nextNo = (orderAmendments.value[0]?.amendment_number ?? po.revision_number) + 1;
  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');

  const entry: PurchaseOrderAmendmentRecord = {
    id: Date.now(),
    purchase_order_id: po.id,
    amendment_number: nextNo,
    amendment_type: amendForm.value.amendment_type,
    reason: amendForm.value.reason.trim(),
    before_snapshot: {
      revision_number: po.revision_number,
      grand_total: po.grand_total,
      promised_delivery_date: po.promised_delivery_date,
      line_count: po.lines.length
    },
    total_before: before,
    total_after: after,
    variance_amount: diff,
    variance_percent: pct,
    requires_supplier_consent: amendForm.value.requires_supplier_consent,
    supplier_consented_at:
      amendForm.value.requires_supplier_consent && amendForm.value.supplier_consented_at
        ? amendForm.value.supplier_consented_at
        : null,
    amended_at: nowStr,
    effective_at: null,
    document_id: 80000 + (Date.now() % 9000),
    amended_by: po.buyer_name || 'Procurement Buyer',
    revised_promised_date: amendForm.value.revised_promised_date || null,
    status: 'submitted',
    state: 'active'
  };

  poAmendmentsStore.value.unshift(entry);
  appendPoStatusLog({
    purchase_order_id: po.id,
    from_status: po.status,
    to_status: po.status,
    changed_by: entry.amended_by,
    reason: `Submitted Amendment #${nextNo} (${formatEnumText(entry.amendment_type)}) — ${entry.reason}`,
    category: 'amendment'
  });
  showAmendmentModal.value = false;
  amendmentsOpen.value = true;
  toast.success(`Submitted Amendment #${nextNo} for approval.`);
}

const getAmendmentRowActions = (a: PurchaseOrderAmendmentRecord): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [];
  if (a.status === 'draft') {
    items.push({
      key: 'submit',
      label: 'Submit',
      icon: Check,
      onClick: () => {
        a.status = 'submitted';
        toast.success(`Amendment #${a.amendment_number} submitted.`);
      }
    });
  }
  if (a.status === 'submitted') {
    items.push(
      {
        key: 'approve',
        label: 'Approve',
        icon: Check,
        onClick: () => {
          a.status = 'approved';
          toast.success(`Amendment #${a.amendment_number} approved.`);
        }
      },
      {
        key: 'reject',
        label: 'Reject',
        icon: X,
        destructive: true,
        onClick: () => {
          a.status = 'rejected';
          toast.warning(`Amendment #${a.amendment_number} rejected.`);
        }
      }
    );
  }
  if (a.status === 'approved' && a.requires_supplier_consent && !a.supplier_consented_at) {
    items.push({
      key: 'consent',
      label: 'Supplier Consent',
      icon: Check,
      onClick: () => {
        a.supplier_consented_at = new Date().toISOString().slice(0, 16).replace('T', ' ');
        toast.success(`Recorded supplier consent for Amendment #${a.amendment_number}.`);
      }
    });
  }
  if (a.status === 'approved' && (!a.requires_supplier_consent || a.supplier_consented_at)) {
    items.push({
      key: 'apply',
      label: 'Apply Revision',
      icon: Check,
      onClick: () => {
        const po = order.value;
        if (!po) return;
        const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
        a.status = 'applied';
        a.effective_at = a.effective_at || nowStr;
        po.revision_number = Math.max(po.revision_number + 1, a.amendment_number);
        po.grand_total = a.total_after;
        if (a.revised_promised_date) {
          po.promised_delivery_date = a.revised_promised_date;
        }
        appendPoStatusLog({
          purchase_order_id: po.id,
          from_status: po.status,
          to_status: po.status,
          changed_by: 'Document Approval Engine',
          reason: `Applied Amendment #${a.amendment_number} — PO bumped to Rev ${po.revision_number} (${formatCurrency(a.total_after, po.currency_code)}).`,
          category: 'amendment'
        });
        toast.success(`Applied Amendment #${a.amendment_number} — Rev ${po.revision_number}.`);
      }
    });
  }
  return items;
};

// Delivery Schedule Modal
const scheduleLineOptions = computed(() =>
  (order.value?.lines ?? []).map((l) => ({
    value: String(l.id),
    label: `Line #${l.line_number} — ${l.description}`
  }))
);

const selectedScheduleLineRemaining = computed(() => {
  if (!order.value || !scheduleForm.value.line_id) return 0;
  const line = order.value.lines.find((l) => String(l.id) === scheduleForm.value.line_id);
  if (!line) return 0;
  const scheduled = (order.value.delivery_schedules || [])
    .filter((s) => s.purchase_order_line_id === line.id && s.status !== 'cancelled')
    .reduce((sum, s) => sum + Number(s.scheduled_quantity || 0), 0);
  return Math.max(0, Number(line.ordered_quantity) - scheduled);
});

function openScheduleModal() {
  if (!order.value) return;
  scheduleForm.value = {
    line_id: '',
    scheduled_quantity: '',
    scheduled_date: '',
    location_id: String(order.value.delivery_location_id || ''),
    revised_date: '',
    revision_reason: ''
  };
  showScheduleModal.value = true;
}

function handleSaveSchedule() {
  const po = order.value;
  if (!po) return;
  if (!scheduleForm.value.line_id) {
    toast.error('Select the order line to schedule.');
    return;
  }
  const qty = Number(scheduleForm.value.scheduled_quantity || 0);
  if (qty <= 0 || !scheduleForm.value.scheduled_date) {
    toast.error('Enter a valid quantity and scheduled delivery date.');
    return;
  }
  if (qty > selectedScheduleLineRemaining.value) {
    toast.error(
      `Scheduled quantity (${qty}) exceeds remaining unscheduled quantity (${selectedScheduleLineRemaining.value}).`
    );
    return;
  }
  if (scheduleForm.value.revised_date && !scheduleForm.value.revision_reason.trim()) {
    toast.error('Revision reason is required when a revised date is specified.');
    return;
  }
  if (!po.delivery_schedules) po.delivery_schedules = [];
  const line = po.lines.find((l) => String(l.id) === scheduleForm.value.line_id) || po.lines[0];
  const loc = deliveryLocationOptions.find((l) => l.value === scheduleForm.value.location_id);

  po.delivery_schedules.push({
    id: Date.now(),
    purchase_order_id: po.id,
    purchase_order_line_id: line?.id ?? 1,
    line_description: line?.description ?? 'Order Line',
    instalment_number: po.delivery_schedules.length + 1,
    scheduled_quantity: qty,
    delivered_quantity: 0,
    scheduled_date: scheduleForm.value.scheduled_date,
    revised_date: scheduleForm.value.revised_date || null,
    revision_reason: scheduleForm.value.revised_date ? scheduleForm.value.revision_reason.trim() : null,
    location_id: Number(scheduleForm.value.location_id),
    location_name: loc?.label ?? 'Main Store 40 (Central Warehouse)',
    status: 'pending',
    state: 'active'
  });
  showScheduleModal.value = false;
  schedulesOpen.value = true;
  toast.success(`Added delivery instalment #${po.delivery_schedules.length}.`);
}

// Supplier Event Modal
const isCounterProposalEvent = computed(
  () => eventForm.value.event_type === 'accepted_with_changes' || eventForm.value.event_type === 'query'
);

const eventScopeLineOptions = computed(() => [
  { value: '', label: 'Whole Order (All Lines)' },
  ...scheduleLineOptions.value
]);

const eventScheduleOptions = computed(() => [
  { value: '', label: 'None / Not Instalment-Specific' },
  ...(order.value?.delivery_schedules ?? []).map((s) => ({
    value: String(s.id),
    label: `Instalment #${s.instalment_number} — ${formatDisplayDate(s.scheduled_date)}`
  }))
]);

function openEventModal() {
  if (!order.value || !isPostIssueOperational.value) return;
  eventForm.value = {
    event_type: 'accepted',
    event_date: todayIso(),
    location_text: '',
    revised_expected_at: '',
    follow_up_at: '',
    purchase_order_line_id: '',
    delivery_schedule_id: '',
    comment: '',
    line_id: '',
    proposed_quantity: '',
    proposed_unit_price: '',
    proposed_delivery_date: '',
    proposed_terms: ''
  };
  showEventModal.value = true;
}

function handleSaveEvent() {
  const po = order.value;
  if (!po) return;
  if (!eventForm.value.comment.trim()) {
    toast.error('Event remarks are required.');
    return;
  }
  const eventId = Date.now();
  const childLines: PurchaseOrderEventLineRecord[] = [];

  if (isCounterProposalEvent.value) {
    const hasQty = eventForm.value.proposed_quantity !== '';
    const hasPrice = eventForm.value.proposed_unit_price !== '';
    const hasDate = Boolean(eventForm.value.proposed_delivery_date);
    const hasTerms = Boolean(eventForm.value.proposed_terms.trim());
    if (!eventForm.value.line_id) {
      toast.error('Select the affected order line.');
      return;
    }
    if (!hasQty && !hasPrice && !hasDate && !hasTerms) {
      toast.error('Provide at least one proposed change (quantity, price, delivery date, or terms).');
      return;
    }
    const matchedLine = po.lines.find((l) => String(l.id) === eventForm.value.line_id);
    const el: PurchaseOrderEventLineRecord = {
      id: eventId + 1,
      purchase_order_event_id: eventId,
      purchase_order_id: po.id,
      purchase_order_line_id: Number(eventForm.value.line_id),
      line_description: matchedLine?.description || 'Order Line',
      proposed_quantity: hasQty ? Number(eventForm.value.proposed_quantity) : null,
      proposed_unit_price: hasPrice ? Number(eventForm.value.proposed_unit_price) : null,
      proposed_delivery_date: eventForm.value.proposed_delivery_date || null,
      proposed_terms: eventForm.value.proposed_terms.trim() || null,
      status: 'submitted',
      state: 'active'
    };
    childLines.push(el);
    if (!po.event_lines) po.event_lines = [];
    po.event_lines.unshift(el);
  }

  if (!po.events) po.events = [];
  po.events.unshift({
    id: eventId,
    purchase_order_id: po.id,
    purchase_order_line_id: eventForm.value.purchase_order_line_id
      ? Number(eventForm.value.purchase_order_line_id)
      : isCounterProposalEvent.value && eventForm.value.line_id
        ? Number(eventForm.value.line_id)
        : null,
    delivery_schedule_id: eventForm.value.delivery_schedule_id
      ? Number(eventForm.value.delivery_schedule_id)
      : null,
    document_attachment_id: null,
    document_attachment_name: null,
    event_type: eventForm.value.event_type,
    event_at: `${eventForm.value.event_date} 09:00`,
    location_text: eventForm.value.location_text.trim() || null,
    revised_expected_at: eventForm.value.revised_expected_at || null,
    follow_up_at: eventForm.value.follow_up_at || null,
    comment: eventForm.value.comment.trim(),
    reported_by: po.buyer_name || 'Procurement Buyer',
    state: 'active',
    event_lines: childLines
  });
  appendPoStatusLog({
    purchase_order_id: po.id,
    from_status: po.status,
    to_status: po.status,
    changed_by: po.buyer_name || 'Procurement Buyer',
    reason: `Milestone logged (${formatEnumText(eventForm.value.event_type)}): ${eventForm.value.comment.trim()}`,
    category: 'event'
  });
  showEventModal.value = false;
  eventsOpen.value = true;
  toast.success(`Logged ${formatEnumText(eventForm.value.event_type)} event.`);
}

// Short-Close & Cancel Modals
function openShortCloseModal() {
  const po = order.value;
  if (!po || !canCloseOrShortClose.value) return;
  if (hasUnsettledAdvance.value) {
    toast.error(
      `Cannot short-close ${po.order_number}: settle advance prepayment (${formatCurrency(po.advance_amount || 0, po.currency_code)}) first.`
    );
    return;
  }
  shortCloseReason.value = '';
  showShortCloseModal.value = true;
}

function handleConfirmShortClose() {
  const po = order.value;
  if (!po) return;
  if (!shortCloseReason.value.trim()) {
    toast.error('Short-close reason is required.');
    return;
  }
  const prev = po.status;
  po.status = 'short_closed';
  po.closed_at = todayIso();
  appendPoStatusLog({
    purchase_order_id: po.id,
    from_status: prev,
    to_status: 'short_closed',
    changed_by: po.buyer_name || 'Procurement Buyer',
    reason: shortCloseReason.value.trim(),
    category: 'lifecycle'
  });
  showShortCloseModal.value = false;
  toast.warning(`${po.order_number} short-closed.`);
}

function openCancelModal() {
  if (!order.value || isTerminal.value) return;
  cancelReason.value = '';
  showCancelModal.value = true;
}

function handleConfirmCancel() {
  const po = order.value;
  if (!po) return;
  if (!cancelReason.value.trim()) {
    toast.error('Cancellation reason is required.');
    return;
  }
  const prev = po.status;
  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
  po.status = 'cancelled';
  po.cancelled_at = todayIso();
  po.cancellation_reason = cancelReason.value.trim();
  if (po.approvals) {
    po.approvals.forEach((ap) => {
      if (ap.decision === 'pending') {
        ap.decision = 'rejected';
        ap.decided_at = nowStr;
        ap.remark = cancelReason.value.trim();
      }
    });
  }
  appendPoStatusLog({
    purchase_order_id: po.id,
    from_status: prev,
    to_status: 'cancelled',
    changed_by: po.buyer_name || 'Procurement Approver',
    reason: cancelReason.value.trim(),
    category: 'lifecycle'
  });
  showCancelModal.value = false;
  approvalResolution.value = '';
  approvalRemark.value = '';
  toast.warning(`${po.order_number} cancelled.`);
}
</script>

<template>
  <div v-if="order" class="detail-page">
    <!-- Transparent Breadcrumb Bar (Clean during approval; Next-Step CTA + Overflow once operational) -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="getPoStatusBadgeColor(order.status)" size="sm">
            {{ getPoStatusLabel(order.status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="!showApprovalRail" class="top-actions">
        <BaseDropdownMenu
          v-if="operationalMoreMenuItems.length > 0"
          :items="operationalMoreMenuItems"
          align="right"
          minWidth="220px"
        >
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="md" aria-label="More actions" @click="toggle">
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <AppButton
          v-if="primaryOperationalAction"
          variant="primary"
          size="md"
          @click="primaryOperationalAction.onClick"
        >
          <template #icon-left>
            <component :is="primaryOperationalAction.icon" :size="15" />
          </template>
          {{ primaryOperationalAction.label }}
        </AppButton>
      </div>
    </div>

    <!-- Layout: Two-Column Split during Draft/Pending Approval; Full-Width Dossier once Operational -->
    <div
      class="detail-layout"
      :class="{
        'detail-layout--split': showApprovalRail,
        'detail-layout--collapsed': showApprovalRail && isFocusCollapsed
      }"
    >
      <div class="dossier-column">
        <!-- CARD 1: Compact Hero, Alerts & Commercial Summary -->
        <section class="detail-card">
          <div class="hero-header">
            <BaseAvatar
              :src="getSupplierLogoUrl(order.supplier_id, order.supplier_name)"
              :name="order.supplier_name"
              size="lg"
              status="company"
              :bordered="true"
              :placeholder="!getSupplierLogoUrl(order.supplier_id, order.supplier_name)"
            />
            <div class="hero-body">
              <div class="hero-title-row">
                <h1 class="hero-title">{{ order.supplier_name }}</h1>
                <BaseBadge :color="getOriginBadgeColor(order.origin)" size="sm">
                  {{ order.origin === 'foreign' ? 'Foreign Import' : 'Local Sourcing' }}
                </BaseBadge>
              </div>
              <div class="hero-meta-row">
                <span class="tabular-nums">{{ order.order_number }}</span>
                <span class="tabular-nums">Rev {{ order.revision_number }}</span>
                <span>{{ order.category_name }}</span>
                <span>{{ order.unit_name }}</span>
                <span v-if="order.framework_agreement_number" class="tabular-nums">
                  {{ order.framework_agreement_number }}
                </span>
                <span v-else-if="order.award_recommendation_number" class="tabular-nums">
                  {{ order.award_recommendation_number }}
                </span>
              </div>
            </div>
          </div>

          <!-- Conditional Fulfillment Progress Strip -->
          <div v-if="showFulfillmentStrip" class="fulfillment-strip">
            <div class="fulfillment-meta">
              <span class="fulfillment-label">
                {{ isServicePo ? 'Service Acceptance' : 'Receipt Fulfillment' }}
              </span>
              <span class="fulfillment-stats tabular-nums">
                {{ fulfillmentPercent }}% accepted ({{ formatNumber(totalAcceptedQty) }} /
                {{ formatNumber(totalOrderedQty) }}) · {{ invoicedPercent }}% invoiced
              </span>
            </div>
            <div class="fulfillment-track">
              <div class="fulfillment-fill" :style="{ width: `${fulfillmentPercent}%` }" />
            </div>
          </div>

          <!-- Contextual Nested Alert Banners (Actions placed inside #button, status-matched #title-badge) -->
          <div
            v-if="
              order.status === 'cancelled' ||
              blockingPolicyBreaches.length > 0 ||
              hasUnsettledAdvance ||
              pendingCounterProposalsCount > 0
            "
            class="alert-stack"
          >
            <BaseAlert
              v-if="order.status === 'cancelled'"
              type="subtle"
              status="error"
              title="Purchase Order Cancelled"
              :description="order.cancellation_reason || 'This purchase order has been cancelled and cannot be fulfilled.'"
            >
              <template #title-badge>
                <BaseBadge color="error" size="sm">Cancelled</BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="blockingPolicyBreaches.length > 0"
              type="subtle"
              status="error"
              :title="blockingPolicyAlertTitle"
              :description="blockingPolicyAlertDescription"
            >
              <template #title-badge>
                <BaseBadge color="error" size="sm">Waiver Required</BaseBadge>
              </template>
              <template #button>
                <AppButton
                  variant="secondary-gray"
                  size="md"
                  @click="router.push('/procurement/policy-exceptions')"
                >
                  Open Policy Exceptions
                  <template #icon-right><ExternalLink :size="14" /></template>
                </AppButton>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="hasUnsettledAdvance && !isTerminal"
              type="subtle"
              status="warning"
              title="Unsettled Advance Prepayment"
              :description="`Advance payment of ${formatCurrency(order.advance_amount || 0, order.currency_code)} must be settled before this purchase order can be closed or short-closed.`"
            >
              <template #title-badge>
                <BaseBadge color="warning" size="sm">Closure Blocked</BaseBadge>
              </template>
              <template #button>
                <AppButton variant="secondary-gray" size="md" @click="handleMarkAdvanceSettled">
                  Mark Prepayment Settled
                </AppButton>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="pendingCounterProposalsCount > 0 && isPostIssueOperational"
              type="subtle"
              status="warning"
              title="Supplier Counter-Proposal Pending"
              :description="`${pendingCounterProposalsCount} line-level counter-proposal(s) reported by the supplier require a formal PO amendment.`"
            >
              <template #title-badge>
                <BaseBadge color="warning" size="sm">Amendment Required</BaseBadge>
              </template>
              <template #button>
                <AppButton variant="secondary-gray" size="md" @click="openAmendmentModal">
                  Create Amendment
                </AppButton>
              </template>
            </BaseAlert>
          </div>

          <!-- 6-Field Commercial Summary Grid -->
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Grand Total</span>
              <span class="kv-value kv-strong tabular-nums">
                <MoneyValue :value="formatCurrency(order.grand_total, order.currency_code)" />
              </span>
              <span class="kv-sub tabular-nums">
                Sub <MoneyValue :value="formatCurrency(order.subtotal, order.currency_code)" /> · Tax
                <MoneyValue :value="formatCurrency(order.tax_total, order.currency_code)" />
              </span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Received Value</span>
              <span class="kv-value tabular-nums">
                <MoneyValue :value="formatCurrency(rolledReceivedAmount, order.currency_code)" />
              </span>
              <span class="kv-sub">
                {{ order.requires_inspection ? 'Quality Inspection Required' : 'Direct Receipt' }}
              </span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Invoiced / Returned</span>
              <span class="kv-value tabular-nums">
                <MoneyValue :value="formatCurrency(rolledInvoicedAmount, order.currency_code)" />
              </span>
              <span v-if="rolledReturnedAmount > 0" class="kv-sub tabular-nums">
                Returned <MoneyValue :value="formatCurrency(rolledReturnedAmount, order.currency_code)" />
              </span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Order &amp; Promised Date</span>
              <span class="kv-value">{{ formatDisplayDate(order.order_date) }}</span>
              <span class="kv-sub">
                {{
                  order.promised_delivery_date
                    ? `Promised ${formatDisplayDate(order.promised_delivery_date)}`
                    : order.expected_delivery_date
                      ? `Expected ${formatDisplayDate(order.expected_delivery_date)}`
                      : 'No delivery date set'
                }}
              </span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Buyer &amp; Method</span>
              <span class="kv-value">{{ order.buyer_name || '—' }}</span>
              <span class="kv-sub">{{ order.purchase_method_name }}</span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Payment &amp; Commitment</span>
              <span class="kv-value">{{ paymentTermLabel }}</span>
              <span class="kv-sub tabular-nums">
                {{
                  order.budget_commitment_id
                    ? `Budget ${order.budget_commitment_id}`
                    : order.advance_amount
                      ? `Advance ${formatCurrency(order.advance_amount, order.currency_code)}`
                      : 'No commitment locked'
                }}
              </span>
            </div>
          </div>
        </section>

        <!-- CARD 2: Primary Edge-to-Edge Order Lines Table -->
        <section class="detail-card flush-table-card">
          <div class="table-card-header">
            <h2 class="section-title">Order Lines</h2>
            <span class="table-count-note">
              {{ order.lines.length }} {{ order.lines.length === 1 ? 'line' : 'lines' }}
            </span>
          </div>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Item / Description</th>
                  <th class="th-num">Ordered</th>
                  <th class="th-num">Accepted</th>
                  <th class="th-num">Unit Price</th>
                  <th class="th-num">Line Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="order.lines.length === 0">
                  <td colspan="6" class="empty-table-cell">No order lines recorded.</td>
                </tr>
                <tr
                  v-for="line in order.lines"
                  :key="line.id"
                  class="clickable-row"
                  @click="openLineDrawer(line)"
                >
                  <td class="td-lead">
                    <div class="cell-stack">
                      <span class="cell-primary">{{ line.description }}</span>
                      <span class="cell-sub tabular-nums">
                        Line #{{ line.line_number }}
                        <template v-if="line.product_id && getProductById(line.product_id)">
                          · {{ getProductById(line.product_id)?.code }}
                        </template>
                        <template v-if="line.budget_line_code"> · {{ line.budget_line_code }}</template>
                      </span>
                    </div>
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    {{ formatNumber(line.ordered_quantity) }} {{ line.measurement_unit }}
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    {{ formatNumber(line.accepted_quantity) }} {{ line.measurement_unit }}
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    <MoneyValue :value="line.is_free_of_charge ? 'FOC' : formatCurrency(line.unit_price, order.currency_code)" />
                  </td>
                  <td class="td-num cell-nowrap tabular-nums cell-strong">
                    <MoneyValue :value="formatCurrency(line.line_total, order.currency_code)" />
                  </td>
                  <td class="cell-nowrap">
                    <BaseBadge :color="getLineStatusColor(line.status)" size="sm">
                      {{ formatEnumText(line.status) }}
                    </BaseBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- COLLAPSIBLE 1: Delivery Schedule (Collapsed by Default, Flush Table) -->
        <BaseCollapsible
          v-model="schedulesOpen"
          title="Delivery Schedule"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note">{{ schedulesSummary }}</span>
          </template>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Instalment</th>
                  <th>Scheduled Date</th>
                  <th class="th-num">Qty</th>
                  <th class="th-num">Delivered</th>
                  <th>Destination</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!order.delivery_schedules || order.delivery_schedules.length === 0">
                  <td colspan="6" class="empty-table-cell">
                    Single full delivery — no split instalments configured.
                  </td>
                </tr>
                <tr v-for="sch in order.delivery_schedules || []" :key="sch.id">
                  <td class="td-lead">
                    <div class="cell-stack">
                      <span class="cell-primary">Instalment #{{ sch.instalment_number }}</span>
                      <span v-if="sch.line_description" class="cell-sub">{{ sch.line_description }}</span>
                    </div>
                  </td>
                  <td class="cell-nowrap">
                    <span class="cell-primary">{{ formatDisplayDate(sch.revised_date || sch.scheduled_date) }}</span>
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">{{ formatNumber(sch.scheduled_quantity) }}</td>
                  <td class="td-num cell-nowrap tabular-nums">{{ formatNumber(sch.delivered_quantity) }}</td>
                  <td class="cell-nowrap">
                    <span class="cell-muted">{{ sch.location_name || 'Main Store' }}</span>
                  </td>
                  <td class="cell-nowrap">
                    <BaseBadge :color="getScheduleStatusColor(sch.status)" size="sm">
                      {{ formatEnumText(sch.status) }}
                    </BaseBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <!-- COLLAPSIBLE 2: Purchase Order Amendments (Collapsed by Default, Flush Table) -->
        <BaseCollapsible
          v-if="showAmendmentsSection"
          v-model="amendmentsOpen"
          title="Purchase Order Amendments"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note">{{ amendmentsSummary }}</span>
          </template>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Amendment</th>
                  <th>Type</th>
                  <th class="th-num">Revised Total</th>
                  <th class="th-num">Variance</th>
                  <th>Status</th>
                  <th class="th-actions"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="orderAmendments.length === 0">
                  <td colspan="6" class="empty-table-cell">No amendments submitted for this order.</td>
                </tr>
                <tr v-for="a in orderAmendments" :key="a.id">
                  <td class="td-lead">
                    <div class="cell-stack">
                      <span class="cell-primary">Amendment #{{ a.amendment_number }}</span>
                      <span class="cell-sub">{{ a.reason }}</span>
                    </div>
                  </td>
                  <td class="cell-nowrap">
                    <span class="cell-muted">{{ formatEnumText(a.amendment_type) }}</span>
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    <MoneyValue :value="formatCurrency(a.total_after, order.currency_code)" />
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    {{ a.variance_amount >= 0 ? '+' : '' }}<MoneyValue :value="formatCurrency(a.variance_amount, order.currency_code)" />
                  </td>
                  <td class="cell-nowrap">
                    <BaseBadge :color="getAmendmentStatusColor(a.status)" size="sm">
                      {{ formatEnumText(a.status) }}
                    </BaseBadge>
                  </td>
                  <td class="td-actions">
                    <BaseDropdownMenu
                      v-if="getAmendmentRowActions(a).length > 0"
                      :items="getAmendmentRowActions(a)"
                      align="right"
                      minWidth="190px"
                    >
                      <template #trigger="{ toggle }">
                        <button
                          type="button"
                          class="btn-action-dots"
                          aria-label="Amendment actions"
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

        <!-- COLLAPSIBLE 3: Supplier Events & Counter-Proposals (Collapsed by Default, Flush Table) -->
        <BaseCollapsible
          v-if="showEventsSection"
          v-model="eventsOpen"
          title="Supplier Events & Counter-Proposals"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note">{{ eventsSummary }}</span>
          </template>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Event</th>
                  <th>Date</th>
                  <th>Location</th>
                  <th>Remarks</th>
                  <th>Reported By</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!order.events || order.events.length === 0">
                  <td colspan="5" class="empty-table-cell">No supplier milestones logged yet.</td>
                </tr>
                <tr v-for="ev in order.events || []" :key="ev.id">
                  <td class="td-lead cell-nowrap">
                    <BaseBadge :color="getEventTypeBadgeColor(ev.event_type)" size="sm">
                      {{ formatEnumText(ev.event_type) }}
                    </BaseBadge>
                  </td>
                  <td class="cell-nowrap">
                    <span class="cell-primary">{{ formatDisplayDate(ev.event_at) }}</span>
                  </td>
                  <td class="cell-nowrap">
                    <span class="cell-muted">{{ ev.location_text || '—' }}</span>
                  </td>
                  <td>
                    <div class="cell-stack">
                      <span class="cell-primary">{{ ev.comment || '—' }}</span>
                      <span
                        v-for="el in ev.event_lines || []"
                        :key="el.id"
                        class="cell-sub tabular-nums"
                      >
                        Counter-proposal ({{ el.line_description }}):
                        <template v-if="el.proposed_quantity != null">
                          Qty {{ formatNumber(el.proposed_quantity) }}
                        </template>
                        <template v-if="el.proposed_unit_price != null">
                          · Price <MoneyValue :value="formatCurrency(el.proposed_unit_price, order.currency_code)" />
                        </template>
                        <template v-if="el.proposed_delivery_date">
                          · Date {{ formatDisplayDate(el.proposed_delivery_date) }}
                        </template>
                      </span>
                    </div>
                  </td>
                  <td class="cell-nowrap">
                    <span class="cell-muted">{{ ev.reported_by || '—' }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <!-- COLLAPSIBLE 4: Commercial Terms & Notes (Collapsed by Default) -->
        <BaseCollapsible
          v-model="termsOpen"
          title="Commercial Terms & Notes"
          :default-open="false"
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note">{{ termsSummary }}</span>
          </template>

          <div class="terms-grid">
            <div class="terms-block">
              <span class="kv-label">Delivery Location &amp; Address</span>
              <p class="prose-block">
                {{ order.delivery_location_name || '—' }}
                <template v-if="order.delivery_address_snapshot"> — {{ order.delivery_address_snapshot }}</template>
              </p>
            </div>
            <div class="terms-block">
              <span class="kv-label">Incoterm &amp; Currency</span>
              <p class="prose-block">
                {{ order.currency_code }}
                <template v-if="order.exchange_rate && order.currency_code !== 'ETB'">
                  (FX {{ order.exchange_rate }})
                </template>
                <template v-if="order.incoterm"> · {{ order.incoterm }}</template>
              </p>
            </div>
            <div class="terms-block">
              <span class="kv-label">Delivery Terms</span>
              <p class="prose-block">{{ stripHtml(order.delivery_terms) || 'Standard delivery terms apply.' }}</p>
            </div>
            <div class="terms-block">
              <span class="kv-label">Payment Terms</span>
              <p class="prose-block">{{ stripHtml(order.payment_terms_text) || paymentTermLabel }}</p>
            </div>
            <div class="terms-block">
              <span class="kv-label">Warranty Terms</span>
              <p class="prose-block">{{ stripHtml(order.warranty_terms) || 'No special warranty terms recorded.' }}</p>
            </div>
            <div class="terms-block">
              <span class="kv-label">Internal Remarks</span>
              <p class="prose-block">{{ stripHtml(order.notes) || 'No internal remarks recorded.' }}</p>
            </div>
          </div>
        </BaseCollapsible>

        <!-- Bottom Section: Canonical Activity Log on Transparent Canvas (Figma 10679:31692) -->
        <div class="activity-log-section">
          <div class="activity-header-row">
            <h3 class="activity-section-title">Activity Log</h3>

            <div class="activity-header-actions">
              <BaseDropdownMenu :items="activityFilterMenuItems" align="right" minWidth="190px">
                <template #trigger="{ isOpen, toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="md"
                    :iconOnly="true"
                    :active="isOpen || activityFilter !== 'all'"
                    title="Filter activity"
                    aria-label="Filter activity log"
                    @click="toggle"
                  >
                    <Filter :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>

              <BaseDropdownMenu :items="activityMoreMenuItems" align="right" minWidth="190px">
                <template #trigger="{ isOpen, toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="md"
                    :iconOnly="true"
                    :active="isOpen"
                    title="Activity actions"
                    aria-label="Activity actions"
                    @click="toggle"
                  >
                    <MoreVertical :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
            </div>
          </div>

          <div v-if="filteredActivityLogs.length === 0" class="activity-empty-state">
            No activity matches the selected filter.
          </div>

          <div v-else class="activity-timeline">
            <div
              v-for="(entry, idx) in filteredActivityLogs"
              :key="entry.id"
              class="activity-row"
            >
              <div class="timeline-track">
                <span :class="['timeline-dot', { latest: idx === 0 }]" />
                <span
                  v-if="idx < filteredActivityLogs.length - 1"
                  class="timeline-line"
                />
              </div>
              <div class="activity-body">
                <p class="activity-row-text">
                  {{ entry.changed_by }} —
                  {{ entry.reason || `Moved to ${getPoStatusLabel(entry.to_status)}` }} —
                  {{ formatDisplayDate(entry.changed_at) }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- RIGHT RAIL: Archetype 1 ApprovalWorkflowRail (Shown strictly during Draft & Pending Approval) -->
      <ApprovalWorkflowRail
        v-if="showApprovalRail"
        v-model:collapsed="isFocusCollapsed"
        v-model:resolution="approvalResolution"
        v-model:remark="approvalRemark"
        :can-decide="true"
        :decision-title="railDecisionTitle"
        :decision-description="railDecisionDescription"
        :resolution-options="approvalResolutionOptions"
        :resolution-error="approvalResolutionError"
        :destructive-resolutions="['cancel_modal']"
        :submitting="isSubmittingDecision"
        :submit-disabled="blockingPolicyBreaches.length > 0 && approvalResolution !== 'cancel_modal'"
        submit-disabled-reason="Approve required Policy Exceptions before advancing this purchase order."
        steps-title="Approval Steps"
        :steps="workflowSteps"
        @submit="handleSubmitDecision"
      />
    </div>

    <!-- RIGHT SLIDE-OVER DRAWER: Order Line Inspector -->
    <BaseDrawer
      v-model:show="showLineDrawer"
      position="right"
      width="680px"
      :title="inspectedLine ? `Line #${inspectedLine.line_number} — ${inspectedLine.description}` : 'Order Line'"
    >
      <template v-if="inspectedLine" #badge>
        <BaseBadge :color="getLineStatusColor(inspectedLine.status)" size="sm">
          {{ formatEnumText(inspectedLine.status) }}
        </BaseBadge>
      </template>

      <div v-if="inspectedLine" class="drawer-stack">
        <div class="kv-grid-3">
          <div class="kv-item">
            <span class="kv-label">Ordered Qty</span>
            <span class="kv-value kv-strong tabular-nums">
              {{ formatNumber(inspectedLine.ordered_quantity) }} {{ inspectedLine.measurement_unit }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Received / Accepted</span>
            <span class="kv-value tabular-nums">
              {{ formatNumber(inspectedLine.received_quantity) }} /
              {{ formatNumber(inspectedLine.accepted_quantity) }} {{ inspectedLine.measurement_unit }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Invoiced / Returned</span>
            <span class="kv-value tabular-nums">
              {{ formatNumber(inspectedLine.invoiced_quantity) }} /
              {{ formatNumber(inspectedLine.returned_quantity ?? 0) }} {{ inspectedLine.measurement_unit }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Unit Price</span>
            <span class="kv-value tabular-nums">
              <MoneyValue :value="inspectedLine.is_free_of_charge ? 'Free of Charge (FOC)' : formatCurrency(inspectedLine.unit_price, order.currency_code)" />
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Discount &amp; Tax</span>
            <span class="kv-value tabular-nums">
              -<MoneyValue :value="formatCurrency(inspectedLine.discount_amount, order.currency_code)" /> / +<MoneyValue :value="formatCurrency(inspectedLine.tax_amount, order.currency_code)" />
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Line Total</span>
            <span class="kv-value kv-strong tabular-nums">
              <MoneyValue :value="formatCurrency(inspectedLine.line_total, order.currency_code)" />
            </span>
          </div>
        </div>

        <BaseCollapsible title="Accounting Dimensions & Specification" :default-open="false" surface="subtle">
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Budget Line</span>
              <span class="kv-value tabular-nums">{{ inspectedLine.budget_line_code || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Cost Center</span>
              <span class="kv-value tabular-nums">{{ inspectedLine.cost_center_code || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Project</span>
              <span class="kv-value tabular-nums">{{ inspectedLine.project_code || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Required Date</span>
              <span class="kv-value">
                {{
                  inspectedLine.required_date
                    ? formatDisplayDate(inspectedLine.required_date)
                    : 'Header default'
                }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Inspection Required</span>
              <span class="kv-value"><FormToggle :model-value="Boolean(order.requires_inspection)" size="sm" disabled :label="order.requires_inspection ? 'Yes' : 'No'" /></span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Tax &amp; Discount Rate</span>
              <span class="kv-value tabular-nums">
                {{ inspectedLine.tax_rate_percent ?? 0 }}% tax · {{ inspectedLine.discount_percent ?? 0 }}% disc
              </span>
            </div>
          </div>
          <div v-if="inspectedLine.specification" class="drawer-spec">
            <span class="kv-label">Technical Specification</span>
            <p class="prose-block">{{ inspectedLine.specification }}</p>
          </div>
        </BaseCollapsible>
      </div>
    </BaseDrawer>

    <!-- MODAL 1: Record Supplier Acknowledgement -->
    <QuickCreateModal
      v-model:show="showAckModal"
      title="Record Supplier Acknowledgement"
      save-label="Save"
      :show-expand-button="false"
      width="md"
      @save="handleConfirmAck"
    >
      <div class="modal-form-stack">
        <FormInput
          v-model="ackForm.promised_delivery_date"
          label="Promised Delivery Date"
          type="date"
          required
        />
        <FormInput
          v-model="ackForm.supplier_reference"
          label="Supplier Sales Order / Reference"
        />
      </div>
    </QuickCreateModal>

    <!-- MODAL 2: Create Purchase Order Amendment -->
    <QuickCreateModal
      v-model:show="showAmendmentModal"
      title="Create Purchase Order Amendment"
      save-label="Submit"
      :show-expand-button="false"
      width="lg"
      @save="handleSaveAmendment"
    >
      <div class="modal-form-stack">
        <BaseAlert
          v-if="amendForm.amendment_type === 'supplier'"
          type="subtle"
          status="warning"
          title="Supplier Cannot Be Changed In-Place"
          description="Switching suppliers on an issued PO requires cancelling and issuing a replacement purchase order."
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">Cancel &amp; Replace</BaseBadge>
          </template>
          <template #button>
            <AppButton
              variant="secondary-gray"
              size="md"
              @click="
                showAmendmentModal = false;
                router.push({ path: '/procurement/orders/create', query: { replacePoId: String(order.id) } });
              "
            >
              Cancel &amp; Replace PO
            </AppButton>
          </template>
        </BaseAlert>

        <div class="modal-grid-2">
          <FormSelect
            v-model="amendForm.amendment_type"
            label="Amendment Type"
            :options="poAmendmentTypeOptions"
            :teleport="true"
            required
          />
          <FormInput
            v-model="amendForm.total_after"
            label="Revised Order Total"
            type="number"
            min="0"
            step="0.01"
          />
          <FormInput
            v-model="amendForm.revised_promised_date"
            label="Revised Promised Delivery Date"
            type="date"
          />
          <FormInput
            :model-value="`${amendPreviewVariance.diff >= 0 ? '+' : ''}${formatCurrency(amendPreviewVariance.diff, order.currency_code)} (${amendPreviewVariance.pct}%)`"
            label="Projected Variance"
            disabled
          />
        </div>

        <FormCheckbox
          v-model="amendForm.requires_supplier_consent"
          label="Requires Supplier Consent"
          description="Supplier must formally accept this revision before it takes effect."
        />

        <FormTextarea
          v-model="amendForm.reason"
          label="Amendment Justification"
          :rows="3"
          required
        />
      </div>
    </QuickCreateModal>

    <!-- MODAL 3: Add Delivery Schedule Instalment -->
    <QuickCreateModal
      v-model:show="showScheduleModal"
      title="Create Delivery Schedule"
      save-label="Save"
      :show-expand-button="false"
      width="lg"
      @save="handleSaveSchedule"
    >
      <div class="modal-form-stack">
        <div class="modal-grid-2">
          <FormSelect
            v-model="scheduleForm.line_id"
            label="Order Line"
            :options="scheduleLineOptions"
            :teleport="true"
            required
          />
          <FormInput
            :model-value="formatNumber(selectedScheduleLineRemaining)"
            label="Remaining Unscheduled Qty"
            disabled
          />
          <FormInput
            v-model="scheduleForm.scheduled_quantity"
            label="Scheduled Quantity"
            type="number"
            min="0.01"
            step="0.01"
            required
          />
          <FormInput
            v-model="scheduleForm.scheduled_date"
            label="Scheduled Delivery Date"
            type="date"
            required
          />
          <FormSelect
            v-model="scheduleForm.location_id"
            label="Destination Store"
            :options="deliveryLocationOptions"
            :teleport="true"
          />
          <FormInput
            v-model="scheduleForm.revised_date"
            label="Revised Date (Optional)"
            type="date"
          />
        </div>
        <FormTextarea
          v-if="scheduleForm.revised_date"
          v-model="scheduleForm.revision_reason"
          label="Revision Reason"
          :rows="2"
          required
        />
      </div>
    </QuickCreateModal>

    <!-- MODAL 4: Log Supplier Event -->
    <QuickCreateModal
      v-model:show="showEventModal"
      title="Create Supplier Event"
      save-label="Save"
      :show-expand-button="false"
      width="lg"
      @save="handleSaveEvent"
    >
      <div class="modal-form-stack">
        <div class="modal-grid-2">
          <FormSelect
            v-model="eventForm.event_type"
            label="Event Type"
            :options="poEventTypeOptions"
            :teleport="true"
            required
          />
          <FormInput v-model="eventForm.event_date" label="Event Date" type="date" required />
          <FormSelect
            v-model="eventForm.purchase_order_line_id"
            label="Affected Scope"
            :options="eventScopeLineOptions"
            :teleport="true"
          />
          <FormSelect
            v-model="eventForm.delivery_schedule_id"
            label="Related Instalment"
            :options="eventScheduleOptions"
            :teleport="true"
          />
          <FormInput v-model="eventForm.location_text" label="Location / Port" />
          <FormInput v-model="eventForm.revised_expected_at" label="Revised ETA" type="date" />
        </div>

        <div v-if="isCounterProposalEvent" class="counter-proposal-box">
          <span class="kv-label">Line-Level Counter-Proposal</span>
          <div class="modal-grid-2">
            <FormSelect
              v-model="eventForm.line_id"
              label="Target Line"
              :options="scheduleLineOptions"
              :teleport="true"
              required
            />
            <FormInput
              v-model="eventForm.proposed_quantity"
              label="Proposed Quantity"
              type="number"
              min="0"
              step="0.01"
            />
            <FormInput
              v-model="eventForm.proposed_unit_price"
              label="Proposed Unit Price"
              type="number"
              min="0"
              step="0.01"
            />
            <FormInput
              v-model="eventForm.proposed_delivery_date"
              label="Proposed Delivery Date"
              type="date"
            />
          </div>
        </div>

        <FormTextarea v-model="eventForm.comment" label="Event Remarks" :rows="3" required />
      </div>
    </QuickCreateModal>

    <!-- MODAL 5: Short-Close Order -->
    <QuickCreateModal
      v-model:show="showShortCloseModal"
      title="Short-Close Purchase Order"
      save-label="Submit"
      :show-expand-button="false"
      width="md"
      @save="handleConfirmShortClose"
    >
      <div class="modal-form-stack">
        <BaseAlert
          type="subtle"
          status="warning"
          title="Remaining Open Quantities Will Be Released"
          description="Short-closing releases undelivered commitment balances back to the originating budget line."
        />
        <FormTextarea v-model="shortCloseReason" label="Short-Close Reason" :rows="3" required />
      </div>
    </QuickCreateModal>

    <!-- MODAL 6: Cancel Order -->
    <QuickCreateModal
      v-model:show="showCancelModal"
      title="Cancel Purchase Order"
      save-label="Submit"
      :show-expand-button="false"
      width="md"
      @save="handleConfirmCancel"
    >
      <div class="modal-form-stack">
        <BaseAlert
          type="subtle"
          status="error"
          title="Irreversible Cancellation"
          description="Cancelling this purchase order halts all downstream receiving and releases budget commitments."
        />
        <FormTextarea v-model="cancelReason" label="Cancellation Reason" :rows="3" required />
      </div>
    </QuickCreateModal>
  </div>

  <div v-else class="detail-page">
    <AppBreadcrumb
      :items="[{ label: 'Purchase Orders', to: '/procurement/orders' }, { label: 'Not Found' }]"
      :noMargin="true"
    />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="error"
        title="Purchase Order Not Found"
        description="The requested purchase order does not exist or has been removed."
      />
    </section>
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
  border: none;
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
  grid-template-columns: minmax(0, 1fr) 324px;
}

.detail-layout--collapsed {
  grid-template-columns: minmax(0, 1fr) 68px;
}

.dossier-column {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.detail-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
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
  padding: 18px 24px 12px;
  border-bottom: none;
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
}

.table-count-note,
.collapsible-note {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary);
}

/* Hero */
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
  color: var(--alias-color-text-secondary);
  line-height: 1.3;
}

.hero-meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary);
}

/* Fulfillment Strip */
.fulfillment-strip {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
  border-radius: 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.fulfillment-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.fulfillment-label {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary);
}

.fulfillment-stats {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary);
}

.fulfillment-track {
  height: 6px;
  border-radius: 999px;
  background-color: var(--alias-color-border-subtle);
  overflow: hidden;
}

.fulfillment-fill {
  height: 100%;
  border-radius: 999px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  transition: width 0.25s ease;
}

.alert-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 3-Column Commercial KV Grid */
.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 24px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle);
}

.kv-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.kv-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary);
}

.kv-strong {
  font-weight: 600;
}

.kv-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary);
}

/* Flush Compact Tables */
.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  height: 36px;
  padding: 0 16px;
  text-align: left;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary);
  border-bottom: 1px solid var(--alias-color-border-subtle);
  vertical-align: middle;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.erp-table .th-lead,
.erp-table .td-lead {
  padding-left: 24px;
}

.erp-table .th-num,
.erp-table .td-num {
  text-align: left;
}

.erp-table .th-actions,
.erp-table .td-actions {
  width: 80px;
  padding-right: 24px;
  text-align: center;
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  outline: none !important;
  box-shadow: none !important;
  -webkit-tap-highlight-color: transparent !important;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.clickable-row:hover {
  background-color: var(--alias-color-background-hover);
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary);
}

.cell-strong {
  font-weight: 600;
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary);
}

.cell-muted {
  color: var(--alias-color-text-secondary);
}

.cell-nowrap {
  white-space: nowrap;
}

.empty-table-cell {
  text-align: center;
  padding: 24px 16px !important;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary);
}

/* Terms Grid */
.terms-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 24px;
}

.terms-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.prose-block {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.55;
  color: var(--alias-color-text-secondary);
}

/* Canonical Activity Log on Transparent Canvas (Figma 10679:31692) */
.activity-log-section {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 8px 0 12px;
}

.activity-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  min-height: 36px;
}

.activity-section-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.activity-empty-state {
  padding: 16px 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-timeline {
  display: flex;
  flex-direction: column;
}

.activity-row {
  display: flex;
  align-items: stretch;
  gap: 16px;
}

.timeline-track {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 12px;
  flex-shrink: 0;
  padding-top: 10px;
}

.timeline-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background-color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.timeline-dot.latest {
  background-color: var(--alias-color-icon-secondary, #404040);
}

.timeline-line {
  width: 1px;
  flex: 1;
  min-height: 24px;
  margin: 8px 0;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
}

.activity-body {
  flex: 1;
  min-width: 0;
  padding-bottom: 20px;
}

.activity-row:last-child .activity-body {
  padding-bottom: 0;
}

.activity-row-text {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 400;
  line-height: 26px;
  color: var(--alias-color-text-tertiary, #737373);
}

/* Drawer & Modals */
.drawer-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.drawer-stack .kv-grid-3 {
  border-top: none;
  padding-top: 0;
}

.drawer-spec {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
}

.counter-proposal-box {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 1080px) {
  .detail-layout--split,
  .detail-layout--collapsed {
    grid-template-columns: minmax(0, 1fr);
  }
  .kv-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 680px) {
  .kv-grid-3,
  .terms-grid,
  .modal-grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
