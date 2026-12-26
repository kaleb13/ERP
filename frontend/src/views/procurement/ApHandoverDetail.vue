<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  MoreVertical,
  ExternalLink,
  Printer,
  Filter,
  Receipt,
  GitCompare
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
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import { purchaseOrdersStore } from './purchaseOrderData';
import {
  supplierInvoicesStore,
  invoiceMatchesStore,
  apHandoversStore,
  assembleEvidenceSnapshot,
  evaluateEvidenceCompleteness,
  computeApNetPayable,
  decideApHandoverRelease,
  formatCurrency,
  formatMatchTypeLabel,
  formatApHandoverStatusLabel,
  getApHandoverStatusBadgeColor
} from './invoiceMatchingData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const handover = computed(() => {
  const id = Number(route.params.id);
  return apHandoversStore.value.find((h) => h.id === id) ?? null;
});

const linkedInvoice = computed(() =>
  handover.value
    ? supplierInvoicesStore.value.find((i) => i.id === handover.value!.supplier_invoice_reference_id) ?? null
    : null
);

const linkedMatch = computed(() =>
  handover.value
    ? invoiceMatchesStore.value.find((m) => m.id === handover.value!.invoice_match_id) ?? null
    : null
);

const evidenceSnapshot = computed(() =>
  linkedInvoice.value && linkedMatch.value
    ? assembleEvidenceSnapshot(linkedInvoice.value, linkedMatch.value)
    : null
);

const liveEvidenceComplete = computed(() => {
  if (!handover.value) return false;
  if (linkedInvoice.value && linkedMatch.value) {
    return evaluateEvidenceCompleteness(linkedInvoice.value, linkedMatch.value);
  }
  return handover.value.is_evidence_complete;
});

const isApprovalActive = computed(() =>
  Boolean(handover.value && ['prepared', 'rejected'].includes(handover.value.status))
);
const isRailCollapsed = ref(false);
const approvalResolution = ref('approve');
const approvalRemark = ref('');

const hasHeroAlerts = computed(() =>
  Boolean(
    handover.value &&
      ((handover.value.status === 'rejected' && handover.value.rejection_reason) ||
        (!liveEvidenceComplete.value && isApprovalActive.value) ||
        handover.value.status === 'paid')
  )
);

const approvalResolutionOptions: ApprovalResolutionOption[] = [
  { value: 'approve', label: 'Release to Accounting (AMS)' },
  { value: 'return', label: 'Keep in Prepared for Review' },
  { value: 'reject', label: 'Cancel Handover Pack' }
];

const hasLivePo = (poId: number | null | undefined): boolean => {
  if (!poId) return false;
  return purchaseOrdersStore.value.some((p) => p.id === poId);
};

const evidenceRows = computed(() => {
  if (!handover.value) return [];
  const snap = evidenceSnapshot.value;
  const rows: Array<{ key: string; label: string; reference: string; verified: boolean; route?: string }> = [
    {
      key: 'po',
      label: 'Purchase Order',
      reference: snap?.po_number || handover.value.purchase_order_number || 'Missing PO',
      verified: Boolean(handover.value.purchase_order_id),
      route:
        handover.value.purchase_order_id && hasLivePo(handover.value.purchase_order_id)
          ? `/procurement/orders/${handover.value.purchase_order_id}`
          : undefined
    },
    {
      key: 'invoice',
      label: 'Supplier Invoice & Fiscal Receipt',
      reference: `${handover.value.supplier_invoice_number}${snap?.fiscal_invoice_number ? ` · ${snap.fiscal_invoice_number}` : ''}`,
      verified: Boolean(linkedInvoice.value?.document_id && linkedInvoice.value?.supplier_tin),
      route: `/procurement/invoices/${handover.value.supplier_invoice_reference_id}`
    },
    {
      key: 'match',
      label: `Invoice Match (${snap ? formatMatchTypeLabel(snap.match_type) : 'Match'})`,
      reference: handover.value.match_number,
      verified: Boolean(linkedMatch.value && ['completed', 'approved'].includes(linkedMatch.value.status)),
      route: `/procurement/invoice-matches/${handover.value.invoice_match_id}`
    }
  ];

  if (snap) {
    for (const r of snap.receipts) {
      rows.push({
        key: `grn-${r.number}`,
        label: 'Goods Receipt Note (GRN)',
        reference: r.number,
        verified: true,
        route: r.id ? `/procurement/receipts/${r.id}` : undefined
      });
    }
    for (const ins of snap.inspections) {
      rows.push({
        key: `qc-${ins.number}`,
        label: 'Quality Inspection Certificate',
        reference: ins.number,
        verified: true,
        route: ins.id ? `/procurement/inspections/${ins.id}` : undefined
      });
    }
    for (const s of snap.service_acceptances) {
      rows.push({
        key: `srn-${s.number}`,
        label: 'Service Acceptance Note (SRN)',
        reference: s.number,
        verified: true,
        route: s.id ? `/procurement/service-acceptances/${s.id}` : undefined
      });
    }
  }

  return rows;
});

const railSteps = computed<ApprovalWorkflowStep[]>(() => {
  if (!handover.value) return [];
  let foundPending = false;
  return handover.value.approvals.map((a) => {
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
  if (!handover.value) return;
  const decision =
    approvalResolution.value === 'approve'
      ? 'approved'
      : approvalResolution.value === 'return'
        ? 'returned'
        : 'rejected';
  const res = decideApHandoverRelease(handover.value.id, decision, approvalRemark.value);
  if (res.ok) {
    approvalRemark.value = '';
    toast.success(`${handover.value.handover_number} updated to ${formatApHandoverStatusLabel(handover.value.status)}.`);
  } else {
    toast.error(res.error || 'Could not process release decision.');
  }
};

const overflowMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!handover.value) return [];
  return [
    {
      key: 'invoice',
      label: 'Open Supplier Invoice',
      icon: Receipt,
      onClick: () => router.push(`/procurement/invoices/${handover.value!.supplier_invoice_reference_id}`)
    },
    {
      key: 'match',
      label: 'Open Invoice Match',
      icon: GitCompare,
      onClick: () => router.push(`/procurement/invoice-matches/${handover.value!.invoice_match_id}`)
    },
    { key: 'div-print', divider: true },
    {
      key: 'print',
      label: 'Print Handover Pack',
      icon: Printer,
      onClick: () => window.print()
    }
  ];
});

// ─── Transparent-Canvas Activity Log (Figma 10679:31692) ────────────────────
const activityCategory = ref<'all' | 'procurement' | 'accounting'>('all');

interface ActivityItem {
  id: string;
  category: 'procurement' | 'accounting';
  actor: string;
  message: string;
  dateLabel: string;
  actionLabel?: string;
  onAction?: () => void;
}

const activityEntries = computed<ActivityItem[]>(() => {
  if (!handover.value) return [];
  const entries: ActivityItem[] = [];

  if (handover.value.paid_at) {
    entries.push({
      id: 'paid',
      category: 'accounting',
      actor: 'Accounting (AMS)',
      message: `settled payment via Supplier Payment #${handover.value.supplier_payment_id}`,
      dateLabel: formatDisplayDate(handover.value.paid_at.slice(0, 10))
    });
  }

  if (handover.value.posted_at) {
    entries.push({
      id: 'posted',
      category: 'accounting',
      actor: 'Accounting (AMS)',
      message: `posted AP Invoice AP-${handover.value.ap_invoice_id} to Accounts Payable ledger`,
      dateLabel: formatDisplayDate(handover.value.posted_at.slice(0, 10))
    });
  }

  for (const ap of [...handover.value.approvals].reverse()) {
    entries.push({
      id: `ap-${ap.step_order}`,
      category: ap.step_order === 1 ? 'procurement' : 'accounting',
      actor: ap.approver_name,
      message: `${ap.status === 'pending' ? 'assigned to' : `${ap.status}`} ${ap.step_name}`,
      dateLabel: ap.decided_at ? formatDisplayDate(ap.decided_at.slice(0, 10)) : 'Pending'
    });
  }

  entries.push({
    id: 'created',
    category: 'procurement',
    actor: handover.value.handed_over_by,
    message: `prepared AP Handover ${handover.value.handover_number} from ${handover.value.match_number}`,
    dateLabel: formatDisplayDate(handover.value.handed_over_at.slice(0, 10)),
    actionLabel: 'Open Match',
    onAction: () => router.push(`/procurement/invoice-matches/${handover.value!.invoice_match_id}`)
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
  { key: 'procurement', label: 'Procurement Sign-Off', selected: activityCategory.value === 'procurement', onClick: () => (activityCategory.value = 'procurement') },
  { key: 'accounting', label: 'Accounting (AMS) Sync', selected: activityCategory.value === 'accounting', onClick: () => (activityCategory.value = 'accounting') }
]);

const activityMoreMenuItems: DropdownMenuItem[] = [
  {
    key: 'copy-ref',
    label: 'Copy Handover Reference',
    onClick: () => {
      if (handover.value) {
        navigator.clipboard?.writeText(handover.value.handover_number);
        toast.info(`Copied ${handover.value.handover_number} to clipboard.`);
      }
    }
  }
];
</script>

<template>
  <div v-if="handover" class="detail-page">
    <!-- Transparent Top Breadcrumb Bar (Status Sealed in #badge) -->
    <div class="detail-top-bar">
      <AppBreadcrumb
        :items="[
          { label: 'AP Handovers', to: '/procurement/ap-handovers' },
          { label: handover.handover_number }
        ]"
        :noMargin="true"
      >
        <template #badge>
          <BaseBadge :color="getApHandoverStatusBadgeColor(handover.status)" size="sm">
            {{ formatApHandoverStatusLabel(handover.status) }}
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
      </div>
    </div>

    <!-- Main Layout: Archetype 1 Approval Rail while Prepared/Rejected; Full-Width once Released -->
    <div :class="['detail-layout', { 'has-rail': isApprovalActive, 'rail-focused': isRailCollapsed }]">
      <div class="detail-main">
        <!-- Hero Dossier Card (Contextual Alerts Nested Inside Card) -->
        <section class="detail-card">
          <div class="hero-header">
            <BaseAvatar
              :src="getSupplierLogoUrl(handover.supplier_id, handover.supplier_name)"
              :name="handover.supplier_name"
              size="lg"
              status="company"
              :bordered="true"
              :placeholder="!getSupplierLogoUrl(handover.supplier_id, handover.supplier_name)"
            />
            <div class="hero-body">
              <div class="hero-title-row">
                <h1 class="hero-title tabular-nums">{{ handover.handover_number }}</h1>
                <BaseBadge :color="liveEvidenceComplete ? 'success' : 'warning'" size="sm">
                  {{ liveEvidenceComplete ? 'Evidence Complete' : 'Evidence Incomplete' }}
                </BaseBadge>
              </div>
              <div class="hero-meta-row">
                <span class="meta-supplier">{{ handover.supplier_name }}</span>
                <button
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/invoices/${handover.supplier_invoice_reference_id}`)"
                >
                  {{ handover.supplier_invoice_number }}
                  <ExternalLink :size="13" />
                </button>
                <button
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/invoice-matches/${handover.invoice_match_id}`)"
                >
                  {{ handover.match_number }}
                  <ExternalLink :size="13" />
                </button>
              </div>
            </div>
          </div>

          <div v-if="hasHeroAlerts" class="alert-stack">
            <BaseAlert
              v-if="handover.status === 'rejected' && handover.rejection_reason"
              type="subtle"
              status="error"
              title="Rejected by Accounts Payable (AMS)"
              :description="handover.rejection_reason"
            >
              <template #title-badge>
                <BaseBadge color="error" size="sm">AP Rejection</BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="!liveEvidenceComplete && isApprovalActive"
              type="subtle"
              status="warning"
              title="Evidence Pack Incomplete"
              description="Verify the linked Purchase Order, accepted receipt or service acceptance, fiscal invoice document, and supplier TIN before release."
            >
              <template #title-badge>
                <BaseBadge color="warning" size="sm">Action Required</BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="handover.status === 'paid'"
              type="subtle"
              status="success"
              title="Settled in Accounting (AMS)"
              :description="`Posted as AP-${handover.ap_invoice_id} and settled via Supplier Payment #${handover.supplier_payment_id} on ${handover.paid_at ? formatDisplayDate(handover.paid_at.slice(0, 10)) : 'completed'}.`"
            >
              <template #title-badge>
                <BaseBadge color="success" size="sm">Paid</BaseBadge>
              </template>
            </BaseAlert>
          </div>

          <!-- 3-Column Payable & Handover Metadata Grid -->
          <div class="meta-grid">
            <div class="meta-cell">
              <span class="meta-label">Gross Payable</span>
              <span class="meta-value tabular-nums">
                <MoneyValue :value="formatCurrency(handover.payable_amount, handover.currency_code)" />
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Withholding Tax (WHT)</span>
              <span class="meta-value tabular-nums">
                <MoneyValue :value="formatCurrency(handover.withholding_amount, handover.currency_code)" />
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Net Payable to Supplier</span>
              <span class="meta-value meta-value--brand tabular-nums">
                <MoneyValue :value="formatCurrency(computeApNetPayable(handover), handover.currency_code)" />
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Contract Retention Held</span>
              <span class="meta-value tabular-nums">
                <MoneyValue :value="formatCurrency(handover.retention_amount, handover.currency_code)" />
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Prepared / Handed Over</span>
              <span class="meta-value tabular-nums">
                {{ formatDisplayDate(handover.handed_over_at.slice(0, 10)) }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Handed Over By</span>
              <span class="meta-value">{{ handover.handed_over_by }}</span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Payment Due Date</span>
              <span class="meta-value tabular-nums">
                {{ handover.due_date ? formatDisplayDate(handover.due_date) : '—' }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Linked Purchase Order</span>
              <span class="meta-value tabular-nums">
                <button
                  v-if="handover.purchase_order_id && hasLivePo(handover.purchase_order_id)"
                  type="button"
                  class="inline-link tabular-nums"
                  @click="router.push(`/procurement/orders/${handover.purchase_order_id}`)"
                >
                  {{ handover.purchase_order_number }}
                  <ExternalLink :size="13" />
                </button>
                <template v-else>{{ handover.purchase_order_number || 'Non-PO' }}</template>
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Accounting AP Invoice</span>
              <span class="meta-value tabular-nums">
                {{ handover.ap_invoice_id ? `AP-${handover.ap_invoice_id}` : 'Awaiting Accounting' }}
              </span>
            </div>
          </div>

          <div v-if="handover.notes" class="prose-block">
            <span class="meta-label">Handover Notes</span>
            <p class="prose-text">{{ handover.notes }}</p>
          </div>
        </section>

        <!-- Card 2: Flush Procurement Evidence Manifest -->
        <section class="detail-card detail-card--flush">
          <div class="card-header-bar">
            <h2 class="card-title">Procurement Evidence Manifest</h2>
            <span class="card-note tabular-nums">
              {{ evidenceRows.length }} Artifact{{ evidenceRows.length === 1 ? '' : 's' }}
            </span>
          </div>
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Evidence Artifact</th>
                  <th>Reference</th>
                  <th>Status</th>
                  <th class="th-num">Link</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in evidenceRows" :key="item.key">
                  <td class="td-lead">
                    <span class="cell-primary">{{ item.label }}</span>
                  </td>
                  <td>
                    <span class="tabular-nums">{{ item.reference }}</span>
                  </td>
                  <td>
                    <BaseBadge :color="item.verified ? 'success' : 'warning'" size="sm">
                      {{ item.verified ? 'Verified' : 'Missing' }}
                    </BaseBadge>
                  </td>
                  <td class="td-num">
                    <button
                      v-if="item.route"
                      type="button"
                      class="inline-link"
                      @click="router.push(item.route)"
                    >
                      Open
                      <ExternalLink :size="13" />
                    </button>
                    <span v-else>—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- Collapsed Accounting (AMS) Read-Back Sync Fields -->
        <BaseCollapsible title="Accounting (AMS) Read-Back & Settlement Sync" :default-open="false" radius="md">
          <template #header-right>
            <BaseBadge :color="handover.ap_invoice_id ? 'indigo' : 'blue'" size="sm">
              {{ handover.ap_invoice_id ? 'Synced from AMS' : 'Awaiting Sync' }}
            </BaseBadge>
          </template>
          <div class="meta-grid meta-grid--flat">
            <div class="meta-cell">
              <span class="meta-label">AP Invoice ID (Read-Only)</span>
              <span class="meta-value tabular-nums">
                {{ handover.ap_invoice_id ? `AP-${handover.ap_invoice_id}` : '—' }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">AP Match Reference</span>
              <span class="meta-value tabular-nums">
                {{ handover.ap_invoice_match_id ? `APM-${handover.ap_invoice_match_id}` : '—' }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Payment Request ID</span>
              <span class="meta-value tabular-nums">
                {{ handover.payment_request_id ? `PRQ-${handover.payment_request_id}` : '—' }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">WHT Transaction ID</span>
              <span class="meta-value tabular-nums">
                {{ handover.withholding_tax_transaction_id ? `WHT-${handover.withholding_tax_transaction_id}` : '—' }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Supplier Payment ID</span>
              <span class="meta-value tabular-nums">
                {{ handover.supplier_payment_id ? `PAY-${handover.supplier_payment_id}` : '—' }}
              </span>
            </div>
            <div class="meta-cell">
              <span class="meta-label">Posted / Paid Dates</span>
              <span class="meta-value tabular-nums">
                {{
                  handover.paid_at
                    ? `Paid ${formatDisplayDate(handover.paid_at.slice(0, 10))}`
                    : handover.posted_at
                      ? `Posted ${formatDisplayDate(handover.posted_at.slice(0, 10))}`
                      : 'Pending'
                }}
              </span>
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

      <!-- Archetype 1 Approval Workflow Rail (Only when Prepared or Rejected) -->
      <ApprovalWorkflowRail
        v-if="isApprovalActive"
        v-model:collapsed="isRailCollapsed"
        v-model:resolution="approvalResolution"
        v-model:remark="approvalRemark"
        :can-decide="isApprovalActive && handover.state === 'active'"
        decision-title="AP Release Sign-Off"
        decision-description="Verify the complete Procurement evidence manifest and release this handover pack to Accounting (AMS)."
        :resolution-options="approvalResolutionOptions"
        :submit-disabled="approvalResolution === 'approve' && !liveEvidenceComplete"
        submit-disabled-reason="Complete all required evidence artifacts before releasing to Accounting."
        :destructive-resolutions="['reject']"
        steps-title="Release & Sync Steps"
        :steps="railSteps"
        @submit="handleApprovalSubmit"
      />
    </div>
  </div>

  <div v-else class="detail-page">
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="AP Handover Not Found"
        description="The requested AP Handover pack could not be found."
      >
        <template #button>
          <AppButton variant="secondary-gray" size="md" @click="router.push('/procurement/ap-handovers')">
            Open AP Handovers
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

.card-note {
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

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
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
  .meta-grid {
    grid-template-columns: 1fr;
  }
}
</style>
