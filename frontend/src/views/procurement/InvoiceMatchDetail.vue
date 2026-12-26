<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  MoreVertical,
  ExternalLink,
  Send,
  Printer,
  Filter,
  Receipt
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import ApprovalWorkflowRail, {
  type ApprovalWorkflowStep,
  type ApprovalResolutionOption
} from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import { purchaseOrdersStore } from './purchaseOrderData';
import {
  supplierInvoicesStore,
  invoiceMatchesStore,
  apHandoversStore,
  exceptionResolutionOptions,
  getPoAmendmentOptions,
  getMatchExceptionsForMatch,
  getOpenBlockingCount,
  getPendingApprovalBlockingCount,
  hasUnresolvedBlockingExceptions,
  resolveMatchExceptionAction,
  decideInvoiceMatchApproval,
  queueApHandoverFromMatch,
  formatCurrency,
  formatMatchTypeLabel,
  formatMatchResultLabel,
  formatMatchStatusLabel,
  formatExceptionTypeLabel,
  formatExceptionSeverityLabel,
  formatExceptionStatusLabel,
  formatExceptionResolutionLabel,
  formatApHandoverStatusLabel,
  getMatchTypeBadgeColor,
  getMatchResultBadgeColor,
  getMatchStatusBadgeColor,
  getExceptionSeverityBadgeColor,
  getExceptionStatusBadgeColor,
  type InvoiceMatchLineRecord,
  type MatchExceptionRecord,
  type MatchExceptionResolution
} from './invoiceMatchingData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const match = computed(() => {
  const id = Number(route.params.id);
  return invoiceMatchesStore.value.find((m) => m.id === id) ?? null;
});

const parentInvoice = computed(() =>
  match.value
    ? supplierInvoicesStore.value.find((i) => i.id === match.value!.supplier_invoice_reference_id) ?? null
    : null
);

const currencyCode = computed(() => parentInvoice.value?.currency_code || 'ETB');

const exceptions = computed(() =>
  match.value ? getMatchExceptionsForMatch(match.value.id) : []
);

const openBlockingCount = computed(() =>
  match.value ? getOpenBlockingCount(match.value.id) : 0
);

const pendingApprovalCount = computed(() =>
  match.value ? getPendingApprovalBlockingCount(match.value.id) : 0
);

const linkedHandover = computed(() =>
  match.value
    ? apHandoversStore.value.find(
        (h) =>
          (h.invoice_match_id === match.value!.id ||
            h.supplier_invoice_reference_id === match.value!.supplier_invoice_reference_id) &&
          h.status !== 'cancelled'
      ) ?? null
    : null
);

const hasHeroAlerts = computed(() =>
  Boolean(
    match.value &&
      ((openBlockingCount.value > 0 && match.value.status === 'draft') ||
        (pendingApprovalCount.value > 0 && match.value.status === 'draft') ||
        linkedHandover.value)
  )
);

const isApprovalActive = computed(() => match.value?.status === 'draft');
const isRailCollapsed = ref(false);
const approvalResolution = ref('approve');
const approvalRemark = ref('');

const approvalResolutionOptions: ApprovalResolutionOption[] = [
  { value: 'approve', label: 'Approve Match & Clear for AP' },
  { value: 'return', label: 'Return for Exception Rework' },
  { value: 'reject', label: 'Reject Match & Invoice' }
];

const canPrepareHandover = computed(() => {
  if (!match.value) return false;
  if (match.value.state !== 'active' || match.value.superseded_by_match_id) return false;
  if (!['completed', 'approved'].includes(match.value.status)) return false;
  if (hasUnresolvedBlockingExceptions(match.value.id)) return false;
  return !linkedHandover.value;
});

const hasLivePo = (poId: number | null | undefined): boolean => {
  if (!poId) return false;
  return purchaseOrdersStore.value.some((p) => p.id === poId);
};

const railSteps = computed<ApprovalWorkflowStep[]>(() => {
  if (!match.value) return [];
  let foundPending = false;
  return match.value.approvals.map((a) => {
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
  if (!match.value) return;
  const decision =
    approvalResolution.value === 'approve'
      ? 'approved'
      : approvalResolution.value === 'return'
        ? 'returned'
        : 'rejected';
  const res = decideInvoiceMatchApproval(match.value.id, decision, approvalRemark.value);
  if (res.ok) {
    approvalRemark.value = '';
    toast.success(`Match ${match.value.match_number} updated to ${formatMatchStatusLabel(match.value.status)}.`);
  } else {
    toast.error(res.error || 'Could not process approval.');
  }
};

const handlePrepareHandover = () => {
  if (!match.value) return;
  const res = queueApHandoverFromMatch(match.value.id);
  if (res.error || !res.handover) {
    toast.error(res.error || 'Could not prepare AP handover.');
    return;
  }
  toast.success(`Prepared ${res.handover.handover_number}.`);
  router.push(`/procurement/ap-handovers/${res.handover.id}`);
};

const overflowMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!match.value) return [];
  return [
    {
      key: 'invoice',
      label: 'Open Supplier Invoice',
      icon: Receipt,
      onClick: () => router.push(`/procurement/invoices/${match.value!.supplier_invoice_reference_id}`)
    },
    { key: 'div-print', divider: true },
    {
      key: 'print',
      label: 'Print Match Report',
      icon: Printer,
      onClick: () => window.print()
    }
  ];
});

// ─── Right Slide-Over Line Inspector ────────────────────────────────────────
const lineDrawerOpen = ref(false);
const inspectedLine = ref<InvoiceMatchLineRecord | null>(null);

const openLineDrawer = (line: InvoiceMatchLineRecord) => {
  inspectedLine.value = line;
  lineDrawerOpen.value = true;
};

// ─── Resolve Match Exception Modal ──────────────────────────────────────────
const resolveModalOpen = ref(false);
const resolveForm = ref({
  exceptionId: 0,
  waiveInstead: false,
  resolution: 'accept_variance' as MatchExceptionResolution,
  purchaseOrderAmendmentId: '',
  resolutionNote: ''
});

const poAmendmentOptions = computed(() =>
  getPoAmendmentOptions(match.value?.purchase_order_id ?? null).map((a) => ({
    value: a.value,
    label: a.label
  }))
);

const openResolveModal = (ex: MatchExceptionRecord) => {
  resolveForm.value = {
    exceptionId: ex.id,
    waiveInstead: false,
    resolution: 'accept_variance',
    purchaseOrderAmendmentId: '',
    resolutionNote: ex.resolution_note || ''
  };
  resolveModalOpen.value = true;
};

const submitResolveException = () => {
  const res = resolveMatchExceptionAction({
    exceptionId: resolveForm.value.exceptionId,
    resolution: resolveForm.value.resolution,
    resolutionNote: resolveForm.value.resolutionNote,
    purchaseOrderAmendmentId: resolveForm.value.purchaseOrderAmendmentId
      ? Number(resolveForm.value.purchaseOrderAmendmentId)
      : null,
    waiveInstead: resolveForm.value.waiveInstead
  });
  if (res.ok) {
    resolveModalOpen.value = false;
    toast.success('Exception resolution recorded.');
  } else {
    toast.error(res.error || 'Could not resolve exception.');
  }
};

// ─── Transparent-Canvas Activity Log (Figma 10679:31692) ────────────────────
const activityCategory = ref<'all' | 'workflow' | 'exceptions'>('all');

interface ActivityItem {
  id: string;
  category: 'workflow' | 'exceptions';
  actor: string;
  message: string;
  dateLabel: string;
  actionLabel?: string;
  onAction?: () => void;
}

const activityEntries = computed<ActivityItem[]>(() => {
  if (!match.value) return [];
  const entries: ActivityItem[] = [];

  if (linkedHandover.value) {
    entries.push({
      id: `aph-${linkedHandover.value.id}`,
      category: 'workflow',
      actor: linkedHandover.value.handed_over_by,
      message: `prepared AP Handover ${linkedHandover.value.handover_number} (${formatApHandoverStatusLabel(linkedHandover.value.status)})`,
      dateLabel: formatDisplayDate(linkedHandover.value.handed_over_at.slice(0, 10)),
      actionLabel: 'Open Handover',
      onAction: () => router.push(`/procurement/ap-handovers/${linkedHandover.value!.id}`)
    });
  }

  for (const ex of exceptions.value) {
    if (ex.resolved_at) {
      entries.push({
        id: `ex-res-${ex.id}`,
        category: 'exceptions',
        actor: ex.resolved_by || 'AP Officer',
        message: `marked ${formatExceptionTypeLabel(ex.exception_type)} as ${formatExceptionStatusLabel(ex.status)}${ex.resolution_note ? ` — ${ex.resolution_note}` : ''}`,
        dateLabel: formatDisplayDate(ex.resolved_at.slice(0, 10))
      });
    }
  }

  for (const ap of [...match.value.approvals].reverse()) {
    entries.push({
      id: `ap-${ap.step_order}`,
      category: 'workflow',
      actor: ap.approver_name,
      message: `${ap.status === 'pending' ? 'assigned to' : `${ap.status}`} ${ap.step_name}`,
      dateLabel: ap.decided_at ? formatDisplayDate(ap.decided_at.slice(0, 10)) : 'Pending'
    });
  }

  entries.push({
    id: 'created',
    category: 'workflow',
    actor: match.value.matched_by || 'System Matching Engine',
    message: `executed ${formatMatchTypeLabel(match.value.match_type)} against ${match.value.supplier_invoice_number}`,
    dateLabel: formatDisplayDate(match.value.matched_at.slice(0, 10)),
    actionLabel: 'Open Invoice',
    onAction: () => router.push(`/procurement/invoices/${match.value!.supplier_invoice_reference_id}`)
  });

  return entries;
});

const filteredActivityEntries = computed(() =>
  activityCategory.value === 'all'
    ? activityEntries.value
    : activityEntries.value.filter((e) => e.category === activityCategory.value)
);

const activityFilterMenuItems = computed<DropdownMenuItem[]>(() => [
  { key: 'all', label: 'All Activity', selected: activityCategory.value === 'all', onClick: () => (activityCategory.value = 'all') },
  { key: 'workflow', label: 'Workflow & Handover', selected: activityCategory.value === 'workflow', onClick: () => (activityCategory.value = 'workflow') },
  { key: 'exceptions', label: 'Exception Resolutions', selected: activityCategory.value === 'exceptions', onClick: () => (activityCategory.value = 'exceptions') }
]);

const activityMoreMenuItems: DropdownMenuItem[] = [
  {
    key: 'copy-ref',
    label: 'Copy Match Reference',
    onClick: () => {
      if (match.value) {
        navigator.clipboard?.writeText(match.value.match_number);
        toast.info(`Copied ${match.value.match_number} to clipboard.`);
      }
    }
  }
];
</script>

<template>
  <div v-if="match" class="detail-page">
    <!-- Transparent Top Breadcrumb Bar (Status Sealed in #badge) -->
    <div class="detail-top-bar">
      <AppBreadcrumb
        :items="[
          { label: 'Invoice Matches', to: '/procurement/invoice-matches' },
          { label: match.match_number }
        ]"
        :noMargin="true"
      >
        <template #badge>
          <BaseBadge :color="getMatchStatusBadgeColor(match.status)" size="sm">
            {{ formatMatchStatusLabel(match.status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="!isApprovalActive" class="detail-top-actions">
        <BaseDropdownMenu :items="overflowMenuItems" align="right" minWidth="220px">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="More actions"
              @click.stop="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
        <AppButton
          v-if="!linkedHandover && canPrepareHandover"
          variant="primary"
          size="md"
          @click="handlePrepareHandover"
        >
          <template #icon-left><Send :size="15" /></template>
          Create AP Handover
        </AppButton>
      </div>
    </div>

    <!-- Main Layout: Archetype 1 Approval Rail while Draft, Full-Width once Completed/Approved -->
    <div :class="['detail-layout', { 'has-rail': isApprovalActive, 'rail-focused': isRailCollapsed }]">
      <div class="detail-main">
        <!-- Hero Dossier Card (Contextual Alerts Nested Inside Card) -->
        <section class="detail-card">
          <div class="hero-header">
            <BaseAvatar
              :src="getSupplierLogoUrl(match.supplier_id, match.supplier_name)"
              :name="match.supplier_name"
              size="lg"
              status="company"
              :bordered="true"
              :placeholder="!getSupplierLogoUrl(match.supplier_id, match.supplier_name)"
            />
            <div class="hero-body">
              <div class="hero-title-row">
                <h1 class="hero-title tabular-nums">{{ match.match_number }}</h1>
                <BaseBadge :color="getMatchTypeBadgeColor(match.match_type)" size="sm">
                  {{ formatMatchTypeLabel(match.match_type) }}
                </BaseBadge>
              </div>
              <div class="hero-meta-row">
                <span class="meta-supplier">{{ match.supplier_name }}</span>
                <button
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/invoices/${match.supplier_invoice_reference_id}`)"
                >
                  {{ match.supplier_invoice_number }}
                  <ExternalLink :size="13" />
                </button>
                <template v-if="match.purchase_order_number">
                  <button
                    v-if="hasLivePo(match.purchase_order_id)"
                    type="button"
                    class="inline-link tabular-nums"
                    @click="router.push(`/procurement/orders/${match.purchase_order_id}`)"
                  >
                    {{ match.purchase_order_number }}
                    <ExternalLink :size="13" />
                  </button>
                  <span v-else class="tabular-nums">{{ match.purchase_order_number }}</span>
                </template>
              </div>
            </div>
          </div>

          <div v-if="hasHeroAlerts" class="alert-stack">
            <BaseAlert
              v-if="openBlockingCount > 0 && match.status === 'draft'"
              type="subtle"
              status="error"
              title="Blocking Match Exceptions Require Resolution"
              :description="`${openBlockingCount} blocking variance exception(s) remain open. Resolve or waive them in the Match Exceptions table below before approval.`"
            >
              <template #title-badge>
                <BaseBadge color="error" size="sm">{{ openBlockingCount }} Blocking</BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-else-if="pendingApprovalCount > 0 && match.status === 'draft'"
              type="subtle"
              status="warning"
              title="Variance Acceptance Pending Finance Approval"
              :description="`${pendingApprovalCount} exception(s) were routed for variance acceptance and await Finance Controller sign-off.`"
            >
              <template #title-badge>
                <BaseBadge color="warning" size="sm">Pending Sign-Off</BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="linkedHandover"
              type="subtle"
              status="success"
              title="Handed Over to Accounts Payable"
              :description="`AP Handover ${linkedHandover.handover_number} is currently ${formatApHandoverStatusLabel(linkedHandover.status)}.`"
            >
              <template #title-badge>
                <BaseBadge color="success" size="sm">{{ linkedHandover.handover_number }}</BaseBadge>
              </template>
              <template #button>
                <AppButton
                  variant="secondary-gray"
                  size="md"
                  @click="router.push(`/procurement/ap-handovers/${linkedHandover.id}`)"
                >
                  Open {{ linkedHandover.handover_number }}
                  <template #icon-right><ExternalLink :size="14" /></template>
                </AppButton>
              </template>
            </BaseAlert>
          </div>

          <!-- 3-Column Financial Variance & Tolerance Grid -->
          <div class="meta-grid">
            <div class="meta-cell">
              <span class="meta-label">PO Value</span>
              <span class="meta-value tabular-nums"><MoneyValue :value="formatCurrency(match.po_amount, currencyCode)" /></span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Accepted Receipt Value</span>
              <span class="meta-value tabular-nums"><MoneyValue :value="formatCurrency(match.received_amount, currencyCode)" /></span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Invoiced Value</span>
              <span class="meta-value tabular-nums"><MoneyValue :value="formatCurrency(match.invoiced_amount, currencyCode)" /></span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Total Variance</span>
              <span
                class="meta-value tabular-nums"
                :class="match.total_variance_amount > 0 ? 'meta-value--warning' : 'meta-value--success'"
              >
                <MoneyValue :value="formatCurrency(match.total_variance_amount, currencyCode)" /> ({{ match.total_variance_percent.toFixed(2) }}%)
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Match Result</span>
              <div>
                <BaseBadge :color="getMatchResultBadgeColor(match.result)" size="sm">
                  {{ formatMatchResultLabel(match.result) }}
                </BaseBadge>
              </div>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Matched Date</span>
              <span class="meta-value tabular-nums">{{ formatDisplayDate(match.matched_at.slice(0, 10)) }}</span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Execution Mode</span>
              <span class="meta-value">
                {{ match.is_automatic ? 'Automatic Tolerance Match' : `Manual (${match.matched_by || 'AP Officer'})` }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Tolerance Rule</span>
              <span class="meta-value">{{ match.tolerance_snapshot.rule_name }}</span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Price / Qty Caps</span>
              <span class="meta-value tabular-nums">
                ±{{ match.tolerance_snapshot.price_variance_percent_cap }}% / ±{{ match.tolerance_snapshot.quantity_variance_percent_cap }}%
              </span>
            </div>
          </div>
        </section>

        <!-- Card 2: Flush Line-by-Line Match Breakdown -->
        <section class="detail-card detail-card--flush">
          <div class="card-header-bar">
            <h2 class="card-title">Matched Line Items</h2>
            <span class="card-note tabular-nums">
              {{ match.lines.length }} Line{{ match.lines.length === 1 ? '' : 's' }}
            </span>
          </div>
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Item / Description</th>
                  <th class="th-num">Accepted Qty</th>
                  <th class="th-num">Invoiced Qty</th>
                  <th class="th-num">PO Price</th>
                  <th class="th-num">Inv. Price</th>
                  <th class="th-num">Line Variance</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="line in match.lines"
                  :key="line.id"
                  class="erp-row"
                  @click="openLineDrawer(line)"
                >
                  <td class="td-lead">
                    <div class="lead-stack">
                      <span class="cell-primary">{{ line.description }}</span>
                      <span class="cell-sub tabular-nums">
                        {{ line.goods_receipt_number || line.service_acceptance_number || 'PO Line' }} · {{ line.unit }}
                      </span>
                    </div>
                  </td>
                  <td class="td-num">
                    <span class="tabular-nums">{{ line.accepted_quantity.toLocaleString('en-US') }}</span>
                  </td>
                  <td class="td-num">
                    <span class="tabular-nums">{{ line.invoiced_quantity.toLocaleString('en-US') }}</span>
                  </td>
                  <td class="td-num">
                    <span class="tabular-nums"><MoneyValue :value="formatCurrency(line.po_unit_price, currencyCode)" /></span>
                  </td>
                  <td class="td-num">
                    <span class="tabular-nums"><MoneyValue :value="formatCurrency(line.invoice_unit_price, currencyCode)" /></span>
                  </td>
                  <td class="td-num td-amount">
                    <span class="tabular-nums"><MoneyValue :value="formatCurrency(line.line_variance_amount, currencyCode)" /></span>
                  </td>
                  <td>
                    <BaseBadge :color="getMatchResultBadgeColor(line.result)" size="sm">
                      {{ formatMatchResultLabel(line.result) }}
                    </BaseBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- Card 3: Match Exceptions -->
        <section v-if="exceptions.length > 0 && openBlockingCount > 0" class="detail-card detail-card--flush">
          <div class="card-header-bar">
            <h2 class="card-title">Match Exceptions</h2>
            <BaseBadge color="error" size="sm">{{ openBlockingCount }} Open Blocking</BaseBadge>
          </div>
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Exception</th>
                  <th>Severity</th>
                  <th class="th-num">Variance</th>
                  <th>Status</th>
                  <th class="th-num">Action</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="ex in exceptions" :key="ex.id">
                  <td class="td-lead">
                    <div class="lead-stack">
                      <span class="cell-primary">{{ formatExceptionTypeLabel(ex.exception_type) }}</span>
                      <span class="cell-sub">{{ ex.description }}</span>
                    </div>
                  </td>
                  <td>
                    <BaseBadge :color="getExceptionSeverityBadgeColor(ex.severity)" size="sm">
                      {{ formatExceptionSeverityLabel(ex.severity) }}
                    </BaseBadge>
                  </td>
                  <td class="td-num td-amount">
                    <span class="tabular-nums">
                      <MoneyValue :value="ex.variance_amount !== null && ex.variance_amount !== undefined ? formatCurrency(ex.variance_amount, currencyCode) : '—'" />
                    </span>
                  </td>
                  <td>
                    <BaseBadge :color="getExceptionStatusBadgeColor(ex.status)" size="sm">
                      {{ formatExceptionStatusLabel(ex.status) }}
                    </BaseBadge>
                  </td>
                  <td class="td-num">
                    <AppButton
                      v-if="!['resolved', 'waived', 'cancelled'].includes(ex.status) && match.status === 'draft'"
                      variant="secondary-gray"
                      size="md"
                      @click="openResolveModal(ex)"
                    >
                      Resolve
                    </AppButton>
                    <span v-else>{{ formatExceptionResolutionLabel(ex.resolution) }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <BaseCollapsible
          v-else-if="exceptions.length > 0"
          title="Resolved Match Exceptions"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note tabular-nums">
              {{ exceptions.length }} Exception{{ exceptions.length === 1 ? '' : 's' }}
            </span>
          </template>
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Exception</th>
                  <th>Severity</th>
                  <th>Resolution</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="ex in exceptions" :key="ex.id">
                  <td class="td-lead">
                    <div class="lead-stack">
                      <span class="cell-primary">{{ formatExceptionTypeLabel(ex.exception_type) }}</span>
                      <span class="cell-sub">{{ ex.resolution_note || ex.description }}</span>
                    </div>
                  </td>
                  <td>
                    <BaseBadge :color="getExceptionSeverityBadgeColor(ex.severity)" size="sm">
                      {{ formatExceptionSeverityLabel(ex.severity) }}
                    </BaseBadge>
                  </td>
                  <td>{{ formatExceptionResolutionLabel(ex.resolution) }}</td>
                  <td>
                    <BaseBadge :color="getExceptionStatusBadgeColor(ex.status)" size="sm">
                      {{ formatExceptionStatusLabel(ex.status) }}
                    </BaseBadge>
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
                    size="md"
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

      <!-- Archetype 1 Approval Workflow Rail (When Draft) -->
      <ApprovalWorkflowRail
        v-if="isApprovalActive"
        v-model:collapsed="isRailCollapsed"
        v-model:resolution="approvalResolution"
        v-model:remark="approvalRemark"
        :can-decide="match.status === 'draft' && match.state === 'active'"
        decision-title="Variance & Match Sign-Off"
        decision-description="Approve resolved variance exceptions to clear this invoice for AP Handover, return for rework, or reject."
        :resolution-options="approvalResolutionOptions"
        :submit-disabled="approvalResolution === 'approve' && openBlockingCount > 0"
        submit-disabled-reason="Resolve or waive all open blocking exceptions before approving this match."
        :destructive-resolutions="['reject']"
        steps-title="Approval Steps"
        :steps="railSteps"
        @submit="handleApprovalSubmit"
      />
    </div>

    <!-- Right Slide-Over Line Variance Inspector Drawer -->
    <BaseDrawer
      v-model:show="lineDrawerOpen"
      position="right"
      width="680px"
      :title="inspectedLine ? inspectedLine.description : 'Match Line Details'"
    >
      <template #badge>
        <BaseBadge
          v-if="inspectedLine"
          :color="getMatchResultBadgeColor(inspectedLine.result)"
          size="sm"
        >
          {{ formatMatchResultLabel(inspectedLine.result) }}
        </BaseBadge>
      </template>

      <div v-if="inspectedLine" class="drawer-meta-grid">
        <div class="meta-cell">
          <span class="meta-label">Ordered Quantity</span>
          <span class="meta-value tabular-nums">
            {{ inspectedLine.ordered_quantity.toLocaleString('en-US') }} {{ inspectedLine.unit }}
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Accepted Quantity</span>
          <span class="meta-value tabular-nums">
            {{ inspectedLine.accepted_quantity.toLocaleString('en-US') }} {{ inspectedLine.unit }}
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Previously Invoiced</span>
          <span class="meta-value tabular-nums">
            {{ inspectedLine.previously_invoiced_quantity.toLocaleString('en-US') }} {{ inspectedLine.unit }}
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Current Invoiced Qty</span>
          <span class="meta-value tabular-nums">
            {{ inspectedLine.invoiced_quantity.toLocaleString('en-US') }} {{ inspectedLine.unit }}
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">PO Unit Price</span>
          <span class="meta-value tabular-nums">
            <MoneyValue :value="formatCurrency(inspectedLine.po_unit_price, currencyCode)" />
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Invoiced Unit Price</span>
          <span class="meta-value tabular-nums">
            <MoneyValue :value="formatCurrency(inspectedLine.invoice_unit_price, currencyCode)" />
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Price Variance</span>
          <span class="meta-value tabular-nums">
            <MoneyValue :value="formatCurrency(inspectedLine.price_variance, currencyCode)" /> ({{ inspectedLine.price_variance_percent }}%)
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Quantity Variance</span>
          <span class="meta-value tabular-nums">
            {{ inspectedLine.quantity_variance.toLocaleString('en-US') }} {{ inspectedLine.unit }} ({{ inspectedLine.quantity_variance_percent }}%)
          </span>
        </div>
      </div>

      <template #footer>
        <AppButton variant="secondary-gray" size="md" @click="lineDrawerOpen = false">
          Close
        </AppButton>
      </template>
    </BaseDrawer>

    <!-- Resolve Match Exception Modal -->
    <QuickCreateModal
      v-model:show="resolveModalOpen"
      title="Resolve Match Exception"
      save-label="Save"
      :show-expand-button="false"
      width="md"
      @save="submitResolveException"
    >
      <div class="modal-stack">
        <FormCheckbox
          v-model="resolveForm.waiveInstead"
          label="Waive Exception"
          description="Mark this exception as waived without requiring remedial action."
        />
        <FormSelect
          v-if="!resolveForm.waiveInstead"
          v-model="resolveForm.resolution"
          label="Resolution Action"
          placeholder="Select Resolution"
          :options="exceptionResolutionOptions"
          :teleport="true"
        />
        <FormSelect
          v-if="!resolveForm.waiveInstead && resolveForm.resolution === 'amend_po'"
          v-model="resolveForm.purchaseOrderAmendmentId"
          label="Linked Purchase Order Amendment"
          placeholder="Select Amendment"
          :options="poAmendmentOptions"
          :teleport="true"
        />
        <FormTextarea v-model="resolveForm.resolutionNote" label="Resolution Justification Note" :rows="4" />
      </div>
    </QuickCreateModal>
  </div>

  <div v-else class="detail-page">
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="Invoice Match Not Found"
        description="The requested invoice match run could not be found."
      >
        <template #button>
          <AppButton variant="secondary-gray" size="md" @click="router.push('/procurement/invoice-matches')">
            Open Invoice Matches
            <template #icon-right><ExternalLink :size="14" /></template>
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

.meta-value--warning {
  color: var(--alias-color-text-warning, #e17100);
}

.meta-value--success {
  color: var(--alias-color-text-success, #009966);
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

.modal-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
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
  .drawer-meta-grid {
    grid-template-columns: 1fr;
  }
}
</style>
