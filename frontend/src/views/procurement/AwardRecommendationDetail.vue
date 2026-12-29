<!--
  HALETA ERP DETAIL PAGE — ARCHETYPE 1: TWO-COLUMN SPLIT WORKFLOW DETAIL
  Schema: AwardRecommendation + AwardRecommendationLine (procurement-v4.sql #5).
  Left dossier + right 360px ApprovalWorkflowRail (68px Focus mode with PanelLeft icon).
-->
<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Filter, MoreVertical, Copy, RotateCcw, ExternalLink, ShoppingCart
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import ApprovalWorkflowRail, {
  type ApprovalWorkflowStep,
  type ApprovalStatusSummary
} from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import { getEntityLabel, getBuyerLabel, formatMoney } from './purchaseRequisitionData';
import {
  awardRecommendationsStore,
  supplierQuotationLinesStore,
  quotationEvaluationsStore,
  sourcingActivityLogsStore,
  type AwardStatus,
  getRfqById,
  getQuotationById,
  getAwardLines,
  getSupplierForRfqSupplier,
  getAwardBasisLabel,
  getAwardBasisColor,
  getAwardStatusLabel,
  getAwardStatusColor,
  getSourcingCommitteeLabel,
  computeAwardTotal,
  isSplitAward,
  getAwardSupplierSummary,
  cascadeAwardApproval
} from './sourcingData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const awardId = computed(() => Number(route.params.id));
const award = computed(() =>
  awardRecommendationsStore.value.find((a) => a.id === awardId.value) ?? null
);
const parentRfq = computed(() => (award.value ? getRfqById(award.value.rfq_id) : null));
const linkedEvaluation = computed(() =>
  award.value
    ? quotationEvaluationsStore.value.find((e) => e.id === award.value!.quotation_evaluation_id) ?? null
    : null
);
const lines = computed(() => getAwardLines(awardId.value));
const status = computed<AwardStatus>(() => award.value?.award_status_lookup_value_id ?? 'draft');
const totalAwarded = computed(() => computeAwardTotal(awardId.value));
const splitFlag = computed(() => isSplitAward(awardId.value));

const resolvedLines = computed(() =>
  lines.value.map((al) => {
    const ql = supplierQuotationLinesStore.value.find((x) => x.id === al.supplier_quotation_line_id) ?? null;
    const q = ql ? getQuotationById(ql.supplier_quotation_id) : null;
    return {
      line: al,
      quotationLine: ql,
      quotation: q,
      supplierName: q ? getSupplierForRfqSupplier(q.rfq_supplier_id) : 'Unknown Supplier'
    };
  })
);

const totalConvertedQty = computed(() =>
  lines.value.reduce((sum, l) => sum + Number(l.converted_quantity || 0), 0)
);
const totalAwardedQty = computed(() =>
  lines.value.reduce((sum, l) => sum + Number(l.awarded_quantity || 0), 0)
);

const varianceVsEstimate = computed(() => {
  if (!parentRfq.value || !award.value) return null;
  if (parentRfq.value.currency_id !== award.value.currency_id) return null;
  return totalAwarded.value - parentRfq.value.estimated_value;
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Award Recommendations', to: '/procurement/awards' },
  { label: award.value ? award.value.recommendation_number : 'Award Detail' }
]);

const stripHtml = (val: string | null | undefined) =>
  (val || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

const todayIso = () => new Date().toISOString().split('T')[0];

// ─── Approval Rail State ─────────────────────────────────────────────────────
const isRailCollapsed = ref(false);
const resolution = ref('');
const remark = ref('');
const decisionErrors = ref<{ resolution?: string; remark?: string }>({});

const awardResolutionOptions = [
  { value: 'approved', label: 'Approve Award' },
  { value: 'returned', label: 'Return for Clarification' },
  { value: 'rejected', label: 'Reject Award' }
];

const canDecide = computed(() => status.value === 'submitted');

const submitDecision = () => {
  if (!award.value) return;
  const errs: typeof decisionErrors.value = {};
  if (!resolution.value) errs.resolution = 'Resolution is required.';
  if (['returned', 'rejected'].includes(resolution.value) && !remark.value.trim()) {
    errs.remark = 'A remark is required when returning or rejecting an award.';
  }
  decisionErrors.value = errs;
  if (Object.keys(errs).length > 0) {
    toast.error('Please review the decision fields.');
    return;
  }

  const nextStatus = resolution.value as AwardStatus;
  if (nextStatus === 'approved') {
    cascadeAwardApproval(award.value.id, 'Yonas Alemu', remark.value.trim());
  } else {
    award.value.award_status_lookup_value_id = nextStatus;
  }

  sourcingActivityLogsStore.value.unshift({
    id: Date.now(),
    entityType: 'award',
    entityId: award.value.id,
    actor: 'Yonas Alemu',
    action: `${nextStatus} ${award.value.recommendation_number}${remark.value.trim() ? ` — ${remark.value.trim()}` : '.'}`,
    timestamp: formatDisplayDate(todayIso())
  });

  toast.success(
    nextStatus === 'approved'
      ? `${award.value.recommendation_number} approved — parent RFQ, lines, and quotations updated.`
      : `${award.value.recommendation_number} marked ${getAwardStatusLabel(nextStatus)}.`
  );
  resolution.value = '';
  remark.value = '';
  decisionErrors.value = {};
};

const submitDraftAward = () => {
  if (!award.value) return;
  award.value.award_status_lookup_value_id = 'submitted';
  sourcingActivityLogsStore.value.unshift({
    id: Date.now(),
    entityType: 'award',
    entityId: award.value.id,
    actor: 'Hanna Girma',
    action: `submitted ${award.value.recommendation_number} for committee approval.`,
    timestamp: formatDisplayDate(todayIso())
  });
  toast.success(`${award.value.recommendation_number} submitted for approval.`);
};

const convertToPurchaseOrders = () => {
  if (!award.value) return;
  lines.value.forEach((l) => {
    l.converted_quantity = l.awarded_quantity;
  });
  award.value.award_status_lookup_value_id = 'converted';
  sourcingActivityLogsStore.value.unshift({
    id: Date.now(),
    entityType: 'award',
    entityId: award.value.id,
    actor: parentRfq.value ? getBuyerLabel(parentRfq.value.buyer_employee_id) : 'Hanna Girma',
    action: `converted all ${lines.value.length} awarded line(s) into downstream Purchase Order(s).`,
    timestamp: formatDisplayDate(todayIso())
  });
  toast.success(`${award.value.recommendation_number} converted to Purchase Order(s).`);
};

const railStatusSummary = computed<ApprovalStatusSummary | null>(() => {
  if (!award.value || canDecide.value) return null;
  if (status.value === 'approved' || status.value === 'converted') {
    return {
      variant: 'approved',
      sectionTitle: status.value === 'converted' ? 'Award Converted to PO' : 'Award Approved',
      sectionDescription: `Award total ${formatMoney(totalAwarded.value, award.value.currency_id)} is authorized for contract / PO issuance.`,
      sealHeading: getAwardStatusLabel(status.value),
      sealMeta: award.value.approved_at ? `Approved ${formatDisplayDate(award.value.approved_at)}` : undefined,
      signatoryName: 'Yonas Alemu',
      signatoryRole: getSourcingCommitteeLabel(award.value.committee_id)
    };
  }
  if (status.value === 'rejected' || status.value === 'cancelled') {
    return {
      variant: 'rejected',
      sectionTitle: `Award ${getAwardStatusLabel(status.value)}`,
      sectionDescription: 'Award recommendation was declined; sourcing event remains open for re-evaluation or re-tender.',
      sealHeading: getAwardStatusLabel(status.value),
      signatoryName: 'Yonas Alemu',
      signatoryRole: getSourcingCommitteeLabel(award.value.committee_id)
    };
  }
  if (status.value === 'returned') {
    return {
      variant: 'returned',
      sectionTitle: 'Returned for Revision',
      sectionDescription: 'Committee requested clarification on pricing, split allocation, or justification.',
      sealHeading: 'Returned to Buyer'
    };
  }
  return {
    variant: 'waiting',
    sectionTitle: 'Approver Decision',
    sectionDescription: 'Submit this draft award recommendation for committee approval.',
    sealHeading: 'Draft Recommendation'
  };
});

const approvalSteps = computed<ApprovalWorkflowStep[]>(() => {
  const s = status.value;
  const isSubmitted = s !== 'draft';
  const isApproved = s === 'approved' || s === 'converted';
  const isRejected = s === 'rejected' || s === 'cancelled';

  return [
    {
      id: 'eval',
      title: 'Evaluation Finalised',
      subtitle: linkedEvaluation.value
        ? `${linkedEvaluation.value.evaluation_number} (${linkedEvaluation.value.evaluated_by})`
        : 'Evaluation scoring completed',
      timestamp: linkedEvaluation.value ? formatDisplayDate(linkedEvaluation.value.evaluated_at) : undefined,
      state: 'done'
    },
    {
      id: 'submit',
      title: 'Buyer Award Submission',
      subtitle: award.value ? getAwardSupplierSummary(award.value.id) : 'Recommended supplier(s)',
      timestamp: award.value ? formatDisplayDate(award.value.recommended_at) : undefined,
      state: isSubmitted ? 'done' : 'active'
    },
    {
      id: 'committee',
      title: 'Committee / Executive Approval',
      subtitle: award.value ? getSourcingCommitteeLabel(award.value.committee_id) : 'Award Authority',
      timestamp: award.value?.approved_at ? formatDisplayDate(award.value.approved_at) : undefined,
      remarks: splitFlag.value ? 'Split award across multiple suppliers requires explicit line allocation check.' : undefined,
      state: isApproved ? 'done' : isRejected ? 'error' : isSubmitted ? 'active' : 'queued'
    },
    {
      id: 'po',
      title: 'Purchase Order Conversion',
      subtitle:
        s === 'converted'
          ? `${totalConvertedQty.value} / ${totalAwardedQty.value} qty converted`
          : 'Pending PO issuance',
      state: s === 'converted' ? 'done' : s === 'approved' ? 'active' : 'queued'
    }
  ];
});

// ─── Activity Log (Figma 10679:31692) ────────────────────────────────────────
const logFilter = ref<'all' | 'decisions'>('all');
const allLogs = computed(() =>
  sourcingActivityLogsStore.value.filter((a) => a.entityType === 'award' && a.entityId === awardId.value)
);
const visibleLogs = computed(() =>
  logFilter.value === 'all'
    ? allLogs.value
    : allLogs.value.filter((a) => /approved|rejected|returned|converted/i.test(a.action))
);

const logFilterMenu = computed<DropdownMenuItem[]>(() => [
  { key: 'sec', sectionLabel: 'Filter Events' },
  { key: 'all', label: 'All Award Events', selected: logFilter.value === 'all', onClick: () => (logFilter.value = 'all') },
  { key: 'decisions', label: 'Approval & PO Events', selected: logFilter.value === 'decisions', onClick: () => (logFilter.value = 'decisions') }
]);

const logMoreMenu = computed<DropdownMenuItem[]>(() => [
  {
    key: 'copy',
    label: 'Copy Award Number',
    icon: Copy,
    onClick: () => {
      if (award.value) {
        navigator.clipboard?.writeText(award.value.recommendation_number);
        toast.info(`Copied ${award.value.recommendation_number}.`);
      }
    }
  },
  { key: 'div', divider: true },
  {
    key: 'reset',
    label: 'Reset Filter',
    icon: RotateCcw,
    disabled: logFilter.value === 'all',
    onClick: () => (logFilter.value = 'all')
  }
]);
</script>

<template>
  <div class="detail-page">
    <!-- Transparent Top Bar (Breadcrumb + Lifecycle Progression CTA when Draft / Returned / Approved) -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="award" #badge>
          <BaseBadge :color="getAwardStatusColor(status)" size="sm">
            {{ getAwardStatusLabel(status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="award && (status === 'draft' || status === 'returned' || status === 'approved')" class="top-bar-actions">
        <AppButton
          v-if="status === 'draft' || status === 'returned'"
          variant="primary"
          size="md"
          @click="submitDraftAward"
        >
          Submit
        </AppButton>
        <AppButton
          v-else-if="status === 'approved'"
          variant="primary"
          size="md"
          @click="convertToPurchaseOrders"
        >
          <template #icon-left><ShoppingCart :size="15" /></template>
          Convert to Purchase Order
        </AppButton>
      </div>
    </div>

    <div v-if="!award" class="detail-card empty-detail-card">
      <p class="empty-title">Award recommendation not found</p>
      <p class="empty-sub">The requested award recommendation does not exist in the current store.</p>
    </div>

    <div v-else class="detail-layout" :class="{ 'rail-collapsed': isRailCollapsed }">
      <!-- ═════════ LEFT DOSSIER COLUMN ═════════ -->
      <div class="dossier-column">
        <!-- Card 1: Compact Hero Card -->
        <div class="detail-card hero-card">
          <div class="hero-identity">
            <div class="hero-title-row">
              <h2 class="hero-title">{{ award.recommendation_number }} — {{ getAwardSupplierSummary(award.id) }}</h2>
              <BaseBadge v-if="splitFlag" color="purple" size="sm">Split Award</BaseBadge>
              <BaseBadge :color="getAwardBasisColor(award.award_basis_lookup_value_id)" size="sm">
                {{ getAwardBasisLabel(award.award_basis_lookup_value_id) }}
              </BaseBadge>
            </div>
            <span class="hero-meta">
              {{ parentRfq ? parentRfq.rfq_number : `RFQ #${award.rfq_id}` }} ·
              {{ getSourcingCommitteeLabel(award.committee_id) }} ·
              {{ getEntityLabel(award.entity_id) }}
            </span>
          </div>

          <div class="hero-right">
            <div class="hero-meta-grid">
              <div class="meta-pair">
                <span class="meta-label">Recommended On</span>
                <span class="meta-value">{{ formatDisplayDate(award.recommended_at) }}</span>
              </div>
              <div class="meta-pair">
                <span class="meta-label">Awarded Total</span>
                <span class="meta-value meta-value-accent"><MoneyValue :value="formatMoney(totalAwarded, award.currency_id)" /></span>
              </div>
            </div>
          </div>
        </div>

        <!-- Priority #1: Awarded Lines & PO Conversion Table -->
        <div class="detail-card table-card">
          <div class="table-card-header">
            <div class="card-heading">
              <h3 class="card-title">Awarded Lines ({{ resolvedLines.length }})</h3>
              <p class="card-subtitle">Winning supplier allocations, negotiated unit prices, and downstream Purchase Order conversion quantities.</p>
            </div>
          </div>

          <!-- Nested Variance & Basis Alerts (Inside card — never floating on canvas) -->
          <div
            v-if="(varianceVsEstimate !== null && parentRfq) || award.award_basis_lookup_value_id !== 'lowest_evaluated'"
            class="lines-alert-pad alert-stack"
          >
            <BaseAlert
              v-if="varianceVsEstimate !== null && parentRfq"
              type="subtle"
              :status="varianceVsEstimate <= 0 ? 'success' : 'warning'"
              :title="varianceVsEstimate <= 0 ? 'Within RFQ Cost Estimate' : 'Above RFQ Cost Estimate'"
              :description="
                varianceVsEstimate <= 0
                  ? `Recommended award achieves ${formatMoney(Math.abs(varianceVsEstimate), award.currency_id)} savings against internal RFQ estimate (${formatMoney(parentRfq.estimated_value, parentRfq.currency_id)}).`
                  : `Recommended award exceeds internal RFQ estimate (${formatMoney(parentRfq.estimated_value, parentRfq.currency_id)}) by ${formatMoney(varianceVsEstimate, award.currency_id)}.`
              "
            >
              <template #title-badge>
                <BaseBadge :color="varianceVsEstimate <= 0 ? 'success' : 'warning'" size="sm">
                  {{ varianceVsEstimate <= 0 ? 'On / Under Budget' : `+${formatMoney(varianceVsEstimate, award.currency_id)}` }}
                </BaseBadge>
              </template>
              <template #button>
                <AppButton variant="secondary-gray" size="md" @click="router.push(`/procurement/rfqs/${parentRfq.id}`)">
                  Open {{ parentRfq.rfq_number }}
                  <template #icon-right><ExternalLink :size="14" /></template>
                </AppButton>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="award.award_basis_lookup_value_id !== 'lowest_evaluated'"
              type="subtle"
              status="info"
              title="Non-Lowest-Evaluated Award Basis"
              :description="`Awarded on '${getAwardBasisLabel(award.award_basis_lookup_value_id)}' basis. Written technical and commercial justification is recorded below.`"
            />
          </div>

          <div class="table-scroll-x">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Item</th>
                  <th class="th-right">Qty</th>
                  <th class="th-right">Unit Price</th>
                  <th class="th-right">Amount</th>
                  <th class="th-right">Ordered</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="resolvedLines.length === 0">
                  <td colspan="6" class="empty-cell">No awarded lines recorded.</td>
                </tr>
                <tr v-for="item in resolvedLines" :key="item.line.id" class="erp-row">
                  <td>
                    <div class="supplier-line-row">
                      <BaseAvatar
                        :src="getSupplierLogoUrl(null, item.supplierName)"
                        :name="item.supplierName"
                        size="xs"
                        status="company"
                        :bordered="true"
                        :placeholder="!getSupplierLogoUrl(null, item.supplierName)"
                      />
                      <div class="cell-stack">
                        <span class="cell-primary">{{ item.supplierName }}</span>
                        <button
                          v-if="item.quotation"
                          type="button"
                          class="cell-link-sub"
                          @click="router.push(`/procurement/quotations/${item.quotation.id}`)"
                        >
                          {{ item.quotation.quotation_number }}
                        </button>
                      </div>
                    </div>
                  </td>
                  <td><span class="cell-muted">{{ item.quotationLine?.description ?? '—' }}</span></td>
                  <td class="td-right">
                    <span class="numeric-cell">{{ item.line.awarded_quantity }} {{ item.quotationLine?.measurement_id || '' }}</span>
                  </td>
                  <td class="td-right">
                    <span class="numeric-cell"><MoneyValue :value="formatMoney(item.line.awarded_unit_price, award.currency_id)" /></span>
                  </td>
                  <td class="td-right">
                    <span class="numeric-cell"><MoneyValue :value="formatMoney(item.line.awarded_amount, award.currency_id)" /></span>
                  </td>
                  <td class="td-right">
                    <BaseBadge :color="item.line.converted_quantity >= item.line.awarded_quantity ? 'success' : 'blue'" size="sm">
                      {{ item.line.converted_quantity }} / {{ item.line.awarded_quantity }}
                    </BaseBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Secondary (Collapsed): Award Overview & Traceability -->
        <BaseCollapsible title="Award Overview & Traceability" :default-open="false" radius="lg">
          <div class="detail-grid-3">
            <div class="detail-field">
              <span class="detail-label">Source RFQ / Tender</span>
              <button
                v-if="parentRfq"
                type="button"
                class="detail-link-btn"
                @click="router.push(`/procurement/rfqs/${parentRfq.id}`)"
              >
                {{ parentRfq.rfq_number }}
              </button>
              <span v-else class="detail-value">—</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Linked Evaluation</span>
              <span class="detail-value">
                {{ linkedEvaluation ? `${linkedEvaluation.evaluation_number} (${linkedEvaluation.stage_lookup_value_id})` : '—' }}
              </span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Review Committee</span>
              <span class="detail-value">{{ getSourcingCommitteeLabel(award.committee_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Award Basis</span>
              <span class="detail-value">{{ getAwardBasisLabel(award.award_basis_lookup_value_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Currency</span>
              <span class="detail-value">{{ award.currency_id }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">PO Conversion Progress</span>
              <span class="detail-value">{{ totalConvertedQty }} / {{ totalAwardedQty }} units converted</span>
            </div>
            <div v-if="award.negotiated_at" class="detail-field">
              <span class="detail-label">Negotiated On</span>
              <span class="detail-value">{{ formatDisplayDate(award.negotiated_at) }}</span>
            </div>
            <div v-if="award.approved_at" class="detail-field">
              <span class="detail-label">Approved On</span>
              <span class="detail-value">{{ formatDisplayDate(award.approved_at) }}</span>
            </div>
          </div>
        </BaseCollapsible>

        <!-- Secondary (Collapsed): Justification & Negotiation Notes -->
        <BaseCollapsible title="Award Justification & Negotiation Notes" :default-open="false" radius="lg">
          <div class="notes-stack">
            <p class="detail-description">
              {{ stripHtml(award.justification) || 'No award justification documented.' }}
            </p>
            <p v-if="stripHtml(award.negotiation_note)" class="detail-notes-sub">
              <strong>Negotiation Summary:</strong> {{ stripHtml(award.negotiation_note) }}
            </p>
          </div>
        </BaseCollapsible>

        <!-- Bottom Transparent-Canvas Activity Log (Figma 10679:31692) -->
        <section class="activity-log-section">
          <div class="activity-header-row">
            <h3 class="activity-section-title">Activity Log</h3>
            <div class="activity-header-actions">
              <BaseDropdownMenu :items="logFilterMenu" minWidth="200px">
                <template #trigger="{ isOpen, toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="md"
                    :iconOnly="true"
                    :active="isOpen || logFilter !== 'all'"
                    title="Filter activity"
                    @click.stop="toggle"
                  >
                    <Filter :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>

              <BaseDropdownMenu :items="logMoreMenu" minWidth="210px">
                <template #trigger="{ isOpen, toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="md"
                    :iconOnly="true"
                    :active="isOpen"
                    title="Activity actions"
                    @click.stop="toggle"
                  >
                    <MoreVertical :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
            </div>
          </div>

          <div v-if="visibleLogs.length === 0" class="activity-empty-state">
            No award activity recorded yet.
          </div>
          <div v-else class="activity-timeline">
            <div v-for="(entry, idx) in visibleLogs" :key="entry.id" class="activity-row">
              <div class="timeline-track">
                <span :class="['timeline-dot', { latest: idx === 0 }]"></span>
                <span v-if="idx < visibleLogs.length - 1" class="timeline-line"></span>
              </div>
              <div class="activity-body">
                <p class="activity-text">
                  <strong>{{ entry.actor }}</strong> {{ entry.action }} — {{ entry.timestamp }}
                  <span v-if="entry.linkLabel && entry.linkTo" class="activity-inline-actions">
                    <AppButton
                      variant="secondary-gray"
                      size="md"
                      @click="router.push(entry.linkTo)"
                    >
                      {{ entry.linkLabel }}
                      <template #icon-right><ExternalLink :size="13" /></template>
                    </AppButton>
                  </span>
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <!-- ═════════ RIGHT APPROVAL WORKFLOW RAIL (Shared QMT ApprovalWorkflowRail) ═════════ -->
      <ApprovalWorkflowRail
        v-model:collapsed="isRailCollapsed"
        v-model:resolution="resolution"
        v-model:remark="remark"
        :canDecide="canDecide"
        decisionTitle="Approver Decision"
        decisionDescription="Review the evaluation scores, split allocation, and award basis before approving or returning this recommendation."
        :resolutionOptions="awardResolutionOptions"
        resolutionPlaceholder="Select Resolution"
        :resolutionError="decisionErrors.resolution"
        :remarkError="decisionErrors.remark"
        :statusSummary="railStatusSummary"
        stepsTitle="Award Approval Steps"
        stepsSubtitle="Evaluation, committee review, and PO issuance workflow."
        :steps="approvalSteps"
        @submit="submitDecision"
      />
    </div>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 324px;
  gap: 24px;
  align-items: start;
}

.detail-layout.rail-collapsed {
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
  border-radius: 16px;
  overflow: hidden;
}

.hero-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.notes-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.empty-detail-card {
  padding: 48px 24px;
  text-align: center;
}

.empty-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-sub {
  margin: 6px 0 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-card {
  padding: 16px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}

.detail-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
  flex-wrap: wrap;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.card-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.hero-identity {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-code,
.hero-meta {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 12px;
}

.hero-badges {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.hero-meta-grid {
  display: flex;
  align-items: center;
  gap: 24px;
}

.meta-pair {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.meta-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.meta-value-accent {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.blueprint-card {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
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

.card-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px 24px;
}

.detail-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detail-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.detail-link-btn {
  border: none;
  background: transparent;
  padding: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
  cursor: pointer;
  text-align: left;
}

.detail-link-btn:hover {
  text-decoration: underline;
}

.alert-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.table-card-header {
  padding: 18px 24px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.lines-alert-pad {
  padding: 0 24px 14px;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  padding: 12px 16px;
  text-align: left;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table td {
  padding: 14px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.erp-row:last-child td {
  border-bottom: none;
}

.th-right,
.td-right {
  text-align: left;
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

.cell-link-sub {
  border: none;
  background: transparent;
  padding: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-brand-primary, #0b529c);
  text-align: left;
  cursor: pointer;
}

.cell-link-sub:hover {
  text-decoration: underline;
}

.cell-muted {
  color: var(--alias-color-text-secondary, #404040);
}

.numeric-cell {
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-cell {
  padding: 28px 24px;
  text-align: center;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-sm, 13px);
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
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.detail-description,
.detail-notes-sub {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.6;
  color: var(--alias-color-text-secondary, #404040);
}

/* Canonical Activity Log (Figma 10679:31692) */
.activity-log-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 8px;
}

.activity-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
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
  gap: 14px;
}

.timeline-track {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 12px;
  flex-shrink: 0;
  padding-top: 8px;
}

.timeline-dot {
  width: 5px;
  height: 5px;
  border-radius: 9999px;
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
  margin-top: 8px;
  margin-bottom: 8px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
}

.activity-body {
  flex: 1;
  min-width: 0;
  padding-bottom: 18px;
}

.activity-inline-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-left: 10px;
  vertical-align: middle;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s ease;
}

.activity-row:hover .activity-inline-actions,
.activity-row:focus-within .activity-inline-actions {
  opacity: 1;
  pointer-events: auto;
}

.activity-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.5;
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-text strong {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
}

.activity-footer {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.activity-time {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

@media (max-width: 1080px) {
  .detail-layout,
  .detail-layout.rail-collapsed {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .detail-grid-3 {
    grid-template-columns: 1fr;
  }
}

.supplier-line-row {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
</style>
